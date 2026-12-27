/**
 * AUTO-MIGRATED: populateMidiLearnTargets (Fase 3)
 */
(function() {
  'use strict';

  function populateMidiLearnTargets() {
    const select = document.getElementById("midiLearnTarget");
    if (!select) return;
    select.innerHTML = "";
    LIVE_MIDI_TARGET_OPTIONS.forEach((opt) => {
      if (opt.key === "none") return;
      const option = document.createElement("option");
      option.value = opt.key;
      option.textContent = opt.label;
      select.appendChild(option);
    });
    if (![...select.options].some((opt) => opt.value === externalLiveControl.midiLearnTarget)) {
      externalLiveControl.midiLearnTarget = "viz.bgMix";
    }
    select.value = externalLiveControl.midiLearnTarget;
  }

  window.populateMidiLearnTargets = populateMidiLearnTargets;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] populateMidiLearnTargets cargado');
})();
