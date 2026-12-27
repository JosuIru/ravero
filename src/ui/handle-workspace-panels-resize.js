/**
 * AUTO-MIGRATED: handleWorkspacePanelsResize (Fase 3)
 */
(function() {
  'use strict';

  function handleWorkspacePanelsResize() {
    // Debounce para evitar múltiples actualizaciones durante resize
    if (workspaceResizeDebounceTimerId) TimerRegistry.clear(workspaceResizeDebounceTimerId);
    workspaceResizeDebounceTimerId = TimerRegistry.setTimeout(() => {
      workspaceResizeDebounceTimerId = null;
      const width = Math.max(0, Math.round(window.innerWidth || document.documentElement.clientWidth || 0));
      const height = Math.max(0, Math.round(window.innerHeight || document.documentElement.clientHeight || 0));
      if (width === workspacePanelsLastResizeWidth && height === workspacePanelsLastResizeHeight) return;
      workspacePanelsLastResizeWidth = width;
      workspacePanelsLastResizeHeight = height;
      applyWorkspacePanelState();
      refreshWorkspacePanelControls();
      refreshWorkspacePanelSidebarDock();
      requestChannelHoverAssistAnchorsRefresh();
    }, IS_MOBILE_DEVICE ? 150 : 80);
  }

  window.handleWorkspacePanelsResize = handleWorkspacePanelsResize;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] handleWorkspacePanelsResize cargado');
})();
