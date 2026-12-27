/**
 * AUTO-MIGRATED: showFeatureUIModal (Fase 3)
 */
(function() {
  'use strict';

  function showFeatureUIModal(title, contentHTML) {
    const modalId = "featureUIModal";
    const modalCategory = `modal_${modalId}`;
  
    // Cerrar modal anterior si existe
    closeFeatureUIModal();
  
    const modal = document.createElement("div");
    modal.id = modalId;
    modal.className = "modal-overlay feature-ui-modal-overlay";
    modal.style.cssText = "display: flex; position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.8); z-index: 10000; align-items: center; justify-content: center;";
    modal.innerHTML = `
      <div class="modal-dialog feature-ui-modal-dialog" style="background: var(--surface, #1a1a2e); border-radius: 12px; max-width: 900px; width: 90%; max-height: 85vh; overflow: hidden; display: flex; flex-direction: column;">
        <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid rgba(255,255,255,0.1);">
          <h3 style="margin: 0; font-size: 1.25rem;">${title}</h3>
          <button class="modal-close-btn" style="background: none; border: none; color: #fff; font-size: 24px; cursor: pointer; padding: 0; line-height: 1;">&times;</button>
        </div>
        <div class="modal-body feature-ui-modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">
          ${contentHTML}
        </div>
      </div>
    `;
  
    // Función de cleanup para cuando se cierra el modal
    const cleanupModal = () => {
      // Limpiar todos los listeners de esta categoría de modal
      if (typeof ListenerRegistry !== 'undefined') {
        ListenerRegistry.removeCategory(modalCategory);
      }
      modal.remove();
    };
  
    // Registrar listener para el botón de cerrar
    const closeBtn = modal.querySelector('.modal-close-btn');
    if (closeBtn) {
      if (typeof ListenerRegistry !== 'undefined') {
        ListenerRegistry.add(closeBtn, 'click', cleanupModal, false, modalCategory);
      } else {
        closeBtn.addEventListener('click', cleanupModal);
      }
    }
  
    // Cerrar al hacer clic fuera
    const outsideClickHandler = (e) => {
      if (e.target === modal) {
        cleanupModal();
      }
    };
    if (typeof ListenerRegistry !== 'undefined') {
      ListenerRegistry.add(modal, 'click', outsideClickHandler, false, modalCategory);
    } else {
      modal.addEventListener('click', outsideClickHandler);
    }
  
    // Cerrar con Escape
    const escHandler = (e) => {
      if (e.key === 'Escape') {
        cleanupModal();
      }
    };
    if (typeof ListenerRegistry !== 'undefined') {
      ListenerRegistry.add(document, 'keydown', escHandler, false, modalCategory);
    } else {
      document.addEventListener('keydown', escHandler);
    }
  
    document.body.appendChild(modal);
    return modal;
  }

  window.showFeatureUIModal = showFeatureUIModal;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] showFeatureUIModal cargado');
})();
