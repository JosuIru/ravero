/**
 * AUTO-MIGRATED: runWorkspaceUiResizeRefresh (Fase 3)
 */
(function() {
  'use strict';

  function runWorkspaceUiResizeRefresh() {
    workspaceUiResizeRaf = 0;
    if (workspaceUiResizeTimerId) {
      TimerRegistry.clear(workspaceUiResizeTimerId);
      workspaceUiResizeTimerId = null;
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    const bucket = getWorkspaceViewportBucket(width);
    const orientation = getWorkspaceViewportOrientation(width, height);
    const deltaW = Math.abs(width - workspaceLastViewportWidth);
    const deltaH = Math.abs(height - workspaceLastViewportHeight);
    const structuralViewportChange = (
      bucket !== workspaceLastViewportBucket
      || orientation !== workspaceLastViewportOrientation
      || deltaW >= 72
      || deltaH >= 96
    );
    workspaceLastViewportBucket = bucket;
    workspaceLastViewportOrientation = orientation;
    workspaceLastViewportWidth = width;
    workspaceLastViewportHeight = height;
  
    closeMobileToolsOnDesktop();
    if (structuralViewportChange) {
      if (state.playing) {
        applyWorkspaceUiState({ lightweight: true });
        scheduleWorkspaceUiDeferredFullApply(IS_MOBILE_DEVICE ? 420 : 280);
      } else {
        applyWorkspaceUiState();
      }
    }
    scheduleResponsiveUiRefresh();
  }

  window.runWorkspaceUiResizeRefresh = runWorkspaceUiResizeRefresh;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runWorkspaceUiResizeRefresh cargado');
})();
