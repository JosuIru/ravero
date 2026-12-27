/**
 * AUTO-MIGRATED: ensureAutoDjBassSeedPattern (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjBassSeedPattern(trackId, patternId, intensity = 0.58) {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no generar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return patternId;
  
    let nextPatternId = Math.max(0, Math.floor(Number(patternId) || 0));
    let density = getAutoDjPatternDensity(trackId, nextPatternId);
    if (density >= 0.12) return nextPatternId;
  
    ensureTrackPatternState(trackId, nextPatternId);
    const patterns = state.patternBank?.[trackId];
    const safePatternId = Math.max(0, Math.min((patterns?.length || 1) - 1, nextPatternId));
    const targetPattern = patterns?.[safePatternId];
    if (!targetPattern || !Array.isArray(targetPattern.steps) || targetPattern.steps.length !== STEPS) {
      return nextPatternId;
    }
    targetPattern.steps = createAutoDjSeedPatternSteps(trackId, intensity);
    // FIX: Sincronizar el patrón creado al workspace (state.patterns) para que suene
    if (state.selectedPatternIndex?.[trackId] === safePatternId) {
      state.patterns[trackId] = [...targetPattern.steps];
    }
    return safePatternId;
  }

  window.ensureAutoDjBassSeedPattern = ensureAutoDjBassSeedPattern;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjBassSeedPattern cargado');
})();
