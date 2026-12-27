/**
 * AUTO-MIGRATED: scheduleHihatOpenProgression (Fase 3)
 */
(function() {
  'use strict';

  function scheduleHihatOpenProgression(bars) {
    if (!state.hihatOpenness) return;
  
    const stepsPerBar = 16;
    const totalSteps = bars * stepsPerBar;
    const baseOpenness = 0.2;
    const maxOpenness = 0.9;
  
    // Crear progresión gradual
    for (let i = 0; i < Math.min(totalSteps, state.hihatOpenness.length); i++) {
      const progress = i / totalSteps;
      // Curva exponencial para mayor dramatismo al final
      const openness = baseOpenness + (maxOpenness - baseOpenness) * (progress * progress);
      state.hihatOpenness[i] = openness;
    }
  
    devLog("HihatProgression", `Scheduled: ${bars} bars, ${baseOpenness} → ${maxOpenness}`);
  }

  window.scheduleHihatOpenProgression = scheduleHihatOpenProgression;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] scheduleHihatOpenProgression cargado');
})();
