/**
 * AUTO-MIGRATED: startVisualizerLoop (Fase 3)
 */
(function() {
  'use strict';

  function startVisualizerLoop() {
    if (!shouldRunVisualizerNow()) return;
    if (visualizerState.running) return;
    const canvas = document.getElementById("visualizerCanvas");
    if (!canvas) return;
    bindVisualizerResizeTracking(canvas);
    visualizerState.needsResize = true;
    if (visualizerState.needsResize) {
      resizeCanvasToDisplaySize(canvas);
      visualizerState.needsResize = false;
    }
    const ctx = canvas.getContext("2d");
    const analyser = visualizerState.analyser;
    if (!analyser) return;
    visualizerState.running = true;
  
    const bufferLength = analyser.frequencyBinCount;
    // Reutilizar buffers pre-alocados si existen y tienen el tamaño correcto
    if (!visualizerState.timeData || visualizerState.bufferLength !== bufferLength) {
      visualizerState.timeData = new Uint8Array(bufferLength);
      visualizerState.frequencyData = new Uint8Array(bufferLength);
      visualizerState.bufferLength = bufferLength;
    }
    const timeData = visualizerState.timeData;
    const frequencyData = visualizerState.frequencyData;
  
    function draw() {
      const canvasHidden = canvas.offsetParent === null;
      if (canvasHidden || !shouldRunVisualizerNow()) {
        stopVisualizerLoop();
        return;
      }
      const now = performance.now();
      const restanteMs = visualizerState.lastFrameAt
        ? visualizerState.frameMs - (now - visualizerState.lastFrameAt) : 0;
      if (restanteMs > 8) {
        // Dormir el resto del presupuesto con setTimeout: re-pedir rAF "para nada" mantenía
        // el main thread despierto a 60Hz aunque frameMs fuera alto (low-end/idle).
        visualizerState.sleepTimerId = setTimeout(() => {
          visualizerState.sleepTimerId = null;
          visualizerState.animationId = requestAnimationFrame(draw);
        }, restanteMs);
        return;
      }
      visualizerState.lastFrameAt = now;
      if (visualizerState.needsResize) {
        resizeCanvasToDisplaySize(canvas);
        visualizerState.needsResize = false;
      }
  
      const width = canvas.width;
      const height = canvas.height;
  
      analyser.getByteTimeDomainData(timeData);
      analyser.getByteFrequencyData(frequencyData);
  
      let energy = 0;
      const energyBands = Math.min(64, frequencyData.length);
      for (let i = 0; i < energyBands; i += 1) {
        energy += frequencyData[i];
      }
      energy = energyBands ? energy / (energyBands * 255) : 0;
  
      const color = visualizerState.color;
      const rgbColor = hexToRgb(color);
      const fadeAlpha = 1 - visualizerState.trails * 0.9;
  
      if (fadeAlpha >= 0.95) {
        ctx.clearRect(0, 0, width, height);
      } else {
        ctx.fillStyle = `rgba(4, 11, 18, ${Math.max(0.08, fadeAlpha)})`;
        ctx.fillRect(0, 0, width, height);
      }
  
      drawVisualizerBackdrop(ctx, width, height, rgbColor, energy);
      drawVisualizerMedia(ctx, width, height, energy);
  
      switch (visualizerState.mode) {
        case "waveform":
          drawWaveform(ctx, timeData, width, height, rgbColor);
          break;
        case "spectrum":
          drawSpectrum(ctx, frequencyData, width, height, rgbColor);
          break;
        case "bars":
          drawBars(ctx, frequencyData, width, height, rgbColor);
          break;
        case "circle":
          drawCircular(ctx, frequencyData, width, height, rgbColor);
          break;
      }
  
      drawVisualizerParticles(ctx, width, height, rgbColor, frequencyData, energy);
      applyVisualizerPostFx(ctx, canvas, width, height, energy);
      visualizerState.animationId = requestAnimationFrame(draw);
    }
  
    visualizerState.animationId = requestAnimationFrame(draw);
  }

  window.startVisualizerLoop = startVisualizerLoop;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startVisualizerLoop cargado');
})();
