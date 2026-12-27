/**
 * ============================================================================
 *  NEON GRID MIXER - App Constants
 * ============================================================================
 *  Constantes globales de configuración de la aplicación.
 *
 *  Responsabilidades:
 *  - Claves de storage (localStorage/sessionStorage)
 *  - Configuración de tracks y patrones
 *  - Colores y temas
 *  - Definiciones de paneles del workspace
 *  - Configuración de secciones de paneles
 *  - Mapeos de buses de audio
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN DE TRACKS
  // ============================================

  /**
   * Tracks disponibles en el secuenciador
   */
  const TRACKS = ["kick", "snare", "hihat", "bass", "clap"];
  const TRACKS_SET = new Set(TRACKS);

  /**
   * Número de steps por defecto
   */
  const DEFAULT_STEPS = 16;

  /**
   * Steps por beat (16th notes)
   */
  const TRANSPORT_STEPS_PER_BEAT = 4;

  /**
   * Máximo de patrones por track
   */
  const MAX_PATTERNS_PER_TRACK = 16;

  /**
   * Colores para patrones
   */
  const PATTERN_COLORS = [
    "#9affe4", "#ff5d7d", "#ffc857", "#5d9cff",
    "#c77dff", "#5dff8a", "#ff8a5d", "#5ddcff"
  ];

  // ============================================
  // CLAVES DE STORAGE
  // ============================================

  const STORAGE_KEYS = {
    PRESETS: "neon-grid-presets-v1",
    WORKSPACE_UI: "neon-grid-workspace-ui-v1",
    WORKSPACE_LAYOUTS: "neon-grid-workspace-layouts-v1",
    GUIDE_PROGRESS: "neon-grid-guide-progress-v1",
    PROJECT_AUTOSAVE: "neon-grid-project-autosave-v1",
    PROJECT_AUTOSAVE_HISTORY: "neon-grid-project-autosave-history-v1",
    MIDI_MAPPING: "neon-grid-midi-map-v1",
    SHORTCUTS: "neon-grid-shortcuts-v1",
    SHORTCUTS_STRICT: "neon-grid-shortcuts-strict-v1",
    SHORTCUTS_STRICT_AUTOFIX: "neon-grid-shortcuts-strict-autofix-v1",
    UI_THEME: "neon-grid-ui-theme-v1",
    STARTUP_VISUAL_SCENE: "neon-grid-startup-visual-scene-v1",
    PANEL_POPOUT_GEOMETRY: "neon-grid-panel-popout-geometry-v1",
    PERF_TELEMETRY: "neon-grid-perf-telemetry-v1",
    TOOLS_DOCK_WIDTH: "neon-grid-tools-dock-width-v1",
    PATTERN_BANK: "neon-grid-pattern-bank-v1",
    UNDO_HISTORY: "neon-grid-undo-history-v1",
  };

  // Compatibilidad con constantes individuales
  const PRESET_STORAGE_KEY = STORAGE_KEYS.PRESETS;
  const WORKSPACE_UI_STORAGE_KEY = STORAGE_KEYS.WORKSPACE_UI;
  const WORKSPACE_LAYOUTS_STORAGE_KEY = STORAGE_KEYS.WORKSPACE_LAYOUTS;
  const GUIDE_PROGRESS_STORAGE_KEY = STORAGE_KEYS.GUIDE_PROGRESS;
  const PROJECT_AUTOSAVE_STORAGE_KEY = STORAGE_KEYS.PROJECT_AUTOSAVE;
  const PROJECT_AUTOSAVE_HISTORY_STORAGE_KEY = STORAGE_KEYS.PROJECT_AUTOSAVE_HISTORY;
  const MIDI_MAPPING_STORAGE_KEY = STORAGE_KEYS.MIDI_MAPPING;
  const SHORTCUTS_STORAGE_KEY = STORAGE_KEYS.SHORTCUTS;
  const SHORTCUTS_STRICT_STORAGE_KEY = STORAGE_KEYS.SHORTCUTS_STRICT;
  const SHORTCUTS_STRICT_AUTOFIX_STORAGE_KEY = STORAGE_KEYS.SHORTCUTS_STRICT_AUTOFIX;
  const UI_THEME_STORAGE_KEY = STORAGE_KEYS.UI_THEME;
  const STARTUP_VISUAL_SCENE_STORAGE_KEY = STORAGE_KEYS.STARTUP_VISUAL_SCENE;
  const PANEL_POPOUT_GEOMETRY_STORAGE_KEY = STORAGE_KEYS.PANEL_POPOUT_GEOMETRY;
  const PERF_TELEMETRY_STORAGE_KEY = STORAGE_KEYS.PERF_TELEMETRY;
  const WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY = STORAGE_KEYS.TOOLS_DOCK_WIDTH;
  const PATTERN_BANK_STORAGE_KEY = STORAGE_KEYS.PATTERN_BANK;

  // ============================================
  // LIVE SYNC
  // ============================================

  const LIVE_SYNC_CHANNEL_NAME = "neon-grid-live-sync-v1";
  const LIVE_SYNC_AUTO_TRANSPORT_ON_LOCALHOST = false;

  // ============================================
  // AUTOSAVE
  // ============================================

  const PROJECT_AUTOSAVE_HISTORY_MAX = 8;
  const PROJECT_AUTOSAVE_HISTORY_INTERVAL_MS = 20000;

  // ============================================
  // AUDIO WORKLET
  // ============================================

  const TRANSPORT_WORKLET_MODULE_URL = "audio-worklet/transport-processor.js";

  // ============================================
  // WORKSPACE PANELS
  // ============================================

  /**
   * Lista de paneles disponibles en el workspace
   * NOTA: 'mixer' fue eliminado como panel separado
   */
  const WORKSPACE_PANEL_KEYS = [
    "tracks", "master", "autodj", "livecontrol", "guide",
    "instrument", "theremin", "sawblade", "visualizer", "markov", "sonify",
    "midi", "harmony", "aiagent", "freeverb", "automation",
    "metering", "multiband", "export", "promidi", "aichat",
    "arrangement", "pianoroll", "recording", "loops",
    "smartinst", "drummerai", "amp", "pedalboard"
  ];
  const WORKSPACE_PANEL_KEYS_SET = new Set(WORKSPACE_PANEL_KEYS);

  /**
   * Posiciones de anclaje para paneles
   */
  const WORKSPACE_PIN_SLOTS = [
    "none",
    "top", "right", "bottom", "left",
    "top-left", "top-right", "bottom-left", "bottom-right"
  ];
  const WORKSPACE_PIN_SLOTS_SET = new Set(WORKSPACE_PIN_SLOTS);

  // ============================================
  // UI TIERS
  // ============================================

  /**
   * Orden de niveles de UI (para filtrado de funcionalidades)
   */
  const UI_TIER_ORDER = {
    essential: 0,
    advanced: 1,
    pro: 2,
  };

  // ============================================
  // SECCIONES DEL MASTER PANEL
  // ============================================

  /**
   * Definición de secciones del panel Master
   */
  const MASTER_SECTION_DEFS = [
    { key: "mix", selector: ".master-grid", label: "Mezcla", minTier: "essential" },
    { key: "perf", selector: ".performance-grid", label: "Rendimiento", minTier: "essential", defaultCollapsed: true },
    { key: "utility", selector: ".utility-grid", label: "Recuperación y exportación", minTier: "advanced", defaultCollapsed: true },
    { key: "meters", selector: ".meter-grid", label: "Medición", minTier: "advanced", defaultCollapsed: true },
    { key: "live", selector: ".live-control-grid", label: "Control Externo", minTier: "pro", defaultCollapsed: true },
    { key: "pdc", selector: ".pdc-grid", label: "PDC & Latencia", minTier: "pro", defaultCollapsed: true },
  ];

  // ============================================
  // SECCIONES DE PANELES DEL WORKSPACE
  // ============================================

  /**
   * Definición de secciones para cada panel del workspace
   */
  const WORKSPACE_PANEL_SECTION_DEFS = {
    autodj: [
      { key: "engine", selector: ".auto-dj-grid:nth-of-type(1)", label: "Motor", minTier: "essential", defaultCollapsed: true },
      { key: "mood", selector: ".auto-dj-mood-section", label: "Intención", minTier: "essential", defaultCollapsed: true },
      { key: "arrange", selector: ".auto-dj-grid:nth-of-type(2)", label: "Arreglo", minTier: "advanced", defaultCollapsed: true },
      { key: "debug", selector: ".auto-composer-debug", label: "Depuración", minTier: "pro", defaultCollapsed: true },
    ],
    livecontrol: [
      { key: "control", selector: ".live-control-grid", label: "Control", minTier: "essential", defaultCollapsed: true },
      { key: "meters", selector: ".meter-grid", label: "Medición", minTier: "advanced", defaultCollapsed: true },
      { key: "diag", selector: ".live-control-diagnostics", label: "Diagnóstico", minTier: "pro", defaultCollapsed: true },
      { key: "styles", selector: ".live-control-style-tools", label: "Escenas rápidas", minTier: "advanced", defaultCollapsed: true },
      { key: "shortcuts", selector: ".live-control-shortcuts", label: "Atajos y ayuda", minTier: "pro", defaultCollapsed: true },
    ],
    instrument: [
      { key: "synth", selector: ".instrument-controls", label: "Síntesis", minTier: "essential" },
      { key: "sampler", selector: ".mic-sampler", label: "Sampler de micro", minTier: "advanced", defaultCollapsed: true },
      { key: "piano", selector: "#piano", label: "Teclado", minTier: "essential" },
      { key: "clip", selector: ".clip-grid", label: "Clip", minTier: "advanced", defaultCollapsed: true },
    ],
    theremin: [
      { key: "surface", selector: ".theremin-container", label: "Superficie", minTier: "essential" },
      { key: "controls", selector: ".theremin-controls", label: "Controles", minTier: "advanced", defaultCollapsed: true },
    ],
    sawblade: [
      { key: "surface", selector: ".sawblade-container", label: "Superficie", minTier: "essential" },
      { key: "controls", selector: ".sawblade-controls", label: "Controles", minTier: "advanced", defaultCollapsed: true },
    ],
    visualizer: [
      { key: "surface", selector: ".visualizer-container", label: "Escena", minTier: "essential" },
      { key: "controls", selector: ".visualizer-controls", label: "Controles", minTier: "advanced", defaultCollapsed: true },
    ],
    markov: [
      { key: "controls", selector: ".markov-controls", label: "Controles", minTier: "essential" },
    ],
    sonify: [
      { key: "controls", selector: ".sonify-grid", label: "Controles", minTier: "essential" },
    ],
  };

  // ============================================
  // MAPEO DE TRACKS A BUSES
  // ============================================

  /**
   * Mapeo de cada track a su bus de audio
   */
  const TRACK_BUS_MAP = {
    kick: "drums",
    snare: "drums",
    hihat: "drums",
    clap: "drums",
    bass: "music",
  };

  // ============================================
  // FUNCIONES HELPER
  // ============================================

  /**
   * Obtiene el bus para un track dado
   * @param {string} trackName - Nombre del track
   * @returns {string} Nombre del bus ('drums' o 'music')
   */
  function getTrackBus(trackName) {
    return TRACK_BUS_MAP[trackName] || "music";
  }

  /**
   * Verifica si un track existe
   * @param {string} trackName - Nombre del track
   * @returns {boolean}
   */
  function isValidTrack(trackName) {
    return TRACKS_SET.has(trackName);
  }

  /**
   * Verifica si un panel existe
   * @param {string} panelKey - Clave del panel
   * @returns {boolean}
   */
  function isValidPanel(panelKey) {
    return WORKSPACE_PANEL_KEYS_SET.has(panelKey);
  }

  /**
   * Verifica si una posición de anclaje es válida
   * @param {string} slot - Posición de anclaje
   * @returns {boolean}
   */
  function isValidPinSlot(slot) {
    return WORKSPACE_PIN_SLOTS_SET.has(slot);
  }

  /**
   * Obtiene el color de un patrón por índice
   * @param {number} index - Índice del patrón
   * @returns {string} Color hexadecimal
   */
  function getPatternColor(index) {
    return PATTERN_COLORS[index % PATTERN_COLORS.length];
  }

  /**
   * Obtiene las secciones de un panel
   * @param {string} panelKey - Clave del panel
   * @returns {Array|null} Definiciones de secciones
   */
  function getPanelSections(panelKey) {
    return WORKSPACE_PANEL_SECTION_DEFS[panelKey] || null;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const AppConstants = {
    // Tracks
    TRACKS,
    TRACKS_SET,
    DEFAULT_STEPS,
    TRANSPORT_STEPS_PER_BEAT,
    MAX_PATTERNS_PER_TRACK,
    PATTERN_COLORS,

    // Storage
    STORAGE_KEYS,
    PRESET_STORAGE_KEY,
    WORKSPACE_UI_STORAGE_KEY,
    WORKSPACE_LAYOUTS_STORAGE_KEY,
    GUIDE_PROGRESS_STORAGE_KEY,
    PROJECT_AUTOSAVE_STORAGE_KEY,
    PROJECT_AUTOSAVE_HISTORY_STORAGE_KEY,
    MIDI_MAPPING_STORAGE_KEY,
    SHORTCUTS_STORAGE_KEY,
    SHORTCUTS_STRICT_STORAGE_KEY,
    SHORTCUTS_STRICT_AUTOFIX_STORAGE_KEY,
    UI_THEME_STORAGE_KEY,
    STARTUP_VISUAL_SCENE_STORAGE_KEY,
    PANEL_POPOUT_GEOMETRY_STORAGE_KEY,
    PERF_TELEMETRY_STORAGE_KEY,
    WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY,
    PATTERN_BANK_STORAGE_KEY,

    // Live Sync
    LIVE_SYNC_CHANNEL_NAME,
    LIVE_SYNC_AUTO_TRANSPORT_ON_LOCALHOST,

    // Autosave
    PROJECT_AUTOSAVE_HISTORY_MAX,
    PROJECT_AUTOSAVE_HISTORY_INTERVAL_MS,

    // Audio Worklet
    TRANSPORT_WORKLET_MODULE_URL,

    // Workspace
    WORKSPACE_PANEL_KEYS,
    WORKSPACE_PANEL_KEYS_SET,
    WORKSPACE_PIN_SLOTS,
    WORKSPACE_PIN_SLOTS_SET,

    // UI Tiers
    UI_TIER_ORDER,

    // Secciones
    MASTER_SECTION_DEFS,
    WORKSPACE_PANEL_SECTION_DEFS,

    // Bus mapping
    TRACK_BUS_MAP,

    // Helpers
    getTrackBus,
    isValidTrack,
    isValidPanel,
    isValidPinSlot,
    getPatternColor,
    getPanelSections,
  };

  // Exportación dual
  window.AppConstants = AppConstants;

  // Compatibilidad con constantes globales individuales
  window.TRACKS = TRACKS;
  window.TRACKS_SET = TRACKS_SET;
  window.MAX_PATTERNS_PER_TRACK = MAX_PATTERNS_PER_TRACK;
  window.PATTERN_COLORS = PATTERN_COLORS;
  window.TRANSPORT_STEPS_PER_BEAT = TRANSPORT_STEPS_PER_BEAT;

  window.PRESET_STORAGE_KEY = PRESET_STORAGE_KEY;
  window.WORKSPACE_UI_STORAGE_KEY = WORKSPACE_UI_STORAGE_KEY;
  window.WORKSPACE_LAYOUTS_STORAGE_KEY = WORKSPACE_LAYOUTS_STORAGE_KEY;
  window.GUIDE_PROGRESS_STORAGE_KEY = GUIDE_PROGRESS_STORAGE_KEY;
  window.PROJECT_AUTOSAVE_STORAGE_KEY = PROJECT_AUTOSAVE_STORAGE_KEY;
  window.PROJECT_AUTOSAVE_HISTORY_STORAGE_KEY = PROJECT_AUTOSAVE_HISTORY_STORAGE_KEY;
  window.MIDI_MAPPING_STORAGE_KEY = MIDI_MAPPING_STORAGE_KEY;
  window.SHORTCUTS_STORAGE_KEY = SHORTCUTS_STORAGE_KEY;
  window.SHORTCUTS_STRICT_STORAGE_KEY = SHORTCUTS_STRICT_STORAGE_KEY;
  window.SHORTCUTS_STRICT_AUTOFIX_STORAGE_KEY = SHORTCUTS_STRICT_AUTOFIX_STORAGE_KEY;
  window.UI_THEME_STORAGE_KEY = UI_THEME_STORAGE_KEY;
  window.STARTUP_VISUAL_SCENE_STORAGE_KEY = STARTUP_VISUAL_SCENE_STORAGE_KEY;
  window.PANEL_POPOUT_GEOMETRY_STORAGE_KEY = PANEL_POPOUT_GEOMETRY_STORAGE_KEY;
  window.PERF_TELEMETRY_STORAGE_KEY = PERF_TELEMETRY_STORAGE_KEY;
  window.WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY = WORKSPACE_TOOLS_DOCK_WIDTH_STORAGE_KEY;
  window.PATTERN_BANK_STORAGE_KEY = PATTERN_BANK_STORAGE_KEY;

  window.LIVE_SYNC_CHANNEL_NAME = LIVE_SYNC_CHANNEL_NAME;
  window.LIVE_SYNC_AUTO_TRANSPORT_ON_LOCALHOST = LIVE_SYNC_AUTO_TRANSPORT_ON_LOCALHOST;
  window.PROJECT_AUTOSAVE_HISTORY_MAX = PROJECT_AUTOSAVE_HISTORY_MAX;
  window.PROJECT_AUTOSAVE_HISTORY_INTERVAL_MS = PROJECT_AUTOSAVE_HISTORY_INTERVAL_MS;
  window.TRANSPORT_WORKLET_MODULE_URL = TRANSPORT_WORKLET_MODULE_URL;

  window.WORKSPACE_PANEL_KEYS = WORKSPACE_PANEL_KEYS;
  window.WORKSPACE_PANEL_KEYS_SET = WORKSPACE_PANEL_KEYS_SET;
  window.WORKSPACE_PIN_SLOTS = WORKSPACE_PIN_SLOTS;
  window.WORKSPACE_PIN_SLOTS_SET = WORKSPACE_PIN_SLOTS_SET;

  window.UI_TIER_ORDER = UI_TIER_ORDER;
  window.MASTER_SECTION_DEFS = MASTER_SECTION_DEFS;
  // export retirado (lote colisiones 2026-07-09): WORKSPACE_PANEL_SECTION_DEFS —
  // copia RANCIA pisada por workspace-ui.js; getPanelSections local sin consumidores.
  window.TRACK_BUS_MAP = TRACK_BUS_MAP;

  // Pasos por compás del secuenciador (antes `var STEPS = 16` top-level de app.js;
  // movido aquí para que src/core/app-state.js pueda leerlo en tiempo de carga).
  window.STEPS = 16;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppConstants;
  }

  console.log('[AppConstants] Módulo cargado');

})();
