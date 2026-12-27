/**
 * pattern-engine.js - Motor de patrones del secuenciador
 * Encapsula operaciones de patrones de forma modular
 *
 * Dependencias externas (de window):
 * - window.state: Estado global de la aplicación
 * - window.STEPS: Número de pasos por patrón (16)
 * - window.TRACKS: Array de tracks disponibles
 */
(function() {
  "use strict";

  // ========================================
  // CONSTANTES
  // ========================================

  const DEFAULT_STEPS = 16;
  const DEFAULT_TRACKS = ["kick", "snare", "hihat", "bass", "clap"];

  // Densidades por defecto para randomización
  const DEFAULT_DENSITIES = {
    kick: 0.4,
    snare: 0.34,
    hihat: 0.56,
    bass: 0.34,
    clap: 0.28,
  };

  // Probabilidades de acentuación
  const ACCENT_POSITIONS = {
    downbeat: [0, 4, 8, 12],  // Cada tiempo fuerte
    offbeat: [2, 6, 10, 14],  // Contratiempos
    syncopated: [3, 7, 11, 15], // Síncopas
  };

  // ========================================
  // UTILIDADES
  // ========================================

  function getSteps() {
    return window.STEPS || DEFAULT_STEPS;
  }

  function getTracks() {
    return window.TRACKS || DEFAULT_TRACKS;
  }

  function getState() {
    return window.state || {};
  }

  function getPatterns() {
    const state = getState();
    return state.patterns || {};
  }

  // ========================================
  // SNAPSHOT & CLONE
  // ========================================

  /**
   * Crea una copia profunda de los patrones
   * @param {Object} patterns - Patrones a copiar
   * @returns {Object} Copia independiente
   */
  function createSnapshot(patterns) {
    if (!patterns) return null;
    const snapshot = {};
    for (const trackName in patterns) {
      if (Array.isArray(patterns[trackName])) {
        snapshot[trackName] = [...patterns[trackName]];
      }
    }
    return snapshot;
  }

  /**
   * Restaura patrones desde un snapshot
   * @param {Object} snapshot - Snapshot a restaurar
   * @param {Object} targetPatterns - Objeto destino (default: state.patterns)
   */
  function restoreSnapshot(snapshot, targetPatterns = null) {
    if (!snapshot) return false;
    const target = targetPatterns || getPatterns();
    for (const trackName in snapshot) {
      if (Array.isArray(snapshot[trackName])) {
        target[trackName] = [...snapshot[trackName]];
      }
    }
    return true;
  }

  /**
   * Compara dos snapshots
   * @returns {boolean} true si son iguales
   */
  function compareSnapshots(a, b) {
    if (!a || !b) return a === b;
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
      const arrA = a[key];
      const arrB = b[key];
      if (!Array.isArray(arrA) || !Array.isArray(arrB)) return false;
      if (arrA.length !== arrB.length) return false;
      for (let i = 0; i < arrA.length; i++) {
        if (arrA[i] !== arrB[i]) return false;
      }
    }
    return true;
  }

  // ========================================
  // PATTERN OPERATIONS
  // ========================================

  /**
   * Crea un patrón vacío
   * @param {number} steps - Número de pasos
   * @returns {Array} Patrón vacío
   */
  function createEmpty(steps = null) {
    const s = steps || getSteps();
    return Array.from({ length: s }, () => 0);
  }

  /**
   * Limpia un patrón (todos los pasos a 0)
   * @param {Array} pattern - Patrón a limpiar
   * @returns {Array} Patrón limpio
   */
  function clear(pattern) {
    if (!Array.isArray(pattern)) return createEmpty();
    return pattern.map(() => 0);
  }

  /**
   * Invierte un patrón (0 -> 1, 1 -> 0)
   * @param {Array} pattern - Patrón a invertir
   * @returns {Array} Patrón invertido
   */
  function invert(pattern) {
    if (!Array.isArray(pattern)) return createEmpty();
    return pattern.map(v => v ? 0 : 1);
  }

  /**
   * Desplaza un patrón hacia la izquierda o derecha
   * @param {Array} pattern - Patrón a desplazar
   * @param {string} direction - 'left' o 'right'
   * @returns {Array} Patrón desplazado
   */
  function shift(pattern, direction = "left") {
    if (!Array.isArray(pattern) || pattern.length === 0) return pattern;
    if (direction === "left") {
      return [...pattern.slice(1), pattern[0]];
    } else {
      return [pattern[pattern.length - 1], ...pattern.slice(0, -1)];
    }
  }

  /**
   * Rota un patrón N posiciones
   * @param {Array} pattern - Patrón a rotar
   * @param {number} positions - Número de posiciones (positivo = derecha)
   * @returns {Array} Patrón rotado
   */
  function rotate(pattern, positions = 1) {
    if (!Array.isArray(pattern) || pattern.length === 0) return pattern;
    const len = pattern.length;
    const offset = ((positions % len) + len) % len;
    if (offset === 0) return [...pattern];
    return [...pattern.slice(-offset), ...pattern.slice(0, -offset)];
  }

  /**
   * Reversa un patrón
   * @param {Array} pattern - Patrón a reversar
   * @returns {Array} Patrón reversado
   */
  function reverse(pattern) {
    if (!Array.isArray(pattern)) return createEmpty();
    return [...pattern].reverse();
  }

  // ========================================
  // PATTERN GENERATION
  // ========================================

  /**
   * Genera un patrón aleatorio
   * @param {Object} options - Opciones de generación
   * @returns {Array} Patrón generado
   */
  function randomize(options = {}) {
    const {
      steps = getSteps(),
      density = 0.4,
      accentBoost = 0.1,
      accentPositions = ACCENT_POSITIONS.downbeat,
    } = options;

    return Array.from({ length: steps }, (_, i) => {
      const isAccent = accentPositions.includes(i);
      const probability = Math.min(0.95, density + (isAccent ? accentBoost : 0));
      return Math.random() < probability ? 1 : 0;
    });
  }

  /**
   * Genera un patrón euclidiano
   * @param {number} hits - Número de hits
   * @param {number} steps - Número de pasos
   * @param {number} rotation - Rotación inicial
   * @returns {Array} Patrón euclidiano
   */
  function euclidean(hits, steps = null, rotation = 0) {
    const s = steps || getSteps();
    if (hits <= 0) return createEmpty(s);
    if (hits >= s) return Array.from({ length: s }, () => 1);

    // Algoritmo de Bjorklund
    const pattern = [];
    let bucket = 0;

    for (let i = 0; i < s; i++) {
      bucket += hits;
      if (bucket >= s) {
        bucket -= s;
        pattern.push(1);
      } else {
        pattern.push(0);
      }
    }

    return rotate(pattern, rotation);
  }

  /**
   * Genera un patrón basado en groove template
   * @param {string} template - Nombre del template
   * @returns {Array} Patrón generado
   */
  function fromTemplate(template) {
    const templates = {
      // Kick patterns
      "four-on-floor": [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      "breakbeat": [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      "half-time": [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],

      // Snare patterns
      "backbeat": [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      "double-snare": [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],

      // Hi-hat patterns
      "eighth-notes": [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      "sixteenth-notes": [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      "offbeat": [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],

      // Bass patterns
      "root-pulse": [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      "octave-jump": [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    };

    return templates[template] ? [...templates[template]] : createEmpty();
  }

  // ========================================
  // PATTERN ANALYSIS
  // ========================================

  /**
   * Cuenta hits activos en un patrón
   * @param {Array} pattern - Patrón a analizar
   * @returns {number} Número de hits
   */
  function countHits(pattern) {
    if (!Array.isArray(pattern)) return 0;
    return pattern.filter(v => v === 1 || v === true).length;
  }

  /**
   * Calcula la densidad de un patrón (0-1)
   * @param {Array} pattern - Patrón a analizar
   * @returns {number} Densidad
   */
  function getDensity(pattern) {
    if (!Array.isArray(pattern) || pattern.length === 0) return 0;
    return countHits(pattern) / pattern.length;
  }

  /**
   * Verifica si un patrón está vacío
   * @param {Array} pattern - Patrón a verificar
   * @returns {boolean}
   */
  function isEmpty(pattern) {
    return countHits(pattern) === 0;
  }

  /**
   * Obtiene las posiciones activas de un patrón
   * @param {Array} pattern - Patrón a analizar
   * @returns {Array} Índices de pasos activos
   */
  function getActiveSteps(pattern) {
    if (!Array.isArray(pattern)) return [];
    return pattern.reduce((acc, v, i) => {
      if (v === 1 || v === true) acc.push(i);
      return acc;
    }, []);
  }

  /**
   * Calcula la simetría de un patrón
   * @param {Array} pattern - Patrón a analizar
   * @returns {number} Score de simetría (0-1)
   */
  function getSymmetry(pattern) {
    if (!Array.isArray(pattern) || pattern.length === 0) return 0;
    const len = pattern.length;
    if (len < 2) return 1; // un solo paso es trivialmente simétrico (evita /Math.floor(1/2)=0 → NaN)
    let matches = 0;
    for (let i = 0; i < Math.floor(len / 2); i++) {
      if (pattern[i] === pattern[len - 1 - i]) matches++;
    }
    return matches / Math.floor(len / 2);
  }

  // ========================================
  // PATTERN COMBINATION
  // ========================================

  /**
   * Combina dos patrones con OR lógico
   */
  function merge(patternA, patternB) {
    if (!Array.isArray(patternA)) return patternB ? [...patternB] : createEmpty();
    if (!Array.isArray(patternB)) return [...patternA];
    const len = Math.max(patternA.length, patternB.length);
    return Array.from({ length: len }, (_, i) =>
      (patternA[i] || patternB[i]) ? 1 : 0
    );
  }

  /**
   * Combina dos patrones con AND lógico
   */
  function intersect(patternA, patternB) {
    if (!Array.isArray(patternA) || !Array.isArray(patternB)) return createEmpty();
    const len = Math.min(patternA.length, patternB.length);
    return Array.from({ length: len }, (_, i) =>
      (patternA[i] && patternB[i]) ? 1 : 0
    );
  }

  /**
   * Substrae patternB de patternA
   */
  function subtract(patternA, patternB) {
    if (!Array.isArray(patternA)) return createEmpty();
    if (!Array.isArray(patternB)) return [...patternA];
    return patternA.map((v, i) =>
      (v && !patternB[i]) ? 1 : 0
    );
  }

  // ========================================
  // INIT & STATS
  // ========================================

  let isInitialized = false;

  function init() {
    if (isInitialized) return;
    isInitialized = true;
    console.log("[PatternEngine] Inicializado");
  }

  function getStats() {
    const patterns = getPatterns();
    const tracks = Object.keys(patterns);
    let totalHits = 0;
    let totalSteps = 0;

    tracks.forEach(track => {
      if (Array.isArray(patterns[track])) {
        totalHits += countHits(patterns[track]);
        totalSteps += patterns[track].length;
      }
    });

    return {
      isInitialized,
      trackCount: tracks.length,
      totalHits,
      totalSteps,
      averageDensity: totalSteps > 0 ? totalHits / totalSteps : 0,
    };
  }

  // ========================================
  // EXPORT
  // ========================================

  window.PatternEngine = {
    // Init
    init,
    getStats,

    // Constants
    DEFAULT_STEPS,
    DEFAULT_TRACKS,
    DEFAULT_DENSITIES,
    ACCENT_POSITIONS,

    // Utilities
    getSteps,
    getTracks,
    getPatterns,

    // Snapshot
    createSnapshot,
    restoreSnapshot,
    compareSnapshots,

    // Operations
    createEmpty,
    clear,
    invert,
    shift,
    rotate,
    reverse,

    // Generation
    randomize,
    euclidean,
    fromTemplate,

    // Analysis
    countHits,
    getDensity,
    isEmpty,
    getActiveSteps,
    getSymmetry,

    // Combination
    merge,
    intersect,
    subtract,
  };


  console.log("[PatternEngine] Módulo cargado");
})();
