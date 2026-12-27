/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Stem Separator                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Separación de stems usando IA (Demucs via API):                         ║
 * ║  - Integración con APIs externas (Replicate/Hugging Face)               ║
 * ║  - Stems: vocals, drums, bass, other                                     ║
 * ║  - Proceso asíncrono con progress                                        ║
 * ║  - Preview antes de importar                                             ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STEM_TYPES = {
    VOCALS: 'vocals',
    DRUMS: 'drums',
    BASS: 'bass',
    OTHER: 'other'
  };

  const SEPARATION_STATUS = {
    IDLE: 'idle',
    UPLOADING: 'uploading',
    PROCESSING: 'processing',
    DOWNLOADING: 'downloading',
    COMPLETE: 'complete',
    ERROR: 'error'
  };

  // API endpoints (configurables)
  const API_ENDPOINTS = {
    REPLICATE: 'https://api.replicate.com/v1/predictions',
    HUGGINGFACE: 'https://api-inference.huggingface.co/models/facebook/demucs'
  };

  const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
  const MAX_DURATION = 300; // 5 minutos

  // ============================================
  // CLASE: StemSeparator
  // ============================================

  class StemSeparator {
    constructor(audioContext, options = {}) {
      this.audioContext = audioContext;
      this.apiKey = options.apiKey || null;
      this.apiProvider = options.apiProvider || 'replicate';
      this.proxyUrl = options.proxyUrl || null; // Para evitar CORS

      // Estado
      this.status = SEPARATION_STATUS.IDLE;
      this.progress = 0;
      this.currentJob = null;

      // Resultados
      this.stems = new Map();

      // Callbacks
      this.onProgress = options.onProgress || null;
      this.onComplete = options.onComplete || null;
      this.onError = options.onError || null;
    }

    // ============================================
    // CONFIGURACIÓN
    // ============================================

    setApiKey(key) {
      this.apiKey = key;
    }

    setApiProvider(provider) {
      if (['replicate', 'huggingface', 'local'].includes(provider)) {
        this.apiProvider = provider;
      }
    }

    // ============================================
    // SEPARACIÓN
    // ============================================

    async separate(audioFile, options = {}) {
      // Validaciones
      if (!this.apiKey && this.apiProvider !== 'local') {
        throw new Error('API key no configurada');
      }

      if (audioFile.size > MAX_FILE_SIZE) {
        throw new Error(`Archivo demasiado grande (máx: ${MAX_FILE_SIZE / 1024 / 1024}MB)`);
      }

      // Verificar duración
      const duration = await this._getAudioDuration(audioFile);
      if (duration > MAX_DURATION) {
        throw new Error(`Audio demasiado largo (máx: ${MAX_DURATION / 60} minutos)`);
      }

      this.status = SEPARATION_STATUS.UPLOADING;
      this.progress = 0;
      this._notifyProgress();

      try {
        let result;

        switch (this.apiProvider) {
          case 'replicate':
            result = await this._separateWithReplicate(audioFile, options);
            break;

          case 'huggingface':
            result = await this._separateWithHuggingFace(audioFile, options);
            break;

          case 'local':
            result = await this._separateLocally(audioFile, options);
            break;

          default:
            throw new Error('Proveedor de API no soportado');
        }

        // Volcar los stems al registro: separate() devolvía/emitía `result` pero NUNCA
        // hacía this.stems.set(...) → previewStem() y getStems() leían el Map vacío y
        // quedaban muertos. result ES el objeto {vocals,drums,bass,other}→AudioBuffer.
        this.stems.clear();
        if (result && typeof result === 'object') {
          for (const [stemType, buffer] of Object.entries(result)) {
            if (buffer) this.stems.set(stemType, buffer);
          }
        }

        this.status = SEPARATION_STATUS.COMPLETE;
        this.progress = 100;
        this._notifyProgress();

        if (this.onComplete) {
          this.onComplete(result);
        }

        return result;

      } catch (error) {
        this.status = SEPARATION_STATUS.ERROR;
        console.error('[StemSeparator] Error:', error);

        if (this.onError) {
          this.onError(error);
        }

        throw error;
      }
    }

    // ============================================
    // REPLICATE API
    // ============================================

    async _separateWithReplicate(audioFile, options) {
      // Convertir a base64
      const base64Audio = await this._fileToBase64(audioFile);

      // Crear predicción
      const createResponse = await fetch(this.proxyUrl || API_ENDPOINTS.REPLICATE, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          version: 'cfa93589a830b2d95b44fb5c3c47f3213e712f73', // Demucs model
          input: {
            audio: `data:audio/wav;base64,${base64Audio}`,
            stems: options.stems || 4, // 2 o 4 stems
            model: options.model || 'htdemucs'
          }
        })
      });

      if (!createResponse.ok) {
        throw new Error(`Error creando predicción: ${createResponse.statusText}`);
      }

      const prediction = await createResponse.json();
      this.currentJob = prediction.id;

      this.status = SEPARATION_STATUS.PROCESSING;
      this.progress = 10;
      this._notifyProgress();

      // Poll para resultado
      return await this._pollReplicateResult(prediction.urls.get);
    }

    async _pollReplicateResult(url) {
      const maxAttempts = 120; // 10 minutos con 5s intervalo
      let attempts = 0;

      while (attempts < maxAttempts) {
        const response = await fetch(url, {
          headers: {
            'Authorization': `Token ${this.apiKey}`
          }
        });

        const result = await response.json();

        if (result.status === 'succeeded') {
          this.status = SEPARATION_STATUS.DOWNLOADING;
          this.progress = 80;
          this._notifyProgress();

          // Descargar stems
          return await this._downloadStems(result.output);
        }

        if (result.status === 'failed') {
          throw new Error(result.error || 'Procesamiento fallido');
        }

        // Actualizar progreso estimado
        this.progress = Math.min(10 + (attempts / maxAttempts) * 70, 79);
        this._notifyProgress();

        await this._sleep(5000);
        attempts++;
      }

      throw new Error('Timeout esperando resultado');
    }

    // ============================================
    // HUGGING FACE API
    // ============================================

    async _separateWithHuggingFace(audioFile, options) {
      const formData = new FormData();
      formData.append('file', audioFile);

      this.status = SEPARATION_STATUS.PROCESSING;
      this.progress = 20;
      this._notifyProgress();

      const response = await fetch(this.proxyUrl || API_ENDPOINTS.HUGGINGFACE, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Error HuggingFace: ${response.statusText}`);
      }

      this.status = SEPARATION_STATUS.DOWNLOADING;
      this.progress = 80;
      this._notifyProgress();

      const result = await response.json();
      return await this._processHuggingFaceResult(result);
    }

    async _processHuggingFaceResult(result) {
      // Procesar resultado según formato de HF
      const stems = {};

      for (const stemType of Object.values(STEM_TYPES)) {
        if (result[stemType]) {
          stems[stemType] = await this._urlToAudioBuffer(result[stemType]);
        }
      }

      return stems;
    }

    // ============================================
    // SEPARACIÓN LOCAL (Fallback básico)
    // ============================================

    async _separateLocally(audioFile, options) {
      // Separación muy básica usando filtros
      // (No es verdadera separación de stems, solo para demostración)

      const arrayBuffer = await audioFile.arrayBuffer();
      const originalBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

      this.status = SEPARATION_STATUS.PROCESSING;
      this.progress = 30;
      this._notifyProgress();

      const stems = {};

      // Aproximación muy básica usando filtros
      // En producción, usar Web Worker con modelo ONNX o similar

      // "Drums" - Frecuencias bajas y transientes
      stems[STEM_TYPES.DRUMS] = await this._filterBuffer(originalBuffer, {
        lowCut: 20,
        highCut: 8000,
        emphasis: 'transients'
      });

      this.progress = 50;
      this._notifyProgress();

      // "Bass" - Frecuencias muy bajas
      stems[STEM_TYPES.BASS] = await this._filterBuffer(originalBuffer, {
        lowCut: 20,
        highCut: 250
      });

      this.progress = 70;
      this._notifyProgress();

      // "Vocals" - Frecuencias medias (muy aproximado)
      stems[STEM_TYPES.VOCALS] = await this._filterBuffer(originalBuffer, {
        lowCut: 300,
        highCut: 4000
      });

      // "Other" - El resto
      stems[STEM_TYPES.OTHER] = await this._filterBuffer(originalBuffer, {
        lowCut: 2000,
        highCut: 20000
      });

      this.progress = 90;
      this._notifyProgress();

      return stems;
    }

    async _filterBuffer(buffer, options) {
      // Crear offline context
      const offlineContext = new OfflineAudioContext(
        buffer.numberOfChannels,
        buffer.length,
        buffer.sampleRate
      );

      // Source
      const source = offlineContext.createBufferSource();
      source.buffer = buffer;

      // Filtro paso bajo
      const lowpass = offlineContext.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = options.highCut || 20000;

      // Filtro paso alto
      const highpass = offlineContext.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = options.lowCut || 20;

      // Conectar
      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(offlineContext.destination);

      source.start();

      return await offlineContext.startRendering();
    }

    // ============================================
    // DESCARGA DE STEMS
    // ============================================

    async _downloadStems(outputUrls) {
      const stems = {};

      const stemNames = Object.values(STEM_TYPES);
      const totalStems = stemNames.length;
      let downloadedStems = 0;

      for (const stemType of stemNames) {
        const url = outputUrls[stemType];
        if (url) {
          try {
            stems[stemType] = await this._urlToAudioBuffer(url);
            downloadedStems++;
            this.progress = 80 + (downloadedStems / totalStems) * 20;
            this._notifyProgress();
          } catch (error) {
            console.warn(`[StemSeparator] Error descargando ${stemType}:`, error);
          }
        }
      }

      return stems;
    }

    async _urlToAudioBuffer(url) {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      return await this.audioContext.decodeAudioData(arrayBuffer);
    }

    // ============================================
    // PREVIEW
    // ============================================

    async previewStem(stemType) {
      const buffer = this.stems.get(stemType);
      if (!buffer) return null;

      // ARREGLO: Detener preview anterior
      if (this._currentPreviewSource) {
        try { this._currentPreviewSource.stop(); } catch (e) { /* Ignorar */ }
        this._currentPreviewSource.disconnect();
      }

      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.audioContext.destination);

      // ARREGLO: Auto-cleanup cuando termine
      source.onended = () => {
        source.disconnect();
        if (this._currentPreviewSource === source) {
          this._currentPreviewSource = null;
        }
      };

      this._currentPreviewSource = source;
      source.start();

      return source;
    }

    // ============================================
    // UTILIDADES
    // ============================================

    async _getAudioDuration(file) {
      return new Promise((resolve, reject) => {
        const audio = new Audio();
        const url = URL.createObjectURL(file); // revocar tras leer los metadatos (antes fugaba)
        audio.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(audio.duration); };
        audio.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
        audio.src = url;
      });
    }

    async _fileToBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64 = reader.result.split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    _sleep(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }

    _notifyProgress() {
      if (this.onProgress) {
        this.onProgress({
          status: this.status,
          progress: this.progress,
          jobId: this.currentJob
        });
      }
    }

    // ============================================
    // CANCELACIÓN
    // ============================================

    cancel() {
      if (this.currentJob) {
        // Intentar cancelar el job si la API lo permite
        this.currentJob = null;
      }
      this.status = SEPARATION_STATUS.IDLE;
      this.progress = 0;
    }

    // ============================================
    // ESTADO
    // ============================================

    getStatus() {
      return {
        status: this.status,
        progress: this.progress,
        jobId: this.currentJob,
        hasApiKey: !!this.apiKey
      };
    }

    getStems() {
      return Object.fromEntries(this.stems);
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let stemSeparatorInstance = null;

  function getStemSeparator(audioContext) {
    if (!stemSeparatorInstance && audioContext) {
      stemSeparatorInstance = new StemSeparator(audioContext);
    }
    return stemSeparatorInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { StemSeparator, getStemSeparator, STEM_TYPES, SEPARATION_STATUS };
  }

  if (typeof window !== 'undefined') {
    window.StemSeparator = StemSeparator;
    window.getStemSeparator = getStemSeparator;
    window.STEM_TYPES = STEM_TYPES;
    window.SEPARATION_STATUS = SEPARATION_STATUS;
  }

})();
