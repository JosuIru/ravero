/**
 * AUTO-MIGRATED: startProfessionalMetering (Fase 3)
 */
(function() {
  'use strict';

  function startProfessionalMetering() {
    if (!audioCtx || !masterBus) return;
    // Reentrada: dos llamadores (init-professional-metering e init-performance-monitor)
    // podían arrancar DOS closures de updateMeters encadenando rAF a la vez — solo se
    // guardaba el último id, el otro bucle quedaba huérfano duplicando el coste.
    if (isMeteringActive) return;

    isMeteringActive = true;
    if (meteringVisibilitySleepTimerId) {
      clearTimeout(meteringVisibilitySleepTimerId);
      meteringVisibilitySleepTimerId = null;
    }
    ProfessionalMeter.init(audioCtx, masterBus);
    let updateMeterFn = getProfessionalMeterUpdateFn();
    if (!updateMeterFn) {
      console.warn("[Metering] update()/tick no disponible; se omite loop de metering.");
      isMeteringActive = false;
      return;
    }
  
    // Throttling guiado por presupuesto runtime para evitar jank en móvil.
    const budget = getPerformanceRuntimeBudget();
    const meteringTargetFps = Math.max(4, Number(budget.meterPlayingFps) || (IS_MOBILE_DEVICE ? 8 : 24));
    const meteringFrameMs = 1000 / meteringTargetFps;
    const meteringBackgroundFrameMs = 1000 / Math.max(1, Number(budget.meterIdleFps) || (IS_MOBILE_DEVICE ? 2 : 6));
    const meteringPassiveFrameMs = IS_MOBILE_DEVICE ? 1800 : Math.max(220, meteringBackgroundFrameMs * 2);
    let meteringLastFrameAt = 0;
  
    function updateMeters() {
      if (!isMeteringActive) return;
  
      const scheduleVisibilitySleep = (delayMs) => {
        if (meteringVisibilitySleepTimerId) return;
        meteringVisibilitySleepTimerId = setTimeout(() => {
          meteringVisibilitySleepTimerId = null;
          if (!isMeteringActive) return;
          meteringAnimationFrameId = requestAnimationFrame(updateMeters);
        }, delayMs);
      };
  
      if (document.hidden) {
        scheduleVisibilitySleep(IS_MOBILE_DEVICE ? 1200 : 700);
        return;
      }
  
      const now = performance.now();
      const meteringOutOfView = isWorkspacePanelOutOfView("metering");
      const meteringUiVisible = isPanelUiSurfaceVisible("metering");
      if (meteringOutOfView || !meteringUiVisible) {
        scheduleVisibilitySleep(state.playing ? (IS_MOBILE_DEVICE ? 480 : 260) : (IS_MOBILE_DEVICE ? 1400 : 900));
        return;
      }
      const renderMeteringUi = shouldRenderMeteringNow();
      // Durante reproducción a BPM alto, reducir drásticamente la frecuencia de metering
      const highBpmPlaying = state.playing && (Number(state.bpm) || 120) > 130;
      const playingFrameBudget = highBpmPlaying ? meteringBackgroundFrameMs * 2 : meteringFrameMs;
      const frameBudgetMs = renderMeteringUi
        ? playingFrameBudget
        : (state.playing ? meteringBackgroundFrameMs * 1.5 : meteringPassiveFrameMs);
      if (now - meteringLastFrameAt < frameBudgetMs) {
        // Dormir el resto del presupuesto en vez de re-despertar a 60 fps para nada
        // (reutiliza el mismo mecanismo de sleep que la rama de panel oculto).
        scheduleVisibilitySleep(Math.max(16, frameBudgetMs - (now - meteringLastFrameAt)));
        return;
      }
      meteringLastFrameAt = now;
  
      updateMeterFn = getProfessionalMeterUpdateFn();
      if (!updateMeterFn) {
        isMeteringActive = false;
        return;
      }
      updateMeterFn();
      // Durante reproducción, solo actualizar UI en frames pares para reducir carga DOM
      if (renderMeteringUi && (!state.playing || Math.floor(now / 100) % 2 === 0)) {
        updateMeterDisplay();
        if (!meteringOutOfView) ProfessionalMeter.drawSpectrum();
      }
  
      meteringAnimationFrameId = requestAnimationFrame(updateMeters);
    }
  
    updateMeters();
    devLog("Metering"," Professional metering started");
  }

  window.startProfessionalMetering = startProfessionalMetering;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startProfessionalMetering cargado');
})();
