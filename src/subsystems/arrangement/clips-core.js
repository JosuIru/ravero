/**
 * ============================================================================
 * ARRANGEMENT CLIPS CORE MODULE
 * Operaciones CRUD de clips: crear, mover, eliminar, duplicar
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias del modulo state
  const getState = () => window._arrangementState || {};

  // ============================================
  // CLIP INDEX HELPERS - O(1) lookups
  // ============================================

  function getClipById(clipId) {
    if (typeof window.ClipIndex !== "undefined") {
      return window.ClipIndex.getById(clipId);
    }
    const { arrangementState } = getState();
    return arrangementState?.clips?.find(c => c.id === clipId);
  }

  function syncClipIndex() {
    const { arrangementState, ClipSpatialIndex, invalidateLastClipEndBarCache } = getState();
    if (typeof window.ClipIndex !== "undefined") {
      window.ClipIndex.rebuild(arrangementState.clips);
    }
    if (ClipSpatialIndex) {
      ClipSpatialIndex.rebuild();
    }
    if (typeof invalidateLastClipEndBarCache === "function") {
      invalidateLastClipEndBarCache(null);
    }
  }

  function addClipToIndex(clip) {
    const { ClipSpatialIndex } = getState();
    if (typeof window.ClipIndex !== "undefined") {
      window.ClipIndex.add(clip);
    }
    if (ClipSpatialIndex) {
      ClipSpatialIndex.addClip(clip);
    }
  }

  function removeClipFromIndex(clipId, clipObj = null) {
    const { ClipSpatialIndex } = getState();
    if (typeof window.ClipIndex !== "undefined") {
      window.ClipIndex.remove(clipId);
    }
    if (ClipSpatialIndex && clipObj) {
      const grid = ClipSpatialIndex.trackGrids.get(clipObj.trackId);
      if (grid) {
        const startBar = Math.floor(clipObj.startBar);
        const barSet = grid.get(startBar);
        if (barSet && barSet.has(clipId)) {
          ClipSpatialIndex.removeClip(clipObj);
        }
      }
    }
  }

  function updateClipInIndex(clip, oldStartBar, oldDuration) {
    const { ClipSpatialIndex } = getState();
    if (typeof window.ClipIndex !== "undefined") {
      window.ClipIndex.update(clip);
    }
    if (ClipSpatialIndex) {
      if (oldStartBar !== undefined && oldDuration !== undefined) {
        ClipSpatialIndex.updateClip(clip, oldStartBar, oldDuration);
      } else {
        ClipSpatialIndex.removeClip(clip);
        ClipSpatialIndex.addClip(clip);
      }
    }
  }

  // ============================================
  // CREACION DE CLIPS
  // ============================================

  function createArrangementClip(trackId, patternId, startBar, durationBars = 1) {
    const { arrangementState, ARRANGEMENT_CLIP_COLORS } = getState();
    const instrumentCategory = safeCall(window.inferClipInstrumentCategory, trackId) || "";

    // Un startBar NEGATIVO crea un "clip fantasma": no se pinta en el timeline (fuera
    // del canvas) y ningún barrido de regeneración lo alcanza, pero puede sonar
    // (cazado en vivo: clip de guitar_rhythm en bar -2 con nota fija repitiéndose).
    const safeStartBar = Math.max(0, Math.round(Number(startBar) || 0));

    return {
      id: crypto.randomUUID?.() || `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      trackId,
      patternId,
      startBar: safeStartBar,
      durationBars,
      type: "midi",
      instrumentCategory,
      color: ARRANGEMENT_CLIP_COLORS[arrangementState.clips.length % ARRANGEMENT_CLIP_COLORS.length],
      muted: false,
      locked: false,
      createdAt: Date.now(),
    };
  }

  // ============================================
  // OPERACIONES CRUD
  // ============================================

  function addClip(trackId, patternId, startBar, durationBars = 1, options = {}) {
    const { arrangementState, updateLastClipEndBarCache } = getState();

    safeCall(window.ensureTrackPatternState, trackId, patternId);

    if (!arrangementState.enabled) {
      safeCall(window.toggleArrangementMode, true);
    }

    const clip = createArrangementClip(trackId, patternId, startBar, durationBars);
    const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, trackId, trackId) || false;
    const channelInstrument = String(window.state?.channels?.[trackId]?.instrument || "").trim();

    const isChannelInstrumentMelodic = channelInstrument && !safeCall(window.isDrumLikeInstrument, channelInstrument, "");
    const safeChannelInstrument = (trackIsDrumLike && isChannelInstrumentMelodic) ? "" : channelInstrument;

    clip.instrument = safeChannelInstrument || (trackIsDrumLike ? "" : safeCall(window.getDefaultMelodicInstrumentForTrack, trackId) || "");
    clip.instrumentCategory = safeCall(window.inferClipInstrumentCategory, trackId, clip.instrument) || "";

    // Verificar colisiones. options.silent: las rutas PROGRAMÁTICAS (AutoDJ
    // sembrando/regenerando cada 2 compases) no deben spamear el toast — en
    // móvil cada toast renderiza DOM y el bucle de resiembra lo convertía en
    // "se atasca componiendo, dice que el clip ya existe".
    if (window.ClipUtils?.checkClipCollision?.(clip, arrangementState.clips)) {
      if (!options.silent) {
        safeCall(window.showToast, "Ya existe un clip en esa posicion", { severity: "warning" });
      }
      return null;
    }

    safeCall(window.arrangementInsertClip, clip, { notify: false });

    if (typeof updateLastClipEndBarCache === "function") {
      updateLastClipEndBarCache(clip);
    }

    safeCall(window.notifyArrangementClipMutation, { trackId });

    if (!trackIsDrumLike && !safeCall(window.isAudioArrangementClip, clip)) {
      safeCall(window.ensureMidiClipFromArrangementClip, clip);
    }

    safeCall(window.syncArrangementTrackInstrumentState);
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return clip;
  }

  function removeClip(clipId) {
    const { arrangementState, ClipSpatialIndex } = getState();
    const clipIndex = arrangementState.clips.findIndex(clip => clip.id === clipId);
    if (clipIndex === -1) return false;

    const removedClip = arrangementState.clips[clipIndex];
    const trackId = removedClip?.trackId;

    if (ClipSpatialIndex && removedClip) {
      ClipSpatialIndex.removeClip(removedClip);
    }

    safeCall(window.arrangementRemoveClipAt, clipIndex, { notify: false });
    safeCall(window.notifyArrangementClipMutation, { trackId: trackId || null });

    if (arrangementState.selectedClipId === clipId) {
      arrangementState.selectedClipId = null;
    }

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return true;
  }

  function moveClip(clipId, newStartBar, newTrackId = null) {
    const { arrangementState } = getState();
    const clip = getClipById(clipId);
    if (!clip) return false;

    const targetTrackId = newTrackId || clip.trackId;
    const clampedStart = Math.max(0, Math.min(newStartBar, arrangementState.length - clip.durationBars));

    const testClip = { trackId: targetTrackId, startBar: clampedStart, durationBars: clip.durationBars };
    if (window.ClipUtils?.checkClipCollision?.(testClip, arrangementState.clips, clipId)) {
      return false;
    }

    const oldStartBar = clip.startBar;
    const oldDuration = clip.durationBars;

    clip.startBar = clampedStart;
    clip.trackId = targetTrackId;
    updateClipInIndex(clip, oldStartBar, oldDuration);
    safeCall(window.notifyArrangementClipMutation, { trackId: null });

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return true;
  }

  function resizeClip(clipId, newDurationBars) {
    const { arrangementState } = getState();
    const clip = getClipById(clipId);
    if (!clip) return false;

    const clampedDuration = Math.max(1, Math.min(newDurationBars, arrangementState.length - clip.startBar));

    const testClip = { trackId: clip.trackId, startBar: clip.startBar, durationBars: clampedDuration };
    if (window.ClipUtils?.checkClipCollision?.(testClip, arrangementState.clips, clipId)) {
      return false;
    }

    const oldDuration = clip.durationBars;
    clip.durationBars = clampedDuration;
    updateClipInIndex(clip, clip.startBar, oldDuration);
    safeCall(window.notifyArrangementClipMutation, { trackId: clip.trackId || null });

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return true;
  }

  function duplicateClip(clipId) {
    const { arrangementState } = getState();
    const sourceClip = getClipById(clipId);
    if (!sourceClip) return null;

    let nextStart = sourceClip.startBar + sourceClip.durationBars;
    while (nextStart + sourceClip.durationBars <= arrangementState.length) {
      const hasCollision = arrangementState.clips.some(existingClip =>
        existingClip.trackId === sourceClip.trackId &&
        nextStart < existingClip.startBar + existingClip.durationBars &&
        nextStart + sourceClip.durationBars > existingClip.startBar
      );

      if (!hasCollision) {
        return addClip(sourceClip.trackId, sourceClip.patternId, nextStart, sourceClip.durationBars);
      }
      nextStart += 1;
    }

    safeCall(window.showToast, "No hay espacio para duplicar el clip", { severity: "warning" });
    return null;
  }

  // ============================================
  // CLIPBOARD OPERATIONS
  // ============================================

  function copySelectedClip() {
    const { arrangementState } = getState();
    if (!arrangementState.selectedClipId) {
      safeCall(window.showToast, "No hay clip seleccionado", { severity: "warning" });
      return;
    }

    const clip = getClipById(arrangementState.selectedClipId);
    if (!clip) return;

    arrangementState.clipboardClip = {
      ...clip,
      id: null,
      originalId: clip.id
    };

    safeCall(window.showToast, `Clip copiado: ${clip.trackId}`, { severity: "success" });
  }

  function pasteClip(targetBar = null, targetTrackId = null) {
    const { arrangementState } = getState();
    if (!arrangementState.clipboardClip) {
      safeCall(window.showToast, "No hay clip en el clipboard", { severity: "warning" });
      return null;
    }

    const clipData = arrangementState.clipboardClip;
    const pasteBar = targetBar ?? arrangementState.currentBar;
    const pasteTrack = targetTrackId ?? clipData.trackId;

    const newClip = addClip(pasteTrack, clipData.patternId, pasteBar, clipData.durationBars);

    if (newClip) {
      newClip.color = clipData.color;
      newClip.midiNotes = clipData.midiNotes ? [...clipData.midiNotes] : undefined;
      newClip.midiClipId = undefined;

      safeCall(window.showToast, `Clip pegado en bar ${pasteBar + 1}`, { severity: "success" });
      safeCall(window.selectClip, newClip.id);
    }

    return newClip;
  }

  function cutSelectedClip() {
    const { arrangementState } = getState();
    if (!arrangementState.selectedClipId) {
      safeCall(window.showToast, "No hay clip seleccionado", { severity: "warning" });
      return;
    }

    copySelectedClip();
    const clipId = arrangementState.selectedClipId;
    removeClip(clipId);
    safeCall(window.showToast, "Clip cortado", { severity: "success" });
  }

  // ============================================
  // CLEAR OPERATIONS
  // ============================================

  function clearAutoDjClips() {
    const { arrangementState } = getState();
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;

    const before = arrangementState.clips.length;
    safeCall(window.arrangementReplaceClips,
      arrangementState.clips.filter(clip => !window.esClipReescribiblePorElMotor(clip)),
      { invalidateSynthCache: true }
    );
    const removed = before - arrangementState.clips.length;

    if (removed > 0) {
      safeCall(window.updateArrangementUI);
      safeCall(window.saveArrangementToStorage);
      safeCall(window.autoDjLog, ` Limpiados ${removed} clips del Auto DJ`);
    }
    return removed;
  }

  function clearAllArrangementClips() {
    const { arrangementState } = getState();
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;

    const count = arrangementState.clips.length;
    safeCall(window.arrangementReplaceClips, [], { invalidateSynthCache: true });
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
    safeCall(window.devLog, "Arrangement", `Limpiados ${count} clips`);
    return count;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ClipsCoreModule = {
    getClipById,
    syncClipIndex,
    addClipToIndex,
    removeClipFromIndex,
    updateClipInIndex,
    createArrangementClip,
    addClip,
    removeClip,
    moveClip,
    resizeClip,
    duplicateClip,
    copySelectedClip,
    pasteClip,
    cutSelectedClip,
    clearAutoDjClips,
    clearAllArrangementClips,
  };

  // Export interno
  window._arrangementClipsCore = ClipsCoreModule;

  // Exports publicos (compatibilidad)
  window.getClipById = getClipById;
  window.syncClipIndex = syncClipIndex;
  window.updateClipInIndex = updateClipInIndex;
  window.createArrangementClip = createArrangementClip;
  window.addClip = addClip;
  window.removeClip = removeClip;
  window.moveClip = moveClip;
  window.resizeClip = resizeClip;
  window.duplicateClip = duplicateClip;
  window.copySelectedClip = copySelectedClip;
  window.pasteClip = pasteClip;
  window.cutSelectedClip = cutSelectedClip;
  window.clearAutoDjClips = clearAutoDjClips;
  window.clearAllArrangementClips = clearAllArrangementClips;

  console.log('[ArrangementClipsCore] Modulo cargado');

})();
