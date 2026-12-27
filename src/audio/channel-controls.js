// Controles de canal: paneo, enrutado de sends, formato y invalidación de cachés de mezcla.
// Migrados del monolito app.js (lote 116). Deps globales (runtime): clamp, ensureChannelSendDefaults,
// syncTrackMixUi (con guarda typeof), TRACK_BUS_MAP, isDrumLikeInstrument, window.ChannelMixer
// (todas en src/); state, channels, audioCtx, y los Maps top-level trackSliderCache /
// channelElementCache (se quedan en app.js, accedidos vía el global lexical scope — igual que
// getTrackSliders, ya migrado a src/core/track-predicates.js).
(function () {
  "use strict";

  // Fija el paneo de un canal en estado + nodo de audio + UI.
  function setChannelPan(trackName, value) {
    const track = String(trackName || "").trim();
    if (!track) return;
    const nextPan = clamp(Number(value) || 0, -1, 1);
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    state.channels[track].pan = nextPan;
    if (channels?.[track]?.pan?.pan) {
      channels[track].pan.pan.value = nextPan;
    }
    if (typeof syncTrackMixUi === "function") syncTrackMixUi(track, { pan: nextPan });
  }

  // Bus de destino de una pista (delega en ChannelMixer; fallback por TRACK_BUS_MAP).
  function getTrackBus(track) {
    if (!window.ChannelMixer?.getTrackBus) {
      return TRACK_BUS_MAP[track] || (isDrumLikeInstrument(track, track) ? "drums" : "music");
    }
    return window.ChannelMixer.getTrackBus(track);
  }

  // Aplica el enrutado de sends pre/post (delay y reverb) con rampa suave (sin zipper).
  function applyChannelSendRouting(track) {
    const ch = channels[track];
    if (!ch) return;
    ensureChannelSendDefaults(track);
    const cfg = state.channelSends[track];
    const _sendRampNow = (typeof audioCtx !== "undefined" && audioCtx) ? audioCtx.currentTime : 0;
    ch.preDelaySend.gain.setTargetAtTime(cfg.delayPre ? cfg.delay : 0, _sendRampNow, 0.03);
    ch.postDelaySend.gain.setTargetAtTime(cfg.delayPre ? 0 : cfg.delay, _sendRampNow, 0.03);
    ch.preReverbSend.gain.setTargetAtTime(cfg.reverbPre ? cfg.reverb : 0, _sendRampNow, 0.03);
    ch.postReverbSend.gain.setTargetAtTime(cfg.reverbPre ? 0 : cfg.reverb, _sendRampNow, 0.03);
  }

  // Formato corto del paneo (C / L## / R##).
  function formatChannelPanShort(panValue) {
    const pan = clamp(Number(panValue) || 0, -1, 1);
    if (Math.abs(pan) < 0.05) return "C";
    const side = pan > 0 ? "R" : "L";
    return `${side}${Math.round(Math.abs(pan) * 100)}`;
  }

  // Invalida la caché de sliders de una pista (o toda si no se pasa id).
  function invalidateTrackSliderCache(trackId) {
    if (trackId) {
      trackSliderCache.delete(trackId);
    } else {
      trackSliderCache.clear();
    }
  }

  // Invalida la caché de elementos DOM de un canal (o toda).
  function invalidateChannelCache(track) {
    if (track) {
      channelElementCache.delete(track);
    } else {
      channelElementCache.clear();
    }
  }

  window.setChannelPan = setChannelPan;
  window.getTrackBus = getTrackBus;
  window.applyChannelSendRouting = applyChannelSendRouting;
  window.formatChannelPanShort = formatChannelPanShort;
  window.invalidateTrackSliderCache = invalidateTrackSliderCache;
  window.invalidateChannelCache = invalidateChannelCache;
})();
