/**
 * AUTO-MIGRATED: stopTortureMode (Fase 3)
 */
(function() {
  'use strict';

  function stopTortureMode(reason = "manual") {
    if (tortureModeTimerId) {
      TimerRegistry.clear(tortureModeTimerId);
      tortureModeTimerId = null;
    }
    tortureModeEndsAt = 0;
    const stats = tortureModeStats;
    tortureModeStats = null;
    refreshWorkspaceButtons();
    if (!stats) return;
    const seconds = Math.max(1, (Date.now() - stats.startedAt) / 1000);
    const lagMean = stats.samples > 0 ? stats.lagAvgAcc / stats.samples : 0;
    const summary = `${String(reason)} · ${(seconds).toFixed(1)}s · lag ${lagMean.toFixed(1)}/${stats.lagPeakMax.toFixed(1)}ms · peak ${(stats.peakMax * 100).toFixed(1)}% · clip ${stats.clipHits} · load ${stats.loadHits} · guard ${stats.guardHits}`;
    updateTortureModeStatus(summary, /timeout|ok/i.test(String(reason)) ? "ok" : "warn");
  }

  window.stopTortureMode = stopTortureMode;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopTortureMode cargado');
})();
