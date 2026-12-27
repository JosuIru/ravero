/**
 * AUTO-MIGRATED: startMasterMeteringLoop (Fase 3)
 */
(function() {
  'use strict';

  function startMasterMeteringLoop() {
    if (meterRafId) cancelAnimationFrame(meterRafId);
    if (!meterVisibilityBound) {
      meterVisibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          if (meterRafId) cancelAnimationFrame(meterRafId);
          meterRafId = null;
          return;
        }
        startMasterMeteringLoop();
      });
      // Despierta con el audio (se para solo cuando el audio duerme callado: ver draw).
      document.addEventListener("audioContextResumed", () => {
        if (!meterRafId) startMasterMeteringLoop();
      });
    }
    if (document.hidden) return;
    meterLastFrameAt = 0;
    const draw = (now) => {
      if (document.hidden) {
        meterRafId = null;
        return;
      }
      const budget = getPerformanceRuntimeBudget();
      const playingFps = budget.meterPlayingFps;
      const idleFps = budget.meterIdleFps;
      // Durante reproducción a BPM alto, reducir frecuencia de actualización para evitar cortes
      const highBpmPlaying = state.playing && (Number(state.bpm) || 120) > 130;
      const effectivePlayingFps = highBpmPlaying ? Math.max(4, playingFps * 0.5) : playingFps;
      const targetMs = state.playing ? (1000 / effectivePlayingFps) : (1000 / idleFps);
      // CALLADO Y CON EL AUDIO DORMIDO NO HAY NADA QUE MEDIR (2026-12-09): el medidor ya pinta el reposo una sola
      // vez (meterIdleDrawn), pero el bucle seguía despertándose ~14 veces por segundo toda la pausa (y bajo Ravero,
      // sm-active, ni se pinta). Pinta ese reposo, si toca, se para y vuelve con el evento audioContextResumed.
      if (!state.playing && window.audioCtx && window.audioCtx.state !== 'running') {
        updateMasterMeterUi();
        meterRafId = null;
        return;
      }
      if (meterLastFrameAt && now - meterLastFrameAt < targetMs) {
        // Dormir hasta que toque el próximo frame útil en vez de re-despertar a 60 fps
        // solo para decidir "aún no" (jank de fondo en móvil: N bucles × 60 wakeups/s).
        meterRafId = null;
        setTimeout(() => {
          if (meterRafId === null && !document.hidden) meterRafId = requestAnimationFrame(draw);
        }, Math.max(16, targetMs - (now - meterLastFrameAt)));
        return;
      }
      meterLastFrameAt = now;
      updateMasterMeterUi();
      meterRafId = requestAnimationFrame(draw);
    };
    draw(performance.now());
  }

  window.startMasterMeteringLoop = startMasterMeteringLoop;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startMasterMeteringLoop cargado');
})();
