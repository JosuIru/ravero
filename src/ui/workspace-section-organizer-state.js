/**
 * AUTO-MIGRATED: applyWorkspacePanelSectionOrganizerState (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspacePanelSectionOrganizerState(panelKey) {
    const defs = WORKSPACE_PANEL_SECTION_DEFS[panelKey];
    if (!Array.isArray(defs) || defs.length === 0) return;
    const panel = document.querySelector(`.workspace-panel[data-panel="${panelKey}"]`);
    if (!panel) return;
    const tierRank = getUiTierRank(state.uiTier);
    defs.forEach((entry) => {
      const body = panel.querySelector(`[data-workspace-section-body="${entry.key}"]`) || panel.querySelector(entry.selector);
      const toggle = panel.querySelector(`[data-workspace-section-toggle="${entry.key}"]`);
      if (!body || !toggle) return;
      const visibleByTier = (panelKey === "autodj" && entry.key === "debug")
        ? true
        : tierRank >= getUiTierRank(entry.minTier || "advanced");
      body.hidden = !visibleByTier;
      toggle.hidden = !visibleByTier;
      const stateKey = getWorkspaceSectionStateKey(panelKey, entry.key);
      // Usar defaultCollapsed si no hay estado guardado
      const savedState = state.panelSectionCollapsed?.[stateKey];
      const collapsed = visibleByTier && (savedState !== undefined ? Boolean(savedState) : Boolean(entry.defaultCollapsed));
      body.classList.toggle("collapsed", collapsed);
      toggle.classList.toggle("collapsed", collapsed);
    });
    refreshPanelQuickActionState();
  }

  window.applyWorkspacePanelSectionOrganizerState = applyWorkspacePanelSectionOrganizerState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspacePanelSectionOrganizerState cargado');
})();
