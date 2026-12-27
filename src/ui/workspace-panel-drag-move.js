/**
 * AUTO-MIGRATED: handleWorkspacePanelDragMove (Fase 3)
 */
(function() {
  'use strict';

  function handleWorkspacePanelDragMove(event) {
    if (!workspacePanelDragState) return;
    event.preventDefault();
    const { key, startedPinned, startX, startY } = workspacePanelDragState;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    const dragDistance = Math.hypot(dx, dy);
    const armedForSnap = dragDistance >= 14;
    const snapSlot = armedForSnap ? getWorkspacePanelSnapSlot(event.clientX, event.clientY) : "none";
    workspacePanelDragState.snapSlot = snapSlot;
    document.body.classList.toggle("panel-snap-armed", snapSlot !== "none");
  
    // Si estamos cerca de un borde, priorizamos snap y evitamos reordenado.
    if (snapSlot !== "none") return;
    // Paneles ya fijados no se reordenan en el stack central.
    if (startedPinned) return;
  
    const panels = state.panelOrder
      .map((panelKey) => getWorkspacePanelElement(panelKey))
      .filter(Boolean);
    if (panels.length < 2) return;
  
    const pointerY = event.clientY;
    let targetIndex = panels.length - 1;
    for (let i = 0; i < panels.length; i += 1) {
      const rect = panels[i].getBoundingClientRect();
      if (pointerY < rect.top + rect.height / 2) {
        targetIndex = i;
        break;
      }
    }
  
    const currentIndex = state.panelOrder.indexOf(key);
    if (currentIndex < 0 || targetIndex === currentIndex) return;
    const [entry] = state.panelOrder.splice(currentIndex, 1);
    state.panelOrder.splice(targetIndex, 0, entry);
    applyWorkspacePanelState();
    refreshWorkspacePanelControls();
    const draggedPanel = getWorkspacePanelElement(key);
    if (draggedPanel) draggedPanel.classList.add("panel-dragging");
  }

  window.handleWorkspacePanelDragMove = handleWorkspacePanelDragMove;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] handleWorkspacePanelDragMove cargado');
})();
