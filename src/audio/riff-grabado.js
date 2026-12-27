/**
 * RIFF GRABADO — resampleo interno, fase 1: "riff = GRABACIÓN" (2026-08-28).
 *
 * La capa simbólica ya loopea (riffGrados/riffDuraciones en electronic-melody: mismos
 * grados y duraciones cada vuelta). Pero el SONIDO seguía re-tirando dados por nota
 * (round-robin de capa, micro-detune, offset de entrada, rate-jitter) → dos vueltas del
 * mismo riff nunca eran idénticas: receta congelada, no grabación.
 *
 * La cura NO es apagar los dados (metralleta de sampler: dos notas iguales = clones
 * perfectos, la queja de 07-23). Es SEMBRARLOS POR POSICIÓN: el mismo "azar humano" en
 * la misma posición del compás, cada vuelta — exactamente lo que hace una grabación
 * real de un intérprete loopeada. Dentro del compás las notas siguen variando entre sí;
 * entre vueltas, cada nota es idéntica a su gemela.
 *
 * Consumidor: reproducirVozSample (trigger-one-shot) sustituye sus Math.random por
 * dado() cuando activo(). La posición en el compás sale del reloj de audio: las vueltas
 * caen exactamente a barSec de distancia (el bpm es fijo por canción), así que
 * (time % barSec) es constante por posición de vuelta.
 *
 * Gate: los géneros del riff hipnótico (fuente única: ElectronicMelodyGenerator.
 * esGeneroRiffHipnotico — incluye los leads de riff de fusión) y solo las pistas donde vive
 * el riff: lead y, desde el 2026-10-29, instrument (en techno y hard techno el riff es
 * `instrument`). Knob: window.RIFF_GRABADO = false.
 */
(function () {
  'use strict';

  function hashSemilla(numeros) {
    let h = 2166136261 >>> 0;
    for (const n of numeros) {
      const x = (Math.round((Number(n) || 0) * 1000)) | 0;
      h = Math.imul(h ^ (x & 0xffff), 16777619);
      h = Math.imul(h ^ (x >>> 16), 16777619);
    }
    return h >>> 0;
  }

  function aFloat01(h) {
    h ^= h << 13; h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5; h >>>= 0;
    return (h >>> 8) / 16777216;
  }

  window.RiffGrabado = {
    activo(trackId) {
      if (window.RIFF_GRABADO === false) return false;
      // LEAD O INSTRUMENT (2026-10-29, vara metodos-que-no-suenan: dado() no se ejecutó NI UNA VEZ en 16 géneros × 4 min).
      // En techno y hard techno no hay pista `lead`: el riff hipnótico (HypnoStab) suena en `instrument`, así que esto no
      // había actuado nunca en los géneros para los que se escribió. El riff vive donde vive.
      if (!/^(lead|instrument)$/.test(String(trackId || '').toLowerCase())) return false;
      const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
      const gate = window.ElectronicMelodyGenerator
        && window.ElectronicMelodyGenerator.esGeneroRiffHipnotico;
      try { return typeof gate === 'function' && gate(genero) === true; } catch (e) { return false; }
    },
    // 0..1 estable por (canción, claves): la misma pregunta da la misma respuesta
    // durante toda la canción, y cambia con el reroll (canción nueva = toma nueva).
    dado(...claves) {
      const cancion = Number(window.state?.autoComposerSongCounter) || 0;
      return aFloat01(hashSemilla([cancion, ...claves]));
    },
    // Posición cuantizada dentro del compás (32 casillas): estable entre vueltas.
    posEnCompas(timeSec) {
      const bpm = Number(window.state?.bpm) || 120;
      const barSec = (60 / Math.max(40, bpm)) * 4;
      const fraccion = (((Number(timeSec) || 0) % barSec) + barSec) % barSec / barSec;
      return Math.round(fraccion * 32) % 32;
    },
  };

  if (typeof window.DEBUG_LOGGING !== 'undefined' && window.DEBUG_LOGGING) console.log('[RiffGrabado] cargado');
})();
