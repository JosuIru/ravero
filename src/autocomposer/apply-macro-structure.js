/**
 * AUTO-COMPOSER — Macro Structure (Fase 1) · app.js:28688
 * Selecciona la fase macro (intro/groove/build/peak/...) segun progreso global y
 * transiciona energia/intensidad/estabilidad/hook/tempo hacia los targets de la fase.
 */
(function() {
  'use strict';

  // EL BREAK NO CABE EN CUATRO COMPASES (2026-09-07 noche; def 0 desde 09-08: la forma por género ya
  // trae su break). Con BREAK_MIN_BARS>0 y formas ≥56, el break dura al menos eso (se lo come al pico).
  function ajustarBreakMinimo(phases, effectiveTotalBars) {
    const minBreak = Number.isFinite(Number(window.BREAK_MIN_BARS)) ? Number(window.BREAK_MIN_BARS) : 0;
    if (minBreak <= 0 || effectiveTotalBars < 56) return phases;
    const idxBreak = phases.findIndex((f) => f && f.key === 'break');
    if (idxBreak <= 0) return phases;
    const brk = phases[idxBreak]; const prev = phases[idxBreak - 1];
    if ((brk.end - brk.start) * (effectiveTotalBars - 1) >= minBreak) return phases;
    const nuevoStart = Math.max(prev.start + 8 / (effectiveTotalBars - 1), brk.end - minBreak / (effectiveTotalBars - 1));
    if (nuevoStart >= brk.start) return phases;
    return phases.map((f, i) => (i === idxBreak ? { ...f, start: nuevoStart } : (i === idxBreak - 1 ? { ...f, end: nuevoStart } : f)));
  }

  // CANCIONES LARGAS (2026-09-08, el usuario: "¿puede que las canciones duren demasiado poco?").
  // Medido en 144 canciones: TODAS declaran 64 y suenan 39-62 compases; media 2,4 minutos, club
  // 80-90 s a 120 bpm. Un tema de club dura 5-7 min y una canción de radio 3-4. Suelo por familia
  // (el usuario que fija el largo a mano sigue mandando; las recetas de calma acortan encima):
  //   club (house/deephouse/techhouse/trance/edm/dnb/dubstep/breakbeat/psy/goa) 96 · hipnóticos 64 ·
  //   forma (bandas, jazz, étnicos, orquestales, synthwave) 96 · resto (urbano, pop, ambient) 80.
  // Knobs: CANCIONES_LARGAS=false (vuelve a los techos de antes) · LARGO_DE_CANCION_MUL (def 1).
  function sueloDeCancionLarga(cycleGenre, esGeneroDeForma) {
    const g = String(cycleGenre || '').toLowerCase();
    const esHipnotico = /(industrial|hardtechno|gabber|hardcore|dark|techno|minimal|acid)/.test(g) && !/techhouse/.test(g);
    const esClub = /(house|trance|edm|drumandbass|dubstep|breakbeat|psytrance|goa|fusion)/.test(g);   // + fusion (09-09: el big beat de referencia dura 5:35)
    // El JAZZ dura coros enteros (2026-11-03): intro, cabeza de 32, un coro de solo, cabeza y la vuelta no caben en 96.
    // Con 96 la forma por secciones tenía que elegir entre la primera exposición y el solo, y se quedaba sin una de las dos.
    const suelo = esHipnotico ? 64 : g === 'jazz' ? 112 : (esClub || esGeneroDeForma) ? 96 : 80;
    const mul = Number.isFinite(Number(window.LARGO_DE_CANCION_MUL)) ? Math.max(0.5, Math.min(2, Number(window.LARGO_DE_CANCION_MUL))) : 1;
    // EL SUELO ES DE MINUTOS, NO DE COMPASES (2026-10-06, oído: «el compositor de metal parece que tiene
    // prisa por terminar»). Los suelos de arriba se pensaron a 120 BPM (96 compases = 3:12), pero en
    // compases: el thrash a 180 duraba 2:08 y el dnb a 174, 2:12 — la misma canción, un tercio más corta
    // solo por ir rápida. Ahora, a más tempo, más compases hasta durar lo mismo que a 120; a menos tempo
    // el suelo en compases se queda (un doom a 64 dura sus 6 minutos, como los de verdad).
    // Tope 160 (a 200 BPM, 3:12), el mismo que el reloj de canción (run-bar) y la radio.
    // Knob: CANCIONES_LARGAS a 'compases' vuelve al suelo en compases de antes (con false se apaga entero).
    if (window.CANCIONES_LARGAS === 'compases') return Math.round(suelo * mul);
    const estadoDeLaCancion = window.state || {};
    // El tempo con el que EMPEZÓ la canción (reroll-song-variation): el objetivo también respira por sección y
    // con él la canción cambiaba de largo a mitad y la cadencia final no caía en el final (thrash, 10-06).
    // LA PRIMERA CANCIÓN NO TENÍA TEMPO DE CANCIÓN (2026-10-15): solo el reroll lo anota, y sin él caía al tempo
    // OBJETIVO, que run-bar sortea de nuevo en cada pasada — medido en palimpsesto-hard, la canción pasó de 80 a 100
    // compases en el compás 16 y todo lo escrito antes quedó en secciones que ya no existían. El tempo que suena
    // va antes que el objetivo, y applyAutoComposerMacroStructure anota el de la canción en su primer compás.
    const tempoQueSuenaPrimero = window.CICLO_DESDE_LA_CANCION !== false;
    const bpmDeLaCancion = Number(estadoDeLaCancion.autoComposerBpmDeLaCancion)
      || (tempoQueSuenaPrimero ? Number(estadoDeLaCancion.bpm) : 0)
      || Number(estadoDeLaCancion.autoComposerTempoTargetBpm) || Number(estadoDeLaCancion.bpm) || 120;
    // LOS GÉNEROS CON LARGO PROPIO (11-03: psytrance, goa, acid; resolve-long-form-bars LARGO_POR_GENERO): sus minutos a su tempo.
    const sueloDelGenero = window.resolveAutoComposerLongFormBars?.sueloEnCompases?.(g, bpmDeLaCancion);
    if (Number.isFinite(sueloDelGenero)) return Math.round(sueloDelGenero * mul);
    const conElTempo = Math.round((suelo * Math.max(1, bpmDeLaCancion / 120)) / 4) * 4;
    return Math.min(160, Math.round(conElTempo * mul));
  }

  // EL CICLO DE LA CANCIÓN, SIN ESPERAR A QUE SUENE (2026-10-15, órbita: el tema escrito no caía en el pico).
  // Este cálculo vivía dentro de applyAutoComposerMacroStructure y su resultado solo se publicaba al correr el
  // primer compás. Pero los clips se escriben POR ADELANTADO: al arrancar la canción, los de los compases 16-30
  // se escribían con autoComposerEffectiveCycleBars aún vacío (o con el de la canción ANTERIOR), FormaPorSecciones
  // no podía trazar la línea de secciones y getAutoComposerPhaseAtBar respondía con el perfil crudo: en órbita
  // el clip del pico se escribía creyendo que era groove (sin tema), en palimpsesto-hard el raspado caía 16
  // compases antes. Ahora el ciclo es función PURA del estado de la canción y la leen igual el reloj del
  // presente (aquí abajo) y el del futuro (getAutoComposerCycleClock). Knob: window.CICLO_DESDE_LA_CANCION = false
  // (el reloj del futuro vuelve a leer solo lo publicado).
  function cicloEfectivoDeLaCancion(state) {
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const getMacroTotalBars = window.getAutoComposerMacroTotalBars || (() => 64);
    const normalizeSongLength = window.normalizeAutoComposerSongLengthBars || ((value) => value);
    const resolveLongFormBars = window.resolveAutoComposerLongFormBars || null;
    const songForm = VALID_SONG_FORMS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : 'auto';
    const configuredLength = normalizeSongLength(state.autoComposerSongLengthBars);
    const macroBars = Math.max(32, Math.round(Number(getMacroTotalBars(songForm)) || 64));
    const arrangementBars = Number.isFinite(Number(configuredLength))
      ? Math.max(32, Math.round(Number(configuredLength)))
      : (state.autoComposerSongwriterMode !== false && typeof resolveLongFormBars === 'function'
        ? Math.max(64, resolveLongFormBars(macroBars, songForm, state.bpm))
        : macroBars);
    const totalBars = Math.max(macroBars, arrangementBars);
    // CICLO MÁS CORTO EN ELECTRÓNICOS: un track "canción" largo (≥64 bars) hacía que el reroll
    // (kick/bass/escala/lead nuevos) tardara ~2 min → poca variación continua. Se acota el ciclo
    // de los electrónicos a ~48 bars → rerolls casi 2× más frecuentes + builds/drops más seguidos.
    // El resto de géneros usa su forma de canción completa.
    let effectiveTotalBars = totalBars;
    const cycleGenre = String(state.autoComposerGenre || '').toLowerCase();
    // RELOJ UNIFICADO + LONGITUD MANUAL: si el usuario fijó una longitud explícita de canción,
    // los caps del ciclo corto NO la pisan (antes: el reroll respetaba el manual pero el arco
    // macro se capaba a 40 → el arco daba 2-3 vueltas dentro de la canción manual).
    // GOTCHA (probe 07-23): el perfil por género (applyAutoComposerGenrePhraseProfile) y
    // generate-full-song ESCRIBEN state.autoComposerSongLengthBars=64/96 Y el select al aplicar
    // género → ni el estado ni el value del select distinguen "el usuario eligió". La señal
    // fiable es el EVENTO change (los scripts escriben .value sin dispararlo): el flag
    // __songLengthUserChosen lo planta el listener de abajo. Sin este guard, los caps del ciclo
    // corto no aplicaban nunca (medido: rock efectivo 64 en vez de 40).
    const longitudManualExplicita = (window.__songLengthUserChosen === true)
      && Number.isFinite(Number(configuredLength)) && Number(configuredLength) > 0;
    const synthwaveDeForma = cycleGenre === 'synthwave' && true;
    const isEdmCycleGenre = !synthwaveDeForma && (!!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function'
      && window.EdmEngine.isEdmGenre(cycleGenre))
      || /(industrial|hardtechno|gabber|hardcore|dark|techno|minimal|acid)/.test(cycleGenre));
    if (!longitudManualExplicita && isEdmCycleGenre) {
      // EL CLUB DE CANCIÓN TAMBIÉN NECESITA SITIO (2026-09-07, informe del usuario: "las
      // electrónicas se han aplanado, se repiten, no dicen nada"; medido en house: canciones
      // de 48 compases —152, 200, 248— con seis fases dentro y breaks de 2 a 5 compases). Un
      // break de dos compases no es un breakdown. El tope de 48 (07-01, "contraste rápido")
      // se queda para los HIPNÓTICOS, cuyo idioma es el set sin forma; house, trance, edm,
      // dnb, dubstep y breakbeat pasan a 64, como synthwave el 09-06. Knobs:
      // window.EDM_CYCLE_CAP_BARS (club) y window.HIPNOTICO_CYCLE_CAP_BARS (set).
      const esHipnotico = /(industrial|hardtechno|gabber|hardcore|dark|techno|minimal|acid)/.test(cycleGenre) && !/techhouse/.test(cycleGenre);
      const topeClub = Number.isFinite(Number(window.EDM_CYCLE_CAP_BARS)) ? Number(window.EDM_CYCLE_CAP_BARS) : 64;
      const topeSet = Number.isFinite(Number(window.HIPNOTICO_CYCLE_CAP_BARS)) ? Number(window.HIPNOTICO_CYCLE_CAP_BARS) : 48;
      effectiveTotalBars = Math.max(32, Math.min(totalBars, esHipnotico ? topeSet : topeClub));
    }
    // CICLO CORTO GENERAL (07-21, medido "monótono/repetitivo, no suena a canción"): el arco
    // intro→build→clímax→BREAKDOWN tardaba ~2 min con ciclo 64 → en la práctica solo se oía la
    // fase densa (medido: 1 sola macro-fase en 18s, densidad plana). Acortar el ciclo hace que el
    // CONTRASTE (build/drop/breakdown) se perciba ~2× más seguido = más dinámico, menos monótono,
    // y rerolls (canción nueva) más frecuentes = más variedad. Electrónicos ya a 48; el resto de
    // 64 a ~40.
    // GÉNEROS DE FORMA (2026-08-23, "composición, belleza y arte"): el ciclo corto dejaba
    // la canción en 32-40 compases (~1 min) — con seis fases dentro, cada una de 5 compases.
    // Medido en arabic: el tema se capturaba en el compás 7 y la canción moría en el 32; en
    // un minuto no cabe una frase periódica ni un desarrollo. Orquestales, étnicos, jazz/blues
    // y bandas conservan su forma entera con techo 64 (~2 min a 120). Los electrónicos viven
    // del contraste rápido y se quedan como estaban. Knob: window.LONG_FORM_GENRES=[...]
    // sustituye la lista; window.LONG_FORM_CAP_BARS (def 64).
    const esGeneroDeForma = (() => {
      if (Array.isArray(window.LONG_FORM_GENRES)) return window.LONG_FORM_GENRES.includes(cycleGenre);
      // ATMOSFÉRICOS Y LENTOS TAMBIÉN SON FORMA (2026-09-07, eval:ficha sobre 144 canciones): ambient,
      // chillout, newage, lofi y world caían al ciclo de 40 con cinco o seis fases dentro — seis
      // fases de quince segundos, el mismo síntoma que synthwave el 09-06. Un paisaje que cambia
      // de fase cada 7 compases no es un paisaje. Techo de forma (64) también para ellos.
      // + afrobeats, raggamuffin y gypsyswing (2026-09-07 noche): son CANCIÓN y seguían en el ciclo
      // corto de 40 con seis fases dentro — el mismo break de dos compases que tenía house.
      if (/^(classical|orchestral|cinematic|medieval|arabic|indian|asiandub|balkan|celtic|flamenco|jazz|blues|bossanova|salsa|latin|acustico|ambient|chillout|newage|lofi|world|afrobeats|raggamuffin|gypsyswing|nativeamerican)$/.test(cycleGenre)) return true;
      // SYNTHWAVE ES CANCIÓN, NO SET (2026-09-06, informe de 1 h del usuario: dramaturgia 4/100,
      // canciones de 1:50 con seis fases de 15 s y un final de 2 compases; radiografía a 96:
      // respira 0,48). Con el tope de 40 del ciclo corto la intro con pad, el verso a dúo y el
      // clímax con el lead no tienen sitio: el plan de capas por sección existe y no le da
      // tiempo a contarse. Techo de forma (64) en vez de 40.
      if (synthwaveDeForma) return true;
      return typeof window.isBandGenre === 'function' && window.isBandGenre(cycleGenre);
    })();
    if (!longitudManualExplicita && !isEdmCycleGenre) {
      if (esGeneroDeForma) {
        const techoForma = Number.isFinite(Number(window.LONG_FORM_CAP_BARS)) ? Number(window.LONG_FORM_CAP_BARS) : 64;
        effectiveTotalBars = Math.max(48, Math.min(effectiveTotalBars, techoForma));
      } else {
        effectiveTotalBars = Math.max(32, Math.min(effectiveTotalBars, 40));
      }
    }
    // Publicar el ciclo EFECTIVO: los consumidores que colocan eventos por
    // posición de ciclo (chord-moment) calculaban sobre el total PURO (64) y en
    // electrónicos (short-songs=48) su evento caía en compases que NUNCA suenan.
    // RECETAS DE CALMA (reloj unificado): el factor de acorte de aires/lamentos vivía SOLO en el
    // reloj de canción (run-bar PERIODIC_REROLL) → la canción acababa a 24 compases pero el arco
    // macro seguía pensando en 40 (clímax planificado en compases que nunca sonaban). Con el reloj
    // unificado el factor se aplica AQUÍ (la autoridad del ciclo) y run-bar lo hereda.
    if (typeof window.getActiveSongRecipe === 'function') {
      const recetaCalma = window.getActiveSongRecipe();
      if (recetaCalma && recetaCalma.calma === true) {
        const factorCalma = Number.isFinite(Number(window.CALM_SONG_FACTOR))
          ? Math.max(0.3, Math.min(1, Number(window.CALM_SONG_FACTOR))) : 0.6;
        // Suelo 40 en géneros de forma (un taqsim de 24 compases no es un taqsim).
        effectiveTotalBars = Math.max(esGeneroDeForma ? 40 : 24, Math.round(effectiveTotalBars * factorCalma));
      }
    }
    // CANCIONES LARGAS (2026-09-08): suelo de compases por familia. Ver sueloDeCancionLarga.
    if (!longitudManualExplicita && window.CANCIONES_LARGAS !== false) {
      effectiveTotalBars = Math.max(effectiveTotalBars, sueloDeCancionLarga(cycleGenre, esGeneroDeForma));
    }
    if (window.FORMA_POR_SECCIONES !== false) effectiveTotalBars = Math.max(16, Math.round(effectiveTotalBars / 4) * 4);   // a frase de 4 (FormaPorSecciones)
    if (cycleGenre === 'trance') effectiveTotalBars = totalBars;   // el trance no es contraste rápido (11-02): su forma entera, una sola vez
    // La última canción de una sesión con hora dura lo que queda (plan-de-sesion.js, 2026-11-22). Lo último: manda sobre todo.
    const largoQuePideLaSesion = window.PlanDeSesion && typeof window.PlanDeSesion.largoDeLaCancion === 'function'
      ? window.PlanDeSesion.largoDeLaCancion(effectiveTotalBars, Number(state.bpm)) : null;
    if (Number.isFinite(largoQuePideLaSesion)) effectiveTotalBars = largoQuePideLaSesion;
    return { totalBars, effectiveTotalBars };
  }

  function applyAutoComposerMacroStructure(options = {}) {
    const state = window.state || {};
    if (!state.autoComposerEnabled || state.autoComposerMacroEnabled === false) return null;
    // SOLO ARCO: pasada ligera que run-bar hace CADA compás para mover fase y energía (ver
    // MACRO_PHASE_PER_BAR allí). Se salta lo que es trabajo de FRONTERA de ciclo — rotación de
    // género de respaldo y cadena de mastering — que debe seguir ocurriendo 1×/ciclo.
    const soloArco = options.soloArco === true;

    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const getMacroPhaseProfile = window.getAutoComposerMacroPhaseProfile || (() => []);
    const pickNextGenre = window.pickNextAutoComposerGenre || ((g) => g);
    const autoDjLog = window.autoDjLog || (() => {});

    const songForm = VALID_SONG_FORMS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : 'auto';
    const phases = getMacroPhaseProfile(songForm);
    if (!Array.isArray(phases) || phases.length === 0) return null;
    const currentStep = Math.max(0, Number.isFinite(Number(state.autoComposerTransportAbsoluteStep))
      ? Number(state.autoComposerTransportAbsoluteStep)
      : (Number(state.playbackStepCounter) || 0));
    let startStep = Math.max(0, Number(state.autoComposerSongStartStep) || 0);
    // REBOBINADO DE VERDAD vs CERO TRANSITORIO (2026-07-26). Esta guarda existe para el caso
    // "el transporte ha vuelto atrás": si el cabezal está DETRÁS del arranque de la canción,
    // el reloj macro se replanta. Pero aceptaba un playbackStepCounter=0 pasajero — y un cero
    // a mitad de sesión no es un rebobinado, es un hueco de un instante. Medido en rock: en el
    // compás 96 la guarda vio 0 < 1264 y dejó el reloj de canción plantado en 0 PARA SIEMPRE;
    // a partir de ahí el arco se calculaba contra un reloj 96 compases atrasado y la fase macro
    // ALTERNABA con 'intro' cada compás. Como en rock 'intro' es solo batería+bajo, guitarras,
    // lead y keys morían 17 compases seguidos (los "parones sin sentido"), la melodía se
    // reiniciaba al volver (los "cambios repentinos") y el ir y venir de voces cada compás
    // ahogaba el hilo de audio (los "microparones"). Un síntoma por cada cara del mismo cero.
    // Un rebobinado real trae un cabezal > 0; el arranque limpio en 0 ya lo planta
    // AutoDjSessionReset.
    if (currentStep < startStep && (currentStep > 0)) {
      startStep = currentStep;
      state.autoComposerSongStartStep = currentStep;
    }
    if (window.CICLO_DESDE_LA_CANCION !== false && !Number(state.autoComposerBpmDeLaCancion) && Number(state.bpm) > 0) {
      state.autoComposerBpmDeLaCancion = Number(state.bpm);   // la primera canción de la sesión (ver sueloDeCancionLarga)
    }
    const { totalBars, effectiveTotalBars } = cicloEfectivoDeLaCancion(state);
    state.autoComposerEffectiveCycleBars = effectiveTotalBars;
    // DESPLAZAMIENTO DE CANCIÓN (2026-09-08, mando en vivo "dame el drop"): compases que la
    // canción se adelanta en su propio ciclo. Lo lee también run-bar (frontera de canción) y
    // getAutoComposerPhaseAtBar: los dos relojes saltan a la vez. Lo pone PlanDeCancion.empujar.
    const desplazamientoCancion = Math.max(0, Math.round(Number(state.autoComposerDesplazamientoDeCancion) || 0));
    const elapsedBarsAbsolute = Math.max(0, Math.floor((currentStep - startStep) / STEPS)) + desplazamientoCancion;
    const cycleIndex = Math.floor(elapsedBarsAbsolute / effectiveTotalBars);
    const elapsedBars = elapsedBarsAbsolute % effectiveTotalBars;
    const progress = clamp(elapsedBars / Math.max(1, effectiveTotalBars - 1), 0, 1);
    // Publicar el ÚLTIMO compás absoluto del ciclo/canción actual: el total "puro"
    // (getAutoComposerMacroTotalBars) NO coincide con el efectivo (short-songs,
    // arrangement) → los consumidores que necesitan saber dónde ACABA la canción
    // (gesto de cierre en shared-phrase-arc) leen esto en vez de recalcular mal.
    state.autoComposerCycleEndBarAbs = Math.floor(currentStep / STEPS)
      + (effectiveTotalBars - 1 - elapsedBars);
    // EL BREAK NO CABE EN CUATRO COMPASES (2026-09-07 noche, synthwave a 64: break 48-51 y el
    // usuario lo oye como un tropiezo). La plantilla da al break el 10 % del ciclo, que en 64
    // son 6,4 → 4 tras cuadrar a frase. En formas de 56 o más el break dura al menos
    // BREAK_MIN_BARS (def 8): se adelanta su inicio comiéndole al pico, que sigue siendo la
    // fase más larga. Los ciclos cortos (set hipnótico, 40) no se tocan. Knob: BREAK_MIN_BARS=0.
    // Relectura con el ciclo de ESTA canción ya publicado: las fronteras salen de su línea de secciones.
    const fasesDelCiclo = window.FORMA_POR_SECCIONES !== false ? (getMacroPhaseProfile(songForm) || phases) : phases;
    const fasesAlcanzables = ajustarBreakMinimo(fasesDelCiclo, effectiveTotalBars);
    // LAS FASES EMPIEZAN EN FRASE, NO DONDE CAIGA EL PORCENTAJE (2026-08-28, oído: "el
    // volumen se baja poco a poco y de repente sube de golpe EN MITAD DE LAS FRASES", y
    // dicho como recurrente, de hace tiempo). La fase salía de comparar un progreso
    // continuo (elapsedBars / totalBars) contra fracciones: con un ciclo de 40 compases,
    // una fase que empieza en 0,35 arranca en el compás 14 — mitad de la frase 12-15.
    //
    // Y la fase MANDA EL VOLUMEN: la respiración melódica (run-bar) hace cada compás un
    // lerp 0,5 hacia FULL_MELODIC_VOLUME × mul de fase, con mul 0,0 en sparse y 1,0 en
    // peak. De ahí el síntoma exacto: bajando hacia 0 el lerp da 0,5 → 0,25 → 0,125 (el
    // "poco a poco") y al saltar la fase recorre medio camino en UN compás (el "de
    // golpe"). No era el fader: era la frontera de fase cayendo donde no empieza nada.
    //
    // Se cuantiza SOLO la decisión de fase; `progress` sigue continuo para los arcos que
    // dependen de él.
    // window.FASE_FRASE_BARS cambia la rejilla (def 4).
    const barsDeFrase = Math.max(1, Number(window.FASE_FRASE_BARS) || 4);
    const cuadrarAFrase = (barsTranscurridos) => (clamp((Math.floor(barsTranscurridos / barsDeFrase) * barsDeFrase)
        / Math.max(1, effectiveTotalBars - 1), 0, 1));
    const progressDeFase = cuadrarAFrase(elapsedBars);
    // ENSAMBLE (05-10, src/mando/mando-companero.js): con otro Ravero máster en la sala, manda el suyo. Sin él, AlineacionExterna no existe. Solo si este perfil tiene esa fase.
    const faseExterna = window.AlineacionExterna?.faseEn?.(Math.floor((Number(state.playbackStepCounter) || 0) / (window.STEPS || 16)));
    const phase = (faseExterna && fasesAlcanzables.find((entry) => entry.key === faseExterna))
      || fasesAlcanzables.find((entry) => progressDeFase >= entry.start && progressDeFase < entry.end)
      || fasesAlcanzables[fasesAlcanzables.length - 1];
    const previousMacroPhase = state.autoComposerMacroPhase;
    state.autoComposerMacroPhase = phase?.key || 'intro';
    // LOOKAHEAD DE FASE (2026-08-26, "el hueco antes del drop"): la fase es función PURA
    // del progreso, así que la del COMPÁS SIGUIENTE se calcula con la misma tabla — los
    // gestos de frontera que necesitan anticipación (el gap pre-drop calla el último
    // pulso ANTES del cambio; el detector reactivo de edm-risers llega tarde para eso)
    // leen esto en vez de adivinar. Mismo reloj (composición) que la fase.
    // Mismo cuadrado que la fase actual: si el lookahead usara el progreso continuo,
    // anunciaría fronteras que la fase real ya no tiene (los gestos pre-drop calderían
    // en compases donde no cambia nada).
    const progressNext = cuadrarAFrase(elapsedBars + 1);
    const phaseNext = fasesAlcanzables.find((entry) => progressNext >= entry.start && progressNext < entry.end)
      || fasesAlcanzables[fasesAlcanzables.length - 1];
    state.autoComposerNextMacroPhase = phaseNext?.key || state.autoComposerMacroPhase;
    // SELLO DE ASENTAMIENTO DE FASE (2026-08-05): fase + compás de composición en que
    // cambió, EN EL MISMO RELOJ que la decide. La máscara de batería medía "compases
    // asentada" con playbackStepCounter (reloj de REPRODUCCIÓN) mientras la fase avanza
    // con este (COMPOSICIÓN) — en radio van separados por el colchón de render-ahead y
    // la histéresis salía basura (máscara disparando a medias, medido: break de jungle
    // con kick medio 3.0 = un compás enmascarado y otro no).
    // LA TEXTURA DEL FLAMENCO CAMBIA CON LA SECCIÓN, NO UN COMPÁS DESPUÉS (2026-12-27, el usuario: «dales a las dos, a
    // la entrada y a la vuelta»). Su reparto de faders por sección se aplicaba en el repaso del compás siguiente: medido,
    // el primer compás del solo sonaba aún con la banda arriba y, a la vuelta, la banda seguía un compás con los faders
    // del solo (rasgueo a 0,12) — el momento de más fuerza de la canción empezaba cojo.
    if (state.autoComposerMacroPhase !== previousMacroPhase && String(state.autoComposerGenre || '').toLowerCase() === 'flamenco') {
      try { window.applyFlamencoVariationTick?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'applyFlamencoVariationTick'); }
    }
    const compasDeComposicion = Math.floor(currentStep / STEPS);
    if (state.autoComposerMacroPhase !== previousMacroPhase
        || !Number.isFinite(state.autoComposerMacroPhaseSinceBar)) {
      state.autoComposerMacroPhaseSinceBar = compasDeComposicion;
    }
    state.autoComposerMacroPhaseBarAbs = compasDeComposicion;
    // ── BUILD QUE SE OYE (auditoría temporal 07-23: 50/63 géneros WARN "build no sube") ──────
    // Las fases cambiaban por dentro (targets de energía, capas) pero la PEGADA no subía lo
    // bastante para percibirse ("llevo 5 min y es todo igual"). Multiplicador de velocity por
    // fase aplicado a TODA la banda (melódicos en track-step-trigger, batería en trigger-drum-
    // sound): el build es un CRESCENDO real dentro de la fase (0.94→1.16 — arranca por debajo
    // del groove y acaba por encima: la subida SE SIENTE), el peak/drop pega (1.16), el break
    // se retira de verdad (0.78), la vuelta (final) celebra (1.12).
    const escalaContraste = Number.isFinite(Number(window.CLIMAX_CONTRAST_SCALE)) ? Number(window.CLIMAX_CONTRAST_SCALE) : 1;
      const conContraste = (m) => 1 + (m - 1) * escalaContraste;   // expande/comprime alrededor del groove (1.0)
      // CONTRASTE ASIMÉTRICO (07-25, "en flamenco el rasgueo/efectos se oyen más bajos"): r231 bajó los
      // VALLES demasiado (0.66) → en géneros ÍNTIMOS con acompañamiento constante (flamenco, jazz, blues)
      // el rasgueo/comping desaparecía en los versos. Corregido: el PICO sigue alto (explota, 1.24) pero
      // los valles SUBEN (no se esfuman, 0.76-0.86). El contraste peak/break (1.24/0.76) sigue > el
      // original (1.16/0.78), pero asimétrico = el drop pega SIN que los versos se pierdan.
      const MUL_POR_FASE = {
        intro: 0.86, groove: 1.0, peak: 1.24, drop: 1.24, chorus: 1.16,
        break: 0.76, breakdown: 0.76, final: 1.18, outro: 0.82,
      };
      // LA PEGADA CAE EN SU UNO (2026-12-11, medido en directo: el primer compás del groove sonaba a 0,86, la pegada de
      // la intro, y el primero del break con la del pico). Esto corre al final de un compás para preparar el SIGUIENTE,
      // así que la pegada se lee de la fase del compás que va a sonar, como la batería y las capas desde el 10-29.
      // Con otro Ravero mandando la fase (ensamble) se queda la suya.
      const faseQueSuena = faseExterna ? phase : (phaseNext || phase);
      const progresoQueSuena = faseExterna ? progress : clamp((elapsedBars + 1) / Math.max(1, effectiveTotalBars - 1), 0, 1);
      const claveFaseEnergia = String(faseQueSuena?.key || 'groove');
      let mulFase = MUL_POR_FASE[claveFaseEnergia];
      if (claveFaseEnergia === 'build') {
        const anchoFase = Math.max(1e-6, (Number(faseQueSuena.end) || 1) - (Number(faseQueSuena.start) || 0));
        const enFase = Math.max(0, Math.min(1, (progresoQueSuena - (Number(faseQueSuena.start) || 0)) / anchoFase));
        mulFase = 0.88 + enFase * 0.36;   // crescendo continuo y AMPLIO hacia el drop (0.88→1.24)
      }
      // MORENDO DE OUTRO (07-25, Bloque C "finales compuestos", eval:dramaturgia ambient FINAL-SECO 0.00):
      // el outro DECRECE hacia el final en vez de cortar seco → un fade compuesto antes del reroll. En los
      // atmosféricos (ambient/newage/sueño/orbita) es una DISOLUCIÓN (más atmosférica que el corte; el
      // morendo tonal sí los excluía, pero un fade de volumen NO); en el resto, un wind-down natural.
      // Solo la fase 'outro' (la última); el 'final' (reprise clímax) se queda arriba.
      if (claveFaseEnergia === 'outro') {
        const anchoOutro = Math.max(1e-6, (Number(faseQueSuena.end) || 1) - (Number(faseQueSuena.start) || 0));
        const enOutro = Math.max(0, Math.min(1, (progresoQueSuena - (Number(faseQueSuena.start) || 0)) / anchoOutro));
        mulFase = MUL_POR_FASE.outro * (1 - enOutro * 0.6);   // 0.82 → ~0.33 al borde del reroll
      }
      if (window.CancionPartida) mulFase = window.CancionPartida.pegadaDeLaFase(claveFaseEnergia, mulFase, MUL_POR_FASE.peak);
      mulFase = Number.isFinite(mulFase) ? conContraste(mulFase) : 1;
      state.__phaseEnergyVelMul = Number.isFinite(mulFase) ? mulFase : 1;
    // El lerp normal (smooth 0.16, o 0.34 en límite de frase) tarda varios compases en
    // converger: en fases CORTAS (5-8 compases) la energía/intensidad nunca llega al target real
    // antes de que la fase vuelva a cambiar → el "drop" nunca suena a tope ("falta energía").
    // Al ENTRAR en una fase nueva se da un tirón fuerte (0.55) para acercarse de golpe al target
    // del salto de fase; dentro de la MISMA fase se sigue suavizando con normalidad.
    const macroPhaseJustChanged = previousMacroPhase != null && previousMacroPhase !== state.autoComposerMacroPhase;
    // LA DERIVA DE GÉNERO, POR FIN EN MARCHA (2026-10-29). Vivía en checkMacroPhaseTransition (run-bar), que compara la
    // fase de antes y después de la pasada de CICLO; desde que la fase se mueve cada compás en la pasada ligera (07-25)
    // las dos ya coinciden y el detector no vio nunca un cambio (medido: 11 pasadas, 0 cambios en trance #3). La deriva
    // (09-09) no había sonado jamás. Aquí, el compás en que la fase cambia, en cualquiera de las dos pasadas.
    if (macroPhaseJustChanged && window.DerivaDeGenero && typeof window.DerivaDeGenero.alCambiarDeFase === 'function') {
      try { window.DerivaDeGenero.alCambiarDeFase(state.autoComposerMacroPhase); } catch (e) { window.RedDeFallos?.avisar(e, 'DerivaDeGenero.alCambiarDeFase'); }
    }

    // Géneros de BANDA (rock/jazz/salsa/...) implican una canción completa, no un set de DJ:
    // antes de esta guardia, cada cycleIndex (nueva "canción") podía rotar el género aunque
    // fuera banda, y se oía rock → ska → house en 30s. Igual para géneros de CARÁCTER que no
    // deben saltar a un set de DJ (celtic/folk es una canción, no una sesión que va a techno).
    // En ambos casos, en vez de rotar, se rerollea variación dentro del propio género (más abajo).
    // Reversible: window.AUTO_COMPOSER_NON_ROTATING_GENRES.
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    const inBandMode = REAL_BAND_GENRES.has(state.autoComposerGenre);
    const NON_ROTATING_GENRES = window.AUTO_COMPOSER_NON_ROTATING_GENRES || new Set(['celtic', 'balkan']);
    const isNonRotatingGenre = NON_ROTATING_GENRES.has(state.autoComposerGenre);

    // RELOJ UNIFICADO (auditoría composición 07-23, "dos relojes de canción"): con
    // SONG_CLOCK_UNIFIED la frontera de canción es UNA — la del PERIODIC_REROLL de run-bar
    // (que ya gobierna playlist/remix/reroll y ahora REPLANTA autoComposerSongStartStep y
    // asume la rotación). Este bloque queda como respaldo SOLO si el reroll periódico está
    // apagado; si no, con el replante el cycleIndex nunca avanza y esto no dispara (correcto:
    // una sola autoridad, cero dobles rerolls/rotaciones).
    // GOTCHA (bug "el sonido se congela", 07-23): run-bar solo gobierna la frontera SI
    // rerollAutoComposerSongVariation EXISTE (su guard) — en móvil los módulos cargan
    // perezosos y podía no estar aún → con este flag mirando solo PERIODIC_REROLL, NADIE
    // disparaba fronteras (ni reroll ni rotación): la canción no cambiaba nunca. El
    // respaldo de aquí solo se cede cuando run-bar puede REALMENTE tomar el mando.
    const relojUnificado = typeof window.rerollAutoComposerSongVariation === 'function';
    const songCycleChanged = !soloArco && !relojUnificado && cycleIndex > (window.autoComposerLastSongCycleIndex || 0);
    if (songCycleChanged) {
      window.autoComposerLastSongCycleIndex = cycleIndex;
      state.autoComposerSongStartStep = currentStep;
      let genreChanging = false;
      if (!state.autoComposerGenreManualLock && !inBandMode && !isNonRotatingGenre) {
        const nextGenre = pickNextGenre(state.autoComposerGenre);
        if (nextGenre !== state.autoComposerGenre) {
          state.autoComposerPendingGenre = nextGenre;
          // Rotación AUTOMÁTICA: sin tope de espera (a diferencia del select manual).
          state.autoComposerPendingGenreManual = false;
          genreChanging = true;
          autoDjLog(` Nueva canción detectada (ciclo ${cycleIndex}), preparando transición a: ${nextGenre}`);
        }
      }
      // Variación intra-género: si el género NO cambia (bloqueado en móvil, o
      // pickNextGenre devolvió el mismo), rerollear escala/tónica/instrumento
      // para que la nueva canción suene distinta. Si el género va a cambiar, la
      // transición ya trae sonido fresco y dejamos que ella lo gobierne.
      if (!genreChanging && typeof window.rerollAutoComposerSongVariation === 'function') {
        window.rerollAutoComposerSongVariation(state.autoComposerGenre);
      }
    } else if (cycleIndex < (window.autoComposerLastSongCycleIndex || 0)) {
      window.autoComposerLastSongCycleIndex = cycleIndex;
    }
    state.autoComposerMacroProgress = progress;

    // ── BUILD QUE SUBE EN EL ARCO ENERGÉTICO (auditoría temporal 07-23: 50/63 WARN "build no
    // sube") ──────────────────────────────────────────────────────────────────────────────────
    // El target de energía/intensidad era PLANO por fase: al converger el lerp (2-3 compases) la
    // energía se estancaba el resto del build → "último tercio ≈ primer tercio" → no se percibe
    // la subida ("llevo 5 min y es todo igual"). Aquí el target del BUILD rampa de forma continua
    // desde su valor nominal HACIA el clímax posterior (la mayor energía de las fases siguientes),
    // con curva smoothstep (crescendo suave). Factor 0.7: deja headroom para que el DROP real
    // pegue por encima del final del build (el contraste peak/break se conserva intacto). Solo
    // toca la fase 'build'; las demás mantienen su target plano.
    let energyTargetFase = phase.energy;
    let intensityTargetFase = phase.intensity;
    if (String(phase.key) === 'build') {
      // Sobre fasesAlcanzables, no sobre phases: el objeto `phase` sale de esa lista (si se
      // buscara en la original, indexOf daría -1 y el crescendo del build apuntaría a la fase
      // equivocada — o a ninguna).
      const indiceFaseActual = fasesAlcanzables.indexOf(phase);
      let faseClimaxPosterior = phase;
      for (let i = indiceFaseActual + 1; i < fasesAlcanzables.length; i += 1) {
        if ((Number(fasesAlcanzables[i].energy) || 0) > (Number(faseClimaxPosterior.energy) || 0)) faseClimaxPosterior = fasesAlcanzables[i];
      }
      if (faseClimaxPosterior !== phase) {
        const anchoFaseBuild = Math.max(1e-6, (Number(phase.end) || 1) - (Number(phase.start) || 0));
        const progresoEnFase = Math.max(0, Math.min(1, (progress - (Number(phase.start) || 0)) / anchoFaseBuild));
        const crescendoSuave = progresoEnFase * progresoEnFase * (3 - 2 * progresoEnFase); // smoothstep
        energyTargetFase = lerp(phase.energy, faseClimaxPosterior.energy, crescendoSuave * 0.7);
        intensityTargetFase = lerp(phase.intensity, faseClimaxPosterior.intensity, crescendoSuave * 0.7);
      }
    }
    // MORENDO DE ENERGÍA en el outro (07-25, Bloque C): la ENERGÍA e INTENSIDAD decrecen hacia el final de
    // la canción → "despedida" real (la métrica de dramaturgia mide la energía bajando, no la ganancia; y
    // así la DENSIDAD también se retira = las notas se espacian, no un corte seco). Combina con el morendo
    // de velocity (arriba). Solo la fase 'outro' (la última).
    if (String(phase.key) === 'outro') {
      const anchoOutroE = Math.max(1e-6, (Number(phase.end) || 1) - (Number(phase.start) || 0));
      const enOutroE = Math.max(0, Math.min(1, (progress - (Number(phase.start) || 0)) / anchoOutroE));
      const morendoE = 1 - enOutroE * 0.55;   // se apaga ~55% hacia el borde del reroll (despedida)
      energyTargetFase = (Number(energyTargetFase) || phase.energy) * morendoE;
      intensityTargetFase = (Number(intensityTargetFase) || phase.intensity) * morendoE;
    }

    // DENSIDAD DEL TUTTI (07-25, Bloque A paso 2 "ir todos a una / que explote"): la INTENSITY mueve la
    // DENSIDAD del conjunto (markov density, hats, ornamentación melódica vía development, nº de capas).
    // Su contraste entre fases era flojo → el pico sonaba más FUERTE (r231 velocity) pero no más DENSO.
    // Expandimos el contraste de intensity alrededor del groove (0.55): el peak se ESPESA (más hits/capas),
    // el break se VACÍA (respira) → el conjunto CONVERGE en el pico, no solo sube el volumen. Misma escala
    // que el contraste dinámico (CLIMAX_CONTRAST_SCALE): =0 lo desactiva, >1 lo exagera.
    const factorDensidadTutti = 1 + 0.4 * (Number.isFinite(Number(window.CLIMAX_CONTRAST_SCALE)) ? Number(window.CLIMAX_CONTRAST_SCALE) : 1);
    intensityTargetFase = clamp(0.55 + (intensityTargetFase - 0.55) * factorDensidadTutti, 0, 1);

    const startupWarmup = Boolean(options.startupWarmupActive);
    const smooth = startupWarmup
      ? 0.08
      : (macroPhaseJustChanged ? (Number.isFinite(Number(window.MACRO_PHASE_PULL)) ? Number(window.MACRO_PHASE_PULL) : 0.8) : (options.isPhraseBoundary ? 0.34 : 0.16));
    const energyTarget = startupWarmup ? Math.min(energyTargetFase, 0.62) : energyTargetFase;
    const intensityTarget = startupWarmup ? Math.min(intensityTargetFase, 0.58) : intensityTargetFase;
    const stabilityTarget = startupWarmup ? Math.max(phase.stability, 0.76) : phase.stability;
    const hookTarget = startupWarmup ? Math.min(phase.hook, 0.6) : phase.hook;
    const tempoTarget = startupWarmup ? Math.min(phase.tempoRps, 1.2) : phase.tempoRps;

    state.autoComposerEnergy = clamp(lerp(clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1), energyTarget, smooth), 0, 1);
    state.autoComposerIntensity = clamp(lerp(clamp(Number(state.autoComposerIntensity) || 0.55, 0, 1), intensityTarget, smooth), 0, 1);
    // Estabilidad, hook y tempo son parámetros de ESCRITURA (gobiernan mutación, repetición de
    // gancho y agitación rítmica de los generadores), no del arco dinámico. Moverlos compás a
    // compás deshilacha la melodía: medido 07-25, con la pasada por compás tocándolos el
    // cutreScore de banda subía de 36-40 a 47-55 (pop bajaba a 3 pitches con una nota copando
    // el 52% de la frase). Se siguen decidiendo 1×/ciclo, como siempre.
    if (!soloArco) {
      state.autoComposerStability = clamp(lerp(clamp(Number(state.autoComposerStability) || 0.72, 0, 1), stabilityTarget, smooth), 0, 1);
      state.autoComposerHookAmount = clamp(lerp(clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1), hookTarget, smooth * 0.9), 0, 1);
      state.autoComposerTempoRps = clamp(lerp(clamp(Number(state.autoComposerTempoRps) || 1.6, 0.1, 8), tempoTarget, smooth * 0.75), 0.1, 8);
    }

    // Mastering chain: EQ/compresión/techo coherentes con la fase macro (atenuados en intro/
    // break, realzados en peak/final — ver applyMasteringForGenreAndPhase). Para géneros de
    // BANDA esto ya lo hace band-composer.js por sección (verse/chorus); aquí cubre al resto
    // (electrónicos y demás), que sin esto nunca recibían el contraste de mezcla entre fases.
    // …Y EN CADA CAMBIO DE FASE (2026-10-29). Solo en la pasada de ciclo (cada 8 compases, el último de la frase), el
    // máster de una sección llegaba hasta 7 compases tarde: medido en trance #3, groove en el 23 (empieza en el 16),
    // break en el 55 (48) y el empuje del pico en el 87 cuando el drop cae en el 80. La pasada ligera de cada compás
    // también lo aplica, pero solo el compás en que la fase cambia: una vez por sección, no cada compás.
    if ((!soloArco || macroPhaseJustChanged) && typeof window.applyAutoDjMastering === 'function') {
      try {
        window.applyAutoDjMastering({
          genre: state.autoComposerGenre,
          phase: state.autoComposerMacroPhase,
          intensity: state.autoComposerIntensity,
          force: songCycleChanged || macroPhaseJustChanged,
        });
      } catch (err) {
        console.warn('[ApplyMacroStructure] Mastering error:', err);
      }
    }

    return {
      phase: state.autoComposerMacroPhase,
      progress,
      elapsedBars,
      totalBars,
      cycleIndex,
    };
  }

  window.applyAutoComposerMacroStructure = applyAutoComposerMacroStructure;

  // ── RELOJ CANÓNICO DE CICLO (auditoría composición 07-23) ────────────────────────────────
  // FUENTE ÚNICA de "¿cuánto dura el ciclo/canción y en qué fase cae el compás X?". El bug
  // puro-vs-efectivo (curado en chord-moment, vivo en song-theme/emotion-director/SECTION_FILLS/
  // EDM_BUILDUP) venía de que cada consumidor recalculaba la fase con el total PURO (64-96) y
  // base absoluta, cuando lo que suena es el ciclo EFECTIVO (~40-48, short-cycle) con base en
  // autoComposerSongStartStep. Aquí la matemática es LA MISMA que la de la fase viva de arriba.
  function getAutoComposerCycleClock() {
    const st = window.state || {};
    const STEPS_CLK = window.STEPS || 16;
    // El ciclo de ESTA canción aunque aún no haya sonado su primer compás (ver cicloEfectivoDeLaCancion).
    let efectivo = Number(st.autoComposerEffectiveCycleBars);
    if (window.CICLO_DESDE_LA_CANCION !== false && st.autoComposerEnabled) {
      try { efectivo = cicloEfectivoDeLaCancion(st).effectiveTotalBars; } catch (e) { window.RedDeFallos?.avisar(e, 'getAutoComposerCycleClock.cicloEfectivo'); }
    }
    const totalBars = (Number.isFinite(efectivo) && efectivo > 0)
      ? efectivo
      : Math.max(1, Number(typeof window.getAutoComposerMacroTotalBars === 'function'
        ? window.getAutoComposerMacroTotalBars(st.autoComposerSongForm) : 64) || 64);
    const startBar = Math.floor(Math.max(0, Number(st.autoComposerSongStartStep) || 0) / STEPS_CLK);
    return { totalBars, startBar };
  }
  // DOS RELOJES, UNA FUNCIÓN (2026-09-08, directo: compás de reproducción 93, reloj musical 415,
  // fase real 'build' y esta función respondía 'intro'). Los clips y run-bar viven en el reloj de
  // REPRODUCCIÓN; el ciclo de canción (autoComposerSongStartStep) en el TRANSPORTE ABSOLUTO, que
  // en una sesión larga va cientos de compases por delante. Todo el que preguntaba por la fase de
  // un clip recibía la del compás 0 relativo = 'intro': el plan de capas vetaba lead, pad y stab
  // en TODA la canción (synthwave se quedó en bajo y arp). En headless los relojes coinciden y no
  // se veía. Un compás se normaliza al reloj musical si está más cerca del cabezal de
  // reproducción que del transporte: los consumidores preguntan por compases cercanos a "ahora".
  function normalizarCompasAlRelojMusical(bar) {
    const st = window.state || {};
    const STEPS = window.STEPS || 16;
    const b = Math.round(Number(bar) || 0);
    const pasoTransporte = Number(st.autoComposerTransportAbsoluteStep);
    if (!Number.isFinite(pasoTransporte)) return b;
    const pb = Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / STEPS);
    const tr = Math.floor(Math.max(0, pasoTransporte) / STEPS);
    const desfase = tr - pb;
    if (desfase <= 0) return b;
    return Math.abs(b - pb) < Math.abs(b - tr) ? b + desfase : b;
  }
  // La misma normalización para quien cuenta en PASOS: conserva el paso dentro del compás. Cuelga de la
  // función para que la decisión siga teniendo un solo dueño (y sin global nuevo).
  normalizarCompasAlRelojMusical.paso = function normalizarPasoAlRelojMusical(paso) {
    const pasosPorCompas = window.STEPS || 16;
    const pasoEntero = Math.max(0, Math.floor(Number(paso) || 0));
    return normalizarCompasAlRelojMusical(Math.floor(pasoEntero / pasosPorCompas)) * pasosPorCompas
      + (pasoEntero % pasosPorCompas);
  };
  window.normalizarCompasAlRelojMusical = normalizarCompasAlRelojMusical;

  // LA FASE, RECORDADA MIENTRAS DURA EL PASO (2026-12-24, parones de la radio con el mando). Cada nota pregunta en qué fase
  // cae su compás, y muchos la buscan compás a compás hacia los lados: medido en house, 3.400 reconstrucciones de la forma
  // entera POR SEGUNDO, un cuarto de lo que paraba el hilo. Dentro de un paso del secuenciador la respuesta no cambia
  // salvo que cambie la canción, y de eso avisa la firma (todo lo que leen el reloj y el perfil). Fuera del paso no se
  // recuerda nada: ahí la interfaz puede tocar cualquier knob. `sinMemoria` es la cuenta de siempre, para compararlas.
  const memoriaDeFase = { abierta: 0, firma: [], fases: new Map() };
  function laCancionHaCambiado() {
    const st = window.state || {};
    const firma = [
      st.autoComposerGenre, typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null,
      st.autoComposerSongForm, st.autoComposerSongLengthBars, st.autoComposerSongwriterMode, st.autoComposerEnabled,
      st.bpm, st.autoComposerBpmDeLaCancion, st.autoComposerTempoTargetBpm, st.autoComposerEffectiveCycleBars,
      st.autoComposerSongCounter, st.autoComposerSongStartStep, st.autoComposerDesplazamientoDeCancion,
      st.playbackStepCounter, st.autoComposerTransportAbsoluteStep,
      // Lo que leen por debajo la partitura (cara y, en trance, escala), la elección de forma y el plan de sesión (tempo).
      st.autoComposerSongRecipe, st.autoComposerSongScale, st.autoComposerScale, st.__songFormElegidaPorUsuario,
      st.autoComposerTempoRampActive, st.autoComposerTempoRampToBpm, st.autoComposerBarEnCancion,
    ];
    const igual = firma.every((dato, indice) => Object.is(dato, memoriaDeFase.firma[indice]));
    if (!igual) memoriaDeFase.firma = firma;
    return !igual;
  }
  function getAutoComposerPhaseAtBar(barPedido) {
    // Mientras la partitura se compone, la forma que sale es provisional (la de hoy): esa no se puede recordar.
    if (!memoriaDeFase.abierta || window.PartituraUnica?.seEstaComponiendo?.()) return calcularLaFaseDelCompas(barPedido);
    if (laCancionHaCambiado()) memoriaDeFase.fases.clear();
    if (!memoriaDeFase.fases.has(barPedido)) memoriaDeFase.fases.set(barPedido, calcularLaFaseDelCompas(barPedido));
    const fase = memoriaDeFase.fases.get(barPedido);
    return fase ? { ...fase } : fase;   // una copia: quien la recibe puede escribir en ella
  }
  getAutoComposerPhaseAtBar.sinMemoria = calcularLaFaseDelCompas;
  getAutoComposerPhaseAtBar.abrirMemoria = () => { if (!memoriaDeFase.abierta) memoriaDeFase.fases.clear(); memoriaDeFase.abierta += 1; };
  getAutoComposerPhaseAtBar.cerrarMemoria = () => { memoriaDeFase.abierta = Math.max(0, memoriaDeFase.abierta - 1); };

  function calcularLaFaseDelCompas(barPedido) {
    const barAbsoluto = normalizarCompasAlRelojMusical(barPedido);
    const clock = getAutoComposerCycleClock();
    const perfil = (typeof window.getAutoComposerMacroPhaseProfile === 'function')
      ? window.getAutoComposerMacroPhaseProfile((window.state || {}).autoComposerSongForm) : null;
    if (!Array.isArray(perfil) || perfil.length < 2) return null;
    const relativo = Math.max(0, Math.round(Number(barAbsoluto) || 0) - clock.startBar)
      + Math.max(0, Math.round(Number((window.state || {}).autoComposerDesplazamientoDeCancion) || 0));
    const enCiclo = relativo % clock.totalBars;
    // Mismo denominador que la fase viva (elapsed/(total-1), clamp) para que coincidan al compás.
    const progreso = Math.max(0, Math.min(1, enCiclo / Math.max(1, clock.totalBars - 1)));
    // LA FASE DE UN COMPÁS FUTURO NO COINCIDÍA CON LA VIVA (2026-09-10, traza en el estribillo final
    // de synthwave). La viva cuadra el progreso a la frase (FASE_CUADRA_A_FRASE) y usa las fases con el
    // break mínimo ajustado; esta usaba el progreso continuo y el perfil crudo. En 96 compases la viva
    // entra en outro en el 92 y esta en el 90: el veto del plan de capas (refresh-managed-clip-midi,
    // que decide con la fase del INICIO del clip) vaciaba lead, stab y textura de la última frase del
    // estribillo final. Lo mismo en cada frontera y para todos sus consumidores (hueco pre-drop, rampa
    // de build, barridos, gestos). Se cuadra SOLO la decisión de fase; `progreso` sigue continuo.
    const fasesAlcanzables = ajustarBreakMinimo(perfil, clock.totalBars);
    const barsDeFrase = Math.max(1, Number(window.FASE_FRASE_BARS) || 4);
    const progresoDeFase = Math.max(0, Math.min(1, (Math.floor(enCiclo / barsDeFrase) * barsDeFrase) / Math.max(1, clock.totalBars - 1)));
    // El mismo ensamble que la fase viva (arriba): el futuro y el presente tienen que coincidir.
    const faseExterna = window.AlineacionExterna?.faseEn?.(Math.round(Number(barAbsoluto) || 0));
    const segmento = (faseExterna && fasesAlcanzables.find((s) => s.key === faseExterna))
      || fasesAlcanzables.find((s) => progresoDeFase >= s.start && progresoDeFase < s.end)
      || fasesAlcanzables[fasesAlcanzables.length - 1];
    return { key: String(segmento.key || '').toLowerCase(), progreso, totalBars: clock.totalBars, startBar: clock.startBar };
  }
  window.getAutoComposerCycleClock = getAutoComposerCycleClock;
  window.getAutoComposerPhaseAtBar = getAutoComposerPhaseAtBar;

  // Marca de ELECCIÓN DEL USUARIO para la longitud de canción: solo el usuario dispara el
  // evento change del select (los escritores por script asignan .value sin evento). El reloj
  // unificado usa este flag para decidir si la longitud manda sobre el ciclo corto. Volver a
  // 'auto' la retira.
  if (typeof document !== 'undefined') {
    document.addEventListener('change', (ev) => {
      const objetivo = ev && ev.target;
      if (!objetivo || objetivo.id !== 'autoComposerSongLength') return;
      window.__songLengthUserChosen = String(objetivo.value || 'auto').toLowerCase() !== 'auto';
    }, true);
  }
  console.log('[AutoComposer.ApplyMacroStructure] Modulo cargado');
})();
