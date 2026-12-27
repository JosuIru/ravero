/**
 * AUTO-MIGRATED: armMidiLearnOneShot (Fase 3)
 */
(function() {
  'use strict';

  function armMidiLearnOneShot(durationMs = 5000) {
    if (!externalLiveControl.midiEnabled) {
      updateMidiMapStatus("Activa MIDI para Learn One Shot");
      return;
    }
    externalLiveControl.midiLearnArmed = true;
    refreshMidiLearnControls();
    clearMidiLearnOneShotTimer();
    updateMidiMapStatus(`Learn armado ${Math.round(durationMs / 1000)}s: mueve un knob/fader`);
    midiLearnOneShotTimerId = TimerRegistry.setTimeout(() => {
      externalLiveControl.midiLearnArmed = false;
      refreshMidiLearnControls();
      midiLearnOneShotTimerId = null;
      clearMidiLearnHighlight();
      updateMidiMapStatus("Learn expirado");
    }, durationMs, "midi");
  }

  window.armMidiLearnOneShot = armMidiLearnOneShot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] armMidiLearnOneShot cargado');
})();
