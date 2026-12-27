/**
 * EL FINAL DE LA CANCIÓN — que los temas acaben, en vez de dejar de sonar.
 * ============================================================================
 * (2026-08-30, el usuario, sobre qué falta para que sean temazos memorables.)
 *
 * El AutoDJ encadena canciones sin cerrar ninguna: al llegar al último compás el reroll
 * cambia el material y la música sigue. `song-shape.js` ya puso el arco global —clímax en
 * el último cuarto y una rampa de bajada de velocity en los dos últimos compases— y es lo
 * correcto, pero es una DESPEDIDA de volumen: la canción se aleja, no termina. Falta el
 * gesto, que es otra cosa y se oye distinto.
 *
 * Un final de verdad son tres cosas que pasan a la vez:
 *   · un GOLPE en el primer tiempo del último compás (todo el grupo junto),
 *   · el SILENCIO de lo que marca el tiempo — la percusión para, y al parar dice "aquí
 *     se acaba" mucho más claro que cualquier bajada de volumen,
 *   · una COLA: las voces que pueden sostener (pad, acordes, cuerdas) se quedan sonando
 *     y se apagan solas.
 *
 * Eso es lo que hace que el oído archive el tema como una unidad. Sin final, lo que se
 * recuerda es "estuvo sonando"; con final, se recuerda "la canción".
 *
 * Se apoya en el mismo gate de `triggerArrangementTrackStep` que el corte antes del drop y
 * el evento único: silencio de NOTAS, sin timers, idéntico en el directo y en el render de
 * la radio. Y no toca el reroll: la canción siguiente entra cuando siempre, solo que ahora
 * entra después de un final en vez de encima de un compás a medias.
 *
 * OJO CON LAS TRANSICIONES: si el AutoDJ está encadenando con crossfade o hay un cambio de
 * género en marcha, el final NO se aplica — ahí el gesto es la transición, y dos gestos a
 * la vez se estorban.
 *
 * Knobs: window.FINAL_DE_CANCION = false lo desactiva;
 *        window.FINAL_PASOS (def 12) desde qué paso del último compás calla la percusión.
 */
(function() {
  'use strict';

  let ultimoGolpeEnCancion = -1;

  /** Posición en la canción, o null si no hay forma activa (PERIODIC_REROLL apagado). */
  function posicionEnLaCancion() {
    const shape = (window.state || {}).autoComposerSongShape;
    if (!shape || !Number.isFinite(shape.barInSong) || !Number.isFinite(shape.songBars)) return null;
    if (shape.songBars < 8) return null;
    return { compas: shape.barInSong, total: shape.songBars };
  }

  /** ¿Está la canción en su último compás? */
  function esElUltimoCompas() {
    if (window.FINAL_DE_CANCION === false) return false;
    // Con una transición en marcha manda ella: ver la nota de arriba.
    const st = window.state || {};
    if (st.autoComposerTransitionFillBarsLeft > 0) return false;
    if (st.autoDjGenreSwitchPending === true) return false;
    const pos = posicionEnLaCancion();
    return Boolean(pos && pos.compas === pos.total - 1);
  }

  /**
   * ¿Debe callar esta pista en este paso del último compás?
   * Calla lo que MARCA EL TIEMPO (percusión, bajo, arp, stab, la rítmica); siguen las
   * voces que sostienen, que son las que hacen la cola del acorde final.
   */
  function finalDeCancionCalla(trackId, step) {
    if (!esElUltimoCompas()) return false;
    const pasosPorCompas = window.STEPS || 16;
    const desde = Math.max(2, Math.min(pasosPorCompas - 1,
      Number.isFinite(Number(window.FINAL_PASOS)) ? Number(window.FINAL_PASOS) : 12));
    const paso = ((Number(step) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    if (paso < desde) return false;   // el primer tiempo y el golpe entran enteros
    const pista = String(trackId || '').toLowerCase();
    // Las que sostienen la cola: no se tocan.
    if (/^(pad|synth_pad|chords|keys|strings|texture|lead)$/.test(pista)) return false;
    return true;
  }

  /**
   * Una vez por compás desde run-bar. Devuelve true SOLO en el compás final y solo la
   * primera vez, para que el caller dispare el golpe del cierre (crash + impacto).
   */
  function avanzarFinalDeCancion() {
    if (!esElUltimoCompas()) return false;
    const contador = Number((window.state || {}).autoComposerSongCounter) || 0;
    if (ultimoGolpeEnCancion === contador) return false;   // ya se dio el golpe de esta canción
    ultimoGolpeEnCancion = contador;
    return true;
  }

  window.finalDeCancionCalla = finalDeCancionCalla;
  window.avanzarFinalDeCancion = avanzarFinalDeCancion;
})();
