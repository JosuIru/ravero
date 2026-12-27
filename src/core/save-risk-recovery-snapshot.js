/**
 * AUTO-MIGRATED: saveRiskRecoverySnapshot (Fase 3)
 */
(function() {
  'use strict';

  function saveRiskRecoverySnapshot(reason, lagPeak = 0, audioHealth = "ok") {
    if (!riskRecoveryAutoSnapshotEnabled) return false;
    const now = Date.now();
    const severe = audioHealth === "clip" || reason === "clip" || lagPeak > (IS_MOBILE_DEVICE ? 115 : 85);
    const cooldownMs = severe ? (IS_MOBILE_DEVICE ? 55000 : 45000) : (IS_MOBILE_DEVICE ? 150000 : 120000);
    if (now - lastRiskRecoverySnapshotAt < cooldownMs) return false;
    const snapshot = getProjectSnapshot();
    const hash = hashProjectSnapshot(snapshot);
    const label = `Riesgo ${reason} · lag ${Math.round(lagPeak)}ms · ${audioHealth}`;
    pushAutosaveHistoryEntry(snapshot, hash, true, label, false);
    riskSnapshotRecent.unshift({
      at: now,
      reason,
      lagPeak: Number(lagPeak) || 0,
      audioHealth,
      time: new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
    if (riskSnapshotRecent.length > RISK_SNAPSHOT_RECENT_LIMIT) {
      riskSnapshotRecent = riskSnapshotRecent.slice(0, RISK_SNAPSHOT_RECENT_LIMIT);
    }
    lastRiskRecoverySnapshotAt = now;
    updateRecoveryStatus(`auto snapshot riesgo guardado (${reason})`);
    refreshRiskSnapshotStatus();
    return true;
  }

  window.saveRiskRecoverySnapshot = saveRiskRecoverySnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] saveRiskRecoverySnapshot cargado');
})();
