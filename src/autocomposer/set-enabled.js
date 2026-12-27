/**
 * AUTO-MIGRATED: setAutoComposerEnabled (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('set-enabled') : Math.random());

  // El AutoDJ MANDA: cuando está activo controla toda la armonía, así que el panel
  // "Motor Armónico" y el modo de acorde manual se bloquean visualmente para que el
  // usuario no los toque y desalinee el sonido. Se liberan al desactivar el AutoDJ.
  function applyAutoDjHarmonyPanelLock(locked) {
    const isLocked = Boolean(locked);
    const harmonyPanel = document.querySelector('.harmony-panel[data-panel="harmony"]')
      || document.querySelector('.harmony-panel');
    if (harmonyPanel) harmonyPanel.classList.toggle('autodj-locked', isLocked);
    const chordModeLabel = document.getElementById('chordMode')?.closest('label');
    if (chordModeLabel) chordModeLabel.classList.toggle('autodj-locked', isLocked);
  }
  window.applyAutoDjHarmonyPanelLock = applyAutoDjHarmonyPanelLock;

  // LA PRIMERA VENTANA, COMPUESTA ANTES DE ARRANCAR (2026-08-30).
  // Medido con una sonda del arranque en pop: el primer disparo llega a los 770 ms y es un
  // kick; durante los CINCO primeros segundos solo suenan percusión y bajo, y la primera
  // voz melódica (el pad) no entra hasta el segundo 5,5. No es que el motor esté mudo —la
  // base suena— es que la canción no arranca: el AutoDJ siembra los clips y los rellena de
  // notas por el pase de mantenimiento, que corre CADA DOS COMPASES una vez el transporte
  // ya va. Así que los primeros compases suenan a prueba de sonido, no a tema.
  //
  // Aquí se compone esa primera ventana ANTES de llamar a start(). El momento es el único
  // seguro que hay: el AutoDJ ya está activo y el transporte todavía NO corre, así que si
  // generar cuesta unos milisegundos no puede cortar ningún audio — que es justo el riesgo
  // que obligó a poner el warmup y por el que esto no se hace en caliente.
  // Nunca puede impedir el arranque: si algo falla, se sigue como siempre.
  function sembrarLaPrimeraVentana() {
    try {
      const compases = Math.max(8, Number(window.state?.autoComposerBars) || 8);
      if (typeof window.ensureAutoDjArrangementSeed === 'function') {
        window.ensureAutoDjArrangementSeed({ bars: compases });
      }
      // …y con los clips ya sembrados, rellenarlos de notas: sin esto existen pero están
      // vacíos, que es exactamente el silencio melódico que se venía oyendo.
      if (typeof window.refreshAutoDjMelodicClipsUnified === 'function') {
        window.refreshAutoDjMelodicClipsUnified();
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "el arranque nunca depende de esto"); }
  }

  // LOS PRIMEROS COMPASES SON DE LA CANCIÓN QUE SUENA (2026-11-02, oído: bluegrass «súper raro»). Aplicar el género ya
  // sortea una canción y escribe sus clips; el sorteo del arranque crea OTRA, con otra tónica y otra tonada, y aquellos
  // clips seguían sonando. Medido: 16 compases con violín, bajo y guitarra en Sol y banjo y pad en La. Reconciliar no
  // los ve (son de otra canción) ni bastaría: transpuestos, la tonada vieja iría sobre los acordes de la nueva.
  function reescribirLoDeLaCancionAnterior(cancionAnterior) {
    if (typeof window.refreshAutoDjManagedClipMidi !== "function" || !Array.isArray(window.arrangementState?.clips)) return;
    if ((Number(state.autoComposerSongCounter) || 0) === cancionAnterior) return;
    for (const clip of window.arrangementState.clips) {
      if (!clip || Number(clip.__genSong) !== cancionAnterior || !window.esClipReescribiblePorElMotor?.(clip)) continue;
      clip.__genRoot = undefined;
      clip.__genGenre = undefined;
      clip.__genSong = undefined;
      clip.__lastRegenBar = undefined;
      try {
        window.refreshAutoDjManagedClipMidi(clip);
      } catch (error) {
        window.RedDeFallos?.avisar(error, "arranque: reescribir lo de la canción anterior");
      }
    }
  }

  function setAutoComposerEnabled(enabled) {
    const nextEnabled = Boolean(enabled);
    const wasEnabled = Boolean(state.autoComposerEnabled);
    // Reflejar el bloqueo del panel SIEMPRE (antes del early-return), para que se
    // aplique aunque el AutoDJ ya estuviera activo al (re)generar. Es idempotente.
    applyAutoDjHarmonyPanelLock(nextEnabled);
    if (nextEnabled === wasEnabled) return;
    state.autoComposerEnabled = nextEnabled;
  
    // IMPORTANTE: Resetear flag de patrones limpiados al activar AutoDJ
    // para permitir que genere nuevos patrones
    if (nextEnabled) {
      patternsExplicitlyCleared = false;
      console.log(`[Auto DJ] Flag patternsExplicitlyCleared reseteado`);
      // FIX movil: lock de genero para evitar transiciones automaticas rapidas
      // (rock→ska→house en segundos bloquean el main thread con precargas de
      // samples → activeDrums queda en 0 y no suena percusion). Desktop sin lock.
      if (IS_MOBILE_DEVICE) {
        state.autoComposerGenreManualLock = true;
        state.autoComposerLockedGenre = state.autoComposerGenre;
      }
      // Temporizador de sesión (sleep-timer): si hay duración elegida en el
      // select, armar el contador desde AHORA. run-bar lo comprueba por compás.
      if (typeof window.armAutoDjSessionTimer === "function") window.armAutoDjSessionTimer();
    }

    // FIX: limpiar band riffs al apagar AutoDJ. Sin esto, al reactivar con
    // genero distinto, los clips heredan el riff previo (desafinacion breve).
    if (!nextEnabled) {
      if (typeof window.disarmAutoDjSessionTimer === "function") window.disarmAutoDjSessionTimer();
      window.AutoDjSessionReset?.limpiarBanderasDeCompas?.(state);
      window.AutoDjSessionReset?.devolverFaderesCallados?.(state);
      state.autoComposerBandBassRiff = null;
      state.autoComposerBandLeadMelody = null;
      state.autoComposerBandChordRoot = null;
      state.autoComposerBandSection = null;
    }
  
    // Si el género es "auto", seleccionar uno aleatorio al activar
    if (nextEnabled && state.autoComposerGenre === "auto") {
      const randomGenre = resolveAutoComposerGenre("auto");
      // system sin lock: es el sorteo de arranque, la rotación sigue libre.
      window.setAutoComposerGenre(randomGenre, { mode: "system" });
      console.log(`[Auto DJ] Género auto → ${randomGenre}`);
      // Actualizar UI si existe
      const genreSelect = document.getElementById("autoComposerGenre");
      if (genreSelect) genreSelect.value = randomGenre;
    }
  
    // Reset del ciclo de canción al habilitar/deshabilitar
    window.autoComposerLastSongCycleIndex = 0;
    autoComposerGenreHistory = [];
    if (nextEnabled && AUTO_DJ_STABLE_RUNTIME) {
      // Dispositivos expresivos (theremin/sawblade): el force-off al arrancar apagaba el theremin
      // "en todos lados" cada sesión (r251, "¿por qué dejó de sonar?"). Ahora SOLO en móvil o si se
      // fuerza (AUTODJ_EXPRESSIVE_FORCE_OFF=true): en desktop sano el gate de play-time
      // (allowExpressiveDevices) ya los bloquea en runtime duro/eco, así que aquí se respetan → el
      // theremin vuelve "de vez en cuando" en los géneros que le pegan (sigue bloqueado en electrónicos
      // por _exprOffInEdm y solo en fases de tensión).
      if (IS_MOBILE_DEVICE) {
        state.autoComposerThereminEnabled = false;
        state.autoComposerSawbladeEnabled = false;
      }
      state.autoComposerBars = Math.max(8, Number(state.autoComposerBars) || 8);
      if (arrangementState?.loopEnabled) arrangementState.loopEnabled = false;
      if (IS_MOBILE_DEVICE) {
        // Movil: congelacion completa (protege de carga pesada en vivo = se queda sin sonido).
        state.autoComposerStableSoundLock = true;
        state.autoComposerUltraStableMode = true;
        state.autoComposerIntensity = Math.min(0.28, Math.max(0.18, Number(state.autoComposerIntensity) || 0.28));
        if (performanceProfile !== "eco") setPerformanceProfile("eco", { refresh: false });
      } else {
        // Desktop: descongelar la variacion aprendida por genero (rotacion de
        // estilo/instrumento/drums). La red de seguridad reactiva de scheduler.js
        // re-fuerza eco+stable si aparece lag critico, asi que no hay riesgo de
        // quedarse sin sonido permanente.
        state.autoComposerStableSoundLock = false;
        state.autoComposerUltraStableMode = false;
        state.autoComposerIntensity = Math.max(0.5, Number(state.autoComposerIntensity) || 0.5);
      }
    }
    const resetResult = window.AutoDjSessionReset?.resetSessionState?.(state, {
      warmupAllowed: AUTO_DJ_STARTUP_WARMUP_ALLOWED,
      warmupDefault: AUTO_DJ_STARTUP_WARMUP_CYCLES,
      resetDrumFillAccent: resetAutoComposerDrumFillAccent,
    }) || null;
    const configuredWarmupCycles = Number(resetResult?.configuredWarmupCycles)
      || (AUTO_DJ_STARTUP_WARMUP_ALLOWED.has(Number(state.autoComposerWarmupCycles))
        ? Number(state.autoComposerWarmupCycles)
        : AUTO_DJ_STARTUP_WARMUP_CYCLES);
    autoComposerStartupCyclesLeft = Number(resetResult?.startupCyclesLeft) || (state.autoComposerEnabled ? configuredWarmupCycles : 0);
    // LA INTRO APOTEÓSICA (intro-apoteosica.js): al dar al play, los primeros compases son
    // riser + percusión y las voces melódicas entran después, sobre un impacto. Además de
    // ser la entrada que el género merece, tapa justo los compases en los que los bancos
    // aún se están cargando y el warmup tiene la dramaturgia apagada — que es lo que se
    // oía como "la primera canción suena rara". Se ARMA aquí; la dispara run-bar cuando
    // el transporte ya está corriendo.
    if (state.autoComposerEnabled && typeof window.armarIntroApoteosica === 'function') {
      window.armarIntroApoteosica();
    }
    const runtimeReset = resetResult?.runtime || {};
    autoDjMelodicSilenceBars = Number(runtimeReset.autoDjMelodicSilenceBars) || 0;
    autoDjLastMelodicRecoveryBar = Number(runtimeReset.autoDjLastMelodicRecoveryBar);
    if (!Number.isFinite(autoDjLastMelodicRecoveryBar)) autoDjLastMelodicRecoveryBar = -1;
    autoComposerMutationCooldownCycles = Number(runtimeReset.autoComposerMutationCooldownCycles) || 0;
    autoComposerFillCooldownCycles = Number(runtimeReset.autoComposerFillCooldownCycles) || 0;
    autoComposerRandomCooldownCycles = Number(runtimeReset.autoComposerRandomCooldownCycles) || 0;
    autoComposerConsecutiveHighPressureCycles = Number(runtimeReset.autoComposerConsecutiveHighPressureCycles) || 0;
    autoComposerMobileRecoveryMode = Boolean(runtimeReset.autoComposerMobileRecoveryMode);
    autoComposerMobileTempoFreezeCycles = Number(runtimeReset.autoComposerMobileTempoFreezeCycles) || 0;
    autoComposerMobileLastHardRecoveryAt = Number(runtimeReset.autoComposerMobileLastHardRecoveryAt) || 0;
    autoComposerMobileBpmLockBars = Number(runtimeReset.autoComposerMobileBpmLockBars) || 0;
    autoComposerInstrumentGuardLastRunAt = Number(runtimeReset.autoComposerInstrumentGuardLastRunAt) || 0;
    autoComposerInstrumentGuardCooldownCycles = Number(runtimeReset.autoComposerInstrumentGuardCooldownCycles) || 0;
    autoDjSessionStressCycles = Number(runtimeReset.autoDjSessionStressCycles) || 0;
    autoDjSessionLastMaintenanceAt = Number(runtimeReset.autoDjSessionLastMaintenanceAt) || 0;
    if (!state.autoComposerEnabled) {
      releaseAutoComposerExpressiveLayers();
      // Apagar el riff sequencer residual: lo activa la carga de un género de banda
      // (riffs de guitarra/bajo) y, sin esto, quedaba enabled tras apagar el AutoDJ →
      // con el arrangement vacío y solo Play sonaban "pistas que no existen".
      if (state.riffSequencer) state.riffSequencer.enabled = false;
      if (autoComposerProgBuildTimerId) {
        TimerRegistry.clear(autoComposerProgBuildTimerId);
        autoComposerProgBuildTimerId = null;
      }
      if (autoComposerBuildIndicatorDropTimerId) {
        TimerRegistry.clear(autoComposerBuildIndicatorDropTimerId);
        autoComposerBuildIndicatorDropTimerId = null;
      }
      if (autoComposerBuildIndicatorTimerId) {
        TimerRegistry.clear(autoComposerBuildIndicatorTimerId);
        autoComposerBuildIndicatorTimerId = null;
      }
      setAutoComposerBuildIndicator("idle");
      restorePerformanceAfterAutoDj();
    } else {
      if (!state.autoComposerCleanProfilePrimed) {
        applyAutoDjCleanClubDefaults(false);
        state.autoComposerCleanProfilePrimed = true;
      }
      if (IS_MOBILE_DEVICE && state.autoComposerDebugEnabled) {
        state.autoComposerDebugEnabled = false;
      }
      applyRecommendedPerformanceForAutoDj();
      applyAutoComposerGainStaging();
      runAudioStabilityMaintenanceGuarded({ aggressive: false, force: true });
      refreshAutoComposerStatus(`warmup ${configuredWarmupCycles} ciclos`);
    }
    applyAutoDjSoftClipSettings();
    // FIX: Flag para indicar que estamos cargando samples al iniciar Auto DJ
    let autoDjStartupBankLoadPromise = null;
    if (state.autoComposerEnabled && state.autoComposerInstrumentEnabled) {
      // FIX: Crear audio graph ANTES de cargar samples para evitar return temprano
      // en loadRealInstrumentSamplerBank cuando audioCtx no existe
      if (!audioCtx && typeof createAudioGraph === "function") {
        createAudioGraph();
        if (typeof attachChannelControls === "function") attachChannelControls();
        autoDjLog(" Audio graph creado para carga de samples");
      }
      const profile = getAutoComposerGenreProfile();
      applyAutoComposerInstrumentLayer(profile, state.autoComposerIntensity);
      const genreBanks = AUTO_COMPOSER_GENRE_BANKS[state.autoComposerGenre];
      const bankList = (Array.isArray(genreBanks) ? genreBanks : (genreBanks ? [genreBanks] : []))
        .map((bankKey) => normalizeRealSamplerBankKey(bankKey));
      const firstBank = bankList.find((key) => Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, key));
      if (firstBank && state.autoComposerRealInstrumentsEnabled !== false && typeof loadInstrumentSamplerBank === "function") {
        // FIX: Guardar la promesa para esperar antes de start()
        autoDjStartupBankLoadPromise = loadInstrumentSamplerBank(firstBank, true).catch((err) => {
          console.warn("[Auto DJ] Error cargando banco de samples:", err);
        });
        console.log(`[Auto DJ] Cargando banco de samples: ${firstBank}...`);
      }
      runAutoComposerInstrumentHealthGuard(profile, { force: true, logDebug: true });
    }
    if (state.autoComposerEnabled) {
      state.autoComposerMotifMemory = {};
      state.autoComposerMotifArchive = {};
      state.autoComposerHookRepeatMemory = {};
      state.autoComposerLeadThemeRepeatMemory = {};
      state.autoComposerHookNotes = [];
      state.autoComposerHookBarsLeft = 0;
      state.autoComposerThemeRecallLastUsed = "";
      state.autoComposerLastCounterlineMode = "call";
      // Variación por canción: empezar de cero el historial e instrumento/escala
      // de sesión al (re)activar el AutoDJ.
      state.autoComposerSongVariationHistory = {};
      state.autoComposerSongScale = null;
      state.autoComposerSongMaqam = null;
      state.autoComposerSessionLeadBank = null;
      state.autoComposerSessionLeadPreset = null;
      state.autoComposerSessionLeadGenre = null;
      // FIX: limpiar clips managed zombie persistidos de sesion previa antes
      // de sembrar nuevos. Sin esto, los clips en bar 168+ bloquean la
      // reproduccion hasta que el playhead los alcanza.
      if (typeof window.cleanupAutoDjOverlappingClips === "function") {
        const zombiesRemoved = window.cleanupAutoDjOverlappingClips();
        if (zombiesRemoved > 0) console.log(`[Auto DJ] Clips zombie eliminados al arrancar: ${zombiesRemoved}`);
      }
      ensureAutoDjHandsFreeState({ seedBars: Math.max(8, Number(state.autoComposerBars) || 8), forceSeed: true });
      // Invalidar caché de clips de sintetizadores para forzar re-sincronización
      if (typeof invalidateSynthClipsCache === "function") invalidateSynthClipsCache();
      // IMPORTANTE: Aplicar el género actual para sincronizar patrones al mixer y arrangement
      // Usar smoothTransition: true para evitar distorsión al activar Auto DJ
      applyAutoComposerGenreImmediate(state.autoComposerGenre, { smoothTransition: state.playing });
      // Sembrar variación de la primera canción (escala/tónica/instrumento lead)
      // para que no arranque siempre con el mismo timbre y tonalidad por defecto.
      // LA CARA QUE PREPARÓ LA PORTADA ES LA QUE SUENA (2026-10-22, primer play de rock en 4G: el bajo sonaba con el
      // sub sintético los 32 s de la medida). Al pulsar ▶ la portada aplica el estilo —eso sortea una cara— y espera a
      // SUS bancos; este sorteo elegía OTRA, con otro bajo (bass-pick-kar esperado, bass-finger-kar sonando), que
      // empezaba a bajar con la canción ya en marcha. Se sortea igual —escala, tónica, solista y bancos de las pistas
      // recién sembradas—, pero sobre la cara de la portada. Knob: window.ARRANQUE_CONSERVA_LA_CARA = false.
      // La portada deja la marca justo antes de su clic y la retira al volver de él (el arranque es síncrono).
      const caraDeLaPortada = state.autoComposerCaraDeLaPortada;
      state.autoComposerCaraDeLaPortada = null;
      const fijarLaCaraDeLaPortada = window.ARRANQUE_CONSERVA_LA_CARA !== false && Boolean(caraDeLaPortada && caraDeLaPortada.cara)
        && caraDeLaPortada.genero === state.autoComposerGenre && !window.__forceSongRecipe;
      if (typeof window.rerollAutoComposerSongVariation === "function") {
        if (fijarLaCaraDeLaPortada) window.__forceSongRecipe = caraDeLaPortada.cara;
        const cancionDelGenero = Number(state.autoComposerSongCounter) || 0;
        try {
          window.rerollAutoComposerSongVariation(state.autoComposerGenre);
        } finally {
          if (fijarLaCaraDeLaPortada) window.__forceSongRecipe = '';
        }
        reescribirLoDeLaCancionAnterior(cancionDelGenero);
      }

      // TRANSICIÓN PROGRESIVA: Fade-in suave e introducción escalonada de tracks
      if (state.playing) {
        performAutoDjFadeIn(2500, 0.2); // 2.5 segundos de fade-in desde 20%
        performAutoDjStaggeredIntro(["kick", "hihat", "snare", "bass", "clap"], 350);
      }
  
      // FIX: Activar el modo arrangement para que se muestre la vista
      if (typeof toggleArrangementMode === "function" && !arrangementState?.enabled) {
        toggleArrangementMode(true);
      }
      // Forzar actualización del arrangement
      if (typeof updateArrangementUI === "function") updateArrangementUI();
      // FIX: Generar notas melódicas iniciales y sincronizar clips
      // Primero generar clipNotes con el hook del género, luego sincronizar clips MIDI
      setTimeout(() => {
        if (!state.autoComposerEnabled) return;
        // Generar hook inicial si clipNotes está vacío
        if (!Array.isArray(state.clipNotes) || !state.clipNotes.some(n => n && n.midi)) {
          const root = Math.max(28, Math.min(72, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
          const scale = typeof buildAutoComposerScaleSteps === "function"
            ? buildAutoComposerScaleSteps(state.autoComposerScale || "minor")
            : [0, 2, 3, 5, 7, 8, 10];
          const hook = typeof buildAutoComposerGenreHookNotes === "function"
            ? buildAutoComposerGenreHookNotes(state.autoComposerGenre || "mixed", root, scale)
            : null;
          if (Array.isArray(hook) && hook.length >= 4) {
            // Inicializar clipNotes
            if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) {
              state.clipNotes = Array.from({ length: STEPS }, () => null);
            }
            // Escribir notas en clipNotes con patrón rítmico básico
            const rhythmPattern = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
            for (let step = 0; step < STEPS; step++) {
              if (rhythmPattern[step] === 1) {
                const note = hook[step % hook.length];
                state.clipNotes[step] = {
                  midi: note,
                  duration: 0.7 + tiradaDelCompas() * 0.4,
                  velocity: 0.75 + tiradaDelCompas() * 0.2,
                };
              }
            }
            state.autoComposerHookNotes = hook;
            console.log(`[Auto DJ] Hook inicial generado: ${hook.slice(0, 4).join(", ")}...`);
          }
        }
        // Ahora rellenar los clips MIDI vacíos con el escritor unificado (fase 4:
        // el legacy syncMelodicClipsWithClipNotes fue retirado).
        if (typeof refreshAutoDjMelodicClipsUnified === "function") {
          const synced = refreshAutoDjMelodicClipsUnified();
          if (synced > 0) console.log(`[Auto DJ] Clips melódicos rellenados al inicio: ${synced}`);
        }
      }, 150);
      // Activar AutoDJSubsystem para que controle Theremin, Sawblade, etc.
      // origin:"app": el género que llega es el MAPEADO al subsistema (salsa→rock,
      // ingravidez→ambient); sin origin, setGenre lo re-aplicaba al composer y
      // PISABA state.autoComposerGenre con el vecino → "pedí salsa, sonó rock".
      if (!AUTO_DJ_STABLE_RUNTIME && typeof AutoDJSubsystem !== "undefined" && AutoDJSubsystem.start) {
        AutoDJSubsystem.start();
        AutoDJSubsystem.setGenre(mapGenreForAutoDjSubsystem(state.autoComposerGenre), { origin: "app" });
      }
    } else {
      // Desactivar AutoDJSubsystem
      if (typeof AutoDJSubsystem !== "undefined" && AutoDJSubsystem.stop) {
        AutoDJSubsystem.stop();
      }
    }
    refreshAutoComposerControls();
    // FIX: Esperar a que las samples se carguen antes de iniciar reproducción
    // para evitar el "descontrol" con melodías fallback al inicio
    if (state.autoComposerEnabled && !state.playing) {
      if (autoDjStartupBankLoadPromise) {
        autoDjLog(" Esperando carga de samples antes de iniciar...");
        autoDjStartupBankLoadPromise.then(() => {
          autoDjLog(" Samples cargadas, iniciando reproducción");
          // FIX: Forzar preset a mic-sample si el buffer está cargado
          // porque applyAutoComposerInstrumentLayer pudo haber puesto fallback
          if (instrumentSampleBuffer && state.instrumentSamplerBank !== "none") {
            state.instrumentPreset = "mic-sample";
            const instrumentSelect = document.getElementById("instrumentSelect");
            if (instrumentSelect) instrumentSelect.value = "mic-sample";
            autoDjLog(" Preset forzado a mic-sample (samples cargadas)");
          }
          if (state.autoComposerEnabled && !state.playing) { sembrarLaPrimeraVentana(); start(); }
        });
      } else {
        sembrarLaPrimeraVentana();
        start();
      }
    }
    refreshWorkspacePanelControls();
    refreshAutoDjHeaderButton();
  }

  window.setAutoComposerEnabled = setAutoComposerEnabled;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoComposerEnabled cargado');
})();
