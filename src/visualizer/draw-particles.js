/**
 * AUTO-MIGRATED: drawVisualizerParticles (Fase 3)
 */
(function() {
  'use strict';

  function drawVisualizerParticles(ctx, width, height, color, frequencyData, energy) {
    syncVisualizerParticles(width, height);
    if (!visualizerState.particles.length) return;
  
    const tick = performance.now() * 0.0016;
    visualizerState.particles.forEach((particle, index) => {
      const band = frequencyData[(index * 13) % frequencyData.length] / 255;
      const speed = 0.35 + band * 2.5 + energy * 1.6;
      particle.x += particle.vx * speed;
      particle.y += particle.vy * speed;
  
      if (particle.x < -12) particle.x = width + 12;
      if (particle.x > width + 12) particle.x = -12;
      if (particle.y < -12) particle.y = height + 12;
      if (particle.y > height + 12) particle.y = -12;
  
      const radius = particle.size * (0.7 + band * 2 + Math.sin(tick + particle.seed) * 0.12);
      const alpha = 0.08 + band * 0.35 + energy * 0.18;
  
      ctx.beginPath();
      ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${Math.min(0.72, alpha)})`;
      ctx.arc(particle.x, particle.y, Math.max(0.8, radius), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  window.drawVisualizerParticles = drawVisualizerParticles;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawVisualizerParticles cargado');
})();
