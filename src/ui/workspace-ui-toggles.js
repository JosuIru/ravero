// Toggles y refrescos de UI del workspace, migrados del monolito app.js (lote 94).
// Todos operan sobre state y/o el DOM y delegan en helpers ya globales
// (setMobileSidebarOpen, getCachedSelector, getPanelQuickActionActive, setUiTheme,
// applyWorkspaceUiState, saveWorkspaceUiState, WORKSPACE_PANEL_KEYS_SET). Los invocan
// varios módulos de src/ via window.*.
(function () {
  "use strict";

  // En desktop (ancho > 900) cierra la barra lateral móvil si quedó abierta.
  function closeMobileToolsOnDesktop() {
    if (window.innerWidth > 900) setMobileSidebarOpen(false);
  }

  // Marca/desmarca el quick-dock como versión "móvil rápida" (menos detalle).
  function applyQuickDockVisibilityProfile(mobileFastActive = false) {
    const quickDock = getCachedSelector(".quick-dock");
    if (!quickDock) return;
    quickDock.classList.toggle("mobile-fast-dock", Boolean(mobileFastActive));
  }

  // Sincroniza el estado visual (active/aria-pressed) de los botones de acción rápida
  // de cada panel con su estado lógico.
  function refreshPanelQuickActionState() {
    document.querySelectorAll("[data-panel-quick-actions]").forEach((group) => {
      const panelKey = String(group.getAttribute("data-panel-quick-actions") || "");
      group.querySelectorAll("[data-panel-action]").forEach((btn) => {
        const action = String(btn.getAttribute("data-panel-action") || "");
        const active = getPanelQuickActionActive(panelKey, action);
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    });
  }

  // Alterna el "modo calma": vista compacta, dock anclado y panel de arreglo enfocado.
  function toggleCalmMode() {
    state.calmMode = !state.calmMode;
    if (state.calmMode) {
      if (state.viewMode === "full") state.viewMode = "compact";
      if (window.innerWidth >= 980) state.toolsDocked = true;
      if (!state.focusedPanel || !WORKSPACE_PANEL_KEYS_SET.has(state.focusedPanel)) state.focusedPanel = "arrangement";
    }
    applyWorkspaceUiState();
    saveWorkspaceUiState();
  }

  // Alterna el tema de la UI entre alto contraste y el tema por defecto.
  function toggleUiTheme() {
    setUiTheme(state.uiTheme === "hi-contrast" ? "default" : "hi-contrast");
  }

  window.closeMobileToolsOnDesktop = closeMobileToolsOnDesktop;
  window.applyQuickDockVisibilityProfile = applyQuickDockVisibilityProfile;
  window.refreshPanelQuickActionState = refreshPanelQuickActionState;
  window.toggleCalmMode = toggleCalmMode;
  window.toggleUiTheme = toggleUiTheme;
})();
