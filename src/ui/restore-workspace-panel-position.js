/**
 * AUTO-MIGRATED: restoreWorkspacePanelInitialPosition (Fase 3)
 */
(function() {
  'use strict';

  function restoreWorkspacePanelInitialPosition(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return;
    delete state.panelPinned[key];
    state.panelMinimized.delete(key);
    delete state.panelHeights[key];
  
    const currentOrder = state.panelOrder.filter((panelKey) => panelKey !== key);
    const defaultOrder = WORKSPACE_PANEL_KEYS.filter((panelKey) => panelKey !== key);
    const targetIndex = WORKSPACE_PANEL_KEYS.indexOf(key);
  
    let insertAt = currentOrder.length;
    for (let i = targetIndex + 1; i < WORKSPACE_PANEL_KEYS.length; i += 1) {
      const nextKey = WORKSPACE_PANEL_KEYS[i];
      const idx = currentOrder.indexOf(nextKey);
      if (idx !== -1) {
        insertAt = idx;
        break;
      }
    }
    if (insertAt === currentOrder.length) {
      for (let i = targetIndex - 1; i >= 0; i -= 1) {
        const prevKey = WORKSPACE_PANEL_KEYS[i];
        const idx = currentOrder.indexOf(prevKey);
        if (idx !== -1) {
          insertAt = idx + 1;
          break;
        }
      }
    }
  
    currentOrder.splice(insertAt, 0, key);
    state.panelOrder = currentOrder.filter((panelKey) => defaultOrder.includes(panelKey) || panelKey === key);
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    saveWorkspaceUiState();
  }

  window.restoreWorkspacePanelInitialPosition = restoreWorkspacePanelInitialPosition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] restoreWorkspacePanelInitialPosition cargado');
})();
