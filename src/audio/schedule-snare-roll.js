/**
 * AUTO-MIGRATED: scheduleSnareRoll (Fase 3)
 */
(function() {
  'use strict';

  function scheduleSnareRoll(steps = 8) {
    if (!state.patterns || !state.patternVelocities) return;
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no modificar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return;
  
    const currentStep = state.currentStep || 0;
    const totalSteps = state.totalSteps || 16;
  
    // Calcular steps restantes hasta fin de patrón
    const stepsUntilEnd = totalSteps - currentStep;
    const rollSteps = Math.min(steps, stepsUntilEnd);
  
    // Crear patrón de snare roll con crescendo
    for (let i = 0; i < rollSteps; i++) {
      const stepIndex = currentStep + i;
      if (stepIndex < totalSteps) {
        state.patterns.snare[stepIndex] = 1;
        // Crescendo exponencial
        const progress = i / rollSteps;
        state.patternVelocities.snare[stepIndex] = 0.4 + (progress * progress * 0.6);
      }
    }
  
    transitionState.snareRollActive = true;
    devLog("SnareRoll", `Scheduled: ${rollSteps} steps starting at step ${currentStep}`);
  }

  window.scheduleSnareRoll = scheduleSnareRoll;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] scheduleSnareRoll cargado');
})();
