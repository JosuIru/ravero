/**
 * AUTO-MIGRATED: drawThereminCanvas (Fase 3)
 */
(function() {
  'use strict';

  function drawThereminCanvas(mouseX, mouseY) {
    const canvas = document.getElementById("thereminCanvas");
    if (!canvas) return;
    const resized = resizeCanvasToDisplaySize(canvas, THEREMIN_CANVAS_MAX_DPR);
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const drawSignature = [
      Math.round(mouseX || -100),
      Math.round(mouseY || -100),
      Math.round((thereminState.currentFreq || 0) * 10),
      Math.round((thereminState.currentVol || 0) * 1000),
      thereminState.active ? 1 : 0,
      thereminState.scale,
      thereminState.rangeOctaves,
      thereminState.quantize ? 1 : 0,
      width,
      height,
    ].join("|");
    if (!resized && drawSignature === thereminState.lastDrawSignature) return;
    thereminState.lastDrawSignature = drawSignature;
  
    drawThereminStaticLayer(ctx, width, height);
  
    // Cursor/indicador de posición
    if (thereminState.active && mouseX >= 0 && mouseY >= 0) {
      // Glow exterior
      const glowGradient = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 60);
      glowGradient.addColorStop(0, `rgba(42, 247, 178, ${thereminState.currentVol * 0.6})`);
      glowGradient.addColorStop(1, "rgba(42, 247, 178, 0)");
      ctx.fillStyle = glowGradient;
      ctx.fillRect(mouseX - 60, mouseY - 60, 120, 120);
  
      // Círculo central
      ctx.beginPath();
      ctx.arc(mouseX, mouseY, 12 + thereminState.currentVol * 20, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(42, 247, 178, ${0.3 + thereminState.currentVol * 0.5})`;
      ctx.fill();
      ctx.strokeStyle = "#2af7b2";
      ctx.lineWidth = 2;
      ctx.stroke();
  
      // Líneas de referencia
      ctx.strokeStyle = "rgba(42, 247, 178, 0.4)";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(mouseX, 0);
      ctx.lineTo(mouseX, height);
      ctx.moveTo(0, mouseY);
      ctx.lineTo(width, mouseY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  window.drawThereminCanvas = drawThereminCanvas;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawThereminCanvas cargado');
})();
