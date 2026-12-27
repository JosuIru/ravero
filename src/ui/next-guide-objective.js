/**
 * AUTO-MIGRATED: nextGuideObjective (Fase 3)
 */
(function() {
  'use strict';

  function nextGuideObjective() {
    const guide = STYLE_GUIDES[state.currentGuideKey] || STYLE_GUIDES.industrial;
    const objectives = guide.objectives || [];
    if (!state.guideChallengeActive) return;
    state.guideAttempts += 1;
    const key = objectives[state.guideObjectiveIndex];
    if (!key || !isGuideObjectiveDone(key, guide)) return;
    state.guideAutoCompletions += 1;
    state.guideObjectiveIndex += 1;
    if (state.guideObjectiveIndex >= objectives.length) {
      const elapsedMs = state.guideChallengeStartedAt > 0 ? Date.now() - state.guideChallengeStartedAt : state.guideElapsedMs;
      const precision = getGuidePrecisionPercent();
      const expertTimeTargetMs = getGuideExpertTimeTargetMs(guide);
      const expertPass = !state.guideExpertMode || (precision >= 70 && elapsedMs <= expertTimeTargetMs);
      const finalScore = state.guideExpertMode
        ? Math.min(100, Math.round(80 + precision * 0.2 + Math.max(0, (1 - elapsedMs / expertTimeTargetMs) * 8)))
        : 100;
      const prev = state.guideProgress[state.currentGuideKey] || {};
      const bestTimeMs = prev.bestTimeMs ? Math.min(prev.bestTimeMs, elapsedMs) : elapsedMs;
      const bestPrecision = Math.max(prev.bestPrecision || 0, precision);
      state.guideProgress[state.currentGuideKey] = {
        score: Math.max(prev.score || 0, finalScore),
        certified: true,
        expertCertified: Boolean(prev.expertCertified || (state.guideExpertMode && expertPass)),
        completedAt: Date.now(),
        bestTimeMs,
        bestPrecision,
      };
      saveGuideProgress();
      if (state.guideExpertMode && !expertPass) {
        updateReactorInfo(`Guia completada, pero Expert no valida (precision >= 70% y tiempo <= ${formatGuideTime(expertTimeTargetMs)}).`);
      } else if (state.guideExpertMode) {
        updateReactorInfo(`Certificacion experta ${guide.title} completada.`);
      } else {
        updateReactorInfo(`Certificacion ${guide.title} completada.`);
      }
      state.guideChallengeActive = false;
      state.guideElapsedMs = elapsedMs;
      state.guideChallengeStartedAt = 0;
    } else {
      const score = Math.round((state.guideObjectiveIndex / Math.max(1, objectives.length)) * 100);
      const prev = state.guideProgress[state.currentGuideKey] || {};
      state.guideProgress[state.currentGuideKey] = {
        ...prev,
        score: Math.max(prev.score || 0, score),
        certified: Boolean(prev.certified),
        expertCertified: Boolean(prev.expertCertified),
        bestTimeMs: prev.bestTimeMs || 0,
        bestPrecision: Math.max(prev.bestPrecision || 0, getGuidePrecisionPercent()),
      };
      saveGuideProgress();
    }
    refreshGuideChallenge();
  }

  window.nextGuideObjective = nextGuideObjective;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] nextGuideObjective cargado');
})();
