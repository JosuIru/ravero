/**
 * AUTO-MIGRATED: initWorkspaceToolsSectionCollapse (Fase 3)
 */
(function() {
  'use strict';

  function initWorkspaceToolsSectionCollapse(toolsContainer) {
    const sections = toolsContainer.querySelectorAll(".workspace-tools-section");
    const COLLAPSED_STORAGE_KEY = "ngmixer_workspace_collapsed_sections";
  
    // Cargar estado guardado
    let collapsedSections = [];
    try {
      const stored = localStorage.getItem(COLLAPSED_STORAGE_KEY);
      if (stored) {
        collapsedSections = JSON.parse(stored);
      }
    } catch (parseError) {
      collapsedSections = [];
    }
  
    sections.forEach((section, sectionIndex) => {
      const titleElement = section.querySelector(".workspace-section-title");
      if (!titleElement) return;
      titleElement.setAttribute("role", "button");
      titleElement.setAttribute("tabindex", "0");
  
      // Aplicar estado guardado
      if (collapsedSections.includes(sectionIndex)) {
        section.classList.add("collapsed");
      }
      titleElement.setAttribute("aria-expanded", section.classList.contains("collapsed") ? "false" : "true");
  
      const toggleSection = () => {
        const isCollapsed = section.classList.toggle("collapsed");
        titleElement.setAttribute("aria-expanded", isCollapsed ? "false" : "true");
  
        // Guardar estado
        if (isCollapsed) {
          if (!collapsedSections.includes(sectionIndex)) {
            collapsedSections.push(sectionIndex);
          }
        } else {
          collapsedSections = collapsedSections.filter((idx) => idx !== sectionIndex);
        }
  
        try {
          localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(collapsedSections));
        } catch (storageError) {
          // Ignorar
        }
      };
  
      // Añadir listeners de click y teclado
      titleElement.addEventListener("click", toggleSection);
      titleElement.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggleSection();
      });
    });
  }

  window.initWorkspaceToolsSectionCollapse = initWorkspaceToolsSectionCollapse;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initWorkspaceToolsSectionCollapse cargado');
})();
