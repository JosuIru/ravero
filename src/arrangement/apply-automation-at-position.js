/**
 * AUTO-MIGRATED: applyAutomationAtPosition (Fase 3)
 */
(function() {
  'use strict';

  function applyAutomationAtPosition(bar, step) {
    if (typeof automationState === "undefined" || !automationState.lanes) return;
  
    // Convertir posición a beats (tiempo de automation)
    const time = bar * 4 + (step / STEPS) * 4;
  
    // Iterar por cada lane de automation
    automationState.lanes.forEach(lane => {
      if (!lane.visible || !lane.points || lane.points.length === 0) return;
  
      // Obtener valor interpolado
      const value = getAutomationValueAtTime(lane, time);
  
      // Aplicar el valor al parámetro correspondiente
      applyArrangementAutomationValue(lane.targetId, lane.paramType, value);
    });
  }

  window.applyAutomationAtPosition = applyAutomationAtPosition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutomationAtPosition cargado');
})();
