/**
 * AUTO-MIGRATED: refreshClipButtons (Fase 3)
 */
(function() {
  'use strict';

  function refreshClipButtons() {
    const arm = document.getElementById("armClipBtn");
    const toggle = document.getElementById("clipToggleBtn");
    const modeBtn = document.getElementById("clipModeToggleBtn");
    const modeBadge = document.getElementById("clipModeBadge");
    if (arm) {
      arm.textContent = state.clipArmed ? "Grabación lista" : "Preparar clip";
      arm.classList.toggle("active", state.clipArmed);
    }
    if (toggle) {
      toggle.textContent = state.clipEnabled ? "Clip activo" : "Clip en pausa";
      toggle.classList.toggle("active", state.clipEnabled);
    }
    const muteBtn = document.getElementById("clipMuteBtn");
    if (muteBtn) {
      muteBtn.textContent = state.clipMuted ? "🔊 Inst" : "🔇 Inst";
      muteBtn.classList.toggle("active", !state.clipMuted);
      muteBtn.classList.toggle("muted", state.clipMuted);
    }
    if (modeBtn) {
      modeBtn.textContent = state.clipMelodyDirectMode ? "Edición melódica" : "Edición por acordes";
      modeBtn.classList.toggle("active", state.clipMelodyDirectMode);
    }
    if (modeBadge) {
      const modeLabel = state.clipMelodyDirectMode ? "Melodía directa" : "Acordes";
      modeBadge.textContent = `Modo Clip: ${modeLabel}${state.clipArmed ? " (REC)" : ""}`;
    }
  }

  window.refreshClipButtons = refreshClipButtons;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshClipButtons cargado');
})();
