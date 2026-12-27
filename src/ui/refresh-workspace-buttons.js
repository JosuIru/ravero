/**
 * AUTO-MIGRATED: refreshWorkspaceButtons (Fase 3)
 */
(function() {
  'use strict';

  function refreshWorkspaceButtons() {
    const full = document.getElementById("viewFullBtn");
    const compact = document.getElementById("viewCompactBtn");
    const steps = document.getElementById("viewStepsBtn");
    const detailBtn = document.getElementById("toggleDetailModeBtn");
    const uiTierSelect = document.getElementById("uiTierSelect");
    const workflowCreateBtn = document.getElementById("workflowCreateBtn");
    const workflowConfigBtn = document.getElementById("workflowConfigBtn");
    const workflowMixedBtn = document.getElementById("workflowMixedBtn");
    const workspaceModeProductionBtn = document.getElementById("workspaceModeProductionBtn");
    const workspaceModePerformanceBtn = document.getElementById("workspaceModePerformanceBtn");
    const workspaceModeEditBtn = document.getElementById("workspaceModeEditBtn");
    const profileLiveBtn = document.getElementById("profileLiveBtn");
    const profileLiveProBtn = document.getElementById("profileLiveProBtn");
    const profileStudioBtn = document.getElementById("profileStudioBtn");
    const profileDesignBtn = document.getElementById("profileDesignBtn");
    const toggleTooltipsBtn = document.getElementById("toggleTooltipsBtn");
    const tooltipDensitySelect = document.getElementById("tooltipDensitySelect");
    const uiLanguageSelect = document.getElementById("uiLanguageSelect");
    const calmBtn = document.getElementById("toggleCalmModeBtn");
    const hoverAssistBtn = document.getElementById("toggleHoverAssistBtn");
    const hoverAssistScaleSelect = document.getElementById("hoverAssistScaleSelect");
    if (full) full.classList.toggle("active", state.viewMode === "full");
    if (compact) compact.classList.toggle("active", state.viewMode === "compact");
    if (steps) steps.classList.toggle("active", state.viewMode === "steps");
    if (detailBtn) {
      const basic = state.detailMode === "basic";
      detailBtn.textContent = basic ? tUi("toggleDetailBasic") : tUi("toggleDetailPro");
      detailBtn.classList.toggle("active", basic);
    }
    if (calmBtn) {
      calmBtn.textContent = state.calmMode ? tUi("calmOn") : tUi("calmOff");
      calmBtn.classList.toggle("active", state.calmMode);
    }
    if (toggleTooltipsBtn) {
      const enabled = Boolean(state.tooltipEnabled);
      toggleTooltipsBtn.textContent = enabled ? tUi("tooltipsOn") : tUi("tooltipsOff");
      toggleTooltipsBtn.classList.toggle("active", enabled);
      toggleTooltipsBtn.setAttribute("aria-pressed", enabled ? "true" : "false");
    }
    if (tooltipDensitySelect) {
      tooltipDensitySelect.value = isValidTooltipDensity(state.tooltipDensity) ? state.tooltipDensity : "pro";
    }
    if (uiLanguageSelect) {
      uiLanguageSelect.value = isValidUiLanguage(state.uiLanguage) ? state.uiLanguage : "es";
    }
    if (hoverAssistBtn) {
      hoverAssistBtn.textContent = state.hoverAssistEnabled ? tUi("hoverOn") : tUi("hoverOff");
      hoverAssistBtn.classList.toggle("active", Boolean(state.hoverAssistEnabled));
    }
    if (hoverAssistScaleSelect) {
      const scale = clamp(Number(state.hoverAssistScale) || 1.22, 1, 1.6);
      const optionExists = Array.from(hoverAssistScaleSelect.options || []).some((opt) => Number(opt.value) === scale);
      hoverAssistScaleSelect.value = optionExists ? String(scale) : "1.22";
    }
    if (uiTierSelect) uiTierSelect.value = isValidUiTier(state.uiTier) ? state.uiTier : "essential";
    if (workflowCreateBtn) workflowCreateBtn.classList.toggle("active", workspaceWorkflowMode === "create");
    if (workflowConfigBtn) workflowConfigBtn.classList.toggle("active", workspaceWorkflowMode === "config");
    if (workflowMixedBtn) workflowMixedBtn.classList.toggle("active", workspaceWorkflowMode === "mixed");
    if (workspaceModeProductionBtn) workspaceModeProductionBtn.classList.toggle("active", workspaceModePreset === "production");
    if (workspaceModePerformanceBtn) workspaceModePerformanceBtn.classList.toggle("active", workspaceModePreset === "performance");
    if (workspaceModeEditBtn) workspaceModeEditBtn.classList.toggle("active", workspaceModePreset === "edit");
    if (profileLiveBtn) profileLiveBtn.classList.toggle("active", workspaceProfilePreset === "live");
    if (profileLiveProBtn) profileLiveProBtn.classList.toggle("active", workspaceProfilePreset === "live-pro");
    if (profileStudioBtn) profileStudioBtn.classList.toggle("active", workspaceProfilePreset === "studio");
    if (profileDesignBtn) profileDesignBtn.classList.toggle("active", workspaceProfilePreset === "mobile-fast");
  
    const masterBtn = document.getElementById("toggleMasterSectionBtn");
    const instBtn = document.getElementById("toggleInstrumentSectionBtn");
    const labBtn = document.getElementById("toggleLabSectionBtn");
    const contrastBtn = document.getElementById("toggleContrastThemeBtn");
    const themeSelect = document.getElementById("themePresetSelect");
    if (masterBtn) {
      masterBtn.textContent = state.showMasterSection ? "Master On" : "Master Off";
      masterBtn.classList.toggle("active", state.showMasterSection);
    }
    if (instBtn) {
      instBtn.textContent = state.showInstrumentSection ? "Instrumento On" : "Instrumento Off";
      instBtn.classList.toggle("active", state.showInstrumentSection);
    }
    if (labBtn) {
      labBtn.textContent = state.showLabSection ? "Lab On" : "Lab Off";
      labBtn.classList.toggle("active", state.showLabSection);
    }
    if (contrastBtn) {
      const on = state.uiTheme === "hi-contrast";
      contrastBtn.textContent = on ? "Hi-Contrast On" : "Hi-Contrast Off";
      contrastBtn.classList.toggle("active", on);
    }
    if (themeSelect) themeSelect.value = state.uiTheme;
  
    const dockToolsBtn = document.getElementById("toggleToolsDockBtn");
    const perfHudToggleBtn = document.getElementById("performanceHudToggleBtn");
    const quickPerfHudBtn = document.getElementById("quickTogglePerfHudBtn");
    const quickPerfSmartBtn = document.getElementById("quickPerfSmartBtn");
    const quickPerfQualityBtn = document.getElementById("quickPerfQualityBtn");
    const quickPerfCpuBtn = document.getElementById("quickPerfCpuBtn");
    const quickRecalibrateAudioBtn = document.getElementById("quickRecalibrateAudioBtn");
    const quickVisualStressGuardBtn = document.getElementById("quickVisualStressGuardBtn");
    const quickRiskSnapshotBtn = document.getElementById("quickRiskSnapshotBtn");
    const quickLongSessionModeBtn = document.getElementById("quickLongSessionModeBtn");
    const quickAudioDiagTopBtn = document.getElementById("quickAudioDiagTopBtn");
    const quickPerfProfileSelect = document.getElementById("quickPerfProfileSelect");
    const quickAudioTimingSelect = document.getElementById("quickAudioTimingSelect");
    const perfProfileInput = document.getElementById("perfProfile");
    const perfAudioTimingSelect = document.getElementById("perfAudioTimingSelect");
    const perfManualSmartBtn = document.getElementById("perfManualSmartBtn");
    const perfManualQualityBtn = document.getElementById("perfManualQualityBtn");
    const perfManualCpuBtn = document.getElementById("perfManualCpuBtn");
    const visualStressGuardBtn = document.getElementById("toggleVisualStressGuardBtn");
    const riskSnapshotBtn = document.getElementById("toggleRiskSnapshotBtn");
    const longSessionModeBtn = document.getElementById("toggleLongSessionModeBtn");
    const quickAudioDiagBtn = document.getElementById("quickAudioDiagBtn");
    const tortureModeBtn = document.getElementById("tortureModeBtn");
    const runtimeDebugCopyBtn = document.getElementById("runtimeDebugCopyBtn");
    const perfDiagToggleBtn = document.getElementById("togglePerfDiagCompactBtn");
    const liveControlDiagToggleBtn = document.getElementById("toggleLiveControlDiagBtn");
    const instrumentDiagToggleBtn = document.getElementById("toggleInstrumentDiagBtn");
    if (dockToolsBtn) {
      if (window.innerWidth <= 900) {
        refreshMobileToolsToggleUi();
      } else {
        dockToolsBtn.title = state.toolsDocked ? "Mostrar herramientas" : "Ocultar herramientas";
        dockToolsBtn.classList.toggle("active", !state.toolsDocked);
        dockToolsBtn.setAttribute("aria-pressed", state.toolsDocked ? "false" : "true");
        dockToolsBtn.setAttribute("aria-label", state.toolsDocked ? "Mostrar herramientas" : "Ocultar herramientas");
      }
    }
    if (perfHudToggleBtn) {
      perfHudToggleBtn.textContent = state.showPerformanceHud ? tUi("perfHudOn") : tUi("perfHudOff");
      perfHudToggleBtn.classList.toggle("active", state.showPerformanceHud);
    }
    if (quickPerfHudBtn) {
      quickPerfHudBtn.textContent = state.showPerformanceHud ? tUi("perfHudOn") : tUi("perfHudOff");
      quickPerfHudBtn.classList.toggle("active", state.showPerformanceHud);
    }
    if (quickPerfSmartBtn) quickPerfSmartBtn.classList.toggle("active", performanceManualMode === "auto");
    if (quickPerfQualityBtn) quickPerfQualityBtn.classList.toggle("active", performanceManualMode === "quality");
    if (quickPerfCpuBtn) quickPerfCpuBtn.classList.toggle("active", performanceManualMode === "cpu");
    if (quickRecalibrateAudioBtn) quickRecalibrateAudioBtn.classList.remove("active");
    if (quickVisualStressGuardBtn) {
      quickVisualStressGuardBtn.textContent = visualStressGuardEnabled ? tUi("visualGuardOn") : tUi("visualGuardOff");
      quickVisualStressGuardBtn.classList.toggle("active", visualStressGuardEnabled);
      quickVisualStressGuardBtn.setAttribute("aria-pressed", visualStressGuardEnabled ? "true" : "false");
    }
    if (quickRiskSnapshotBtn) {
      quickRiskSnapshotBtn.textContent = riskRecoveryAutoSnapshotEnabled ? tUi("riskSnapshotOn") : tUi("riskSnapshotOff");
      quickRiskSnapshotBtn.classList.toggle("active", riskRecoveryAutoSnapshotEnabled);
      quickRiskSnapshotBtn.setAttribute("aria-pressed", riskRecoveryAutoSnapshotEnabled ? "true" : "false");
    }
    if (quickLongSessionModeBtn) {
      quickLongSessionModeBtn.textContent = longSessionModeEnabled ? tUi("longSessionOn") : tUi("longSessionOff");
      quickLongSessionModeBtn.classList.toggle("active", longSessionModeEnabled);
      quickLongSessionModeBtn.setAttribute("aria-pressed", longSessionModeEnabled ? "true" : "false");
    }
    if (quickAudioDiagTopBtn) {
      quickAudioDiagTopBtn.textContent = quickAudioDiagTimerId ? tUi("testAudioStop") : tUi("testAudioStart");
      quickAudioDiagTopBtn.classList.toggle("active", Boolean(quickAudioDiagTimerId));
    }
    if (perfManualSmartBtn) {
      perfManualSmartBtn.textContent = "Auto";
      perfManualSmartBtn.classList.toggle("active", performanceManualMode === "auto");
    }
    if (perfManualQualityBtn) {
      perfManualQualityBtn.textContent = "Calidad";
      perfManualQualityBtn.classList.toggle("active", performanceManualMode === "quality");
    }
    if (perfManualCpuBtn) {
      perfManualCpuBtn.textContent = "CPU";
      perfManualCpuBtn.classList.toggle("active", performanceManualMode === "cpu");
    }
    if (visualStressGuardBtn) {
      visualStressGuardBtn.textContent = visualStressGuardEnabled ? tUi("visualGuardOn") : tUi("visualGuardOff");
      visualStressGuardBtn.classList.toggle("active", visualStressGuardEnabled);
      visualStressGuardBtn.setAttribute("aria-pressed", visualStressGuardEnabled ? "true" : "false");
    }
    if (riskSnapshotBtn) {
      riskSnapshotBtn.textContent = riskRecoveryAutoSnapshotEnabled ? tUi("riskSnapshotOn") : tUi("riskSnapshotOff");
      riskSnapshotBtn.classList.toggle("active", riskRecoveryAutoSnapshotEnabled);
      riskSnapshotBtn.setAttribute("aria-pressed", riskRecoveryAutoSnapshotEnabled ? "true" : "false");
    }
    if (longSessionModeBtn) {
      longSessionModeBtn.textContent = longSessionModeEnabled ? tUi("longSessionOn") : tUi("longSessionOff");
      longSessionModeBtn.classList.toggle("active", longSessionModeEnabled);
      longSessionModeBtn.setAttribute("aria-pressed", longSessionModeEnabled ? "true" : "false");
    }
    if (quickAudioDiagBtn) {
      quickAudioDiagBtn.textContent = quickAudioDiagTimerId ? tUi("testAudioStop") : tUi("testAudioStart");
      quickAudioDiagBtn.classList.toggle("active", Boolean(quickAudioDiagTimerId));
    }
    if (tortureModeBtn) {
      tortureModeBtn.textContent = tortureModeTimerId ? tUi("tortureOff") : tUi("tortureOn");
      tortureModeBtn.classList.toggle("active", Boolean(tortureModeTimerId));
    }
    if (perfDiagToggleBtn) {
      perfDiagToggleBtn.textContent = performanceDiagnosticsExpanded ? tUi("diagOn") : tUi("diagOff");
      perfDiagToggleBtn.classList.toggle("active", performanceDiagnosticsExpanded);
      perfDiagToggleBtn.setAttribute("aria-pressed", performanceDiagnosticsExpanded ? "true" : "false");
    }
    if (liveControlDiagToggleBtn) {
      liveControlDiagToggleBtn.textContent = liveControlDiagnosticsExpanded ? tUi("diagOn") : tUi("diagOff");
      liveControlDiagToggleBtn.classList.toggle("active", liveControlDiagnosticsExpanded);
      liveControlDiagToggleBtn.setAttribute("aria-pressed", liveControlDiagnosticsExpanded ? "true" : "false");
    }
    if (instrumentDiagToggleBtn) {
      instrumentDiagToggleBtn.textContent = instrumentDiagnosticsExpanded ? tUi("diagOn") : tUi("diagOff");
      instrumentDiagToggleBtn.classList.toggle("active", instrumentDiagnosticsExpanded);
      instrumentDiagToggleBtn.setAttribute("aria-pressed", instrumentDiagnosticsExpanded ? "true" : "false");
    }
    if (perfProfileInput) perfProfileInput.value = performanceProfile;
    if (quickPerfProfileSelect) quickPerfProfileSelect.value = performanceProfile;
    if (perfAudioTimingSelect) perfAudioTimingSelect.value = audioTimingMode;
    if (quickAudioTimingSelect) quickAudioTimingSelect.value = audioTimingMode;
    refreshPerformanceMonitorHubUi();
    refreshPerformanceDiagnosticsUi();
    refreshLiveControlDiagnosticsUi();
    refreshInstrumentDiagnosticsUi();
  }

  window.refreshWorkspaceButtons = refreshWorkspaceButtons;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshWorkspaceButtons cargado');
})();
