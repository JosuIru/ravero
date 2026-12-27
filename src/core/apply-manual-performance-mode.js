/**
 * AUTO-MIGRATED: applyManualPerformanceMode (Fase 3)
 */
(function() {
  'use strict';

  function applyManualPerformanceMode(mode, options = {}) {
    const { save = true } = options;
    const nextMode = isValidPerformanceManualMode(mode) ? String(mode) : "auto";
    performanceManualMode = nextMode;
    if (nextMode === "auto") {
      performanceAutoOptimizeEnabled = true;
      // Equipo modesto (≤4 núcleos o ≤4 GB, isLowEndDevice) = 'eco' como en el play: antes dependía del ORDEN
      // de los clics (encender el AutoDJ después del play lo subía a 'balanced' y perdía el colchón grande).
      // En escritorio 'eco' ya solo toca coste de render, no la composición (professional-runtime-policy).
      const equipoModesto = typeof window.isLowEndDevice === "function" ? window.isLowEndDevice() : IS_MOBILE_DEVICE;
      setPerformanceProfile(equipoModesto ? "eco" : "balanced", { refresh: false });
      setAudioTimingMode("auto");
    } else if (nextMode === "quality") {
      performanceAutoOptimizeEnabled = false;
      setPerformanceProfile("balanced", { refresh: false });
      setAudioTimingMode("studio");
      applyStableLivePreset();
    } else if (nextMode === "cpu") {
      performanceAutoOptimizeEnabled = false;
      setPerformanceProfile("eco", { refresh: false });
      setAudioTimingMode("eco");
    }
    refreshPerformanceAutoButton();
    refreshWorkspaceButtons();
    refreshPerformanceMonitor();
    if (save) saveWorkspaceUiState();
  }

  window.applyManualPerformanceMode = applyManualPerformanceMode;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyManualPerformanceMode cargado');
})();
