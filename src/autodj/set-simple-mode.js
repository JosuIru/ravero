/**
 * AUTO-MIGRATED: setAutoDjSimpleMode (Fase 3)
 */
(function() {
  'use strict';

  function setAutoDjSimpleMode(enabled, options = {}) {
    const { save = true } = options;
    state.autoDjSimpleMode = Boolean(enabled);
    if (!state.autoDjSimpleMode && state.uiTier === "essential") {
      setUiTier("advanced");
    }
    const proControlsList = document.querySelectorAll('[id="autoDjProControls"]');
    proControlsList.forEach((proControls) => {
      proControls.hidden = state.autoDjSimpleMode;
      if (state.autoDjSimpleMode) proControls.setAttribute("hidden", "");
      else proControls.removeAttribute("hidden");
    });
    const simpleCardList = document.querySelectorAll('[id="autoDjSimpleCard"]');
    simpleCardList.forEach((simpleCard) => {
      simpleCard.hidden = !state.autoDjSimpleMode;
      if (state.autoDjSimpleMode) simpleCard.removeAttribute("hidden");
      else simpleCard.setAttribute("hidden", "");
    });
    if (state.autoDjSimpleMode) {
      const next = { ...(state.panelSectionCollapsed || {}) };
      const defs = WORKSPACE_PANEL_SECTION_DEFS.autodj || [];
      defs.forEach((entry) => {
        next[getWorkspaceSectionStateKey("autodj", entry.key)] = true;
      });
      state.panelSectionCollapsed = next;
      applyWorkspacePanelSectionOrganizerState("autodj");
    } else {
      const next = { ...(state.panelSectionCollapsed || {}) };
      next[getWorkspaceSectionStateKey("autodj", "engine")] = false;
      next[getWorkspaceSectionStateKey("autodj", "arrange")] = false;
      state.panelSectionCollapsed = next;
      applyWorkspacePanelSectionOrganizerState("autodj");
    }
    document.querySelectorAll('.workspace-panel[data-panel="autodj"], .auto-dj-lab[data-panel="autodj"]').forEach((panel) => {
      panel.classList.toggle("simple-mode", state.autoDjSimpleMode);
    });
    const simpleToggleBtn = document.getElementById("autoDjSimpleProToggleBtn");
    if (simpleToggleBtn) simpleToggleBtn.textContent = state.autoDjSimpleMode ? "⚙ Pro" : "✨ Simple";
    const toolbarModeBtn = document.getElementById("autoDjToolbarModeBtn");
    if (toolbarModeBtn) {
      toolbarModeBtn.textContent = state.autoDjSimpleMode ? "Vista: Simple" : "Vista: Pro";
      toolbarModeBtn.classList.toggle("active", !state.autoDjSimpleMode);
    }
    if (save) saveWorkspaceUiState();
  }

  window.setAutoDjSimpleMode = setAutoDjSimpleMode;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoDjSimpleMode cargado');
})();
