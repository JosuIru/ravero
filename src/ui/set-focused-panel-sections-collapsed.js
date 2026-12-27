/**
 * AUTO-MIGRATED: setFocusedPanelSectionsCollapsed (Fase 3)
 */
(function() {
  'use strict';

  function setFocusedPanelSectionsCollapsed(collapsed) {
    const panelKey = state.focusedPanel;
    if (!WORKSPACE_PANEL_KEYS_SET.has(panelKey)) return;
    if (panelKey === "master") {
      const next = { ...(state.masterSectionCollapsed || {}) };
      MASTER_SECTION_DEFS.forEach((entry) => {
        next[entry.key] = Boolean(collapsed);
      });
      state.masterSectionCollapsed = next;
      applyMasterSectionOrganizerState();
    } else {
      const defs = WORKSPACE_PANEL_SECTION_DEFS[panelKey];
      if (!Array.isArray(defs) || defs.length === 0) return;
      const next = { ...(state.panelSectionCollapsed || {}) };
      defs.forEach((entry) => {
        next[getWorkspaceSectionStateKey(panelKey, entry.key)] = Boolean(collapsed);
      });
      state.panelSectionCollapsed = next;
      applyWorkspacePanelSectionOrganizerState(panelKey);
    }
    saveWorkspaceUiState();
  }

  window.setFocusedPanelSectionsCollapsed = setFocusedPanelSectionsCollapsed;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setFocusedPanelSectionsCollapsed cargado');
})();
