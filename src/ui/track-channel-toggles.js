// Toggles de mute/solo/cue/lock por pista, migrados del monolito app.js (lote 99).
// Actualizan los Set/objeto de state (muted, soloed, cueTracks, lockedTracks, channels)
// y delegan el recableado y el refresco de UI en helpers ya globales (setChannelMute,
// setChannelSolo, updateBusRouting, updateCueRouting, updateChannelButtonState,
// syncTrackMixUi). Los invocan varios módulos de src/ via window.*.
(function () {
  "use strict";

  // Alterna el mute de una pista: actualiza state + canal y recablea/refresca.
  function toggleMuteTrack(track) {
    const nextMuted = !state.muted.has(track);
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    state.channels[track].muted = nextMuted;
    if (nextMuted) state.muted.add(track);
    else state.muted.delete(track);
    if (typeof setChannelMute === "function") setChannelMute(track, nextMuted);
    if (typeof updateBusRouting === "function") updateBusRouting();
    updateChannelButtonState(track);
    if (typeof syncTrackMixUi === "function") syncTrackMixUi(track);
  }

  // Alterna el solo de una pista: actualiza state + canal y recablea/refresca.
  function toggleSoloTrack(track) {
    const nextSolo = !state.soloed.has(track);
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    state.channels[track].solo = nextSolo;
    if (nextSolo) state.soloed.add(track);
    else state.soloed.delete(track);
    if (typeof setChannelSolo === "function") setChannelSolo(track, nextSolo);
    if (typeof updateBusRouting === "function") updateBusRouting();
    updateChannelButtonState(track);
    if (typeof syncTrackMixUi === "function") syncTrackMixUi(track);
  }

  // Alterna el cue (pre-escucha) de una pista y reenruta el cue.
  function toggleCueTrack(track) {
    if (state.cueTracks.has(track)) state.cueTracks.delete(track);
    else state.cueTracks.add(track);
    updateCueRouting();
    updateChannelButtonState(track);
  }

  // Alterna el bloqueo de una pista (la protege de cambios automáticos).
  function toggleLockTrack(track) {
    if (state.lockedTracks.has(track)) state.lockedTracks.delete(track);
    else state.lockedTracks.add(track);
    updateChannelButtonState(track);
  }

  window.toggleMuteTrack = toggleMuteTrack;
  window.toggleSoloTrack = toggleSoloTrack;
  window.toggleCueTrack = toggleCueTrack;
  window.toggleLockTrack = toggleLockTrack;
})();
