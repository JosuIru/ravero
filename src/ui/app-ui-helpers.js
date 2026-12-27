// Helpers de UI varios (modales de features, etiqueta/botón/overview de arrangement, foco de
// sección, marcado de controles secundarios). Migrados del monolito app.js (lote 118). Deps
// globales (runtime): document, state, arrangementState, tUi, setWorkspaceFocusPanel,
// ListenerRegistry (todas en src/ o top-level de app.js, vía el global lexical scope).
(function () {
  "use strict";

  // Cierra un modal de feature por id (oculta y quita la clase open).
  function closeFeatureModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove("open");
      modal.style.display = "none";
    }
  }

  // Cierra el modal de UI de feature, limpiando sus listeners registrados.
  function closeFeatureUIModal() {
    const modalId = "featureUIModal";
    const modalCategory = `modal_${modalId}`;
    const modal = document.getElementById(modalId);
    if (modal) {
      if (typeof ListenerRegistry !== 'undefined') {
        ListenerRegistry.removeCategory(modalCategory);
      }
      modal.remove();
    }
  }

  // Actualiza la etiqueta de sección del arrangement.
  function updateArrangementLabel(name) {
    state.arrangementSectionName = name;
    const label = document.getElementById("arrangementSectionLabel");
    if (label) label.textContent = `${tUi("section")}: ${name}`;
  }

  // Sincroniza el botón de arrangement con el estado enabled.
  function refreshArrangementButton() {
    const btn = document.getElementById("arrangementToggleBtn");
    if (!btn) return;
    const enabled = Boolean(arrangementState?.enabled ?? state.arrangementEnabled);
    state.arrangementEnabled = enabled;
    btn.textContent = enabled ? tUi("arrangeOn") : tUi("arrangeOff");
    btn.classList.toggle("active", enabled);
  }

  // Refresca el panel-resumen del dock de arrangement (estado/bpm/clips/AutoDJ).
  function updateArrangementDockOverview() {
    const stateEl = document.getElementById("arrangementDockStateValue");
    const bpmEl = document.getElementById("arrangementDockBpmValue");
    const clipCountEl = document.getElementById("arrangementDockClipCountValue");
    const autoDjEl = document.getElementById("arrangementDockAutoDjValue");
    if (stateEl) stateEl.textContent = state.playing ? "Reproduciendo" : "Detenido";
    if (bpmEl) bpmEl.textContent = String(Math.round(Number(state.bpm) || 120));
    if (clipCountEl) clipCountEl.textContent = String(Array.isArray(arrangementState?.clips) ? arrangementState.clips.length : 0);
    if (autoDjEl) autoDjEl.textContent = state.autoComposerEnabled ? "On" : "Off";
  }

  // Hace foco/scroll a una sección y enfoca su panel de workspace.
  function focusSection(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    const panel = el.closest?.(".workspace-panel[data-panel]") || el;
    const panelKey = panel?.dataset?.panel;
    if (panelKey) setWorkspaceFocusPanel(panelKey);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Marca como secundarios los controles de canal a partir del 4º label.
  function markChannelSecondaryControls() {
    document.querySelectorAll(".channel").forEach((panel) => {
      panel.querySelectorAll("label").forEach((label, idx) => {
        if (idx >= 3) label.classList.add("secondary-control");
        else label.classList.remove("secondary-control");
      });
    });
  }

  window.closeFeatureModal = closeFeatureModal;
  window.closeFeatureUIModal = closeFeatureUIModal;
  // Conmuta el modo arrangement (enabled), sincroniza el modo de transporte, botón y etiqueta. [lote 129]
  function toggleArrangement() {
    const nextEnabled = !(arrangementState?.enabled ?? state.arrangementEnabled);
    state.arrangementEnabled = nextEnabled;
    if (typeof toggleArrangementMode === "function") {
      toggleArrangementMode(nextEnabled);
    }
    refreshArrangementButton();
    updateArrangementLabel(nextEnabled ? getArrangementForStep(state.playbackStepCounter).name : "Loop");
  }

  window.updateArrangementLabel = updateArrangementLabel;
  window.refreshArrangementButton = refreshArrangementButton;
  window.updateArrangementDockOverview = updateArrangementDockOverview;
  window.focusSection = focusSection;
  window.markChannelSecondaryControls = markChannelSecondaryControls;
  window.toggleArrangement = toggleArrangement;
})();
