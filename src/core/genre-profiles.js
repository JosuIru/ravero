/**
 * ============================================================================
 *  NEON GRID MIXER - Genre Profiles
 * ============================================================================
 *  Perfiles de configuración automática por género musical.
 *
 *  Responsabilidades:
 *  - Configuración de arpeggiador por género
 *  - Perfiles de hi-hat por género
 *  - Efectos de guitarra por género
 *  - Fills de batería por género
 *  - Presets de riffs por género
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN DE ARPEGGIADOR
  // ============================================

  const ARPEGGIATOR_CONFIG = {
    patterns: ["up", "down", "updown", "random", "chord", "played"],
    rates: ["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32"],
    octaves: [1, 2, 3, 4],
    velocityModes: ["fixed", "random", "pattern"],
    gateLength: { min: 0.1, max: 1, default: 0.5 }
  };

  /**
   * Perfiles de Arpeggiador por Género
   */
  // Tabla local ELIMINADA (auditoría 2026-07-08): vivía triplicada y esta copia
  // no la leía nadie de fuera. Fuente única: src/config/ui-configs.js →
  // window.ARPEGGIATOR_GENRE_PROFILES (lectura en DIFERIDO: ui-configs carga después).
  const ARPEGGIATOR_GENRE_PROFILES = new Proxy({}, { get: (_o, clave) => (window.ARPEGGIATOR_GENRE_PROFILES || {})[clave] });

  // ============================================
  // PERFILES DE HI-HAT
  // ============================================

  /**
   * Perfiles de Hi-Hat por Género
   * openness: 0 = cerrado, 1 = abierto
   */
  const HIHAT_GENRE_PROFILES = {
    // Géneros electrónicos
    house: { defaultOpenness: 0.2, offbeatOpenness: 0.5, accentSteps: [2, 6, 10, 14] },
    // EL CHARLES DE TECHNO NO ABRÍA NUNCA (2026-08-14, oído: "techno lo veo
    // rudimentario todavía"). Con accentSteps VACÍO, `offbeatOpenness: 0.3` estaba
    // declarado y no lo leía nadie —configureHihatForGenre solo abre en los pasos de
    // acento— así que sus 8 charles del compás salían TODOS cerrados a 0,15: una
    // rejilla plana, sin el "tss" del contratiempo que ES el groove del género. House
    // y trance sí lo tienen (2,6,10,14) y por eso mecen. Se le da el mismo contratiempo
    // con apertura algo menor que house (0,38 vs 0,5): techno abre menos y más seco.
    techno: { defaultOpenness: 0.15, offbeatOpenness: 0.38, accentSteps: [2, 6, 10, 14] },
    trance: { defaultOpenness: 0.25, offbeatOpenness: 0.6, accentSteps: [2, 6, 10, 14] },
    // industrial: se queda CERRADO a propósito (su charles es una máquina seca), pero se
    // le retira la apertura declarada que nadie usaba para que la tabla no mienta.
    industrial: { defaultOpenness: 0.1, offbeatOpenness: 0.1, accentSteps: [] },
    drumandbass: { defaultOpenness: 0.3, offbeatOpenness: 0.5, accentSteps: [3, 7, 11, 15] },
    dubstep: { defaultOpenness: 0.2, offbeatOpenness: 0.4, accentSteps: [4, 12] },
    // trap: mismo caso (declaraba apertura y no la usaba). Su seña son los redobles de
    // 16avos/32avos cerrados, así que el abierto va SOLO al cierre de compás — un
    // respiro, no un vaivén; abrir los cuatro contras lo convertiría en house.
    trap: { defaultOpenness: 0.15, offbeatOpenness: 0.35, accentSteps: [15] },

    // Géneros de banda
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

    // Géneros adicionales
    synthwave: { defaultOpenness: 0.2, offbeatOpenness: 0.35, accentSteps: [2, 6, 10, 14] },
    drill: { defaultOpenness: 0.6, offbeatOpenness: 0.75, accentSteps: [3, 7, 11, 15], slidingHats: true },
    afrobeats: { defaultOpenness: 0.4, offbeatOpenness: 0.7, accentSteps: [2, 6, 10, 14], offbeatAccent: true },
    reggaeton: { defaultOpenness: 0.1, offbeatOpenness: 0.25, accentSteps: [] },

    // Default
    mixed: { defaultOpenness: 0.18, offbeatOpenness: 0.32, accentSteps: [] }
  };

  // ============================================
  // PERFILES DE EFECTOS DE GUITARRA
  // ============================================

  /**
   * Perfiles de Amp Designer y Pedalboard por Género
   */
  const GUITAR_FX_GENRE_PROFILES = {
    // Alta ganancia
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

    // Limpios/con efectos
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
  // PERFILES DE RIFFS
  // ============================================

  /**
   * Presets de Riffs por Género
   */
  const RIFF_GENRE_PRESETS = {
    rock: { guitar: ["hardrock-riff", "indie-jangle"], bass: ["blues-walking"], probability: 0.4 },
    metal: { guitar: ["metal-chug", "djent-groove"], bass: ["bass-slap"], probability: 0.6 },
    punk: { guitar: ["punk-power"], bass: null, probability: 0.5 },
    hardrock: { guitar: ["hardrock-riff", "crossover-groove"], bass: ["blues-walking"], probability: 0.5 },
    funk: { guitar: ["funk-rock"], bass: ["bass-slap"], probability: 0.6 },
    blues: { guitar: ["blues-shuffle"], bass: ["blues-walking"], probability: 0.5 },
    reggae: { guitar: ["reggae-skank"], bass: ["reggae-bass"], probability: 0.7 },
    ska: { guitar: ["ska-upstroke"], bass: ["reggae-bass"], probability: 0.65 },
    jazz: { guitar: ["indie-jangle"], bass: null, probability: 0.2 },
    grunge: { guitar: ["grunge-heavy", "crossover-groove"], bass: null, probability: 0.55 },
    mixed: { guitar: null, bass: null, probability: 0 }
  };

  // ============================================
  // FILLS DE BATERÍA
  // ============================================

  /**
   * Fills de Batería por Género
   */
  // Tabla local de fills ELIMINADA (auditoría 2026-07-08): vivía triplicada y
  // esta copia (10 claves) no la leía nadie de fuera. Fuente única:
  // src/music/drum-fills.js → window.DRUM_FILLS_BY_GENRE (se lee en DIFERIDO
  // porque drum-fills.js carga después de este archivo).
  const tablaFillsCompartida = () => window.DRUM_FILLS_BY_GENRE || {};

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene el perfil de arpeggiador para un género
   * @param {string} genre - Nombre del género
   * @returns {Object} Perfil del arpeggiador
   */
  function getArpeggiatorProfile(genre) {
    const normalizedGenre = String(genre || 'mixed').toLowerCase();
    return ARPEGGIATOR_GENRE_PROFILES[normalizedGenre] || ARPEGGIATOR_GENRE_PROFILES.mixed;
  }

  /**
   * Obtiene el perfil de hi-hat para un género
   * @param {string} genre - Nombre del género
   * @returns {Object} Perfil del hi-hat
   */
  function getHihatProfile(genre) {
    const normalizedGenre = String(genre || 'mixed').toLowerCase();
    return HIHAT_GENRE_PROFILES[normalizedGenre] || HIHAT_GENRE_PROFILES.mixed;
  }

  /**
   * Obtiene el perfil de guitarra para un género
   * @param {string} genre - Nombre del género
   * @returns {Object} Perfil de efectos de guitarra
   */
  function getGuitarFxProfile(genre) {
    const normalizedGenre = String(genre || 'mixed').toLowerCase();
    return GUITAR_FX_GENRE_PROFILES[normalizedGenre] || GUITAR_FX_GENRE_PROFILES.mixed;
  }

  /**
   * Obtiene los presets de riff para un género
   * @param {string} genre - Nombre del género
   * @returns {Object} Presets de riffs
   */
  function getRiffPresets(genre) {
    const normalizedGenre = String(genre || 'mixed').toLowerCase();
    return RIFF_GENRE_PRESETS[normalizedGenre] || RIFF_GENRE_PRESETS.mixed;
  }

  /**
   * Obtiene los fills de batería para un género
   * @param {string} genre - Nombre del género
   * @returns {Object} Fills disponibles
   */
  function getDrumFills(genre) {
    const normalizedGenre = String(genre || 'mixed').toLowerCase();
    return tablaFillsCompartida()[normalizedGenre] || tablaFillsCompartida().mixed;
  }

  /**
   * Obtiene un fill aleatorio para un género
   * @param {string} genre - Nombre del género
   * @returns {Object|null} Fill aleatorio o null
   */
  function getRandomDrumFill(genre) {
    // ARBITRAJE (2026-08-17): esta copia era el dado plano antiguo — la versión de
    // drum-fills.js pesa por fase macro y posición de frase (FILLS_CONSCIENTES).
    // Quien llame vía GenreProfiles obtiene ahora la misma dramaturgia, no un fork.
    if (typeof window.getRandomDrumFill === "function" && window.getRandomDrumFill !== getRandomDrumFill) {
      return window.getRandomDrumFill(genre);
    }
    const genreFills = getDrumFills(genre);
    if (!genreFills.fills || genreFills.fills.length === 0) return null;

    if (Math.random() > genreFills.probability) return null;

    const randomIndex = Math.floor(Math.random() * genreFills.fills.length);
    return genreFills.fills[randomIndex];
  }

  /**
   * Lista todos los géneros disponibles
   * @returns {string[]} Lista de géneros
   */
  function getAvailableGenres() {
    return Object.keys(ARPEGGIATOR_GENRE_PROFILES);
  }

  /**
   * Obtiene información de diagnóstico
   * @returns {Object} Estadísticas
   */
  function getGenreProfilesInfo() {
    return {
      totalGenres: Object.keys(ARPEGGIATOR_GENRE_PROFILES).length,
      arpeggiatorProfiles: Object.keys(ARPEGGIATOR_GENRE_PROFILES).length,
      hihatProfiles: Object.keys(HIHAT_GENRE_PROFILES).length,
      guitarFxProfiles: Object.keys(GUITAR_FX_GENRE_PROFILES).length,
      riffPresets: Object.keys(RIFF_GENRE_PRESETS).length,
      drumFillGenres: Object.keys(tablaFillsCompartida()).length,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const GenreProfiles = {
    // Funciones de acceso
    getArpeggiatorProfile,
    getHihatProfile,
    getGuitarFxProfile,
    getRiffPresets,
    getDrumFills,
    getRandomDrumFill,
    getAvailableGenres,
    getGenreProfilesInfo,

    // Constantes
    ARPEGGIATOR_CONFIG,
    ARPEGGIATOR_GENRE_PROFILES,
    HIHAT_GENRE_PROFILES,
    GUITAR_FX_GENRE_PROFILES,
    RIFF_GENRE_PRESETS,
  };

  // Exportación dual
  window.GenreProfiles = GenreProfiles;

  // Compatibilidad con constantes globales
  // export retirado (consolidación duplicados): fuente única gana por orden de carga; const local se conserva para uso interno. Ver scripts/audit/find-duplicate-globals.js
  // export retirado (auditoría 2026-07-08): la fuente única exporta la real; exportar el proxy diferido causaría recursión.
  // exports retirados (lote colisiones 2026-07-09): HIHAT_GENRE_PROFILES (gana
  // ui-configs.js, 25 claves vs 23 aquí), GUITAR_FX_GENRE_PROFILES (gana
  // fx-configs.js) y RIFF_GENRE_PRESETS (gana misc-fx.js) — copias RANCIAS
  // pisadas por orden de carga; el único lector externo (garageband-features-
  // subsystem) lee las globales ganadoras. Las const locales solo alimentan
  // getters/namespace SIN consumidores (GenreProfiles: nadie lo usa).

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GenreProfiles;
  }

  console.log('[GenreProfiles] Módulo cargado');

})();
