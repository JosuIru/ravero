/**
 * AUTO-MIGRATED: initWorkspacePanelVisibilityObserver (Fase 3)
 */
(function() {
  'use strict';

  function initWorkspacePanelVisibilityObserver() {
    if (typeof IntersectionObserver === "undefined") return;
    if (workspacePanelVisibilityObserver) return;
    workspacePanelVisibilityObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const panel = entry.target;
          if (panel?.closest?.("#panelDrawerContent")) {
            panel.classList.remove("panel-out-of-view");
            return;
          }
          const outOfView = !entry.isIntersecting || entry.intersectionRatio < 0.08;
          panel.classList.toggle("panel-out-of-view", outOfView);
          const panelKey = panel?.dataset?.panel;
          if (panelKey === "visualizer") {
            if (shouldRunVisualizerNow()) startVisualizerLoop();
            else stopVisualizerLoop();
          }
        });
      },
      { root: null, threshold: [0, 0.08, 0.25] },
    );
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      workspacePanelVisibilityObserver.observe(panel);
    });
  }

  window.initWorkspacePanelVisibilityObserver = initWorkspacePanelVisibilityObserver;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initWorkspacePanelVisibilityObserver cargado');
})();
