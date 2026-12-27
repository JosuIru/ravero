/**
 * ============================================================================
 *  NEON GRID MIXER - Transport
 * ============================================================================
 *  Control centralizado del transport (play/stop) y tempo.
 *
 *  Responsabilidades:
 *  - Control de play/stop/toggle
 *  - Gestión de BPM y tempo
 *  - Estado del transport
 *  - Cálculos de timing musical
 *  - Información del transport worklet
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const MIN_BPM = 60;
  const MAX_BPM = 200;
  const STEPS_PER_BEAT = 4;
  const BEATS_PER_BAR = 4;
  const STEPS_PER_BAR = STEPS_PER_BEAT * BEATS_PER_BAR;

  // ============================================
  // UTILIDADES
  // ============================================

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  // ============================================
  // ESTADO DEL TRANSPORT
  // ============================================

  /**
   * Obtiene referencia segura al estado global
   * @returns {Object} Estado global o objeto vacío
   */
  function getStateRef() {
    return window.state || {};
  }

  /**
   * Verifica si el transport está reproduciendo
   * @returns {boolean} True si está reproduciendo
   */
  function isPlaying() {
    return Boolean(getStateRef().playing);
  }

  /**
   * Verifica si está grabando
   * @returns {boolean} True si está grabando
   */
  function isRecording() {
    const stateRef = getStateRef();
    return Boolean(stateRef.recording || stateRef.isRecording);
  }

  /**
   * Obtiene el step actual
   * @returns {number} Step actual (0-15 típicamente)
   */
  function getCurrentStep() {
    const stateRef = getStateRef();
    return Number(stateRef.currentStep || stateRef.step || 0);
  }

  /**
   * Obtiene el patrón actual
   * @returns {number} Índice del patrón actual (0-15)
   */
  function getCurrentPattern() {
    return Number(getStateRef().currentPattern || 0);
  }

  /**
   * Obtiene el estado completo del transport
   * @returns {Object} Estado del transport
   */
  function getTransportState() {
    const stateRef = getStateRef();

    return {
      playing: Boolean(stateRef.playing),
      recording: Boolean(stateRef.recording || stateRef.isRecording),
      currentStep: Number(stateRef.currentStep || stateRef.step || 0),
      currentPattern: Number(stateRef.currentPattern || 0),
      bpm: Number(stateRef.bpm || 120),
      patternLength: Number(stateRef.patternLength || 16),
      lookAheadMs: Number(stateRef.lookAheadMs || 25),
      metronomeEnabled: Boolean(stateRef.metronomeEnabled)
    };
  }

  // ============================================
  // CONTROL DEL TRANSPORT
  // ============================================

  /**
   * Inicia la reproducción
   * @param {Object} options - Opciones de inicio
   * @param {string} options.source - Fuente del inicio ('manual', 'ui', 'api', etc.)
   * @param {boolean} options.sync - Si debe sincronizar con Live (default true)
   */
  function play(options = {}) {
    // Delegar a la función global si existe
    if (typeof window.play === 'function') {
      window.play(options);
      return;
    }

    // Implementación básica de fallback
    const stateRef = getStateRef();
    if (stateRef.playing) return;

    stateRef.playing = true;
    stateRef.step = 0;
    stateRef.currentStep = 0;

    console.log('[Transport] Play iniciado');
  }

  /**
   * Detiene la reproducción
   * @param {Object} options - Opciones de parada
   * @param {string} options.source - Fuente de la parada
   * @param {boolean} options.sync - Si debe sincronizar con Live
   */
  function stop(options = {}) {
    // Delegar a la función global si existe
    if (typeof window.stop === 'function') {
      window.stop(options);
      return;
    }

    // Implementación básica de fallback
    const stateRef = getStateRef();
    stateRef.playing = false;

    console.log('[Transport] Stop');
  }

  /**
   * Alterna entre play y stop
   * @param {Object} options - Opciones
   */
  function toggle(options = {}) {
    if (isPlaying()) {
      stop(options);
    } else {
      play(options);
    }
  }

  /**
   * Pausa la reproducción (sin resetear posición)
   */
  function pause() {
    const stateRef = getStateRef();
    if (!stateRef.playing) return;

    // Guardar posición actual
    const currentPosition = getCurrentStep();
    stop({ source: 'pause' });

    // Restaurar posición para resume
    stateRef.pausedAtStep = currentPosition;
  }

  /**
   * Continúa desde la posición pausada
   */
  function resume() {
    const stateRef = getStateRef();
    if (stateRef.playing) return;

    // Restaurar posición si fue pausado
    if (stateRef.pausedAtStep !== undefined) {
      stateRef.step = stateRef.pausedAtStep;
      stateRef.currentStep = stateRef.pausedAtStep;
      delete stateRef.pausedAtStep;
    }

    play({ source: 'resume' });
  }

  // ============================================
  // CONTROL DE BPM
  // ============================================

  /**
   * Obtiene el BPM actual
   * @returns {number} BPM actual
   */
  function getBpm() {
    return clamp(Number(getStateRef().bpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || MIN_BPM), Math.max(MAX_BPM, (window.rangoTempoDelGenero?.techo?.() || 200)));   // techo por cara (auto-composer.js)
  }

  /**
   * Establece el BPM
   * @param {number} bpm - Nuevo BPM
   * @param {boolean} sync - Si debe sincronizar UI y worklet
   */
  function setBpm(bpm, sync = true) {
    const stateRef = getStateRef();
    const newBpm = clamp(Math.round(Number(bpm) || 120), (window.rangoTempoDelGenero?.suelo?.() || MIN_BPM), Math.max(MAX_BPM, (window.rangoTempoDelGenero?.techo?.() || 200)));

    stateRef.bpm = newBpm;

    // Sincronizar UI y transport worklet
    if (sync && typeof syncTempoUiAndTransport === 'function') {
      syncTempoUiAndTransport(true);
    }

    // Notificar al worklet directamente si está disponible
    if (hasWorkletTransport()) {
      const transportWorklet = typeof transportWorkletNode !== 'undefined' ? transportWorkletNode : null;
      if (transportWorklet) {
        transportWorklet.port.postMessage({ type: 'setBpm', bpm: newBpm });
      }
    }

    return newBpm;
  }

  /**
   * Aumenta el BPM
   * @param {number} amount - Cantidad a aumentar (default 1)
   */
  function increaseBpm(amount = 1) {
    return setBpm(getBpm() + amount);
  }

  /**
   * Disminuye el BPM
   * @param {number} amount - Cantidad a disminuir (default 1)
   */
  function decreaseBpm(amount = 1) {
    return setBpm(getBpm() - amount);
  }

  /**
   * Duplica el BPM (tap tempo double)
   */
  function doubleBpm() {
    return setBpm(Math.min(MAX_BPM, getBpm() * 2));
  }

  /**
   * Reduce el BPM a la mitad (tap tempo half)
   */
  function halfBpm() {
    return setBpm(Math.max(MIN_BPM, getBpm() / 2));
  }

  // ============================================
  // CÁLCULOS DE TIMING
  // ============================================

  /**
   * Calcula la duración de un step en segundos
   * @param {number} bpm - BPM (usa el actual si no se especifica)
   * @returns {number} Duración en segundos
   */
  function getStepDuration(bpm = null) {
    const actualBpm = bpm || getBpm();
    // Un step = 1/16 nota = 1/4 del beat
    return 60 / actualBpm / STEPS_PER_BEAT;
  }

  /**
   * Calcula la duración de un beat en segundos
   * @param {number} bpm - BPM (usa el actual si no se especifica)
   * @returns {number} Duración en segundos
   */
  function getBeatDuration(bpm = null) {
    const actualBpm = bpm || getBpm();
    return 60 / actualBpm;
  }

  /**
   * Calcula la duración de un compás/bar en segundos
   * @param {number} bpm - BPM (usa el actual si no se especifica)
   * @returns {number} Duración en segundos
   */
  function getBarDuration(bpm = null) {
    const actualBpm = bpm || getBpm();
    return (60 / actualBpm) * BEATS_PER_BAR;
  }

  /**
   * Convierte steps a tiempo en segundos
   * @param {number} steps - Número de steps
   * @param {number} bpm - BPM (usa el actual si no se especifica)
   * @returns {number} Tiempo en segundos
   */
  function stepsToTime(steps, bpm = null) {
    return steps * getStepDuration(bpm);
  }

  /**
   * Convierte tiempo en segundos a steps
   * @param {number} time - Tiempo en segundos
   * @param {number} bpm - BPM (usa el actual si no se especifica)
   * @returns {number} Número de steps
   */
  function timeToSteps(time, bpm = null) {
    return time / getStepDuration(bpm);
  }

  /**
   * Convierte bars a tiempo en segundos
   * @param {number} bars - Número de compases
   * @param {number} bpm - BPM
   * @returns {number} Tiempo en segundos
   */
  function barsToTime(bars, bpm = null) {
    return bars * getBarDuration(bpm);
  }

  /**
   * Convierte tiempo a bars
   * @param {number} time - Tiempo en segundos
   * @param {number} bpm - BPM
   * @returns {number} Número de compases
   */
  function timeToBars(time, bpm = null) {
    return time / getBarDuration(bpm);
  }

  // ============================================
  // TRANSPORT WORKLET
  // ============================================

  /**
   * Verifica si el transport worklet está disponible
   * @returns {boolean} True si está listo
   */
  function hasWorkletTransport() {
    const USE_TRANSPORT_WORKLET = typeof window.USE_TRANSPORT_WORKLET !== 'undefined'
      ? window.USE_TRANSPORT_WORKLET
      : true;

    const workletNode = typeof transportWorkletNode !== 'undefined' ? transportWorkletNode : null;
    const workletReady = typeof transportWorkletReady !== 'undefined' ? transportWorkletReady : false;

    return Boolean(USE_TRANSPORT_WORKLET && workletNode && workletReady);
  }

  /**
   * Obtiene información del transport worklet
   * @returns {Object} Información del worklet
   */
  function getWorkletInfo() {
    const workletReady = typeof transportWorkletReady !== 'undefined' ? transportWorkletReady : false;
    const workletLoading = typeof transportWorkletLoading !== 'undefined' ? transportWorkletLoading : false;

    return {
      available: hasWorkletTransport(),
      ready: workletReady,
      loading: workletLoading,
      mode: hasWorkletTransport() ? 'worklet' : 'fallback'
    };
  }

  // ============================================
  // INFORMACIÓN DE DIAGNÓSTICO
  // ============================================

  /**
   * Obtiene información completa del transport para debug
   * @returns {Object} Información de diagnóstico
   */
  function getTransportInfo() {
    const ctx = typeof audioCtx !== 'undefined' ? audioCtx : null;

    return {
      state: getTransportState(),
      timing: {
        stepDuration: getStepDuration(),
        beatDuration: getBeatDuration(),
        barDuration: getBarDuration()
      },
      worklet: getWorkletInfo(),
      audioContext: ctx ? {
        state: ctx.state,
        currentTime: ctx.currentTime,
        sampleRate: ctx.sampleRate
      } : null,
      constants: {
        MIN_BPM,
        MAX_BPM,
        STEPS_PER_BEAT,
        BEATS_PER_BAR,
        STEPS_PER_BAR
      }
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const Transport = {
    // Estado
    isPlaying,
    isRecording,
    getCurrentStep,
    getCurrentPattern,
    getTransportState,

    // Control
    play,
    stop,
    toggle,
    pause,
    resume,

    // BPM
    getBpm,
    setBpm,
    increaseBpm,
    decreaseBpm,
    doubleBpm,
    halfBpm,

    // Timing
    getStepDuration,
    getBeatDuration,
    getBarDuration,
    stepsToTime,
    timeToSteps,
    barsToTime,
    timeToBars,

    // Worklet
    hasWorkletTransport,
    getWorkletInfo,

    // Diagnóstico
    getTransportInfo,

    // Constantes
    MIN_BPM,
    MAX_BPM,
    STEPS_PER_BEAT,
    BEATS_PER_BAR,
    STEPS_PER_BAR,

    // Utilidades
    clamp
  };

  // Exportación dual
  window.Transport = Transport;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Transport;
  }

  console.log('[Transport] Módulo cargado');

})();
