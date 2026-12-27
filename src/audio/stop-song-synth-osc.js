/**
 * AUTO-MIGRATED: stopSongSynthOscillator (Fase 3)
 */
(function() {
  'use strict';

  function stopSongSynthOscillator() {
    if (!songSynthOscillator || !audioCtx) {
      songSynthOscillator = null;
      songSynthGainNode = null;
      return;
    }
    const now = audioCtx.currentTime;
    if (songSynthGainNode) {
      songSynthGainNode.gain.cancelScheduledValues(now);
      songSynthGainNode.gain.setTargetAtTime(0, now, 0.05);
    }
    songSynthOscillator.stop(now + 0.1);
    songSynthOscillator = null;
    songSynthGainNode = null;
  }

  window.stopSongSynthOscillator = stopSongSynthOscillator;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopSongSynthOscillator cargado');
})();
