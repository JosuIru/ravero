/**
 * RÍTMICAS DE GÉNERO · country, pop y la fusión mestiza
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (undécima familia). Cuerpo
 * idéntico línea por línea; lo comprueban `check:cuerposextraidos` y la huella.
 *
 * POR QUÉ JUNTAS: las tres nacieron del mismo diagnóstico de oído —"suena ortopédico,
 * vacío, sin sentido"— y contestan igual: dando a la guitarra rítmica un IDIOMA propio en
 * vez de dejarla caer al comping genérico. El country con su alterne bajo-acorde, el pop
 * con sus seis manos por cara (balada, radio, dance, synthpop, indie, nocturno) y la
 * fusión mestiza con su acompañamiento acoplado.
 *
 * LOS AYUDANTES llegan por `window.UtilesDeClipMidi`.
 */
(function() {
  'use strict';

  // VIDA DE LA NOTA, SEMBRADA (2026-11-03, PLAN-DIEZ F5.2): la mano en la velocidad y el golpe que se suelta salen
  // de (pista, compás de la canción, paso), no del orden de las llamadas: la misma nota tiene la misma vida aunque
  // otra pista se escriba antes. Knob: AZAR_SEMBRADO = false → Math.random.
  const vidaDeLaNota = (...partes) => (window.Semillas ? window.Semillas.tiradaPorClave('ritmicas-de-genero', ...partes) : Math.random());

  // RASGUEO DE POP (2026-09-03, oído: "pop de guitarras y bajos suena ortopédico, vacío,
  // sin sentido, simple"). La guitarra rítmica de pop no tenía idioma: caía al comping
  // genérico (generarRitmicaDesdePatron), que escribe POWER CHORDS —fundamental + quinta,
  // sin tercera— sobre los pasos del patrón del secuenciador. Dos notas a corcheas sin
  // tercera ni mano es exactamente "vacío y sin sentido": el pop vive de la TRÍADA (la
  // tercera dice mayor/menor) y del rasgueo con dirección (abajo/arriba). Aquí la
  // rítmica escribe tríadas diatónicas (acordeDiatonicoDesde: la calidad la pone el
  // grado, no una tercera fija) con una MANO por cara de la canción y por sección:
  //   balada   → arpegio limpio en el verso, rasgueo abierto en el estribillo
  //   radio    → D · DU · UDU (el rasgueo de radio), lleno en el estribillo
  //   dance    → chank de semicorcheas a contratiempo, seco
  //   synthpop → corcheas con palm-mute en el verso, acordes tenidos en el estribillo
  //   indie    → jangle de corcheas abiertas con acento en la "y"
  //   nocturno → tenidas largas
  // Los golpes hacia ARRIBA (corcheas impares) llevan solo las voces agudas y menos
  // fuerza; el cierre de frase (4º compás) deja aire o empuja.
  const MANOS_POP = {
    balada:   { aire: { arpegio: true, pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2 },
                lleno: { pasos: [0, 4, 6, 8, 12, 14], dur: 2, acentos: [0, 8] } },
    radio:    { aire: { pasos: [0, 4, 6, 10, 12, 14], dur: 2, acentos: [0, 8] },
                lleno: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [0, 4, 8, 12] } },
    dance:    { aire: { pasos: [2, 6, 10, 14], dur: 1, seco: true, acentos: [2, 10] },
                lleno: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, seco: true, acentos: [0, 4, 8, 12] } },
    synthpop: { aire: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, seco: true, acentos: [0, 8] },
                lleno: { pasos: [0, 8], dur: 8, acentos: [0, 8] } },
    // indie: el jangle es una mano que NO PARA (2026-11-08, decisión del usuario: exento del tope del papel como los
    // ostinatos). Con 5 golpes de 8 el director dejaba huecos que ningún guitarrista deja; firma `PopJangle`.
    indie:    { ostinato: true, aire: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [2, 6, 10, 14] },
                lleno: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [0, 6, 8, 14] } },
    nocturno: { aire: { pasos: [0], dur: 16 }, lleno: { pasos: [0, 8], dur: 8, acentos: [0] } },
  };
  // RASGUEO COUNTRY: BOOM-CHICK (2026-09-07, oído: "las composiciones tampoco suenan a country").
  // Los acordes caían al RhythmPattern genérico. La acústica de acero del country hace el
  // boom-chick: nota grave (raíz en 1, quinta en 3) y el CHICK, el acorde entero en 2 y 4,
  // seco; en estribillo se añaden los rasgueos hacia arriba en los "y" de 2 y 4 (solo las dos
  // voces agudas). Mayor por defecto; tercera menor si la escala viva es menor.
  function generarRitmicaCountry(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto;
    const SPB_C = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip && clip.durationBars) || (Number(midiClip.length) / SPB_C) || 1));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const seccion = String(sectionForClip || state.autoComposerBandSection || '').toLowerCase();
    const lleno = /chorus|drop|peak|final|lift|estribillo|solo/.test(seccion);
    const menor = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "major"));
    const notas = [];
    const push = (pitch, st, d, v) => {
      const pc = Math.max(40, Math.min(84, pitch));
      const vc = Math.max(24, Math.min(127, Math.round(v)));
      notas.push(typeof createMidiNote === "function" ? createMidiNote(pc, st, d, vc)
        : { pitch: pc, startStep: st, durationSteps: d, velocity: vc, selected: false });
    };
    for (let bar = 0; bar < genBars; bar += 1) {
      const rootBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : (Number.isFinite(chordRootForClip) ? chordRootForClip : 52);
      let root = rootBar;
      while (root > 55) root -= 12;
      while (root < 44) root += 12;
      // La calidad la pone el GRADO (2026-11-05, F2): `menor ? 3 : 4` fijo daba ii, iii y vi MAYORES en un country en
      // mayor, y FuerteEsAcorde los volvía menores después en el chick (848 notas por canción en outlaw). Una sola fuente.
      const calidadDelGrado = window.UtilesDeClipMidi.acordeDiatonicoDesde(root, menor ? 3 : 4, 10);
      const tercera = root + calidadDelGrado.tercera;
      const quinta = root + (Number.isFinite(Number(calidadDelGrado.quinta)) ? Number(calidadDelGrado.quinta) : 7);
      const off = bar * SPB_C;
      // BOOM: raíz en 1, quinta en 3 (la voz grave de la acústica dobla al contrabajo, más floja).
      push(root, off + 0, 3, 74);
      push(quinta - 12 >= 40 ? quinta - 12 : quinta, off + 8, 3, 68);
      // CHICK: el acorde entero en 2 y 4, corto y seco.
      for (const st of [4, 12]) {
        push(root + 12, off + st, 2, 96);
        push(tercera + 12, off + st, 2, 88);
        push(quinta + 12, off + st, 2, 92);
      }
      if (lleno) {
        for (const st of [6, 14]) {
          push(tercera + 12, off + st, 1, 60);
          push(quinta + 12, off + st, 1, 64);
        }
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = genBars * SPB_C;
    window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, String((clip && clip.trackId) || 'chords'), "rhythm");
    normalizeMidiClipNotePositionsInClip(midiClip);
    traceComposition({ generator: "CountryStrum", role: "rhythm", meta: lleno ? 'lleno' : 'aire' });
    return true;
  }

  function generarRitmicaPop(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto;
    const SPB_POP = window.STEPS || 16;
    const clipBarsPop = Math.max(1, Math.round(Number(clip && clip.durationBars) || (Number(midiClip.length) / SPB_POP) || 1));
    const genBarsPop = window.BucleDeClip.compasesAEscribir(clipBarsPop, chordRootPerBarForClip);
    let caraPop = '';
    try { caraPop = String((typeof window.getActiveSongRecipe === "function" ? (window.getActiveSongRecipe() || {}).name : '') || '').toLowerCase(); } catch (e) { caraPop = ''; }
    const mano = MANOS_POP[caraPop] || MANOS_POP.radio;
    const seccionPop = String(sectionForClip || state.autoComposerBandSection || '').toLowerCase();
    const lleno = /chorus|drop|peak|final|lift|estribillo|solo/.test(seccionPop);
    const medio = /bridge|break|puente/.test(seccionPop);
    const figura = lleno ? mano.lleno : mano.aire;
    let rootPop = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    while (rootPop > 59) rootPop -= 12;
    while (rootPop < 48) rootPop += 12;
    const minorPop = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "major"));
    const notasPop = [];
    const pushPop = (pitch, st, d, v) => {
      const pc = Math.max(40, Math.min(84, pitch));
      const vc = Math.max(24, Math.min(127, Math.round(v)));
      notasPop.push(typeof createMidiNote === "function" ? createMidiNote(pc, st, d, vc)
        : { pitch: pc, startStep: st, durationSteps: d, velocity: vc, selected: false });
    };
    const ordenArpegio = [0, 2, 1, 2];   // raíz · quinta · tercera · quinta: el picado de balada
    let vocesPrevPop = null;
    for (let bar = 0; bar < genBarsPop; bar += 1) {
      const off = bar * SPB_POP;
      const perBarRoot = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[Math.min(bar, chordRootPerBarForClip.length - 1)]) : NaN;
      const delta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip)) ? (perBarRoot - chordRootForClip) : 0;
      const raiz = rootPop + delta;
      const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, minorPop ? 3 : 4, 10);
      // Voces conducidas desde el compás anterior (la nota común se queda); la primera
      // tríada va en posición fundamental. Knob: CONDUCCION_DE_VOCES=false.
      const clasesPop = [raiz, raiz + acorde.tercera, raiz + acorde.quinta];
      let voces = (window.CONDUCCION_DE_VOCES !== false)
        ? window.UtilesDeClipMidi.conducirVocesDelAcorde(vocesPrevPop, clasesPop, { min: 48, max: 71 })
        : clasesPop.slice();
      if (voces.length < 3) voces = clasesPop.slice();
      vocesPrevPop = voces.slice();
      if (lleno) voces.push(voces[0] + 12);
      const cierreDeFrase = (bar % 4) === 3;
      const acentos = new Set(figura.acentos || []);
      let indiceArpegio = 0;
      // DENTRO DEL TOPE DE SU PAPEL (2026-11-05, F3; el usuario eligió escribir dentro del tope): el director deja 5 golpes
      // al que acompaña y borraba el resto (pop synthpop: 432 notas por canción). El guitarrista elige: los acentos, luego
      // los golpes hacia abajo (los tiempos), luego los de hacia arriba; en el cierre del estribillo deja sitio al empuje.
      const golpesMaximosPop = mano.ostinato ? 99 : (window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99);
      const sitioDelEmpuje = cierreDeFrase && lleno && !figura.seco ? 1 : 0;
      const pasosDelCompasPop = figura.pasos.length + sitioDelEmpuje <= golpesMaximosPop ? figura.pasos
        : figura.pasos.slice().sort((a, b) => ((acentos.has(a) ? -100 : 0) + (a % 4 === 0 ? -50 : 0) + a / 100)
          - ((acentos.has(b) ? -100 : 0) + (b % 4 === 0 ? -50 : 0) + b / 100))
          .slice(0, Math.max(1, golpesMaximosPop - sitioDelEmpuje)).sort((a, b) => a - b);
      for (const st of pasosDelCompasPop) {
        // El cierre de frase respira (verso) o empuja (estribillo): un guitarrista no
        // rasguea los cuatro compases igual.
        if (cierreDeFrase && !lleno && st === 14) continue;
        if (medio && st % 4 !== 0) continue;
        const haciaArriba = (st % 4) === 2;          // la corchea "y": golpe hacia arriba
        const acento = acentos.has(st);
        const velBase = figura.seco ? 78 : 92;
        const vel = (acento ? velBase + 18 : velBase) - (haciaArriba ? 16 : 0) + Math.round(vidaDeLaNota('rasgueo-mano', (Number(clip && clip.startBar) || 0) + bar, st) * 8) - 4;
        // DURACIONES MIXTAS (2026-09-08, vara del fraseo: cvDur 0,00 en el stab): todas las notas
        // iguales es idioma de secuenciador viejo. El último golpe del compás se SOSTIENE en los
        // compases pares (seco: 1 → 3 pasos; sostenido: ×2), sin pasar del compás. Una larga cada
        // varias cortas, y la frase respira antes del siguiente 1.
        const ultimoDelCompas = st === Math.max(...pasosDelCompasPop);
        const sostenerCierre = ultimoDelCompas && (bar % 2) === 1;
        const durBase = figura.seco ? 1 : figura.dur;
        const dur = sostenerCierre ? Math.max(durBase, Math.min(SPB_POP - st, figura.seco ? 3 : durBase * 2)) : durBase;
        if (figura.arpegio) {
          const voz = voces[ordenArpegio[indiceArpegio % ordenArpegio.length]];
          indiceArpegio += 1;
          pushPop(voz, off + st, dur, vel);
          continue;
        }
        // Hacia arriba solo suenan las voces agudas (la púa no llega a la sexta cuerda).
        const cuerdas = haciaArriba ? voces.slice(1) : voces;
        cuerdas.forEach((p, i) => pushPop(p, off + st, dur, vel - (haciaArriba ? 0 : i * 3)));
      }
      if (cierreDeFrase && lleno && !figura.seco) {
        // Empuje al cierre: anticipación en el 15 hacia el compás siguiente.
        voces.forEach((p) => pushPop(p, off + 15, 1, 96));
      }
    }
    if (!notasPop.length) return false;
    midiClip.notes = notasPop;
    midiClip.length = genBarsPop * SPB_POP;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: mano.ostinato ? "PopJangle" : "PopRasgueo", role: "rhythm", meta: caraPop || 'radio' });
    return true;
  }

  // LOS PASOS DE CADA PAPEL (sacado de generarAcompanamientoFusion el 2026-11-18, sin cambiar una línea).
  function pasosDelAcompanamientoFusion({ rol, receta, kick, snare, SPB_F, lleno, aire, cuatroPorCuatro }) {
    // Pasos por rol: el stab contesta (offbeats sin bombo + caja); las teclas van con el
    // bombo en los tiempos; los acordes sostienen en 0 y 8.
    const pasos = [];
    if (rol === 'stab') {
      // EL RIFF DE LA CARA NO CEDE EL CONTRATIEMPO A UN BOMBO QUE NO SUENA (2026-11-17, rotterdam: en 24 de 92 compases de
      // groove y pico daba tres contratiempos). El stab se escribe por adelantado leyendo la rejilla viva, que en ese momento
      // lleva una variación con bombo en el 2 o en el 10; el compás que luego suena es de cuatro negras limpias. Si la cara
      // declara que el stab es su riff (riffDeStab), el contratiempo es suyo: no se lo quita el bombo.
      const esElRiffDeLaCara = Boolean(receta && receta.riffDeStab === true);
      for (let st = 0; st < SPB_F; st += 1) {
        const offbeat = (st % 4) === 2 && (esElRiffDeLaCara || !kick[st]);
        if (snare[st] || offbeat) pasos.push({ st, acento: snare[st], dur: cuatroPorCuatro ? 2 : 1 });
      }
      // EN EL AIRE, DOS CONTRATIEMPOS, PERO NO SIEMPRE LOS MISMOS (2026-11-17): en intro, break y final se quedaba en el 6 y
      // el 14 en todas las canciones. Cuatro parejas, una por canción (las cuatro en cada tanda de cuatro).
      if (aire) {
        const PAREJAS_DEL_AIRE = [[6, 14], [2, 10], [10, 14], [2, 14]];
        const cancionDelAire = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
        const tandaDelAire = Math.floor(cancionDelAire / PAREJAS_DEL_AIRE.length);
        const parejaDelAire = PAREJAS_DEL_AIRE[(cancionDelAire + ((Math.imul(tandaDelAire + 3, 2654435761) >>> 0) >>> 11)) % PAREJAS_DEL_AIRE.length];
        for (let i = pasos.length - 1; i >= 0; i -= 1) if (!(parejaDelAire.includes(pasos[i].st) || pasos[i].acento)) pasos.splice(i, 1);
      }
    } else if (rol === 'keys' && receta && receta.tecladoSostenido === true) {
      // EL TECLADO ATMOSFÉRICO (2026-11-12, juez de caras: black-metal pide «teclado atmosférico sostenido, keys ≥16 pasos»
      // y tocaba 0 %). Un acorde por compás, entero: el muro helado sobre el trémolo, no otra mano que pica con el bombo.
      pasos.push({ st: 0, acento: true, dur: SPB_F });
    } else if (rol === 'keys') {
      for (let st = 0; st < SPB_F; st += 1) if (kick[st] && (st % 2) === 0) pasos.push({ st, acento: (st % 8) === 0, dur: 2 });
      if (!lleno) { for (let i = pasos.length - 1; i >= 0; i -= 1) if ((pasos[i].st % 4) !== 0) pasos.splice(i, 1); }
    } else {
      pasos.push({ st: 0, acento: true, dur: 8 }, { st: 8, acento: false, dur: 8 });
    }
    return pasos;
  }

  // EL RECORTE AL TOPE DEL PAPEL (sacado de generarAcompanamientoFusion el 2026-11-18, sin cambiar una línea): deja en `pasos`
  // los golpes que caben.
  // Dónde cae el clip dentro del pico: cuántos compases lleva y qué relevo de la respuesta le toca (uno cada 24 compases).
  // Lo usan el recorte al tope del papel (qué respuesta) y el escritor (el respiro del cierre de frase tras el relevo).
  const COMPASES_POR_RESPUESTA = 24;
  function lugarEnElPico(clip, lleno) {
    const dentroDelPico = lleno ? Number(window.BarajaDeBuilds?.limitesDelPico?.(Math.round(Number(clip && clip.startBar) || 0))?.dentro) : NaN;
    return { dentroDelPico, relevoEnElPico: Number.isFinite(dentroDelPico) ? Math.floor(Math.max(0, dentroDelPico) / COMPASES_POR_RESPUESTA) : 0 };
  }
  function recortarPasosAlTopeDelPapel(pasos, { clip, rol, lleno }) {
    // DENTRO DEL TOPE DE SU PAPEL AL ESCRIBIR (2026-11-05, F3 retiro 4; el usuario eligió «escribir ya dentro del tope»).
    // El director de frase deja 5 golpes al que acompaña y 3 al que responde y borraba el resto por puntuación (stab de
    // trance: 2.268 notas por canción; teclas de metal 844). Aquí elige el patrón: primero los golpes con acento (la
    // caja), luego los de más peso para su papel —si responde, la segunda mitad del compás—. El empuje del 15 en el
    // cierre cuenta como un golpe más, así que deja sitio para él.
    const { relevoEnElPico } = lugarEnElPico(clip, lleno);
    const golpesMaximosF = window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99;
    const reservaDelEmpuje = rol === 'stab' && lleno ? 1 : 0;
    if (pasos.length + reservaDelEmpuje > golpesMaximosF) {
      // EL QUE RESPONDE NO RESPONDE SIEMPRE EN EL MISMO SITIO (2026-11-17, «mira la fórmula del stab en el pico de trance»).
      // Con un solo orden de preferencia y la caja por delante, el stab del pico caía en el 12 y el 14 en las dos canciones
      // de trance medidas, 34 compases cada una: toda canción con esa caja daba la misma respuesta. Cuatro maneras de
      // responder, una por canción: con la caja al final del compás (la de siempre), a contratiempo en la segunda mitad,
      // a contratiempo abriendo cada mitad, y con la caja en el 2 y el 4.
      const RESPUESTAS = [
        { orden: [12, 14, 8, 10, 4, 6, 0, 2], conLaCaja: true },
        { orden: [10, 14, 6, 2, 12, 8, 4, 0], conLaCaja: false },
        { orden: [2, 10, 6, 14, 12, 4, 8, 0], conLaCaja: false },   // el 2 y el 10: si el 10 lo ocupa el bombo, la segunda variante ya cae en el 6 y el 14
        { orden: [4, 12, 14, 8, 10, 6, 0, 2], conLaCaja: true },
      ];
      const cancionDeLaRespuesta = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
      // Las cuatro salen en cada tanda de cuatro canciones; cada tanda empieza por una distinta (que no sea un ciclo fijo).
      const tandaDeLaRespuesta = Math.floor(cancionDeLaRespuesta / RESPUESTAS.length);
      // …NI TODO UN PICO LARGO CON LA MISMA (2026-11-18, juez de caras: COLA-RECICLADA en el stab de trance). Con los viajes
      // nuevos el pico llega a 62 compases y, pasados los tres primeros tramos, el stab repetía los mismos ocho compases
      // cinco veces seguidas (40 compases sin estrenar una figura). Cada 24 compases de pico pasa a la respuesta siguiente.
      const respuesta = RESPUESTAS[(cancionDeLaRespuesta + relevoEnElPico + ((Math.imul(tandaDeLaRespuesta + 1, 2654435761) >>> 0) >>> 9)) % RESPUESTAS.length];
      const ordenDelPapel = golpesMaximosF <= 3 ? respuesta.orden : [0, 8, 4, 12, 14, 6, 10, 2];
      const laCajaVaDelante = golpesMaximosF > 3 || respuesta.conLaCaja;
      const pesoDe = (paso) => (paso.acento && laCajaVaDelante ? -100 : 0) + (ordenDelPapel.indexOf(paso.st) < 0 ? 50 + paso.st : ordenDelPapel.indexOf(paso.st));
      const elegidos = pasos.slice().sort((a, b) => pesoDe(a) - pesoDe(b)).slice(0, Math.max(1, golpesMaximosF - reservaDelEmpuje));
      pasos.splice(0, pasos.length, ...elegidos.sort((a, b) => a.st - b.st));
    }
  }

  // ACOMPAÑAMIENTO DE FUSIÓN ACOPLADO A LA BATERÍA DE LA CARA (2026-09-03, oído: "suena
  // desordenado y sin una intención clara… me falta contundencia"). El stab, las teclas y
  // los acordes de fusión tocaban su patrón de secuenciador, el mismo para las 15 caras y
  // sin relación con el bombo de cada una — cada voz iba a lo suyo. Lo que hace que una
  // producción pegue es que la armonía SE PEGA a la batería: el stab contesta en los
  // huecos del bombo y dobla la caja, las teclas caen CON el bombo, los acordes sostienen
  // debajo. Aquí las tres pistas leen la variante de batería de la cara (drumVariant →
  // GENRE_PATTERN_VARIATIONS.fusion) y escriben sobre sus pasos, con tríadas conducidas
  // (conducirVocesDelAcorde) y registro por rol.
  const INTENSIDAD_DE_LA_VOZ_QUE_ESQUIVA = 24;
  // LO QUE SE CANTA, CON SU TIEMPO, PARA CUALQUIERA QUE ACOMPAÑE (2026-12-28, lector roce en deep house: el stab de la cara
  // lounge y los acordes que la sección devuelve en soulful rozaban tenido con el gancho y ninguno de los dos pasaba por el
  // esquive de abajo, que era privado de los acordes tenidos). El mapa de lo cantado y la pregunta salen aquí, con nombre,
  // para que el stab (electronica-que-pulsa.js) y la sección que vuelve (seccion-que-vuelve.js) pregunten LO MISMO en vez
  // de tener cada uno su detector. Devuelve { hayCanto, version, roza(altura, compasAbsoluto, desde, dura, mordidaReal) }.
  //   · por clase de altura (como siempre: el escritor de acordes aún no sabe en qué octava acabará su voz), o
  //   · `mordidaReal`: solo la 2.ª menor y la 9.ª menor entre las alturas que suenan —lo que mide el lector—, para quien
  //     pregunta con el registro ya puesto: la 7.ª mayor (Si♭3 bajo el La4 del gancho) es color y no se le quita al acorde.
  const PASOS_DE_UN_ROCE_TENIDO = 4;
  function cantoTenidoALaVista(trackId, pasosPorCompas) {
    const cantadoPorCompas = new Map();   // compás absoluto → [{ altura, clase, desde, hasta }]
    let version = 0;
    try {
      for (const pistaQueCanta of ((window.UtilesDeClipMidi || {}).VOCES_CANTANTES || ['lead']).filter((pista) => pista !== String(trackId || '').toLowerCase())) {
        for (const clipQueCanta of (window.getClipsForTrack(pistaQueCanta) || [])) {
          const midiQueCanta = clipQueCanta && clipQueCanta.midiClipId ? getMidiClip(clipQueCanta.midiClipId) : null;
          if (!midiQueCanta || !Array.isArray(midiQueCanta.notes)) continue;
          version = Math.max(version, Number(midiQueCanta.modifiedAt) || 0);
          const compasDelClipQueCanta = Math.round(Number(clipQueCanta.startBar) || 0);
          for (const notaCantada of midiQueCanta.notes) {
            if (!notaCantada || !Number.isFinite(Number(notaCantada.pitch))) continue;
            const inicio = Number(notaCantada.startStep) || 0;
            const compas = compasDelClipQueCanta + Math.floor(inicio / pasosPorCompas);
            if (!cantadoPorCompas.has(compas)) cantadoPorCompas.set(compas, []);
            const altura = Math.round(notaCantada.pitch);
            cantadoPorCompas.get(compas).push({ altura, clase: ((altura % 12) + 12) % 12, desde: inicio % pasosPorCompas, hasta: (inicio % pasosPorCompas) + (Number(notaCantada.durationSteps) || 1) });
          }
        }
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'acordes tenidos: sin melodía a la vista, van como siempre'); }
    const roza = (altura, compasAbsoluto, desde, dura, mordidaReal = false) => (cantadoPorCompas.get(compasAbsoluto) || []).some((cantada) => {
      const distancia = (((cantada.clase - Math.round(altura)) % 12) + 12) % 12;
      const muerde = mordidaReal ? [1, 13].includes(Math.abs(cantada.altura - Math.round(altura))) : (distancia === 1 || distancia === 11);
      return muerde && Math.min(desde + dura, cantada.hasta) - Math.max(desde, cantada.desde) >= PASOS_DE_UN_ROCE_TENIDO;
    });
    return { hayCanto: cantadoPorCompas.size > 0, version, roza };
  }

  // EL ESQUIVE, SOBRE NOTAS YA ESCRITAS (2026-12-28; quién lo llama y por qué, en cantoTenidoALaVista). La regla es la del
  // escritor de acordes: en cada golpe, la voz que muerde tenida a quien canta se CALLA si al golpe le quedan tres, y si
  // no entra muy floja. Mira las alturas que suenan (mordidaReal) y la nota entera aunque cruce de compás (el acorde ligado
  // de dos compases). Devuelve { notas, version, calladas }: `version` es el sello para el re-esquive del mantenimiento.
  function esquivarAQuienCanta(notas, { trackId, compasInicial, pasosPorCompas }) {
    const canto = cantoTenidoALaVista(trackId, pasosPorCompas);
    if (!canto.hayCanto || !Array.isArray(notas)) return { notas, version: canto.version, calladas: 0 };
    const rozaLaNota = (nota) => {
      const inicio = Number(nota.startStep) || 0;
      const dura = Number(nota.durationSteps) || 1;
      for (let compas = Math.floor(inicio / pasosPorCompas); compas * pasosPorCompas < inicio + dura; compas += 1) {
        if (canto.roza(nota.pitch, compasInicial + compas, inicio - compas * pasosPorCompas, dura, true)) return true;
      }
      return false;
    };
    const vocesPorGolpe = new Map();
    for (const nota of notas) vocesPorGolpe.set(Number(nota.startStep) || 0, (vocesPorGolpe.get(Number(nota.startStep) || 0) || 0) + 1);
    const rozanPorGolpe = new Map();
    const queRozan = new Set(notas.filter(rozaLaNota));
    for (const nota of queRozan) rozanPorGolpe.set(Number(nota.startStep) || 0, (rozanPorGolpe.get(Number(nota.startStep) || 0) || 0) + 1);
    const seCalla = (nota) => vocesPorGolpe.get(Number(nota.startStep) || 0) - rozanPorGolpe.get(Number(nota.startStep) || 0) >= 3;
    const esquivadas = [];
    let calladas = 0;
    for (const nota of notas) {
      if (!queRozan.has(nota)) esquivadas.push(nota);
      else if (seCalla(nota)) calladas += 1;
      else esquivadas.push({ ...nota, velocity: Math.min(Number(nota.velocity) || INTENSIDAD_DE_LA_VOZ_QUE_ESQUIVA, INTENSIDAD_DE_LA_VOZ_QUE_ESQUIVA) });
    }
    return { notas: esquivadas, version: canto.version, calladas };
  }

  // LOS ACORDES TENIDOS ESQUIVAN A QUIEN CANTA (2026-12-16, lector roce: deep house «sótano», chords+lead con semitono
  // tenido en el 31 % de los compases —la sexta añadida Re bajo el Mi♭ del gancho, el Sol del acorde bajo su La♭—). El
  // colchón, las cuerdas y la rítmica ya lo hacían (PAD_ESQUIVA_MELODIA, 08-09); estos acordes no. Aquí con el TIEMPO
  // delante y no solo la clase del compás: solo cuenta la nota cantada que suena cuatro pasos o más sobre el acorde
  // (la de paso es la disonancia cuidada). La séptima añadida que roza no se pone —es color, y cede a la melodía—; la
  // voz de la tríada que roza se calla si quedan tres, y si no entra muy floja, como en los demás. Jazz y blues fuera
  // (sus novenas contra la melodía son idioma). Con el sello, el mantenimiento reescribe el clip si la melodía llega después.
  // Sacado de generarAcompanamientoFusion (pasaba de su tope): devuelve la pregunta «¿esta voz, en este golpe, roza
  // tenida con quien canta?» y deja en el clip el sello que usa el mantenimiento.
  function esquiveDeQuienCanta({ rol, trackId, midiClip, pasos, SPB_F }) {
    const esquivaAQuienCanta = (rol === 'chords' || rol === 'keys') && !/^(jazz|blues)$/.test(String(state.autoComposerGenre || '').toLowerCase())
      && typeof window.getClipsForTrack === 'function' && typeof getMidiClip === 'function';
    const canto = esquivaAQuienCanta ? cantoTenidoALaVista(trackId, SPB_F) : null;
    if (canto) {
      midiClip.__esquivaMelodia = true;
      midiClip.__esquiveDeLeadVersion = canto.version;
    }
    // Lo que el golpe SUENA, no lo que dura escrito: el acorde tenido se escribe algo más corto que su hueco y el acabado
    // lo liga hasta el golpe siguiente (espiado: escrito 0-7, sonando 0-16; con la nota cantada en 4-8 el solape escrito
    // era de 3 pasos y el real de 4).
    const suenaHasta = (paso) => Math.min(SPB_F, ...pasos.map((otro) => otro.st).filter((inicio) => inicio > paso.st));
    return (altura, compasAbsoluto, paso) => Boolean(canto) && canto.roza(altura, compasAbsoluto, paso.st, suenaHasta(paso) - paso.st);
  }

  function generarAcompanamientoFusion(midiClip, contexto) {
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto;
    const pista = String(trackId || '').toLowerCase();
    const rol = /^synth_stab|stab/.test(pista) ? 'stab' : (/^keys/.test(pista) ? 'keys' : (/^chords/.test(pista) ? 'chords' : ''));
    if (!rol) return false;
    let receta = null;
    try { receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null; } catch (e) { receta = null; }
    const variantes = (window.GENRE_PATTERN_VARIATIONS && window.GENRE_PATTERN_VARIATIONS.fusion) || null;
    const variante = receta && receta.drumVariant && variantes ? variantes[receta.drumVariant] : null;
    // Los ACORDES sostenidos no necesitan la variante de batería (solo 0 y 8): así el mismo
    // escritor sirve a house y compañía (2026-09-04, ficha: chords de house por el comping
    // genérico arrancaba de la altura de la semilla, no de la raíz → La-Do-Mi sobre Re).
    const SPB_F = window.STEPS || 16;
    // SIN VARIANTE DE CARA, EL PATRÓN VIVO (2026-09-04): la batería que de verdad está
    // sonando (state.patterns) sirve igual de guía que la variante de fusión — así el
    // acoplamiento vale para cualquier género, no solo para las caras de fusión.
    const vivoKick = Array.isArray(state.patterns && state.patterns.kick) ? state.patterns.kick : null;
    const vivoSnare = Array.isArray(state.patterns && state.patterns.snare) ? state.patterns.snare : null;
    const fuenteKick = (variante && Array.isArray(variante.kick)) ? variante.kick : vivoKick;
    const fuenteSnare = (variante && Array.isArray(variante.snare)) ? variante.snare : vivoSnare;
    if (!Array.isArray(fuenteKick) && rol !== 'chords') return false;
    const kick = Array.isArray(fuenteKick) ? fuenteKick.map(Boolean) : new Array(SPB_F).fill(false);
    const snare = (Array.isArray(fuenteSnare) ? fuenteSnare : new Array(SPB_F).fill(0)).map(Boolean);
    const clipBarsF = Math.max(1, Math.round(Number(clip && clip.durationBars) || (Number(midiClip.length) / SPB_F) || 1));
    const genBarsF = window.BucleDeClip.compasesAEscribir(clipBarsF, chordRootPerBarForClip);
    const seccionF = String(sectionForClip || state.autoComposerMacroPhase || '').toLowerCase();
    const lleno = /chorus|drop|peak|final|lift|estribillo|solo/.test(seccionF);
    const aire = /intro|break|outro|puente|bridge/.test(seccionF);
    const cuatroPorCuatro = kick[0] && kick[4] && kick[8] && kick[12];
    const pasos = pasosDelAcompanamientoFusion({ rol, receta, kick, snare, SPB_F, lleno, aire, cuatroPorCuatro });
    const lugarDelClip = lugarEnElPico(clip, lleno);
    if (!pasos.length) return false;
    recortarPasosAlTopeDelPapel(pasos, { clip, rol, lleno });
    const registro = rol === 'stab' ? { min: 60, max: 79 } : (rol === 'keys' ? { min: 52, max: 71 } : { min: 48, max: 67 });
    let raizBase = Number.isFinite(chordRootForClip) ? chordRootForClip : 48;
    while (raizBase > registro.max - 7) raizBase -= 12;
    while (raizBase < registro.min) raizBase += 12;
    const minorF = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "minor"));
    const notas = [];
    const push = (pitch, st, d, v) => {
      const pc = Math.max(36, Math.min(96, pitch));
      const vc = Math.max(24, Math.min(127, Math.round(v)));
      notas.push(typeof createMidiNote === "function" ? createMidiNote(pc, st, d, vc)
        : { pitch: pc, startStep: st, durationSteps: d, velocity: vc, selected: false });
    };
    // LA MANO SIGUE DONDE SE QUEDÓ EL CLIP ANTERIOR (2026-11-03, PLAN-DIEZ 4.3; lector `conduccion`: los chords de house,
    // deep, techhouse y garage movían 3,2-4,9 semitonos por voz). La conducción vivía dentro del clip y cada clip arrancaba
    // de nuevo: la misma memoria por compás absoluto que el pad y el comping (voice-leading.js) la hace seguir entre clips.
    const compasInicialF = Math.round(Number(clip && clip.startBar) || 0);
    const memoriaDeLaMano = (typeof window.ultimoVoicingDePista === 'function') ? window.ultimoVoicingDePista(trackId, compasInicialF) : null;
    let vocesPrev = Array.isArray(memoriaDeLaMano) && memoriaDeLaMano.length >= 3 ? memoriaDeLaMano : null;
    let quitoVocesPorRoce = false;
    const rozaConQuienCanta = esquiveDeQuienCanta({ rol, trackId, midiClip, pasos, SPB_F });
    // …Y EL STAB DE LA CARA QUE LA DECLARA (2026-12-06, juez de caras, minimal:microhouse: su carta son acordes de jazz
    // troceados —m7/m9— y el stab salía en díada; con el bajo y el proceso sumaban tres clases de altura en todos los
    // compases). El stab en general sigue en tríada (su séptima rozó con todo el 09-07): solo si la receta dice
    // `septimaEnElStab` (campo aparte de `septima`, que ya declaran otras caras para sus acordes y no para su stab).
    const elStabDeLaCaraLaPide = rol === 'stab' && (state.autoComposerSongRecipe || {}).septimaEnElStab === true
      && String((state.autoComposerSongRecipe || {}).genre || '').toLowerCase() === String(state.autoComposerGenre || '').toLowerCase();
    const pideSeptimaF = window.ACORDE_CON_SEPTIMA !== false && window.RitmicaDesdePatron && (elStabDeLaCaraLaPide
      || ((rol === 'chords' || rol === 'keys') && window.RitmicaDesdePatron.pideSeptima(state.autoComposerGenre)));
    for (let bar = 0; bar < genBarsF; bar += 1) {
      const off = bar * SPB_F;
      const perBarRoot = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[Math.min(bar, chordRootPerBarForClip.length - 1)]) : NaN;
      const delta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip)) ? (perBarRoot - chordRootForClip) : 0;
      const raiz = raizBase + delta;
      const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, minorF ? 3 : 4, 10);
      const clases = [raiz, raiz + acorde.tercera, raiz + acorde.quinta];
      let voces = (window.CONDUCCION_DE_VOCES !== false) ? window.UtilesDeClipMidi.conducirVocesDelAcorde(vocesPrev, clases, registro) : clases.slice();
      if (voces.length < 3) voces = clases.slice();
      vocesPrev = voces.slice();
      if (typeof window.recordarVoicingDePista === 'function') window.recordarVoicingDePista(trackId, voces, compasInicialF + bar);
      // LA SÉPTIMA DE LOS ACORDES TENIDOS (2026-10-10): deephouse sostiene sus acordes por aquí y salían
      // tríadas siempre. En los géneros que la piden (la lista de ritmica-desde-patron.js), los acordes —no
      // el stab, cuya séptima ya rozó con todo el 09-07— suman la séptima diatónica ENCIMA del voicing,
      // como el comping de soul: colorea sin mover la conducción de las otras tres.
      // …Y LAS TECLAS (2026-10-29, vara de cartas: lofi jazzhop y boom-bap tocaban tríadas en el 100 % de los
      // compases, y en lofi las teclas SON la voz armónica). Mismo color, misma lista de géneros.
      if (pideSeptimaF && Number.isFinite(Number(acorde.septima))) {
        let septima = raiz + window.RitmicaDesdePatron.intervaloDeSeptima(state.autoComposerGenre, acorde.septima);
        const tope = Math.max(...voces);
        while (septima <= tope) septima += 12;
        while (septima - 12 > tope) septima -= 12;
        if (pasos.some((paso) => rozaConQuienCanta(septima, compasInicialF + bar, paso))) quitoVocesPorRoce = true;
        else voces = voces.concat(septima);
      }
      // El acorde no roza el riff de banda de la cara (2026-11-20, guitarra-del-riff.js: sinRozarElRiff).
      if (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.sinRozarElRiff === 'function') {
        const vocesAntesDelRiff = voces.length;
        voces = window.RiffDeBajoDeCancion.sinRozarElRiff(voces, compasInicialF + bar, raiz);
        if (voces.length < vocesAntesDelRiff) quitoVocesPorRoce = true;
      }
      const cierre = (bar % 4) === 3;
      // EL RESPIRO DEL CIERRE DE FRASE, A PROPÓSITO (2026-11-18). Con la primera respuesta el stab callaba el último compás
      // de cada frase de ocho por carambola: el redoble le ocupa los contratiempos y se queda sin sitio. Al relevar la
      // respuesta le quedaba ahí un golpe suelto, pegado al redoble (paso 2, o el 1 siguiendo a la caja del redoble). Tras
      // el primer relevo ese compás calla entero, como en el arranque del pico.
      if (rol === 'stab' && lugarDelClip.relevoEnElPico > 0 && ((lugarDelClip.dentroDelPico + bar) % 8) === 7) continue;
      for (const paso of pasos) {
        // Cierre de frase: el stab deja el último contratiempo (respira) o, en el lleno,
        // empuja con la anticipación del 15.
        if (cierre && rol === 'stab' && !lleno && paso.st === 14) continue;
        const velBase = rol === 'stab' ? 96 : (rol === 'keys' ? 84 : 72);
        const vel = velBase + (paso.acento ? 16 : 0) + Math.round(vidaDeLaNota(rol, (Number(clip && clip.startBar) || 0) + bar, paso.st) * 6) - 3;
        // El offbeat, agudo y ligero (sin la voz grave); el acorde de jazz de la cara que lo declara va entero: sin su voz grave deja de ser un m7.
        const cuerdas = (rol === 'stab' && !paso.acento && !elStabDeLaCaraLaPide) ? voces.slice(1) : voces;
        // La voz que roza se CALLA si el acorde sigue teniendo tres; si no, entra muy floja. Solo floja no bastaba: la
        // respiración de los acordes tenidos reescribe la intensidad del primer compás del clip y el esquive se perdía
        // (espiado: 24 → 63 en el compás 24 de deep house «sótano»).
        const queRozan = cuerdas.filter((pth) => rozaConQuienCanta(pth, compasInicialF + bar, paso));
        const callaLasQueRozan = queRozan.length > 0 && cuerdas.length - queRozan.length >= 3;
        if (callaLasQueRozan) quitoVocesPorRoce = true;
        cuerdas.forEach((pth, i) => {
          if (!queRozan.includes(pth)) push(pth, off + paso.st, paso.dur, vel - i * 2);
          else if (!callaLasQueRozan) push(pth, off + paso.st, paso.dur, INTENSIDAD_DE_LA_VOZ_QUE_ESQUIVA);
        });
      }
      if (cierre && lleno && rol === 'stab') voces.forEach((pth) => push(pth, off + 15, 1, 104));
    }
    if (!notas.length) return false;
    // En la octava de su capa al escribir (2026-11-05, F2): la misma regla que el pliegue, que ya solo comprueba.
    midiClip.notes = window.AcabadoSaneoYRegistro?.colocarEnSuCapa ? window.AcabadoSaneoYRegistro.colocarEnSuCapa(notas, trackId) : notas;
    midiClip.length = genBarsF * SPB_F;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    midiClip.__acordeRecortadoPorRoce = quitoVocesPorRoce;   // CuerpoDelColchon no repone lo que se quitó por rozar el riff
    traceComposition({
      generator: (rol === 'chords' && !variante && !window.__acopladoDeGenero) ? "AcordesSostenidos"
        : (window.__acopladoDeGenero ? "AcompAcoplado" : "FusionAcoplado"),
      role: "rhythm", meta: rol + ':' + String((receta && receta.drumVariant) || 'vivo'),
    });
    return true;
  }

  window.RitmicasDeGenero = {
    generarRitmicaCountry,
    generarRitmicaPop,
    generarAcompanamientoFusion,
    esquivarAQuienCanta,
  };
})();
