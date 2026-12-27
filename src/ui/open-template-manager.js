/**
 * AUTO-MIGRATED: openTemplateManagerUI (Fase 3)
 */
(function() {
  'use strict';

  function openTemplateManagerUI() {
    showFeatureUIModal("Template Manager", `
      <div class="template-manager-ui">
        <div class="template-manager-header">
          <h4>Gestor de Plantillas</h4>
          <p>Guarda y carga configuraciones de proyecto.</p>
        </div>
        <div class="template-list" id="templateList">
          <div class="template-item" onclick="loadTemplate('electronic')">
            <span class="template-icon">🎹</span>
            <span class="template-name">Electronic Basic</span>
          </div>
          <div class="template-item" onclick="loadTemplate('hiphop')">
            <span class="template-icon">🎤</span>
            <span class="template-name">Hip Hop</span>
          </div>
          <div class="template-item" onclick="loadTemplate('rock')">
            <span class="template-icon">🎸</span>
            <span class="template-name">Rock Band</span>
          </div>
          <div class="template-item" onclick="loadTemplate('orchestral')">
            <span class="template-icon">🎻</span>
            <span class="template-name">Orchestral</span>
          </div>
        </div>
        <div class="template-actions">
          <button class="btn btn-primary" onclick="saveCurrentAsTemplate()">
            Guardar Actual como Plantilla
          </button>
        </div>
      </div>
    `);
  }

  window.openTemplateManagerUI = openTemplateManagerUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openTemplateManagerUI cargado');
})();
