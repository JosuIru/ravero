/**
 * LA RUTA GENÉRICA · escribir un clip desde el patrón del secuenciador
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14. Cuerpo idéntico línea por
 * línea; lo comprueban `check:cuerposextraidos` y la huella.
 *
 * ESTA ES LA RUTA POR DEFECTO, la que escribe cuando ningún generador de familia reclama
 * la pista: convierte el patrón del secuenciador en notas. Por eso aparece en tantos
 * diagnósticos de oído con el mismo diagnóstico —"cae a ClipNotes"—: cuando una pista
 * suena genérica, suele ser que llegó aquí en vez de a su idioma.
 *
 * Los ayudantes llegan por `window.UtilesDeClipMidi` y por los namespaces de las familias
 * ya extraídas (la sección orquestal, sobre todo).
 */
(function() {
  'use strict';

  function generarDesdeClipNotes(midiClip, contexto) {
    const { clip, trackId, trackLower, traceComposition, chordRootPerBarForClip, keyShiftForClip } = contexto;
    // Generar notas MIDI desde clipNotes con variación para diferentes tracks
    const isLeadTrack = /(lead|solo|melody)/.test(trackLower);
    const isRhythmTrack = /(rhythm|chord|pad|keys)/.test(trackLower);
    let octaveShift = isLeadTrack ? 0 : (isRhythmTrack ? -12 : 0);
    // Variación de registro del stab/arp por CANCIÓN (también en esta ruta de clipNotes,
    // que usa patrón fijo): desplaza la octava según la variante de canción → el stab no
    // suena "siempre igual" entre temas.
    if (/(stab|arp)/.test(trackLower)
        && typeof window.isElectronicGenre === "function" && window.isElectronicGenre(state.autoComposerGenre)) {
      // TABLA EQUILIBRADA, como la ruta de generación (ver el bloque de 2026-08-10 más
      // arriba): era [0, 12, -12, 12], o sea DOS de cada cuatro canciones subiendo el stab
      // una octava entera y solo una bajándolo — "muy alto y estridente, tapa todo", que no
      // era ganancia sino ALTURA. La corrección se hizo entonces en una sola de las tres
      // rutas; esta es la segunda (2026-09-05, al soltar la variante de canción en todos
      // los géneros: sin esto el sesgo se le encendía a house, trance, dnb y synthwave,
      // que hasta ahora tenían la variante congelada y nunca lo habían sufrido).
      octaveShift += [0, 12, -12, 0][(((Number(state.autoComposerSongVariant) || 0) % 4) + 4) % 4];
    }

    // DESUNÍSONO (07-11): clipNotes es UNA frase compartida — cuando varias pistas
    // caen aquí a la vez (modelo aún no cargado / sin generador propio) salían
    // IDÉNTICAS nota a nota ("triple unísono" arp+melody+instrument oído en vivo).
    // Texturas (arp/stab): rotación de fase determinista por pista (2/4/6 pasos) →
    // misma armonía, distinto dibujo (eco/antifonía). instrument: colchón adelgazado
    // (1 nota de cada 4, sostenida, octava abajo) — nunca una tercera línea densa.
    const esTexturaArpStab = /(arp|stab)/.test(trackLower);
    let rotacionPasos = 0;
    if (esTexturaArpStab) {
      let hashPista = 0;
      for (let i = 0; i < trackLower.length; i++) hashPista = (hashPista * 31 + trackLower.charCodeAt(i)) | 0;
      rotacionPasos = 2 + (Math.abs(hashPista) % 3) * 2;
    }
    const esColchonSinModelo = /^(instrument|harmony)/.test(trackLower);

    // EL SOSTÉN ARMÓNICO SOSTIENE (2026-08-16, medido con `npm run eval:guitarras`). La
    // duración por defecto de esta ruta era 1 PASO —una semicorchea— para todo lo que no
    // fuese rhythm ni lead, y ahí caen keys, pad y chords: el colchón de la banda tocaba
    // picoteando. Medido: en metal la pista `keys` daba 60 % de notas de 1 paso y NINGUNA
    // pasaba de 3 (0,36 s); en rock, 26 % de 1 paso y tope 3. Un teclado que nunca sostiene
    // no es un colchón, y es buena parte de lo que se oye como "le falta cuerpo y
    // consistencia, suena rudimentaria". `esColchonSinModelo` ya trataba bien este caso pero
    // solo cubría `instrument` y `harmony` — y se nota en la misma medida: `instrument` era
    // la única pista de acompañamiento con mediana de 3 pasos.
    //   La duración NO es un valor fijo largo, sino la distancia HASTA EL SIGUIENTE ATAQUE:
    // un valor fijo sobre una semilla de 16 notas por compás dejaría 4 voces solapadas de
    // forma permanente = barro y coste de CPU, además de convertir el colchón en un cluster.
    // Sostener hasta el siguiente cambio es lo que hace un teclista y no solapa nada.
    //   Se excluyen ska y reggae: ahí el teclado hace SKANK, que es corto POR DEFINICIÓN
    // (ver [[skank-offbeat-y-pads-clonados]]); alargarlo sería romper el género. Los géneros
    // con idioma propio (salsa, jazz, clásica) no llegan hasta aquí: retornan antes con su
    // generador. Tope de 8 pasos (blanca) para no dejar notas eternas si la semilla es rala.
    const generoDeSkank = /^(ska|reggae)$/.test(String(state.autoComposerGenre || '').toLowerCase());
    const esSostenArmonico = !generoDeSkank
      && /^(keys|pad|chords|strings|organ)/.test(trackLower);
    // LA FLAUTA SE QUEDÓ FUERA DEL LIGADO (2026-08-31). El sostén armónico curó el picoteo
    // de keys/pad/chords/strings/organ —el comentario de abajo lo mide: la pista `keys` de
    // metal tenía el 52 % de las notas en UN paso— porque la semilla es melódica y sus
    // duraciones son de melodía (`duration: 1` y `duration: 0.5` en phrase-renderer).
    // `flute`, `ney` y `winds` no están en esa lista NI en ninguna otra: heredaban esas
    // duraciones tal cual, o sea semicorcheas sueltas. Una flauta no picotea: mientras no
    // ataque otra nota, sostiene el aliento.
    //   Pero NO son colchón: se les da el ligado del sostén y NO el filtro de cabezas de
    // beat, que las volvería un pad de acordes en vez de una voz. El aire lo abre después
    // WIND_BREATH, que sí las alcanza (usa el banco de la pista).
    const esVozDeAliento = /^(flute|ney|winds|whistle|pipe)/.test(String(trackLower || ''));
    // ESQUIVE DE LA MELODÍA para el acompañamiento que sale de clipNotes (2026-08-17).
    // Estas pistas son una copia TRANSPUESTA de la melodía, así que se mueven en paralelo
    // con ella y quedan a semitono en muchos pasos: el detector `choque-vertical` marcaba
    // ambient `instrument × keys` con 25,3% de 2ª menor y cinematic `chords × strings` con
    // 13,2%. Mismo remedio ya validado en el pad: la nota que roza entra MUY floja, el
    // acorde conserva sus notas y el roce deja de oírse. Mismo knob que el del pad.
    const esquivarMelodiaAqui = esSostenArmonico
      && !/^(lead|solo|melody)/.test(trackLower);
    const rozaConLaMelodiaClipNotes = esquivarMelodiaAqui
      ? window.UtilesDeClipMidi.construirDetectorDeRoceConMelodia(window.UtilesDeClipMidi.VOCES_CANTANTES)
      : () => false;
    if (esquivarMelodiaAqui) {
      // Sello para el segundo pase (run-bar-maintenance): si la melodía cambia después
      // de escribirse este clip, se regenera y el esquive corre otra vez, ya con ella.
      midiClip.__esquivaMelodia = true;
      midiClip.__esquiveDeLeadVersion = Number(rozaConLaMelodiaClipNotes.versionMelodias) || 0;
    }
    const compasBaseDelClip = Math.round(Number(clip.startBar) || 0);
    // SECCIÓN DE METALES DE BANDA: FIGURAS, NO AMETRALLADORA (2026-08-23). En salsa, blues,
    // soul, funk y latin la pista `brass` cae a ClipNotes, y la semilla trae una nota en
    // CADA uno de los 16 pasos; el "mambo staccato" de abajo solo acorta y acentúa. Medido
    // con eval:bandmelody (3 pasadas): brass era la pista con más notas del tema, dur=1 paso,
    // 100 % staccato, 5-7 alturas, reversos 75-90 % — un paseo aleatorio en semicorcheas,
    // que es justo "la banda del Titanic". Una sección de metales real toca FIGURAS con aire
    // entre ellas: la moña/mambo de salsa (3-3-2 y su respuesta anticipada), los stabs en
    // el backbeat del blues/soul con un riff en el cierre de frase, el hit sincopado del funk.
    // Aquí se deja pasar solo los pasos de la figura del compás (alternan por compás: llamada
    // y respuesta), conservando las alturas de la semilla (ya siguen el acorde). Las notas de
    // la figura duran hasta el siguiente golpe (tope 4 pasos), no 1. Knob: BRASS_FIGURAS=false.
    const pasosDeFiguraDeSeccion = (compasLocal) => window.SeccionOrquestalDeClip.figuraDeSeccionPara(trackLower, compasBaseDelClip + compasLocal);
    const atenuarSiRoza = (nota, pasosPorCompasAten) => {
      if (!nota || !esquivarMelodiaAqui) return nota;
      const compasAbs = compasBaseDelClip + Math.floor((Number(nota.startStep) || 0) / pasosPorCompasAten);
      if (!rozaConLaMelodiaClipNotes(nota.pitch, compasAbs)) return nota;
      nota.velocity = Math.max(12, Math.round((Number(nota.velocity) || 80) * 0.35));
      return nota;
    };
    // Pasos que de verdad llevan nota, con el MISMO criterio que usa el bucle de abajo:
    // sin esto, "hasta el siguiente ataque" mediría contra notas que luego se descartan.
    const pasosConAtaque = [];
    if (esSostenArmonico || esVozDeAliento) {
      for (let s = 0; s < state.clipNotes.length; s += 1) {
        const n = state.clipNotes[s];
        if (!n || !Number.isFinite(n.midi)) continue;
        // El mismo criterio que aplica el bucle de abajo, figura incluida: si esta pista
        // tiene figura de sección, los ataques son los suyos y no las cabezas de beat.
        // Medir contra un criterio distinto daría duraciones que no casan con las notas.
        const figuraAqui = pasosDeFiguraDeSeccion(Math.floor(s / (window.STEPS || 16)));
        if (figuraAqui) {
          if (!figuraAqui.includes(s % (window.STEPS || 16))) continue;
        } else if (!esVozDeAliento && (s % 4) !== 0) continue;
        pasosConAtaque.push(s);
      }
    }
    const duracionHastaSiguienteAtaque = (step) => {
      for (let i = 0; i < pasosConAtaque.length; i += 1) {
        if (pasosConAtaque[i] > step) return Math.max(1, Math.min(8, pasosConAtaque[i] - step));
      }
      // Última nota del clip: sostiene hasta el final, con el mismo tope.
      return Math.max(1, Math.min(8, state.clipNotes.length - step));
    };

    // SNAP A LA ESCALA VIGENTE (afinación 07-20, sonda melodic-tuning): clipNotes son
    // notas semilla que pueden venir de OTRA tonalidad (canción/género anterior) y esta
    // ruta las copiaba TAL CUAL — era el firmante nº1 de choques de b9 en ~10 géneros
    // (trance stab 30%, hiphop arp 36%, soul/ska brass 27%, chillout pad/keys...).
    // Cuantizar a la escala actual conserva ritmo y contorno; solo corrige la clase de
    // nota.
    // SEGUIR EL ACORDE (07-25, medido con el detector choque-vertical): el snap a escala
    // de arriba corrige la CLASE de nota, pero esta ruta seguía copiando la misma frase
    // semilla compás tras compás → la pista se quedaba CLAVADA en la tónica mientras el
    // resto de la banda seguía la progresión. Medido en rock: bass y guitar_rhythm en C#
    // (el acorde del compás) y keys en B todo el rato = 14% de roce de 2ª menor entre
    // pistas. Aquí la semilla se transpone al acorde del compás del clip (por el camino
    // corto, sin saltos de octava) ANTES del snap a escala, que sigue afinando el
    // resultado. Sin progresión (drone/atmósfera) el delta es 0 = no-op.
    // POR COMPÁS, NO SOLO EL PRIMERO (2026-08-05): esto tomaba chordRootPerBarForClip[0]
    // y transponía el clip ENTERO con el acorde del primer compás — en un clip de 2-4
    // compases, los demás se quedaban en el acorde anterior. Medido en classical: brass
    // con solo el 63 % de sus notas dentro del acorde del compás (36 % en orchestral),
    // el peor de todas las pistas — "no parece que toquen la misma canción". El array ya
    // viene por compás; aquí se consulta por compás como hace el resto del archivo.
    const desplazamientoAcordeDeCompas = (compasLocal) => {
      if (!Array.isArray(chordRootPerBarForClip) || !chordRootPerBarForClip.length) return 0;
      const idx = Math.max(0, Math.min(chordRootPerBarForClip.length - 1, Math.round(compasLocal) || 0));
      const raizDelCompas = Number(chordRootPerBarForClip[idx]);
      // La raíz sobre la que se ESCRIBIÓ el buffer (sello de apply-instrument-layer), no la
      // tónica actual: el buffer envejece y restar la actual dejaba al órgano de rock un
      // acorde por detrás del bajo (38 % de compases, 2026-08-22).
      const raizSellada = Number(state.clipNotesRoot);
      const raizBase = (Number.isFinite(raizSellada) ? raizSellada : Number(state.autoComposerPhraseRoot)) + (Number(keyShiftForClip) || 0);
      if (!Number.isFinite(raizDelCompas) || !Number.isFinite(raizBase)) return 0;
      let delta = Math.round(raizDelCompas - raizBase) % 12;
      if (delta > 6) delta -= 12;
      if (delta < -6) delta += 12;
      return delta;
    };

    let ajustarAEscala = (p) => p;
    if (typeof window.quantizeToGenreScale === 'function') {
      const tonicaSnap = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
      let intervalosSnap = null;
      try {
        const perfilSnap = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
        intervalosSnap = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfilSnap) : null;
      } catch (e) { intervalosSnap = null; }
      if (Array.isArray(intervalosSnap) && intervalosSnap.length) {
        ajustarAEscala = (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonicaSnap, intervalosSnap);
      }
    }

    midiClip.notes = [];
    for (let step = 0; step < state.clipNotes.length; step++) {
      const note = state.clipNotes[step];
      if (!note || !Number.isFinite(note.midi)) continue;
      // Colchón y sostén armónico: solo cabezas de beat. Sin este filtro el ligado de abajo
      // no sirve de nada — la semilla trae una nota en CADA uno de los 16 pasos, así que
      // "hasta el siguiente ataque" siempre valdría 1 y el teclado seguiría picoteando.
      // Menos notas y más largas es lo que convierte una semilla melódica en un colchón.
      // LA FIGURA MANDA SOBRE EL FILTRO DE CABEZAS (2026-08-31). El filtro de arriba solo
      // deja pasar múltiplos de 4, y `strings` es pista de sostén → se comía ENTEROS el
      // guajeo de salsa y el contratiempo balcánico, que atacan en 2, 6, 10 y 14. Una figura
      // que no puede colocar su contratiempo no es una figura: se calcula ANTES y, cuando
      // existe, ella decide los pasos (para eso está escrita).
      const figuraDeEsteCompas = pasosDeFiguraDeSeccion(Math.floor(step / (window.STEPS || 16)));
      if (figuraDeEsteCompas) {
        if (!figuraDeEsteCompas.includes(step % (window.STEPS || 16))) continue;
      } else if ((esColchonSinModelo || esSostenArmonico) && (step % 4) !== 0) continue;

      // Aplicar variación según tipo de track (+ el acorde DE SU COMPÁS: ver arriba)
      const desplazamientoAcorde = desplazamientoAcordeDeCompas(Math.floor(step / (window.STEPS || 16)));
      let pitch = note.midi + octaveShift + desplazamientoAcorde;
      if (esColchonSinModelo) pitch -= 12;
  
      // FIX sustain: note.duration (de signature-layers/motifs) se propaga a durationSteps
      // para que el scheduler emita notas largas reales (ej: trap 808 duration:8).
      const rawNoteDuration = Number(note.duration);
      const hasExplicitDuration = Number.isFinite(rawNoteDuration) && rawNoteDuration > 0;

      // Para rhythm: power chords (raíz + quinta). Default 2 steps si no hay duration explícito.
      if (isRhythmTrack) {
        // El COLCHÓN DE TECLAS entra por aquí (medido: en metal la pista `keys` toma esta
        // rama, isRhythmTrack=true, 116 notas), y con ella se llevaba la duración de una
        // guitarra rítmica: la de la semilla, que vale 1 paso = una semicorchea. De ahí que
        // el 51 % de las notas de `keys` durase un paso y ninguna pasara de 3.
        // Un órgano doblando el power chord es correcto —eso no se toca—, lo que no es
        // correcto es que lo PIQUE en vez de sostenerlo. La guitarra rítmica conserva su
        // duración corta, que ahí es el idioma (downpicking, palm mute).
        const rhythmDurationSteps = esSostenArmonico
          ? Math.max(hasExplicitDuration ? Math.round(rawNoteDuration) : 1, duracionHastaSiguienteAtaque(step))
          : (hasExplicitDuration ? Math.max(1, Math.round(rawNoteDuration)) : 2);
        // SUELO del comping (07-11): el −12 de octava sobre una fuente ya grave
        // mandaba los acordes al SÓTANO (medido: chords en MIDI 24-31 = 32-49 Hz,
        // "pad/darkpad en subgraves" que embarra contra el bajo). El comping vive
        // de La1 (45) hacia arriba: plegar, no recortar (conserva la clase de nota).
        let rhythmPitch = pitch;
        while (rhythmPitch < 45) rhythmPitch += 12;
        rhythmPitch = ajustarAEscala(rhythmPitch);   // raíz del power chord a la escala
        const rootNote = typeof createMidiNote === "function"
          ? createMidiNote(clamp(rhythmPitch, 24, 96), step, rhythmDurationSteps, 85)
          : { pitch: clamp(rhythmPitch, 24, 96), startStep: step, durationSteps: rhythmDurationSteps, velocity: 85 };
        midiClip.notes.push(atenuarSiRoza(rootNote, window.STEPS || 16));
        // La 5ª iba CRUDA (+7, "consonante siempre") — TERCERA aparición del bug de la
        // quinta fuera del modo (2026-08-13): en el ambient de WHOLETONE el pad escribía
        // E+B y G#+D# (la wholetone no tiene quinta justa) = 18 notas fuera de escala
        // sostenidas, medido en snapshot. El helper comprobado contra el modo ya existe:
        // en escalas con quinta justa devuelve +7 intacto (rock igual que siempre).
        const segundaVozClipNotes = window.UtilesDeClipMidi.segundaVozDelPowerChord(rhythmPitch);
        const fifthNote = typeof createMidiNote === "function"
          ? createMidiNote(clamp(segundaVozClipNotes, 24, 96), step, rhythmDurationSteps, 75)
          : { pitch: clamp(segundaVozClipNotes, 24, 96), startStep: step, durationSteps: rhythmDurationSteps, velocity: 75 };
        midiClip.notes.push(atenuarSiRoza(fifthNote, window.STEPS || 16));
      } else if (isLeadTrack) {
        // Lead: respetar note.duration directo (antes hacía *2, ahora coherente con signature-layers).
        const leadDurationSteps = hasExplicitDuration
          ? Math.max(1, Math.round(rawNoteDuration))
          : 1;
        const velocity = note.velocity ? Math.round(note.velocity * 100) : 90;
        const leadPitchAjustado = ajustarAEscala(pitch);
        const leadNote = typeof createMidiNote === "function"
          ? createMidiNote(clamp(leadPitchAjustado, 24, 96), step, leadDurationSteps, velocity)
          : { pitch: clamp(leadPitchAjustado, 24, 96), startStep: step, durationSteps: leadDurationSteps, velocity };
        midiClip.notes.push(leadNote);
      } else {
        // Otros tracks (pad/arp/bass melódico): respetar duration si existe.
        const otherDurationSteps = esColchonSinModelo
          ? Math.max(3, Math.round(rawNoteDuration) || 3)
          // El sostén armónico liga hasta el siguiente ataque en vez de picotear una
          // semicorchea (ver la nota larga arriba). El resto —arp, stab, pluck— conserva el
          // paso corto: ahí lo breve ES el idioma.
          //   El ligado se aplica TAMBIÉN cuando la semilla trae duración explícita, porque
          // `state.clipNotes` es una semilla MELÓDICA compartida y sus duraciones son de
          // melodía: copiarlas al colchón es heredar la escasez del lead. Medido: con el
          // ligado solo en el caso "sin duración explícita", la pista `keys` de metal seguía
          // con el 52 % de las notas en 1 paso. Se toma el MAYOR de los dos, así que una nota
          // larga intencional de la semilla se respeta y no se introduce ningún solape que no
          // trajera ya la propia semilla.
          : ((esSostenArmonico || esVozDeAliento)
            ? Math.max(hasExplicitDuration ? Math.round(rawNoteDuration) : 1, duracionHastaSiguienteAtaque(step))
            : (figuraDeEsteCompas
              // Figura de metales: cada golpe dura hasta el siguiente de la figura (tope 4 pasos),
              // el último hasta el fin del compás. Un stab de 1 paso no es un stab, es un clic.
              ? window.SeccionOrquestalDeClip.duracionDeGolpeDeFigura(figuraDeEsteCompas, step % (window.STEPS || 16), window.STEPS || 16, window.SeccionOrquestalDeClip.topeDeGolpePara(trackLower))
              : (hasExplicitDuration ? Math.max(1, Math.round(rawNoteDuration)) : 1)));
        // La rotación de fase de las texturas (ver arriba) desplaza el paso de
        // colocación → arp/stab dibujan un eco, no un calco del lead.
        const stepColocado = rotacionPasos
          ? (step + rotacionPasos) % state.clipNotes.length
          : step;
        const otroPitchAjustado = ajustarAEscala(pitch);
        const midiNote = typeof createMidiNote === "function"
          ? createMidiNote(clamp(otroPitchAjustado, 24, 96), stepColocado, otherDurationSteps, 80)
          : { pitch: clamp(otroPitchAjustado, 24, 96), startStep: stepColocado, durationSteps: otherDurationSteps, velocity: 80 };
        midiClip.notes.push(midiNote);
      }
    }
    // TESELAR POR COMPÁS CON SU ACORDE (2026-08-22). El buffer clipNotes tiene 16 pasos = UN
    // compás, y el bucle de arriba solo produce ese compás: `desplazamientoAcordeDeCompas(
    // floor(step/16))` era SIEMPRE el del compás 0 — el "por compás" del 08-05 nunca llegaba
    // al compás 1 — y un clip de 2-4 compases salía con el resto VACÍO, que el relleno
    // posterior copiaba sin retransponer. Medido en clásica: brass (ClipNotes) clavado en
    // el acorde del primer compás mientras keys (Alberti) seguía el plan — "suenan 2 raíces
    // de las 4 que promete". Aquí se copia el compás generado a los siguientes con el
    // acorde de CADA uno (delta relativo al del compás 0, re-ajustado a escala).
    {
      const SPBt = window.STEPS || 16;
      const compasesDelClip = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
      if (compasesDelClip > 1 && midiClip.notes.length) {
        const baseCompas = midiClip.notes.filter((n) => Number(n.startStep) < SPBt);
        const d0 = desplazamientoAcordeDeCompas(0);
        for (let barT = 1; barT < compasesDelClip; barT += 1) {
          const dd = desplazamientoAcordeDeCompas(barT) - d0;
          for (const n of baseCompas) {
            const copia = (typeof createMidiNote === 'function')
              ? createMidiNote(Math.max(24, Math.min(96, ajustarAEscala(Number(n.pitch) + dd))), Number(n.startStep) + barT * SPBt, Number(n.durationSteps) || 1, Number(n.velocity) || 80)
              : { ...n, pitch: Math.max(24, Math.min(96, ajustarAEscala(Number(n.pitch) + dd))), startStep: Number(n.startStep) + barT * SPBt };
            midiClip.notes.push(copia);
          }
        }
        midiClip.length = compasesDelClip * SPBt;
      }
    }
  
    // ── ANCLA DEL COLCHÓN AL ACORDE DE SU COMPÁS (2026-08-25, residuo del choque de
    // hiphop tras arreglar el período de la progresión). El maratón de verificación lo
    // dejó aislado: con el fix, bajo y chords siguen la progresión al compás (Bbm7@54,
    // D@55, Gm7@56 — comprobado nota a nota en el snapshot), y el ÚNICO que rozaba era
    // el pad de esta ruta: sus voces SOSTENIDAS quedaban a semitono del acorde del compás
    // (chords en Sol# contra pad en Sol, 105 pasos de 2ª/9ª menor). El snap a escala no
    // basta: Sol es diatónico en blues de Sol… y aun así choca contra el Sol# del acorde
    // de Bbm del compás. La regla del arreglista es la misma que ya usa la ruta de
    // doblaje (anclarSostenidaAlAcorde): una nota LARGA de colchón se asienta en nota
    // del acorde; las cortas son paso y se dejan. Solo mueve ±1 semitono (a la clase de
    // acorde vecina) y solo cuando la nota NO es del acorde y roza a semitono con él —
    // no inventa voicings, corrige el roce sostenido medido.
    if ((/^(pad|synth_pad|harmony)/.test(trackLower))
        && Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
        && Array.isArray(midiClip.notes) && midiClip.notes.length
        && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function') {
      const SPB_ANCLA = window.STEPS || 16;
      const esMenorAncla = window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale);
      for (const notaAncla of midiClip.notes) {
        if (!Number.isFinite(Number(notaAncla.pitch))) continue;
        if ((Number(notaAncla.durationSteps) || 1) < 3) continue;   // las cortas son paso
        const compasAncla = Math.floor((Number(notaAncla.startStep) || 0) / SPB_ANCLA);
        const raizAncla = Number(chordRootPerBarForClip[Math.max(0, Math.min(chordRootPerBarForClip.length - 1, compasAncla))]);
        if (!Number.isFinite(raizAncla)) continue;
        const calidadAncla = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizAncla, esMenorAncla ? 3 : 4, 10);
        const claseRaizAncla = ((Math.round(raizAncla) % 12) + 12) % 12;
        // CON LA SÉPTIMA (la prueba de mesa lo cazó): el roce medido era pad Sol contra el
        // Sol#=Ab del acorde — la SÉPTIMA de Bbm7, que BoomBapLoop toca en todos sus
        // voicings. Sin ella en el set, el ancla no veía el roce que venía a curar.
        const clasesAcordeAncla = new Set([0, Number(calidadAncla.tercera) || 3, Number(calidadAncla.quinta) || 7, Number(calidadAncla.septima) || 10]
          .map((iv) => (claseRaizAncla + ((iv % 12) + 12) % 12) % 12));
        const claseNota = ((Math.round(notaAncla.pitch) % 12) + 12) % 12;
        if (clasesAcordeAncla.has(claseNota)) continue;              // ya es del acorde
        const rozaArriba = clasesAcordeAncla.has((claseNota + 1) % 12);
        const rozaAbajo = clasesAcordeAncla.has((claseNota + 11) % 12);
        if (!rozaArriba && !rozaAbajo) continue;                     // no roza: se deja
        notaAncla.pitch = Math.round(notaAncla.pitch) + (rozaArriba ? 1 : -1);
      }
    }
    if (midiClip.notes.length > 0) {
      // VOICE LEADING + SCALE FIT para LEAD: (1) eliminar saltos mayores a
      // 7st invirtiendo octava; (2) quantize a la escala firma del genero
      // (blues→blues, metal→phrygian, rock→minorPentatonic, etc) para que
      // las melodias suenen "idiomaticas" del genero en vez de natural minor
      // genericas.
      const isLeadTrackForVL = /(lead|solo|melody)/.test(trackLower);
      // Resolución de escala ELEVADA fuera del guard >1: la necesita tanto el
      // scale-fit de abajo como la RE-cuantización post-variación (ver más abajo).
      const SCALE_MAP = window.AUTO_COMPOSER_SCALE_MAP || null;
      // FUENTE ÚNICA de escala: usar la escala VIVA del composer (la misma que
      // cuantiza el riff de guitarra/bajo en riff-to-notes), para que el lead y
      // el acompañamiento NO toquen en escalas distintas tras el reroll por
      // canción. La tabla por género queda solo como fallback. (Antes esta tabla
      // divergía de la del riff: metal=harmonicMinor aquí vs phrygian allí,
      // blues=dorian aquí vs blues allí → choque.)
      const GENRE_SIG = {
        rock: 'minor', hardrock: 'mixolydian', pop: 'major',
        punk: 'minor', metal: 'phrygian', reggae: 'major',
        ska: 'major', blues: 'blues', funkrock: 'dorian', grunge: 'minor',
      };
      const genreForScale = String(state.autoComposerGenre || '').toLowerCase();
      // Por clave canónica: un nombre guardado con otra caja ("harmonicminor") ya no
      // se pierde y hace caer el lead a la tabla por género. Si la escala viva no
      // existe se conserva el comportamiento de antes (tabla, y si no, sin scale-fit:
      // no se fuerza rejilla de 12-TET a los géneros que la evitan a propósito).
      const liveScaleName = (typeof resolverClaveDeEscala === 'function')
        ? resolverClaveDeEscala(state.autoComposerScale)
        : state.autoComposerScale;
      const scaleName = (liveScaleName && SCALE_MAP && SCALE_MAP[liveScaleName])
        ? liveScaleName
        : GENRE_SIG[genreForScale];
      const scaleIntervals = scaleName && SCALE_MAP ? SCALE_MAP[scaleName] : null;
      const scaleTonic = Number(state.autoComposerPhraseRoot) || 48;
      // SKA/REGGAE — ARMONÍA A 2 VOCES: el trombón (pista brass) dobla la trompeta al unísono.
      // Bajarlo a la 3ª diatónica inferior → terceras paralelas = el sonido "sección" real.
      // Solo la pista brass (la trompeta=keys es el lead y va por otra rama).
      {
        const genreHorn = String(state.autoComposerGenre || "").toLowerCase();
        if ((genreHorn === "ska" || genreHorn === "reggae")
            && /brass|horn/.test(trackLower) && trackLower !== "keys"
            && typeof window.harmonizeReggaeHorns === "function") {
          window.harmonizeReggaeHorns(midiClip, { genre: genreHorn, scaleIntervals, tonic: scaleTonic });
          // Misma articulación que la trompeta (stabs/swells) → la sección "pega" JUNTA, no
          // el trombón sostenido bajo trompetas picadas.
          if (typeof window.applyReggaeHorns === "function") {
            window.applyReggaeHorns(midiClip, { genre: genreHorn, stepsPerBar: window.STEPS || 16 });
          }
          // Y contestan al solista en vez de taparlo (2026-09-03, ver reggae-idiom).
          if (typeof window.hornsRespondenAlSolista === "function") {
            window.hornsRespondenAlSolista(midiClip, { genre: genreHorn, clip: (typeof clip !== 'undefined' ? clip : null), stepsPerBar: window.STEPS || 16 });
          }
        }
      }
      // Pliega un pitch a la nota de escala más cercana (mismo criterio que el
      // scale-fit inline de toda la vida). Reutilizable: lo usa el voice-leading
      // de abajo Y la re-cuantización tras la variación determinista.
      const snapPitchToScale = (p) => {
        if (!scaleIntervals) return p;
        const pc = ((p - scaleTonic) % 12 + 12) % 12;
        if (scaleIntervals.includes(pc)) return p;
        let bestPc = scaleIntervals[0];
        let bestDist = 12;
        for (const deg of scaleIntervals) {
          const d = Math.min((deg - pc + 12) % 12, (pc - deg + 12) % 12);
          if (d < bestDist) { bestDist = d; bestPc = deg; }
        }
        const diffUp = (bestPc - pc + 12) % 12;
        const diffDown = (pc - bestPc + 12) % 12;
        return diffUp <= diffDown ? p + diffUp : p - diffDown;
      };
      if (isLeadTrackForVL && midiClip.notes.length > 1) {
        const notesSorted = midiClip.notes.slice().sort((a, b) =>
          (Number(a.startStep) || 0) - (Number(b.startStep) || 0)
        );
        let prevPitch = null;
        notesSorted.forEach((n) => {
          if (!n || !Number.isFinite(n.pitch)) return;
          let p = snapPitchToScale(n.pitch);
          // Voice leading
          if (prevPitch !== null) {
            while (p - prevPitch > 7) p -= 12;
            while (p - prevPitch < -7) p += 12;
          }
          p = Math.max(36, Math.min(84, p));
          n.pitch = p;
          prevPitch = p;
        });
      }
      if (typeof DEBUG_PERF_LOGGING !== 'undefined' && DEBUG_PERF_LOGGING) {
        console.log(`[refreshAutoDjManagedClipMidi] ${trackId}: generadas ${midiClip.notes.length} notas desde clipNotes`);
      }
      window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, trackId, isLeadTrack ? "lead" : (isRhythmTrack ? "rhythm" : "melodic"));
      // RE-CUANTIZACIÓN tras la variación determinista (BUG de ORDEN): el scale-fit
      // de arriba corría ANTES de applyDeterministicClipVariation, y la variación
      // desplaza pitches —en el caso de 1 nota con semitoneShift cromático [-1,-3,+5,+7],
      // que NO pasa por el scale-fit (solo cubría length>1)— dejando el lead FUERA de
      // escala ("melodía desafina / suena fuera de estilo"). Re-pliega a escala los
      // pitches del lead/melodía DESPUÉS de la variación. Octavas (±12) son no-ops aquí.
      // Flag de A/B (escape-hatch): window.LEAD_SCALE_REQUANTIZE = false desactiva la
      // re-cuantización para comparar a oído el lead CON vs SIN el fix (toma efecto en
      // los clips generados a partir de ese momento: cambia de género o espera regen).
      // …Y TAMBIÉN LAS MELÓDICAS SECUNDARIAS (2026-08-05, censo voz-en-otro-modo: 5 altas).
      // Las pistas que caen aquí como "melodic" (instrument/strings/synth_stab) pasaban SIN
      // ningún pliegue: sus semillas de clipNotes vienen en Do por defecto y salían contra
      // la tonalidad real (synthwave en Si menor con el instrument insistiendo en Do — 26 %
      // de sus notas en una clase que ninguna otra voz toca). Mismo criterio que el lead;
      // rhythm/pad/keys quedan FUERA a propósito (acordes con color deliberado — el defecto
      // conservador).
      const replegarMelodicaSecundaria = !isLeadTrackForVL && !isRhythmTrack
       ;
      if ((isLeadTrackForVL || replegarMelodicaSecundaria) && scaleIntervals) {
        midiClip.notes.forEach((n) => {
          if (n && Number.isFinite(n.pitch)) {
            n.pitch = Math.max(36, Math.min(84, snapPitchToScale(n.pitch)));
          }
        });

      }
      // FRASEO DE VIENTO (wind-phrasing.js): el soplador RESPIRA y SOSTIENE el
      // cierre de frase. ANTES de las apoyaturas a propósito: las notas largas
      // que crea aquí son justo el material sobre el que ellas pueden apoyar
      // (medido: sin esto el lead de viento casi no tenía notas de dur>=3, así
      // que el módulo de apoyaturas estaba puesto pero nunca disparaba).
      if (isLeadTrack && typeof window.applyWindPhrasingToClipNotes === "function") {
        midiClip.notes = window.applyWindPhrasingToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
          track: trackId,
        });
      }
      // CONTORNO EMOCIONAL (emotion-contour.js): inclina la frase hacia donde la
      // emoción de la canción pide ir (la tristeza cae, el asombro se eleva). Va aquí,
      // como capa transversal, porque el canal era HUÉRFANO: su único lector estaba en
      // symbolic-composer, que no escribe melodías (0 de 602 clips medidos).
      if (isLeadTrack && typeof window.applyEmotionContourToClipNotes === "function") {
        midiClip.notes = window.applyEmotionContourToClipNotes(midiClip.notes);
        midiClip.__emotionShaped = true;   // sello para eval:artistica: este clip pasó por el pase emocional
      }
      // APOYATURAS DE TENSIÓN (dramaturgia F3-2): solo el lead de esta ruta.
      if (isLeadTrack && typeof window.applyTensionOrnamentsToClipNotes === "function") {
        midiClip.notes = window.applyTensionOrnamentsToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
        });
      }
      // AGÓGICA (dramaturgia F3-3): rubato del lead en géneros expresivos.
      if (isLeadTrack && typeof window.applyMelodicAgogicsToClipNotes === "function") {
        midiClip.notes = window.applyMelodicAgogicsToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
        });
      }
      // CLAVE (dramaturgia F4): acentos de salsa/latin (gate por género en el pase).
      if (typeof window.applyClaveAccentsToClipNotes === "function") {
        midiClip.notes = window.applyClaveAccentsToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
        });
      }
      // Arco de frase+macro compartido (dramaturgia F3): la ruta genérica (chords/
      // pads/leads desde clipNotes) también empuja al mismo clímax que lead y bajo.
      // El lead gana además la respiración de cadencia del pase (role 'lead').
      if (typeof window.applySharedPhraseArcToClipNotes === "function") {
        midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
          role: isLeadTrack ? "lead" : "accomp" });
      }
      // PLIEGUE DE REGISTRO en el fallback clipNotes (07-20): la trompeta de SECCIÓN que
      // cae aquí (no lead, no secundaria idiomática) quedaba en registro grave apagado.
      // NO se excluye 'keys' aunque sea isRhythmTrack: en ska/reggae 'keys' ES la sección
      // de vientos (trompeta), no un comping de teclado. La tabla del helper solo pliega
      // instrumentos acústicos melódicos (trumpet/violin/sax...); un piano/órgano real en
      // keys no matchea → no-op seguro.
      const bancoClipFold = window.UtilesDeClipMidi.bancoEfectivoDePista(trackId);
      if (bancoClipFold) window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, { trackInstrumentBankForFold: bancoClipFold, trackIdParaRegistro: trackId });
      // MAMBO STACCATO para la SECCIÓN de metal (sax en 'brass', trompeta en 'keys/stab'): la brass
      // SECUNDARIA de salsa/latin caía por clipNotes con notas largas = "lánguida/sin ganas" (el mambo
      // staccato de r202 solo tocaba el LEAD). Aquí, para cualquier voz de METAL de salsa/latin, se
      // acortan a stabs cortos + acento en el pulso (mismo trato que el lead).
      const genClipMambo = String(state.autoComposerGenre || '').toLowerCase();
      // bancoClipFold vivía DENTRO de un if (unas líneas arriba, hasta el 2026-10-17): aquí,
      // fuera de ese bloque, no existía, y leerlo lanzaba ReferenceError justo en la
      // rama del mambo de salsa/latin/ska → el clip de la sección de metal se quedaba sin
      // generar (pista muda, sin excepción visible). Se pide el banco efectivo otra vez, que
      // es lo que aquel bloque hacía y no depende de que el pliegue esté activo.
      const bancoClipMambo = String(
        (state.channels && state.channels[trackId] && state.channels[trackId].instrument)
        || window.UtilesDeClipMidi.bancoEfectivoDePista(trackId)
        || '',
      ).toLowerCase();
      if ((genClipMambo === 'salsa' || genClipMambo === 'latin' || genClipMambo === 'ska')
          && /(trumpet|cornet|flugelhorn|trombone|sax|brass|horn)/.test(bancoClipMambo)
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        for (const n of midiClip.notes) {
          const d = Math.max(1, Number(n.durationSteps) || 1);
          n.durationSteps = Math.max(1, Math.min(2, Math.round(d * 0.6)));
          const step = (((Number(n.startStep) || 0) % 16) + 16) % 16;
          const v = Number(n.velocity) || 80;
          n.velocity = Math.max(28, Math.min(120, Math.round(v * (step % 4 === 0 ? 1.18 : 0.88))));
        }
      }
      // SECCIÓN DE METALES SINFÓNICA (2026-07-29). La pista `brass` de classical/orchestral
      // nació en r372 —antes esos géneros eran una orquesta SIN METALES— y al no tener un
      // generador propio cae en el melódico genérico, que le escribe semicorcheas sueltas.
      // Medido sobre el snapshot: brass tocaba en los pasos [0, 3, 6, 12] (mcd 3) mientras
      // bass iba en [0, 6, 10, 12] y strings/keys en corcheas (mcd 2). Subdivisiones
      // coprimas: las dos rejillas sólo coinciden en el primer tiempo del compás, y el oído
      // lo lee como "se ha roto" — es la patología `rejilla-incompatible` que el detector
      // marcó en ALTA y que apareció justo con esa pista.
      //
      // Los metales de una orquesta no puntean semicorcheas: sostienen y acentúan. Así que
      // se alinean a la corchea del conjunto y se les da cuerpo. No se toca ningún otro
      // género: en salsa el bloque de arriba les pide justo lo contrario (stabs cortos), y
      // en balcánico la fanfarria vive de su propio aksak.
      window.SeccionOrquestalDeClip.aplicarSueloDeCuerdas(midiClip, trackId, genClipMambo);
      if (/^(classical|orchestral|cinematic)$/.test(genClipMambo)
          && /brass|horn/.test(String(trackId || '').toLowerCase())
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        const yaColocadas = new Set();
        const alineadas = [];
        for (const n of midiClip.notes) {
          const pasoOriginal = Number(n.startStep) || 0;
          // Hacia ABAJO, nunca al vecino: Math.round empujaba el paso 15 al 16 — fuera
          // del compás — y el clip pasaba a ciclar a 17 pasos contra los 16 del resto:
          // la misma rejilla-incompatible que este bloque cura, pero derivando.
          n.startStep = Math.floor(Math.max(0, pasoOriginal) / 2) * 2;    // a la corchea del conjunto
          n.durationSteps = Math.max(2, Math.round(Number(n.durationSteps) || 1));
          // Cuantizar junta notas: dos que caían en pasos vecinos acaban en el mismo, y un
          // unísono exacto no suena a refuerzo, suena a nota con el ataque doblado.
          const clave = n.startStep + ':' + (Number(n.pitch) || 0);
          if (yaColocadas.has(clave)) continue;
          yaColocadas.add(clave);
          alineadas.push(n);
        }
        midiClip.notes = alineadas;
      }
      // LA TERCERA, TAMBIÉN EN ESTA RUTA (2026-08-09). Tercera vez que aparece el mismo fallo,
      // ahora por el camino de las frases semilla: medido, el pad de dark sale a 2,00 voces por
      // golpe y los keys de punk a 1,83, los dos escritos por aquí. Dos voces son raíz y quinta
      // — un power chord, que no dice si el acorde es mayor o menor, y por eso suena "pobre".
      // Los generadores propios ya se curaron (PAD_TERCERA_SIEMPRE, ACORDE_CON_TERCERA); esta
      // ruta copia la semilla tal cual y no completaba nada.
      //
      // Se hace DESPUÉS de transponer al acorde del compás y del snap a escala, para que la
      // tercera sea la del acorde que de verdad suena. Tres cautelas, las mismas que allí: solo
      // pistas armónicas, nunca guitarra (ahí raíz + quinta ES el power chord y es lo correcto),
      // y nunca sobre un golpe de UNA sola nota — a una melodía no se le inventa un acorde.
      //
      // Y UNA CUARTA, que salió de medirlo: FUERA LA FAMILIA DEL ROCK. En punk los keys pasaban
      // de 1,81 a 2,77 voces… y la energía de roce en semitonos de 2,79% a 6,64%. No es un
      // fallo del código sino del idioma: ahí el acompañamiento toca quintas justamente para NO
      // comprometer el modo, porque el lead va en pentatónica menor sobre acordes mayores, y
      // meterle la tercera mayor crea el choque mayor/menor de manual. En dark, que es donde el
      // acompañamiento sí es de tríadas, el tritono baja de 6,55% a 3,38%.
      // Y ACOTADO A LOS ELECTRÓNICOS, que es donde está medido y donde el acompañamiento es de
      // tríadas simples. Fuera queda de paso todo lo que use el idioma del power chord, y no se
      // le meten terceras diatónicas a un voicing de piano de jazz, que puede ser cuartal a
      // propósito. Ampliar a más familias exige medirlas: voces por golpe Y % en escala.
      // PODA DE CLUSTER DE ESCALA (2026-08-13, maratón: reggaeton armonía-inerte ALTA).
      // Algunas semillas de pad traen 5-6 clases POR GOLPE (la escala entera como acorde).
      // Un cluster así es INVARIANTE bajo transponer+snap (la escala transpuesta y
      // cuantizada a sí misma es la misma escala): el pad mostraba la misma huella los
      // 36 compases mientras bajo y chords rotaban la afroOne — la progresión no podía
      // llegarle porque tocaba TODO siempre. Un golpe con 5+ clases no es un voicing, es
      // barro: se poda a las clases del acorde diatónico del compás (raíz/3ª/5ª).
      if (/^(pad|keys|chords|harmony|synth_pad)/.test(trackLower)
          && Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        const SPB_PODA = window.STEPS || 16;
        const golpesPoda = new Map();
        for (const nota of midiClip.notes) {
          if (!Number.isFinite(Number(nota.pitch))) continue;
          const paso = Number(nota.startStep) || 0;
          if (!golpesPoda.has(paso)) golpesPoda.set(paso, []);
          golpesPoda.get(paso).push(nota);
        }
        const fueraDelAcorde = new Set();
        for (const [paso, notasDelGolpe] of golpesPoda) {
          const clases = new Set(notasDelGolpe.map((n) => (((Math.round(n.pitch) % 12) + 12) % 12)));
          if (clases.size < 5) continue;   // voicing razonable: no se toca
          const compasPoda = Math.floor(paso / SPB_PODA);
          const raizPoda = Number(chordRootPerBarForClip[Math.max(0, Math.min(chordRootPerBarForClip.length - 1, compasPoda))]);
          if (!Number.isFinite(raizPoda) || typeof window.UtilesDeClipMidi.acordeDiatonicoDesde !== 'function') continue;
          const calidadPoda = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizPoda, window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale) ? 3 : 4, 10);
          const clasesAcorde = new Set([0, Number(calidadPoda.tercera) || 3, Number(calidadPoda.quinta) || 7]
            .map((iv) => ((Math.round(raizPoda) + iv) % 12 + 12) % 12));
          for (const nota of notasDelGolpe) {
            if (!clasesAcorde.has((((Math.round(nota.pitch) % 12) + 12) % 12))) fueraDelAcorde.add(nota);
          }
        }
        if (fueraDelAcorde.size) midiClip.notes = midiClip.notes.filter((n) => !fueraDelAcorde.has(n));
      }
      const _generoDeLaTercera = String(state.autoComposerGenre || '').toLowerCase();
      const _acompañamientoDeTriadas = (typeof window.isElectronicGenre === 'function')
        && window.isElectronicGenre(_generoDeLaTercera)
        && !/(rock|punk|metal|grunge|garage|stoner|hardrock|postpunk)/.test(_generoDeLaTercera);
      if (_acompañamientoDeTriadas
          && /^(pad|keys|chords|harmony|synth_pad)/.test(trackLower)
          && !/guitar/.test(trackLower)
          && Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        const pasosPorCompasTercera = window.STEPS || 16;
        const notasPorGolpe = new Map();
        for (const nota of midiClip.notes) {
          if (!Number.isFinite(Number(nota.pitch))) continue;
          const paso = Number(nota.startStep) || 0;
          if (!notasPorGolpe.has(paso)) notasPorGolpe.set(paso, []);
          notasPorGolpe.get(paso).push(nota);
        }
        const vocesAñadidas = [];
        for (const [paso, notasDelGolpe] of notasPorGolpe) {
          const clases = new Set(notasDelGolpe.map((n) => (((Math.round(n.pitch) % 12) + 12) % 12)));
          if (clases.size < 2 || clases.size >= 3) continue;   // ni melodía suelta ni tríada ya completa
          const compasDelGolpe = Math.floor(paso / pasosPorCompasTercera);
          const indice = Math.max(0, Math.min(chordRootPerBarForClip.length - 1, compasDelGolpe));
          const raizDelCompas = Number(chordRootPerBarForClip[indice]);
          if (!Number.isFinite(raizDelCompas)) continue;
          // La tercera se pide POR GRADO, no como intervalo fijo: en una escala menor el IV
          // tiene tercera MAYOR, y darla siempre menor mete una nota fuera del modo — la
          // misma clase de fallo que la quinta del power chord.
          const intervaloTercera = Number(window.UtilesDeClipMidi.acordeDiatonicoDesde(raizDelCompas,
            window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale) ? 3 : 4, 10).tercera);
          if (!Number.isFinite(intervaloTercera)) continue;
          const claseDeLaTercera = (((Math.round(raizDelCompas) + intervaloTercera) % 12) + 12) % 12;
          if (clases.has(claseDeLaTercera)) continue;
          // Voz INTERNA: justo encima de la más grave del golpe, para no coronar el acorde ni
          // pisar el registro de la voz aguda.
          const alturas = notasDelGolpe.map((n) => Math.round(n.pitch)).sort((a, b) => a - b);
          const claseGrave = (((alturas[0] % 12) + 12) % 12);
          const alturaTercera = alturas[0] + ((((claseDeLaTercera - claseGrave) % 12) + 12) % 12);
          if (alturaTercera > 96 || alturaTercera < 24) continue;
          const velocidadMedia = notasDelGolpe.reduce((suma, n) => suma + (Number(n.velocity) || 0), 0) / notasDelGolpe.length;
          const duracionGolpe = Math.max(1, Math.round(Number(notasDelGolpe[0].durationSteps) || 1));
          vocesAñadidas.push(typeof createMidiNote === 'function'
            ? createMidiNote(alturaTercera, paso, duracionGolpe, Math.max(18, Math.round(velocidadMedia * 0.75)))
            : {
              pitch: alturaTercera, startStep: paso, durationSteps: duracionGolpe,
              velocity: Math.max(18, Math.round(velocidadMedia * 0.75)), selected: false,
            });
        }
        if (vocesAñadidas.length) midiClip.notes = midiClip.notes.concat(vocesAñadidas);
      }
      normalizeMidiClipNotePositionsInClip(midiClip);
      // ACENTO DE BACKBEAT también en el fallback ClipNotes (2026-08-25): hardrock medía
      // 1,01 porque su comping entero cae por esta ruta (buffer copiado = velocities
      // planas). Mismo pase y knob que RhythmPattern/ChugPattern, solo pistas de comping
      // y solo géneros de banda con backbeat (reggae/ska/blues fuera: idioma propio).
      {
        const generoCompingCN = String(state.autoComposerGenre || '').toLowerCase();
        if (window.COMPING_BACKBEAT !== false
            && /^(rock|punk|metal|hardrock|grunge|funkrock|funk|pop)$/.test(generoCompingCN) // +funk (caza gemelas: su gemelo :8316 lo tenía — el One del funk salía borroso)
            && /^(guitar_rhythm|keys|chords)/.test(trackLower)
            && Array.isArray(midiClip.notes) && midiClip.notes.length >= 4) {
          const SPB_CN = window.STEPS || 16;
          for (const notaCN of midiClip.notes) {
            if (!notaCN || !Number.isFinite(Number(notaCN.velocity))) continue;
            const pasoCN = ((Math.round(Number(notaCN.startStep) || 0) % SPB_CN) + SPB_CN) % SPB_CN;
            const factorCN = (pasoCN === 4 || pasoCN === 12) ? 1.18 : (pasoCN === 0 ? 1.0 : 0.84);
            notaCN.velocity = Math.max(24, Math.min(124, Math.round(Number(notaCN.velocity) * factorCN)));
          }
        }
      }
      // MATERIAL COPIADO NO ES "COLOR DELIBERADO" (2026-09-06). Las pistas de acorde
      // (pad/keys/chords/rhythm) están excluidas a propósito de la re-cuantización a escala,
      // y con razón cuando las escribe un generador armónico: sus novenas y sextas son color
      // buscado. Pero por esta ruta las notas vienen COPIADAS de otro clip, y ahí no hay
      // intención que respetar: en los informes del usuario el `pad` de pop salía entre el
      // 19 % y el 42 % de notas fuera, canción tras canción, siempre con ClipNotes.
      // Se corrige sólo lo que está fuera de la escala Y ADEMÁS fuera del acorde de su
      // compás: una nota ajena a las dos cosas no es color, es una nota vieja. Las tensiones
      // que pertenecen al acorde se quedan intactas.
      // + capas melódicas no-lead (2026-09-07, ficha de classical: organ y brass copiados con
      // Do natural sobre Re lidia, 51-60 % fuera — solo se encajaban las rítmicas).
      if ((isRhythmTrack || !isLeadTrack)
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        try {
          const escalaCopia = (typeof window.gradosArmonicosVivos === 'function')
            ? window.gradosArmonicosVivos('clipnotes') : null;
          const tonicaCopia = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
          if (Array.isArray(escalaCopia) && escalaCopia.length >= 5
              && typeof window.quantizeToGenreScale === 'function') {
            const SPB_COPIA = window.STEPS || 16;
            const clasesEscala = new Set(escalaCopia.map((x) => (((Number(x) % 12) + 12) % 12)));
            for (const nota of midiClip.notes) {
              const altura = Math.round(Number(nota.pitch));
              if (!Number.isFinite(altura)) continue;
              const clase = (((altura - tonicaCopia) % 12) + 12) % 12;
              if (clasesEscala.has(clase)) continue;
              // SIN EXCEPCIÓN POR ACORDE (2026-09-06, segunda vuelta). La primera versión
              // respetaba las notas que pertenecían al acorde del compás, pero las raíces que
              // recibe un clip COPIADO son las de cuando se escribió y no las del arreglo de
              // ahora: en breakbeat la ficha daba `raizCompas 53 · ahora [2,5,9]` y el pad
              // seguía al 69 % de notas fuera con la excepción puesta. El material copiado no
              // tiene derecho a tensiones que nadie ha decidido: fuera de la escala, se corrige.
              nota.pitch = window.quantizeToGenreScale(altura, tonicaCopia, escalaCopia);
            }
          }
        } catch (error) { window.RedDeFallos?.avisar(error, 'ClipNotes: llevar lo copiado a la escala'); }
      }
      // LA RUTA GENÉRICA TAMBIÉN SE POSA EN EL ACORDE AL ESCRIBIRSE (2026-11-06, PLAN-PARTITURA-VERTICAL F6): la semilla
      // compartida cae sobre el acorde que toque y FuerteEsAcorde.aplicar la movía después (el coro de gospel en
      // strings: 81 notas por canción, el Re sobre Fa en el 3; rnb 56; el lead de disco 46). Misma regla, consultada aquí.
      window.FuerteEsAcorde?.posarAlEscribir?.(midiClip, trackLower, chordRootPerBarForClip, { clip });
      // Y SI LA VOZ RESPONDE, CONTESTA CON LA COLA DE SU FRASE (2026-11-07, F3 retiro 4), como el resto de escritores del
      // lead: en el final de funk esta ruta le dejaba 7-8 golpes por compás y el director de frase raleaba 37 notas.
      if (isLeadTrack) window.AcabadoSaneoYRegistro?.responderConLaColaDeLaFrase?.(clip, midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "ClipNotes", role: isLeadTrack ? "lead" : (isRhythmTrack ? "rhythm" : "melodic") });
      return true;
    }
    return false;
  }

  window.ClipNotesGenerico = {
    generarDesdeClipNotes,
  };
})();
