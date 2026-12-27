/**
 * AUTO-MIGRATED: applyWorkspaceModePreset (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspaceModePreset(mode, options = {}) {
    const { save = true, focus = true } = options;
    const next = ["production", "performance", "edit"].includes(String(mode)) ? String(mode) : "production";
    workspaceModePreset = next;
    workspaceProfilePreset = next === "performance" ? "live" : (next === "edit" ? "mobile-fast" : "studio");
    if (next === "production") {
      setWorkspaceWorkflowMode("mixed", { save: false, focus: false });
      state.detailMode = "advanced";
      state.viewMode = "full";
      state.showMasterSection = true;
      state.showInstrumentSection = true;
      state.showLabSection = true;
      state.focusedPanel = "arrangement";
    } else if (next === "performance") {
      setWorkspaceWorkflowMode("config", { save: false, focus: false });
      state.detailMode = "advanced";
      state.viewMode = "steps";
      state.showMasterSection = true;
      state.showInstrumentSection = false;
      state.showLabSection = false;
      state.focusedPanel = "master";
      setPerformanceMonitorHubTab("audio", { save: false });
    } else {
      setWorkspaceWorkflowMode("create", { save: false, focus: false });
      state.detailMode = "basic";
      state.viewMode = "compact";
      state.showMasterSection = true;
      state.showInstrumentSection = true;
      state.showLabSection = true;
      state.focusedPanel = "instrument";
      setPerformanceMonitorHubTab("cpu", { save: false });
    }
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    applyWorkspaceUiState();
    refreshWorkspaceButtons();
    if (save) saveWorkspaceUiState();
    if (!focus) return;
    if (next === "performance") focusSection(".master");
    else if (next === "edit") focusSection('.workspace-panel[data-panel="instrument"]');
    else focusSection(".mixer");
  }

  window.applyWorkspaceModePreset = applyWorkspaceModePreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspaceModePreset cargado');
})();
