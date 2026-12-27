/**
 * RELLENO DE PATRÓN — la batería de patrón cubre el clip entero (2026-09-18).
 *
 * Los clips de kick/snare/hihat/clap duran 2 compases y la rejilla del secuenciador tiene 16
 * pasos: el poblador de patrón (populateMidiClipFromPattern) escribía el primer compás y el
 * segundo quedaba VACÍO. En la app no se oía porque el AutoDJ, compás a compás, vuelve a tocar la
 * rejilla; pero el clip es la partitura (el .mid, el Composer con el AutoDJ apagado, Node) y la
 * regla "el silencio compuesto es silencio" (has-midi-note-at-step) hacía que un compás de cada
 * dos sonara sin batería. Medido en hardtechno, el usuario: "como cortado" — bombo en los pasos
 * 0,4,8,12 y 32,36,40,44, nada entre medias.
 *
 * Aquí el patrón se repite hasta cubrir la duración del clip, SOLO en pistas de percusión (las
 * melódicas siguen su acorde por compás y en ellas el silencio sí es una decisión).
 * Knob: window.PATRON_RELLENA_EL_CLIP = false.
 */
(function () {
  'use strict';

  function pasosDelPatron(pattern, porDefecto) {
    if (Array.isArray(pattern)) return pattern.length;
    if (pattern && Array.isArray(pattern.steps)) return pattern.steps.length;
    return porDefecto;
  }

  /** Repite las notas del primer periodo del patrón hasta el final del clip. Devuelve cuántas copió. */
  function rellenar(midiClip, clip, pattern, trackId) {
    if (window.PATRON_RELLENA_EL_CLIP === false) return 0;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return 0;
    if (typeof window.isDrumLikeInstrument !== 'function' || !window.isDrumLikeInstrument(trackId, trackId)) return 0;
    const pasosPorCompas = window.STEPS || 16;
    const periodo = Math.max(1, Number(pasosDelPatron(pattern, pasosPorCompas)) || pasosPorCompas);
    const pasosDelClip = Math.max(1, Math.round(Number(clip && clip.durationBars) || 1)) * pasosPorCompas;
    if (periodo >= pasosDelClip) return 0;
    const base = midiClip.notes.filter((nota) => (Number(nota.startStep) || 0) < periodo);
    const copias = [];
    for (let desplazamiento = periodo; desplazamiento < pasosDelClip; desplazamiento += periodo) {
      for (const nota of base) copias.push({ ...nota, startStep: (Number(nota.startStep) || 0) + desplazamiento });
    }
    midiClip.notes = midiClip.notes.concat(copias);
    return copias.length;
  }

  window.RellenoDePatron = Object.freeze({ rellenar });
})();
