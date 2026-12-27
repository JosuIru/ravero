/**
 * ============================================================================
 * AUTO DJ EXPRESSIVE LAYERS
 * Sistema de capas expresivas (Theremin, Sawblade) para el Auto Composer
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 13 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('expressive-layers') : Math.random());

  // ============================================
  // CONSTANTES
  // ============================================

  // Géneros donde el theremin NO debe activarse automáticamente
  const THEREMIN_BLACKLIST_GENRES = new Set([
    "hardtechno", "gabber", "hardcore", "industrial", "metal", "punk",
    "drill", "breakbeat", "drumandbass", "minimal",
    // goa/psytrance: el theremin con glissando (quantize:false + glide) sonaba como
    // un pitido continuo que ensuciaba la mezcla; el AutoDJ NO lo conduce aquí.
    "goa", "psytrance",
    // Géneros ACÚSTICOS / de MUNDO: el theremin (oscilador synth) suena a electrónica
    // y rompe la identidad ("parece techno"). El árabe usa oud/ney; jazz/blues/latin
    // sus propios instrumentos. Nada de theremin synth aquí.
    "arabic", "jazz", "blues", "latin", "salsa", "bossanova", "reggae", "ska", "funk"
  ]);

  // ── THEREMIN INVITADO DE CANCIÓN (oído 2026-07-09: "antes salía en algunas
  // canciones y se ha perdido; tampoco abusemos") ──
  // El AutoDJ dejó de arrancar el theremin por su cuenta cuando era un drone que
  // tapaba la mezcla; desde entonces existe el tocador de FRASES articuladas pero
  // nadie lo invitaba. Vuelve como INVITADO RARO: ~15% de las canciones, solo en
  // géneros donde su voz encaja, a volumen discreto, y se despide al cambiar de
  // canción. Sorteo determinista por canción (songVariant). Knob:
  // window.THEREMIN_GUEST_CHANCE (0..1, def 0.15; 0 = nunca).
  const THEREMIN_GUEST_GENRES = new Set([
    "dark", "cinematic", "synthwave", "ambient", "newage", "chillout",
    "techno", "trance", "ingravidez", "dub", "downtempo",
    // house (2026-08-23, "abre el theremin en house y techno"): no estaba, y sin estar
    // aquí el invitado NO se sortea aunque el género lo permita.
    "house",
    // FUSIÓN (2026-08-28) — pero NO en todas sus caras: ver CARAS_DE_FUSION_CON_THEREMIN.
    // El género tiene 26 identidades que van de un digital-hardcore a una andina, y un
    // theremin encima de la primera sería un pitido en medio de una pared de ruido. Aquí
    // basta con abrir la puerta; quién pasa lo decide la cara.
    "fusion",
  ]);

  // QUÉ CARAS DE FUSIÓN ADMITEN THEREMIN. Las que ya viven de una voz que canta por encima
  // de la máquina: art-electronica (la cuerda real del art-pop islandés — el theremin es su primo),
  // dub-cinematico (ez3kiel), outrun y electro-clásica (donde el cello sostiene), y
  // campanasprog, que ES un ostinato con una voz rara flotando. Las de máquina (big-beat,
  // hard-techno, digital-hardcore, ebm, indus-jungle, breaks-psicodelicos) quedan fuera: ahí no hay
  // hueco para una voz continua y sonaría a interferencia.
  const CARAS_DE_FUSION_CON_THEREMIN = /(art|dublento|sintenocturno|clasica|campanasprog|trip|andina)/;
  // CUÁNTAS CANCIONES lo invitan, por género. El 15 % general es para que sea RARO en
  // dark/cinematic/ambient; en house y techno, donde el usuario lo quiere como color
  // habitual (Detroit/Chicago), entra en la mitad de las canciones — y sigue dosificado
  // por turnos dentro de cada una (una frase de cada tres) y solo en las fases de tensión.
  const THEREMIN_GUEST_CHANCE_POR_GENERO = { house: 0.5, techno: 0.5 };
  // PREGUNTAR A LA FAMILIA, NO AL NOMBRE (2026-08-01, oído "¿el theremin suena hasta en
  // flamenco?"): el permiso era "todo vale salvo lista negra", y la lista se quedaba corta
  // con cada género acústico nuevo (flamenco/celta/orquesta/clásica no estaban). Invertido
  // a default-deny: el theremin solo es idiomático en familias electrónica/urbana o en su
  // lista de invitados (dark/ambient/cinematic…). La lista negra sigue mandando dentro de
  // esas familias (hardtechno/gabber/goa…). Knob: window.THEREMIN_PERMITIR_GENERO = "x"
  // permite un género concreto para probar.
  function thereminPermitidoEnGenero(genero) {
    const generoNormalizado = String(genero || "").toLowerCase();
    if (String(window.THEREMIN_PERMITIR_GENERO || "").toLowerCase() === generoNormalizado) return true;
    if (THEREMIN_BLACKLIST_GENRES.has(generoNormalizado)) return false;
    if (THEREMIN_GUEST_GENRES.has(generoNormalizado)) return true;
    const familia = (typeof window.getGenreFamily === "function")
      ? window.getGenreFamily(generoNormalizado) : null;
    return familia === "electronic" || familia === "urban";
  }
  window.thereminPermitidoEnGenero = thereminPermitidoEnGenero;

  function esThereminInvitadoDeCancion(state) {
    const sleepMode = typeof window.isIngravidezSleepMode === "function" && window.isIngravidezSleepMode();
    if (sleepMode) return false;
    const genero = String(state.autoComposerGenre || "").toLowerCase();
    const defaultChance = THEREMIN_GUEST_CHANCE_POR_GENERO[genero] !== undefined
      ? THEREMIN_GUEST_CHANCE_POR_GENERO[genero] : 0.15;
    const chance = Number.isFinite(Number(window.THEREMIN_GUEST_CHANCE))
      ? Math.max(0, Math.min(1, Number(window.THEREMIN_GUEST_CHANCE))) : defaultChance;
    if (chance <= 0) return false;
    if (!THEREMIN_GUEST_GENRES.has(genero) || THEREMIN_BLACKLIST_GENRES.has(genero)) return false;
    // FUSIÓN: la puerta la abre el género, pero pasa o no según la CARA de la canción.
    // Sin receta todavía (primeros compases tras el cambio) no se invita: es preferible
    // perder una invitación que colarlo en un digital-hardcore por llegar antes que el
    // reroll.
    if (genero === "fusion") {
      const receta = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
      if (!receta) return false;
      const etiquetaDeCara = (String(receta.name || "") + " " + String(receta.subgenre || "")).toLowerCase();
      if (!CARAS_DE_FUSION_CON_THEREMIN.test(etiquetaDeCara)) return false;
    }
    // BUG (oído 2026-07-10 "el theremin no suena nunca en ningún género"):
    // songVariant es el kickVariant (espacio 0-3) y NINGUNA de sus 4 semillas
    // caía bajo el 15% → imposible matemáticamente. El sorteo va ahora con el
    // CONTADOR de canción (espacio grande, cambia siempre) + variant de sal.
    const cancion = Math.abs(Number(state.autoComposerSongCounter) || 0);
    const sal = Math.abs(Number(state.autoComposerSongVariant) || 0);
    const semilla = ((cancion * 31 + sal + 13) * 2654435761) >>> 0;
    return (semilla % 1000) < chance * 1000;
  }

  // Configuraciones de onda por género para theremin
  const THEREMIN_WAVES_BY_GENRE = {
    industrial: ["square", "sawtooth"],
    techno: ["sawtooth", "triangle"],
    // house: redondo y cálido, nada de sierra — un theremin de sine sobre el groove es
    // el gesto clásico; el triángulo le da un pelo de filo sin arañar.
    house: ["sine", "triangle"],
    // fusion: solo entra en sus caras cantables (art/dublento/outrun/clásica/campanasprog), donde
    // hace de voz sobre la máquina. Sine y triángulo por lo mismo que en house: sierra
    // ahí sería un sintetizador más, y lo que se busca es que parezca alguien cantando.
    fusion: ["sine", "triangle"],
    goa: ["triangle", "sine", "sawtooth"],
    ambient: ["sine", "triangle"],
    dark: ["square", "triangle"],
    mixed: ["sine", "triangle", "sawtooth", "square"],
  };

  // ============================================
  // HELPERS
  // ============================================

  function setInput(id, value, eventType = "input") {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = String(value);
    el.dispatchEvent(new Event(eventType, { bubbles: true }));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Toca una FRASE melódica articulada del theremin a lo largo del bar actual,
  // en lugar de un único pitch sostenido. El theremin es un oscilador continuo;
  // si solo recibe una posición por bar suena a drone/pitido constante. Aquí
  // programamos varias notas en escala con envolvente (attack/decay) y un breve
  // silencio entre ellas para que se perciba una línea tocada, no un tono fijo.
  function autoPlayThereminPhrase(intensity) {
    const ts = window.thereminState;
    const audioCtx = window.audioCtx;
    if (!ts || !ts.active || !ts.oscillator || !ts.gainNode || !audioCtx) return;

    // POR TURNOS, NO EN TODOS LOS COMPASES (2026-07-29, oído: "el theremin abusa un montón
    // en los géneros en que participa"). Se llamaba en CADA compás mientras el género lo
    // permitiera, y un timbre tan reconocible sonando sin parar deja de ser un color y pasa
    // a ser la voz principal. Un theremin es un adorno: aparece, dice algo y se va.
    // La ventana es de FRASE (4 compases) y no de compás, por lo mismo que el gobernador de
    // densidad: entrar y salir cada compás se oye como parpadeo, no como una intervención.
    // Knobs: THEREMIN_FRASES_DE_CADA (def 2; 1 = siempre).
    const pasosPorCompas = Number(window.STEPS) || 16;
      const compasActual = Math.floor((Number(window.state && window.state.playbackStepCounter) || 0) / pasosPorCompas);
      const fraseActual = Math.floor(compasActual / 4);
      // 3 → 2 (2026-08-23, el usuario): una frase de cada dos. Con el tocador de frases de
      // pregunta/respuesta, una de cada tres dejaba huecos de 8 compases entre intervenciones
      // y el theremin no llegaba a hilar un discurso.
      const unaDeCada = Math.max(1, Number(window.THEREMIN_FRASES_DE_CADA) || 2);
      if (fraseActual % unaDeCada !== 0) {
        ts.gainNode.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
        return;
      }

    // Respetar el gating de clip del arrangement (igual que updateThereminFromPosition).
    if (window.state && window.state.autoComposerEnabled
        && typeof window.canExpressiveInstrumentPlay === "function"
        && !window.canExpressiveInstrumentPlay("theremin")) {
      ts.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      return;
    }

    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const midiToFreq = window.midiToFrequency || ((m) => 440 * Math.pow(2, (m - 69) / 12));
    const bpm = Number(window.state && (window.state.bpm || window.state.tempo)) || 120;
    const barDur = (60 / bpm) * 4;
    const t0 = audioCtx.currentTime;

    // 3..7 notas por bar segun intensidad → frase con movimiento, no un drone.
    const noteCount = 3 + Math.round(clampFn(intensity, 0, 1) * 4);
    const noteDur = barDur / noteCount;

    const baseMidi = Number(ts.baseMidi) || 57;
    const rangeSemis = (Number(ts.rangeOctaves) || 2) * 12;
    const sleepMode = typeof window.isIngravidezSleepMode === "function" && window.isIngravidezSleepMode();
    // GOBIERNO DEL FADER (2026-08-01, cazado con medirSalidas en la sesión del usuario:
    // theremin "¡BUG! apagada y suena" a −29,8 dB con el fader a 0,0001). El cableado del
    // setter (AUX_SIGUE_FADER) escala la ganancia SOLO al mover el fader — y esta
    // envolvente re-programa la ganancia PLENA cada compás, pisándolo. El volumen del
    // canal (y su mute) multiplican AQUÍ, como el trackVolume de cualquier voz: con el
    // force-off (0,0001) la capa queda muda de verdad, y al subir el fader vuelve.
    const canalTheremin = window.state?.channels?.theremin;
    const faderTheremin = canalTheremin && canalTheremin.muted ? 0 : Number(canalTheremin?.volume);
    const gobiernoFader = Number.isFinite(faderTheremin) ? Math.max(0, Math.min(1, faderTheremin)) : 1;
    const peakVol = (sleepMode
      ? clampFn(0.035 + intensity * 0.055, 0.025, 0.11)
      : clampFn(0.12 + intensity * 0.3, 0.05, 0.5)) * (Number(ts.outputLevel) || 1) * gobiernoFader;

    ts.oscillator.frequency.cancelScheduledValues(t0);
    ts.gainNode.gain.cancelScheduledValues(t0);

    // Caminar melódicamente desde la última nota (continuidad entre bars).
    let midi = (typeof ts._autoMidi === "number")
      ? ts._autoMidi
      : baseMidi + Math.round(rangeSemis * 0.4);

    for (let i = 0; i < noteCount; i++) {
      const tn = t0 + i * noteDur;
      // Contorno melódico: pasos pequeños con salto ocasional.
      const leap = (tiradaDelCompas() < 0.2) ? (tiradaDelCompas() < 0.5 ? -5 : 5) : 0;
      const step = Math.round((tiradaDelCompas() - 0.45) * 4) + leap;
      midi = clampFn(midi + step, baseMidi, baseMidi + rangeSemis);
      let noteMidi = Math.round(midi);
      // A LA ESCALA DE LA CANCIÓN (2026-07-29, oído: "no se adapta a las melodías que están
      // sonando"). Se cuantizaba a `ts.scale`, que es la escala del PROPIO theremin —la que
      // el usuario elige en su panel para tocarlo a mano— y no tenía nada que ver con la
      // tonalidad de lo que sonaba alrededor. Conduciéndolo el AutoDJ, la referencia debe
      // ser la canción: misma escala y misma tónica que las demás voces. Si no se conoce,
      // se cae a la escala propia como antes.
      const intervalosCancion = (typeof window.getAutoComposerScaleIntervals === "function")
        ? window.getAutoComposerScaleIntervals(null) : null;
      const estadoCancion = window.state || {};
      const tonicaCancion = Number(estadoCancion.autoComposerPhraseRoot)
        + (Number(estadoCancion.autoComposerKeyShift) || 0);
      if (Array.isArray(intervalosCancion) && intervalosCancion.length
          && Number.isFinite(tonicaCancion) && typeof window.quantizeToGenreScale === "function") {
        try { noteMidi = window.quantizeToGenreScale(noteMidi, tonicaCancion, intervalosCancion); }
        catch (_e) { window.RedDeFallos?.avisar(_e, "si falla, se queda la nota cruda"); }
      } else if (ts.quantize && typeof window.quantizeToScaleTheremin === "function") {
        noteMidi = window.quantizeToScaleTheremin(noteMidi, ts.scale);
      }
      const freq = clampFn(midiToFreq(noteMidi), 20, 6000);

      // Glide corto al inicio de la nota (legato), luego sostiene su pitch.
      ts.oscillator.frequency.setTargetAtTime(freq, tn, Math.min(0.04, noteDur * 0.2));

      // Envolvente por nota: attack rápido, decay y casi-silencio antes de la
      // siguiente, de modo que se oigan NOTAS y no un tono continuo.
      const attack = Math.min(0.05, noteDur * 0.18);
      ts.gainNode.gain.setValueAtTime(Math.max(0.0001, peakVol * 0.06), tn);
      ts.gainNode.gain.linearRampToValueAtTime(peakVol, tn + attack);
      ts.gainNode.gain.setTargetAtTime(peakVol * 0.08, tn + attack + 0.01, (noteDur * 0.55) * 0.4);

      midi = noteMidi;
    }
    // Cerrar el bar en silencio para no encadenar drone hasta el próximo tick.
    ts.gainNode.gain.setTargetAtTime(0.0001, t0 + barDur - noteDur * 0.1, 0.05);
    ts._autoMidi = midi;
    if (ts.filterNode) {
      const cutoff = sleepMode
        ? 520 + clampFn(intensity, 0, 1) * 360
        : 1200 + clampFn(intensity, 0, 1) * 2600;
      ts.filterNode.frequency.setTargetAtTime(cutoff, t0, 0.05);
    }
  }

  // ============================================
  // APPLY AUTO COMPOSER EXPRESSIVE LAYERS
  // Activa y configura capas expresivas según intensidad
  // ============================================

  function applyAutoComposerExpressiveLayers(profile, intensity) {
    const state = window.state || {};
    const thereminState = window.thereminState || {};
    const sawBladeState = window.sawBladeState || {};
    const audioCtx = window.audioCtx;
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    let actions = 0;

    // Solo activar theremin si el género lo permite
    const sleepMode = typeof window.isIngravidezSleepMode === "function" && window.isIngravidezSleepMode();
    const thereminAllowedForGenre = !sleepMode && thereminPermitidoEnGenero(state.autoComposerGenre);

    // THEREMIN: solo manual. El Auto DJ NO lo arranca por su cuenta — su tono
    // continuo tapaba la mezcla. Queda como instrumento manual (webcam/ratón).
    // Únicamente si el usuario lo pone explícitamente en modo "autoDj" se conduce,
    // y entonces con frases melódicas articuladas (no un drone fijo).
    const conduccionManual = state.autoComposerThereminEnabled
        && thereminState.active && thereminState.controlMode === "autoDj";
    // EN RADIO, NO (mismo motivo que el tick de run-bar): theremin/sawblade son nodos
    // VIVOS de audioCtx — conducirlos durante el render de radio los pone en directo
    // encima del stream pre-renderizado, y sobreviven al paro (re-programador).
    const radioPreRenderActiva = window.__RADIO_RENDER_OFFLINE === true;
    if (!radioPreRenderActiva && (conduccionManual || state.__thereminInvitadoActivo) && thereminAllowedForGenre) {
        const wavePool = THEREMIN_WAVES_BY_GENRE[state.autoComposerGenre] || THEREMIN_WAVES_BY_GENRE.mixed;
        const pickRandom = window.pickRandomEntry || ((arr, def) => arr[Math.floor(tiradaDelCompas() * arr.length)] || def);

        // INGRAVIDEZ: el theremin NO debe protagonizar ni asustar. Sin él la paleta
        // (mixed) podía elegir sawtooth/square a output 0.72 = áspero y fuerte, rompía
        // el viaje. Aquí: sine puro, vibrato lento, output MUY bajo → un hilo etéreo
        // lejano, no un lead. (Solo suena si el usuario tiene Auto Theremin activo.)
        const flotante = state.autoComposerGenre === "ingravidez";
        const sleepMode = typeof window.isIngravidezSleepMode === "function" && window.isIngravidezSleepMode();
        setInput("thereminWave", flotante ? "sine" : pickRandom(wavePool, "sine"), "change");
        setInput("thereminVibratoRate", clampFn((sleepMode ? 0.65 : (flotante ? 1.3 : 2.2)) + intensity * (sleepMode ? 1.1 : (flotante ? 2.4 : 7.4)) + (tiradaDelCompas() - 0.5) * 0.8, 0, 12));
        setInput("thereminVibratoDepth", Math.round(clampFn((sleepMode ? 3 : (flotante ? 6 : 10)) + intensity * (sleepMode ? 7 : (flotante ? 14 : 42)) + tiradaDelCompas() * 5, 0, 80)));
        setInput("thereminOutput", sleepMode
          ? clampFn(0.025 + intensity * 0.045, 0.018, 0.085)
          : flotante
          ? clampFn(0.05 + intensity * 0.10, 0.04, 0.20)
          : clampFn(0.14 + intensity * 0.32, 0.06, 0.72));

        // Frase melódica articulada en vez de un pitch único sostenido (drone).
        safeCall(autoPlayThereminPhrase, intensity);
        actions += 1;
    }

    // SAWBLADE: igual que el theremin, solo manual. El Auto DJ no lo arranca
    // (era otro drone continuo que ensuciaba la mezcla). Solo se conduce si el
    // usuario lo activa y lo pone explícitamente en modo "autoDj".
    if (!radioPreRenderActiva && state.autoComposerSawbladeEnabled && sawBladeState.active
        && sawBladeState.controlMode === "autoDj") {
        const isAmbient = state.autoComposerGenre === "ambient";
        const isTechno = state.autoComposerGenre === "techno";
        const mode = isAmbient ? "bow" : (isTechno && tiradaDelCompas() < 0.45 ? "mallet" : "bow");

        setInput("sawbladeMode", mode, "change");
        setInput("sawbladeBrightness", clampFn(0.32 + intensity * 0.42 + (tiradaDelCompas() - 0.5) * 0.08, 0, 1));
        setInput("sawbladeMetal", clampFn(0.72 + intensity * 0.56 + (tiradaDelCompas() - 0.5) * 0.12, 0.2, 1.8));
        setInput("sawbladeVibratoRate", clampFn(2.1 + intensity * 5.6 + (tiradaDelCompas() - 0.5), 0, 10));
        setInput("sawbladeVibratoDepth", Math.round(clampFn(8 + intensity * 28 + tiradaDelCompas() * 10, 0, 70)));
        setInput("sawbladeOutput", clampFn(0.12 + intensity * 0.28, 0.06, 0.68));

        safeCall(window.updateSawBladeFromPosition,
          clampFn(0.2 + tiradaDelCompas() * 0.62, 0, 1),
          clampFn(0.26 + tiradaDelCompas() * 0.6, 0, 1),
          sawBladeState.mode === "mallet"
        );
        actions += 1;
    }

    return actions;
  }

  // ============================================
  // RELEASE AUTO COMPOSER EXPRESSIVE LAYERS
  // Libera las capas expresivas activas
  // ============================================

  function releaseAutoComposerExpressiveLayers() {
    const state = window.state || {};
    const thereminState = window.thereminState || {};
    const sawBladeState = window.sawBladeState || {};
    const audioCtx = window.audioCtx;

    if (state.autoComposerThereminOwned && thereminState.active) {
      if (thereminState.gainNode && audioCtx) {
        thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
      }
      const thereminBtn = document.getElementById("thereminToggle");
      if (thereminBtn && thereminState.active) thereminBtn.click();

      // Resetear controlMode al desactivar
      if (typeof window.ThereminSubsystem !== "undefined" && window.ThereminSubsystem.setControlMode) {
        window.ThereminSubsystem.setControlMode("manual");
      }
      thereminState.controlMode = "manual";
    }

    if (state.autoComposerSawbladeOwned && sawBladeState.active) {
      if (sawBladeState.outputGain && audioCtx) {
        sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.06);
      }
      if (sawBladeState.exciterGain && audioCtx) {
        sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.06);
      }
      const sawBtn = document.getElementById("sawbladeToggle");
      if (sawBtn && sawBladeState.active) sawBtn.click();
    }

    state.autoComposerThereminBarsLeft = 0;
    state.autoComposerSawbladeBarsLeft = 0;
    state.autoComposerThereminOwned = false;
    state.autoComposerSawbladeOwned = false;
  }

  // ============================================
  // RUN AUTO COMPOSER EXPRESSIVE LIFECYCLES
  // Actualiza contadores y ciclos de vida de capas expresivas
  // ============================================

  // THEREMIN INVITADO, separado del resto del ciclo (2026-08-23, "el theremín no frasea en
  // móvil"): en el teléfono run-bar salta el ciclo expresivo ENTERO para no rotar bancos en
  // vivo (lo caro), y con él se iba la entrada del theremín, que es un oscilador (lo barato).
  // run-bar lo llama aparte en móvil; en escritorio sigue dentro del ciclo.
  function runThereminInvitadoLifecycle() {
    const state = window.state || {};
    const thereminState = window.thereminState || {};
    // THEREMIN INVITADO: entra/sale con la canción (sorteo determinista arriba).
    // Al entrar hay que desmutear el canal que el AutoDJ silencia por defecto
    // (sync-genre-instruments) y ponerlo a un nivel de INVITADO, no de solista.
    // EN RADIO, NUNCA (2026-08-23, "el theremín no frasea en móvil" — oído en modo radio): la
    // radio renderiza offline y este invitado arranca el oscilador VIVO de window.audioCtx,
    // mientras el tick que lo hace frasear (run-bar → autoDjThereminTick) está vetado en
    // radio desde el bug "paro la radio y sigue sonando". Quedaba un oscilador encendido sin
    // intérprete: un tono fijo encima del stream. El theremín no puede ir en la radio hasta
    // que tenga una voz renderizable offline.
    const renderDeRadio = window.__RADIO_RENDER_OFFLINE === true
      || (typeof window.radioActiva === "function" && window.radioActiva() === true);
    // ZUMBIDO SIN MODULACIÓN (oído 2026-09-03, house: "se cuela el theremin sin
    // modulación, solo un zumbido"): el invitado arrancaba el oscilador del SUBSISTEMA
    // (startPlaying) pero escribía el modo en window.thereminState, que es el objeto
    // LEGACY — el subsistema seguía en "manual". Con el botón del theremin apagado, su
    // tick no modula y solo paraba si el modo era "autoDj" → oscilador encendido a una
    // frecuencia fija sin intérprete. Dos cierres: el invitado respeta el botón, y fija
    // el modo en el subsistema (el único que el tick mira), además del legacy.
    const invitadoTheremin = !renderDeRadio && state.autoComposerEnabled && state.playing
      && state.autoComposerThereminEnabled !== false
      && esThereminInvitadoDeCancion(state);
    if (invitadoTheremin && !state.__thereminInvitadoActivo) {
      state.__thereminInvitadoActivo = true;
      thereminState.controlMode = "autoDj";
      thereminState.active = true;
      safeCall(window.ThereminSubsystem && window.ThereminSubsystem.setControlMode, "autoDj");
      safeCall(window.ThereminSubsystem && window.ThereminSubsystem.startPlaying);
      if (state.channels && state.channels.theremin) state.channels.theremin.muted = false;
      safeCall(window.setChannelMute, "theremin", false);
      const sleepMode = typeof window.isIngravidezSleepMode === "function" && window.isIngravidezSleepMode();
      // Fader del canal a juego con el nivel del género: en house/techno 0,6 (a oído del
      // usuario, 2026-08-23); en el resto el 0,34 de invitado discreto de siempre.
      const presenteInvitado = (window.THEREMIN_PRESENTE_POR_GENERO || {})[String(state.autoComposerGenre || "").toLowerCase()];
      safeCall(window.setChannelVolume, "theremin", sleepMode ? 0.16 : (presenteInvitado ? presenteInvitado.fader : 0.34));
    } else if (!invitadoTheremin && state.__thereminInvitadoActivo) {
      state.__thereminInvitadoActivo = false;
      safeCall(window.ThereminSubsystem && window.ThereminSubsystem.stopPlaying);
      thereminState.controlMode = "manual";
      thereminState.active = false;
      safeCall(window.setChannelMute, "theremin", true);
      safeCall(window.setChannelVolume, "theremin", 0.0001);
    }
  }

  function runAutoComposerExpressiveLifecycles() {
    const state = window.state || {};
    const thereminState = window.thereminState || {};
    const sawBladeState = window.sawBladeState || {};
    const audioCtx = window.audioCtx;
    runThereminInvitadoLifecycle();

    // Actualizar contadores de tiempo
    state.autoComposerBarsSinceStyleChange = Math.min(4096, (Number(state.autoComposerBarsSinceStyleChange) || 0) + 1);
    state.autoComposerBarsSinceInstrumentChange = Math.min(4096, (Number(state.autoComposerBarsSinceInstrumentChange) || 0) + 1);
    state.autoComposerBarsSinceRootChange = Math.min(4096, (Number(state.autoComposerBarsSinceRootChange) || 0) + 1);
    // El salto de tónica decidido al cerrar la frase anterior entra aquí, al abrir el compás (variation-system.js).
    window._autoDjVariationSystem?.aplicarTonicaAplazada?.();

    // Decrementar contadores de duración
    if (state.autoComposerPhraseBarsLeft > 0) state.autoComposerPhraseBarsLeft -= 1;
    if (state.autoComposerHookBarsLeft > 0) state.autoComposerHookBarsLeft -= 1;

    if (state.autoComposerVocalLayerBarsLeft > 0) {
      state.autoComposerVocalLayerBarsLeft -= 1;
      if (state.autoComposerVocalLayerBarsLeft <= 0) state.autoComposerVocalLayerMode = "hum";
    }

    if (state.autoComposerDrumFillAccentBarsLeft > 0) {
      state.autoComposerDrumFillAccentBarsLeft -= 1;
      if (state.autoComposerDrumFillAccentBarsLeft <= 0) {
        safeCall(window.resetAutoComposerDrumFillAccent);
      }
    }

    if (state.autoComposerStyleCooldownBars > 0) state.autoComposerStyleCooldownBars -= 1;

    // Gestionar ciclo de vida del Theremin
    if (state.autoComposerThereminBarsLeft > 0) {
      state.autoComposerThereminBarsLeft -= 1;
      if (state.autoComposerThereminBarsLeft <= 0 && state.autoComposerThereminOwned && thereminState.active) {
        if (thereminState.gainNode && audioCtx) {
          thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
        }
        document.getElementById("thereminToggle")?.click();
        state.autoComposerThereminOwned = false;
      }
    }

    // Gestionar ciclo de vida del Sawblade
    if (state.autoComposerSawbladeBarsLeft > 0) {
      state.autoComposerSawbladeBarsLeft -= 1;
      if (state.autoComposerSawbladeBarsLeft <= 0 && state.autoComposerSawbladeOwned && sawBladeState.active) {
        if (sawBladeState.outputGain && audioCtx) {
          sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.06);
        }
        if (sawBladeState.exciterGain && audioCtx) {
          sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.06);
        }
        document.getElementById("sawbladeToggle")?.click();
        state.autoComposerSawbladeOwned = false;
      }
    }
  }

  // ============================================
  // CHECK EXPRESSIVE LAYER STATUS
  // Devuelve el estado de las capas expresivas
  // ============================================

  function getExpressiveLayerStatus() {
    const state = window.state || {};
    const thereminState = window.thereminState || {};
    const sawBladeState = window.sawBladeState || {};

    return {
      theremin: {
        enabled: Boolean(state.autoComposerThereminEnabled),
        active: Boolean(thereminState.active),
        owned: Boolean(state.autoComposerThereminOwned),
        barsLeft: Number(state.autoComposerThereminBarsLeft) || 0,
        controlMode: thereminState.controlMode || "manual",
      },
      sawblade: {
        enabled: Boolean(state.autoComposerSawbladeEnabled),
        active: Boolean(sawBladeState.active),
        owned: Boolean(state.autoComposerSawbladeOwned),
        barsLeft: Number(state.autoComposerSawbladeBarsLeft) || 0,
        mode: sawBladeState.mode || "bow",
      },
    };
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ExpressiveLayersModule = {
    applyAutoComposerExpressiveLayers,
    releaseAutoComposerExpressiveLayers,
    runAutoComposerExpressiveLifecycles,
    getExpressiveLayerStatus,
    THEREMIN_BLACKLIST_GENRES,
    THEREMIN_WAVES_BY_GENRE,
  };

  // Export interno
  window._autoDjExpressiveLayers = ExpressiveLayersModule;

  // Exports publicos
  window.applyAutoComposerExpressiveLayers = applyAutoComposerExpressiveLayers;
  window.releaseAutoComposerExpressiveLayers = releaseAutoComposerExpressiveLayers;
  window.runAutoComposerExpressiveLifecycles = runAutoComposerExpressiveLifecycles;
  window.runThereminInvitadoLifecycle = runThereminInvitadoLifecycle;
  window.getExpressiveLayerStatus = getExpressiveLayerStatus;

  console.log('[AutoDjExpressiveLayers] Modulo cargado');

})();
