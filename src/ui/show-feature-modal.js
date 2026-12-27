/**
 * AUTO-MIGRATED: showFeatureModal (Fase 3)
 */
(function() {
  'use strict';

  function showFeatureModal(featureName, panelId) {
    const modalId = `featureModal_${panelId}`;
    let modal = document.getElementById(modalId);
  
    if (!modal) {
      modal = document.createElement("div");
      modal.id = modalId;
      modal.className = "modal-overlay feature-modal-overlay";
      modal.innerHTML = `
        <div class="modal-dialog feature-modal-dialog">
          <div class="modal-header">
            <h3>${featureName}</h3>
            <button class="modal-close-btn" onclick="closeFeatureModal('${modalId}')">&times;</button>
          </div>
          <div class="modal-body feature-modal-body" id="${modalId}_body">
            <div class="feature-loading">
              <div class="spinner"></div>
              <p>Cargando ${featureName}...</p>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn" onclick="closeFeatureModal('${modalId}')">Cerrar</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
  
    modal.style.display = "flex";
    modal.classList.add("open");
  
    // Cargar contenido específico del feature
    setTimeout(() => loadFeatureContent(panelId, `${modalId}_body`), 100);
  }

  window.showFeatureModal = showFeatureModal;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] showFeatureModal cargado');
})();
