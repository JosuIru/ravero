/**
 * NEON GRID MIXER - Clip Index
 * Índices Map para O(1) lookups en lugar de O(n) con find().
 */

(function () {
  "use strict";

  // Índices principales
  var byId = new Map();      // clipId → clip
  var byTrack = new Map();   // trackId → Set<clipId>

  /**
   * Agrega un clip al índice.
   * @param {Object} clip - Clip a indexar
   */
  function add(clip) {
    if (!clip || !clip.id) return;
    
    // Índice por ID
    byId.set(clip.id, clip);
    
    // Índice por track
    if (!byTrack.has(clip.trackId)) {
      byTrack.set(clip.trackId, new Set());
    }
    byTrack.get(clip.trackId).add(clip.id);
  }

  /**
   * Elimina un clip del índice.
   * @param {string} clipId - ID del clip
   */
  function remove(clipId) {
    var clip = byId.get(clipId);
    if (!clip) return;
    
    byId.delete(clipId);
    
    var trackClips = byTrack.get(clip.trackId);
    if (trackClips) {
      trackClips.delete(clipId);
    }
  }

  /**
   * Actualiza un clip en el índice.
   * @param {Object} clip - Clip actualizado
   */
  function update(clip) {
    var existing = byId.get(clip.id);
    
    // Si cambió de track, actualizar índice de track
    if (existing && existing.trackId !== clip.trackId) {
      var oldTrackClips = byTrack.get(existing.trackId);
      if (oldTrackClips) {
        oldTrackClips.delete(clip.id);
      }
      
      if (!byTrack.has(clip.trackId)) {
        byTrack.set(clip.trackId, new Set());
      }
      byTrack.get(clip.trackId).add(clip.id);
    }
    
    byId.set(clip.id, clip);
  }

  /**
   * Obtiene un clip por ID (O(1)).
   * @param {string} clipId - ID del clip
   * @returns {Object|undefined} Clip o undefined
   */
  function getById(clipId) {
    return byId.get(clipId);
  }

  /**
   * Obtiene todos los clips de un track (O(1) para obtener IDs, O(n) para mapear).
   * @param {string} trackId - ID del track
   * @returns {Array} Array de clips
   */
  function getByTrack(trackId) {
    var clipIds = byTrack.get(trackId);
    if (!clipIds) return [];
    
    var result = [];
    clipIds.forEach(function(clipId) {
      var clip = byId.get(clipId);
      if (clip) result.push(clip);
    });
    return result;
  }

  /**
   * Obtiene todos los clips.
   * @returns {Array} Array de todos los clips
   */
  function getAll() {
    return Array.from(byId.values());
  }

  /**
   * Verifica si existe un clip.
   * @param {string} clipId - ID del clip
   * @returns {boolean}
   */
  function has(clipId) {
    return byId.has(clipId);
  }

  /**
   * Limpia todos los índices.
   */
  function clear() {
    byId.clear();
    byTrack.clear();
  }

  /**
   * Reconstruye índices desde un array de clips.
   * @param {Array} clips - Array de clips
   */
  function rebuild(clips) {
    clear();
    if (!clips || !Array.isArray(clips)) return;
    
    clips.forEach(function(clip) {
      add(clip);
    });
  }

  /**
   * Obtiene estadísticas de los índices.
   * @returns {Object} Stats
   */
  function getStats() {
    var trackStats = {};
    byTrack.forEach(function(clips, trackId) {
      trackStats[trackId] = clips.size;
    });
    
    return {
      totalClips: byId.size,
      totalTracks: byTrack.size,
      clipsByTrack: trackStats
    };
  }

  /**
   * Obtiene clips en un rango de barras.
   * @param {number} startBar - Barra inicial
   * @param {number} endBar - Barra final
   * @param {string} trackId - (Opcional) Filtrar por track
   * @returns {Array} Clips en el rango
   */
  function getInRange(startBar, endBar, trackId) {
    var clips = trackId ? getByTrack(trackId) : getAll();
    
    return clips.filter(function(clip) {
      var clipEnd = clip.startBar + clip.durationBars;
      return clip.startBar < endBar && clipEnd > startBar;
    });
  }

  /**
   * Obtiene el clip en una posición específica.
   * @param {number} bar - Barra
   * @param {string} trackId - ID del track
   * @returns {Object|null} Clip en esa posición o null
   */
  function getAtPosition(bar, trackId) {
    var trackClips = getByTrack(trackId);
    
    for (var i = 0; i < trackClips.length; i++) {
      var clip = trackClips[i];
      var clipEnd = clip.startBar + clip.durationBars;
      if (bar >= clip.startBar && bar < clipEnd) {
        return clip;
      }
    }
    return null;
  }

  var ClipIndex = {
    // CRUD
    add: add,
    remove: remove,
    update: update,
    
    // Queries
    getById: getById,
    getByTrack: getByTrack,
    getAll: getAll,
    has: has,
    getInRange: getInRange,
    getAtPosition: getAtPosition,
    
    // Utilidades
    clear: clear,
    rebuild: rebuild,
    getStats: getStats
  };

  if (typeof window !== "undefined") {
    window.ClipIndex = ClipIndex;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ClipIndex;
  }
})();
