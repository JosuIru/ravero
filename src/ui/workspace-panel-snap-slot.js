/**
 * AUTO-MIGRATED: getWorkspacePanelSnapSlot (Fase 3)
 */
(function() {
  'use strict';

  function getWorkspacePanelSnapSlot(clientX, clientY) {
    if (window.innerWidth < 700) return "none";
    const edgeX = Math.max(28, Math.round(window.innerWidth * 0.03));
    const edgeY = Math.max(40, Math.round(window.innerHeight * 0.05));
    const nearLeft = clientX <= edgeX;
    const nearRight = clientX >= window.innerWidth - edgeX;
    const nearTop = clientY <= edgeY;
    const nearBottom = clientY >= window.innerHeight - edgeY;
  
    if (nearTop && nearLeft) return "top-left";
    if (nearTop && nearRight) return "top-right";
    if (nearBottom && nearLeft) return "bottom-left";
    if (nearBottom && nearRight) return "bottom-right";
    if (nearTop) return "top";
    if (nearBottom) return "bottom";
    if (nearLeft) return "left";
    if (nearRight) return "right";
    return "none";
  }

  window.getWorkspacePanelSnapSlot = getWorkspacePanelSnapSlot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getWorkspacePanelSnapSlot cargado');
})();
