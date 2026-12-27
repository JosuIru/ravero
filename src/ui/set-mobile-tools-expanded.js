/**
 * AUTO-MIGRATED: setMobileToolsExpanded (Fase 3)
 */
(function() {
  'use strict';

  function setMobileToolsExpanded(expanded, options = {}) {
    const { ensureSidebarOpen = true } = options;
    const sidebar = getCachedSelector(".app-sidebar");
    const inlineTools = document.getElementById("sidebarToolsInline");
    if (!sidebar) return;
    if (window.innerWidth > 900) {
      sidebar.classList.remove("tools-expanded");
      if (inlineTools) {
        inlineTools.classList.remove("is-open");
        inlineTools.hidden = false;
        inlineTools.setAttribute("aria-hidden", "false");
      }
      return;
    }
    if (ensureSidebarOpen && expanded && !sidebar.classList.contains("mobile-open")) {
      setMobileSidebarOpen(true);
    }
    const next = Boolean(expanded) && sidebar.classList.contains("mobile-open");
    sidebar.classList.toggle("tools-expanded", next);
    if (inlineTools) {
      inlineTools.classList.toggle("is-open", next);
      inlineTools.hidden = !next;
      inlineTools.setAttribute("aria-hidden", next ? "false" : "true");
    }
  }

  window.setMobileToolsExpanded = setMobileToolsExpanded;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setMobileToolsExpanded cargado');
})();
