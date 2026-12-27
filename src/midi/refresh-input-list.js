/**
 * AUTO-MIGRATED: refreshMidiInputList (Fase 3)
 */
(function() {
  'use strict';

  function refreshMidiInputList() {
    const select = document.getElementById("liveMidiInput");
    if (!select) return;
    select.innerHTML = "";
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = tUi("midiSelectIn");
    select.appendChild(placeholder);
    if (!externalLiveControl.midiAccess) return;
    externalLiveControl.midiAccess.inputs.forEach((input) => {
      const opt = document.createElement("option");
      opt.value = input.id;
      opt.textContent = input.name || input.id;
      select.appendChild(opt);
    });
  }

  window.refreshMidiInputList = refreshMidiInputList;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshMidiInputList cargado');
})();
