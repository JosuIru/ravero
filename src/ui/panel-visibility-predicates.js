// Predicados de visibilidad/contexto de paneles, migrados del monolito (lote 81).
// isPanelPopoutWindow detecta si la ventana actual es un popout de un panel (por
// query params); isPanelUiSurfaceVisible decide si la superficie de un panel está
// realmente visible y renderizable. Deps en src/: WORKSPACE_PANEL_KEYS_SET
// (app-constants) e isUiSurfaceRenderable (ui-validators). Solo se invocan en runtime.
(function () {
  "use strict";

  // ¿Es esta ventana un popout de panel? Lo es si la URL trae popout=1 o un
  // panel= cuyo valor es una clave de panel válida del workspace.
  function isPanelPopoutWindow() {
    const params = new URLSearchParams(window.location.search);
    const panel = params.get("panel");
    return params.get("popout") === "1" || (typeof panel === "string" && WORKSPACE_PANEL_KEYS_SET.has(panel));
  }

  // ¿La superficie de UI del panel está visible y vale la pena pintarla? Considera
  // el documento oculto, el PanelDock (drawer activo o panel flotante) y el panel
  // ancla en el workspace (no oculto por pestaña ni fuera de vista).
  function isPanelUiSurfaceVisible(panelId, element = null) {
    if (document.hidden) return false;
    if (isUiSurfaceRenderable(element)) return true;
    const panelDock = globalThis.PanelDock || null;
    if (panelDock) {
      if (panelDock.activePanel === panelId && panelDock.drawer?.classList.contains("open")) return true;
      const floatingPanel = panelDock.floatingPanels?.get?.(panelId) || null;
      if (isUiSurfaceRenderable(floatingPanel)) return true;
    }
    const panel = document.querySelector(`.workspace-panel[data-panel="${panelId}"]`);
    if (!isUiSurfaceRenderable(panel)) return false;
    return !panel.classList.contains("tab-hidden") && !panel.classList.contains("panel-out-of-view");
  }

  window.isPanelPopoutWindow = isPanelPopoutWindow;
  window.isPanelUiSurfaceVisible = isPanelUiSurfaceVisible;
})();
