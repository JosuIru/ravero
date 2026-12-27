/**
 * ============================================================================
 *  NEON GRID MIXER - Real Sampler Configuration
 * ============================================================================
 *  Configuración avanzada de samplers de instrumentos reales.
 *
 *  Responsabilidades:
 *  - Identidad de instrumentos por género
 *  - Bancos de samples por sección
 *  - Sensación de banda real por género
 *  - Presets de reproducción de instrumentos
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES DE BANCOS
  // ============================================

  const DEFAULT_REAL_SAMPLER_BANK = "guitar-spanish";
  const DEFAULT_REAL_SAMPLER_BANK_FALLBACK = "accordion-real";

  // ============================================
  // GENRE INSTRUMENT IDENTITY
  // ============================================

  /**
   * Identidad de instrumentos por género
   * Define el banco primario, fallback y ajustes de volumen/sidechain
   */
  const AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY = {
    // Skank ska/reggae = guitarra eléctrica LIMPIA (coherente con app.js y advanced.js).
    reggae: { primaryBank: "guitar-electric-clean", fallbackPreset: "guitar", minVol: 0.88, scMax: 0.24 },
    ska: { primaryBank: "guitar-electric-clean", fallbackPreset: "guitar", minVol: 0.86, scMax: 0.25 },
    rock: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.84, scMax: 0.24 },
    punk: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.86, scMax: 0.22 },
    metal: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.88, scMax: 0.2 },
    pop: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.82, scMax: 0.24 },
    dark: { fallbackPreset: "darkpad", minVol: 0.82, scMax: 0.2 },
    // trance: SIN primaryBank acustico → lead synth supersaw (coherente con la fuente
    // unica en auto-composer-advanced.js). Esta copia local NO se publica a window.
    trance: { fallbackPreset: "supersaw", minVol: 0.8, scMax: 0.24 },
    goa: { fallbackPreset: "supersaw", minVol: 0.82, scMax: 0.24 },
    ambient: { primaryBank: "cello", fallbackPreset: "cello", minVol: 0.78, scMax: 0.24 },
    synthwave: { fallbackPreset: "supersaw", minVol: 0.8, scMax: 0.26 },
    drill: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.82, scMax: 0.24 },
    trap: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.8, scMax: 0.26 },
    dubstep: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.82, scMax: 0.24 },
    drumandbass: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.82, scMax: 0.24 },
    dnb: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.82, scMax: 0.24 },
    mixed: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.78, scMax: 0.22 },
    techno: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.8, scMax: 0.24 },
    hardtechno: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.82, scMax: 0.22 },
    // Géneros adicionales
    jazz: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.78, scMax: 0.22 },
    soul: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.8, scMax: 0.24 },
    funk: { primaryBank: "rhodes", fallbackPreset: "organ", minVol: 0.84, scMax: 0.26 },
    latin: { primaryBank: "conga", fallbackPreset: "pluck", minVol: 0.86, scMax: 0.28 },
    salsa: { primaryBank: "trumpet", fallbackPreset: "lead", minVol: 0.86, scMax: 0.26 },
    bossanova: { primaryBank: "guitar-spanish", fallbackPreset: "guitar-spanish-synth", minVol: 0.76, scMax: 0.2 },
    classical: { primaryBank: "violin", fallbackPreset: "violin", minVol: 0.72, scMax: 0.18 },
    orchestral: { primaryBank: "violin", fallbackPreset: "violin", minVol: 0.74, scMax: 0.2 },
    world: { primaryBank: "conga", fallbackPreset: "pluck", minVol: 0.84, scMax: 0.26 },
    afrobeats: { primaryBank: "conga", fallbackPreset: "pluck", minVol: 0.86, scMax: 0.28 },
    indian: { primaryBank: "saz", fallbackPreset: "pluck", minVol: 0.8, scMax: 0.24, altPresets: ["flute", "violin"] },
    nativeamerican: { primaryBank: "transverse-flute", fallbackPreset: "flute", minVol: 0.8, scMax: 0.2, altPresets: ["flute", "kalimba"] },
    cinematic: { primaryBank: "cello", fallbackPreset: "pad", minVol: 0.76, scMax: 0.2 },
    newage: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.74, scMax: 0.2 },
  };

  // ============================================
  // SECTION REAL BANKS
  // ============================================

  /**
   * Bancos de samples reales por sección para cada género
   */
  // AUTO_COMPOSER_SECTION_REAL_BANKS: definicion unica consolidada en src/config/instrument-configs.js
  // (esta copia se elimino; se exportaba a window pero la pisaba el orden de carga).

  /**
   * Fallback a synth cuando no hay samples reales
   */
  // FUENTE ÚNICA VIVA (unificación 2026-07-04): contenido EFECTIVO trasplantado de
  // app.js (const base + Object.assign que la extendía a 15 géneros y pisaba las 4
  // claves base). La copia de 4 géneros que había aquí era la rancia sin lectores.
  const AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS = {
    rock: ["guitar", "guitar-electric-synth", "organ"],
    punk: ["guitar", "guitar-electric-synth", "organ"],
    metal: ["guitar", "guitar-electric-synth", "organ"],
    hardcore: ["guitar", "guitar-electric-synth", "organ"],
    hardrock: ["guitar", "guitar-electric-synth", "organ"],
    funkrock: ["guitar", "organ", "guitar-electric-synth"],
    grunge: ["guitar", "guitar-electric-synth", "organ"],
    blues: ["guitar", "organ", "piano-grand"],
    reggae: ["guitar", "organ", "guitar-spanish-synth"],
    ska: ["guitar", "organ", "guitar-spanish-synth"],
    pop: ["guitar", "organ", "guitar-electric-synth"],
    reggaeton: ["sub", "guitar-spanish-synth", "lead"],
    afrobeats: ["guitar-spanish-synth", "organ", "lead"],
    synthwave: ["violin", "organ", "supersaw"],
    drill: ["sub", "cello", "lead"],
  };

  // ============================================
  // REAL BAND FEEL
  // ============================================

  /**
   * Sensación de banda real por género
   * Controla swing, humanización y ajustes de samples
   *
   * ⚠️ NO ES LA FUENTE VIVA. Esta copia la PISA src/config/auto-composer-advanced.js (carga
   * después y reexporta window.AUTO_COMPOSER_REAL_BAND_FEEL). Editar aquí NO tiene efecto en el
   * runtime salvo en getBandFeel() — que además está MUERTO (0 callers). Fuente única = auto-composer-advanced.js.
   */
  const AUTO_COMPOSER_REAL_BAND_FEEL = {
    rock: {
      swing: 0.09,
      humanize: 0.045,
      instrumentVol: 0.78,
      sample: { humanize: 0.18, length: 0.76, punch: 0.28, roundRobin: 4 },
    },
    punk: {
      swing: 0.05,
      humanize: 0.03,
      instrumentVol: 0.82,
      sample: { humanize: 0.14, length: 0.66, punch: 0.4, roundRobin: 4 },
    },
    reggae: {
      swing: 0.17,
      humanize: 0.065,
      instrumentVol: 0.84,
      sample: { humanize: 0.19, length: 0.72, punch: 0.34, roundRobin: 4 },
    },
    ska: {
      swing: 0.12,
      humanize: 0.055,
      instrumentVol: 0.86,
      sample: { humanize: 0.17, length: 0.68, punch: 0.38, roundRobin: 4 },
    },
    metal: {
      swing: 0.02,
      humanize: 0.025,
      instrumentVol: 0.85,
      sample: { humanize: 0.10, length: 0.55, punch: 0.55, roundRobin: 3 },
    },
    afrobeats: {
      swing: 0.18,
      humanize: 0.10,
      instrumentVol: 0.82,
      sample: { humanize: 0.22, length: 0.78, punch: 0.26, roundRobin: 4 },
    },
    synthwave: {
      swing: 0.06,
      humanize: 0.04,
      instrumentVol: 0.78,
      sample: { humanize: 0.12, length: 0.80, punch: 0.22, roundRobin: 2 },
    },
  };

  /**
   * Ajustes de sensación por tipo de sección.
   * FUENTE ÚNICA (el lector real es apply-band-realism.js vía window.*).
   * OJO: app.js tenía una copia MUERTA con volMul tuneados al alza (verse 1.0,
   * build 1.02, drop 1.04, break 0.96 — "reducir diferencias de volumen entre
   * secciones") que NADIE leía; eliminada sin adoptar los valores para no
   * cambiar el sonido sin oírlo. Si las secciones suenan desparejas, probar
   * esos valores AQUÍ.
   */
  const AUTO_COMPOSER_REAL_BAND_SECTION_FEEL = {
    verse: { volMul: 0.96, punchMul: 0.92, lengthMul: 1.04, swingMul: 1, humanizeMul: 1.04 },
    build: { volMul: 1, punchMul: 1.02, lengthMul: 0.98, swingMul: 0.97, humanizeMul: 1 },
    drop: { volMul: 1.06, punchMul: 1.08, lengthMul: 0.9, swingMul: 0.92, humanizeMul: 0.92 },
    break: { volMul: 0.9, punchMul: 0.82, lengthMul: 1.1, swingMul: 1.1, humanizeMul: 1.12 },
    loop: { volMul: 1, punchMul: 1, lengthMul: 1, swingMul: 1, humanizeMul: 1 },
  };

  /**
   * Roles por sección (rhythm, lead, bass)
   */
  const AUTO_COMPOSER_REAL_BAND_SECTION_ROLES = {
    rock: {
      verse: { role: "rhythm", banks: ["guitar-electric", "guitar-spanish"] },
      build: { role: "lead", banks: ["guitar-electric", "violin"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "cello"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    punk: {
      verse: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "bass", banks: ["bass-electric"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    reggae: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "accordion"] },
      build: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "accordion", "trumpet"] },
      drop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet", "accordion"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "accordion"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
    },
    ska: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet"] },
      build: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet", "accordion"] },
      drop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet", "accordion"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "accordion"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet"] },
    },
    metal: {
      verse: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      build: { role: "lead", banks: ["guitar-electric", "violin"] },
      drop: { role: "lead", banks: ["guitar-electric", "bass-electric"] },
      break: { role: "rhythm", banks: ["guitar-electric"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    afrobeats: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet"] },
      drop: { role: "lead", banks: ["guitar-spanish", "trumpet", "accordion"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "accordion"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
    },
  };

  // ============================================
  // REAL INSTRUMENT PLAY PRESETS
  // ============================================

  /**
   * Presets de reproducción para cada instrumento real
   * Incluye ajustes de sample y tono
   */
  // Tabla local ELIMINADA (auditoría 2026-07-08): la fuente única es
  // src/config/music-configs.js → window.REAL_INSTRUMENT_PLAY_PRESETS (los 8
  // presets con banco que solo vivían aquí ya están rescatados allí; wurlitzer
  // descartado: sin banco). Lectura en diferido para los helpers internos.
  const REAL_INSTRUMENT_PLAY_PRESETS = new Proxy({}, { get: (_o, clave) => (window.REAL_INSTRUMENT_PLAY_PRESETS || {})[clave], ownKeys: () => Reflect.ownKeys(window.REAL_INSTRUMENT_PLAY_PRESETS || {}), getOwnPropertyDescriptor: (_o, clave) => Object.getOwnPropertyDescriptor(window.REAL_INSTRUMENT_PLAY_PRESETS || {}, clave) });

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene la identidad de instrumento para un género
   * @param {string} genre - Género musical
   * @returns {Object} Identidad del instrumento
   */
  function getGenreInstrumentIdentity(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    return AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[normalizedGenre] ||
           AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY.mixed;
  }

  /**
   * Obtiene los bancos de samples para una sección
   * @param {string} genre - Género musical
   * @param {string} section - Tipo de sección (verse, build, drop, etc.)
   * @returns {string[]} Lista de bancos
   */
  function getSectionBanks(genre, section) {
    const normalizedGenre = String(genre || "rock").toLowerCase();
    // Lee la fuente unica consolidada en src/config/instrument-configs.js (via window).
    const genreBanks = (window.AUTO_COMPOSER_SECTION_REAL_BANKS || {})[normalizedGenre];
    if (!genreBanks) return [];
    const banks = genreBanks[section] || genreBanks.verse || [];
    // MODO SUEÑO: fuera campanas/mallets de la decoración por sección. Ver ingravidez-sleep-mode.js.
    return (typeof window.filtrarBancosSueno === 'function') ? window.filtrarBancosSueno(banks) : banks;
  }

  /**
   * Obtiene la sensación de banda para un género
   * @param {string} genre - Género musical
   * @returns {Object|null} Configuración de sensación
   */
  function getBandFeel(genre) {
    const normalizedGenre = String(genre || "rock").toLowerCase();
    return AUTO_COMPOSER_REAL_BAND_FEEL[normalizedGenre] || null;
  }

  /**
   * Obtiene los ajustes de sensación para una sección
   * @param {string} section - Tipo de sección
   * @returns {Object} Multiplicadores de sensación
   */
  function getSectionFeel(section) {
    return AUTO_COMPOSER_REAL_BAND_SECTION_FEEL[section] ||
           AUTO_COMPOSER_REAL_BAND_SECTION_FEEL.loop;
  }

  /**
   * Obtiene un preset de reproducción de instrumento
   * @param {string} presetKey - Clave del preset
   * @returns {Object|null} Preset de reproducción
   */
  function getInstrumentPlayPreset(presetKey) {
    return REAL_INSTRUMENT_PLAY_PRESETS[presetKey] || null;
  }

  /**
   * Lista todos los presets de instrumentos disponibles
   * @returns {Object[]} Lista de presets con key y label
   */
  function listInstrumentPresets() {
    return Object.entries(REAL_INSTRUMENT_PLAY_PRESETS).map(([key, preset]) => ({
      key,
      label: preset.label,
      bankKey: preset.bankKey,
    }));
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  function getRealSamplerConfigInfo() {
    return {
      genresWithIdentity: Object.keys(AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY).length,
      genresWithSectionBanks: Object.keys(window.AUTO_COMPOSER_SECTION_REAL_BANKS || {}).length,
      genresWithBandFeel: Object.keys(AUTO_COMPOSER_REAL_BAND_FEEL).length,
      instrumentPresets: Object.keys(REAL_INSTRUMENT_PLAY_PRESETS).length,
      sectionTypes: Object.keys(AUTO_COMPOSER_REAL_BAND_SECTION_FEEL),
      defaultBank: DEFAULT_REAL_SAMPLER_BANK,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const RealSamplerConfig = {
    // Constantes
    DEFAULT_REAL_SAMPLER_BANK,
    DEFAULT_REAL_SAMPLER_BANK_FALLBACK,
    AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY,
    AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS,
    AUTO_COMPOSER_REAL_BAND_FEEL,
    AUTO_COMPOSER_REAL_BAND_SECTION_FEEL,
    AUTO_COMPOSER_REAL_BAND_SECTION_ROLES,
    REAL_INSTRUMENT_PLAY_PRESETS,

    // Funciones de consulta
    getGenreInstrumentIdentity,
    getSectionBanks,
    getBandFeel,
    getSectionFeel,
    getInstrumentPlayPreset,
    listInstrumentPresets,

    // Diagnóstico
    getRealSamplerConfigInfo,
  };

  // Exportación dual
  window.RealSamplerConfig = RealSamplerConfig;

  // Compatibilidad con constantes globales
  window.DEFAULT_REAL_SAMPLER_BANK = DEFAULT_REAL_SAMPLER_BANK;
  window.DEFAULT_REAL_SAMPLER_BANK_FALLBACK = DEFAULT_REAL_SAMPLER_BANK_FALLBACK;
  // AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY NO se publica aquí: fuente única en
  // src/config/auto-composer-advanced.js (carga después; esta versión era más
  // pobre — sin minVol/scMax/altPresets — y antes la pisaba sin querer).
  window.AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS = AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS;
  // exports retirados (lote colisiones 2026-07-09): AUTO_COMPOSER_REAL_BAND_FEEL y
  // AUTO_COMPOSER_REAL_BAND_SECTION_ROLES — copias RANCIAS pisadas por
  // auto-composer-advanced.js (11/8 claves vs 7/6 aquí; el comentario de la
  // tabla ya avisaba "editar aquí NO tiene efecto"). SECTION_FEEL sí es de aquí.
  window.AUTO_COMPOSER_REAL_BAND_SECTION_FEEL = AUTO_COMPOSER_REAL_BAND_SECTION_FEEL;
  // NO se exporta REAL_INSTRUMENT_PLAY_PRESETS: la fuente única es music-configs.js
  // (que ya ganaba por orden de carga). La const local de arriba se conserva solo
  // para las funciones internas de este módulo (sampler manual). Ver Fase 1 de la
  // auditoría y scripts/audit/find-duplicate-globals.js.

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RealSamplerConfig;
  }

  console.log('[RealSamplerConfig] Módulo cargado');

})();
