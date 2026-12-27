/**
 * AUTO-MIGRATED: makeKickSaturationCurve (Fase 3)
 */
(function() {
  'use strict';

  function makeKickSaturationCurve() {
    if (window.DrumSynthEngine?.makeKickSaturationCurve) {
      return window.DrumSynthEngine.makeKickSaturationCurve();
    }
    // Fallback si el módulo no está cargado
    if (cachedKickSaturationCurve) return cachedKickSaturationCurve;
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.tanh(x * 1.2) * 0.95;
    }
    cachedKickSaturationCurve = curve;
    return curve;
  }

  window.makeKickSaturationCurve = makeKickSaturationCurve;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] makeKickSaturationCurve cargado');
})();
