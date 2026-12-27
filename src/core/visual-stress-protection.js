/**
 * AUTO-MIGRATED: applyVisualStressProtection (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualStressProtection(active) {
    const enable = Boolean(active);
    const viz = getPerfVisualizerState();
    const webcam = getPerfWebcamState();
    if (enable) {
      if (visualStressProtectionActive) {
        visualStressHoldUntilMs = Date.now() + 9000;
        return false;
      }
      visualStressRestoreSnapshot = {
        quality: viz?.quality || "medium",
        particleCount: Number(viz?.particleCount) || 64,
        previewStride: Number(webcam?.previewDrawStride) || 2,
      };
      let changed = false;
      if (viz?.quality === "high") changed = setPerfVisualizerQuality("medium") || changed;
      if (viz?.quality === "medium") changed = setPerfVisualizerQuality("low") || changed;
      if (webcam && Number(webcam.previewDrawStride) < 3) changed = setPerfPreviewStride(3) || changed;
      if (viz && Number(viz.particleCount) > 24) {
        viz.particleCount = 24;
        const particlesInput = document.getElementById("vizParticles");
        if (particlesInput) particlesInput.value = "24";
        changed = true;
      }
      visualStressProtectionActive = true;
      visualStressHoldUntilMs = Date.now() + 9000;
      return changed;
    }
  
    if (!visualStressProtectionActive) return false;
    const snapshot = visualStressRestoreSnapshot;
    let changed = false;
    if (snapshot) {
      if (snapshot.quality) changed = setPerfVisualizerQuality(snapshot.quality) || changed;
      if (webcam && Number.isFinite(snapshot.previewStride)) {
        changed = setPerfPreviewStride(snapshot.previewStride) || changed;
      }
      if (viz && Number.isFinite(snapshot.particleCount)) {
        viz.particleCount = Math.max(16, Math.min(256, Math.round(snapshot.particleCount)));
        const particlesInput = document.getElementById("vizParticles");
        if (particlesInput) particlesInput.value = String(viz.particleCount);
        changed = true;
      }
    }
    visualStressProtectionActive = false;
    visualStressRestoreSnapshot = null;
    visualStressHoldUntilMs = 0;
    return changed;
  }

  window.applyVisualStressProtection = applyVisualStressProtection;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualStressProtection cargado');
})();
