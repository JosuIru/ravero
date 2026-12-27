/**
 * AUTO-MIGRATED: applyMidiLearnCc (Fase 3)
 */
(function() {
  'use strict';

  function applyMidiLearnCc(ccNumber) {
    const cc = Number(ccNumber);
    if (!Number.isFinite(cc) || cc < 0 || cc > 127) return; // CC 0 es válido (antes <1 lo rechazaba → MIDI Learn con CC0 desarmaba sin mapear)
    const target = externalLiveControl.midiLearnTarget;
    if (!target || target === "none") return;
    Object.keys(externalLiveControl.midiCcMap).forEach((key) => {
      if (externalLiveControl.midiCcMap[key] === target) {
        externalLiveControl.midiCcMap[key] = "none";
      }
    });
    externalLiveControl.midiCcMap[cc] = target;
    renderMidiMappingUi();
    saveStoredMidiCcMap(externalLiveControl.midiCcMap);
    clearMidiLearnOneShotTimer();
    clearMidiLearnHighlight();
    const label = LIVE_MIDI_TARGET_OPTIONS.find((opt) => opt.key === target)?.label || target;
    updateMidiMapStatus(`Learn: CC ${cc} -> ${label}`);
  }

  window.applyMidiLearnCc = applyMidiLearnCc;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyMidiLearnCc cargado');
})();
