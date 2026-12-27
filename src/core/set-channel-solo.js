/**
 * AUTO-MIGRATED: setChannelSolo (Fase 3)
 */
(function() {
  'use strict';

  function setChannelSolo(trackName, solo) {
    const track = String(trackName || "").trim();
    if (!track) return;
    const nextSolo = Boolean(solo);
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    state.channels[track].solo = nextSolo;
    if (nextSolo) state.soloed.add(track);
    else state.soloed.delete(track);
    // Sistema unificado de audio (reemplaza MixerSubsystem)
    if (typeof applyTrackAudioSolo === "function") {
      applyTrackAudioSolo(track, nextSolo);
    }
    // MixerSubsystem removido
    if (typeof syncTrackMixUi === "function") syncTrackMixUi(track);
  }

  window.setChannelSolo = setChannelSolo;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setChannelSolo cargado');
})();
