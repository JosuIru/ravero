/**
 * ============================================================================
 *  NEON GRID MIXER - Pattern Bank
 * ============================================================================
 *  Gestión centralizada del banco de patrones (P1-P16 por track).
 *
 *  Responsabilidades:
 *  - Crear, copiar, pegar, limpiar patrones
 *  - Gestión de longitud de patrones (polirritmos)
 *  - Selección de patrón activo por track
 *  - Persistencia en localStorage
 *  - Diagnóstico y reparación de patrones
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const DEFAULT_PATTERN_LENGTH = 16;
  const PATTERN_LENGTH_MIN = 1;
  const PATTERN_LENGTH_MAX = 64;
  const MAX_PATTERNS_PER_TRACK = 16;
  const STORAGE_KEY = 'ngmixer_pattern_bank_v1';

  // Colores por defecto para patrones
  const DEFAULT_PATTERN_COLORS = [
    '#ff6b6b', '#feca57', '#48dbfb', '#1dd1a1',
    '#ff9ff3', '#54a0ff', '#5f27cd', '#00d2d3',
    '#ff6348', '#2ed573', '#3742fa', '#a4b0be',
    '#f8b500', '#ff4757', '#7bed9f', '#70a1ff'
  ];

  // ============================================
  // UTILIDADES
  // ============================================

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function generatePatternId() {
    return `pat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // ============================================
  // ESTRUCTURA DE PATRÓN
  // ============================================

  /**
   * Crea un patrón vacío con valores por defecto
   * @param {number} length - Longitud del patrón (default 16)
   * @param {string} name - Nombre del patrón
   * @returns {Object} Patrón vacío
   */
  function createEmptyPattern(length = DEFAULT_PATTERN_LENGTH, name = 'Untitled') {
    const safeLength = clamp(Math.floor(length), PATTERN_LENGTH_MIN, PATTERN_LENGTH_MAX);

    return {
      id: generatePatternId(),
      name: String(name).slice(0, 32),
      length: safeLength,
      steps: Array.from({ length: safeLength }, () => 0),
      velocity: Array.from({ length: safeLength }, () => 1),
      probability: Array.from({ length: safeLength }, () => 1),
      color: DEFAULT_PATTERN_COLORS[0],
      createdAt: Date.now(),
      modifiedAt: Date.now()
    };
  }

  /**
   * Normaliza un array de steps a una longitud específica
   * @param {Array} steps - Array de steps
   * @param {number} targetLength - Longitud objetivo
   * @param {number} defaultValue - Valor por defecto para nuevos steps
   * @returns {Array} Array normalizado
   */
  function normalizePatternSteps(steps, targetLength, defaultValue = 0) {
    const safeLength = clamp(Math.floor(targetLength), PATTERN_LENGTH_MIN, PATTERN_LENGTH_MAX);
    const result = Array.from({ length: safeLength }, () => defaultValue);

    if (Array.isArray(steps)) {
      const copyLength = Math.min(steps.length, safeLength);
      for (let i = 0; i < copyLength; i++) {
        result[i] = steps[i];
      }
    }

    return result;
  }

  /**
   * Redimensiona un array de patrón
   * @param {Array} sourceArray - Array fuente
   * @param {number} newLength - Nueva longitud
   * @param {number} defaultValue - Valor por defecto
   * @returns {Array} Array redimensionado
   */
  function resizePatternArray(sourceArray, newLength, defaultValue) {
    const result = Array.from({ length: newLength }, () => defaultValue);
    const copyLength = Math.min(sourceArray?.length || 0, newLength);

    for (let i = 0; i < copyLength; i++) {
      result[i] = sourceArray[i];
    }

    return result;
  }

  // ============================================
  // GESTIÓN DEL BANCO DE PATRONES
  // ============================================

  /**
   * Obtiene el banco de patrones para un track
   * @param {string} trackName - Nombre del track
   * @returns {Array} Array de patrones del track
   */
  function getTrackPatterns(trackName) {
    const stateRef = typeof state !== 'undefined' ? state : {};

    if (!stateRef.patternBank) {
      stateRef.patternBank = {};
    }

    if (!Array.isArray(stateRef.patternBank[trackName])) {
      stateRef.patternBank[trackName] = [createEmptyPattern(DEFAULT_PATTERN_LENGTH, `${trackName} P1`)];
    }

    return stateRef.patternBank[trackName];
  }

  /**
   * Obtiene un patrón específico
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón (0-15)
   * @returns {Object|null} Patrón o null
   */
  function getPattern(trackName, patternIndex) {
    const patterns = getTrackPatterns(trackName);
    const safeIndex = clamp(Math.floor(patternIndex), 0, patterns.length - 1);
    return patterns[safeIndex] || null;
  }

  /**
   * Obtiene el índice del patrón seleccionado para un track
   * @param {string} trackName - Nombre del track
   * @returns {number} Índice del patrón seleccionado
   */
  function getSelectedPatternIndex(trackName) {
    const stateRef = typeof state !== 'undefined' ? state : {};

    if (!stateRef.selectedPatternIndex) {
      stateRef.selectedPatternIndex = {};
    }

    return Math.max(0, Math.floor(Number(stateRef.selectedPatternIndex[trackName]) || 0));
  }

  /**
   * Obtiene el patrón actualmente seleccionado para un track
   * @param {string} trackName - Nombre del track
   * @returns {Object|null} Patrón seleccionado
   */
  function getSelectedPattern(trackName) {
    const index = getSelectedPatternIndex(trackName);
    return getPattern(trackName, index);
  }

  /**
   * Selecciona un patrón para un track
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón
   * @param {Object} options - Opciones de sincronización
   */
  function selectPattern(trackName, patternIndex, options = {}) {
    const stateRef = typeof state !== 'undefined' ? state : {};
    const patterns = getTrackPatterns(trackName);
    const safeIndex = clamp(Math.floor(patternIndex), 0, patterns.length - 1);

    if (!stateRef.selectedPatternIndex) {
      stateRef.selectedPatternIndex = {};
    }

    stateRef.selectedPatternIndex[trackName] = safeIndex;

    // Sincronizar con state.patterns (workspace)
    if (options.syncWorkspace !== false) {
      syncPatternToWorkspace(trackName);
    }

    // Actualizar UI
    if (options.updateUI !== false && typeof updatePatternSelectorUI === 'function') {
      updatePatternSelectorUI(trackName);
    }

    // Refrescar grid visual
    if (options.refreshGrid && typeof requestStepGridVisualRefresh === 'function') {
      requestStepGridVisualRefresh();
    }
  }

  /**
   * Sincroniza el patrón seleccionado al workspace (state.patterns)
   * @param {string} trackName - Nombre del track
   */
  function syncPatternToWorkspace(trackName) {
    const stateRef = typeof state !== 'undefined' ? state : {};
    const pattern = getSelectedPattern(trackName);

    if (!pattern) return;

    if (!stateRef.patterns) {
      stateRef.patterns = {};
    }

    stateRef.patterns[trackName] = [...pattern.steps];
  }

  /**
   * Sincroniza el workspace al patrón seleccionado
   * @param {string} trackName - Nombre del track
   */
  function syncWorkspaceToPattern(trackName) {
    const stateRef = typeof state !== 'undefined' ? state : {};
    const pattern = getSelectedPattern(trackName);

    if (!pattern) return;

    const workspaceSteps = stateRef.patterns?.[trackName];
    if (Array.isArray(workspaceSteps)) {
      pattern.steps = normalizePatternSteps(workspaceSteps, pattern.length, 0);
      pattern.modifiedAt = Date.now();
    }
  }

  // ============================================
  // OPERACIONES DE PATRONES
  // ============================================

  /**
   * Crea un nuevo patrón para un track
   * @param {string} trackName - Nombre del track
   * @param {Object} options - Opciones del nuevo patrón
   * @returns {Object} Nuevo patrón creado
   */
  function createPattern(trackName, options = {}) {
    const patterns = getTrackPatterns(trackName);

    if (patterns.length >= MAX_PATTERNS_PER_TRACK) {
      console.warn(`[PatternBank] Máximo de patrones alcanzado para ${trackName}`);
      return null;
    }

    const patternIndex = patterns.length;
    const newPattern = createEmptyPattern(
      options.length || DEFAULT_PATTERN_LENGTH,
      options.name || `${trackName} P${patternIndex + 1}`
    );

    newPattern.color = DEFAULT_PATTERN_COLORS[patternIndex % DEFAULT_PATTERN_COLORS.length];

    patterns.push(newPattern);

    if (options.select) {
      selectPattern(trackName, patternIndex);
    }

    if (options.persist !== false) {
      saveToStorage();
    }

    return newPattern;
  }

  /**
   * Limpia un patrón (todos los steps a 0)
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón
   */
  function clearPattern(trackName, patternIndex = null) {
    const index = patternIndex !== null ? patternIndex : getSelectedPatternIndex(trackName);
    const pattern = getPattern(trackName, index);

    if (!pattern) return;

    const length = pattern.length || DEFAULT_PATTERN_LENGTH;
    pattern.steps = Array.from({ length }, () => 0);
    pattern.velocity = Array.from({ length }, () => 1);
    pattern.probability = Array.from({ length }, () => 1);
    pattern.modifiedAt = Date.now();

    // Sincronizar con workspace si es el patrón seleccionado
    if (index === getSelectedPatternIndex(trackName)) {
      syncPatternToWorkspace(trackName);

      if (typeof requestStepGridVisualRefresh === 'function') {
        requestStepGridVisualRefresh();
      }
    }

    saveToStorage();
  }

  /**
   * Copia un patrón al portapapeles
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón
   * @returns {Object} Patrón copiado
   */
  function copyPattern(trackName, patternIndex = null) {
    const index = patternIndex !== null ? patternIndex : getSelectedPatternIndex(trackName);
    const pattern = getPattern(trackName, index);

    if (!pattern) return null;

    window._patternClipboard = {
      source: trackName,
      sourceIndex: index,
      pattern: structuredClone(pattern),
      copiedAt: Date.now()
    };

    if (typeof showToast === 'function') {
      showToast(`Patrón ${trackName} P${index + 1} copiado`, { severity: 'info' });
    }

    return window._patternClipboard;
  }

  /**
   * Pega el patrón del portapapeles
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón destino
   * @returns {boolean} True si se pegó correctamente
   */
  function pastePattern(trackName, patternIndex = null) {
    if (!window._patternClipboard?.pattern) {
      if (typeof showToast === 'function') {
        showToast('No hay patrón en el portapapeles', { severity: 'warning' });
      }
      return false;
    }

    const index = patternIndex !== null ? patternIndex : getSelectedPatternIndex(trackName);
    const pattern = getPattern(trackName, index);

    if (!pattern) return false;

    const source = window._patternClipboard.pattern;

    // Copiar datos del patrón (mantener id y nombre del destino)
    pattern.steps = [...source.steps];
    pattern.velocity = [...source.velocity];
    pattern.probability = [...source.probability];
    pattern.length = source.length;
    pattern.modifiedAt = Date.now();

    // Sincronizar con workspace si es el patrón seleccionado
    if (index === getSelectedPatternIndex(trackName)) {
      syncPatternToWorkspace(trackName);

      if (typeof requestStepGridVisualRefresh === 'function') {
        requestStepGridVisualRefresh();
      }
    }

    saveToStorage();

    if (typeof showToast === 'function') {
      showToast(`Patrón pegado en ${trackName} P${index + 1}`, { severity: 'success' });
    }

    return true;
  }

  /**
   * Duplica un patrón
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón a duplicar
   * @returns {Object|null} Nuevo patrón o null
   */
  function duplicatePattern(trackName, patternIndex = null) {
    const index = patternIndex !== null ? patternIndex : getSelectedPatternIndex(trackName);
    const patterns = getTrackPatterns(trackName);

    if (patterns.length >= MAX_PATTERNS_PER_TRACK) {
      if (typeof showToast === 'function') {
        showToast('Máximo de patrones alcanzado', { severity: 'warning' });
      }
      return null;
    }

    const sourcePattern = getPattern(trackName, index);
    if (!sourcePattern) return null;

    const newIndex = patterns.length;
    const newPattern = {
      ...structuredClone(sourcePattern),
      id: generatePatternId(),
      name: `${sourcePattern.name} (copia)`,
      createdAt: Date.now(),
      modifiedAt: Date.now()
    };

    patterns.push(newPattern);
    saveToStorage();

    if (typeof showToast === 'function') {
      showToast(`Patrón duplicado: ${trackName} P${newIndex + 1}`, { severity: 'success' });
    }

    return newPattern;
  }

  // ============================================
  // LONGITUD DE PATRONES
  // ============================================

  /**
   * Obtiene la longitud de un patrón
   * @param {string} trackName - Nombre del track
   * @param {number} patternIndex - Índice del patrón (default: seleccionado)
   * @returns {number} Longitud del patrón
   */
  function getPatternLength(trackName, patternIndex = null) {
    const index = patternIndex !== null ? patternIndex : getSelectedPatternIndex(trackName);
    const pattern = getPattern(trackName, index);

    return pattern?.length || DEFAULT_PATTERN_LENGTH;
  }

  /**
   * Establece la longitud de un patrón
   * @param {string} trackName - Nombre del track
   * @param {number} newLength - Nueva longitud
   * @param {number} patternIndex - Índice del patrón (default: seleccionado)
   */
  function setPatternLength(trackName, newLength, patternIndex = null) {
    const index = patternIndex !== null ? patternIndex : getSelectedPatternIndex(trackName);
    const pattern = getPattern(trackName, index);

    if (!pattern) return;

    const validLength = clamp(Math.floor(newLength), PATTERN_LENGTH_MIN, PATTERN_LENGTH_MAX);

    // Redimensionar arrays
    pattern.length = validLength;
    pattern.steps = resizePatternArray(pattern.steps, validLength, 0);
    pattern.velocity = resizePatternArray(pattern.velocity, validLength, 1);
    pattern.probability = resizePatternArray(pattern.probability, validLength, 1);
    pattern.modifiedAt = Date.now();

    // Sincronizar con workspace si es el patrón seleccionado
    if (index === getSelectedPatternIndex(trackName)) {
      syncPatternToWorkspace(trackName);
    }

    // Notificar al transport worklet si existe
    const transportWorklet = typeof transportWorkletNode !== 'undefined' ? transportWorkletNode : null;
    if (transportWorklet) {
      transportWorklet.port.postMessage({
        type: 'setPatternLength',
        track: trackName,
        length: validLength
      });
    }

    saveToStorage();

    // Recrear grid visual si la función existe
    if (typeof recreateStepGridForTrack === 'function') {
      recreateStepGridForTrack(trackName);
    }
  }

  // ============================================
  // PERSISTENCIA
  // ============================================

  /**
   * Guarda el banco de patrones en localStorage
   */
  function saveToStorage() {
    const stateRef = typeof state !== 'undefined' ? state : {};

    try {
      const dataToSave = {
        version: 1,
        savedAt: Date.now(),
        patternBank: stateRef.patternBank || {},
        selectedPatternIndex: stateRef.selectedPatternIndex || {}
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
    } catch (error) {
      console.warn('[PatternBank] Error al guardar:', error);
      if (typeof showToast === 'function') {
        showToast('Error al guardar patrones', { severity: 'error' });
      }
    }
  }

  /**
   * Carga el banco de patrones desde localStorage
   * @returns {boolean} True si se cargó correctamente
   */
  function loadFromStorage() {
    const stateRef = typeof state !== 'undefined' ? state : {};

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return false;

      const data = JSON.parse(stored);
      if (!data || data.version !== 1 || !data.patternBank) return false;

      // Restaurar patternBank
      if (!stateRef.patternBank) stateRef.patternBank = {};
      if (!stateRef.selectedPatternIndex) stateRef.selectedPatternIndex = {};

      Object.keys(data.patternBank).forEach(trackName => {
        stateRef.patternBank[trackName] = data.patternBank[trackName];
        stateRef.selectedPatternIndex[trackName] = data.selectedPatternIndex?.[trackName] || 0;
      });

      console.log('[PatternBank] Cargado desde localStorage');
      return true;
    } catch (error) {
      console.warn('[PatternBank] Error al cargar:', error);
      return false;
    }
  }

  // ============================================
  // DIAGNÓSTICO
  // ============================================

  /**
   * Diagnostica el estado del banco de patrones
   * @returns {Object} Resultado del diagnóstico
   */
  function diagnose() {
    const stateRef = typeof state !== 'undefined' ? state : {};
    const patternBank = stateRef.patternBank || {};

    const summary = {
      tracks: 0,
      patterns: 0,
      emptyTracks: 0,
      malformedPatterns: 0,
      invalidSelectedIndexes: 0
    };

    const details = [];

    Object.keys(patternBank).forEach(trackName => {
      const patterns = patternBank[trackName] || [];
      summary.tracks++;
      summary.patterns += patterns.length;

      if (patterns.length === 0) {
        summary.emptyTracks++;
      }

      const selectedIndex = getSelectedPatternIndex(trackName);
      if (selectedIndex < 0 || selectedIndex >= Math.max(1, patterns.length)) {
        summary.invalidSelectedIndexes++;
        details.push({ trackId: trackName, issue: 'selectedIndex', value: selectedIndex });
      }

      patterns.forEach((pattern, index) => {
        if (!pattern || !Array.isArray(pattern.steps)) {
          summary.malformedPatterns++;
          details.push({ trackId: trackName, patternIndex: index, issue: 'malformed' });
        }
      });
    });

    console.log('[PatternBank] Diagnóstico:', summary);
    if (details.length > 0) {
      console.table(details);
    }

    return { summary, details };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const PatternBank = {
    // Creación
    createEmptyPattern,
    createPattern,

    // Obtención
    getTrackPatterns,
    getPattern,
    getSelectedPattern,
    getSelectedPatternIndex,
    getPatternLength,

    // Selección
    selectPattern,

    // Operaciones
    clearPattern,
    copyPattern,
    pastePattern,
    duplicatePattern,

    // Longitud
    setPatternLength,

    // Sincronización
    syncPatternToWorkspace,
    syncWorkspaceToPattern,

    // Utilidades
    normalizePatternSteps,
    resizePatternArray,

    // Persistencia
    saveToStorage,
    loadFromStorage,

    // Diagnóstico
    diagnose,

    // Constantes
    DEFAULT_PATTERN_LENGTH,
    PATTERN_LENGTH_MIN,
    PATTERN_LENGTH_MAX,
    MAX_PATTERNS_PER_TRACK,
    DEFAULT_PATTERN_COLORS
  };

  // Exportación dual
  window.PatternBank = PatternBank;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PatternBank;
  }

  console.log('[PatternBank] Módulo cargado');

})();
