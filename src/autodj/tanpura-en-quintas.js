/**
 * LA TANPURA ES SA-PA, NO UN ACORDE (2026-10-26).
 * ================================================
 * En asiandub/meditación el pad lleva el timbre de tanpura (`cuerda-tanpura-voz`) y el usuario,
 * con `quienSono()` delante, vio que tocaba tríadas: Do-Mi♭-Sol. Una tanpura real tiene cuatro
 * cuerdas afinadas a la tónica y la quinta (Sa, Pa, Sa, Sa); la tercera la pone el solista, nunca
 * el bordón. Con la tercera dentro, el drone «decide» mayor o menor y la melodía modal roza contra
 * él en vez de flotar encima.
 *
 * QUÉ: en las pistas de sostén cuyo banco efectivo es una tanpura, de cada nota se mira la más
 * grave que suena a la vez (≥ 4 pasos) y se quita si no está a unísono, quinta u octava de ella
 * (intervalo mod 12 distinto de 0 o 7). La nota más grave nunca se toca: es Sa.
 *
 * DÓNDE: después de VoicingAbiertoEnElGrave (que ya ha recolocado el acorde) y antes de la sección
 * que vuelve, en el punto único de salida (refresh-managed-clip-midi).
 *
 * Diagnóstico: window.TanpuraEnQuintas.stats().
 */
(function () {
  'use strict';

  const PISTAS_DE_SOSTEN = /^(pad|synth_pad|texture|cama)$/;
  const TIMBRE_DE_TANPURA = /tanpura/;
  const PASOS_TENIDOS = 4;
  const contadores = { clips: 0, quitadas: 0 };

  function solape(notaA, notaB) {
    const inicioA = Number(notaA.startStep) || 0;
    const inicioB = Number(notaB.startStep) || 0;
    const finA = inicioA + Math.max(1, Number(notaA.durationSteps) || 1);
    const finB = inicioB + Math.max(1, Number(notaB.durationSteps) || 1);
    return Math.min(finA, finB) - Math.max(inicioA, inicioB);
  }

  function bancoDe(trackId) {
    try {
      return String((window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function'
        && window.UtilesDeClipMidi.bancoEfectivoDePista(trackId)) || '').toLowerCase();
    } catch (e) { window.RedDeFallos?.avisar(e, 'TanpuraEnQuintas.bancoDe'); return ''; }
  }

  function aplicar(clip) {
    if (!clip) return false;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_DE_SOSTEN.test(pista) || !TIMBRE_DE_TANPURA.test(bancoDe(clip.trackId))) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;

    const quitadas = new Set();
    for (const nota of midiClip.notes) {
      const altura = Math.round(Number(nota.pitch));
      if (!Number.isFinite(altura)) continue;
      let masGrave = altura;
      for (const otra of midiClip.notes) {
        const alturaOtra = Math.round(Number(otra.pitch));
        if (otra !== nota && Number.isFinite(alturaOtra) && alturaOtra < masGrave && solape(nota, otra) >= PASOS_TENIDOS) masGrave = alturaOtra;
      }
      const intervalo = (altura - masGrave) % 12;
      if (intervalo !== 0 && intervalo !== 7) quitadas.add(nota);
    }
    if (!quitadas.size) return false;
    midiClip.notes = midiClip.notes.filter((nota) => !quitadas.has(nota));
    contadores.quitadas += quitadas.size;
    contadores.clips += 1;
    return true;
  }

  window.TanpuraEnQuintas = {
    aplicar,
    stats: () => Object.assign({}, contadores),
  };
})();
