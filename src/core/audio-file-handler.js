/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Audio File Handler                  ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de drag & drop y manejo de archivos de audio:                   ║
 * ║  - Drag & drop desde sistema de archivos                                 ║
 * ║  - Decodificación async de WAV, MP3, FLAC, OGG                          ║
 * ║  - Preview de waveform durante drag                                      ║
 * ║  - Soporte para múltiples archivos                                       ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const SUPPORTED_FORMATS = [
    'audio/wav',
    'audio/wave',
    'audio/x-wav',
    'audio/mp3',
    'audio/mpeg',
    'audio/ogg',
    'audio/flac',
    'audio/x-flac',
    'audio/aiff',
    'audio/x-aiff',
    'audio/webm'
  ];

  const SUPPORTED_EXTENSIONS = ['.wav', '.mp3', '.ogg', '.flac', '.aiff', '.aif', '.webm'];

  const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

  // ============================================
  // CLASE: AudioFileHandler
  // ============================================

  class AudioFileHandler {
    constructor(audioContext, options = {}) {
      this.audioContext = audioContext;
      this.dropZones = new Map();
      this.isProcessing = false;

      // Callbacks
      this.onFileLoaded = options.onFileLoaded || null;
      this.onProgress = options.onProgress || null;
      this.onError = options.onError || null;
      this.onDragEnter = options.onDragEnter || null;
      this.onDragLeave = options.onDragLeave || null;

      // Cache de buffers decodificados
      this.bufferCache = new Map();

      this._init();
    }

    // ============================================
    // INICIALIZACIÓN
    // ============================================

    _init() {
      // Prevenir comportamiento por defecto del navegador
      document.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });

      document.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    }

    // ============================================
    // REGISTRO DE DROP ZONES
    // ============================================

    registerDropZone(element, options = {}) {
      if (!element) return;

      const zoneId = options.id || `zone_${Date.now()}`;
      const config = {
        element,
        id: zoneId,
        onDrop: options.onDrop || null,
        acceptMultiple: options.acceptMultiple !== false,
        highlightClass: options.highlightClass || 'drop-zone-active',
        targetTrack: options.targetTrack || null
      };

      // Event listeners
      const handlers = {
        dragenter: (e) => this._handleDragEnter(e, config),
        dragover: (e) => this._handleDragOver(e, config),
        dragleave: (e) => this._handleDragLeave(e, config),
        drop: (e) => this._handleDrop(e, config)
      };

      element.addEventListener('dragenter', handlers.dragenter);
      element.addEventListener('dragover', handlers.dragover);
      element.addEventListener('dragleave', handlers.dragleave);
      element.addEventListener('drop', handlers.drop);

      config.handlers = handlers;
      this.dropZones.set(zoneId, config);

      return zoneId;
    }

    unregisterDropZone(zoneId) {
      const config = this.dropZones.get(zoneId);
      if (!config) return;

      const { element, handlers } = config;
      element.removeEventListener('dragenter', handlers.dragenter);
      element.removeEventListener('dragover', handlers.dragover);
      element.removeEventListener('dragleave', handlers.dragleave);
      element.removeEventListener('drop', handlers.drop);

      this.dropZones.delete(zoneId);
    }

    // ============================================
    // HANDLERS DE DRAG & DROP
    // ============================================

    _handleDragEnter(event, config) {
      event.preventDefault();
      event.stopPropagation();

      if (!this._hasAudioFiles(event)) return;

      config.element.classList.add(config.highlightClass);

      if (this.onDragEnter) {
        this.onDragEnter({ event, zone: config });
      }
    }

    _handleDragOver(event, config) {
      event.preventDefault();
      event.stopPropagation();

      if (!this._hasAudioFiles(event)) {
        event.dataTransfer.dropEffect = 'none';
        return;
      }

      event.dataTransfer.dropEffect = 'copy';
    }

    _handleDragLeave(event, config) {
      event.preventDefault();
      event.stopPropagation();

      // Verificar que realmente salimos del elemento
      const rect = config.element.getBoundingClientRect();
      const x = event.clientX;
      const y = event.clientY;

      if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) {
        config.element.classList.remove(config.highlightClass);

        if (this.onDragLeave) {
          this.onDragLeave({ event, zone: config });
        }
      }
    }

    async _handleDrop(event, config) {
      event.preventDefault();
      event.stopPropagation();

      config.element.classList.remove(config.highlightClass);

      const files = this._getAudioFiles(event);
      if (files.length === 0) return;

      const filesToProcess = config.acceptMultiple ? files : [files[0]];

      this.isProcessing = true;

      try {
        const results = [];

        for (let i = 0; i < filesToProcess.length; i++) {
          const file = filesToProcess[i];

          if (this.onProgress) {
            this.onProgress({
              current: i + 1,
              total: filesToProcess.length,
              fileName: file.name,
              phase: 'loading'
            });
          }

          const result = await this.loadFile(file);
          results.push(result);
        }

        if (config.onDrop) {
          config.onDrop({
            files: results,
            zone: config,
            dropPosition: { x: event.clientX, y: event.clientY }
          });
        }

        if (this.onFileLoaded) {
          for (const result of results) {
            this.onFileLoaded(result);
          }
        }

      } catch (error) {
        console.error('[AudioFileHandler] Error procesando archivos:', error);
        if (this.onError) {
          this.onError(error);
        }
      } finally {
        this.isProcessing = false;
      }
    }

    // ============================================
    // VALIDACIÓN DE ARCHIVOS
    // ============================================

    _hasAudioFiles(event) {
      if (!event.dataTransfer) return false;

      // Verificar tipos
      if (event.dataTransfer.types.includes('Files')) {
        const items = event.dataTransfer.items;
        if (items) {
          for (let i = 0; i < items.length; i++) {
            if (items[i].kind === 'file') {
              const type = items[i].type;
              if (SUPPORTED_FORMATS.includes(type)) return true;
            }
          }
        }
        return true; // No podemos verificar extensiones en dragenter
      }

      return false;
    }

    _getAudioFiles(event) {
      const audioFiles = [];
      const files = event.dataTransfer.files;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (this._isAudioFile(file)) {
          audioFiles.push(file);
        }
      }

      return audioFiles;
    }

    _isAudioFile(file) {
      // Verificar por MIME type
      if (SUPPORTED_FORMATS.includes(file.type)) {
        return true;
      }

      // Verificar por extensión
      const fileName = file.name.toLowerCase();
      return SUPPORTED_EXTENSIONS.some(ext => fileName.endsWith(ext));
    }

    // ============================================
    // CARGA Y DECODIFICACIÓN
    // ============================================

    async loadFile(file) {
      // Validar tamaño
      if (file.size > MAX_FILE_SIZE) {
        throw new Error(`Archivo demasiado grande: ${file.name} (máx: ${MAX_FILE_SIZE / 1024 / 1024}MB)`);
      }

      // Verificar cache
      const cacheKey = `${file.name}_${file.size}_${file.lastModified}`;
      if (this.bufferCache.has(cacheKey)) {
        return {
          file,
          buffer: this.bufferCache.get(cacheKey),
          fromCache: true
        };
      }

      // Leer archivo
      const arrayBuffer = await this._readFileAsArrayBuffer(file);

      // Decodificar audio
      if (this.onProgress) {
        this.onProgress({
          fileName: file.name,
          phase: 'decoding'
        });
      }

      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

      // Guardar en cache
      this.bufferCache.set(cacheKey, audioBuffer);

      // Calcular metadata
      const metadata = {
        name: file.name,
        duration: audioBuffer.duration,
        sampleRate: audioBuffer.sampleRate,
        channels: audioBuffer.numberOfChannels,
        size: file.size
      };

      return {
        file,
        buffer: audioBuffer,
        metadata,
        waveformData: this._generateWaveformData(audioBuffer),
        fromCache: false
      };
    }

    _readFileAsArrayBuffer(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error(`Error leyendo archivo: ${file.name}`));

        reader.readAsArrayBuffer(file);
      });
    }

    // ============================================
    // GENERACIÓN DE WAVEFORM
    // ============================================

    _generateWaveformData(audioBuffer, samples = 200) {
      const channelData = audioBuffer.getChannelData(0);
      const blockSize = Math.floor(channelData.length / samples);
      const waveformData = new Float32Array(samples);

      for (let i = 0; i < samples; i++) {
        const start = i * blockSize;
        let sum = 0;

        for (let j = 0; j < blockSize; j++) {
          sum += Math.abs(channelData[start + j] || 0);
        }

        waveformData[i] = sum / blockSize;
      }

      // Normalizar
      const max = Math.max(...waveformData);
      if (max > 0) {
        for (let i = 0; i < samples; i++) {
          waveformData[i] /= max;
        }
      }

      return waveformData;
    }

    // ============================================
    // INPUT FILE DIALOG
    // ============================================

    openFileDialog(options = {}) {
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = SUPPORTED_EXTENSIONS.join(',');
        input.multiple = options.multiple !== false;

        input.onchange = async (event) => {
          const files = Array.from(event.target.files);
          const audioFiles = files.filter(f => this._isAudioFile(f));

          if (audioFiles.length === 0) {
            resolve([]);
            return;
          }

          try {
            const results = [];
            for (const file of audioFiles) {
              const result = await this.loadFile(file);
              results.push(result);
            }
            resolve(results);
          } catch (error) {
            if (this.onError) this.onError(error);
            resolve([]);
          }
        };

        input.click();
      });
    }

    // ============================================
    // UTILIDADES
    // ============================================

    clearCache() {
      this.bufferCache.clear();
    }

    formatDuration(seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      const ms = Math.floor((seconds % 1) * 100);
      return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
    }

    formatFileSize(bytes) {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let audioFileHandlerInstance = null;

  function getAudioFileHandler(audioContext) {
    if (!audioFileHandlerInstance && audioContext) {
      audioFileHandlerInstance = new AudioFileHandler(audioContext);
    }
    return audioFileHandlerInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AudioFileHandler, getAudioFileHandler, SUPPORTED_FORMATS, SUPPORTED_EXTENSIONS };
  }

  if (typeof window !== 'undefined') {
    window.AudioFileHandler = AudioFileHandler;
    window.getAudioFileHandler = getAudioFileHandler;
  }

})();
