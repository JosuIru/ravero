/**
 * AUTO-MIGRATED: syncStateToHub (Fase 3)
 */
(function() {
  'use strict';

  function syncStateToHub() {
    if (typeof ArrangementHub === "undefined") return;
  
    // Sincronizar BPM
    if (state?.bpm) {
      ArrangementHub.setBpm(state.bpm);
    }
  
    // Sincronizar estado de tracks
    if (state?.channels) {
      Object.entries(state.channels).forEach(([trackId, channel]) => {
        ArrangementHub.setTrackMuted(trackId, channel.muted || false);
        ArrangementHub.setTrackSolo(trackId, channel.solo || false);
      });
    }
  
    // Sincronizar loop region
    if (arrangementState) {
      ArrangementHub.setLoop(
        Boolean(arrangementState.enabled && arrangementState.loopEnabled),
        arrangementState.loopStart || 0,
        arrangementState.loopEnd || 8
      );
    }
  }

  window.syncStateToHub = syncStateToHub;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncStateToHub cargado');
})();
