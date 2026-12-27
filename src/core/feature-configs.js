/**
 * ============================================================================
 *  NEON GRID MIXER - Feature Configs
 * ============================================================================
 *  Configuraciones de características principales del DAW.
 *
 *  Responsabilidades:
 *  - Configuración de Live Loops
 *  - Configuración de Beat Sequencer
 *  - Configuración de Remix FX
 *  - Configuración de Flex Pitch
 *  - Configuración de Grabación
 *  - Configuración de Groove Track
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // LIVE LOOPS
  // ============================================

  /**
   * Configuración de Live Loops (cuadrícula estilo Ableton)
   */
  const LIVE_LOOPS_CONFIG = {
    gridSize: { rows: 8, columns: 8 },
    timeSnap: ["1bar", "1/2bar", "1/4", "1/8", "off"],
    templates: ["EDM", "Hip Hop", "Dubstep", "Rock", "Pop", "Latin", "Jazz", "Ambient"],
    cellStates: ["empty", "loaded", "playing", "queued", "recording"],
    sceneColors: [
      "#FF6B35", "#4ECDC4", "#9B59B6", "#F1C40F",
      "#E74C3C", "#3498DB", "#2ECC71", "#8E44AD"
    ],
    maxCellDuration: 8, // bars
    defaultQuantize: "1bar",
  };

  // ============================================
  // REMIX FX
  // ============================================

  /**
   * Configuración de Remix FX (efectos DJ en tiempo real)
   */
  const REMIX_FX_CONFIG = {
    effects: {
      filter: {
        name: "Filter",
        icon: "🎚️",
        type: "xy",
        params: { frequency: [20, 20000], resonance: [0, 20] }
      },
      repeater: {
        name: "Repeater",
        icon: "🔁",
        type: "button",
        divisions: ["1/2", "1/4", "1/8", "1/16", "1/32"]
      },
      orbit: {
        name: "Orbit",
        icon: "🌀",
        type: "xy",
        params: { rate: [0.1, 20], depth: [0, 1] }
      },
      reverse: {
        name: "Reverse",
        icon: "⏪",
        type: "button"
      },
      scratch: {
        name: "Scratch",
        icon: "💿",
        type: "xy",
        params: { position: [-1, 1], speed: [0, 2] }
      },
      downsample: {
        name: "Downsample",
        icon: "📉",
        type: "slider",
        params: { bits: [1, 16], rate: [100, 44100] }
      },
      gater: {
        name: "Gater",
        icon: "🚪",
        type: "button",
        divisions: ["1/4", "1/8", "1/16", "1/32"]
      },
      killswitch: {
        name: "Kill Switch",
        icon: "⚡",
        type: "xy",
        params: { rate: [1, 32], pattern: ["toggle", "rhythmic", "random"] },
        description: "Rhythmic kill switch effect (pickup toggle stutter)"
      }
    }
  };

  // ============================================
  // BEAT SEQUENCER
  // ============================================

  /**
   * Configuración del Beat Sequencer (TR-808/909 style)
   */
  // Tabla local ELIMINADA (auditoría 2026-07-08): esta copia quedaba PISADA
  // por la de src/config/ui-configs.js (carga última) y su contenido rico
  // (cr78/sp1200/stepOptions) era inalcanzable — ya fusionado allí. Lectura
  // en diferido para los helpers internos.
  const BEAT_SEQUENCER_CONFIG = new Proxy({}, { get: (_o, clave) => (window.BEAT_SEQUENCER_CONFIG || {})[clave] });

  // ============================================
  // FLEX PITCH
  // ============================================

  // FLEX_PITCH_CONFIG: copia idéntica ELIMINADA (2026-07-05) — fuente única en
  // src/core/recording-config.js (exporta window.FLEX_PITCH_CONFIG; carga después).

  // ============================================
  // RECORDING
  // ============================================

  // RECORDING_CONFIG: copia idéntica ELIMINADA — ídem (fuente única recording-config.js).

  // ============================================
  // GROOVE TRACK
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
  // SMART INSTRUMENTS
  // ============================================

  /**
   * Configuración de Smart Instruments
   */
  const SMART_INSTRUMENTS_CONFIG = {
    autoChord: true,
    scaleSnap: true,
    velocitySensitivity: { min: 0, max: 100, default: 80 },
    strumSpeed: { min: 10, max: 200, default: 50 },
    modes: ["keyboard", "chord-strips", "guitar-frets", "drum-pads"]
  };

  // ============================================
  // SPATIAL AUDIO
  // ============================================

  /**
   * Configuración de Spatial Audio 3D
   */
  const SPATIAL_AUDIO_CONFIG = {
    enabled: false,
    mode: "stereo", // "stereo", "binaural", "surround"
    listenerPosition: { x: 0, y: 0, z: 0 },
    roomSize: { small: 0.3, medium: 0.5, large: 0.8 },
    hrtfEnabled: true
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene la configuración de un kit de batería
   * @param {string} kitId - ID del kit ('808', '909', etc.)
   * @returns {Object|null} Configuración del kit
   */
  function getBeatSequencerKit(kitId) {
    return BEAT_SEQUENCER_CONFIG.kits[kitId] || null;
  }

  /**
   * Obtiene la configuración de un efecto de Remix FX
   * @param {string} effectId - ID del efecto
   * @returns {Object|null} Configuración del efecto
   */
  function getRemixFxEffect(effectId) {
    return REMIX_FX_CONFIG.effects[effectId] || null;
  }

  /**
   * Lista todos los kits de batería disponibles
   * @returns {string[]} IDs de los kits
   */
  function getAvailableDrumKits() {
    return Object.keys(BEAT_SEQUENCER_CONFIG.kits);
  }

  /**
   * Lista todos los efectos de Remix FX disponibles
   * @returns {string[]} IDs de los efectos
   */
  function getAvailableRemixFxEffects() {
    return Object.keys(REMIX_FX_CONFIG.effects);
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas
   */
  function getFeatureConfigsInfo() {
    return {
      liveLoops: {
        gridSize: LIVE_LOOPS_CONFIG.gridSize,
        templates: LIVE_LOOPS_CONFIG.templates.length
      },
      beatSequencer: {
        kits: Object.keys(BEAT_SEQUENCER_CONFIG.kits).length,
        maxSteps: BEAT_SEQUENCER_CONFIG.maxSteps
      },
      remixFx: {
        effects: Object.keys(REMIX_FX_CONFIG.effects).length
      },
      recording: {
        maxTracks: window.RECORDING_CONFIG?.maxTracks,
        formats: window.RECORDING_CONFIG?.exportFormats
      }
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const FeatureConfigs = {
    // Configuraciones
    LIVE_LOOPS_CONFIG,
    REMIX_FX_CONFIG,
    BEAT_SEQUENCER_CONFIG,
    get FLEX_PITCH_CONFIG() { return window.FLEX_PITCH_CONFIG; },
    get RECORDING_CONFIG() { return window.RECORDING_CONFIG; },
    GROOVE_TRACK_CONFIG,
    SMART_INSTRUMENTS_CONFIG,
    SPATIAL_AUDIO_CONFIG,

    // Funciones de utilidad
    getBeatSequencerKit,
    getRemixFxEffect,
    getAvailableDrumKits,
    getAvailableRemixFxEffects,
    getFeatureConfigsInfo,
  };

  // Exportación dual
  window.FeatureConfigs = FeatureConfigs;

  // Compatibilidad con constantes globales
  window.LIVE_LOOPS_CONFIG = LIVE_LOOPS_CONFIG;
  // export retirado (lote colisiones 2026-07-09): REMIX_FX_CONFIG — copia
  // RANCIA pisada por effects-guitar.js; los getters locales (getRemixEffect…)
  // no tienen consumidores externos.
  // export retirado (auditoría 2026-07-08): la fuente única es ui-configs.js.
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (GROOVE_TRACK_CONFIG)

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeatureConfigs;
  }

  console.log('[FeatureConfigs] Módulo cargado');

})();
