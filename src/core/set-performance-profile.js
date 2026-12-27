/**
 * AUTO-MIGRATED: setPerformanceProfile (Fase 3)
 */
(function() {
  'use strict';

  function setPerformanceProfile(nextProfile, options = {}) {
    const { refresh = true } = options;
    const next = String(nextProfile || "balanced");
    performanceProfile = Object.prototype.hasOwnProperty.call(PERFORMANCE_PROFILE_PRESETS, next) ? next : "balanced";
    applyTransportTimingProfile(performanceProfile);
    const cfg = getPerformanceProfileConfig();
    const webcam = getPerfWebcamState();
    const viz = getPerfVisualizerState();
    if (webcam && Number(webcam.previewDrawStride) < cfg.minPreviewStride) {
      setPerfPreviewStride(cfg.minPreviewStride);
    }
    if (webcam && Number(webcam.previewDrawStride) > cfg.maxPreviewStride) {
      setPerfPreviewStride(cfg.maxPreviewStride);
    }
    if (cfg.maxVizQuality === "medium" && viz?.quality === "high") {
      setPerfVisualizerQuality("medium");
    }
    if (cfg.minVizQuality === "medium" && viz?.quality === "low") {
      setPerfVisualizerQuality("medium");
    }
    if (viz && Number(viz.particleCount) < cfg.minParticles) {
      viz.particleCount = cfg.minParticles;
      const particlesInput = document.getElementById("vizParticles");
      if (particlesInput) particlesInput.value = String(viz.particleCount);
    }
    const perfProfileInput = document.getElementById("perfProfile");
    const quickPerfProfileSelect = document.getElementById("quickPerfProfileSelect");
    if (perfProfileInput) perfProfileInput.value = performanceProfile;
    if (quickPerfProfileSelect) quickPerfProfileSelect.value = performanceProfile;
    const perfAudioTimingSelect = document.getElementById("perfAudioTimingSelect");
    const quickAudioTimingSelect = document.getElementById("quickAudioTimingSelect");
    if (perfAudioTimingSelect) perfAudioTimingSelect.value = audioTimingMode;
    if (quickAudioTimingSelect) quickAudioTimingSelect.value = audioTimingMode;
    enforceAudioOutputProfile(performanceProfile);
    refreshWorkspaceButtons();
    if (refresh) refreshPerformanceMonitor();
  }

  window.setPerformanceProfile = setPerformanceProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setPerformanceProfile cargado');
})();
