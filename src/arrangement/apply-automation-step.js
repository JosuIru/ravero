/**
 * AUTO-MIGRATED: applyAutomationStep (Fase 3)
 */
(function() {
  'use strict';

  function applyAutomationStep(step, _time, stepDur) {
    if (!state.automation.readEnabled) return;
    const writeMode = ensureAutomationWriteMode();
    ensureAllAutomationLanes();
    AUTOMATION_PARAMS.forEach((param) => {
      const isWriteOverride =
        state.automation.writeEnabled
        && (
          writeMode === "write"
          || (writeMode === "touch" && automationWriteActiveParams.has(param.key))
          || (writeMode === "latch" && automationWriteLatchedParams.has(param.key))
        );
      if (isWriteOverride) return;
      const lane = state.automation.lanes[param.key];
      if (!lane) return;
      const current = lane[step];
      const next = lane[(step + 1) % STEPS];
      const mode = ensureAutomationMode(param.key);
      const trim = getAutomationTrim(param.key);
      if (current != null) setAutomationTargetValue(param.key, current + trim);
      if (mode === "step") {
        stopAutomationTween(param.key);
        return;
      }
      if (current != null && next != null) {
        tweenAutomationToValue(param.key, next + trim, stepDur, mode);
      } else {
        stopAutomationTween(param.key);
      }
    });
  }

  window.applyAutomationStep = applyAutomationStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutomationStep cargado');
})();
