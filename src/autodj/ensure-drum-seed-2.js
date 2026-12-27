/**
 * AUTO-MIGRATED: ensureAutoDjDrumSeed (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjDrumSeed(force = false) {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no regenerar
    if (patternsExplicitlyCleared && !force && !state.autoComposerEnabled) {
      return false;
    }
    const genreKey = String(state.autoComposerGenre || "mixed").toLowerCase();
    const patterns = AUTO_COMPOSER_GENRE_PATTERNS[genreKey] || AUTO_COMPOSER_GENRE_PATTERNS.mixed;
    if (!patterns) return false;
    const tracksToSeed = ["kick", "snare", "hihat", "clap", "bass"];
    let changed = false;
    tracksToSeed.forEach((track) => {
      const current = Array.isArray(state.patterns?.[track]) ? state.patterns[track] : null;
      const source = Array.isArray(patterns?.[track]) ? patterns[track] : null;
      if (!current || !source) return;
      // UNA PISTA VACÍA A PROPÓSITO NO SE RESIEMBRA (2026-09-25): si la cara impone su batería y esa
      // variante define la pista, el vacío es la decisión (la caja de la balada que crece en su tramo quieto).
      // Antes se "rescataba" con la base del género y se grababa en el clip: caja en 4 y 12 cada
      // compás del verso, medido en directo.
      const deLaCara = typeof ensureAutoDjDrumSeedPattern?.varianteDeLaCara === 'function'
        ? ensureAutoDjDrumSeedPattern.varianteDeLaCara(genreKey, track, 'drumVariant') : null;
      if (deLaCara) return;
      const activeSteps = current.reduce((sum, step) => sum + (step ? 1 : 0), 0);
      if (!force && activeSteps > 0) return;
      for (let i = 0; i < Math.min(STEPS, source.length); i += 1) {
        current[i] = source[i] === 1 ? 1 : 0;
      }
      syncPatternToBank(track);
      syncPatternToActiveArrangementClip(track, false);
      changed = true;
    });
    if (changed) {
      savePatternBankToStorage();
      requestStepGridVisualRefresh();
      if (typeof updateArrangementUI === "function") updateArrangementUI();
      console.info(`[Auto DJ Seed] Patrones base resembrados para ${genreKey}`);
    }
    return changed;
  }

  window.ensureAutoDjDrumSeed = ensureAutoDjDrumSeed;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjDrumSeed cargado');
})();
