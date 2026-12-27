/**
 * AUTO-MIGRATED: makeMasterSoftClipCurve (Fase 3)
 */
(function() {
  'use strict';

  function makeMasterSoftClipCurve(amount = 0.18) {
    const drive = clamp(Number(amount) || 0, 0, 1);
    const kneeStart = 0.78 - drive * 0.32;
    const shape = 1.6 + drive * 3.8;
    const samples = 1024;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      if (Math.abs(x) < kneeStart) {
        curve[i] = x;
      } else {
        const sign = x > 0 ? 1 : -1;
        const absX = Math.abs(x);
        curve[i] = sign * (kneeStart + (1 - kneeStart) * Math.tanh((absX - kneeStart) * shape));
      }
    }
    return curve;
  }

  window.makeMasterSoftClipCurve = makeMasterSoftClipCurve;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] makeMasterSoftClipCurve cargado');
})();
