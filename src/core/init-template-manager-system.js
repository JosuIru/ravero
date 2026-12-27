/**
 * AUTO-MIGRATED: initTemplateManagerSystem (Fase 3)
 */
(function() {
  'use strict';

  function initTemplateManagerSystem() {
    if (typeof getTemplateManager === "undefined") {
      console.warn("[TemplateManager] getTemplateManager no está cargado");
      return;
    }
  
    // window.* (no la bare): la const léxica de app.js puede estar en TDZ si este
    // init corre antes de que app.js la evalúe → "Cannot access before initialization".
    window.templateManagerInstance = getTemplateManager();
    // Templates se cargan automáticamente en el constructor
  
    // Event listener para crear proyecto desde template
    document.addEventListener("template-selected", (event) => {
      const { templateId } = event.detail;
      if (templateId) {
        const projectData = window.templateManagerInstance.createFromTemplate(templateId);
        if (projectData) {
          // loadProjectData no existe en el proyecto: crear desde plantilla lanzaba
          // ReferenceError y no cargaba nada. El cargador real es applyProjectSnapshot.
          if (typeof window.applyProjectSnapshot === 'function') window.applyProjectSnapshot(projectData);
          showToast(`Proyecto creado desde template: ${projectData.name}`, { severity: "success" });
        }
      }
    });
  
    devLog("TemplateManager"," Sistema inicializado con", window.templateManagerInstance.getAllTemplates().length, "templates");
  }

  window.initTemplateManagerSystem = initTemplateManagerSystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initTemplateManagerSystem cargado');
})();
