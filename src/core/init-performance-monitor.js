/**
 * AUTO-MIGRATED: initPerformanceMonitor (Fase 3)
 */
(function() {
  'use strict';

  function initPerformanceMonitor() {
    if (performanceMonitorTimerId) return;
    performanceStatusEl = document.getElementById("performanceStatus");
    runtimeDebugStatusEl = document.getElementById("runtimeDebugStatus");
    runtimeDebugInlineEl = document.getElementById("runtimeDebugInline");
    performanceAutoBtnEl = document.getElementById("perfAutoBtn") || document.getElementById("quickPerfSmartBtn");
    performanceLogsPanelEl = document.getElementById("performanceLogsPanel");
    performanceLogsToggleBtnEl = document.getElementById("perfLogsToggleBtn");
    performanceHudEl = document.getElementById("performanceHud");
    performanceHudSummaryEl = document.getElementById("performanceHudSummary");
    performanceHudToggleBtnEl = document.getElementById("performanceHudToggleBtn");
    const performanceHudOpenBtn = document.getElementById("performanceHudOpenBtn");
    // Faltaba: se le engancha un listener más abajo pero NUNCA se buscaba el elemento, así
    // que la línea leía un identificador inexistente → ReferenceError que abortaba el resto
    // de este init. En el estudio pasaba desapercibido; se vio al arrancar la radio sin su
    // markup. El `const` que sí existe (refresh-workspace-buttons.js) es local a otra función.
    const runtimeDebugCopyBtn = document.getElementById("runtimeDebugCopyBtn");
    const logsClearBtn = document.getElementById("perfLogsClearBtn");
    const logsExportBtn = document.getElementById("perfLogsExportBtn");
    const perfProfileInput = document.getElementById("perfProfile");
    const perfAudioTimingSelect = document.getElementById("perfAudioTimingSelect");
    const perfManualSmartBtn = document.getElementById("perfManualSmartBtn");
    const perfManualQualityBtn = document.getElementById("perfManualQualityBtn");
    const perfManualCpuBtn = document.getElementById("perfManualCpuBtn");
    const recalibrateAudioBtn = document.getElementById("recalibrateAudioBtn");
    const visualStressGuardBtn = document.getElementById("toggleVisualStressGuardBtn");
    const riskSnapshotBtn = document.getElementById("toggleRiskSnapshotBtn");
    const longSessionModeBtn = document.getElementById("toggleLongSessionModeBtn");
    const quickAudioDiagBtn = document.getElementById("quickAudioDiagBtn");
    const tortureModeBtn = document.getElementById("tortureModeBtn");
    const perfDiagToggleBtn = document.getElementById("togglePerfDiagCompactBtn");
    const monitorHubAudioBtn = document.getElementById("monitorHubAudioBtn");
    const monitorHubCpuBtn = document.getElementById("monitorHubCpuBtn");
    const monitorHubGuardBtn = document.getElementById("monitorHubGuardBtn");
    const autoResetBtn = document.getElementById("toggleAudioAutoResetBtn");
    quickAudioDiagStatusEl = document.getElementById("perfQuickDiagStatus");
    longSessionStatusEl = document.getElementById("longSessionStatus");
    riskSnapshotStatusEl = document.getElementById("riskSnapshotStatus");
    performanceDiagnosticsContainerEl = document.getElementById("performanceDiagnostics");
    performanceDiagToggleBtnEl = perfDiagToggleBtn;
    performanceAdaptiveState.particleBase = Math.max(24, Number(getPerfVisualizerState()?.particleCount) || 64);
    if (perfProfileInput) {
      perfProfileInput.value = performanceProfile;
      perfProfileInput.addEventListener("change", (event) => {
        setPerformanceProfile(event.target.value);
      });
    }
    if (perfAudioTimingSelect) {
      perfAudioTimingSelect.value = audioTimingMode;
      perfAudioTimingSelect.addEventListener("change", (event) => {
        setAudioTimingMode(event.target.value, { save: true });
      });
    }
    if (autoResetBtn) {
      autoResetBtn.textContent = audioStabilityAutoResetEnabled ? "Auto Reset FX On" : "Auto Reset FX Off";
      autoResetBtn.classList.toggle("active", audioStabilityAutoResetEnabled);
    }
    if (performanceAutoBtnEl) {
      performanceAutoBtnEl.addEventListener("click", () => {
        const nextMode = performanceManualMode === "auto" ? "quality" : "auto";
        applyManualPerformanceMode(nextMode);
      });
      refreshPerformanceAutoButton();
    }
    if (perfManualQualityBtn) {
      perfManualQualityBtn.addEventListener("click", () => applyManualPerformanceMode("quality"));
    }
    if (perfManualCpuBtn) {
      perfManualCpuBtn.addEventListener("click", () => applyManualPerformanceMode("cpu"));
    }
    if (perfManualSmartBtn) {
      perfManualSmartBtn.addEventListener("click", () => applyManualPerformanceMode("auto"));
    }
    if (recalibrateAudioBtn) {
      recalibrateAudioBtn.addEventListener("click", recalibrateAudioEngineSoft);
    }
    if (visualStressGuardBtn) {
      visualStressGuardBtn.addEventListener("click", () => {
        setVisualStressGuardEnabled(!visualStressGuardEnabled);
      });
    }
    if (riskSnapshotBtn) {
      riskSnapshotBtn.addEventListener("click", () => {
        setRiskRecoveryAutoSnapshotEnabled(!riskRecoveryAutoSnapshotEnabled);
      });
    }
    if (longSessionModeBtn) {
      longSessionModeBtn.addEventListener("click", () => {
        setLongSessionModeEnabled(!longSessionModeEnabled);
      });
    }
    if (quickAudioDiagBtn) {
      quickAudioDiagBtn.addEventListener("click", runQuickAudioDiagnostic);
    }
    if (tortureModeBtn) {
      tortureModeBtn.addEventListener("click", () => {
        if (tortureModeTimerId) stopTortureMode("manual");
        else startTortureMode();
      });
    }
    if (runtimeDebugCopyBtn) {
      runtimeDebugCopyBtn.addEventListener("click", copyRuntimeDebugSnapshot);
    }
    if (perfDiagToggleBtn) {
      perfDiagToggleBtn.addEventListener("click", () => {
        setPerformanceDiagnosticsExpanded(!performanceDiagnosticsExpanded);
      });
    }
    if (monitorHubAudioBtn) monitorHubAudioBtn.addEventListener("click", () => setPerformanceMonitorHubTab("audio"));
    if (monitorHubCpuBtn) monitorHubCpuBtn.addEventListener("click", () => setPerformanceMonitorHubTab("cpu"));
    if (monitorHubGuardBtn) monitorHubGuardBtn.addEventListener("click", () => setPerformanceMonitorHubTab("guard"));
    if (performanceLogsToggleBtnEl) {
      performanceLogsToggleBtnEl.addEventListener("click", () => {
        performanceLogsPanelOpen = !performanceLogsPanelOpen;
        refreshPerformanceLogsPanel({ force: true });
      });
    }
    if (performanceHudToggleBtnEl) {
      performanceHudToggleBtnEl.addEventListener("click", togglePerformanceHud);
    }
    if (performanceHudOpenBtn) {
      performanceHudOpenBtn.addEventListener("click", revealPerformanceSection);
    }
    if (logsClearBtn) {
      logsClearBtn.addEventListener("click", () => {
        performanceTelemetryBuffer = [];
        performanceTelemetryStorageCache = [];
        performanceTelemetryStorageCacheAt = Date.now();
        performanceLogsLastSignature = "";
        try {
          localStorage.removeItem(PERF_TELEMETRY_STORAGE_KEY);
        } catch {
          // noop
        }
        if (performanceLogsPanelOpen) refreshPerformanceLogsPanel({ force: true });
      });
    }
    if (logsExportBtn) {
      logsExportBtn.addEventListener("click", () => {
        flushPerformanceTelemetryBuffer();
        const samples = loadPerformanceTelemetrySamples();
        const payload = {
          version: 1,
          exportedAt: Date.now(),
          summary: buildPerformanceTelemetrySummary(samples),
          samples,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const stamp = new Date(payload.exportedAt).toISOString().replace(/[:.]/g, "-");
        downloadBlob(blob, `neon-grid-perf-telemetry-${stamp}.json`);
      });
    }
    refreshPerformanceLogsPanel({ force: true });
    if (longSessionStatusEl) longSessionStatusEl.textContent = longSessionModeEnabled ? `${tUi("longSessionLabel")}: ${tUi("longSessionActive")}` : `${tUi("longSessionLabel")}: ${tUi("longSessionOffShort")}`;
    refreshPerformanceMonitorHubUi();
    refreshPerformanceDiagnosticsUi();
    refreshRiskSnapshotStatus();
    updateQuickAudioDiagStatus("listo");
    refreshPerformanceHud();
    performanceMonitorRafTickFn = (now) => {
      if (performanceMonitorLastRafAt) {
        const dt = now - performanceMonitorLastRafAt;
        if (dt > 4 && dt < 250) performanceMonitorFrameCounter += 1;
      }
      performanceMonitorLastRafAt = now;
      if (!state.playing || document.hidden) {
        performanceMonitorRafId = 0;
        return;
      }
      performanceMonitorRafId = requestAnimationFrame(performanceMonitorRafTickFn);
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (isMeteringActive) {
          meteringAutoResumeOnVisible = true;
          stopProfessionalMetering();
        }
        flushWorkspaceUiStateSave(true);
      } else if (meteringAutoResumeOnVisible) {
        startProfessionalMetering();
        meteringAutoResumeOnVisible = false;
        const meterStartBtnEl = document.getElementById("meterStartBtn");
        if (meterStartBtnEl) {
          meterStartBtnEl.textContent = tUi("meterStop");
          meterStartBtnEl.classList.add("active");
        }
      }
      setPerformanceMonitorRafActive(state.playing && !document.hidden);
      restartPerformanceMonitorTimer();
      refreshPerformanceMonitor();
    });
    setPerformanceMonitorRafActive(state.playing && !document.hidden);
    restartPerformanceMonitorTimer();
    refreshPerformanceMonitor();
  }

  window.initPerformanceMonitor = initPerformanceMonitor;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initPerformanceMonitor cargado');
})();
