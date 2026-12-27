/**
 * Helpers del monitor de rendimiento: HUD, pestaña del hub, diagnósticos, telemetría,
 * timer del monitor y el snapshot de perf para AutoDJ. Migrado del monolito app.js (lote 56).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - state, TimerRegistry, Date, navigator.
 *   - los `let` de estado/caché de elementos de app.js (performanceMonitorHubTab,
 *     performanceAutoBtnEl, performanceAutoOptimizeEnabled, performanceDiagnostics*,
 *     performanceTelemetry*, performanceHud*, performanceStatus*, performanceMonitorTimerId,
 *     autoDjPerformanceSnapshot, performanceManualMode/Profile, audioTimingMode) — se
 *     reasignan desde aquí (escritura cruzada al binding global, válida en runtime).
 *   - funciones ya globales: refreshPerformanceMonitorHubUi, flushPerformanceTelemetryBuffer,
 *     getPerformanceRuntimeBudget, refreshPerformanceMonitor, isUiSurfaceRenderable,
 *     applyManualPerformanceMode, isValidPerformanceManualMode, setPerformanceProfile,
 *     setAudioTimingMode, refreshPerformanceAutoButton, refreshWorkspaceButtons,
 *     applyWorkspaceUiState, saveWorkspaceUiState, tUi.
 */
(function () {
  "use strict";

  function togglePerformanceHud() {
    state.showPerformanceHud = !state.showPerformanceHud;
    applyWorkspaceUiState();
    saveWorkspaceUiState();
  }

  function setPerformanceMonitorHubTab(tab, options = {}) {
    const { save = true } = options;
    performanceMonitorHubTab = ["audio", "cpu", "guard"].includes(String(tab)) ? String(tab) : "audio";
    refreshPerformanceMonitorHubUi();
    if (save) saveWorkspaceUiState();
  }

  function refreshPerformanceAutoButton() {
    if (!performanceAutoBtnEl) return;
    performanceAutoBtnEl.textContent = performanceAutoOptimizeEnabled ? "Perf Auto On" : "Perf Auto Off";
    performanceAutoBtnEl.classList.toggle("active", performanceAutoOptimizeEnabled);
  }

  function refreshPerformanceDiagnosticsUi() {
    if (!performanceDiagnosticsContainerEl) performanceDiagnosticsContainerEl = document.getElementById("performanceDiagnostics");
    if (!performanceDiagToggleBtnEl) performanceDiagToggleBtnEl = document.getElementById("togglePerfDiagCompactBtn");
    const perfGrid = document.querySelector(".master .performance-grid");
    const expanded = Boolean(performanceDiagnosticsExpanded);
    if (performanceDiagnosticsContainerEl) performanceDiagnosticsContainerEl.hidden = !expanded;
    if (perfGrid) perfGrid.classList.toggle("diag-collapsed", !expanded);
    if (performanceDiagToggleBtnEl) {
      performanceDiagToggleBtnEl.textContent = expanded ? tUi("diagOn") : tUi("diagOff");
      performanceDiagToggleBtnEl.classList.toggle("active", expanded);
      performanceDiagToggleBtnEl.setAttribute("aria-pressed", expanded ? "true" : "false");
    }
  }

  function setPerformanceDiagnosticsExpanded(expanded, options = {}) {
    const { save = true } = options;
    performanceDiagnosticsExpanded = Boolean(expanded);
    refreshPerformanceDiagnosticsUi();
    if (save) saveWorkspaceUiState();
  }

  function recordPerformanceTelemetrySample(sample) {
    performanceTelemetryBuffer.push(sample);
    if (performanceTelemetryBuffer.length >= 6 || Date.now() - performanceTelemetryLastFlushAt > 5000) {
      // Solo memoria: la escritura real a localStorage (54 KB por purga) queda
      // para exportar/pagehide — ver cabecera de flush-performance-telemetry-buffer.
      mergePerformanceTelemetryIntoMemory();
    }
  }

  function formatPerformanceTelemetrySample(sample) {
    const dt = new Date(Number(sample?.t) || Date.now()).toLocaleTimeString();
    const fps = Number.isFinite(sample?.fps) ? Math.round(sample.fps) : 0;
    const lagAvg = Number.isFinite(sample?.lagAvg) ? Number(sample.lagAvg).toFixed(1) : "0.0";
    const lagPeak = Number.isFinite(sample?.lagPeak) ? Math.round(sample.lagPeak) : 0;
    const cbMs = Number.isFinite(sample?.cbMs) ? Number(sample.cbMs).toFixed(2) : "0.00";
    const vizQ = String(sample?.vizQ || "na");
    const cam = String(sample?.cam || "na");
    const audio = String(sample?.audio || "na");
    const aguard = sample?.audioGuard ? "ag:on" : "ag:off";
    const mode = `${sample?.playing ? "play" : "idle"}/${String(sample?.mode || "auto")}/${String(sample?.profile || "balanced")}/${String(sample?.action || "hold")}`;
    return `${dt} | fps ${fps} | lag ${lagAvg}ms peak ${lagPeak} | cb ${cbMs}ms | viz ${vizQ} | cam ${cam} | audio ${audio} | ${aguard} | ${mode}`;
  }

  function refreshPerformanceHud(summaryText) {
    if (!performanceHudEl || !performanceHudSummaryEl) return;
    if (!state.showPerformanceHud || !isUiSurfaceRenderable(performanceHudEl)) return;
    const text = String(summaryText || performanceStatusLastText || "Perf: init...");
    performanceHudSummaryEl.textContent = text;
    performanceHudEl.classList.toggle("warn", /peak\s([4-9]\d|\d{3,})ms/i.test(text));
  }

  function restartPerformanceMonitorTimer() {
    // SIN early-return por #performanceStatus (2026-07-08, "petardea en móvil,
    // dbg dice 'esperando monitor'"): la fachada móvil PODA el panel de
    // rendimiento → sin ese elemento el monitor entero no arrancaba, y con él
    // moría TODO el gobierno adaptativo — tuner de caps de voces (el móvil
    // corría con los pools estáticos de ESCRITORIO, 32 voces), perfiles
    // hard/medium bajo estrés y la telemetría del gobernador. El monitor es
    // MOTOR, no UI: corre siempre; los pintores ya toleran elementos ausentes
    // (refresh-performance-monitor:101 y refresh-runtime-debug guardan null).
    if (performanceMonitorTimerId) TimerRegistry.clear(performanceMonitorTimerId);
    const budget = getPerformanceRuntimeBudget();
    const intervalMs = document.hidden
      ? budget.monitorHiddenIntervalMs
      : (state.playing ? budget.monitorPlayingIntervalMs : budget.monitorIdleIntervalMs);
    performanceMonitorTimerId = TimerRegistry.setInterval(refreshPerformanceMonitor, intervalMs, "performance");
  }

  function applyRecommendedPerformanceForAutoDj() {
    if (!autoDjPerformanceSnapshot) {
      autoDjPerformanceSnapshot = {
        manualMode: performanceManualMode,
        profile: performanceProfile,
        audioTiming: audioTimingMode,
      };
    }
    applyManualPerformanceMode("auto", { save: false });
  }

  function restorePerformanceAfterAutoDj() {
    if (!autoDjPerformanceSnapshot) return;
    const snapshot = autoDjPerformanceSnapshot;
    autoDjPerformanceSnapshot = null;
    const manual = isValidPerformanceManualMode(snapshot.manualMode) ? snapshot.manualMode : "auto";
    performanceManualMode = manual;
    performanceAutoOptimizeEnabled = manual === "auto";
    setPerformanceProfile(snapshot.profile || "balanced", { refresh: false });
    setAudioTimingMode(snapshot.audioTiming || "auto", { save: false });
    refreshPerformanceAutoButton();
    refreshWorkspaceButtons();
    refreshPerformanceMonitor();
  }

  window.togglePerformanceHud = togglePerformanceHud;
  window.setPerformanceMonitorHubTab = setPerformanceMonitorHubTab;
  window.refreshPerformanceAutoButton = refreshPerformanceAutoButton;
  window.refreshPerformanceDiagnosticsUi = refreshPerformanceDiagnosticsUi;
  window.setPerformanceDiagnosticsExpanded = setPerformanceDiagnosticsExpanded;
  window.recordPerformanceTelemetrySample = recordPerformanceTelemetrySample;
  window.formatPerformanceTelemetrySample = formatPerformanceTelemetrySample;
  window.refreshPerformanceHud = refreshPerformanceHud;
  window.restartPerformanceMonitorTimer = restartPerformanceMonitorTimer;
  window.applyRecommendedPerformanceForAutoDj = applyRecommendedPerformanceForAutoDj;
  window.restorePerformanceAfterAutoDj = restorePerformanceAfterAutoDj;
})();
