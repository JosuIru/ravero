/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - LFO (Low Frequency Oscillator)      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  LFO reutilizable para modulación de efectos:                            ║
 * ║  - Formas de onda: sine, triangle, square, sawtooth, random              ║
 * ║  - Sincronización con tempo (opcional)                                   ║
 * ║  - Fade in/out para evitar clicks                                        ║
 * ║  - Múltiples salidas con offsets de fase                                 ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CLASE: LFO
  // ============================================

  class LFO {
    /**
     * @param {AudioContext} audioContext
     * @param {Object} options
     */
    constructor(audioContext, options = {}) {
      this.ctx = audioContext;

      // Configuración
      this.frequency = options.frequency ?? 1; // Hz
      this.waveform = options.waveform ?? 'sine';
      this.amplitude = options.amplitude ?? 1;
      this.offset = options.offset ?? 0;
      this.phase = options.phase ?? 0; // 0-360 grados

      // Nodos
      this.oscillator = null;
      this.gainNode = this.ctx.createGain();
      this.offsetNode = this.ctx.createConstantSource();

      // Para formas de onda personalizadas
      this._customWave = null;

      // Estado
      this._started = false;

      this._init();
    }

    _init() {
      this.offsetNode.offset.value = this.offset;
      this.offsetNode.start();
    }

    // ============================================
    // CONTROL
    // ============================================

    start(time = 0) {
      if (this._started) return;

      const startTime = time || this.ctx.currentTime;

      this.oscillator = this.ctx.createOscillator();
      this.oscillator.type = this._getOscillatorType();
      this.oscillator.frequency.value = this.frequency;

      // Aplicar forma de onda personalizada si existe
      if (this._customWave) {
        this.oscillator.setPeriodicWave(this._customWave);
      }

      // Conexión
      this.oscillator.connect(this.gainNode);
      this.gainNode.gain.value = this.amplitude;

      // Fase inicial
      if (this.phase !== 0) {
        const phaseOffset = (this.phase / 360) * (1 / this.frequency);
        this.oscillator.start(startTime - phaseOffset);
      } else {
        this.oscillator.start(startTime);
      }

      this._started = true;
    }

    stop(time = 0) {
      if (!this._started || !this.oscillator) return;

      const stopTime = time || this.ctx.currentTime;
      this.oscillator.stop(stopTime);
      this.oscillator = null;
      this._started = false;
    }

    // ============================================
    // PARÁMETROS
    // ============================================

    setFrequency(value, rampTime = 0.01) {
      this.frequency = Math.max(0.01, Math.min(50, value));
      if (this.oscillator) {
        this.oscillator.frequency.setTargetAtTime(
          this.frequency,
          this.ctx.currentTime,
          rampTime
        );
      }
    }

    setAmplitude(value, rampTime = 0.01) {
      this.amplitude = Math.max(0, value);
      this.gainNode.gain.setTargetAtTime(
        this.amplitude,
        this.ctx.currentTime,
        rampTime
      );
    }

    setOffset(value, rampTime = 0.01) {
      this.offset = value;
      this.offsetNode.offset.setTargetAtTime(
        this.offset,
        this.ctx.currentTime,
        rampTime
      );
    }

    setWaveform(waveform) {
      this.waveform = waveform;

      if (this.oscillator) {
        if (waveform === 'random') {
          this._createRandomWave();
        } else {
          this.oscillator.type = this._getOscillatorType();
        }
      }
    }

    _getOscillatorType() {
      const validTypes = ['sine', 'triangle', 'square', 'sawtooth'];
      if (validTypes.includes(this.waveform)) {
        return this.waveform;
      }
      return 'sine';
    }

    _createRandomWave() {
      // Crear una onda pseudo-aleatoria usando armónicos
      const real = new Float32Array(32);
      const imag = new Float32Array(32);

      real[0] = 0;
      imag[0] = 0;

      for (let i = 1; i < 32; i++) {
        real[i] = AzarDeAudio.tirar() * 2 - 1;
        imag[i] = AzarDeAudio.tirar() * 2 - 1;
      }

      this._customWave = this.ctx.createPeriodicWave(real, imag);
      if (this.oscillator) {
        this.oscillator.setPeriodicWave(this._customWave);
      }
    }

    // ============================================
    // SINCRONIZACIÓN CON TEMPO
    // ============================================

    /**
     * Establece la frecuencia basada en el tempo
     * @param {number} bpm - Beats por minuto
     * @param {string} division - División musical ('1/4', '1/8', '1/16', '1/4T', etc.)
     */
    syncToTempo(bpm, division = '1/4') {
      const beatsPerSecond = bpm / 60;
      let multiplier = 1;

      switch (division) {
        case '1':
        case '1/1':
          multiplier = 1 / 4;
          break;
        case '1/2':
          multiplier = 1 / 2;
          break;
        case '1/4':
          multiplier = 1;
          break;
        case '1/8':
          multiplier = 2;
          break;
        case '1/16':
          multiplier = 4;
          break;
        case '1/32':
          multiplier = 8;
          break;
        case '1/4T':
          multiplier = 1.5;
          break;
        case '1/8T':
          multiplier = 3;
          break;
        case '1/16T':
          multiplier = 6;
          break;
        case '1/4D':
          multiplier = 2 / 3;
          break;
        case '1/8D':
          multiplier = 4 / 3;
          break;
        default:
          multiplier = 1;
      }

      this.setFrequency(beatsPerSecond * multiplier);
    }

    // ============================================
    // CONEXIÓN
    // ============================================

    /**
     * Conecta el LFO a un AudioParam
     * @param {AudioParam} param - Parámetro a modular
     */
    connect(param) {
      this.gainNode.connect(param);
      this.offsetNode.connect(param);
      return this;
    }

    /**
     * Desconecta el LFO
     */
    disconnect() {
      this.gainNode.disconnect();
      this.offsetNode.disconnect();
    }

    /**
     * Crea una salida con offset de fase
     * @param {number} phaseOffset - Offset en grados (0-360)
     * @returns {Object} Objeto con nodos para conectar
     */
    createPhasedOutput(phaseOffset) {
      // Crear un delay node para el offset de fase
      const phaseDelay = this.ctx.createDelay(1);
      const delayTime = (phaseOffset / 360) * (1 / this.frequency);
      phaseDelay.delayTime.value = Math.max(0, Math.min(1, delayTime));

      this.gainNode.connect(phaseDelay);

      return {
        node: phaseDelay,
        connect: (param) => phaseDelay.connect(param)
      };
    }

    // ============================================
    // CLEANUP
    // ============================================

    dispose() {
      this.stop();
      this.gainNode.disconnect();
      this.offsetNode.stop();
      this.offsetNode.disconnect();
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LFO };
  }

  if (typeof window !== 'undefined') {
    window.LFO = LFO;
  }

})();
