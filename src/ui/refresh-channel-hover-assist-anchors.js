/**
 * AUTO-MIGRATED: refreshChannelHoverAssistAnchors (Fase 3)
 */
(function() {
  'use strict';

  function refreshChannelHoverAssistAnchors() {
    const channels = document.querySelectorAll(".channel");
    if (!channels.length) return;
    const viewportWidth = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    channels.forEach((panel) => {
      const rect = panel.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      let nextAnchor = "center";
      if (centerX <= viewportWidth * 0.38) nextAnchor = "left";
      else if (centerX >= viewportWidth * 0.62) nextAnchor = "right";
      if (panel.dataset.hoverAnchor === nextAnchor) return;
      panel.dataset.hoverAnchor = nextAnchor;
      panel.classList.remove("hover-anchor-left", "hover-anchor-center", "hover-anchor-right");
      panel.classList.add(`hover-anchor-${nextAnchor}`);
    });
  }

  window.refreshChannelHoverAssistAnchors = refreshChannelHoverAssistAnchors;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshChannelHoverAssistAnchors cargado');
})();
