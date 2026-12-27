/**
 * AUTO-MIGRATED: getAutoComposerRiffProfile (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerRiffProfile(genre, intensity = state.autoComposerRiffIntensity) {
    const key = String(genre || "");
    const level = normalizeAutoDjRiffIntensity(intensity);
    const isBandGuitarGenre = ["rock", "metal", "pop", "ska", "reggae", "punk"].includes(key);
    if (!isBandGuitarGenre) {
      return { densityMul: 1, syncEvery: 4, gateMul: 1, spreadMul: 1, accentMul: 1, riffPattern: "default" };
    }
    if (level === "soft") {
      return { densityMul: 0.88, syncEvery: 2, gateMul: 1.08, spreadMul: 1.1, accentMul: 0.94, riffPattern: "soft" };
    }
    if (level === "hard") {
      return { densityMul: 1.18, syncEvery: 1, gateMul: 0.84, spreadMul: 0.86, accentMul: 1.1, riffPattern: "hard" };
    }
    return { densityMul: 1, syncEvery: 2, gateMul: 1, spreadMul: 1, accentMul: 1, riffPattern: "medium" };
  }

  window.getAutoComposerRiffProfile = getAutoComposerRiffProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerRiffProfile cargado');
})();
