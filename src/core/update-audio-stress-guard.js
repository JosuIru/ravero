/**
 * AUTO-MIGRATED: updateAudioStressGuard (Fase 3)
 */
(function() {
  'use strict';

  function updateAudioStressGuard(lagAvg, lagPeak, fps, audioHealth, hidden) {
    if (hidden || !state.playing || !audioCtx) {
      audioStressStrikeCount = 0;
      audioStressReleaseCount = Math.min(12, audioStressReleaseCount + 1);
      if (audioStressProtectionActive && audioStressReleaseCount >= 4) {
        applyAudioStressProtection(false);
      }
      return;
    }
    const lagAvgThreshold = IS_MOBILE_DEVICE ? 38 : 28;
    const lagPeakThreshold = IS_MOBILE_DEVICE ? 88 : 62;
    const fpsThreshold = IS_MOBILE_DEVICE ? 16 : 22;
    // fps<=0 = el medidor rAF está muerto (sin datos), NO "0 frames reales". Tratarlo
    // como estrés dejaba la protección PEGADA para siempre (eco + stableSoundLock +
    // composer a media cadencia) aunque lag/audio estuvieran perfectos.
    const fpsMeterAlive = Number.isFinite(fps) && fps > 0;
    const stressed = (
      audioHealth === "clip"
      || audioHealth === "load"
      || lagPeak > lagPeakThreshold
      || lagAvg > lagAvgThreshold
      || (fpsMeterAlive && fps < fpsThreshold)
    );
    if (stressed) {
      audioStressStrikeCount = Math.min(8, audioStressStrikeCount + 1);
      audioStressReleaseCount = 0;
    } else {
      audioStressStrikeCount = Math.max(0, audioStressStrikeCount - 1);
      audioStressReleaseCount = Math.min(12, audioStressReleaseCount + 1);
    }
    const nowMs = Date.now();
    if (audioStressStrikeCount >= 2 && nowMs - audioStressLastActionAt > 7000) {
      if (applyAudioStressProtection(true, { lagPeak })) audioStressLastActionAt = nowMs;
      audioStressStrikeCount = 0;
    }
    if (audioStressProtectionActive && audioStressReleaseCount >= 5 && nowMs - audioStressLastActionAt > 9000) {
      if (applyAudioStressProtection(false)) audioStressLastActionAt = nowMs;
    }
  }

  window.updateAudioStressGuard = updateAudioStressGuard;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateAudioStressGuard cargado');
})();
