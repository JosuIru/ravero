/**
 * AUTO-MIGRATED: tweenAutomationToValue (Fase 3)
 */
(function() {
  'use strict';

  function tweenAutomationToValue(paramKey, targetValue, durationSeconds, mode = "smooth") {
    stopAutomationTween(paramKey);
    const startValue = getAutomationCurrentValue(paramKey);
    const endValue = normalizeAutomationValue(paramKey, targetValue);
    const durationMs = Math.max(0, Number(durationSeconds) * 1000);
    if (durationMs <= 12 || Math.abs(endValue - startValue) < 0.0001) {
      setAutomationTargetValue(paramKey, endValue);
      return;
    }
  
    const startAt = performance.now();
    const tick = (now) => {
      const t = Math.max(0, Math.min(1, (now - startAt) / durationMs));
      const eased = mode === "linear" ? t : t * t * (3 - 2 * t);
      const value = startValue + (endValue - startValue) * eased;
      setAutomationTargetValue(paramKey, value);
      if (t >= 1) {
        automationTweenRafByParam.delete(paramKey);
        return;
      }
      const rafId = requestAnimationFrame(tick);
      automationTweenRafByParam.set(paramKey, rafId);
    };
    const rafId = requestAnimationFrame(tick);
    automationTweenRafByParam.set(paramKey, rafId);
  }

  window.tweenAutomationToValue = tweenAutomationToValue;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] tweenAutomationToValue cargado');
})();
