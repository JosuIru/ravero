/**
 * ============================================================================
 * ARRANGEMENT CLIPS SELECTION MODULE
 * Multi-select, clipboard, batch operations on clips
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // SINGLE SELECTION
  // ============================================

  function selectClip(clipId) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    arrangementState.selectedClipId = clipId;
    safeCall(window.updateArrangementTracks);

    // Si el piano roll está abierto, seguir a la selección: pinchar un clip
    // debe enseñar SUS notas (antes el piano roll se quedaba clavado en el
    // clip anterior y parecía vacío/ajeno con clips del AutoDJ).
    const pianoRoll = window.pianoRollState;
    if (pianoRoll?.visible && typeof window.ensureMidiClipFromArrangementClip === "function") {
      const clip = safeCall(window.getClipById, clipId);
      if (clip) {
        const midiClipId = window.ensureMidiClipFromArrangementClip(clip);
        if (midiClipId && pianoRoll.currentClipId !== midiClipId) {
          pianoRoll.currentClipId = midiClipId;
          safeCall(window.updatePianoRollUI);
        }
      }
    }
  }

  // ============================================
  // MULTI-SELECTION
  // ============================================

  function toggleClipInSelection(clipId) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    if (!arrangementState.selectedClipIds) {
      arrangementState.selectedClipIds = [];
    }

    const index = arrangementState.selectedClipIds.indexOf(clipId);
    if (index === -1) {
      arrangementState.selectedClipIds.push(clipId);
      if (!arrangementState.selectedClipId) {
        arrangementState.selectedClipId = clipId;
      }
    } else {
      arrangementState.selectedClipIds.splice(index, 1);
      if (arrangementState.selectedClipId === clipId) {
        arrangementState.selectedClipId = arrangementState.selectedClipIds[0] || null;
      }
    }

    updateClipSelectionVisuals();
  }

  function selectClipRange(fromClipId, toClipId) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    const fromClip = safeCall(window.getClipById, fromClipId);
    const toClip = safeCall(window.getClipById, toClipId);

    if (!fromClip || !toClip) return;

    if (fromClip.trackId !== toClip.trackId) {
      selectClip(toClipId);
      return;
    }

    const [startBar, endBar] = fromClip.startBar < toClip.startBar
      ? [fromClip.startBar, toClip.startBar + toClip.durationBars]
      : [toClip.startBar, fromClip.startBar + fromClip.durationBars];

    arrangementState.selectedClipIds = arrangementState.clips
      .filter(c => c.trackId === fromClip.trackId &&
                   c.startBar < endBar &&
                   c.startBar + c.durationBars > startBar)
      .map(c => c.id);

    arrangementState.selectedClipId = toClipId;
    updateClipSelectionVisuals();
  }

  function clearMultiSelection() {
    const { arrangementState } = getState();
    if (arrangementState) {
      arrangementState.selectedClipIds = [];
    }
  }

  function updateClipSelectionVisuals() {
    const { arrangementState, ArrangementRenderCache } = getState();
    if (!arrangementState || !ArrangementRenderCache) return;

    ArrangementRenderCache.clipElements.forEach((element, clipId) => {
      const isSelected = clipId === arrangementState.selectedClipId ||
                         arrangementState.selectedClipIds?.includes(clipId);
      element.classList.toggle("selected", isSelected);
    });
  }

  function selectAllClips() {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    arrangementState.selectedClipIds = arrangementState.clips.map(c => c.id);
    arrangementState.selectedClipId = arrangementState.selectedClipIds[0] || null;
    updateClipSelectionVisuals();
  }

  function deselectAllClips() {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    clearMultiSelection();
    arrangementState.selectedClipId = null;
    updateClipSelectionVisuals();
  }

  // ============================================
  // GETTERS
  // ============================================

  function getSelectedClips() {
    const { arrangementState } = getState();
    if (!arrangementState) return [];

    const ids = arrangementState.selectedClipIds?.length > 0
      ? arrangementState.selectedClipIds
      : (arrangementState.selectedClipId ? [arrangementState.selectedClipId] : []);

    return ids.map(id => safeCall(window.getClipById, id)).filter(Boolean);
  }

  // ============================================
  // BATCH OPERATIONS
  // ============================================

  function deleteSelectedClips() {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    const selectedIds = [...(arrangementState.selectedClipIds || [])];
    if (selectedIds.length === 0 && arrangementState.selectedClipId) {
      selectedIds.push(arrangementState.selectedClipId);
    }

    if (selectedIds.length === 0) {
      safeCall(window.showToast, "No hay clips seleccionados", { severity: "info" });
      return;
    }

    selectedIds.forEach(id => {
      const clipIndex = arrangementState.clips.findIndex(c => c.id === id);
      if (clipIndex !== -1) {
        safeCall(window.arrangementRemoveClipAt, clipIndex, { notify: false });
      }
    });

    safeCall(window.notifyArrangementClipMutation, { trackId: null, rebuildSpatialIndex: true });

    clearMultiSelection();
    arrangementState.selectedClipId = null;
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    safeCall(window.showToast, `${selectedIds.length} clip(s) eliminados`, { severity: "success" });
  }

  function toggleMuteSelectedClips() {
    const clips = getSelectedClips();
    if (clips.length === 0) return;

    const anyUnmuted = clips.some(c => !c.muted);
    const newMuteState = anyUnmuted;

    clips.forEach(clip => {
      clip.muted = newMuteState;
    });

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    safeCall(window.showToast, `${clips.length} clip(s) ${newMuteState ? 'muteados' : 'activados'}`, { severity: "info" });
  }

  function duplicateSelectedClips() {
    const { arrangementState } = getState();
    const clips = getSelectedClips();
    if (clips.length === 0 || !arrangementState) return;

    const sortedClips = [...clips].sort((a, b) => a.startBar - b.startBar);
    const lastEnd = Math.max(...sortedClips.map(c => c.startBar + c.durationBars));

    const newClipIds = [];
    sortedClips.forEach(clip => {
      const offset = lastEnd - sortedClips[0].startBar;
      const newStartBar = clip.startBar + offset;

      if (newStartBar + clip.durationBars <= arrangementState.length) {
        const newClip = safeCall(window.addClip, clip.trackId, clip.patternId, newStartBar, clip.durationBars);
        if (newClip) {
          newClip.color = clip.color;
          newClip.muted = clip.muted;
          newClipIds.push(newClip.id);
        }
      }
    });

    if (newClipIds.length > 0) {
      arrangementState.selectedClipIds = newClipIds;
      arrangementState.selectedClipId = newClipIds[0];
      updateClipSelectionVisuals();
      safeCall(window.showToast, `${newClipIds.length} clip(s) duplicados`, { severity: "success" });
    }
  }

  function moveSelectedClips(deltaBars) {
    const { arrangementState, ClipSpatialIndex } = getState();
    const clips = getSelectedClips();
    if (clips.length === 0 || !arrangementState) return;

    const canMove = clips.every(clip => {
      const newStart = clip.startBar + deltaBars;
      return newStart >= 0 && newStart + clip.durationBars <= arrangementState.length;
    });

    if (!canMove) {
      safeCall(window.showToast, "No se pueden mover los clips fuera del rango", { severity: "warning" });
      return;
    }

    const movingIds = new Set(clips.map(c => c.id));
    const hasCollision = ClipSpatialIndex && clips.some(clip => {
      const newStart = clip.startBar + deltaBars;
      return ClipSpatialIndex.getClipsInRange(
        clip.trackId, newStart, newStart + clip.durationBars, clip.id
      ).some(id => !movingIds.has(id));
    });

    if (hasCollision) {
      safeCall(window.showToast, "Hay colisiones en la nueva posicion", { severity: "warning" });
      return;
    }

    clips.forEach(clip => {
      const oldStart = clip.startBar;
      const oldDuration = clip.durationBars;
      clip.startBar += deltaBars;
      safeCall(window.updateClipInIndex, clip, oldStart, oldDuration);
    });

    safeCall(window.notifyArrangementClipMutation, { trackId: null });

    const { ArrangementRenderCache } = getState();
    if (ArrangementRenderCache) {
      ArrangementRenderCache.invalidateAll();
    }

    safeCall(window.updateArrangementTracks);
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // SELECT ADJACENT
  // ============================================

  function selectAdjacentClip(direction = 1) {
    const { arrangementState } = getState();
    if (!arrangementState?.selectedClipId) return;

    const currentClip = safeCall(window.getClipById, arrangementState.selectedClipId);
    if (!currentClip) return;

    const trackClips = arrangementState.clips
      .filter(c => c.trackId === currentClip.trackId)
      .sort((a, b) => a.startBar - b.startBar);

    const currentIndex = trackClips.findIndex(c => c.id === currentClip.id);
    const newIndex = currentIndex + direction;

    if (newIndex >= 0 && newIndex < trackClips.length) {
      selectClip(trackClips[newIndex].id);
    }
  }

  function deleteSelectedClip() {
    const { arrangementState } = getState();
    if (!arrangementState?.selectedClipId) return;
    safeCall(window.removeClip, arrangementState.selectedClipId);
  }

  // ============================================
  // CACHE INVALIDATION
  // ============================================

  function invalidateArrangementCache() {
    const { ArrangementRenderCache } = getState();
    if (ArrangementRenderCache) {
      ArrangementRenderCache.invalidateAll();
    }
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ClipsSelectionModule = {
    selectClip,
    toggleClipInSelection,
    selectClipRange,
    clearMultiSelection,
    updateClipSelectionVisuals,
    selectAllClips,
    deselectAllClips,
    getSelectedClips,
    deleteSelectedClips,
    toggleMuteSelectedClips,
    duplicateSelectedClips,
    moveSelectedClips,
    selectAdjacentClip,
    deleteSelectedClip,
    invalidateArrangementCache,
  };

  // Export interno
  window._arrangementClipsSelection = ClipsSelectionModule;

  // Exports publicos
  window.selectClip = selectClip;
  window.toggleClipInSelection = toggleClipInSelection;
  window.selectClipRange = selectClipRange;
  window.clearMultiSelection = clearMultiSelection;
  window.updateClipSelectionVisuals = updateClipSelectionVisuals;
  window.selectAllClips = selectAllClips;
  window.deselectAllClips = deselectAllClips;
  window.getSelectedClips = getSelectedClips;
  window.deleteSelectedClips = deleteSelectedClips;
  window.toggleMuteSelectedClips = toggleMuteSelectedClips;
  window.duplicateSelectedClips = duplicateSelectedClips;
  window.moveSelectedClips = moveSelectedClips;
  // export retirado (duelo colisiones 2026-07-09): selectAdjacentClip — PISADO
  // por keyboard-shortcuts.js (la única copia con consumidores reales).
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (deleteSelectedClip)
  window.invalidateArrangementCache = invalidateArrangementCache;

  console.log('[ArrangementClipsSelection] Modulo cargado');

})();
