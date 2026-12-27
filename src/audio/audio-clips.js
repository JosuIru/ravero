/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Audio Clips System                  ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de clips de audio con:                                          ║
 * ║  - Time-stretching (Phase Vocoder OLA)                                   ║
 * ║  - Warp markers editables                                                ║
 * ║  - Modos: beats, texture, repitch                                        ║
 * ║  - Sincronización con BPM del proyecto                                   ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STRETCH_MODES = {
    BEATS: 'beats',      // Para material rítmico
    TEXTURE: 'texture',  // Para pads y texturas
    REPITCH: 'repitch'   // Cambio de pitch sin preservar tiempo
  };

  const DEFAULT_FFT_SIZE = 2048;
  const DEFAULT_HOP_SIZE = 512;
  const OVERLAP_FACTOR = 4;

  // ============================================
  // CLASE: WarpMarker
  // ============================================

  class WarpMarker {
    constructor(position, targetPosition) {
      this.id = `warp_${Date.now()}_${AzarDeAudio.tirar().toString(36).substr(2, 6)}`;
      this.position = position;           // Posición original en samples
      this.targetPosition = targetPosition; // Posición objetivo en samples
      this.locked = false;
    }

    getStretchRatio(nextMarker) {
      if (!nextMarker) return 1;

      const originalDuration = nextMarker.position - this.position;
      const targetDuration = nextMarker.targetPosition - this.targetPosition;

      if (originalDuration === 0) return 1;
      return targetDuration / originalDuration;
    }
  }

  // ============================================
  // CLASE: AudioClip
  // ============================================

  class AudioClip {
    constructor(audioBuffer, options = {}) {
      this.id = options.id || `clip_${Date.now()}_${AzarDeAudio.tirar().toString(36).substr(2, 9)}`;
      this.name = options.name || 'Audio Clip';

      // Buffer original
      this.originalBuffer = audioBuffer;
      this.sampleRate = audioBuffer.sampleRate;
      this.channels = audioBuffer.numberOfChannels;
      this.originalDuration = audioBuffer.duration;
      this.originalLength = audioBuffer.length;

      // Estado de stretch
      this.stretchMode = options.stretchMode || STRETCH_MODES.BEATS;
      this.stretchRatio = options.stretchRatio || 1.0;

      // BPM
      this.originalBpm = options.bpm || this._detectBpm();
      this.targetBpm = options.targetBpm || this.originalBpm;

      // Warp markers
      this.warpMarkers = [];
      this._initializeWarpMarkers();

      // Buffer procesado (cache)
      this._processedBuffer = null;
      this._processedRatio = null;

      // Posición en el proyecto
      this.startTime = options.startTime || 0;
      this.trackIndex = options.trackIndex || 0;

      // Gain y fade
      this.gain = options.gain || 1.0;
      this.fadeIn = options.fadeIn || 0;
      this.fadeOut = options.fadeOut || 0;
    }

    // ============================================
    // WARP MARKERS
    // ============================================

    _initializeWarpMarkers() {
      // Crear markers al inicio y final
      this.warpMarkers = [
        new WarpMarker(0, 0),
        new WarpMarker(this.originalLength, this.originalLength)
      ];
    }

    addWarpMarker(position, targetPosition = null) {
      const marker = new WarpMarker(
        position,
        targetPosition !== null ? targetPosition : position
      );

      // Insertar en orden
      let insertIndex = this.warpMarkers.length;
      for (let i = 0; i < this.warpMarkers.length; i++) {
        if (this.warpMarkers[i].position > position) {
          insertIndex = i;
          break;
        }
      }

      this.warpMarkers.splice(insertIndex, 0, marker);
      this._invalidateCache();

      return marker;
    }

    removeWarpMarker(markerId) {
      const index = this.warpMarkers.findIndex(m => m.id === markerId);
      if (index > 0 && index < this.warpMarkers.length - 1) {
        this.warpMarkers.splice(index, 1);
        this._invalidateCache();
        return true;
      }
      return false; // No se puede eliminar primer o último marker
    }

    moveWarpMarker(markerId, newTargetPosition) {
      const marker = this.warpMarkers.find(m => m.id === markerId);
      if (marker && !marker.locked) {
        marker.targetPosition = newTargetPosition;
        this._invalidateCache();
        return true;
      }
      return false;
    }

    // ============================================
    // TIME STRETCHING
    // ============================================

    async getProcessedBuffer(audioContext, targetBpm = null) {
      // Calcular ratio basado en BPM si se proporciona
      if (targetBpm && this.originalBpm) {
        this.targetBpm = targetBpm;
        this.stretchRatio = this.originalBpm / targetBpm;
      }

      // Usar cache si está disponible
      if (this._processedBuffer && this._processedRatio === this.stretchRatio) {
        return this._processedBuffer;
      }

      // Procesar según el modo
      let processedBuffer;

      switch (this.stretchMode) {
        case STRETCH_MODES.REPITCH:
          processedBuffer = this._processRepitch(audioContext);
          break;

        case STRETCH_MODES.TEXTURE:
          processedBuffer = await this._processPhaseVocoder(audioContext, 4096, 1024);
          break;

        case STRETCH_MODES.BEATS:
        default:
          processedBuffer = await this._processPhaseVocoder(audioContext, DEFAULT_FFT_SIZE, DEFAULT_HOP_SIZE);
          break;
      }

      this._processedBuffer = processedBuffer;
      this._processedRatio = this.stretchRatio;

      return processedBuffer;
    }

    _processRepitch(audioContext) {
      // Repitch: cambiar velocidad cambia pitch
      const newLength = Math.floor(this.originalLength / this.stretchRatio);
      const buffer = audioContext.createBuffer(
        this.channels,
        newLength,
        this.sampleRate
      );

      for (let c = 0; c < this.channels; c++) {
        const inputData = this.originalBuffer.getChannelData(c);
        const outputData = buffer.getChannelData(c);

        for (let i = 0; i < newLength; i++) {
          const srcIndex = i * this.stretchRatio;
          const srcIndexFloor = Math.floor(srcIndex);
          const frac = srcIndex - srcIndexFloor;

          if (srcIndexFloor + 1 < inputData.length) {
            // Interpolación lineal
            outputData[i] = inputData[srcIndexFloor] * (1 - frac) +
                           inputData[srcIndexFloor + 1] * frac;
          } else if (srcIndexFloor < inputData.length) {
            outputData[i] = inputData[srcIndexFloor];
          }
        }
      }

      return buffer;
    }

    async _processPhaseVocoder(audioContext, fftSize, hopSize) {
      // Phase Vocoder simplificado usando OLA
      const newLength = Math.floor(this.originalLength * this.stretchRatio);
      const buffer = audioContext.createBuffer(
        this.channels,
        newLength,
        this.sampleRate
      );

      const analysisHop = hopSize;
      const synthesisHop = Math.floor(hopSize * this.stretchRatio);

      for (let c = 0; c < this.channels; c++) {
        const inputData = this.originalBuffer.getChannelData(c);
        const outputData = buffer.getChannelData(c);
        outputData.fill(0);

        // Ventana de Hann
        const window = new Float32Array(fftSize);
        for (let i = 0; i < fftSize; i++) {
          window[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / (fftSize - 1)));
        }

        // Overlap-Add
        const numFrames = Math.floor((inputData.length - fftSize) / analysisHop);

        for (let frame = 0; frame < numFrames; frame++) {
          const analysisStart = frame * analysisHop;
          const synthesisStart = frame * synthesisHop;

          // Extraer frame con ventana
          for (let i = 0; i < fftSize && synthesisStart + i < newLength; i++) {
            if (analysisStart + i < inputData.length) {
              outputData[synthesisStart + i] += inputData[analysisStart + i] * window[i];
            }
          }
        }

        // Normalizar por overlaps
        const overlap = fftSize / synthesisHop;
        for (let i = 0; i < newLength; i++) {
          outputData[i] /= overlap * 0.5; // Factor de normalización aproximado
        }
      }

      return buffer;
    }

    // ============================================
    // BPM DETECTION (simplificado)
    // ============================================

    _detectBpm() {
      // Detección básica de BPM basada en peaks
      const channelData = this.originalBuffer.getChannelData(0);
      const sampleRate = this.sampleRate;

      // Detectar peaks (simplificado)
      const peaks = [];
      const threshold = 0.5;
      let lastPeak = 0;

      for (let i = 0; i < channelData.length; i++) {
        if (Math.abs(channelData[i]) > threshold && i - lastPeak > sampleRate * 0.1) {
          peaks.push(i);
          lastPeak = i;
        }
      }

      if (peaks.length < 2) return 120; // Default

      // Calcular intervalo promedio
      let totalInterval = 0;
      for (let i = 1; i < peaks.length; i++) {
        totalInterval += peaks[i] - peaks[i - 1];
      }
      const avgInterval = totalInterval / (peaks.length - 1);

      // Convertir a BPM
      const bpm = (60 * sampleRate) / avgInterval;

      // Ajustar a rango razonable (60-180 BPM)
      let adjustedBpm = bpm;
      while (adjustedBpm < 60) adjustedBpm *= 2;
      while (adjustedBpm > 180) adjustedBpm /= 2;

      return Math.round(adjustedBpm);
    }

    // ============================================
    // UTILIDADES
    // ============================================

    _invalidateCache() {
      this._processedBuffer = null;
      this._processedRatio = null;
    }

    get duration() {
      return this.originalDuration * this.stretchRatio;
    }

    setBpm(targetBpm) {
      if (this.originalBpm && targetBpm > 0) {
        this.targetBpm = targetBpm;
        this.stretchRatio = this.originalBpm / targetBpm;
        this._invalidateCache();
      }
    }

    setStretchRatio(ratio) {
      this.stretchRatio = Math.max(0.25, Math.min(4, ratio));
      this._invalidateCache();
    }

    setStretchMode(mode) {
      if (Object.values(STRETCH_MODES).includes(mode)) {
        this.stretchMode = mode;
        this._invalidateCache();
      }
    }

    clone() {
      const cloned = new AudioClip(this.originalBuffer, {
        name: `${this.name} (copy)`,
        stretchMode: this.stretchMode,
        stretchRatio: this.stretchRatio,
        bpm: this.originalBpm,
        targetBpm: this.targetBpm,
        gain: this.gain
      });

      // Copiar warp markers
      cloned.warpMarkers = this.warpMarkers.map(m =>
        new WarpMarker(m.position, m.targetPosition)
      );

      return cloned;
    }

    toJSON() {
      return {
        id: this.id,
        name: this.name,
        stretchMode: this.stretchMode,
        stretchRatio: this.stretchRatio,
        originalBpm: this.originalBpm,
        targetBpm: this.targetBpm,
        startTime: this.startTime,
        trackIndex: this.trackIndex,
        gain: this.gain,
        fadeIn: this.fadeIn,
        fadeOut: this.fadeOut,
        warpMarkers: this.warpMarkers.map(m => ({
          id: m.id,
          position: m.position,
          targetPosition: m.targetPosition,
          locked: m.locked
        }))
      };
    }
  }

  // ============================================
  // CLASE: AudioClipManager
  // ============================================

  class AudioClipManager {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.clips = new Map();
      this.projectBpm = 120;
    }

    createClip(audioBuffer, options = {}) {
      const clip = new AudioClip(audioBuffer, {
        ...options,
        targetBpm: this.projectBpm
      });

      this.clips.set(clip.id, clip);
      return clip;
    }

    getClip(id) {
      return this.clips.get(id);
    }

    deleteClip(id) {
      return this.clips.delete(id);
    }

    setProjectBpm(bpm) {
      this.projectBpm = bpm;

      // Actualizar todos los clips
      for (const clip of this.clips.values()) {
        clip.setBpm(bpm);
      }
    }

    getClipsForTrack(trackIndex) {
      return Array.from(this.clips.values())
        .filter(c => c.trackIndex === trackIndex)
        .sort((a, b) => a.startTime - b.startTime);
    }

    async renderClip(clipId) {
      const clip = this.clips.get(clipId);
      if (!clip) return null;

      return clip.getProcessedBuffer(this.audioContext, this.projectBpm);
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AudioClip, AudioClipManager, WarpMarker, STRETCH_MODES };
  }

  if (typeof window !== 'undefined') {
    window.AudioClip = AudioClip;
    window.AudioClipManager = AudioClipManager;
    window.WarpMarker = WarpMarker;
    window.STRETCH_MODES = STRETCH_MODES;
  }

})();
