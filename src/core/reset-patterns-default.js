/**
 * AUTO-MIGRATED: resetAllPatternsToDefault (Fase 3)
 */
(function() {
  'use strict';

  function resetAllPatternsToDefault() {
    // Marcar que los patrones fueron limpiados explícitamente
    window.patternsExplicitlyCleared = true;
  
    // Detener el timer de transición de género que regenera patrones progresivamente
    if (autoComposerGenreTransitionTimerId) {
      TimerRegistry.clear(autoComposerGenreTransitionTimerId);
      autoComposerGenreTransitionTimerId = null;
    }
  
    // Desactivar AutoDJ para que no regenere los patrones
    state.autoComposerEnabled = false;
    if (typeof refreshAutoDjHeaderButton === "function") refreshAutoDjHeaderButton();
  
    // Resetear state.patterns a valores vacíos - TODOS los tracks
    const allTrackNames = Object.keys(state.patterns);
    allTrackNames.forEach(trackName => {
      const defaultPattern = defaultPatterns[trackName] || Array(STEPS).fill(0);
      state.patterns[trackName] = [...defaultPattern];
    });
  
    // Reinicializar patternBank con patrones vacíos para cada track
    if (!state.patternBank) state.patternBank = {};
    if (!state.selectedPatternIndex) state.selectedPatternIndex = {};
  
    allTrackNames.forEach(trackName => {
      // Crear un patrón vacío inicial para cada track
      const emptyPattern = typeof createEmptyPattern === "function"
        ? createEmptyPattern(STEPS)
        : {
            id: crypto.randomUUID?.() || `p${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: "",
            length: STEPS,
            steps: Array.from({ length: STEPS }, () => 0),
            velocity: Array.from({ length: STEPS }, () => 1),
            probability: Array.from({ length: STEPS }, () => 1),
            color: "#00ffff",
            createdAt: Date.now(),
            modifiedAt: Date.now(),
          };
      state.patternBank[trackName] = [emptyPattern];
      state.selectedPatternIndex[trackName] = 0;
    });
  
    // BORRAR el localStorage de patrones completamente para evitar recarga
    try {
      localStorage.removeItem("neon-grid-pattern-bank-v1");
    } catch (e) {}
  
    // Actualizar la UI de los step grids directamente (sin llamar a renderPatternSelectors que puede recargar)
    if (typeof requestStepGridVisualRefresh === "function") {
      requestStepGridVisualRefresh();
    }
  
    devLog("Patterns", "Todos los patrones reseteados a valores vacíos");
  }

  window.resetAllPatternsToDefault = resetAllPatternsToDefault;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resetAllPatternsToDefault cargado');
})();
