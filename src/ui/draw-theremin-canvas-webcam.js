/**
 * AUTO-MIGRATED: drawThereminCanvasWithWebcam (Fase 3)
 */
(function() {
  'use strict';

  function drawThereminCanvasWithWebcam(thereminCanvas, webcamCanvas, mouseX, mouseY, detectionStrength) {
    if (!thereminCanvas) return;
    const resized = resizeCanvasToDisplaySize(thereminCanvas, THEREMIN_CANVAS_MAX_DPR);
    const ctx = thereminCanvas.getContext("2d");
    const width = thereminCanvas.width;
    const height = thereminCanvas.height;
    const previewActive = webcamTrackingState.showPreview && thereminState.webcamActive;
    const drawSignature = [
      Math.round(mouseX || -100),
      Math.round(mouseY || -100),
      Math.round((detectionStrength || 0) * 10),
      previewActive ? 1 : 0,
      webcamTrackingState.mode,
      webcamTrackingState.handDetected ? 1 : 0,
      thereminState.scale,
      thereminState.rangeOctaves,
      thereminState.quantize ? 1 : 0,
      width,
      height,
    ].join("|");
    if (!previewActive && !resized && drawSignature === thereminState.lastDrawSignature) return;
    if (
      previewActive &&
      !resized &&
      webcamTrackingState.previewDrawStride > 1 &&
      webcamTrackingState.frameCounter % webcamTrackingState.previewDrawStride !== 0
    ) {
      return;
    }
    thereminState.lastDrawSignature = drawSignature;
  
    drawThereminStaticLayer(ctx, width, height);
  
    // Mostrar preview de webcam como fondo si está activado
    if (previewActive) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      // Efecto espejo
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(webcamCanvas, 0, 0, width, height);
      ctx.restore();
    }
  
    // Indicador de modo de tracking
    ctx.fillStyle = "rgba(42, 247, 178, 0.8)";
    ctx.font = "12px Space Grotesk";
    ctx.fillText(`Modo: ${webcamTrackingState.mode}`, 10, 20);
    const detectado = `Detectado: ${webcamTrackingState.handDetected ? "Sí" : "No"}`;
    ctx.fillText(window.IdiomaRavero ? window.IdiomaRavero.t(detectado) : detectado, 10, 35);
  
    // Cursor/indicador de posición
    if (mouseX >= 0 && mouseY >= 0) {
      // Intensidad basada en detección
      const intensity = Math.min(1, detectionStrength / 500);
  
      // Glow exterior
      const glowGradient = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 80);
      glowGradient.addColorStop(0, `rgba(42, 247, 178, ${intensity * 0.6})`);
      glowGradient.addColorStop(1, "rgba(42, 247, 178, 0)");
      ctx.fillStyle = glowGradient;
      ctx.fillRect(mouseX - 80, mouseY - 80, 160, 160);
  
      // Círculo central
      const radius = 15 + intensity * 25;
      ctx.beginPath();
      ctx.arc(mouseX, mouseY, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(42, 247, 178, ${0.3 + intensity * 0.5})`;
      ctx.fill();
      ctx.strokeStyle = "#2af7b2";
      ctx.lineWidth = 3;
      ctx.stroke();
  
      // Líneas de referencia
      ctx.strokeStyle = "rgba(42, 247, 178, 0.5)";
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

  window.drawThereminCanvasWithWebcam = drawThereminCanvasWithWebcam;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawThereminCanvasWithWebcam cargado');
})();
