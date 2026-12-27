/**
 * ============================================================================
 *  NEON GRID MIXER - Creativity Engine
 * ============================================================================
 *  Motor de creatividad que integra todos los sistemas de mejora de IA.
 *
 *  Integra:
 *  - MusicalMotifs: Sistema de motivos/hooks
 *  - EnhancedMarkov: Cadenas de Markov mejoradas
 *  - EnergyCurve: Curvas de energía planificadas
 *  - GeneticPatterns: Algoritmos genéticos para patrones
 *
 *  Proporciona un hook unificado para el Auto DJ.
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN
  // ============================================

  const CREATIVITY_CONFIG = {
    // Pesos para cada sistema (deben sumar ~1)
    systemWeights: {
      motifs: 0.25,
      markov: 0.25,
      energy: 0.25,
      genetic: 0.25,
    },
    // Probabilidad base de intervención creativa
    baseInterventionChance: 0.35,
    // Multiplicador por intensidad
    intensityMultiplier: 0.4,
    // Máximo de acciones por ciclo
    maxActionsPerCycle: 3,
    // Intervalo mínimo entre intervenciones del mismo sistema (ms)
    systemCooldown: 4000,
  };

  // ============================================
  // ESTADO DEL SISTEMA
  // ============================================

  const creativityState = {
    enabled: true,
    lastSystemUsed: null,
    systemLastUsedTime: {
      motifs: 0,
      markov: 0,
      energy: 0,
      genetic: 0,
    },
    totalActionsCount: 0,
    sessionStartTime: Date.now(),
    creativityScore: 0.5, // 0-1, medida de qué tan "creativa" está siendo la sesión
  };

  // ============================================
  // HOOKS INDIVIDUALES
  // ============================================

  /**
   * Verifica si un sistema está disponible
   */
  function isSystemAvailable(systemName) {
    switch (systemName) {
      case 'motifs':
        return typeof window.MusicalMotifs !== 'undefined';
      case 'markov':
        return typeof window.EnhancedMarkov !== 'undefined';
      case 'energy':
        // RAMA MUERTA PERMANENTE (auditoría 2026-07-08): window.EnergyCurve no se
        // define en NINGÚN sitio del repo → esto siempre es false y los hooks de
        // energía de este motor nunca corren. La curva de energía VIVA es otra:
        // get-macro-phase-profile (ver memoria autodj-energy-by-genre). Si algún
        // día se implementa EnergyCurve, esta rama revive sola.
        return typeof window.EnergyCurve !== 'undefined';
      case 'genetic':
        return typeof window.GeneticPatterns !== 'undefined';
      default:
        return false;
    }
  }

  /**
   * Verifica si un sistema está en cooldown
   */
  function isSystemInCooldown(systemName) {
    const lastUsed = creativityState.systemLastUsedTime[systemName] || 0;
    return (Date.now() - lastUsed) < CREATIVITY_CONFIG.systemCooldown;
  }

  /**
   * Ejecuta el hook de un sistema específico
   */
  function executeSystemHook(systemName, genre, intensity, isPhraseBoundary) {
    if (!isSystemAvailable(systemName) || isSystemInCooldown(systemName)) {
      return 0;
    }

    let actions = 0;

    try {
      switch (systemName) {
        case 'motifs':
          actions = window.MusicalMotifs.autoDjMotifHook(genre, intensity, isPhraseBoundary);
          break;
        case 'markov':
          actions = window.EnhancedMarkov.autoDjMarkovHook(genre, intensity, isPhraseBoundary);
          break;
        case 'energy':
          actions = window.EnergyCurve.autoDjEnergyCurveHook(genre, intensity, isPhraseBoundary);
          break;
        case 'genetic':
          actions = window.GeneticPatterns.autoDjGeneticHook(genre, intensity, isPhraseBoundary);
          break;
      }

      if (actions > 0) {
        creativityState.systemLastUsedTime[systemName] = Date.now();
        creativityState.lastSystemUsed = systemName;
      }
    } catch (error) {
      console.warn(`[CreativityEngine] Error en ${systemName}:`, error);
    }

    return actions;
  }

  // ============================================
  // SELECCIÓN DE SISTEMA
  // ============================================

  /**
   * Selecciona qué sistema usar basado en contexto
   */
  function selectSystem(genre, intensity, isPhraseBoundary) {
    const availableSystems = [];
    const weights = [];

    // Evaluar cada sistema
    for (const [system, weight] of Object.entries(CREATIVITY_CONFIG.systemWeights)) {
      if (isSystemAvailable(system) && !isSystemInCooldown(system)) {
        let adjustedWeight = weight;

        // Ajustar peso según contexto
        switch (system) {
          case 'motifs':
            // Motivos más útiles para géneros melódicos
            if (['trance', 'house', 'ambient', 'lofi', 'jazz'].includes(genre)) {
              adjustedWeight *= 1.5;
            }
            break;

          case 'markov':
            // Markov bueno para variación continua
            if (intensity > 0.5) {
              adjustedWeight *= 1.3;
            }
            break;

          case 'energy':
            // Energía importante en phrase boundaries
            if (isPhraseBoundary) {
              adjustedWeight *= 1.4;
            }
            break;

          case 'genetic':
            // Genético bueno para géneros rítmicos.
            // Nota: el id canónico del drum & bass es "drumandbass" (no "dnb"),
            // por eso el boost no se aplicaba nunca. Se aceptan ambos por seguridad.
            if (['techno', 'drumandbass', 'dnb', 'trap', 'dubstep'].includes(genre)) {
              adjustedWeight *= 1.5;
            }
            break;
        }

        // Evitar usar el mismo sistema repetidamente
        if (system === creativityState.lastSystemUsed) {
          adjustedWeight *= 0.5;
        }

        availableSystems.push(system);
        weights.push(adjustedWeight);
      }
    }

    if (availableSystems.length === 0) {
      return null;
    }

    // Selección ponderada
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let random = Math.random() * totalWeight;

    for (let i = 0; i < availableSystems.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        return availableSystems[i];
      }
    }

    return availableSystems[availableSystems.length - 1];
  }

  // ============================================
  // HOOK PRINCIPAL
  // ============================================

  /**
   * Hook principal para el Auto DJ
   * Integra todos los sistemas de creatividad
   */
  function autoDjCreativityHook(genre, intensity, isPhraseBoundary) {
    if (!creativityState.enabled) return 0;

    let totalActions = 0;

    // Calcular probabilidad de intervención
    const interventionChance = CREATIVITY_CONFIG.baseInterventionChance +
      intensity * CREATIVITY_CONFIG.intensityMultiplier;

    // Decidir si intervenir
    if (Math.random() > interventionChance) {
      return 0;
    }

    // Seleccionar y ejecutar sistemas
    const maxActions = CREATIVITY_CONFIG.maxActionsPerCycle;
    let attempts = 0;

    while (totalActions < maxActions && attempts < 4) {
      const selectedSystem = selectSystem(genre, intensity, isPhraseBoundary);

      if (!selectedSystem) break;

      const actions = executeSystemHook(selectedSystem, genre, intensity, isPhraseBoundary);
      totalActions += actions;
      attempts++;
    }

    if (totalActions > 0) {
      creativityState.totalActionsCount += totalActions;
      updateCreativityScore(totalActions, intensity);
      console.log(`[CreativityEngine] ${totalActions} acciones creativas aplicadas`);
    }

    return totalActions;
  }

  /**
   * Actualiza la puntuación de creatividad de la sesión
   */
  function updateCreativityScore(actionsCount, intensity) {
    // Incrementar score basado en acciones e intensidad
    const increment = actionsCount * 0.02 * (0.5 + intensity * 0.5);
    creativityState.creativityScore = Math.min(1,
      creativityState.creativityScore * 0.98 + increment
    );
  }

  // ============================================
  // CONTROL DEL MOTOR
  // ============================================

  /**
   * Habilita el motor de creatividad
   */
  function enable() {
    creativityState.enabled = true;
    console.log('[CreativityEngine] Motor habilitado');
  }

  /**
   * Deshabilita el motor de creatividad
   */
  function disable() {
    creativityState.enabled = false;
    console.log('[CreativityEngine] Motor deshabilitado');
  }

  /**
   * Reinicia el motor
   */
  function reset() {
    creativityState.lastSystemUsed = null;
    creativityState.systemLastUsedTime = {
      motifs: 0,
      markov: 0,
      energy: 0,
      genetic: 0,
    };
    creativityState.totalActionsCount = 0;
    creativityState.sessionStartTime = Date.now();
    creativityState.creativityScore = 0.5;
    console.log('[CreativityEngine] Motor reiniciado');
  }

  /**
   * Configura los pesos de los sistemas
   */
  function setSystemWeights(weights) {
    Object.assign(CREATIVITY_CONFIG.systemWeights, weights);
    console.log('[CreativityEngine] Pesos actualizados:', CREATIVITY_CONFIG.systemWeights);
  }

  // ============================================
  // FUNCIONES DE CONVENIENCIA
  // ============================================

  /**
   * Inicia una sesión creativa completa
   */
  function startCreativeSession(options = {}) {
    const {
      energyPreset = 'dj-set',
      durationMinutes = 30,
      genre = 'mixed',
    } = options;

    reset();
    enable();

    // Iniciar curva de energía si está disponible
    if (isSystemAvailable('energy')) {
      window.EnergyCurve.startEnergySession(energyPreset, durationMinutes);
    }

    // Generar tema inicial si los motivos están disponibles
    if (isSystemAvailable('motifs')) {
      const globalState = window.state || (typeof state !== 'undefined' ? state : null);
      const scale = globalState?.currentScale || [0, 2, 4, 5, 7, 9, 11];
      const theme = window.MusicalMotifs.generateGenreMotif(genre, scale, 0.5);
      window.MusicalMotifs.setCurrentTheme(theme);
    }

    console.log(`[CreativityEngine] Sesión creativa iniciada: ${energyPreset}, ${durationMinutes}min, ${genre}`);
  }

  /**
   * Detiene la sesión creativa
   */
  function stopCreativeSession() {
    disable();

    if (isSystemAvailable('energy')) {
      window.EnergyCurve.stopEnergySession();
    }

    console.log('[CreativityEngine] Sesión creativa detenida');
  }

  /**
   * Feedback positivo del usuario
   */
  function userLikesThis() {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState) return;

    // Marcar patrones como buenos en el sistema genético
    if (isSystemAvailable('genetic')) {
      ['kick', 'snare', 'hihat', 'clap'].forEach(track => {
        if (globalState.patterns && globalState.patterns[track]) {
          window.GeneticPatterns.markPatternAsGood(track);
        }
      });
    }

    // Aprender del patrón actual en Markov
    if (isSystemAvailable('markov')) {
      window.EnhancedMarkov.learnFromCurrentPattern('bass');
      window.EnhancedMarkov.markCurrentPatternSuccessful('bass');
    }

    creativityState.creativityScore = Math.min(1, creativityState.creativityScore + 0.1);
    console.log('[CreativityEngine] Feedback positivo registrado');
  }

  /**
   * Feedback negativo del usuario
   */
  function userDislikesThis() {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState) return;

    // Marcar patrones como malos en el sistema genético
    if (isSystemAvailable('genetic')) {
      ['kick', 'snare', 'hihat', 'clap'].forEach(track => {
        if (globalState.patterns && globalState.patterns[track]) {
          window.GeneticPatterns.markPatternAsBad(track);
        }
      });
    }

    creativityState.creativityScore = Math.max(0, creativityState.creativityScore - 0.1);
    console.log('[CreativityEngine] Feedback negativo registrado');
  }

  // ============================================
  // DIAGNÓSTICO
  // ============================================

  function getCreativityEngineInfo() {
    const info = {
      enabled: creativityState.enabled,
      creativityScore: creativityState.creativityScore,
      totalActions: creativityState.totalActionsCount,
      lastSystemUsed: creativityState.lastSystemUsed,
      sessionDuration: Date.now() - creativityState.sessionStartTime,
      systems: {},
    };

    // Info de cada sistema
    if (isSystemAvailable('motifs')) {
      info.systems.motifs = window.MusicalMotifs.getMotifSystemInfo();
    }
    if (isSystemAvailable('markov')) {
      info.systems.markov = window.EnhancedMarkov.getMarkovSystemInfo();
    }
    if (isSystemAvailable('energy')) {
      info.systems.energy = window.EnergyCurve.getEnergyCurveInfo();
    }
    if (isSystemAvailable('genetic')) {
      info.systems.genetic = window.GeneticPatterns.getGeneticSystemInfo();
    }

    return info;
  }

  /**
   * Muestra diagnóstico en consola
   */
  function printDiagnostics() {
    const info = getCreativityEngineInfo();
    console.group('[CreativityEngine] Diagnóstico');
    console.log('Estado:', info.enabled ? 'ACTIVO' : 'INACTIVO');
    console.log('Score de creatividad:', (info.creativityScore * 100).toFixed(1) + '%');
    console.log('Acciones totales:', info.totalActions);
    console.log('Último sistema:', info.lastSystemUsed || 'ninguno');
    console.log('Duración sesión:', Math.round(info.sessionDuration / 1000) + 's');
    console.log('Sistemas disponibles:');
    for (const [name, data] of Object.entries(info.systems)) {
      console.log(`  - ${name}:`, data);
    }
    console.groupEnd();
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const CreativityEngine = {
    // Configuración
    CREATIVITY_CONFIG,

    // Hook principal
    autoDjCreativityHook,

    // Control
    enable,
    disable,
    reset,
    setSystemWeights,

    // Sesiones
    startCreativeSession,
    stopCreativeSession,

    // Feedback
    userLikesThis,
    userDislikesThis,

    // Utilidades
    isSystemAvailable,
    selectSystem,

    // Diagnóstico
    getCreativityEngineInfo,
    printDiagnostics,
    getState: () => creativityState,
  };

  // Exportación dual
  window.CreativityEngine = CreativityEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CreativityEngine;
  }

  console.log('[CreativityEngine] Motor de creatividad cargado');

})();
