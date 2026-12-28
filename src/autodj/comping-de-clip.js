/**
 * COMPING · LAS MANOS QUE ACOMPAÑAN — jazz, latino, bossa y clásico
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, cuarta tanda (fueron antes
 * ingravidez, flamenco y balcánica). No hay reescritura: el cuerpo es el mismo línea por
 * línea, y la huella de `clip-midi-fingerprint` lo prueba.
 *
 * POR QUÉ ESTAS CINCO JUNTAS: son la misma pregunta contestada en cinco idiomas — cómo
 * acompaña una mano izquierda que no es ni el bajo ni la melodía. El montuno cubano, el
 * comping de piano de jazz, la batida de bossa, el comping de guitarra (de big band o
 * bop) y las dos texturas clásicas (Alberti y bloques). Comparten voicings, conducción de
 * voces y el mismo cuidado por no chocar con quien canta; ninguna la usa otra familia.
 *
 * Los dos `_vl*` son los ayudantes de conducción de voces del acompañamiento clásico —
 * el salto 'Bach' del 07-10 — y solo se usan aquí dentro, por eso viajan con el bloque.
 *
 * LOS AYUDANTES COMPARTIDOS llegan por `window.UtilesDeClipMidi`, el mismo namespace que
 * usan flamenco y balcánica.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 12 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('comping-de-clip') : Math.random());

  // LA ARMONÍA QUE VE EL MONTUNO (2026-11-03): qué acorde suena en cada compás del clip, cuál viene después y si cambia,
  // para que el montuno pueda anticipar. El acorde SIGUIENTE es el del clip si lo trae; si el compás cae fuera (el
  // último del clip), el de la banda, que es la autoridad armónica de la salsa: sin él, el montuno no anticipaba
  // nunca en la frontera del clip, y SeccionQueVuelve memorizaba y devolvía esa versión sin anticipar.
  function armoniaDelMontuno(chordRootPerBarForClip, chordRootForClip, baseBar, foldToMontunoRegister) {
    const raizDelCompas = (bar) => ((Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
      ? Number(chordRootPerBarForClip[bar]) : chordRootForClip);
    const triadaDe = (raiz) => {
      const baseR = foldToMontunoRegister(raiz);
      // Tríada POR GRADO (2026-08-22): antes mayor fija (R, +4, +7) — el vi y el ii de un
      // montuno salían mayores contra el bajo y el piano diatónicos.
      const calidad = window.UtilesDeClipMidi.acordeDiatonicoDesde(baseR, 4, 10);
      // LA CUARTA VOZ ES LA SÉPTIMA SI LA CARA LA PIDE (2026-11-20, juez de caras: bolero pide acordes de 7.ª/9.ª y el
      // guajeo arpegiaba R-3-5-8, tres clases por compás). Solo las caras que declaran `septima: true` (pideSeptima):
      // el guajeo de salsa sigue doblando la raíz a la octava.
      const conSeptima = window.ACORDE_CON_SEPTIMA !== false && window.RitmicaDesdePatron?.pideSeptima?.(state.autoComposerGenre)
        && Number.isFinite(Number(calidad.septima));
      const cuartaVoz = conSeptima ? baseR + window.RitmicaDesdePatron.intervaloDeSeptima(state.autoComposerGenre, Number(calidad.septima)) : baseR + 12;
      return [baseR, baseR + (Number(calidad.tercera) || 4), baseR + (Number(calidad.quinta) || 7), cuartaVoz]; // R, 3ª, 5ª, 8ª (o 7ª)
    };
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const tonicaDeLaBanda = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const raizDeLaBanda = (compasAbsoluto) => {
      const desplazamiento = window.BandComposer?.getBandChordOffsetForBar?.(genero, compasAbsoluto);
      return Number.isFinite(desplazamiento) ? tonicaDeLaBanda + desplazamiento : NaN;
    };
    const raizSiguiente = (bar) => ((Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar + 1])))
      ? Number(chordRootPerBarForClip[bar + 1]) : raizDeLaBanda(baseBar + bar + 1));
    const distintas = (una, otra) => Number.isFinite(una) && Number.isFinite(otra) && ((((una - otra) % 12) + 12) % 12) !== 0;
    const cambiaElAcorde = (bar) => distintas(raizSiguiente(bar), raizDelCompas(bar));
    // El primer compás del clip también puede venir anticipado: desde el último del clip anterior, que ya ve este acorde.
    const vieneAnticipado = (bar) => (bar > 0 ? cambiaElAcorde(bar - 1) : baseBar > 0 && distintas(raizDelCompas(0), raizDeLaBanda(baseBar - 1)));
    return { raizDelCompas, triadaDe, raizSiguiente, cambiaElAcorde, vieneAnticipado };
  }

  function generarMontuno(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    // ACORDE POR COMPÁS: antes la tríada se construía UNA vez con chordRootForClip y
    // se replicaba hasta 8 compases (solo rotaba el contorno) mientras el bajo tumbao
    // sí seguía la progresión → el guajeo tocaba I sobre el IV/V/ii del bajo. Ahora
    // la tríada se reconstruye con el acorde de CADA compás, plegado al registro.
    // EL TRES (2026-09-03): guitar_rhythm de salsa/latin también hace el guajeo, una
    // octava por debajo del piano para que no lo doble al unísono (contexto.registroBajo).
    const bajaOctavaMontuno = contexto.registroBajo === true ? 12 : 0;
    const foldToMontunoRegister = (root) => {
      let folded = root;
      while (folded > 72 - bajaOctavaMontuno) folded -= 12;
      while (folded < 60 - bajaOctavaMontuno) folded += 12;
      return folded;
    };
    const CONTOURS = [
      [3, 2, 1, 0, 1, 2, 3, 2],
      [3, 2, 1, 0, 2, 1, 0, 2],
      [0, 1, 2, 3, 2, 1, 0, 1],
      [3, 1, 2, 0, 3, 1, 2, 0],
    ];
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const baseBar = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const mk = (p, st, d, v) => {
      const pc = Math.max(36, Math.min(96, p));
      return typeof createMidiNote === 'function'
        ? createMidiNote(pc, st, d, v)
        : { pitch: pc, startStep: st, durationSteps: d, velocity: v, selected: false };
    };
    // HUMANIZACIÓN ("suena mecánico: misma duración, mismo sonido, misma
    // distancia"): un pianista de montuno NUNCA repite valores exactos —
    // velocity con jitter por golpe, corcheas débiles que a veces se acortan
    // (staccato) o se CALLAN (respiración), y la octava doblada solo casi
    // siempre (no como un reloj). El esqueleto rítmico (corcheas + acentos de
    // clave) se mantiene: es la firma del guajeo, lo robótico eran los valores.
    // LA CLAVE MUEVE EL MONTUNO (2026-11-03, PLAN-DIEZ F7.3; lector clave: anticipaba el 0-19 % de los cambios y acentuaba
    // fijo en 0·6·10, el «y» del 2 también en el lado 2 de la clave). Dos reglas de pianista de salsa:
    //   · los ACENTOS son los golpes de clave del compás (lado 3: 1, «y» del 2 y 4; lado 2: 2 y 3), no un dibujo fijo;
    //   · cuando cambia el acorde, la última corchea ya toca el acorde nuevo y se liga por encima de la barra: el
    //     montuno ANTICIPA, y el 1 del compás siguiente no se ataca (suena la anticipación).
    const { raizDelCompas, triadaDe, raizSiguiente, cambiaElAcorde, vieneAnticipado } = armoniaDelMontuno(chordRootPerBarForClip, chordRootForClip, baseBar, foldToMontunoRegister);
    const out = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const contour = CONTOURS[(baseBar + bar) % CONTOURS.length];
      const off = bar * SPB;
      const triad = triadaDe(raizDelCompas(bar));
      // Sin clave (cumbia, merengue, bachata, bolero), los acentos de siempre: 1, «y» del 2 y 3+.
      const golpesDeClave = window.getClaveStepsAtBar?.mandaLaClave?.() ? window.getClaveStepsAtBar(baseBar + bar) : [0, 6, 10];
      const anticipa = cambiaElAcorde(bar);
      for (let e = 0; e < 8; e += 1) {
        // El 1 de un compás anticipado ya está sonando desde la última corchea del anterior.
        if (e === 0 && vieneAnticipado(bar)) continue;
        const step = off + e * 2;
        const esAnticipacion = e === 7 && anticipa;
        const accent = esAnticipacion || golpesDeClave.includes(e * 2);
        // Lo que se anticipa es la RAÍZ del acorde nuevo (o su octava): una nota común a los dos acordes no anuncia nada.
        const pitch = esAnticipacion ? triadaDe(raizSiguiente(bar))[contour[e] === 3 ? 3 : 0] : triad[contour[e]];
        // Respiración: ~8% de las corcheas débiles se callan.
        if (!accent && tiradaDelCompas() < 0.08) continue;
        const vel = accent
          ? 96 + Math.round(tiradaDelCompas() * 14)   // 96-110
          : 70 + Math.round(tiradaDelCompas() * 16);  // 70-86
        // La anticipación se liga hasta pasada la barra (el uno siguiente suena sin atacarse).
        const dur = esAnticipacion ? 4 : ((!accent && tiradaDelCompas() < 0.25) ? 1 : 2); // staccato ocasional
        // La anticipación va marcada: el raleo del acabado la trata como figura, no como adorno.
        const marcar = (nota) => { if (esAnticipacion) nota.__anticipaElAcorde = true; return nota; };
        out.push(marcar(mk(pitch, step, dur, vel)));
        // Octava doblada en acentos: casi siempre (82%), no como un reloj.
        if (accent && tiradaDelCompas() < 0.82) {
          out.push(marcar(mk(pitch + 12, step, dur, 58 + Math.round(tiradaDelCompas() * 18))));
        }
      }
    }
    // CLAVE (dramaturgia F4, ver clave-grid.js): el montuno DIALOGA con la clave
    // 3-2/2-3 de la canción — sus acentos pesan en los golpes de clave y ceden en
    // los pulsos fuertes que no le pertenecen (antes acentuaba fijo 0/6/10).
    midiClip.notes = (typeof window.applyClaveAccentsToClipNotes === "function")
      ? window.applyClaveAccentsToClipNotes(out, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: SPB })
      : out;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "MontunoPattern", role: "rhythm" });
    return true;
  }

  // VOICING SIN RAÍZ (2026-10-06, revisión de compositores). El comping tocaba raíz-3ª-7ª: correcto,
  // pero es el voicing del principiante. En un combo la raíz es del contrabajo; el pianista toca
  // 3ª-5ª-7ª-9ª (el voicing «A» sin raíz) y la conducción lo invierte sola a 7ª-9ª-3ª-5ª. La 9ª
  // solo si es de la escala sobre ese acorde, o si el acorde es dominante (la 9ª natural del V7):
  // sobre el iii o el vii de la tonalidad la 9ª es menor y muerde. Sin ella, se queda en cuatriada.
  // Knob: window.JAZZ_VOICING_SIN_RAIZ = false (vuelve raíz-3ª-7ª).
  function voicingDeJazz(raiz, acorde) {
    if (window.JAZZ_VOICING_SIN_RAIZ === false) return [raiz, raiz + acorde.tercera, raiz + acorde.septima];
    const quinta = Number.isFinite(acorde.quinta) ? acorde.quinta : 7;
    const esDominante = typeof window.calidadForzadaDeAcorde === 'function' && window.calidadForzadaDeAcorde(raiz) === 'dom7';
    const tonica = Number(state.autoComposerPhraseRoot);
    const escala = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const novenaEnEscala = Number.isFinite(tonica) && Array.isArray(escala)
      && escala.map((grado) => ((Number(grado) % 12) + 12) % 12).includes((((raiz + 2 - tonica) % 12) + 12) % 12);
    const conNovena = (esDominante || novenaEnEscala) && quinta === 7;
    return [raiz + acorde.tercera, raiz + quinta, raiz + acorde.septima].concat(conNovena ? [raiz + 14] : []);
  }

  // UNA SOLA BATIDA (2026-12-18, el usuario: «bossanova tiene mucho mucho que mejorar»). En el género bossanova la batida
  // ya la toca el violão de guitar_rhythm (generarBatidaBossa), y la pista de teclado tocaba OTRA encima: su propio bajo
  // en 1 y 3 —doblando al contrabajo— y acordes en 3-6-11-14, a una semicorchea de los 2-5-11-14 del violão, cada compás
  // igual y 23 dB más fuerte (eval:balance: keys ATRONA +11,2, guitar_rhythm ENTERRADA). Se oían dos batidas pisándose y
  // la buena era la que no se oía. Con el violão presente, el teclado hace de pianista de bossa: comenta. La bossa del
  // género jazz (sin violão de batida) y una bossanova sin guitar_rhythm conservan la batida en esa pista.
  const CELULAS_DEL_TECLADO_DE_BOSSA = [
    { a: [0, 6], b: [3, 10] },
    { a: [6, 11], b: [0, 7] },
    { a: [3, 10], b: [6, 12] },
  ];

  /** La célula de dos compases con la que el teclado comenta la batida del violão, o null si la batida es suya. */
  function celulaDelTecladoDeBossa(clip, subgenero) {
    const pista = String(clip.trackId || 'keys');
    const violaoDeBatida = state.channels && state.channels.guitar_rhythm;
    const esBossanova = String(state.autoComposerGenre || '').toLowerCase() === 'bossanova' && (subgenero === 'bossa' || subgenero === 'bossanova');
    if (!esBossanova || pista === 'guitar_rhythm' || !violaoDeBatida || violaoDeBatida.muted === true) return null;
    const semilla = Math.abs(Math.round(Number(window.UtilesDeClipMidi.semillaEstableDeVariante(clip, pista)) || 0));
    return CELULAS_DEL_TECLADO_DE_BOSSA[semilla % CELULAS_DEL_TECLADO_DE_BOSSA.length];
  }

  const SUELO_DEL_TECLADO_QUE_COMENTA = 60;
  /** Dos acordes por compás, tenidos hasta el siguiente, las cuatro voces altas y sin mano izquierda: el pianista de bossa toca piano. */
  function comentarLaBatida(notas, golpesDelCompas, inicioDelCompas, pasosDelCompas, voicingEn, cambiaElAcordeAMitad, crearNota) {
    golpesDelCompas.forEach((paso, indice) => {
      const pasoSiguiente = indice + 1 < golpesDelCompas.length ? golpesDelCompas[indice + 1] : pasosDelCompas;
      const finDeSuAcorde = (cambiaElAcordeAMitad && paso < pasosDelCompas / 2) ? pasosDelCompas / 2 : pasosDelCompas;
      const duracion = Math.max(2, Math.min(6, pasoSiguiente - paso - 1, finDeSuAcorde - paso));
      const fuerza = 42 + Math.round(tiradaDelCompas() * 8);
      // POR ENCIMA DEL VIOLÃO (2026-12-19, medido por la carta: el teclado sonaba en MIDI 43-65, el registro del pulgar y
      // de los acordes del violão, y solo el 62-86 % de sus notas pasaba de 52). El voicing conducido se va hundiendo
      // hacia su suelo de 48; aquí las tres voces suben por octavas hasta quedar sobre el do central.
      // CUATRO VOCES, NO TRES (2026-12-19, carta de classic-bossa a 69,6 %: los compases con menos de cuatro clases eran
      // TODOS teclado 3 + violão 3). La cuarta voz del voicing conducido es la 7.ª o la 9.ª: el color que pide la bossa.
      const vocesAltas = voicingEn(paso).slice(-4);
      const octavasQueSuben = Math.max(0, Math.ceil((SUELO_DEL_TECLADO_QUE_COMENTA - Math.min(...vocesAltas)) / 12));
      for (const altura of vocesAltas) notas.push(crearNota(altura + 12 * octavasQueSuben, inicioDelCompas + paso, duracion, fuerza));
    });
  }

  function generarCompingJazz(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBarsJz = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBarsJz = window.BucleDeClip.compasesAEscribir(clipBarsJz, chordRootPerBarForClip);
    const baseBarJz = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const subJz = String(window.UtilesDeClipMidi.recetaVivaDeCancion().subgenre || '').toLowerCase();
    const esMenorJz = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || 'minor'));
    const terceraJz = esMenorJz ? 3 : 4;
    const foldKeysJz = (root) => { let f = root; while (f > 67) f -= 12; while (f < 55) f += 12; return f; };
    // Ritmos de comping sincopado (steps de 16): Charleston (1 + "y" del 2) y variantes responsivas.
    const RITMOS_JZ = [[0, 6], [6, 10], [0, 6, 11], [3, 10], [0, 7]];
    const mkJz = (p, st, d, v) => {
      const pc = Math.max(40, Math.min(88, p));
      return typeof createMidiNote === 'function' ? createMidiNote(pc, st, d, v)
        : { pitch: pc, startStep: st, durationSteps: d, velocity: v, selected: false };
    };
    const celulaDelTeclado = celulaDelTecladoDeBossa(clip, subJz);   // null: esta pista lleva la batida (o no es bossa)
    const outJz = [];
    for (let bar = 0; bar < genBarsJz; bar += 1) {
      const off = bar * SPB;
      const rootForBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : chordRootForClip;
      const r = foldKeysJz(rootForBar);
      // 3ª DIATÓNICA por acorde (auditoría 07-23): la 3ª fija por regex de escala caía FUERA de
      // escala sobre bVII/V/vi (30% de choques b9 medidos) — se ajusta al acorde del compás.
      // La 3ª ya era diatónica (07-23); la 7ª seguía clavada en menor y sacaba de escala
      // los grados con 7ª mayor (el I y el IV): Cmaj7 salía como C7. Ahora ambas por grado.
      const acordeJz = window.UtilesDeClipMidi.acordeDiatonicoDesde(r, terceraJz, 10);
      // Conducido desde el voicing anterior (guide tones): de Dm7 a G7 solo se mueve una voz.
      const voicing = window.UtilesDeClipMidi.voicingConducido(clip.trackId || "keys", voicingDeJazz(r, acordeJz), { min: 48, max: 84, barAbs: (Number(clip.startBar) || 0) + bar });
      // LA SEGUNDA MITAD DEL COMPÁS (2026-10-07, "dos acordes por compás"): si la progresión pone una dominante
      // de paso en la segunda mitad (chordRootPerBarForClip.segundaMitad), los golpes desde el paso 8 la tocan.
      // Se conduce desde el voicing de la primera mitad y se recuerda como el del compás, para que el siguiente
      // se conduzca desde ella (V7 → acorde siguiente, la guía de voces del pianista).
      const raizSegundaMitad = Number(chordRootPerBarForClip && chordRootPerBarForClip.segundaMitad
        && chordRootPerBarForClip.segundaMitad[bar]);
      const voicingSegundaMitad = (Number.isFinite(raizSegundaMitad) && typeof window.conducirVoicing === 'function')
        ? (() => {
          const r2 = foldKeysJz(raizSegundaMitad);
          const acorde2 = window.UtilesDeClipMidi.acordeDiatonicoDesde(r2, terceraJz, 10);
          const v2 = window.conducirVoicing(voicingDeJazz(r2, acorde2), voicing, { min: 48, max: 84 });
          if (typeof window.recordarVoicingDePista === 'function') window.recordarVoicingDePista(clip.trackId || "keys", v2, (Number(clip.startBar) || 0) + bar);
          return v2;
        })()
        : null;
      const voicingEn = (paso) => (voicingSegundaMitad && paso >= SPB / 2 ? voicingSegundaMitad : voicing);
      if (celulaDelTeclado) {
        comentarLaBatida(outJz, (bar % 2 === 0) ? celulaDelTeclado.a : celulaDelTeclado.b, off, SPB, voicingEn, !!voicingSegundaMitad, mkJz);
      } else if (subJz === 'bossa') {
        // BOSSA NOVA: el violão toca la RAÍZ GRAVE en los pulsos 1 y 3 + el acorde (3ª+7ª) en
        // contratiempos sincopados (gilbertiano), suave. No el Charleston del jazz.
        const bajoBossa = r - 12;
        outJz.push(mkJz(bajoBossa, off + 0, 4, 56));
        outJz.push(mkJz(voicingSegundaMitad ? foldKeysJz(raizSegundaMitad) - 12 : bajoBossa, off + 8, 4, 52));
        for (const st of [3, 6, 11, 14]) {
          // La rama bossa se había quedado con la 3ª/7ª FIJAS mientras el resto del comping
          // ya iba por grado → el violão chocaba con el piano y con la guitarra (medido).
          // TRES VOCES, NO DOS (2026-11-16, carta de bossa: «acordes extendidos, 4+ clases en ≥70 % de compases», classic-bossa
          // y moderna en el 70 % justo). Con el bajo y solo las dos voces altas, el compás sonaba con TRES clases como mucho:
          // sobre la tónica salía Fa-La-Do (la tríada, sin la 7ª mayor) o Fa-Sol-La. El violão de la bossa toca el bajo y un
          // acorde de tres notas con su séptima: con las tres voces altas del voicing (3ª-5ª-7ª-9ª, conducido) son cuatro.
          for (const p of voicingEn(st).slice(-3)) outJz.push(mkJz(p, off + st, 2, 48 + Math.round(tiradaDelCompas() * 8)));
        }
      } else if (subJz === 'ballad') {
        if (voicingSegundaMitad) {
          for (const p of voicing) outJz.push(mkJz(p, off + 0, SPB / 2 - 1, 54));
          for (const p of voicingSegundaMitad) outJz.push(mkJz(p, off + SPB / 2, SPB / 2 - 2, 50));
        } else {
          for (const p of voicing) outJz.push(mkJz(p, off + 0, SPB - 2, 54));   // voicing largo (respira)
        }
      } else {
        // COMPING POR SUBESTILO (antes 5 de 7 —swing/bebop/cool/modal/blues— compartían el mismo
        // Charleston = "suena a jazz preset"): bebop denso y driving, cool/modal escaso que respira,
        // blues-shuffle con feel de tresillo, swing el Charleston clásico.
        const RITMOS_POR_SUB = {
          bebop: [[0, 3, 6, 10], [3, 6, 10, 13], [0, 6, 11]],       // denso, acento driving
          cool: [[6], [10], [0, 11]],                                // escaso, 1 stab que respira
          modal: [[6], [0, 7], [10]],                                // suspendido, aire
          // BUG CORREGIDO: la clave era 'blues-shuffle' (el NAME de la receta) pero subJz lee el
          // SUBGENRE ('blues') → el comping de tresillo era rama MUERTA (caía al Charleston genérico).
          blues: [[0, 4, 10], [4, 10, 14], [0, 10]],       // feel de tresillo
        };
        const esAireado = subJz === 'cool' || subJz === 'modal';
        const ritmoPool = RITMOS_POR_SUB[subJz] || RITMOS_JZ;       // swing y demás = Charleston clásico
        const ritmoDelPool = ritmoPool[(baseBarJz + bar) % ritmoPool.length];
        // Un ritmo sin golpe en la segunda mitad no diría la dominante de paso: se le añade el del paso 10.
        const ritmo = (voicingSegundaMitad && !ritmoDelPool.some((paso) => paso >= SPB / 2)) ? ritmoDelPool.concat([10]) : ritmoDelPool;
        const velBase = subJz === 'bebop' ? 84 : (esAireado ? 60 : 74);
        for (const st of ritmo) {
          const vel = (st === 0 ? velBase + 6 : velBase) + Math.round(tiradaDelCompas() * 10) - 4;
          // El golpe de la primera mitad no se mete en la segunda cuando ahí suena otro acorde.
          const duracion = Math.min(esAireado ? 6 : 3, (voicingSegundaMitad && st < SPB / 2) ? SPB / 2 - st : 16);
          for (const p of voicingEn(st)) outJz.push(mkJz(p, off + st, duracion, Math.max(34, vel)));  // cool/modal sostienen (respiran)
        }
      }
    }
    midiClip.notes = outJz;
    midiClip.length = genBarsJz * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "JazzComping", role: "rhythm" });
    return true;
  }

  function generarBatidaBossa(midiClip, contexto) {
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const esMenor = /minor|phryg|dor|aeol|harmonic/i.test(String(state.autoComposerScale || 'major'));
    const mk = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    // La célula de DOS compases (síncopa João): compás A empuja, compás B cojea.
    // (los steps son semicorcheas; 0/8 = pulsos 1 y 3)
    const CELULAS = [
      { a: [2, 5, 11, 14], b: [3, 6, 10, 13] },   // la clásica (Chega de Saudade)
      { a: [2, 6, 11, 14], b: [2, 5, 10, 14] },   // variante que respira en el B
      { a: [3, 6, 10, 14], b: [2, 5, 11, 13] },   // espejo (cojea al revés)
    ];
    const celula = CELULAS[seed % CELULAS.length];
    const notas = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const raizBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : chordRootForClip;
      // Pulgar grave (registro bajo de la nylon) y acordes en el medio.
      let pulgar = raizBar;
      while (pulgar > 52) pulgar -= 12;
      while (pulgar < 45) pulgar += 12;
      let raizAcorde = raizBar;
      while (raizAcorde > 62) raizAcorde -= 12;
      while (raizAcorde < 52) raizAcorde += 12;
      // Voicing bossa: 3ª + 5ª + 7ª (la raíz la lleva el pulgar — João no la dobla).
      const dBossa = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizAcorde, esMenor ? 3 : 4, esMenor ? 10 : 11);
      const acorde = window.UtilesDeClipMidi.voicingConducido(trackId, [raizAcorde + dBossa.tercera, raizAcorde + 7, raizAcorde + dBossa.septima], { min: 52, max: 79, barAbs: (Number(clip.startBar) || 0) + bar });
      const off = bar * SPB;
      // Pulgar en 1 y 3: la 5ª alterna con la raíz en el pulso 3 (el vaivén del bajo).
      notas.push(mk(pulgar, off, 3, 96 + (seed + bar) % 6));
      notas.push(mk(((seed + bar) % 2) ? pulgar + 7 : pulgar, off + 8, 3, 90 + (seed + bar * 3) % 6));
      // Acordes sincopados de la célula (compás A o B).
      const pasos = (bar % 2 === 0) ? celula.a : celula.b;
      for (let i = 0; i < pasos.length; i += 1) {
        const paso = pasos[i];
        // Respiración leve: algún acorde cae (~10%), nunca el primero.
        if (i > 0 && tiradaDelCompas() < 0.1) continue;
        const vel = 82 + Math.round(tiradaDelCompas() * 14);   // 66→82: la nylon decae rápido y a velocity media quedaba enterrada (medido −48)
        for (let voz = 0; voz < acorde.length; voz += 1) {
          notas.push(mk(acorde[voz], off + paso, 2, vel + voz));
        }
      }
    }
    if (notas.length < 6) return false;
    midiClip.notes = notas;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'BossaBatida', role: 'rhythm' });
    return true;
  }


  // COMPING DE GUITARRA DE JAZZ (pasada 2026-07-10): guitar_rhythm en jazz caía al
  // patrón genérico (289 notas graves y suaves = MUDA −59, la misma familia que la
  // batida de bossa). Dos idiomas reales, uno por canción según semilla:
  //  - FREDDIE GREEN: cuatro negras secas por compás, shell voicing (3ª+7ª, sin
  //    raíz aguda), acento en 2 y 4 — el latido de big band.
  //  - BOP SINCOPADO: células tipo charleston (anticipos y huecos), voicing de
  //    3 voces — el comping de combo pequeño.
  // El swing lo pone el perfil del género (0.58) al reproducir; aquí rejilla recta.
  function generarCompingJazzGuitarra(midiClip, contexto) {
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const esMenor = /minor|phryg|dor|aeol|harmonic/i.test(String(state.autoComposerScale || 'major'));
    const mk = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    const modoFreddie = (seed % 2) === 0;
    // Células bop de DOS compases (steps rectos; el swing global los desplaza).
    const CELULAS_BOP = [
      { a: [0, 6, 11], b: [4, 10] },      // charleston con respuesta
      { a: [3, 8, 14], b: [0, 6, 11] },   // anticipa el compás siguiente
      { a: [0, 7, 10], b: [3, 8] },       // apoyo-anticipo, B escaso
    ];
    const celula = CELULAS_BOP[seed % CELULAS_BOP.length];
    const notas = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const raizBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : chordRootForClip;
      // Registro medio de la guitarra de jazz (el genérico caía a 148 Hz de centroide).
      let raiz = raizBar;
      while (raiz > 58) raiz -= 12;
      while (raiz < 50) raiz += 12;
      // Calidad del acorde POR GRADO, no por la escala global (07-26): la guitarra
      // construía A mayor7 (C#-E-G#) mientras el piano tocaba Am7 (A-C-G) sobre el mismo
      // bajo — C# contra C, medido al 32% de roce de 2ª menor entre ambos.
      // LA 7ª DE RESPALDO, LA DEL PIANO (2026-10-17, jazz modal: 18 de 94 compases con 7ª mayor y menor a la vez).
      // Con una raíz fuera de la escala madre (el VI7 de una vuelta, Do# en Mi blues) acordeDiatonicoDesde devuelve la
      // calidad que le pide quien llama: el piano pedía 7ª menor (Do#7) y la guitarra, en modo mayor, 7ª mayor
      // (Do#maj7) — Si contra Si# a semitono en el mismo compás. En jazz, el acorde prestado es la dominante
      // secundaria: la guitarra pide lo mismo que el piano. Knob: window.JAZZ_GUITARRA_SEPTIMA_DEL_PIANO = false.
      const septimaDeRespaldo = (esMenor || window.JAZZ_GUITARRA_SEPTIMA_DEL_PIANO !== false) ? 10 : 11;
      const acordeBar = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, esMenor ? 3 : 4, septimaDeRespaldo);
      // Shell conducido: la 3ª de un acorde pasa a ser la 7ª del siguiente sin saltar.
      const shell = window.UtilesDeClipMidi.voicingConducido(trackId, [raiz + acordeBar.tercera, raiz + acordeBar.septima], { min: 48, max: 76, barAbs: (Number(clip.startBar) || 0) + bar });
      const tercera = shell[0];
      const septima = shell[1] !== undefined ? shell[1] : raiz + acordeBar.septima;
      const off = bar * SPB;
      if (modoFreddie) {
        // Cuatro negras: shell 3ª+7ª, seco (2 steps), acento en 2 y 4.
        for (let pulso = 0; pulso < 4; pulso += 1) {
          const acento = (pulso % 2 === 1) ? 8 : 0;
          // 78→62: la eléctrica de jazz (3 capas, normalizada) viene caliente — a 78
          // el comping ATRONABA (−25.7 medido); el acompañante susurra tras el solista.
          const vel = 62 + acento + ((seed + bar + pulso) % 5);
          notas.push(mk(tercera, off + pulso * 4, 2, vel));
          notas.push(mk(septima, off + pulso * 4, 2, vel - 4));
        }
      } else {
        const pasos = (bar % 2 === 0) ? celula.a : celula.b;
        const voicing = window.UtilesDeClipMidi.sinRocesDeSemitono([tercera, septima, raiz + 7]);   // 3 voces: shell + 5ª
        for (let i = 0; i < pasos.length; i += 1) {
          if (i > 0 && tiradaDelCompas() < 0.12) continue;  // respiración: algún golpe cae
          const vel = 68 + Math.round(tiradaDelCompas() * 12);   // 84→68: misma razón que Freddie
          for (let voz = 0; voz < voicing.length; voz += 1) {
            notas.push(mk(voicing[voz], off + pasos[i], 3, vel - voz * 3));
          }
        }
      }
    }
    if (notas.length < 6) return false;
    midiClip.notes = notas;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'JazzCompingGuitar', role: 'rhythm' });
    return true;
  }


  // ACOMPAÑAMIENTO CLÁSICO (oído 2026-07-10 "no parecen canciones de música
  // clásica"): las keys de classical caían al generador genérico. Dos texturas
  // de manual, elegidas por la receta (campo `textura`):
  //  - ALBERTI (cámara/pastoral/minueto): el arpegio 1-5-3-5 en corcheas — el
  //    latido del clasicismo (Mozart K.545). Suave, constante, funcional.
  //  - BLOQUES homofónicos (épico/oscuro/suspense/heroico): tríadas a negras
  //    (o blancas en lo oscuro) con acento en el 1 — el coral orquestal.
  // CONDUCCIÓN DE VOCES (el salto 'Bach', 2026-07-10): cada voz del acorde se mueve
  // al tono más cercano del siguiente acorde (nota común = se mantiene; el resto por
  // grado), en vez de plantar la tríada en posición fundamental cada compás (saltos
  // bruscos). Medido: I-IV-V-I baja de 42 a 12 semitonos de movimiento, con la
  // sensible resolviendo.
  function _vlNotaMasCercana(desde, pitchClass) {
    let delta = (((pitchClass - desde) % 12) + 12) % 12;   // 0..11 hacia arriba
    if (delta > 6) delta -= 12;                            // dirección más corta
    return desde + delta;
  }
  function _vlConducir(voicingPrev, pcs) {
    const perms = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
    let best = voicingPrev, bestCost = Infinity;
    for (const perm of perms) {
      const nuevo = voicingPrev.map((prev, i) => _vlNotaMasCercana(prev, pcs[perm[i]]));
      let cost = 0;
      for (let i = 0; i < nuevo.length; i += 1) cost += Math.abs(nuevo[i] - voicingPrev[i]);
      const ordenado = [...nuevo].sort((a, b) => a - b);
      if (nuevo.some((n, i) => n !== ordenado[i])) cost += 24;   // penaliza cruce de voces
      if (cost < bestCost) { bestCost = cost; best = nuevo; }
    }
    return best;
  }


  function generarAcompClasico(midiClip, contexto) {
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const esMenor = /minor|phryg|dor|aeol|harmonic/i.test(String(state.autoComposerScale || 'major'));
    const receta = (typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null) || {};
    const textura = String(receta.textura || ((seed % 2) ? 'alberti' : 'bloques'));
    const mk = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    const conducir = true;
    let voicingBloques = null;   // se conduce compás a compás (solo textura de bloques)
    const notas = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const raizBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : chordRootForClip;
      let raiz = raizBar;
      while (raiz > 59) raiz -= 12;
      while (raiz < 48) raiz += 12;
      // 3ª DIATÓNICA por acorde del compás (auditoría 07-23): la fija por regex chocaba en bVII/V.
      // QUINTA DIATÓNICA (2026-08-22): `raiz + 7` fijo ponía Si-Re-Fa# en La eólica, donde el
      // acorde sobre Si es disminuido (Si-Re-Fa). En clásica la corrección importa: el lead
      // toca la escala y el acompañamiento le chocaba a semitono (lead×strings 14 % de 2ª
      // menor). acordeDiatonicoDesde ya trae la quinta del grado; solo faltaba usarla.
      const calidadClasica = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, esMenor ? 3 : 4, 10);
      const tercera = raiz + calidadClasica.tercera;
      const quinta = raiz + (Number.isFinite(Number(calidadClasica.quinta)) ? Number(calidadClasica.quinta) : 7);
      const off = bar * SPB;
      if (textura === 'alberti') {
        // 1-5-3-5 en corcheas (steps de 2): ocho notas por compás, mano izquierda.
        const patron = [raiz, quinta, tercera, quinta, raiz, quinta, tercera, quinta];
        for (let i = 0; i < 8; i += 1) {
          const vel = 56 + ((i % 4 === 0) ? 8 : 0) + ((seed + bar + i) % 5);
          notas.push(mk(patron[i], off + i * 2, 2, vel));
        }
      } else {
        // Bloques: tríada a negras; en compases pares alguna blanca (respiración coral).
        const esBlancas = (bar % 4 === 3) || textura === 'bloques-lentos';
        const pasos = esBlancas ? [0, 8] : [0, 4, 8, 12];
        const durada = esBlancas ? 7 : 3;
        // Voicing CONDUCIDO: bar 0 en posición fundamental; después cada voz al
        // tono más cercano del acorde nuevo (notas comunes se mantienen).
        const pcMod = (m) => ((m % 12) + 12) % 12;
        if (!voicingBloques || !conducir) {
          // Sin voicing previo (primer compás del clip): cerca del centro, no en fundamental (MANO_CERCA_DEL_CENTRO).
          voicingBloques = window.ArranqueDeLaMano.inversionCercaDelCentro([raiz, tercera, quinta], 57, 48, 72) || [raiz, tercera, quinta];
        } else {
          voicingBloques = _vlConducir(voicingBloques, [pcMod(raiz), pcMod(tercera), pcMod(quinta)]);
        }
        for (let i = 0; i < pasos.length; i += 1) {
          const vel = 66 + (i === 0 ? 10 : 0) + ((seed + bar * 3 + i) % 5);
          notas.push(mk(voicingBloques[0], off + pasos[i], durada, vel));
          notas.push(mk(voicingBloques[1], off + pasos[i], durada, vel - 4));
          notas.push(mk(voicingBloques[2], off + pasos[i], durada, vel - 2));
        }
      }
    }
    if (notas.length < 6) return false;
    midiClip.notes = notas;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: textura === 'alberti' ? 'AlbertiClasico' : 'BloquesClasicos', role: 'rhythm' });
    return true;
  }

  /**
   * EL COLCHÓN TENIDO (2026-11-16, carta de slow-bossa: «colchón lento de cuerdas con sordina»; strings con notas ≥8 pasos
   * en ≥50 % de compases, y sonaba con 14 %: las escribía JazzMelodyGenerator como pad secundario, una melodía a negras).
   * Por compás, 3ª-5ª-7ª del acorde en el registro de las cuerdas, conducidas desde el compás anterior y SUAVES; si el
   * compás siguiente es el mismo acorde, la nota se sostiene en vez de reatacar (hasta dos compases). Solo para la cara que
   * declara `cuerdasTenidas: true`.
   */
  function generarColchonTenido(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const pasosPorCompas = window.STEPS || 16;
    const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasesAEscribir = window.BucleDeClip.compasesAEscribir(compasesDelClip, chordRootPerBarForClip);
    const esMenor = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || 'minor'));
    const raizDelCompas = (compas) => ((Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[compas])))
      ? Number(chordRootPerBarForClip[compas]) : chordRootForClip);
    const notas = [];
    let anterior = null;
    for (let compas = 0; compas < compasesAEscribir; compas += 1) {
      const raiz = raizDelCompas(compas);
      if (!Number.isFinite(raiz)) continue;
      const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, esMenor ? 3 : 4, 10);
      const quinta = Number.isFinite(acorde.quinta) ? acorde.quinta : 7;
      const tonos = [raiz + acorde.tercera, raiz + quinta, raiz + acorde.septima];
      const voces = typeof window.conducirVoicing === 'function' ? window.conducirVoicing(tonos, anterior, { min: 60, max: 79 }) : tonos;
      anterior = voces;
      // Mismo acorde en el compás que sigue (y dentro del clip): se sostiene, hasta dos compases.
      const sigueIgual = compas + 1 < compasesAEscribir && raizDelCompas(compas + 1) === raiz && (compas % 2) === 0;
      const duracion = (sigueIgual ? 2 : 1) * pasosPorCompas - 1;
      voces.forEach((altura, indice) => {
        const velocidad = 46 - indice * 3;
        notas.push(typeof createMidiNote === 'function' ? createMidiNote(altura, compas * pasosPorCompas, duracion, velocidad)
          : { pitch: altura, startStep: compas * pasosPorCompas, durationSteps: duracion, velocity: velocidad, selected: false });
      });
      if (sigueIgual) compas += 1;
    }
    if (!notas.length) return false;
    // LO QUE NO VA A SONAR NO SE ESCRIBE, TAMPOCO EL COLCHÓN TENIDO (2026-12-28, lector `silencio-pegado`, slow-bossa y
    // salsa-romantica: la cuerda se escribía en todos los compases y la estructura la calla en la intro y el outro,
    // 6-8 compases a fader 0 por canción). Misma pregunta que el pad de banda y la segunda voz
    // (SectionOrchestration.quitarNotasCalladas); en el verso ya no calla (laCuerdaTenidaDeLaCaraSuenaEnElVerso).
    if (window.SectionOrchestration?.quitarNotasCalladas && window.SectionOrchestration.quitarNotasCalladas(notas, String(state.autoComposerGenre || '').toLowerCase(),
      String(clip.trackId || '').toLowerCase(), Math.max(0, Math.round(Number(clip.startBar) || 0)), compasesAEscribir, pasosPorCompas) === 0) {
      midiClip.notes = [];
      midiClip.length = compasesAEscribir * pasosPorCompas;
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: 'ColchonTenido', role: 'calla-por-seccion' });
      return true;
    }
    midiClip.notes = notas;
    midiClip.length = compasesAEscribir * pasosPorCompas;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'ColchonTenido', role: 'pad' });
    return true;
  }

  window.CompingDeClip = {
    generarColchonTenido,
    generarMontuno,
    generarCompingJazz,
    generarBatidaBossa,
    generarCompingJazzGuitarra,
    generarAcompClasico,
  };
})();
