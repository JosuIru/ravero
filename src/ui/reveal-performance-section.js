/**
 * AUTO-MIGRATED: revealPerformanceSection (Fase 3)
 */
(function() {
  'use strict';

  function revealPerformanceSection() {
    state.showMasterSection = true;
    state.focusedPanel = "master";
    state.masterSectionCollapsed = {
      ...(state.masterSectionCollapsed || {}),
      perf: false,
    };
    applyWorkspaceUiState();
    saveWorkspaceUiState();
    const perfGrid = document.querySelector(".master .performance-grid");
    if (perfGrid) {
      perfGrid.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      focusSection(".master");
    }
  }

  window.revealPerformanceSection = revealPerformanceSection;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] revealPerformanceSection cargado');
})();
