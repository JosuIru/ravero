/**
 * AUTO-MIGRATED: applyPerformanceReliefStep (Fase 3)
 */
(function() {
  'use strict';

  function applyPerformanceReliefStep() {
    const cfg = getPerformanceProfileConfig();
    const now = Date.now();
    if (now - performanceMonitorLastActionAt < cfg.reliefCooldownMs) return false;
    const viz = getPerfVisualizerState();
    const webcam = getPerfWebcamState();
    let changed = false;
    if (webcam && Number(webcam.previewDrawStride) > cfg.minPreviewStride) {
      changed = setPerfPreviewStride(Math.max(cfg.minPreviewStride, Number(webcam.previewDrawStride) - 1));
    } else if (cfg.maxVizQuality === "high" && viz?.quality === "low") {
      changed = setPerfVisualizerQuality("medium");
    } else if (cfg.maxVizQuality === "high" && viz?.quality === "medium") {
      changed = setPerfVisualizerQuality("high");
    } else if (cfg.maxVizQuality === "medium" && viz?.quality === "low") {
      changed = setPerfVisualizerQuality("medium");
    } else if (viz && Number(viz.particleCount) < performanceAdaptiveState.particleBase) {
      viz.particleCount = Math.min(
        performanceAdaptiveState.particleBase,
        Number(viz.particleCount) + cfg.particleStepUp,
      );
      const particlesInput = document.getElementById("vizParticles");
      if (particlesInput) particlesInput.value = String(viz.particleCount);
      changed = true;
    }
    if (changed) performanceMonitorLastActionAt = now;
    return changed;
  }

  window.applyPerformanceReliefStep = applyPerformanceReliefStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPerformanceReliefStep cargado');
})();
