// Toggles de runtime del workspace, migrados del monolito (lote 85). Mismo patrón:
// set(enabled, {save}) escribe un let global, refresca su UI y persiste el estado del
// workspace. Escriben lets globales declarados en app.js (riskRecoveryAutoSnapshotEnabled,
// longSessionModeEnabled, longSessionCycleCount, lastLongSessionMaintenanceAt,
// longSessionStatusEl, mobileTransportOnlyMode); la escritura cruzada funciona por el
// entorno léxico global compartido. Deps en src/: refreshRiskSnapshotStatus,
// refreshWorkspaceButtons, saveWorkspaceUiState, tUi (refreshMobileTransportModeUi sigue en app.js).
(function () {
  "use strict";

  // Activa/desactiva el autosnapshot de recuperación de riesgo.
  function setRiskRecoveryAutoSnapshotEnabled(enabled, options = {}) {
    const { save = true } = options;
    riskRecoveryAutoSnapshotEnabled = Boolean(enabled);
    refreshRiskSnapshotStatus();
    refreshWorkspaceButtons();
    if (save) saveWorkspaceUiState();
  }

  // Activa/desactiva el modo de sesión larga (mantenimiento periódico). Al apagar
  // reinicia el contador de ciclos; al encender sella la marca de mantenimiento.
  function setLongSessionModeEnabled(enabled, options = {}) {
    const { save = true } = options;
    longSessionModeEnabled = Boolean(enabled);
    if (!longSessionModeEnabled) {
      longSessionCycleCount = 0;
      if (longSessionStatusEl) longSessionStatusEl.textContent = `${tUi("longSessionLabel")}: ${tUi("longSessionOffShort")}`;
    } else {
      lastLongSessionMaintenanceAt = Date.now();
      if (longSessionStatusEl) longSessionStatusEl.textContent = `${tUi("longSessionLabel")}: ${tUi("longSessionActive")}`;
    }
    refreshWorkspaceButtons();
    if (save) saveWorkspaceUiState();
  }

  // Activa/desactiva el modo "solo transporte" para móvil.
  function setMobileTransportOnlyMode(enabled, options = {}) {
    const { save = true } = options;
    mobileTransportOnlyMode = Boolean(enabled);
    refreshMobileTransportModeUi();
    if (save) saveWorkspaceUiState();
  }

  // Refleja el modo "solo transporte" móvil en body + su botón. [lote 125]
  function refreshMobileTransportModeUi() {
    document.body.classList.toggle("mobile-transport-only", Boolean(mobileTransportOnlyMode) && window.innerWidth <= 900);
    const btn = document.getElementById("mobileToolTransportMode");
    if (!btn) return;
    const enabled = Boolean(mobileTransportOnlyMode);
    btn.classList.toggle("active", enabled);
    btn.setAttribute("aria-pressed", enabled ? "true" : "false");
    btn.textContent = enabled ? "Solo transporte On" : "Solo transporte Off";
  }

  window.setRiskRecoveryAutoSnapshotEnabled = setRiskRecoveryAutoSnapshotEnabled;
  window.setLongSessionModeEnabled = setLongSessionModeEnabled;
  window.setMobileTransportOnlyMode = setMobileTransportOnlyMode;
  window.refreshMobileTransportModeUi = refreshMobileTransportModeUi;
})();
