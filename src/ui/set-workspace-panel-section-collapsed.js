/**
 * AUTO-MIGRATED: setWorkspacePanelSectionCollapsed (Fase 3)
 */
(function() {
  'use strict';

  function setWorkspacePanelSectionCollapsed(panelKey, sectionKey, collapsed) {
    if (panelKey === "master") {
      state.masterSectionCollapsed = {
        ...(state.masterSectionCollapsed || {}),
        [sectionKey]: Boolean(collapsed),
      };
      applyMasterSectionOrganizerState();
      return;
    }
    state.panelSectionCollapsed = {
      ...(state.panelSectionCollapsed || {}),
      [getWorkspaceSectionStateKey(panelKey, sectionKey)]: Boolean(collapsed),
    };
    applyWorkspacePanelSectionOrganizerState(panelKey);
  }

  window.setWorkspacePanelSectionCollapsed = setWorkspacePanelSectionCollapsed;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setWorkspacePanelSectionCollapsed cargado');
})();
