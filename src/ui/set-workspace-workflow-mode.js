/**
 * AUTO-MIGRATED: setWorkspaceWorkflowMode (Fase 3)
 */
(function() {
  'use strict';

  function setWorkspaceWorkflowMode(mode, options = {}) {
    const { save = true, focus = true } = options;
    const next = ["mixed", "create", "config"].includes(String(mode)) ? String(mode) : "mixed";
    workspaceWorkflowMode = next;
    workspaceModePreset = next === "create" ? "edit" : (next === "config" ? "performance" : "production");
  
    if (next === "create") {
      state.viewMode = "compact";
      state.detailMode = "basic";
      state.uiTier = "advanced";
      state.showMasterSection = true;
      state.showInstrumentSection = true;
      state.showLabSection = true;
      state.focusedPanel = "arrangement";
  
      const primary = ["arrangement", "tracks", "master", "autodj", "instrument", "visualizer", "markov", "sonify"];
      const technical = ["livecontrol", "guide", "midi", "harmony", "aiagent", "freeverb", "automation", "metering", "multiband", "export", "promidi", "aichat"];
      state.panelMinimized = new Set(technical.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
      primary.forEach((key) => state.panelMinimized.delete(key));
  
      const ordered = [...primary, ...WORKSPACE_PANEL_KEYS.filter((key) => !primary.includes(key))];
      state.panelOrder = ordered;
  
      state.masterSectionCollapsed = {
        ...(state.masterSectionCollapsed || {}),
        mix: false,
        perf: false,
        utility: true,
        meters: true,
        live: true,
        pdc: true,
      };
      state.panelSectionCollapsed = {
        ...(state.panelSectionCollapsed || {}),
        [getWorkspaceSectionStateKey("autodj", "engine")]: false,
        [getWorkspaceSectionStateKey("autodj", "mood")]: false,
        [getWorkspaceSectionStateKey("autodj", "arrange")]: true,
        [getWorkspaceSectionStateKey("autodj", "debug")]: true,
      };
    } else if (next === "config") {
      state.viewMode = "full";
      state.detailMode = "advanced";
      state.uiTier = "pro";
      state.showMasterSection = true;
      state.showInstrumentSection = false;
      state.showLabSection = false;
      state.focusedPanel = "master";
  
      const configPrimary = ["master", "livecontrol", "midi", "automation", "metering", "multiband", "export", "promidi"];
      const creative = ["tracks", "autodj", "instrument", "theremin", "sawblade", "visualizer", "markov", "sonify", "guide", "harmony", "aichat", "arrangement"];
      state.panelMinimized = new Set(creative.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
      configPrimary.forEach((key) => state.panelMinimized.delete(key));
  
      const ordered = [...configPrimary, ...WORKSPACE_PANEL_KEYS.filter((key) => !configPrimary.includes(key))];
      state.panelOrder = ordered;
  
      state.masterSectionCollapsed = {
        ...(state.masterSectionCollapsed || {}),
        mix: false,
        perf: false,
        utility: false,
        meters: false,
        live: false,
        pdc: false,
      };
      state.panelSectionCollapsed = {
        ...(state.panelSectionCollapsed || {}),
        [getWorkspaceSectionStateKey("autodj", "debug")]: false,
      };
    }
  
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    applyWorkspaceUiState();
    if (save) saveWorkspaceUiState();
    if (!focus) return;
    if (next === "create") focusSection(".mixer");
    if (next === "config") focusSection(".master");
  }

  window.setWorkspaceWorkflowMode = setWorkspaceWorkflowMode;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setWorkspaceWorkflowMode cargado');
})();
