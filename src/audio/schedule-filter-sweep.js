/**
 * AUTO-MIGRATED: scheduleFilterSweep (Fase 3)
 */
(function() {
  'use strict';

  function scheduleFilterSweep(direction, bars) {
    if (!state.masterFilter) return;
  
    // Fallback de bpm: un bpm 0/undefined haría durationSeconds=Infinity/NaN y el
    // ramp exponencial de abajo LANZARÍA, cortando el barrido del master en la transición.
    const safeBpm = Math.max(20, Number(state.bpm) || 120);
    const durationSeconds = (60 / safeBpm) * 4 * bars;
    const startTime = state.audioContext.currentTime;
    const endTime = startTime + durationSeconds;
  
    const startFreq = direction === 'up' ? 200 : 15000;
    const endFreq = direction === 'up' ? 15000 : 200;
  
    state.masterFilter.frequency.cancelScheduledValues(startTime);
    state.masterFilter.frequency.setValueAtTime(startFreq, startTime);
    state.masterFilter.frequency.exponentialRampToValueAtTime(endFreq, endTime);
  
    // Restaurar frecuencia normal después
    state.masterFilter.frequency.setValueAtTime(15000, endTime + 0.01);
  
    transitionState.filterSweepActive = true;
    transitionState.filterSweepDirection = direction;
  
    devLog("FilterSweep", `${direction}: ${startFreq}Hz → ${endFreq}Hz over ${bars} bars`);
  }

  window.scheduleFilterSweep = scheduleFilterSweep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] scheduleFilterSweep cargado');
})();
