/**
 * AUTO-MIGRATED: renderTutorialStep (Fase 3)
 */
(function() {
  'use strict';

  function renderTutorialStep(index) {
    if (index < 0 || index >= TUTORIAL_STEPS.length) return;
    const overlay = document.getElementById("tutorialOverlay");
    const stepEl = document.getElementById("tutorialStep");
    const titleEl = document.getElementById("tutorialTitle");
    const bodyEl = document.getElementById("tutorialBody");
    const prevBtn = document.getElementById("tutorialPrevBtn");
    const nextBtn = document.getElementById("tutorialNextBtn");
    const spotlight = document.getElementById("tutorialSpotlight");
    if (!overlay || !stepEl || !titleEl || !bodyEl || !prevBtn || !nextBtn || !spotlight) return;
  
    const step = TUTORIAL_STEPS[index];
    const target = document.querySelector(step.selector);
    clearTutorialFocus();
    tutorialCurrentIndex = index;
    overlay.hidden = false;
    stepEl.textContent = `PASO ${index + 1} / ${TUTORIAL_STEPS.length}`;
    titleEl.textContent = step.title;
    bodyEl.textContent = step.body;
    prevBtn.disabled = index === 0;
    nextBtn.textContent = index === TUTORIAL_STEPS.length - 1 ? "Finalizar" : "Siguiente";
    refreshTutorialStepGate();
  
    if (!target) {
      spotlight.style.opacity = "0";
      return;
    }
    tutorialFocusedElement = target;
    tutorialFocusedElement.classList.add("tutorial-focus");
    target.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    const rect = target.getBoundingClientRect();
    spotlight.style.opacity = "1";
    spotlight.style.left = `${Math.max(8, rect.left - 6)}px`;
    spotlight.style.top = `${Math.max(8, rect.top - 6)}px`;
    spotlight.style.width = `${rect.width + 12}px`;
    spotlight.style.height = `${rect.height + 12}px`;
  }

  window.renderTutorialStep = renderTutorialStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] renderTutorialStep cargado');
})();
