/**
 * Wrappers finos sobre RecoveryManager (src/core/recovery-manager.js) que el resto del
 * código llama como globals. Migrado del monolito app.js (lote 60). Cada función delega
 * en RecoveryManager si está disponible; única dependencia: window.RecoveryManager.
 */
(function () {
  "use strict";

  function updateRecoveryStatus(message, isError = false) {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.updateStatus(message, isError);
  }

  function sanitizeRecoveryLabel(value) {
    return typeof RecoveryManager !== "undefined" ? RecoveryManager.sanitizeLabel(value) : "";
  }

  function getSelectedRecoveryEntry() {
    return typeof RecoveryManager !== "undefined" ? RecoveryManager.getSelectedEntry() : null;
  }

  function refreshRecoveryUi() {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.refreshUi();
  }

  function pushAutosaveHistoryEntry(snapshot, hash, force = false, label = "", pinned = false) {
    if (typeof RecoveryManager !== "undefined") {
      RecoveryManager.pushEntry(snapshot, hash, force, label, pinned);
    }
  }

  function saveManualRecoverySnapshot() {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.saveManual();
  }

  function renameRecoverySnapshotById(id, label) {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.rename(id, label);
  }

  function deleteRecoverySnapshotById(id) {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.remove(id);
  }

  function toggleRecoveryPinById(id) {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.togglePin(id);
  }

  function restoreRecoverySnapshotById(id) {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.restore(id);
  }

  function getRecoveryPassword() {
    return typeof RecoveryManager !== "undefined" ? RecoveryManager.getPassword() : "";
  }

  // Entradas del historial de autosave (lote 64).
  function loadAutosaveHistoryEntries() {
    return typeof RecoveryManager !== "undefined" ? RecoveryManager.loadEntries() : [];
  }

  function saveAutosaveHistoryEntries(entries) {
    if (typeof RecoveryManager !== "undefined") RecoveryManager.saveEntries(entries);
  }

  window.updateRecoveryStatus = updateRecoveryStatus;
  window.sanitizeRecoveryLabel = sanitizeRecoveryLabel;
  window.getSelectedRecoveryEntry = getSelectedRecoveryEntry;
  window.refreshRecoveryUi = refreshRecoveryUi;
  window.pushAutosaveHistoryEntry = pushAutosaveHistoryEntry;
  window.saveManualRecoverySnapshot = saveManualRecoverySnapshot;
  window.renameRecoverySnapshotById = renameRecoverySnapshotById;
  window.deleteRecoverySnapshotById = deleteRecoverySnapshotById;
  window.toggleRecoveryPinById = toggleRecoveryPinById;
  window.restoreRecoverySnapshotById = restoreRecoverySnapshotById;
  window.getRecoveryPassword = getRecoveryPassword;
  window.loadAutosaveHistoryEntries = loadAutosaveHistoryEntries;
  window.saveAutosaveHistoryEntries = saveAutosaveHistoryEntries;
})();
