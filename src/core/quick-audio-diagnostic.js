/**
 * AUTO-MIGRATED: runQuickAudioDiagnostic (Fase 3)
 */
(function() {
  'use strict';

  function runQuickAudioDiagnostic() {
    if (quickAudioDiagTimerId) {
      finishQuickAudioDiagnostic("cancelado");
      return;
    }
    if (!audioCtx) {
      updateQuickAudioDiagStatus("audio no inicializado");
      return;
    }
  
    const now = Date.now();
    quickAudioDiagEndsAt = now + 30000;
    quickAudioDiagStats = { peakMax: 0, lagPeakMax: 0, clipHits: 0, loadHits: 0, samples: 0 };
    const btn = document.getElementById("quickAudioDiagBtn");
    if (btn) {
      btn.textContent = "Parar Test";
      btn.classList.add("active");
    }
    const topBtn = document.getElementById("quickAudioDiagTopBtn");
    if (topBtn) {
      topBtn.textContent = "Parar Test";
      topBtn.classList.add("active");
    }
    updateQuickAudioDiagStatus(state.playing ? "ejecutando 30s..." : "ejecutando sin play (recomendado: Play)");
    refreshWorkspaceButtons();
  
    quickAudioDiagTimerId = TimerRegistry.setInterval(() => {
      if (!quickAudioDiagStats) return;
      quickAudioDiagStats.samples += 1;
      if (meterAnalyser) {
        try {
          meterAnalyser.getFloatTimeDomainData(QUICK_AUDIO_DIAG_BUFFER);
          let peak = 0;
          for (let i = 0; i < QUICK_AUDIO_DIAG_BUFFER.length; i += 1) {
            const abs = Math.abs(QUICK_AUDIO_DIAG_BUFFER[i]);
            if (abs > peak) peak = abs;
          }
          if (peak > quickAudioDiagStats.peakMax) quickAudioDiagStats.peakMax = peak;
        } catch (error) {
          window.RedDeFallos?.anotar(error, 'quick-audio-diagnostic.js · runQuickAudioDiagnostic');
          // noop
        }
      }
      const lagNow = Math.max(Number(performanceMonitorSchedulerLagEma) || 0, Number(performanceMonitorSchedulerLagPeak) || 0);
      if (lagNow > quickAudioDiagStats.lagPeakMax) quickAudioDiagStats.lagPeakMax = lagNow;
      const health = getAudioHealthLabel();
      if (health === "clip") quickAudioDiagStats.clipHits += 1;
      if (health === "load") quickAudioDiagStats.loadHits += 1;
  
      if (Date.now() < quickAudioDiagEndsAt) return;
      const lagRiskThreshold = IS_MOBILE_DEVICE ? 75 : 50;
      let result = "OK";
      if (quickAudioDiagStats.clipHits >= 2 || quickAudioDiagStats.peakMax > 0.986) result = "riesgo clip";
      else if (quickAudioDiagStats.loadHits >= 3 || quickAudioDiagStats.lagPeakMax > lagRiskThreshold) result = "riesgo lag";
      finishQuickAudioDiagnostic(`${result} · peak ${(quickAudioDiagStats.peakMax * 100).toFixed(1)}% · lag ${quickAudioDiagStats.lagPeakMax.toFixed(1)}ms`);
    }, 500, "performance");
  }

  window.runQuickAudioDiagnostic = runQuickAudioDiagnostic;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runQuickAudioDiagnostic cargado');
})();
