/**
 * AUTO-MIGRATED: applyWorkspacePanelState (Fase 3)
 */
(function() {
  'use strict';

  function applyWorkspacePanelState() {
    const mainContent = getCachedSelector(".app-main-content");
    if (!mainContent) return;
  
    const existing = {};
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      existing[panel.dataset.panel] = panel;
    });
  
    const safeOrder = state.panelOrder.filter((key) => existing[key]);
    WORKSPACE_PANEL_KEYS.forEach((key) => {
      if (existing[key] && !safeOrder.includes(key)) safeOrder.push(key);
    });
    const mobileFastActive = window.innerWidth < 700 && workspaceProfilePreset === "mobile-fast";
    const filteredOrder = mobileFastActive ? safeOrder.filter((key) => MOBILE_FAST_ALLOWED_PANELS.has(key)) : safeOrder;
    state.panelOrder = filteredOrder;
    filteredOrder.forEach((key) => {
      const panel = existing[key];
      if (!panel) return;
  
      // No re-parentar paneles que están temporalmente montados en el drawer
      // (ej. Piano Roll), para evitar que el drawer quede vacío.
      if (panel.closest("#panelDrawerContent")) return;
  
      mainContent.appendChild(panel);
    });
  
    WORKSPACE_PANEL_KEYS.forEach((key) => {
      const panel = getWorkspacePanelElement(key);
      if (!panel) return;
      const minimized = state.panelMinimized.has(key);
      panel.classList.toggle("panel-minimized", minimized);
      const height = Number(state.panelHeights[key]);
      panel.style.height = !minimized && Number.isFinite(height) && height > 0 ? `${height}px` : "";
    });
    refreshWorkspacePanelPinClasses();
    refreshWorkspacePanelDetailClasses();
    refreshWorkspacePanelSidebarDock();
    initWorkspacePanelVisibilityObserver();
  }

  window.applyWorkspacePanelState = applyWorkspacePanelState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyWorkspacePanelState cargado');
})();
