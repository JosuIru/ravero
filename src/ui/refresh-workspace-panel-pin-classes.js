/**
 * AUTO-MIGRATED: refreshWorkspacePanelPinClasses (Fase 3)
 */
(function() {
  'use strict';

  function refreshWorkspacePanelPinClasses() {
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      const key = panel.dataset.panel;
      const slot = getWorkspacePanelPinSlot(key);
      panel.classList.remove(
        "panel-pinned",
        "panel-pinned-top",
        "panel-pinned-right",
        "panel-pinned-bottom",
        "panel-pinned-left",
        "panel-pinned-top-left",
        "panel-pinned-top-right",
        "panel-pinned-bottom-left",
        "panel-pinned-bottom-right",
      );
      if (slot === "none") return;
      panel.classList.add("panel-pinned");
      panel.classList.add(`panel-pinned-${slot}`);
    });
  }

  window.refreshWorkspacePanelPinClasses = refreshWorkspacePanelPinClasses;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshWorkspacePanelPinClasses cargado');
})();
