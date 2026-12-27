/**
 * AUTO-MIGRATED: initPanelQuickActions (Fase 3)
 */
(function() {
  'use strict';

  function initPanelQuickActions() {
    document.querySelectorAll("[data-panel-quick-actions] [data-panel-action]").forEach((btn) => {
      if (btn.dataset.quickActionBound === "1") return;
      btn.dataset.quickActionBound = "1";
      btn.addEventListener("click", () => {
        const group = btn.closest("[data-panel-quick-actions]");
        const panelKey = String(group?.getAttribute("data-panel-quick-actions") || "");
        const action = String(btn.getAttribute("data-panel-action") || "");
        if (!panelKey || !action) return;
        state.focusedPanel = panelKey;
        applyWorkspacePanelQuickPreset(panelKey, action);
        updateStatusStrip();
      });
    });
    refreshPanelQuickActionState();
  }

  window.initPanelQuickActions = initPanelQuickActions;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initPanelQuickActions cargado');
})();
