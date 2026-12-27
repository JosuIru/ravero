/**
 * ============================================================================
 *  NEON GRID MIXER - Genetic Pattern Evolution
 * ============================================================================
 *  Sistema de algoritmos genéticos para evolución de patrones musicales.
 *
 *  Responsabilidades:
 *  - Fitness basado en teoría musical
 *  - Crossover entre patrones exitosos
 *  - Mutaciones controladas
 *  - Selección natural de patrones
 *  - Evolución a lo largo de la sesión
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN
  // ============================================

  const GENETIC_CONFIG = {
    populationSize: 16,
    eliteCount: 4, // Patrones que pasan sin modificación
    mutationRate: 0.15,
    crossoverRate: 0.7,
    maxGenerations: 100,
    fitnessThreshold: 0.8, // Fitness mínimo para considerar "bueno"
    diversityWeight: 0.2, // Peso de la diversidad en el fitness
  };

  // Pesos para el cálculo de fitness
  const FITNESS_WEIGHTS = {
    rhythmicBalance: 0.2,      // Balance de hits y silencios
    syncopation: 0.15,         // Presencia de síncopas
    repetitionPattern: 0.15,   // Patrones de repetición interesantes
    accentPlacement: 0.15,     // Acentos en tiempos fuertes/débiles
    densityAppropriate: 0.15,  // Densidad apropiada al género
    groove: 0.1,               // Sensación de groove
    variation: 0.1,            // Variación interna
  };

  // Densidades objetivo por género
  const GENRE_TARGET_DENSITY = {
    techno: { kick: 0.25, snare: 0.125, hihat: 0.5, clap: 0.125 },
    house: { kick: 0.25, snare: 0.125, hihat: 0.375, clap: 0.125 },
    drumandbass: { kick: 0.1875, snare: 0.1875, hihat: 0.5, clap: 0.0625 }, // clave canónica (no 'dnb': el lookup recibe 'drumandbass')
    trap: { kick: 0.125, snare: 0.125, hihat: 0.75, clap: 0.125 },
    ambient: { kick: 0.0625, snare: 0.0625, hihat: 0.125, clap: 0.0625 },
    lofi: { kick: 0.125, snare: 0.125, hihat: 0.25, clap: 0.0625 },
    rock: { kick: 0.25, snare: 0.25, hihat: 0.5, clap: 0.0 },    hardrock: { kick: 0.28, snare: 0.25, hihat: 0.5, clap: 0.0 },
    funkrock: { kick: 0.3125, snare: 0.25, hihat: 0.75, clap: 0.0 },   // 16avos: el charles no para
    grunge: { kick: 0.25, snare: 0.25, hihat: 0.375, clap: 0.0 },      // pesado y espaciado
    funk: { kick: 0.1875, snare: 0.1875, hihat: 0.4375, clap: 0.125 },
    reggae: { kick: 0.125, snare: 0.0625, hihat: 0.25, clap: 0.0625 },
    ska: { kick: 0.1875, snare: 0.25, hihat: 0.5, clap: 0.0625 },
    punk: { kick: 0.3125, snare: 0.3125, hihat: 0.5, clap: 0.0 },
    metal: { kick: 0.4375, snare: 0.25, hihat: 0.5625, clap: 0.0 },
    blues: { kick: 0.1875, snare: 0.1875, hihat: 0.375, clap: 0.0 },
    synthwave: { kick: 0.25, snare: 0.125, hihat: 0.375, clap: 0.125 },
    drill: { kick: 0.125, snare: 0.0625, hihat: 0.6875, clap: 0.0625 },
    afrobeats: { kick: 0.25, snare: 0.125, hihat: 0.5, clap: 0.125 },
    reggaeton: { kick: 0.3125, snare: 0.1875, hihat: 0.4375, clap: 0.0625 },
    dark: { kick: 0.1875, snare: 0.125, hihat: 0.3125, clap: 0.0625 },
  };

  // ============================================
  // FITNESS APRENDIDO (datos CC) — verosimilitud bajo el modelo posicional de
  // Groove MIDI (DrumsPositionalSampler). Mezcla con el fitness heurístico según
  // peso. Validado offline en scripts/eval/pattern-fitness.js (real > aleatorio).
  // Flag: LEARNED_FITNESS_WEIGHT (0..1, def 0.3; 0 = solo teoría). El interruptor LEARNED_FITNESS_ENABLED, maduro, se inlinó el 2026-10-17.
  // ============================================
  function getLearnedFitnessWeight() {
    const weight = (typeof window !== 'undefined') ? Number(window.LEARNED_FITNESS_WEIGHT) : NaN;
    return Number.isFinite(weight) ? Math.max(0, Math.min(1, weight)) : 0.3;
  }

  // PERF: log(p)/log(1-p) precalculados y cacheados por (género, track). El modelo
  // no cambia en sesión, así que el GA evalúa fitness SIN Math.log/clamp/lookup en
  // el hot loop (solo sumas) — clave para no saturar el hilo de audio (cortes).
  const _learnedLogCache = new Map();
  function getLearnedLogProbs(genre, trackType) {
    const key = `${genre || 'mixed'}:${trackType}`;
    if (_learnedLogCache.has(key)) return _learnedLogCache.get(key);
    let result = null;
    const model = (typeof window !== 'undefined' && window.DrumsPositionalSampler
      && window.DrumsPositionalSampler.getModel) ? window.DrumsPositionalSampler.getModel() : null;
    const genreModel = model && model.byGenre && (model.byGenre[genre || 'mixed'] || model.byGenre.mixed);
    const track = genreModel && genreModel[trackType];
    const hitProbability = (track && Array.isArray(track.hitProbability) && track.hitProbability.length === 16)
      ? track.hitProbability : null;
    if (hitProbability) {
      const logHit = new Array(16);
      const logRest = new Array(16);
      for (let s = 0; s < 16; s += 1) {
        const p = Math.max(1e-4, Math.min(1 - 1e-4, Number(hitProbability[s]) || 0));
        logHit[s] = Math.log(p);
        logRest[s] = Math.log(1 - p);
      }
      result = { logHit, logRest };
      _learnedLogCache.set(key, result); // solo cachear cuando el modelo ya cargó
    }
    return result;
  }

  // Verosimilitud geométrica media por paso (1 = encaja con la distribución del género).
  function learnedLikelihood(pattern, logProbs) {
    let logSum = 0;
    for (let step = 0; step < 16; step += 1) {
      logSum += pattern[step] ? logProbs.logHit[step] : logProbs.logRest[step];
    }
    return Math.exp(logSum / 16);
  }

  // ============================================
  // ESTADO DEL SISTEMA
  // ============================================

  const geneticState = {
    populations: {
      kick: [],
      snare: [],
      hihat: [],
      clap: [],
      bass: [],
    },
    generation: 0,
    bestPatterns: new Map(),
    fitnessHistory: [],
    currentGenre: 'mixed',
    isEvolving: false,
  };

  // ============================================
  // CLASE PATTERN INDIVIDUAL
  // ============================================

  class PatternIndividual {
    constructor(pattern, trackType = 'kick') {
      this.id = `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      this.pattern = pattern.slice(0, 16);
      this.trackType = trackType;
      this.fitness = 0;
      this.generation = geneticState.generation;
      this.parentIds = [];
      this.mutations = [];
    }

    /**
     * Calcula el fitness del patrón
     */
    calculateFitness(genre = 'mixed') {
      let totalFitness = 0;

      // 1. Balance rítmico
      const density = this.pattern.filter(Boolean).length / 16;
      const targetDensity = GENRE_TARGET_DENSITY[genre]?.[this.trackType] || 0.25;
      const densityDiff = Math.abs(density - targetDensity);
      const rhythmicBalanceFitness = 1 - Math.min(1, densityDiff * 3);
      totalFitness += rhythmicBalanceFitness * FITNESS_WEIGHTS.rhythmicBalance;

      // 2. Sincopación
      const syncopationFitness = this._calculateSyncopation();
      totalFitness += syncopationFitness * FITNESS_WEIGHTS.syncopation;

      // 3. Patrón de repetición
      const repetitionFitness = this._calculateRepetitionPattern();
      totalFitness += repetitionFitness * FITNESS_WEIGHTS.repetitionPattern;

      // 4. Colocación de acentos
      const accentFitness = this._calculateAccentPlacement();
      totalFitness += accentFitness * FITNESS_WEIGHTS.accentPlacement;

      // 5. Densidad apropiada
      const densityFitness = 1 - densityDiff;
      totalFitness += densityFitness * FITNESS_WEIGHTS.densityAppropriate;

      // 6. Groove
      const grooveFitness = this._calculateGroove();
      totalFitness += grooveFitness * FITNESS_WEIGHTS.groove;

      // 7. Variación interna
      const variationFitness = this._calculateVariation();
      totalFitness += variationFitness * FITNESS_WEIGHTS.variation;

      const heuristicFitness = Math.max(0, Math.min(1, totalFitness));

      // 8. Verosimilitud APRENDIDA (datos CC): mezcla con el heurístico según peso.
      // Si no hay modelo cargado o el flag está off → fitness heurístico intacto.
      const learnedWeight = getLearnedFitnessWeight();
      const logProbs = learnedWeight > 0 ? getLearnedLogProbs(genre, this.trackType) : null;
      this.fitness = logProbs
        ? Math.max(0, Math.min(1, heuristicFitness * (1 - learnedWeight) + learnedLikelihood(this.pattern, logProbs) * learnedWeight))
        : heuristicFitness;
      return this.fitness;
    }

    /**
     * Calcula puntuación de sincopación
     */
    _calculateSyncopation() {
      let syncopationScore = 0;
      const offbeats = [1, 3, 5, 7, 9, 11, 13, 15]; // Tiempos débiles

      offbeats.forEach(i => {
        if (this.pattern[i]) {
          // Hit en tiempo débil = sincopación
          syncopationScore += 0.15;

          // Bonus si el tiempo fuerte anterior está vacío
          if (!this.pattern[i - 1]) {
            syncopationScore += 0.1;
          }
        }
      });

      return Math.min(1, syncopationScore);
    }

    /**
     * Calcula calidad del patrón de repetición
     */
    _calculateRepetitionPattern() {
      // Buscar patrones de 2, 4 y 8 steps
      let score = 0;

      // Patrón de 2 steps
      const pattern2 = this.pattern.slice(0, 2);
      let matches2 = 0;
      for (let i = 2; i < 16; i += 2) {
        if (this.pattern[i] === pattern2[0] && this.pattern[i + 1] === pattern2[1]) {
          matches2++;
        }
      }
      if (matches2 >= 3 && matches2 <= 6) score += 0.3;

      // Patrón de 4 steps
      const pattern4 = this.pattern.slice(0, 4);
      let matches4 = 0;
      for (let i = 4; i < 16; i += 4) {
        let match = true;
        for (let j = 0; j < 4; j++) {
          if (this.pattern[i + j] !== pattern4[j]) match = false;
        }
        if (match) matches4++;
      }
      if (matches4 >= 1 && matches4 <= 2) score += 0.4;

      // Patrón de 8 con variación
      const first8 = this.pattern.slice(0, 8);
      const second8 = this.pattern.slice(8, 16);
      let differences8 = 0;
      for (let i = 0; i < 8; i++) {
        if (first8[i] !== second8[i]) differences8++;
      }
      // Ideal: 1-3 diferencias entre mitades
      if (differences8 >= 1 && differences8 <= 3) score += 0.3;

      return Math.min(1, score);
    }

    /**
     * Calcula colocación de acentos
     */
    _calculateAccentPlacement() {
      let score = 0;
      const strongBeats = [0, 4, 8, 12]; // Downbeats
      const mediumBeats = [2, 6, 10, 14]; // Upbeats

      // Kick debería estar en downbeats
      if (this.trackType === 'kick') {
        strongBeats.forEach(i => {
          if (this.pattern[i]) score += 0.2;
        });
      }

      // Snare en 2 y 4 (steps 4 y 12)
      if (this.trackType === 'snare') {
        if (this.pattern[4]) score += 0.3;
        if (this.pattern[12]) score += 0.3;
      }

      // Clap similar a snare
      if (this.trackType === 'clap') {
        if (this.pattern[4]) score += 0.25;
        if (this.pattern[12]) score += 0.25;
      }

      // Hihat puede estar en cualquier lugar
      if (this.trackType === 'hihat') {
        const hits = this.pattern.filter(Boolean).length;
        if (hits >= 4 && hits <= 12) score += 0.5;
      }

      return Math.min(1, score);
    }

    /**
     * Calcula sensación de groove
     */
    _calculateGroove() {
      let score = 0;

      // Groove = combinación de regularidad y sorpresa
      // Buscar "pocket" - espacios que crean tensión
      let consecutiveRests = 0;
      let maxConsecutiveRests = 0;
      let pockets = 0;

      for (let i = 0; i < 16; i++) {
        if (!this.pattern[i]) {
          consecutiveRests++;
          maxConsecutiveRests = Math.max(maxConsecutiveRests, consecutiveRests);
        } else {
          if (consecutiveRests >= 2 && consecutiveRests <= 4) {
            pockets++; // "Pocket" de silencio seguido de hit
          }
          consecutiveRests = 0;
        }
      }

      // 1-3 pockets es ideal
      if (pockets >= 1 && pockets <= 3) score += 0.5;

      // No demasiados silencios consecutivos
      if (maxConsecutiveRests <= 6) score += 0.3;

      // Al menos un hit en primera mitad y segunda mitad
      const firstHalf = this.pattern.slice(0, 8).some(Boolean);
      const secondHalf = this.pattern.slice(8, 16).some(Boolean);
      if (firstHalf && secondHalf) score += 0.2;

      return Math.min(1, score);
    }

    /**
     * Calcula variación interna
     */
    _calculateVariation() {
      // Contar transiciones (hit->rest o rest->hit)
      let transitions = 0;
      for (let i = 0; i < 15; i++) {
        if (this.pattern[i] !== this.pattern[i + 1]) {
          transitions++;
        }
      }

      // Ideal: 4-10 transiciones
      if (transitions >= 4 && transitions <= 10) {
        return 0.8 + (transitions - 4) * 0.03;
      } else if (transitions < 4) {
        return transitions * 0.15; // Muy monótono
      } else {
        return Math.max(0, 1 - (transitions - 10) * 0.1); // Muy caótico
      }
    }

    /**
     * Clona el individuo
     */
    clone() {
      const cloned = new PatternIndividual([...this.pattern], this.trackType);
      cloned.parentIds = [this.id];
      return cloned;
    }
  }

  // ============================================
  // OPERACIONES GENÉTICAS
  // ============================================

  /**
   * Crossover de un punto entre dos patrones
   */
  function singlePointCrossover(parent1, parent2) {
    const crossoverPoint = 1 + Math.floor(Math.random() * 14);

    const child1Pattern = [
      ...parent1.pattern.slice(0, crossoverPoint),
      ...parent2.pattern.slice(crossoverPoint),
    ];
    const child2Pattern = [
      ...parent2.pattern.slice(0, crossoverPoint),
      ...parent1.pattern.slice(crossoverPoint),
    ];

    const child1 = new PatternIndividual(child1Pattern, parent1.trackType);
    const child2 = new PatternIndividual(child2Pattern, parent1.trackType);

    child1.parentIds = [parent1.id, parent2.id];
    child2.parentIds = [parent1.id, parent2.id];

    return [child1, child2];
  }

  /**
   * Crossover uniforme (cada step se elige aleatoriamente de un padre)
   */
  function uniformCrossover(parent1, parent2) {
    const childPattern = parent1.pattern.map((_, i) =>
      Math.random() < 0.5 ? parent1.pattern[i] : parent2.pattern[i]
    );

    const child = new PatternIndividual(childPattern, parent1.trackType);
    child.parentIds = [parent1.id, parent2.id];

    return child;
  }

  /**
   * Mutación de flip (invierte bits aleatorios)
   */
  function flipMutation(individual, rate = GENETIC_CONFIG.mutationRate) {
    const mutated = individual.clone();

    for (let i = 0; i < 16; i++) {
      if (Math.random() < rate) {
        mutated.pattern[i] = !mutated.pattern[i];
        mutated.mutations.push({ type: 'flip', position: i });
      }
    }

    return mutated;
  }

  /**
   * Mutación de shift (desplaza el patrón)
   */
  function shiftMutation(individual) {
    const mutated = individual.clone();
    const shift = Math.random() < 0.5 ? 1 : -1;

    if (shift > 0) {
      mutated.pattern = [mutated.pattern[15], ...mutated.pattern.slice(0, 15)];
    } else {
      mutated.pattern = [...mutated.pattern.slice(1), mutated.pattern[0]];
    }

    mutated.mutations.push({ type: 'shift', amount: shift });
    return mutated;
  }

  /**
   * Mutación de inversión (invierte una sección)
   */
  function inversionMutation(individual) {
    const mutated = individual.clone();
    const start = Math.floor(Math.random() * 12);
    const length = 2 + Math.floor(Math.random() * 4);
    const end = Math.min(16, start + length);

    const section = mutated.pattern.slice(start, end).reverse();
    for (let i = start; i < end; i++) {
      mutated.pattern[i] = section[i - start];
    }

    mutated.mutations.push({ type: 'inversion', start, end });
    return mutated;
  }

  /**
   * Mutación de swap (intercambia dos posiciones)
   */
  function swapMutation(individual) {
    const mutated = individual.clone();
    const pos1 = Math.floor(Math.random() * 16);
    let pos2 = Math.floor(Math.random() * 16);
    while (pos2 === pos1) pos2 = Math.floor(Math.random() * 16);

    [mutated.pattern[pos1], mutated.pattern[pos2]] =
      [mutated.pattern[pos2], mutated.pattern[pos1]];

    mutated.mutations.push({ type: 'swap', positions: [pos1, pos2] });
    return mutated;
  }

  /**
   * Aplica mutación aleatoria
   */
  function randomMutation(individual) {
    const mutationTypes = [flipMutation, shiftMutation, inversionMutation, swapMutation];
    const mutationType = mutationTypes[Math.floor(Math.random() * mutationTypes.length)];
    return mutationType(individual);
  }

  // ============================================
  // SELECCIÓN
  // ============================================

  /**
   * Selección por torneo
   */
  function tournamentSelection(population, tournamentSize = 3) {
    const tournament = [];
    for (let i = 0; i < tournamentSize; i++) {
      const randomIndex = Math.floor(Math.random() * population.length);
      tournament.push(population[randomIndex]);
    }

    return tournament.reduce((best, current) =>
      current.fitness > best.fitness ? current : best
    );
  }

  /**
   * Selección por ruleta
   */
  function rouletteSelection(population) {
    const totalFitness = population.reduce((sum, ind) => sum + ind.fitness, 0);
    let random = Math.random() * totalFitness;

    for (const individual of population) {
      random -= individual.fitness;
      if (random <= 0) return individual;
    }

    return population[population.length - 1];
  }

  // ============================================
  // EVOLUCIÓN
  // ============================================

  /**
   * Inicializa una población aleatoria
   */
  function initializePopulation(trackType, genre = 'mixed') {
    const population = [];
    const targetDensity = GENRE_TARGET_DENSITY[genre]?.[trackType] || 0.25;

    for (let i = 0; i < GENETIC_CONFIG.populationSize; i++) {
      const pattern = [];
      for (let j = 0; j < 16; j++) {
        // Probabilidad basada en densidad objetivo con variación
        const prob = targetDensity + (Math.random() - 0.5) * 0.3;
        pattern.push(Math.random() < prob);
      }

      const individual = new PatternIndividual(pattern, trackType);
      individual.calculateFitness(genre);
      population.push(individual);
    }

    // Sembrar los patrones aprobados por el usuario (👍, persistidos) como élite al
    // frente. Si no hay ninguno, la población queda idéntica a la versión aleatoria.
    const approved = getApprovedIndividuals(trackType, genre);
    if (approved.length) {
      population.unshift(...approved);
      population.length = GENETIC_CONFIG.populationSize; // recorta la cola aleatoria sobrante
    }

    return population;
  }

  /**
   * Evoluciona una población por una generación
   */
  function evolvePopulation(population, genre = 'mixed') {
    // Ordenar por fitness
    population.sort((a, b) => b.fitness - a.fitness);

    const newPopulation = [];

    // Elitismo: mantener los mejores
    for (let i = 0; i < GENETIC_CONFIG.eliteCount; i++) {
      newPopulation.push(population[i].clone());
    }

    // Llenar el resto con crossover y mutación
    while (newPopulation.length < GENETIC_CONFIG.populationSize) {
      // Selección
      const parent1 = tournamentSelection(population);
      const parent2 = tournamentSelection(population);

      let offspring;

      // Crossover
      if (Math.random() < GENETIC_CONFIG.crossoverRate) {
        if (Math.random() < 0.5) {
          const [child1, child2] = singlePointCrossover(parent1, parent2);
          offspring = child1;
          if (newPopulation.length < GENETIC_CONFIG.populationSize - 1) {
            newPopulation.push(child2);
          }
        } else {
          offspring = uniformCrossover(parent1, parent2);
        }
      } else {
        offspring = parent1.clone();
      }

      // Mutación
      if (Math.random() < GENETIC_CONFIG.mutationRate) {
        offspring = randomMutation(offspring);
      }

      // Calcular fitness
      offspring.calculateFitness(genre);
      newPopulation.push(offspring);
    }

    geneticState.generation++;
    return newPopulation;
  }

  /**
   * Ejecuta múltiples generaciones de evolución
   */
  function runEvolution(trackType, generations = 10, genre = 'mixed') {
    geneticState.isEvolving = true;
    geneticState.currentGenre = genre;

    // Inicializar o usar población existente
    if (!geneticState.populations[trackType] || geneticState.populations[trackType].length === 0) {
      geneticState.populations[trackType] = initializePopulation(trackType, genre);
    }

    let population = geneticState.populations[trackType];

    for (let gen = 0; gen < generations; gen++) {
      population = evolvePopulation(population, genre);

      // Registrar fitness del mejor
      const bestFitness = population[0].fitness;
      geneticState.fitnessHistory.push({
        generation: geneticState.generation,
        trackType,
        bestFitness,
        avgFitness: population.reduce((sum, ind) => sum + ind.fitness, 0) / population.length,
      });
      // Historial acotado: el hook de AutoDJ empuja varias entradas por compás y esto
      // crecía sin tope durante toda la sesión (fuga de memoria lenta en escritorio).
      if (geneticState.fitnessHistory.length > 400) {
        geneticState.fitnessHistory.splice(0, geneticState.fitnessHistory.length - 200);
      }

      // Guardar mejor patrón
      const bestKey = `${trackType}_${genre}`;
      const currentBest = geneticState.bestPatterns.get(bestKey);
      if (!currentBest || population[0].fitness > currentBest.fitness) {
        geneticState.bestPatterns.set(bestKey, population[0]);
      }
    }

    geneticState.populations[trackType] = population;
    geneticState.isEvolving = false;

    console.log(`[GeneticPatterns] Evolución completada: ${trackType}, gen ${geneticState.generation}, mejor fitness: ${population[0].fitness.toFixed(3)}`);

    return population[0]; // Retornar el mejor
  }

  // ============================================
  // INTEGRACIÓN CON AUTO DJ
  // ============================================

  /**
   * Obtiene el mejor patrón evolucionado para un track
   */
  function getBestPattern(trackType, genre = 'mixed') {
    const key = `${trackType}_${genre}`;
    const cached = geneticState.bestPatterns.get(key);

    if (cached && cached.fitness >= GENETIC_CONFIG.fitnessThreshold) {
      return { pattern: cached.pattern, fitness: cached.fitness };
    }

    // Evolucionar si no hay patrón bueno
    const best = runEvolution(trackType, 5, genre);
    return { pattern: best.pattern, fitness: best.fitness };
  }

  /**
   * Hook para Auto DJ - evoluciona y aplica patrones
   */
  function autoDjGeneticHook(genre, intensity, isPhraseBoundary) {
    let actionsCount = 0;

    // Solo actuar en boundaries con cierta probabilidad
    if (!isPhraseBoundary) return actionsCount;
    if (Math.random() > 0.2 + intensity * 0.2) return actionsCount;

    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState || !globalState.patterns) return actionsCount;

    // Elegir track para evolucionar
    const tracks = ['kick', 'snare', 'hihat', 'clap'];
    const targetTrack = tracks[Math.floor(Math.random() * tracks.length)];

    // Obtener patrón evolucionado con su fitness
    const { pattern: evolvedPattern, fitness } = getBestPattern(targetTrack, genre);

    // FIX: gate por fitness. Antes aplicabamos el pattern sin comprobar
    // calidad — si la evolucion fallaba (fitness 0), el kick quedaba vacio
    // hasta el proximo bar. Ahora solo aplicamos si fitness minimamente
    // aceptable (0.35 = patron con hits razonables), de lo contrario
    // mantenemos el pattern actual (sembrado por applyBandDrumPattern o
    // applyAutoComposerGenreImmediate).
    const MIN_APPLY_FITNESS = 0.35;
    if (Number(fitness) < MIN_APPLY_FITNESS) {
      return actionsCount;
    }

    // Safety: verificar que el pattern tiene al menos 1 hit antes de aplicar
    const hasAnyHit = Array.isArray(evolvedPattern) && evolvedPattern.some((v) => Boolean(v));
    if (!hasAnyHit) return actionsCount;

    // Veto humano (👎 persistido): no aplicar un patrón que el usuario rechazó.
    if (isPatternBanned(targetTrack, genre, evolvedPattern)) return actionsCount;

    // Aplicar al secuenciador
    if (globalState.patterns[targetTrack]) {
      globalState.patterns[targetTrack] = evolvedPattern.map(Boolean);
      actionsCount++;
      console.log(`[GeneticPatterns] Patrón evolucionado aplicado a ${targetTrack} (fitness ${fitness.toFixed(2)})`);
    }

    return actionsCount;
  }

  // ============================================
  // MEMORIA PERSISTENTE DE FEEDBACK (human-in-the-loop)
  // Guarda en localStorage los patrones que el usuario aprueba (👍) y rechaza (👎)
  // para que la mejora SOBREVIVA a las recargas. TODO el acceso a localStorage va
  // en try/catch: si falla, está vacío o el navegador lo bloquea (modo privado),
  // el GA se comporta EXACTAMENTE igual que sin esta capa (cero regresión). Los
  // aprobados se siembran como élite al inicializar cada población; los rechazados
  // se vetan justo antes de aplicarse al secuenciador.
  // ============================================
  const FEEDBACK_STORAGE_KEY = 'neonGrid.geneticFeedback.v1';
  const MAX_APPROVED_PER_KEY = 8;   // élite humana acumulada por género/track
  const MAX_BANNED_PER_KEY = 24;

  function patternToHash(pattern) {
    let hash = '';
    for (let step = 0; step < 16; step += 1) hash += pattern[step] ? '1' : '0';
    return hash;
  }

  function hashToPattern(hash) {
    const pattern = new Array(16).fill(false);
    for (let step = 0; step < 16 && step < hash.length; step += 1) pattern[step] = hash[step] === '1';
    return pattern;
  }

  function feedbackKey(trackType, genre) {
    return `${trackType}_${genre || 'mixed'}`;
  }

  // Estructura: { approved: { key: [{hash, fitness}] }, banned: { key: [hash] } }
  let feedbackStore = null;
  function getFeedbackStore() {
    if (feedbackStore) return feedbackStore;
    feedbackStore = { approved: {}, banned: {} };
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            if (parsed.approved && typeof parsed.approved === 'object') feedbackStore.approved = parsed.approved;
            if (parsed.banned && typeof parsed.banned === 'object') feedbackStore.banned = parsed.banned;
          }
        }
      }
    } catch (err) {
      feedbackStore = { approved: {}, banned: {} }; // datos corruptos → empezar limpio
    }
    return feedbackStore;
  }

  function persistFeedbackStore() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(getFeedbackStore()));
      }
    } catch (err) {
      // cuota llena / modo privado: el feedback sigue vivo en memoria esta sesión.
    }
  }

  function rememberApprovedPattern(trackType, genre, pattern, fitness) {
    const store = getFeedbackStore();
    const key = feedbackKey(trackType, genre);
    const hash = patternToHash(pattern);
    const list = store.approved[key] || (store.approved[key] = []);
    const existing = list.find((entry) => entry.hash === hash);
    if (existing) {
      existing.fitness = Math.max(existing.fitness, Number(fitness) || 0);
    } else {
      list.push({ hash, fitness: Number(fitness) || 0 });
      if (list.length > MAX_APPROVED_PER_KEY) list.shift(); // suelta el aprobado más viejo
    }
    // aprobar un patrón lo saca de la lista de vetados
    if (store.banned[key]) store.banned[key] = store.banned[key].filter((bannedHash) => bannedHash !== hash);
    persistFeedbackStore();
  }

  function rememberBannedPattern(trackType, genre, pattern) {
    const store = getFeedbackStore();
    const key = feedbackKey(trackType, genre);
    const hash = patternToHash(pattern);
    const list = store.banned[key] || (store.banned[key] = []);
    if (!list.includes(hash)) {
      list.push(hash);
      if (list.length > MAX_BANNED_PER_KEY) list.shift();
    }
    // vetar un patrón lo saca de la élite aprobada
    if (store.approved[key]) store.approved[key] = store.approved[key].filter((entry) => entry.hash !== hash);
    persistFeedbackStore();
  }

  function isPatternBanned(trackType, genre, pattern) {
    const list = getFeedbackStore().banned[feedbackKey(trackType, genre)];
    return Array.isArray(list) && list.includes(patternToHash(pattern));
  }

  // Patrones aprobados (👍) reconstruidos como individuos élite para sembrar la población.
  function getApprovedIndividuals(trackType, genre) {
    const list = getFeedbackStore().approved[feedbackKey(trackType, genre)];
    if (!Array.isArray(list) || !list.length) return [];
    return list.map((entry) => {
      const individual = new PatternIndividual(hashToPattern(entry.hash), trackType);
      individual.calculateFitness(genre);
      // el voto humano sube el fitness por encima del umbral de "bueno" para que el
      // patrón sobreviva a la selección y se sirva vía getBestPattern.
      individual.fitness = Math.max(individual.fitness, GENETIC_CONFIG.fitnessThreshold, Number(entry.fitness) || 0);
      return individual;
    });
  }

  function getFeedbackInfo() {
    const store = getFeedbackStore();
    const approvedCounts = {};
    const bannedCounts = {};
    for (const key of Object.keys(store.approved)) approvedCounts[key] = store.approved[key].length;
    for (const key of Object.keys(store.banned)) bannedCounts[key] = store.banned[key].length;
    return { approved: approvedCounts, banned: bannedCounts };
  }

  /**
   * Feedback del usuario: marcar patrón actual como "bueno"
   */
  function markPatternAsGood(trackType) {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState || !globalState.patterns || !globalState.patterns[trackType]) return;

    const pattern = globalState.patterns[trackType];
    const individual = new PatternIndividual(pattern.map(Boolean), trackType);
    individual.calculateFitness(geneticState.currentGenre);

    // Bonus de fitness por feedback positivo
    individual.fitness = Math.min(1, individual.fitness + 0.2);

    // Añadir a la población como elite
    if (geneticState.populations[trackType]) {
      geneticState.populations[trackType].unshift(individual);
      if (geneticState.populations[trackType].length > GENETIC_CONFIG.populationSize) {
        geneticState.populations[trackType].pop();
      }
    }

    // Persistir el voto para que la mejora sobreviva a la recarga (human-in-the-loop).
    rememberApprovedPattern(trackType, geneticState.currentGenre, individual.pattern, individual.fitness);

    console.log(`[GeneticPatterns] Patrón marcado como bueno: ${trackType}, fitness: ${individual.fitness.toFixed(3)}`);
  }

  /**
   * Feedback del usuario: marcar patrón actual como "malo"
   */
  function markPatternAsBad(trackType) {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState || !globalState.patterns || !globalState.patterns[trackType]) return;

    const pattern = globalState.patterns[trackType];

    // Persistir el veto para que el rechazo sobreviva a la recarga (human-in-the-loop).
    rememberBannedPattern(trackType, geneticState.currentGenre, pattern);

    // Eliminar patrones similares de la población
    if (geneticState.populations[trackType]) {
      geneticState.populations[trackType] = geneticState.populations[trackType].filter(ind => {
        // Calcular similitud
        let matches = 0;
        for (let i = 0; i < 16; i++) {
          if (ind.pattern[i] === pattern[i]) matches++;
        }
        return matches < 12; // Mantener si menos de 75% similar
      });

      // Rellenar con nuevos individuos si es necesario
      while (geneticState.populations[trackType].length < GENETIC_CONFIG.populationSize) {
        const newInd = initializePopulation(trackType, geneticState.currentGenre)[0];
        geneticState.populations[trackType].push(newInd);
      }
    }

    console.log(`[GeneticPatterns] Patrón marcado como malo: ${trackType}`);
  }

  // ============================================
  // DIAGNÓSTICO
  // ============================================

  function getGeneticSystemInfo() {
    const info = {
      generation: geneticState.generation,
      currentGenre: geneticState.currentGenre,
      isEvolving: geneticState.isEvolving,
      populations: {},
      bestPatterns: {},
    };

    for (const [track, population] of Object.entries(geneticState.populations)) {
      info.populations[track] = {
        size: population.length,
        bestFitness: population.length > 0 ? population[0].fitness : 0,
        avgFitness: population.length > 0 ?
          population.reduce((sum, ind) => sum + ind.fitness, 0) / population.length : 0,
      };
    }

    for (const [key, pattern] of geneticState.bestPatterns) {
      info.bestPatterns[key] = {
        fitness: pattern.fitness,
        pattern: pattern.pattern,
      };
    }

    return info;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const GeneticPatterns = {
    // Configuración
    GENETIC_CONFIG,
    FITNESS_WEIGHTS,
    GENRE_TARGET_DENSITY,

    // Clase
    PatternIndividual,

    // Operaciones genéticas
    singlePointCrossover,
    uniformCrossover,
    flipMutation,
    shiftMutation,
    inversionMutation,
    swapMutation,
    randomMutation,

    // Selección
    tournamentSelection,
    rouletteSelection,

    // Evolución
    initializePopulation,
    evolvePopulation,
    runEvolution,

    // Auto DJ
    getBestPattern,
    autoDjGeneticHook,

    // Feedback
    markPatternAsGood,
    markPatternAsBad,

    // Memoria persistente de feedback (human-in-the-loop)
    getFeedbackInfo,

    // Diagnóstico
    getGeneticSystemInfo,
    getState: () => geneticState,
  };

  // Exportación dual
  window.GeneticPatterns = GeneticPatterns;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GeneticPatterns;
  }

  console.log('[GeneticPatterns] Sistema de evolución genética cargado');

})();
