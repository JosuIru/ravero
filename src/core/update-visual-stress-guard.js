/**
 * AUTO-MIGRATED: updateVisualStressGuard (Fase 3)
 */
(function() {
  'use strict';

  function updateVisualStressGuard(lagPeak, fps, hidden) {
    if (!visualStressGuardEnabled || hidden || !state.playing) {
      visualStressStrikeCount = 0;
      visualStressReleaseCount += 1;
      if (visualStressProtectionActive && (Date.now() > visualStressHoldUntilMs || visualStressReleaseCount >= 2)) {
        applyVisualStressProtection(false);
      }
      return;
    }
  
    const lagThreshold = IS_MOBILE_DEVICE ? 65 : 40;
    const fpsThreshold = IS_MOBILE_DEVICE ? 18 : 24;
    const stressed = lagPeak > lagThreshold || fps < fpsThreshold;
    if (stressed) {
      visualStressStrikeCount += 1;
      visualStressReleaseCount = 0;
    } else {
      visualStressStrikeCount = Math.max(0, visualStressStrikeCount - 1);
      visualStressReleaseCount += 1;
    }
    if (visualStressStrikeCount >= 2) {
      applyVisualStressProtection(true);
      visualStressStrikeCount = 0;
      visualStressReleaseCount = 0;
    }
    if (visualStressProtectionActive && !stressed && Date.now() > visualStressHoldUntilMs && visualStressReleaseCount >= 3) {
      applyVisualStressProtection(false);
    }
  }

  window.updateVisualStressGuard = updateVisualStressGuard;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateVisualStressGuard cargado');
})();
