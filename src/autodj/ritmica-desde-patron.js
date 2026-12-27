/**
 * LA RÍTMICA DESDE EL PATRÓN · la otra ruta por defecto
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, la última familia que sale.
 * Cuerpo idéntico línea por línea.
 *
 * HERMANA DE `clip-notes-generico.js`: si aquella convierte el patrón del secuenciador en
 * notas para cualquier pista, esta lo hace para las RÍTMICAS —la guitarra, las teclas, lo
 * que acompaña a golpes— cuando el género no tiene un idioma propio que reclame la pista.
 *
 * NACE POR ENCIMA DEL TOPE DE 800 LÍNEAS, y es un acto consciente declarado en el commit:
 * son 864 líneas de UNA función, y el archivo no ha crecido ni una — se ha mudado. Partir
 * la función es un refactor de verdad, no una mudanza, y este troceo se ha sostenido
 * precisamente sobre no mezclar las dos cosas. Aquí queda aislada, que es justo lo que
 * hace falta para poder partirla el día que alguien vaya a tocarla.
 */
(function() {
  'use strict';

  // VIDA DE LA NOTA, SEMBRADA (2026-11-03, PLAN-DIEZ F5.2): la mano en la velocidad y el golpe que se suelta salen
  // de (pista, compás de la canción, paso), no del orden de las llamadas: la misma nota tiene la misma vida aunque
  // otra pista se escriba antes. Knob: AZAR_SEMBRADO = false → Math.random.
  const vidaDeLaNota = (...partes) => (window.Semillas ? window.Semillas.tiradaPorClave('ritmica-desde-patron', ...partes) : Math.random());

  // EL RIFF SE TRASLADA POR GRADOS, NO POR SEMITONOS (2026-10-24, F3 de la partitura vertical; sonda sobre FuerteEsAcorde en
  // rock: de las ~1.600 notas que corregía por canción, casi todas eran de ChugPattern — 204 terceras mayores sobre
  // acordes menores, 238 sextas cambiadas por séptimas en tiempo fuerte, 80+54 novenas). El riff de banda son saltos fijos
  // en semitonos pensados sobre la tónica, y se sumaban a la raíz de cada acorde: sobre el ii o el vi menor, el +4 caía
  // en la 3ª mayor y la correctora lo tapaba, cada acorde a su manera — el riff dejaba de ser reconocible. Un guitarrista
  // lo traslada por la ESCALA: la nota del riff se mueve tantos grados como la raíz del acorde. Las notas cromáticas del
  // riff (fuera de la escala) siguen moviéndose en semitonos. Knob: window.RIFF_POR_GRADOS = false.
  // La familia de la guitarra eléctrica de banda (power chord, plegado propio). Un solo dueño: la lee también
  // fuerte-es-acorde.js (el power chord del riff se respeta) por RitmicaDesdePatron.esGuitarraElectricaDeBanda.
  const GENEROS_GUITARRA_ELECTRICA = new Set([
    'rock', 'metal', 'punk', 'hardrock', 'grunge', 'indie', 'poprock',
    'funkrock', 'postpunk', 'emo', 'postrock', 'stonerrock',
  ]);

  function riffPorGrados(raizDelClip, saltoDelRiff, deltaDelAcorde) {
    const enSemitonos = raizDelClip + deltaDelAcorde + saltoDelRiff;
    if (window.RIFF_POR_GRADOS === false) return enSemitonos;
    const tonica = Number((window.state || {}).autoComposerPhraseRoot);
    // El riff se pensó sobre la TÓNICA: la referencia es la tónica en la octava de la raíz de este acorde, y el traslado,
    // los grados que hay de la tónica a esa raíz.
    const raizDelAcorde = raizDelClip + deltaDelAcorde;
    if (!Number.isFinite(tonica)) return enSemitonos;
    const raizDeReferencia = raizDelAcorde - ((((raizDelAcorde - Math.round(tonica)) % 12) + 12) % 12);
    deltaDelAcorde = raizDelAcorde - raizDeReferencia;
    if (!deltaDelAcorde) return enSemitonos;
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Number.isFinite(tonica) || !Array.isArray(intervalos) || intervalos.length < 5) return enSemitonos;
    const clases = [...new Set(intervalos.map((i) => (((Math.round(tonica) + Number(i)) % 12) + 12) % 12))].sort((a, b) => a - b);
    const grado = (altura) => {   // índice absoluto en la escala (octava × tamaño + posición), o null si no es de la escala
      const clase = ((Math.round(altura) % 12) + 12) % 12;
      const posicion = clases.indexOf(clase);
      return posicion < 0 ? null : Math.floor(Math.round(altura) / 12) * clases.length + posicion;
    };
    const alturaDeGrado = (indice) => {
      const octava = Math.floor(indice / clases.length);
      return octava * 12 + clases[((indice % clases.length) + clases.length) % clases.length];
    };
    const notaSobreLaReferencia = raizDeReferencia + saltoDelRiff;
    const gradoDeLaReferencia = grado(raizDeReferencia);
    const gradoDelAcorde = grado(raizDeReferencia + deltaDelAcorde);
    const gradoDeLaNota = grado(notaSobreLaReferencia);
    if (gradoDeLaReferencia === null || gradoDelAcorde === null || gradoDeLaNota === null) return enSemitonos;
    return alturaDeGrado(gradoDeLaNota + (gradoDelAcorde - gradoDeLaReferencia));
  }

  // LOS GÉNEROS CUYO ACORDE LLEVA SÉPTIMA (2026-09-02 soul y compañía; 2026-10-10 house y deephouse).
  // Una sola lista para las dos rutas de aquí y para los acordes tenidos de ritmicas-de-genero.js
  // (antes eran dos literales gemelos). House y deephouse entran por la radiografía del 10-10: 0 acordes
  // de séptima en 8 canciones —tríadas, quintas y díadas—, cuando el m7/m9 de Rhodes u órgano es justo
  // lo que hace sonar a house de hoy; deephouse ni con la cara «jazzy-deep». Knob propio para el A/B:
  // window.SEPTIMA_EN_HOUSE = false devuelve house y deephouse a la tríada.
  const GENEROS_CON_SEPTIMA = /^(soul|funk|gospel|rnb|disco|bossanova|lofi|neosoul|jazzfunk|acidjazz)$/;
  const HOUSE_CON_SEPTIMA = /^(house|deephouse)$/;
  // Y LAS CARAS QUE LA PIDEN (10-29, cartas de idioma): reggae no lleva séptima, pero su cara lovers es soul de Londres
  // —maj7, m7, ii-V— y salía con un 5-48 % de acordes de cuatro notas. La receta lo declara con `septima: true`, solo
  // para el género que suena (el colchón de otro género no hereda la cara).
  function caraPideSeptima(nombre) {
    const estado = window.state || {};
    if (nombre !== String(estado.autoComposerGenre || '').toLowerCase()) return false;
    return Boolean((estado.autoComposerSongRecipe || {}).septima === true);
  }
  function pideSeptima(genero) {
    const nombre = String(genero || '').toLowerCase();
    return GENEROS_CON_SEPTIMA.test(nombre) || (window.SEPTIMA_EN_HOUSE !== false && HOUSE_CON_SEPTIMA.test(nombre)) || caraPideSeptima(nombre);
  }
  // En house y deephouse el acorde MAYOR lleva la SEXTA, no la séptima mayor: la 7M queda a un semitono
  // de la raíz que dobla otra voz más arriba (A/B del 10-10: Lab-maj7 con su Sol contra el Lab tenido del
  // instrumento, 23 % de compases rozando en deephouse «sótano»; el mismo choque que el stab del 09-07,
  // resuelto igual: 6/9 en vez de maj7). La m7 y la séptima de dominante se quedan.
  function intervaloDeSeptima(genero, septima) {
    const intervalo = Number(septima);
    return intervalo === 11 && HOUSE_CON_SEPTIMA.test(String(genero || '').toLowerCase()) ? 9 : intervalo;
  }

  // LA MANO DEL BLUES POR CARA (sale de MANO_POR_CARA el 2026-11-19 para que la toque también el boogie, que se
  // escribía antes y no la miraba: las siete figuras de abajo eran letra muerta y la rítmica de las cuatro caras del
  // detector de fórmulas sonaba igual, ocho corcheas recortadas por el tope a x.x.x...x...x...).
  const MANO_DE_BLUES_POR_CARA = {
    'slow-blues':   [{ pasos: [0, 6, 8, 14], dur: 4, acentos: [0, 8] }, { pasos: [0, 8], dur: 7, acentos: [0] }],                  // doce por ocho: cada acorde pesa
    shuffle:        [{ pasos: [0, 3, 4, 7, 8, 11, 12, 15], dur: 2, acentos: [4, 12] }],                                            // el tresillo, sin más
    boogie:         [{ pasos: [0, 2, 4, 7, 8, 10, 12, 15], dur: 1, acentos: [4, 12] }],                                            // picado y rodante
    'soul-blues':   [{ pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] }, { pasos: [0, 6, 8, 14], dur: 3, acentos: [6, 14] }],      // backbeat, y su versión anticipada
    delta:          [{ pasos: [0, 6, 8], dur: 3, acentos: [0] }, { pasos: [0, 8], dur: 6, acentos: [0] }],                         // crudo y escaso: guitarra sola
    chicago:        [{ pasos: [0, 3, 4, 7, 8, 11, 12, 15], dur: 1, acentos: [4, 12] }],                                            // shuffle eléctrico con empuje
    'jump-blues':   [{ pasos: [0, 3, 4, 6, 7, 8, 11, 12, 14, 15], dur: 1, acentos: [4, 12] }],                                     // swing de big band, saltarín
  };

  // IDIOMA BLUES — la rítmica es el BOOGIE: la voz superior alterna 5ª y 6ª sobre la raíz (el "dum-da dum-da" de
  // Chicago/Texas). El raíz+quinta constante del pattern genérico sonaba a rock plano ("la que peor suena es la rítmica").
  // Cada compás sigue SU acorde del 12-bar (antes todo el clip de 2 compases repetía el acorde del inicio).
  //   LA FIGURA ES LA DE LA CARA (2026-11-19, detector de fórmulas: 4 de 4 caras con la misma rítmica). La 5ª cae en la
  // negra y la 6ª fuera de ella, sea cual sea la figura; la cara sin figura propia (blues-rock, shuffle-duro…) sigue con
  // las ocho corcheas de siempre. Con dos figuras, la segunda entra en el compás que cierra la frase, como la mano de
  // las otras bandas. El boogie es un ostinato del idioma y se toca entero (OSTINATOS_DE_IDIOMA): el shuffle es la
  // métrica del género, y recortado al tope de su papel quedaba en cinco golpes sin tresillo.
  const OCHO_CORCHEAS = [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [] }];
  function escribirBoogieDeBlues({ baseRoots, rhythmIdiomGenre, clipBaseBar, genBars, STEPS_PER_BAR, pushVoice }) {
    const boogieRootPitch = baseRoots.length ? baseRoots[0].rootPitch : 45;
    const bandComposerForBoogie = window.BandComposer || window._autoDjBandComposer;
    const chordOffsetAt = (absoluteBar) => {
      if (!bandComposerForBoogie || typeof bandComposerForBoogie.getBandChordOffsetForBar !== "function") return null;
      const off = bandComposerForBoogie.getBandChordOffsetForBar(rhythmIdiomGenre, absoluteBar);
      return Number.isFinite(off) ? off : null;
    };
    const caraViva = String((typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}).name : '') || '').toLowerCase();
    const figuras = (window.MANO_POR_CARA !== false && MANO_DE_BLUES_POR_CARA[caraViva]) || OCHO_CORCHEAS;
    const clipChordOffset = chordOffsetAt(clipBaseBar);
    for (let bar = 0; bar < genBars; bar += 1) {
      const barOffset = bar * STEPS_PER_BAR;
      const barMode = (clipBaseBar + bar) % 4;
      const barGain = barMode === 1 ? 1.0 : (barMode === 3 ? 0.82 : 0.92);
      const figura = figuras[barMode === 3 ? 1 % figuras.length : 0];
      const acentos = new Set(figura.acentos);
      const barChordOffset = chordOffsetAt(clipBaseBar + bar);
      const barRoot = (clipChordOffset != null && barChordOffset != null)
        ? boogieRootPitch + (barChordOffset - clipChordOffset)
        : boogieRootPitch;
      for (const paso of figura.pasos) {
        // Compases "abiertos": soltar alguna corchea débil → aire/groove.
        if (barMode === 3 && paso % 8 === 6 && vidaDeLaNota('boogie-suelta', clipBaseBar + bar, paso / 2) < 0.5) continue;
        const isDownbeat = paso % 4 === 0;
        const topInterval = isDownbeat ? 7 : 9; // 5ª en el pulso, 6ª fuera de él (boogie)
        const rootVelocity = Math.max(1, Math.round((isDownbeat ? 108 : (acentos.has(paso) ? 100 : 84)) * barGain));
        pushVoice(barRoot, paso + barOffset, figura.dur, rootVelocity);
        pushVoice(barRoot + topInterval, paso + barOffset, figura.dur, Math.round(rootVelocity * 0.8));
      }
    }
  }

  function generarRitmicaDesdePatron(midiClip, contexto) {
    const { clip, trackId, pattern, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto;
    // CHORD SYNC: usar chordRoot del BandComposer como baseNote. Antes
    // rhythm siempre usaba getTrackBaseNote=60 (C4) → cuando la progresion
    // iba a IV/V/vi el rhythm seguia en I → sonaba "banda de locos".
    // Ahora rhythm sigue la progresion: en IV toca F+C, en V toca G+D, etc.
    const chordBaseNote = chordRootForClip;
    populateMidiClipFromPattern(midiClip, pattern, chordBaseNote);

    // VOICE LEADING + POWER CHORDS:
    // (1) Para cada nota del pattern, ajustar la octava para minimizar
    //     distancia con la nota anterior (closest-inversion).
    // (2) Añadir la quinta (+7st) sobre cada root → power chord real.
    const notesSorted = (midiClip.notes || []).slice().sort((a, b) =>
      (Number(a.startStep) || 0) - (Number(b.startStep) || 0)
    );

    // RAÍZ de "el clip largo suena el mismo compás en bucle y no coincide con lo
    // pintado": el reproductor (track-step-trigger.js:98-102) REPITE el contenido
    // cada compás si las notas caben en 1 bar. La rítmica generaba SOLO 1 compás →
    // ese compás se repetía toda la longitud del clip pintado. Ahora generamos el
    // clip COMPLETO: cada compás replica el patrón con un VOICING distinto (rota
    // raíz+quinta / +octava / abierto) + acento de downbeats, y fijamos
    // midiClip.length = compases*16 para que el reproductor toque la secuencia
    // entera (lo que se ve = lo que suena). Hasta 8 compases distintos; clips más
    // largos repiten la frase de 8 (fraseo musical normal, no 1 compás plano).
    const STEPS_PER_BAR = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / STEPS_PER_BAR)
      || 1
    ));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const clipBaseBar = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));

    // Roots base (voice-led) de 1 compás, calculados una vez.
    const baseRoots = [];
    let prevRoot = null;
    for (const note of notesSorted) {
      if (!note || !Number.isFinite(note.pitch)) continue;
      let rootPitch = note.pitch;
      if (prevRoot !== null) {
        while (rootPitch - prevRoot > 6) rootPitch -= 12;
        while (rootPitch - prevRoot < -6) rootPitch += 12;
      }
      rootPitch = Math.max(24, Math.min(84, rootPitch));
      prevRoot = rootPitch;
      baseRoots.push({
        startStep: Number(note.startStep) || 0,
        durationSteps: Math.max(1, Number(note.durationSteps) || 1),
        baseVelocity: Number(note.velocity) || 80,
        rootPitch,
      });
    }

    // REGISTRO DE LA GUITARRA RÍTMICA (2026-08-15, oído: "las guitarras eléctricas suenan
    // finas"). Medido con eval:guitarras antes de tocar nada: la MEDIANA de guitar_rhythm
    // estaba en 68 (G#4) en metal, 59 (B3) en punk y 55 (G3) en rock. Un power chord vive
    // en E2-E3 (40-52), así que metal tocaba sus riffs DOS OCTAVAS por encima de su sitio:
    // por muy bien afinado que esté el ampli, ahí arriba una guitarra suena a mandolina.
    // El comentario de window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL ya avisaba ("guitar_rhythm NO obedece,
    // sigue llegando a 72") y explicaba por qué no se había arreglado: plegar nota a nota
    // ROMPE el voicing del acorde.
    //
    // Por eso esto no pliega notas: calcula UN desplazamiento común de octavas para todo
    // el clip y se lo aplica a cada raíz por igual. Los intervalos internos —y por tanto
    // el voicing y el voice-leading -recién calculados- sobreviven intactos; lo único que
    // cambia es en qué octava suena el conjunto. Se mueve por OCTAVAS (±12) y no por
    // semitonos para no tocar la armonía: el acorde sigue siendo el mismo.
    //
    // Solo se aplica a la rítmica de los géneros de guitarra eléctrica: los idiomas con
    // registro propio (blues, bossa, jazz, ska, flamenco, funk, balkan) ya han salido de
    // esta función por su rama antes de llegar aquí, pero el set explícito evita que un
    // género futuro herede un plegado que no le toca.
    // Ventana de la RAÍZ del power chord. La quinta se añade luego (+7), así que la voz
    // más aguda queda ~7 semitonos por encima de estos números.
    // Metal y stoner van una CUARTA por debajo del resto: su riff es el chug grave de las
    // cuerdas al aire (y en el mundo real, de afinaciones caídas), no el rasgueo de rock.
    // Con la ventana común de rock se quedaban en el borde superior —medido: mediana 58
    // tras el primer ajuste, con la raíz pegada a 51— y seguía sin sonar a muro.
    // El suelo no baja más para no meterse en el registro del bajo, que vive por debajo
    // de 45: dos instrumentos graves en la misma octava embarran en vez de sumar.
    const generoRitmicaRegistro = String(state.autoComposerGenre || '').toLowerCase();
    const esRiffGrave = /^(metal|stonerrock)$/.test(generoRitmicaRegistro);
    const RAIZ_RITMICA_MIN = esRiffGrave ? 36 : 40;   // C2 / E2
    const RAIZ_RITMICA_MAX = esRiffGrave ? 48 : 52;   // C3 / E3
    if (GENEROS_GUITARRA_ELECTRICA.has(generoRitmicaRegistro)
        && /rhythm/.test(String(trackId || '').toLowerCase())
        && baseRoots.length) {
      // La MEDIANA y no la media: un solo acorde suelto muy agudo no debe arrastrar al
      // resto del clip a bajar una octava que no le corresponde.
      const raicesOrdenadas = baseRoots.map((r) => r.rootPitch).sort((a, b) => a - b);
      const raizMediana = raicesOrdenadas[Math.floor(raicesOrdenadas.length / 2)];
      let desplazamientoOctavas = 0;
      while (raizMediana + desplazamientoOctavas * 12 > RAIZ_RITMICA_MAX && desplazamientoOctavas > -3) desplazamientoOctavas -= 1;
      while (raizMediana + desplazamientoOctavas * 12 < RAIZ_RITMICA_MIN && desplazamientoOctavas < 3) desplazamientoOctavas += 1;
      if (desplazamientoOctavas !== 0) {
        const semitonos = desplazamientoOctavas * 12;
        for (const raiz of baseRoots) raiz.rootPitch += semitonos;
      }
    }
    const rebuilt = [];
    // ESQUIVE DE LA MELODÍA TAMBIÉN EN LA RÍTMICA (2026-08-18). Al darle colchón armónico
    // a los orquestales, el choque de cinematic dejó de ser `chords × pad` y pasó a ser
    // `chords × instrument`: la rítmica sí sigue el acorde del compás, pero no sabe qué
    // canta la melodía encima, y cuando coinciden a semitono el roce se sostiene. Mismo
    // remedio ya validado en el pad y en el acompañamiento de clipNotes: la voz que roza
    // entra MUY floja, el acorde conserva sus notas. `pushVoice` es el punto único por el
    // que pasan TODAS las notas de esta rama, así que basta con ponerlo aquí.
    // (knob retirado el 2026-10-17: maduro, inlineado).
    // OJO: esta función NO recibe `trackLower` (solo trackId): usarlo daría undefined y el
    // esquive quedaría muerto sin avisar, que es el patrón que más veces ha mordido aquí.
    const pistaRitmica = String(trackId || '').toLowerCase();
    const esAcompanamientoRitmico = /^(chords|keys|pad|strings|organ|guitar_rhythm|rhythm)/.test(pistaRitmica);
    const esquivarEnRitmica = esAcompanamientoRitmico;
    const rozaMelodiaRitmica = esquivarEnRitmica
      ? window.UtilesDeClipMidi.construirDetectorDeRoceConMelodia(window.UtilesDeClipMidi.VOCES_CANTANTES)
      : () => false;
    if (esquivarEnRitmica) {
      midiClip.__esquivaMelodia = true;
      midiClip.__esquiveDeLeadVersion = Number(rozaMelodiaRitmica.versionMelodias) || 0;
    }
    const compasBaseRitmica = Math.round(Number(clip.startBar) || 0);
    const pushVoice = (pitch, startStep, durationSteps, velocity) => {
      const clamped = Math.max(24, Math.min(96, pitch));
      let vel = velocity;
      if (esquivarEnRitmica) {
        const compasAbs = compasBaseRitmica + Math.floor((Number(startStep) || 0) / (window.STEPS || 16));
        if (rozaMelodiaRitmica(clamped, compasAbs)) vel = Math.max(12, Math.round((Number(vel) || 80) * 0.35));
      }
      if (typeof createMidiNote === "function") {
        rebuilt.push(createMidiNote(clamped, startStep, durationSteps, vel));
      } else {
        rebuilt.push({ pitch: clamped, startStep, durationSteps, velocity: vel, selected: false });
      }
    };
    // IDIOMA BLUES — la rítmica es el BOOGIE shuffle: corcheas con la voz superior
    // alternando 5ª y 6ª sobre la raíz (el "dum-da dum-da" de Chicago/Texas). El
    // raíz+quinta constante del pattern genérico sonaba a rock plano ("la que peor
    // suena es la rítmica"). Cada compás sigue además SU acorde del 12-bar (antes
    // todo el clip de 2 compases repetía el acorde del inicio).
    const rhythmIdiomGenre = String(state.autoComposerGenre || "").toLowerCase();
    if (rhythmIdiomGenre === "blues") {
      escribirBoogieDeBlues({ baseRoots, rhythmIdiomGenre, clipBaseBar, genBars, STEPS_PER_BAR, pushVoice });
      midiClip.notes = rebuilt;
      midiClip.length = genBars * STEPS_PER_BAR;
      normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BluesBoogiePattern", role: "rhythm" });
      return true;
    }
    // DIÁLOGO LEAD↔RÍTMICA: onsets fuertes del lead que la rítmica respeta dejándoles
    // hueco (solo quita rasgueos DÉBILES que caen encima — call-response embrionario).
    // La lectura vive ahora en leadAtacaEnPaso (detalle por compás con plano de
    // respaldo).
    // MURO PUNK/METAL → CHUGS CON HUECO (la mitad composicional del fix del
    // muro, ver banda-muro-aplastado): los onsets heredados del riff llenaban
    // el compás con duraciones legato → pared sin ataques. Aquí la rítmica se
    // escribe con PATRONES idiomáticos por compás: chug picado (dur 1, el
    // palm-mute del strum remata el hueco), GALOPE (corchea+2 semicorcheas,
    // la firma del metal), half-time stomp y stops que respiran. Punk: 8ths
    // con empuje offbeat y el stop de final de compás.
    // EL RESTO DE LAS BANDAS TAMBIÉN TIENE MANO DERECHA (2026-08-30, oído: "las guitarras
    // suenan a metralletas, no tienen estilo, suenan todo parecido, los subgéneros no se
    // entienden"). Metal y punk SÍ tenían patrones idiomáticos aquí; los demás géneros de
    // banda —rock, hardrock, grunge, funkrock, blues, indie, stoner— caían al generador
    // genérico, o sea al MISMO gesto para todos. De ahí las dos mitades de la queja: sin
    // articulación propia suena a metralleta, y sin gesto propio ningún subgénero se
    // distingue del vecino.
    //   Lo que separa a un guitarrista rítmico de otro NO es el acorde, es la mano derecha:
    // dónde cae el acento, cuánto dura el golpe y —sobre todo— DÓNDE CALLA. Por eso cada
    // familia trae sus huecos, no solo sus pasos.
    const generoBandaRitmica = String(state.autoComposerGenre || '').toLowerCase();
    if ((/^(metal|punk|rock|hardrock|grunge|funkrock|blues|indie|stoner|emo|rocknroll)$/.test(generoBandaRitmica))
        && Array.isArray(baseRoots) && baseRoots.length) {
      const esMetalChug = generoBandaRitmica === 'metal';
      // Familias de mano derecha por género. Las de metal/punk se conservan intactas.
      const MANO_DERECHA = {
        // ROCK: el peso en 2 y 4, acordes que SUENAN (dur larga, no picados) y aire entre
        // golpes. Es lo contrario del chug: menos notas y más cuerpo.
        rock: [
          { pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] },                        // negras con backbeat
          { pasos: [0, 3, 4, 8, 11, 12], dur: 2, acentos: [4, 12] },                 // anticipación al 2 y al 4
          { pasos: [0, 4, 6, 8, 12, 14], dur: 2, acentos: [4, 12] },                 // con empuje en la "y"
          { pasos: [0, 8], dur: 6, acentos: [0, 8] },                                // acordes largos: deja cantar
        ],
        // HARDROCK: el riff con silencio. Los huecos son la mitad del gesto (blues rock setentero, hard rock de estadio).
        hardrock: [
          { pasos: [0, 3, 6, 8, 14], dur: 2, acentos: [0, 8] },                      // riff con parada
          { pasos: [0, 2, 6, 8, 10, 14], dur: 1, acentos: [0, 8] },                  // picado con hueco en el 4
          { pasos: [0, 4, 8, 10, 12], dur: 2, acentos: [4, 12] },                    // empuje hacia el final
          { pasos: [0, 6, 8], dur: 4, acentos: [0, 8] },                             // tres golpes y aire
        ],
        // GRUNGE: dinámica extrema — acordes largos y sucios, y de pronto el estallido.
        grunge: [
          { pasos: [0, 8], dur: 7, acentos: [0, 8] },                                // dos acordes que se arrastran
          { pasos: [0, 4, 8, 12], dur: 3, acentos: [8] },                            // machacado desganado
          { pasos: [0, 2, 4, 8, 10, 12], dur: 1, acentos: [0, 8] },                  // el estallido del estribillo
          { pasos: [0, 12], dur: 8, acentos: [0] },                                  // casi nada: el vacío del verso
        ],
        // FUNKROCK: el chank de dieciseisavos. Aquí la metralleta ES el idioma, pero
        // picada y con huecos rítmicos — el silencio marca tanto como el golpe.
        funkrock: [
          { pasos: [0, 2, 3, 6, 8, 10, 11, 14], dur: 1, acentos: [0, 8] },           // chank clásico
          { pasos: [2, 3, 6, 7, 10, 11, 14, 15], dur: 1, acentos: [2, 10] },         // todo a contratiempo
          { pasos: [0, 3, 4, 7, 8, 11, 12, 15], dur: 1, acentos: [4, 12] },          // sincopado en el 16avo previo
          { pasos: [0, 6, 8, 14], dur: 2, acentos: [0, 8] },                         // versión escasa, para el verso
        ],
        // BLUES / ROCKNROLL: shuffle. El tresillo es el género entero.
        blues: [
          { pasos: [0, 3, 4, 7, 8, 11, 12, 15], dur: 2, acentos: [4, 12] },          // shuffle de tresillos
          { pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] },                        // acordes al pulso
          { pasos: [0, 3, 8, 11], dur: 3, acentos: [0, 8] },                         // medio tiempo lánguido
          { pasos: [0, 2, 4, 7, 8, 10, 12, 15], dur: 1, acentos: [4, 12] },          // boogie picado
        ],
        // INDIE / EMO: limpio y arpegiado, poca distorsión, notas que se dejan sonar.
        indie: [
          { pasos: [0, 4, 6, 8, 12, 14], dur: 3, acentos: [0, 8] },                  // rasgueo abierto
          { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [4, 12] },          // corcheas suaves
          { pasos: [0, 8], dur: 7, acentos: [0] },                                   // dos acordes sostenidos
          { pasos: [0, 3, 8, 10, 12], dur: 2, acentos: [0, 8] },                     // con síncopa amable
        ],
        // STONER: lentísimo, pesado, notas larguísimas. Todo lo contrario de la metralleta.
        stoner: [
          { pasos: [0, 8], dur: 8, acentos: [0] },                                   // dos acordes por compás y ya
          { pasos: [0, 6, 8], dur: 5, acentos: [0, 8] },                             // con el empuje del 4º pulso
          { pasos: [0, 4, 8, 12], dur: 4, acentos: [0, 8] },                         // negras arrastradas
          { pasos: [0], dur: 15, acentos: [0] },                                     // UN acorde: el compás entero
        ],
      };
      // ── Y LA MANO PROPIA DE CADA CARA (2026-08-30) ─────────────────────────────────
      // La tabla de arriba da una mano por GÉNERO; con eso, thrash y doom sonaban igual de
      // guitarra porque los dos son "metal". Pero la mano derecha es justo lo que separa a
      // un subestilo de otro dentro del mismo género: el downpicking del thrash no se
      // parece al tremolo del black ni al galope del power. Esta tabla gana a la del género
      // cuando la cara viva tiene entrada. Knob: window.MANO_POR_CARA = false.
      const MANO_POR_CARA = {
        // ── ROCK
        'classic-rock': [{ pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] }, { pasos: [0, 3, 4, 8, 11, 12], dur: 2, acentos: [4, 12] }],
        'hard-rock':    [{ pasos: [0, 3, 6, 8, 14], dur: 2, acentos: [0, 8] }, { pasos: [0, 6, 8], dur: 4, acentos: [0, 8] }],
        arena:          [{ pasos: [0, 8], dur: 7, acentos: [0, 8] }, { pasos: [0, 4, 8, 12], dur: 4, acentos: [0, 8] }],          // acordes que llenan el estadio
        'blues-rock':   [{ pasos: [0, 3, 4, 7, 8, 11, 12, 15], dur: 2, acentos: [4, 12] }],                                        // shuffle
        garage:         [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [4, 12] }],                                        // crudo y a corcheas
        // indie (2026-11-07, carta: jangle de 8-16 ataques; medido 6, y la segunda mano eran 2 acordes tenidos): corcheas
        // abiertas con acento en la «y» —la mano que va y vuelve sin parar— y la variante que ataca semicorcheas en el 4.
        indie:          [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [2, 6, 10, 14] }, { pasos: [0, 2, 4, 6, 8, 10, 12, 13, 14, 15], dur: 1, acentos: [0, 6, 8, 14] }],
        stoner:         [{ pasos: [0, 8], dur: 8, acentos: [0] }, { pasos: [0], dur: 15, acentos: [0] }],                          // el compás entero en un acorde
        'power-balada': [{ pasos: [0, 4, 8, 12], dur: 4, acentos: [0, 8] }, { pasos: [0, 8], dur: 8, acentos: [0] }],
        powerpop:       [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [4, 12] }],                                        // corcheas brillantes con backbeat
        // ── HARDROCK (2026-10-29, caras propias): el riff de blues-rock vive de los HUECOS.
        'riff-boogie':  [{ pasos: [0, 3, 6, 8, 14], dur: 2, acentos: [0, 6] }, { pasos: [0, 6, 10, 12], dur: 2, acentos: [0, 12] }],             // golpe, silencio, contestación (hard rock de estadio)
        'shuffle-duro': [{ pasos: [0, 3, 4, 7, 8, 11, 12, 15], dur: 2, acentos: [0, 8] }, { pasos: [0, 3, 4, 7, 8, 11], dur: 2, acentos: [0, 4] }], // la mano del boogie, ta-ca ta-ca
        'hammond-setentas': [{ pasos: [0, 3, 6, 10, 12], dur: 2, acentos: [0, 6] }, { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [0, 8] }], // riff unísono y corcheas de empuje
        'medio-tiempo-pesado': [{ pasos: [0, 6, 7], dur: 5, acentos: [0, 6] }, { pasos: [0, 8], dur: 8, acentos: [0] }],                            // el acorde que cae y se deja sonar
        'galope-heavy': [{ pasos: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], dur: 1, acentos: [0, 4, 8, 12] }],                                      // ta-ka-ta en la rítmica, con el bombo
        'himno-estadio': [{ pasos: [0, 8], dur: 7, acentos: [0, 8] }, { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [4, 12] }],            // acordes que llenan y corcheas del estribillo
        // ── METAL
        thrash:         [{ pasos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], dur: 1, acentos: [0, 8] }],              // downpicking a semicorcheas
        doom:           [{ pasos: [0, 8], dur: 8, acentos: [0] }, { pasos: [0], dur: 15, acentos: [0] }],                          // aplastante y quieto
        power:          [{ pasos: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], dur: 1, acentos: [0, 4, 8, 12] }],                    // el GALOPE, firma del power metal
        groove:         [{ pasos: [0, 3, 6, 8, 11, 14], dur: 2, acentos: [0, 8] }, { pasos: [0, 3, 8, 11], dur: 2, acentos: [0, 8] }], // síncopa pesada, medio tiempo
        'black-metal':  [{ pasos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], dur: 1, acentos: [] }],                  // tremolo: muro sin acentos ni huecos
        'prog-metal':   [{ pasos: [0, 3, 5, 8, 10, 13], dur: 2, acentos: [0, 8] }, { pasos: [0, 2, 5, 7, 10, 12, 15], dur: 1, acentos: [0, 10] }], // acentos desplazados
        'melodic-death':[{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [0, 8] }],
        // METALCORE: el chug PARA. Lo que define el breakdown no son las notas, es el hueco
        // entre ellas: golpes separados, medio tiempo y silencio dejando sonar el grave. La
        // primera figura es el riff sincopado; la segunda ES el breakdown.
        metalcore:      [{ pasos: [0, 2, 3, 6, 8, 10, 11, 14], dur: 1, acentos: [0, 8] }, { pasos: [0, 6, 10], dur: 3, acentos: [0, 6, 10] }],
        // DJENT: grupos de TRES sobre una rejilla de cuatro — el acento se desplaza cada
        // compás y por eso suena polirrítmico sin cambiar de compás. Es toda su firma.
        djent:          [{ pasos: [0, 3, 6, 9, 12, 15], dur: 1, acentos: [0, 9] }, { pasos: [0, 3, 6, 9, 12], dur: 1, acentos: [0, 6, 12] }],                                         // corcheas bajo la armonía gemela
        // ── PUNK
        hardcore:       [{ pasos: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], dur: 1, acentos: [0, 8] }],                                  // d-beat
        melodic:        [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 2, acentos: [4, 12] }],                                        // corcheas cantables
        dirge:          [{ pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] }, { pasos: [0, 8], dur: 7, acentos: [0] }],             // lento y pesado
        oi:             [{ pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] }],                                                      // negras coreables
        buzzsaw:        [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [] }],                                             // punk de tres acordes: sin acentos, sin tregua
        'skate-punk':   [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [4, 12] }, { pasos: [0, 2, 4, 6, 8, 10], dur: 1, acentos: [4, 8] }],
        'post-punk':    [{ pasos: [0, 3, 6, 10, 14], dur: 2, acentos: [0, 10] }, { pasos: [0, 8], dur: 6, acentos: [0] }],         // angular, con huecos
        // ── GRUNGE: su idioma es la DINÁMICA, así que varias caras traen dos patrones muy
        // separados (el verso que se arrastra y el estribillo que estalla) y la rotación
        // por compás hace el resto.
        'quiet-loud':   [{ pasos: [0, 12], dur: 8, acentos: [0] }, { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [0, 8] }],  // el salto quiet-loud del rock alternativo
        sludge:         [{ pasos: [0], dur: 15, acentos: [0] }, { pasos: [0, 8], dur: 8, acentos: [0] }],                              // un acorde por compás, embarrado
        garaje:         [{ pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [4, 12] }],                                            // crudo y sucio a corcheas
        melancolico:    [{ pasos: [0, 4, 8, 12], dur: 4, acentos: [0] }, { pasos: [0, 8], dur: 7, acentos: [0] }],                     // acordes que se dejan caer
        'himno-sucio':  [{ pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] }, { pasos: [0, 3, 4, 8, 11, 12], dur: 2, acentos: [4, 12] }], // coreable con peso
        // ── FUNKROCK: aquí la densidad ES el idioma; lo que cambia es DÓNDE está el hueco.
        'groove-uno':   [{ pasos: [0, 2, 3, 6, 8, 10, 11, 14], dur: 1, acentos: [0, 8] }],                                             // chank clásico
        'fuzz-funk':    [{ pasos: [0, 1, 2, 3, 6, 8, 9, 10, 11, 14], dur: 1, acentos: [0, 8] }],                                       // más denso y sucio
        'slow-burn':    [{ pasos: [0, 6, 8, 14], dur: 2, acentos: [0, 8] }, { pasos: [0, 8], dur: 5, acentos: [0] }],                  // escaso, a fuego lento
        'fiesta-funk':  [{ pasos: [2, 3, 6, 7, 10, 11, 14, 15], dur: 1, acentos: [2, 10] }],                                           // TODO a contratiempo
        stadium:        [{ pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] }, { pasos: [0, 3, 8, 11], dur: 3, acentos: [0, 8] }],       // acordes grandes, menos notas
        ...MANO_DE_BLUES_POR_CARA,   // la mano del blues por cara vive arriba: también la toca el boogie
      };
      MANO_DERECHA.emo = MANO_DERECHA.indie;
      MANO_DERECHA.rocknroll = MANO_DERECHA.blues;
      const caraViva = String((typeof window.getActiveSongRecipe === 'function'
        ? (window.getActiveSongRecipe() || {}).name : '') || '').toLowerCase();
      const manoDeLaCara = (window.MANO_POR_CARA !== false) ? MANO_POR_CARA[caraViva] : null;
      const PATRONES_CHUG = manoDeLaCara || (MANO_DERECHA[generoBandaRitmica] ? MANO_DERECHA[generoBandaRitmica] : (esMetalChug ? [
        { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [0, 8] },                        // chug picado
        { pasos: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], dur: 1, acentos: [0, 4, 8, 12] },   // GALOPE
        { pasos: [0, 3, 8, 11], dur: 2, acentos: [0, 8] },                                      // half-time stomp
        { pasos: [0, 2, 4, 6, 8, 10, 12], dur: 1, acentos: [0, 8] },                            // hueco final: respira
        // Dos manos más del repertorio (2026-08-16), VERIFICADAS promediando 3 corridas por
        // versión y contando FIRMAS distintas (el ratio no sirve: su denominador es cuántos
        // compases dio tiempo a medir, que cambia solo entre corridas):
        //     control  4 · 4 · 4 firmas   →   con estos patrones  7 · 7 · 7
        // Estable al dígito en las tres corridas de cada versión, así que la mejora es real.
        //   Historial de la medición, porque el error es instructivo: una tanda intermedia
        // hecha con `git stash` dio 0,40/0,29/0,41 para el control y me llevó a escribir aquí
        // que el diagnóstico era ruido. Era esa tanda la que medía mal —daba 26-32 compases
        // frente a los 42/42/38 de las buenas—. Comparar SIEMPRE con `git checkout <commit>`
        // del fichero, no con stash, y mirar que el nº de compases medidos sea comparable.
        { pasos: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14], dur: 1, acentos: [0, 4, 8, 12] },     // galope INVERTIDO
        { pasos: [0, 1, 2, 3, 4, 5, 6, 7], dur: 1, acentos: [0, 4] },                            // thrash a semicorcheas + medio compás de silencio
      ] : [
        // BACKBEAT (2026-08-13, F7-A): dos de los cuatro patrones acentuaban [0,8]
        // (los tiempos 1 y 3, la banda de colegio). En rock el peso vive en el 2 y
        // el 4 — el metal de arriba conserva su chug en el 1, que ahí SÍ es el idioma.
        // PUNK CON MÁS DE UNA MANO (2026-08-16). Los cuatro patrones de aquí eran casi el
        // mismo: tres compartían la rejilla exacta de 8 corcheas, y el 2º y el 4º eran
        // IDÉNTICOS byte a byte (mismos pasos, mismo dur, mismos acentos) — o sea que de
        // cuatro solo había tres, y el "backbeat puro" caía en la mitad de los compases.
        // Rotar entre variantes que no se distinguen no produce variedad: es la misma
        // rítmica toda la canción, con el acento movido.
        //   El downstroke de corcheas se queda porque ES el punk; lo que faltaba era la otra
        // mano del repertorio: el medio tiempo machacado y el doble golpe del hardcore.
        { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [4, 12] },                        // downstroke: el núcleo
        { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, acentos: [2, 6, 10, 14] },                 // empuje offbeat
        { pasos: [0, 2, 4, 6, 8, 10], dur: 1, acentos: [4, 8] },                                 // stop de compás: respira
        { pasos: [0, 4, 8, 12], dur: 3, acentos: [4, 12] },                                      // NEGRAS machacadas (medio tiempo)
        { pasos: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], dur: 1, acentos: [0, 8] },                  // D-BEAT: doble golpe hardcore
      ]));
      const raizChug = Number(baseRoots[0].rootPitch);
      // EL POWER CHORD SE MUEVE CON EL RIFF (2026-08-16, oído: "suenan a música de primaria,
      // solo saben tocar a toda pastilla pero no se aprecian riffs guitarreros").
      // Medido con eval:guitarras: la rítmica de metal daba 15,3 notas por compás y solo
      // 2,0 ALTURAS DISTINTAS — raíz y quinta, siempre las mismas. Eso no es un riff, es un
      // acorde repetido muy rápido, y describe exactamente la queja.
      //   El riff existe: `state.bandPhrasePlan.baseRiff` trae 16 pasos y band-composer lo
      // escribe en state.clipNotes. Lo que pasaba es que esta ruta no lo mira — monta el
      // acorde sobre una raíz FIJA (`raizChug`) para todo el compás. En rock y metal reales
      // el power chord no se queda quieto: se DESPLAZA siguiendo la figura (los riffs clásicos de
      // hard rock, heavy y thrash son power chords moviéndose por una melodía).
      //   Aquí se lee el offset del riff para cada paso y se suma a la fundamental. El
      // patrón rítmico —el chug, el galope, el downpicking— no se toca: sigue mandando el
      // patrón; lo único que cambia es la ALTURA de cada golpe.
      //   La fuente es `state.bandPhrasePlan.baseRiff` y NO state.clipNotes: el riff de banda
      // es ESTABLE por sección, que es lo que lo hace reconocible. Con clipNotes —que cambia
      // clip a clip— las alturas se movían (2,0 → 4,4 distintas) pero la figura no se repetía
      // (12 % de los compases), o sea seguía sin haber riff: solo notas distintas.
      //   El riff viene como 16 posiciones con `null` (silencio) u offset en semitonos. Donde
      // dice null se MANTIENE el último offset: la figura decide las ALTURAS y el patrón de
      // chug decide el RITMO, que es justo el reparto de un guitarrista — el riff se machaca
      // a corcheas sin dejar de ser el riff.
      const offsetsDelRiff = (() => {
        const plan = state.bandPhrasePlan;
        const valorDe = (entrada) => {
          if (entrada === null || entrada === undefined) return null;
          if (typeof entrada === 'number') return entrada;
          return Number.isFinite(Number(entrada.offset)) ? Number(entrada.offset) : null;
        };
        const seMueve = (riff) => Array.isArray(riff) && riff.length
          && new Set(riff.map(valorDe).filter((v) => v !== null)).size >= 2;
        // LA EVOLUCIÓN QUE TRANSPORTA EL RIFF ENTERO LO DEJABA SIN RIFF (2026-10-24, metal: espiado, en un tercio de
        // los clips el chug no tenía riff que seguir). Mover todo el riff 5 semitonos da 5,5,5…: sin movimiento, la guarda
        // de abajo lo descartaba y el chug volvía a la tónica quieta aunque el riff BASE se moviera. Si el evolucionado
        // no se mueve, manda el base (sin knob: en rock y punk la medida sale idéntica con y sin esto; en metal es parte
        // de RIFFS_DE_METAL_QUE_SE_MUEVEN).
        const evolucionado = plan && plan.cachedEvolvedRiff;
        const base = plan && plan.baseRiff;
        const crudo = seMueve(evolucionado) ? evolucionado
          : (seMueve(base) ? base
            : ((Array.isArray(evolucionado) && evolucionado.length) ? evolucionado
              : ((Array.isArray(base) && base.length) ? base : null)));
        if (!crudo) return null;
        if (!seMueve(crudo)) return null;   // sin movimiento no hay riff que seguir
        const porPaso = new Array(STEPS_PER_BAR).fill(0);
        let ultimo = 0;
        for (let paso = 0; paso < STEPS_PER_BAR; paso += 1) {
          const v = valorDe(crudo[paso % crudo.length]);
          if (v !== null) ultimo = v;
          // Tope de una octava: un salto mayor sacaría el power chord de su registro y
          // convertiría la rítmica en un solo.
          porPaso[paso] = Math.max(-12, Math.min(12, ultimo));
        }
        return porPaso;
      })();
      for (let bar = 0; bar < genBars; bar += 1) {
        // El metal cambia de patrón CADA compás: alternar chug y galope compás a compás es
        // justo su idioma. En punk los patrones ya no son variantes del mismo rasgueo —hay
        // medio tiempo y d-beat—, y cambiar de mano cada compás sonaría errático en vez de
        // variado: un guitarrista sostiene la mano al menos una frase. Cada 2 compases, con
        // 5 patrones, da un ciclo de 10 sin repetirse pronto.
        // EL RIFF SE REPITE; LA VARIACIÓN VA EN EL CIERRE DE FRASE (2026-08-16). Antes el
        // patrón rotaba cada compás (metal) o cada dos (punk), y eso —que se hizo para dar
        // variedad— impedía que se reconociera NINGÚN riff: el patrón decide qué pasos
        // suenan, así que al cambiarlo cambia la secuencia de alturas aunque el riff sea el
        // mismo. Medido: la misma figura solo salía en el 12-17 % de los compases.
        //   Un guitarrista hace lo contrario: repite el riff tres compases y varía en el
        // cuarto. Así que el patrón se mantiene durante la FRASE de 4 compases y solo cambia
        // en el compás de cierre, que además es donde ya estaban la apertura del acorde
        // (metal) y el golpe soltado (punk). Riff reconocible y variedad, sin elegir.
        //   HONESTIDAD SOBRE LO MEDIDO: este reparto es musicalmente correcto (un riff se
        // repite), pero su efecto en la repetición NO está demostrado — tres corridas dan
        // 34 %, 17 % y 11 %, o sea puro ruido de canción. Lo que sí mejora de forma
        // consistente es el movimiento melódico, y eso viene de `offsetsDelRiff`, no de
        // aquí. Se mantiene porque no cuesta variedad (0,19 frente a 0,21) y porque repetir
        // el riff es lo que hace una banda.
        const compasDeFrase = clipBaseBar + bar;
        const esCierreDeFrase = (compasDeFrase % 4) === 3;
        const indicePatron = Math.floor(compasDeFrase / 4) + (esCierreDeFrase ? 1 : 0);
        const patron = PATRONES_CHUG[indicePatron % PATRONES_CHUG.length];
        const barOffset = bar * STEPS_PER_BAR;
        const perBarRootChug = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[bar]) : NaN;
        const deltaChug = (Number.isFinite(perBarRootChug) && Number.isFinite(chordRootForClip))
          ? perBarRootChug - chordRootForClip : 0;
        // EL GUITARRISTA SUELTA UN GOLPE AL CERRAR LA FRASE. Con los patrones solos, la
        // variedad rítmica medida en vivo se quedaba en 0,10 (4 firmas distintas en 40
        // compases, vara ≥0,30): normal, porque cinco patrones sobre 40 compases solo pueden
        // dar cinco firmas —y dos de ellos comparten rejilla de pasos, así que dan cuatro—.
        //   VERIFICADO promediando 3 corridas por versión (una sola NO vale): el número de
        // firmas distintas de punk pasa de 2·2·2 a 9·9·9 — idéntico en las tres corridas de
        // cada versión, así que la mejora es real y no ruido de canción. El RATIO oscila
        // (0,05-0,08 → 0,20-0,35) porque el denominador es cuántos compases da tiempo a
        // medir: fiarse del NÚMERO DE FIRMAS, que es lo estable.
        // Más variedad no se consigue añadiendo patrones sino haciendo lo que hace una mano
        // real: en el compás que cierra la frase se suelta el último golpe, y cada dos
        // frases también uno de dentro del compás. Determinista por compás absoluto (mismo
        // resultado al re-renderizar el clip) y solo sobre golpes DÉBILES: el downbeat y el
        // backbeat no se tocan, así que el motor del punk sigue intacto.
        // En METAL el cierre de frase no se suelta: se ABRE. El chug es palm mute, y lo que
        // hace un guitarrista de metal al cerrar la frase es levantar la mano y dejar sonar
        // el acorde —chug, chug, chug… y el acorde abierto—. Así que en el compás de cierre
        // los golpes del último tiempo se sustituyen por UNA tenida hasta fin de compás.
        // Suena a metal y además cambia los pasos ocupados, que es lo que mide la variedad.
        const compasAbsoluto = clipBaseBar + bar;
        const sueltaCierreDeFrase = !esMetalChug && (compasAbsoluto % 4) === 3;
        const sueltaMitadDeFrase = !esMetalChug && (compasAbsoluto % 8) === 5;
        // Solo abre quien tiene golpes en el último tiempo. El thrash a semicorcheas y el
        // half-time stomp cierran con SILENCIO en la segunda mitad del compás, y ese silencio
        // es su gesto: meterles un acorde ahí sería taparlo.
        // EL CHUG CONTESTA CUANDO EL RIFF ES UN PEDAL (2026-10-24, metal frente a sus referencias: 79 de 96 compases con
        // el power chord quieto en thrash y 91 de 96 en doom). Si la sección no trae riff que se mueva, el guitarrista de
        // metal contesta al pedal dentro de la frase de 4: el 2.º compás sube por la 2ª menor a la 3ª menor en la segunda
        // mitad, y el 4.º pasa por el tritono a la quinta antes de abrir el acorde. Con la mano de doom (golpes en 0 y 8)
        // eso es su par de notas de siempre: tónica–2ª menor, tónica–tritono. Mismo knob que los riffs nuevos.
        // «No se mueve» se mira en los pasos que ESTA mano toca: la de doom (0 y 8) no oye un riff que solo se mueve al
        // final del compás, y ahí sí debe contestar.
        const elRiffSeOyeMover = Boolean(offsetsDelRiff)
          && new Set(patron.pasos.map((pasoDeLaMano) => offsetsDelRiff[pasoDeLaMano % STEPS_PER_BAR] || 0)).size >= 2;
        const offsetsDeEsteCompas = (elRiffSeOyeMover || !esMetalChug || window.RIFFS_DE_METAL_QUE_SE_MUEVEN === false) && offsetsDelRiff
          ? offsetsDelRiff
          : ((esMetalChug && window.RIFFS_DE_METAL_QUE_SE_MUEVEN !== false && (compasDeFrase % 2) === 1)
            ? Array.from({ length: STEPS_PER_BAR }, (_, pasoDelCompas) => (pasoDelCompas < 8 ? 0
              : ((compasDeFrase % 4) === 1 ? (pasoDelCompas < 12 ? 1 : 3) : (pasoDelCompas < 12 ? 6 : 5))))
            : null);
        const abreElAcordeAlCerrar = esMetalChug && (compasAbsoluto % 4) === 3
          && patron.pasos.some((paso) => paso >= 12);
        for (const paso of patron.pasos) {
          const esAcento = patron.acentos.includes(paso);
          const enPulso = (paso % 4) === 0;
          if (!enPulso && sueltaCierreDeFrase && paso === 14) continue;
          if (!enPulso && sueltaMitadDeFrase && paso === 6) continue;
          // Los golpes del último tiempo dejan sitio a la tenida que se escribe debajo.
          if (abreElAcordeAlCerrar && paso >= 12) continue;
          const vel = esAcento ? 112 : 76;
          const saltoDelRiff = offsetsDeEsteCompas ? (offsetsDeEsteCompas[paso % STEPS_PER_BAR] || 0) : 0;
          const fundamental = riffPorGrados(raizChug, saltoDelRiff, deltaChug);
          pushVoice(fundamental, paso + barOffset, esAcento ? Math.max(2, patron.dur) : patron.dur, vel);
          pushVoice(window.UtilesDeClipMidi.segundaVozDelPowerChord(fundamental), paso + barOffset,
            esAcento ? Math.max(2, patron.dur) : patron.dur, Math.round(vel * 0.78));
        }
        if (abreElAcordeAlCerrar) {
          // La apertura: acorde en el 4º tiempo sostenido hasta fin de compás (4 pasos, sin
          // invadir el siguiente). Velocidad alta —es un gesto, no un relleno—.
          const fundamentalAbierta = raizChug + deltaChug;
          pushVoice(fundamentalAbierta, 12 + barOffset, 4, 108);
          pushVoice(window.UtilesDeClipMidi.segundaVozDelPowerChord(fundamentalAbierta), 12 + barOffset, 4, 84);
        }
      }
      midiClip.notes = rebuilt;
      midiClip.length = genBars * STEPS_PER_BAR;
      normalizeMidiClipNotePositionsInClip(midiClip);
      // LA ESTROFA EN UNA CUERDA, EL ESTRIBILLO EN QUINTAS (2026-12-08, juez: rock powerpop SIN-RESPIRO, valle 73 %). La
      // rítmica daba sus corcheas en quinta igual en la estrofa que en el estribillo (15 notas por compás en las dos). En la
      // estrofa del power pop la guitarra apaga y toca la fundamental sola; el estribillo abre la quinta y despega. Lo pide
      // la cara con `estrofaEnUnaCuerda`. La fase es la del compás que suena (el clip se escribe por adelantado).
      {
        const recetaDeLaRitmica = (typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe()) || {};
        if (recetaDeLaRitmica.estrofaEnUnaCuerda === true && Array.isArray(midiClip.notes)) {
          const compasDeInicioDeLaRitmica = Math.max(0, Math.round(Number(clip.startBar) || 0));
          const esEstrofa = (paso) => String(window.getAutoComposerPhaseAtBar?.(compasDeInicioDeLaRitmica + Math.floor(paso / STEPS_PER_BAR))?.key || "").toLowerCase() === "groove";
          const graveDelGolpe = new Map();
          for (const nota of midiClip.notes) {
            const paso = Math.round(Number(nota.startStep) || 0);
            graveDelGolpe.set(paso, Math.min(graveDelGolpe.has(paso) ? graveDelGolpe.get(paso) : Infinity, Number(nota.pitch)));
          }
          midiClip.notes = midiClip.notes.filter((nota) => {
            const paso = Math.round(Number(nota.startStep) || 0);
            return !esEstrofa(paso) || Number(nota.pitch) === graveDelGolpe.get(paso);
          });
        }
      }
      // ACENTO DE BACKBEAT EN EL CHUG (2026-08-25, mismo pase que RhythmPattern: metal
      // medía 1,12 vs vara 1,15 — el palm-mute era una ametralladora pareja). El chug
      // real respira con la caja: el golpe del 2/4 muerde un poco más y el relleno
      // entre medias se aprieta (más palm-mute, menos volumen). Suave a propósito
      // (×1.12/×0.90): el muro parejo ES parte del idioma metal. Mismo knob COMPING_BACKBEAT.
      if (window.COMPING_BACKBEAT !== false && Array.isArray(midiClip.notes)) {
        const SPB_CH = window.STEPS || 16;
        for (const notaCh of midiClip.notes) {
          if (!notaCh || !Number.isFinite(Number(notaCh.velocity))) continue;
          const pasoCh = ((Math.round(Number(notaCh.startStep) || 0) % SPB_CH) + SPB_CH) % SPB_CH;
          const factorCh = (pasoCh === 4 || pasoCh === 12) ? 1.12 : (pasoCh === 0 ? 1.0 : 0.90);
          notaCh.velocity = Math.max(24, Math.min(124, Math.round(Number(notaCh.velocity) * factorCh)));
        }
      }
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "ChugPattern", role: "rhythm" });
      return true;
    }
    // LA RÍTMICA NO TOCA IGUAL EL VERSO QUE EL ESTRIBILLO (2026-08-13, F7-D). Medido
    // con la vara del oficio: ritVariedad 0,02-0,13 en pop/grunge/punk (vara ≥0,3) —
    // la misma firma de pasos compás tras compás toda la canción. Un guitarrista real
    // cambia la MANO por sección: el verso respira (suelta los rasgueos débiles del
    // interior del compás), el puente/break va a media máquina (solo los pulsos,
    // dejados sonar), y el estribillo abre a máquina llena con una ANTICIPACIÓN al
    // final de compases alternos (el push que empuja al siguiente). Determinista por
    // compás absoluto.
    // Solo una GUITARRA rítmica deja resonar el acorde (ver la nota en `durGolpe`). Este
    // generador lo comparten los acordes de house/electrónicos y el comping de otros
    // géneros, donde el golpe corto es justo lo que se quiere; metal y punk ni llegan aquí.
    const esGuitarraRitmicaDeBanda = /guitar/.test(String(trackId).toLowerCase());
    // Distancia al siguiente golpe del patrón, en pasos dentro del compás. Se calcula sobre
    // baseRoots (que es de 1 compás y se repite), con vuelta al principio para el último.
    const pasosDeGolpe = Array.from(new Set(baseRoots.map((g) => (
      ((Number(g.startStep) || 0) % STEPS_PER_BAR + STEPS_PER_BAR) % STEPS_PER_BAR
    )))).sort((a, b) => a - b);
    const pasosHastaSiguienteGolpe = (startStep) => {
      const desde = ((Number(startStep) || 0) % STEPS_PER_BAR + STEPS_PER_BAR) % STEPS_PER_BAR;
      for (let i = 0; i < pasosDeGolpe.length; i += 1) {
        if (pasosDeGolpe[i] > desde) return pasosDeGolpe[i] - desde;
      }
      return Math.max(1, STEPS_PER_BAR - desde);   // último golpe: hasta el fin del compás
    };
    const seccionRit = String(sectionForClip || '').toLowerCase();
    const saborSeccion = /chorus|drop|peak|final|lift|estribillo|solo|climax/.test(seccionRit) ? 'lleno'
        : (/bridge|break|puente/.test(seccionRit) ? 'medio' : 'aire');
    const voicingPorCompas = new Map();
    let ultimoVoicingConducido = null;
    let ultimaSeptimaConducida = null;
    // LA CALIDAD DEL ACORDE ES LA DE LA PROGRESIÓN (2026-11-05, F2 tanda 6). La banda declara sus dominantes
    // secundarias (calidadForzadaDeAcorde: el II7 o el VI7 de soul y rnb) y FuerteEsAcorde las juzga así; este escritor
    // apilaba diatónico y cuadraba la 3.ª a la escala: un Rem7 donde la progresión dice Re7, y el corrector movía la
    // 3.ª en cada golpe (rnb neo-soul: 435 por canción). Con calidad forzada, sus intervalos y sin cuadrar a la escala.
    const INTERVALOS_DE_CALIDAD = { dom7: { tercera: 4, quinta: 7, septima: 10 }, maj7: { tercera: 4, quinta: 7, septima: 11 }, min7: { tercera: 3, quinta: 7, septima: 10 } };
    const calidadDeLaProgresion = (raiz) => {
      try { return typeof window.calidadForzadaDeAcorde === 'function' ? (INTERVALOS_DE_CALIDAD[window.calidadForzadaDeAcorde(raiz)] || null) : null; }
      catch (error) { return null; }
    };
    for (let bar = 0; bar < genBars; bar += 1) {
      // Variedad por compás SIN apilar voces (una octava extra saturaba): el power
      // chord es siempre raíz+quinta; lo que rota es la DINÁMICA por compás y, en
      // compases "abiertos", se adelgaza algún offbeat para dar aire/groove.
      const barMode = (clipBaseBar + bar) % 4;
      const barOffset = bar * STEPS_PER_BAR;
      const barGain = barMode === 1 ? 1.0 : (barMode === 3 ? 0.8 : 0.9);
      // ACORDE POR COMPÁS (mismo fix que el boogie de blues): los baseRoots se
      // calcularon con el acorde del INICIO del clip; sin este delta, los power
      // chords se quedaban en I mientras bajo y lead seguían la progresión a
      // IV/V/vi dentro del mismo clip → choque armónico en los compases 2+.
      const perBarRoot = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[bar]) : NaN;
      const barChordDelta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip))
        ? perBarRoot - chordRootForClip
        : 0;
      for (const r of baseRoots) {
        const isDownbeat = (r.startStep % 4) === 0;
        // Compases "abiertos" (3): saltar algún offbeat → menos densidad, más aire.
        if (barMode === 3 && !isDownbeat && (r.startStep % 2) === 1) continue;
        // SABOR POR SECCIÓN (F7-D): el verso suelta los rasgueos débiles del interior
        // del compás (pasos 6 y 14); el puente/break se queda solo con los pulsos.
        const pasoSabor = ((r.startStep % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
        if (saborSeccion === 'aire' && (pasoSabor === 6 || pasoSabor === 14) && ((clipBaseBar + bar) % 2) === 0) continue;
        if (saborSeccion === 'medio' && !isDownbeat) continue;
        // DIÁLOGO: si este rasgueo es DÉBIL (no downbeat) y cae sobre un onset FUERTE
        // del lead, lo soltamos ~1 de cada 2 (toggle estable por paso+compás → mismo
        // resultado al re-renderizar el clip) → la rítmica deja respirar al lead.
        // POR COMPÁS (2026-07-31): antes miraba el set plano colapsado (el compás
        // promedio); leadAtacaEnPaso dialoga contra el compás QUE SUENA.
        if (!isDownbeat
            && window.UtilesDeClipMidi.leadAtacaEnPaso(clip, r.startStep + barOffset, STEPS_PER_BAR)
            && (((r.startStep + bar) % 2) === 0)) {
          continue;
        }
        // BACKBEAT CON ACENTO (2026-08-13, F7-A "músicos de primaria"): el comping
        // acentuaba el 1 como una banda de colegio (eval:oficio: acento 0,85-1,13,
        // vara ≥1,15; solo blues 1,31 vía boogie). En los géneros de banda el peso
        // vive en el 2 y el 4 (pasos 4/12) — el motor del groove desde el rock al
        // soul. Fuera de banda, la política vieja (downbeat) se conserva.
        const esBandaBackbeat = typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre)
          && !/^(jazz|blues)$/.test(String(state.autoComposerGenre || "").toLowerCase());
        const pasoEnCompasBB = ((r.startStep % 16) + 16) % 16;
        const acentoBB = esBandaBackbeat
          ? (pasoEnCompasBB === 4 || pasoEnCompasBB === 12 ? 1.18 : (isDownbeat ? 0.95 : 0.8))
          : (isDownbeat ? 1 : 0.8);
        const rootVelocity = Math.max(1, Math.round(r.baseVelocity * barGain * acentoBB));
        // SUELO por rol (07-11): el voice-leading (±6) arrastraba el comping hasta
        // el clamp 24 → chords/keys clavados en MIDI 24-31 = 32-49 Hz (medido ×8
        // clips en techno/mixed: "darkpad en subgraves" que embarra contra el bajo).
        // Plegar (no recortar) conserva la clase de nota. La guitarra rítmica
        // conserva su registro grave idiomático (power chords desde Mi2≈38).
        const pisoComping = /guitar/.test(String(trackId).toLowerCase()) ? 38 : 45;
        let pitchComping = r.rootPitch + barChordDelta;
        // EL COMPING TAMBIÉN CANTA LA CANCIÓN DE LA SESIÓN (2026-08-11). Este pitch nace de
        // r.rootPitch (la receta rítmica, con su propia base) MÁS un delta calculado contra
        // otra referencia (perBarRoot − chordRootForClip): dos aritméticas con tónicas
        // distintas, y el resultado se salía de la escala — medido en un snapshot de edm en
        // do menor pentatónica: 20 notas de do# y 16 de re en la pista de acordes, y el
        // detector de choque vertical en ALTA (2ª menor sostenida contra pad y lead). El
        // mismo remedio que ClipNotes y el banco de frases: cuantizar al intervalo más
        // cercano de la escala real (identidad si ya está dentro).
        if (typeof window.quantizeToGenreScale === 'function') {
          try {
            const perfilComping = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
            const intervalosComping = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfilComping) : null;
            if (Array.isArray(intervalosComping) && intervalosComping.length) {
              const tonicaComping = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
              pitchComping = window.quantizeToGenreScale(Math.round(pitchComping), tonicaComping, intervalosComping);
            }
          } catch (e) { window.RedDeFallos?.avisar(e, "sin escala a mano: el comping queda como estaba"); }
        }
        while (pitchComping < pisoComping) pitchComping += 12;
        // En 'medio' (puente/break) los pulsos supervivientes se DEJAN SONAR: media
        // máquina no es tocar poco, es tocar largo.
        // EL RASGUEO DE ROCK RESUENA (2026-08-16, medido con `npm run eval:guitarras`): la
        // guitarra rítmica de rock picaba en semicorcheas casi la mitad de sus golpes. Un
        // power chord de rock no se pica: suena.
        //   CIFRAS PROMEDIADAS (3 corridas por versión; una sola corrida NO vale, la medida
        // varía mucho según qué canción y sección toquen): notas de 1 paso 45,9 % → 41,0 %
        // (44,2/43,0/50,5 → 41,9/39,4/41,8). Es una mejora REAL pero modesta, de unos 5
        // puntos. La primera lectura de este cambio decía "62 % → 43 %" comparando corridas
        // sueltas de canciones distintas: era ruido, y así queda anotado para que nadie
        // vuelva a fiarse de esa cifra. Metal y
        // punk NO pasan por aquí (van por PATRONES_CHUG, donde el picado sí es el idioma), y
        // los acordes de house/electrónicos que comparten este generador tampoco entran: el
        // criterio pide que la pista sea una GUITARRA.
        //   No se liga todo, porque el rasgueo de rock vive del CONTRASTE: la mano baja y
        // deja sonar en el pulso y el backbeat, y apaga los golpes débiles de dentro del
        // compás. Así que solo el downbeat y el backbeat (pasos 0/4/8/12) se ligan hasta el
        // siguiente golpe; los débiles conservan su duración corta. Esto es lo mismo que ya
        // hacía `saborSeccion === 'medio'` en el puente —dejar sonar los pulsos—, que se
        // conserva tal cual.
        //   Se liga hasta el siguiente golpe de `baseRoots`, no un valor fijo: así nunca se
        // solapa más de lo que ya venía. Si ese siguiente golpe acaba saltándose por el
        // diálogo con el lead, queda un hueco — que es preferible a apilar colas.
        const pasoEnCompas = ((r.startStep % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
        const golpeQueResuena = esGuitarraRitmicaDeBanda && (pasoEnCompas % 4) === 0;
        const durGolpe = saborSeccion === 'medio'
          ? Math.max(r.durationSteps, 3)
          : (golpeQueResuena
            ? Math.max(r.durationSteps, Math.min(4, pasosHastaSiguienteGolpe(r.startStep)))
            : r.durationSteps);
        // POWER CHORD SOLO EN LA FAMILIA ROCK (2026-09-03): antes CUALQUIER pista de guitarra
        // se quedaba sin tercera aquí — y la nylon de latin/salsa o una guitarra de un
        // género sin idioma sonaba a quintas vacías ("ortopédico, sin sentido"). El
        // power chord es idioma de rock/metal/punk; el resto lleva su tríada.
        const esGuitarraDeRock = /guitar/.test(String(trackId).toLowerCase())
          && /^(metal|punk|rock|hardrock|grunge|funkrock|blues|indie|stoner|emo|rocknroll)$/.test(String(state.autoComposerGenre || '').toLowerCase());
        // VOCES CONDUCIDAS (2026-09-03): fuera del power chord, la tríada de cada compás se
        // conduce desde la del compás anterior (conducirVocesDelAcorde) — la nota común se
        // queda y las demás van al vecino. Es lo que hace que la armonía FLUYA en vez de
        // saltar a cada acorde. Un voicing por compás (cache), mismo registro que el comping.
        // Knob: window.CONDUCCION_DE_VOCES = false vuelve al apilado desde la fundamental.
        let vocesConducidasAqui = null;
        if (!esGuitarraDeRock && window.CONDUCCION_DE_VOCES !== false && window.ACORDE_CON_TERCERA !== false
            && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function') {
          const claveVoicing = bar + ':' + pitchComping;
          if (!voicingPorCompas.has(claveVoicing)) {
            try {
              const forzadaVL = calidadDeLaProgresion(pitchComping);
              const calidadVL = forzadaVL || window.UtilesDeClipMidi.acordeDiatonicoDesde(pitchComping, 3, 10);
              // LA TERCERA Y LA QUINTA CONDUCIDAS TAMBIÉN SE CUANTIZAN (2026-09-11, barrido de fichas + sonda de
              // chords en techno: Re# sobre La/Si menor pentatónica en 8 clips de RhythmPattern). El camino de la
              // tercera suelta, más abajo, ya las pasa por la escala viva desde el 08-11; este, el de las voces
              // conducidas, las apilaba tal cual salían de acordeDiatonicoDesde, incluido su valor por defecto
              // cuando la raíz no está en la escala. Misma regla para los dos caminos.
              const cuadrarALaEscalaViva = (altura) => {
                if (forzadaVL) return altura;
                try {
                  if (typeof window.quantizeToGenreScale !== 'function' || typeof window.getAutoComposerScaleIntervals !== 'function') return altura;
                  const intervalosVL = window.getAutoComposerScaleIntervals(null);
                  if (!Array.isArray(intervalosVL) || !intervalosVL.length) return altura;
                  const tonicaVL = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
                  return window.quantizeToGenreScale(Math.round(altura), tonicaVL, intervalosVL);
                } catch (e) { return altura; }
              };
              const clasesVL = [pitchComping,
                cuadrarALaEscalaViva(pitchComping + (Number(calidadVL.tercera) || 3)),
                cuadrarALaEscalaViva(pitchComping + (Number(calidadVL.quinta) || 7))];
              const conducidas = window.UtilesDeClipMidi.conducirVocesDelAcorde(ultimoVoicingConducido, clasesVL, { min: pisoComping + 2, max: pisoComping + 24 });
              if (conducidas.length >= 3) { voicingPorCompas.set(claveVoicing, conducidas); ultimoVoicingConducido = conducidas; }
            } catch (e) { window.RedDeFallos?.avisar(e, "sin conducción: apilado clásico"); }
          }
          vocesConducidasAqui = voicingPorCompas.get(claveVoicing) || null;
        }
        if (vocesConducidasAqui) {
          const [vGrave, vMedia, vAguda] = vocesConducidasAqui;
          pushVoice(vGrave, r.startStep + barOffset, durGolpe, rootVelocity);
          pushVoice(vMedia, r.startStep + barOffset, durGolpe, Math.max(1, Math.round(rootVelocity * 0.72)));
          pushVoice(vAguda, r.startStep + barOffset, durGolpe, Math.max(1, Math.round(rootVelocity * 0.66)));
          // La séptima de los géneros que la piden (misma lista que abajo), encima del voicing.
          if (window.ACORDE_CON_SEPTIMA !== false && pideSeptima(state.autoComposerGenre)) {
            try {
              const septimaForzada = (calidadDeLaProgresion(pitchComping) || {}).septima;
              const septimaVL = Number.isFinite(septimaForzada) ? septimaForzada
                : intervaloDeSeptima(state.autoComposerGenre, window.UtilesDeClipMidi.acordeDiatonicoDesde(pitchComping, 3, 10).septima);
              if (Number.isFinite(septimaVL)) {
                // LA SÉPTIMA ES DE LA RAÍZ, NO DE LA VOZ GRAVE (2026-11-05, F2 tanda 6). Con las voces conducidas el
                // acorde va invertido —Do mayor como Mi-Sol-Do— y la séptima se sumaba a la voz de abajo: Mi + 11 = Mi♭
                // sobre Do, Fa + 10 = Mi♭ sobre Rem, Re + 10 = Do sobre Sol. Un acorde mordido en cada golpe desde el
                // 09-03, que FuerteEsAcorde deshacía nota a nota (rnb neo-soul: 6.370 notas por canción).
                // …Y SE CONDUCE COMO LAS OTRAS VOCES: puesta siempre encima de la aguda, seguía sus saltos (conduccion:
                // rnb 3,5 → 4,3 st por voz). Entre sus octavas de la grave a una octava sobre la aguda, sin unísono ni
                // semitono con otra voz del acorde, la más cercana a la séptima del acorde anterior.
                const clasePc = (((pitchComping + septimaVL) % 12) + 12) % 12;
                const candidatasSeptima = [];
                for (let altura = vGrave + 1; altura <= vAguda + 12; altura += 1) {
                  if ((((altura % 12) + 12) % 12) === clasePc && vocesConducidasAqui.every((voz) => Math.abs(voz - altura) > 1)) candidatasSeptima.push(altura);
                }
                let notaSeptima = pitchComping + septimaVL;
                while (notaSeptima <= vAguda) notaSeptima += 12;
                if (candidatasSeptima.length && Number.isFinite(ultimaSeptimaConducida)) {
                  notaSeptima = candidatasSeptima.reduce((mejor, altura) => (Math.abs(altura - ultimaSeptimaConducida) < Math.abs(mejor - ultimaSeptimaConducida) ? altura : mejor));
                }
                ultimaSeptimaConducida = notaSeptima;
                pushVoice(notaSeptima, r.startStep + barOffset, durGolpe, Math.max(1, Math.round(rootVelocity * 0.54)));
              }
            } catch (e) { window.RedDeFallos?.avisar(e, "sin séptima"); }
          }
        } else {
          pushVoice(pitchComping, r.startStep + barOffset, durGolpe, rootVelocity);
          // Quinta del power chord, comprobada contra el modo. El helper solo sustituye en
          // modos con 2ª menor (frigio); en blues/mayor/menor devuelve la quinta justa
          // intacta, que es lo que hardrock, grunge, rock y punk necesitan.
          pushVoice(window.UtilesDeClipMidi.segundaVozDelPowerChord(pitchComping), r.startStep + barOffset, durGolpe, Math.max(1, Math.round(rootVelocity * 0.78)));
        }
        // …Y LA TERCERA CUANDO NO ES UNA GUITARRA (2026-08-09, oído: "acordes pobres…
        // reparte cuatro golpes por acorde separados entre sí"). Este generador sirve a
        // DOS cosas distintas: la guitarra rítmica de rock, donde raíz+quinta ES el
        // power chord y la tercera sobra, y los `chords`/`keys` de house y compañía,
        // donde raíz+quinta es un acorde sin color — no dice si es mayor o menor.
        // Medido en house: 1,82 voces por golpe, con 4,2 golpes por compás separados una
        // negra. Eso es justo lo que describe el oído. La guitarra se queda como está.
        // Knob: window.ACORDE_CON_TERCERA = false.
        // La tercera suelta solo cuando NO hubo conducción (ahí ya va dentro del voicing).
        if (!esGuitarraDeRock && !vocesConducidasAqui && window.ACORDE_CON_TERCERA !== false
            && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function') {
          try {
            const calidadForzada = calidadDeLaProgresion(pitchComping);
            const calidad = calidadForzada || window.UtilesDeClipMidi.acordeDiatonicoDesde(pitchComping, 3, 10);
            let tercera = pitchComping + (Number(calidad && calidad.tercera) || 3);
            // LA TERCERA TAMBIÉN SE CUANTIZA (2026-08-11): se añade DESPUÉS del snap del
            // root, y sobre algunos grados salía fuera de la escala (medido en edm: 20
            // notas de do# — la "tercera" sobre la#— que eran exactamente el roce
            // sostenido chords×pad que el detector daba en ALTA).
            if (!calidadForzada && typeof window.quantizeToGenreScale === 'function') {
              try {
                const perfil3 = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
                const intervalos3 = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfil3) : null;
                if (Array.isArray(intervalos3) && intervalos3.length) {
                  const tonica3 = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
                  tercera = window.quantizeToGenreScale(Math.round(tercera), tonica3, intervalos3);
                }
              } catch (e) { window.RedDeFallos?.avisar(e, "se queda como estaba"); }
            }
            // La tercera y la séptima se apilan sobre la raíz, y hay grados donde caen a
            // semitono de otra voz del mismo golpe: eso no es color, es un acorde mordido
            // (medido en la primera ficha de gospel: 11 racimos en el piano, golpes como
            // [55,59,64,65]). Se comprueba antes de meter cada una, igual que ya se hace
            // con la novena del stab de house. Si muerde, esa voz no entra: un acorde de
            // tres voces limpias suena mejor que uno de cuatro con un roce dentro.
            const muerdeEnElGolpe = (candidata) => {
              try {
                const paso = r.startStep + barOffset;
                return (rebuilt || []).some((otra) => otra
                  && Math.round(Number(otra.startStep)) === Math.round(paso)
                  && Math.abs(Math.round(Number(otra.pitch)) - Math.round(candidata)) === 1);
              } catch (e) { return false; }
            };
            if (!muerdeEnElGolpe(tercera)) pushVoice(tercera, r.startStep + barOffset, r.durationSteps, Math.max(1, Math.round(rootVelocity * 0.62)));
            // …Y LA SÉPTIMA DONDE ES EL IDIOMA (2026-09-02, dictamen: "sin séptimas ni
            // novenas no es soul"). El comping de soul, funk, gospel, rnb, disco, bossa y
            // lofi tocaba tríadas: correcto en rock, pobre aquí. La séptima sale de la
            // misma calidad diatónica (min7 sobre menores, maj7/dom7 según grado), un
            // punto más floja que la tercera para que colorée sin mandar.
            // Knob: window.ACORDE_CON_SEPTIMA = false.
            const generoSeptima = String(state.autoComposerGenre || '').toLowerCase();
            if (window.ACORDE_CON_SEPTIMA !== false
                && pideSeptima(generoSeptima)
                && Number.isFinite(Number(calidad && calidad.septima))) {
              const septimaCandidata = pitchComping + (calidadForzada ? calidadForzada.septima : intervaloDeSeptima(generoSeptima, calidad.septima));
              if (!muerdeEnElGolpe(septimaCandidata)) pushVoice(septimaCandidata, r.startStep + barOffset, r.durationSteps, Math.max(1, Math.round(rootVelocity * 0.54)));
              // LA NOVENA: PENDIENTE, Y CON MEDIDA EN CONTRA (2026-09-09). Arriba está el
              // dictamen entero —"sin séptimas ni novenas no es soul"— y la novena sigue sin
              // hacerse. Se intentó aquí mismo (paleta de chord-modes por género y sección,
              // a 14 semitonos, solo en secciones llenas) y el A/B con misma semilla y misma
              // receta dijo que NO: no entraba en funk, gospel, jazz ni rnb (11→11, 8→8,
              // 18→18, 0→0 novenas) y donde hubo cambio fue a peor —bossanova 18→2—, o sea
              // que la voz añadida DESPLAZA otras en algún filtro posterior en vez de sumarse.
              // Se retira en vez de dejarla apagada: código que no se ejecuta es la deuda que
              // este repo lleva años pagando. Para retomarlo hay que averiguar primero por qué
              // este bloque no corre en esos géneros, y quién se come la voz en bossanova.
            }
          } catch (e) { window.RedDeFallos?.avisar(e, "sin tercera: el acorde queda como estaba, nunca se cae"); }
        }
      }
      // ANTICIPACIÓN (F7-D, solo estribillo): en compases alternos, un push corto en el
      // paso 15 con el acorde del compás SIGUIENTE — el rasgueo que empuja la frase. Es
      // el gesto que más distingue una rítmica viva de una secuenciada.
      if (saborSeccion === 'lleno' && barMode === 1 && baseRoots.length) {
        const perBarRootSig = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[bar + 1]) : NaN;
        const deltaSig = (Number.isFinite(perBarRootSig) && Number.isFinite(chordRootForClip))
          ? perBarRootSig - chordRootForClip : 0;
        let pitchPush = baseRoots[0].rootPitch + deltaSig;
        const pisoPush = /guitar/.test(String(trackId).toLowerCase()) ? 38 : 45;
        while (pitchPush < pisoPush) pitchPush += 12;
        pushVoice(pitchPush, 15 + barOffset, 1, 96);
        pushVoice(window.UtilesDeClipMidi.segundaVozDelPowerChord(pitchPush), 15 + barOffset, 1, 75);
      }
    }
    midiClip.notes = rebuilt;
    midiClip.length = genBars * STEPS_PER_BAR;
    window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, trackId, "rhythm");
    // Arco de frase+macro compartido (dramaturgia F3): la rítmica de acordes
    // (chords de house/electrónicos, comping) también crece hacia el clímax.
    if (typeof window.applySharedPhraseArcToClipNotes === "function") {
      midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: STEPS_PER_BAR, role: "accomp" });
    }
    normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    // GOLPES → TENIDAS CUANDO EL TIMBRE ES UN PAD (2026-08-11). Este generador escribe
    // GOLPES de comping (varios por compás, tres voces por golpe): con un pluck o una
    // guitarra eso es rítmica; con un PAD de release largo cada golpe sigue sonando cuando
    // llegan los siguientes y la pista se convierte en decenas de voces solapadas — medido
    // en dark: 528 notas/60 s con darkpad frente a 82 de techno con pluck, y el barro que
    // el usuario oyó ("sucio al juntarse"). El primer intento fue cambiarle el TIMBRE a
    // pluck y fue una regresión ("dark perdió la narrativa": el darkpad de los acordes ES
    // la atmósfera del género). El remedio correcto era la DENSIDAD: mismo timbre, pero
    // los golpes de cada compás con el mismo pitch se funden en UNA tenida hasta fin de
    // compás. La atmósfera se queda; el apilado desaparece.
    const instrumentoDelCanalRitmica = String(
      (window.state && window.state.channels && window.state.channels[trackId]
        && window.state.channels[trackId].instrument) || "").toLowerCase();
    const esPadSostenidoRitmica = /(darkpad|^pad$|industrial-drone)/.test(instrumentoDelCanalRitmica);
    if (esPadSostenidoRitmica
        && Array.isArray(midiClip.notes) && midiClip.notes.length) {
      // v2 — GATE, NO FUSIÓN (2026-08-12, "se ha perdido la narrativa de dark, antes decía
      // más"). La v1 fundía los golpes del mismo pitch en UNA tenida por compás: mató el
      // barro… y también el PULSO — el ostinato de 8 golpes/compás del darkpad era el motor
      // narrativo de dark (528 golpes/min → 45, medido). El remedio correcto es el gate:
      // se conservan TODOS los ataques (el ritmo, el decir) y cada golpe dura solo hasta el
      // siguiente del mismo pitch — las colas no se apilan, el barro no vuelve.
      const ordenadas = [...midiClip.notes].sort((a, b) => (a.startStep || 0) - (b.startStep || 0));
      const ultimaPorPitch = new Map();
      let recortadas = 0;
      for (const notaRit of ordenadas) {
        const pitchRit = Math.round(Number(notaRit.pitch) || 0);
        const stRit = Number(notaRit.startStep) || 0;
        const previa = ultimaPorPitch.get(pitchRit);
        if (previa) {
          const finPrevia = (Number(previa.startStep) || 0) + (Number(previa.durationSteps) || 1);
          if (finPrevia > stRit) { previa.durationSteps = Math.max(1, stRit - (Number(previa.startStep) || 0)); recortadas += 1; }
        }
        ultimaPorPitch.set(pitchRit, notaRit);
      }
      if (recortadas) midiClip.modifiedAt = Date.now();
    }
    // ACENTO DE BACKBEAT EN EL COMPING (2026-08-25, eval:oficio: backbeat 1,02-1,21 vs
    // vara 1,15 — la guitarra rítmica/keys tocaba TODOS los golpes a la misma velocity =
    // rasgueo de máquina). Un guitarrista de banda apoya el 2 y el 4 con la caja y
    // aligera el resto (el "chank" respirando con el backbeat). Solo géneros de banda
    // con backbeat: reggae/ska quedan fuera (su acento es el offbeat del skank, ya
    // idiomático), blues fuera (comping laid-back deliberado, ver la tabla de acentos
    // de batería). Pase FINAL sobre velocities ya resueltas (arco/variación incluidos).
    // Knob: window.COMPING_BACKBEAT = false.
    {
      const generoComping = String(state.autoComposerGenre || '').toLowerCase();
      if (window.COMPING_BACKBEAT !== false
          && /^(rock|punk|metal|hardrock|grunge|funkrock|funk|pop)$/.test(generoComping)
          && Array.isArray(midiClip.notes) && midiClip.notes.length >= 4) {
        const SPB_BB = window.STEPS || 16;
        for (const notaBB of midiClip.notes) {
          if (!notaBB || !Number.isFinite(Number(notaBB.velocity))) continue;
          const pasoBB = ((Math.round(Number(notaBB.startStep) || 0) % SPB_BB) + SPB_BB) % SPB_BB;
          const factorBB = (pasoBB === 4 || pasoBB === 12) ? 1.18
            : (pasoBB === 0 ? 1.0 : 0.84);   // el 1 se respeta; el relleno aligera
          notaBB.velocity = Math.max(24, Math.min(124, Math.round(Number(notaBB.velocity) * factorBB)));
        }
        midiClip.modifiedAt = Date.now();
      }
    }
    // EL ARPA MEDIEVAL, MANO LIGERA EN LA VUELTA (2026-12-08, juez: SIN-RESPIRO en medieval ars-nova, valle 67 %, y
    // saltarello, 71 %). La danza medieval no tiene break y el arpa daba sus cinco acordes por compás (en 0, 4, 8, 10 y 12,
    // tres notas cada uno) en la vuelta igual que en el clímax. En la vuelta da solo los del 1 y el 3 —lo que hace quien
    // toca la estampida: aligerar la mano y apretar al repetirla—. Lo pide la cara con `arpaLigeraEnLaVuelta`.
    {
      const recetaDeLaDanza = (typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe()) || {};
      if (recetaDeLaDanza.arpaLigeraEnLaVuelta === true && String(trackId).toLowerCase() === "chords"
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        const compasDeInicioDanza = Math.max(0, Math.round(Number(clip.startBar) || 0));
        const esVuelta = (paso) => String(window.getAutoComposerPhaseAtBar?.(compasDeInicioDanza + Math.floor(paso / STEPS_PER_BAR))?.key || "").toLowerCase() === "groove";
        const antes = midiClip.notes.length;
        midiClip.notes = midiClip.notes.filter((nota) => {
          const paso = Math.round(Number(nota.startStep) || 0);
          return !esVuelta(paso) || paso % (STEPS_PER_BAR / 2) === 0;
        });
        if (midiClip.notes.length !== antes) midiClip.modifiedAt = Date.now();
      }
    }
    traceComposition({ generator: "RhythmPattern", role: "rhythm" });
    return true;
  }

  window.RitmicaDesdePatron = {
    generarRitmicaDesdePatron,
    esGuitarraElectricaDeBanda: (genero) => GENEROS_GUITARRA_ELECTRICA.has(String(genero || '').toLowerCase()),
    pideSeptima,
    intervaloDeSeptima,
  };
})();
