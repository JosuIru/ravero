/**
 * AUTO-MIGRATED: ensureChannelSendDefaults (Fase 3)
 */
(function() {
  'use strict';

  function ensureChannelSendDefaults(track) {
    if (!state.channelSends[track]) {
      state.channelSends[track] = {
        delay: 0,
        reverb: 0,
        delayPre: false,
        reverbPre: false,
      };
      return;
    }
    const cfg = state.channelSends[track];
    cfg.delay = Number.isFinite(cfg.delay) ? Math.max(0, Math.min(1, cfg.delay)) : 0;
    cfg.reverb = Number.isFinite(cfg.reverb) ? Math.max(0, Math.min(1, cfg.reverb)) : 0;
    cfg.delayPre = Boolean(cfg.delayPre);
    cfg.reverbPre = Boolean(cfg.reverbPre);
  }

  window.ensureChannelSendDefaults = ensureChannelSendDefaults;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureChannelSendDefaults cargado');
})();
