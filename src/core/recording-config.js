/**
 * ============================================================================
 *  NEON GRID MIXER - Recording Configuration
 * ============================================================================
 *  Configuración para grabación, Flex Pitch y Groove Track.
 *
 *  Responsabilidades:
 *  - Configuración de Flex Pitch (corrección de tono)
 *  - Configuración de grabación multipista
 *  - Configuración de Groove Track (alineación rítmica)
 *  - Rangos de frecuencia por instrumento
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // FLEX PITCH CONFIG
  // ============================================

  /**
   * Configuración de Flex Pitch (corrección de tono nota por nota)
   */
  const FLEX_PITCH_CONFIG = {
    detectionModes: ["auto", "manual"],
    correctionStrength: { min: 0, max: 100, default: 50 },
    pitchDrift: { min: 0, max: 100, default: 0 },
    vibratoAmount: { min: 0, max: 100, default: 100 },
    formantShift: { min: -12, max: 12, default: 0 },
    scales: ["chromatic", "major", "minor", "pentatonic", "blues", "custom"]
  };

  // ============================================
  // RECORDING CONFIG
  // ============================================

  /**
   * Configuración de grabación multipista
   */
  const RECORDING_CONFIG = {
    maxTracks: 255,
    sampleRate: 44100,
    bitDepth: 24,
    exportFormats: ["aac", "mp3", "aiff", "wav"],
    multiTakeEnabled: true,
    punchInOut: true,
    countIn: { bars: 1, enabled: true },
    metronome: { volume: 0.7, tone: "click" }
  };

  // ============================================
  // GROOVE TRACK CONFIG
  // ============================================

  /**
   * Configuración de Groove Track (alineación rítmica)
   */
  const GROOVE_TRACK_CONFIG = {
    enabled: false,
    referenceTrack: null,
    followStrength: { min: 0, max: 100, default: 75 },
    quantizeStrength: { min: 0, max: 100, default: 50 }
  };

  // ============================================
  // INSTRUMENT FREQUENCY RANGES
  // ============================================

  /**
   * Rangos de frecuencia por instrumento (para análisis de mezcla)
   */
  const INSTRUMENT_FREQUENCY_RANGES = {
    kick: { low: 40, mid: 80, high: 200, peak: 60 },
    snare: { low: 150, mid: 250, high: 5000, peak: 200 },
    hihat: { low: 3000, mid: 8000, high: 16000, peak: 10000 },
    clap: { low: 500, mid: 2000, high: 8000, peak: 1500 },
    bass: { low: 40, mid: 100, high: 400, peak: 80 },
    synth: { low: 200, mid: 2000, high: 10000, peak: 1000 },
    pad: { low: 100, mid: 500, high: 5000, peak: 300 },
    lead: { low: 500, mid: 3000, high: 12000, peak: 2000 },
    // Rescatados de la copia muerta de smart-mixer.js (auditoría 2026-07-08: el
    // módulo SmartMixer entero está muerto — frequency-analysis pisa sus exports
    // y nadie lo llama): sin estos, la ruta viva (getInstrumentFrequencyRange)
    // devolvía null para estos instrumentos.
    piano: { low: 80, mid: 500, high: 8000, peak: 440 },
    guitar: { low: 80, mid: 800, high: 5000, peak: 400 },
    strings: { low: 200, mid: 1000, high: 8000, peak: 800 },
    brass: { low: 150, mid: 1500, high: 8000, peak: 1000 },
    vocal: { low: 100, mid: 2000, high: 8000, peak: 1500 },
  };

  /**
   * Conflictos de frecuencia conocidos y soluciones
   */
  const FREQUENCY_CONFLICTS = {
    'kick_bass': {
      description: 'Kick y Bass compiten en sub-bajos',
      solution: 'sidechain',
      eqCut: { target: 'bass', frequency: 60, gain: -3, q: 2 },
    },
    'snare_clap': {
      description: 'Snare y Clap compiten en medios',
      solution: 'timing',
      eqCut: { target: 'clap', frequency: 200, gain: -2, q: 1.5 },
    },
    'hihat_synth': {
      description: 'Hi-hat y Synth compiten en altos',
      solution: 'eq',
      eqCut: { target: 'synth', frequency: 8000, gain: -2, q: 1 },
    },
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene la configuración de Flex Pitch
   * @returns {Object} Configuración
   */
  function getFlexPitchConfig() {
    return { ...FLEX_PITCH_CONFIG };
  }

  /**
   * Obtiene la configuración de grabación
   * @returns {Object} Configuración
   */
  function getRecordingConfig() {
    return { ...RECORDING_CONFIG };
  }

  /**
   * Obtiene la configuración de Groove Track
   * @returns {Object} Configuración
   */
  function getGrooveTrackConfig() {
    return { ...GROOVE_TRACK_CONFIG };
  }

  /**
   * Obtiene el rango de frecuencias de un instrumento
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|null} Rango de frecuencias
   */
  function getInstrumentFrequencyRange(instrumentId) {
    return INSTRUMENT_FREQUENCY_RANGES[instrumentId] || null;
  }

  /**
   * Verifica si hay conflicto de frecuencia entre dos instrumentos
   * @param {string} instrument1 - Primer instrumento
   * @param {string} instrument2 - Segundo instrumento
   * @returns {Object|null} Información del conflicto
   */
  function checkFrequencyConflict(instrument1, instrument2) {
    const key1 = `${instrument1}_${instrument2}`;
    const key2 = `${instrument2}_${instrument1}`;
    return FREQUENCY_CONFLICTS[key1] || FREQUENCY_CONFLICTS[key2] || null;
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  function getRecordingConfigInfo() {
    return {
      flexPitchScales: FLEX_PITCH_CONFIG.scales.length,
      recordingFormats: RECORDING_CONFIG.exportFormats,
      instrumentsWithRanges: Object.keys(INSTRUMENT_FREQUENCY_RANGES),
      knownConflicts: Object.keys(FREQUENCY_CONFLICTS),
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const RecordingConfig = {
    // Constantes
    FLEX_PITCH_CONFIG,
    RECORDING_CONFIG,
    GROOVE_TRACK_CONFIG,
    INSTRUMENT_FREQUENCY_RANGES,
    FREQUENCY_CONFLICTS,

    // Funciones de consulta
    getFlexPitchConfig,
    getRecordingConfig,
    getGrooveTrackConfig,
    getInstrumentFrequencyRange,
    checkFrequencyConflict,

    // Diagnóstico
    getRecordingConfigInfo,
  };

  // Exportación dual
  window.RecordingConfig = RecordingConfig;

  // Compatibilidad con constantes globales
  window.FLEX_PITCH_CONFIG = FLEX_PITCH_CONFIG;
  window.RECORDING_CONFIG = RECORDING_CONFIG;
  window.GROOVE_TRACK_CONFIG = GROOVE_TRACK_CONFIG;
  window.INSTRUMENT_FREQUENCY_RANGES = INSTRUMENT_FREQUENCY_RANGES;
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (FREQUENCY_CONFLICTS)

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RecordingConfig;
  }

  console.log('[RecordingConfig] Módulo cargado');

})();
