/**
 * AUTO-MIGRATED: applyWorkspaceUiState (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspaceUiState(options = {}) {
    const lightweight = Boolean(options?.lightweight);
    document.body.classList.remove(
      "view-compact",
      "view-steps",
      "hide-master",
      "hide-instrument",
      "hide-lab",
      "tools-docked",
      "workflow-create",
      "workflow-config",
      "mobile-fast-mode",
      "mobile-transport-only",
    );
    const workspaceTools = getCachedSelector(".workspace-tools");
    const mobileViewport = window.innerWidth < 700;
    if (workspaceTools) workspaceTools.classList.remove("tools-docked");
    if (state.viewMode === "compact") document.body.classList.add("view-compact");
    if (state.viewMode === "steps") document.body.classList.add("view-steps");
    if (!state.showMasterSection) document.body.classList.add("hide-master");
    if (!state.showInstrumentSection) document.body.classList.add("hide-instrument");
    if (!state.showLabSection) document.body.classList.add("hide-lab");
    document.body.classList.toggle("theme-hi-contrast", state.uiTheme === "hi-contrast");
    document.body.classList.toggle("theme-studio-dim", state.uiTheme === "studio-dim");
    document.body.classList.toggle("ui-basic", state.detailMode === "basic");
    document.body.classList.toggle("ui-tier-essential", state.uiTier === "essential");
    document.body.classList.toggle("ui-tier-advanced", state.uiTier === "advanced");
    document.body.classList.toggle("ui-tier-pro", state.uiTier === "pro");
    document.body.classList.toggle("tooltip-off", !state.tooltipEnabled);
    document.body.classList.toggle("tooltip-density-basic", state.tooltipDensity === "basic");
    document.body.classList.toggle("tooltip-density-pro", state.tooltipDensity !== "basic");
    document.body.classList.toggle("ui-lang-en", state.uiLanguage === "en");
    document.body.classList.toggle("ui-lang-eu", state.uiLanguage === "eu");
    document.documentElement.lang = isValidUiLanguage(state.uiLanguage) ? state.uiLanguage : "es";
    applyLanguageUiTexts();
    document.body.classList.toggle("ui-calm", Boolean(state.calmMode));
    document.body.classList.toggle("hover-assist", Boolean(state.hoverAssistEnabled));
    const hoverAssistScale = clamp(Number(state.hoverAssistScale) || 1.22, 1, 1.6);
    const hoverAssistScaleSoft = clamp(1 + ((hoverAssistScale - 1) * 0.55), 1, 1.4);
    document.documentElement.style.setProperty("--hover-assist-scale", hoverAssistScale.toFixed(2));
    document.documentElement.style.setProperty("--hover-assist-scale-soft", hoverAssistScaleSoft.toFixed(2));
    document.body.classList.toggle("workflow-create", workspaceWorkflowMode === "create");
    document.body.classList.toggle("workflow-config", workspaceWorkflowMode === "config");
    document.body.classList.toggle("perf-hud-hidden", !state.showPerformanceHud);
    document.body.classList.toggle("workspace-profile-live", workspaceProfilePreset === "live");
    document.body.classList.toggle("workspace-profile-live-pro", workspaceProfilePreset === "live-pro");
    document.body.classList.toggle("workspace-profile-studio", workspaceProfilePreset === "studio");
    document.body.classList.toggle("workspace-profile-mobile-fast", workspaceProfilePreset === "mobile-fast");
    if (state.toolsDocked && !mobileViewport) {
      document.body.classList.add("tools-docked");
      if (workspaceTools) workspaceTools.classList.add("tools-docked");
    }
    const mobileFastActive = mobileViewport && workspaceProfilePreset === "mobile-fast";
    applyQuickDockVisibilityProfile(mobileFastActive);
    if (mobileFastActive) document.body.classList.add("mobile-fast-mode");
    if (mobileTransportOnlyMode && window.innerWidth <= 900) document.body.classList.add("mobile-transport-only");
    if (mobileFastActive) applyMobileFastSimplifications();
    if (!mobileFastActive && !audioStressProtectionActive) {
      runtimeMaxDrumVoices = MAX_DRUM_VOICES;
      runtimeMaxInstrumentVoices = MAX_INSTRUMENT_VOICES;
    }
    updateStatusStrip();
    updateSidebarCollapseUi();
    refreshWorkspacePanelFocusClasses();
    refreshWorkspacePanelDetailClasses();
    applyWorkspaceToolsDockInline();
    refreshMobileTransportModeUi();
    refreshSamplerBankOptionsForViewport();
    if (performanceHudEl) performanceHudEl.hidden = !state.showPerformanceHud;
    ensureWorkspacePanelOrganizersInitialized();
    applyMasterSectionOrganizerState();
    Object.keys(WORKSPACE_PANEL_SECTION_DEFS).forEach((panelKey) => {
      applyWorkspacePanelSectionOrganizerState(panelKey);
    });
    refreshStartupVisualSceneControls();
    if (!lightweight) {
      refreshWorkspaceButtons();
      if (!mobileFastActive) {
        applyWorkspaceToolsDockWidth();
        const workspaceSearchInput = document.getElementById("workspaceToolsSearch");
        if (workspaceSearchInput && workspaceSearchInput.value !== workspaceToolsSearchQuery) {
          workspaceSearchInput.value = workspaceToolsSearchQuery;
        }
        applyWorkspaceToolsSearchFilter(workspaceToolsSearchQuery);
      }
      refreshWorkspacePanelSidebarDock();
      if (!mobileFastActive) initGlobalTooltips();
      if (panelDocsOpenKey) renderWorkspacePanelDoc(panelDocsOpenKey);
    }
    applyMasterPanelOutputState({ transportActive: state.playing });
    if (!lightweight) requestChannelHoverAssistAnchorsRefresh();
  }

  window.applyWorkspaceUiState = applyWorkspaceUiState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspaceUiState cargado');
})();
