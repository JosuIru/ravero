/**
 * Ciclo de vida de los clips __autoDjManaged (lote 134, migrado de app.js).
 *
 * Los tres estaban en la lista de "delicados" del maratón; hoy son migración
 * normal: todas sus dependencias ya viven en src/ (o siguen globales en app.js
 * y se leen vía window). Comportamiento PRESERVADO tal cual, incluida una
 * peculiaridad heredada: la llamada guardada a updateLastClipEndBarCache era
 * un NO-OP silencioso ya en app.js (la función vive solo dentro del módulo
 * window._arrangementState, nunca se exportó a window → el typeof daba
 * undefined). Se conserva el guard idéntico, no activamos código dormido.
 *
 * OJO invalidateActiveClipCache: existe en src (state.js/clip-queries, cuerpos
 * DISTINTOS) y en app.js; app.js carga el ÚLTIMO → window.invalidateActiveClipCache
 * es SIEMPRE la de app.js (la que limpia activeClipCache de verdad). Llamarla
 * vía window preserva exactamente lo que hacía la referencia bare original.
 */
(function() {
  'use strict';

  function repairAutoDjMelodicClipContent(clip, intensity = 0.58) {
    if (!clip || window.isAudioArrangementClip(clip) || !window.isAutoDjMelodicTrackId(clip.trackId)) return false;
    const basePatternId = Number(clip.patternId) || 0;
    const nextPatternId = window.ensureAutoDjMelodicSeedPattern(String(clip.trackId || ""), basePatternId, intensity);
    if (nextPatternId !== basePatternId) clip.patternId = nextPatternId;
    window.ClipOwnership.marcarComoDelMotor(clip);
    return window.ensureAutoDjManagedClipAudibility(clip, intensity);
  }

  /**
   * Limpia clips __autoDjManaged redundantes.
   * (1) Elimina solapamientos en mismo track (conserva clip mas largo).
   * (2) Limita cantidad a MAX_CLIPS_PER_TRACK clips mas recientes por track
   *     (elimina los mas viejos). Antes: clips se acumulaban infinitamente
   *     (115+ clips de guitar_lead) → getActive iteraba todo y find() devolvia
   *     clip desactualizado → melodia silenciada o desfasada.
   */
  function cleanupAutoDjOverlappingClips() {
    // MAX_CLIPS_PER_TRACK antes era 4 (hardcoded) → si el arrangement tenia
    // length 32 con clips cada 2 bars, el cleanup recortaba a los 4 ultimos,
    // dejando bars 0..24 sin clips. "Clips aparecen y desaparecen" del user.
    // Ahora: derivar del length actual (clips de 2 bars → length/2 + margen).
    const clips = window.arrangementState?.clips;
    if (!Array.isArray(clips)) return 0;
    const arrangementLen = Math.max(8, Number(window.arrangementState?.length) || 16);
    const MAX_CLIPS_PER_TRACK = Math.max(8, Math.ceil(arrangementLen / 2) + 2);
    const MAX_HORIZON_BARS = Math.max(32, arrangementLen + 4);
    const currentBar = Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16));
    const horizonLimitBar = currentBar + MAX_HORIZON_BARS;
    const byTrack = {};
    for (const c of clips) {
      if (!c || !window.esClipReescribiblePorElMotor(c)) continue;
      (byTrack[c.trackId] = byTrack[c.trackId] || []).push(c);
    }
    const toRemove = new Set();

    // (0) Zombies: descartar clips managed cuyo startBar este mas de
    //     MAX_HORIZON_BARS adelante del playhead. Casos tipicos: clips
    //     persistidos de sesion anterior (observado 21 clips en bar 168 con
    //     playhead en bar 3) → getActive nunca encontraba clip activo en
    //     bars cercanos → melodia muda hasta alcanzar bar 168.
    for (const c of clips) {
      if (!c || !window.esClipReescribiblePorElMotor(c)) continue;
      const startBar = Number(c.startBar) || 0;
      if (startBar > horizonLimitBar) toRemove.add(c);
    }

    for (const trackId of Object.keys(byTrack)) {
      const group = byTrack[trackId];
      if (group.length < 2) continue;

      // (1) Overlap cleanup: preservar el mas largo de cada cluster.
      group.sort((a, b) => (Number(b.durationBars) || 0) - (Number(a.durationBars) || 0));
      for (let i = 0; i < group.length; i += 1) {
        if (toRemove.has(group[i])) continue;
        const aStart = Number(group[i].startBar) || 0;
        const aEnd = aStart + Math.max(1, Number(group[i].durationBars) || 1);
        for (let j = i + 1; j < group.length; j += 1) {
          if (toRemove.has(group[j])) continue;
          const bStart = Number(group[j].startBar) || 0;
          const bEnd = bStart + Math.max(1, Number(group[j].durationBars) || 1);
          if (bStart < aEnd && bEnd > aStart) toRemove.add(group[j]);
        }
      }

      // (2) Limite por track: conservar los MAX_CLIPS_PER_TRACK con startBar mas
      //     reciente (mayores) y descartar el resto.
      const survivors = group.filter((c) => !toRemove.has(c));
      if (survivors.length > MAX_CLIPS_PER_TRACK) {
        survivors.sort((a, b) => (Number(b.startBar) || 0) - (Number(a.startBar) || 0));
        for (let k = MAX_CLIPS_PER_TRACK; k < survivors.length; k += 1) {
          toRemove.add(survivors[k]);
        }
      }
    }
    if (toRemove.size === 0) return 0;
    let removed = 0;
    for (let i = clips.length - 1; i >= 0; i -= 1) {
      const deadClip = clips[i];
      if (toRemove.has(deadClip)) {
        clips.splice(i, 1);
        // FIX fuga de memoria: al podar hay que sacar el clip de los indices
        // (ClipIndex byId + ClipSpatialIndex). Antes solo se hacia splice del
        // array, dejando el array acotado pero los indices RETENIAN todos los
        // clips podados para siempre. Como el AutoDJ siembra con startBar
        // creciente, la rejilla espacial creaba celdas nuevas sin tope →
        // memoria creciente + getClipById/hasCollision cada vez mas lentos →
        // ralentizacion progresiva hasta congelar (peor en movil, menos RAM).
        if (typeof window.removeClipFromIndex === "function") window.removeClipFromIndex(deadClip?.id, deadClip);
        removed += 1;
      }
    }
    // Invalidar la caché de clip activo: el splice in-place no cambia la referencia del
    // array y, si en el mismo compás se quitó+añadió clips netando la misma longitud,
    // getActiveArrangementClipForTrack devolvía un clip STALE/eliminado → melodía muda
    // hasta el siguiente compás.
    if (removed > 0 && typeof window.invalidateActiveClipCache === "function") window.invalidateActiveClipCache();
    return removed;
  }

  function commitAutoDjManagedClip(clip, intensity = 0.58, opciones = {}) {
    if (!clip || window.isAudioArrangementClip(clip)) return null;
    window.ClipOwnership.marcarComoDelMotor(clip);
    if (!window.ensureAutoDjManagedClipAudibility(clip, intensity, opciones)) {
      window.discardArrangementClipSilently(clip);
      return null;
    }
    // FIX overlap: eliminar otros clips __autoDjManaged del MISMO track que
    // solapen con este. Antes, cada transicion/seccion acumulaba clips sobre
    // el mismo rango → guitarra con 10+ clips stackeados en [0-16], getActive
    // devolvia uno arbitrario y el MIDI quedaba corrupto.
    try {
      const trackId = clip.trackId;
      const newStart = Number(clip.startBar) || 0;
      const newEnd = newStart + Math.max(1, Number(clip.durationBars) || 1);
      const clips = window.arrangementState?.clips;
      if (trackId && Array.isArray(clips)) {
        const toRemove = [];
        for (const other of clips) {
          if (other === clip) continue;
          if (other.trackId !== trackId) continue;
          if (!window.esClipReescribiblePorElMotor(other)) continue;
          const oStart = Number(other.startBar) || 0;
          const oEnd = oStart + Math.max(1, Number(other.durationBars) || 1);
          // overlap: rangos se cruzan
          if (oStart < newEnd && oEnd > newStart) toRemove.push(other);
        }
        if (toRemove.length > 0) {
          for (const dead of toRemove) {
            const idx = clips.indexOf(dead);
            if (idx !== -1) {
              clips.splice(idx, 1);
              // FIX fuga de memoria: sacar tambien de los indices, no solo del
              // array (mismo motivo que en cleanupAutoDjOverlappingClips).
              if (typeof window.removeClipFromIndex === "function") window.removeClipFromIndex(dead?.id, dead);
            }
          }
          // Invalidar caché de clip activo: el splice in-place no cambia la referencia
          // del array; sin esto getActive devolvía un clip eliminado/stale el resto del
          // compás (melodía muda / MIDI corrupto al commitear un clip nuevo sobre otro).
          if (typeof window.invalidateActiveClipCache === "function") window.invalidateActiveClipCache();
        }
      }
    } catch (_err) { window.RedDeFallos?.avisar(_err, "no bloquear el commit por limpieza"); }
    // Peculiaridad heredada (ver cabecera): NO-OP hoy — updateLastClipEndBarCache
    // nunca se exportó a window. Guard idéntico al original, no activar dormidos.
    if (typeof window.updateLastClipEndBarCache === "function") {
      window.updateLastClipEndBarCache(clip);
    }
    // Periodic housekeeping: cada N commits, barrer el arreglo global.
    // Motivo: si los clips no solapan (p.ej. startBar monotonicamente creciente)
    // la limpieza inline anterior no los toca y se acumulan (observado 115 clips
    // en movil tras locked-genre session) → getActive() iteraba todo + find()
    // devolvia stale clip → melodia muda.
    commitAutoDjManagedClip._commitCount = (commitAutoDjManagedClip._commitCount || 0) + 1;
    if (commitAutoDjManagedClip._commitCount % 24 === 0) {
      try { cleanupAutoDjOverlappingClips(); } catch (_err) { window.RedDeFallos?.avisar(_err, 'cleanupAutoDjOverlappingClips'); }
    }
    return clip;
  }

  window.repairAutoDjMelodicClipContent = repairAutoDjMelodicClipContent;
  window.cleanupAutoDjOverlappingClips = cleanupAutoDjOverlappingClips;
  window.commitAutoDjManagedClip = commitAutoDjManagedClip;
})();
