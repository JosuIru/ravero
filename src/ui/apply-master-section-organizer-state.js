/**
 * AUTO-MIGRATED: applyMasterSectionOrganizerState (Fase 3)
 */
(function() {
  'use strict';

  function applyMasterSectionOrganizerState() {
    const master = document.querySelector('.master.workspace-panel[data-panel="master"]');
    if (!master) return;
    const tierRank = getUiTierRank(state.uiTier);
    MASTER_SECTION_DEFS.forEach((entry) => {
      const body = master.querySelector(`[data-master-section-body="${entry.key}"]`) || master.querySelector(entry.selector);
      const toggle = master.querySelector(`[data-master-section-toggle="${entry.key}"]`);
      if (!body || !toggle) return;
      const visibleByTier = tierRank >= getUiTierRank(entry.minTier);
      body.hidden = !visibleByTier;
      toggle.hidden = !visibleByTier;
      // Usar defaultCollapsed si no hay estado guardado
      const savedState = state.masterSectionCollapsed?.[entry.key];
      const collapsed = visibleByTier && (savedState !== undefined ? Boolean(savedState) : Boolean(entry.defaultCollapsed));
      body.classList.toggle("collapsed", collapsed);
      toggle.classList.toggle("collapsed", collapsed);
    });
    refreshPanelQuickActionState();
  }

  window.applyMasterSectionOrganizerState = applyMasterSectionOrganizerState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyMasterSectionOrganizerState cargado');
})();
