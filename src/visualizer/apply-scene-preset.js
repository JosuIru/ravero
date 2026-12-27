/**
 * AUTO-MIGRATED: applyVisualScenePreset (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualScenePreset(scene) {
    const presets = {
      minimal: {
        viewMode: "steps",
        detailMode: "basic",
        uiTier: "essential",
        calmMode: true,
        toolsDocked: true,
        focusedPanel: "arrangement",
        showMasterSection: true,
        showInstrumentSection: false,
        showLabSection: false,
        panelBasic: ["arrangement", "visualizer", "markov"],
        panelMinimized: ["master", "instrument", "theremin", "sawblade", "sonify"],
        panelOrder: ["arrangement", "visualizer", "markov", "master", "instrument", "theremin", "sawblade", "sonify"],
      },
      studioFocus: {
        viewMode: "full",
        detailMode: "advanced",
        uiTier: "advanced",
        calmMode: true,
        toolsDocked: false,
        focusedPanel: "master",
        showMasterSection: true,
        showInstrumentSection: true,
        showLabSection: false,
        panelBasic: ["arrangement"],
        panelMinimized: ["theremin", "sawblade", "sonify"],
        panelOrder: ["master", "arrangement", "visualizer", "instrument", "markov", "theremin", "sawblade", "sonify"],
      },
      soundDesign: {
        viewMode: "compact",
        detailMode: "advanced",
        uiTier: "pro",
        calmMode: false,
        toolsDocked: false,
        focusedPanel: "instrument",
        showMasterSection: true,
        showInstrumentSection: true,
        showLabSection: true,
        panelBasic: ["arrangement", "markov"],
        panelMinimized: [],
        panelOrder: ["instrument", "sonify", "visualizer", "master", "arrangement", "markov", "theremin", "sawblade"],
      },
      mobileFast: {
        viewMode: "compact",
        detailMode: "basic",
        uiTier: "essential",
        calmMode: true,
        toolsDocked: false,
        focusedPanel: "autodj",
        showMasterSection: true,
        showInstrumentSection: false,
        showLabSection: false,
        panelBasic: ["master", "autodj", "arrangement"],
        panelMinimized: ["master"],
        panelOrder: ["autodj", "arrangement", "master"],
      },
    };
  
    const preset = presets[scene];
    if (!preset) return;
  
    state.viewMode = preset.viewMode;
    state.detailMode = preset.detailMode;
    state.uiTier = isValidUiTier(preset.uiTier) ? preset.uiTier : "essential";
    state.calmMode = preset.calmMode;
    state.toolsDocked = preset.toolsDocked;
    state.focusedPanel = preset.focusedPanel;
    state.showMasterSection = preset.showMasterSection;
    state.showInstrumentSection = preset.showInstrumentSection;
    state.showLabSection = preset.showLabSection;
    state.panelBasic = new Set(preset.panelBasic.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
    state.panelMinimized = new Set(preset.panelMinimized.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key)));
  
    const ordered = preset.panelOrder.filter((key) => WORKSPACE_PANEL_KEYS_SET.has(key));
    const missing = WORKSPACE_PANEL_KEYS.filter((key) => !ordered.includes(key));
    state.panelOrder = [...ordered, ...missing];
  
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    applyWorkspaceUiState();
    saveWorkspaceUiState();
    refreshWorkspaceLayoutStatus(`escena ${scene} aplicada`);
  }

  window.applyVisualScenePreset = applyVisualScenePreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualScenePreset cargado');
})();
