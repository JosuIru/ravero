/**
 * AUTO-MIGRATED: drawSawBladeCanvas (Fase 3)
 */
(function() {
  'use strict';

  function drawSawBladeCanvas(mouseX, mouseY) {
    const canvas = document.getElementById("sawbladeCanvas");
    if (!canvas) return;
    const resized = resizeCanvasToDisplaySize(canvas, SAWBLADE_CANVAS_MAX_DPR);
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const drawSignature = [
      Math.round(mouseX || -100),
      Math.round(mouseY || -100),
      Math.round((sawBladeState.currentFreq || 0) * 10),
      Math.round((sawBladeState.currentPressure || 0) * 1000),
      sawBladeState.active ? 1 : 0,
      width,
      height,
    ].join("|");
    if (!resized && drawSignature === sawBladeState.lastDrawSignature) return;
    sawBladeState.lastDrawSignature = drawSignature;
  
    drawSawBladeStaticLayer(ctx, width, height);
  
    const bladeY = height * 0.58;
    const pressure = sawBladeState.currentPressure;
    const freqNorm = clamp((sawBladeState.currentFreq - 90) / 1000, 0, 1);
    const curveAmp = 10 + pressure * 30 + freqNorm * 22;
    const waveStep = Math.max(2, Math.round(width / 280));
  
    ctx.strokeStyle = "rgba(170, 210, 255, 0.95)";
    ctx.lineWidth = Math.max(2, width * 0.0036);
    ctx.beginPath();
    for (let x = 0; x <= width; x += waveStep) {
      const t = x / width;
      const wave = Math.sin(t * Math.PI * 2.6 + freqNorm * Math.PI * 2) * curveAmp * (1 - Math.abs(t - 0.5) * 1.1);
      const y = bladeY - wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  
    if (sawBladeState.active && mouseX >= 0 && mouseY >= 0) {
      const cursorGlow = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 54);
      cursorGlow.addColorStop(0, `rgba(166, 219, 255, ${0.18 + pressure * 0.36})`);
      cursorGlow.addColorStop(1, "rgba(166, 219, 255, 0)");
      ctx.fillStyle = cursorGlow;
      ctx.fillRect(mouseX - 54, mouseY - 54, 108, 108);
  
      ctx.beginPath();
      ctx.arc(mouseX, mouseY, 8 + pressure * 11, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(188, 231, 255, ${0.28 + pressure * 0.42})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(210, 238, 255, 0.95)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  window.drawSawBladeCanvas = drawSawBladeCanvas;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawSawBladeCanvas cargado');
})();
