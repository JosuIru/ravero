// Utilidades matemáticas de audio/mezcla/automatización (puras). Migradas del monolito
// app.js (lote 24). Cada una consumida por algún módulo de src/.
(function () {
  "use strict";

  // Escribe muestras float [-1,1] como PCM 16-bit little-endian en un DataView (export WAV).
  function floatTo16BitPCM(view, offset, input) {
    for (let i = 0; i < input.length; i += 1, offset += 2) {
      const s = Math.max(-1, Math.min(1, input[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
  }

  // Entrelaza dos canales (L/R) en un solo Float32Array estéreo.
  function interleave(left, right) {
    const result = new Float32Array(left.length + right.length);
    let index = 0;
    let inputIndex = 0;
    while (index < result.length) {
      result[index++] = left[inputIndex];
      result[index++] = right[inputIndex];
      inputIndex += 1;
    }
    return result;
  }

  // PRNG lineal determinista a partir de una semilla mutable {value}; devuelve [-1,1).
  function nextDeterministicNoise(seedRef) {
    seedRef.value = (seedRef.value * 1664525 + 1013904223) >>> 0;
    return (seedRef.value / 0x100000000) * 2 - 1;
  }

  // ¿El solo (de set global o de algún canal) bloquea a esta pista?
  function soloBlocks(track, soloSet, channelState, channelsState) {
    const anyChannelSolo = Object.values(channelsState || {}).some((ch) => Boolean(ch?.solo));
    const channelSolo = Boolean(channelState?.solo);
    return (soloSet.size > 0 && !soloSet.has(track)) || (anyChannelSolo && !channelSolo);
  }

  // Normaliza un valor de automatización al rango del parámetro (buses de volumen hasta 1.5).
  function normalizeAutomationValue(paramKey, value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    if (paramKey === "busDrumsVol" || paramKey === "busMusicVol") return Math.max(0, Math.min(1.5, num));
    return Math.max(0, Math.min(1, num));
  }

  // Máximo del rango de un parámetro de automatización.
  function getAutomationParamMax(paramKey) {
    if (paramKey === "busDrumsVol" || paramKey === "busMusicVol") return 1.5;
    return 1;
  }

  window.floatTo16BitPCM = floatTo16BitPCM;
  window.interleave = interleave;
  window.nextDeterministicNoise = nextDeterministicNoise;
  window.soloBlocks = soloBlocks;
  window.normalizeAutomationValue = normalizeAutomationValue;
  window.getAutomationParamMax = getAutomationParamMax;
})();
