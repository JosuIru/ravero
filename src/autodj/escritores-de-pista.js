/**
 * LOS ESCRITORES DE PISTA — el idioma de una pista concreta en un género concreto (2026-11-18)
 * ============================================================================
 * Diez escritores que el enrutador de clips (refresh-managed-clip-midi.js) pregunta uno a uno antes de sus rutas
 * genéricas: el órgano de rock que sostiene el acorde, el sub de techno en los contratiempos, la segunda guitarra que
 * dobla el riff, los bordones (modal del maqam, nativo americano), la cama tenida del género, las burbujas de órgano y
 * de teclas del reggae, el piano a dos manos de la banda y la voz de techno por cara. Cada uno devuelve true si
 * escribió el clip. Su historia y su porqué van en el comentario de cada función.
 *
 * POR QUÉ ASÍ. Salieron del enrutador porque el archivo estaba a diez líneas de su tope de tamaño. Sus cuerpos están
 * MOVIDOS TAL CUAL, sin tocar una línea: en vez de reescribir cada llamada a un ayudante del enrutador como
 * `window.UtilesDeClipMidi.x` —el reemplazo donde se colaron los fallos de los troceos de septiembre: guardas `typeof`
 * sin portar, prefijos dobles—, este módulo RECIBE esos ayudantes. El enrutador llama una vez a `conectar({ … })` y se
 * queda con las diez funciones por su nombre de siempre. (El clang de industrial se quedó allí: con él este archivo
 * nacía por encima del tope de un archivo nuevo.)
 *
 * Namespace único: window.EscritoresDePista = { conectar }. Se carga ANTES que el enrutador.
 */
(function () {
  'use strict';

  // Los ayudantes del enrutador que estos escritores llaman. Los pone `conectar`, una vez, al cargarse el enrutador.
  let
    acordeDiatonicoDesde, bancoEfectivoDePista, escalaTieneTerceraMenor, escribirReposoIntencional,
    generarAcordeDeTechnoConCola, generarArpTrance, semillaMusicalDelClip, sinRocesDeSemitono, stableClipVariantSeed,
    voicingConducido;

  function bubbleDeKeysSinPistaDeOrgano(midiClip, { trackLower, instrumentoDeKeysBubble, hayPistaDeBubble, chordRootForClip, clip, chordRootPerBarForClip, traceComposition }) {
    if ((/^(ska|reggae|raggamuffin)$/.test(String(state.autoComposerGenre || "").toLowerCase()))
        && trackLower === "keys" && /organ|hammond/.test(instrumentoDeKeysBubble)
        && !hayPistaDeBubble
        && Number.isFinite(chordRootForClip)) {
      const pasosPorCompasBub = window.STEPS || 16;
      const barsBub = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      const barBaseBub = Math.round(Number(clip.startBar) || 0);
      const notasBubble = [];
      for (let barB = 0; barB < barsBub; barB += 1) {
        const raizBarB = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[barB])))
          ? Number(chordRootPerBarForClip[barB]) : chordRootForClip;
        // registro del bubble: mano derecha media (57..68), la raíz plegada ahí
        let raizBub = Math.round(raizBarB);
        while (raizBub > 68) raizBub -= 12;
        while (raizBub < 57) raizBub += 12;
        const acordeBub = acordeDiatonicoDesde(raizBub, null, null);
        const vozBaja = [raizBub + acordeBub.tercera, raizBub + acordeBub.quinta];
        const vozAlta = [raizBub + acordeBub.quinta, raizBub + 12];
        const finDeFraseBub = ((barBaseBub + barB) % 4) === 3;
        for (const pasoBub of [2, 6, 10, 14]) {
          const manoAlta = pasoBub === 6 || pasoBub === 14;
          const velBub = manoAlta ? 64 : 76;
          for (const pB of (manoAlta ? vozAlta : vozBaja)) {
            notasBubble.push(createMidiNote(pB, barB * pasosPorCompasBub + pasoBub, 1, velBub));
          }
        }
        if (finDeFraseBub) {
          // doble-chop de remate: el "chu-chuk" que empuja a la frase siguiente
          for (const pB of vozBaja) {
            notasBubble.push(createMidiNote(pB, barB * pasosPorCompasBub + 15, 1, 84));
          }
        }
      }
      midiClip.notes = notasBubble;
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BubbleOrgan", role: "bubble" });
      return true;
    }
    return false;
  }

  // PIANO A DOS MANOS (piano-two-hands.js, 2026-08-22): en rock/pop/soul/country/blues, si
  // `keys` suena con un piano (acústico, rhodes, fm), mano izquierda de suelo y derecha con
  // patrón propio y voicing conducido. Antes que el comping de jazz: el blues con piano va
  // al boogie, no al Charleston. Un clavinet u órgano no entran (no tienen dos manos así).
  // (pop no tiene pista `keys`: su piano es `chords` cuando el banco es un piano.)
  // LO QUE NO VA A SONAR NO SE ESCRIBE, TAMPOCO EL PIANO A DOS MANOS (2026-12-28, lector `silencio-pegado`, censo de 6
  // canciones: hardrock.keys 3/6 —himno-estadio y shuffle-duro—, 19-20 compases por canción escritos a fader 0: el primer
  // verso, la intro y el outro). El silencio es del ARREGLO: la estructura de hardrock deja el teclado fuera del primer
  // verso a propósito («entrada progresiva: primer verso sin keys, segundo con él») y la orquestación pone el canal a
  // cero. El Hammond de esas mismas pistas ya se lo preguntaba a quien pone el fader (hammondDeRockSostieneElAcorde); el
  // piano, que escribe cuando el banco de la cara es un piano (CP80, acústico), no. Misma pregunta y misma salida: si
  // calla el clip entero se entrega en reposo (devolver false dejaría que la ruta genérica le escribiera notas igual).
  function elPianoCallaPorSeccion(midiClip, notasDelPiano, { genero, trackLower, clip, compases, pasosPorCompas, traceComposition }) {
    if (!notasDelPiano || !notasDelPiano.length || typeof window.SectionOrchestration?.quitarNotasCalladas !== 'function') return false;
    if (window.SectionOrchestration.quitarNotasCalladas(notasDelPiano, genero, trackLower, clip.startBar, compases, pasosPorCompas) !== 0) return false;
    escribirReposoIntencional(midiClip);
    traceComposition({ generator: 'PianoDosManos', role: 'calla-por-seccion' });
    return true;
  }

  function pianoADosManosDeBanda(midiClip, { elPianoSoleaEsteCompas, trackLower, chordRootForClip, trackId, clip, chordRootPerBarForClip, _jzGenre, traceComposition }) {
    if (window.PIANO_DOS_MANOS !== false && !elPianoSoleaEsteCompas
        && (trackLower === 'keys' || trackLower === 'chords') && Number.isFinite(chordRootForClip)
        && typeof window.generarPianoDosManos === 'function'
        && !(trackLower === 'keys' && tecladoTendidoEn(_jzGenre, Math.max(0, Math.round(Number(clip.startBar) || 0))))) {   // arena: lo tiende hammondDeRockSostieneElAcorde
      const bancoKeys = String((typeof bancoEfectivoDePista === 'function' && bancoEfectivoDePista(trackId)) || '').toLowerCase();
      // EL PIANO ESCRIBE EL CLIP ENTERO (2026-11-05, F2 tanda 8): con el tope de 8, el relleno copiaba la primera mitad
      // en la segunda y los acordes de la progresión de después sonaban con la calidad de los de antes (gospel
      // balada-hammond: Do menor sobre el I mixolidio, La mayor sobre el vi; FuerteEsAcorde movía ~1.000 notas).
      const compasesKeys = Math.max(1, Math.min(64, Math.round(Number(clip.durationBars) || 1)));
      const raicesKeys = Array.from({ length: compasesKeys }, (_, b) => (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b])))
        ? Number(chordRootPerBarForClip[b]) : Number(chordRootForClip));
      const notasDosManos = window.generarPianoDosManos({
        genero: _jzGenre,
        seccion: (typeof getArrangementForStep === 'function' && getArrangementForStep(state.playbackStepCounter)?.name) || state.autoComposerBandSection || 'verse',
        bancoId: bancoKeys,
        raizPorCompas: raicesKeys,
        compases: compasesKeys,
        stepsPerBar: window.STEPS || 16,
        seed: semillaMusicalDelClip(clip),
        barAbs: Number(clip.startBar) || 0,
        trackId,
        golpesMaximos: window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99,   // F3: escribe dentro del tope de su papel
        // La calidad la dice la progresión cuando la fuerza (dominantes secundarias de banda), como en el comping.
        acordeDesde: (r) => {
          const forzada = typeof window.calidadForzadaDeAcorde === 'function' ? window.calidadForzadaDeAcorde(r) : null;
          if (forzada === 'dom7') return { tercera: 4, quinta: 7, septima: 10 };
          if (forzada === 'maj7') return { tercera: 4, quinta: 7, septima: 11 };
          if (forzada === 'min7') return { tercera: 3, quinta: 7, septima: 10 };
          return acordeDiatonicoDesde(r, escalaTieneTerceraMenor(state.autoComposerScale) ? 3 : 4, 10);
        },
        voicing: voicingConducido,
        crearNota: (p, st, d, v) => (typeof createMidiNote === 'function' ? createMidiNote(Math.max(36, Math.min(88, p)), st, d, Math.max(1, Math.min(127, v))) : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false }),
      });
      // EL PIANO TAMPOCO ROZA EL RIFF (2026-12-17, censo: grunge himno-sucio, ROCE-TENIDO en 12 de 62 compases —la mano
      // derecha sostiene el Re de Sol menor mientras el riff pasa al power chord de Mib—). El Hammond ya le preguntaba al
      // riff (sinRozarElRiff); el piano a dos manos, no. Aquí nota a nota y solo contra lo que el riff toca mientras la
      // nota suena: perder una voz del acorde es más barato que un semitono tenido contra la guitarra.
      const riffDeBanda = window.RiffDeBajoDeCancion;
      const pasosDelCompas = window.STEPS || 16;
      const sinRozarElRiff = notasDosManos && riffDeBanda && typeof riffDeBanda.sinRozarElRiff === 'function'
        ? notasDosManos.filter((notaDelPiano) => {
          const compasDeLaNota = Math.max(0, Math.min(compasesKeys - 1, Math.floor(Number(notaDelPiano.startStep) / pasosDelCompas)));
          const pasoEnElCompas = Number(notaDelPiano.startStep) - compasDeLaNota * pasosDelCompas;
          const tramo = { desde: pasoEnElCompas, hasta: pasoEnElCompas + (Number(notaDelPiano.durationSteps) || 1) };
          return riffDeBanda.sinRozarElRiff([notaDelPiano.pitch], (Number(clip.startBar) || 0) + compasDeLaNota, raicesKeys[compasDeLaNota], tramo).length > 0;
        })
        : notasDosManos;
      if (sinRozarElRiff && sinRozarElRiff.length >= 4) notasDosManos.splice(0, notasDosManos.length, ...sinRozarElRiff);
      if (elPianoCallaPorSeccion(midiClip, notasDosManos, { genero: _jzGenre, trackLower, clip, compases: compasesKeys, pasosPorCompas: pasosDelCompas, traceComposition })) return true;
      if (notasDosManos && notasDosManos.length >= 4) {
        midiClip.notes = notasDosManos;
        midiClip.length = compasesKeys * (window.STEPS || 16);
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: 'PianoDosManos', role: 'keys' });
        return true;
      }
    }
    return false;
  }

  function bubbleDelOrganoDeReggae(midiClip, { _arpGenre, trackLower, chordRootForClip, clip, trackId, chordRootPerBarForClip, traceComposition }) {
    if ((/^(reggae|ska)$/.test(_arpGenre))
        && trackLower === 'organ' && Number.isFinite(chordRootForClip)) {
      const faseBubble = String(state.autoComposerMacroPhase || '').toLowerCase();
      // LA INTRO SOLO CALLA EN DUB (2026-09-11, el usuario: "las intros parece que están ensayando más que tocando
      // reggae"). El hueco de la intro es idioma del DUB; en roots, one-drop, steppers o lovers la banda arranca con
      // el riddim entero, y sin bubble la intro se quedaba en batería, bajo y skank. Break y outro siguen callando.
      const subBubble = String((state.autoComposerSongRecipe && state.autoComposerSongRecipe.subgenre) || '').toLowerCase();
      const calla = /break|outro/.test(faseBubble) || (/intro/.test(faseBubble) && subBubble === 'dub');
      if (calla) { midiClip.notes = []; midiClip.modifiedAt = Date.now(); return true; }
      const SPBb = window.STEPS || 16;
      const barsBubble = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
      const semillaBubble = stableClipVariantSeed(clip, trackId);
      const esMenorBubble = escalaTieneTerceraMenor(state.autoComposerScale);
      const raizDeCompas = (bar) => {
        const porBar = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
          ? Number(chordRootPerBarForClip[bar % chordRootPerBarForClip.length]) : NaN;
        let r = Number.isFinite(porBar) ? porBar : Number(chordRootForClip);
        while (r > 68) r -= 12;
        while (r < 57) r += 12;
        return r;
      };
      const notasBubble = [];
      for (let bar = 0; bar < barsBubble; bar += 1) {
        const raizB = raizDeCompas(bar);
        const acordeB = acordeDiatonicoDesde(raizB, esMenorBubble ? 3 : 4, esMenorBubble ? 10 : 11);
        const tonosB = [raizB, raizB + acordeB.tercera, raizB + (acordeB.quinta ?? 7)];
        // EL PAPEL DE LA CANCIÓN (2026-12-07, manos-del-skank.js): en reggae el órgano no dobla a la guitarra; la burbuja
        // lleva una semicorchea suave antes del golpe.
        const golpesDelPapel = (_arpGenre === 'reggae' && window.GuitarrasDeClip?.manosDelSkank?.golpesDelOrgano?.())
          || [2, 6, 10, 14].map((paso) => ({ paso, suave: false }));
        for (const { paso: off, suave } of golpesDelPapel) {
          // burbujeo: no todas las corcheas todas las veces — ~1 de cada 5 descansa,
          // determinista por (compás, paso), y la voz del acorde rota por paso.
          if (((semillaBubble + bar * 7 + off) % 10) === 3) continue;
          const velB = (suave ? 36 : 52) + ((semillaBubble + bar * 3 + off) % 12);
          // EL ÓRGANO DE SKA NO BURBUJEA (2026-12-12, lector escritor-comun): tocaba la burbuja de reggae —una voz del
          // acorde por contratiempo, rotando— y las dos compartían figura (38 % de las células de reggae). En ska el
          // órgano va con la guitarra: el ACORDE entero, corto, en cada contratiempo.
          const vocesB = _arpGenre === 'ska' ? tonosB : [tonosB[(bar + (off >> 2)) % 3]];
          for (const vozB of vocesB) {
            notasBubble.push(typeof createMidiNote === 'function'
              ? createMidiNote(vozB, bar * SPBb + off, 1, velB)
              : { pitch: vozB, startStep: bar * SPBb + off, durationSteps: 1, velocity: velB, selected: false });
          }
        }
      }
      if (notasBubble.length) {
        midiClip.notes = notasBubble;
        // La burbuja son más de cinco ataques por compás y es la figura: el tope del acompañamiento le quitaba justo
        // las semicorcheas suaves y la dejaba coja (medido 12-07: [2 5 6 10 14] en vez de la burbuja entera).
        midiClip.__figuraQueNoSeRalea = notasBubble.length > 5 * barsBubble;
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: 'BubbleOrgan', role: 'organ' });
        return true;
      }
    }
    return false;
  }

  function camaTenidaDelGenero(midiClip, { esCamaDeGenero, chordRootForClip, clip, chordRootPerBarForClip, esCamaDeSynthwave, _arpGenre, trackLower, traceComposition }) {
    if (esCamaDeGenero
       
        && Number.isFinite(chordRootForClip)) {
      const SPB_CAMA = window.STEPS || 16;
      const compasesCama = Math.max(1, Math.min(8, Math.round(Number(clip && clip.durationBars) || 1)));
      const notasCama = [];
      for (let compas = 0; compas < compasesCama; compas += 1) {
        const raizBarra = (Array.isArray(chordRootPerBarForClip)
          && Number.isFinite(Number(chordRootPerBarForClip[compas])))
          ? Number(chordRootPerBarForClip[compas]) : chordRootForClip;
        let raizCama = Math.round(raizBarra);
        const techoCama = esCamaDeSynthwave ? 60 : 48;
        while (raizCama > techoCama) raizCama -= 12;
        while (raizCama < techoCama - 12) raizCama += 12;
        // LA CAMA DE TECHNO ES DE LA CARA (2026-10-05): la tabla y su porqué viven en techno-por-cara.js.
        const formaDeLaCama = (_arpGenre === 'techno' && trackLower === 'texture' && window.TechnoPorCara)
          ? window.TechnoPorCara.formaDeLaCama((state.autoComposerSongRecipe || {}).subgenre) : null;
        if (formaDeLaCama) {
          const compasAbsoluto = Math.max(0, Math.round(Number(clip && clip.startBar) || 0)) + compas;
          // En las de dos compases, el segundo no vuelve a atacar: la nota del primero sigue sonando.
          if (formaDeLaCama.cadaDos && compasAbsoluto % 2 === 1 && compas > 0) continue;
          const duracionCama = formaDeLaCama.cadaDos && compasAbsoluto % 2 === 0 && compas + 1 < compasesCama
            ? SPB_CAMA * 2 : formaDeLaCama.duracion;
          for (const ataque of formaDeLaCama.ataques) {
            for (const intervalo of formaDeLaCama.intervalos) {
              const alturaCama = raizCama + intervalo;
              const fuerzaCama = intervalo === 0 ? 30 : 24;   // lo que se apila sobre la raíz, por detrás
              notasCama.push(typeof createMidiNote === 'function'
                ? createMidiNote(alturaCama, compas * SPB_CAMA + ataque, duracionCama, fuerzaCama)
                : { pitch: alturaCama, startStep: compas * SPB_CAMA + ataque, durationSteps: duracionCama, velocity: fuerzaCama, selected: false });
            }
          }
          continue;
        }
        notasCama.push(typeof createMidiNote === 'function'
          ? createMidiNote(raizCama, compas * SPB_CAMA, SPB_CAMA, 30)
          : { pitch: raizCama, startStep: compas * SPB_CAMA, durationSteps: SPB_CAMA, velocity: 30, selected: false });
      }
      if (notasCama.length) {
        midiClip.notes = notasCama;
        midiClip.length = compasesCama * SPB_CAMA;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: 'TechnoCama', role: 'textura' });
        return true;
      }
    }
    return false;
  }

  // Las DOS capas del bajo comparten esta figura: `bass_synth` la toca en el sub y
  // `bass_mid` una octava arriba con timbre de armónicos. No son dos voces distintas —
  // es el MISMO bajo apilado, que es como se construye en un disco. Si tocaran figuras
  // distintas sonarían a dos bajistas peleando, que es justo lo contrario del cuerpo.
  // El sub en los contratiempos vale para techno y MINIMAL: son el mismo idioma de club
  // (kick en 0-4-8-12, bajo rellenando 2-6-10-14) y minimal es techno llevado a la
  // escasez. NO se extiende a los duros —gabber, hardcore, hardtechno— porque allí el
  // bajo va pegado al kick distorsionado y este patrón les cambiaría el género.
  function subDeTechnoEnLosContratiempos(midiClip, { _arpGenre, trackLower, chordRootForClip, clip, chordRootPerBarForClip, traceComposition }) {
    if (/^(techno|minimal)$/.test(_arpGenre) && /^(bass_synth|bass_mid)$/.test(trackLower)
       
        && Number.isFinite(chordRootForClip)) {
      const esCapaDeMedios = trackLower === 'bass_mid';
      const SPB_SUB = window.STEPS || 16;
      const compasesSub = Math.max(1, Math.min(8, Math.round(Number(clip && clip.durationBars) || 1)));
      const compasBaseSub = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
      const notasSub = [];
      for (let compas = 0; compas < compasesSub; compas += 1) {
        const raizDelAcorde = (Array.isArray(chordRootPerBarForClip)
          && Number.isFinite(Number(chordRootPerBarForClip[compas])))
          ? Number(chordRootPerBarForClip[compas]) : chordRootForClip;
        // La canción que se parte en dos (cancion-partida.js): en la segunda parte el bajo se mueve bajo la misma frase.
        const raizCompas = window.CancionPartida ? window.CancionPartida.raizDelBajo(compasBaseSub + compas, raizDelAcorde) : raizDelAcorde;
        // Registro de SUB: por debajo del stab y del pad, donde solo está el bombo.
        let raizSub = Math.round(raizCompas);
        while (raizSub > 40) raizSub -= 12;
        while (raizSub < 28) raizSub += 12;
        const cierraFrase = ((compasBaseSub + compas) % 4) === 3;
        // EL BAJO CUENTA LA CANCIÓN (2026-09-16 noche, "techno soso que da ganas de dormir"; la ficha:
        // bajo con repetición 0,96 y 1,8 capas de diferencia entre fases). El mismo contratiempo de la
        // intro al pico no construye nada. Por fase: groove = contratiempo (la referencia); build =
        // se le suman semicorcheas de empuje en la segunda mitad de la frase; pico = bajo RODANTE
        // (tres semicorcheas por tiempo, el bombo solo en la cabeza: el motor del techno de sala de
        // hoy); break = sin bombo, el sub se queda en una nota larga y la capa de medios calla.
        const faseDelBajo = ((_arpGenre === 'techno')
          && typeof window.getAutoComposerPhaseAtBar === 'function')
          ? String((window.getAutoComposerPhaseAtBar(compasBaseSub + compas) || {}).key || '') : '';
        if (faseDelBajo === 'break') {
          if (!esCapaDeMedios) {
            notasSub.push(typeof createMidiNote === 'function'
              ? createMidiNote(raizSub, compas * SPB_SUB, SPB_SUB, 78)
              : { pitch: raizSub, startStep: compas * SPB_SUB, durationSteps: SPB_SUB, velocity: 78, selected: false });
          }
          continue;
        }
        // LA FIGURA DEL BAJO ES DE LA CARA (2026-10-05): la tabla y su porqué viven en techno-por-cara.js.
        const RODANTE = (window.TechnoPorCara && window.TechnoPorCara.RODANTE) || [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15];
        const figuraTrasElCorte = window.CancionPartida ? window.CancionPartida.figuraDelBajo(compasBaseSub + compas) : null;
        const figuraDeLaCara = figuraTrasElCorte || ((_arpGenre === 'techno' && window.TechnoPorCara)
          ? window.TechnoPorCara.figuraDelBajo((state.autoComposerSongRecipe || {}).subgenre) : null);
        const tramoDelBajo = (faseDelBajo === 'peak' || faseDelBajo === 'drop') ? 'pico'
          : (faseDelBajo === 'build' && ((compasBaseSub + compas) % 4) >= 2) ? 'build' : 'groove';
        let pasosDelCompas = [2, 6, 10, 14];
        if (figuraDeLaCara) {
          pasosDelCompas = figuraDeLaCara[tramoDelBajo];
        } else if (tramoDelBajo === 'pico') {
          pasosDelCompas = RODANTE;
        } else if (tramoDelBajo === 'build') {
          pasosDelCompas = [2, 3, 6, 7, 10, 11, 14, 15];
        }
        // El groove y el build, tocados por ESTA canción (riff-de-bajo-de-cancion.js, pasosDeLaCancion); el pico rodante es el idioma.
        if (tramoDelBajo !== 'pico' && !figuraTrasElCorte && window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.pasosDeLaCancion === 'function') {
          pasosDelCompas = window.RiffDeBajoDeCancion.pasosDeLaCancion(_arpGenre, pasosDelCompas, compasBaseSub + compas);
        }
        let golpeDelCompas = 0;
        for (const paso of pasosDelCompas) {
          // Relleno = los golpes de más de una figura densa; en una figura de 1-4 golpes todos son cabeza.
          const esRelleno = pasosDelCompas.length > 4 && paso % 4 !== 2;
          // Único movimiento permitido: la quinta en el último contratiempo de la frase.
          // El cierre de frase: gesto de la canción (techno-por-cara.js) en el ÚLTIMO golpe real de la figura.
          const cierreDelBajo = (_arpGenre === 'techno' && window.TechnoPorCara)
            ? window.TechnoPorCara.cierreDelBajo((state.autoComposerSongRecipe || {}).subgenre, state.autoComposerSongCounter) : 7;
          const esQuintaDeCierre = cierraFrase && cierreDelBajo !== null && paso === pasosDelCompas[pasosDelCompas.length - 1];
          const raizSiguienteDelBajo = Number.isFinite(Number(chordRootPerBarForClip && chordRootPerBarForClip[compas + 1])) ? Number(chordRootPerBarForClip[compas + 1]) : raizCompas;
          const intervaloDeCierre = cierreDelBajo === 'aprox' ? ((((raizSiguienteDelBajo - 1 - raizSub) % 12) + 12) % 12) : (cierreDelBajo ?? 7);
          const movimientoDeLaCara = (figuraDeLaCara && Array.isArray(figuraDeLaCara.movimiento))
            ? figuraDeLaCara.movimiento[golpeDelCompas % figuraDeLaCara.movimiento.length] : 0;
          golpeDelCompas += 1;
          // La capa de medios va una OCTAVA arriba y algo más suave: acompaña al sub y le
          // da presencia en altavoces pequeños, no compite con él por el fundamental.
          const altura = (esQuintaDeCierre ? raizSub + intervaloDeCierre : raizSub + movimientoDeLaCara) + (esCapaDeMedios ? 12 : 0);
          const velBase = figuraTrasElCorte ? figuraTrasElCorte.velocidad : (esQuintaDeCierre ? 96 : 104);
          // RESPIRACIÓN DEL SECUENCIADOR (2026-08-25, detector `interpretacion-mecanica`:
          // 2 velocities y UNA sola duración en 136 notas). Un bajo de club no es plano ni
          // cuando es una máquina: el secuenciador acentúa unos contratiempos sobre otros
          // y el gate del sinte no dura exactamente igual en todos. Aquí NO se toca el
          // groove (las posiciones 2-6-10-14 son el idioma) ni se sube el nivel: solo se
          // ALIGERAN algunos golpes y se acorta el gate en otros — determinista por
          // (compás absoluto, paso) y COMPARTIDO por las dos capas (semilla sin trackId:
          // sub y mid son el mismo bajo apilado; si respirasen distinto sonarían a dos
          // bajistas).
          const ACENTO_POR_PASO = { 2: 1.0, 6: 0.93, 10: 0.97, 14: 0.90 };
          // Los rellenos (rodante/empuje) van por debajo del contratiempo: se oye el motor, no un bajo más fuerte.
          let velocidadHumana = esRelleno ? velBase * 0.7 : velBase;
          let duracionSub = 2;
          const semillaRespira = ((compasBaseSub + compas) * 31 + paso * 7) % 11;   // 0..10, sin azar
            velocidadHumana = velBase * (ACENTO_POR_PASO[paso] || 1) * (1 - (semillaRespira % 4) * 0.012);
            // El gate: uno de cada ~3 golpes sale más corto (staccato de secuenciador).
            // NUNCA más largo de 2: alargar invadiría el golpe siguiente / el compás.
            duracionSub = (semillaRespira % 3 === 0) ? 1 : 2;
          if (pasosDelCompas.length > 4) duracionSub = 1;
          const duracionDeLaCara = figuraDeLaCara && figuraDeLaCara.duracion ? figuraDeLaCara.duracion[tramoDelBajo] : null;
          if (duracionDeLaCara) duracionSub = duracionDeLaCara;
          // EL BAJO ENGRANA CON EL PROCESO (proceso-de-techno.js, solo techno, build y peak).
          const engranaje = (_arpGenre === 'techno' && window.ProcesoDeTechno)
            ? window.ProcesoDeTechno.anclaCercaDe(compasBaseSub + compas, paso) : null;
          if (engranaje !== null) velocidadHumana *= engranaje ? 1.1 : 0.86;
          const velocidad = Math.max(28, Math.min(120, Math.round(
            esCapaDeMedios ? velocidadHumana * (figuraTrasElCorte ? figuraTrasElCorte.medios : 0.72) : velocidadHumana)));
          notasSub.push(typeof createMidiNote === 'function'
            ? createMidiNote(altura, compas * SPB_SUB + paso, duracionSub, velocidad)
            : { pitch: altura, startStep: compas * SPB_SUB + paso, durationSteps: duracionSub, velocity: velocidad, selected: false });
        }
      }
      // El motivo de la canción (motivo-de-bajo.js) lo canta el bajo medio y el sub se queda en la raíz: así se mueve lo que
      // se oye sin embarrar el grave. Donde no hay bajo medio, se mueve el sub.
      if (window.MotivoDeBajo && notasSub.length) {
        const cantaEstaCapa = esCapaDeMedios || window.MotivoDeBajo.elSubSeMueve(_arpGenre);
        window.MotivoDeBajo[cantaEstaCapa ? 'aplicar' : 'aquietarElSub'](notasSub, {
          genero: _arpGenre, compasBase: compasBaseSub, raices: chordRootPerBarForClip, raiz: chordRootForClip, pasosPorCompas: SPB_SUB,
        });
      }
      if (notasSub.length) {
        midiClip.notes = notasSub;
        midiClip.length = compasesSub * SPB_SUB;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: esCapaDeMedios ? 'TechnoSubOffbeat:mid' : 'TechnoSubOffbeat:sub', role: 'bass' });
        return true;
      }
    }
    return false;
  }

  // EL HAMMOND DE LA BANDA SOSTIENE, NO IMPROVISA (2026-08-28, medido tras declarar
  // `keys` en la banda dura: el órgano pasó a chocar con TODO — guitar_rhythm × keys
  // 9,0 % de 2ª menor, instrument × keys 6,2 %, y el compás 50 con Do contra Do#).
  // Al declararle timbre lo hice audible, pero seguía sacando notas de una fuente
  // armónica propia: un Hammond de rock no toca una línea paralela al riff, sostiene
  // el ACORDE del compás por debajo. Aquí lo escribe desde la misma raíz por compás
  // que usa la banda (chordRootPerBar) y con la calidad diatónica del grado — la
  // misma función que ya afina el chank de funk —, así que por construcción no puede
  // chocar: toca el acorde que la banda está tocando.
  // Registro: el atril de banda dura le da [50,64] y se respeta plegando ahí.
  // CÓMO TOCA EL ORGANISTA ESTA CANCIÓN (2026-11-19, detector de fórmulas: el Hammond de rock puntuaba igual en las
  // cuatro caras —x.....x......... en el groove—). La dosis no cambia (compases alternos, el color va y viene); cambia
  // dónde cae. Cada canción saca una carta por su número (paso 3: cuatro canciones seguidas, cuatro cartas):
  //   puntua    la de siempre: entra con el acorde y lo repica corto en la «y» del 2; uno de cada dos golpes se adelanta
  //             a la «y» del 4 del compás mudo anterior, empujando a la banda (lector `fraseo`, 09-23).
  //   sostiene  el acorde tendido el compás entero, el colchón de órgano debajo del riff.
  //   backbeat  el acorde corto en el 2 y en el 4, con la caja.
  //   empuja    siempre adelantado a la «y» del 4 anterior y tenido hasta mitad del compás.
  const CARTAS_DEL_HAMMOND = ['puntua', 'sostiene', 'backbeat', 'empuja'];
  function cartaDelHammondDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return CARTAS_DEL_HAMMOND[(cancion * 3) % CARTAS_DEL_HAMMOND.length];
  }
  function golpesDelHammond(carta, compas, inicio, PASOS) {
    if (compas % 2 !== 0) return [];
    if (carta === 'sostiene') return [{ paso: inicio, dur: PASOS - 1, vel: 54 }];
    if (carta === 'backbeat') return [{ paso: inicio + PASOS / 4, dur: 2, vel: 60 }, { paso: inicio + (3 * PASOS) / 4, dur: 2, vel: 60 }];
    if (carta === 'empuja') return [{ paso: Math.max(0, inicio - 2), dur: PASOS / 2 + 1, vel: 62 }];
    const seAdelanta = compas > 0 && (compas % 4 === 2);
    const entrada = { paso: seAdelanta ? inicio - 2 : inicio, dur: Math.max(2, PASOS / 2 - 1) + (seAdelanta ? 2 : 0), vel: seAdelanta ? 62 : 58 };
    return seAdelanta ? [entrada] : [entrada, { paso: inicio + 6, dur: 2, vel: 46 }];
  }

  // EL TECLADO DE ESTADIO (2026-12-26, juez de caras: rock arena, «teclado de acordes sostenidos bajo guitarra crunch, ≥60 %
  // del estribillo con notas de 8-16 pasos»; medido 50 %). La dosis de compases alternos es del Hammond de rock, que puntúa; en
  // el himno de estadio el CP80 se queda debajo del estribillo entero, un acorde por compás. El verso sigue puntuando: el
  // estribillo se abre también por ahí. Lo declara la receta (`tecladoTendidoEnElEstribillo`); las demás caras, como estaban.
  function tecladoTendidoEn(genero, compasAbsoluto) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    // …Y EL TECLADO QUE ES ATMÓSFERA (2026-12-26, juez en dos canciones: black metal, carta «teclado atmosférico sostenido,
    // ≥16 pasos en ≥50 %»; medido 6 y 19 %). `tecladoSostenido` ya lo leía el acompañamiento acoplado, pero en metal las teclas
    // las escribe este Hammond, que puntuaba en compases alternos: el muro helado se quedaba en golpes sueltos.
    if (receta && receta.tecladoSostenido === true) return true;
    if (!receta || receta.tecladoTendidoEnElEstribillo !== true) return false;
    const banda = window.BandComposer || window._autoDjBandComposer;
    const seccion = banda && typeof banda.getCurrentSection === 'function' ? banda.getCurrentSection(genero, compasAbsoluto) : null;
    return /chorus|estribillo/i.test(String((seccion && (seccion.section || seccion.name)) || ''));
  }

  function hammondDeRockSostieneElAcorde(midiClip, { trackLower, _arpGenre, chordRootForClip, clip, chordRootPerBarForClip, traceComposition }) {
    if ((trackLower === 'keys')
        && /^(rock|metal|punk|grunge|hardrock|funkrock)$/.test(_arpGenre)
        && Number.isFinite(chordRootForClip)) {
      const PASOS = window.STEPS || 16;
      const compasesKeys = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
      const menorKeys = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || 'minor'));
      const notasKeys = [];
      // La franja del Hammond la manda el atril (62-74 en banda dura desde la
      // calibración de reparto): plegar a la vieja 50-64 lo devolvería al medio
      // amontonado que se acaba de despejar.
      const plegarAKeys = (midi) => {
        let n = Math.round(midi);
        while (n > 74) n -= 12;
        while (n < 62) n += 12;
        return n;
      };
      // LA ARMONÍA DE UNA BANDA DURA LA DEFINE EL RIFF (3ª pasada, medida: con el
      // Hammond siguiendo la PROGRESIÓN el choque guitar_rhythm × keys subió a 19,8 %).
      // En metal/punk el riff de la rítmica no sigue la progresión: la ES. Si el órgano
      // toca la progresión y la guitarra el riff, hay dos armonías sonando a la vez —
      // por eso el usuario oía "desafinado" aunque cada voz fuera correcta por su lado.
      // Se toma la raíz de CADA compás del clip de la rítmica (su nota más grave) y si
      // no hay clip se cae a la progresión, que es lo correcto en rock melódico.
      // OJO UNIDADES (2026-09-01): la versión VIVA de getActiveArrangementClipForTrack
        // (src/arrangement/get-active-clip-for-track.js) recibe un PASO absoluto y divide
        // entre STEPS por dentro — pasarle un compás buscaba el clip de compás/16 y todo
        // el cableado riff→dependientes leía el clip EQUIVOCADO (la otra versión, la de
        // clip-queries que sí recibe compás, tiene su export comentado: está muerta).
      const clipRiffKeys = (typeof window.getActiveArrangementClipForTrack === 'function')
        ? window.getActiveArrangementClipForTrack('guitar_rhythm', Math.max(0, Math.round(Number(clip.startBar) || 0)) * (window.STEPS || 16))
        : null;
      const midiRiffKeys = (clipRiffKeys && clipRiffKeys.midiClipId && typeof getMidiClip === 'function')
        ? getMidiClip(clipRiffKeys.midiClipId) : null;
      // LA RAÍZ ES LA DE LA PROGRESIÓN (2026-11-05, F2 de la partitura vertical). Desde el 09-01 el órgano deducía su
      // acorde ANALIZANDO las notas del riff de la rítmica («el riff no sigue la progresión: la ES»). Desde el 10-24 el
      // riff se escribe POR GRADOS sobre la progresión (riffPorGrados), así que analizarlo era leer una segunda verdad: la
      // nota de paso del riff ganaba como raíz y FuerteEsAcorde arrastraba después el órgano al acorde registrado (medido
      // en rock powerpop: 9→7, 2→0, 5→4 en el tiempo 1, ~300 notas por canción). Ahora el órgano lee la MISMA raíz que el
      // bajo y la regla —la del registro de acordes—, y del riff solo toma lo que sigue valiendo: no rozar sus notas.
      const startBarClipKeys = Math.max(0, Math.round(Number(clip.startBar) || 0));
      const cartaDelHammond = cartaDelHammondDeLaCancion();
      let quitoVocesPorRoce = false;
      for (let compas = 0; compas < compasesKeys; compas += 1) {
        const raizDelCompas = Array.isArray(chordRootPerBarForClip)
          ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)])
          : Number(chordRootForClip);
        const raiz = Number.isFinite(raizDelCompas) ? raizDelCompas : Number(chordRootForClip);
        const grados = acordeDiatonicoDesde(raiz, menorKeys ? 3 : 4, 10);
        // COLOR EN LA REPETICIÓN (2026-09-01): sostener la MISMA tríada 10 compases es
        // el bucle-machacado que el detector señalaba. La 7ª menor entra y sale en
        // apariciones alternas — el organista abre la mano y la cierra, que es lo que
        // hace que el mismo acorde siga vivo. La alternancia va por compás ABSOLUTO
        // (v1 contaba repeticiones dentro del clip y con clips de 2 compases y un solo
        // golpe nunca alternaba: los clips seguían clónicos). Determinista: dos pasadas
        // escriben lo mismo, y si el acorde cambió el color extra es inocuo.
        const voces = [raiz, raiz + grados.tercera, raiz + grados.quinta];
        // La 7ª es la DEL ACORDE (2026-11-05): era `raiz + 10` siempre, y en mayor la 7ª menor sobre el I y el IV cae
        // fuera de la escala — FuerteEsAcorde la hacía 7ª mayor en el 1 y 6ª en el repique, dos acordes distintos en el
        // mismo compás. Un organista de rock abre la mano con la 7ª menor (V, ii, iii, vi) y no pone 7ª mayor: ahí, tríada.
        if (Math.floor((startBarClipKeys + compas) / 2) % 2 === 1 && grados.septima === 10) voces.push(raiz + 10);
        // ESQUIVAR EL ROCE TEMPORAL (2026-09-01, medido: rock instrument×keys 22 % de 2ª
        // menor — 131 pasos, F#4 contra G4). La raíz puntuada acierta el acorde del
        // compás, pero las keys SOSTIENEN media compás mientras el riff (y su doble a la
        // octava) PASAN por notas vecinas: una tríada correcta contra una nota de paso
        // sostenida sigue siendo un semitono al oído. Como el Hammond puntúa (suena solo
        // la primera mitad del compás), basta mirar esa ventana del riff: toda voz a
        // semitono de una clase que el riff toca ahí —sin ser ella misma clase del riff—
        // se calla. El acorde pierde una voz antes que rozar.
        const pcsRiffPrimeraMitad = new Set();
        if (midiRiffKeys && Array.isArray(midiRiffKeys.notes)) {
          const desdeVentana = compas * PASOS;
          // Compás ENTERO, no solo la mitad donde suenan las keys (2026-09-01, medido:
          // rock instrument×keys rebotó a 17 % — el semitono venía de notas del riff en
          // la mitad que la ventana corta no miraba, y el doble a +12 las sostiene por
          // encima). El órgano puntúa: perder una voz es más barato que rozar.
          const hastaVentana = desdeVentana + PASOS;
          for (const n of midiRiffKeys.notes) {
            const paso = Math.round(Number(n?.startStep) || 0);
            const dura = Math.max(1, Math.round(Number(n?.durationSteps ?? n?.duration) || 1));
            if (paso >= hastaVentana || paso + dura <= desdeVentana) continue;
            const p = Math.round(Number(n?.pitch));
            if (Number.isFinite(p)) pcsRiffPrimeraMitad.add(((p % 12) + 12) % 12);
          }
        }
        // SIN PERDÓN por ser clase del riff (2026-09-01, 2ª vuelta — medido: con el
        // perdón el roce SUBIÓ a 30,5 %: B y C eran AMBAS clases del riff, el órgano
        // sostenía C y el doble sostenía B — que las dos vengan del riff no quita que a
        // la vez sean una 2ª menor). Una voz solo sobrevive si NINGÚN vecino a semitono
        // suena en el compás del riff. Si el compás entero es conflictivo, el órgano
        // calla ese compás: puntúa en alternos de todas formas, y un silencio es mejor
        // color que un roce sostenido.
        // …Y TAMPOCO CONTRA SÍ MISMO (2026-09-11, segundo barrido de fichas: metal con 64+65 y 67+68 en el mismo
        // golpe del órgano). Las voces se filtraban contra el riff pero no entre ellas: al plegar al registro de
        // keys, la séptima o la tercera podían quedar pegadas a otra voz. Mismo filtro que el resto de acordes.
        // …Y EL RIFF DE LA CARA, PREGUNTADO AL RIFF (2026-11-20): el clip de la rítmica se escribe después que este y la
        // ventana de arriba lo encontraba vacío (hardrock medio-tiempo-pesado: 29 % de roces con el riff). Ver sinRozarElRiff.
        const vocesLejosDelRiff = sinRocesDeSemitono(voces.map(plegarAKeys).filter((voz) => {
          if (!pcsRiffPrimeraMitad.size) return true;
          const claseVoz = ((voz % 12) + 12) % 12;
          return !pcsRiffPrimeraMitad.has((claseVoz + 1) % 12) && !pcsRiffPrimeraMitad.has((claseVoz + 11) % 12);
        }));
        const vocesPlegadas = (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.sinRozarElRiff === 'function')
          ? window.RiffDeBajoDeCancion.sinRozarElRiff(vocesLejosDelRiff, startBarClipKeys + compas, raiz) : vocesLejosDelRiff;
        if (vocesPlegadas.length < voces.length) quitoVocesPorRoce = true;
        const inicio = compas * PASOS;
        // DOSIS (2ª pasada, medida): la v1 sostenía las tres voces TODO el compás y el
        // choque bajó (9,0 % → 4,4 %) pero `medios-amontonados` subió al 53 % — cambiar
        // una patología por otra no es arreglar. En un rock el Hammond PUNTÚA: entra con
        // el acorde y deja sonar la banda. Media duración, sin refuerzo en el 3, y solo
        // en compases alternos (el color va y viene, que es lo que lo hace color).
        // EL HAMMOND RESPIRA (2026-09-23, lector `fraseo`: rock.keys 100 % en tiempo fuerte, 0
        // anticipos, acento plano — rigidez 64). Un organista de rock no pone el acorde siempre en el
        // 1: uno de cada dos golpes ENTRA ANTES (la "y" del 4 del compás mudo anterior, empujando la
        // banda) y, cuando el acorde se queda, lo REPICA corto en la "y" del 2. Misma dosis de color
        // (compases alternos), otra colocación.
        const nuevaNota = (voz, paso, dur, velocidad) => (typeof createMidiNote === 'function'
          ? createMidiNote(voz, paso, dur, velocidad)
          : { pitch: voz, startStep: paso, durationSteps: dur, velocity: velocidad, selected: false });
        const golpesDelCompas = tecladoTendidoEn(_arpGenre, startBarClipKeys + compas)
          ? [{ paso: inicio, dur: PASOS, vel: 54 }] : golpesDelHammond(cartaDelHammond, compas, inicio, PASOS);
        for (const golpe of golpesDelCompas) {
          for (const voz of vocesPlegadas) notasKeys.push(nuevaNota(voz, golpe.paso, golpe.dur, golpe.vel));
        }
      }
      if (notasKeys.length && window.SectionOrchestration?.quitarNotasCalladas && window.SectionOrchestration.quitarNotasCalladas(notasKeys, _arpGenre, trackLower, clip.startBar, compasesKeys, PASOS) === 0) { escribirReposoIntencional(midiClip); traceComposition({ generator: 'HammondSostiene', role: 'calla-por-seccion' }); return true; }
      if (notasKeys.length) {
        midiClip.notes = notasKeys;
        midiClip.length = compasesKeys * PASOS;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        // Lo que se quitó por rozar el riff no se repone (2026-11-20): CuerpoDelColchon veía una sola voz y le volvía a
        // poner debajo la tercera y la quinta —la tríada que este escritor acababa de callar—. Ver cuerpo-del-colchon.js.
        midiClip.__acordeRecortadoPorRoce = quitoVocesPorRoce;
        traceComposition({ generator: 'HammondSostiene', role: 'colchon' });
        return true;
      }
    }
    return false;
  }

  // LAS DOS GUITARRAS TOCAN LO MISMO (2026-08-28, medido con patologías FRESCAS:
  // metal, choque-vertical 5,2 % — compás 49, guitar_lead en RE mientras `instrument`
  // tocaba RE#; y el oído del usuario: "en rock las guitarras suenan desafinadas y
  // disonantes"). Declararle el timbre correcto a `instrument` no bastaba: seguía
  // sacando sus notas de otra fuente armónica que el solista, y dos guitarras a
  // distancia de semitono es exactamente lo que el oído llama desafinación.
  //
  // En una banda de verdad la segunda guitarra DOBLA el riff — no improvisa una línea
  // paralela. Así que aquí copia el clip de la rítmica (que es quien lleva el riff del
  // género) subiéndolo una octava para que se distinga: mismas notas, otro registro.
  // Es el gesto del metal clásico (dos guitarras al unísono/octava) y, de regalo,
  // elimina el choque por construcción en vez de intentar coordinar dos escritores.
  function segundaGuitarraDoblaElRiff(midiClip, { trackLower, _arpGenre, clip, traceComposition }) {
    if ((trackLower === 'instrument')
        && /^(rock|metal|punk|grunge|hardrock|funkrock)$/.test(_arpGenre)) {
      // OJO UNIDADES (corregido 2026-09-01): el comentario anterior decía "el helper
      // busca por COMPÁS" — era verdad de la versión MUERTA (clip-queries, export
      // comentado). La viva (src/arrangement) recibe PASO absoluto: pasarle el compás
      // hacía que el doblador copiara el riff de compás/16 — por eso el doble casi
      // nunca era subconjunto del riff actual (medido: 2 de 42 compases).
      const compasDelClip = Math.max(0, Math.round(Number(clip.startBar) || 0));
      const pasosPorCompas = window.STEPS || 16;
      const clipRitmica = (typeof window.getActiveArrangementClipForTrack === 'function')
        ? window.getActiveArrangementClipForTrack('guitar_rhythm', compasDelClip * pasosPorCompas)
        : null;
      const midiRitmica = (clipRitmica && clipRitmica.midiClipId && typeof getMidiClip === 'function')
        ? getMidiClip(clipRitmica.midiClipId) : null;
      if (midiRitmica && Array.isArray(midiRitmica.notes) && midiRitmica.notes.length) {
        // CEDER EL REGISTRO AL SOLISTA (2026-09-01, medido: metal guitar_lead ×
        // instrument 12,2 % de 2ª menor). La punta doblada a +12 aterriza en 64-76 — la
        // MISMA franja del solista (el atril las comparte a propósito) — y una línea que
        // improvisa contra un doble sostenido a semitono es el roce que quedaba. En una
        // banda real, cuando el solista toca la segunda guitarra no sube a su registro:
        // se queda con el chug al UNÍSONO (muro de guitarras). El doble solo sube a la
        // octava cuando el solista calla. Knob: window.DOBLE_CEDE_AL_SOLISTA = false.
        let solistaActivo = false;
        if (window.DOBLE_CEDE_AL_SOLISTA !== false && typeof window.getActiveArrangementClipForTrack === 'function') {
          try {
            const clipSolista = window.getActiveArrangementClipForTrack('guitar_lead', compasDelClip * pasosPorCompas);
            const midiSolista = (clipSolista && clipSolista.midiClipId && typeof getMidiClip === 'function')
              ? getMidiClip(clipSolista.midiClipId) : null;
            solistaActivo = Boolean(midiSolista && Array.isArray(midiSolista.notes) && midiSolista.notes.length >= 3);
          } catch (e) { solistaActivo = false; }
        }
        // LA SEGUNDA GUITARRA DOBLA AL UNÍSONO Y DEJA SONAR (2026-10-17, el usuario: «la guitarra que suena como
        // instrumento, chillona, notas cortas, ti-ri-ti»). Era ESTO: la punta del riff una octava arriba (hasta MIDI
        // 76) y con la duración de cada golpe tal cual, o sea una eléctrica aguda picoteando. Una segunda guitarra
        // real dobla el riff en su registro (muro de guitarras) y cada golpe suena hasta el siguiente. La octava
        // arriba queda como opción vieja: DOBLE_EN_UNISONO = false.
        const dobleEnUnisono = window.DOBLE_EN_UNISONO !== false;
        const OCTAVA = (solistaActivo || dobleEnUnisono) ? 0 : 12;
        const TECHO_DOBLE = (solistaActivo || dobleEnUnisono) ? 62 : 76;   // franja del chug
        // EL RIFF DE CADA COMPÁS, EN SU COMPÁS (2026-11-06, F6): se copiaban los pasos del clip de la rítmica tal cual,
        // pero ese clip no empieza donde el de la segunda guitarra (medido en rock: 44 de 88 consultas; se pide el compás
        // 6 y la rítmica empieza en el 4), así que el doble tocaba el riff de dos compases antes sobre el acorde de ahora
        // y FuerteEsAcorde lo corregía. Ahora, compás a compás, las notas del clip de rítmica que suena en ESE compás.
        const delRiffCompasACompas = window.GuitarrasDeClip.notasDeLaRitmicaCompasACompas(clip, compasDelClip, pasosPorCompas);
        const notasOrdenadas = (delRiffCompasACompas && delRiffCompasACompas.length) ? delRiffCompasACompas : midiRitmica.notes.filter((n) => n && Number.isFinite(Number(n.pitch)))
            .slice().sort((x, y) => (Number(x.startStep) || 0) - (Number(y.startStep) || 0));
        const siguienteAtaque = (desde) => { const n = notasOrdenadas.find((x) => (Number(x.startStep) || 0) > desde); return n ? Number(n.startStep) : null; };
        const dobladas = [];
        for (const nota of notasOrdenadas) {
          // Solo la voz AGUDA de cada acorde (la rítmica apila 3 notas por golpe): doblar
          // el acorde entero al completo emborrona; la segunda guitarra lleva la punta.
          const inicio = Math.round(Number(nota.startStep) || 0);
          const hastaElSiguiente = siguienteAtaque(inicio);
          const duracionBase = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
          // SE PLIEGA, NO SE RECORTA (2026-11-06, F6): `Math.min(TECHO_DOBLE, …)` dejaba toda punta por encima de 62 en
          // un Re (el Mi o el La del riff, un Re sobre La mayor) y FuerteEsAcorde lo corregía después (rock: 91 notas
          // por canción). Plegar por octava conserva la nota del riff dentro de la franja del chug.
          let alturaDoblada = Math.round(Number(nota.pitch)) + OCTAVA;
          while (alturaDoblada > TECHO_DOBLE) alturaDoblada -= 12;
          while (alturaDoblada < 40) alturaDoblada += 12;
          dobladas.push({
            pitch: alturaDoblada,
            alturaEnElRiff: Math.round(Number(nota.pitch)),
            startStep: inicio,
            durationSteps: dobleEnUnisono && hastaElSiguiente !== null ? Math.max(duracionBase, Math.min(8, hastaElSiguiente - inicio)) : duracionBase,
            velocity: Math.max(20, Math.min(120, Math.round((Number(nota.velocity) || 90) * 0.86))),
            selected: false,
          });
        }
        // Un golpe = una nota (la más aguda de cada ataque): sin esto se dobla el acorde.
        const porPaso = new Map();
        for (const n of dobladas) {
          const previa = porPaso.get(n.startStep);
          if (!previa || n.alturaEnElRiff > previa.alturaEnElRiff) porPaso.set(n.startStep, n);
        }
        // La punta se elige por su altura en el riff (antes de plegar): plegada, otra voz podría quedar más aguda.
        const puntaDelRiff = [...porPaso.values()].sort((a, b) => a.startStep - b.startStep)
          .map(({ alturaEnElRiff, ...nota }) => nota);
        if (puntaDelRiff.length) {
          midiClip.notes = puntaDelRiff;
          midiClip.modifiedAt = Date.now();
          if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
          traceComposition({ generator: 'SegundaGuitarraDobla', role: 'rhythm-double' });
          return true;
        }
      }
    }
    return false;
  }

  function vozDeTechnoPorCara(midiClip, { _arpGenre, trackLower, chordRootForClip, traceComposition, clip, chordRootPerBarForClip, trackId }) {
    // EL PROCESO FUERA DE TECHNO (2026-11-17, proceso-de-techno.js): minimal, psytrance y goa giran en la misma pista.
    if (_arpGenre !== 'techno' && trackLower === 'instrument' && Number.isFinite(chordRootForClip)
        && window.ProcesoDeTechno && typeof window.ProcesoDeTechno.tieneProceso === 'function' && window.ProcesoDeTechno.tieneProceso(_arpGenre)) {
      return window.ProcesoDeTechno.generarProceso(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, genero: _arpGenre });
    }
    if (_arpGenre === 'techno'
        && trackLower === 'instrument'
        && Number.isFinite(chordRootForClip)) {
      let caraDeLaCancion = '';
      if (window.TECHNO_VOZ_POR_CARA !== false) {
        try {
          caraDeLaCancion = String((typeof window.getActiveSongRecipe === 'function'
            ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
        } catch (e) { caraDeLaCancion = ''; }
      }
      // ACID TECHNO (2026-12-11, el usuario: «más protagonismo [de la 303] en algún género» → «ok a tus propuestas»): la cara
      // que declara `linea303` (warehouse) lleva arriba la línea de la 303 —acentos, resbalones, la figura que se repite y
      // muta por bloques— en vez del proceso. Una octava sobre su registro de acid: abajo ya está el bajo de la nave.
      const recetaDeTechno = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      if (recetaDeTechno.linea303 === true && window.ElectronicaQuePulsa && window.AcidSequenceGenerator
          && window.ElectronicaQuePulsa.generarLinea303(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, octavasArriba: 1 })) return true;
      // 2026-09-17: el stab con el que contaba este vacío ya no existe en techno y el groove quedaba en bajo +
      // drone ("parece techno ambient"). Warehouse tocaba el proceso con percusión metálica (bancos de la cara).
      // PROCESO (2026-09-16): talea y color girando uno contra otro; ver proceso-de-techno.js.
      if (window.ProcesoDeTechno && window.ProcesoDeTechno.generarProceso(midiClip, {
        clip, chordRootForClip, chordRootPerBarForClip, traceComposition,
      })) return true;
      if (/^(tk-deepdub|tk-hipnotico|tk-peaktime|tk-push)$/.test(caraDeLaCancion)) {
        const golpesPorCompas = /^(tk-peaktime|tk-push)$/.test(caraDeLaCancion) ? 2 : 1;
        if (generarAcordeDeTechnoConCola(midiClip, {
          clip, chordRootForClip, chordRootPerBarForClip, golpesPorCompas, traceComposition,
        })) return true;
      }
      if (generarArpTrance(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    return false;
  }

  // DRONE ANCESTRAL (nativeamerican, 2026-08-05, petición del usuario: "que recuerde
  // más a lo que trata de ser el género"). Su identidad declarada es "flauta nativa
  // pentatónica + DRONE + percusión de marco; pausado" — y lo medido era lo contrario:
  // el pad con 228 notas de 1,4 pasos de media y strings con 111, escritas por la
  // semilla genérica (ClipNotes). Eso no es un drone: es un ostinato de teclado que
  // compite con la flauta. Aquí: UNA nota por compás (dos en los compases pares, la
  // quinta abierta), larguísima y suave — el bordón sobre el que canta la flauta.
  // El bajo ya hace su drone propio (generarCompasDrone en bass-line-generator).
  function bordonNativoAmericano(midiClip, { _arpGenre, trackLower, chordRootForClip, clip, chordRootPerBarForClip, traceComposition }) {
    if (_arpGenre === 'nativeamerican'
        && /^(chords|pad|strings|synth_pad)$/.test(trackLower)
        && Number.isFinite(chordRootForClip)) {
      const SPBd = window.STEPS || 16;
      const barsDrone = Math.max(1, Math.min(16, Math.round(Number(clip.durationBars) || 1)));
      const esStringsDrone = /strings/.test(trackLower);
      // strings abajo (el bordón grave), pad/chords en registro medio: no se pisan.
      const plegarDrone = (n) => {
        let p = Math.round(n);
        const bajo = esStringsDrone ? 43 : 55;
        const alto = bajo + 12;
        while (p > alto) p -= 12;
        while (p < bajo) p += 12;
        return p;
      };
      const notasDrone = [];
      for (let b = 0; b < barsDrone; b += 1) {
        const raizDrone = plegarDrone(
          (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b])))
            ? Number(chordRootPerBarForClip[b]) : chordRootForClip,
        );
        const dur = SPBd - 1;   // respira un paso antes del siguiente compás
        notasDrone.push({ pitch: raizDrone, startStep: b * SPBd, durationSteps: dur, velocity: esStringsDrone ? 46 : 40, selected: false });
        // La QUINTA abierta cada dos compases: el intervalo del bordón, sin tercera (que
        // es la que le pondría "modo" mayor/menor occidental a una música pentatónica).
        if ((b % 2) === 1) {
          notasDrone.push({ pitch: raizDrone + 7, startStep: b * SPBd, durationSteps: dur, velocity: (esStringsDrone ? 46 : 40) - 8, selected: false });
        }
      }
      if (notasDrone.length) {
        midiClip.notes = (typeof createMidiNote === 'function')
          ? notasDrone.map((n) => createMidiNote(n.pitch, n.startStep, n.durationSteps, n.velocity))
          : notasDrone;
        midiClip.length = barsDrone * SPBd;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: 'DroneAncestral', role: 'drone' });
        return true;
      }
    }
    return false;
  }

  function bordonModalDelMaqam(midiClip, { _arpGenre, almaDeBordon, trackLower, chordRootForClip, clip, chordRootPerBarForClip, traceComposition }) {
    if (window.MAQAM_BORDON !== false && (/^(arabic|maqam|oriental|andalusi|turkish)$/.test(_arpGenre) || almaDeBordon)
        && /^(pad|synth_pad)$/.test(trackLower) && Number.isFinite(chordRootForClip)) {
      const SPB_BOR = window.STEPS || 16;
      const barsBor = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
      const raizBordonDeCompas = (bar) => {
        const porBar = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
          ? Number(chordRootPerBarForClip[bar % chordRootPerBarForClip.length]) : NaN;
        let raiz = Number.isFinite(porBar) ? porBar : Number(chordRootForClip);
        while (raiz > 52) raiz -= 12;
        while (raiz < 40) raiz += 12;
        return raiz;
      };
      const notasBordon = [];
      let raizPrevia = null;
      for (let bar = 0; bar < barsBor; bar += 1) {
        const raizBor = raizBordonDeCompas(bar);
        // Una sola tenida mientras la raíz no cambie: el bordón NO se re-ataca cada
        // compás (eso sería un pulso, no un bordón). Se alarga la nota anterior.
        if (raizPrevia === raizBor && notasBordon.length) {
          for (const nb of notasBordon.slice(-2)) nb.durationSteps += SPB_BOR;
          continue;
        }
        raizPrevia = raizBor;
        const mkBor = (p, st, d, v) => (typeof createMidiNote === 'function'
          ? createMidiNote(p, st, d, v)
          : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
        notasBordon.push(mkBor(raizBor, bar * SPB_BOR, SPB_BOR, 54));
        notasBordon.push(mkBor(raizBor + 7, bar * SPB_BOR, SPB_BOR, 46));   // quinta justa: el bordón de fuelle
      }
      if (notasBordon.length) {
        midiClip.notes = notasBordon;
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: 'MaqamBordon', role: 'pad' });
        return true;
      }
    }
    return false;
  }

  /** El enrutador entrega sus ayudantes y se lleva los diez escritores. */
  function conectar(ayudantes) {
    ({
      acordeDiatonicoDesde, bancoEfectivoDePista, escalaTieneTerceraMenor, escribirReposoIntencional,
      generarAcordeDeTechnoConCola, generarArpTrance, semillaMusicalDelClip, sinRocesDeSemitono,
      stableClipVariantSeed, voicingConducido
    } = ayudantes);
    return {
      bubbleDeKeysSinPistaDeOrgano, pianoADosManosDeBanda, bubbleDelOrganoDeReggae, camaTenidaDelGenero,
      subDeTechnoEnLosContratiempos, hammondDeRockSostieneElAcorde, segundaGuitarraDoblaElRiff, vozDeTechnoPorCara,
      bordonNativoAmericano, bordonModalDelMaqam
    };
  }

  window.EscritoresDePista = { conectar };
})();
