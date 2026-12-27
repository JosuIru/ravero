/**
 * AUTO-MIGRATED: runAutoDjSessionMaintenance (Fase 3)
 */
(function() {
  'use strict';

  function runAutoDjSessionMaintenance(options = {}) {
    const { highPressureHint = false, force = false } = options;
    if (IS_MOBILE_DEVICE || !state.autoComposerEnabled || !state.playing || !audioCtx) return 0;
    const maintenanceMode = AUTO_DJ_MAINTENANCE_MODES.has(state.autoComposerMaintenanceMode)
      ? state.autoComposerMaintenanceMode
      : "soft";
    if (maintenanceMode === "off") return 0;
  
    const lagAvg = Number(performanceMonitorSchedulerLagEma) || 0;
    const lagPeak = Number(performanceMonitorSchedulerLagPeak) || 0;
    const audioHealth = getAudioHealthLabel();
    const hardMode = maintenanceMode === "hard";
    const lagPeakStress = hardMode ? 58 : 68;
    const lagAvgStress = hardMode ? 22 : 28;
    const stressed = Boolean(
      highPressureHint
      || audioHealth === "clip"
      || audioHealth === "load"
      || lagPeak > lagPeakStress
      || lagAvg > lagAvgStress,
    );
    if (stressed) autoDjSessionStressCycles = Math.min(12, autoDjSessionStressCycles + 1);
    else autoDjSessionStressCycles = Math.max(0, autoDjSessionStressCycles - 1);
  
    const now = Date.now();
    const baseIntervalMs = hardMode
      ? (stressed ? 28000 : 70000)
      : (stressed ? 45000 : 120000);
    if (!force && now - autoDjSessionLastMaintenanceAt < baseIntervalMs) return 0;
    if (!force && autoDjSessionStressCycles === 0) return 0;
    autoDjSessionLastMaintenanceAt = now;
  
    const aggressive = hardMode
      ? (audioHealth === "clip" || lagPeak > 76 || autoDjSessionStressCycles >= 2)
      : (audioHealth === "clip" || lagPeak > 88 || autoDjSessionStressCycles >= 3);
    let fixes = 0;
    fixes += applyAutoComposerGainStaging();
    fixes += runAudioStabilityMaintenanceGuarded({ aggressive });
  
    // Micro-ajustes progresivos para evitar deriva de sonido en sesiones largas.
    const targetDelay = aggressive ? (hardMode ? 0.22 : 0.26) : (hardMode ? 0.28 : 0.32);
    const targetReverb = aggressive ? (hardMode ? 0.27 : 0.32) : (hardMode ? 0.34 : 0.4);
    const targetComp = aggressive ? (hardMode ? 0.54 : 0.58) : (hardMode ? 0.6 : 0.64);
    const targetSidechain = aggressive ? (hardMode ? 0.46 : 0.5) : (hardMode ? 0.54 : 0.58);
    const targetBusDrums = aggressive ? (hardMode ? 0.86 : 0.9) : (hardMode ? 0.92 : 0.94);
    const targetBusMusic = aggressive ? (hardMode ? 0.86 : 0.9) : (hardMode ? 0.92 : 0.94);
    const nudgeStepSmall = hardMode ? 0.022 : 0.015;
    const nudgeStepMain = hardMode ? 0.03 : 0.02;
    if (nudgeRangeValueWithInput("returnDelayLevel", targetDelay, aggressive ? nudgeStepMain : nudgeStepSmall)) fixes += 1;
    if (nudgeRangeValueWithInput("returnReverbLevel", targetReverb, aggressive ? nudgeStepMain : nudgeStepSmall)) fixes += 1;
    if (nudgeRangeValueWithInput("masterComp", targetComp, nudgeStepMain)) fixes += 1;
    if (nudgeRangeValueWithInput("sidechain", targetSidechain, nudgeStepMain)) fixes += 1;
    // Géneros SIN batería (classical/ingravidez: tone busDrums = 0): no empujar el bus
    // de drums de vuelta a 0.86-0.94 — el perfil de género lo apagó a propósito.
    const genreToneProfile = (window.AUTO_COMPOSER_TONE_PROFILES || {})[state.autoComposerGenre];
    const genreMutesDrumsBus = Number.isFinite(Number(genreToneProfile?.busDrums)) && Number(genreToneProfile.busDrums) <= 0.05;
    if (!genreMutesDrumsBus && nudgeRangeValueWithInput("busDrumsVol", targetBusDrums, nudgeStepSmall)) fixes += 1;
    if (nudgeRangeValueWithInput("busMusicVol", targetBusMusic, nudgeStepSmall)) fixes += 1;
  
    if (fixes > 0) {
      pulseAutoDjMaintenanceBadge(aggressive || hardMode ? "hard" : "soft");
      const modeLabel = aggressive ? `auto-maint ${hardMode ? "fuerte+" : "fuerte"}` : `auto-maint ${hardMode ? "activo+" : "suave"}`;
      refreshAutoComposerStatus(`${modeLabel} (${fixes})`);
    }
    return fixes;
  }

  window.runAutoDjSessionMaintenance = runAutoDjSessionMaintenance;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAutoDjSessionMaintenance cargado');
})();
