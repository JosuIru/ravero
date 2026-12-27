/**
 * AUTO-MIGRATED: triggerBass (Fase 3)
 */
(function() {
  'use strict';
  // Un WaveShaper por voz que Chrome suelta al desconectarlo (src/core/audio-pool.js, 02-10).
  const shaperDeVoz = (contexto) => (window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(contexto) : contexto.createWaveShaper());

  // EL SUB, PLEGADO POR OCTAVAS (2026-09-29, «me petardean los graves» en asiandub). El sub del
  // worklet vive por debajo de un techo (80 Hz); antes se le daba `Math.min(freq, 80)`, que
  // RECORTA: toda nota por encima de ~Re#2 sonaba a 80 Hz clavados, desafinada contra la línea
  // del bajo y contra su propia capa "bass" (que sí va a la altura real). Dos graves a pocos Hz
  // BATEN (contra Mi2, 82,4 Hz, ~2,4 Hz): eso es el petardeo. El comentario de la rama de hard
  // techno ya decía «plegada a ≤80 Hz»: la intención era plegar. Plegar baja por OCTAVAS, así
  // que el sub sigue siendo sub pero en la MISMA nota. Afecta a todo género que use este sub.
  // (El A/B a oído contra el recorte de antes ya se hizo: inlineado el 2026-10-20.)
  function plegarAlSub(frecuencia, techoHz) {
    let plegada = Number(frecuencia);
    if (!Number.isFinite(plegada) || plegada <= 0) return techoHz;
    while (plegada > techoHz) plegada /= 2;
    return plegada;
  }

  function triggerBass(ctx, channelGain, time, step, velocity = 1) {
    const profile = getAutoComposerRhythmVoiceProfile();
    const bassHeavyGenre = isAutoComposerBassHeavyGenre(state.autoComposerGenre);
    const bassPatternAccent = Array.isArray(state.autoComposerBassPattern) ? Number(state.autoComposerBassPattern[step % STEPS]) : 1;
    const accentMul = bassPatternAccent === 1 ? 1.04 : 0.86;
    const finalVelocity = clamp(velocity * accentMul, 0.08, 1.3);
    // Priorizar línea armónica generada por HarmonyEngine (MIDI por step)
    let stepMidi = Number(state.bassNotesByStep?.[step]);
    let hasGeneratedNote = Number.isFinite(stepMidi) && stepMidi > 0;
    // LA NOTA VECINA ANTES QUE LA RAÍZ (2026-08-26, oído: "el bajo solo sabe tocar 4
    // notas, mismo acorde, se atasca"). Medido en fusión: el generador escribe su
    // síncopa en 0,3,6,8,11,12,14,15 y el patrón dispara en 0,3,6,9,12,14 — las dos
    // rejillas OTRA VEZ: tres notas escritas mudas y el paso 9 cayendo al fallback de
    // raíz (la nota repetida). Antes de rendirse a la raíz: ¿hay nota escrita a ±1
    // paso? Es LA nota que el compositor quería ahí, corrida por la síncopa del estilo.
    // Y si tampoco: la raíz solo en PULSOS (0/4/8/12) — en los débiles, silencio (un
    // bajista no rellena las síncopas que no escribió).
    if (!hasGeneratedNote && state.bassNotesByStep) {
      const vecinaAntes = Number(state.bassNotesByStep[step - 1]);
      const vecinaDespues = Number(state.bassNotesByStep[step + 1]);
      const vecina = (Number.isFinite(vecinaAntes) && vecinaAntes > 0) ? vecinaAntes
        : ((Number.isFinite(vecinaDespues) && vecinaDespues > 0) ? vecinaDespues : null);
      if (vecina !== null) {
        stepMidi = vecina;
        hasGeneratedNote = true;
      } else if ((step % 4) !== 0) {
        return;   // síncopa sin nota escrita ni vecina: el silencio es la nota correcta
      }
    }
  
    // FIX: Si no hay nota pregenerada, usar la raíz del acorde actual de la progresión
    // Esto asegura que el bass siga la progresión de acordes incluso sin HarmonyEngine
    let freq;
    let bassNoteMidi = null;
    if (hasGeneratedNote) {
      // PLIEGUE EN EL CONSUMIDOR (revisión 2026-09-01): los escritores de bassNotesByStep
      // ya pliegan a registro de bajo, pero son cuatro y han aparecido dos sin ventana
      // (enhanced-markov, musical-motifs — el bajo cantando en 54/57). Este es el único
      // punto por el que pasa TODA nota generada antes de sonar: plegar aquí cubre
      // también al escritor que venga mañana. Ventana 28-57, la del propio techo del rol.
      while (stepMidi > 57) stepMidi -= 12;
      while (stepMidi < 28) stepMidi += 12;
      bassNoteMidi = stepMidi;
      freq = Math.max(24, Math.min(2200, midiToFrequency(stepMidi)));
      // ¿LA LÍNEA ESCRITA ENCAJA CON EL ACORDE QUE SUENA? (2026-08-29). La comparación
      // tiene que hacerse AQUÍ y no desde fuera: es el único punto donde la nota compuesta
      // y el acorde vigente existen en el MISMO instante y el MISMO reloj. Midiéndolo por
      // fuera —leyendo el acorde en el compás de reproducción y el plan en el de
      // composición— sale un 0 % de coincidencia que sólo demuestra que son dos relojes.
      // La línea la escribe el plan de frase (plan.root + grado) y el fallback de abajo usa
      // el acorde diatónico: si divergen, el bajo va por libre contra el resto de voces,
      // que leen ese mismo acorde diatónico (get-instrument-midi).
      // En consola: window.bassArmoniaStats()  ·  (true) reinicia.
      if (!(window.__RADIO_RENDER_OFFLINE === true)) {
        try {
          const barAhora = Math.max(0, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS));
          const acordeAhora = typeof getArrangementDiatonicChord === "function"
            ? getArrangementDiatonicChord(barAhora) : null;
          if (Array.isArray(acordeAhora) && acordeAhora.length) {
            const arm = (window.__bassArmonia = window.__bassArmonia || Object.create(null));
            const g = String(state.autoComposerGenre || "?").toLowerCase();
            const f = (arm[g] = arm[g] || {
              notas: 0, enAcorde: 0, distancias: Object.create(null),
              fuertes: 0, fuertesEnAcorde: 0, debiles: 0, debilesEnAcorde: 0,
            });
            const claseNota = ((Math.round(stepMidi) % 12) + 12) % 12;
            const clasesAcorde = acordeAhora.map((n) => ((Math.round(n) % 12) + 12) % 12);
            const dentro = clasesAcorde.indexOf(claseNota) >= 0;
            // EL PULSO IMPORTA (2026-08-29): un walking real pone notas de paso en los
            // tiempos DÉBILES y aterriza en el acorde en los FUERTES. Si el desajuste
            // aparece también en los pulsos fuertes, no es fraseo: es que la línea ignora
            // la armonía. Sin este desglose, un 36 % puede ser cualquiera de las dos cosas.
            const esPulsoFuerte = (Number(step) % 4) === 0;
            f.notas += 1;
            if (dentro) f.enAcorde += 1;
            else {
              const d = ((claseNota - clasesAcorde[0]) % 12 + 12) % 12;
              f.distancias[d] = (f.distancias[d] || 0) + 1;
            }
            if (esPulsoFuerte) { f.fuertes += 1; if (dentro) f.fuertesEnAcorde += 1; }
            else { f.debiles += 1; if (dentro) f.debilesEnAcorde += 1; }
          }
        } catch (e) { window.RedDeFallos?.avisar(e, "la traza nunca puede romper el disparo"); }
      }
    } else {
      // Obtener la raíz del acorde actual basado en el bar
      // EL RELOJ, NO EL PASO (2026-08-28, medido: "el bajo de asiandub toca siempre la
      // misma nota", 16 disparos y 1 altura con la progresión recorriendo 4 raíces).
      // `currentStep` es el paso DENTRO del compás (0-15), así que este floor daba bar 0
      // SIEMPRE: el bajo sintético pedía eternamente el acorde del primer compás mientras
      // el resto de la banda avanzaba. El contador global es `playbackStepCounter`, que es
      // el que usa getArrangementInstrumentMidi para lo mismo.
      const currentBar = Math.max(0, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS));
      const chord = typeof getArrangementDiatonicChord === "function"
        ? getArrangementDiatonicChord(currentBar)
        : null;
      if (chord && Array.isArray(chord) && chord.length > 0) {
        // La raíz del acorde (primer elemento), transpuesta 2 octavas abajo para rango de bajo
        const rootMidi = chord[0];
        // Transponer a octava 2 (MIDI 36-47) para un bajo con cuerpo
        const bassMidi = ((rootMidi % 12) + 36);
        bassNoteMidi = bassMidi;
        freq = midiToFrequency(bassMidi);
      } else {
        // FALLBACK EN LA TÓNICA DE LA CANCIÓN, no en un mi fijo (07-27, "el bajo sintético
        // por defecto está mal afinado"). Aquí había un `bassNoteMidi = 40` — E2 — elegido
        // sin relación con nada: si el tema está en do, el bajo tocaba mi. Es el mismo fallo
        // que el acompañamiento clavado en C4 de r285, en la ruta legada del bajo.
        // La tónica viva (raíz de frase + transporte) plegada al registro grave siempre es
        // una nota correcta; E2 solo lo era por casualidad.
        const tonicaViva = Number(state.autoComposerPhraseRoot);
        let raizGrave = Number.isFinite(tonicaViva)
          ? (((Math.round(tonicaViva) + (Number(state.autoComposerKeyShift) || 0)) % 12) + 12) % 12 + 36
          : 40;
        while (raizGrave > 47) raizGrave -= 12;
        while (raizGrave < 28) raizGrave += 12;
        bassNoteMidi = raizGrave;
        freq = midiToFrequency(raizGrave);
      }
    }

    // MAQAM: el bajo tiene voz PROPIA (no pasa por trigger-one-shot), así que sin
    // esto tocaría en 12-TET (occidental) mientras la melodía es microtonal → "el
    // bajo empieza bien pero luego se pierde / no es árabe" (toca los grados que
    // deberían ser cuartos de tono afinados a la occidental, chocando con el maqam).
    // Aplicamos el MISMO ajuste en cents del maqam a la frecuencia del bajo
    // (cents → ratio: f·2^(cents/1200)). En géneros sin maqam la función devuelve 0
    // → sin efecto, seguro global.
    // CHIVATO de la ruta dedicada (auditoría del bajo 2026-07-11): el bajo synth
    // (sub/reese/worklet) NO pasa por trigger-one-shot → era INVISIBLE para
    // quienSono/auditBass y todo género con bajo 'sub' puntuaba ⚠ MUDO falso
    // (medido: house/trap/drill MUDO con el bajo sonando). Un push por disparo,
    // con la ruta que realmente sonó. Opt-out: window.SAMPLE_TRIGGER_TRACE=false.
    const chivatoBass = (rutaBass) => {
      if (window.SAMPLE_TRIGGER_TRACE === false || !ctx) return;
      const anillo = window.__sampleTriggerLog || (window.__sampleTriggerLog = []);
      anillo.push({
        t: ctx.currentTime,
        bank: "(bass-synth) " + rutaBass,
        notaPedida: Number.isFinite(bassNoteMidi) ? Math.round(bassNoteMidi) : "",
        zona: "", semitonos: 0, wav: "",
        track: "bass", ruta: rutaBass,
      });
      if (anillo.length > 400) anillo.splice(0, anillo.length - 200);
    };
    if (typeof getMaqamCentsOffset === "function" && Number.isFinite(freq) && Number.isFinite(bassNoteMidi)) {
      const bassCents = getMaqamCentsOffset(Math.round(bassNoteMidi), Number(state.autoComposerPhraseRoot) || 48, state.autoComposerGenre);
      if (bassCents) freq = freq * Math.pow(2, bassCents / 1200);
    }

    // GLIDE 808 (trap/drill/reggaeton): el sliding-808 DESLIZA el pitch desde la nota ANTERIOR hasta
    // la actual (portamento) — la seña del drill/trap moderno; antes tocaba notas discretas (golpes
    // sueltos rígidos). Buscamos la última nota de bajo no-nula del compás y, si cambia de nota, más
    // abajo rampamos la frecuencia (ruta synth-osc/desktop).
    // Nota: la ruta worklet (móvil) no desliza; si trap va por ahí en runtime, esto es no-op (sin daño).
    let glideDesdeFreq = null;
    const generoBass808 = String(state.autoComposerGenre || "").toLowerCase();
    const es808GlideGenre = generoBass808 === "trap" || generoBass808 === "drill" || generoBass808 === "reggaeton";
    if (es808GlideGenre && hasGeneratedNote && Number.isFinite(step)) {
      for (let pasosAtras = 1; pasosAtras <= 8; pasosAtras += 1) {
        const notaPreviaMidi = Number(state.bassNotesByStep?.[step - pasosAtras]);
        if (Number.isFinite(notaPreviaMidi) && notaPreviaMidi > 0) {
          if (Math.abs(notaPreviaMidi - stepMidi) >= 1) {   // solo desliza si CAMBIA de nota
            glideDesdeFreq = Math.max(24, Math.min(2200, midiToFrequency(notaPreviaMidi)));
          }
          break;
        }
      }
    }

    // TOCAR ENCIMA: la banda afina con el tema (tocar-encima.js, centsDeAfinacion). El bajo de sinte no pasa por los cents del
    // maqam de trigger-one-shot, así que se mueve aquí, una vez, antes de repartir `freq` a worklet, wobble, sub y osciladores.
    const afinacionDelTema = Math.pow(2, (window.TocarEncima?.centsDeAfinacion?.() || 0) / 1200);
    freq *= afinacionDelTema;
    if (glideDesdeFreq) glideDesdeFreq *= afinacionDelTema;

    // Usar worklet de síntesis en móvil si está disponible
    // FIX: Integrar EDM Engine para wobble/subbass automático en géneros electrónicos
    if (drumSynthWorkletReady) {
      const edmEngine = window.EdmEngine || window._autoDjEdmEngine;
      const genre = String(state.autoComposerGenre || "").toLowerCase();
  
      // HARD TECHNO BASS FIX: ¿hay que dejar caer al synth bass melódico (audible, por el
      // canal bass) en vez de quedarnos solo en los worklets sub/bass de drumsBus?
      const hardtechnoBassFix = genre === "hardtechno";
      // EL BAJO DE GOA MUERDE (2026-10-14, usuario: goa «suena cutre y no parece goa», «el bajo no empuja»).
      // Medido con el arnés en 7 canciones: el bajo rodante de goa salía por el worklet como sub SENO plegado
      // a ≤80 Hz (filtro a ~100 Hz) más una capa floja: un «uuu» sin ataque. El bajo de goa es el «tuk-tuk»
      // de una sierra con el filtro que se cierra en 30-40 ms (el clásico de Juno/Nord en el rolling), con el
      // sub debajo. Mismo camino que hard techno: el sub del worklet más discreto y la voz cae al bajo de
      // síntesis con filtro (más abajo, `bajoPsyActivo`). Knob: window.BAJO_PSY_GOA = false.
      const bajoPsyGoa = genre === "goa" && window.BAJO_PSY_GOA !== false;

      // Verificar si el género usa características EDM (clave virtual: órbita/palimpsesto-hard
      // tienen perfil EDM propio pero el género vivo nunca vale su clave)
      const claveEdmBass = (typeof window.claveGeneroVirtual === 'function' && edmEngine && edmEngine.EDM_GENRE_PROFILES)
        ? window.claveGeneroVirtual(edmEngine.EDM_GENRE_PROFILES, genre) : genre;
      if (edmEngine && edmEngine.isEdmGenre && edmEngine.isEdmGenre(claveEdmBass)) {
        const wobbleParams = edmEngine.getWobbleBassParams?.();
        const subParams = edmEngine.getSubBassParams?.();
        // DIETA MÓVIL (2026-07-08, "denso/pesado y se atasca"): las colas 808
        // largas (decay 2.0-2.4 → ~1s+) solapan subgraves entre golpes = mezcla
        // embarrada Y ~2× voces vivas en el worklet — en el teléfono ambas cosas
        // duelen. En dispositivo REAL se clampa al pluck clásico (0.8); el
        // escritorio conserva el 808 que retumba.
        const subDecayBase = (window.__NGM_REAL_MOBILE === true)
          ? Math.min(subParams?.decay || 0.5, 0.8)
          : (subParams?.decay || 0.5);

        // VARIANTE de BASS por canción (reroll fija autoComposerSongVariant): cada tema
        // tiene un bass de tipo distinto — reese (más wobble/oscuro), sub (limpio grave),
        // acid (brillante/corto). Multiplica los params del worklet. 0 = base.
        const BASS_VARIANTS = [
          { wob: 1.0, decay: 1.0, sub: 1.0, filt: 1.0 },
          { wob: 1.5, decay: 1.3, sub: 1.1, filt: 0.8 },  // reese: oscuro, sostenido, más movimiento
          { wob: 0.3, decay: 1.25, sub: 1.35, filt: 0.7 }, // sub: limpio, grave, casi sin wobble
          { wob: 1.0, decay: 0.7, sub: 0.85, filt: 1.6 },  // acid: brillante, corto, resonante
        ];
        const _bvIdx = Number(state.autoComposerSongVariant);
        let bv = (Number.isFinite(_bvIdx) && _bvIdx >= 0) ? BASS_VARIANTS[_bvIdx % BASS_VARIANTS.length] : BASS_VARIANTS[0];
        // CARÁCTER DEL BAJO POR RECETA (dnb/dubstep/breakbeat — bassFamily): el bajo
        // ES la identidad de cada sub-estilo y variaba por songVariant genérico, no
        // por receta → liquid podía salir con un reese agresivo y neuro con un sub
        // limpio. Ahora la RECETA manda: liquid=sub suave sostenido, neuro=reese con
        // máximo movimiento, jump-up=honk corto resonante, jungle=sub profundo 94,
        // halftime=pesado y largo, roller=rodante equilibrado.
        if (/^(drumandbass|dubstep|breakbeat|jungle|dnb)$/.test(genre)) {
          const CARACTER_POR_RECETA = {
            liquid:     { wob: 0.2,  decay: 1.35, sub: 1.3,  filt: 0.6 },
            // JUNGLE (caras propias): el gate EXCLUÍA jungle y sus names (rollers/jumpup/...) no
            // estaban → las 5 caras compartían el mismo bajo (perdían el eje wobble/sub/decay).
            atmospheric: { wob: 0.2,  decay: 1.35, sub: 1.3,  filt: 0.6 },   // dnb atmosférico: sub suave sostenido
            rollers:     { wob: 0.9,  decay: 1.0,  sub: 1.1,  filt: 1.0 },   // rodante equilibrado
            jumpup:      { wob: 1.25, decay: 0.8,  sub: 1.0,  filt: 1.5 },   // honk corto resonante
            darkside:    { wob: 1.6,  decay: 1.0,  sub: 0.95, filt: 1.2 },   // reese oscuro con movimiento
            raggajungle: { wob: 0.45, decay: 1.2,  sub: 1.4,  filt: 0.8 },   // sub profundo jamaicano
            neuro:      { wob: 1.8,  decay: 1.05, sub: 0.9,  filt: 1.25 },
            'jump-up':  { wob: 1.25, decay: 0.8,  sub: 1.0,  filt: 1.5 },
            jungle:     { wob: 0.45, decay: 1.2,  sub: 1.4,  filt: 0.8 },
            halftime:   { wob: 1.0,  decay: 1.45, sub: 1.2,  filt: 0.7 },
            roller:     { wob: 0.9,  decay: 1.0,  sub: 1.1,  filt: 1.0 },
            // BREAKBEAT (caras propias): bass stabs con identidad, no el bajo dnb. electro=stab
            // resonante alto, bigbeat=gordo y largo, funky=corto y punchy, nuskool/oldskool=crudo.
            nuskool:    { wob: 0.6,  decay: 0.85, sub: 1.0,  filt: 1.1 },
            electro:    { wob: 1.3,  decay: 0.70, sub: 0.9,  filt: 1.6 },
            bigbeat:    { wob: 0.4,  decay: 1.30, sub: 1.4,  filt: 0.8 },
            funky:      { wob: 0.3,  decay: 0.75, sub: 1.15, filt: 1.0 },
            oldskool:   { wob: 0.8,  decay: 0.90, sub: 1.1,  filt: 1.2 },
            // DUBSTEP (caras propias): deep=sub limpio casi sin wobble, tearout=wobble máximo
            // resonante corto, riddim=honk rítmico medio, melodic=movimiento con cuerpo.
            // (dubstep 'halftime' reutiliza la clave halftime de arriba — mismo carácter pesado.)
            deep:       { wob: 0.2,  decay: 1.40, sub: 1.4,  filt: 0.55 },
            tearout:    { wob: 1.9,  decay: 0.85, sub: 0.85, filt: 1.6 },
            riddim:     { wob: 1.3,  decay: 0.90, sub: 1.0,  filt: 1.3 },
            melodic:    { wob: 0.7,  decay: 1.15, sub: 1.15, filt: 1.0 },
          };
          const recetaBajo = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : state.autoComposerSongRecipe;
          const caracter = recetaBajo && CARACTER_POR_RECETA[recetaBajo.name];
          if (caracter) bv = caracter;
        }

        // Usar wobble bass si está habilitado para este género
        if (wobbleParams && triggerDrumViaWorklet("wobble", time, finalVelocity, {
          freq: freq,
          lfoRate: wobbleParams.lfoRate,
          lfoDepth: (wobbleParams.lfoDepth || 0) * bv.wob,
          filterBase: (wobbleParams.filterBase || 800) * bv.filt,
          filterRange: wobbleParams.filterRange,
          decay: (wobbleParams.decay || 0.4) * bv.decay
        })) {
          chivatoBass("worklet-wobble");
          return; // Procesado por worklet wobble
        }

        // HARD TECHNO BASS FIX: en hardtechno el bass SÓLO sonaba como subbass del
        // worklet (sine pura plegada a ≤80 Hz, ruteada a drumsBus) + una capa "bass"
        // floja a 0.6 → vivía justo en el SUB donde el RUMBLE lo TAPA, y sin pasar por
        // el canal bass (ni su volumen ni su sidechain). Resultado: "no hay bass de
        // hard techno" pese a generarse las 12 notas rolling.
        // Fix (referencia: rumble=sub, bajo=carácter medio-grave con su propia banda):
        //   1) mantenemos el subbass del worklet para el PESO sub, pero más discreto
        //      (no debe dominar ni embarrar el rumble),
        //   2) NO retornamos: dejamos caer al synth bass melódico de abajo, que SÍ pasa
        //      por channels.bass.input (volumen channelVols.bass + sidechain al kick) y
        //      al que aplicamos un HIGH-PASS ~150 Hz + nivel protagonista (flags más
        //      abajo) para sacarlo del sub y darle cuerpo medio-grave audible.
        // (HARDTECHNO_BASS_FIX: knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).)
        if ((hardtechnoBassFix || bajoPsyGoa) && subParams) {
          // Sub del worklet más bajo (0.85→0.55): deja sitio al rumble en el sub y al
          // bajo melódico en el medio-grave; sigue dando peso sub bajo el rumble.
          triggerDrumViaWorklet("subbass", time, finalVelocity * 0.55, {
            freq: plegarAlSub(freq, 80),
            subMix: Math.min(1, (subParams.subMix || 0.7) * bv.sub),
            sawMix: subParams.sawMix,
            decay: subDecayBase * bv.decay,
            filterFreq: (subParams.filterFreq || 100) * bv.filt
          });
          // Marca para que el synth bass de abajo aplique HP 150 Hz + nivel protagonista.
          // (NO return → cae al synth bass melódico ruteado por el canal bass.)
        } else if (subParams && triggerDrumViaWorklet("subbass", time, finalVelocity * 0.85, {
          freq: plegarAlSub(freq, 80), // al rango sub, en la misma nota (por octavas)
          subMix: Math.min(1, (subParams.subMix || 0.7) * bv.sub),
          sawMix: subParams.sawMix,
          decay: subDecayBase * bv.decay,
          filterFreq: (subParams.filterFreq || 100) * bv.filt
        })) {
          // También disparar el bass normal para layer
          triggerDrumViaWorklet("bass", time, finalVelocity * 0.6, { freq: freq });
          chivatoBass("worklet-subbass");
          return; // Procesado por worklet subbass + bass
        }
      }
  
      // FUSIÓN banda×electrónico: añade un SUB electrónico (peso/carácter del género
      // electrónico) DEBAJO del bajo de banda, dosificado por la fuerza de fusión. Es lo
      // que da a "rock+techno" o "funk+house" el grave electrónico sin perder el bajo
      // orgánico. Aditivo (no reemplaza el bajo de banda, que se dispara justo después).
      const genreFusion = (typeof getGenreFusion === "function") ? getGenreFusion() : null;
      if (genreFusion && genreFusion.active && genreFusion.fusionStrength > 0.05
          && edmEngine && typeof edmEngine.getEdmProfile === "function") {
        const fusionEdmProfile = edmEngine.getEdmProfile(genreFusion.edmGenre);
        const fusionSubCfg = fusionEdmProfile && fusionEdmProfile.subbass;
        // Respiración: el sub de fusión sigue el plan por sección/receta de canción
        // (getFusionLayerAllowance) — en break/outro DESCANSA como cualquier capa.
        const fusionSubAllowance = (typeof getFusionLayerAllowance === "function")
          ? getFusionLayerAllowance("sub", state.autoComposerMacroPhase)
          : 1;
        if (fusionSubCfg && fusionSubCfg.enabled && fusionSubAllowance > 0.02) {
          const fusionSubMix = Number.isFinite(fusionSubCfg.mix) ? fusionSubCfg.mix : 0.7;
          // Más electrónico (edmAmount alto) → sub más presente; ponderado por fusionStrength.
          const fusionSubVel = finalVelocity * (0.45 + genreFusion.edmAmount * 0.55)
            * genreFusion.fusionStrength * fusionSubAllowance;
          triggerDrumViaWorklet("subbass", time, fusionSubVel, {
            freq: plegarAlSub(freq, (fusionSubCfg.freq || 40) * 2),
            subMix: fusionSubMix,
            sawMix: 1 - fusionSubMix,
            decay: fusionSubCfg.decay || 0.5,
            filterFreq: 100,
          });
        }
      }

      // Fallback: bass normal. En géneros de BANDA, nota con SOSTÉN (decay 0.8 →
      // ~0.5s en el worklet) y un punto más de presencia: el pluck de 220ms por
      // defecto hacía la línea de bajo inaudible ("en rock no se oye el bajo").
      const bandGenresForBass = window.AUTO_COMPOSER_REAL_BAND_GENRES;
      const isBandBass = bandGenresForBass && typeof bandGenresForBass.has === "function"
        && bandGenresForBass.has(String(state.autoComposerGenre || "").toLowerCase());
      // HARD TECHNO BASS FIX: NO usar el worklet "bass" como fallback final aquí; en
      // hardtechno ya disparamos arriba el subbass (peso) y queremos que el cuerpo
      // melódico audible lo ponga el synth bass de abajo (HP 150 Hz, por el canal bass).
      // Sin este guard, este return cortaba el paso y el bajo seguía siendo inaudible.
      if (!hardtechnoBassFix) {
        const bassWorkletVelocity = isBandBass ? Math.min(1.3, finalVelocity * 1.12) : finalVelocity;
        const bassWorkletParams = isBandBass ? { freq: freq, decay: 0.8 } : { freq: freq };
        if (triggerDrumViaWorklet("bass", time, bassWorkletVelocity, bassWorkletParams)) {
          chivatoBass("worklet-bass");
          return; // Procesado por worklet
        }
      }
    }
    // El bajo no debe consumir el mismo pool que kick/snare/hihat.
    // Si comparte activeDrumVoiceCount con la percusión, un patrón de bajo denso
    // puede dejar la batería muda aunque los drums estén correctamente secuenciados.
    // Render OFFLINE: ni cap del pool ni safety-timer — criterio por contexto
    // (ver el porqué completo en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    const contarVozEnPool = !esCtxOffline;
    if (contarVozEnPool) {
      // Las voces en cola no cuentan para el tope (voces-en-cola.js, 11-03).
      if (activeInstrumentVoiceCount - (window.VocesEnCola ? window.VocesEnCola.pendientes(ctx) : 0) >= runtimeMaxInstrumentVoices) return;
      activeInstrumentVoiceCount++; window.VocesEnCola?.anotar(time);
    }
    chivatoBass("synth-osc");

    // ====== BASS MEJORADO: más cuerpo y calidez ======
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const subGain = ctx.createGain();

    // HARD TECHNO BASS — carácter REESE/ACID (no "synth genérico").
    // Feedback del usuario: "no suena a bajo de hard techno, suena a sinte; y al sonar
    // muchas veces se distorsiona/ensucia". Causa: un solo oscilador square + saturación
    // alta × nivel 1.35, en el rolling de ~12 notas/compás, acumula energía → buzz sucio.
    // Referencia (el hard techno de ahora): bajo REESE (saws detuneados con
    // batido) o ACID 303 (saw + filtro resonante). Aquí: onda saw rica + un 2º saw
    // detuneado (grosor reese) + lowpass con más Q (sabor acid), con NIVEL y SATURACIÓN
    // bajados para que NO se ensucie al apilar.
    const hardtechnoTimbreActive = String(state.autoComposerGenre || "").toLowerCase() === "hardtechno";
    // 2º oscilador saw para el grosor reese (solo se crea/arranca en hardtechno).
    const reeseOsc = hardtechnoTimbreActive ? ctx.createOscillator() : null;

    // Filtro lowpass - crear nuevo para evitar inestabilidad
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = (bassHeavyGenre ? 620 : 800) * (profile.bassCutoffMul || 1);
    // Sabor ACID: en hardtechno subimos el Q del lowpass. Va en dB, como lee Web Audio: los 3,5 de
    // antes eran una resonancia de 1,5, no la de ~3-5 que se buscaba; 10 dB son 3,2.
    // El envelope de filtro de abajo (frequency.setTargetAtTime) hace el "wow" ácido.
    const hardtechnoFilterQ = Number.isFinite(Number(window.HARDTECHNO_BASS_FILTER_Q))
      ? Number(window.HARDTECHNO_BASS_FILTER_Q) : 10;
    filter.Q.value = hardtechnoTimbreActive
      ? hardtechnoFilterQ
      : (state.autoComposerGenre === "punk" ? 0.7 : 0.5);
    filter.frequency.setTargetAtTime((bassHeavyGenre ? 320 : 400) + freq * (bassHeavyGenre ? 1.6 : 2), time + 0.01, 0.12);
  
    // Saturación suave para cohesión. Los géneros de bajo ACÚSTICO (contrabajo de jazz,
    // bossa, blues, soul, salsa/latin) quieren un grave LIMPIO y redondo, no el buzz
    // saturado del synth ("el bajo suena sucio"): para ellos casi sin saturación (0.35).
    // FIX "graves sucios y saturados": el synth bass a 1.1 zumbaba/distorsionaba en TODOS los
    // géneros (sobre todo los 808 de bajo sine). Bajado 1.1→0.82 (synth) y 0.8→0.68 (bass-heavy):
    // grave más limpio y redondo, conserva cuerpo. Tunable; los acústicos siguen a 0.35.
    // FALLBACK ACÚSTICO (2026-07-27, oído: "el problema con el bajo es que muchas veces
    // cae en el fallback y suena el sintético super mal siempre — cuando se cambia de
    // género y se arrastra, o cuando por lo que sea no carga el sample").
    //
    // Eso reencuadra el problema: da igual que flamenco, classical o celtic declaren
    // `upright-bass` y `double-bass` en el mapa de instrumentos si lo que suena buena
    // parte del tiempo es ESTE sintetizador. Y aquí solo había siete géneros marcados
    // como acústicos, así que un flamenco cuyo banco no cargaba sonaba con la misma
    // saturación y la misma onda que un techno.
    //
    // La lista pasa a incluir TODO género cuyo bajo real sea una cuerda o un viento
    // grave: si el banco carga, esto ni se usa; si no carga, al menos el sustituto se
    // parece a lo que debería sonar en vez de a un sub electrónico.
    const ACOUSTIC_BASS_GENRES = new Set([
      'jazz', 'bossanova', 'blues', 'soul', 'salsa', 'latin', 'lofi',
      // Añadidos: todos declaran upright-bass / double-bass / bass-electric como banco.
      'flamenco', 'gypsyswing', 'classical', 'orchestral', 'cinematic',
      'celtic', 'balkan', 'balkanbeats', 'world', 'indian', 'arabic',
      'nativeamerican', 'reggae', 'ska', 'funk', 'funkrock', 'pop',
      'newage', 'ambient', 'chillout', 'sueno', 'ingravidez',
    ]);
    const acousticBassGenre = ACOUSTIC_BASS_GENRES.has(String(state.autoComposerGenre || '').toLowerCase());
    // Saturación DEPENDIENTE DE LA ONDA: una sawtooth/square YA es rica en armónicos →
    // 0.82 la distorsiona/zumba ("bass fatal en techno"). 0.82 estaba calibrado para los
    // 808 SINE (que necesitan saturación para tener armónicos/cuerpo). Las ondas ricas
    // van a 0.5 (cálido, sin distorsionar); las puras (sine/triangle) mantienen 0.82.
    const synthBassWave = profile.bassWave || "sawtooth";
    const richSynthWave = synthBassWave === "sawtooth" || synthBassWave === "square";
    const saturation = shaperDeVoz(ctx);
    // HARD TECHNO: saturación MÁS BAJA (def 0.40). La onda saw rica + la resonancia del
    // lowpass ya dan carácter; con la antigua (0.5) × nivel alto, el rolling de 12 notas
    // apilaba distorsión sucia. Carácter SÍ, distorsión sucia NO. Tunable.
    const hardtechnoSaturation = Number.isFinite(Number(window.HARDTECHNO_BASS_SATURATION))
      ? Number(window.HARDTECHNO_BASS_SATURATION) : 0.40;
    saturation.curve = makeBassSaturationCurve(
      hardtechnoTimbreActive ? hardtechnoSaturation
        : (acousticBassGenre ? 0.35 : (bassHeavyGenre ? 0.68 : (richSynthWave ? 0.5 : 0.82)))
    );
    // VOZ ECONÓMICA (radio nivel>=2): sin oversampling — el waveshaper 2x vive TODA la
    // nota y las líneas de bajo a semicorcheas (dubstep/breakbeat, ~10 golpes/s) apilaban
    // cientos de shapers sobremuestreados por trozo (medido 07-17, "dubstep aún corta").
    // El bajo va lowpass-eado (<800 Hz): el aliasing extra a 22-24 kHz es inaudible ahí.
    saturation.oversample = window.__VOZ_ECONOMICA ? "none" : (window.oversampleDeVoz?.("2x") ?? "2x");
  
    // HARD TECHNO BASS FIX (continuación): el bajo melódico que ahora SÍ suena en
    // hardtechno se cruza con el rumble en el sub. Le ponemos un HIGH-PASS ~150 Hz para
    // que cada uno tenga su banda (rumble=sub <150, bajo=carácter medio-grave) y no se
    // tapen. Sin esto el bajo melódico volvería a quedar enterrado.
    const hardtechnoBassFixActive = String(state.autoComposerGenre || "").toLowerCase() === "hardtechno";
    // Bajo psy de goa (ver EL BAJO DE GOA MUERDE arriba): sierra, filtro que se cierra en ~35 ms, nota corta.
    const bajoPsyActivo = String(state.autoComposerGenre || "").toLowerCase() === "goa" && window.BAJO_PSY_GOA !== false;
    const hardtechnoBassHpHz = Number.isFinite(Number(window.HARDTECHNO_BASS_HP_HZ))
      ? Number(window.HARDTECHNO_BASS_HP_HZ) : 150;

    const bassHp = ctx.createBiquadFilter();
    bassHp.type = "highpass";
    // En goa el HP a 70 Hz deja el sótano al sub del worklet: dos fuentes en 40-70 Hz se pisan de fase.
    bassHp.frequency.value = hardtechnoBassFixActive
      ? hardtechnoBassHpHz
      : (bajoPsyActivo ? 70 : (bassHeavyGenre ? 30 : 22));
    bassHp.Q.value = 0.7;
  
    const preferredWave = profile.bassWave || "sawtooth";
    // HARD TECHNO: onda SAWTOOTH (rica en armónicos = el carácter del género), no la
    // square plana del perfil. El sub sigue siendo sine (peso grave limpio).
    // ONDA DEL FALLBACK ACÚSTICO: bajar la saturación no basta — una sawtooth sin
    // saturar sigue sonando a sintetizador, porque el timbre lo decide la onda. Una
    // cuerda pulsada grave (contrabajo, bajo eléctrico con los dedos) tiene el
    // fundamental muy dominante y pocos armónicos, y eso es una TRIANGLE, no una saw.
    // Es la diferencia entre "un synth barato haciendo de contrabajo" y "un contrabajo
    // sintetizado": no engaña a nadie, pero deja de chirriar.
    osc.type = (hardtechnoTimbreActive || bajoPsyActivo)
      ? "sawtooth"
      : (acousticBassGenre && (preferredWave === "sawtooth" || preferredWave === "square")
        ? "triangle"
        : (bassHeavyGenre && preferredWave === "sawtooth" ? "triangle" : preferredWave));
    sub.type = "sine";
    if (glideDesdeFreq && Number.isFinite(glideDesdeFreq) && glideDesdeFreq > 0) {
      // Portamento 808: arranca en la freq de la nota anterior y rampa a la actual en ~medio step
      // (glide corto y percusivo, no un barrido largo). exponentialRamp = deslizamiento musical.
      // `stepDur` NO existe aquí: triggerBass recibe (ctx, channelGain, time, step,
      // velocity) y no hay ninguna global con ese nombre — la duración del paso la da la
      // función stepDuration(). Tal como estaba, en 'use strict' esta línea lanzaba
      // ReferenceError en cuanto un género pedía el portamento del 808, y el fallo se lo
      // comía quien llamara: el golpe de bajo simplemente no sonaba (2026-08-17, cazado por
      // check:reads). El 0,125 se mantiene como fallback, igual que antes.
      const duracionDePaso = (typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0) || 0.125;
      const glideSeg = Math.max(0.03, Math.min(0.13, duracionDePaso * 0.5));
      osc.frequency.setValueAtTime(glideDesdeFreq, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + glideSeg);
      sub.frequency.setValueAtTime(glideDesdeFreq / 2, time);
      sub.frequency.exponentialRampToValueAtTime(freq / 2, time + glideSeg);
    } else {
      osc.frequency.setValueAtTime(freq, time);
      sub.frequency.setValueAtTime(freq / 2, time);
    }

    // GROSOR REESE: 2º saw detuneado ±detune cents respecto al principal. El batido de
    // ambos saws es el sonido "reese" clásico. Se suma a la MISMA cadena (oscGain→filter→
    // saturación), así comparte filtro acid y saturación. +1 osc por nota (coste medido
    // abajo). Tunable: window.HARDTECHNO_BASS_DETUNE (cents). Se limpia en releaseVoice.
    if (reeseOsc) {
      const reeseDetuneCents = Number.isFinite(Number(window.HARDTECHNO_BASS_DETUNE))
        ? Number(window.HARDTECHNO_BASS_DETUNE) : 15;
      reeseOsc.type = "sawtooth";
      reeseOsc.frequency.setValueAtTime(freq, time);
      reeseOsc.detune.setValueAtTime(reeseDetuneCents, time);
    }
  
    // Envolvente mejorada - niveles aumentados para mejor presencia de graves
    oscGain.gain.value = 0;
    let bassDecayMul = profile.bassDecayMul || 1;
    // SOSTÉN DE CUERDA (07-23, "el bajo suena a palo/percusión, no a cuerda"): el synth bass
    // (fallback cuando el worklet está off por dropouts) apagaba el osc a ~120 ms → ataque seco
    // sin cuerpo = golpe de percusión, no una cuerda que VIBRA. En géneros de BANDA (pop/rock/
    // funk/soul…) y acústicos de bajo, el release se ALARGA (×2.4) → la nota sostiene como una
    // cuerda pulsada. Los electrónicos (bass rítmico denso) NO se tocan (el pluck corto es su
    // idioma y alargar embarraría el rolling). Knob: window.BAND_BASS_SUSTAIN.
    const bandaBassSet = window.AUTO_COMPOSER_REAL_BAND_GENRES;
    const generoBassLower = String(state.autoComposerGenre || '').toLowerCase();
    // raggamuffin/raggajungle AÑADIDOS (oído "el bajo palero asesino que suena a PERCUSIÓN, no a
    // cuerda"): son dancehall/jamaicano (primos del reggae, familia de bajo 'reggae') pero NO
    // matcheaban /^reggae/ (empiezan por "ragga") → se quedaban con el sub percusivo seco. El
    // riddim de dancehall es un BOOM sostenido con cuerpo, no un tic. Ahora reciben el sustain.
    const esBassSostenido = (bandaBassSet && typeof bandaBassSet.has === 'function' && bandaBassSet.has(generoBassLower))
      || /^(reggae|raggamuffin|raggajungle|ska|celtic|celta|flamenco|gypsyswing|world|newage|ambient)/.test(generoBassLower);
    if (esBassSostenido) {
      const sostenMul = Number.isFinite(Number(window.BAND_BASS_SUSTAIN)) ? Number(window.BAND_BASS_SUSTAIN) : 2.4;
      bassDecayMul *= sostenMul;
    }
    // HARD TECHNO BASS FIX: el bajo melódico debe ser PROTAGONISTA (no enterrado).
    // El HP 150 Hz le quita energía sub → compensamos subiendo el cuerpo medio-grave
    // (osc principal ×1.35). Tunable: window.HARDTECHNO_BASS_LEVEL.
    // Nivel bajado 1.35→1.1: el rolling de ~12 notas/compás apila energía y 1.35
    // saturaba/ensuciaba. 1.1 mantiene protagonismo del bajo sin embarrar al apilar.
    const hardtechnoBassLevel = Number.isFinite(Number(window.HARDTECHNO_BASS_LEVEL))
      ? Number(window.HARDTECHNO_BASS_LEVEL) : 1.1;
    const bassMainMul = (bassHeavyGenre ? 0.85 : 0.95)
      * (hardtechnoBassFixActive ? hardtechnoBassLevel : 1)
      * (bajoPsyActivo ? 1.1 : 1);
    // ATAQUE REDONDO EN GRAVES (07-23, "las notas graves aún suenan a palo"): un ataque de 8 ms es
    // un CLICK percusivo que en el registro grave domina el timbre ("palo"). En banda/acústicos y
    // notas graves (freq<85 Hz ≈ E2 abajo) el ataque se suaviza a ~24 ms → pulsación de dedo redonda,
    // no golpe seco; los agudos y electrónicos conservan el ataque nítido. Knob: window.BAND_BASS_ATTACK.
    const esGraveBass = esBassSostenido && freq < 85;
    const ataqueBass = esGraveBass
      ? (Number.isFinite(Number(window.BAND_BASS_ATTACK)) ? Number(window.BAND_BASS_ATTACK) : 0.024)
      : (esBassSostenido ? 0.012 : 0.008);
    oscGain.gain.linearRampToValueAtTime(0.32 * finalVelocity * bassMainMul, time + ataqueBass);
    oscGain.gain.setTargetAtTime(0.24 * finalVelocity * bassMainMul, time + ataqueBass + 0.007, 0.04 * bassDecayMul);
    oscGain.gain.setTargetAtTime(0.001, time + 0.12 * bassDecayMul, 0.06 * bassDecayMul);
    if (bajoPsyActivo) {
      // El «tuk»: el filtro arranca abierto y se cierra en ~35 ms; la nota muere antes de la siguiente
      // semicorchea (a 145 BPM duran 103 ms) para que el rolling se oiga como golpes y no como un zumbido.
      filter.Q.cancelScheduledValues(time);
      filter.Q.setValueAtTime(2.6, time);
      filter.frequency.cancelScheduledValues(time);
      filter.frequency.setValueAtTime(Math.min(4200, 1400 + freq * 14), time);
      filter.frequency.setTargetAtTime(180 + freq * 2.2, time + 0.004, 0.035);
      oscGain.gain.cancelScheduledValues(time + ataqueBass + 0.008);
      oscGain.gain.setTargetAtTime(0.001, time + 0.06, 0.025);
    }
  
    // Sub más presente - niveles aumentados para mejor peso en mezcla
    subGain.gain.value = 0;
    const safeSubMul = bassHeavyGenre ? Math.min(profile.bassSubMul || 1, 0.92) : (profile.bassSubMul || 1);
    const subAttackLevel = bassHeavyGenre ? 0.34 : 0.42;
    const subSustainLevel = bassHeavyGenre ? 0.30 : 0.40; // más sustain (el sub "pegaba y desaparecía" → fino/sin cuerpo)
    subGain.gain.linearRampToValueAtTime(subAttackLevel * finalVelocity * safeSubMul, time + 0.006);
    subGain.gain.setTargetAtTime(subSustainLevel * finalVelocity * safeSubMul, time + 0.02, 0.05 * bassDecayMul);
    subGain.gain.setTargetAtTime(0.001, time + 0.24 * bassDecayMul, 0.10 * bassDecayMul); // release más tarde+lento = peso sostenido
  
    // Routing con filtro y saturación
    osc.connect(oscGain);
    sub.connect(subGain);
    // El 2º saw (reese) comparte oscGain → filtro acid → saturación, igual que el osc
    // principal: así su nivel queda bajo la MISMA envolvente (no añade energía extra
    // descontrolada) y suena su batido a través del filtro resonante.
    if (reeseOsc) reeseOsc.connect(oscGain);
    oscGain.connect(filter);
    // SUB LIMPIO: el sub (sine puro = peso grave) va DIRECTO al HP, saltándose el waveshaper
    // de saturación. Antes (subGain→saturation) la curva le metía armónicos y asimetría (el
    // término x²·0.15 de make-bass-saturation-curve) a una sine que debe ser PURA → "graves
    // sucios/distorsionados" (sobre todo hardtechno drive 0.40 y 808 sine drive 0.82). El osc
    // (carácter saw/reese) SÍ conserva la saturación. BASS_SUB_CLEAN:
    // knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).
    subGain.connect(bassHp);
    filter.connect(saturation);
    saturation.connect(bassHp);
    bassHp.connect(channelGain);

    osc.start(time);
    sub.start(time);
    // DURACIÓN PROPORCIONAL AL TEMPO (07-27, "suena a palo en vez de a cuerda"). El 0.26 s
    // era FIJO: a 170 BPM es una corchea razonable, pero a 90 es un tic seco con silencio
    // detrás — y esta ruta legada ni siquiera ve la duración de la nota compuesta. Se ata al
    // paso: una nota de bajo dura al menos paso y medio, que es lo que la hace sonar a
    // cuerda pulsada y no a golpe de madera. Tope alto para no colgar voces.
    // 2.5 pasos y no 1.5: con 1.5 el resultado era 0.26 s en casi todo el rango útil, o sea
    // el valor de antes — no arreglaba nada salvo por debajo de 80 BPM. Con 2.5, una nota de
    // bajo ocupa más de media negra en todos los tempos y deja de leerse como un golpe.
    // Knob: window.BASS_SYNTH_LEN_MUL (def 2.5 pasos).
    const pasoBajo = (typeof stepDuration === 'function' && Number(stepDuration()) > 0) ? Number(stepDuration()) : 0.125;
    const largoMul = Number.isFinite(Number(window.BASS_SYNTH_LEN_MUL)) ? Number(window.BASS_SYNTH_LEN_MUL) : 2.5;
    const largoBajo = Math.min(1.6, Math.max(0.26, pasoBajo * largoMul)) * bassDecayMul;
    osc.stop(time + largoBajo);
    sub.stop(time + largoBajo + 0.02);
    if (reeseOsc) {
      reeseOsc.start(time);
      reeseOsc.stop(time + largoBajo);
    }
  
    let released = false;
    let safetyTimerId = 0;
    const releaseVoice = () => {
      if (released) return;
      released = true;
      if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
      if (contarVozEnPool) activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      try { osc.disconnect(); } catch {}
      try { sub.disconnect(); } catch {}
      try { if (reeseOsc) reeseOsc.disconnect(); } catch (error) { window.RedDeFallos?.anotar(error, 'trigger-bass.js · releaseVoice'); }
      try { saturation.disconnect(); } catch {}
      try { bassHp.disconnect(); } catch {}
      try { filter.disconnect(); } catch {}
      try { oscGain.disconnect(); } catch {}
      try { subGain.disconnect(); } catch {}
    };
    sub.onended = releaseVoice;
    if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(releaseVoice, Math.max(0, (time - ctx.currentTime) * 1000) + Math.max(400, (0.3 * bassDecayMul) * 1000 + 100));
  }

  // Lectura de la traza armónica del bajo: por género, cuántas notas de la línea caen
  // dentro del acorde vigente y, si no, a qué distancia de su raíz.
  function bassArmoniaStats(reiniciar) {
    const arm = window.__bassArmonia || {};
    const salida = {};
    for (const [genero, f] of Object.entries(arm)) {
      const top = Object.entries(f.distancias || {}).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([d, n]) => `${d} st ×${n}`).join(', ');
      salida[genero] = {
        notas: f.notas,
        '% en el acorde': f.notas ? Number((f.enAcorde * 100 / f.notas).toFixed(1)) : 0,
        '% en pulso FUERTE': f.fuertes ? Number((f.fuertesEnAcorde * 100 / f.fuertes).toFixed(1)) : null,
        '% en pulso débil': f.debiles ? Number((f.debilesEnAcorde * 100 / f.debiles).toFixed(1)) : null,
        'fuera, distancias': top || '—',
      };
    }
    if (reiniciar) window.__bassArmonia = Object.create(null);
    return salida;
  }

  window.bassArmoniaStats = bassArmoniaStats;
  window.triggerBass = triggerBass;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerBass cargado');
})();
