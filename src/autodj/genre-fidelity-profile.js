/**
 * AUTO-MIGRATED: getAutoDjGenreFidelityProfile (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjGenreFidelityProfile(mode = state.autoComposerGenreFidelity) {
    const level = normalizeAutoDjGenreFidelity(mode);
    if (level === "strict") {
      return {
        level,
        actionMul: 0.72,
        mutateMul: 0.42,
        fillMul: 0.8,
        randomMul: 0.18,
        styleMul: 0.16,
        instrumentMul: 0.5,
        melodyScaleMul: 0.32,
        scaleLockChance: 0.92,
        tempoTargetBias: 0.85,
        tempoDeltaMul: 0.62,
        chaosCapBand: 0.2,
        chaosCapGeneric: 0.5,
        minStyleBonus: 12,
        minInstrumentBonus: 8,
      };
    }
    if (level === "normal") {
      return {
        level,
        actionMul: 1,
        mutateMul: 1,
        fillMul: 1,
        randomMul: 1,
        styleMul: 1,
        instrumentMul: 1,
        melodyScaleMul: 1,
        scaleLockChance: 0.24,
        tempoTargetBias: 0.35,
        tempoDeltaMul: 1,
        chaosCapBand: 0.32,
        chaosCapGeneric: 1,
        minStyleBonus: 0,
        minInstrumentBonus: 0,
      };
    }
    return {
      level,
      actionMul: 0.92,
      mutateMul: 0.78,
      fillMul: 0.95,
      randomMul: 0.55,
      styleMul: 0.48,
      instrumentMul: 0.82,
      melodyScaleMul: 0.68,
      scaleLockChance: 0.48,
      tempoTargetBias: 0.55,
      tempoDeltaMul: 0.85,
      chaosCapBand: 0.34,
      chaosCapGeneric: 0.88,
      minStyleBonus: 4,
      minInstrumentBonus: 3,
    };
  }

  window.getAutoDjGenreFidelityProfile = getAutoDjGenreFidelityProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjGenreFidelityProfile cargado');
})();
