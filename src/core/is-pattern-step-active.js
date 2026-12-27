/**
 * AUTO-MIGRATED: isPatternStepActive (Fase 3)
 */
(function() {
  'use strict';

  function isPatternStepActive(step) {
    if (step == null) return false;
    if (typeof step === 'number') return step > 0;
    if (typeof step === 'boolean') return step;
    if (Array.isArray(step)) return step.length > 0;
    if (typeof step === 'object') {
      // Verificar si tiene notas activas o es un step activo
      if (step.active !== undefined) return Boolean(step.active);
      if (step.velocity !== undefined) return step.velocity > 0;
      if (step.notes !== undefined) return Array.isArray(step.notes) && step.notes.length > 0;
      return Object.keys(step).length > 0;
    }
    return Boolean(step);
  }

  // export retirado (auditoría 2026-07-08): lógica rescatada al ganador; el cuerpo se conserva para consumidores léxicos. (isPatternStepActive)
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] isPatternStepActive cargado');
})();
