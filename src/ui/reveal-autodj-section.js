/**
 * AUTO-MIGRATED: revealAutoDjSection (Fase 3)
 */
(function() {
  'use strict';

  function revealAutoDjSection() {
    if (state.panelMinimized?.has("autodj")) {
      state.panelMinimized.delete("autodj");
      applyWorkspacePanelState();
      refreshWorkspacePanelControls();
    }
    state.focusedPanel = "autodj";
    applyWorkspaceUiState();
    saveWorkspaceUiState();
    // Cambiar al tab "produce" donde está el Auto DJ
    if (typeof SidebarNavigation !== "undefined" && SidebarNavigation.setActiveTab) {
      SidebarNavigation.setActiveTab("produce");
    }
    const autoDj = document.querySelector('.workspace-panel[data-panel="autodj"]');
    if (autoDj) {
      // Expandir si está colapsado
      autoDj.classList.remove("collapsed");
      autoDj.style.display = "";
      setTimeout(() => {
        autoDj.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } else {
      focusSection('.workspace-panel[data-panel="autodj"]');
    }
  }

  window.revealAutoDjSection = revealAutoDjSection;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] revealAutoDjSection cargado');
})();
