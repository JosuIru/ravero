/**
 * AUTO-MIGRATED: refreshPerformanceMonitor (Fase 3)
 */
(function() {
  'use strict';

  function refreshPerformanceMonitor() {
    const refreshStartedAt = performance.now();
    const cfg = getPerformanceProfileConfig();
    const hidden = document.hidden;
    const perfPanelOut = isWorkspacePanelOutOfView("master");
    const perfSurfaceVisible = performanceLogsPanelOpen
      || isPanelUiSurfaceVisible("master", performanceStatusEl)
      || (state.showPerformanceHud && isUiSurfaceRenderable(performanceHudEl));
    if (!state.playing && !hidden && !perfSurfaceVisible) {
      performanceMonitorSchedulerLagPeak = 0;
      return;
    }
    if (!hidden && perfPanelOut && !performanceLogsPanelOpen) {
      performanceMonitorSkipCycle = (performanceMonitorSkipCycle + 1) % 2;
      if (performanceMonitorSkipCycle !== 0) return;
    } else {
      performanceMonitorSkipCycle = 0;
    }
    performanceMonitorFps = performanceMonitorFrameCounter;
    performanceMonitorFrameCounter = 0;
    const fps = Math.round(performanceMonitorFps || 0);
    // WATCHDOG del medidor de FPS: el tick rAF se auto-termina al pausar/ocultar y
    // puede quedarse muerto con rafId huérfano (sin tickear nunca más) → fps=0
    // permanente → el stress-guard se queda pegado y degrada todo el AutoDJ. Si
    // estamos reproduciendo con pestaña visible y llevamos 3 ciclos seguidos sin
    // frames, rearmar el bucle desde cero.
    if (state.playing && !hidden && fps === 0 && typeof setPerformanceMonitorRafActive === "function") {
      window.__fpsMeterDeadCycles = (window.__fpsMeterDeadCycles || 0) + 1;
      if (window.__fpsMeterDeadCycles >= 3) {
        window.__fpsMeterDeadCycles = 0;
        setPerformanceMonitorRafActive(false);
        setPerformanceMonitorRafActive(true);
      }
    } else {
      window.__fpsMeterDeadCycles = 0;
    }
    const lagAvg = Number.isFinite(performanceMonitorSchedulerLagEma) ? performanceMonitorSchedulerLagEma : 0;
    const lagPeak = Number.isFinite(performanceMonitorSchedulerLagPeak) ? performanceMonitorSchedulerLagPeak : 0;
    const viz = getPerfVisualizerState();
    const audioState = audioCtx ? audioCtx.state : "off";
    const audioHealth = getAudioHealthLabel();
    const mode = performanceManualMode;
  
    if (!hidden && state.playing && riskRecoveryAutoSnapshotEnabled) {
      const lagRisk = getRiskSnapshotLagThreshold(fps, lagAvg, audioHealth, mode);
      if (audioHealth === "clip") saveRiskRecoverySnapshot("clip", lagPeak, audioHealth);
      else if (lagPeak > lagRisk) saveRiskRecoverySnapshot("lag", lagPeak, audioHealth);
    }
  
    if (audioStabilityAutoResetEnabled && state.playing && !hidden) {
      const nowMs = Date.now();
      if (!lastAudioStabilityMaintenanceAt || nowMs - lastAudioStabilityMaintenanceAt >= AUDIO_STABILITY_MAINTENANCE_INTERVAL_MS) {
        const fixes = runAudioStabilityMaintenanceGuarded();
        if (fixes > 0) refreshAutoComposerStatus(`mantenimiento audio: ${fixes} ajustes`);
        lastAudioStabilityMaintenanceAt = nowMs;
      }
    }
    runLongSessionMaintenance(lagAvg, lagPeak, audioHealth, hidden);
  
    const poor = !hidden && (fps < cfg.poorFps || lagAvg > cfg.poorLagAvg || lagPeak > cfg.poorLagPeak);
    const good = !hidden && fps > cfg.goodFps && lagAvg < cfg.goodLagAvg && lagPeak < cfg.goodLagPeak;
    if (poor) {
      performanceMonitorStress = Math.min(12, performanceMonitorStress + 1);
      performanceMonitorRelief = Math.max(0, performanceMonitorRelief - 1);
    } else if (good) {
      performanceMonitorRelief = Math.min(16, performanceMonitorRelief + 1);
      performanceMonitorStress = Math.max(0, performanceMonitorStress - 1);
    } else {
      performanceMonitorStress = Math.max(0, performanceMonitorStress - 1);
      performanceMonitorRelief = Math.max(0, performanceMonitorRelief - 1);
    }
    updateVisualStressGuard(lagPeak, fps, hidden);
    updateAudioStressGuard(lagAvg, lagPeak, fps, audioHealth, hidden);
    tuneGlobalMobileRuntimeCaps(lagAvg, lagPeak, fps, audioHealth, hidden);
    tuneAutoDjRuntimeCaps(lagAvg, lagPeak, fps, audioHealth, hidden);
  
    let action = "hold";
    if (performanceAutoOptimizeEnabled) {
      if (performanceMonitorStress >= cfg.stressTrigger) {
        action = applyPerformanceProtectionStep() ? "protect" : "hold";
        performanceMonitorStress = 0;
      } else if (performanceMonitorRelief >= cfg.reliefTrigger) {
        action = applyPerformanceReliefStep() ? "restore" : "hold";
        performanceMonitorRelief = 0;
      }
    }
  
    const vizQuality = viz?.quality || "na";
    const modeLabel = getPerformanceManualModeLabel(mode);
    const profileLabel = getPerformanceProfileLabel(performanceProfile);
    const actionLabel = getPerformanceActionLabel(action);
    const guardLabel = visualStressGuardEnabled ? (visualStressProtectionActive ? "guardia:activa" : "guardia:on") : "guardia:off";
    const audioGuardLabel = audioStressProtectionActive ? "audio-guard:on" : "audio-guard:off";
    const text = `Perf: UI ${fps} fps · sch ${lagAvg.toFixed(1)}ms peak ${Math.round(lagPeak)}ms · viz ${vizQuality} · cam ${getPerfPreviewModeLabel()} · audio ${audioState}/${audioHealth}${hidden ? " · hidden" : ""} · modo ${modeLabel}/${profileLabel}/${actionLabel} · ${guardLabel}/${audioGuardLabel}`;
    if (performanceStatusEl && text !== performanceStatusLastText) {
      performanceStatusEl.textContent = text;
      performanceStatusLastText = text;
    }
    if (!hidden && (audioHealth === "clip" || lagPeak > cfg.poorLagPeak + 10)) {
      const now = Date.now();
      if (now - performanceToastLastAt > 5000) {
        performanceToastLastAt = now;
        showToast(
          audioHealth === "clip"
            ? "Performance: posible clipping detectado."
            : `Performance: pico scheduler ${Math.round(lagPeak)}ms.`,
          { severity: audioHealth === "clip" ? "error" : "warn", key: `perf-risk-${audioHealth}-${Math.round(lagPeak / 10)}` },
        );
      }
    }
    refreshPerformanceHud(text);
    refreshRuntimeDebugStatus(fps, lagAvg, lagPeak, audioState, audioHealth, hidden);
    refreshTopAudioHealthBadge(audioHealth, lagPeak, fps, hidden);
    if (hidden) {
      if (performanceLogsPanelOpen) refreshPerformanceLogsPanel();
      performanceMonitorSchedulerLagPeak = 0;
      return;
    }
    const callbackMs = Math.max(0, performance.now() - refreshStartedAt);
    recordPerformanceTelemetrySample({
      t: Date.now(),
      playing: state.playing ? 1 : 0,
      fps,
      lagAvg: Number(lagAvg.toFixed(2)),
      lagPeak: Math.round(lagPeak),
      vizQ: vizQuality,
      cam: getPerfPreviewModeLabel(),
      audio: `${audioState}/${audioHealth}`,
      mode: performanceManualMode,
      profile: performanceProfile,
      action,
      audioGuard: audioStressProtectionActive ? 1 : 0,
      voiceCapDrums: runtimeMaxDrumVoices,
      voiceCapInst: runtimeMaxInstrumentVoices,
      cbMs: Number(callbackMs.toFixed(2)),
    });
    if (performanceLogsPanelOpen) refreshPerformanceLogsPanel();
    performanceMonitorSchedulerLagPeak = 0;
  }

  window.refreshPerformanceMonitor = refreshPerformanceMonitor;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshPerformanceMonitor cargado');
})();
