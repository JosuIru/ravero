/**
 * AUTO-MIGRATED: updateCueRouting (Fase 3)
 */
(function() {
  'use strict';

  function updateCueRouting() {
    const hasCue = state.cueTracks.size > 0;
    if (cueGain) cueGain.gain.value = hasCue ? Math.max(0, Math.min(1.2, state.cueVolume)) : 0;
    if (masterToLGain && masterToRGain && cueToLGain && cueToRGain) {
      if (state.cueOutputMode === "split") {
        masterToLGain.gain.value = 1;
        masterToRGain.gain.value = 0;
        cueToLGain.gain.value = 0;
        cueToRGain.gain.value = hasCue ? 1 : 0;
      } else {
        masterToLGain.gain.value = 1;
        masterToRGain.gain.value = 1;
        cueToLGain.gain.value = hasCue ? 0.5 : 0;
        cueToRGain.gain.value = hasCue ? 0.5 : 0;
      }
    }
    TRACKS.forEach((track) => {
      const send = channels[track]?.cueSendGain;
      if (send) send.gain.value = state.cueTracks.has(track) ? 1 : 0;
    });
  }

  window.updateCueRouting = updateCueRouting;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateCueRouting cargado');
})();
