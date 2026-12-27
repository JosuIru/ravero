/**
 * AUTO-MIGRATED: renderMidiMappingUi (Fase 3)
 */
(function() {
  'use strict';

  function renderMidiMappingUi() {
    const grid = document.getElementById("midiMappingGrid");
    if (!grid) return;
    grid.innerHTML = "";
    for (let cc = 1; cc <= 12; cc += 1) {
      const row = document.createElement("label");
      row.className = "midi-map-row";
      row.innerHTML = `<span>CC ${cc}</span>`;
      const select = document.createElement("select");
      LIVE_MIDI_TARGET_OPTIONS.forEach((option) => {
        const opt = document.createElement("option");
        opt.value = option.key;
        opt.textContent = option.label;
        select.appendChild(opt);
      });
      select.value = externalLiveControl.midiCcMap[cc] || "none";
      select.addEventListener("change", () => {
        externalLiveControl.midiCcMap[cc] = select.value;
      });
      row.appendChild(select);
      grid.appendChild(row);
    }
  }

  window.renderMidiMappingUi = renderMidiMappingUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] renderMidiMappingUi cargado');
})();
