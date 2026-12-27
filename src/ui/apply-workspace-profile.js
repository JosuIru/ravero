/**
 * AUTO-MIGRATED: applyWorkspaceProfile (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspaceProfile(profile) {
    const normalizedProfile = profile === "design" ? "mobile-fast" : String(profile || "studio");
    workspaceProfilePreset = ["live", "live-pro", "studio", "mobile-fast"].includes(normalizedProfile) ? normalizedProfile : "studio";
    if (workspaceProfilePreset !== "mobile-fast") {
      ensureProSystemsInitialized();
      ensurePresetBrowserInitialized();
      ensureAiMusicCreatorInitialized();
    }
    workspaceWorkflowMode = "mixed";
    if (workspaceProfilePreset === "live") {
      workspaceModePreset = "performance";
      state.detailMode = "basic";
      state.uiTier = "essential";
      state.calmMode = false;
      state.panelBasic = new Set();
      state.viewMode = "steps";
      state.showMasterSection = true;
      state.showInstrumentSection = false;
      state.showLabSection = false;
      state.focusedPanel = "arrangement";
      applyWorkspaceUiState();
      saveWorkspaceUiState();
      focusSection("[data-panel='arrangement']");
      refreshWorkspaceButtons();
      return;
    }
    if (workspaceProfilePreset === "live-pro") {
      workspaceModePreset = "performance";
      state.detailMode = "advanced";
      state.uiTier = "advanced";
      state.calmMode = false;
      state.panelBasic = new Set(["markov", "arrangement"].filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
      state.viewMode = "steps";
      state.showMasterSection = true;
      state.showInstrumentSection = true;
      state.showLabSection = false;
      state.focusedPanel = "autodj";
      const liveProPrimary = ["autodj", "master", "instrument", "visualizer", "markov", "arrangement"];
      state.panelMinimized = new Set(
        ["livecontrol", "midi", "automation", "guide", "promidi", "export", "multiband", "metering"]
          .filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key))
          .filter((key) => !liveProPrimary.includes(key)),
      );
      const liveProOrder = [...liveProPrimary, ...WORKSPACE_PANEL_KEYS.filter((key) => !liveProPrimary.includes(key))];
      state.panelOrder = liveProOrder;
      applyWorkspaceUiState();
      applyWorkspacePanelState();
      refreshWorkspacePanelControls();
      saveWorkspaceUiState();
      focusSection('.workspace-panel[data-panel="autodj"]');
      refreshWorkspaceButtons();
      return;
    }
    if (workspaceProfilePreset === "studio") {
      workspaceModePreset = "production";
      state.detailMode = "advanced";
      state.uiTier = "advanced";
      state.calmMode = false;
      state.panelBasic = new Set();
      state.viewMode = "full";
      state.showMasterSection = true;
      state.showInstrumentSection = true;
      state.showLabSection = false;
      state.focusedPanel = "master";
      applyWorkspaceUiState();
      saveWorkspaceUiState();
      focusSection(".master");
      refreshWorkspaceButtons();
      return;
    }
    if (workspaceProfilePreset === "mobile-fast") {
      workspaceModePreset = "edit";
      state.detailMode = "basic";
      state.uiTier = "essential";
      state.calmMode = false;
      state.panelBasic = new Set();
      state.viewMode = "steps";
      state.showMasterSection = true;
      state.showInstrumentSection = true;
      state.showLabSection = false;
      state.focusedPanel = "instrument";
      state.panelMinimized = new Set(
        ["livecontrol", "midi", "automation", "guide", "aichat", "promidi"].filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)),
      );
      applyWorkspaceUiState();
      saveWorkspaceUiState();
      refreshWorkspaceButtons();
      focusSection(".instrument");
    }
  }

  window.applyWorkspaceProfile = applyWorkspaceProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspaceProfile cargado');
})();
