/**
 * Mensajería del Live Sync (espejo entre ventanas vía BroadcastChannel).
 * Migrado del monolito app.js (lote 63).
 *
 * Dependencias globales (permanecen en app.js como let/const top-level, accesibles
 * por el entorno léxico global compartido; los `let` de estado se reasignan desde
 * aquí — la escritura cruzada al binding global funciona en runtime):
 *   - liveSyncChannel, liveSyncClientId, liveSyncMirroringEnabled,
 *     applyingProjectSnapshot, applyingLiveSyncRemote, liveSyncSnapshotTimerId,
 *     liveSyncLastSnapshotAt, LIVE_SYNC_SNAPSHOT_MIN_INTERVAL_MS.
 *   - helpers ya en src/: getProjectSnapshot, attachLiveSyncDomMirroring.
 *   - TimerRegistry (global).
 */
(function () {
  "use strict";

  function postLiveSyncMessage(type, payload = {}) {
    if (!liveSyncChannel) return;
    try {
      liveSyncChannel.postMessage({
        source: liveSyncClientId,
        type,
        at: Date.now(),
        payload,
      });
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'live-sync-messaging.js · postLiveSyncMessage');
      // Ignore channel post errors
    }
  }

  function scheduleLiveSyncSnapshot() {
    if (!liveSyncChannel || !liveSyncMirroringEnabled || applyingProjectSnapshot || applyingLiveSyncRemote) return;
    if (liveSyncSnapshotTimerId) TimerRegistry.clear(liveSyncSnapshotTimerId);
    const now = Date.now();
    const elapsed = now - liveSyncLastSnapshotAt;
    const throttleDelay = elapsed >= LIVE_SYNC_SNAPSHOT_MIN_INTERVAL_MS
      ? 120
      : Math.max(120, LIVE_SYNC_SNAPSHOT_MIN_INTERVAL_MS - elapsed);
    liveSyncSnapshotTimerId = TimerRegistry.setTimeout(() => {
      liveSyncSnapshotTimerId = null;
      liveSyncLastSnapshotAt = Date.now();
      postLiveSyncMessage("snapshot", { snapshot: getProjectSnapshot() });
    }, throttleDelay, "livesync");
  }

  function enableLiveSyncMirroring() {
    if (liveSyncMirroringEnabled) return;
    liveSyncMirroringEnabled = true;
    attachLiveSyncDomMirroring();
    scheduleLiveSyncSnapshot();
  }

  window.postLiveSyncMessage = postLiveSyncMessage;
  window.scheduleLiveSyncSnapshot = scheduleLiveSyncSnapshot;
  window.enableLiveSyncMirroring = enableLiveSyncMirroring;
})();
