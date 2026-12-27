/**
 * ============================================================================
 * AUTO DJ BAR RUNNER
 * Funciones auxiliares para el ciclo principal del Auto Composer
 * ============================================================================
 */

(function() {
  'use strict';

  // Referencias a funciones globales
  const safeCall = window.safeCall || ((fn, ...args) => typeof fn === "function" ? fn(...args) : undefined);

  // ============================================
  // CONSTANTES
  // ============================================

  const TONE_FLOOR_BY_GENRE = {
    trance: 0.42,
    goa: 0.44,
    techno: 0.36,
    hardtechno: 0.36,
    house: 0.34,
    synthwave: 0.38,
    reggae: 0.32,
    ska: 0.32,
    rock: 0.34,    hardrock: 0.34,
    funkrock: 0.34,
    grunge: 0.33,
    punk: 0.34,
    metal: 0.34,
    pop: 0.34,
  };

  const BEHAVIOR_PROFILES = {
    smooth: { actionMul: 0.76, mutateMul: 0.72, fillMul: 0.72, randomMul: 0.65, tempoMul: 0.72, skipBias: 1.18 },
    aggressive: { actionMul: 1.25, mutateMul: 1.2, fillMul: 1.14, randomMul: 1.22, tempoMul: 1.15, skipBias: 0.88 },
    club: { actionMul: 1, mutateMul: 1, fillMul: 1, randomMul: 1, tempoMul: 1, skipBias: 1 },
  };

  // ============================================
  // CHECK AUTODJ PRECONDITIONS
  // Verifica si el AutoDJ puede ejecutarse
  // ============================================

  function checkAutoDjPreconditions() {
    const state = window.state || {};

    if (!state.autoComposerEnabled || !state.playing) {
      return { canRun: false, reason: "disabled_or_stopped" };
    }

    if (typeof window.isPanelPopoutWindow === "function" && window.isPanelPopoutWindow()) {
      return { canRun: false, reason: "popout_window" };
    }

    return { canRun: true, reason: null };
  }

  // ============================================
  // ENSURE CLIP NOTES ARRAY
  // Asegura que clipNotes sea un array válido
  // ============================================

  function ensureClipNotesArray() {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;

    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) {
      state.clipNotes = Array.from({ length: STEPS }, () => null);
      return true;
    }
    return false;
  }

  // ============================================
  // GET BEHAVIOR PROFILE
  // Obtiene el perfil de comportamiento actual
  // ============================================

  function getBehaviorProfile(behaviorMode) {
    return BEHAVIOR_PROFILES[behaviorMode] || BEHAVIOR_PROFILES.club;
  }

  // ============================================
  // GET TONE FLOOR FOR GENRE
  // Obtiene el valor mínimo de tone para un género
  // ============================================

  function getToneFloorForGenre(genre) {
    return TONE_FLOOR_BY_GENRE[genre] ?? 0.28;
  }

  // ============================================
  // APPLY TONE FLOOR
  // Aplica el valor mínimo de tone si es necesario
  // ============================================

  function applyToneFloor(genre) {
    const state = window.state || {};
    const toneFloor = getToneFloorForGenre(genre);

    if ((Number(state.autoComposerToneAmount) || 0) < toneFloor) {
      state.autoComposerToneAmount = toneFloor;
      const toneInput = document.getElementById("autoComposerToneAmount");
      if (toneInput) toneInput.value = String(state.autoComposerToneAmount);
      return true;
    }
    return false;
  }

  // ============================================
  // CALCULATE CYCLE CONTEXT
  // Calcula el contexto del ciclo actual
  // ============================================

  function calculateCycleContext() {
    const state = window.state || {};
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    const liveSetMode = Boolean(state.autoComposerLiveSetMode);
    const ultraStableMode = Boolean(state.autoComposerUltraStableMode);
    const infiniteMelodyMode = Boolean(state.autoComposerInfiniteMelodyMode);

    // Estabilidad
    const stabilityBase = clampFn(Number(state.autoComposerStability) || 0.72, 0, 1);
    const stabilityBoosted = liveSetMode ? clampFn(stabilityBase * 1.2, 0, 1) : stabilityBase;
    const stability = ultraStableMode ? clampFn(Math.max(stabilityBoosted, 0.9), 0, 1) : stabilityBoosted;
    const volatility = 1 - stability;

    // Phrase bars
    const phraseBarsBase = Math.max(4, Number(state.autoComposerLivePhraseBars) || 8);
    const phraseBarsPre = infiniteMelodyMode ? Math.max(64, phraseBarsBase) : phraseBarsBase;

    // Song form profile
    const songFormProfile = window.AutoDjSongFormProfiles?.getSongFormProfile?.(state.autoComposerSongForm) || { phraseMul: 1 };
    const phraseBars = Math.max(4, Math.round(phraseBarsPre * songFormProfile.phraseMul));
    const phraseCycles = Math.max(1, Math.round(phraseBars / Math.max(1, Number(state.autoComposerBars) || 4)));

    // Is phrase boundary
    const isPhraseBoundary = !liveSetMode || (state.autoComposerCycleCounter % phraseCycles === 0);

    return {
      liveSetMode,
      ultraStableMode,
      infiniteMelodyMode,
      stability,
      volatility,
      phraseBars,
      phraseCycles,
      isPhraseBoundary,
      cycleCounter: state.autoComposerCycleCounter || 0,
      barCounter: state.autoComposerBarCounter || 0,
    };
  }

  // ============================================
  // GET ELAPSED BARS
  // Usa cycleCounter + barCounter para tener una cuenta monotona de barras.
  // ============================================

  function getElapsedBars() {
    const state = window.state || {};
    const barsPerCycle = Math.max(1, Number(state.autoComposerBars) || 4);
    const cycleCounter = Math.max(0, Number(state.autoComposerCycleCounter) || 0);
    const barCounter = Math.max(0, Number(state.autoComposerBarCounter) || 0);
    return cycleCounter * barsPerCycle + barCounter;
  }

  // Posición REAL del playhead en compases — el MISMO espacio que clip.startBar.
  // Es el reloj correcto para "¿qué sección/acorde toca AHORA?": getElapsedBars
  // cuenta CICLOS del composer (a mitad de velocidad bajo estrés y con origen
  // arbitrario respecto al timeline) → la sección viva divergía de la pintada
  // ("lead mudo en el estribillo audible", acordes de una sección con el índice
  // de otra). Fallback a getElapsedBars si no hay transporte.
  function getSongPositionBar() {
    const state = window.state || {};
    const steps = Number(window.STEPS) || 16;
    const stepCounter = Number(state.playbackStepCounter);
    if (Number.isFinite(stepCounter) && stepCounter >= 0) {
      return Math.floor(stepCounter / steps);
    }
    return getElapsedBars();
  }

  // ============================================
  // CALCULATE INTENSITY
  // Calcula la intensidad efectiva
  // ============================================

  function calculateIntensity() {
    const state = window.state || {};
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    const energy = safeCall(window.getAutoComposerEnergy01) || 0.5;
    const intensityRaw = Math.max(0, Math.min(1, Number(state.autoComposerIntensity) || 0));
    const intensity = clampFn(intensityRaw * (0.6 + energy * 0.7), 0, 1);

    return {
      raw: intensityRaw,
      effective: intensity,
      energy,
    };
  }

  // ============================================
  // SHOULD RUN VARIATION
  // Determina si debe ejecutarse variación
  // ============================================

  function shouldRunVariation() {
    const state = window.state || {};

    // Antes: cada 8 compases → 7 de cada 8 sin ningún cambio rítmico ("todo igual").
    // Ahora cada 4 (mínimo 2): variación de hihat/clap/kick más frecuente y audible.
    const variationBars = Math.max(2, Number(state.autoComposerVariationBars) || 4);
    const elapsedBars = getElapsedBars();

    if (elapsedBars === 0 || elapsedBars % variationBars !== 0) {
      return { should: false };
    }

    const variationRate = Math.max(0, Math.min(1, Number(state.autoComposerVariationRate) || 0.45));

    // Simplificado: ejecutar variación siempre que variationRate > 0.1
    // Las funciones de variación ya tienen sus propios checks de probabilidad internos
    if (variationRate <= 0.1) {
      return { should: false };
    }

    return {
      should: true,
      rate: variationRate,
    };
  }

  // ============================================
  // SHOULD RUN EVOLUTION
  // Determina si debe ejecutarse evolución
  // ============================================

  function shouldRunEvolution() {
    const state = window.state || {};
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    if (!state.autoComposerEvolveEnabled) {
      return { should: false };
    }

    const evolveSpeed = clampFn(Number(state.autoComposerEvolveSpeed) || 0.5, 0.1, 1);
    const evolveBars = Math.round(4 / evolveSpeed);
    const elapsedBars = getElapsedBars();

    if (elapsedBars === 0 || elapsedBars % evolveBars !== 0) {
      return { should: false };
    }

    return {
      should: true,
      speed: evolveSpeed,
    };
  }

  // ============================================
  // SHOULD REMIX GENRES (MIXED MODE)
  // Determina si debe re-mezclar géneros en modo mixed
  // ============================================

  function shouldRemixGenres() {
    const genreSelector = document.getElementById("autoComposerGenre");
    const isMixedMode = genreSelector && genreSelector.value === "mixed";

    if (!isMixedMode) {
      return { should: false };
    }

    const elapsedBars = getElapsedBars();

    // ARRANQUE (oído 2026-07-09 "cuando inicio el autodj en combinar siempre
    // suena igual"): el compás 0 estaba VETADO → el primer minuto de Combinar
    // tocaba el "género" genérico mixed (perfil constante, bajo incluido) hasta
    // la primera frontera. Si aún no hay género real elegido, remixear YA.
    if (elapsedBars === 0) {
      const generoActual = String((window.state || {}).autoComposerGenre || "").toLowerCase();
      return { should: !generoActual || generoActual === "mixed" || generoActual === "auto" };
    }

    // El par rota en la FRONTERA DE CANCIÓN (flag que planta el bloque
    // PERIODIC_REROLL de run-bar), no cada 32 compases fijos: antes las dos
    // rejillas no estaban alineadas y el par cambiaba a mitad de "canción" —
    // stream de fragmentos en escritorio. Con songBars ~96-128 cada par dura
    // ~3 min = una canción de verdad. Knob de compatibilidad/A-B:
    // window.MIXED_REMIX_BARS = 32 restaura el módulo fijo antiguo (también es
    // el fallback si PERIODIC_REROLL está apagado y no hay fronteras).
    const remixBarsOverride = Number(window.MIXED_REMIX_BARS);
    if (Number.isFinite(remixBarsOverride) && remixBarsOverride > 0) {
      return { should: elapsedBars % remixBarsOverride === 0 };
    }
    const estado = window.state || {};
    if (estado.__autoDjMixedSongBoundary !== true) return { should: false };

    // CADA CUÁNTAS CANCIONES ROTA EL PAR (2026-08-22, encargo del usuario tras preguntar
    // "¿combinar solo dura una canción?"). Por defecto 1 = el comportamiento de siempre:
    // pareja nueva en cada frontera de canción. Con window.MIXED_REMIX_SONGS = N, la MISMA
    // pareja de estilos aguanta N canciones seguidas.
    // Ojo a lo que NO cambia: el reroll de variación sigue corriendo en cada frontera (lo
    // hace run-bar justo después de esto), así que las canciones siguen siendo distintas
    // entre sí — bpm, energía, progresión, instrumentos. Lo único que se sostiene es la
    // PAREJA DE GÉNEROS, que es de lo que se quejaba el oído: no de que cambiara la canción,
    // sino de que la fusión no durase lo bastante para asentarse.
    const cadaNCanciones = Math.round(Number(window.MIXED_REMIX_SONGS));
    if (!Number.isFinite(cadaNCanciones) || cadaNCanciones <= 1) return { should: true };

    // El conteo va por COMPÁS de frontera, no por llamada: shouldRemixGenres es una consulta
    // y nada garantiza que se haga una sola vez por compás. Contar dos veces la misma
    // frontera adelantaría la rotación y el knob mentiría.
    if (estado.__autoDjMixedUltimaFronteraContada !== elapsedBars) {
      estado.__autoDjMixedUltimaFronteraContada = elapsedBars;
      estado.__autoDjMixedCancionesDelPar = (Number(estado.__autoDjMixedCancionesDelPar) || 0) + 1;
    }
    if ((Number(estado.__autoDjMixedCancionesDelPar) || 0) < cadaNCanciones) return { should: false };
    estado.__autoDjMixedCancionesDelPar = 0;
    return { should: true };
  }

  // ============================================
  // APPLY MIXED MODE REMIX
  // Aplica re-mezcla de géneros en modo mixed
  // ============================================

  // ¿Es un género BARATO de activar en runtime lite (móvil)? Electrónico =
  // synth-only (cero decode de bancos); si no, todos sus bancos ya cacheados.
  // Es el criterio que permite ROTAR el par en móvil sin el pico de carga de
  // samples que motivó el antiguo gate total (!liteMode) del remix.
  function isCheapGenreForLiteRuntime(genreKey) {
    if (typeof window.isElectronicGenre === "function" && window.isElectronicGenre(genreKey)) return true;
    // Clave virtual (ver claveGeneroVirtual): sueño tiene bancos propios —harp, cello,
    // violin— y llegaba aquí como 'ingravidez', así que nunca se usaban.
    const bancosTabla = window.AUTO_COMPOSER_GENRE_BANKS || {};
    const claveBancos = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(bancosTabla, genreKey) : genreKey;
    const genreBanks = bancosTabla[claveBancos] || [];
    return genreBanks.length > 0 && typeof window.isBankCached === "function"
      && genreBanks.every(bankKey => window.isBankCached(bankKey));
  }

  // LOS TIMBRES DEL PRIMARIO NUEVO, YA (2026-11-03, «brusquedades»): en 'system' el setter no los aplica
  // y llegaban al cerrar el ciclo por el guardián de run-bar, hasta 8 compases después: la canción nueva
  // sonaba con los instrumentos de la anterior y a media frase cambiaba todo de golpe. Aquí, en la
  // frontera, con el respiro corto de empalme. Sin sortear canción: run-bar la sortea justo después,
  // enlazando la tonalidad.
  function aplicarElPrimarioNuevoEnLaFrontera(primarioSaliente, primarioNuevo) {
    if (primarioNuevo === primarioSaliente) return;
    // Sin respiro en el arranque de Combinar (el saliente es el pseudo-género «mixed»): sería un bajón en el primer segundo.
    const habiaUnGeneroDeVerdad = primarioSaliente && primarioSaliente !== "mixed" && primarioSaliente !== "auto";
    if (habiaUnGeneroDeVerdad && window.Transitions && typeof window.Transitions.initiateGenreTransition === "function") {
      try { window.Transitions.initiateGenreTransition(primarioSaliente, primarioNuevo, { enFronteraDeCancion: true }); }
      catch (e) { window.RedDeFallos?.avisar(e, 'Combinar: respiro del empalme'); }
    }
    if (typeof window.applyAutoComposerGenreImmediate === "function") {
      try { window.applyAutoComposerGenreImmediate(primarioNuevo, { smoothTransition: true, skipSongReroll: true }); }
      catch (e) { window.RedDeFallos?.avisar(e, 'Combinar: timbres del primario nuevo'); }
    }
    safeCall(window.applyAutoComposerGenreInstrumentHint, primarioNuevo);
  }

  function applyMixedModeRemix(options = {}) {
    const state = window.state || {};
    const AUTO_COMPOSER_ALL_GENRES = window.AUTO_COMPOSER_ALL_GENRES || [];
    const liteRuntime = options.liteMode === true;

    // No remixear con una transición de género EN CURSO: mutar el género a mitad
    // deja el estado y el audio desincronizados (mismo cuadro que la rotación
    // pospuesta en transition-to-new-genre.js). Se reintenta al siguiente múltiplo.
    if (window.GenreTransition && typeof window.GenreTransition.isInProgress === "function"
        && window.GenreTransition.isInProgress()) {
      return false;
    }

    let availableGenres = AUTO_COMPOSER_ALL_GENRES.filter(g => g !== "mixed" && g !== "auto");
    // Modo honesto (móvil gama baja): fuera los géneros que esa dieta deja rotos.
    if (typeof window.filterGenresForHonestMode === "function") {
      availableGenres = window.filterGenresForHonestMode(availableGenres);
    }
    // Runtime lite: rotar solo entre géneros baratos (la ROTACIÓN del par es
    // gratis; lo caro era la carga de samples del género entrante). Si el filtro
    // deja poco donde elegir, mejor par congelado (statu quo) que pico de carga.
    if (liteRuntime) {
      const cheapGenres = availableGenres.filter(isCheapGenreForLiteRuntime);
      if (cheapGenres.length < 2) return false;
      availableGenres = cheapGenres;
    }
    if (availableGenres.length < 2) return false;

    // El timón inclina la baraja (orgánico) y el umbral del par (sorpresa); en el centro, ni la toca.
    const barajados = window.Barajar.mezclar(availableGenres);
    const shuffled = window.Timon && typeof window.Timon.ordenarParaCombinar === "function"
      ? window.Timon.ordenarParaCombinar(barajados) : barajados;
    // EL RELEVO (2026-09-09, deriva de género): si el tema acabó decantado en el secundario, ese
    // es el que manda ahora — el viaje sigue en vez de rebobinar, como cuando un DJ deja que el
    // tema al que ha llegado tome el mando. Es una SUGERENCIA: si el género propuesto no está
    // disponible en esta rotación (lite, modo honesto), se cae al sorteo de siempre.
    const relevo = (window.DerivaDeGenero && typeof window.DerivaDeGenero.relevoPropuesto === 'function')
      ? window.DerivaDeGenero.relevoPropuesto() : null;
    const newPrimary = (relevo && availableGenres.includes(relevo))
      ? relevo : (shuffled[0] || state.autoComposerGenre);
    // FILTRO DE COMPATIBILIDAD: el secundario debe ser compatible con el primario (tempo/mundo
    // cercanos) → el AutoDJ deja de auto-proponer pares que chocan/saturan (blues×hardtechno).
    // shuffled ya está barajado → el primer compatible es una elección aleatoria entre los válidos.
    // Si NINGUNO pasa el umbral, este ciclo va con un solo género (mejor que un choque). Opt-out:
    // window.AUTODJ_BLEND_COMPAT = false; umbral: window.AUTODJ_BLEND_COMPAT_MIN (def 0.4).
    let newSecondary;
    if (typeof window.getGenreBlendCompatibility === "function") {
      const umbralDeCompat = Number.isFinite(Number(window.AUTODJ_BLEND_COMPAT_MIN))
        ? Number(window.AUTODJ_BLEND_COMPAT_MIN) : 0.4;
      const minCompat = window.Timon && typeof window.Timon.compatibilidadParaCombinar === "function"
        ? window.Timon.compatibilidadParaCombinar(umbralDeCompat) : umbralDeCompat;
      newSecondary = shuffled.slice(1).find(g => g !== newPrimary
        && window.getGenreBlendCompatibility(newPrimary, g) >= minCompat) || "none";
    } else {
      newSecondary = shuffled[1] || state.autoComposerSecondaryGenre;
    }
    // Hasta el centro (12-27; antes 0,25-0,75): por encima, la canción nacía con la base del secundario y las pistas del
    // primario, y la deriva le devolvía la base a mitad de canción. Al otro lado se llega en el outro (deriva-de-genero.js).
    const newBlend = newSecondary === "none" ? 0 : (0.25 + Math.random() * 0.25);   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): mezcla de géneros de la sesión (la siembra SemillaDeSesion)

    if (newPrimary === state.autoComposerGenre && newSecondary === state.autoComposerSecondaryGenre) {
      return false;
    }

    // ARBITRAJE (2026-07-09): el trío de género se escribe por el setter canónico.
    // mode:'system' = solo el género, sin tocar lock/pending (la rotación solo corre
    // en "mixed", sin lock manual). Secundario/blend no son del trío: directos.
    const primarioSaliente = state.autoComposerGenre;
    window.setAutoComposerGenre(newPrimary, { mode: "system" });
    aplicarElPrimarioNuevoEnLaFrontera(primarioSaliente, newPrimary);
    state.autoComposerSecondaryGenre = newSecondary;
    state.autoComposerGenreBlend = newBlend;
    // El punto de partida legítimo del viaje: lo escribe la rotación, no una mano.
    if (window.DerivaDeGenero && typeof window.DerivaDeGenero.adoptarBlendDeRotacion === 'function') {
      try { window.DerivaDeGenero.adoptarBlendDeRotacion(newBlend); }
      catch (e) { window.RedDeFallos?.avisar(e, 'DerivaDeGenero.adoptarBlendDeRotacion'); }
    }

    // Actualizar UI
    const secondarySelect = document.getElementById("autoComposerSecondaryGenre");
    const blendSlider = document.getElementById("autoComposerGenreBlend");
    const blendValue = document.getElementById("autoComposerGenreBlendValue");

    if (secondarySelect) secondarySelect.value = newSecondary;
    if (blendSlider) blendSlider.value = String(newBlend);
    if (blendValue) blendValue.textContent = `${Math.round(newBlend * 100)}%`;
    if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla();

    safeCall(window.applyBlendedGenreSettings);
    safeCall(window.refreshAutoComposerStatus, newSecondary === "none"
      ? `mixed · ${newPrimary}`
      : `mixed · ${newPrimary} + ${Math.round(newBlend * 100)}% ${newSecondary}`);

    return true;
  }

  // ============================================
  // UPDATE COOLDOWN COUNTERS
  // Actualiza los contadores de cooldown
  // ============================================

  function updateCooldownCounters() {
    // FIX 2026-07-04: decrementa los contadores REALES — los `let` top-level de app.js,
    // accesibles bare por el ámbito léxico global compartido. La versión anterior escribía
    // window.autoComposer*, un almacén que NUNCA existe (los `let` no cuelgan de window),
    // así que el decaimiento no corría jamás: mutate/fill/random/guard quedaban bloqueados
    // tras su PRIMER disparo hasta el reset de canción ("AutoDJ monótono").
    if (typeof autoComposerMutationCooldownCycles !== "undefined") {
      autoComposerMutationCooldownCycles = Math.max(0, autoComposerMutationCooldownCycles - 1);
    }
    if (typeof autoComposerFillCooldownCycles !== "undefined") {
      autoComposerFillCooldownCycles = Math.max(0, autoComposerFillCooldownCycles - 1);
    }
    if (typeof autoComposerRandomCooldownCycles !== "undefined") {
      autoComposerRandomCooldownCycles = Math.max(0, autoComposerRandomCooldownCycles - 1);
    }
    if (typeof autoComposerInstrumentGuardCooldownCycles !== "undefined") {
      autoComposerInstrumentGuardCooldownCycles = Math.max(0, autoComposerInstrumentGuardCooldownCycles - 1);
    }
  }

  // ============================================
  // CHECK MACRO PHASE TRANSITION
  // Verifica si hubo transición de fase macro
  // ============================================

  function checkMacroPhaseTransition(prevPhase, currentPhase) {
    if (!currentPhase || prevPhase === currentPhase) {
      return { changed: false };
    }

    // (La DERIVA DE GÉNERO vivía aquí y no se disparó nunca: este detector compara antes y después de la pasada de
    // ciclo y la fase ya cambió en la pasada ligera de cada compás. Desde el 2026-10-29 la llama apply-macro-structure
    // en el compás del cambio — un solo dueño, para no dar dos pasos por fase.)

    const enteringPeak = currentPhase === "peak" && ["build", "groove"].includes(prevPhase);
    const enteringDrop = prevPhase === "build" && ["peak", "groove", "drop"].includes(currentPhase);

    return {
      changed: true,
      prevPhase,
      currentPhase,
      shouldTriggerRiser: enteringPeak || enteringDrop,
    };
  }

  // ============================================
  // GET AUTODJ STATUS SUMMARY
  // Obtiene un resumen del estado del AutoDJ
  // ============================================

  function getAutoDjStatusSummary() {
    const state = window.state || {};
    const cycleContext = calculateCycleContext();
    const intensityInfo = calculateIntensity();

    return {
      enabled: Boolean(state.autoComposerEnabled),
      playing: Boolean(state.playing),
      genre: state.autoComposerGenre || "mixed",
      secondaryGenre: state.autoComposerSecondaryGenre || "none",
      genreBlend: Number(state.autoComposerGenreBlend) || 0,
      macroPhase: state.autoComposerMacroPhase || "intro",
      ...cycleContext,
      ...intensityInfo,
    };
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const BarRunnerModule = {
    // Preconditions
    checkAutoDjPreconditions,
    ensureClipNotesArray,

    // Profiles
    getBehaviorProfile,
    getToneFloorForGenre,
    applyToneFloor,
    TONE_FLOOR_BY_GENRE,
    BEHAVIOR_PROFILES,

    // Context
    calculateCycleContext,
    calculateIntensity,
    getElapsedBars,

    // Decision helpers
    shouldRunVariation,
    shouldRunEvolution,
    shouldRemixGenres,
    applyMixedModeRemix,

    // Counters
    updateCooldownCounters,

    // Transitions
    checkMacroPhaseTransition,

    // Status
    getAutoDjStatusSummary,
  };

  // Export interno
  window._autoDjBarRunner = BarRunnerModule;

  // Exports publicos
  window.checkAutoDjPreconditions = checkAutoDjPreconditions;
  window.ensureClipNotesArray = ensureClipNotesArray;
  window.getBehaviorProfile = getBehaviorProfile;
  window.getToneFloorForGenre = getToneFloorForGenre;
  window.applyToneFloor = applyToneFloor;
  window.calculateAutoDjIntensity = calculateIntensity;
  window.getAutoDjElapsedBars = getElapsedBars;
  window.getAutoDjSongPositionBar = getSongPositionBar;
  window.shouldRunAutoDjVariation = shouldRunVariation;
  window.shouldRunAutoDjEvolution = shouldRunEvolution;
  window.shouldRemixAutoDjGenres = shouldRemixGenres;
  window.applyMixedModeRemix = applyMixedModeRemix;
  window.checkMacroPhaseTransition = checkMacroPhaseTransition;
  window.updateCooldownCounters = updateCooldownCounters;
  window.getAutoDjStatusSummary = getAutoDjStatusSummary;

  console.log('[AutoDjBarRunner] Modulo cargado');

})();
