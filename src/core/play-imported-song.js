/**
 * AUTO-MIGRATED: playImportedSong (Fase 3)
 */
(function() {
  'use strict';

  function playImportedSong() {
    if (!importedSongBuffer) {
      updateSongImportStatus(tUi("songNoFile"), true);
      return;
    }
    stopImportedSong();
    if (!audioCtx) createAudioGraph();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const source = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    const { start, length } = getSongSegmentTimes();
    if (length <= 0) {
      updateSongImportStatus("Segmento inválido (asegura que Inicio < Fin).", true);
      return;
    }
    source.buffer = importedSongBuffer;
    buildImportedSongFilterChain(source, gain);
    gain.connect(masterBus || audioCtx.destination);
    source.playbackRate.value = songPlaybackRate;
    source.loop = Boolean(importedSongLoop);
    if (source.loop) {
      source.loopStart = start;
      source.loopEnd = start + length;
    }
    const fadeSecs = clamp(songFadeAmount, 0, 0.5) * Math.min(length, 1);
    const fadeTime = Math.min(fadeSecs, length * 0.5);
    const now = audioCtx.currentTime;
    const targetVolume = clamp(importedSongVolume, 0, 1);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    if (fadeTime > 0) {
      gain.gain.linearRampToValueAtTime(targetVolume, now + fadeTime);
    } else {
      gain.gain.setValueAtTime(targetVolume, now);
    }
    if (!source.loop && fadeTime > 0) {
      gain.gain.setValueAtTime(targetVolume, now + length - fadeTime);
      gain.gain.linearRampToValueAtTime(0, now + length);
    }
    source.onended = () => {
      songImportPlaying = false;
      const playBtn = document.getElementById("songPlayBtn");
      if (playBtn) playBtn.textContent = tUi("songPlay");
      updateSongImportStatus(`Canción: ${importedSongName || tUi("songImported")} ${tUi("songReady")}.`);
    };
    if (source.loop) source.start(0, start);
    else source.start(0, start, length);
    importedSongSource = source;
    importedSongGain = gain;
    songImportPlaying = true;
    const playBtn = document.getElementById("songPlayBtn");
    if (playBtn) playBtn.textContent = tUi("songStop");
    updateSongImportStatus(`${tUi("songPlaying")} ${importedSongName || "la canción"}...`);
  }

  window.playImportedSong = playImportedSong;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] playImportedSong cargado');
})();
