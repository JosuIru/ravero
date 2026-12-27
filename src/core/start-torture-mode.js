/**
 * AUTO-MIGRATED: startTortureMode (Fase 3)
 */
(function() {
  'use strict';

  function startTortureMode(durationMs = TORTURE_MODE_DEFAULT_DURATION_MS) {
    if (tortureModeTimerId) {
      stopTortureMode("reinicio");
    }
    if (!state.playing) start({ sync: false });
    if (!audioCtx) {
      updateTortureModeStatus("audio no inicializado", "warn");
      return;
    }
    const safeDurationMs = Math.max(15000, Math.min(600000, Number(durationMs) || TORTURE_MODE_DEFAULT_DURATION_MS));
    tortureModeEndsAt = Date.now() + safeDurationMs;
    tortureModeStats = {
      startedAt: Date.now(),
      ticks: 0,
      samples: 0,
      peakMax: 0,
      lagPeakMax: 0,
      lagAvgAcc: 0,
      callbackMaxMs: 0,
      clipHits: 0,
      loadHits: 0,
      guardHits: 0,
      actionBursts: 0,
      actionSkips: 0,
      lastGuardState: Boolean(audioStressProtectionActive),
      lastMaintenanceAt: 0,
    };
    tortureModeTimerId = TimerRegistry.setInterval(runTortureModeTick, TORTURE_MODE_TICK_MS, "performance");
    refreshWorkspaceButtons();
    updateTortureModeStatus(`on ${Math.round(safeDurationMs / 1000)}s`, "warn");
  }

  window.startTortureMode = startTortureMode;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startTortureMode cargado');
})();
