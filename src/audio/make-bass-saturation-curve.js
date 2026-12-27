/**
 * AUTO-MIGRATED: makeBassSaturationCurve (Fase 3)
 */
(function() {
  'use strict';

  function makeBassSaturationCurve(drive = 1.1) {
    if (window.DrumSynthEngine?.makeBassSaturationCurve) {
      return window.DrumSynthEngine.makeBassSaturationCurve(drive);
    }
    // Fallback si el módulo no está cargado
    const safeDrive = clamp(Number(drive) || 1.1, 0.2, 1.6); // suelo 0.2 (no 0.6): ver nota en drum-synth-engine.js
    const cacheKey = Math.round(safeDrive * 10) / 10;
    if (cachedBassSaturationCurves.has(cacheKey)) {
      return cachedBassSaturationCurves.get(cacheKey);
    }
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.tanh(x * safeDrive + x * x * 0.15) * 0.92;
    }
    if (cachedBassSaturationCurves.size > 20) {
      cachedBassSaturationCurves.clear();
    }
    cachedBassSaturationCurves.set(cacheKey, curve);
    return curve;
  }

  window.makeBassSaturationCurve = makeBassSaturationCurve;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] makeBassSaturationCurve cargado');
})();
