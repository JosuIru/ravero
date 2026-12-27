/**
 * Helpers de arpegio y conjunto de notas raíz.
 * Migrados de app.js 2026-06-17 (desmontaje del monolito). Dependen solo de globals:
 * `state` y `getChordIntervals` (window, src/config/chord-modes.js).
 */
(function() {
  'use strict';

  function getArpStepDuration() {
    if (state.arpRate === "1/4") return 60 / state.bpm;
    if (state.arpRate === "1/16") return 60 / state.bpm / 4;
    return 60 / state.bpm / 2;
  }

  function isArpEnabled() {
    return state.arpRate !== "off";
  }

  function getRootNoteSet(rootMidi) {
    if (state.voiceMode === "mono") return [rootMidi];
    return getChordIntervals(state.chordMode).map((interval) => rootMidi + interval);
  }

  window.getArpStepDuration = getArpStepDuration;
  window.isArpEnabled = isArpEnabled;
  window.getRootNoteSet = getRootNoteSet;
})();
