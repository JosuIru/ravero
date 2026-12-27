/**
 * AUTO-MIGRATED: getPerformanceRuntimeBudget (Fase 3)
 */
(function() {
  'use strict';

  function getPerformanceRuntimeBudget(mode = performanceManualMode) {
    const now = performance.now();
    if (
      _perfBudgetCache.value &&
      _perfBudgetCache.mode === mode &&
      now - _perfBudgetCache.at < _perfBudgetCache.ttlMs
    ) {
      return _perfBudgetCache.value;
    }
    let base;
    if (mode === "quality") {
      base = {
        meterPlayingFps: IS_MOBILE_DEVICE ? 8 : 24,
        meterIdleFps: IS_MOBILE_DEVICE ? 3 : 8,
        schedulerMaxSteps: IS_MOBILE_DEVICE ? 3 : 5,
        monitorPlayingIntervalMs: IS_MOBILE_DEVICE ? 1800 : 900,
        monitorIdleIntervalMs: IS_MOBILE_DEVICE ? 4500 : 2400,
        monitorHiddenIntervalMs: IS_MOBILE_DEVICE ? 12000 : 8000,
      };
    } else if (mode === "cpu") {
      base = {
        meterPlayingFps: IS_MOBILE_DEVICE ? 4 : 10,
        meterIdleFps: IS_MOBILE_DEVICE ? 1 : 4,
        schedulerMaxSteps: IS_MOBILE_DEVICE ? 1 : 2,
        monitorPlayingIntervalMs: IS_MOBILE_DEVICE ? 3200 : 1800,
        monitorIdleIntervalMs: IS_MOBILE_DEVICE ? 7000 : 4500,
        monitorHiddenIntervalMs: IS_MOBILE_DEVICE ? 18000 : 12000,
      };
    } else {
      base = {
        meterPlayingFps: IS_MOBILE_DEVICE ? 6 : 20,
        meterIdleFps: IS_MOBILE_DEVICE ? 2 : 6,
        schedulerMaxSteps: IS_MOBILE_DEVICE ? 2 : 4,
        monitorPlayingIntervalMs: IS_MOBILE_DEVICE ? 2000 : 1000,
        monitorIdleIntervalMs: IS_MOBILE_DEVICE ? 5000 : 3000,
        monitorHiddenIntervalMs: IS_MOBILE_DEVICE ? 15000 : 10000,
      };
    }
    if (!state.autoComposerEnabled || !state.playing) {
      _perfBudgetCache.value = base;
      _perfBudgetCache.mode = mode;
      _perfBudgetCache.at = now;
      return base;
    }
  
    const lagPressure = Math.max(
      Number(performanceMonitorSchedulerLagEma) || 0,
      Number(performanceMonitorSchedulerLagPeak) || 0,
    );
    const hardPressure = audioStressProtectionActive || lagPressure > (IS_MOBILE_DEVICE ? 58 : 44);
    const monitorMul = IS_MOBILE_DEVICE ? (hardPressure ? 1.75 : 1.35) : (hardPressure ? 1.35 : 1.18);
    const meterDrop = (IS_MOBILE_DEVICE ? 2 : 1) + (hardPressure ? 1 : 0);
    const schedulerDrop = IS_MOBILE_DEVICE ? 1 : (hardPressure ? 1 : 0);
  
    const result = {
      meterPlayingFps: Math.max(4, base.meterPlayingFps - meterDrop),
      meterIdleFps: Math.max(1, base.meterIdleFps - 1),
      schedulerMaxSteps: Math.max(1, base.schedulerMaxSteps - schedulerDrop),
      monitorPlayingIntervalMs: Math.round(base.monitorPlayingIntervalMs * monitorMul),
      monitorIdleIntervalMs: Math.round(base.monitorIdleIntervalMs * Math.max(1.05, monitorMul - 0.12)),
      monitorHiddenIntervalMs: Math.round(base.monitorHiddenIntervalMs * Math.max(1.05, monitorMul - 0.08)),
    };
    _perfBudgetCache.value = result;
    _perfBudgetCache.mode = mode;
    _perfBudgetCache.at = now;
    return result;
  }

  window.getPerformanceRuntimeBudget = getPerformanceRuntimeBudget;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getPerformanceRuntimeBudget cargado');
})();
