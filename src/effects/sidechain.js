/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - Sidechain Compressor                  ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Efecto "ducking" sincronizado con el kick para EDM                      ║
 * ║  - Detecta transientes del kick mediante envelope follower               ║
 * ║  - Reduce ganancia de otros instrumentos ("pumping")                     ║
 * ║  - Sincronizable con tempo para curvas perfectas                         ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
  'use strict';

  // ============================================
  // CLASE: SidechainCompressor
  // ============================================

  class SidechainCompressor {
    /**
     * @param {AudioContext} audioContext
     * @param {Object} options
     */
    constructor(audioContext, options = {}) {
      this.ctx = audioContext;

      // Parámetros de sidechain
      this.amount = options.amount ?? 0.7;        // Profundidad del ducking (0-1)
      this.attack = options.attack ?? 0.001;      // Tiempo de ataque en segundos
      this.release = options.release ?? 0.15;     // Tiempo de release en segundos
      this.threshold = options.threshold ?? 0.3;  // Umbral de detección (0-1)
      this.enabled = options.enabled ?? true;

      // Nodos de audio
      this.inputNode = this.ctx.createGain();      // Entrada del audio a comprimir
      this.sidechainInput = this.ctx.createGain(); // Entrada del sidechain (kicks)
      this.outputNode = this.ctx.createGain();     // Salida comprimida
      this.duckingGain = this.ctx.createGain();    // Nodo que aplica la reducción

      // Analyser para detectar transientes
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0;

      // Buffer para análisis
      this.envelopeBuffer = new Float32Array(this.analyser.fftSize);
      this.currentEnvelope = 0;
      this.targetGain = 1;

      // Estado de procesamiento
      this._animationId = null;
      this._isProcessing = false;

      // Conectar cadena de audio
      this._buildAudioGraph();
    }

    _buildAudioGraph() {
      // Cadena principal: input -> duckingGain -> output
      this.inputNode.connect(this.duckingGain);
      this.duckingGain.connect(this.outputNode);
      this.duckingGain.gain.value = 1;

      // Cadena de sidechain: sidechainInput -> analyser
      this.sidechainInput.connect(this.analyser);
    }

    // ============================================
    // CONTROL
    // ============================================

    start() {
      if (this._isProcessing) return;
      this._isProcessing = true;
      this._processEnvelope();
    }

    stop() {
      this._isProcessing = false;
      if (this._animationId) {
        cancelAnimationFrame(this._animationId);
        this._animationId = null;
      }
      // Restaurar ganancia
      this.duckingGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
    }

    _processEnvelope() {
      if (!this._isProcessing || !this.enabled) {
        // Desactivado no hay ducking que calcular: re-chequear con calma en vez de
        // despertar el hilo a 60 fps para no hacer nada (jank de fondo en móvil).
        this._animationId = null;
        setTimeout(() => {
          if (this._animationId === null) this._animationId = requestAnimationFrame(() => this._processEnvelope());
        }, 500);
        return;
      }

      // Obtener datos del analyser
      this.analyser.getFloatTimeDomainData(this.envelopeBuffer);

      // Calcular RMS del buffer para detección de envolvente
      let sumSquares = 0;
      for (let i = 0; i < this.envelopeBuffer.length; i++) {
        sumSquares += this.envelopeBuffer[i] * this.envelopeBuffer[i];
      }
      const rmsLevel = Math.sqrt(sumSquares / this.envelopeBuffer.length);

      // Detectar si el nivel supera el umbral
      const isTriggered = rmsLevel > this.threshold;

      // PERF: solo reprogramar el AudioParam cuando el objetivo cambia. Antes se
      // llamaba setTargetAtTime ~60×/s (cada frame de rAF) aunque el estado no
      // cambiara. targetGain captura tanto isTriggered como cambios de amount.
      const targetGain = isTriggered ? (1 - this.amount) : 1;
      if (targetGain !== this._lastScheduledGain) {
        this._lastScheduledGain = targetGain;
        this.targetGain = targetGain;
        this.duckingGain.gain.setTargetAtTime(
          targetGain,
          this.ctx.currentTime,
          isTriggered ? this.attack : this.release
        );
      }

      // Continuar procesamiento
      this._animationId = requestAnimationFrame(() => this._processEnvelope());
    }

    // ============================================
    // PARÁMETROS
    // ============================================

    setAmount(value) {
      this.amount = Math.max(0, Math.min(1, value));
    }

    setAttack(value) {
      this.attack = Math.max(0.0001, Math.min(0.1, value));
    }

    setRelease(value) {
      this.release = Math.max(0.01, Math.min(1, value));
    }

    setThreshold(value) {
      this.threshold = Math.max(0.01, Math.min(1, value));
    }

    setEnabled(value) {
      this.enabled = !!value;
      if (!this.enabled) {
        this.duckingGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.01);
      }
    }

    /**
     * Configura el sidechain para un tempo específico
     * @param {number} bpm - Beats por minuto
     * @param {string} division - División musical para el release
     */
    syncToTempo(bpm, division = '1/4') {
      const beatDuration = 60 / bpm; // Duración de un beat en segundos

      let releaseMultiplier = 1;
      switch (division) {
        case '1/1':
          releaseMultiplier = 4;
          break;
        case '1/2':
          releaseMultiplier = 2;
          break;
        case '1/4':
          releaseMultiplier = 1;
          break;
        case '1/8':
          releaseMultiplier = 0.5;
          break;
        case '1/16':
          releaseMultiplier = 0.25;
          break;
        default:
          releaseMultiplier = 1;
      }

      // El release típico de EDM es ~80% de la duración del beat
      this.release = beatDuration * releaseMultiplier * 0.8;
    }

    /**
     * Trigger manual del sidechain (para sincronización perfecta)
     * @param {number} time - Tiempo en segundos cuando triggear
     */
    trigger(time) {
      const triggerTime = time || this.ctx.currentTime;

      // Ataque rápido
      this.duckingGain.gain.setValueAtTime(
        1,
        triggerTime
      );
      this.duckingGain.gain.linearRampToValueAtTime(
        1 - this.amount,
        triggerTime + this.attack
      );

      // Release suave
      this.duckingGain.gain.setTargetAtTime(
        1,
        triggerTime + this.attack + 0.01,
        this.release * 0.3
      );
    }

    // ============================================
    // CONEXIÓN
    // ============================================

    /**
     * Conecta la salida del sidechain compressor
     * @param {AudioNode|AudioParam} destination
     */
    connect(destination) {
      this.outputNode.connect(destination);
      return this;
    }

    /**
     * Desconecta la salida
     */
    disconnect() {
      this.outputNode.disconnect();
    }

    /**
     * Obtiene el nodo de entrada principal (audio a comprimir)
     */
    get input() {
      return this.inputNode;
    }

    /**
     * Obtiene el nodo de entrada del sidechain (señal de control)
     */
    get sidechain() {
      return this.sidechainInput;
    }

    /**
     * Obtiene el nodo de salida
     */
    get output() {
      return this.outputNode;
    }

    /**
     * Obtiene la reducción de ganancia actual
     */
    getReduction() {
      return 1 - this.duckingGain.gain.value;
    }

    // ============================================
    // CLEANUP
    // ============================================

    dispose() {
      this.stop();
      this.inputNode.disconnect();
      this.sidechainInput.disconnect();
      this.duckingGain.disconnect();
      this.outputNode.disconnect();
      this.analyser.disconnect();
    }
  }

  // ============================================
  // CLASE: RhythmicSidechain (Sidechain automático)
  // ============================================

  class RhythmicSidechain {
    /**
     * Sidechain que se triggerea automáticamente al ritmo
     * @param {AudioContext} audioContext
     * @param {Object} options
     */
    constructor(audioContext, options = {}) {
      this.ctx = audioContext;

      // Configuración rítmica
      this.bpm = options.bpm ?? 120;
      this.division = options.division ?? '1/4';
      this.enabled = options.enabled ?? false;

      // Parámetros de curva
      this.amount = options.amount ?? 0.7;
      this.curveType = options.curveType ?? 'exponential'; // 'linear', 'exponential', 'logarithmic'

      // Nodos de audio
      this.inputNode = this.ctx.createGain();
      this.outputNode = this.ctx.createGain();
      this.duckingGain = this.ctx.createGain();

      // Estado de scheduling
      this._scheduledEvents = [];
      this._nextBeatTime = 0;
      this._lookAhead = 0.1; // segundos
      this._scheduleInterval = 25; // ms
      this._intervalId = null;

      // Conectar
      this.inputNode.connect(this.duckingGain);
      this.duckingGain.connect(this.outputNode);
    }

    start(startTime) {
      if (this._intervalId) return;

      this._nextBeatTime = startTime || this.ctx.currentTime;
      this._intervalId = setInterval(() => this._scheduler(), this._scheduleInterval);
    }

    stop() {
      if (this._intervalId) {
        clearInterval(this._intervalId);
        this._intervalId = null;
      }
      this.duckingGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
    }

    _scheduler() {
      if (!this.enabled) return;

      const beatDuration = this._getBeatDuration();

      while (this._nextBeatTime < this.ctx.currentTime + this._lookAhead) {
        this._schedulePump(this._nextBeatTime, beatDuration);
        this._nextBeatTime += beatDuration;
      }
    }

    _getBeatDuration() {
      const beatSeconds = 60 / this.bpm;

      switch (this.division) {
        case '1/1': return beatSeconds * 4;
        case '1/2': return beatSeconds * 2;
        case '1/4': return beatSeconds;
        case '1/8': return beatSeconds / 2;
        case '1/16': return beatSeconds / 4;
        default: return beatSeconds;
      }
    }

    _schedulePump(time, duration) {
      const attackTime = 0.005;
      const releaseTime = duration * 0.85;
      const minGain = 1 - this.amount;

      // Ataque instantáneo
      this.duckingGain.gain.setValueAtTime(1, time);
      this.duckingGain.gain.linearRampToValueAtTime(minGain, time + attackTime);

      // Release según tipo de curva
      if (this.curveType === 'exponential') {
        this.duckingGain.gain.setTargetAtTime(1, time + attackTime, releaseTime * 0.3);
      } else {
        this.duckingGain.gain.linearRampToValueAtTime(1, time + attackTime + releaseTime);
      }
    }

    setBpm(bpm) {
      this.bpm = Math.max(40, Math.min(300, bpm));
    }

    setDivision(division) {
      this.division = division;
    }

    setAmount(amount) {
      this.amount = Math.max(0, Math.min(1, amount));
    }

    setCurveType(curveType) {
      this.curveType = curveType;
    }

    setEnabled(enabled) {
      this.enabled = !!enabled;
      if (!enabled) {
        this.duckingGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
      }
    }

    connect(destination) {
      this.outputNode.connect(destination);
      return this;
    }

    disconnect() {
      this.outputNode.disconnect();
    }

    get input() {
      return this.inputNode;
    }

    get output() {
      return this.outputNode;
    }

    dispose() {
      this.stop();
      this.inputNode.disconnect();
      this.duckingGain.disconnect();
      this.outputNode.disconnect();
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SidechainCompressor, RhythmicSidechain };
  }

  if (typeof window !== 'undefined') {
    window.SidechainCompressor = SidechainCompressor;
    window.RhythmicSidechain = RhythmicSidechain;
  }

  console.log('[Sidechain] Módulo cargado (SidechainCompressor, RhythmicSidechain)');

})();
