// Índice global de clips e inserción en el arreglo, migrado del monolito app.js (lote 98).
// OJO: estas son las versiones GLOBALES (window.*) que usan los callers externos —
// distintas de las privadas homónimas dentro del IIFE de
// src/subsystems/arrangement/clips-core.js (ClipsCoreModule), que NO se exponen a window.
// Deps globales: window.ClipIndex, ClipSpatialIndex, arrangementState,
// notifyArrangementClipMutation (todas en window).
(function () {
  "use strict";

  // Añade un clip a los índices de consulta (ClipIndex) y espacial (ClipSpatialIndex).
  // ClipSpatialIndex expone addClip/removeClip (no add/remove); mantener window.ClipIndex
  // es necesario porque getClipById lo usa. Sin esto, los clips de AutoDJ no entraban a
  // ningún índice y getClipById devolvía undefined para ellos.
  function addClipToIndex(clip) {
    if (!clip) return;
    if (typeof window.ClipIndex !== "undefined" && typeof window.ClipIndex.add === "function") {
      window.ClipIndex.add(clip);
    }
    if (typeof ClipSpatialIndex !== "undefined" && typeof ClipSpatialIndex.addClip === "function") {
      ClipSpatialIndex.addClip(clip);
    }
  }

  // Elimina un clip de los índices (si existen).
  function removeClipFromIndex(clipId, clip) {
    if (typeof window.ClipIndex !== "undefined" && typeof window.ClipIndex.remove === "function") {
      window.ClipIndex.remove(clipId);
    }
    if (clip && typeof ClipSpatialIndex !== "undefined" && typeof ClipSpatialIndex.removeClip === "function") {
      ClipSpatialIndex.removeClip(clip);
    }
  }

  // Inserta un clip en el arreglo: lo añade a arrangementState.clips, lo indexa (salvo
  // options.updateIndex===false) y notifica la mutación (salvo options.notify===false).
  function arrangementInsertClip(clip, options = {}) {
    if (!clip || !arrangementState || !Array.isArray(arrangementState.clips)) return null;
    arrangementState.clips.push(clip);
    if (options.updateIndex !== false) addClipToIndex(clip);
    if (options.notify !== false) {
      notifyArrangementClipMutation({
        trackId: options.trackId ?? clip.trackId ?? null,
        rebuildSpatialIndex: Boolean(options.rebuildSpatialIndex),
        invalidateSynthCache: Boolean(options.invalidateSynthCache),
      });
    }
    return clip;
  }

  window.addClipToIndex = addClipToIndex;
  window.removeClipFromIndex = removeClipFromIndex;
  window.arrangementInsertClip = arrangementInsertClip;
})();
