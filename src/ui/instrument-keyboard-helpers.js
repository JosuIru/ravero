// Helpers de UI del teclado de instrumento, migrados del monolito app.js (lote 103).
// refreshInstrumentLatchButton sincroniza el botón de sustain manual con
// state.instrumentKeyLatch; highlightPianoKey resalta una tecla por su data-note-id.
// Solo tocan state y el DOM. Los invocan app.js y varios módulos de src/ via window.*.
(function () {
  "use strict";

  // Refleja el estado del latch (sustain manual) en su botón.
  function refreshInstrumentLatchButton() {
    const btn = document.getElementById("instrumentLatchBtn");
    if (!btn) return;
    btn.textContent = state.instrumentKeyLatch ? "Sustain manual" : "Sustain manual";
    btn.classList.toggle("active", state.instrumentKeyLatch);
    btn.setAttribute("aria-pressed", state.instrumentKeyLatch ? "true" : "false");
  }

  // Resalta/quita el resalte de la tecla del piano con el data-note-id dado.
  function highlightPianoKey(noteId, active) {
    const key = document.querySelector(`.piano-key[data-note-id="${noteId}"]`);
    if (key) key.classList.toggle("active", active);
  }

  window.refreshInstrumentLatchButton = refreshInstrumentLatchButton;
  window.highlightPianoKey = highlightPianoKey;
})();
