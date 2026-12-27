/**
 * ============================================================================
 * ARRANGEMENT CLIP QUERIES MODULE
 * Funciones de consulta de clips (filtros, busquedas, etc.)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // GET CLIPS FOR TRACK
  // ============================================

  function getClipsForTrack(trackId) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.clips) return [];
    return arrangementState.clips.filter(c => c.trackId === trackId);
  }

  // ============================================
  // GET ACTIVE ARRANGEMENT CLIP FOR TRACK
  // ============================================

  function getActiveArrangementClipForTrack(trackId, currentBar) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.clips) return null;

    const bar = currentBar ?? arrangementState.currentBar ?? 0;
    return arrangementState.clips.find(c =>
      c.trackId === trackId &&
      !c.muted &&
      c.startBar <= bar &&
      (c.startBar + c.durationBars) > bar
    ) || null;
  }

  // ============================================
  // COPY CLIP TO CLIPBOARD
  // ============================================

  function copyClipToClipboard(clipId) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    const clip = safeCall(window.getClipById, clipId);
    if (clip) {
      arrangementState.clipboardClip = { ...clip };
    }
  }

  // ============================================
  // PASTE CLIP FROM CLIPBOARD
  // ============================================

  function pasteClipFromClipboard(targetBar, targetTrackId) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.clipboardClip) return null;

    const newClip = {
      ...arrangementState.clipboardClip,
      id: crypto.randomUUID?.() || `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      startBar: targetBar ?? arrangementState.currentBar ?? 0,
      trackId: targetTrackId ?? arrangementState.clipboardClip.trackId,
      createdAt: Date.now(),
    };

    arrangementState.clips.push(newClip);
    safeCall(window.addClipToIndex, newClip);
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return newClip;
  }

  // ============================================
  // CUT CLIP
  // ============================================

  function cutClip(clipId) {
    copyClipToClipboard(clipId);
    safeCall(window.removeClip, clipId);
  }

  // ============================================
  // SELECT MULTIPLE CLIPS
  // ============================================

  function selectMultipleClips(clipIds) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    arrangementState.selectedClipIds = Array.isArray(clipIds) ? [...clipIds] : [];
    safeCall(window.updateClipSelectionVisuals);
  }

  // ============================================
  // ADD ARRANGEMENT MARKER
  // ============================================

  function addArrangementMarker(bar, type = 'verse', label = '') {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return null;

    if (!arrangementState.markers) arrangementState.markers = [];

    const marker = {
      id: `marker_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bar,
      type,
      label,
    };

    arrangementState.markers.push(marker);
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return marker;
  }

  // ============================================
  // REMOVE ARRANGEMENT MARKER
  // ============================================

  function removeArrangementMarker(markerId) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.markers) return;

    arrangementState.markers = arrangementState.markers.filter(m => m.id !== markerId);
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // GET MARKERS IN RANGE
  // ============================================

  function getMarkersInRange(startBar, endBar) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState?.markers) return [];

    return arrangementState.markers.filter(m => m.bar >= startBar && m.bar <= endBar);
  }

  // ============================================
  // RENDER ARRANGEMENT (stub)
  // ============================================

  function renderArrangement() {
    safeCall(window.renderArrangementPanel);
    safeCall(window.renderArrangementTimeline);
  }

  // ============================================
  // SCHEDULE ARRANGEMENT TRACKS REFRESH
  // ============================================

  function scheduleArrangementTracksRefresh() {
    requestAnimationFrame(() => {
      safeCall(window.updateArrangementTracks);
    });
  }

  // ============================================
  // SCROLL ARRANGEMENT TO
  // ============================================

  function scrollArrangementTo(bar) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    arrangementState.scrollPosition = Math.max(0, bar);
    safeCall(window.updateArrangementUI);
  }

  // ============================================
  // TOGGLE ARRANGEMENT LOOP
  // ============================================

  function toggleArrangementLoop() {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    arrangementState.loopEnabled = !arrangementState.loopEnabled;
    safeCall(window.setArrangementLoop, arrangementState.loopStart, arrangementState.loopEnd, arrangementState.loopEnabled);
  }

  // ============================================
  // OPEN PATTERN EDITOR FOR CLIP
  // ============================================

  function openPatternEditorForClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    if (typeof window.openPianoRoll === 'function') {
      window.openPianoRoll(clip.midiClipId || clipId);
    } else if (typeof window.openClipPatternEditor === 'function') {
      window.openClipPatternEditor(clip);
    }
    // Revelar el Piano Roll en el PanelDock: el #pianoRollPanel "legacy" se mantiene
    // oculto (display:none) — el piano roll REAL vive en el drawer del dock. openPianoRoll
    // (arriba) carga el clip; aquí abrimos el panel para que SE VEA al editar. Sin esto,
    // "Editar" cargaba el clip pero no aparecía nada ("no hace nada").
    try {
      if (window.PanelDock && typeof window.PanelDock.openPanel === 'function') {
        window.PanelDock.openPanel('pianoroll'); // id en minúsculas (como piano-roll-subsystem e index.html); 'pianoRoll' daba "Panel no encontrado" al Editar clip
      }
    } catch (e) { window.RedDeFallos?.anotar(e, 'clip-queries.js · openPatternEditorForClip'); /* dock opcional */ }
  }

  // ============================================
  // OPEN INSTRUMENT EDITOR FOR CLIP
  // ============================================

  function openInstrumentEditorForClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    if (typeof window.showClipInstrumentModal === 'function') {
      window.showClipInstrumentModal(clipId);
    }
  }

  // ============================================
  // ATTACH ARRANGEMENT EVENT LISTENERS
  // ============================================

  function attachArrangementEventListeners() {
    // Los event listeners se manejan en ArrangementControls.init()
    if (typeof window.ArrangementControls !== "undefined" && window.ArrangementControls.init) {
      window.ArrangementControls.init();
    }
  }

  // (invalidateActiveClipCache local ELIMINADO 2026-07-05: delegaba en
  // invalidateLastClipEndBarCache -no-op conocido- y no tenía llamadores;
  // el invalidate real vive en get-active-clip-for-track.js)

  // ============================================
  // EXPORTACION
  // ============================================

  const ClipQueriesModule = {
    getClipsForTrack,
    getActiveArrangementClipForTrack,
    copyClipToClipboard,
    pasteClipFromClipboard,
    cutClip,
    selectMultipleClips,
    addArrangementMarker,
    removeArrangementMarker,
    getMarkersInRange,
    renderArrangement,
    scheduleArrangementTracksRefresh,
    scrollArrangementTo,
    toggleArrangementLoop,
    openPatternEditorForClip,
    openInstrumentEditorForClip,
    attachArrangementEventListeners,
  };

  // Export interno
  window._arrangementClipQueries = ClipQueriesModule;

  // Exports publicos
  window.getClipsForTrack = getClipsForTrack;
  // NO sobreescribir getActiveArrangementClipForTrack: la implementacion
  // autoritativa esta en src/arrangement/get-active-clip-for-track.js y espera
  // ABSOLUTE-STEP como segundo argumento (hace Math.floor(step/STEPS)).
  // Esta version duplicada interpretaba el parametro como BAR, lo que hacia
  // que desde el bar 1 en adelante getActiveArrangementClipForTrack devolviera
  // null para todos los clips (audit objetivo: guitar_rhythm density 0.031
  // cuando debia ser ~0.5). Se mantiene la funcion local por si algun
  // consumidor interno la usa via referencia directa.
  // window.getActiveArrangementClipForTrack = getActiveArrangementClipForTrack;
  window.copyClipToClipboard = copyClipToClipboard;
  window.pasteClipFromClipboard = pasteClipFromClipboard;
  window.cutClip = cutClip;
  window.selectMultipleClips = selectMultipleClips;
  window.addArrangementMarker = addArrangementMarker;
  window.removeArrangementMarker = removeArrangementMarker;
  window.getMarkersInRange = getMarkersInRange;
  window.renderArrangement = renderArrangement;
  window.scheduleArrangementTracksRefresh = scheduleArrangementTracksRefresh;
  window.scrollArrangementTo = scrollArrangementTo;
  window.toggleArrangementLoop = toggleArrangementLoop;
  window.openPatternEditorForClip = openPatternEditorForClip;
  // Alias: window.openClipPatternEditor nunca se definió, pero lo referencian el menú
  // contextual, el doble-clic del clip (ui-tracks) y el atajo de teclado → eran no-ops
  // silenciosos. Lo mapeamos a la ruta real (acepta el objeto clip o su id).
  if (typeof window.openClipPatternEditor !== 'function') {
    window.openClipPatternEditor = (clipOrId) => openPatternEditorForClip(
      clipOrId && clipOrId.id ? clipOrId.id : clipOrId
    );
  }
  window.openInstrumentEditorForClip = openInstrumentEditorForClip;
  window.attachArrangementEventListeners = attachArrangementEventListeners;

  // Alias para compatibilidad

  console.log('[ArrangementClipQueries] Modulo cargado');

})();
