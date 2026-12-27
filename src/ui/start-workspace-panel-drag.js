/**
 * AUTO-MIGRATED: startWorkspacePanelDrag (Fase 3)
 */
(function() {
  'use strict';

  function startWorkspacePanelDrag(panel, event) {
    if (!panel || event.button !== 0 || event.target.closest(".panel-action")) return;
    const key = panel.dataset.panel;
    if (!key) return;
    const startedPinned = getWorkspacePanelPinSlot(key) !== "none";
    event.preventDefault();
    workspacePanelDragState = {
      key,
      startedPinned,
      snapSlot: "none",
      startX: event.clientX,
      startY: event.clientY,
    };
    panel.classList.add("panel-dragging");
    document.body.classList.add("panel-dragging-active");
    // Crear throttled handler si no existe
    if (!throttledWorkspacePanelDragMove) {
      throttledWorkspacePanelDragMove = createThrottledHandler(handleWorkspacePanelDragMove, 16);
    }
    document.addEventListener("mousemove", throttledWorkspacePanelDragMove);
    document.addEventListener("mouseup", stopWorkspacePanelDrag);
  }

  window.startWorkspacePanelDrag = startWorkspacePanelDrag;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startWorkspacePanelDrag cargado');
})();
