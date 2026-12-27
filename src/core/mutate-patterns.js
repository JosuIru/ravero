/**
 * AUTO-MIGRATED: mutatePatterns (Fase 3)
 */
(function() {
  'use strict';

  function mutatePatterns() {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no mutar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return;
  
    const chaos = clamp(Number(state.performanceChaos) || 0.18, 0.03, 0.42);
    const anchorSteps = new Set([0, 4, 8, 12]);
    TRACKS.forEach((track) => {
      if (state.lockedTracks.has(track)) return;
      // Una pieza callada entera lo está a propósito (la cara sin batería, el break): la mutación no la estrena (12-07,
      // juez de caras: bombos en el pico de la música de cámara).
      if (state.autoComposerEnabled && !state.patterns[track].some(Boolean)) return;
      const chance = track === "hihat" ? 0.22 : (track === "kick" ? 0.1 : 0.14);
      state.patterns[track] = state.patterns[track].map((step, index) => {
        const laneStep = index % STEPS;
        if ((track === "kick" || track === "snare" || track === "bass") && anchorSteps.has(laneStep)) {
          return step;
        }
        if (track === "bass" && laneStep % 2 !== 0 && Math.random() < 0.6) {
          return step;
        }
        if (Math.random() < chaos * chance) {
          if (step) return Math.random() < 0.72 ? 0 : 1;
          return Math.random() < 0.38 ? 1 : 0;
        }
        return step;
      });
    });
    requestStepGridVisualRefresh();
  }

  window.mutatePatterns = mutatePatterns;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] mutatePatterns cargado');
})();
