/**
 * AUTO-MIGRATED: captureSongSnippetAsSample (Fase 3)
 */
(function() {
  'use strict';

  function captureSongSnippetAsSample() {
    if (!importedSongBuffer) {
      updateSongImportStatus("Canción: sin archivo para capturar.", true);
      return;
    }
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
    }
    const { start, length } = getSongSegmentTimes();
    if (length <= 0) {
      updateSongImportStatus("Segmento inválido para guardar.", true);
      return;
    }
    const sampleRate = importedSongBuffer.sampleRate || (audioCtx?.sampleRate || 44100);
    const frameCount = Math.max(1, Math.floor(length * sampleRate));
    const startFrame = Math.max(0, Math.min(importedSongBuffer.length - 1, Math.floor(start * sampleRate)));
    const channels = importedSongBuffer.numberOfChannels || 1;
    const snippet = audioCtx.createBuffer(channels, frameCount, sampleRate);
    for (let channel = 0; channel < channels; channel += 1) {
      const channelData = importedSongBuffer.getChannelData(channel);
      const outData = snippet.getChannelData(channel);
      for (let i = 0; i < frameCount; i += 1) {
        const idx = Math.min(channelData.length - 1, startFrame + i);
        outData[i] = channelData[idx];
      }
    }
    const snippetName = `${importedSongName || "Canción"} snippet`;
    setInstrumentSampleBuffer(snippet, snippetName);
    state.instrumentPreset = "mic-sample";
    const select = document.getElementById("instrumentSelect");
    if (select) select.value = "mic-sample";
    updateSongImportStatus(`Snippet guardado en sampler de micro (${formatSongSeconds(length)}s).`);
  }

  window.captureSongSnippetAsSample = captureSongSnippetAsSample;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] captureSongSnippetAsSample cargado');
})();
