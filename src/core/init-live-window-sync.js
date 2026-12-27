/**
 * AUTO-MIGRATED: initLiveWindowSync (Fase 3)
 */
(function() {
  'use strict';

  function initLiveWindowSync() {
    if (typeof BroadcastChannel === "undefined") return;
    if (liveSyncChannel) return;
    liveSyncChannel = new BroadcastChannel(LIVE_SYNC_CHANNEL_NAME);
    liveSyncChannel.onmessage = (event) => {
      const data = event?.data;
      if (!data || data.source === liveSyncClientId) return;
      const type = data.type;
      const payload = data.payload || {};
      if (type === "transport-start") {
        if (!shouldAutoFollowLiveSyncTransport()) {
          console.info(`[Live Sync] Ignorado transport-start remoto en esta ventana (source: ${payload.source || "unknown"})`);
          return;
        }
        enableLiveSyncMirroring();
        if (!state.playing) start({ sync: false, source: `live-sync:${payload.source || "remote"}` });
        return;
      }
      if (type === "transport-stop") {
        if (!shouldAutoFollowLiveSyncTransport()) {
          console.info(`[Live Sync] Ignorado transport-stop remoto en esta ventana (source: ${payload.source || "unknown"})`);
          return;
        }
        enableLiveSyncMirroring();
        if (state.playing) stop({ sync: false, source: `live-sync:${payload.source || "remote"}` });
        return;
      }
      if (type === "snapshot" && payload.snapshot) {
        enableLiveSyncMirroring();
        applyingLiveSyncRemote = true;
        try {
          applyProjectSnapshot(payload.snapshot, { skipHistory: true });
        } finally {
          applyingLiveSyncRemote = false;
        }
        return;
      }
      if (type === "hello") {
        enableLiveSyncMirroring();
        scheduleLiveSyncSnapshot();
      }
    };
    postLiveSyncMessage("hello", { popout: isPanelPopoutWindow() ? 1 : 0 });
  }

  window.initLiveWindowSync = initLiveWindowSync;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initLiveWindowSync cargado');
})();
