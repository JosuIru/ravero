/**
 * AUTO-COMPOSER — Articulación por CLASE de instrumento (INSTRUMENT_ARTICULATION)
 *
 * Idiomatismo nivel 2: el compositor genera la misma frase con las mismas
 * duraciones toque quien toque — un arco, un pulsado y un teclado recibían
 * idéntico fraseo. Este pase reescribe SOLO las duraciones (nunca pitches ni
 * onsets: la melodía es la misma, cambia cómo se toca) según la física del
 * instrumento que va a sonar:
 *
 *  - ARCO (violin/fiddle/cello/viola/strings): LEGATO — el arco liga; un hueco
 *    accidental de 1-2 steps entre notas (artefacto de cuantización del
 *    generador) suena a hipo. Se extiende la nota hasta tocar la siguiente.
 *    Los huecos ≥3 steps se respetan: eso es un final de frase, no un hipo.
 *  - PULSADO/MAZAS (kalimba/arpa/oud/qanun/dantranh/marimba/vibráfono/
 *    campanas...): LET-RING — el instrumento decae solo; una duración escrita
 *    corta hace que el gate del sampler ESTRANGULE ese decay natural (el "toc"
 *    seco anti-idiomático). Se garantiza aire para resonar: hasta la nota
 *    siguiente o RING_STEPS, lo que llegue antes.
 *
 * Vientos/metales quedan fuera (ya tienen WIND_BREATH, la respiración manda) y
 * guitarras/teclados también (su articulación es idioma de género: palm-mute,
 * skank, comping — no de física del instrumento).
 *
 * Determinista (sin random) → verificable en headless. En frases ya contiguas
 * (jigs rápidos nota-a-nota) es no-op: solo actúa sobre huecos/estrangulos.
 *
 */
(function() {
  'use strict';

  const BOWED_REGEX = /(violin|fiddle|cello|viola|strings-ensemble)/;
  // saz, sitar, salterio, ukelele y caja de música (banco 'musicbox', sin guion) faltaban
  // (2026-08-22): misma física que oud/banjo/qanun, pero no estaban en la lista y sus notas
  // cortas se estrangulaban en el gate del sampler igual que las de aquellos antes del pase.
  // BAJOS PULSADOS AÑADIDOS (2026-08-25, oído del usuario en synthwave: "suena mucho la
  // cuerda"). Medido: su bajo escribe notas de 2 steps (~150 ms) sobre `bass-electric`,
  // un banco MUESTREADO — en ese tiempo solo suena el ataque de la púa y jamás el cuerpo
  // de la nota. Es exactamente la física de los otros pulsados de esta lista (la cuerda
  // sigue vibrando cuando el dedo se va), y el bajo era el único que no estaba: nadie lo
  // metió porque la articulación solo se llamaba en rutas del LEAD.
  const PLUCKED_RING_REGEX = /(kalimba|marimba|vibraphone|folk-harp|harp|oud|qanun|dantranh|banjo|glass|tubular-bells|xylophone|celesta|music-box|musicbox|saz|sitar|psaltery|ukulele|bass-electric|upright-bass|bass-acoustic)/;
  const LEGATO_MAX_GAP_STEPS = 2; // huecos mayores = final de frase intencional
  const RING_STEPS = 4;           // resonancia mínima garantizada del pulsado
  // TECLADOS (2026-08-22). Piano, Rhodes y órgano eran los solistas MÁS frecuentes del
  // sistema (15, 15 y 11 géneros) y los únicos sin clase: cada nota duraba exactamente lo
  // escrito, que es como suena un secuenciador y como NO suena nadie sentado a un teclado.
  //  - PERCUTIDO CON PEDAL (piano/rhodes/fm-piano/celesta): el pie derecho. La nota no
  //    termina al pulsar la siguiente: resuena por debajo hasta que el pedal se levanta,
  //    que en la práctica es el cambio de armonía (aquí, la barra de compás). Se modela
  //    como SOLAPE: cada nota se alarga hasta PEDAL_OVERLAP_STEPS después del siguiente
  //    onset, sin cruzar la barra. Los acordes comparten startStep y no cuentan como
  //    "siguiente" (si no, el propio acorde se acortaría a sí mismo).
  //  - ÓRGANO (organ/harmonium/renaissance-organ): sin pedal y sin dinámica de pulsación;
  //    su ÚNICA expresión es la articulación, así que el legato es todo lo que tiene. Un
  //    hueco de 1-2 steps en un Hammond no suena a fraseo, suena a tecla que se soltó por
  //    error. Mismo tratamiento que el arco.
  //  Solo duraciones, como el resto del pase.
  const PEDAL_KEYBOARD_REGEX = /(piano-acoustic|piano-uiowa|rhodes|fm-piano|celesta)/;
  const ORGAN_REGEX = /(organ|harmonium)/;   // cubre 'organ' y 'renaissance-organ'
  const PEDAL_OVERLAP_STEPS = 2;

  function applyInstrumentArticulation(notes, options = {}) {
    if (!Array.isArray(notes) || notes.length < 2) return 0;
    const bankId = String(options.bankId || '').toLowerCase();
    const keyboardOn = true;
    const isOrgan = keyboardOn && ORGAN_REGEX.test(bankId);
    const isPedalKeyboard = keyboardOn && !isOrgan && PEDAL_KEYBOARD_REGEX.test(bankId);
    // El órgano LIGA como el arco; el piano con pedal es su propia rama.
    const isBowed = isOrgan || BOWED_REGEX.test(bankId);
    const isPluckedRing = !isBowed && !isPedalKeyboard && PLUCKED_RING_REGEX.test(bankId);
    if (!isBowed && !isPluckedRing && !isPedalKeyboard) return 0;
    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || window.STEPS || 16));

    const sorted = notes
      .filter((note) => note && Number.isFinite(Number(note.startStep)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep));
    let touched = 0;
    for (let i = 0; i < sorted.length; i += 1) {
      const note = sorted[i];
      const start = Number(note.startStep);
      const dur = Math.max(1, Math.round(Number(note.durationSteps) || 1));
      // Siguiente ONSET distinto (los acordes comparten startStep y no cuentan como "siguiente").
      let nextStart = null;
      for (let j = i + 1; j < sorted.length; j += 1) {
        if (Number(sorted[j].startStep) > start) { nextStart = Number(sorted[j].startStep); break; }
      }
      if (nextStart === null) {
        // Última nota: el pulsado resuena; el arco sostiene su valor final; el piano deja el
        // pedal puesto hasta el final del compás.
        if (isPluckedRing && dur < RING_STEPS) { note.durationSteps = RING_STEPS; touched += 1; }
        if (isPedalKeyboard) {
          const barEnd = (Math.floor(start / stepsPerBar) + 1) * stepsPerBar;
          const target = Math.max(dur, Math.min(barEnd - start, RING_STEPS));
          if (target > dur) { note.durationSteps = target; touched += 1; }
        }
        continue;
      }
      const room = nextStart - start;
      if (isPedalKeyboard) {
        // Solape de pedal: hasta PEDAL_OVERLAP_STEPS pasado el siguiente onset, nunca más allá
        // de la barra (ahí se levanta el pie). Si ya dura más, se respeta lo escrito.
        const barEnd = (Math.floor(start / stepsPerBar) + 1) * stepsPerBar;
        const target = Math.min(barEnd - start, room + PEDAL_OVERLAP_STEPS);
        if (target > dur) { note.durationSteps = target; touched += 1; }
      } else if (isBowed) {
        const gap = room - dur;
        if (gap >= 1 && gap <= LEGATO_MAX_GAP_STEPS) {
          note.durationSteps = room; // ligar hasta la siguiente (el hueco era un hipo)
          touched += 1;
        }
      } else if (isPluckedRing) {
        const target = Math.min(room, Math.max(dur, RING_STEPS));
        if (target > dur) {
          note.durationSteps = target; // dejar resonar (sin pisar el onset siguiente)
          touched += 1;
        }
      }
    }
    return touched;
  }

  window.applyInstrumentArticulation = applyInstrumentArticulation;
  console.log('[AutoComposer.InstrumentArticulation] Modulo cargado');
})();
