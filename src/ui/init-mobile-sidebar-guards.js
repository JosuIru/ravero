/**
 * AUTO-MIGRATED: initMobileSidebarGuards (Fase 3)
 */
(function() {
  'use strict';

  function initMobileSidebarGuards() {
    const sidebar = document.querySelector(".app-sidebar");
    const toggleBtn = document.getElementById("dockSidebarToggle");
    if (!sidebar || !toggleBtn) return;
    document.addEventListener("click", (event) => {
      if (window.innerWidth > 900) return;
      if (!sidebar.classList.contains("mobile-open")) return;
      if (sidebar.contains(event.target)) return;
      if (toggleBtn.contains(event.target)) return;
      setMobileSidebarOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (window.innerWidth > 900) return;
      if (!sidebar.classList.contains("mobile-open")) return;
      setMobileSidebarOpen(false);
    });
  }

  window.initMobileSidebarGuards = initMobileSidebarGuards;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initMobileSidebarGuards cargado');
})();
