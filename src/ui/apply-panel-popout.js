/**
 * AUTO-MIGRATED: applyPanelPopoutModeFromUrl (Fase 3)
 */
(function() {
  'use strict';

  function applyPanelPopoutModeFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("panel");
    if (!requested || !WORKSPACE_PANEL_KEYS_SET.has(requested)) return;
    enableLiveSyncMirroring();
    document.body.classList.add("panel-popout-mode");
    document.body.dataset.popoutPanel = requested;
    setWorkspaceFocusPanel(requested);
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      panel.classList.toggle("panel-popout-target", panel.dataset.panel === requested);
    });
    if (state.panelMinimized.has(requested)) {
      state.panelMinimized.delete(requested);
      applyWorkspacePanelState();
    }
    const panel = getWorkspacePanelElement(requested);
    if (!panel) return;
    const restoreGeometry = getPanelPopoutGeometry(requested);
    if (restoreGeometry) {
      try {
        window.resizeTo(restoreGeometry.width, restoreGeometry.height);
        window.moveTo(restoreGeometry.left, restoreGeometry.top);
      } catch (error) {
        window.RedDeFallos?.anotar(error, 'apply-panel-popout.js · applyPanelPopoutModeFromUrl');
        // Some browsers may block resize/move; ignore.
      }
    }
    if (!panel.classList.contains("panel-fullscreen-fallback") && document.fullscreenElement !== panel) {
      toggleWorkspacePanelFullscreen(requested);
    }
    let lastSignature = "";
    const saveNow = () => {
      const geometry = captureCurrentWindowGeometry();
      if (!geometry) return;
      savePanelPopoutGeometry(requested, geometry);
    };
    const cleanupPopoutGeometryTracking = () => {
      if (panelPopoutGeometrySaveTimerId) {
        TimerRegistry.clear(panelPopoutGeometrySaveTimerId);
        panelPopoutGeometrySaveTimerId = null;
      }
      if (panelPopoutGeometryIntervalId) {
        TimerRegistry.clear(panelPopoutGeometryIntervalId);
        panelPopoutGeometryIntervalId = null;
      }
      if (panelPopoutGeometryResizeHandler) {
        window.removeEventListener("resize", panelPopoutGeometryResizeHandler);
        panelPopoutGeometryResizeHandler = null;
      }
      if (panelPopoutGeometryBeforeUnloadHandler) {
        window.removeEventListener("beforeunload", panelPopoutGeometryBeforeUnloadHandler);
        panelPopoutGeometryBeforeUnloadHandler = null;
      }
    };
    cleanupPopoutGeometryTracking();
    panelPopoutGeometryResizeHandler = () => {
      if (panelPopoutGeometrySaveTimerId) TimerRegistry.clear(panelPopoutGeometrySaveTimerId);
      panelPopoutGeometrySaveTimerId = TimerRegistry.setTimeout(saveNow, 180, "ui");
    };
    panelPopoutGeometryBeforeUnloadHandler = () => {
      saveNow();
      cleanupPopoutGeometryTracking();
    };
    window.addEventListener("resize", panelPopoutGeometryResizeHandler);
    window.addEventListener("beforeunload", panelPopoutGeometryBeforeUnloadHandler);
    panelPopoutGeometryIntervalId = TimerRegistry.setInterval(() => {
      const geometry = captureCurrentWindowGeometry();
      if (!geometry) return;
      const signature = `${geometry.width}x${geometry.height}@${geometry.left},${geometry.top}`;
      if (signature === lastSignature) return;
      lastSignature = signature;
      savePanelPopoutGeometry(requested, geometry);
    }, 900, "ui");
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  window.applyPanelPopoutModeFromUrl = applyPanelPopoutModeFromUrl;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPanelPopoutModeFromUrl cargado');
})();
