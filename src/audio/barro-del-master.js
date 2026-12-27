/**
 * EL BARRO DEL MÁSTER EN TECHNO (2026-10-15, usuario: «hazlas 3», tras la revisión de los electrónicos «rústicos»)
 * ================================================================================================
 * Medido en directo contra techno real: la banda de 120-250 Hz del máster va unos 3 dB POR ENCIMA de la del bombo
 * (60-120), y en las referencias va 3-5 dB por DEBAJO. Es lo que suena a caja de cartón: cuerpo de más, pegada de
 * menos.
 *
 * Primero se probó lo de house (cortar el grave al acompañamiento a 170 Hz, 24 dB/oct): montado y verificado en
 * vivo, el A/B no movió la banda ni 1 dB. Silenciando pistas por bloques se vio por qué: esa banda la ponen TRES a
 * partes casi iguales —el acompañamiento ~37 %, el bajo de medios ~38 % y el bombo ~26 %— y quitarle su parte a uno
 * solo no se oye. Cuando el exceso es de toda la mezcla, se arregla donde se arregla en un estudio: una campana
 * ancha en el máster.
 *
 * Va DESPUÉS del compresor de techo (entre masterCeilingCompressor y masterPresenceNode), por la misma razón que la
 * presencia: un EQ antes de la compresión y el soft-clip se re-aplana (medido el 09-09). Campana a 190 Hz, Q 1,2,
 * −4 dB. La primera versión (200 Hz, Q 0,9, −3 dB) bajaba la banda 1,8 dB pero también el bombo 0,8: más estrecha
 * y algo más honda, para que muerda el barro y deje el golpe del bombo (60-100 Hz) y el cuerpo de los medios.
 *
 * Knob para el A/B: window.BARRO_DEL_MASTER_TECHNO = false. PENDIENTE OÍR.
 */
(function () {
  'use strict';

  const BAJADA_POR_GENERO = { techno: { db: -4, knob: 'BARRO_DEL_MASTER_TECHNO' } };
  const FRECUENCIA_HZ = 190;
  const ANCHURA_Q = 1.2;
  const FUNDIDO_S = 0.4;

  const porContexto = new WeakMap();   // ctx → BiquadFilterNode

  /** Cuelga la campana entre `desde` y `hasta`. false si no pudo (el llamador conecta directo). */
  function cablear(ctx, desde, hasta) {
    if (!ctx || !desde || !hasta) return false;
    try {
      let campana = porContexto.get(ctx);
      if (!campana) {
        campana = ctx.createBiquadFilter();
        campana.type = 'peaking';
        campana.frequency.value = FRECUENCIA_HZ;
        campana.Q.value = ANCHURA_Q;
        campana.gain.value = 0;
        porContexto.set(ctx, campana);
      }
      desde.connect(campana);
      campana.connect(hasta);
      return true;
    } catch (error) { window.RedDeFallos?.avisar(error, 'barro del máster: cablear'); return false; }
  }

  function bajadaPara(genero) {
    const fila = BAJADA_POR_GENERO[String(genero || '').toLowerCase()];
    if (!fila || window[fila.knob] === false) return 0;
    return fila.db;
  }

  // Por compás desde run-bar: la campana sigue al género con un fundido (el AutoDJ cambia de género sin rehacer el grafo).
  function actualizarPorCompas() {
    const ctx = window.audioCtx;
    const campana = ctx && porContexto.get(ctx);
    if (!campana) return;
    const objetivo = bajadaPara(window.state?.autoComposerGenre);
    if (Math.abs(campana.gain.value - objetivo) > 0.05) campana.gain.setTargetAtTime(objetivo, ctx.currentTime, FUNDIDO_S);
  }

  function estado() {
    const ctx = window.audioCtx;
    const campana = ctx && porContexto.get(ctx);
    return campana ? { hz: campana.frequency.value, q: campana.Q.value, db: +campana.gain.value.toFixed(2) } : null;
  }

  window.BarroDelMaster = { cablear, actualizarPorCompas, bajadaPara, estado };
})();
