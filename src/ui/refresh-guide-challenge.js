/**
 * AUTO-MIGRATED: refreshGuideChallenge (Fase 3)
 */
(function() {
  'use strict';

  function refreshGuideChallenge() {
    const guide = STYLE_GUIDES[state.currentGuideKey] || STYLE_GUIDES.industrial;
    // Lazy init del cache
    if (!guideChallengeUiCache) {
      guideChallengeUiCache = {
        challengeBtn: document.getElementById("guideChallengeBtn"),
        expertBtn: document.getElementById("guideExpertBtn"),
        objectiveEl: document.getElementById("guideObjective"),
        nextBtn: document.getElementById("guideNextObjectiveBtn"),
        scoreEl: document.getElementById("guideScore"),
        certEl: document.getElementById("guideCert"),
        timerEl: document.getElementById("guideTimer"),
        precisionEl: document.getElementById("guidePrecision"),
      };
    }
    const { challengeBtn, expertBtn, objectiveEl, nextBtn, scoreEl, certEl, timerEl, precisionEl } = guideChallengeUiCache;
    if (!guide || !challengeBtn || !expertBtn || !objectiveEl || !nextBtn || !scoreEl || !certEl || !timerEl || !precisionEl) return;
  
    challengeBtn.textContent = state.guideChallengeActive ? tUi("guideExamOn") : tUi("guideExamOff");
    challengeBtn.classList.toggle("active", state.guideChallengeActive);
    expertBtn.textContent = state.guideExpertMode ? tUi("guideExpertOn") : tUi("guideExpertOff");
    expertBtn.classList.toggle("active", state.guideExpertMode);
    if (state.guideChallengeActive && state.guideChallengeStartedAt > 0) {
      state.guideElapsedMs = Date.now() - state.guideChallengeStartedAt;
    }
    const precision = getGuidePrecisionPercent();
    timerEl.textContent = `${tUi("time")}: ${formatGuideTime(state.guideElapsedMs)}`;
    precisionEl.textContent = `${tUi("precision")}: ${precision}%`;
  
    if (!state.guideChallengeActive) {
      objectiveEl.textContent = `${tUi("objective")}: ${tUi("guideExamDisabled")}`;
      nextBtn.disabled = true;
      const saved = state.guideProgress[state.currentGuideKey] || { score: 0, certified: false, bestTimeMs: 0, bestPrecision: 0, expertCertified: false };
      scoreEl.textContent = `${tUi("score")}: ${saved.score}/100`;
      certEl.textContent = `${tUi("certification")}: ${saved.expertCertified ? tUi("certExpert") : saved.certified ? tUi("certObtained") : tUi("certPending")}`;
      if (saved.bestTimeMs > 0) timerEl.textContent = `${tUi("time")}: ${formatGuideTime(saved.bestTimeMs)} (${tUi("best")})`;
      precisionEl.textContent = `${tUi("precision")}: ${Math.max(0, Math.round(saved.bestPrecision || 0))}%`;
      return;
    }
  
    const objectives = guide.objectives || [];
    const key = objectives[state.guideObjectiveIndex];
    if (!key) {
      objectiveEl.textContent = `${tUi("objective")}: ${tUi("guideCompleted")}`;
      nextBtn.disabled = true;
      return;
    }
    const done = isGuideObjectiveDone(key, guide);
    objectiveEl.textContent = `${tUi("objective")} ${state.guideObjectiveIndex + 1}/${objectives.length}: ${getObjectiveLabel(key)} ${done ? "OK" : "..."}`;
    nextBtn.disabled = !done;
    const completed = Math.max(0, Math.min(objectives.length, state.guideObjectiveIndex + (done ? 1 : 0)));
    const baseScore = Math.round((completed / Math.max(1, objectives.length)) * 100);
    const speedBonus = state.guideExpertMode
      ? Math.max(0, Math.round((1 - Math.min(1, state.guideElapsedMs / getGuideExpertTimeTargetMs(guide))) * 10))
      : 0;
    const score = Math.min(100, baseScore + speedBonus);
    scoreEl.textContent = `${tUi("score")}: ${score}/100`;
    certEl.textContent = `${tUi("certification")}: ${score >= 100 ? tUi("certReady") : tUi("certInProgress")}`;
  }

  window.refreshGuideChallenge = refreshGuideChallenge;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshGuideChallenge cargado');
})();
