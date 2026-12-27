/**
 * Controles de UI del clip de instrumento: play/mute/modo, estado, limpieza de notas y
 * grabación sostenida. Migrado del monolito app.js (lote 59).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - state, STEPS, audioCtx, los Map/Set clipRecordActiveNotes/instrumentHeldRoots (app.js).
 *   - funciones ya globales: refreshClipButtons/showToast/recordClipStep/tUi/
 *     updateStatusStrip (src/), updateInstrumentMicStatus/stepDuration (app.js).
 */
(function () {
  "use strict";

  function updateClipStatus() {
    const filled = state.clipNotes.filter(Boolean).length;
    const status = document.getElementById("clipStatus");
    if (status) {
      status.textContent = filled
        ? `${tUi("statusClip")}: ${filled}/16 ${tUi("steps")} · ${tUi("mode")}: ${tUi("clipModeMelodyDirect")}`
        : `${tUi("statusClip")}: ${tUi("clipEmpty")} · ${tUi("mode")}: ${tUi("clipModeMelodyDirect")}`;
    }
    updateStatusStrip();
  }

  function toggleClipPlayback() {
    state.clipEnabled = !state.clipEnabled;
    refreshClipButtons();
  }

  function toggleInstrumentClipMute() {
    state.clipMuted = !state.clipMuted;
    refreshClipButtons();
    showToast(state.clipMuted ? "Instrumento muteado" : "Instrumento activado", { severity: "info", duration: 1500 });
  }

  function toggleClipMode() {
    state.clipMelodyDirectMode = !state.clipMelodyDirectMode;
    refreshClipButtons();
    updateClipStatus();
    const currentLabel = state.clipMelodyDirectMode ? "Melodía directa" : "Acordes";
    updateInstrumentMicStatus(`Modo clip ajustado a ${currentLabel}.`);
  }

  function clearClipNotes() {
    state.clipNotes = Array.from({ length: STEPS }, () => null);
    clipRecordActiveNotes.clear();
    updateClipStatus();
  }

  function refreshClipHeldRecording() {
    if (!state.clipArmed || !state.playing || instrumentHeldRoots.size === 0) return;
    instrumentHeldRoots.forEach((midi) => {
      if (!Number.isFinite(midi)) return;
      const currentStep = state.step;
      const active = clipRecordActiveNotes.get(midi);
      if (!active || active.step !== currentStep) recordClipStep(midi);
    });
  }

  function finalizeClipRecordedStep(midi) {
    if (!state.clipArmed || !state.playing || !audioCtx) return;
    const active = clipRecordActiveNotes.get(midi);
    if (!active) return;
    clipRecordActiveNotes.delete(midi);
    const entry = state.clipNotes[active.step];
    if (!entry || !Number.isFinite(entry.midi)) return;
    const stepDur = stepDuration();
    const heldSec = Math.max(0.03, (Number(audioCtx.currentTime) || 0) - (Number(active.startedAt) || 0));
    entry.duration = Math.max(0.12, Math.min(1.35, heldSec / stepDur));
  }

  window.updateClipStatus = updateClipStatus;
  window.toggleClipPlayback = toggleClipPlayback;
  window.toggleInstrumentClipMute = toggleInstrumentClipMute;
  window.toggleClipMode = toggleClipMode;
  window.clearClipNotes = clearClipNotes;
  window.refreshClipHeldRecording = refreshClipHeldRecording;
  window.finalizeClipRecordedStep = finalizeClipRecordedStep;
})();
