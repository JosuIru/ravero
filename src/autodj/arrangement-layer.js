/**
 * ============================================================================
 * AUTO DJ ARRANGEMENT LAYER
 * Sistema de integración del AutoDJ con el Arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CAN PLACE AUTODJ ARRANGEMENT CLIP
  // Verifica si se puede colocar un clip en una posición
  // ============================================

  function canPlaceAutoDjArrangementClip(trackId, startBar, durationBars, excludeClipId = null) {
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;
    if (!arrangementState?.clips) return true;

    const testClip = { trackId, startBar, durationBars };

    // Usar ClipUtils si está disponible
    if (window.ClipUtils?.checkClipCollision) {
      return !window.ClipUtils.checkClipCollision(testClip, arrangementState.clips, excludeClipId || undefined);
    }

    // Fallback: verificación manual
    return !arrangementState.clips.some(clip => {
      if (!clip || clip.id === excludeClipId) return false;
      if (clip.trackId !== trackId) return false;

      const clipStart = Number(clip.startBar) || 0;
      const clipEnd = clipStart + (Number(clip.durationBars) || 1);
      const testStart = startBar;
      const testEnd = startBar + durationBars;

      return testStart < clipEnd && testEnd > clipStart;
    });
  }

  // ============================================
  // GET AUTODJ ARRANGEMENT CONTEXT
  // Obtiene el contexto del arrangement para el AutoDJ
  // ============================================

  function getAutoDjArrangementContext() {
    const state = window.state || {};
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;
    const STEPS = window.STEPS || 16;

    if (!arrangementState) {
      return {
        enabled: false,
        currentBar: 0,
        clips: [],
        tracks: [],
      };
    }

    const currentStep = Math.max(0, Number(state.playbackStepCounter) || 0);
    const currentBar = Math.floor(currentStep / STEPS);

    return {
      enabled: Boolean(arrangementState.enabled),
      currentBar,
      currentStep,
      clips: arrangementState.clips || [],
      tracks: arrangementState.tracks || [],
      length: arrangementState.length || 64,
      loopEnabled: Boolean(arrangementState.loopEnabled),
      loopStart: Number(arrangementState.loopStart) || 0,
      loopEnd: Number(arrangementState.loopEnd) || 64,
    };
  }

  // ============================================
  // GET LAST CLIP END BAR FOR TRACK
  // Obtiene el final del último clip de un track
  // ============================================

  function getLastClipEndBarForTrack(trackId) {
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;
    if (!arrangementState?.clips) return 0;

    let maxEnd = 0;
    for (const clip of arrangementState.clips) {
      if (!clip || clip.trackId !== trackId) continue;
      if (safeCall(window.isAudioArrangementClip, clip)) continue;

      const clipStart = Math.max(0, Number(clip.startBar) || 0);
      const clipDur = Math.max(1, Number(clip.durationBars) || 1);
      const clipEnd = clipStart + clipDur;

      if (clipEnd > maxEnd) maxEnd = clipEnd;
    }

    return maxEnd;
  }

  // ============================================
  // GET AUTODJ TRACK POOL
  // Obtiene los tracks disponibles categorizados
  // ============================================

  function getAutoDjTrackPool() {
    const state = window.state || {};
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;

    const allTracks = (arrangementState?.tracks || [])
      .map(track => String(track?.id || "").trim())
      .filter(trackId => Boolean(trackId) && Array.isArray(state.patternBank?.[trackId]));

    const drumOrder = ["kick", "snare", "hihat", "clap"];
    const bassOrder = ["bass"];
    const melodicKeywords = ["synth", "lead", "pad", "keys", "melody", "chord", "inst_track", "perc", "strings", "brass"];

    const drums = drumOrder.filter(id => allTracks.includes(id));
    const bass = bassOrder.filter(id => allTracks.includes(id));
    const melodic = allTracks.filter(id =>
      !drumOrder.includes(id) && !bassOrder.includes(id) &&
      melodicKeywords.some(kw => id.toLowerCase().includes(kw))
    );
    const other = allTracks.filter(id =>
      !drums.includes(id) && !bass.includes(id) && !melodic.includes(id)
    );

    return {
      all: allTracks,
      drums,
      bass,
      melodic,
      other,
      core: [...drums, ...bass],
    };
  }

  // ============================================
  // GET CLIPS IN RANGE
  // Obtiene clips dentro de un rango de barras
  // ============================================

  function getClipsInRange(startBar, endBar, trackId = null) {
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;
    if (!arrangementState?.clips) return [];

    return arrangementState.clips.filter(clip => {
      if (!clip) return false;
      if (trackId && clip.trackId !== trackId) return false;

      const clipStart = Number(clip.startBar) || 0;
      const clipEnd = clipStart + (Number(clip.durationBars) || 1);

      return clipStart < endBar && clipEnd > startBar;
    });
  }

  // ============================================
  // CALCULATE TARGET BAR FOR NEW CLIP
  // Calcula la mejor posición para un nuevo clip
  // ============================================

  function calculateTargetBarForNewClip(options = {}) {
    const state = window.state || {};
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;
    const STEPS = window.STEPS || 16;

    const songwriterMode = state.autoComposerSongwriterMode !== false;
    const barsPerCycle = Math.max(1, Math.min(16, Math.round(Number(state.autoComposerBars) || 4)));
    const clipBars = options.clipBars || (barsPerCycle >= 8 ? 4 : 2);
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);

    let targetStartBar = currentBar + clipBars;

    if (songwriterMode && arrangementState?.clips) {
      // Buscar el final del último clip
      let lastClipEndBar = 0;

      if (options.trackId) {
        lastClipEndBar = getLastClipEndBarForTrack(options.trackId);
      } else {
        // Máximo de todos los tracks
        const knownTracks = ["kick", "snare", "hihat", "clap", "bass", "instrument", "lead", "pad"];
        for (const trackId of knownTracks) {
          const trackEnd = getLastClipEndBarForTrack(trackId);
          if (trackEnd > lastClipEndBar) lastClipEndBar = trackEnd;
        }
      }

      targetStartBar = Math.max(targetStartBar, lastClipEndBar);
    }

    // Ajustar para loop si está habilitado
    const loopEnabled = Boolean(arrangementState?.loopEnabled);
    if (loopEnabled && !songwriterMode) {
      const loopStart = Math.max(0, Number(arrangementState.loopStart) || 0);
      const loopEnd = Math.max(loopStart + 1, Number(arrangementState.loopEnd) || 64);
      const loopSpan = loopEnd - loopStart;

      while (targetStartBar >= loopEnd) {
        targetStartBar -= loopSpan;
      }
      if (targetStartBar < loopStart) {
        targetStartBar = loopStart;
      }
    }

    return targetStartBar;
  }

  // ============================================
  // GET SECTION INFO FOR BAR
  // Obtiene información de la sección para una barra
  // ============================================

  function getSectionInfoForBar(bar) {
    const STEPS = window.STEPS || 16;
    const step = bar * STEPS;

    const arrangementCtx = safeCall(window.getArrangementContextForStep, step);
    const sectionName = String(arrangementCtx?.section?.name || "loop").toLowerCase();

    // Determinar tipo de sección
    const sectionKey = safeCall(window.getAutoComposerSectionKey, sectionName) || sectionName;
    const isSparse = ["intro", "break", "outro"].includes(sectionKey);
    const isDense = ["drop", "chorus"].includes(sectionKey);
    const isBuild = sectionKey === "build";

    return {
      name: sectionName,
      key: sectionKey,
      isSparse,
      isDense,
      isBuild,
      context: arrangementCtx,
    };
  }

  // ============================================
  // ENSURE AUTODJ ARRANGEMENT MODE
  // Asegura que el modo arrangement esté activo para AutoDJ
  // ============================================

  function ensureAutoDjArrangementMode() {
    const arrangementState = window._arrangementState?.arrangementState || window.arrangementState;

    if (!arrangementState?.enabled) {
      safeCall(window.toggleArrangementMode, true);
      return true;
    }

    return false;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ArrangementLayerModule = {
    canPlaceAutoDjArrangementClip,
    getAutoDjArrangementContext,
    getLastClipEndBarForTrack,
    getAutoDjTrackPool,
    getClipsInRange,
    calculateTargetBarForNewClip,
    getSectionInfoForBar,
    ensureAutoDjArrangementMode,
  };

  // Export interno
  window._autoDjArrangementLayer = ArrangementLayerModule;

  // Exports publicos
  window.canPlaceAutoDjArrangementClip = canPlaceAutoDjArrangementClip;
  window.getAutoDjArrangementContext = getAutoDjArrangementContext;
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (getLastClipEndBarForTrack)
  window.getAutoDjTrackPool = getAutoDjTrackPool;
  window.calculateTargetBarForNewClip = calculateTargetBarForNewClip;
  window.getSectionInfoForBar = getSectionInfoForBar;
  window.ensureAutoDjArrangementMode = ensureAutoDjArrangementMode;

  console.log('[AutoDjArrangementLayer] Modulo cargado');

})();
