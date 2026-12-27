/**
 * ============================================================================
 * ARRANGEMENT SONG PRESETS MODULE
 * Biblioteca de presets de canciones y carga de estilos
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SHOW SONG PRESETS LIBRARY
  // ============================================

  function showSongPresetsLibrary() {
    const existingModal = document.getElementById('songPresetsModal');
    if (existingModal) existingModal.remove();

    const SONG_PRESETS_LIBRARY = window.SONG_PRESETS_LIBRARY || {};
    if (Object.keys(SONG_PRESETS_LIBRARY).length === 0) {
      safeCall(window.showToast, 'No hay presets de canciones disponibles', { severity: 'warning' });
      return;
    }

    const modalCategory = `modal:songPresets_${Date.now()}`;

    const modal = document.createElement('div');
    modal.id = 'songPresetsModal';
    modal.className = 'pattern-editor-modal glass';
    modal.style.cssText = 'max-width: 600px; max-height: 80vh;';

    let categoriesHtml = '';
    let presetsHtml = '';

    Object.entries(SONG_PRESETS_LIBRARY).forEach(([categoryId, category], idx) => {
      categoriesHtml += `
        <button class="song-category-btn ${idx === 0 ? 'active' : ''}" data-category="${categoryId}"
                style="display: flex; align-items: center; gap: 6px; padding: 8px 12px;
                       background: ${idx === 0 ? 'var(--accent)' : 'rgba(255,255,255,0.08)'};
                       border-radius: 8px; cursor: pointer; border: none;
                       color: ${idx === 0 ? '#000' : '#fff'}; font-weight: 500;">
          <span>${category.icon || ''}</span>
          <span>${category.name || categoryId}</span>
        </button>
      `;

      presetsHtml += `
        <div class="song-presets-category" data-category="${categoryId}" style="${idx === 0 ? '' : 'display: none;'}">
          ${(category.presets || []).map(preset => `
            <div class="song-preset-item" data-preset-id="${preset.id}"
                 style="display: flex; align-items: center; gap: 12px; padding: 12px;
                        background: rgba(255,255,255,0.05); border-radius: 10px;
                        cursor: pointer; transition: all 0.2s; border: 1px solid transparent;
                        margin-bottom: 8px;">
              <div style="flex: 1;">
                <div style="font-weight: 600; color: #fff;">${preset.name}</div>
                <div style="font-size: 0.75rem; color: var(--accent);">${preset.artist || ''}</div>
                <div style="font-size: 0.7rem; color: var(--muted); margin-top: 2px;">
                  ${preset.bpm || 120} BPM - ${preset.description || ''}
                </div>
              </div>
              <button class="btn btn-small song-preset-play" data-preset-id="${preset.id}"
                      style="background: var(--accent); color: #000; padding: 6px 12px;">
                Cargar
              </button>
            </div>
          `).join('')}
        </div>
      `;
    });

    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name" style="color: #F1C40F">PRESETS DE CANCIONES</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small song-presets-close" title="Cerrar">x</button>
        </div>
      </div>
      <div style="padding: 16px;">
        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px;">
          ${categoriesHtml}
        </div>
        <div style="max-height: 50vh; overflow-y: auto; padding-right: 8px;" class="song-presets-list">
          ${presetsHtml}
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    safeCall(window.addManagedListener, modal.querySelector('.song-presets-close'), 'click', closeModal, modalCategory);

    modal.querySelectorAll('.song-category-btn').forEach(btn => {
      safeCall(window.addManagedListener, btn, 'click', () => {
        const categoryId = btn.dataset.category;

        modal.querySelectorAll('.song-category-btn').forEach(b => {
          b.classList.remove('active');
          b.style.background = 'rgba(255,255,255,0.08)';
          b.style.color = '#fff';
        });
        btn.classList.add('active');
        btn.style.background = 'var(--accent)';
        btn.style.color = '#000';

        modal.querySelectorAll('.song-presets-category').forEach(cat => {
          cat.style.display = cat.dataset.category === categoryId ? '' : 'none';
        });
      }, modalCategory);
    });

    modal.querySelectorAll('.song-preset-item').forEach(item => {
      safeCall(window.addManagedListener, item, 'mouseenter', () => {
        item.style.borderColor = 'var(--accent)';
        item.style.background = 'rgba(154, 255, 228, 0.1)';
      }, modalCategory);
      safeCall(window.addManagedListener, item, 'mouseleave', () => {
        item.style.borderColor = 'transparent';
        item.style.background = 'rgba(255,255,255,0.05)';
      }, modalCategory);
    });

    modal.querySelectorAll('.song-preset-play').forEach(btn => {
      safeCall(window.addManagedListener, btn, 'click', (e) => {
        e.stopPropagation();
        const presetId = btn.dataset.presetId;
        loadSongPreset(presetId);
        closeModal();
      }, modalCategory);
    });

    modal.querySelectorAll('.song-preset-item').forEach(item => {
      safeCall(window.addManagedListener, item, 'click', () => {
        const presetId = item.dataset.presetId;
        loadSongPreset(presetId);
        closeModal();
      }, modalCategory);
    });

    requestAnimationFrame(() => modal.classList.add('open'));
  }

  // ============================================
  // LOAD SONG PRESET
  // ============================================

  function loadSongPreset(presetPedido) {
    // Un preset pedido por su clave de antes (botón guardado, acción aprendida) carga el de ahora.
    const presetId = window.NombresDeAntes ? window.NombresDeAntes.dePresetDeCancion(presetPedido) : presetPedido;
    const SONG_PRESETS_LIBRARY = window.SONG_PRESETS_LIBRARY || {};
    let foundPreset = null;

    for (const category of Object.values(SONG_PRESETS_LIBRARY)) {
      const preset = (category.presets || []).find(p => p.id === presetId);
      if (preset) {
        foundPreset = preset;
        break;
      }
    }

    if (!foundPreset) {
      safeCall(window.showToast, `Preset no encontrado: ${presetId}`, { severity: 'error' });
      return;
    }

    clearAllPatternsAndClips();

    if (typeof window.executeAIMusicActions === 'function') {
      window.executeAIMusicActions(foundPreset.actions, { autoClear: false });
      normalizePresetVolumes();
      safeCall(window.showToast, `Cargado: ${foundPreset.name} - ${foundPreset.artist}`, { severity: 'success' });
    } else if (typeof window.AIMusicCreator !== 'undefined' && typeof window.AIMusicCreator.executeActions === 'function') {
      window.AIMusicCreator.executeActions(foundPreset.actions);
      normalizePresetVolumes();
      safeCall(window.showToast, `Cargado: ${foundPreset.name} - ${foundPreset.artist}`, { severity: 'success' });
    } else {
      console.error('[SongPresets] No se encontro funcion para ejecutar acciones');
      safeCall(window.showToast, 'Error al cargar preset', { severity: 'error' });
    }
  }

  // ============================================
  // CLEAR ALL PATTERNS AND CLIPS
  // ============================================

  function clearAllPatternsAndClips() {
    const state = window.state || {};
    const TRACKS = window.TRACKS || [];

    if (state.playing && typeof window.stop === 'function') {
      window.stop();
    }

    TRACKS.forEach(track => {
      if (state.patterns?.[track]) {
        state.patterns[track] = new Array(16).fill(0);
      }
      if (state.patternVelocities?.[track]) {
        state.patternVelocities[track] = new Array(64).fill(1);
      }
    });

    if (state.hihatOpenness) {
      state.hihatOpenness = new Array(64).fill(0);
    }

    if (state.clipNotes) {
      state.clipNotes = Array.from({ length: 16 }, () => null);
    }

    if (state.autoComposerHookNotes) {
      state.autoComposerHookNotes = [];
    }

    if (state.bassNotesByStep) {
      state.bassNotesByStep = Array.from({ length: 16 }, () => null);
    }

    safeCall(window.replaceMidiClips, {});

    if (state.autoComposerEnabled !== undefined) {
      state.autoComposerEnabled = false;
    }

    if (state.clipEnabled !== undefined) {
      state.clipEnabled = false;
    }

    if (state.autoComposerThereminEnabled !== undefined) {
      state.autoComposerThereminEnabled = false;
    }
    if (state.autoComposerSawbladeEnabled !== undefined) {
      state.autoComposerSawbladeEnabled = false;
    }

    safeCall(window.stopSawBladeEngine);

    if (typeof window.thereminState !== 'undefined' && window.thereminState?.gainNode && window.audioCtx) {
      try {
        window.thereminState.gainNode.gain.setTargetAtTime(0, window.audioCtx.currentTime, 0.02);
      } catch (e) { window.RedDeFallos?.anotar(e, 'song-presets.js · clearAllPatternsAndClips'); /* ignore */ }
    }

    const arrangementState = window._arrangementState?.arrangementState;
    if (arrangementState?.clips) {
      safeCall(window.arrangementReplaceClips, [], { invalidateSynthCache: true });
    }

    safeCall(window.requestStepGridVisualRefresh);
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
    safeCall(window.refreshArrangementButton);

    console.log('[SongPresets] Patrones y clips limpiados');
  }

  // ============================================
  // NORMALIZE PRESET VOLUMES
  // ============================================

  function normalizePresetVolumes() {
    const state = window.state || {};
    const TRACKS = window.TRACKS || [];
    const maxChannelVolume = 0.85;
    const maxMasterVolume = 0.75;

    TRACKS.forEach(track => {
      if (state.channels?.[track]) {
        const currentVol = state.channels[track].volume ?? 1;
        if (currentVol > maxChannelVolume) {
          // ARBITRAJE (2026-07-08): sin pre-escritura — el setter canónico ya escribe el estado.
          safeCall(window.setChannelVolume, track, maxChannelVolume);
        }
      }
    });

    if (state.masterVol > maxMasterVolume) {
      state.masterVol = maxMasterVolume;
      const masterVolEl = document.getElementById("masterVol");
      if (masterVolEl) {
        masterVolEl.value = state.masterVol;
      }
      if (typeof window.applyMasterUserVolume === "function") {
        window.applyMasterUserVolume(state.masterVol);   // ley POST: nivel sin tocar el carácter
      } else if (window.masterBus && window.audioCtx) {
        window.masterBus.gain.setTargetAtTime(state.masterVol, window.audioCtx.currentTime, 0.02);
      }
    }

    console.log('[Volumes] Volumenes normalizados para evitar saturacion');
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const SongPresetsModule = {
    showSongPresetsLibrary,
    loadSongPreset,
    clearAllPatternsAndClips,
    normalizePresetVolumes,
  };

  // Export interno
  window._arrangementSongPresets = SongPresetsModule;

  // Exports publicos
  window.showSongPresetsLibrary = showSongPresetsLibrary;
  window.loadSongPreset = loadSongPreset;
  window.clearAllPatternsAndClips = clearAllPatternsAndClips;
  window.normalizePresetVolumes = normalizePresetVolumes;

  console.log('[ArrangementSongPresets] Modulo cargado');

})();
