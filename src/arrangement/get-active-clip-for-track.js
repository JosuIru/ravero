/**
 * AUTO-MIGRATED: getActiveArrangementClipForTrack (Fase 3)
 */
(function() {
  'use strict';

  // Caché de clips activos por track (evita .find() repetidos en el scheduler).
  // UNIFICACIÓN 2026-07-05: el estado vivía como `let` top-level de app.js y el
  // invalidate tenía TRIPLE definición (app.js + state.js + clip-queries, cuerpos
  // distintos — las de src eran clústeres muertos sin lectores). Ahora estado e
  // invalidate viven AQUÍ, junto al único lector.
  let activeClipCache = {};
  let activeClipCacheBar = -1;

  function invalidateActiveClipCache() {
    activeClipCache = {};
    activeClipCacheBar = -1;
  }

  function getActiveArrangementClipForTrack(trackId, absoluteStep) {
    if (!arrangementState || !arrangementState.enabled) return null;
    const currentBar = Math.floor(Math.max(0, Number(absoluteStep) || 0) / STEPS);
    const clips = Array.isArray(arrangementState.clips) ? arrangementState.clips : [];
    const clipsRefChanged = getActiveArrangementClipForTrack._clipsRef !== clips;
    const clipsLengthChanged = getActiveArrangementClipForTrack._clipsLength !== clips.length;
  
    // Invalidar caché si cambió el compás o el array de clips.
    if (currentBar !== activeClipCacheBar || clipsRefChanged || clipsLengthChanged) {
      activeClipCache = {};
      activeClipCacheBar = currentBar;
      getActiveArrangementClipForTrack._clipsRef = clips;
      getActiveArrangementClipForTrack._clipsLength = clips.length;

      const latestManagedByTrack = {};
      for (let i = 0; i < clips.length; i += 1) {
        const clipItem = clips[i];
        if (!clipItem || clipItem.muted) continue;
        const normalizedTrackId = String(clipItem.trackId || "").trim();
        if (!normalizedTrackId) continue;

        const startBar = Number(clipItem.startBar) || 0;
        const durationBars = Math.max(1, Number(clipItem.durationBars) || 1);
        const isActive = currentBar >= startBar && currentBar < (startBar + durationBars);
        if (isActive && !Object.prototype.hasOwnProperty.call(activeClipCache, normalizedTrackId)) {
          activeClipCache[normalizedTrackId] = clipItem;
          continue;
        }

        if (!window.esClipReescribiblePorElMotor(clipItem) || startBar > currentBar) continue;
        const prevLatest = latestManagedByTrack[normalizedTrackId];
        if (!prevLatest || startBar > (Number(prevLatest.startBar) || 0)) {
          latestManagedByTrack[normalizedTrackId] = clipItem;
        }
      }

      for (const [normalizedTrackId, clipItem] of Object.entries(latestManagedByTrack)) {
        if (!Object.prototype.hasOwnProperty.call(activeClipCache, normalizedTrackId)) {
          activeClipCache[normalizedTrackId] = clipItem;
        }
      }
    }
  
    // Usar caché si existe. FIX: la caché se llena con trackId normalizado (trim);
    // normalizar también el trackId de consulta para que el lookup coincida (antes
    // un trackId con espacios devolvía null aunque el clip existiera). Usar
    // hasOwnProperty seguro vía Object.prototype.
    const normalizedQueryTrackId = String(trackId || "").trim();
    if (Object.prototype.hasOwnProperty.call(activeClipCache, normalizedQueryTrackId)) {
      return activeClipCache[normalizedQueryTrackId];
    }

    activeClipCache[normalizedQueryTrackId] = null;
    return null;
  }

  window.getActiveArrangementClipForTrack = getActiveArrangementClipForTrack;
  window.invalidateActiveClipCache = invalidateActiveClipCache;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getActiveArrangementClipForTrack cargado');
})();
