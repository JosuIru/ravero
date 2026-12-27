// Badge de nivel de mantenimiento del AutoDJ, migrado del monolito (lote 78).
// Refresca su etiqueta/clases según state.autoComposerMaintenanceMode y emite un
// "pulso" visual breve. Deps globales: state, document, AUTO_DJ_MAINTENANCE_MODES
// (const en app.js), TimerRegistry (src/) y el let global autoDjMaintenanceBadgePulseTimerId
// (sigue en app.js; escritura cruzada por entorno léxico global compartido).
(function () {
  "use strict";

  // Sincroniza texto, clases y tooltip del badge con el modo de mantenimiento actual.
  function refreshAutoDjMaintenanceBadge() {
    const badge = document.getElementById("autoDjMaintenanceBadge");
    if (!badge) return;
    const maintenanceMode = AUTO_DJ_MAINTENANCE_MODES.has(state.autoComposerMaintenanceMode)
      ? state.autoComposerMaintenanceMode
      : "soft";
    const label = maintenanceMode === "off" ? "Desactivado" : (maintenanceMode === "hard" ? "Fuerte" : "Suave");
    badge.textContent = `Cuidado: ${label}`;
    badge.classList.toggle("mode-off", maintenanceMode === "off");
    badge.classList.toggle("mode-hard", maintenanceMode === "hard");
    if (!state.autoComposerMaintenancePulseEnabled) badge.classList.remove("pulse-soft", "pulse-hard");
    badge.title = `Nivel de mantenimiento Auto DJ: ${label}`;
  }

  // Emite un pulso visual (soft/hard) en el badge que se autolimpia a los 900 ms.
  // Reinicia la animación forzando un reflow (void badge.offsetWidth).
  function pulseAutoDjMaintenanceBadge(level = "soft") {
    if (!state.autoComposerMaintenancePulseEnabled) return;
    const badge = document.getElementById("autoDjMaintenanceBadge");
    if (!badge) return;
    badge.classList.remove("pulse-soft", "pulse-hard");
    void badge.offsetWidth;
    badge.classList.add(level === "hard" ? "pulse-hard" : "pulse-soft");
    if (autoDjMaintenanceBadgePulseTimerId) TimerRegistry.clear(autoDjMaintenanceBadgePulseTimerId);
    autoDjMaintenanceBadgePulseTimerId = TimerRegistry.setTimeout(() => {
      badge.classList.remove("pulse-soft", "pulse-hard");
      autoDjMaintenanceBadgePulseTimerId = null;
    }, 900, "autocomposer");
  }

  window.refreshAutoDjMaintenanceBadge = refreshAutoDjMaintenanceBadge;
  window.pulseAutoDjMaintenanceBadge = pulseAutoDjMaintenanceBadge;
})();
