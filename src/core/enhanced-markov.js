/**
 * ============================================================================
 *  NEON GRID MIXER - Enhanced Markov System
 * ============================================================================
 *  Sistema de cadenas de Markov mejorado para generación musical.
 *
 *  Mejoras sobre el sistema básico:
 *  - Orden superior (2-3 pasos de memoria)
 *  - Pesos basados en teoría musical
 *  - Aprendizaje de patrones del usuario
 *  - Memoria de patrones exitosos
 *  - Transiciones contextuales por género/energía
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN
  // ============================================

  const MARKOV_CONFIG = {
    defaultOrder: 2,        // Orden de la cadena (pasos de memoria)
    maxOrder: 3,
    learningRate: 0.1,      // Qué tan rápido aprende de nuevos patrones
    decayRate: 0.01,        // Decaimiento de patrones no usados
    minProbability: 0.05,   // Probabilidad mínima para cualquier transición
    maxHistorySize: 1000,   // Máximo de transiciones en memoria
    successBonus: 0.15,     // Bonus para patrones marcados como exitosos
  };

  // ============================================
  // PESOS MUSICALES
  // ============================================

  /**
   * Pesos para transiciones entre grados de escala
   * Basados en teoría musical (resoluciones, tensiones)
   */
  const SCALE_DEGREE_WEIGHTS = {
    // Desde grado -> hacia grado: peso
    0: { 0: 0.3, 1: 0.8, 2: 0.9, 3: 0.7, 4: 1.0, 5: 0.6, 6: 0.5 }, // Tónica
    1: { 0: 0.7, 1: 0.3, 2: 0.9, 3: 0.5, 4: 0.6, 5: 0.4, 6: 0.8 }, // 2do grado
    2: { 0: 0.6, 1: 0.7, 2: 0.3, 3: 0.9, 4: 0.8, 5: 0.5, 6: 0.4 }, // 3er grado
    3: { 0: 0.5, 1: 0.6, 2: 0.8, 3: 0.3, 4: 1.0, 5: 0.9, 6: 0.4 }, // 4to grado
    4: { 0: 1.0, 1: 0.5, 2: 0.6, 3: 0.8, 4: 0.3, 5: 0.7, 6: 0.9 }, // 5to grado (dominante)
    5: { 0: 0.7, 1: 0.4, 2: 0.5, 3: 0.9, 4: 0.8, 5: 0.3, 6: 0.6 }, // 6to grado
    6: { 0: 0.9, 1: 0.6, 2: 0.5, 3: 0.4, 4: 0.7, 5: 0.8, 6: 0.3 }, // 7mo grado (sensible)
  };

  // RHYTHM_TRANSITION_WEIGHTS BORRADA (2026-08-13): prior rítmico a mano que NUNCA
  // se cableó (la cadena aprende sus propias transiciones en rhythmChain). La cazó el
  // guardián de tablas huérfanas en su primera pasada.

  /**
   * Modificadores de peso por género
   */
  const GENRE_WEIGHT_MODIFIERS = {
    techno: { repetition: 1.3, stepwise: 0.9, leaps: 0.7 },
    house: { repetition: 1.1, stepwise: 1.0, leaps: 0.8 },
    trance: { repetition: 0.9, stepwise: 1.2, leaps: 1.0 },
    dnb: { repetition: 0.8, stepwise: 0.9, leaps: 1.2 },
    ambient: { repetition: 1.0, stepwise: 1.3, leaps: 0.6 },
    jazz: { repetition: 0.6, stepwise: 0.8, leaps: 1.3 },
    rock: { repetition: 1.0, stepwise: 1.0, leaps: 1.0 },
    funk: { repetition: 0.7, stepwise: 1.1, leaps: 0.9 },
  };

  // ============================================
  // ESTADO DEL SISTEMA
  // ============================================

  const markovState = {
    // Matrices de transición por orden
    transitionMatrices: {
      1: new Map(), // Orden 1: estado actual -> siguiente
      2: new Map(), // Orden 2: (estado-1, estado actual) -> siguiente
      3: new Map(), // Orden 3: (estado-2, estado-1, estado actual) -> siguiente
    },
    // Historial de transiciones
    transitionHistory: [],
    // Patrones marcados como exitosos
    successfulPatterns: new Map(),
    // Estadísticas
    stats: {
      totalTransitions: 0,
      uniqueStates: 0,
      learnedPatterns: 0,
    },
    // Contexto actual
    currentContext: {
      genre: 'mixed',
      energy: 0.5,
      lastStates: [],
    },
  };

  // ============================================
  // CADENA DE MARKOV
  // ============================================

  /**
   * Clase para una cadena de Markov de orden variable
   */
  class EnhancedMarkovChain {
    constructor(order = MARKOV_CONFIG.defaultOrder) {
      this.order = Math.min(order, MARKOV_CONFIG.maxOrder);
      this.transitions = new Map();
      this.stateHistory = [];
    }

    /**
     * Genera una clave para el estado compuesto
     */
    _getStateKey(states) {
      return states.join('|');
    }

    /**
     * Añade una transición observada
     */
    addTransition(fromStates, toState, weight = 1.0) {
      if (!Array.isArray(fromStates)) {
        fromStates = [fromStates];
      }

      // Asegurar que tenemos suficientes estados
      while (fromStates.length < this.order) {
        fromStates.unshift(null);
      }

      const key = this._getStateKey(fromStates.slice(-this.order));

      if (!this.transitions.has(key)) {
        this.transitions.set(key, new Map());
      }

      const transitionMap = this.transitions.get(key);
      const currentWeight = transitionMap.get(toState) || 0;
      transitionMap.set(toState, currentWeight + weight);

      // Actualizar estadísticas globales
      markovState.stats.totalTransitions++;
      markovState.stats.uniqueStates = this.transitions.size;
    }

    /**
     * Obtiene el siguiente estado basado en probabilidades
     */
    getNextState(currentStates, options = {}) {
      const {
        genre = 'mixed',
        energy = 0.5,
        applyMusicTheory = true,
        temperature = 1.0, // 0 = determinístico, 1+ = más aleatorio
      } = options;

      if (!Array.isArray(currentStates)) {
        currentStates = [currentStates];
      }

      // Buscar transiciones para diferentes órdenes (mayor a menor)
      let transitionMap = null;
      let lookbackOrder = Math.min(this.order, currentStates.length);

      while (lookbackOrder > 0 && !transitionMap) {
        const key = this._getStateKey(currentStates.slice(-lookbackOrder));
        transitionMap = this.transitions.get(key);
        lookbackOrder--;
      }

      // Si no hay transiciones, devolver estado aleatorio o null
      if (!transitionMap || transitionMap.size === 0) {
        return this._getRandomFallback(currentStates, genre);
      }

      // Calcular probabilidades con pesos musicales
      const probabilities = this._calculateProbabilities(
        currentStates,
        transitionMap,
        { genre, energy, applyMusicTheory, temperature }
      );

      // Seleccionar siguiente estado
      return this._weightedRandomSelect(probabilities);
    }

    /**
     * Calcula probabilidades ajustadas
     */
    _calculateProbabilities(currentStates, transitionMap, options) {
      const { genre, energy, applyMusicTheory, temperature } = options;
      const lastState = currentStates[currentStates.length - 1];

      const probabilities = new Map();
      let totalWeight = 0;

      for (const [nextState, baseWeight] of transitionMap) {
        let adjustedWeight = baseWeight;

        // Aplicar pesos de teoría musical
        if (applyMusicTheory && typeof lastState === 'number' && typeof nextState === 'number') {
          const degreeLast = ((lastState % 7) + 7) % 7;
          const degreeNext = ((nextState % 7) + 7) % 7;
          const theoryWeight = SCALE_DEGREE_WEIGHTS[degreeLast]?.[degreeNext] || 0.5;
          adjustedWeight *= theoryWeight;
        }

        // Aplicar modificadores de género
        const genreMod = GENRE_WEIGHT_MODIFIERS[genre] || GENRE_WEIGHT_MODIFIERS.rock;
        if (nextState === lastState) {
          adjustedWeight *= genreMod.repetition;
        } else if (Math.abs(nextState - lastState) <= 2) {
          adjustedWeight *= genreMod.stepwise;
        } else {
          adjustedWeight *= genreMod.leaps;
        }

        // Aplicar temperatura
        adjustedWeight = Math.pow(adjustedWeight, 1 / temperature);

        // Aplicar bonus de patrones exitosos
        const patternKey = this._getStateKey([...currentStates.slice(-2), nextState]);
        if (markovState.successfulPatterns.has(patternKey)) {
          adjustedWeight *= (1 + MARKOV_CONFIG.successBonus);
        }

        // Aplicar energía
        // Alta energía favorece más variedad, baja energía favorece repetición
        if (energy > 0.6 && nextState !== lastState) {
          adjustedWeight *= 1 + (energy - 0.5) * 0.5;
        } else if (energy < 0.4 && nextState === lastState) {
          adjustedWeight *= 1 + (0.5 - energy) * 0.5;
        }

        probabilities.set(nextState, adjustedWeight);
        totalWeight += adjustedWeight;
      }

      // Normalizar
      for (const [state, weight] of probabilities) {
        probabilities.set(state, weight / totalWeight);
      }

      return probabilities;
    }

    /**
     * Selección aleatoria ponderada
     */
    _weightedRandomSelect(probabilities) {
      const random = Math.random();
      let cumulative = 0;

      for (const [state, probability] of probabilities) {
        cumulative += probability;
        if (random <= cumulative) {
          return state;
        }
      }

      // Fallback: primer estado
      return probabilities.keys().next().value;
    }

    /**
     * Fallback cuando no hay transiciones conocidas
     */
    _getRandomFallback(currentStates, genre) {
      const lastState = currentStates[currentStates.length - 1];

      // Generar estado cercano basado en teoría musical
      if (typeof lastState === 'number') {
        const possibleMoves = [-2, -1, 0, 1, 2];
        const genreMod = GENRE_WEIGHT_MODIFIERS[genre] || {};

        // Peso más alto para movimientos pequeños
        const weights = possibleMoves.map(move => {
          if (move === 0) return genreMod.repetition || 1.0;
          if (Math.abs(move) === 1) return genreMod.stepwise || 1.0;
          return genreMod.leaps || 0.8;
        });

        const totalWeight = weights.reduce((a, b) => a + b, 0);
        let random = Math.random() * totalWeight;

        for (let i = 0; i < possibleMoves.length; i++) {
          random -= weights[i];
          if (random <= 0) {
            return lastState + possibleMoves[i];
          }
        }
      }

      return lastState || 0;
    }

    /**
     * Genera una secuencia de estados
     */
    generateSequence(startStates, length, options = {}) {
      const sequence = [...startStates];

      for (let i = 0; i < length; i++) {
        const nextState = this.getNextState(sequence, options);
        if (nextState !== null && nextState !== undefined) {
          sequence.push(nextState);
        }
      }

      return sequence.slice(startStates.length);
    }

    /**
     * Entrena con una secuencia de estados
     */
    trainFromSequence(sequence, weight = 1.0) {
      for (let i = this.order; i < sequence.length; i++) {
        const fromStates = sequence.slice(i - this.order, i);
        const toState = sequence[i];
        this.addTransition(fromStates, toState, weight);
      }
    }

    /**
     * Marca un patrón como exitoso
     */
    markPatternSuccessful(pattern) {
      const key = this._getStateKey(pattern);
      const currentScore = markovState.successfulPatterns.get(key) || 0;
      markovState.successfulPatterns.set(key, currentScore + 1);
      markovState.stats.learnedPatterns = markovState.successfulPatterns.size;
    }

    /**
     * Exporta la matriz de transiciones
     */
    exportTransitions() {
      const exported = {};
      for (const [key, transitionMap] of this.transitions) {
        exported[key] = Object.fromEntries(transitionMap);
      }
      return exported;
    }

    /**
     * Importa una matriz de transiciones
     */
    importTransitions(data) {
      for (const [key, transitions] of Object.entries(data)) {
        this.transitions.set(key, new Map(Object.entries(transitions)));
      }
    }
  }

  // ============================================
  // CADENAS ESPECIALIZADAS
  // ============================================

  // Cadena para melodías
  const melodyChain = new EnhancedMarkovChain(2);

  // Cadena para ritmos
  const rhythmChain = new EnhancedMarkovChain(3);

  // Cadena para progresiones de acordes
  const chordChain = new EnhancedMarkovChain(2);

  // Pre-entrenar con patrones musicales comunes
  function initializeDefaultPatterns() {
    // Patrones melódicos comunes (grados de escala)
    const commonMelodies = [
      [0, 2, 4, 2, 0],           // Arpegio ascendente-descendente
      [0, 4, 3, 2, 1, 0],        // Escala descendente
      [0, 1, 2, 3, 4],           // Escala ascendente
      [0, 2, 0, 4, 0],           // Tónica con saltos
      [0, 4, 7, 4, 0],           // Arpegio de acorde
      [4, 3, 2, 1, 0],           // Resolución a tónica
      [0, 0, 2, 2, 4, 4],        // Repeticiones
      [0, 2, 1, 3, 2, 4, 3, 5],  // Secuencia ascendente
    ];

    commonMelodies.forEach(melody => {
      melodyChain.trainFromSequence(melody, 0.5);
    });

    // Patrones rítmicos comunes
    const commonRhythms = [
      [1, 0, 1, 0, 1, 0, 1, 0],     // Negras
      [1, 1, 0, 0, 1, 1, 0, 0],     // Dos corcheas + silencio
      [1, 0, 0, 1, 0, 0, 1, 0],     // Tresillo feel
      [1, 0, 1, 1, 0, 1, 0, 1],     // Sincopado
      [1, 1, 1, 1, 0, 0, 0, 0],     // Burst
      [1, 0, 0, 0, 1, 0, 0, 0],     // Espaciado
    ];

    commonRhythms.forEach(rhythm => {
      rhythmChain.trainFromSequence(rhythm, 0.5);
    });

    // Progresiones de acordes comunes (grados)
    const commonChords = [
      [0, 3, 4, 0],     // I - IV - V - I
      [0, 5, 3, 4],     // I - vi - IV - V
      [0, 4, 5, 3],     // I - V - vi - IV
      [1, 4, 0, 0],     // ii - V - I
      [0, 0, 3, 4],     // I - I - IV - V
      [5, 3, 0, 4],     // vi - IV - I - V
    ];

    commonChords.forEach(prog => {
      chordChain.trainFromSequence(prog, 0.5);
    });

    console.log('[EnhancedMarkov] Patrones por defecto inicializados');
  }

  // ============================================
  // INTEGRACIÓN CON AUTO DJ
  // ============================================

  /**
   * Genera una línea de bajo usando Markov
   */
  function generateBassLine(length = 8, options = {}) {
    const {
      rootNote = 0,
      genre = 'mixed',
      energy = 0.5,
    } = options;

    // Comenzar desde la tónica o cercano
    const startStates = [rootNote, rootNote + (Math.random() < 0.5 ? 2 : 4)];

    const sequence = melodyChain.generateSequence(startStates, length, {
      genre,
      energy,
      applyMusicTheory: true,
      temperature: 0.8 + energy * 0.4,
    });

    return sequence;
  }

  /**
   * Genera un patrón rítmico usando Markov
   */
  function generateRhythmPattern(length = 16, options = {}) {
    const {
      genre = 'mixed',
      density = 0.5, // 0 = sparse, 1 = dense
    } = options;

    // Comenzar con hit
    const startStates = [1, density > 0.5 ? 1 : 0, 1];

    const sequence = rhythmChain.generateSequence(startStates, length - 3, {
      genre,
      energy: density,
      temperature: 1.0,
    });

    return [...startStates, ...sequence].slice(0, length);
  }

  /**
   * Genera una progresión de acordes
   */
  function generateChordProgression(length = 4, options = {}) {
    const {
      startChord = 0, // Comenzar en tónica
      genre = 'mixed',
    } = options;

    const startStates = [startChord];

    return chordChain.generateSequence(startStates, length, {
      genre,
      applyMusicTheory: true,
      temperature: 0.7,
    });
  }

  /**
   * Hook para Auto DJ - aplica generación Markov
   */
  function autoDjMarkovHook(genre, intensity, isPhraseBoundary) {
    let actionsCount = 0;

    // Actualizar contexto
    markovState.currentContext.genre = genre;
    markovState.currentContext.energy = intensity;

    // Solo actuar en boundaries con cierta probabilidad
    if (!isPhraseBoundary) return actionsCount;
    if (Math.random() > 0.25 + intensity * 0.25) return actionsCount;

    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState) return actionsCount;

    // Decidir qué generar
    const action = Math.random();

    if (action < 0.4) {
      // Generar nueva línea de bajo
      const bassLine = generateBassLine(8, { genre, energy: intensity });
      if (globalState.bassNotesByStep) {
        const rhythm = generateRhythmPattern(16, { genre, density: intensity });
        let noteIndex = 0;
        for (let i = 0; i < 16; i++) {
          if (rhythm[i] && noteIndex < bassLine.length) {
            // Convertir grado de escala a nota MIDI
            const rootMidi = globalState.harmonyRootNote || 36;
            const scale = globalState.currentScale || [0, 2, 4, 5, 7, 9, 11];
            const degree = bassLine[noteIndex];
            const octave = Math.floor(degree / scale.length);
            const noteInOctave = scale[((degree % scale.length) + scale.length) % scale.length];
            // PLEGAR A REGISTRO DE BAJO (2026-09-01, quienSono del usuario en acid: el bajo
            // clavado en 54/57 = harmonyRootNote 48 + grados, UNA OCTAVA por encima de donde
            // vive un bajo). Escribía sin pliegue — como musical-motifs y el
            // applyBassLineToPattern de harmony-engine (rutas de UI/manual); la red de
            // verdad está en el CONSUMIDOR (trigger-bass pliega 28-57 toda nota generada).
            let notaGraveMarkov = rootMidi + noteInOctave + octave * 12;
            while (notaGraveMarkov > 48) notaGraveMarkov -= 12;
            while (notaGraveMarkov < 28) notaGraveMarkov += 12;
            globalState.bassNotesByStep[i] = notaGraveMarkov;
            noteIndex++;
          } else {
            globalState.bassNotesByStep[i] = null;
          }
        }
        actionsCount++;
        console.log('[EnhancedMarkov] Nueva línea de bajo generada');
      }
    } else if (action < 0.7) {
      // Generar patrón rítmico para un track
      const rhythm = generateRhythmPattern(16, { genre, density: intensity });
      const tracks = ['hihat', 'clap', 'snare'];
      const targetTrack = tracks[Math.floor(Math.random() * tracks.length)];

      // LO QUE EL GÉNERO NO TIENE, MARKOV NO LO INVENTA (2026-09-07, medieval: reescribía el
      // charles entero a semicorcheas sobre una fila de género a cero).
      const pistaVetada = typeof window.generoSinPista === 'function' && window.generoSinPista(targetTrack);
      if (!pistaVetada && globalState.patterns && globalState.patterns[targetTrack]) {
        let nuevoPatron = rhythm.map(v => v === 1);
        // RESPETAR LAS FIRMAS DE GÉNERO: este escritor "creativo" metía claps/cajas
        // densos en géneros donde están PROHIBIDOS (ingravidez: "sigue el clap todo
        // el rato y no está pintado" — sonido fantasma fuera de los clips). Mismo
        // enforcement que el sampler y la resiembra: required→1, forbidden→0.
        const genreKey = String(globalState.autoComposerGenre || '').toLowerCase();
        const trackSig = (window.AUTO_COMPOSER_GENRE_SIGNATURES || {})[genreKey]?.[targetTrack];
        if (trackSig) {
          if (Array.isArray(trackSig.required)) {
            for (const stepReq of trackSig.required) {
              if (stepReq >= 0 && stepReq < nuevoPatron.length) nuevoPatron[stepReq] = true;
            }
          }
          if (Array.isArray(trackSig.forbidden)) {
            for (const stepForb of trackSig.forbidden) {
              if (stepForb >= 0 && stepForb < nuevoPatron.length) nuevoPatron[stepForb] = false;
            }
          }
        }
        globalState.patterns[targetTrack] = nuevoPatron;
        actionsCount++;
        console.log(`[EnhancedMarkov] Nuevo patrón para ${targetTrack}`);
      }
    }

    return actionsCount;
  }

  /**
   * Aprende del patrón actual (feedback del usuario)
   */
  function learnFromCurrentPattern(trackName = 'bass') {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState) return;

    // Aprender patrones rítmicos
    if (globalState.patterns && globalState.patterns[trackName]) {
      const pattern = globalState.patterns[trackName].map(v => v ? 1 : 0);
      rhythmChain.trainFromSequence(pattern, MARKOV_CONFIG.learningRate);
    }

    // Aprender líneas de bajo
    if (trackName === 'bass' && globalState.bassNotesByStep) {
      const notes = globalState.bassNotesByStep.filter(n => n !== null);
      if (notes.length >= 3) {
        melodyChain.trainFromSequence(notes, MARKOV_CONFIG.learningRate);
      }
    }

    console.log('[EnhancedMarkov] Aprendido de patrón:', trackName);
  }

  /**
   * Marca el patrón actual como exitoso
   */
  function markCurrentPatternSuccessful(trackName = 'bass') {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState) return;

    if (globalState.patterns && globalState.patterns[trackName]) {
      const pattern = globalState.patterns[trackName].map(v => v ? 1 : 0);
      rhythmChain.markPatternSuccessful(pattern);
    }

    console.log('[EnhancedMarkov] Patrón marcado como exitoso:', trackName);
  }

  // Inicializar patrones por defecto
  initializeDefaultPatterns();

  // ============================================
  // DIAGNÓSTICO
  // ============================================

  function getMarkovSystemInfo() {
    return {
      melodyTransitions: melodyChain.transitions.size,
      rhythmTransitions: rhythmChain.transitions.size,
      chordTransitions: chordChain.transitions.size,
      totalTransitions: markovState.stats.totalTransitions,
      successfulPatterns: markovState.successfulPatterns.size,
      currentGenre: markovState.currentContext.genre,
      currentEnergy: markovState.currentContext.energy,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const EnhancedMarkov = {
    // Configuración
    MARKOV_CONFIG,
    SCALE_DEGREE_WEIGHTS,
    GENRE_WEIGHT_MODIFIERS,

    // Clase
    EnhancedMarkovChain,

    // Cadenas especializadas
    melodyChain,
    rhythmChain,
    chordChain,

    // Generación
    generateBassLine,
    generateRhythmPattern,
    generateChordProgression,

    // Auto DJ Hook
    autoDjMarkovHook,

    // Aprendizaje
    learnFromCurrentPattern,
    markCurrentPatternSuccessful,

    // Diagnóstico
    getMarkovSystemInfo,
    getState: () => markovState,
  };

  // Exportación dual
  window.EnhancedMarkov = EnhancedMarkov;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = EnhancedMarkov;
  }

  console.log('[EnhancedMarkov] Sistema de Markov mejorado cargado');

})();
