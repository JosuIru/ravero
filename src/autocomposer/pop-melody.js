/**
 * PopMelodyGenerator — melodía de POP con HOOK pegadizo.
 *
 * Lo que define al pop NO es desarrollar la línea (eso es jazz/maqam), sino un GANCHO
 * corto y cantábile que se REPITE (con pequeñas variaciones) hasta quedarse pegado. Por
 * eso el pop usaba el n-gram (líneas que vagan, sin gancho) y "no sonaba a pop".
 *
 * Este generador: crea un hook de 1 compás en pentatónica MAYOR (la escala más cantábile,
 * sin notas a evitar), movimiento por pasos, empieza/acaba en nota estable (1/3/5), y lo
 * REPITE 2-4 compases con variación ocasional de la última nota; luego renueva el hook
 * (estrofa/estribillo). El estado es module-level → el hook persiste entre clips.
 *
 * Interfaz idéntica al resto (generateRhythmicPhrase/generatePhrase/toMidi). Opt-out:
 * window.POP_MELODY_ENABLED = false.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 10 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  // Pentatónica MAYOR: la más cantábile (sin 4ª ni 7ª que "chocan"). Índices estables 0/2/4 = 1/3/5.
  const MAJOR_PENT = ['1', '2', '3', '5', '6'];
  const STABLE_IDX = [0, 2, 3]; // 1, 3, 5 (notas de reposo del hook)

  // PENTATÓNICA DEL MODO VIVO (reroll por canción): si la canción está en menor/dórico/
  // etc., el hook se compone en la pentatónica DE ESE modo (1-2-b3-5-6...) en vez de la
  // mayor fija — antes la recuantización plegaba el hook mayor al modo y perdía la forma.
  function getPent() {
    const live = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    return (live && Array.isArray(live.pentatonica) && live.pentatonica.length >= 5)
      ? live.pentatonica
      : MAJOR_PENT;
  }

  // DOS OCTAVAS para el gancho (2026-08-23): el pop canta en ~una octava y media. Grado agudo
  // con apóstrofo (3' = 3 + 12); toMidi lo traduce.
  function pentDeDosOctavas() {
    const base = getPent();
    return base.concat(base.map((grado) => `${grado}'`));
  }
  function esGradoEstable(grado) {
    const sinOctava = String(grado).replace(/'+$/, '');
    return sinOctava === '1' || sinOctava === '3' || sinOctava === 'b3' || sinOctava === '5';
  }
  function indiceEstableCercano(escala, indiceRef, soloTonica) {
    let mejor = -1;
    for (let i = 0; i < escala.length; i += 1) {
      const sinOctava = String(escala[i]).replace(/'+$/, '');
      const vale = soloTonica ? (sinOctava === '1') : esGradoEstable(escala[i]);
      if (vale && (mejor < 0 || Math.abs(i - indiceRef) < Math.abs(mejor - indiceRef))) mejor = i;
    }
    return mejor >= 0 ? mejor : Math.max(0, Math.min(escala.length - 1, indiceRef));
  }

  // Estado del HOOK (persistente entre compases/clips). Por slot (verso/estribillo) se guarda
  // un gancho de DOS compases: la PREGUNTA (compás A, acaba en 3 o 5, queda abierta) y la
  // RESPUESTA (compás B, misma cabeza, cola distinta, acaba en la tónica y respira).
  const hookState = { hook: null, durs: null, barsLeft: 0, slots: {}, compasInterno: 0 };

  // GANCHO DE DOS COMPASES CON ARCO (2026-08-23). Antes era UN compás en pentatónica de UNA
  // octava (5 grados) repetido toda la sección variando solo la última nota: si el paseo
  // aleatorio dejaba el gancho arriba, se repetía arriba el 100 % del tiempo (eval:bandmelody
  // topNote hasta 42 %, "martilleo"). Un gancho pop real: pregunta/respuesta de dos compases,
  // forma de ARCO (sube, toca un pico UNA vez, baja), rango de ~una octava, aire al cerrar, y
  // el estribillo en registro más agudo que el verso (contraste de sección).
  function ritmoDeCompas(barDuration, conAireFinal) {
    const durs = [];
    let rem = barDuration;
    // Aire final: el último cuarto del compás se deja en silencio (la respuesta respira).
    const objetivo = conAireFinal ? Math.max(2, barDuration - Math.floor(barDuration / 4)) : barDuration;
    while (rem > barDuration - objetivo && rem >= 2) {
      const r = azarDelCompas();
      const disponible = rem - (barDuration - objetivo);
      if (r < 0.32) { const d = Math.min(disponible, 4); durs.push(d); rem -= d; } // negra/blanca cantábile
      else if (r < 0.42) { const d = Math.min(disponible, 3); durs.push(d); rem -= d; } // puntillo (síncopa pop)
      else { const d = Math.min(disponible, 2); durs.push(d); rem -= d; }          // corchea
    }
    const resto = rem;
    return { durs, resto };   // resto = pasos de aire al final (0 si no hay)
  }

  function newHook(barDuration, slot) {
    const escala = pentDeDosOctavas();
    const tope = escala.length - 1;
    // Registro por sección: el verso arranca en la octava baja, el estribillo en la media-alta.
    const arranque = slot === 'chorus'
      ? 3 + Math.floor(azarDelCompas() * 3)     // índices 3-5 (5/6 de la octava baja, 1 de la alta)
      : Math.floor(azarDelCompas() * 3);        // índices 0-2
    const pico = Math.min(tope, arranque + 3 + Math.floor(azarDelCompas() * 3));   // +3..+5 grados

    // PREGUNTA: arco que sube hasta el pico y baja un poco; acaba en 3 o 5 (abierta, no tónica).
    const ritmoA = ritmoDeCompas(barDuration, false);
    const gradosA = [];
    let idx = indiceEstableCercano(escala, arranque, false);
    const nA = ritmoA.durs.length;
    const cumbreEn = Math.max(1, Math.round(nA * 0.6));
    for (let i = 0; i < nA; i += 1) {
      if (i === 0) { /* arranque estable */ }
      else if (i < cumbreEn) idx = Math.min(pico, idx + (azarDelCompas() < 0.3 ? 2 : 1));
      else if (i === cumbreEn) idx = pico;
      else idx = Math.max(0, idx - (azarDelCompas() < 0.3 ? 2 : 1));
      if (i === nA - 1) {
        // cierre de la pregunta: el estable más cercano que NO sea la tónica
        let cierre = indiceEstableCercano(escala, idx, false);
        if (String(escala[cierre]).replace(/'+$/, '') === '1') cierre = Math.min(tope, cierre + 1);
        idx = cierre;
      }
      gradosA.push(escala[idx]);
    }

    // RESPUESTA: misma cabeza (primeras notas) que la pregunta — eso es lo que la hace
    // reconocible —, cola que desciende y cierra en la tónica más cercana; respira al final.
    const ritmoB = ritmoDeCompas(barDuration, azarDelCompas() < 0.7);
    const gradosB = [];
    const nB = ritmoB.durs.length;
    const cabeza = Math.max(1, Math.min(gradosA.length, Math.round(nA * 0.5)));
    for (let i = 0; i < nB; i += 1) {
      if (i < cabeza && i < gradosA.length) { gradosB.push(gradosA[i]); idx = escala.indexOf(gradosA[i]); continue; }
      if (i === nB - 1) { idx = indiceEstableCercano(escala, idx, true); gradosB.push(escala[idx]); continue; }
      idx = Math.max(0, idx - (azarDelCompas() < 0.35 ? 2 : 1));
      gradosB.push(escala[idx]);
    }
    const dursA = ritmoA.durs.slice();
    const dursB = ritmoB.durs.slice();
    if (ritmoB.resto > 0) { gradosB.push(null); dursB.push(ritmoB.resto); }   // aire (null = silencio)
    if (ritmoA.resto > 0) { dursA[dursA.length - 1] += ritmoA.resto; }
    return { A: { degrees: gradosA, durs: dursA }, B: { degrees: gradosB, durs: dursB } };
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('pop', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const barDuration = Math.max(2, Number(config.barDuration) || 16);
    // Compás absoluto (symbolic-composer lo pasa) → paridad pregunta/respuesta. Sin él, contador.
    const compasAbs = Number.isFinite(Number(config.absBar)) ? Number(config.absBar) : (hookState.compasInterno += 1);
    const esRespuesta = (((compasAbs % 2) + 2) % 2) === 1;

    // HOOK PERSISTENTE POR SECCIÓN (Fase 3, auditoría 07-23): el hook se renovaba cada 2-4
    // compases → el "gancho pegadizo" moría antes de pegarse (una canción pop real tiene UN
    // hook de estribillo para TODA la canción). Slot de ESTRIBILLO y slot de VERSO, cada uno
    // fija su gancho la primera vez y lo mantiene toda la canción (reset en resetSongTheme).
    let par;
    const seccionHook = String(window.state?.autoComposerBandSection || window.state?.autoComposerMacroPhase || "").toLowerCase();
      const slotHook = /chorus|drop|peak|final|hook|estribillo/.test(seccionHook) ? "chorus" : "verse";
      hookState.slots = hookState.slots || {};
      if (!hookState.slots[slotHook] || hookState.slots[slotHook].barDuration !== barDuration) {
        hookState.slots[slotHook] = { ...newHook(barDuration, slotHook), barDuration };
      }
      par = hookState.slots[slotHook];
    const compas = esRespuesta ? par.B : par.A;

    // Repetir con VARIACIÓN ocasional de la penúltima nota de la respuesta (cola distinta,
    // gancho reconocible): la cadencia a la tónica no se toca.
    const degrees = compas.degrees.slice();
    const durs = compas.durs.slice();
    if (esRespuesta && azarDelCompas() < 0.4 && degrees.length > 2) {
      const escala = pentDeDosOctavas();
      const i = degrees[degrees.length - 1] === null ? degrees.length - 3 : degrees.length - 2;
      const cur = i >= 0 ? escala.indexOf(degrees[i]) : -1;
      if (cur >= 0) degrees[i] = escala[Math.max(0, Math.min(escala.length - 1, cur + (azarDelCompas() < 0.5 ? 1 : -1)))];
    }

    const tokens = degrees.map((d, i) => `${d == null ? '·' : d}:${durs[i]}`);
    return { tokens, degrees, durations: durs, totalDuration: durs.reduce((a, b) => a + b, 0) };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const length = Math.max(1, Number(options && options.length) || 4);
    return generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 }).degrees.slice(0, length);
  }

  const POP_DEGREE_SEMITONES = { '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, 'b5': 6, '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11 };
  function toMidi(degree, chordSymbol, keyRootMidi) {
    // El HOOK de pop es un gancho FIJO relativo a la TÓNICA (pentatónica), pensado para REPETIRSE
    // igual. NO delegar en MelodyNgramSampler.toMidi, que SUMA el offset romano del acorde → el gancho
    // se TRANSPONÍA con cada acorde (seguía al bajo) y perdía su identidad de gancho estable. Se resuelve
    // contra la tónica directamente (mismo criterio que flamenco/pentatónico). Mismo bug clase-flamenco.
    const texto = String(degree || '');
    const octavaArriba = /'$/.test(texto) ? 12 : 0;
    const semis = POP_DEGREE_SEMITONES[texto.replace(/'+$/, '')];
    return (Number.isFinite(keyRootMidi) ? keyRootMidi : 60) + (Number.isFinite(semis) ? semis : 0) + octavaArriba;
  }

  // Reset del hook por CANCIÓN (simétrico a PentatonicMelodyGenerator.resetSongTheme): el
  // reroll por canción lo llama para que el gancho de pop NO se arrastre de una canción a la
  // siguiente. Antes el hook persistía hasta agotar barsLeft (2-4 compases) cruzando el límite
  // de canción → un gancho viejo se colaba unos compases en el tema nuevo.
  function resetSongTheme() {
    hookState.hook = null;
    hookState.durs = null;
    hookState.barsLeft = 0;
    hookState.slots = {};   // canción nueva = hooks nuevos (estribillo y verso)
    hookState.compasInterno = 0;
  }

  window.PopMelodyGenerator = {
    isReady: () => window.POP_MELODY_ENABLED !== false,
    generateRhythmicPhrase,
    generatePhrase,
    toMidi,
    resetSongTheme,
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[PopMelodyGenerator] cargado');
})();
