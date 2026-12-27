/**
 * AUTO-MIGRATED: setAutoComposerDrumFillAccent (Fase 3)
 */
(function() {
  'use strict';

  function setAutoComposerDrumFillAccent(fillSteps, energy = "steady", isPhrase2 = false) {
    const steps = Array.isArray(fillSteps) && fillSteps.length ? fillSteps : [12, 13, 14, 15];
    const energy01 = getAutoComposerEnergy01();
    const buildShape = isPhrase2
      ? [0.94, 0.98, 1.02, 1.06, 1.08, 1.12, 1.16, 1.22]
      : [0.98, 1.04, 1.1, 1.2];
    const dropShape = isPhrase2
      ? [0.92, 0.96, 1.0, 1.08, 0.98, 1.02, 1.1, 1.24]
      : [0.96, 1.02, 1.08, 1.22];
    const steadyShape = isPhrase2
      ? [0.96, 0.99, 1.02, 1.06, 1.02, 1.04, 1.08, 1.14]
      : [0.98, 1.02, 1.06, 1.12];
    const shape = energy === "build" ? buildShape : (energy === "drop" ? dropShape : steadyShape);
    const snap = (value) => clamp(Number(value) || 1, 0.7, 1.35);
    const mkTrackAccent = (extra = 0, curve = 1) => {
      const arr = Array.from({ length: STEPS }, () => 1);
      steps.forEach((step, idx) => {
        const base = shape[Math.min(shape.length - 1, idx)] || 1;
        const progress = steps.length > 1 ? (idx / (steps.length - 1)) : 1;
        const buildCrescendo = energy === "build"
          ? (1 + progress * (0.06 + energy01 * 0.22) * curve)
          : 1;
        arr[step] = snap((base + extra) * buildCrescendo);
      });
      return arr;
    };
    state.autoComposerDrumFillAccent = {
      kick: mkTrackAccent(0.04, 0.9),
      snare: mkTrackAccent(0.08, 1.15),
      hihat: mkTrackAccent(0, 0.6),
      clap: mkTrackAccent(0.06, 1.05),
    };
    state.autoComposerDrumFillAccentBarsLeft = isPhrase2 ? 2 : 1;
  }

  window.setAutoComposerDrumFillAccent = setAutoComposerDrumFillAccent;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoComposerDrumFillAccent cargado');
})();
