/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Saturación y Tape Emulation         ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Módulo de saturación con múltiples algoritmos:                          ║
 * ║  - Tube: Curva asimétrica (odd + even harmonics), sag simulation         ║
 * ║  - Tape: Curva suave con tanh(), wow/flutter, head bump 60-120Hz         ║
 * ║  - Transistor: Curva agresiva, clipping simétrico                        ║
 * ║  - Oversampling 2x/4x para anti-aliasing                                 ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CURVAS DE SATURACIÓN
  // ============================================

  const SATURATION_CURVES = {
    /**
     * Tube: Saturación asimétrica con armónicos pares e impares
     */
    tube: (drive) => {
      const samples = 8192;
      const curve = new Float32Array(samples);
      const asymmetry = 0.3; // Asimetría para armónicos pares

      for (let i = 0; i < samples; i++) {
        const x = (i / samples) * 2 - 1;
        const driveX = x * drive;

        // Soft clipping asimétrico
        let y;
        if (driveX >= 0) {
          y = Math.tanh(driveX * (1 + asymmetry));
        } else {
          y = Math.tanh(driveX * (1 - asymmetry));
        }

        // Añadir un poco de curvatura cuadrática para even harmonics
        y += asymmetry * 0.2 * (driveX * driveX) * Math.sign(driveX);

        curve[i] = Math.max(-1, Math.min(1, y));
      }
      return curve;
    },

    /**
     * Tape: Saturación suave y cálida
     */
    tape: (drive) => {
      const samples = 8192;
      const curve = new Float32Array(samples);

      for (let i = 0; i < samples; i++) {
        const x = (i / samples) * 2 - 1;
        const driveX = x * drive;

        // Curva tanh suave con compresión progresiva
        const softness = 0.8;
        let y = Math.tanh(driveX * softness);

        // Añadir algo de saturación suave adicional
        y = y + (driveX - y) * 0.1;

        curve[i] = Math.max(-1, Math.min(1, y));
      }
      return curve;
    },

    /**
     * Transistor: Clipping más agresivo y simétrico
     */
    transistor: (drive) => {
      const samples = 8192;
      const curve = new Float32Array(samples);

      for (let i = 0; i < samples; i++) {
        const x = (i / samples) * 2 - 1;
        const driveX = x * drive;

        // Hard clipping suavizado
        let y;
        if (Math.abs(driveX) < 0.66) {
          y = driveX;
        } else if (Math.abs(driveX) < 1) {
          const sign = Math.sign(driveX);
          const absX = Math.abs(driveX);
          y = sign * (3 - (2 - 3 * absX) ** 2) / 3;
        } else {
          y = Math.sign(driveX);
        }

        curve[i] = Math.max(-1, Math.min(1, y));
      }
      return curve;
    },

    /**
     * Soft: Saturación muy suave, casi transparente
     */
    soft: (drive) => {
      const samples = 8192;
      const curve = new Float32Array(samples);

      for (let i = 0; i < samples; i++) {
        const x = (i / samples) * 2 - 1;
        const driveX = x * drive;

        // Curva muy suave basada en arctan
        const y = (2 / Math.PI) * Math.atan(driveX * Math.PI / 2);

        curve[i] = Math.max(-1, Math.min(1, y));
      }
      return curve;
    },

    /**
     * Fuzz: Saturación extrema estilo fuzz
     */
    fuzz: (drive) => {
      const samples = 8192;
      const curve = new Float32Array(samples);

      for (let i = 0; i < samples; i++) {
        const x = (i / samples) * 2 - 1;
        const driveX = x * drive * 2;

        // Curva de fuzz agresiva
        let y;
        if (driveX === 0) {
          y = 0;
        } else {
          y = Math.sign(driveX) * (1 - Math.exp(-Math.abs(driveX * 2)));
        }

        // Añadir rectificación parcial para octave-up
        y = y * 0.9 + Math.abs(y) * 0.1 * Math.sign(x);

        curve[i] = Math.max(-1, Math.min(1, y));
      }
      return curve;
    }
  };

  // ============================================
  // CLASE: Saturator
  // ============================================

  // Caché compartido de curvas de waveshaper. Las curvas solo dependen de
  // (type, drive) y son costosas (Float32Array de 8192). Antes cada
  // setDrive/setType regeneraba la curva, generando allocaciones repetidas al
  // automatizar el drive desde la UI/voicing.
  const curveCache = new Map();
  const CURVE_CACHE_MAX = 80;

  function getSaturationCurve(type, drive) {
    const safeType = SATURATION_CURVES[type] ? type : 'tube';
    // Cuantizar el drive a 0.1: cambios sub-0.1 son inaudibles en la curva.
    const quantizedDrive = Math.round(drive * 10) / 10;
    const key = safeType + ':' + quantizedDrive;
    let curve = curveCache.get(key);
    if (!curve) {
      curve = SATURATION_CURVES[safeType](quantizedDrive);
      // Evicción FIFO simple para acotar el peor caso de memoria.
      if (curveCache.size >= CURVE_CACHE_MAX) {
        curveCache.delete(curveCache.keys().next().value);
      }
      curveCache.set(key, curve);
    }
    return curve;
  }

  class Saturator {
    /**
     * @param {AudioContext} audioContext
     * @param {Object} options
     */
    constructor(audioContext, options = {}) {
      this.ctx = audioContext;

      // Parámetros
      this.drive = options.drive ?? 2;
      this.type = options.type ?? 'tube';
      this.mix = options.mix ?? 1;
      this.outputGain = options.output ?? 0.8;

      // Nodos
      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();
      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.inputGain = this.ctx.createGain();
      this.outputGainNode = this.ctx.createGain();
      this.waveshaper = this.ctx.createWaveShaper();

      // Filtros para coloración
      this.lowCut = this.ctx.createBiquadFilter();
      this.highCut = this.ctx.createBiquadFilter();

      this._buildGraph();
      this._updateCurve();
    }

    _buildGraph() {
      // Dry path
      this.input.connect(this.dryGain);
      this.dryGain.connect(this.output);

      // Wet path
      this.input.connect(this.inputGain);
      this.inputGain.connect(this.lowCut);
      this.lowCut.connect(this.waveshaper);
      this.waveshaper.connect(this.highCut);
      this.highCut.connect(this.outputGainNode);
      this.outputGainNode.connect(this.wetGain);
      this.wetGain.connect(this.output);

      // Configurar filtros
      this.lowCut.type = 'highpass';
      this.lowCut.frequency.value = 20;

      this.highCut.type = 'lowpass';
      this.highCut.frequency.value = 18000;

      this.waveshaper.oversample = '2x';

      this.inputGain.gain.value = 1;
      this.outputGainNode.gain.value = this.outputGain;
      this._updateMix();
    }

    _updateCurve() {
      this.waveshaper.curve = getSaturationCurve(this.type, this.drive);
    }

    // ============================================
    // PARÁMETROS
    // ============================================

    setDrive(value) {
      this.drive = Math.max(1, Math.min(20, value));
      this._updateCurve();
    }

    setType(type) {
      if (SATURATION_CURVES[type]) {
        this.type = type;
        this._updateCurve();
      }
    }

    setMix(value) {
      this.mix = Math.max(0, Math.min(1, value));
      this._updateMix();
    }

    setOutput(value) {
      this.outputGain = Math.max(0, Math.min(2, value));
      this.outputGainNode.gain.setTargetAtTime(this.outputGain, this.ctx.currentTime, 0.01);
    }

    setOversample(value) {
      // 'none', '2x', '4x'
      if (['none', '2x', '4x'].includes(value)) {
        this.waveshaper.oversample = value;
      }
    }

    _updateMix() {
      const now = this.ctx.currentTime;
      this.dryGain.gain.setTargetAtTime(1 - this.mix, now, 0.01);
      this.wetGain.gain.setTargetAtTime(this.mix, now, 0.01);
    }

    // ============================================
    // CONEXIÓN
    // ============================================

    connect(destination) {
      this.output.connect(destination.input || destination);
    }

    disconnect() {
      this.output.disconnect();
    }

    dispose() {
      this.input.disconnect();
      this.output.disconnect();
      this.dryGain.disconnect();
      this.wetGain.disconnect();
      this.inputGain.disconnect();
      this.outputGainNode.disconnect();
      this.waveshaper.disconnect();
      this.lowCut.disconnect();
      this.highCut.disconnect();
    }
  }

  // ============================================
  // CLASE: TapeEmulation
  // ============================================

  class TapeEmulation {
    /**
     * Emulación de cinta con saturación, wow/flutter y head bump
     * @param {AudioContext} audioContext
     * @param {Object} options
     */
    constructor(audioContext, options = {}) {
      this.ctx = audioContext;

      // Parámetros
      this.drive = options.drive ?? 1.5;
      this.wowFlutterAmount = options.wowFlutter ?? 0.002;
      this.wowFlutterRate = options.wowFlutterRate ?? 0.5;
      this.headBumpAmount = options.headBump ?? 0.3;
      this.headBumpFreq = options.headBumpFreq ?? 80;
      this.hiss = options.hiss ?? 0.01;
      this.mix = options.mix ?? 1;

      // Nodos principales
      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();
      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();

      // Saturación de cinta
      this.saturator = new Saturator(this.ctx, {
        drive: this.drive,
        type: 'tape',
        mix: 1
      });

      // Wow/Flutter (modulación de pitch)
      this.delay = this.ctx.createDelay(0.05);
      this.wowLFO = this.ctx.createOscillator();
      this.flutterLFO = this.ctx.createOscillator();
      this.wowGain = this.ctx.createGain();
      this.flutterGain = this.ctx.createGain();

      // Head Bump (realce de graves)
      this.headBumpFilter = this.ctx.createBiquadFilter();
      this.headBumpGain = this.ctx.createGain();

      // Hiss (ruido de cinta)
      this.hissNode = this._createNoiseSource();
      this.hissGain = this.ctx.createGain();
      this.hissFilter = this.ctx.createBiquadFilter();

      // Roll-off de altas frecuencias
      this.tapeRolloff = this.ctx.createBiquadFilter();

      this._buildGraph();
      this._startLFOs();
    }

    _buildGraph() {
      // Dry path
      this.input.connect(this.dryGain);
      this.dryGain.connect(this.output);

      // Wet path
      // Input -> Saturator -> Delay (wow/flutter) -> Head Bump (peaking EN SERIE) -> Rolloff -> Output
      // FIX: antes la señal iba por el peaking Y ADEMÁS en paralelo por headBumpGain
      // (ganancia 1) hasta el rolloff → el wet se DUPLICABA (+6 dB y suma con fase).
      // El head bump ES el peaking en serie; el camino paralelo era un bug.
      this.input.connect(this.saturator.input);
      this.saturator.output.connect(this.delay);
      this.delay.connect(this.headBumpFilter);
      this.headBumpFilter.connect(this.tapeRolloff);
      this.tapeRolloff.connect(this.wetGain);
      this.wetGain.connect(this.output);

      // Wow/Flutter LFOs -> Delay time
      this.wowLFO.type = 'sine';
      this.wowLFO.frequency.value = this.wowFlutterRate;
      this.flutterLFO.type = 'triangle';
      this.flutterLFO.frequency.value = this.wowFlutterRate * 5; // Flutter más rápido

      this.wowGain.gain.value = this.wowFlutterAmount * 0.7;
      this.flutterGain.gain.value = this.wowFlutterAmount * 0.3;

      this.wowLFO.connect(this.wowGain);
      this.flutterLFO.connect(this.flutterGain);
      this.wowGain.connect(this.delay.delayTime);
      this.flutterGain.connect(this.delay.delayTime);

      this.delay.delayTime.value = 0.002; // 2ms base delay

      // Head Bump
      this.headBumpFilter.type = 'peaking';
      this.headBumpFilter.frequency.value = this.headBumpFreq;
      this.headBumpFilter.Q.value = 1;
      this.headBumpFilter.gain.value = this.headBumpAmount * 6; // dB
      this.headBumpGain.gain.value = 1;

      // Tape rolloff (pérdida de agudos)
      this.tapeRolloff.type = 'lowpass';
      this.tapeRolloff.frequency.value = 14000;
      this.tapeRolloff.Q.value = 0.5;

      // Hiss
      this.hissFilter.type = 'highpass';
      this.hissFilter.frequency.value = 8000;
      this.hissGain.gain.value = this.hiss;
      this.hissNode.connect(this.hissFilter);
      this.hissFilter.connect(this.hissGain);
      this.hissGain.connect(this.wetGain);

      this._updateMix();
    }

    _createNoiseSource() {
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = AzarDeAudio.tirar() * 2 - 1;
      }

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;
      noiseSource.start();

      return noiseSource;
    }

    _startLFOs() {
      const now = this.ctx.currentTime;
      this.wowLFO.start(now);
      this.flutterLFO.start(now);
    }

    // ============================================
    // PARÁMETROS
    // ============================================

    setDrive(value) {
      this.drive = Math.max(1, Math.min(10, value));
      this.saturator.setDrive(this.drive);
    }

    setWowFlutter(value) {
      this.wowFlutterAmount = Math.max(0, Math.min(0.01, value));
      this.wowGain.gain.setTargetAtTime(this.wowFlutterAmount * 0.7, this.ctx.currentTime, 0.01);
      this.flutterGain.gain.setTargetAtTime(this.wowFlutterAmount * 0.3, this.ctx.currentTime, 0.01);
    }

    setWowFlutterRate(value) {
      this.wowFlutterRate = Math.max(0.1, Math.min(5, value));
      this.wowLFO.frequency.setTargetAtTime(this.wowFlutterRate, this.ctx.currentTime, 0.01);
      this.flutterLFO.frequency.setTargetAtTime(this.wowFlutterRate * 5, this.ctx.currentTime, 0.01);
    }

    setHeadBump(value) {
      this.headBumpAmount = Math.max(0, Math.min(1, value));
      this.headBumpFilter.gain.setTargetAtTime(this.headBumpAmount * 6, this.ctx.currentTime, 0.01);
    }

    setHeadBumpFreq(value) {
      this.headBumpFreq = Math.max(40, Math.min(200, value));
      this.headBumpFilter.frequency.setTargetAtTime(this.headBumpFreq, this.ctx.currentTime, 0.01);
    }

    setHiss(value) {
      this.hiss = Math.max(0, Math.min(0.1, value));
      this.hissGain.gain.setTargetAtTime(this.hiss, this.ctx.currentTime, 0.01);
    }

    setMix(value) {
      this.mix = Math.max(0, Math.min(1, value));
      this._updateMix();
    }

    _updateMix() {
      const now = this.ctx.currentTime;
      this.dryGain.gain.setTargetAtTime(1 - this.mix, now, 0.01);
      this.wetGain.gain.setTargetAtTime(this.mix, now, 0.01);
    }

    // ============================================
    // CONEXIÓN
    // ============================================

    connect(destination) {
      this.output.connect(destination.input || destination);
    }

    disconnect() {
      this.output.disconnect();
    }

    dispose() {
      this.wowLFO.stop();
      this.flutterLFO.stop();
      this.hissNode.stop();

      this.saturator.dispose();
      this.input.disconnect();
      this.output.disconnect();
      this.dryGain.disconnect();
      this.wetGain.disconnect();
      this.delay.disconnect();
      this.wowLFO.disconnect();
      this.flutterLFO.disconnect();
      this.wowGain.disconnect();
      this.flutterGain.disconnect();
      this.headBumpFilter.disconnect();
      this.headBumpGain.disconnect();
      this.hissNode.disconnect();
      this.hissGain.disconnect();
      this.hissFilter.disconnect();
      this.tapeRolloff.disconnect();
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Saturator, TapeEmulation, SATURATION_CURVES };
  }

  if (typeof window !== 'undefined') {
    window.Saturator = Saturator;
    window.TapeEmulation = TapeEmulation;
    window.SATURATION_CURVES = SATURATION_CURVES;
  }

})();
