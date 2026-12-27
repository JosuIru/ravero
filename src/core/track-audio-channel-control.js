// Control de mute/solo/volumen de los canales de audio por pista.
// Migrados del monolito app.js (lote 12). Deps globales: trackAudioChannels (Map),
// audioCtx y window.updateTrackAudioGain (src/core/update-track-audio-gain.js).
// Consumidos por src/core/{channel-mixer,set-channel-volume,set-channel-mute,set-channel-solo}.js.
(function () {
  "use strict";

  // Silencia/reactiva un canal y recalcula su ganancia efectiva.
  function applyTrackAudioMute(trackId, muted) {
    const channel = trackAudioChannels.get(trackId);
    if (!channel || !audioCtx) return;

    channel.muted = muted;
    updateTrackAudioGain(trackId);
  }

  // Activa/desactiva solo en un canal; al cambiar solo hay que recalcular TODOS los canales.
  function applyTrackAudioSolo(trackId, solo) {
    const channel = trackAudioChannels.get(trackId);
    if (!channel) return;

    channel.solo = solo;
    trackAudioChannels.forEach((ch, tid) => updateTrackAudioGain(tid));
  }

  // Fija el volumen (0..1, clampeado) de un canal y recalcula su ganancia efectiva.
  function applyTrackAudioVolume(trackId, volume) {
    const channel = trackAudioChannels.get(trackId);
    if (!channel || !audioCtx) return;

    channel.volume = Math.max(0, Math.min(1, volume));
    updateTrackAudioGain(trackId);
  }

  window.applyTrackAudioMute = applyTrackAudioMute;
  window.applyTrackAudioSolo = applyTrackAudioSolo;
  window.applyTrackAudioVolume = applyTrackAudioVolume;
})();
