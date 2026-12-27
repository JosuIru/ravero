/**
 * Helpers de la guía de estilos y del tutorial guiado. Migrado del monolito app.js (lote 57).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - state, TimerRegistry, STYLE_GUIDES/TUTORIAL_STEPS (src/config), refreshGuideChallenge
 *     (src/ui), applyStylePreset (src/autodj), renderTutorialStep (src/ui).
 *   - los `let` de app.js: guideChallengeTimerId/guideChallengeIntervalMs,
 *     tutorialFocusedElement/tutorialCurrentIndex, sonifyDroneOsc (se reasignan desde aquí).
 */
(function () {
  "use strict";

  function renderGuide(guideKey) {
    const guide = STYLE_GUIDES[guideKey] || STYLE_GUIDES.industrial;
    state.currentGuideKey = guideKey;
    if (state.guideChallengeActive) state.guideObjectiveIndex = 0;
    const title = document.getElementById("guideTitle");
    const body = document.getElementById("guideBody");
    const select = document.getElementById("guideSelect");
    if (title) title.textContent = guide.title;
    if (body) body.textContent = guide.body;
    if (select) select.value = guideKey;
    refreshGuideChallenge();
  }

  function applyGuideStyle(guideKey) {
    const guide = STYLE_GUIDES[guideKey];
    if (!guide) return;
    applyStylePreset(guide.styleKey);
    renderGuide(guideKey);
  }

  function nextGuide() {
    const keys = Object.keys(STYLE_GUIDES);
    const idx = Math.max(0, keys.indexOf(state.currentGuideKey));
    const next = keys[(idx + 1) % keys.length];
    renderGuide(next);
  }

  function getGuideChallengePollMs() {
    if (state.guideChallengeActive) return 300;
    if (state.playing) return 900;
    return 2200;
  }

  function ensureGuideChallengeTimer(force = false) {
    const nextMs = getGuideChallengePollMs();
    if (!force && guideChallengeTimerId && guideChallengeIntervalMs === nextMs) return;
    if (guideChallengeTimerId) TimerRegistry.clear(guideChallengeTimerId);
    guideChallengeIntervalMs = nextMs;
    guideChallengeTimerId = TimerRegistry.setInterval(refreshGuideChallenge, nextMs, "guide");
  }

  function setGuideExpert(enabled) {
    state.guideExpertMode = enabled;
    refreshGuideChallenge();
  }

  function clearTutorialFocus() {
    if (!tutorialFocusedElement) return;
    tutorialFocusedElement.classList.remove("tutorial-focus");
    tutorialFocusedElement = null;
  }

  function isTutorialStepCompleted(index) {
    const step = TUTORIAL_STEPS[index];
    if (!step) return false;
    if (step.key === "style") return state.currentStyleLabel === "ritual drone";
    if (step.key === "preset") return state.instrumentPreset !== "lead";
    if (step.key === "dirt") return state.instrumentDistort >= 0.38;
    if (step.key === "foldCrush") return state.instrumentFold >= 0.35 && state.instrumentCrush >= 0.22;
    if (step.key === "ringDisperse") return state.instrumentRing >= 0.3 && state.instrumentDisperse >= 0.25;
    if (step.key === "sonifyMap") return state.lastSonifyPatchAt > 0;
    if (step.key === "drone") return Boolean(sonifyDroneOsc);
    if (step.key === "play") return state.playing;
    return false;
  }

  function refreshTutorialStepGate() {
    if (tutorialCurrentIndex < 0) return;
    const reqEl = document.getElementById("tutorialRequirement");
    const nextBtn = document.getElementById("tutorialNextBtn");
    const step = TUTORIAL_STEPS[tutorialCurrentIndex];
    if (!step || !reqEl || !nextBtn) return;
    const done = isTutorialStepCompleted(tutorialCurrentIndex);
    reqEl.textContent = done ? `Completado: ${step.requirement}` : `Pendiente: ${step.requirement}`;
    reqEl.classList.toggle("tutorial-requirement-ok", done);
    nextBtn.disabled = !done;
  }

  function closeTutorial() {
    const overlay = document.getElementById("tutorialOverlay");
    if (!overlay) return;
    overlay.hidden = true;
    tutorialCurrentIndex = -1;
    clearTutorialFocus();
  }

  function startTutorial() {
    state.lastSonifyPatchAt = 0;
    renderTutorialStep(0);
  }

  window.renderGuide = renderGuide;
  window.applyGuideStyle = applyGuideStyle;
  window.nextGuide = nextGuide;
  window.getGuideChallengePollMs = getGuideChallengePollMs;
  window.ensureGuideChallengeTimer = ensureGuideChallengeTimer;
  window.setGuideExpert = setGuideExpert;
  window.clearTutorialFocus = clearTutorialFocus;
  window.isTutorialStepCompleted = isTutorialStepCompleted;
  window.refreshTutorialStepGate = refreshTutorialStepGate;
  window.closeTutorial = closeTutorial;
  window.startTutorial = startTutorial;
})();
