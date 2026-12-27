/**
 * AUTO-MIGRATED: setChannelMute (Fase 3)
 */
(function() {
  'use strict';

  function setChannelMute(trackName, muted) {
    const track = String(trackName || "").trim();
    if (!track) return;
    const nextMuted = Boolean(muted);
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    state.channels[track].muted = nextMuted;
    if (nextMuted) state.muted.add(track);
    else state.muted.delete(track);
    // Sistema unificado de audio (reemplaza MixerSubsystem)
    if (typeof applyTrackAudioMute === "function") {
      applyTrackAudioMute(track, nextMuted);
    }
    // MixerSubsystem removido
    if (typeof syncTrackMixUi === "function") syncTrackMixUi(track);
  }

  window.setChannelMute = setChannelMute;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setChannelMute cargado');
})();
