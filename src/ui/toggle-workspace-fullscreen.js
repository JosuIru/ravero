/**
 * AUTO-MIGRATED: toggleWorkspacePanelFullscreen (Fase 3)
 */
(function() {
  'use strict';

  function toggleWorkspacePanelFullscreen(key) {
    const panel = getWorkspacePanelElement(key);
    if (!panel) return;
    if (state.panelMinimized.has(key)) {
      state.panelMinimized.delete(key);
      applyWorkspacePanelState();
    }
  
    const isNativeOn = document.fullscreenElement === panel;
    const isFallbackOn = panel.classList.contains("panel-fullscreen-fallback");
    if (isNativeOn) {
      const exitResult = document.exitFullscreen?.();
      const onDone = () => {
        clearWorkspacePanelFullscreenState(panel);
        refreshWorkspacePanelControls();
        window.dispatchEvent(new Event("resize"));
      };
      if (exitResult && typeof exitResult.finally === "function") exitResult.finally(onDone);
      else onDone();
      return;
    }
    if (isFallbackOn) {
      clearWorkspacePanelFullscreenState(panel);
      refreshWorkspacePanelControls();
      window.dispatchEvent(new Event("resize"));
      return;
    }
  
    closeAllWorkspacePanelFullscreen(panel);
    // Full size fiable en todos los navegadores/entornos.
    panel.classList.add("panel-fullscreen-fallback");
    refreshWorkspacePanelControls();
    window.dispatchEvent(new Event("resize"));
  
    // Activar la pestaña del panel y darle foco
    const tabGroup = panel.dataset.tabGroup;
    if (tabGroup && typeof SidebarNavigation !== "undefined" && SidebarNavigation.setActiveTab) {
      SidebarNavigation.setActiveTab(tabGroup);
    }
    setWorkspaceFocusPanel(key);
  }

  window.toggleWorkspacePanelFullscreen = toggleWorkspacePanelFullscreen;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleWorkspacePanelFullscreen cargado');
})();
