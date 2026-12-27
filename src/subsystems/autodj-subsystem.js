/**
 * AUTODJ SUBSYSTEM — lo que queda vivo del «conductor» antiguo (podado el 2026-12-14).
 * ============================================================================
 * Fue un director de 1.362 líneas (energía, build-ups, drops, frases, escalas, BPM por género) que
 * dejó de conducir hace meses: `start()` solo corre sin AUTO_DJ_STABLE_RUNTIME, que app.js fija a true,
 * así que la conducción no se ejecutaba nunca. Lo que su setGenre SÍ hacía, comprobado camino a camino
 * en la auditoría del 12-14:
 *   · encender/apagar el theremin y la sierra del compositor por género (state.autoComposerThereminEnabled
 *     / SawbladeEnabled, la pista del hub y el modo de control) → SE QUEDA;
 *   · guardar el género en localStorage y, al iniciar, rellenar el género del compositor si no tiene → SE QUEDA;
 *   · gastar dos tiradas de Math.random (escala y tónica) cuando el género cambia → SE QUEDAN como tiradas
 *     (ver tiradasDeEquivalencia): sin ellas se corre todo el azar sembrado y golden/huella dejan de probar nada;
 *   · mandar el BPM del perfil al hub → FUERA: el worklet de transporte solo entiende `setBpm` y el subsistema
 *     de transporte le mandaba `bpmChange`; no sonaba. (No «arreglar» ese mensaje: los 13 géneros sin perfil
 *     caen al de techno y pasarían a 146-156 BPM.)
 *   · mandar una escala SORTEADA del perfil al piano roll (setDiatonicSession) → FUERA: encendía el ajuste a
 *     escala de las notas a mano con una escala al azar sin relación con la canción.
 * El historial completo está en git (anterior a este commit).
 */

(function () {
  "use strict";

  const AUTODJ_GENRE_STORAGE_KEY = "ngmixer_autodj_genre";

  // Perfiles que el subsistema sabe servir (sus claves las lee mapGenreForAutoDjSubsystem para decidir qué
  // género tiene perfil propio) y lo único que de ellos sigue vivo: si el theremin y la sierra van encendidos.
  const GENRE_PROFILES = {
    house: { thereminActive: false, sawbladeActive: false },
    techno: { thereminActive: true, sawbladeActive: true },
    hardtechno: { thereminActive: true, sawbladeActive: true },
    trance: { thereminActive: true, sawbladeActive: true },
    goa: { thereminActive: true, sawbladeActive: true },
    dnb: { thereminActive: false, sawbladeActive: true },
    trap: { thereminActive: false, sawbladeActive: false },
    dubstep: { thereminActive: true, sawbladeActive: true },
    lofi: { thereminActive: true, sawbladeActive: false },
    ambient: { thereminActive: true, sawbladeActive: false },
    industrial: { thereminActive: true, sawbladeActive: true },
    rock: { thereminActive: false, sawbladeActive: false },
    hardstyle: { thereminActive: true, sawbladeActive: true },
    frenchcore: { thereminActive: true, sawbladeActive: true },
    jungle: { thereminActive: false, sawbladeActive: true },
    ukgarage: { thereminActive: false, sawbladeActive: false },
    electro: { thereminActive: true, sawbladeActive: true },
    progressive: { thereminActive: true, sawbladeActive: false },
    eurodance: { thereminActive: true, sawbladeActive: false },
    futurebass: { thereminActive: true, sawbladeActive: false },
    footwork: { thereminActive: false, sawbladeActive: true },
    jerseyclub: { thereminActive: false, sawbladeActive: false },
    italo: { thereminActive: true, sawbladeActive: false },
    psytrance: { thereminActive: true, sawbladeActive: true },
    breakbeat: { thereminActive: true, sawbladeActive: true },
    minimal: { thereminActive: true, sawbladeActive: false },
    techhouse: { thereminActive: true, sawbladeActive: false },
    deephouse: { thereminActive: true, sawbladeActive: false },
    acid: { thereminActive: true, sawbladeActive: true },
    gabber: { thereminActive: true, sawbladeActive: true },
    hardcore: { thereminActive: false, sawbladeActive: true },
  };

  const GENRE_ALIAS_MAP = {
    auto: "house",
    mixed: "house",
    pop: "eurodance",
    punk: "hardcore",
    metal: "hardcore",
    reggae: "ukgarage",
    ska: "ukgarage",
    reggaeton: "ukgarage",
    afrobeats: "ukgarage",
    drill: "trap",
    dark: "industrial",
    synthwave: "italo",
    drumandbass: "dnb",
    drum_and_bass: "dnb",
    hard_techno: "hardtechno",
    // Nuevos aliases
    uk_garage: "ukgarage",
    "uk-garage": "ukgarage",
    future_bass: "futurebass",
    "future-bass": "futurebass",
    jersey_club: "jerseyclub",
    "jersey-club": "jerseyclub",
    french_core: "frenchcore",
    "french-core": "frenchcore",
    hard_style: "hardstyle",
    "hard-style": "hardstyle",
    italo_disco: "italo",
    "italo-disco": "italo",
    euro_dance: "eurodance",
    "euro-dance": "eurodance",
    tech_house: "techhouse",
    "tech-house": "techhouse",
    deep_house: "deephouse",
    "deep-house": "deephouse",
    psy_trance: "psytrance",
    "psy-trance": "psytrance",
    break_beat: "breakbeat",
    "break-beat": "breakbeat",
    dnb: "dnb",
  };

  function normalizeGenreKey(genre) {
    const raw = String(genre || "").trim().toLowerCase();
    if (!raw) return "house";
    if (GENRE_PROFILES[raw]) return raw;
    return GENRE_ALIAS_MAP[raw] || raw;
  }


  const autoDjState = {
    genre: "house",
    thereminControlled: false,
    sawbladeControlled: false,
    initialized: false,
  };

  function init() {
    if (autoDjState.initialized) {
      console.warn("AutoDJSubsystem already initialized");
      return;
    }
    loadSavedGenre();
    autoDjState.initialized = true;
    console.log("AutoDJSubsystem initialized");
  }

  /**
   * Carga el género guardado en localStorage o selecciona uno aleatorio si es la primera vez.
   */
  function loadSavedGenre() {
    try {
      const savedGenre = localStorage.getItem(AUTODJ_GENRE_STORAGE_KEY);
      const genreKeys = Object.keys(GENRE_PROFILES);

      let genreToUse;
      if (savedGenre && GENRE_PROFILES[savedGenre]) {
        genreToUse = savedGenre;
      } else {
        genreToUse = genreKeys[Math.floor(Math.random() * genreKeys.length)];
        localStorage.setItem(AUTODJ_GENRE_STORAGE_KEY, genreToUse);
      }
      autoDjState.genre = genreToUse;

      // Actualizar state global SOLO si el composer no tiene ya un género propio.
      // El guardado aquí es el género del SUBSISTEMA (los soportados, ya
      // MAPEADOS: salsa→rock, ingravidez→ambient) — pisar el género real del
      // composer en init lo convertía en su vecino ("pedí salsa, sonó rock";
      // cazado por validate:autodj:browser). Solo rellena el hueco inicial.
      let generoAplicadoAlMotor = false;
      if (typeof window !== "undefined" && window.state) {
        const currentComposerGenre = String(window.state.autoComposerGenre || "").trim();
        if (!currentComposerGenre || currentComposerGenre === "mixed") {
          // ARBITRAJE (2026-07-09): por el setter canónico; mode:'system' = solo el género, sin lock.
          window.setAutoComposerGenre(genreToUse, { mode: "system" });
          generoAplicadoAlMotor = true;
        }
      }

      // Actualizar el selector en el DOM — SOLO si el motor lo tiene (2026-10-18, «elijo un género y
      // se cambia solo»). Con el motor en «auto» el select Pro enseñaba el género guardado de la sesión
      // anterior: mentía sobre lo que iba a sonar, y elegir ese mismo estilo no aplicaba nada.
      if (!generoAplicadoAlMotor) return;
      setTimeout(() => {
        const genreSelect = document.getElementById("autoComposerGenre");
        if (genreSelect) genreSelect.value = genreToUse;
        const simpleGenreSelect = document.getElementById("autoDjSimpleGenre");
        if (simpleGenreSelect) simpleGenreSelect.value = genreToUse;
      }, 100);

      console.log(`[AutoDJ] Género cargado: ${genreToUse}`);
    } catch (e) {
      // localStorage puede no estar disponible
    }
  }

  function destroy() {
    autoDjState.initialized = false;
  }

  /**
   * LAS DOS TIRADAS DE EQUIVALENCIA. El setGenre antiguo sorteaba escala y tónica del perfil cada vez que el
   * género cambiaba (la escala no en flamenco, que forzaba la primera: el frigio). Ese sorteo ya no llega a
   * nada, pero las tiradas consumían el Math.random sembrado del motor (motor.js, golden, huella): quitarlas
   * movería todas las canciones sembradas y esas varas dejarían de servir para probar refactors. Quitarlas es
   * un acto consciente: en un commit propio, regenerando golden y huella.
   */
  function tiradasDeEquivalencia() {
    const generoParaEscala = String((typeof state !== "undefined" && state && state.autoComposerGenre) || autoDjState.genre || "").toLowerCase();
    if (generoParaEscala !== "flamenco") Math.random();
    Math.random();
  }

  /**
   * Fija el género del subsistema. Solo llega con origin "app" (applyAutoComposerGenreImmediate, set-enabled,
   * motor y la huella); un origen externo además lo aplicaba al compositor, y eso se conserva.
   */
  function setGenre(genre, options = {}) {
    let normalizedGenre = normalizeGenreKey(genre);
    if (!GENRE_PROFILES[normalizedGenre]) {
      console.warn(`Unknown genre: ${genre} -> fallback house`);
      normalizedGenre = "house";
    }
    const profile = GENRE_PROFILES[normalizedGenre];
    const genreChanged = autoDjState.genre !== normalizedGenre;
    const force = Boolean(options.force);
    const origin = String(options.origin || "external");

    if (!genreChanged && !force) {
      updateSubsystemControl(profile);
      return false;
    }

    autoDjState.genre = normalizedGenre;
    try {
      localStorage.setItem(AUTODJ_GENRE_STORAGE_KEY, normalizedGenre);
    } catch (e) {
      // localStorage puede no estar disponible
    }

    tiradasDeEquivalencia();

    // Solo cuando el cambio NACE fuera del compositor: si viene de él (origin "app"), state.autoComposerGenre
    // ya tiene el género REAL y aquí llega el MAPEADO — pisarlo convertía el género en su vecino.
    if (origin !== "app" && typeof window !== "undefined" && window.state) {
      window.setAutoComposerGenre(normalizedGenre, { mode: "system" });
    }
    if (origin !== "app" && typeof applyAutoComposerGenreImmediate === "function") {
      applyAutoComposerGenreImmediate(normalizedGenre, { smoothTransition: true });
    }

    updateSubsystemControl(profile);
    return true;
  }

  // La conducción ya no existe; set-enabled sigue llamando a start/stop.
  function start() {}
  function stop() {}

  function getState() {
    return {
      genre: autoDjState.genre,
      thereminControlled: autoDjState.thereminControlled,
      sawbladeControlled: autoDjState.sawbladeControlled,
    };
  }

  function getAvailableGenres() {
    return [...Object.keys(GENRE_PROFILES), "mixed", "auto", "drumandbass"];
  }

  /**
   * Enciende o apaga el theremin y la sierra del compositor según el perfil.
   * B0 (2026-09-16): el ESTADO del compositor lo escribe la autoridad (este subsistema), no el puente de la
   * interfaz (connect-ui-to-hub escuchaba el evento del hub y lo escribía él; sin interfaz —bundle del motor—
   * el theremin/sierra quedaban apagados y flamenco componía otra cosa con las mismas tiradas). El puente
   * sigue refrescando la pantalla.
   */
  function updateSubsystemControl(profile) {
    if (!profile) return;

    const shouldControlTheremin = profile.thereminActive;
    if (shouldControlTheremin !== autoDjState.thereminControlled) {
      autoDjState.thereminControlled = shouldControlTheremin;
      if (typeof state !== "undefined" && state) state.autoComposerThereminEnabled = Boolean(shouldControlTheremin);
      if (typeof ArrangementHub !== "undefined") {
        ArrangementHub.setTrackEnabled("theremin", shouldControlTheremin);
        if (shouldControlTheremin && typeof ThereminSubsystem !== "undefined") {
          ThereminSubsystem.setControlMode("autoDj");
        }
      }
      console.log(`AutoDJ: Theremin ${shouldControlTheremin ? "activado" : "desactivado"}`);
    }

    const shouldControlSawblade = profile.sawbladeActive;
    if (shouldControlSawblade !== autoDjState.sawbladeControlled) {
      autoDjState.sawbladeControlled = shouldControlSawblade;
      if (typeof state !== "undefined" && state) state.autoComposerSawbladeEnabled = Boolean(shouldControlSawblade);
      if (typeof ArrangementHub !== "undefined") {
        ArrangementHub.setTrackEnabled("sawblade", shouldControlSawblade);
        if (shouldControlSawblade && typeof SawbladeSubsystem !== "undefined") {
          SawbladeSubsystem.setControlMode("autoDj");
        }
      }
      console.log(`AutoDJ: Sawblade ${shouldControlSawblade ? "activado" : "desactivado"}`);
    }
  }

  const AutoDJSubsystem = {
    init,
    destroy,
    start,
    stop,
    setGenre,
    getState,
    getAvailableGenres,
    GENRES: GENRE_PROFILES,
  };

  if (typeof window !== "undefined") {
    window.AutoDJSubsystem = AutoDJSubsystem;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AutoDJSubsystem;
  }
})();
