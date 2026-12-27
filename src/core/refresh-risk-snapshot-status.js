/**
 * AUTO-MIGRATED: refreshRiskSnapshotStatus (Fase 3)
 */
(function() {
  'use strict';

  function refreshRiskSnapshotStatus() {
    if (!riskSnapshotStatusEl) riskSnapshotStatusEl = document.getElementById("riskSnapshotStatus");
    if (!riskSnapshotStatusEl) return;
    const status = riskRecoveryAutoSnapshotEnabled ? "on" : "off";
    if (!riskSnapshotRecent.length) {
      riskSnapshotStatusEl.textContent = `${tUi("riskSnapshots")}: 0 · auto ${tUi(status === "on" ? "autoOn" : "autoOff")}`;
      return;
    }
    const compact = riskSnapshotRecent
      .slice(0, RISK_SNAPSHOT_RECENT_LIMIT)
      .map((entry) => `${entry.reason}(${Math.round(entry.lagPeak)}ms) ${entry.time}`)
      .join(" · ");
    riskSnapshotStatusEl.textContent = `${tUi("riskSnapshots")}: ${riskSnapshotRecent.length} · auto ${tUi(status === "on" ? "autoOn" : "autoOff")} · ${compact}`;
  }

  window.refreshRiskSnapshotStatus = refreshRiskSnapshotStatus;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshRiskSnapshotStatus cargado');
})();
