/**
 * ============================================================================
 *  NEON GRID MIXER - Instrument Tuning
 * ============================================================================
 *  Configuraciones de ajuste de instrumentos para Auto Composer.
 *
 *  Responsabilidades:
 *  - Tuning de bancos de instrumentos
 *  - Tuning de instrumentos por género
 *  - Mapeo de géneros a bancos de instrumentos
 *  - Estadísticas de reproducción
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // INSTRUMENT BANK TUNING
  // ============================================

  /**
   * Ajustes de reproducción por banco de instrumento
   * minVol: Volumen mínimo
   * scMax: Máximo de sidechain
   * reverb: Cantidad de reverb
   * sampleLength: Longitud de sample
   * samplePunch: Punch/ataque
   * sampleHumanize: Humanización
   * presetFallback: Preset de respaldo si falla el sample
   */
  const AUTO_COMPOSER_INSTRUMENT_BANK_TUNING = {
    "guitar-electric": { minVol: 0.88, scMax: 0.2, reverb: 0.08, sampleLength: 0.54, samplePunch: 0.58, sampleHumanize: 0.1, presetFallback: "guitar-electric-synth" },
    "guitar-spanish": { minVol: 0.84, scMax: 0.3, reverb: 0.2, sampleLength: 0.68, samplePunch: 0.4, sampleHumanize: 0.16, presetFallback: "guitar-spanish-synth" },
    "bass-electric": { minVol: 0.8, scMax: 0.24, reverb: 0.1, sampleLength: 0.66, samplePunch: 0.5, sampleHumanize: 0.12, presetFallback: "sub" },
    "bass-electric-muted": { minVol: 0.8, scMax: 0.24, reverb: 0.08, sampleLength: 0.5, samplePunch: 0.55, sampleHumanize: 0.12, presetFallback: "sub" },
    trumpet: { minVol: 0.82, scMax: 0.20, reverb: 0.18, sampleLength: 0.68, samplePunch: 0.46, sampleHumanize: 0.14, presetFallback: "lead" },
    violin: { minVol: 0.76, scMax: 0.24, reverb: 0.28, sampleLength: 0.78, samplePunch: 0.22, sampleHumanize: 0.18, presetFallback: "violin" },
    cello: { minVol: 0.78, scMax: 0.22, reverb: 0.24, sampleLength: 0.82, samplePunch: 0.26, sampleHumanize: 0.14, presetFallback: "cello" },
    "accordion-real": { minVol: 0.8, scMax: 0.26, reverb: 0.22, sampleLength: 0.72, samplePunch: 0.24, sampleHumanize: 0.16, presetFallback: "organ" },
    rhodes: { minVol: 0.78, scMax: 0.22, reverb: 0.32, sampleLength: 0.72, samplePunch: 0.28, sampleHumanize: 0.12, presetFallback: "pad" },
    wurlitzer: { minVol: 0.8, scMax: 0.24, reverb: 0.26, sampleLength: 0.64, samplePunch: 0.32, sampleHumanize: 0.14, presetFallback: "organ" },
    viola: { minVol: 0.76, scMax: 0.22, reverb: 0.3, sampleLength: 0.8, samplePunch: 0.2, sampleHumanize: 0.16, presetFallback: "violin" },
    "upright-bass": { minVol: 0.82, scMax: 0.2, reverb: 0.18, sampleLength: 0.7, samplePunch: 0.38, sampleHumanize: 0.18, presetFallback: "sub" },
    flute: { minVol: 0.74, scMax: 0.26, reverb: 0.35, sampleLength: 0.58, samplePunch: 0.22, sampleHumanize: 0.2, presetFallback: "lead" },
    clarinet: { minVol: 0.76, scMax: 0.24, reverb: 0.28, sampleLength: 0.62, samplePunch: 0.26, sampleHumanize: 0.18, presetFallback: "lead" },
    oboe: { minVol: 0.74, scMax: 0.22, reverb: 0.3, sampleLength: 0.6, samplePunch: 0.24, sampleHumanize: 0.16, presetFallback: "lead" },
    conga: { minVol: 0.84, scMax: 0.18, reverb: 0.14, sampleLength: 0.32, samplePunch: 0.72, sampleHumanize: 0.22, presetFallback: "pluck" },
    bongo: { minVol: 0.82, scMax: 0.16, reverb: 0.12, sampleLength: 0.24, samplePunch: 0.76, sampleHumanize: 0.24, presetFallback: "pluck" },
    djembe: { minVol: 0.86, scMax: 0.2, reverb: 0.16, sampleLength: 0.42, samplePunch: 0.68, sampleHumanize: 0.2, presetFallback: "pluck" },
    tabla: { minVol: 0.8, scMax: 0.18, reverb: 0.18, sampleLength: 0.36, samplePunch: 0.7, sampleHumanize: 0.22, presetFallback: "bell" },
    timpani: { minVol: 0.88, scMax: 0.22, reverb: 0.28, sampleLength: 0.68, samplePunch: 0.58, sampleHumanize: 0.14, presetFallback: "sub" },
    choir: { minVol: 0.72, scMax: 0.2, reverb: 0.42, sampleLength: 0.88, samplePunch: 0.14, sampleHumanize: 0.2, presetFallback: "pad" },
  };

  // ============================================
  // GENRE INSTRUMENT TUNING
  // ============================================

  /**
   * Ajustes de instrumentos específicos por género
   * minVol: Volumen mínimo del género
   * scMax: Máximo de sidechain
   * reverbMul: Multiplicador de reverb
   * strumGateMul: Multiplicador de gate de rasgueo
   * strumSpreadMul: Multiplicador de spread de rasgueo
   * accentMul: Multiplicador de acentos
   */
  const AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING = {
    reggae: { minVol: 0.88, scMax: 0.24, reverbMul: 1.04, strumGateMul: 0.9, strumSpreadMul: 1.06, accentMul: 1.1 },
    ska: { minVol: 0.86, scMax: 0.25, reverbMul: 1.02, strumGateMul: 0.92, strumSpreadMul: 1.04, accentMul: 1.08 },
    rock: { minVol: 0.84, scMax: 0.24, reverbMul: 0.96, strumGateMul: 0.98, strumSpreadMul: 0.94, accentMul: 1.08 },
    punk: { minVol: 0.86, scMax: 0.22, reverbMul: 0.9, strumGateMul: 0.84, strumSpreadMul: 0.9, accentMul: 1.12 },
    metal: { minVol: 0.88, scMax: 0.2, reverbMul: 0.88, strumGateMul: 0.78, strumSpreadMul: 0.86, accentMul: 1.14 },
    pop: { minVol: 0.82, scMax: 0.24, reverbMul: 1.05, strumGateMul: 1.02, strumSpreadMul: 0.98, accentMul: 1.04 },
    reggaeton: { minVol: 0.8, scMax: 0.32, reverbMul: 0.92, strumGateMul: 0.9, strumSpreadMul: 0.96, accentMul: 1.05 },
    afrobeats: { minVol: 0.8, scMax: 0.3, reverbMul: 1.02, strumGateMul: 0.94, strumSpreadMul: 1.04, accentMul: 1.07 },
    synthwave: { minVol: 0.78, scMax: 0.28, reverbMul: 1.1, strumGateMul: 1.06, strumSpreadMul: 1.04, accentMul: 1.02 },
    drill: { minVol: 0.82, scMax: 0.24, reverbMul: 0.9, strumGateMul: 0.86, strumSpreadMul: 0.9, accentMul: 1.08 },
    jazz: { minVol: 0.76, scMax: 0.2, reverbMul: 1.18, strumGateMul: 1.12, strumSpreadMul: 1.08, accentMul: 0.92 },
    soul: { minVol: 0.78, scMax: 0.22, reverbMul: 1.14, strumGateMul: 1.08, strumSpreadMul: 1.04, accentMul: 0.96 },
    funk: { minVol: 0.84, scMax: 0.26, reverbMul: 0.94, strumGateMul: 0.88, strumSpreadMul: 0.92, accentMul: 1.16 },
    latin: { minVol: 0.86, scMax: 0.28, reverbMul: 1.0, strumGateMul: 0.86, strumSpreadMul: 1.08, accentMul: 1.12 },
    salsa: { minVol: 0.88, scMax: 0.3, reverbMul: 0.98, strumGateMul: 0.84, strumSpreadMul: 1.1, accentMul: 1.14 },
    bossanova: { minVol: 0.74, scMax: 0.18, reverbMul: 1.2, strumGateMul: 1.14, strumSpreadMul: 1.06, accentMul: 0.88 },
    classical: { minVol: 0.7, scMax: 0.16, reverbMul: 1.28, strumGateMul: 1.18, strumSpreadMul: 1.02, accentMul: 0.84 },
    orchestral: { minVol: 0.72, scMax: 0.18, reverbMul: 1.32, strumGateMul: 1.16, strumSpreadMul: 1.04, accentMul: 0.86 },
    world: { minVol: 0.84, scMax: 0.26, reverbMul: 1.06, strumGateMul: 0.92, strumSpreadMul: 1.06, accentMul: 1.08 },
    indian: { minVol: 0.8, scMax: 0.24, reverbMul: 1.12, strumGateMul: 0.96, strumSpreadMul: 1.08, accentMul: 1.02 },
    nativeamerican: { minVol: 0.8, scMax: 0.2, reverbMul: 1.18, strumGateMul: 0.96, strumSpreadMul: 1.08, accentMul: 1.0 },
    cinematic: { minVol: 0.74, scMax: 0.2, reverbMul: 1.36, strumGateMul: 1.2, strumSpreadMul: 1.04, accentMul: 0.9 },
    newage: { minVol: 0.72, scMax: 0.18, reverbMul: 1.28, strumGateMul: 1.16, strumSpreadMul: 1.06, accentMul: 0.86 },
  };

  // ============================================
  // GENRE TO INSTRUMENT BANKS MAPPING
  // ============================================

  /**
   * Mapeo de géneros a bancos de instrumentos reales recomendados
   * Define qué instrumentos suenan bien para cada género
   */
  // AUTO_COMPOSER_GENRE_BANKS: FUENTE ÚNICA en auto-composer-advanced.js
  // (window.AUTO_COMPOSER_GENRE_BANKS). Antes había aquí una COPIA LOCAL que divergía de la
  // de advanced (reggae con guitar-spanish, jazz con sax-tenor, bancos inexistentes...) y
  // alimentaba getGenreBanks con datos viejos. Eliminada → se lee del global vivo.
  const getGenreBanksTable = () => (window.AUTO_COMPOSER_GENRE_BANKS || {});

  // ============================================
  // PLAYBACK STATISTICS
  // ============================================

  // instrumentPlaybackStats: clúster ELIMINADO (2026-07-04). Era una copia paralela
  // SIEMPRE A CERO: las stats reales las escribe trigger-one-shot en el const de app.js
  // (chivato quienSono); los recorders de aquí no tenían ningún llamador.

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene el tuning de un banco de instrumento
   * @param {string} bankId - ID del banco
   * @returns {Object|null} Configuración de tuning
   */
  function getInstrumentBankTuning(bankId) {
    return AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[bankId] || null;
  }

  /**
   * Obtiene el tuning de instrumentos para un género
   * @param {string} genre - ID del género
   * @returns {Object|null} Configuración de tuning
   */
  function getGenreInstrumentTuning(genre) {
    return AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING[genre] || null;
  }

  /**
   * Obtiene los bancos de instrumentos recomendados para un género
   * @param {string} genre - ID del género
   * @returns {string[]} Lista de IDs de bancos
   */
  function getGenreBanks(genre) {
    const T = getGenreBanksTable();
    return T[genre] || T.mixed || [];
  }

  /**
   * Obtiene un banco aleatorio para un género
   * @param {string} genre - ID del género
   * @returns {string} ID del banco
   */
  function getRandomGenreBank(genre) {
    const banks = getGenreBanks(genre);
    return banks[Math.floor(Math.random() * banks.length)];
  }

  /**
   * Lista todos los géneros con tuning definido
   * @returns {string[]} Lista de géneros
   */
  function getGenresWithTuning() {
    return Object.keys(AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING);
  }

  /**
   * Lista todos los bancos con tuning definido
   * @returns {string[]} Lista de bancos
   */
  function getBanksWithTuning() {
    return Object.keys(AUTO_COMPOSER_INSTRUMENT_BANK_TUNING);
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  function getInstrumentTuningInfo() {
    return {
      banksWithTuning: Object.keys(AUTO_COMPOSER_INSTRUMENT_BANK_TUNING).length,
      genresWithTuning: Object.keys(AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING).length,
      genresWithBanks: Object.keys(getGenreBanksTable()).length,
      // Las stats REALES las escribe trigger-one-shot en el const global de app.js. Cuando
      // se eliminó el clúster paralelo de este fichero (07-04, era una copia siempre a cero)
      // se quedó aquí la llamada a su getter → ReferenceError en cuanto alguien pedía el
      // informe de tuning. Ahora se lee el global real, con guarda por si no está.
      playbackStats: (typeof instrumentPlaybackStats !== 'undefined') ? instrumentPlaybackStats : null,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const InstrumentTuning = {
    // Constantes
    AUTO_COMPOSER_INSTRUMENT_BANK_TUNING,
    AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING,
    get AUTO_COMPOSER_GENRE_BANKS() { return window.AUTO_COMPOSER_GENRE_BANKS || {}; },

    // Funciones de consulta
    getInstrumentBankTuning,
    getGenreInstrumentTuning,
    getGenreBanks,
    getRandomGenreBank,
    getGenresWithTuning,
    getBanksWithTuning,

    // Diagnóstico
    getInstrumentTuningInfo,
  };

  // Exportación dual
  window.InstrumentTuning = InstrumentTuning;

  // NOTA: AUTO_COMPOSER_INSTRUMENT_BANK_TUNING / GENRE_INSTRUMENT_TUNING /
  // GENRE_BANKS NO se publican aquí: la fuente única es src/config/
  // auto-composer-advanced.js (carga después y antes pisaba estas con valores
  // divergentes). Estas copias locales solo alimentan getGenreBanks/
  // getGenreInstrumentTuning de este módulo, que no se usan fuera de él.

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = InstrumentTuning;
  }

  console.log('[InstrumentTuning] Módulo cargado');

})();
