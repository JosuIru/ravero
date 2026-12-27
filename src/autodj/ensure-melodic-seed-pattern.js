/**
 * AUTO-MIGRATED: ensureAutoDjMelodicSeedPattern (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjMelodicSeedPattern(trackId, patternId, intensity = 0.58) {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no generar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return patternId;
  
    // FIX: Para tracks rhythm/chord, exigir densidad alta (≥0.35) en lugar de
    // 0.08. Con 0.08 bastaba 1 nota/bar → guitar_rhythm casi mudo (audit
    // objetivo: density 0.031 cuando el ideal para rock rhythm es ~0.5, 8
    // octavos). Al forzar ≥0.35, el flujo cae en el bloque `forced` que
    // aplica el seed denso de createAutoDjSeedPatternSteps.
    const trackLower = String(trackId || "").toLowerCase();
    const isRhythmAccompaniment = /(rhythm|chord)/.test(trackLower);
    const minDensity = isRhythmAccompaniment ? 0.35 : 0.08;

    let nextPatternId = Math.max(0, Math.floor(Number(patternId) || 0));
    let density = getAutoDjPatternDensity(trackId, nextPatternId);
    if (density >= minDensity) return nextPatternId;
    nextPatternId = buildAutoDjArrangementPatternVariant(trackId, nextPatternId, Math.max(0.5, Number(intensity) || 0.58));
    density = getAutoDjPatternDensity(trackId, nextPatternId);
    if (density >= minDensity) return nextPatternId;

    ensureTrackPatternState(trackId, nextPatternId);
    const patterns = state.patternBank?.[trackId];
    const safePatternId = Math.max(0, Math.min((patterns?.length || 1) - 1, Math.floor(Number(nextPatternId) || 0)));
    const forced = patterns?.[safePatternId];
    if (forced && Array.isArray(forced.steps) && forced.steps.length === STEPS) {
      forced.steps = createAutoDjSeedPatternSteps(trackId, intensity);
      // FIX: Sincronizar el patrón creado al workspace (state.patterns) para que suene
      if (state.selectedPatternIndex?.[trackId] === safePatternId) {
        state.patterns[trackId] = [...forced.steps];
      }
    }
    return nextPatternId;
  }

  window.ensureAutoDjMelodicSeedPattern = ensureAutoDjMelodicSeedPattern;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjMelodicSeedPattern cargado');
})();
