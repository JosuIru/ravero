/**
 * AUTO-MIGRATED: registerAutomationWriteGesture (Fase 3)
 */
(function() {
  'use strict';

  function registerAutomationWriteGesture(elementId, paramKey) {
    const el = document.getElementById(elementId);
    if (!el || !paramKey) return;
    const activate = () => {
      const mode = ensureAutomationWriteMode();
      if (mode === "touch") automationWriteActiveParams.add(paramKey);
      if (mode === "latch") automationWriteLatchedParams.add(paramKey);
    };
    const deactivate = () => {
      const mode = ensureAutomationWriteMode();
      if (mode === "touch") automationWriteActiveParams.delete(paramKey);
    };
    el.addEventListener("pointerdown", activate);
    el.addEventListener("pointerup", deactivate);
    el.addEventListener("pointercancel", deactivate);
    el.addEventListener("blur", deactivate);
  }

  window.registerAutomationWriteGesture = registerAutomationWriteGesture;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] registerAutomationWriteGesture cargado');
})();
