/**
 * AUTO-MIGRATED: getPlaybackTracksCache (Fase 3)
 */
(function() {
  'use strict';

  function getPlaybackTracksCache() {
    const enabled = arrangementState?.enabled;
    const tracks = Array.isArray(arrangementState?.tracks) ? arrangementState.tracks : null;
    const tracksLen = tracks ? tracks.length : 0;
    // FIRMA BARATA: esta función se llama cada step (ruta de audio más caliente). Antes
    // construía map()+filter()+join() POR STEP aunque la caché acertara → churn de GC =
    // minicortes. Ahora el hit se decide con (enabled, referencia del array, longitud)
    // = O(1) sin asignar nada. Solo en miss reconstruimos ids + union.
    if (playbackTracksCache
        && getPlaybackTracksCache._enabled === enabled
        && getPlaybackTracksCache._tracksRef === tracks
        && getPlaybackTracksCache._tracksLen === tracksLen) {
      return playbackTracksCache;
    }

    const arrangementTrackIds = tracks
      ? tracks.map((track) => String(track?.id || "").trim()).filter(Boolean)
      : [];
    const cacheKey = `${enabled}-${arrangementTrackIds.join("|")}`;
    getPlaybackTracksCache._enabled = enabled;
    getPlaybackTracksCache._tracksRef = tracks;
    getPlaybackTracksCache._tracksLen = tracksLen;

    if (enabled && arrangementTrackIds.length > 0) {
      const union = [...TRACKS];
      arrangementTrackIds.forEach((trackId) => {
        if (!union.includes(trackId)) union.push(trackId);
      });
      playbackTracksCache = union;
    } else {
      playbackTracksCache = TRACKS;
    }
    playbackTracksCacheKey = cacheKey;
    return playbackTracksCache;
  }

  // Invalida la caché de pistas de reproducción (lets top-level de app.js). [lote 128]
  function invalidatePlaybackTracksCache() {
    playbackTracksCache = null;
    playbackTracksCacheKey = "";
  }

  window.getPlaybackTracksCache = getPlaybackTracksCache;
  window.invalidatePlaybackTracksCache = invalidatePlaybackTracksCache;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getPlaybackTracksCache cargado');
})();
