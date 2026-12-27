/**
 * ============================================================================
 *  NEON GRID MIXER - Input & Control Configurations
 * ============================================================================
 *  Configuraciones de entrada de usuario y control.
 *
 *  Responsabilidades:
 *  - Mapeos de teclado para piano virtual (PIANO_KEYMAPS)
 *  - Mapeo de controles MIDI CC (DEFAULT_MIDI_CC_MAP)
 *  - Parámetros de automatización (AUTOMATION_PARAMS)
 *  - Patrones vacíos por defecto (defaultPatterns)
 *  - Pasos del tutorial de onboarding (TUTORIAL_STEPS)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // PIANO KEYMAPS
  // Mapeo de teclas del teclado a notas musicales
  // ============================================

  /**
   * Mapeos de teclado para el piano virtual.
   * - classic: Layout tradicional tipo piano (A-K para notas blancas)
   * - full: Layout extendido con dos octavas (Z-M y Q-I)
   */
  const PIANO_KEYMAPS = {
    classic: {
      a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12,
      o: 13, l: 14, p: 15, ";": 16, "'": 17, "[": 18, "]": 19, "\\": 20, ",": 21, ".": 22, "/": 23, "-": 24,
    },
    full: {
      z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11,
      q: 12, "2": 13, w: 14, "3": 15, e: 16, r: 17, "5": 18, t: 19, "6": 20, y: 21, "7": 22, u: 23, i: 24,
    },
  };

  // ============================================
  // DEFAULT MIDI CC MAP
  // Mapeo por defecto de controles MIDI CC
  // ============================================

  /**
   * Mapeo de números de CC MIDI a parámetros del sistema.
   * Formato: { ccNumber: "categoria.parametro" }
   */
  const DEFAULT_MIDI_CC_MAP = {
    1: "viz.bgMix",
    2: "viz.glow",
    3: "viz.trails",
    4: "reactor.x",
    5: "reactor.y",
    6: "theremin.output",
    7: "master.masterVol",
    8: "scene.transition",
    9: "macro.morph",
  };

  // ============================================
  // AUTOMATION PARAMS
  // Parámetros disponibles para automatización
  // ============================================

  /**
   * Lista de parámetros que pueden ser automatizados.
   * Cada entrada tiene:
   * - key: Identificador interno del parámetro
   * - label: Nombre mostrado en la UI
   */
  const AUTOMATION_PARAMS = [
    { key: "masterFuzz", label: "Master Fuzz" },
    { key: "sidechain", label: "Sidechain" },
    { key: "returnDelayLevel", label: "Return Delay" },
    { key: "returnReverbLevel", label: "Return Reverb" },
    { key: "busDrumsVol", label: "Bus Drums Vol" },
    { key: "busMusicVol", label: "Bus Music Vol" },
    { key: "instrumentDistort", label: "Instrument Dirt" },
    { key: "instrumentFold", label: "Instrument Fold" },
    { key: "instrumentCrush", label: "Instrument Crush" },
  ];

  // ============================================
  // DEFAULT PATTERNS
  // Patrones vacíos por defecto
  // ============================================

  /**
   * Patrones vacíos de 16 pasos para inicializar tracks.
   * Cada track tiene un array de 16 ceros.
   */
  const defaultPatterns = {
    kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };

  // ============================================
  // TUTORIAL STEPS
  // Pasos del tutorial de onboarding
  // ============================================

  /**
   * Configuración de los pasos del tutorial interactivo.
   * Cada paso tiene:
   * - selector: Selector CSS del elemento objetivo
   * - key: Identificador único del paso
   * - title: Título del tooltip
   * - body: Descripción/instrucciones
   * - requirement: Condición que el usuario debe cumplir
   */
  const TUTORIAL_STEPS = [
    { selector: "#styleRitualDroneBtn", key: "style", title: "Base Oscura", body: "Pulsa Ritual Drone para cargar una base industrial oscura y agresiva.", requirement: "Debes activar el estilo Ritual Drone." },
    { selector: "#instrumentSelect", key: "preset", title: "Fuente Sonora", body: "Elige un timbre oscuro como Infernal Bass, Dark Organ o Doom Guitar.", requirement: "Cambia el preset de instrumento (no dejes Neon Lead)." },
    { selector: "#instrumentDistort", key: "dirt", title: "Dirt", body: "Sube Dirt para saturar la señal base del instrumento.", requirement: "Ajusta Dirt a 0.38 o mas." },
    { selector: "#instrumentFold", key: "foldCrush", title: "Fold + Crush", body: "Usa Fold y Crush para romper la onda y crear textura digital dura.", requirement: "Fold >= 0.35 y Crush >= 0.22." },
    { selector: "#instrumentRing", key: "ringDisperse", title: "Ring + Dispersor", body: "Añade metalicidad y espacio vivo con Ring y Dispersor.", requirement: "Ring >= 0.30 y Dispersor >= 0.25." },
    { selector: "#sonifyApplyBtn", key: "sonifyMap", title: "Mapeo Sonico", body: "Mapea color, materia y vibracion para generar una variacion automaticamente.", requirement: "Pulsa Mapear al menos una vez." },
    { selector: "#sonifyDroneBtn", key: "drone", title: "Drone", body: "Activa Drone para una capa continua ritual/ambient oscura.", requirement: "Activa Drone (estado On)." },
    { selector: "#playBtn", key: "play", title: "Lanzar Sesion", body: "Pulsa Play y toca con keymap Classic o Full (usa Z/X para octava).", requirement: "Pulsa Play para iniciar." },
  ];

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene el mapeo de teclado por nombre
   * @param {string} keymapName - Nombre del keymap ('classic' o 'full')
   * @returns {Object} Mapeo de teclas a notas
   */
  function getPianoKeymap(keymapName) {
    return PIANO_KEYMAPS[keymapName] || PIANO_KEYMAPS.classic;
  }

  /**
   * Obtiene una copia de los patrones vacíos por defecto
   * @returns {Object} Copia de defaultPatterns
   */
  function getEmptyPatterns() {
    const patterns = {};
    for (const trackName in defaultPatterns) {
      patterns[trackName] = [...defaultPatterns[trackName]];
    }
    return patterns;
  }

  /**
   * Obtiene el parámetro mapeado a un CC MIDI
   * @param {number} ccNumber - Número de CC MIDI
   * @returns {string|null} Path del parámetro o null
   */
  function getMidiCCParam(ccNumber) {
    return DEFAULT_MIDI_CC_MAP[ccNumber] || null;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const InputConfigs = {
    PIANO_KEYMAPS,
    DEFAULT_MIDI_CC_MAP,
    AUTOMATION_PARAMS,
    defaultPatterns,
    TUTORIAL_STEPS,
    getPianoKeymap,
    getEmptyPatterns,
    getMidiCCParam,
  };

  window.InputConfigs = InputConfigs;

  // Exports individuales para compatibilidad
  window.PIANO_KEYMAPS = PIANO_KEYMAPS;
  window.DEFAULT_MIDI_CC_MAP = DEFAULT_MIDI_CC_MAP;
  window.AUTOMATION_PARAMS = AUTOMATION_PARAMS;
  window.defaultPatterns = defaultPatterns;
  window.TUTORIAL_STEPS = TUTORIAL_STEPS;
  window.getPianoKeymap = getPianoKeymap;
  window.getEmptyPatterns = getEmptyPatterns;
  window.getMidiCCParam = getMidiCCParam;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = InputConfigs;
  }

  console.log('[InputConfigs] Módulo cargado');

})();
