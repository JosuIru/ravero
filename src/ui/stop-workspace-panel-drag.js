/**
 * AUTO-MIGRATED: stopWorkspacePanelDrag (Fase 3)
 */
(function() {
  'use strict';

  function stopWorkspacePanelDrag(save = true) {
    if (!workspacePanelDragState) return;
    const { key, snapSlot } = workspacePanelDragState;
    const draggedPanel = getWorkspacePanelElement(key);
    if (draggedPanel) draggedPanel.classList.remove("panel-dragging");
    document.body.classList.remove("panel-dragging-active");
    document.body.classList.remove("panel-snap-armed");
    document.removeEventListener("mousemove", throttledWorkspacePanelDragMove);
    document.removeEventListener("mouseup", stopWorkspacePanelDrag);
    if (snapSlot && snapSlot !== "none") {
      state.panelPinned[key] = snapSlot;
      state.panelMinimized.delete(key);
      applyWorkspacePanelState();
      refreshWorkspacePanelControls();
    }
    workspacePanelDragState = null;
    if (save) saveWorkspaceUiState();
  }

  window.stopWorkspacePanelDrag = stopWorkspacePanelDrag;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopWorkspacePanelDrag cargado');
})();
