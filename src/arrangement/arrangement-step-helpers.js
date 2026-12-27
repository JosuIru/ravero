// Helpers de steps del arrangement. Migrados del monolito app.js (lote 9).
// Ya consumidos por src/arrangement/{schedule-note,sync-mixer-patterns,
// has-midi-note-at-step,track-step-trigger}.js y src/autocomposer/apply-snare-ghost.js.
// getClipLocalStep lee STEPS, const top-level de app.js accesible en runtime.
(function () {
  "use strict";

  // Step local de un clip (relativo a su inicio, plegado por su longitud en steps).
  function getClipLocalStep(clip, absoluteStep) {
    if (!clip) return 0;
    const clipStartStep = Math.max(0, (Number(clip.startBar) || 0) * STEPS);
    const relativeStep = Math.max(0, (Number(absoluteStep) || 0) - clipStartStep);
    const clipLengthSteps = Math.max(1, Number(clip.durationBars || 1) * STEPS);
    return relativeStep % clipLengthSteps;
  }

  // Tirada de probabilidad (0..1) para decidir si una pista suena este step.
  function shouldTriggerByProbability(probability) {
    const p = Math.max(0, Math.min(1, probability ?? 1));
    return Math.random() <= p;
  }

  // Normaliza un step del arrangement a 0/1: acepta bool, número y objeto {active, velocity}.
  function normalizeArrangementStepValue(stepValue) {
    return stepValue === true
      || stepValue === 1
      || (typeof stepValue === "number" && stepValue > 0)
      || (stepValue && typeof stepValue === "object" && (stepValue.active === true || Number(stepValue.velocity) > 0))
      ? 1
      : 0;
  }

  window.getClipLocalStep = getClipLocalStep;
  window.shouldTriggerByProbability = shouldTriggerByProbability;
  window.normalizeArrangementStepValue = normalizeArrangementStepValue;
})();
