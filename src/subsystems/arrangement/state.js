/**
 * ============================================================================
 * ARRANGEMENT STATE MODULE
 * Estado centralizado y caches del sistema de arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const ARRANGEMENT_STORAGE_KEY = "neon-grid-arrangement-v1";
  const ARRANGEMENT_CLIP_COLORS = ["#9affe4", "#ff5d7d", "#ffc857", "#5d9cff", "#c77dff", "#5dff8a", "#ff8a5d", "#5ddcff"];
  const ARRANGEMENT_DEFAULT_BARS = 32;
  const ARRANGEMENT_MIN_BARS = 4;
  const ARRANGEMENT_MAX_BARS = 256;
  const ARRANGEMENT_MARKER_TYPES = ["intro", "verse", "chorus", "bridge", "drop", "outro", "break", "buildup"];
  const ARRANGEMENT_BASE_BAR_WIDTH = 60;

  // ============================================
  // ESTADO PRINCIPAL
  // ============================================

  const arrangementState = {
    enabled: false,
    length: ARRANGEMENT_DEFAULT_BARS,
    loopStart: 0,
    loopEnd: 8,
    loopEnabled: false,
    zoomLevel: 1,
    scrollPosition: 0,
    currentBar: 0,
    currentStep: 0,
    selectedClipId: null,
    selectedClipIds: [],
    clipboardClip: null,
    clips: [],
    markers: [],
    tracks: [],
    snapValue: 0.25,
    _cachedBarWidth: ARRANGEMENT_BASE_BAR_WIDTH,
    _lastZoomLevel: 1,
  };

  // ============================================
  // ESTADO DE PUNCH IN/OUT
  // ============================================

  const punchInOutState = {
    enabled: false,
    punchIn: 4,
    punchOut: 8,
    preRoll: 2,
    postRoll: 1,
    autoStop: true,
    recordedTakes: [],
    activeTrackId: null
  };

  // ============================================
  // BAR WIDTH MEMOIZADO
  // ============================================

  function getArrangementBarWidth() {
    if (arrangementState._lastZoomLevel !== arrangementState.zoomLevel) {
      arrangementState._cachedBarWidth = ARRANGEMENT_BASE_BAR_WIDTH * arrangementState.zoomLevel;
      arrangementState._lastZoomLevel = arrangementState.zoomLevel;
    }
    return arrangementState._cachedBarWidth;
  }

  // ============================================
  // CACHE DE LAST CLIP END BAR POR TRACK
  // ============================================

  const lastClipEndBarCache = new Map();
  let lastClipEndBarCacheVersion = 0;

  function isAudioClipForCache(clip) {
    if (!clip) return false;
    if (typeof window.isAudioArrangementClip === "function") {
      return window.isAudioArrangementClip(clip);
    }
    return clip.type === "audio" || clip.type === "audioFile";
  }

  function getLastClipEndBarForTrack(trackId) {
    const cacheKey = String(trackId);
    if (lastClipEndBarCache.has(cacheKey)) {
      return lastClipEndBarCache.get(cacheKey);
    }
    let maxEnd = 0;
    for (let i = 0; i < arrangementState.clips.length; i++) {
      const clip = arrangementState.clips[i];
      if (!clip || isAudioClipForCache(clip) || String(clip.trackId || "") !== cacheKey) continue;
      const clipStart = Number(clip.startBar) || 0;
      const clipDuration = Math.max(1, Number(clip.durationBars) || 1);
      const clipEnd = clipStart + clipDuration;
      if (clipEnd > maxEnd) maxEnd = clipEnd;
    }
    lastClipEndBarCache.set(cacheKey, maxEnd);
    return maxEnd;
  }

  function updateLastClipEndBarCache(clip) {
    if (!clip || isAudioClipForCache(clip)) return;
    const trackId = String(clip.trackId || "");
    const clipEnd = (Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1);
    const currentMax = lastClipEndBarCache.get(trackId) || 0;
    if (clipEnd > currentMax) {
      lastClipEndBarCache.set(trackId, clipEnd);
    }
  }

  function invalidateLastClipEndBarCache(trackId = null) {
    if (trackId === null) {
      lastClipEndBarCache.clear();
    } else {
      lastClipEndBarCache.delete(String(trackId));
    }
    lastClipEndBarCacheVersion++;
  }

  // ============================================
  // ARRANGEMENT RENDER CACHE
  // ============================================

  const ArrangementRenderCache = {
    clipElements: new Map(),
    trackElements: new Map(),
    clipAreas: new Map(),
    lastStateHash: null,
    lastZoomLevel: 1,
    lastRulerSignature: "",
    forceFullRender: true,
    delegationSetup: false,

    getClipHash(clip) {
      return `${clip.startBar}|${clip.durationBars}|${clip.muted}|${clip.color}|${clip.patternId}|${clip.instrument || ''}|${clip.instrumentCategory || ''}|${clip.frozen || ''}|${clip.locked || ''}|${clip.label || ''}`;
    },

    clear() {
      this.clipElements.clear();
      this.trackElements.clear();
      this.clipAreas.clear();
      this.lastStateHash = null;
      this.lastRulerSignature = "";
      this.forceFullRender = true;
      this.delegationSetup = false;
    },

    invalidateClip(clipId) {
      const element = this.clipElements.get(clipId);
      if (element) {
        element.dataset.needsUpdate = "true";
      }
    },

    invalidateAll() {
      this.forceFullRender = true;
    }
  };

  // ============================================
  // CLIP SPATIAL INDEX - Colisiones O(1)
  // ============================================

  const ClipSpatialIndex = {
    trackGrids: new Map(),

    rebuild() {
      this.trackGrids.clear();
      if (!arrangementState.clips) return;
      arrangementState.clips.forEach(clip => this.addClip(clip));
    },

    addClip(clip) {
      if (!clip || !clip.trackId) return;
      if (!this.trackGrids.has(clip.trackId)) {
        this.trackGrids.set(clip.trackId, new Map());
      }
      const grid = this.trackGrids.get(clip.trackId);
      const startBar = Math.floor(clip.startBar);
      const endBar = Math.ceil(clip.startBar + clip.durationBars);
      for (let bar = startBar; bar < endBar; bar++) {
        if (!grid.has(bar)) {
          grid.set(bar, new Set());
        }
        grid.get(bar).add(clip.id);
      }
    },

    removeClip(clip) {
      if (!clip || !clip.trackId) return;
      const grid = this.trackGrids.get(clip.trackId);
      if (!grid) return;
      const startBar = Math.floor(clip.startBar);
      const endBar = Math.ceil(clip.startBar + clip.durationBars);
      for (let bar = startBar; bar < endBar; bar++) {
        const barSet = grid.get(bar);
        if (barSet) {
          barSet.delete(clip.id);
          if (barSet.size === 0) {
            grid.delete(bar);
          }
        }
      }
    },

    updateClip(clip, oldStartBar, oldDuration) {
      const tempClip = { ...clip, startBar: oldStartBar, durationBars: oldDuration };
      this.removeClip(tempClip);
      this.addClip(clip);
    },

    getClipsInRange(trackId, startBar, endBar, excludeClipId = null) {
      const grid = this.trackGrids.get(trackId);
      if (!grid) return [];
      const collidingIds = new Set();
      const startIdx = Math.floor(startBar);
      const endIdx = Math.ceil(endBar);
      for (let bar = startIdx; bar < endIdx; bar++) {
        const barSet = grid.get(bar);
        if (barSet) {
          barSet.forEach(id => {
            if (id !== excludeClipId) {
              collidingIds.add(id);
            }
          });
        }
      }
      return Array.from(collidingIds);
    },

    hasCollision(trackId, startBar, durationBars, excludeClipId = null) {
      const endBar = startBar + durationBars;
      const colliding = this.getClipsInRange(trackId, startBar, endBar, excludeClipId);
      return colliding.length > 0;
    }
  };

  // ============================================
  // CACHE DE CLIPS ACTIVOS
  // ============================================

  // (clúster activeClipCache/Version/invalidate ELIMINADO 2026-07-05: Map paralela
  // SIN lectores; la caché real y su invalidate viven en get-active-clip-for-track.js)

  // ============================================
  // EXPORTACION INTERNA
  // ============================================

  const ArrangementStateModule = {
    // Constantes
    ARRANGEMENT_STORAGE_KEY,
    ARRANGEMENT_CLIP_COLORS,
    ARRANGEMENT_DEFAULT_BARS,
    ARRANGEMENT_MIN_BARS,
    ARRANGEMENT_MAX_BARS,
    ARRANGEMENT_MARKER_TYPES,
    ARRANGEMENT_BASE_BAR_WIDTH,

    // Estado
    arrangementState,
    punchInOutState,

    // Funciones de cache
    getArrangementBarWidth,
    getLastClipEndBarForTrack,
    updateLastClipEndBarCache,
    invalidateLastClipEndBarCache,
    invalidateActiveClipCache,

    // Estructuras de cache
    ArrangementRenderCache,
    ClipSpatialIndex,
    lastClipEndBarCache,

    // Helpers
    isAudioClipForCache,
  };

  // Export interno para otros modulos del arrangement
  window._arrangementState = ArrangementStateModule;

  // Exports publicos (compatibilidad)
  window.arrangementState = arrangementState;
  window.punchInOutState = punchInOutState;
  window.getArrangementBarWidth = getArrangementBarWidth;
  window.getLastClipEndBarForTrack = getLastClipEndBarForTrack;
  window.invalidateLastClipEndBarCache = invalidateLastClipEndBarCache;
  window.ClipSpatialIndex = ClipSpatialIndex;
  window.ArrangementRenderCache = ArrangementRenderCache;

  // Constantes publicas
  window.ARRANGEMENT_STORAGE_KEY = ARRANGEMENT_STORAGE_KEY;
  window.ARRANGEMENT_CLIP_COLORS = ARRANGEMENT_CLIP_COLORS;
  window.ARRANGEMENT_DEFAULT_BARS = ARRANGEMENT_DEFAULT_BARS;
  window.ARRANGEMENT_MIN_BARS = ARRANGEMENT_MIN_BARS;
  window.ARRANGEMENT_MAX_BARS = ARRANGEMENT_MAX_BARS;
  window.ARRANGEMENT_MARKER_TYPES = ARRANGEMENT_MARKER_TYPES;
  window.ARRANGEMENT_BASE_BAR_WIDTH = ARRANGEMENT_BASE_BAR_WIDTH;

  console.log('[ArrangementState] Modulo cargado');

})();
