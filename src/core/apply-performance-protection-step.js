/**
 * AUTO-MIGRATED: applyPerformanceProtectionStep (Fase 3)
 */
(function() {
  'use strict';

  function applyPerformanceProtectionStep() {
    const cfg = getPerformanceProfileConfig();
    const now = Date.now();
    if (now - performanceMonitorLastActionAt < cfg.protectCooldownMs) return false;
    const viz = getPerfVisualizerState();
    const webcam = getPerfWebcamState();
    let changed = false;
    if (viz?.quality === "high") {
      changed = setPerfVisualizerQuality("medium");
    } else if (viz?.quality === "medium" && cfg.minVizQuality === "low") {
      changed = setPerfVisualizerQuality("low");
    } else if (webcam && Number(webcam.previewDrawStride) < cfg.maxPreviewStride) {
      changed = setPerfPreviewStride(Number(webcam.previewDrawStride) + 1);
    } else if (viz && Number(viz.particleCount) > cfg.minParticles) {
      viz.particleCount = Math.max(cfg.minParticles, Number(viz.particleCount) - cfg.particleStepDown);
      const particlesInput = document.getElementById("vizParticles");
      if (particlesInput) particlesInput.value = String(viz.particleCount);
      changed = true;
    }
    if (changed) performanceMonitorLastActionAt = now;
    return changed;
  }

  window.applyPerformanceProtectionStep = applyPerformanceProtectionStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPerformanceProtectionStep cargado');
})();
