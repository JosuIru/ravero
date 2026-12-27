/**
 * AUTO-MIGRATED: applyStableLivePreset (Fase 3)
 */
(function() {
  'use strict';

  function applyStableLivePreset() {
    let changes = 0;
    if (setRangeValueWithInput("drive", 12)) changes += 1;
    if (setRangeValueWithInput("masterFuzz", 0.14)) changes += 1;
    if (setRangeValueWithInput("masterComp", 0.52)) changes += 1;
    if (setRangeValueWithInput("masterCeiling", 0.94)) changes += 1;
    if (setRangeValueWithInput("returnDelayLevel", 0.28)) changes += 1;
    if (setRangeValueWithInput("returnReverbLevel", 0.32)) changes += 1;
    if (setRangeValueWithInput("sidechain", 0.52)) changes += 1;
    if (setRangeValueWithInput("busDrumsVol", 0.96)) changes += 1;
    if (setRangeValueWithInput("busMusicVol", 0.94)) changes += 1;
    if (masterSafetyTrim && audioCtx) masterSafetyTrim.gain.setTargetAtTime(1, audioCtx.currentTime, 0.05);
    safetyTrimClipStrikeCount = 0;
    safetyTrimRecoveryCount = 0;
    refreshAutoComposerStatus(`preset estable aplicado (${changes})`);
    return changes;
  }

  window.applyStableLivePreset = applyStableLivePreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyStableLivePreset cargado');
})();
