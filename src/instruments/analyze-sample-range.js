/**
 * AUTO-MIGRATED: analyzeSamplePlayableRange (Fase 3)
 */
(function() {
  'use strict';

  function analyzeSamplePlayableRange(buffer) {
    const duration = Math.max(0.02, Number(buffer?.duration) || 0.02);
    if (!buffer || !Number.isFinite(buffer.sampleRate) || buffer.sampleRate <= 0) {
      return { playStartSec: 0, playEndSec: duration };
    }
    const data = buffer.getChannelData(0);
    if (!data || data.length < 2048) {
      return { playStartSec: 0, playEndSec: duration };
    }
    const windowSize = 2048;
    const windows = Math.max(1, Math.floor(data.length / windowSize));
    let peak = 0;
    const energies = new Array(windows);
    for (let w = 0; w < windows; w += 1) {
      const from = w * windowSize;
      const to = Math.min(data.length, from + windowSize);
      let sum = 0;
      for (let i = from; i < to; i += 1) sum += Math.abs(data[i]);
      const e = sum / Math.max(1, to - from);
      energies[w] = e;
      if (e > peak) peak = e;
    }
    if (peak <= 1e-6) return { playStartSec: 0, playEndSec: duration };
    // FIX BUG 6: Reducir threshold para capturar release completo de instrumentos de sustain
    // Antes: 8% del pico cortaba el decay de cuerdas, cello, violín antes de tiempo
    // Ahora: 2.5% captura la cola del release sin cortar
    const threshold = Math.max(0.0002, peak * 0.025);
    let first = -1;
    let last = -1;
    for (let i = 0; i < energies.length; i += 1) {
      if (energies[i] >= threshold) {
        first = i;
        break;
      }
    }
    for (let i = energies.length - 1; i >= 0; i -= 1) {
      if (energies[i] >= threshold) {
        last = i;
        break;
      }
    }
    if (first < 0 || last < 0 || last <= first) {
      return { playStartSec: 0, playEndSec: duration };
    }
    const pad = 2;
    const firstPad = Math.max(0, first - pad);
    const lastPad = Math.min(energies.length - 1, last + pad);
    const playStartSec = clamp((firstPad * windowSize) / buffer.sampleRate, 0, Math.max(0, duration - 0.03));
    const playEndSec = clamp(((lastPad + 1) * windowSize) / buffer.sampleRate, playStartSec + 0.03, duration);
    if (playEndSec - playStartSec < 0.05) return { playStartSec: 0, playEndSec: duration };
    return { playStartSec, playEndSec };
  }

  window.analyzeSamplePlayableRange = analyzeSamplePlayableRange;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] analyzeSamplePlayableRange cargado');
})();
