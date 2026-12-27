// Utilidades de procesamiento/importación de samples, migradas del monolito app.js
// (lote 102). mapWithConcurrency es genérica (la usa el import multisample);
// parseMidiRangeFromSampleFilename deriva el rango MIDI del nombre de archivo;
// trimDecodedSampleBuffer recorta buffers demasiado largos. Deps globales:
// extractMidiNotesFromFilename y audioCtx (en window).
(function () {
  "use strict";

  // Tope de duración de un sample real (segundos); buffers más largos se recortan.
  const MAX_REAL_SAMPLE_SECONDS = 8;

  // Procesa items con un worker async respetando un límite de concurrencia, preservando
  // el orden de los resultados. Genérica (no específica de audio).
  async function mapWithConcurrency(items, worker, concurrency = 3) {
    const list = Array.from(items || []);
    if (!list.length) return [];
    const limit = Math.max(1, Math.min(list.length, Number(concurrency) || 1));
    const results = new Array(list.length);
    let nextIndex = 0;
    const runners = Array.from({ length: limit }, async () => {
      while (true) {
        const idx = nextIndex;
        nextIndex += 1;
        if (idx >= list.length) return;
        results[idx] = await worker(list[idx], idx);
      }
    });
    await Promise.all(runners);
    return results;
  }

  // Extrae un rango MIDI {min,max,root} del nombre del archivo (null si no hay 2+ notas).
  function parseMidiRangeFromSampleFilename(name) {
    const notes = extractMidiNotesFromFilename(name);
    if (notes.length < 2) return null;
    const min = Math.max(0, Math.min(...notes));
    const max = Math.min(127, Math.max(...notes));
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;
    return {
      min,
      max,
      root: Math.round((min + max) / 2),
    };
  }

  // Recorta un AudioBuffer a MAX_REAL_SAMPLE_SECONDS si lo excede (devuelve el original
  // si no hace falta o si falla la copia).
  function trimDecodedSampleBuffer(buffer) {
    if (!buffer || !Number.isFinite(buffer.duration) || buffer.duration <= MAX_REAL_SAMPLE_SECONDS) {
      return buffer;
    }
    try {
      const frameCount = Math.min(buffer.length, Math.ceil(MAX_REAL_SAMPLE_SECONDS * buffer.sampleRate));
      const trimmedBuffer = audioCtx.createBuffer(buffer.numberOfChannels, frameCount, buffer.sampleRate);
      for (let channelIndex = 0; channelIndex < buffer.numberOfChannels; channelIndex += 1) {
        trimmedBuffer.getChannelData(channelIndex).set(buffer.getChannelData(channelIndex).subarray(0, frameCount));
      }
      return trimmedBuffer;
    } catch (e) {
      return buffer;
    }
  }

  window.mapWithConcurrency = mapWithConcurrency;
  window.parseMidiRangeFromSampleFilename = parseMidiRangeFromSampleFilename;
  window.trimDecodedSampleBuffer = trimDecodedSampleBuffer;
})();
