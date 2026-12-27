/**
 * ============================================================================
 * ARRANGEMENT CLIPS EDITING MODULE
 * Operaciones de edicion avanzada de clips (fade, gain, reverse, loop)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SET CLIP FADE IN
  // ============================================

  function setClipFadeIn(clipId, fadeTime) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.fadeIn = Math.max(0, Math.min(2, fadeTime));
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
  }

  // ============================================
  // SET CLIP FADE OUT
  // ============================================

  function setClipFadeOut(clipId, fadeTime) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.fadeOut = Math.max(0, Math.min(2, fadeTime));
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
  }

  // ============================================
  // SET CLIP GAIN
  // ============================================

  function setClipGain(clipId, gain) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.gain = Math.max(0, Math.min(2, gain));
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // REVERSE CLIP
  // ============================================

  function reverseClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !clip.midiNotes || clip.midiNotes.length === 0) {
      safeCall(window.showToast, "El clip no tiene notas MIDI para invertir", { severity: "warning" });
      return;
    }

    const stepsPerBar = 16;
    const totalSteps = clip.durationBars * stepsPerBar;

    clip.midiNotes = clip.midiNotes.map(note => ({
      ...note,
      // Clampa: las notas que cruzan el final darían startStep negativo y se
      // apilarían en step 0; mantenlas dentro de [0, totalSteps - duration].
      startStep: Math.max(0, Math.min(totalSteps - note.duration, totalSteps - note.startStep - note.duration))
    }));

    // Sincroniza clip.midiNotes -> midiClip.notes (la op muta midiNotes pero playback y
    // piano-roll leen midiClip.notes); definido en clips-operations.js, expuesto en window.
    safeCall(window.syncClipNotesToMidiClip, clip);

    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, "Clip invertido", { severity: "success" });
  }

  // ============================================
  // LOOP CLIP CONTENT
  // ============================================

  function loopClipContent(clipId, times = 2) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !clip.midiNotes) {
      safeCall(window.showToast, "El clip no tiene notas MIDI", { severity: "warning" });
      return;
    }

    times = Math.max(1, Math.min(8, times));

    // resizeClip clampará la duración a (arrangementState.length - clip.startBar);
    // limita las copias a las que caben para no dejar notas colgando fuera del clip.
    const arrangementState = window._arrangementState?.arrangementState;
    if (arrangementState && Number.isFinite(arrangementState.length) && clip.durationBars > 0) {
      const maxBars = arrangementState.length - clip.startBar;
      const maxTimes = Math.floor(maxBars / clip.durationBars);
      times = Math.max(1, Math.min(times, maxTimes));
    }

    const stepsPerBar = 16;
    const originalSteps = clip.durationBars * stepsPerBar;
    const originalNotes = [...clip.midiNotes];

    for (let i = 1; i < times; i++) {
      const offset = i * originalSteps;
      originalNotes.forEach(note => {
        clip.midiNotes.push({
          ...note,
          startStep: note.startStep + offset
        });
      });
    }

    safeCall(window.resizeClip, clipId, clip.durationBars * times);

    safeCall(window.syncClipNotesToMidiClip, clip);

    safeCall(window.showToast, `Contenido duplicado ${times}x`, { severity: "success" });
  }

  // ============================================
  // DELETE SELECTED CLIP
  // ============================================

  function deleteSelectedClip() {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.selectedClipId) return;

    safeCall(window.removeClip, arrangementState.selectedClipId);
    safeCall(window.showToast, "Clip eliminado", { severity: "info" });
  }

  // ============================================
  // SELECT ADJACENT CLIP
  // ============================================

  function selectAdjacentClip(direction = 1) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    const sortedClips = [...arrangementState.clips].sort((a, b) => {
      if (a.trackId !== b.trackId) {
        return arrangementState.tracks.findIndex(t => t.id === a.trackId) -
               arrangementState.tracks.findIndex(t => t.id === b.trackId);
      }
      return a.startBar - b.startBar;
    });

    if (sortedClips.length === 0) return;

    const currentIndex = sortedClips.findIndex(c => c.id === arrangementState.selectedClipId);
    let newIndex;

    if (currentIndex === -1) {
      newIndex = direction > 0 ? 0 : sortedClips.length - 1;
    } else {
      newIndex = (currentIndex + direction + sortedClips.length) % sortedClips.length;
    }

    safeCall(window.selectClip, sortedClips[newIndex].id);
  }

  // ============================================
  // MUTE/UNMUTE CLIP
  // ============================================

  function toggleClipMute(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.muted = !clip.muted;
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, clip.muted ? "Clip silenciado" : "Clip activado", { severity: "info" });
  }

  // ============================================
  // SET CLIP COLOR
  // ============================================

  function setClipColor(clipId, color) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.color = color;
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);
  }

  // ============================================
  // RENAME CLIP
  // ============================================

  function renameClip(clipId, newName) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    clip.name = newName;
    clip.label = newName;
    safeCall(window.saveArrangementToStorage);
    safeCall(window.updateArrangementTracks);

    safeCall(window.showToast, `Clip renombrado: "${newName}"`, { severity: "success" });
  }

  // ============================================
  // SHOW CLIP FADE MODAL
  // ============================================

  function showClipFadeModal(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    const existingModal = document.getElementById('clipFadeModal');
    if (existingModal) existingModal.remove();

    const modalCategory = `modal:clipFade_${Date.now()}`;

    const modal = document.createElement('div');
    modal.id = 'clipFadeModal';
    modal.className = 'pattern-editor-modal glass';
    modal.style.cssText = 'max-width: 300px;';
    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name">FADE</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small fade-modal-close" title="Cerrar">x</button>
        </div>
      </div>
      <div style="padding: 16px;">
        <div style="margin-bottom: 16px;">
          <label style="font-size: 0.8rem; color: var(--muted);">Fade In (segundos)</label>
          <input type="range" id="fadeInSlider" min="0" max="2" step="0.1" value="${clip.fadeIn || 0}" style="width: 100%;" />
          <span id="fadeInValue" style="font-size: 0.75rem;">${(clip.fadeIn || 0).toFixed(1)}s</span>
        </div>
        <div style="margin-bottom: 16px;">
          <label style="font-size: 0.8rem; color: var(--muted);">Fade Out (segundos)</label>
          <input type="range" id="fadeOutSlider" min="0" max="2" step="0.1" value="${clip.fadeOut || 0}" style="width: 100%;" />
          <span id="fadeOutValue" style="font-size: 0.75rem;">${(clip.fadeOut || 0).toFixed(1)}s</span>
        </div>
        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button class="btn btn-small" id="fadeResetBtn">Reset</button>
          <button class="btn btn-small btn-primary" id="fadeApplyBtn">Aplicar</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    safeCall(window.addManagedListener, modal.querySelector('.fade-modal-close'), 'click', closeModal, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#fadeInSlider'), 'input', (e) => {
      modal.querySelector('#fadeInValue').textContent = `${parseFloat(e.target.value).toFixed(1)}s`;
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#fadeOutSlider'), 'input', (e) => {
      modal.querySelector('#fadeOutValue').textContent = `${parseFloat(e.target.value).toFixed(1)}s`;
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#fadeResetBtn'), 'click', () => {
      modal.querySelector('#fadeInSlider').value = 0;
      modal.querySelector('#fadeOutSlider').value = 0;
      modal.querySelector('#fadeInValue').textContent = '0.0s';
      modal.querySelector('#fadeOutValue').textContent = '0.0s';
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#fadeApplyBtn'), 'click', () => {
      const fadeIn = parseFloat(modal.querySelector('#fadeInSlider').value);
      const fadeOut = parseFloat(modal.querySelector('#fadeOutSlider').value);
      setClipFadeIn(clipId, fadeIn);
      setClipFadeOut(clipId, fadeOut);
      safeCall(window.showToast, 'Fades aplicados', { severity: 'success' });
      closeModal();
    }, modalCategory);

    requestAnimationFrame(() => modal.classList.add('open'));
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ClipsEditingModule = {
    setClipFadeIn,
    setClipFadeOut,
    setClipGain,
    reverseClip,
    loopClipContent,
    deleteSelectedClip,
    selectAdjacentClip,
    toggleClipMute,
    setClipColor,
    renameClip,
    showClipFadeModal,
  };

  // Export interno
  window._arrangementClipsEditing = ClipsEditingModule;

  // Exports publicos
  window.setClipFadeIn = setClipFadeIn;
  window.setClipFadeOut = setClipFadeOut;
  window.setClipGain = setClipGain;
  window.reverseClip = reverseClip;
  window.loopClipContent = loopClipContent;
  window.deleteSelectedClip = deleteSelectedClip;
  // export retirado (duelo colisiones 2026-07-09): selectAdjacentClip — PISADO
  // por keyboard-shortcuts.js, cuya copia es la ÚNICA con consumidores (las
  // flechas ←/→ la llaman léxicamente); nadie llama a la global.
  window.toggleClipMute = toggleClipMute;
  window.setClipColor = setClipColor;
  window.renameClip = renameClip;
  window.showClipFadeModal = showClipFadeModal;

  console.log('[ArrangementClipsEditing] Modulo cargado');

})();
