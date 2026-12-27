/**
 * AUTO-MIGRATED: toggleClipArm (Fase 3)
 */
(function() {
  'use strict';

  function toggleClipArm() {
    state.clipArmed = !state.clipArmed;
    if (state.clipArmed) {
      if (state.clipMelodyDirectMode) {
        clipArmRestoreChordMode = state.chordMode;
        clipArmRestoreArpRate = state.arpRate;
        state.chordMode = "off";
        state.arpRate = "off";
        const chordInput = document.getElementById("chordMode");
        const arpInput = document.getElementById("arpRate");
        if (chordInput) chordInput.value = state.chordMode;
        if (arpInput) arpInput.value = state.arpRate;
        syncHeldInstrumentRoots();
      }
    } else {
      if (state.clipMelodyDirectMode) {
        if (typeof clipArmRestoreChordMode === "string") state.chordMode = clipArmRestoreChordMode;
        if (typeof clipArmRestoreArpRate === "string") state.arpRate = clipArmRestoreArpRate;
        clipArmRestoreChordMode = null;
        clipArmRestoreArpRate = null;
        const chordInput = document.getElementById("chordMode");
        const arpInput = document.getElementById("arpRate");
        if (chordInput) chordInput.value = state.chordMode;
        if (arpInput) arpInput.value = state.arpRate;
        syncHeldInstrumentRoots();
      }
    }
    refreshClipButtons();
  }

  window.toggleClipArm = toggleClipArm;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleClipArm cargado');
})();
