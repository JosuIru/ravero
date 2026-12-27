/**
 * ============================================================================
 * ARRANGEMENT MODAL AUDIO MODULE
 * Modal para anadir audio al arrangement (grabar, importar, loops, presets)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SHOW ADD AUDIO MODAL
  // ============================================

  function showAddAudioModal() {
    const existingModal = document.getElementById('addAudioModal');
    if (existingModal) existingModal.remove();

    const modalCategory = `modal:addAudio_${Date.now()}`;

    const modal = document.createElement('div');
    modal.id = 'addAudioModal';
    modal.className = 'pattern-editor-modal glass';
    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name" style="color: #3498DB">ANADIR AUDIO</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small add-audio-modal-close" title="Cerrar">x</button>
        </div>
      </div>
      <div class="add-audio-content" style="padding: 16px;">
        <div class="audio-options" style="display: flex; flex-direction: column; gap: 12px;">
          <button class="audio-option-btn" id="audioRecordOption"
                  style="display: flex; align-items: center; gap: 12px; padding: 16px;
                         background: rgba(231, 76, 60, 0.15); border-radius: 10px;
                         cursor: pointer; transition: background 0.2s, border-color 0.2s; border: 1px solid transparent;">
            <span style="font-size: 2rem;">O</span>
            <div style="text-align: left;">
              <div style="font-weight: 600; color: #E74C3C;">Grabar Audio</div>
              <div style="font-size: 0.7rem; color: var(--muted);">Grabar desde microfono</div>
            </div>
          </button>

          <button class="audio-option-btn" id="audioImportOption"
                  style="display: flex; align-items: center; gap: 12px; padding: 16px;
                         background: rgba(52, 152, 219, 0.15); border-radius: 10px;
                         cursor: pointer; transition: background 0.2s, border-color 0.2s; border: 1px solid transparent;">
            <span style="font-size: 2rem;">+</span>
            <div style="text-align: left;">
              <div style="font-weight: 600; color: #3498DB;">Importar Archivo</div>
              <div style="font-size: 0.7rem; color: var(--muted);">MP3, WAV, AIFF...</div>
            </div>
          </button>

          <button class="audio-option-btn" id="audioLoopsOption"
                  style="display: flex; align-items: center; gap: 12px; padding: 16px;
                         background: rgba(46, 204, 113, 0.15); border-radius: 10px;
                         cursor: pointer; transition: background 0.2s, border-color 0.2s; border: 1px solid transparent;">
            <span style="font-size: 2rem;">~</span>
            <div style="text-align: left;">
              <div style="font-weight: 600; color: #2ECC71;">Biblioteca de Loops</div>
              <div style="font-size: 0.7rem; color: var(--muted);">Loops y samples incluidos</div>
            </div>
          </button>

          <button class="audio-option-btn" id="audioProducerPacksOption"
                  style="display: flex; align-items: center; gap: 12px; padding: 16px;
                         background: rgba(155, 89, 182, 0.15); border-radius: 10px;
                         cursor: pointer; transition: background 0.2s, border-color 0.2s; border: 1px solid transparent;">
            <span style="font-size: 2rem;">#</span>
            <div style="text-align: left;">
              <div style="font-weight: 600; color: #9B59B6;">Producer Packs</div>
              <div style="font-size: 0.7rem; color: var(--muted);">Colecciones profesionales</div>
            </div>
          </button>

          <button class="audio-option-btn" id="audioSongPresetsOption"
                  style="display: flex; align-items: center; gap: 12px; padding: 16px;
                         background: rgba(241, 196, 15, 0.15); border-radius: 10px;
                         cursor: pointer; transition: background 0.2s, border-color 0.2s; border: 1px solid transparent;">
            <span style="font-size: 2rem;">*</span>
            <div style="text-align: left;">
              <div style="font-weight: 600; color: #F1C40F;">Presets de Canciones</div>
              <div style="font-size: 0.7rem; color: var(--muted);">Estilos de grupos famosos</div>
            </div>
          </button>
        </div>

        <input type="file" id="audioFileInput" accept="audio/*" style="display: none;" />
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    safeCall(window.addManagedListener, modal.querySelector('.add-audio-modal-close'), 'click', closeModal, modalCategory);

    modal.querySelectorAll('.audio-option-btn').forEach(btn => {
      safeCall(window.addManagedListener, btn, 'mouseenter', () => {
        btn.style.borderColor = 'var(--accent)';
        btn.style.boxShadow = '0 0 12px rgba(154, 255, 228, 0.3)';
      }, modalCategory);
      safeCall(window.addManagedListener, btn, 'mouseleave', () => {
        btn.style.borderColor = 'transparent';
        btn.style.boxShadow = 'none';
      }, modalCategory);
    });

    safeCall(window.addManagedListener, modal.querySelector('#audioRecordOption'), 'click', () => {
      closeModal();
      setTimeout(() => safeCall(window.startAudioRecording), 200);
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#audioImportOption'), 'click', () => {
      modal.querySelector('#audioFileInput').click();
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#audioFileInput'), 'change', async (event) => {
      const file = event.target.files[0];
      if (file) {
        closeModal();
        await safeCall(window.importAudioFile, file);
      }
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#audioLoopsOption'), 'click', () => {
      closeModal();
      setTimeout(() => {
        // (showLoopsLibraryPanel/toggleLoopsLibrary eliminados: nunca existieron)
        safeCall(window.showToast, 'Abre el panel de Loops Library desde el menu', { severity: 'info' });
      }, 200);
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#audioProducerPacksOption'), 'click', () => {
      closeModal();
      setTimeout(() => safeCall(window.openProducerPacks), 200);
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#audioSongPresetsOption'), 'click', () => {
      closeModal();
      setTimeout(() => safeCall(window.showSongPresetsLibrary), 200);
    }, modalCategory);

    requestAnimationFrame(() => modal.classList.add('open'));
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ModalAudioModule = {
    showAddAudioModal,
  };

  // Export interno
  window._arrangementModalAudio = ModalAudioModule;

  // Exports publicos
  window.showAddAudioModal = showAddAudioModal;

  console.log('[ArrangementModalAudio] Modulo cargado');

})();
