/**
 * ============================================================================
 *  NEON GRID MIXER - Genre FX Profiles
 * ============================================================================
 *  Perfiles de efectos configurados por género musical.
 *
 *  Responsabilidades:
 *  - Configuración de Arpegiador por género
 *  - Perfiles de Hi-Hat por género
 *  - Perfiles de efectos de guitarra por género   ← NO SUENAN, ver aviso
 *  - Presets de riffs por género                  ← NO SUENAN, ver aviso
 *
 *  ⚠️ AVISO (auditoría 2026-08-12): de lo de aquí, solo el ARPEGIADOR y el HI-HAT llegan
 *  al audio. GUITAR_FX_GENRE_PROFILES y RIFF_GENRE_PRESETS están MUERTAS: sus getters
 *  (getGuitarFxProfile, getRiffPreset) tienen CERO llamadas en todo el repo, y la otra vía
 *  —configureGuitarFxForGenre / configureRiffsForGenre, en garageband-features-subsystem—
 *  escribe en state.ampGain/ampModel/ampTreble/riffPreset, campos que NADIE lee (verificado
 *  también en index.html: 0 apariciones).
 *
 *  Lo que SÍ da el timbre de guitarra por género es otra cadena:
 *      GUITAR_TONE_RANGES (src/audio/guitar-tone-for-genre.js, local del IIFE)
 *        → pickGuitarToneForGenre → applyGuitarAmpTone → state.autoComposerAmpTone
 *        → connectGuitarVoiceAmp (trigger-one-shot.js)
 *  Si hay que afinar el ampli de un género, se toca AHÍ. Editar las tablas de abajo no
 *  cambia un decibelio — es el mismo tropiezo que el afinado del rumble de gabber, que se
 *  tocó dos veces respondiendo a informes de oído sin que pudiera sonar.
 *
 *  No se borran porque describen una intención razonable (pedales y amps por género) que
 *  algún día puede cablearse; pero hasta entonces son documentación, no configuración.
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // ARPEGGIATOR CONFIGURATION
  // ============================================

  /**
   * Configuración base del Arpegiador
   */
  const ARPEGGIATOR_CONFIG = {
    patterns: ["up", "down", "updown", "random", "chord", "played"],
    rates: ["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32"],
    octaves: [1, 2, 3, 4],
    velocityModes: ["fixed", "random", "pattern"],
    gateLength: { min: 0.1, max: 1, default: 0.5 }
  };

  /**
   * Perfiles de Arpegiador por Género para Auto DJ
   * Configura automáticamente el arpegiador según el estilo musical
   */
  // Tabla local ELIMINADA (auditoría 2026-07-08): vivía triplicada y esta copia
  // no la leía nadie de fuera. Fuente única: src/config/ui-configs.js →
  // window.ARPEGGIATOR_GENRE_PROFILES (lectura en DIFERIDO: ui-configs carga después).
  const ARPEGGIATOR_GENRE_PROFILES = new Proxy({}, { get: (_o, clave) => (window.ARPEGGIATOR_GENRE_PROFILES || {})[clave] });

  // ============================================
  // HI-HAT GENRE PROFILES
  // ============================================

  /**
   * Perfiles de Hi-Hat por Género para Auto DJ
   * Configura automáticamente el openness del hi-hat según el estilo
   * openness: 0 = cerrado (tight), 1 = abierto (sizzle)
   * pattern: array de 16 valores de openness por step (opcional)
   */
  const HIHAT_GENRE_PROFILES = {
    // Géneros electrónicos - hi-hats más cerrados y precisos
    house: { defaultOpenness: 0.2, offbeatOpenness: 0.72, accentSteps: [2, 6, 10, 14] },   // 0.5→0.72 (09-08): el "tss" del contratiempo es el house
    techno: { defaultOpenness: 0.15, offbeatOpenness: 0.3, accentSteps: [] },
    trance: { defaultOpenness: 0.25, offbeatOpenness: 0.6, accentSteps: [2, 6, 10, 14] },
    industrial: { defaultOpenness: 0.1, offbeatOpenness: 0.2, accentSteps: [] },
    drumandbass: { defaultOpenness: 0.3, offbeatOpenness: 0.5, accentSteps: [3, 7, 11, 15] },
    dnb: { defaultOpenness: 0.3, offbeatOpenness: 0.5, accentSteps: [3, 7, 11, 15] },
    dubstep: { defaultOpenness: 0.2, offbeatOpenness: 0.4, accentSteps: [4, 12] },
    trap: { defaultOpenness: 0.15, offbeatOpenness: 0.35, accentSteps: [] },
    edm: { defaultOpenness: 0.2, offbeatOpenness: 0.5, accentSteps: [2, 6, 10, 14] },

    // Géneros de banda - más variación y expresividad
    rock: { defaultOpenness: 0.25, offbeatOpenness: 0.5, accentSteps: [6, 14], crashOnOne: true },
    hardrock: { defaultOpenness: 0.2, offbeatOpenness: 0.6, accentSteps: [6, 14], crashOnOne: true },
    metal: { defaultOpenness: 0.15, offbeatOpenness: 0.4, accentSteps: [], crashOnOne: true },
    punk: { defaultOpenness: 0.2, offbeatOpenness: 0.3, accentSteps: [], crashOnOne: false },

    // Géneros con mucho hi-hat abierto
    reggae: { defaultOpenness: 0.6, offbeatOpenness: 0.8, accentSteps: [2, 6, 10, 14] },
    ska: { defaultOpenness: 0.5, offbeatOpenness: 0.7, accentSteps: [2, 6, 10, 14] },
    funk: { defaultOpenness: 0.4, offbeatOpenness: 0.75, accentSteps: [2, 6, 10, 14], ghostHats: true },
    blues: { defaultOpenness: 0.35, offbeatOpenness: 0.6, accentSteps: [2, 5, 10, 13] },
    jazz: { defaultOpenness: 0.45, offbeatOpenness: 0.7, accentSteps: [], rideMode: true },

    // Géneros ambient/chill
    ambient: { defaultOpenness: 0.5, offbeatOpenness: 0.5, accentSteps: [], sparse: true },
    lofi: { defaultOpenness: 0.35, offbeatOpenness: 0.5, accentSteps: [6, 14] },

    // Default
    mixed: { defaultOpenness: 0.18, offbeatOpenness: 0.32, accentSteps: [] }
  };

  // ============================================
  // GUITAR FX GENRE PROFILES
  // ============================================

  /**
   * Perfiles de Efectos de Guitarra por Género
   * Configura automáticamente Amp Designer y Pedalboard según el género
   */
  const GUITAR_FX_GENRE_PROFILES = {
    // Géneros con alta ganancia
    metal: {
      amp: { model: "rectifier", gain: 0.85, bass: 0.7, mid: 0.5, treble: 0.75, presence: 0.8 },
      pedals: { overdrive: 0, distortion: 0.7, noiseGate: 0.6, eq: { low: 0.6, mid: 0.4, high: 0.7 } },
      cabinet: "4x12",
    },
    hardrock: {
      amp: { model: "plexi", gain: 0.7, bass: 0.6, mid: 0.65, treble: 0.7, presence: 0.65 },
      pedals: { overdrive: 0.5, distortion: 0.3, chorus: 0, delay: 0.2 },
      cabinet: "4x12",
    },
    punk: {
      amp: { model: "jcm800", gain: 0.6, bass: 0.5, mid: 0.7, treble: 0.65, presence: 0.6 },
      pedals: { overdrive: 0.4, distortion: 0.2, chorus: 0, delay: 0 },
      cabinet: "4x12",
    },
    rock: {
      amp: { model: "twin", gain: 0.5, bass: 0.55, mid: 0.6, treble: 0.6, presence: 0.55 },
      pedals: { overdrive: 0.4, distortion: 0, chorus: 0.15, delay: 0.25 },
      cabinet: "2x12",
    },
    grunge: {
      amp: { model: "jcm800", gain: 0.65, bass: 0.55, mid: 0.5, treble: 0.6, presence: 0.55 },
      pedals: { overdrive: 0.3, distortion: 0.4, chorus: 0.2, delay: 0.15 },
      cabinet: "4x12",
    },

    // Géneros limpios/con efectos
    reggae: {
      amp: { model: "twin", gain: 0.25, bass: 0.5, mid: 0.5, treble: 0.45, presence: 0.4 },
      pedals: { overdrive: 0, distortion: 0, chorus: 0.4, delay: 0.5, reverb: 0.4 },
      cabinet: "1x12",
      wahWah: { enabled: false },
    },
    ska: {
      amp: { model: "twin", gain: 0.3, bass: 0.45, mid: 0.55, treble: 0.6, presence: 0.5 },
      pedals: { overdrive: 0.15, distortion: 0, chorus: 0.3, delay: 0.2 },
      cabinet: "2x12",
    },
    funk: {
      amp: { model: "twin", gain: 0.35, bass: 0.5, mid: 0.6, treble: 0.65, presence: 0.55 },
      pedals: { overdrive: 0.2, distortion: 0, chorus: 0.2, phaser: 0.3, compressor: 0.5 },
      cabinet: "2x12",
      wahWah: { enabled: true, mode: "auto", rate: 3, depth: 0.7 },
    },
    blues: {
      amp: { model: "tweed", gain: 0.45, bass: 0.5, mid: 0.55, treble: 0.55, presence: 0.5 },
      pedals: { overdrive: 0.35, distortion: 0, chorus: 0.1, delay: 0.3, reverb: 0.35 },
      cabinet: "1x12",
    },
    jazz: {
      amp: { model: "twin", gain: 0.2, bass: 0.45, mid: 0.5, treble: 0.4, presence: 0.35 },
      pedals: { overdrive: 0, distortion: 0, chorus: 0.25, reverb: 0.4 },
      cabinet: "1x12",
    },

    // Default
    mixed: {
      amp: { model: "twin", gain: 0.4, bass: 0.5, mid: 0.5, treble: 0.5, presence: 0.5 },
      pedals: { overdrive: 0.2, distortion: 0, chorus: 0.15, delay: 0.2 },
      cabinet: "2x12",
    }
  };

  // ============================================
  // RIFF GENRE PRESETS
  // ============================================

  /**
   * Mapeo de géneros a presets de riffs del RiffSequencer
   * Cada género tiene presets específicos para guitarra y bajo
   */
  const RIFF_GENRE_PRESETS = {
    // Géneros de banda con riffs característicos
    rock: {
      guitar: ["hardrock-riff", "indie-jangle"],
      bass: ["blues-walking"],
      probability: 0.4, // 40% de probabilidad de activar riffs
    },
    metal: {
      guitar: ["metal-chug", "djent-groove"],
      bass: ["bass-slap"],
      probability: 0.6,
    },
    punk: {
      guitar: ["punk-power"],
      bass: null,
      probability: 0.5,
    },
    hardrock: {
      guitar: ["hardrock-riff", "crossover-groove"],
      bass: ["blues-walking"],
      probability: 0.5,
    },
    funk: {
      guitar: ["funk-rock"],
      bass: ["bass-slap"],
      probability: 0.6,
    },
    blues: {
      guitar: ["blues-shuffle"],
      bass: ["blues-walking"],
      probability: 0.5,
    },
    reggae: {
      guitar: ["reggae-skank"],
      bass: ["reggae-bass"],
      probability: 0.7, // Reggae depende mucho del skank
    },
    ska: {
      guitar: ["ska-upstroke"],
      bass: ["reggae-bass"],
      probability: 0.65,
    },
    jazz: {
      guitar: ["indie-jangle"], // Arpegios suaves
      bass: null,
      probability: 0.2, // Jazz es más improvisado
    },
    grunge: {
      guitar: ["grunge-heavy", "crossover-groove"],
      bass: null,
      probability: 0.55,
    },
    // Default - sin riffs automáticos
    mixed: {
      guitar: null,
      bass: null,
      probability: 0,
    }
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene el perfil de arpegiador para un género
   * @param {string} genre - Género musical
   * @returns {Object} Perfil del arpegiador
   */
  function getArpeggiatorProfile(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    return ARPEGGIATOR_GENRE_PROFILES[normalizedGenre] || ARPEGGIATOR_GENRE_PROFILES.mixed;
  }

  /**
   * Obtiene el perfil de hi-hat para un género
   * @param {string} genre - Género musical
   * @returns {Object} Perfil del hi-hat
   */
  function getHihatProfile(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    return HIHAT_GENRE_PROFILES[normalizedGenre] || HIHAT_GENRE_PROFILES.mixed;
  }

  /**
   * Obtiene el perfil de efectos de guitarra para un género
   * @param {string} genre - Género musical
   * @returns {Object} Perfil de guitarra
   */
  function getGuitarFxProfile(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    return GUITAR_FX_GENRE_PROFILES[normalizedGenre] || GUITAR_FX_GENRE_PROFILES.mixed;
  }

  /**
   * Obtiene los presets de riffs para un género
   * @param {string} genre - Género musical
   * @returns {Object} Presets de riffs
   */
  function getRiffPresets(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    return RIFF_GENRE_PRESETS[normalizedGenre] || RIFF_GENRE_PRESETS.mixed;
  }

  /**
   * Verifica si un género tiene arpegiador habilitado
   * @param {string} genre - Género musical
   * @returns {boolean} True si el arpegiador está habilitado
   */
  function isArpeggiatorEnabled(genre) {
    const profile = getArpeggiatorProfile(genre);
    return profile.enabled === true;
  }

  /**
   * Obtiene todos los géneros con arpegiador habilitado
   * @returns {string[]} Lista de géneros
   */
  function getGenresWithArpeggiator() {
    return Object.keys(ARPEGGIATOR_GENRE_PROFILES).filter(
      genre => ARPEGGIATOR_GENRE_PROFILES[genre].enabled
    );
  }

  /**
   * Genera un patrón de hi-hat openness basado en el perfil del género
   * @param {string} genre - Género musical
   * @param {number} steps - Número de steps (default 16)
   * @returns {number[]} Array de valores de openness
   */
  function generateHihatPattern(genre, steps = 16) {
    const profile = getHihatProfile(genre);
    const pattern = new Array(steps).fill(profile.defaultOpenness);

    // Aplicar offbeat openness
    for (let i = 0; i < steps; i++) {
      if (i % 2 === 1) { // Offbeats
        pattern[i] = profile.offbeatOpenness;
      }
    }

    // Aplicar acentos
    if (profile.accentSteps && profile.accentSteps.length > 0) {
      profile.accentSteps.forEach(step => {
        if (step < steps) {
          pattern[step] = Math.min(1, profile.offbeatOpenness + 0.2);
        }
      });
    }

    return pattern;
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  // ============================================
  // EXPORTACIÓN
  // ============================================

  const GenreFxProfiles = {
    // Configuraciones
    ARPEGGIATOR_CONFIG,
    ARPEGGIATOR_GENRE_PROFILES,
    HIHAT_GENRE_PROFILES,
    GUITAR_FX_GENRE_PROFILES,
    RIFF_GENRE_PRESETS,

    // Funciones de consulta
    getArpeggiatorProfile,
    getHihatProfile,
    getGuitarFxProfile,
    getRiffPresets,
    isArpeggiatorEnabled,
    getGenresWithArpeggiator,
    generateHihatPattern,

    // Diagnóstico
  };

  // Exportación dual
  window.GenreFxProfiles = GenreFxProfiles;

  // Compatibilidad con constantes globales
  window.ARPEGGIATOR_CONFIG = ARPEGGIATOR_CONFIG;
  // export retirado (auditoría 2026-07-08): la fuente única exporta la real; exportar el proxy diferido causaría recursión.
  // exports retirados (lote colisiones 2026-07-09): HIHAT_GENRE_PROFILES (gana
  // ui-configs.js), GUITAR_FX_GENRE_PROFILES (gana fx-configs.js) y
  // RIFF_GENRE_PRESETS (gana misc-fx.js) — copias RANCIAS pisadas por orden de
  // carga. ARPEGGIATOR_CONFIG sí es de aquí (este archivo la GANA). Las const
  // locales solo alimentan getters/namespace sin consumidores externos.

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GenreFxProfiles;
  }

  console.log('[GenreFxProfiles] Módulo cargado');

})();
