/**
 * AUTO-MIGRATED: applyPatternVariation (Fase 3)
 */
(function() {
  'use strict';

  function applyPatternVariation(variant = 'variantA') {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no aplicar variación
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return false;
  
    const genre = state.autoComposerGenre;
    const variation = getPatternVariation(genre, variant);
    if (!variation) return false;
  
    // Mezclar con patrones actuales (solo sobrescribe las pistas definidas)
    for (const [track, pattern] of Object.entries(variation)) {
      if (state.patterns[track]) {
        state.patterns[track] = [...pattern];
      }
    }
  
    console.log(`[AutoComposer] Aplicada variante ${variant} para ${genre}`);
    return true;
  }

  window.applyPatternVariation = applyPatternVariation;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPatternVariation cargado');
})();
