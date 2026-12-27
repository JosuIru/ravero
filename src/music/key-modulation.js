/**
 * ============================================================================
 *  NEON GRID MIXER - Key Modulation
 * ============================================================================
 *  Sistema de modulación tonal para cambios de tonalidad durante la canción.
 *
 *  Responsabilidades:
 *  - Cambios de tonalidad (modulaciones)
 *  - Relaciones armónicas entre tonalidades
 *  - Preferencias de modulación por género
 *  - Historial de modulaciones
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES DE MODULACIÓN
  // ============================================

  /**
   * Relaciones de modulación comunes (en semitonos)
   */
  const MODULATION_RELATIONSHIPS = {
    // Modulaciones hacia arriba (más brillantes)
    upFifth: 7,           // Dominante (ej: C → G)
    upFourth: 5,          // Subdominante (ej: C → F)
    upMajorSecond: 2,     // Tono arriba (ej: C → D)
    upMinorThird: 3,      // Relativo menor/mayor (ej: C → Eb)
    upMajorThird: 4,      // Mediante (ej: C → E)

    // Modulaciones hacia abajo (más oscuras)
    downFifth: -7,        // (ej: C → F)
    downMinorSecond: -1,  // Semitono abajo (ej: C → B)
    downMajorSecond: -2,  // Tono abajo (ej: C → Bb)
    downMinorThird: -3,   // (ej: C → A)

    // Modulaciones dramáticas
    tritone: 6,           // Muy dramático (ej: C → F#)
    parallelMinor: 0,     // Cambio de modo (C mayor → C menor)
  };

  /**
   * Modulaciones recomendadas por género musical
   */
  const GENRE_MODULATION_PREFERENCES = {
    pop: ['upFourth', 'upFifth', 'upMajorSecond'],
    rock: ['upFourth', 'downMinorThird', 'upFifth'],
    metal: ['downMinorSecond', 'tritone', 'downMinorThird'],
    jazz: ['upFifth', 'upMajorSecond', 'tritone'],
    edm: ['upMajorSecond', 'upMinorThird', 'upMajorThird'],
    trance: ['upMajorSecond', 'upMinorThird', 'upMajorThird'],
    house: ['upFourth', 'upFifth'],
    techno: ['upMinorThird', 'downMinorThird', 'tritone'],
    ambient: ['upMajorThird', 'upFourth', 'parallelMinor'],
    blues: ['upFourth', 'upFifth'],
    funk: ['upFourth', 'downMinorThird'],
    classical: ['upFifth', 'upFourth', 'downMinorThird'],
    reggae: ['upFourth', 'upFifth'],
    hiphop: ['upMinorThird', 'upFourth'],
  };

  /**
   * Nombres de las notas
   */
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  // NOTE_NAMES solo tiene sostenidos, pero la app usa claves en bemol (Bb, Eb…).
  // Sin esto, indexOf('Bb') === -1 y la modulación abortaba en silencio.
  const FLAT_TO_SHARP = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
  const normalizeKeyName = (key) => FLAT_TO_SHARP[key] || key;

  // ============================================
  // ESTADO DE MODULACIÓN
  // ============================================

  const modulationState = {
    originalKey: 'C',
    currentKey: 'C',
    currentScale: 'minor',
    modulationHistory: [],
    isModulating: false,
  };

  // ============================================
  // FUNCIONES PRINCIPALES
  // ============================================

  /**
   * Modula a una nueva tonalidad
   * @param {string} modulationType - Tipo de modulación (upFifth, downMinorThird, etc.)
   * @param {number} transitionBars - Compases para la transición
   * @returns {string|null} Nueva tonalidad o null si hay error
   */
  function modulateKey(modulationType, transitionBars = 2) {
    const semitones = MODULATION_RELATIONSHIPS[modulationType];
    if (semitones === undefined) {
      console.warn(`[KeyModulation] Tipo desconocido: ${modulationType}`);
      return null;
    }

    const currentKeyIndex = NOTE_NAMES.indexOf(normalizeKeyName(modulationState.currentKey));
    if (currentKeyIndex === -1) {
      console.warn(`[KeyModulation] Tonalidad inválida: ${modulationState.currentKey}`);
      return null;
    }

    // Calcular nueva tonalidad
    const newKeyIndex = (currentKeyIndex + semitones + 12) % 12;
    const newKey = NOTE_NAMES[newKeyIndex];

    // Manejar cambio de modo para parallelMinor
    let newScale = modulationState.currentScale;
    if (modulationType === 'parallelMinor') {
      newScale = newScale === 'minor' ? 'major' : 'minor';
    }

    // Obtener referencia al estado global
    const stateRef = typeof state !== 'undefined' ? state : {};

    // Guardar historial
    modulationState.modulationHistory.push({
      from: modulationState.currentKey,
      to: newKey,
      type: modulationType,
      bar: stateRef.currentBar || 0,
      timestamp: Date.now(),
    });

    const previousKey = modulationState.currentKey;
    modulationState.currentKey = newKey;
    modulationState.currentScale = newScale;
    modulationState.isModulating = true;

    // Aplicar la modulación al HarmonyEngine si existe
    if (typeof HarmonyEngine !== 'undefined') {
      HarmonyEngine.setKey(newKey);
      if (modulationType === 'parallelMinor') {
        HarmonyEngine.setScale(newScale);
      }
    }

    // Actualizar state global
    if (stateRef) {
      stateRef.harmonyKey = newKey;
      if (modulationType === 'parallelMinor') {
        stateRef.harmonyScale = newScale;
      }
    }

    // Programar cadencia de preparación si es necesario
    if (transitionBars > 1 && typeof HarmonyEngine !== 'undefined' && HarmonyEngine.applyCadence) {
      const cadence = HarmonyEngine.applyCadence('perfect');
      console.log(`[KeyModulation] Cadencia preparada: ${JSON.stringify(cadence)}`);
    }

    // Calcular duración de la transición
    const bpm = stateRef.bpm || 120;
    const transitionMs = (60 / bpm) * 4 * transitionBars * 1000;

    setTimeout(() => {
      modulationState.isModulating = false;
    }, transitionMs);

    console.log(`[KeyModulation] ${previousKey} → ${newKey} (${modulationType})`);

    return newKey;
  }

  /**
   * Modula automáticamente basado en el género actual
   * @param {number} probability - Probabilidad de modulación (0-1)
   * @returns {string|null} Nueva tonalidad o null si no moduló
   */
  function autoModulate(probability = 0.3) {
    if (Math.random() > probability) return null;

    const stateRef = typeof state !== 'undefined' ? state : {};
    const genre = stateRef.autoComposerGenre || 'pop';
    const preferences = GENRE_MODULATION_PREFERENCES[genre] || GENRE_MODULATION_PREFERENCES.pop;

    // Seleccionar modulación aleatoria de las preferencias del género
    const modulationType = preferences[Math.floor(Math.random() * preferences.length)];

    return modulateKey(modulationType, 2);
  }

  /**
   * Vuelve a la tonalidad original
   */
  function returnToOriginalKey() {
    const originalKey = modulationState.originalKey;

    if (typeof HarmonyEngine !== 'undefined') {
      HarmonyEngine.setKey(originalKey);
    }

    const stateRef = typeof state !== 'undefined' ? state : {};
    if (stateRef) {
      stateRef.harmonyKey = originalKey;
    }

    modulationState.currentKey = originalKey;

    console.log(`[KeyModulation] Vuelta a tonalidad original: ${originalKey}`);
  }

  /**
   * Establece la tonalidad original (llamar al inicio de la canción)
   * @param {string} key - Tonalidad inicial
   * @param {string} scale - Escala inicial ('major' o 'minor')
   */
  function setOriginalKey(key, scale = 'minor') {
    if (!NOTE_NAMES.includes(key)) {
      console.warn(`[KeyModulation] Tonalidad inválida: ${key}`);
      return;
    }

    modulationState.originalKey = key;
    modulationState.currentKey = key;
    modulationState.currentScale = scale;
    modulationState.modulationHistory = [];
    modulationState.isModulating = false;

    console.log(`[KeyModulation] Tonalidad original: ${key} ${scale}`);
  }

  /**
   * Obtiene la tonalidad actual
   * @returns {string} Tonalidad actual
   */
  function getCurrentKey() {
    return modulationState.currentKey;
  }

  /**
   * Obtiene la escala actual
   * @returns {string} Escala actual
   */
  function getCurrentScale() {
    return modulationState.currentScale;
  }

  /**
   * Verifica si está en proceso de modulación
   * @returns {boolean} True si está modulando
   */
  function isModulating() {
    return modulationState.isModulating;
  }

  /**
   * Obtiene el historial de modulaciones
   * @returns {Array} Historial de modulaciones
   */
  function getModulationHistory() {
    return [...modulationState.modulationHistory];
  }

  /**
   * Obtiene las modulaciones recomendadas para un género
   * @param {string} genre - Género musical
   * @returns {Array} Lista de tipos de modulación recomendados
   */
  function getGenreModulations(genre) {
    return GENRE_MODULATION_PREFERENCES[genre] || GENRE_MODULATION_PREFERENCES.pop;
  }

  /**
   * Calcula la tonalidad resultante de una modulación sin aplicarla
   * @param {string} fromKey - Tonalidad origen
   * @param {string} modulationType - Tipo de modulación
   * @returns {string|null} Tonalidad destino
   */
  function calculateModulation(fromKey, modulationType) {
    const semitones = MODULATION_RELATIONSHIPS[modulationType];
    if (semitones === undefined) return null;

    const keyIndex = NOTE_NAMES.indexOf(normalizeKeyName(fromKey));
    if (keyIndex === -1) return null;

    const newKeyIndex = (keyIndex + semitones + 12) % 12;
    return NOTE_NAMES[newKeyIndex];
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  /**
   * La tónica que suena AHORA: la de la frase más el desplazamiento vivo (modulación del AutoDJ, lift
   * del medley celta). Quien cuantiza o coloca alturas contra autoComposerPhraseRoot a secas canta en
   * la tonalidad de antes en cuanto la canción modula. `porDefecto` es la reserva sin tónica en el estado.
   */
  function tonicaViva(porDefecto = 48) {
    const estado = window.state || {};
    return (Number(estado.autoComposerPhraseRoot) || porDefecto) + (Number(estado.autoComposerKeyShift) || 0);
  }

  const KeyModulation = {
    // Funciones principales
    modulateKey,
    autoModulate,
    returnToOriginalKey,
    setOriginalKey,

    // Getters
    getCurrentKey,
    getCurrentScale,
    isModulating,
    getModulationHistory,
    getGenreModulations,

    // Utilidades
    calculateModulation,
    tonicaViva,

    // Constantes
    MODULATION_RELATIONSHIPS,
    GENRE_MODULATION_PREFERENCES,
    NOTE_NAMES,
  };

  // Exportación dual
  window.KeyModulation = KeyModulation;

  // Compatibilidad con funciones globales existentes
  window.modulateKey = modulateKey;
  window.autoModulate = autoModulate;
  window.returnToOriginalKey = returnToOriginalKey;
  window.setOriginalKey = setOriginalKey;
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (MODULATION_RELATIONSHIPS)

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = KeyModulation;
  }

  console.log('[KeyModulation] Módulo cargado');

})();
