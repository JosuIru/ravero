/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                   NEON GRID MIXER - Transport Subsystem                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Subsistema de transporte que responde a eventos del ArrangementHub.     ║
 * ║  Maneja scheduling, playback y sincronización con el worklet de audio.   ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function () {
  "use strict";

  // ============================================
  // ESTADO LOCAL
  // ============================================
  const transportState = {
    schedulerRunning: false,
    schedulerInterval: null,
    lastScheduledTime: 0,
    lookAheadMs: 25,
    scheduleAheadTimeSec: 0.1,
    nextStepTime: 0,
    stepDurationSec: 0,
    audioContext: null,
    transportWorklet: null,
    initialized: false,
  };

  // ============================================
  // INICIALIZACIÓN
  // ============================================

  /**
   * Inicializa el subsistema de transporte.
   * @param {AudioContext} audioContext - Contexto de audio
   * @param {AudioWorkletNode|null} worklet - Nodo del worklet de transporte (opcional)
   */
  function init(audioContext, worklet = null) {
    if (transportState.initialized) {
      console.warn("TransportSubsystem already initialized");
      return;
    }

    transportState.audioContext = audioContext;
    transportState.transportWorklet = worklet;

    // Suscribirse a eventos del Hub
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.on(ArrangementHub.EVENTS.PLAY, handlePlay);
      ArrangementHub.on(ArrangementHub.EVENTS.STOP, handleStop);
      ArrangementHub.on(ArrangementHub.EVENTS.PAUSE, handlePause);
      ArrangementHub.on(ArrangementHub.EVENTS.BPM_CHANGE, handleBpmChange);
      ArrangementHub.on(ArrangementHub.EVENTS.SEEK, handleSeek);
      ArrangementHub.on(ArrangementHub.EVENTS.LOOP_CHANGE, handleLoopChange);
    }

    transportState.initialized = true;
    console.log("TransportSubsystem initialized");
  }

  /**
   * Destruye el subsistema de transporte.
   */
  function destroy() {
    stopScheduler();

    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.off(ArrangementHub.EVENTS.PLAY, handlePlay);
      ArrangementHub.off(ArrangementHub.EVENTS.STOP, handleStop);
      ArrangementHub.off(ArrangementHub.EVENTS.PAUSE, handlePause);
      ArrangementHub.off(ArrangementHub.EVENTS.BPM_CHANGE, handleBpmChange);
      ArrangementHub.off(ArrangementHub.EVENTS.SEEK, handleSeek);
      ArrangementHub.off(ArrangementHub.EVENTS.LOOP_CHANGE, handleLoopChange);
    }

    transportState.initialized = false;
  }

  // ============================================
  // HANDLERS DE EVENTOS
  // ============================================

  function handlePlay(event) {
    console.log("TransportSubsystem: Play received", event);

    // Calcular duración del step basado en BPM actual
    const timeline = ArrangementHub.getTimeline();
    updateStepDuration(timeline.bpm);

    // Iniciar scheduler
    startScheduler();

    // Notificar al worklet si existe
    if (transportState.transportWorklet) {
      transportState.transportWorklet.port.postMessage({
        type: "play",
        currentTime: transportState.audioContext.currentTime,
      });
    }
  }

  function handleStop(event) {
    console.log("TransportSubsystem: Stop received", event);
    stopScheduler();

    if (transportState.transportWorklet) {
      transportState.transportWorklet.port.postMessage({
        type: "stop",
      });
    }
  }

  function handlePause(event) {
    console.log("TransportSubsystem: Pause received", event);
    stopScheduler();

    if (transportState.transportWorklet) {
      transportState.transportWorklet.port.postMessage({
        type: "pause",
      });
    }
  }

  function handleBpmChange(event) {
    console.log("TransportSubsystem: BPM change received", event);
    updateStepDuration(event.newBpm);

    if (transportState.transportWorklet) {
      transportState.transportWorklet.port.postMessage({
        type: "bpmChange",
        bpm: event.newBpm,
      });
    }
  }

  function handleSeek(event) {
    console.log("TransportSubsystem: Seek received", event);

    if (transportState.transportWorklet) {
      transportState.transportWorklet.port.postMessage({
        type: "seek",
        bar: event.to.bar,
        step: event.to.step,
      });
    }
  }

  function handleLoopChange(event) {
    console.log("TransportSubsystem: Loop change received", event);

    if (transportState.transportWorklet) {
      transportState.transportWorklet.port.postMessage({
        type: "loopChange",
        enabled: event.new.enabled,
        start: event.new.start,
        end: event.new.end,
      });
    }
  }

  // ============================================
  // SCHEDULER
  // ============================================

  function updateStepDuration(bpm) {
    // 16 steps por compás de 4/4 (semicorcheas)
    const beatsPerSecond = bpm / 60;
    const stepsPerBeat = 4; // 16 steps / 4 beats = 4 steps per beat
    transportState.stepDurationSec = 1 / (beatsPerSecond * stepsPerBeat);
  }

  function startScheduler() {
    if (transportState.schedulerRunning) return;

    // IMPORTANTE: No iniciar scheduler duplicado si app.js ya tiene uno corriendo.
    // El scheduler de app.js es el principal y ya emite ticks al Hub.
    // Este scheduler solo es necesario si no hay otro manejando el timing.
    if (typeof window !== 'undefined' && window.state?.timerId) {
      console.log("Scheduler skipped: app.js scheduler already running");
      return;
    }

    transportState.schedulerRunning = true;
    transportState.nextStepTime =
      transportState.audioContext.currentTime + 0.05;

    // Usar setInterval para el loop principal
    transportState.schedulerInterval = setInterval(
      schedulerLoop,
      transportState.lookAheadMs
    );

    console.log("Scheduler started");
  }

  function stopScheduler() {
    if (!transportState.schedulerRunning) return;

    transportState.schedulerRunning = false;

    if (transportState.schedulerInterval) {
      clearInterval(transportState.schedulerInterval);
      transportState.schedulerInterval = null;
    }

    console.log("Scheduler stopped");
  }

  function schedulerLoop() {
    if (!transportState.schedulerRunning) return;

    const currentTime = transportState.audioContext.currentTime;

    // Programar notas mientras estemos dentro del lookahead
    while (
      transportState.nextStepTime <
      currentTime + transportState.scheduleAheadTimeSec
    ) {
      // Emitir tick al Hub
      if (typeof ArrangementHub !== "undefined") {
        ArrangementHub.tick();
      }

      // Avanzar al siguiente step
      transportState.nextStepTime += transportState.stepDurationSec;
    }
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  /**
   * Obtiene el tiempo del siguiente step en segundos.
   * @returns {number}
   */
  function getNextStepTime() {
    return transportState.nextStepTime;
  }

  /**
   * Obtiene la duración de un step en segundos.
   * @returns {number}
   */
  function getStepDurationSec() {
    return transportState.stepDurationSec;
  }

  /**
   * Convierte barras a segundos basado en el BPM actual.
   * @param {number} bars - Número de barras
   * @returns {number} Segundos
   */
  function barsToSeconds(bars) {
    const stepsPerBar = 16; // Asumiendo 4/4
    return bars * stepsPerBar * transportState.stepDurationSec;
  }

  /**
   * Convierte segundos a barras basado en el BPM actual.
   * @param {number} seconds - Segundos
   * @returns {number} Barras
   */
  function secondsToBars(seconds) {
    const stepsPerBar = 16;
    return seconds / (stepsPerBar * transportState.stepDurationSec);
  }

  /**
   * Verifica si el scheduler está corriendo.
   * @returns {boolean}
   */
  function isRunning() {
    return transportState.schedulerRunning;
  }

  /**
   * Configura el lookAhead del scheduler.
   * @param {number} lookAheadMs - Millisegundos de lookahead
   * @param {number} scheduleAheadSec - Segundos de schedule ahead
   */
  function setSchedulerTiming(lookAheadMs, scheduleAheadSec) {
    transportState.lookAheadMs = lookAheadMs;
    transportState.scheduleAheadTimeSec = scheduleAheadSec;
  }

  // ============================================
  // EXPORTAR
  // ============================================
  const TransportSubsystem = {
    init,
    destroy,
    getNextStepTime,
    getStepDurationSec,
    barsToSeconds,
    secondsToBars,
    isRunning,
    setSchedulerTiming,
  };

  if (typeof window !== "undefined") {
    window.TransportSubsystem = TransportSubsystem;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = TransportSubsystem;
  }
})();
