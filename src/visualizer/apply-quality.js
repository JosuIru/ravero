/**
 * AUTO-MIGRATED: applyVisualizerQuality (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualizerQuality(quality) {
    visualizerState.quality = quality;
    if (!visualizerState.analyser) return;
    let targetFps, fftSize;
    if (quality === "low") {
      targetFps = IS_MOBILE_DEVICE ? 20 : 30;
      fftSize = IS_MOBILE_DEVICE ? 256 : 1024;
    } else if (quality === "medium") {
      targetFps = IS_MOBILE_DEVICE ? 30 : 45;
      fftSize = IS_MOBILE_DEVICE ? 512 : 2048;
    } else {
      targetFps = IS_MOBILE_DEVICE ? 45 : 60;
      fftSize = IS_MOBILE_DEVICE ? 1024 : 2048;
    }
    visualizerState.targetFps = targetFps;
    visualizerState.frameMs = 1000 / targetFps;
    visualizerState.analyser.fftSize = fftSize;
    // REALOCAR los buffers al nuevo binCount: cambiar fftSize con el loop corriendo dejaba
    // frequencyData/timeData con el tamaño VIEJO → getByteFrequencyData no redimensiona y
    // pintaba basura en las barras altas hasta reiniciar el loop. Ahora se realoca aquí.
    const bin = visualizerState.analyser.frequencyBinCount;
    visualizerState.timeData = new Uint8Array(bin);
    visualizerState.frequencyData = new Uint8Array(bin);
    visualizerState.bufferLength = bin;
  }

  window.applyVisualizerQuality = applyVisualizerQuality;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualizerQuality cargado');
})();
