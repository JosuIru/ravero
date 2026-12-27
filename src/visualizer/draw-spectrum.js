/**
 * AUTO-MIGRATED: drawSpectrum (Fase 3)
 */
(function() {
  'use strict';

  function drawSpectrum(ctx, dataArray, width, height, color) {
    const gradient = ctx.createLinearGradient(0, height, 0, 0);
    gradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, 0.1)`);
    gradient.addColorStop(0.5, `rgba(${color.r}, ${color.g}, ${color.b}, 0.5)`);
    gradient.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 1)`);
  
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, height);
  
    const sliceWidth = width / (dataArray.length / 4);
    let x = 0;
  
    for (let i = 0; i < dataArray.length / 4; i++) {
      const v = dataArray[i] / 255;
      const y = height - v * height;
      ctx.lineTo(x, y);
      x += sliceWidth;
    }
  
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  window.drawSpectrum = drawSpectrum;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawSpectrum cargado');
})();
