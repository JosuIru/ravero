/**
 * Iqa'at — ritmos clásicos de la percusión árabe para que la darbuka del AutoDJ
 * VARÍE y EVOLUCIONE en vez de repetir un único patrón (el usuario: "la darbuka,
 * hihat y bongos no varían ni evolucionan mucho").
 *
 * Cada iqa es un ciclo de 16 steps con Dum (kick, grave), Tak (snare, agudo) y riq
 * (hihat). Son los ritmos reales de la música árabe/oriental. applyArabicRhythmVariation
 * rota a uno nuevo (evitando repetir) y lo escribe en state.patterns → la darbuka
 * (que reemplaza kick/snare/hihat en arabic) suena distinta por sección/canción.
 *
 * Se engancha desde run-bar (en arabic, en límites de frase con probabilidad) y
 * desde el reroll de canción.
 */
(function () {
  'use strict';

  // EL FADER DEL USUARIO MANDA (2026-08-30): las dinámicas de sección del árabe
  // escribían volúmenes cada compás sin mirar si el usuario acababa de mover el
  // fader, deshaciendo su ajuste. Mismo guard que run-bar y la orquestación.
  const faderEnManosDelUsuario = (id) => (typeof window.isChannelVolumeUserHeld === 'function')
    && window.isChannelVolumeUserHeld(id);

  // D = Dum (grave), T = Tak (agudo). hihat = riq (relleno sutil).
  //
  // ESQUELETOS CONTRASTADOS (2026-10-29). Las cartas de idioma (docs/caras/cartas/mundo.md)
  // cazaron que maqsum, baladi y saidi eran inventos: el "maqsum" era un tresillo 3+3+2 de
  // seis Dum y el saidi tenía los Dum dobles donde no van. Se reescriben contra la tabla de
  // durub de M. Frishkopf (U. Alberta, «Some Arab rhythmic cycles», 2009), que coincide con
  // la ficha de Maqam World (Abu Shumays) en compás y con Wikipedia («Dumbek rhythms») en el
  // ayyub. Se escribe SOLO el esqueleto Dum/Tak: los adornos (ka, rellenos en el iss) los pone
  // el riq y el intérprete — un esqueleto adornado deja de reconocerse como su iqa.
  //
  // Cómo cae cada compás en la rejilla de 16 pasos:
  //  · 4/4 (maqsum, baladi, saidi): 1 corchea = 2 pasos → la notación de 8 casillas se
  //    lee en los pasos pares.
  //  · 2/4 (malfuf, ayoub): 1 semicorchea = 1 paso, 8 pasos por ciclo → DOS ciclos por
  //    compás; así es como se sienten de rápidos y cíclicos.
  //  · 8/4 (masmoudi kabir, chiftetelli): 1 corchea = 1 paso → UN ciclo por compás. El
  //    compás de 16 pasos se estira al ciclo; a 90-120 BPM el ciclo dura lo que un compás,
  //    más rápido que el masmoudi de tarab, pero conserva el dibujo.
  //
  // LO QUE NO CABE (documentado, no añadido): el sama'i thaqil es de 10 tiempos (Frishkopf: dum…tek |
  // dum dum tek, el ciclo de la forma sama'i) y no entra en 16 pasos sin deformarlo. Todos los consumidores (este archivo, bass-line-generator, percusion-del-alma,
  // arabicAcentosDelIqa → maqam-idiom/symbolic-composer/partitura) recorren 16 pasos fijos.
  // Si hiciera falta: un campo `pasosPorCiclo: 10` que solo lean los consumidores que lo
  // conozcan, y que applyArabicRhythmVariation lo excluya del pool mientras run-bar no sepa
  // tocar ciclos que no son de 16.
  //
  // EL WAHDA (2026-10-29, el usuario: «mete el wahda»): 4/4, D · · T · · T · en corcheas (Frishkopf) — un solo Dum
  // y dos Tak que caen a contratiempo de la negra: el iqa más desnudo, el del tarab lento y el mawwal con pulso.
  // Entra en la rotación general y en las de percusion-del-alma (las dos rotan por Object.keys) y, por su peso
  // lento, en el saba (duelo) junto al ayoub y su pariente el chiftetelli.
  const ARABIC_IQAAT = {
    // Maqsum — el más común: D T . T | D . T . (Dum en 1 y 3, Tak en 1+, 2+ y 4).
    // Base del pop árabe y del shaabi.
    maqsum: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    },
    // Baladi (masmoudi saghir) — el maqsum con el primer Tak convertido en Dum:
    // D D . T | D . T . — ese Dum-Dum de entrada es lo que lo hace terrenal.
    baladi: {
      kick:  [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    // Saidi — D T . D | D . T .: los dos Dum SEGUIDOS cruzan el centro del compás (2+ y 3),
    // el empujón del tahtib (la danza del bastón del Alto Egipto).
    saidi: {
      kick:  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    },
    // Masmoudi kabir (8/4) — D D . T | D . T T en negras: la primera mitad pesa (dos Dum),
    // la segunda se va hacia el Tak. Ciclo largo y pesado del tarab.
    masmoudi: {
      kick:  [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
    },
    // Ayoub (2/4) — D . . T D . T . en semicorcheas: rápido, corto y cíclico, el del zar y
    // el dhikr. Doblado a 16 pasos (dos ciclos por compás).
    ayoub: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    // Malfuf — 2/4 ligero y URGENTE (D _ _ T _ _ T _), el de las entradas/procesiones.
    // Doblado a 16 steps (dos ciclos por compás). Auditoría 07-17: faltaba y es de los
    // más usados del repertorio. Contrastado 10-29: ya estaba bien.
    malfuf: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    // Chiftetelli (8/4) — lento y sinuoso: D . T T . T T . | D . D . T . . . en corcheas
    // (el "dum, tek-tek, tek-tek, dum-dum, tek" que se canta). El de las baladas y la danza
    // lenta; da a saba/andalusí un ciclo largo que respira (antes su subset era de UN solo
    // iqa → ritmo clavado toda la receta). La primera mitad son Tak dobles: el vaivén.
    chiftetelli: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    },
    // SAMA'I THAQIL 10/8 (2026-11-06, PLAN-CICLOS-NO-16 «lo siguiente» 1; antes «lo que no cabe», arriba): D · · T · D D T · ·
    // (Frishkopf: «dum…tek | dum dum tek», 3+2+2+3). Las 10 corcheas del ciclo caen en los pasos de SAMAI.pasos
    // (k·1,6: 0,2,3,5,6,8,10,11,13,14) y el reloj (get-step-timing, getSamaiSec) las suena iguales, como el zortziko.
    // Dum en las corcheas 0, 5 y 6 (pasos 0, 8, 10); Tak en 3 y 7 (pasos 5, 11); el riq en las diez. No rota con los demás:
    // solo suena en la canción que lo elige entera (SAMAI.cancionEnSamai), para que melodía y bajo vayan en su ciclo.
    samai: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    },
    // Wahda 4/4: D · · T · · T · (Dum 0; Tak 6 y 12). El riq marca la negra y deja respirar el hueco.
    wahda: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    },
  };

  let lastIqa = null;
  let generoDelUltimoIqa = null; // qué género escribió lastIqa (es estado de módulo)

  // AFINIDAD DE IQA POR RECETA (cazado por eval:variety:audible: arabic JUSTA
  // 0.291 — andalusi/shaabi/baladi compartían ritmo porque el iqa se elegía al
  // azar entre TODOS cada 8 compases). Cada forma tiene sus iqa'at idiomáticos:
  // el baladi empieza en Dum-Dum terrenal, el shaabi es festivo (maqsum/saidi),
  // el andalusí va sobre el ciclo largo del masmoudi, el saba (duelo) sobre el
  // ayoub hipnótico… y el TAQSIM va SIN percusión (es improvisación libre sobre
  // bordón — con batería es otra cosa). Rotación viva DENTRO del subconjunto.
  // Receta sin entrada = todos (comportamiento clásico).
  const IQA_POR_RECETA = {
    baladi: ['baladi', 'maqsum'],
    shaabi: ['maqsum', 'saidi', 'malfuf'],
    // Subsets ampliados a ≥2 (auditoría 07-17): andalusi/saba tenían UN solo iqa
    // alcanzable → el ritmo no rotaba en toda la receta pese al tick cada 8 compases.
    andalusi: ['masmoudi', 'chiftetelli'],
    // Sin ayoub (2026-11-30, juez de caras: 16 golpes por compás): es el 2/4 rápido del zar, y la carta de saba pide iqa lento o nada.
    // Sin chiftetelli (2026-12-06, juez de caras): aquí va en corcheas —el ciclo de 8/4 metido en un compás, ocho golpes— y
    // con los adornos de la darbuka quedaba en 8-9 por compás, cuando la carta pide ≤6. El masmoudi pequeño (la fila
    // `baladi`: D D · T | D · T ·, tres Dum y dos Tak; a este tempo es el masmoudi que nombra su carta, y deja sitio a
    // un adorno sin pasar de seis) y el wahda son los dos lentos de verdad de la tabla.
    saba: ['baladi', 'wahda'],
    taqsim: [],
  };
  const CARAS_SIN_RIQ = new Set(['saba']);

  // EL SAMA'I ES DE LA CANCIÓN ENTERA (2026-11-06). Un ciclo de 10 no puede entrar y salir de la rotación cada 8 compases:
  // los clips de melodía y bajo se escriben por delante, y medio clip en 10 y medio en 4/4 son dos compases a la vez. Una
  // de cada tres canciones de la cara andalusí (la forma clásica, la del sama'i) va en sama'i de principio a fin.
  const SAMAI = {
    pasos: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14],   // la corchea k del ciclo en el paso round(k·1,6)
    cancionEnSamai() {
      if (typeof state === 'undefined' || !state) return false;
      if (String(state.autoComposerGenre || '').toLowerCase() !== 'arabic') return false;
      const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : state.autoComposerSongRecipe;
      if (!receta || receta.name !== 'andalusi') return false;
      return ((Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0)) * 7 + 2) % 3) === 0;
    },
    // Dónde suena de verdad cada paso, en pasos: las corcheas en k·1,6; lo de en medio, a mitad entre sus dos corcheas.
    posicionDelPaso(paso) {
      const p = ((Math.round(paso) % 16) + 16) % 16;
      const indice = SAMAI.pasos.indexOf(p);
      if (indice >= 0) return indice * 1.6;
      const anterior = SAMAI.pasos.filter((x) => x < p).length - 1;
      const desde = anterior * 1.6;
      const hasta = anterior + 1 < SAMAI.pasos.length ? (anterior + 1) * 1.6 : 16;
      return (desde + hasta) / 2;
    },
    // Las notas de un clip (melodía, bajo, acompañamiento) al paso de corchea más cercano del ciclo: la melodía y la
    // darbuka en el mismo compás. Dos notas iguales que caen en el mismo paso se funden en la primera.
    cenirAlCiclo(midiClip) {
      if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return 0;
      const vistas = new Set();
      let movidas = 0;
      const salida = [];
      for (const nota of midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0))) {
        const inicio = Math.round(Number(nota.startStep) || 0);
        const compas = Math.floor(inicio / 16);
        const paso = inicio - compas * 16;
        const destino = SAMAI.pasos.reduce((mejor, candidato) => (Math.abs(candidato - paso) < Math.abs(mejor - paso) ? candidato : mejor), SAMAI.pasos[0]);
        const huella = (compas * 16 + destino) + ':' + Math.round(Number(nota.pitch));
        if (vistas.has(huella)) continue;
        vistas.add(huella);
        if (destino !== paso) { nota.startStep = compas * 16 + destino; movidas += 1; }
        salida.push(nota);
      }
      midiClip.notes = salida;
      return movidas;
    },
  };

  function applyArabicRhythmVariation(force) {
    if (typeof state === 'undefined' || !state) return null;
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'arabic') return null;
    if (!state.patterns) return null;

    let keys = Object.keys(ARABIC_IQAAT).filter((nombre) => nombre !== 'samai');
    const receta = (typeof window.getActiveSongRecipe === 'function')
        ? window.getActiveSongRecipe()
        : state.autoComposerSongRecipe;
      const subset = receta && IQA_POR_RECETA[receta.name];
      if (Array.isArray(subset)) {
        if (!subset.length) {
          // Taqsim: silencio de percusión REAL (vaciar patrones, no elegir iqa).
          // …y la palmada (12-07, juez de caras): se vaciaban bombo, caja y charles, y en el pico seguían sonando las
          // palmas del patrón sembrado (5 por compás).
          for (const track of ['kick', 'snare', 'hihat', 'clap']) {
            if (!Array.isArray(state.patterns[track])) continue;
            for (let i = 0; i < 16; i += 1) state.patterns[track][i] = false;
            if (typeof syncPatternToBank === 'function') {
              try { syncPatternToBank(track); } catch (e) { window.RedDeFallos?.avisar(e, 'syncPatternToBank'); }
            }
          }
          lastIqa = 'taqsim-silencio';
          return 'taqsim-silencio';
        }
        keys = subset;
      }
    if (SAMAI.cancionEnSamai()) keys = ['samai'];
    // PRNG DE LA COMPOSICIÓN, NO EL DEL AUDIO (2026-09-21). b6347717 (17-S) barrió 432
    // Math.random() de src/audio, src/effects y src/instruments para que "el compositor no
    // dependa de cuántos dados tiró el audio antes" — y aquí se pasó de alcance: este módulo
    // vive en src/audio/ pero ELIGE EL IQA DE LA CANCIÓN, o sea que escribe notas
    // (state.patterns). Con el PRNG del audio, la misma semilla componía otro ritmo según el
    // orden de carga (dos pases de la huella dieron maqsum y saidi —con los esqueletos de
    // entonces, 0,3,6,8,11,14 contra 0,4,5,8,12,13— y el bajo los siguió: su acento sale
    // de arabicAcentosDelIqa). Se restaura Math.random, que es lo que siembra
    // Motor.componer y lo que usa el propio llamante para decidir si rota (run-bar.js: `Math.random() < 0.35`).
    let pick = keys[Math.floor(Math.random() * keys.length)];
    if (!force && keys.length > 1) {
      let guard = 0;
      while (pick === lastIqa && guard < 8) { pick = keys[Math.floor(Math.random() * keys.length)]; guard += 1; }
    }
    lastIqa = pick;
    // Se anota QUIÉN escribió el iqa: es estado de módulo y lo lee otro género (ver
    // arabicAcentosDelIqa). Sin esto, la fuga era silenciosa y dependía del historial.
    generoDelUltimoIqa = String(state.autoComposerGenre || '').toLowerCase();
    const iqa = ARABIC_IQAAT[pick];

    for (const track of ['kick', 'snare', 'hihat']) {
      if (!Array.isArray(state.patterns[track]) || !Array.isArray(iqa[track])) continue;
      // EL SABA VA SIN RIQ (2026-12-06, juez de caras): es el maqam del duelo y su carta pide un iqa lento o ninguna
      // percusión. En el pico la pandereta del masmoudi (doce golpes por compás) cascabeleaba sobre el lamento: aquí la
      // darbuka sola, Dum y Tak.
      const callaElRiq = track === 'hihat' && receta && CARAS_SIN_RIQ.has(receta.name);
      for (let i = 0; i < 16; i += 1) {
        state.patterns[track][i] = !callaElRiq && iqa[track][i] === 1;
      }
      // ACENTOS Dum/Tak (auditoría 07-17): al rotar de iqa solo se escribían los
      // booleanos y las velocities del patrón anterior quedaban huérfanas → la
      // darbuka sonaba con dinámica PLANA (el Dum del downbeat igual que un relleno).
      // Dum grave fuerte en los apoyos, Tak medio con el cierre acentuado, riq sutil.
      const velocidades = state.patternVelocities && state.patternVelocities[track];
      if (Array.isArray(velocidades)) {
        for (let i = 0; i < 16; i += 1) {
          if (callaElRiq || iqa[track][i] !== 1) { velocidades[i] = 0; continue; }
          if (track === 'kick') velocidades[i] = (i === 0 || i === 8) ? 0.95 : 0.8;
          else if (track === 'snare') velocidades[i] = (i >= 13) ? 0.7 : 0.6;
          else velocidades[i] = (i % 4 === 0) ? 0.5 : 0.34;
        }
      }
      if (typeof syncPatternToBank === 'function') {
        try { syncPatternToBank(track); } catch (e) { window.RedDeFallos?.avisar(e, 'syncPatternToBank'); }
      }
      if (typeof syncPatternToActiveArrangementClip === 'function') {
        try { syncPatternToActiveArrangementClip(track, false); } catch (e) { window.RedDeFallos?.avisar(e, 'syncPatternToActiveArrangementClip'); }
      }
    }
    state.autoComposerArabicIqa = pick;
    return pick;
  }

  // Tick de variación GARANTIZADA por compás (se llama desde run-bar-maintenance,
  // que corre lo PRIMERO en el ciclo, ANTES de cualquier abort del lock de
  // rendimiento). Así, aunque la CPU vaya justa y se congele lo PESADO (cargar
  // samples de instrumento), lo BARATO (ritmo y maqam) sigue evolucionando → arabic
  // nunca "cae en modo estable sin variaciones".
  // DINÁMICA POR SECCIÓN: entran/salen instrumentos y sube/baja la energía según la
  // macro-fase, para que arabic tenga ESTRUCTURA de canción (intro suave con oud
  // solo → build entra el ney → clímax todo a tope → breakdown se queda el dron sin
  // percusión → outro resuelve). Antes sonaba siempre la misma textura ("se queda
  // sin variaciones, no sube/baja, no se nota el cambio de sección").
  // ney = volumen del canal; darbuka = multiplicador leído en arabic-percussion.
  // El ney sigue el papel que le da el director (2026-12-28, al dejar la resiembra de fijarlo en 0,87): en el groove
  // contesta y queda bajo el solista; en build, break y outro lleva la voz y conserva la presencia que tenía.
  const ARABIC_SECTION_TEXTURE = {
    intro:     { ney: 0.0,  darbuka: 0.45, bass: 0.55, oud: 0.78 },
    build:     { ney: 0.77, darbuka: 0.78, bass: 0.7,  oud: 0.82 },
    prechorus: { ney: 0.5,  darbuka: 0.8,  bass: 0.72, oud: 0.82 },
    groove:    { ney: 0.54, darbuka: 0.95, bass: 0.8,  oud: 0.85 },
    chorus:    { ney: 0.8,  darbuka: 1.0,  bass: 0.85, oud: 0.88 },
    peak:      { ney: 0.85, darbuka: 1.1,  bass: 0.9,  oud: 0.9 },
    drop:      { ney: 0.85, darbuka: 1.1,  bass: 0.9,  oud: 0.9 },
    // EL BREAK ES EL TURNO DEL NEY (2026-10-01). Esta tabla callaba el ney y dejaba el laúd; el
    // plan de capas (section-layer-plans-data.js, 09-17) dice lo contrario —"el turno del ney:
    // entra el aliento y calla el laúd"— y entre las dos no sonaba NINGUNO: medido en el primer
    // break que ha tenido el género (conBreakDeTaqsim), quedaban bajo, cuerda y bordón, con el ney
    // componiendo 17 notas por clip a fader 0. Manda el plan, que es el más reciente y el que
    // decide quién escribe: el ney suena, la darbuka sigue callada y el bajo abajo.
    break:     { ney: 0.87, darbuka: 0.0,  bass: 0.3,  oud: 0.7 },
    breakdown: { ney: 0.87, darbuka: 0.0,  bass: 0.3,  oud: 0.7 },
    bridge:    { ney: 0.55, darbuka: 0.5,  bass: 0.55, oud: 0.82 },
    outro:     { ney: 0.8,  darbuka: 0.55, bass: 0.5,  oud: 0.6 },
    final:     { ney: 0.6,  darbuka: 0.8,  bass: 0.65, oud: 0.72 },
    loop:      { ney: 0.7,  darbuka: 0.9,  bass: 0.78, oud: 0.85 },
  };
  let lastSectionApplied = null;
  function applyArabicSectionDynamics() {
    if (typeof state === 'undefined' || !state) return;
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'arabic') return;
    const phase = String(state.autoComposerMacroPhase || 'loop').toLowerCase();
    if (phase === lastSectionApplied) return;          // solo al CAMBIAR de sección
    const tex = ARABIC_SECTION_TEXTURE[phase] || ARABIC_SECTION_TEXTURE.loop;
    lastSectionApplied = phase;
    // Multiplicador de la darbuka (lo lee arabic-percussion). 0 = sin percusión.
    state.autoComposerArabicDarbukaMul = tex.darbuka;
    // Volúmenes de canal (respetan mute manual). El ney ENTRA/SALE por sección.
    if (typeof setChannelVolume === 'function' && state.channels) {
      // El ney=0 de intro/break es silencio PEDIDO: sellado contra la siembra y el
      // balance (censo de pausas 2026-07-31, S1). La fase siguiente y el restaurador
      // de salida lo limpian al escribir >0 sin flag.
      // UN FADER, UN DUEÑO (2026-11-10): lo que el director musical dirige en esta fase es suyo (medido: el oud de
      // acompañamiento saltaba a 0,81 al abrir el break y el director lo bajaba a 0,45 en cuatro compases). Solo las dos
      // voces del oud: el ney tiene papel en el director pero su fader no lo mueve (medido: sin esta textura sonaba en la intro).
      const loDirigeElDirector = (id) => (id === 'lead' || id === 'instrument') && Number.isFinite(window.DirectorMusical?.volObjetivo?.('arabic', phase, id));
      const setVol = (id, v) => { if (loDirigeElDirector(id)) return; if (state.channels[id] && !state.channels[id].muted && !faderEnManosDelUsuario(id)) { try { setChannelVolume(id, v, v <= 0.001 ? { silencioIntencional: "arabic-seccion" } : { nivelDeSeccion: true }); } catch (e) { window.RedDeFallos?.anotar(e, 'arabic-rhythms.js · setVol'); } } };
      setVol('ney', tex.ney);
      setVol('lead', tex.oud);
      setVol('instrument', tex.oud);
      setVol('bass', tex.bass);
    }
  }

  let lastIqaBar = -1;
  let lastMaqamBar = -1;
  function applyArabicVariationTick(currentBar) {
    if (typeof state === 'undefined' || !state) return;
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'arabic') {
      // SALIDA DE GÉNERO (oído 07-19, paridad con flamenco/balkan): sin anular el
      // phase-guard, al VOLVER a arabic en la misma macro-fase la textura no se
      // re-aplicaba (ney/darbuka pegados a 0 si salimos en break); y el ney=0 del
      // break quedaba pegado al género siguiente (volume-balance no cubre 'ney').
      if (lastSectionApplied !== null) {
        if (state.channels && typeof setChannelVolume === 'function') {
          // Al DEFAULT del canal, no a 1 (censo 2026-07-31, S11): el 1 plano era un
          // pico de un compás hasta que el balance convergía. Misma tabla que el balance.
          const volsNeutros = window.AUTO_COMPOSER_DEFAULT_CHANNEL_VOLS || {};
          ['ney', 'lead', 'instrument', 'bass'].forEach((id) => {
            if (state.channels[id] && !state.channels[id].muted && !faderEnManosDelUsuario(id)) { try { setChannelVolume(id, Number(volsNeutros[id]) || 0.75); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
          });
        }
        state.autoComposerArabicDarbukaMul = 1;
        lastSectionApplied = null;
      }
      // El árabe como ALMA de una mezcla mantiene su dron (ver ensureArabicDrone, que decide la guarda).
      if (typeof window.ensureArabicDrone === 'function') {
        try { window.ensureArabicDrone(Math.floor(Number(currentBar) || 0)); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureArabicDrone (alma)'); }
      }
      return;
    }
    const bar = Math.floor(Number(currentBar) || 0);
    if (bar <= 0) return;
    // Dinámica por sección (energía/instrumentos entran y salen) — barato, solo
    // actúa al CAMBIAR de macro-fase. Da estructura de canción a arabic.
    try { applyArabicSectionDynamics(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyArabicSectionDynamics'); }
    // Dron de tónica (qarar): cuerpo armónico sostenido bajo la melodía → "suena a
    // canción, no a trozos; consonancia entre instrumentos".
    if (typeof window.ensureArabicDrone === 'function') {
      try { window.ensureArabicDrone(bar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureArabicDrone'); }
    }
    // Ritmo (iqa) cada 8 compases — el cambio de ritmo no es jarring.
    if (bar % 8 === 0 && bar !== lastIqaBar) {
      lastIqaBar = bar;
      applyArabicRhythmVariation();
    }
    // Maqam (escala/estilo) cada 24 compases — cambio mayor, más espaciado.
    if (bar % 24 === 0 && bar !== lastMaqamBar
        && window.MaqamTuning && window.MaqamTuning.MAQAM_DEFINITIONS) {
      lastMaqamBar = bar;
      // Pool ACOTADO POR GÉNERO (espejo de GENRE_MAQAM_WEIGHTS del reroll): iterar
      // TODAS las claves de MAQAM_DEFINITIONS metía las ragas indias (bhairav/kafi/
      // bhairavi) en la rotación de arabic → "suena a raga a mitad de tema". El
      // reroll por canción ya estaba acotado; esta segunda ruta intra-canción no.
      // SIN nahawand/kurd NI RAST (oído 07-18): rast es de base MAYOR y el usuario lo
      // vetó a oído dos veces ("el árabe perdió identidad" / "no parece árabe") — la
      // teoría de que "es microtonal" no gana a la oreja. Mismo criterio que el reroll:
      // solo maqamat de identidad inequívoca (bayati/saba frigios con cuarto de tono,
      // hijaz con la 2ª aumentada).
      const POOL_POR_GENERO = {
        arabic: ["hijaz", "hijaz", "hijaz", "bayati", "bayati", "saba", "saba"],
        indian: ["bhairav", "bhairav", "kafi", "bhairavi"],
      };
      const genreKeyForMaqam = String(state.autoComposerGenre || "arabic").toLowerCase();
      // POOL DE LA RECETA primero (oído 07-19 "los subgéneros se mezclan/arrastran"):
      // el rotador usaba el pool del GÉNERO entero → una canción saba acababa en hijaz
      // a mitad. Si el reroll publicó la firma de la receta, se rota DENTRO de ella
      // (saba se queda saba; taqsim alterna bayati↔hijaz). Fallback: pool de género.
      const poolFirma = Array.isArray(state.autoComposerMaqamPool) && state.autoComposerMaqamPool.length
        ? state.autoComposerMaqamPool : null;
      const keys = (poolFirma || POOL_POR_GENERO[genreKeyForMaqam] || POOL_POR_GENERO.arabic)
        .filter((m) => window.MaqamTuning.MAQAM_DEFINITIONS[m]);
      if (!keys.length) return;
      // Mismo caso que el iqa' (2026-09-21): el MAQAM es la escala y las alturas de toda la
      // canción — composición pura — y b6347717 lo llevó al PRNG del audio en el mismo
      // barrido. Restaurado a Math.random por la misma razón.
      let pick = keys[Math.floor(Math.random() * keys.length)];
      let guard = 0;
      while (keys.length > 1 && pick === state.autoComposerSongMaqam && guard < 8) {
        pick = keys[Math.floor(Math.random() * keys.length)]; guard += 1;
      }
      state.autoComposerSongMaqam = pick;
      const baseScale = (typeof window.MaqamTuning.getGenreMaqamScale === 'function')
        ? window.MaqamTuning.getGenreMaqamScale(genreKeyForMaqam) : null;
      if (baseScale && typeof window.setAutoComposerScale === 'function') {
        window.setAutoComposerScale(baseScale);
        state.autoComposerSongScale = baseScale;
      }
    }
  }

  window.ARABIC_IQAAT = ARABIC_IQAAT;
  // ACENTOS DEL CICLO = los pasos con DUM (el golpe grave que sostiene el iqa). Se expone
  // para que la MELODÍA pueda apoyarse donde se apoya la percusión, igual que hace el
  // flamenco con `flamencoAcentosDelPalo`. Sin esto, la dinámica del lead usaba aritmética
  // de 4/4 (acento cada 4 pasos) mientras el iqa apoyaba en otro sitio: en saidi —Dum en
  // 0-6-8— el Dum de 2+ salía SIN acento y el acento de 4 caía en hueco.
  // Devuelve null en taqsim (percusión en silencio): allí la melodía es libre y no hay
  // ciclo al que agarrarse, que es justo el carácter del taqsim.
  function arabicAcentosDelIqa() {
    // NO PRESTAR EL COMPÁS A OTRO GÉNERO. lastIqa solo lo escribe applyArabicRhythmVariation,
    // que está gateada a 'arabic'; pero esta función la consume maqam-idiom para indian, que
    // nunca puede alimentarla. Resultado: en una sesión fresca indian no recibía acentos, y si
    // arabic había sonado antes heredaba SUS acentos —baladi, 0-2-8— mientras la tabla
    // india golpea en 0-4-12: cuatro de los seis apoyos melódicos caían donde no hay percusión.
    // Es "la melodía acentúa contra su propio compás" otra vez, ahora por fuga de estado entre
    // géneros, y encima dependía del historial de la sesión. Si el género activo no es el que
    // lo escribió, no hay ciclo al que agarrarse y se devuelve null (como en taqsim).
    const generoActivo = String((typeof state !== 'undefined' && state ? state.autoComposerGenre : '') || '').toLowerCase();
    if (!generoDelUltimoIqa || generoActivo !== generoDelUltimoIqa) return null;
    const iqa = ARABIC_IQAAT[lastIqa];
    if (!iqa || !Array.isArray(iqa.kick)) return null;
    const acentos = [];
    for (let paso = 0; paso < 16; paso += 1) if (iqa.kick[paso] === 1) acentos.push(paso);
    return acentos.length ? acentos : null;
  }

  // Sin global nuevo: el sama'i cuelga de arabicAcentosDelIqa (como posicionAksak de balkanMeter). `activo()` es la
  // canción en sama'i Y el iqa sonando; lo leen el reloj (get-step-timing) y el embudo (ceñir las notas al ciclo).
  arabicAcentosDelIqa.samai = Object.freeze({
    pasos: SAMAI.pasos,
    cancionEnSamai: SAMAI.cancionEnSamai,
    activo: () => SAMAI.cancionEnSamai() && (typeof state !== 'undefined' && state && state.autoComposerArabicIqa === 'samai'),
    posicionDelPaso: SAMAI.posicionDelPaso,
    cenirAlCiclo: SAMAI.cenirAlCiclo,
  });
  window.arabicAcentosDelIqa = arabicAcentosDelIqa;
  window.applyArabicRhythmVariation = applyArabicRhythmVariation;
  window.applyArabicVariationTick = applyArabicVariationTick;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[ArabicRhythms] iqa\'at cargados:', Object.keys(ARABIC_IQAAT).join(', '));
  }
})();
