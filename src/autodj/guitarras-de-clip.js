/**
 * GUITARRAS · LA MANO DERECHA DE CADA GÉNERO
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, en la misma tanda que celta.
 * Cuerpo idéntico línea por línea, probado con `clip-midi-fingerprint`.
 *
 * POR QUÉ ESTAS CINCO JUNTAS: son la misma pregunta —qué hace la mano derecha— contestada
 * por géneros que no se parecen en nada más. El skank de reggae (a contratiempo, corto),
 * la pompe gitana (la bomba del jazz manouche), el fingerpicking acústico, el chank del
 * funk (el rasgueo apagado de la 16ª) y la técnica de guitarra de las bandas, con sus
 * tablas de qué géneros llevan bend, slide corto o ninguno.
 *
 * LOS AYUDANTES llegan por `window.UtilesDeClipMidi`.
 */
(function() {
  'use strict';

  // VIDA DE LA NOTA, SEMBRADA (2026-11-03, PLAN-DIEZ F5.2): la mano en la velocidad y el golpe que se suelta salen
  // de (pista, compás de la canción, paso), no del orden de las llamadas: la misma nota tiene la misma vida aunque
  // otra pista se escriba antes. Knob: AZAR_SEMBRADO = false → Math.random.
  const vidaDeLaNota = (...partes) => (window.Semillas ? window.Semillas.tiradaPorClave('guitarras-de-clip', ...partes) : Math.random());

  // + acustico (2026-08-14): es un género de GUITARRA que canta la melodía (nylon
  // española) y se había quedado fuera del pase — sus frases no tenían ni un ligado.
  // Con una salvedad idiomática: en una nylon NO se hacen bends (eso es de cuerda de
  // acero y cejilla eléctrica); slides, apoyaturas y dejar sonar la última nota sí, y
  // son justo los adornos del cantautor. La rama del bend se salta abajo.
  const GENEROS_TECNICA_BANDA = /^(rock|punk|metal|hardrock|grunge|funkrock|pop|soul|funk|acustico)$/;
  const GENEROS_SIN_BEND = /^(acustico)$/;
  // SIN SLIDE LARGO EN FUNK/SOUL (2026-09-07, oído en jazz-funk: "alguna nota de guitarra
  // estirada"). El slide del 28 % de los saltos ≥2 st, hasta 7 st, es idioma de rock; el
  // guitarrista de funk pica y apaga, y sus adornos son el bend corto y la apoyatura. Además
  // aquí el lead ya recibe los bends/slides de entrada de guitar-bends.js: dos escritores de
  // estiramiento apilados sobre la misma frase. Slide solo a ≤2 st (el hammer-on) en estos.
  const GENEROS_SLIDE_CORTO = /^(funk|soul)$/;
  function aplicarTecnicaDeGuitarraBanda(midiClip, contexto) {
    const { clip, trackId, genreForLead } = contexto || {};
    if (!GENEROS_TECNICA_BANDA.test(String(genreForLead || ''))) return;
    if (!midiClip || !Array.isArray(midiClip.notes)) return;
    const notas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (notas.length < 6) return;
    const semilla = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const SPB_TEC = window.STEPS || 16;
    const gracias = [];
    for (let i = 1; i < notas.length; i += 1) {
      const nota = notas[i];
      const previa = notas[i - 1];
      const azar = ((Math.imul(semilla + i, 2654435761) >>> 0) % 1000) / 1000;
      const salto = Number(nota.pitch) - Number(previa.pitch);
      const dur = Number(nota.durationSteps) || 1;
      const paso = Number(nota.startStep) || 0;
      const slideCorto = GENEROS_SLIDE_CORTO.test(String(genreForLead || ''));
      if (Math.abs(salto) >= 2 && (!slideCorto || Math.abs(salto) <= 2) && azar < (slideCorto ? 0.14 : 0.28)
        && !Number.isFinite(Number(nota.slideFromMidi))) {
        // SLIDE: en un salto de 2+ semitonos, la mano LLEGA deslizando desde la nota
        // anterior (el de tono entero es el hammer-on/slide corto — pop y punk se mueven
        // por grados conjuntos y con umbral 3 su dosis quedaba a medias: 0,09 vs vara 0,10).
        nota.slideFromMidi = Number(previa.pitch);
      } else if (dur >= 3 && salto > 0 && azar >= 0.80 && azar < 0.88
        && !GENEROS_SIN_BEND.test(String(genreForLead || ''))
        && !Number.isFinite(Number(nota.bendUpCents))) {
        // BEND: la nota larga a la que se sube EMPUJA hacia arriba mientras suena — el
        // gesto de rock por excelencia. Un semitono; en metal, hasta un tono.
        nota.bendUpCents = genreForLead === 'metal' || genreForLead === 'hardrock' ? 200 : 100;
      } else if (dur >= 4 && azar >= 0.90 && paso % SPB_TEC > 0) {
        // GRACIA: apoyatura corta 2 semitonos abajo justo antes de una nota larga.
        gracias.push({
          pitch: Math.max(36, Number(nota.pitch) - 2),
          startStep: Math.max(0, paso - 1),
          durationSteps: 1,
          graceMs: 55,
          velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.55)),
          selected: false,
        });
      }
      // RESPIRACIÓN DE FIGURA (F7-G): la nota que CIERRA el compás se deja sonar hasta el
      // siguiente ataque (ring-out) en vez de morir en su casilla — rompe el "todo
      // corcheas" del riff (durTop) sin tocar una sola altura ni añadir notas.
      if (paso % SPB_TEC >= 12 && dur <= 2 && azar >= 0.35 && azar < 0.70) {
        const siguiente = notas[i + 1];
        const hueco = siguiente ? (Number(siguiente.startStep) || 0) - paso : SPB_TEC - (paso % SPB_TEC);
        if (hueco > dur) nota.durationSteps = Math.min(6, hueco);
      }
    }
    if (gracias.length) midiClip.notes = midiClip.notes.concat(gracias);
  }

  // EL ESTRIBILLO DEL SKA-PUNK ES DE PUNK (2026-12-05, juez de caras: ska-punk al 67 %). Su carta: «estrofas con skank
  // limpio / estribillos con power chords». La guitarra picaba el mismo contratiempo de principio a fin y el estribillo
  // no rompía. En el estribillo de esta cara deja el skank y machaca quintas en corcheas, con el uno y el tres
  // acentuados; la estrofa, el puente y la intro siguen a contratiempo, que es lo que hace que el cambio se oiga.
  function elCompasEsDeEstribillo(compasAbsoluto, pasosPorCompas) {
    const contextoDelCompas = typeof window.getArrangementContextForStep === "function"
      ? window.getArrangementContextForStep(compasAbsoluto * pasosPorCompas) : null;
    const nombreDeLaSeccion = String((contextoDelCompas && ((contextoDelCompas.section && contextoDelCompas.section.name) || contextoDelCompas.sectionName)) || "").toLowerCase();
    return /chorus|estribillo|final/.test(nombreDeLaSeccion);
  }
  function escribirQuintasDePunk(raizDelPowerChord, inicioDelCompas, pasosPorCompas, azarDelPaso, escribirNota) {
    for (let pasoDeCorchea = 0; pasoDeCorchea < pasosPorCompas; pasoDeCorchea += 2) {
      const fuerzaDelGolpe = Math.round((pasoDeCorchea % 8 === 0 ? 112 : 100) + (azarDelPaso(pasoDeCorchea) - 0.5) * 10);
      escribirNota(raizDelPowerChord, pasoDeCorchea + inicioDelCompas, 2, fuerzaDelGolpe);
      escribirNota(raizDelPowerChord + 7, pasoDeCorchea + inicioDelCompas, 2, Math.round(fuerzaDelGolpe * 0.92));
      escribirNota(raizDelPowerChord + 12, pasoDeCorchea + inicioDelCompas, 2, Math.round(fuerzaDelGolpe * 0.85));
    }
  }

  function generarSkank(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, idiomGenreForRhythm, traceComposition } = contexto;
    const SPB_SKANK = window.STEPS || 16;
    const clipBarsSkank = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_SKANK)
      || 1
    ));
    const genBarsSkank = window.BucleDeClip.compasesAEscribir(clipBarsSkank, chordRootPerBarForClip);
    const esMenorSkank = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "minor"));
    const terceraSkank = esMenorSkank ? 3 : 4;
    // Plegar la raíz al registro medio de una guitarra rítmica limpia (~E3..E4).
    let skankRoot = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    while (skankRoot > 64) skankRoot -= 12;
    while (skankRoot < 52) skankRoot += 12;
    // SKA vs REGGAE: los dos tocan a CONTRATIEMPO; se distinguen por ataque, nivel y tempo.
    //
    // EL HUECO ES EL GÉNERO (2026-08-04, oído: "no parece ska"). Hasta aquí el ska pegaba en
    // [2,4,6,8,10,12,14] —todas las corcheas menos el 1— con la idea de un "chop denso" de
    // ska-punk. Es un error conceptual: el skampin' rápido del ska-punk californiano sigue
    // siendo A CONTRATIEMPO; lo que lo hace denso es el TEMPO y el picado, no tocar encima
    // del pulso. Un skank que rellena los tiempos fuertes deja de sonar a ska y pasa a sonar
    // a guitarra rítmica machacando, porque el silencio en el 1-2-3-4 es justo lo que da el
    // brinco. Y encima golpeaba en 4, 8 y 12 exactamente donde pega el bajo — medido en el
    // histograma de onsets del 07-26, que es lo que se oyó entonces como "los instrumentos
    // están desacompasados": no era desfase, era la pérdida del hueco.
    //
    // El carácter de ska frente a reggae se mantiene donde de verdad vive: stab de 1 step en
    // vez de 2 (más picado), velocity 96 frente a 80, y el tempo del género (125-175 contra
    // 65-90).
    const esSkaSkank = idiomGenreForRhythm === "ska";
    // …SALVO EN EL ROCKSTEADY (2026-11-21, carta de rocksteady-ska: «skank en 2 y 4, no en cada corchea»; la guitarra
    // picaba las cuatro «y» del ska). El rocksteady es el ska a medio tempo: el chop se queda en el 2 y el 4.
    const caraDelSkank = String(((typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe()) || {}).name || "").toLowerCase();
    const skankSteps = esSkaSkank && caraDelSkank === "rocksteady-ska" ? [4, 12] : [2, 6, 10, 14];
    const stabDurationSteps = esSkaSkank ? 1 : 2;  // ska más picado; reggae corchea con cola
    const baseSkankVel = esSkaSkank ? 96 : 80; // reggae más relajado
    // MANO DERECHA VIVA (2026-08-03, maratón: 18 clips de skank BYTE A BYTE idénticos,
    // 89% clonado). El jitter era `((step + bar) % 3) - 1`: determinista y con solo dos
    // compases posibles por clip, así que la MISMA secuencia de 24 velocidades salía en
    // todos los clips de la canción. El skank de reggae se repite —eso es el género— pero
    // un guitarrista no repite la misma dinámica dieciocho veces: respira, aprieta unos
    // chops y deja huecos. Se varía con la semilla ESTABLE por posición (el mismo patrón
    // que curó los pads clonados de trance): distinta en cada clip, idéntica si ese clip
    // se regenera — la variación no puede ser aleatoria o el clip deja de ser idempotente.
    const manoViva = true;
    const semillaSkank = (typeof window.UtilesDeClipMidi.semillaEstableDeVariante === "function")
      ? window.UtilesDeClipMidi.semillaEstableDeVariante(clip, "guitar_rhythm") : 0;
    // Ruido determinista 0..1 a partir de (semilla, compás, paso).
    const azarSkank = (compas, paso) => {
      let x = (semillaSkank + compas * 8191 + paso * 131) >>> 0;
      x ^= x >>> 13; x = Math.imul(x, 16777619) >>> 0; x ^= x >>> 16;
      return (x >>> 0) / 4294967295;
    };
    // VOICING por clip: la misma tríada en otra disposición (0 = cerrada como hasta
    // ahora, 1 = con la 3ª una octava arriba, 2 = con la 5ª abajo). Cambia el color sin
    // cambiar el acorde ni salirse del registro de la guitarra rítmica.
    const voicingSkank = manoViva ? (semillaSkank % 3) : 0;
    const skankNotes = [];
    const clipBaseBarDelSkank = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    let elClipLlevaQuintasDePunk = false;
    let elClipLlevaManoDensa = false;
    let manoDelClip = null;
    const skankConSeptima = Boolean(window.RitmicaDesdePatron?.pideSeptima?.(idiomGenreForRhythm));
    const pushSkank = (pitch, startStep, durationSteps, velocity) => {
      const clamped = Math.max(36, Math.min(84, pitch));
      skankNotes.push(typeof createMidiNote === "function"
        ? createMidiNote(clamped, startStep, durationSteps, velocity)
        : { pitch: clamped, startStep, durationSteps, velocity, selected: false });
    };
    for (let bar = 0; bar < genBarsSkank; bar += 1) {
      const barOffset = bar * SPB_SKANK;
      // ACORDE POR COMPÁS: seguir la progresión en vez de clavarse en el acorde inicial.
      const perBarRoot = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[bar]) : NaN;
      const barChordDelta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip))
        ? perBarRoot - chordRootForClip
        : 0;
      if (esSkaSkank && caraDelSkank === "ska-punk" && elCompasEsDeEstribillo(clipBaseBarDelSkank + bar, SPB_SKANK)) {
        escribirQuintasDePunk(skankRoot + barChordDelta - 12, barOffset, SPB_SKANK, (pasoDeCorchea) => azarSkank(bar, pasoDeCorchea), pushSkank);
        elClipLlevaQuintasDePunk = true;
        continue;
      }
      // LA MANO DE LA CANCIÓN (2026-12-07, manos-del-skank.js): en reggae el dibujo del chop lo pone la mano que sacó la
      // canción y cambia en el estribillo; en los demás géneros, el contratiempo de siempre.
      const manoDelCompas = window.GuitarrasDeClip.manosDelSkank?.golpesDelCompas?.({ genero: idiomGenreForRhythm, cara: caraDelSkank,
        compasAbsoluto: clipBaseBarDelSkank + bar, esEstribillo: elCompasEsDeEstribillo(clipBaseBarDelSkank + bar, SPB_SKANK) }) || null;
      const golpesDelCompas = manoDelCompas ? manoDelCompas.golpes
        : skankSteps.map((pasoDelChop) => ({ paso: pasoDelChop, duracion: stabDurationSteps, fuerza: pasoDelChop === 10 ? 1.06 : 1.0, rebote: false }));
      if (manoDelCompas) manoDelClip = manoDelCompas.mano;
      if (manoDelCompas && golpesDelCompas.length > 5) elClipLlevaManoDensa = true;
      // El golpe que define el compás (la "y" del 3 o, en el dos-y-cuatro, el 4): ese no se salta nunca.
      const pasoDelGolpeFuerte = manoDelCompas ? golpesDelCompas.reduce((fuerte, golpe) => (golpe.fuerza > fuerte.fuerza ? golpe : fuerte), golpesDelCompas[0]).paso : 10;
      for (const golpe of golpesDelCompas) {
        const step = golpe.paso;
        // La "y" del 3 marca un pelín más (upbeat fuerte del skank); jitter leve
        // para que no suene a secuenciador.
        const acento = golpe.fuerza;
        // SKA: los chops añadidos en tiempo fuerte (4,8,12) van FANTASMA — el offbeat (2,6,10,14)
        // sigue mandando (el sello del skank). Reggae no tiene chops en tiempo fuerte.
        const chopFantasma = esSkaSkank && (step % 4 === 0) ? 0.68 : 1.0;
        const sorteo = manoViva ? azarSkank(bar, step) : 0.5;
        // HUECO OCASIONAL: el guitarrista se salta un chop de vez en cuando y ese
        // silencio es parte del groove. NUNCA la "y" del 3 (step 10), que es la que
        // define el skank — quitarla sí sonaría a fallo, no a intención.
        if (manoViva && step !== pasoDelGolpeFuerte && !golpe.rebote && sorteo > 0.93) continue;
        // El jitter pasa de ±1 (inaudible, un tic) a ±6: es la respiración de la mano.
        const velJitter = manoViva ? Math.round((sorteo - 0.5) * 12) : (((step + bar) % 3) - 1);
        const skankVel = Math.max(1, Math.round(baseSkankVel * acento * chopFantasma) + velJitter);
        const terceraCompasSkank = window.UtilesDeClipMidi.acordeDiatonicoDesde(skankRoot + barChordDelta, terceraSkank, 10).tercera;
        // Disposición del acorde por clip (ver voicingSkank): mismas notas, otro reparto.
        const alturaTercera = skankRoot + barChordDelta + terceraCompasSkank + (voicingSkank === 1 ? 12 : 0);
        // La quinta del GRADO (2026-11-05, F2): +7 fijo daba quinta justa sobre el grado disminuido (el vi de dórico) y
        // FuerteEsAcorde la bajaba después en cada contratiempo (476 por canción en reggae lovers).
        const quintaCompasSkank = Number(window.UtilesDeClipMidi.acordeDiatonicoDesde(skankRoot + barChordDelta, terceraSkank, 10).quinta);
        const alturaQuinta = skankRoot + barChordDelta + (quintaCompasSkank === 6 || quintaCompasSkank === 8 ? quintaCompasSkank : 7) - (voicingSkank === 2 ? 12 : 0);
        // El rebote es la púa subiendo: roza las cuerdas agudas, sin la fundamental.
        if (!golpe.rebote) pushSkank(skankRoot + barChordDelta, step + barOffset, golpe.duracion, skankVel);
        pushSkank(alturaTercera, step + barOffset, golpe.duracion, Math.round(skankVel * 0.9));
        pushSkank(alturaQuinta, step + barOffset, golpe.duracion, Math.round(skankVel * 0.85));
        // La séptima de soul cuando la cara la pide (lovers rock, 10-29): el skank de Londres lleva m7 y maj7.
        if (skankConSeptima) {
          const septimaSkank = window.UtilesDeClipMidi.acordeDiatonicoDesde(skankRoot + barChordDelta, terceraSkank, 10).septima;
          if (Number.isFinite(Number(septimaSkank)) && !golpe.rebote) pushSkank(skankRoot + barChordDelta + Number(septimaSkank), step + barOffset, golpe.duracion, Math.round(skankVel * 0.75));
        }
      }
    }
    // El eco lanzado del dub (asiandub, raggamuffin, jungle) vive con las manos: manos-del-skank.js.
    window.GuitarrasDeClip.manosDelSkank?.lanzarElChopAlEco?.({ genero: idiomGenreForRhythm, notasDelSkank: skankNotes, compases: genBarsSkank,
      pasosPorCompas: SPB_SKANK, compasBase: clipBaseBarDelSkank, escribirNota: pushSkank });
    midiClip.notes = skankNotes;
    // Las ocho corcheas del estribillo son la figura: el tope de ataques del acompañamiento (5) las dejaba en 0, 4, 8, 10 y 12.
    // …y los rebotes de la mano doble son la mano: sin esto el tope dejaba el doble en un contratiempo cojo.
    midiClip.__figuraQueNoSeRalea = elClipLlevaQuintasDePunk || elClipLlevaManoDensa;
    midiClip.length = genBarsSkank * SPB_SKANK;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "SkankPattern", role: "rhythm", mano: manoDelClip });
    return true;
  }

  function generarPompeGypsy(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB_POMPE = window.STEPS || 16;
    const clipBarsPompe = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_POMPE)
      || 1
    ));
    const genBarsPompe = window.BucleDeClip.compasesAEscribir(clipBarsPompe, chordRootPerBarForClip);
    const minorPompe = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "minor"));
    const thirdPompe = minorPompe ? 3 : 4;
    const sextaPompe = (() => {
      try {
        const grados = (typeof window.gradosParaJuzgarAfinacion === "function") ? window.gradosParaJuzgarAfinacion("laPompe") : null;
        const clases = new Set((Array.isArray(grados) ? grados : []).map((x) => (((Number(x) % 12) + 12) % 12)));
        // Sin sexta mayor en la escala NO se baja a la menor: pegada a la quinta hace un
        // racimo Sol–La♭ dentro del propio acorde (ficha de gypsyswing en menor: 96 racimos).
        // El acorde se queda en tríada: la pompe sin sexta sigue siendo pompe.
        if (clases.size && !clases.has(9)) return null;
      } catch (e) { window.RedDeFallos?.avisar(e, "laPompe: sexta diatónica"); }
      return 9;
    })();
    let baseRootPompe = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    while (baseRootPompe > 57) baseRootPompe -= 12;
    while (baseRootPompe < 45) baseRootPompe += 12;
    const pompeNotes = [];
    const pushPompe = (pitch, startStep, durationSteps, velocity) => {
      const clamped = Math.max(36, Math.min(84, pitch));
      pompeNotes.push(typeof createMidiNote === "function"
        ? createMidiNote(clamped, startStep, durationSteps, velocity)
        : { pitch: clamped, startStep, durationSteps, velocity, selected: false });
    };
    for (let bar = 0; bar < genBarsPompe; bar += 1) {
      const barOffset = bar * SPB_POMPE;
      const absBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip) + bar;
      const perBarRoot = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[bar])
        : NaN;
      const barChordDelta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip))
        ? perBarRoot - chordRootForClip
        : 0;
      const root = baseRootPompe + barChordDelta;
      const turnaround = (absBar % 8) === 7;
      for (const beatStep of [0, 4, 8, 12]) {
        const isBackbeat = beatStep === 4 || beatStep === 12;
        const vel = (isBackbeat ? 96 : 78) + ((absBar + beatStep) % 3 === 0 ? 4 : -2);
        // Golpe corto de acorde en cada pulso: "pompe" seco, no pad sostenido.
        // EL CHOP DE 2 Y 4, DE UN PASO (2026-11-13, juez de caras: la carta pide «en 4 y 12 dur ≤1 y velocity ≥ la de 0 y 8»):
        // el 1 y el 3 dejan sonar el grave, el 2 y el 4 cortan en seco — es lo que hace que la pompe sea batería.
        const durDelGolpe = isBackbeat ? 1 : 2;
        pushPompe(root, barOffset + beatStep, durDelGolpe, vel);
        pushPompe(root + window.UtilesDeClipMidi.acordeDiatonicoDesde(root, thirdPompe, 10).tercera, barOffset + beatStep, durDelGolpe, Math.round(vel * 0.86));
        pushPompe(root + 7, barOffset + beatStep, durDelGolpe, Math.round(vel * 0.82));
        // La 6ª — el color m6/6 que define el voicing manouche (auditoría 07-17: la
        // tríada pelada sonaba a folk, no a manouche). Suave, por encima de la 5ª.
        // SEXTA DIATÓNICA (2026-09-07, ficha de gypsyswing en húngara: 26 % fuera, todo la
        // sexta mayor fija sobre una escala con sexta menor). El acorde de sexta es el
        // sonido de la pompe, pero la sexta es la de la escala: mayor si está, si no menor.
        if (sextaPompe !== null) pushPompe(root + sextaPompe, barOffset + beatStep, durDelGolpe, Math.round(vel * 0.7));
        // Upstroke fantasma antes del siguiente pulso: da swing/manouche y variación. Solo en el compás que da la vuelta
        // (11-13, juez de caras: la carta pide 4 ataques por compás; con el fantasma en cada pulso eran 8 y la pompe dejaba
        // de ser el pulso limpio que hace de batería). El adorno se queda donde adorna: cerrando la frase.
        const ghostStep = beatStep + 3;
        if (turnaround && ghostStep < SPB_POMPE) {
          pushPompe(root + 12, barOffset + ghostStep, 1, 42);
          pushPompe(root + window.UtilesDeClipMidi.acordeDiatonicoDesde(root, thirdPompe, 10).tercera + 12, barOffset + ghostStep, 1, 34);
        }
        if (turnaround && beatStep === 12) {
          pushPompe(root + 10, barOffset + beatStep + 2, 1, 46);
          pushPompe(root + window.UtilesDeClipMidi.acordeDiatonicoDesde(root, thirdPompe, 10).tercera + 12, barOffset + beatStep + 3, 1, 36);
        }
      }
    }
    midiClip.notes = pompeNotes;
    midiClip.length = genBarsPompe * SPB_POMPE;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "LaPompePattern", role: "rhythm" });
    return true;
  }

  // LA CONFESIÓN RESPIRA POR FRASES (2026-12-25, juez: BUCLE de la guitarra, y su carta pide 6-8 ataques por compás y daba 5).
  // Es la guitarra sola: el p-i-m-a de principio a fin era un solo ritmo, y el director de frase lo raleaba a cinco golpes
  // para dejar sitio a la voz. Cada cuatro compases: la balada, la síncopa suave, el arpegio ondulante y un compás que se deja sonar.
  const fraseDeLaConfesion = ([balada, ondulante, sincopa]) => [balada, sincopa, ondulante,
    ['R', null, 'q', null, 't', null, 'o', null, 'B', null, 't', null, null, null, null, null]];

  // LA NANA SE MECE (2026-12-26, juez: BUCLE de la guitarra). El mismo dibujo en todos los compases, raleado a cinco golpes, era
  // un metrónomo; quien canta una nana la mece de dos en dos y al cuarto compás deja sonar la cuerda. Mismos cinco o seis dedos.
  const FRASE_DE_LA_NANA = [
    ['R', null, null, null, 'q', null, 't', null, 'B', null, null, null, 't', null, null, null],
    ['R', null, null, null, 't', null, 'q', null, 'B', null, null, null, 'q', null, 'o', null],
    ['R', null, null, null, 'q', null, 'o', null, 'B', null, 't', null, 'q', null, null, null],
    ['R', null, null, null, 'q', null, null, null, 't', null, null, null, null, null, null, null]];

  // EL RASGUEO DE LA CANCIÓN LUMINOSA (2026-12-26, juez de caras: la carta de cancion-luz pide «guitarra de acero rasgueada a
  // corcheas, D-DU-UDU, ≥6 ataques por compás» y sonaba un punteo Travis raleado a cinco). Abajo, abajo-arriba, arriba-abajo-
  // arriba: la mano no para y calla el tres. Abajo barre el acorde entero; arriba, solo las cuerdas agudas y más flojo. La mano
  // de verdad no repite un compás clavado: la frase es de cuatro, el cuarto empuja a la siguiente, el estribillo llena el hueco
  // del primer tiempo y el último añade la semicorchea que lanza; en el break deja sonar un acorde por blanca. Pasos del golpe; a negras baja, a contratiempo sube.
  const RASGUEOS_DE_LA_CANCION = {
    estrofa: [[0, 4, 6, 10, 12, 14], [0, 4, 6, 8, 10, 14], [0, 4, 6, 10, 12, 14], [0, 2, 4, 6, 8, 12, 14]],
    estribillo: [[0, 2, 4, 6, 10, 12, 14], [0, 4, 6, 8, 10, 12, 14], [0, 2, 4, 6, 10, 12, 14], [0, 2, 4, 6, 8, 10, 12, 14]],
    break: [[0, 8], [0, 8], [0, 8], [0, 8, 14]],
    ultimo: [[0, 2, 4, 6, 10, 12, 14], [0, 2, 6, 8, 10, 12, 14], [0, 4, 6, 7, 8, 12, 14], [0, 2, 4, 6, 8, 10, 12, 14, 15],
      [0, 2, 4, 6, 7, 10, 12, 14], [0, 4, 6, 8, 10, 11, 12, 14], [0, 2, 4, 7, 8, 10, 12, 14], [0, 2, 4, 6, 8, 10, 11, 12, 14, 15]],
    cierre: [[0, 6, 8, 12], [0, 4, 8, 14], [0, 6, 8, 12], [0, 8]],
  };
  function rasguearLaCancion(notas, { compas, compasAbsoluto, raiz, tercera, pasosPorCompas, crearNota }) {
    const fase = String(window.getAutoComposerPhaseAtBar?.(compasAbsoluto)?.key || '').toLowerCase();
    const papel = fase === 'break' ? 'break' : fase === 'outro' ? 'cierre' : /final/.test(fase) ? 'ultimo' : /peak|drop|chorus/.test(fase) ? 'estribillo' : 'estrofa';
    const vueltas = RASGUEOS_DE_LA_CANCION[papel];   // el último estribillo da ocho compases distintos: son 28 seguidos
    const manos = vueltas[compasAbsoluto % vueltas.length].map((paso) => [paso, paso % 4 === 0]);
    const terceraAlta = tercera + 12 <= 64 ? tercera + 12 : tercera;   // debajo de la voz: por encima del Mi4 se mete en su sitio
    manos.forEach(([paso, haciaAbajo], golpe) => {
      const acento = paso === 4 || paso === 12 ? 6 : 0;   // el 2 y el 4, que aquí hacen de caja
      const cuerdas = haciaAbajo ? [raiz, raiz + 7, terceraAlta] : [raiz + 7, terceraAlta];
      const siguiente = manos[golpe + 1] ? manos[golpe + 1][0] : pasosPorCompas;
      const fuerza = (haciaAbajo ? 56 : 42) + acento + ((compasAbsoluto * 3 + paso) % 5);
      cuerdas.forEach((altura, voz) => notas.push(crearNota(altura, compas * pasosPorCompas + paso, Math.min(papel === 'break' || papel === 'cierre' ? 7 : 3, siguiente - paso), fuerza - voz * 3)));
    });
  }

  function generarFingerpickingAcustico(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    // FINGERPICKING DE CANTAUTOR (2026-08-06, "mejóralo mucho"): la guitarra que acompaña
    // tocaba DÍADAS A PLOMO (raíz+quinta juntas cada pulso, RhythmPattern genérico) — una
    // canción de autor se acompaña con la mano derecha: PULGAR alternado en el pulso
    // (raíz/quinta grave) y los dedos i-m-a arpegiando tercera/quinta/octava entre medias,
    // siguiendo el acorde diatónico del compás. Tres patrones clásicos sorteados por clip
    // (estable dentro de la canción). Las duraciones van largas a propósito: la campana de
    // nylon (NYLON_RING_SEC) deja resonar cada cuerda como en el instrumento real.
    const SPB_FP = window.STEPS || 16;
    const clipBarsFp = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_FP) || 1));
    const genBarsFp = Math.min(clipBarsFp, 16);
    const seedFp = (typeof window.UtilesDeClipMidi.semillaEstableDeVariante === 'function') ? window.UtilesDeClipMidi.semillaEstableDeVariante(clip, 'guitar_rhythm') : 7;
    //  R=raíz (pulgar) · B=bajo alterno (quinta grave, pulgar) · t=tercera · q=quinta · o=octava
    const PATRONES_FP = [
      ['R', null, 'q', null, 't', null, 'o', null, 'B', null, 't', null, 'q', null, 'o', null],   // balada alterna (p-i-m-a)
      ['R', null, 't', null, 'q', null, 't', null, 'B', null, 'q', null, 'o', null, 'q', null],   // arpegio ondulante
      ['R', null, null, 'q', 't', null, 'o', null, 'B', null, 'q', null, 't', null, null, 'q'],   // con síncopa suave
      // + dos patrones (2026-09-03, "rehaz acústico con fingerpicking"):
      ['R', null, 'q', 't', 'B', null, 'q', 't', 'R', null, 'q', 'o', 'B', null, 'q', 't'],       // Travis: pulgar alterno con pellizco (Merle/Dylan)
      ['R', 't', 'q', 'o', 'q', 't', 'R', 't', 'B', 't', 'q', 'o', 'q', 't', 'B', 't'],           // arpegio continuo en seis (la nana, el vals lento)
    ];
    // La CARA elige el patrón (2026-09-03): las que empujan (protesta), al Travis; nana y confesión llevan su frase de cuatro
    // compases, el romance su tres en tres y la canción luminosa no puntea, rasguea (12-26, arriba).
    const caraFp = String(window.state?.autoComposerSongRecipe?.name || '').toLowerCase();
    // EL ROMANCE (2026-12-07, «arregla acústico romance»; carta: arpegios de tres en tres con el bajo en el 1). El motor no
    // tiene compás de 3/4 (el compás son 16 pasos), así que el arpegio rueda de tres en tres sobre las semicorcheas —prima,
    // segunda y tercera cuerda, como en la pieza— y el pulgar solo apoya el primer tiempo. El grupo de tres cruza los
    // tiempos del compás y da el vaivén de tresillo sin cambiar de compás.
    const PATRON_DEL_ROMANCE = ['R', 'q', 't', 'o', 'q', 't', 'o', 'q', 't', 'o', 'q', 't', 'o', 'q', 't', 'o'];
    // …Y EN EL BREAK, A LA MITAD (2026-12-08, juez: SIN-RESPIRO, el tramo más quieto al 61 % del más lleno). La guitarra no
    // paraba nunca: 16 notas en el break igual que en el final. El guitarrista del romance no cambia de dibujo en la parte
    // tranquila, lo ralentiza: el mismo tres en tres, a corcheas.
    const PATRON_DEL_ROMANCE_EN_EL_BREAK = ['R', null, 'q', null, 't', null, 'o', null, 'q', null, 't', null, 'o', null, 'q', null];
    const compasDeInicioFp = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    const patronDelCompasFp = (bar) => (caraFp === 'nana' ? FRASE_DE_LA_NANA[(compasDeInicioFp + bar) % 4] : caraFp === 'confesion' ? fraseDeLaConfesion(PATRONES_FP)[(compasDeInicioFp + bar) % 4] : caraFp === 'romance'
      && String(window.getAutoComposerPhaseAtBar?.(compasDeInicioFp + bar)?.key || '').toLowerCase() === 'break'
      ? PATRON_DEL_ROMANCE_EN_EL_BREAK : (caraFp === 'romance' && window.RiffDeBajoDeCancion?.vueltaDelRomance?.(compasDeInicioFp + bar)) || patronFp);   // la última vuelta: cierre-de-la-ultima-vuelta.js
    const patronFp = caraFp === 'romance' ? PATRON_DEL_ROMANCE
      : (caraFp === 'protesta' ? PATRONES_FP[[3, 2, 3][Math.abs(seedFp) % 3]]
        : PATRONES_FP[Math.abs(seedFp) % PATRONES_FP.length]);
    const notasFp = [];
    const mkFp = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    for (let bar = 0; bar < genBarsFp; bar += 1) {
      let raiz = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : (Number(chordRootForClip) || 48);
      while (raiz > 52) raiz -= 12;      // el pulgar vive en los bordones (E2..E3)
      while (raiz < 40) raiz += 12;
      const acordeFp = (typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function') ? window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, 3, 10) : null;
      const tercera = raiz + (Number(acordeFp && acordeFp.tercera) || 4);
      // REGISTRO DE ACOMPAÑANTE (2026-08-07, oído: "melodías un poco disonantes en
      // acústicos"): los dedos sonaban una octava arriba = EL MISMO registro que la
      // guitarra que canta y la flauta (E4 contra F4, 2ª menor sostenida). El
      // acompañamiento va DEBAJO del cantante: dedos en el registro del pulgar
      // (43-59) y solo la prima asoma a la octava. El roce residual queda a 9ª
      // menor cruzando octava — el color normal de una guitarra bajo una voz.
      const notaDe = (rol) => {
        if (rol === 'R') return raiz;
        if (rol === 'B') return raiz + 7 - 12 >= 38 ? raiz + 7 - 12 : raiz + 7;   // quinta grave (bajo alterno)
        if (rol === 't') return tercera;           // la tercera, pegada al pulgar
        if (rol === 'P') return window.RiffDeBajoDeCancion?.bordonDePasoHacia?.(chordRootPerBarForClip?.[bar + 1] ?? chordRootPerBarForClip?.raizTrasElClip, raiz) ?? raiz;   // bordón de paso
        if (rol === 'q') return raiz + 7;
        return raiz + 12;                          // 'o': la octava (la prima ya no invade a la voz)
      };
      if (caraFp === 'cancion-luz') { rasguearLaCancion(notasFp, { compas: bar, compasAbsoluto: compasDeInicioFp + bar, raiz, tercera, pasosPorCompas: SPB_FP, crearNota: mkFp }); continue; }
      const patronDelCompas = patronDelCompasFp(bar);
      for (let paso = 0; paso < Math.min(SPB_FP, patronDelCompas.length); paso += 1) {
        const rol = patronDelCompas[paso];
        if (!rol) continue;
        const esPulgar = rol === 'R' || rol === 'B' || rol === 'P';
        // El pulgar apoya; los dedos cantan bajito y ondulan con la posición (nunca metrónomo).
        const velFp = esPulgar
          ? 62 + ((seedFp >> (bar % 4)) & 7)
          : 44 + ((paso * 5 + bar * 3 + seedFp) % 11);
        notasFp.push(mkFp(notaDe(rol), bar * SPB_FP + paso, esPulgar ? 3 : 2, velFp));   // ligaduras más cortas: menos solape con la voz
      }
    }
    if (notasFp.length < 4) return false;
    midiClip.notes = (typeof window.applySharedPhraseArcToClipNotes === 'function')
      ? window.applySharedPhraseArcToClipNotes(notasFp, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: SPB_FP, role: 'accomp' })
      : notasFp;
    midiClip.length = genBarsFp * SPB_FP;
    // El arpegio del romance ES la pieza: el director no le quita golpes para dejar sitio (se quedaba en 5 de 16). Tampoco al de la confesión.
    // …ni el rasgueo de la canción luminosa ni el mecido de la nana.
    if (/^(romance|confesion|cancion-luz|nana)$/.test(caraFp)) midiClip.__figuraQueNoSeRalea = true;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'FingerpickingAcustico', role: 'rhythm' });
    return true;
  }

  const FIGURAS_DEL_CHANK = [
    { nombre: 'clasica', pasos: [0, 2, 3, 6, 8, 10, 11, 14], fuertes: [2, 6, 10, 14] },      // el scratch sincopado
    { nombre: 'contratiempo', pasos: [2, 3, 6, 7, 10, 11, 14, 15], fuertes: [2, 6, 10, 14] }, // todo fuera del tiempo
    { nombre: 'dos-y-cuatro', pasos: [0, 3, 4, 7, 8, 11, 12, 15], fuertes: [4, 12] },         // la semicorchea previa empuja al backbeat
    { nombre: 'escasa', pasos: [0, 6, 8, 14], fuertes: [6, 14] },                              // cuatro golpes y aire
  ];
  function figuraDelChankDeLaCancion(clip) {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // Recorrido con paso 3 sobre cuatro figuras: cuatro canciones SEGUIDAS cualesquiera tocan las cuatro (la bolsa
    // barajada por tandas repetía en la frontera: medido, canciones 3 y 4 con la misma figura).
    const esTeclado = /^(keys|chords|organ|clav)/.test(String((clip && (clip.trackId || clip.track)) || '').toLowerCase());
    return FIGURAS_DEL_CHANK[(cancion * 3 + (esTeclado ? 2 : 0)) % FIGURAS_DEL_CHANK.length];
  }

  // Los golpes de la figura que caben en el tope del papel (el director de frase deja 5 al que acompaña y 3 al que
  // responde). Orden de quién se queda —con la clásica da el de siempre: 2,6,10,14,11,3,8,0 y, si responde, 10,14,11—:
  // los fuertes, luego la síncopa de semicorchea (los pasos impares, de atrás adelante) y por último lo demás; si
  // responde, la segunda mitad del compás antes que la primera.
  function pasosDelChankDentroDelTope(figura, golpesMaximos, pasosPorCompas) {
    if (figura.pasos.length <= golpesMaximos) return figura.pasos;
    const fuertes = new Set(figura.fuertes);
    const categoria = (paso) => (fuertes.has(paso) ? 0 : (paso % 2 === 1 ? 1 : 2));
    const orden = (a, b) => (categoria(a) - categoria(b)) || (categoria(a) === 0 ? a - b : b - a);
    const mitad = pasosPorCompas / 2;
    const prioridad = golpesMaximos <= 3
      ? figura.pasos.slice().sort((a, b) => ((a < mitad) - (b < mitad)) || orden(a, b))
      : figura.pasos.slice().sort(orden);
    return prioridad.slice(0, golpesMaximos).sort((a, b) => a - b);
  }

  function generarChucking(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, SPB_CHANK, genBarsChank, rootChank, terceraChank }) {
    const contratiempos = new Set([2, 6, 10, 14]);
    const notas = [];
    const nuevaNota = (altura, paso, velocidad, apagada) => {
      const nota = typeof createMidiNote === 'function' ? createMidiNote(Math.max(40, Math.min(84, altura)), paso, 1, velocidad)
        : { pitch: Math.max(40, Math.min(84, altura)), startStep: paso, durationSteps: 1, velocity: velocidad, selected: false };
      if (apagada) nota.deadNote = true;
      return nota;
    };
    for (let compas = 0; compas < genBarsChank; compas += 1) {
      const desplazamiento = compas * SPB_CHANK;
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)]) : NaN;
      const delta = (Number.isFinite(raizDelCompas) && Number.isFinite(chordRootForClip)) ? (raizDelCompas - chordRootForClip) : 0;
      const raiz = rootChank + delta;
      const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, terceraChank, 10);
      const compasAbsoluto = (Number(clip && clip.startBar) || 0) + compas;
      for (let paso = 0; paso < SPB_CHANK; paso += 1) {
        const mano = Math.round(vidaDeLaNota('chank-mano', compasAbsoluto, paso) * 8) - 4;
        if (contratiempos.has(paso)) {
          for (const altura of [raiz, raiz + acorde.tercera, raiz + acorde.septima]) notas.push(nuevaNota(altura, desplazamiento + paso, 100 + mano, false));
        } else {
          // La semicorchea apagada: más floja en el tiempo (la cuenta) que en la «e» y la «a» (el rasgueo que empuja).
          notas.push(nuevaNota(raiz + acorde.tercera, desplazamiento + paso, (paso % 4 === 0 ? 52 : 60) + mano, true));
        }
      }
    }
    midiClip.notes = notas;
    midiClip.length = genBarsChank * SPB_CHANK;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "FunkChucking", role: "rhythm" });
    return true;
  }

  function generarChankFunk(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    // CHANK de funk: acordes CORTOS, picados y muteados (raíz+3ª+7ª) en un patrón de 16avos
    // SINCOPADO con acento a CONTRATIEMPO — el "scratch" rítmico que define la guitarra funk
    // (el chank del disco y del funk). ~12% de rasgueos débiles se callan (respiración). Acorde por compás.
    // Flag FUNK_CHANK (inlineado el 2026-10-16: siempre activo) = false. (Auditoría 2026-07-08: el comentario prometía
    // este opt-out pero el gate no lo leía — knob fantasma; ahora es real.)
    const SPB_CHANK = window.STEPS || 16;
    const clipBarsChank = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_CHANK) || 1));
    const genBarsChank = window.BucleDeClip.compasesAEscribir(clipBarsChank, chordRootPerBarForClip);
    const minorChank = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "minor"));
    const terceraChank = minorChank ? 3 : 4;
    let rootChank = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    while (rootChank > 62) rootChank -= 12;
    while (rootChank < 50) rootChank += 12;
    // LA FIGURA DEL CHANK SALE POR CANCIÓN (2026-11-19, detector de fórmulas: la rítmica de funk y soul tocaba
    // 0,2,3,6,8,10,11,14 en el pico de las cuatro canciones de cada tanda, y las teclas de funk —que también escriben
    // chank— el mismo recorte, ..x...x...xx..x.). Cuatro figuras del idioma, las mismas que ya tenía funkrock en su mano
    // derecha; la canción saca una (por su número: ?n= suena igual) y la mantiene entera: la
    // figura es el pulso de la canción y no cambia de compás a compás. Las teclas sacan otra, para no doblar a la guitarra.
    // EL CHUCKING DE LA CARA (2026-11-20, juez de caras: disco-funk pide «guitarra rítmica chucking a semicorcheas» y
    // salía con 4 ataques por compás; el usuario: «procede como más óptimo»). La mano derecha no para —las dieciséis
    // semicorcheas— pero solo los contratiempos son acorde: el resto son cuerdas apagadas (deadNote, las muestras de
    // ghost notes reales) flojas y de una sola cuerda, que llevan el pulso sin llenar la mezcla. Es la figura de la cara
    // entera y no se recorta al tope del papel (va como ostinato de idioma, ver acabado-saneo-y-registro).
    const recetaDelChank = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const esChucking = recetaDelChank.chankChucking === true && String((clip && (clip.trackId || clip.track)) || '').toLowerCase() === 'guitar_rhythm';
    if (esChucking) return generarChucking(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, SPB_CHANK, genBarsChank, rootChank, terceraChank });
    const figuraChank = figuraDelChankDeLaCancion(clip);
    const fuertesChank = new Set(figuraChank.fuertes);   // el que manda (en la clásica, el contratiempo)
    // EL CHANK ESCRIBE DENTRO DEL TOPE DE SU PAPEL (2026-11-05, F3 retiro 4; el usuario eligió «escribir ya dentro del
    // tope»). El director de frase deja 5 golpes al que acompaña y 3 al que responde, y borraba el resto por puntuación
    // (funk disco-funk: 1.370 notas por canción). Aquí elige el guitarrista: primero el contratiempo, que es el que manda,
    // luego la síncopa de semicorchea (la «a» del 3 y del 1) y por último los tiempos; si responde, la segunda mitad del
    // compás antes que la primera. Las notas siguen cortas: el chank es un golpe seco, no un acorde tenido.
    const golpesMaximosChank = window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99;
    const pasosChank = pasosDelChankDentroDelTope(figuraChank, golpesMaximosChank, SPB_CHANK);
    const chankNotes = [];
    const pushChank = (pitch, st, d, v) => {
      const pc = Math.max(40, Math.min(84, pitch));
      chankNotes.push(typeof createMidiNote === "function" ? createMidiNote(pc, st, d, v)
        : { pitch: pc, startStep: st, durationSteps: d, velocity: v, selected: false });
    };
    for (let bar = 0; bar < genBarsChank; bar += 1) {
      const off = bar * SPB_CHANK;
      const perBarRoot = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[Math.min(bar, chordRootPerBarForClip.length - 1)]) : NaN;
      const delta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip)) ? (perBarRoot - chordRootForClip) : 0;
      for (const st of pasosChank) {
        const fuerte = fuertesChank.has(st);
        // FUNK: que la guitarra PIQUE (el "scratch" percusivo = el corazón del groove). Antes
        // sonaba blanda (86/54, 12% dropout). Más pegada + más densa en los 16avos.
        if (!fuerte && vidaDeLaNota('chank-suelta', (Number(clip && clip.startBar) || 0) + bar, st) < 0.06) continue;
        const vel = (fuerte ? 104 : 70) + Math.round(vidaDeLaNota('chank-mano', (Number(clip && clip.startBar) || 0) + bar, st) * 8) - 4;
        const dChank = window.UtilesDeClipMidi.acordeDiatonicoDesde(rootChank + delta, terceraChank, 10);
        const voic = [rootChank + delta, rootChank + delta + dChank.tercera, rootChank + delta + dChank.septima];
        for (const p of voic) pushChank(p, off + st, 1, Math.max(28, vel));
      }
    }
    midiClip.notes = chankNotes;
    midiClip.length = genBarsChank * SPB_CHANK;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "FunkChank", role: "rhythm" });
    return true;
  }

  // EL CLAVINET TOCA SU RIFF, NO OTRO CHANK (2026-12-26; el usuario pidió «frescura, originalidad, variación o carácter»
  // género a género). Medido en una canción de funk: la guitarra, el clavinet y el órgano golpeaban ACORDES en los mismos
  // contratiempos (pasos 2, 6, 10 y 14 los tres) — tres instrumentos haciendo de uno. En el funk de verdad el clavinet es
  // una línea de UNA nota, a semicorcheas, que engrana con la guitarra: cae en el tiempo y en la «a», donde ella calla, y
  // se mueve entre la raíz, la quinta, la séptima y la octava con notas fantasma por medio. Cuatro riffs del idioma (sin
  // copiar ninguno conocido); la canción saca uno y lo mantiene, y una de cada tres canciones conserva el chank de antes.
  // Cada golpe: [paso, grado (0 raíz, 5 quinta, 7 séptima del acorde, 8 octava), ¿fantasma?].
  const RIFFS_DEL_CLAVINET = [
    [[0, 0], [3, 8], [4, 0, true], [7, 7], [8, 8], [11, 0], [12, 5, true], [13, 7], [15, 8]],
    [[0, 0], [1, 0, true], [3, 7], [4, 8], [7, 0], [9, 5], [11, 7], [12, 8], [15, 0, true]],
    [[0, 0], [3, 0, true], [4, 8], [5, 7], [8, 0], [9, 8, true], [11, 5], [12, 7], [15, 8]],
    [[0, 0], [1, 8], [4, 7], [7, 8], [8, 0, true], [9, 0], [12, 5], [13, 7, true], [15, 8]],
  ];
  function generarRiffDeClavinet(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const pasosPorCompas = Math.max(4, Math.round(Number(window.STEPS) || 0));
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // Los riffs están escritos a semicorcheas de 4/4; en otro compás, o en la canción que toca chank, no hay riff.
    if (RIFFS_DEL_CLAVINET[0].some(([paso]) => paso >= pasosPorCompas) || pasosPorCompas % 4 !== 0 || cancion % 3 === 0) return false;
    const riff = RIFFS_DEL_CLAVINET[cancion % RIFFS_DEL_CLAVINET.length];
    const compasesDelClip = Math.max(1, Math.round(Number(clip && clip.durationBars) || (Number(midiClip.length) / pasosPorCompas) || 1));
    const compasesAEscribir = window.BucleDeClip.compasesAEscribir(compasesDelClip, chordRootPerBarForClip);
    const esMenor = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || 'minor'));
    // El registro que muerde del clavinet: la raíz entre La#2 y La3, por debajo de la guitarra y encima del bajo.
    const SUELO_DE_LA_RAIZ = 46;
    const raizPedida = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    const raizBase = SUELO_DE_LA_RAIZ + ((((raizPedida - SUELO_DE_LA_RAIZ) % 12) + 12) % 12);
    const notas = [];
    for (let compas = 0; compas < compasesAEscribir; compas += 1) {
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)]) : NaN;
      const raiz = raizBase + ((Number.isFinite(raizDelCompas) && Number.isFinite(chordRootForClip)) ? (raizDelCompas - chordRootForClip) : 0);
      const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, esMenor ? 3 : 4, 10);
      const semitonosDelGrado = { 0: 0, 5: 7, 7: acorde.septima, 8: 12 };
      const compasAbsoluto = (Number(clip && clip.startBar) || 0) + compas;
      // El último compás de cada frase de cuatro suelta la segunda mitad: el riff respira y deja la vuelta a la banda.
      const cierraLaFrase = compasAbsoluto % 4 === 3;
      for (const [paso, grado, fantasma] of riff) {
        if (cierraLaFrase && paso >= pasosPorCompas / 2 + pasosPorCompas / 4) continue;
        if (fantasma && vidaDeLaNota('clavinet-fantasma', compasAbsoluto, paso) < 0.25) continue;   // no todas las fantasma, no siempre las mismas
        const mano = Math.round(vidaDeLaNota('clavinet-mano', compasAbsoluto, paso) * 10) - 5;
        const fuerza = (fantasma ? 56 : (paso % 4 === 0 ? 100 : 92)) + mano;
        const altura = Math.max(40, Math.min(76, raiz + semitonosDelGrado[grado]));
        notas.push(typeof createMidiNote === 'function' ? createMidiNote(altura, compas * pasosPorCompas + paso, 1, fuerza)
          : { pitch: altura, startStep: compas * pasosPorCompas + paso, durationSteps: 1, velocity: fuerza, selected: false });
      }
    }
    midiClip.notes = notas;
    midiClip.length = compasesAEscribir * pasosPorCompas;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'ClavinetRiff', role: 'rhythm' });
    return true;
  }

  // Las notas de la rítmica que suenan en cada compás del clip de la segunda guitarra (segundaGuitarraDoblaElRiff,
  // refresh-managed-clip-midi), en pasos de ESE clip. null o vacío si no se puede preguntar por compás (entonces se copia
  // el clip de la rítmica como antes).
  function notasDeLaRitmicaCompasACompas(clip, compasDelClip, pasosPorCompas) {
    if (typeof window.getActiveArrangementClipForTrack !== 'function' || typeof getMidiClip !== 'function') return null;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasDelClip + compas;
      const clipRitmica = window.getActiveArrangementClipForTrack('guitar_rhythm', compasAbsoluto * pasosPorCompas);
      const inicioRitmica = Math.round(Number(clipRitmica && clipRitmica.startBar) || 0);
      const duracionRitmica = Math.max(1, Math.round(Number(clipRitmica && clipRitmica.durationBars) || 1));
      if (!clipRitmica || compasAbsoluto < inicioRitmica || compasAbsoluto >= inicioRitmica + duracionRitmica) continue;
      const midiRitmica = clipRitmica.midiClipId ? getMidiClip(clipRitmica.midiClipId) : null;
      if (!midiRitmica || !Array.isArray(midiRitmica.notes)) continue;
      const desde = (compasAbsoluto - inicioRitmica) * pasosPorCompas;
      for (const nota of midiRitmica.notes) {
        const paso = Number(nota && nota.startStep) || 0;
        if (!nota || !Number.isFinite(Number(nota.pitch)) || paso < desde || paso >= desde + pasosPorCompas) continue;
        notas.push({ ...nota, startStep: paso - desde + compas * pasosPorCompas });
      }
    }
    return notas.sort((x, y) => (Number(x.startStep) || 0) - (Number(y.startStep) || 0));
  }

  window.GuitarrasDeClip = {
    notasDeLaRitmicaCompasACompas,
    elCompasEsDeEstribillo,
    manosDelSkank: null,   // lo rellena manos-del-skank.js, que se carga después
    generarSkank,
    generarPompeGypsy,
    generarFingerpickingAcustico,
    generarChankFunk,
    generarRiffDeClavinet,
    aplicarTecnicaDeGuitarraBanda,
  };
})();
