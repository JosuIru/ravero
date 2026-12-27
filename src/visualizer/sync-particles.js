/**
 * AUTO-MIGRATED: syncVisualizerParticles (Fase 3)
 */
(function() {
  'use strict';

  function syncVisualizerParticles(width, height) {
    const targetCount = Math.max(0, Math.round(visualizerState.particleCount));
    while (visualizerState.particles.length < targetCount) {
      visualizerState.particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.5) * 0.9,
        size: 0.8 + Math.random() * 2.2,
        seed: Math.random() * Math.PI * 2,
      });
    }
    if (visualizerState.particles.length > targetCount) {
      visualizerState.particles.length = targetCount;
    }
  }

  window.syncVisualizerParticles = syncVisualizerParticles;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncVisualizerParticles cargado');
})();
