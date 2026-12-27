/**
 * AUTO-MIGRATED: runTortureModeTick (Fase 3)
 */
(function() {
  'use strict';

  function runTortureModeTick() {
    if (!tortureModeStats) return;
    tortureModeStats.ticks += 1;
    tortureModeStats.samples += 1;
    const now = Date.now();
    const lagNow = Math.max(Number(performanceMonitorSchedulerLagEma) || 0, Number(performanceMonitorSchedulerLagPeak) || 0);
    tortureModeStats.lagAvgAcc += lagNow;
    if (lagNow > tortureModeStats.lagPeakMax) tortureModeStats.lagPeakMax = lagNow;
    const lastSample = performanceTelemetryBuffer[performanceTelemetryBuffer.length - 1];
    const cbNow = Number(lastSample?.cbMs) || 0;
    if (cbNow > tortureModeStats.callbackMaxMs) tortureModeStats.callbackMaxMs = cbNow;
    if (audioStressProtectionActive && !tortureModeStats.lastGuardState) tortureModeStats.guardHits += 1;
    tortureModeStats.lastGuardState = Boolean(audioStressProtectionActive);
  
    if (meterAnalyser) {
      try {
        meterAnalyser.getFloatTimeDomainData(TORTURE_MODE_BUFFER);
        let peak = 0;
        for (let i = 0; i < TORTURE_MODE_BUFFER.length; i += 1) {
          const abs = Math.abs(TORTURE_MODE_BUFFER[i]);
          if (abs > peak) peak = abs;
        }
        if (peak > tortureModeStats.peakMax) tortureModeStats.peakMax = peak;
      } catch (error) {
        window.RedDeFallos?.anotar(error, 'torture-mode-tick.js · runTortureModeTick');
        // noop
      }
    }
    const health = getAudioHealthLabel();
    if (health === "clip") tortureModeStats.clipHits += 1;
    if (health === "load") tortureModeStats.loadHits += 1;
  
    const lagGate = IS_MOBILE_DEVICE ? 42 : 30;
    const tooHot = lagNow >= lagGate || audioStressProtectionActive;
    if (!tooHot && state.playing && tortureModeStats.ticks % TORTURE_MODE_ACTION_MODULO === 0) {
      let actions = 0;
      const chaosBase = clamp(Number(state.performanceChaos) || 0.35, 0, 1);
      const nextChaos = clamp(chaosBase + ((Math.random() * 0.08) - 0.04), 0.08, 0.68);
      state.performanceChaos = nextChaos;
      const chaosInput = document.getElementById("chaos");
      if (chaosInput) chaosInput.value = String(nextChaos);
      actions += 1;
      if (Math.random() < 0.58) {
        mutatePatterns();
        actions += 1;
      }
      if (Math.random() < 0.34) {
        fillPatterns();
        actions += 1;
      }
      if (state.autoComposerEnabled) {
        const intensity = clamp(Number(state.autoComposerIntensity) || 0.55, 0, 1);
        const nextIntensity = clamp(intensity + ((Math.random() * 0.1) - 0.05), 0.18, 0.88);
        state.autoComposerIntensity = nextIntensity;
        const input = document.getElementById("autoComposerIntensity");
        if (input) input.value = String(nextIntensity);
      }
      tortureModeStats.actionBursts += actions;
    } else if (state.playing) {
      tortureModeStats.actionSkips += 1;
      if (lagNow > (IS_MOBILE_DEVICE ? 58 : 45) && now - tortureModeStats.lastMaintenanceAt > 8000) {
        tortureModeStats.lastMaintenanceAt = now;
        runAudioStabilityMaintenanceGuarded({ aggressive: true });
      }
    }
  
    if (now >= tortureModeEndsAt) {
      const reason = (tortureModeStats.clipHits >= 4 || tortureModeStats.lagPeakMax > (IS_MOBILE_DEVICE ? 90 : 72))
        ? "timeout riesgo"
        : "timeout ok";
      stopTortureMode(reason);
      return;
    }
  
    if (tortureModeStats.ticks % 4 === 0) {
      const remain = Math.max(0, tortureModeEndsAt - now);
      updateTortureModeStatus(
        `${Math.ceil(remain / 1000)}s · lag ${lagNow.toFixed(1)}ms · peak ${(tortureModeStats.peakMax * 100).toFixed(1)}% · burst ${tortureModeStats.actionBursts}`,
        null,
      );
    }
  }

  window.runTortureModeTick = runTortureModeTick;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runTortureModeTick cargado');
})();
