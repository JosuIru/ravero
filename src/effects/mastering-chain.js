/**
 * ============================================================================
 *  NEON GRID MIXER - Professional Mastering Chain
 * ============================================================================
 *  Sistema completo de mastering automático con:
 *  - LUFS Metering (loudness normalizado)
 *  - Stereo Widener (Mid/Side processing)
 *  - Lookahead Limiter
 *  - Auto Gain Staging
 *  - Mastering Profiles por género
 * ============================================================================
 */
(function() {
  'use strict';

  // ============================================
  // LUFS METER - Medidor de Loudness
  // ============================================

  /**
   * Medidor de loudness según estándar ITU-R BS.1770
   * Mide Integrated LUFS, Short-term y Momentary
   */
  class LUFSMeter {
    constructor(audioContext) {
      this.ctx = audioContext;
      this.input = this.ctx.createGain();

      // K-weighting filters (simplificado)
      // High shelf: +4dB @ 1500Hz
      this.highShelf = this.ctx.createBiquadFilter();
      this.highShelf.type = 'highshelf';
      this.highShelf.frequency.value = 1500;
      this.highShelf.gain.value = 4;

      // High pass: -inf @ 38Hz (2nd order)
      this.highPass1 = this.ctx.createBiquadFilter();
      this.highPass1.type = 'highpass';
      this.highPass1.frequency.value = 38;
      this.highPass1.Q.value = 0.5;

      this.highPass2 = this.ctx.createBiquadFilter();
      this.highPass2.type = 'highpass';
      this.highPass2.frequency.value = 38;
      this.highPass2.Q.value = 0.5;

      // Analyser para medir RMS
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0;

      // Conectar K-weighting chain
      this.input.connect(this.highShelf);
      this.highShelf.connect(this.highPass1);
      this.highPass1.connect(this.highPass2);
      this.highPass2.connect(this.analyser);

      // Buffers para diferentes ventanas de tiempo
      this.momentaryBuffer = []; // 400ms
      this.shortTermBuffer = []; // 3s
      // Toda la canción, como SUMA CORRIDA (2026-12-09): antes era una lista sin tope que se volvía a promediar
      // entera cada 100 ms; tras una hora, 36.000 potencias por lectura y la lista creciendo.
      this.sumaIntegradaLineal = 0;
      this.lecturasIntegradas = 0;

      // Configuración de timing
      this.momentaryWindow = 0.4; // 400ms
      this.shortTermWindow = 3; // 3s
      this.updateInterval = 0.1; // 100ms

      // Valores actuales
      this.momentaryLUFS = -Infinity;
      this.shortTermLUFS = -Infinity;
      this.integratedLUFS = -Infinity;
      this.truePeak = -Infinity;

      // Buffer para análisis
      this.dataArray = new Float32Array(this.analyser.fftSize);

      this.isRunning = false;
      this.intervalId = null;
    }

    /**
     * Calcula el valor RMS de un buffer
     */
    calculateRMS(buffer) {
      let sumSquares = 0;
      for (let i = 0; i < buffer.length; i++) {
        sumSquares += buffer[i] * buffer[i];
      }
      return Math.sqrt(sumSquares / buffer.length);
    }

    /**
     * Convierte RMS a LUFS (simplificado)
     * LUFS = -0.691 + 10 * log10(meanSquare)
     */
    rmsToLUFS(rms) {
      if (rms <= 0) return -Infinity;
      const meanSquare = rms * rms;
      return -0.691 + 10 * Math.log10(meanSquare);
    }

    /**
     * Actualiza las mediciones
     */
    update() {
      this.analyser.getFloatTimeDomainData(this.dataArray);

      const rms = this.calculateRMS(this.dataArray);
      const lufs = this.rmsToLUFS(rms);

      // True peak (simplificado)
      let maxAbs = 0;
      for (let i = 0; i < this.dataArray.length; i++) {
        const abs = Math.abs(this.dataArray[i]);
        if (abs > maxAbs) maxAbs = abs;
      }
      const truePeakDB = 20 * Math.log10(maxAbs || 0.0001);
      if (truePeakDB > this.truePeak) {
        this.truePeak = truePeakDB;
      }

      // Momentary (400ms)
      this.momentaryBuffer.push(lufs);
      const momentarySamples = Math.ceil(this.momentaryWindow / this.updateInterval);
      while (this.momentaryBuffer.length > momentarySamples) {
        this.momentaryBuffer.shift();
      }
      this.momentaryLUFS = this.averageLUFS(this.momentaryBuffer);

      // Short-term (3s)
      this.shortTermBuffer.push(lufs);
      const shortTermSamples = Math.ceil(this.shortTermWindow / this.updateInterval);
      while (this.shortTermBuffer.length > shortTermSamples) {
        this.shortTermBuffer.shift();
      }
      this.shortTermLUFS = this.averageLUFS(this.shortTermBuffer);

      // Integrated (gated, > -70 LUFS)
      if (lufs > -70) {
        this.sumaIntegradaLineal += Math.pow(10, lufs / 10);
        this.lecturasIntegradas += 1;
      }
      this.integratedLUFS = this.lecturasIntegradas ? 10 * Math.log10(this.sumaIntegradaLineal / this.lecturasIntegradas) : -Infinity;
    }

    /**
     * Promedia valores LUFS (en dominio lineal)
     */
    averageLUFS(buffer) {
      if (buffer.length === 0) return -Infinity;

      let sum = 0;
      let count = 0;
      for (const lufs of buffer) {
        if (lufs > -Infinity) {
          sum += Math.pow(10, lufs / 10);
          count++;
        }
      }

      if (count === 0) return -Infinity;
      return 10 * Math.log10(sum / count);
    }

    /**
     * Inicia la medición
     */
    start() {
      if (this.isRunning) return;
      this.isRunning = true;
      // Hardware débil: medir con menos frecuencia (×2.6) — el medidor LUFS/loudness se actualiza
      // más despacio pero el sonido es idéntico; solo se reduce la carga de análisis en main-thread.
      const lowEnd = typeof window.isLowEndDevice === "function" && window.isLowEndDevice();
      const intervalMs = this.updateInterval * 1000 * (lowEnd ? 2.6 : 1);
      this.intervalId = setInterval(() => this.update(), intervalMs);
    }

    /**
     * Detiene la medición
     */
    stop() {
      this.isRunning = false;
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    }

    /**
     * Resetea las mediciones
     */
    reset() {
      this.momentaryBuffer = [];
      this.shortTermBuffer = [];
      this.sumaIntegradaLineal = 0;
      this.lecturasIntegradas = 0;
      this.momentaryLUFS = -Infinity;
      this.shortTermLUFS = -Infinity;
      this.integratedLUFS = -Infinity;
      this.truePeak = -Infinity;
    }

    /**
     * Obtiene todas las mediciones
     */
    getReadings() {
      return {
        momentary: this.momentaryLUFS,
        shortTerm: this.shortTermLUFS,
        integrated: this.integratedLUFS,
        truePeak: this.truePeak,
        // Loudness range (simplificado)
        range: Math.abs(this.shortTermLUFS - this.integratedLUFS)
      };
    }

    connect(destination) {
      // Pass-through: el meter no modifica la señal
      this.input.connect(destination);
    }

    disconnect() {
      this.input.disconnect();
    }
  }

  // ============================================
  // STEREO WIDENER - Mid/Side Processing
  // ============================================

  /**
   * Procesador Mid/Side para control de imagen estéreo
   */
  class StereoWidener {
    constructor(audioContext) {
      this.ctx = audioContext;

      // Necesitamos un splitter y merger para procesar canales
      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();

      this.splitter = this.ctx.createChannelSplitter(2);
      this.merger = this.ctx.createChannelMerger(2);

      // Gains para Mid y Side
      this.leftGain = this.ctx.createGain();
      this.rightGain = this.ctx.createGain();

      // Mid = (L + R) / 2
      // Side = (L - R) / 2
      // Para recrear: L = Mid + Side, R = Mid - Side

      this.midGain = this.ctx.createGain();
      this.sideGain = this.ctx.createGain();

      this.midGain.gain.value = 1.0;
      this.sideGain.gain.value = 1.0;

      // Width: 0 = mono, 1 = normal, 2 = extra wide
      this.width = 1.0;

      // Bass mono (mono-izar frecuencias bajas)
      this.bassMonoEnabled = true;
      this.bassMonoFreq = 120;

      // Filtros para bass mono
      this.lowPassL = this.ctx.createBiquadFilter();
      this.lowPassL.type = 'lowpass';
      this.lowPassL.frequency.value = this.bassMonoFreq;

      this.lowPassR = this.ctx.createBiquadFilter();
      this.lowPassR.type = 'lowpass';
      this.lowPassR.frequency.value = this.bassMonoFreq;

      this.highPassL = this.ctx.createBiquadFilter();
      this.highPassL.type = 'highpass';
      this.highPassL.frequency.value = this.bassMonoFreq;

      this.highPassR = this.ctx.createBiquadFilter();
      this.highPassR.type = 'highpass';
      this.highPassR.frequency.value = this.bassMonoFreq;

      // Gain para mezclar bajos en mono
      this.bassMonoGain = this.ctx.createGain();
      this.bassMonoGain.gain.value = 0.5;

      this._buildSignalPath();
    }

    _buildSignalPath() {
      // Conectar input al splitter
      this.input.connect(this.splitter);

      // Proceso simplificado de width
      // Para width real necesitaríamos AudioWorklet, pero esto funciona
      this.splitter.connect(this.leftGain, 0);
      this.splitter.connect(this.rightGain, 1);

      // Si bass mono está habilitado, filtrar bajos
      if (this.bassMonoEnabled) {
        // Altos van con width
        this.leftGain.connect(this.highPassL);
        this.rightGain.connect(this.highPassR);

        this.highPassL.connect(this.merger, 0, 0);
        this.highPassR.connect(this.merger, 0, 1);

        // Bajos van a mono
        this.leftGain.connect(this.lowPassL);
        this.rightGain.connect(this.lowPassR);

        this.lowPassL.connect(this.bassMonoGain);
        this.lowPassR.connect(this.bassMonoGain);

        this.bassMonoGain.connect(this.merger, 0, 0);
        this.bassMonoGain.connect(this.merger, 0, 1);
      } else {
        this.leftGain.connect(this.merger, 0, 0);
        this.rightGain.connect(this.merger, 0, 1);
      }

      this.merger.connect(this.output);
    }

    /**
     * Establece el width estéreo
     * @param {number} width - 0 = mono, 1 = normal, 2 = extra wide
     */
    setWidth(width) {
      this.width = Math.max(0, Math.min(2, width));

      // Ajustar gains para simular width
      // Width < 1: reducir diferencia L-R (más mono)
      // Width > 1: aumentar diferencia L-R (más wide)
      const midLevel = 2 - this.width; // 1 cuando width=1
      const sideLevel = this.width; // 1 cuando width=1

      // Aplicar como cross-feed inverso
      const time = this.ctx.currentTime;

      // Para width > 1, exageramos la diferencia
      if (this.width > 1) {
        const exaggeration = (this.width - 1) * 0.3;
        this.leftGain.gain.setTargetAtTime(1 + exaggeration, time, 0.01);
        this.rightGain.gain.setTargetAtTime(1 + exaggeration, time, 0.01);
      } else {
        // Para width < 1, mezclamos hacia mono
        const mono = 1 - this.width;
        this.leftGain.gain.setTargetAtTime(1 - mono * 0.5, time, 0.01);
        this.rightGain.gain.setTargetAtTime(1 - mono * 0.5, time, 0.01);
      }
    }

    /**
     * Establece la frecuencia de corte para bass mono
     */
    setBassMonoFreq(freq) {
      this.bassMonoFreq = freq;
      const time = this.ctx.currentTime;
      this.lowPassL.frequency.setTargetAtTime(freq, time, 0.01);
      this.lowPassR.frequency.setTargetAtTime(freq, time, 0.01);
      this.highPassL.frequency.setTargetAtTime(freq, time, 0.01);
      this.highPassR.frequency.setTargetAtTime(freq, time, 0.01);
    }

    /**
     * Habilita/deshabilita bass mono
     */
    setBassMonoEnabled(enabled) {
      this.bassMonoEnabled = enabled;
      const time = this.ctx.currentTime;
      this.bassMonoGain.gain.setTargetAtTime(enabled ? 0.5 : 0, time, 0.01);
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }
  }

  // ============================================
  // LOOKAHEAD LIMITER
  // ============================================

  /**
   * Limitador con lookahead para evitar clipping
   * Usa delay para "ver" los picos antes de que lleguen
   */
  class LookaheadLimiter {
    constructor(audioContext) {
      this.ctx = audioContext;

      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();

      // Threshold y ceiling
      this.threshold = -1.0; // dB
      this.ceiling = -0.3; // dB (true peak ceiling)
      this.release = 0.1; // segundos

      // Lookahead delay (5ms típico)
      this.lookaheadTime = 0.005;
      this.delayNode = this.ctx.createDelay(0.1);
      this.delayNode.delayTime.value = this.lookaheadTime;

      // Compressor configurado como limiter
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = this.threshold;
      this.limiter.knee.value = 0; // Hard knee
      this.limiter.ratio.value = 20; // Ratio alto = limiting
      this.limiter.attack.value = 0.001; // Attack muy rápido
      this.limiter.release.value = this.release;

      // Gain de salida para ceiling
      this.ceilingGain = this.ctx.createGain();
      const ceilingLinear = Math.pow(10, this.ceiling / 20);
      this.ceilingGain.gain.value = ceilingLinear;

      // Conectar: input -> delay -> limiter -> ceiling -> output
      this.input.connect(this.delayNode);
      this.delayNode.connect(this.limiter);
      this.limiter.connect(this.ceilingGain);
      this.ceilingGain.connect(this.output);

      // Medición de gain reduction
      this.gainReduction = 0;
    }

    /**
     * Establece el threshold
     */
    setThreshold(dB) {
      this.threshold = Math.max(-40, Math.min(0, dB));
      this.limiter.threshold.setTargetAtTime(this.threshold, this.ctx.currentTime, 0.01);
    }

    /**
     * Establece el ceiling (nivel máximo de salida)
     */
    setCeiling(dB) {
      this.ceiling = Math.max(-6, Math.min(0, dB));
      const ceilingLinear = Math.pow(10, this.ceiling / 20);
      this.ceilingGain.gain.setTargetAtTime(ceilingLinear, this.ctx.currentTime, 0.01);
    }

    /**
     * Establece el release
     */
    setRelease(seconds) {
      this.release = Math.max(0.01, Math.min(1, seconds));
      this.limiter.release.setTargetAtTime(this.release, this.ctx.currentTime, 0.01);
    }

    /**
     * Obtiene la reducción de ganancia actual
     */
    getGainReduction() {
      return this.limiter.reduction;
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }
  }

  // ============================================
  // AUTO GAIN STAGING
  // ============================================

  /**
   * Normalización automática de niveles antes del master
   */
  class AutoGainStaging {
    constructor(audioContext) {
      this.ctx = audioContext;

      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();

      // Analyser para medir nivel
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;

      // Gain automático
      this.autoGain = this.ctx.createGain();
      this.autoGain.gain.value = 1.0;

      // Target level (-18 dBFS es típico para headroom)
      this.targetLevel = -18;
      this.maxGain = 12; // dB máximo de boost
      this.minGain = -12; // dB mínimo de cut

      // Conectar
      this.input.connect(this.analyser);
      this.input.connect(this.autoGain);
      this.autoGain.connect(this.output);

      // Buffer para análisis
      this.dataArray = new Float32Array(this.analyser.fftSize);

      // Estado
      this.currentGain = 0; // dB
      this.isEnabled = false;
      this.intervalId = null;
    }

    /**
     * Calcula el nivel RMS actual en dB
     */
    getCurrentLevel() {
      this.analyser.getFloatTimeDomainData(this.dataArray);

      let sumSquares = 0;
      for (let i = 0; i < this.dataArray.length; i++) {
        sumSquares += this.dataArray[i] * this.dataArray[i];
      }
      const rms = Math.sqrt(sumSquares / this.dataArray.length);

      if (rms <= 0) return -Infinity;
      return 20 * Math.log10(rms);
    }

    /**
     * Actualiza el gain automático
     */
    update() {
      const currentLevel = this.getCurrentLevel();

      if (currentLevel === -Infinity || currentLevel < -60) {
        return; // Silencio, no ajustar
      }

      // Calcular gain necesario
      const neededGain = this.targetLevel - currentLevel;

      // Limitar el rango
      const clampedGain = Math.max(this.minGain, Math.min(this.maxGain, neededGain));

      // Suavizar el cambio (no cambiar más de 0.5 dB por update)
      const maxChange = 0.5;
      const diff = clampedGain - this.currentGain;
      const smoothedGain = this.currentGain + Math.max(-maxChange, Math.min(maxChange, diff));

      this.currentGain = smoothedGain;

      // Aplicar gain
      const linearGain = Math.pow(10, this.currentGain / 20);
      this.autoGain.gain.setTargetAtTime(linearGain, this.ctx.currentTime, 0.1);
    }

    /**
     * Inicia el auto gain staging
     */
    start() {
      if (this.isEnabled) return;
      this.isEnabled = true;
      // En hardware débil, analizar cada ~280ms en vez de 100ms: el auto-gain reacciona algo
      // más lento (imperceptible) pero el grafo y el sonido NO cambian — solo baja el coste de
      // análisis en el hilo principal, que es donde se atasca el equipo flojo.
      const lowEnd = typeof window.isLowEndDevice === "function" && window.isLowEndDevice();
      this.intervalId = setInterval(() => this.update(), lowEnd ? 280 : 100);
    }

    /**
     * Detiene el auto gain staging
     */
    stop() {
      this.isEnabled = false;
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    }

    /**
     * Resetea a gain unitario
     */
    reset() {
      this.currentGain = 0;
      this.autoGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.01);
    }

    /**
     * Establece el nivel objetivo
     */
    setTargetLevel(dB) {
      this.targetLevel = Math.max(-30, Math.min(-6, dB));
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }
  }

  // ============================================
  // MASTERING CHAIN - Cadena Completa
  // ============================================

  /**
   * Cadena de mastering completa con todos los procesadores
   */
  class MasteringChain {
    constructor(audioContext) {
      this.ctx = audioContext;

      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();

      // Crear procesadores
      this.autoGainStaging = new AutoGainStaging(this.ctx);
      this.stereoWidener = new StereoWidener(this.ctx);
      this.multibandComp = typeof MultibandCompressor !== 'undefined'
        ? new MultibandCompressor(this.ctx)
        : null;
      this.limiter = new LookaheadLimiter(this.ctx);
      this.lufsMeter = new LUFSMeter(this.ctx);

      // EQ maestro (3 bandas)
      this.eqLow = this.ctx.createBiquadFilter();
      this.eqLow.type = 'lowshelf';
      this.eqLow.frequency.value = 100;
      this.eqLow.gain.value = 0;

      this.eqMid = this.ctx.createBiquadFilter();
      this.eqMid.type = 'peaking';
      this.eqMid.frequency.value = 1000;
      this.eqMid.Q.value = 0.7;
      this.eqMid.gain.value = 0;

      this.eqHigh = this.ctx.createBiquadFilter();
      this.eqHigh.type = 'highshelf';
      this.eqHigh.frequency.value = 8000;
      this.eqHigh.gain.value = 0;

      // Estado
      this.isEnabled = true;
      this.currentProfile = 'neutral';

      this._buildChain();
    }

    _buildChain() {
      // Cadena: input -> autoGain -> EQ -> stereoWidener -> multiband -> limiter -> meter -> output
      this.input.connect(this.autoGainStaging.input);
      this.autoGainStaging.connect(this.eqLow);
      this.eqLow.connect(this.eqMid);
      this.eqMid.connect(this.eqHigh);
      this.eqHigh.connect(this.stereoWidener.input);

      if (this.multibandComp) {
        this.stereoWidener.connect(this.multibandComp.input);
        this.multibandComp.connect(this.limiter.input);
      } else {
        this.stereoWidener.connect(this.limiter.input);
      }

      this.limiter.connect(this.lufsMeter.input);
      this.lufsMeter.connect(this.output);
    }

    /**
     * Aplica un perfil de mastering por género
     */
    applyProfile(genre) {
      const profile = MASTERING_PROFILES[genre] || MASTERING_PROFILES.neutral;
      this.currentProfile = genre;

      const time = this.ctx.currentTime;

      // EQ
      this.eqLow.gain.setTargetAtTime(profile.eqLow || 0, time, 0.01);
      this.eqMid.gain.setTargetAtTime(profile.eqMid || 0, time, 0.01);
      this.eqHigh.gain.setTargetAtTime(profile.eqHigh || 0, time, 0.01);

      // Stereo width
      this.stereoWidener.setWidth(profile.stereoWidth || 1.0);
      this.stereoWidener.setBassMonoFreq(profile.bassMonoFreq || 120);

      // Multiband compressor
      if (this.multibandComp && profile.multiband) {
        this.multibandComp.setLowBand(profile.multiband.low);
        this.multibandComp.setMidBand(profile.multiband.mid);
        this.multibandComp.setHighBand(profile.multiband.high);
      }

      // Limiter
      this.limiter.setThreshold(profile.limiterThreshold || -1);
      this.limiter.setCeiling(profile.limiterCeiling || -0.3);

      // Target LUFS
      this.targetLUFS = profile.targetLUFS || -14;

      console.log(`[MasteringChain] Applied profile: ${genre}`);
    }

    /**
     * Obtiene las lecturas actuales
     */
    getReadings() {
      return {
        lufs: this.lufsMeter.getReadings(),
        gainReduction: this.limiter.getGainReduction(),
        multibandReduction: this.multibandComp ? this.multibandComp.getReduction() : null,
        currentProfile: this.currentProfile
      };
    }

    /**
     * Inicia la medición y auto-gain
     */
    start() {
      this.lufsMeter.start();
      this.autoGainStaging.start();
    }

    /**
     * Detiene la medición y auto-gain
     */
    stop() {
      this.lufsMeter.stop();
      this.autoGainStaging.stop();
    }

    /**
     * Habilita/deshabilita la cadena
     */
    setEnabled(enabled) {
      this.isEnabled = enabled;
      if (enabled) {
        this.enable();
      } else {
        this.bypass();
      }
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }

    /**
     * Retorna el nodo de entrada para conectar audio
     */
    getInputNode() {
      return this.input;
    }

    /**
     * Retorna el nodo de salida para conectar al destino
     */
    getOutputNode() {
      return this.output;
    }

    /**
     * Configura el género (wrapper para applyProfile)
     */
    setGenre(genre) {
      this.applyProfile(genre);
    }

    /**
     * Habilita la cadena de mastering
     */
    enable() {
      this.isEnabled = true;
      this.output.gain.setTargetAtTime(1, this.ctx.currentTime, 0.01);
      this.start();
    }

    /**
     * Bypass de la cadena de mastering
     */
    bypass() {
      this.isEnabled = false;
      this.stop();
    }

    /**
     * Obtiene las lecturas LUFS actuales
     */
    getLUFS() {
      if (this.lufsMeter && typeof this.lufsMeter.getReadings === 'function') {
        return this.lufsMeter.getReadings();
      }
      return {
        momentary: -23,
        shortTerm: -23,
        integrated: -23
      };
    }
  }

  // ============================================
  // MASTERING PROFILES POR GÉNERO
  // ============================================

  const MASTERING_PROFILES = {
    // === NEUTRAL ===
    neutral: {
      eqLow: 0, eqMid: 0, eqHigh: 0,
      stereoWidth: 1.0,
      bassMonoFreq: 120,
      limiterThreshold: -1,
      limiterCeiling: -0.3,
      targetLUFS: -14,
      multiband: {
        low: { threshold: -20, ratio: 3, attack: 0.01, release: 0.15, gain: 1.0 },
        mid: { threshold: -18, ratio: 2.5, attack: 0.005, release: 0.1, gain: 1.0 },
        high: { threshold: -15, ratio: 2, attack: 0.002, release: 0.08, gain: 1.0 }
      }
    },

    // === ELECTRÓNICA ===
    house: {
      eqLow: 1.5, eqMid: -0.5, eqHigh: 1.0,
      stereoWidth: 1.1,
      bassMonoFreq: 150,
      limiterThreshold: -1.5,
      limiterCeiling: -0.3,
      targetLUFS: -12,
      multiband: {
        low: { threshold: -18, ratio: 4, attack: 0.01, release: 0.12, gain: 1.1 },
        mid: { threshold: -16, ratio: 2.5, attack: 0.005, release: 0.1, gain: 1.0 },
        high: { threshold: -14, ratio: 2, attack: 0.002, release: 0.08, gain: 1.05 }
      }
    },
    // FUSIÓN (2026-08-28): electro-funk de club CON instrumentos reales encima, así que su
    // máster vive entre house y techno pero sin escarbar los medios como ellos: ahí es
    // donde tienen el cuerpo el cello, el clavinet y los metales. eqMid −0,6 en vez del
    // −1,0 de techno abre hueco al kick sin borrar a la banda. El ancho estéreo tampoco es
    // el de techno (0,95, casi mono y enfocado): una banda ocupa lados. LUFS −11, entre el
    // −12 de house y el −10 de techno: pega en pista sin aplastar lo tocado.
    fusion: {
      eqLow: 1.8, eqMid: -0.6, eqHigh: 0.9,
      stereoWidth: 1.08,
      bassMonoFreq: 160,
      limiterThreshold: -1.2,
      limiterCeiling: -0.3,
      targetLUFS: -11,
      multiband: {
        low: { threshold: -17, ratio: 4.5, attack: 0.009, release: 0.11, gain: 1.12 },
        mid: { threshold: -17, ratio: 2.8, attack: 0.005, release: 0.09, gain: 1.0 },
        high: { threshold: -14, ratio: 2.2, attack: 0.002, release: 0.08, gain: 1.02 }
      }
    },
    techno: {
      eqLow: 2.0, eqMid: -1.0, eqHigh: 0.5,
      stereoWidth: 0.95, // Más mono/focused
      bassMonoFreq: 180,
      limiterThreshold: -1,
      limiterCeiling: -0.2,
      targetLUFS: -10,
      multiband: {
        low: { threshold: -16, ratio: 5, attack: 0.008, release: 0.1, gain: 1.15 },
        mid: { threshold: -18, ratio: 3, attack: 0.005, release: 0.08, gain: 0.95 },
        high: { threshold: -16, ratio: 2.5, attack: 0.002, release: 0.06, gain: 1.0 }
      }
    },
    hardtechno: {
      // Mastering hardtechno: antes estaba extremadamente agresivo (ratio
      // 6:1 bass, mid cut -1.5, limiter -0.5) aplastando percusion y
      // pareciendo "baja". Ahora dinamica razonable con la densidad tipica
      // del genero. Si el usuario quiere max loudness puede subir el gain
      // manual, aqui priorizamos que la percusion respire.
      eqLow: 1.8, eqMid: -0.3, eqHigh: 0.8,
      stereoWidth: 0.95,
      bassMonoFreq: 180,
      limiterThreshold: -1.5,
      limiterCeiling: -0.3,
      targetLUFS: -11,
      multiband: {
        low: { threshold: -18, ratio: 3, attack: 0.008, release: 0.10, gain: 1.10 },
        mid: { threshold: -18, ratio: 2.5, attack: 0.005, release: 0.08, gain: 1.05 },
        high: { threshold: -15, ratio: 2, attack: 0.002, release: 0.06, gain: 1.05 }
      }
    },
    trance: {
      eqLow: 1.0, eqMid: 0.5, eqHigh: 2.0,
      stereoWidth: 1.3, // Wide para pads
      bassMonoFreq: 120,
      limiterThreshold: -1.5,
      limiterCeiling: -0.3,
      targetLUFS: -11,
      multiband: {
        low: { threshold: -20, ratio: 3, attack: 0.01, release: 0.15, gain: 1.05 },
        mid: { threshold: -16, ratio: 2.5, attack: 0.005, release: 0.1, gain: 1.1 },
        high: { threshold: -12, ratio: 2, attack: 0.002, release: 0.1, gain: 1.15 }
      }
    },
    dubstep: {
      eqLow: 3.0, eqMid: -1.0, eqHigh: 1.5,
      stereoWidth: 1.2,
      bassMonoFreq: 100, // Sub bass muy bajo
      limiterThreshold: -0.5,
      limiterCeiling: -0.1,
      targetLUFS: -9,
      multiband: {
        low: { threshold: -12, ratio: 6, attack: 0.005, release: 0.08, gain: 1.3 },
        mid: { threshold: -16, ratio: 4, attack: 0.003, release: 0.06, gain: 1.0 },
        high: { threshold: -14, ratio: 3, attack: 0.001, release: 0.05, gain: 1.1 }
      }
    },
    trap: {
      eqLow: 3.5, eqMid: -0.5, eqHigh: 2.0,
      stereoWidth: 1.15,
      bassMonoFreq: 80, // 808 muy bajo
      limiterThreshold: -1,
      limiterCeiling: -0.2,
      targetLUFS: -10,
      multiband: {
        low: { threshold: -10, ratio: 8, attack: 0.008, release: 0.1, gain: 1.4 },
        mid: { threshold: -18, ratio: 2.5, attack: 0.005, release: 0.1, gain: 0.95 },
        high: { threshold: -12, ratio: 3, attack: 0.002, release: 0.06, gain: 1.2 }
      }
    },
    drumandbass: {
      eqLow: 2.0, eqMid: 0, eqHigh: 1.5,
      stereoWidth: 1.1,
      bassMonoFreq: 140,
      limiterThreshold: -1,
      limiterCeiling: -0.2,
      targetLUFS: -10,
      multiband: {
        low: { threshold: -16, ratio: 5, attack: 0.005, release: 0.06, gain: 1.15 },
        mid: { threshold: -18, ratio: 3, attack: 0.003, release: 0.05, gain: 1.0 },
        high: { threshold: -14, ratio: 2.5, attack: 0.001, release: 0.04, gain: 1.1 }
      }
    },

    // === ROCK/BANDA ===
    rock: {
      eqLow: 1.5, eqMid: 1.0, eqHigh: 1.5,
      stereoWidth: 1.2,
      bassMonoFreq: 100,
      limiterThreshold: -2,
      limiterCeiling: -0.5,
      targetLUFS: -12,
      multiband: {
        low: { threshold: -22, ratio: 3, attack: 0.015, release: 0.15, gain: 1.0 },
        mid: { threshold: -18, ratio: 2.5, attack: 0.01, release: 0.12, gain: 1.1 },
        high: { threshold: -16, ratio: 2, attack: 0.005, release: 0.1, gain: 1.05 }
      }
    },
    punk: {
      eqLow: 1.0, eqMid: 2.0, eqHigh: 1.0,
      stereoWidth: 1.0,
      bassMonoFreq: 120,
      limiterThreshold: -1,
      limiterCeiling: -0.3,
      targetLUFS: -10,
      multiband: {
        low: { threshold: -20, ratio: 3.5, attack: 0.01, release: 0.1, gain: 1.0 },
        mid: { threshold: -16, ratio: 3, attack: 0.008, release: 0.08, gain: 1.2 },
        high: { threshold: -16, ratio: 2.5, attack: 0.003, release: 0.06, gain: 1.0 }
      }
    },
    funk: {
      eqLow: 2.8, eqMid: 1.0, eqHigh: 2.2,
      stereoWidth: 1.0,
      bassMonoFreq: 120,
      limiterThreshold: -1.5,
      limiterCeiling: -0.3,
      targetLUFS: -11,
      multiband: {
        low: { threshold: -20, ratio: 3.5, attack: 0.012, release: 0.12, gain: 1.1 },
        mid: { threshold: -18, ratio: 2.5, attack: 0.008, release: 0.1, gain: 1.05 },
        high: { threshold: -16, ratio: 2, attack: 0.004, release: 0.08, gain: 1.05 }
      }
    },
    reggae: {
      eqLow: 2.5, eqMid: -0.5, eqHigh: 0.5,
      stereoWidth: 1.05,
      bassMonoFreq: 100,
      limiterThreshold: -2,
      limiterCeiling: -0.5,
      targetLUFS: -14,
      multiband: {
        low: { threshold: -18, ratio: 4, attack: 0.015, release: 0.2, gain: 1.2 },
        mid: { threshold: -20, ratio: 2, attack: 0.01, release: 0.15, gain: 0.95 },
        high: { threshold: -18, ratio: 1.5, attack: 0.005, release: 0.12, gain: 0.9 }
      }
    },

    // === AMBIENT/CHILL ===
    lofi: {
      eqLow: 0.5, eqMid: -1.0, eqHigh: -1.5,
      stereoWidth: 1.1,
      bassMonoFreq: 100,
      limiterThreshold: -3,
      limiterCeiling: -1,
      targetLUFS: -16,
      multiband: {
        low: { threshold: -24, ratio: 2, attack: 0.02, release: 0.2, gain: 1.0 },
        mid: { threshold: -22, ratio: 1.5, attack: 0.015, release: 0.15, gain: 0.95 },
        high: { threshold: -24, ratio: 1.5, attack: 0.01, release: 0.12, gain: 0.85 }
      }
    },
    ambient: {
      eqLow: -0.5, eqMid: 0.2, eqHigh: 0.8,
      stereoWidth: 1.6, // Muy wide
      bassMonoFreq: 85,
      limiterThreshold: -2.5,
      limiterCeiling: -0.5,
      targetLUFS: -17,
      multiband: {
        low: { threshold: -26, ratio: 1.5, attack: 0.03, release: 0.3, gain: 1.0 },
        mid: { threshold: -24, ratio: 1.5, attack: 0.02, release: 0.25, gain: 1.0 },
        high: { threshold: -22, ratio: 1.5, attack: 0.015, release: 0.2, gain: 1.1 }
      }
    },
    // LOS SIETE «DE SERIE» (2026-10-27, auditoría de géneros): caían a `neutral` (−14 LUFS, ratio 3, el target de
    // club). Country, gospel, rnb y disco son bandas: target de banda (−12/−13), compresión media, cuerpo. Cinematic,
    // orchestral, classical y nativeamerican son acústicos con dinámica: target bajo, ratio suave, ancho.
    country: {
      eqLow: 0.8, eqMid: 0.6, eqHigh: 1.5,
      stereoWidth: 1.05,
      bassMonoFreq: 110,
      limiterThreshold: -1.5, limiterCeiling: -0.3,
      targetLUFS: -13,
      multiband: {
        low: { threshold: -22, ratio: 2.2, attack: 0.015, release: 0.15, gain: 1.0 },
        mid: { threshold: -20, ratio: 2.0, attack: 0.01, release: 0.12, gain: 1.02 },
        high: { threshold: -18, ratio: 1.8, attack: 0.005, release: 0.1, gain: 1.05 }
      }
    },
    gospel: {
      eqLow: 1.0, eqMid: 0.8, eqHigh: 1.2,
      stereoWidth: 1.2,
      bassMonoFreq: 110,
      limiterThreshold: -1.5, limiterCeiling: -0.3,
      targetLUFS: -13,
      multiband: {
        low: { threshold: -22, ratio: 2.0, attack: 0.015, release: 0.18, gain: 1.0 },
        mid: { threshold: -20, ratio: 2.0, attack: 0.012, release: 0.15, gain: 1.0 },
        high: { threshold: -18, ratio: 1.8, attack: 0.006, release: 0.12, gain: 1.03 }
      }
    },
    rnb: {
      eqLow: 1.8, eqMid: 0.2, eqHigh: 1.0,
      stereoWidth: 1.1,
      bassMonoFreq: 100,
      limiterThreshold: -1.5, limiterCeiling: -0.3,
      targetLUFS: -12,
      multiband: {
        low: { threshold: -20, ratio: 2.8, attack: 0.012, release: 0.14, gain: 1.08 },
        mid: { threshold: -19, ratio: 2.2, attack: 0.01, release: 0.12, gain: 1.0 },
        high: { threshold: -17, ratio: 1.8, attack: 0.005, release: 0.1, gain: 1.02 }
      }
    },
    disco: {
      eqLow: 2.2, eqMid: 0.4, eqHigh: 2.0,
      stereoWidth: 1.15,
      bassMonoFreq: 110,
      limiterThreshold: -1.5, limiterCeiling: -0.3,
      targetLUFS: -12,
      multiband: {
        low: { threshold: -20, ratio: 3.0, attack: 0.012, release: 0.12, gain: 1.08 },
        mid: { threshold: -18, ratio: 2.4, attack: 0.008, release: 0.1, gain: 1.04 },
        high: { threshold: -16, ratio: 2.0, attack: 0.004, release: 0.08, gain: 1.05 }
      }
    },
    orchestral: {
      eqLow: 0.0, eqMid: 0.3, eqHigh: 1.0,
      stereoWidth: 1.5,
      bassMonoFreq: 80,
      limiterThreshold: -2.5, limiterCeiling: -0.5,
      targetLUFS: -18,
      multiband: {
        low: { threshold: -26, ratio: 1.4, attack: 0.03, release: 0.3, gain: 1.0 },
        mid: { threshold: -24, ratio: 1.4, attack: 0.02, release: 0.25, gain: 1.0 },
        high: { threshold: -22, ratio: 1.4, attack: 0.015, release: 0.2, gain: 1.03 }
      }
    },
    classical: {
      eqLow: -0.3, eqMid: 0.3, eqHigh: 0.8,
      stereoWidth: 1.45,
      bassMonoFreq: 80,
      limiterThreshold: -2.5, limiterCeiling: -0.5,
      targetLUFS: -19,
      multiband: {
        low: { threshold: -26, ratio: 1.3, attack: 0.035, release: 0.32, gain: 1.0 },
        mid: { threshold: -24, ratio: 1.3, attack: 0.025, release: 0.28, gain: 1.0 },
        high: { threshold: -22, ratio: 1.3, attack: 0.02, release: 0.22, gain: 1.02 }
      }
    },
    cinematic: {
      eqLow: 1.0, eqMid: 0.2, eqHigh: 1.2,
      stereoWidth: 1.5,
      bassMonoFreq: 70,
      limiterThreshold: -2.0, limiterCeiling: -0.5,
      targetLUFS: -16,
      multiband: {
        low: { threshold: -24, ratio: 1.6, attack: 0.025, release: 0.28, gain: 1.04 },
        mid: { threshold: -22, ratio: 1.5, attack: 0.02, release: 0.22, gain: 1.0 },
        high: { threshold: -20, ratio: 1.5, attack: 0.012, release: 0.18, gain: 1.04 }
      }
    },
    nativeamerican: {
      eqLow: 0.3, eqMid: 0.0, eqHigh: 0.8,
      stereoWidth: 1.4,
      bassMonoFreq: 80,
      limiterThreshold: -2.5, limiterCeiling: -0.5,
      targetLUFS: -17,
      multiband: {
        low: { threshold: -26, ratio: 1.3, attack: 0.035, release: 0.32, gain: 1.0 },
        mid: { threshold: -24, ratio: 1.3, attack: 0.025, release: 0.28, gain: 1.0 },
        high: { threshold: -22, ratio: 1.3, attack: 0.02, release: 0.22, gain: 1.02 }
      }
    },
    // ACUSTICO — cantautor. Caía a `neutral` (-14 LUFS, ratio 3): un target de club para
    // una guitarra y una voz, o sea comprimirle justo lo que le da la vida. Se modela sobre
    // ambient porque los dos son dinámicos, pero MÁS ESTRECHO (1.15 frente a 1.6: aquí no
    // hay pad envolvente, hay una persona delante de un micro), con el grave mono más abajo
    // —el contrabajo es acústico y no necesita el corte alto de un sub sintético— y ratios
    // de 1.3, el más suave del archivo: el multibanda aquí solo debe contener picos de púa.
    acustico: {
      eqLow: -0.3, eqMid: 0.3, eqHigh: 0.6,
      stereoWidth: 1.15,
      bassMonoFreq: 70,
      limiterThreshold: -2.5,
      limiterCeiling: -0.5,
      targetLUFS: -16,
      multiband: {
        low: { threshold: -26, ratio: 1.3, attack: 0.035, release: 0.32, gain: 1.0 },
        mid: { threshold: -24, ratio: 1.3, attack: 0.025, release: 0.28, gain: 1.0 },
        high: { threshold: -22, ratio: 1.3, attack: 0.02, release: 0.22, gain: 1.0 }
      }
    },

    // === HARDCORE ===
    hardstyle: {
      eqLow: 2.0, eqMid: 0, eqHigh: 2.0,
      stereoWidth: 1.15,
      bassMonoFreq: 160,
      limiterThreshold: -0.5,
      limiterCeiling: -0.1,
      targetLUFS: -8,
      multiband: {
        low: { threshold: -14, ratio: 6, attack: 0.005, release: 0.08, gain: 1.2 },
        mid: { threshold: -16, ratio: 4, attack: 0.003, release: 0.06, gain: 1.0 },
        high: { threshold: -12, ratio: 3.5, attack: 0.001, release: 0.05, gain: 1.15 }
      }
    },
    gabber: {
      eqLow: 3.0, eqMid: -1.0, eqHigh: 0.5,
      stereoWidth: 0.85, // Más mono
      bassMonoFreq: 200,
      limiterThreshold: 0,
      limiterCeiling: 0,
      targetLUFS: -6, // Máximo loud
      multiband: {
        low: { threshold: -10, ratio: 10, attack: 0.003, release: 0.05, gain: 1.3 },
        mid: { threshold: -14, ratio: 5, attack: 0.002, release: 0.04, gain: 1.0 },
        high: { threshold: -14, ratio: 4, attack: 0.001, release: 0.03, gain: 1.0 }
      }
    },
    industrial: {
      eqLow: 2.5, eqMid: 0.5, eqHigh: 1.5,
      stereoWidth: 1.0,
      bassMonoFreq: 150,
      limiterThreshold: -0.5,
      limiterCeiling: -0.2,
      targetLUFS: -9,
      multiband: {
        low: { threshold: -14, ratio: 5, attack: 0.005, release: 0.08, gain: 1.2 },
        mid: { threshold: -16, ratio: 4, attack: 0.003, release: 0.06, gain: 1.1 },
        high: { threshold: -14, ratio: 3, attack: 0.002, release: 0.05, gain: 1.05 }
      }
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // PORTADOS DESDE AUTO_COMPOSER_MULTIBAND_PROFILES (2026-07-29)
    // ───────────────────────────────────────────────────────────────────────────
    // Entre los perfiles de arriba y los alias de abajo quedaban 14 géneros sin
    // perfil: caían a `neutral`, así que encender PRO_MASTERING les habría dado un
    // mastering genérico y el A/B habría concluido "suena peor" cuando lo que pasaba
    // es que no tenían perfil.
    //
    // De dónde sale cada número (nada inventado a ojo):
    //  · multiband thresholds/ratios/gains → de AUTO_COMPOSER_MULTIBAND_PROFILES
    //    (src/config/auto-composer.js), la tabla de 40 géneros que nunca llegó a
    //    sonar por su vía pero cuyo CONTENIDO sí está pensado. Aquí por fin se usa.
    //  · eqLow/eqMid/eqHigh → del perfil de tono del propio género
    //    (TONE_OVERRIDES + TONE_PROFILE_EXTENSIONS), que es donde vive su color.
    //  · stereoWidth / bassMonoFreq / limiter / targetLUFS → del hermano musical ya
    //    presente aquí (rock, funk, trap, reggae, neutral), ajustado por carácter.
    //  · attack/release → por familia: banda lenta y respirada, urbano rápido,
    //    acústico el más lento (comprimir rápido un cante o un violín lo estrangula).
    //
    // targetLUFS de los acústicos a −14 a propósito: el motor ya trata los géneros
    // con instrumentos reales más flojos que los electrónicos, y aplastarlos aquí
    // desharía eso.

    // ── Rock y derivados (base: rock) ────────────────────────────────────────
    hardrock: {
      eqLow: 1.2, eqMid: 0.6, eqHigh: 1.0,
      stereoWidth: 1.15, bassMonoFreq: 100,
      limiterThreshold: -1.8, limiterCeiling: -0.4, targetLUFS: -11,
      multiband: {
        low: { threshold: -26, ratio: 4.5, attack: 0.015, release: 0.15, gain: 1.15 },
        mid: { threshold: -21, ratio: 3.8, attack: 0.008, release: 0.12, gain: 1.02 },
        high: { threshold: -17, ratio: 3.2, attack: 0.004, release: 0.1, gain: 1.05 }
      }
    },
    // Grunge: lo contrario del metal moderno — que RESPIRE. Menos techo, más dinámica.
    grunge: {
      eqLow: 1.2, eqMid: 0.72, eqHigh: 0.9,
      stereoWidth: 1.1, bassMonoFreq: 100,
      limiterThreshold: -2.0, limiterCeiling: -0.5, targetLUFS: -12,
      multiband: {
        low: { threshold: -28, ratio: 5, attack: 0.015, release: 0.16, gain: 1.18 },
        mid: { threshold: -22, ratio: 4, attack: 0.008, release: 0.13, gain: 0.92 },
        high: { threshold: -18, ratio: 3.2, attack: 0.004, release: 0.1, gain: 0.98 }
      }
    },
    // Metal: estrecho a propósito (stereoWidth 1.05). El muro de guitarras se
    // desmorona si lo abres: la pegada del metal es CENTRADA.
    metal: {
      eqLow: 2.0, eqMid: 1.0, eqHigh: 1.0,
      stereoWidth: 1.05, bassMonoFreq: 110,
      limiterThreshold: -1.0, limiterCeiling: -0.3, targetLUFS: -10,
      multiband: {
        low: { threshold: -32, ratio: 6, attack: 0.012, release: 0.12, gain: 1.2 },
        mid: { threshold: -26, ratio: 5, attack: 0.006, release: 0.1, gain: 1.05 },
        high: { threshold: -20, ratio: 4, attack: 0.003, release: 0.08, gain: 1.1 }
      }
    },
    funkrock: {
      eqLow: 1.2, eqMid: 1.3, eqHigh: 1.2,
      stereoWidth: 1.05, bassMonoFreq: 110,
      limiterThreshold: -1.5, limiterCeiling: -0.3, targetLUFS: -11,
      multiband: {
        low: { threshold: -22, ratio: 3.5, attack: 0.012, release: 0.12, gain: 1.05 },
        mid: { threshold: -18, ratio: 3, attack: 0.006, release: 0.1, gain: 1.08 },
        high: { threshold: -14, ratio: 2.6, attack: 0.003, release: 0.08, gain: 1.05 }
      }
    },

    // ── Urbanos (base: trap) ─────────────────────────────────────────────────
    // El 808 de drill baja más que ningún otro: bassMono a 70 Hz para no volverlo mono
    // justo donde vive.
    drill: {
      eqLow: 2.2, eqMid: -1.0, eqHigh: 0.8,
      stereoWidth: 1.1, bassMonoFreq: 70,
      limiterThreshold: -1.0, limiterCeiling: -0.2, targetLUFS: -10,
      multiband: {
        low: { threshold: -30, ratio: 5.5, attack: 0.008, release: 0.1, gain: 1.25 },
        mid: { threshold: -24, ratio: 4, attack: 0.005, release: 0.09, gain: 0.9 },
        high: { threshold: -18, ratio: 3, attack: 0.002, release: 0.07, gain: 1.0 }
      }
    },
    reggaeton: {
      eqLow: 2.0, eqMid: -0.5, eqHigh: 1.0,
      stereoWidth: 1.1, bassMonoFreq: 85,
      limiterThreshold: -1.0, limiterCeiling: -0.25, targetLUFS: -10,
      multiband: {
        low: { threshold: -26, ratio: 4.5, attack: 0.008, release: 0.1, gain: 1.15 },
        mid: { threshold: -20, ratio: 3.5, attack: 0.005, release: 0.09, gain: 0.95 },
        high: { threshold: -16, ratio: 2.8, attack: 0.002, release: 0.07, gain: 1.0 }
      }
    },
    // Afrobeats: más AIRE que el resto de urbanos (percusión viva, no 808 seco).
    afrobeats: {
      eqLow: 1.0, eqMid: 0.5, eqHigh: 1.0,
      stereoWidth: 1.15, bassMonoFreq: 95,
      limiterThreshold: -1.5, limiterCeiling: -0.3, targetLUFS: -11,
      multiband: {
        low: { threshold: -24, ratio: 4, attack: 0.01, release: 0.12, gain: 1.1 },
        mid: { threshold: -18, ratio: 3, attack: 0.006, release: 0.1, gain: 1.0 },
        high: { threshold: -14, ratio: 2.5, attack: 0.003, release: 0.08, gain: 1.05 }
      }
    },

    // ── Synthwave: los 80 son ANCHOS (chorus, plates, panning) ───────────────
    synthwave: {
      eqLow: 1.0, eqMid: 1.0, eqHigh: 1.8,
      stereoWidth: 1.3, bassMonoFreq: 110,
      limiterThreshold: -1.5, limiterCeiling: -0.3, targetLUFS: -12,
      multiband: {
        low: { threshold: -22, ratio: 3.5, attack: 0.01, release: 0.14, gain: 1.05 },
        mid: { threshold: -16, ratio: 2.8, attack: 0.005, release: 0.1, gain: 1.05 },
        high: { threshold: -12, ratio: 2.2, attack: 0.002, release: 0.08, gain: 1.1 }
      }
    },

    // ── Dub y derivados (base: reggae) — graves y espacio, sin apretar ───────
    asiandub: {
      eqLow: 1.8, eqMid: -0.5, eqHigh: 1.0,
      stereoWidth: 1.1, bassMonoFreq: 90,
      limiterThreshold: -1.5, limiterCeiling: -0.4, targetLUFS: -12,
      multiband: {
        low: { threshold: -26, ratio: 4.5, attack: 0.015, release: 0.18, gain: 1.15 },
        mid: { threshold: -20, ratio: 3.5, attack: 0.008, release: 0.14, gain: 1.0 },
        high: { threshold: -16, ratio: 3, attack: 0.004, release: 0.1, gain: 1.0 }
      }
    },
    raggamuffin: {
      eqLow: 2.0, eqMid: -0.3, eqHigh: 0.8,
      stereoWidth: 1.05, bassMonoFreq: 95,
      limiterThreshold: -1.5, limiterCeiling: -0.4, targetLUFS: -12,
      multiband: {
        low: { threshold: -25, ratio: 4.5, attack: 0.015, release: 0.18, gain: 1.15 },
        mid: { threshold: -20, ratio: 3, attack: 0.008, release: 0.14, gain: 1.0 },
        high: { threshold: -16, ratio: 2.5, attack: 0.004, release: 0.1, gain: 0.95 }
      }
    },

    // ── Acústicos y étnicos ──────────────────────────────────────────────────
    // Releases largos y LUFS −14: comprimir rápido un cante, un violín o un oud los
    // estrangula, y este motor ya trata a los instrumentos reales más flojos a
    // propósito. Aplastarlos aquí desharía esa decisión.
    // arabic es el único de los 14 sin eq propio en los perfiles de tono: se le da un
    // realce suave de graves y de aire, dejando los medios donde viven oud y ney.
    arabic: {
      eqLow: 0.8, eqMid: 0.3, eqHigh: 1.2,
      stereoWidth: 1.1, bassMonoFreq: 110,
      limiterThreshold: -2.0, limiterCeiling: -0.5, targetLUFS: -14,
      multiband: {
        low: { threshold: -18, ratio: 2.5, attack: 0.02, release: 0.2, gain: 0.95 },
        mid: { threshold: -14, ratio: 2.2, attack: 0.01, release: 0.16, gain: 1.1 },
        high: { threshold: -10, ratio: 2, attack: 0.005, release: 0.12, gain: 1.15 }
      }
    },
    flamenco: {
      eqLow: 0.9, eqMid: 0.0, eqHigh: 1.7,
      stereoWidth: 1.1, bassMonoFreq: 110,
      limiterThreshold: -2.0, limiterCeiling: -0.5, targetLUFS: -14,
      multiband: {
        low: { threshold: -20, ratio: 3, attack: 0.02, release: 0.2, gain: 1.05 },
        mid: { threshold: -15, ratio: 2.5, attack: 0.01, release: 0.16, gain: 1.0 },
        high: { threshold: -11, ratio: 2, attack: 0.005, release: 0.12, gain: 1.05 }
      }
    },
    // Manouche: el más dinámico de todos (la pompe y el picado son puro transitorio).
    gypsyswing: {
      eqLow: 1.2, eqMid: 0.0, eqHigh: 1.6,
      stereoWidth: 1.05, bassMonoFreq: 110,
      limiterThreshold: -2.5, limiterCeiling: -0.5, targetLUFS: -14,
      multiband: {
        low: { threshold: -20, ratio: 3, attack: 0.025, release: 0.22, gain: 1.05 },
        mid: { threshold: -15, ratio: 2.5, attack: 0.012, release: 0.18, gain: 1.0 },
        high: { threshold: -11, ratio: 2, attack: 0.006, release: 0.14, gain: 1.05 }
      }
    },
    // Balkan beats: fanfarria con pegada — acústico, pero de fiesta, no de sala.
    balkanbeats: {
      eqLow: 1.6, eqMid: 0.0, eqHigh: 1.4,
      stereoWidth: 1.1, bassMonoFreq: 100,
      limiterThreshold: -1.5, limiterCeiling: -0.4, targetLUFS: -12,
      multiband: {
        low: { threshold: -22, ratio: 3.5, attack: 0.015, release: 0.16, gain: 1.1 },
        mid: { threshold: -16, ratio: 3, attack: 0.008, release: 0.13, gain: 1.0 },
        high: { threshold: -12, ratio: 2.5, attack: 0.004, release: 0.1, gain: 1.05 }
      }
    }
  };

  // Añadir más géneros como alias
  MASTERING_PROFILES.dnb = MASTERING_PROFILES.drumandbass;
  MASTERING_PROFILES.jungle = MASTERING_PROFILES.drumandbass;
  MASTERING_PROFILES.ska = MASTERING_PROFILES.reggae;
  MASTERING_PROFILES.goa = MASTERING_PROFILES.trance;
  MASTERING_PROFILES.psytrance = MASTERING_PROFILES.trance;
  MASTERING_PROFILES.progressive = MASTERING_PROFILES.house;
  MASTERING_PROFILES.deephouse = MASTERING_PROFILES.house;
  MASTERING_PROFILES.techhouse = MASTERING_PROFILES.techno;
  MASTERING_PROFILES.minimal = MASTERING_PROFILES.techno;
  MASTERING_PROFILES.electro = MASTERING_PROFILES.techno;
  MASTERING_PROFILES.frenchcore = MASTERING_PROFILES.gabber;
  MASTERING_PROFILES.hardcore = MASTERING_PROFILES.hardstyle;
  MASTERING_PROFILES.eurodance = MASTERING_PROFILES.trance;
  MASTERING_PROFILES.futurebass = MASTERING_PROFILES.dubstep;
  MASTERING_PROFILES.ukgarage = MASTERING_PROFILES.house;
  MASTERING_PROFILES.jerseyclub = MASTERING_PROFILES.house;
  MASTERING_PROFILES.footwork = MASTERING_PROFILES.trap;
  MASTERING_PROFILES.italo = MASTERING_PROFILES.house;
  MASTERING_PROFILES.dark = MASTERING_PROFILES.industrial;
  MASTERING_PROFILES.acid = MASTERING_PROFILES.techno;
  MASTERING_PROFILES.breakbeat = MASTERING_PROFILES.drumandbass;
  MASTERING_PROFILES.mixed = MASTERING_PROFILES.neutral;

  // ============================================
  // EXPORTACIÓN
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LUFSMeter,
      StereoWidener,
      LookaheadLimiter,
      AutoGainStaging,
      MasteringChain,
      MASTERING_PROFILES
    };
  }

  if (typeof window !== 'undefined') {
    window.LUFSMeter = LUFSMeter;
    window.StereoWidener = StereoWidener;
    window.LookaheadLimiter = LookaheadLimiter;
    window.AutoGainStaging = AutoGainStaging;
    window.MasteringChain = MasteringChain;
    window.MASTERING_PROFILES = MASTERING_PROFILES;
  }

  console.log('[MasteringChain] Módulo cargado - Mastering profesional disponible');

})();
