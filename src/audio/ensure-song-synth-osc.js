/**
 * AUTO-MIGRATED: ensureSongSynthOscillator (Fase 3)
 */
(function() {
  'use strict';

  function ensureSongSynthOscillator() {
    if (!songSynthEnabled) return;
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (songSynthOscillator) {
      songSynthOscillator.type = songSynthType;
      songSynthOscillator.detune.value = songSynthDetune;
      songSynthOscillator.frequency.setValueAtTime(songSynthRoot, audioCtx.currentTime);
      return;
    }
    songSynthGainNode = audioCtx.createGain();
    songSynthGainNode.gain.value = 0;
    songSynthOscillator = audioCtx.createOscillator();
    songSynthOscillator.type = songSynthType;
    songSynthOscillator.detune.value = songSynthDetune;
    songSynthOscillator.frequency.value = songSynthRoot;
    songSynthOscillator.connect(songSynthGainNode);
    songSynthGainNode.connect(masterBus || audioCtx.destination);
    songSynthOscillator.start();
    const now = audioCtx.currentTime;
    songSynthGainNode.gain.setValueAtTime(0, now);
    songSynthGainNode.gain.linearRampToValueAtTime(songSynthLevel, now + 0.2);
  }

  window.ensureSongSynthOscillator = ensureSongSynthOscillator;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureSongSynthOscillator cargado');
})();
