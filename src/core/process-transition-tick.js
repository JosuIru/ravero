/**
 * AUTO-MIGRATED: processTransitionTick (Fase 3)
 */
(function() {
  'use strict';

  function processTransitionTick(currentStep, currentBar) {
    if (!transitionState.isTransitioning) return;
  
    const totalSteps = state.totalSteps || 16;
    const isBarEnd = currentStep === totalSteps - 1;
    const isBarStart = currentStep === 0;
  
    // Actualizar compases restantes
    if (isBarStart && currentBar > transitionState.transitionStartBar) {
      transitionState.barsRemaining--;
    }
  
    // Aplicar fill en el último compás antes de la transición
    if (transitionState.barsRemaining === 1 && isBarEnd && transitionState.profile?.useFill) {
      const genre = state.autoComposerGenre || 'mixed';
      applyDrumFillAtBarEnd(currentStep, genre);
    }
  
    // Programar snare roll si corresponde
    if (transitionState.barsRemaining === 1 && currentStep === 8 && transitionState.profile?.snareRoll) {
      if (!transitionState.snareRollActive) {
        scheduleSnareRoll(8);
      }
    }
  
    // Disparar crash al inicio de la nueva sección
    if (transitionState.barsRemaining <= 0 && isBarStart && transitionState.crashScheduled) {
      triggerCrashCymbal();
      transitionState.crashScheduled = false;
    }
  
    // Finalizar transición
    if (transitionState.barsRemaining <= 0 && isBarStart) {
      completeTransition();
    }
  }

  window.processTransitionTick = processTransitionTick;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] processTransitionTick cargado');
})();
