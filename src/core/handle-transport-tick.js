/**
 * AUTO-MIGRATED: handleTransportWorkletTick (Fase 3)
 */
(function() {
  'use strict';

  function handleTransportWorkletTick(data) {
    if (!state.playing || !data || data.type !== "tick") return;
    // Mismo motivo que en scheduler.js: mientras exporta offline, solo compone el export.
    if (window.__exportOfflineEnCurso === true) return;
    const step = Math.max(0, Math.min(STEPS - 1, Number(data.step)));
    const time = Number(data.time);
    if (!Number.isFinite(step) || !Number.isFinite(time)) return;
    const absoluteStep = Number(data.absoluteStep);
    const loopAllowsWrap = Boolean(arrangementState?.enabled && arrangementState?.loopEnabled);
    if (Number.isFinite(absoluteStep)) {
      const normalizedAbsoluteStep = Math.max(0, Math.floor(absoluteStep));
      if (!loopAllowsWrap && normalizedAbsoluteStep < lastTransportAbsoluteTick) {
        return;
      }
      lastTransportAbsoluteTick = normalizedAbsoluteStep;
    }
    // El worklet cuenta el transporte entero y el arreglo se toca por ventanas: el cabezal es lo que va desde que empezó
    // la vigente (run-bar-maintenance.js). Con el paso del transporte a pelo, pasada la primera vuelta se buscaban los
    // clips más allá del final del arreglo y la ventana se volvía a abrir en cada compás.
    const inicioDeLaVentana = loopAllowsWrap ? 0 : Math.max(0, Number(state.autoComposerWindowStartBar) || 0) * STEPS;
    const pasoDelArreglo = absoluteStep >= inicioDeLaVentana ? absoluteStep - inicioDeLaVentana : absoluteStep;
    const fallbackBar = Number.isFinite(absoluteStep) ? Math.floor(pasoDelArreglo / STEPS) : null;
    const fallbackStepInBar = Number.isFinite(absoluteStep) ? (absoluteStep % STEPS) : step;
    const barFromTick = fallbackBar === null ? Number(data.bar) : fallbackBar;
    const resolvedBar = Number.isFinite(barFromTick) ? barFromTick : (Number.isFinite(fallbackBar) ? fallbackBar : 0);
    const resolvedStepInBar = Number.isFinite(fallbackStepInBar) ? fallbackStepInBar : step;
    // Sincroniza el contador absoluto con la fuente real del transporte (worklet),
    // incluyendo wraps de loop en arrangement.
    if (Number.isFinite(absoluteStep)) {
      state.playbackStepCounter = Math.max(0, Math.floor(pasoDelArreglo));
    }
    // El worklet mantiene el reloj con precisión, pero el callback MessagePort
    // vuelve al hilo principal y puede llegar tarde si hay GC, render o carga de
    // bancos. Un AudioBufferSourceNode con un start en el pasado queda mudo;
    // reanclar solo esos ticks tardíos evita el dropout sin alterar los normales.
    const now = Number(audioCtx?.currentTime);
    const safeTime = Number.isFinite(now) ? Math.max(time, now + 0.003) : time;
    if (safeTime > time && typeof window !== 'undefined') {
      window.__transportLateTickCount = (window.__transportLateTickCount || 0) + 1;
    }
    runSequencerStep(step, safeTime);

    // Transiciones de sección: el tick vive DENTRO de runSequencerStep desde la
    // unificación 2026-07-09 (aquí solo corría con el worklet, que está apagado
    // por dropouts → la percusión de transición llevaba muerta). No duplicar.

    // Emitir evento TICK a ArrangementHub para sincronización de subsistemas
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.emit(ArrangementHub.EVENTS.TICK, {
        step: step,
        bar: resolvedBar,
        time: time,
        bpm: state.bpm
      });
  
      // Emitir AUTODJ_TICK si AutoDJ está activo (para theremin, sawblade, etc.)
      if (state.autoComposerEnabled && ArrangementHub.EVENTS.AUTODJ_TICK) {
        ArrangementHub.emit(ArrangementHub.EVENTS.AUTODJ_TICK, {
          step: step,
          bar: resolvedBar,
          energy: state.autoComposerIntensity || 0.5
        });
      }
    }
  
    // Actualizar playhead del arrangement
    // SIEMPRE actualizar bar counter y playhead cuando el panel esté visible
    if (typeof arrangementState !== "undefined") {
      arrangementState.currentBar = resolvedBar;
      arrangementState.currentStep = step;
      // Actualizar playhead siempre que el elemento exista (panel visible)
      if (document.getElementById("arrangementPlayhead")) {
        updateArrangementPlayhead(resolvedStepInBar, {
          absoluteStep: pasoDelArreglo,
          audioTime: time,
        });
      }
  
      // Leer y aplicar automation si está habilitada
      if (typeof automationState !== "undefined" && automationState.mode !== 'OFF') {
        applyAutomationAtPosition(resolvedBar, resolvedStepInBar);
      }
  
      // === PROCESAR PUNCH IN/OUT ===
      // Activa/desactiva grabación automáticamente según el rango configurado
      if (typeof processPunchInOutTick === "function") {
        processPunchInOutTick(resolvedBar, resolvedStepInBar);
      }
    }
  }

  window.handleTransportWorkletTick = handleTransportWorkletTick;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] handleTransportWorkletTick cargado');
})();
