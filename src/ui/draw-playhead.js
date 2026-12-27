/**
 * AUTO-MIGRATED: drawPlayhead (Fase 3)
 */
(function() {
  'use strict';

  function drawPlayhead(step) {
    if (document.body && document.body.classList.contains('sm-active')) return;   // bajo Ravero la mesa no se ve: no se pinta (11-03)
    const nextStep = Math.max(0, Math.min(STEPS - 1, Number(step)));
    playheadPendingStep = nextStep;
    if (playheadRafId) return;
    playheadRafId = requestAnimationFrame(() => {
      playheadRafId = 0;
      if (playheadPendingStep == null) return;
      const targetStep = playheadPendingStep;
      playheadPendingStep = null;
      if (playheadRenderedStep === targetStep) return;
  
      ensurePlayheadNodeCache();
      // Usar for loop en lugar de forEach para evitar crear closures (reduce GC)
      if (Number.isFinite(playheadRenderedStep)) {
        const prevSteps = playheadStepNodeCache.get(playheadRenderedStep);
        const prevAuto = playheadAutomationNodeCache.get(playheadRenderedStep);
        const prevMini = playheadAutomationMiniNodeCache.get(playheadRenderedStep);
        if (prevSteps) for (let i = 0; i < prevSteps.length; i++) prevSteps[i].classList.remove("playhead");
        if (prevAuto) for (let i = 0; i < prevAuto.length; i++) prevAuto[i].classList.remove("playhead");
        if (prevMini) for (let i = 0; i < prevMini.length; i++) prevMini[i].classList.remove("playhead");
      }
      const nextSteps = playheadStepNodeCache.get(targetStep);
      const nextAuto = playheadAutomationNodeCache.get(targetStep);
      const nextMini = playheadAutomationMiniNodeCache.get(targetStep);
      if (nextSteps) for (let i = 0; i < nextSteps.length; i++) nextSteps[i].classList.add("playhead");
      if (nextAuto) for (let i = 0; i < nextAuto.length; i++) nextAuto[i].classList.add("playhead");
      if (nextMini) for (let i = 0; i < nextMini.length; i++) nextMini[i].classList.add("playhead");
      playheadRenderedStep = targetStep;
    });
  }

  window.drawPlayhead = drawPlayhead;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawPlayhead cargado');
})();
