/**
 * AUTO-MIGRATED: runLongSessionMaintenance (Fase 3)
 */
(function() {
  'use strict';

  function runLongSessionMaintenance(lagAvg, lagPeak, audioHealth, hidden) {
    if (!longSessionModeEnabled || hidden || !state.playing) return;
    const now = Date.now();
    const intervalMs = IS_MOBILE_DEVICE ? 360000 : 480000;
    if (now - lastLongSessionMaintenanceAt < intervalMs) return;
    lastLongSessionMaintenanceAt = now;
    longSessionCycleCount += 1;
  
      const dspStress = audioHealth === "clip"
      || audioHealth === "load"
      || lagPeak > (IS_MOBILE_DEVICE ? 85 : 60)
      || lagAvg > (IS_MOBILE_DEVICE ? 42 : 30);
    let fixes = runAudioStabilityMaintenanceGuarded({ aggressive: dspStress, force: true });
    if (dspStress && performanceProfile !== "eco") {
      setPerformanceProfile("eco", { refresh: false });
      fixes += 1;
    }
    if (dspStress && audioTimingMode !== "eco") {
      setAudioTimingMode("eco");
      fixes += 1;
    }
    const viz = getPerfVisualizerState();
    if (!dspStress && viz && longSessionCycleCount % 2 === 0 && Number(viz.particleCount) > 28) {
      viz.particleCount = Math.max(28, Number(viz.particleCount) - 6);
      const particlesInput = document.getElementById("vizParticles");
      if (particlesInput) particlesInput.value = String(viz.particleCount);
      fixes += 1;
    }
    if (dspStress && (lagPeak > (IS_MOBILE_DEVICE ? 95 : 70) || audioHealth === "clip")) {
      applyVisualStressProtection(true);
      fixes += 1;
    }
    if (longSessionStatusEl) {
      longSessionStatusEl.textContent = `${tUi("longSessionLabel")}: ciclo ${longSessionCycleCount} · ajustes ${fixes} · lag ${lagAvg.toFixed(1)}ms · ${dspStress ? tUi("audioPriority") : tUi("balanced")}`;
    }
  }

  window.runLongSessionMaintenance = runLongSessionMaintenance;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runLongSessionMaintenance cargado');
})();
