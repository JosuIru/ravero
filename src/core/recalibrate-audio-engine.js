/**
 * AUTO-MIGRATED: recalibrateAudioEngineSoft (Fase 3)
 */
(function() {
  'use strict';

  function recalibrateAudioEngineSoft(options = {}) {
    const { hard = false } = options;
    if (!audioCtx) {
      updateQuickAudioDiagStatus("audio no inicializado");
      return;
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    schedulerResyncStrikeCount = 0;
    performanceMonitorSchedulerLagEma = 0;
    performanceMonitorSchedulerLagPeak = 0;
    safetyTrimClipStrikeCount = 0;
    safetyTrimRecoveryCount = 0;
    if (masterSafetyTrim) {
      const currentTrim = Number(masterSafetyTrim.gain.value) || 1;
      const recalTarget = hard
        ? Math.max(0.84, Math.min(0.98, currentTrim))
        : Math.max(0.8, Math.min(0.94, currentTrim));
      masterSafetyTrim.gain.cancelScheduledValues(audioCtx.currentTime);
      masterSafetyTrim.gain.setTargetAtTime(recalTarget, audioCtx.currentTime, 0.05);
    }
    applyTransportTimingProfile(performanceProfile, { force: true });
    runAudioStabilityMaintenanceGuarded({ aggressive: hard || audioStressProtectionActive, force: true });
    applyManualPerformanceMode(performanceManualMode, { save: false });
    refreshAutoComposerStatus("audio recalibrado");
    updateQuickAudioDiagStatus("recalibrado");
  }

  window.recalibrateAudioEngineSoft = recalibrateAudioEngineSoft;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] recalibrateAudioEngineSoft cargado');
})();
