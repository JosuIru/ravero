/**
 * Controles de MIDI Learn: estado/objetivo, refresco de botones y resaltado del
 * elemento aprendido. Migrado del monolito app.js (lote 49).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - externalLiveControl (const top-level de app.js, se muta), los `let`
 *     midiLearnOneShotTimerId/midiLearnHighlightTimerId/midiLearnHighlightedElement
 *     (top-level de app.js, se reasignan desde aquí), TimerRegistry.
 *   - LIVE_MIDI_TARGET_OPTIONS (src/config/control-live.js),
 *     populateMidiLearnTargets (src/midi/populate-learn-targets.js).
 */
(function () {
  "use strict";

  function updateMidiMapStatus(message) {
    const el = document.getElementById("midiMapStatus");
    if (el) el.textContent = `MIDI Map: ${message}`;
  }

  function setMidiLearnTarget(target, source = "") {
    const exists = LIVE_MIDI_TARGET_OPTIONS.some((opt) => opt.key === target && opt.key !== "none");
    if (!exists) return;
    externalLiveControl.midiLearnTarget = target;
    populateMidiLearnTargets();
    refreshMidiLearnControls();
    const label = LIVE_MIDI_TARGET_OPTIONS.find((opt) => opt.key === target)?.label || target;
    updateMidiMapStatus(source ? `target: ${label} (${source})` : `target: ${label}`);
  }

  function refreshMidiLearnControls() {
    const armBtn = document.getElementById("midiLearnArmBtn");
    const targetSelect = document.getElementById("midiLearnTarget");
    if (armBtn) {
      armBtn.textContent = externalLiveControl.midiLearnArmed ? "Aprendizaje activo" : "Aprendizaje inactivo";
      armBtn.classList.toggle("active", externalLiveControl.midiLearnArmed);
    }
    if (targetSelect) targetSelect.value = externalLiveControl.midiLearnTarget;
  }

  function clearMidiLearnOneShotTimer() {
    if (!midiLearnOneShotTimerId) return;
    TimerRegistry.clear(midiLearnOneShotTimerId);
    midiLearnOneShotTimerId = null;
  }

  function clearMidiLearnHighlight() {
    if (midiLearnHighlightTimerId) {
      TimerRegistry.clear(midiLearnHighlightTimerId);
      midiLearnHighlightTimerId = null;
    }
    if (midiLearnHighlightedElement) {
      midiLearnHighlightedElement.classList.remove("midi-learn-highlight");
      midiLearnHighlightedElement = null;
    }
  }

  function highlightMidiLearnElement(el, durationMs = 5200) {
    clearMidiLearnHighlight();
    if (!el || !(el instanceof HTMLElement)) return;
    midiLearnHighlightedElement = el;
    midiLearnHighlightedElement.classList.add("midi-learn-highlight");
    midiLearnHighlightTimerId = TimerRegistry.setTimeout(() => {
      clearMidiLearnHighlight();
    }, durationMs, "midi");
  }

  window.updateMidiMapStatus = updateMidiMapStatus;
  // Persiste el mapa de CC MIDI (delegando en MidiController si está; fallback a localStorage). [lote 129]
  function saveStoredMidiCcMap(map) {
    if (window.MidiController?.saveCcMap) {
      window.MidiController.saveCcMap(map);
      return;
    }
    localStorage.setItem(MIDI_MAPPING_STORAGE_KEY, JSON.stringify(map));
  }

  window.setMidiLearnTarget = setMidiLearnTarget;
  window.refreshMidiLearnControls = refreshMidiLearnControls;
  window.clearMidiLearnOneShotTimer = clearMidiLearnOneShotTimer;
  window.clearMidiLearnHighlight = clearMidiLearnHighlight;
  // Activa/desactiva el control en vivo por MIDI (WebMIDI): selecciona input y enruta mensajes. [lote 132]
  async function toggleMidiLiveControl() {
    if (externalLiveControl.midiEnabled) {
      if (externalLiveControl.midiInput) externalLiveControl.midiInput.onmidimessage = null;
      externalLiveControl.midiInput = null;
      externalLiveControl.midiEnabled = false;
      externalLiveControl.midiLearnArmed = false;
      clearMidiLearnOneShotTimer();
      clearMidiLearnHighlight();
      refreshMidiLearnControls();
      const btn = document.getElementById("liveMidiEnableBtn");
      if (btn) {
        btn.textContent = tUi("midiOff");
        btn.classList.remove("active");
      }
      updateLiveControlStatus("MIDI desactivado");
      return;
    }

    if (!navigator.requestMIDIAccess) {
      updateLiveControlStatus("WebMIDI no soportado", true);
      return;
    }

    try {
      externalLiveControl.midiAccess = await navigator.requestMIDIAccess();
      refreshMidiInputList();
      const selectedId = document.getElementById("liveMidiInput")?.value;
      let input = null;
      if (selectedId) input = externalLiveControl.midiAccess.inputs.get(selectedId) || null;
      if (!input) {
        const first = externalLiveControl.midiAccess.inputs.values().next();
        input = first.done ? null : first.value;
      }
      if (!input) {
        updateLiveControlStatus("sin dispositivos MIDI", true);
        return;
      }
      externalLiveControl.midiInput = input;
      externalLiveControl.midiInput.onmidimessage = handleMidiMessage;
      externalLiveControl.midiEnabled = true;
      const select = document.getElementById("liveMidiInput");
      if (select) select.value = input.id;
      const btn = document.getElementById("liveMidiEnableBtn");
      if (btn) {
        btn.textContent = tUi("midiOn");
        btn.classList.add("active");
      }
      updateLiveControlStatus(`MIDI activo (${input.name || input.id})`);
    } catch {
      updateLiveControlStatus("permiso MIDI denegado", true);
    }
  }

  window.highlightMidiLearnElement = highlightMidiLearnElement;
  window.saveStoredMidiCcMap = saveStoredMidiCcMap;
  window.toggleMidiLiveControl = toggleMidiLiveControl;
})();
