/**
 * AUTO-MIGRATED: stopImportedSong (Fase 3)
 */
(function() {
  'use strict';

  function stopImportedSong() {
    clearImportedSongFilters();
    if (importedSongSource) {
      try {
        importedSongSource.stop();
      } catch {
        // ignore stop errors
      }
      importedSongSource.disconnect();
      importedSongSource = null;
    }
    if (importedSongGain) {
      importedSongGain.disconnect();
      importedSongGain = null;
    }
    if (songImportPlaying) {
      songImportPlaying = false;
    }
    const playBtn = document.getElementById("songPlayBtn");
    if (playBtn) playBtn.textContent = tUi("songPlay");
  }

  window.stopImportedSong = stopImportedSong;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopImportedSong cargado');
})();
