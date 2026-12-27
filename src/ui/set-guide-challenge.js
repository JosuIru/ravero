/**
 * AUTO-MIGRATED: setGuideChallenge (Fase 3)
 */
(function() {
  'use strict';

  function setGuideChallenge(enabled) {
    if (enabled) {
      state.guideChallengeStartedAt = Date.now();
      state.guideElapsedMs = 0;
      state.guideAttempts = 0;
      state.guideAutoCompletions = 0;
    } else if (state.guideChallengeStartedAt > 0) {
      state.guideElapsedMs = Date.now() - state.guideChallengeStartedAt;
      state.guideChallengeStartedAt = 0;
    }
    state.guideChallengeActive = enabled;
    if (enabled) state.guideObjectiveIndex = 0;
    ensureGuideChallengeTimer();
    refreshGuideChallenge();
  }

  window.setGuideChallenge = setGuideChallenge;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setGuideChallenge cargado');
})();
