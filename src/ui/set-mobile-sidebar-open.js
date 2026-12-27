/**
 * AUTO-MIGRATED: setMobileSidebarOpen (Fase 3)
 */
(function() {
  'use strict';

  function setMobileSidebarOpen(open) {
    const sidebar = getCachedSelector(".app-sidebar");
    if (!sidebar) return;
    const next = Boolean(open) && window.innerWidth <= 900;
    sidebar.classList.toggle("mobile-open", next);
    if (!next) setMobileToolsExpanded(false, { ensureSidebarOpen: false });
    const collapseBtn = document.getElementById("sidebarCollapseBtn");
    if (collapseBtn) {
      collapseBtn.title = next ? "Cerrar menú" : "Colapsar sidebar";
      collapseBtn.setAttribute("aria-label", next ? "Cerrar menú" : "Colapsar sidebar");
    }
    document.body.classList.toggle("mobile-sidebar-open", next);
    const dockSidebarToggle = document.getElementById("dockSidebarToggle");
    if (dockSidebarToggle) {
      dockSidebarToggle.setAttribute("aria-expanded", next ? "true" : "false");
      dockSidebarToggle.setAttribute("aria-pressed", next ? "true" : "false");
      dockSidebarToggle.setAttribute("aria-label", next ? "Cerrar menú" : "Abrir menú");
      dockSidebarToggle.title = next ? "Cerrar menú (M)" : "Menu (M)";
      dockSidebarToggle.classList.toggle("active", next);
    }
    refreshMobileToolsToggleUi();
  }

  window.setMobileSidebarOpen = setMobileSidebarOpen;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setMobileSidebarOpen cargado');
})();
