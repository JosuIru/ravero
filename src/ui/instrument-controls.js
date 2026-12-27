/**
 * Instrument Controls Module
 * Centraliza todos los event listeners del panel Instrumento con cleanup automático
 * para evitar memory leaks por listeners duplicados.
 */

(function () {
  "use strict";

  // ============================================================
  // LISTENER REGISTRY - Tracking y cleanup automático
  // ============================================================

  const listenerRegistry = new Map();

  function registerListener(elementId, eventType, handler) {
    const element = document.getElementById(elementId);
    if (!element) {
      return false;
    }

    const registryKey = `${elementId}:${eventType}`;

    const previousEntry = listenerRegistry.get(registryKey);
    if (previousEntry) {
      previousEntry.element.removeEventListener(eventType, previousEntry.handler);
    }

    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, { element, handler, eventType });

    return true;
  }

  function removeAllListeners() {
    listenerRegistry.forEach(({ element, handler, eventType }) => {
      element.removeEventListener(eventType, handler);
    });
    listenerRegistry.clear();
  }

  function getStats() {
    const byType = {};
    listenerRegistry.forEach(({ eventType }) => {
      byType[eventType] = (byType[eventType] || 0) + 1;
    });
    return {
      total: listenerRegistry.size,
      byType,
      keys: Array.from(listenerRegistry.keys()),
    };
  }

  // ============================================================
  // GRUPO 1: INSTRUMENT BASIC CONTROLS
  // instrumentSelect, instrumentVol, instrumentOctave, instrumentReverb, instrumentSpread
  // ============================================================

  function handleInstrumentSelectInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentPreset = event.target.value;
    if (typeof syncHeldInstrumentRoots === "function") {
      syncHeldInstrumentRoots();
    }
    if (state.instrumentPreset === "mic-sample" && typeof instrumentSampleBuffer !== "undefined" && !instrumentSampleBuffer) {
      if (typeof updateInstrumentMicStatus === "function") {
        updateInstrumentMicStatus("Sampler de micro activo: graba o importa una toma para empezar.");
      }
    }
    event.target.blur();
    if (typeof refreshTutorialStepGate === "function") {
      refreshTutorialStepGate();
    }
  }

  function handleInstrumentVolInput(event) {
    if (typeof setInstrumentVolume === "function") {
      setInstrumentVolume(Number(event.target.value), { skipUi: true });
    }
  }

  function handleInstrumentOctaveInput(event) {
    if (typeof stopAllInstrumentVoices === "function") {
      stopAllInstrumentVoices();
    }
    if (typeof instrumentHeldRoots !== "undefined") {
      instrumentHeldRoots.clear();
    }
    if (typeof instrumentRootNotes !== "undefined") {
      instrumentRootNotes.clear();
    }
    if (typeof stopArpTimer === "function") {
      stopArpTimer();
    }
    if (typeof state !== "undefined") {
      state.instrumentOctave = Number(event.target.value);
    }
    if (typeof renderPianoKeyboard === "function") {
      renderPianoKeyboard();
    }
  }

  function handleInstrumentReverbInput(event) {
    if (typeof setInstrumentReverb === "function") {
      setInstrumentReverb(Number(event.target.value), { skipUi: true });
    }
  }

  function handleInstrumentSpreadInput(event) {
    if (typeof setInstrumentSpread === "function") {
      setInstrumentSpread(Number(event.target.value), { skipUi: true });
    }
  }

  function setupInstrumentBasicControls() {
    registerListener("instrumentSelect", "input", handleInstrumentSelectInput);
    registerListener("instrumentVol", "input", handleInstrumentVolInput);
    registerListener("instrumentOctave", "input", handleInstrumentOctaveInput);
    registerListener("instrumentReverb", "input", handleInstrumentReverbInput);
    registerListener("instrumentSpread", "input", handleInstrumentSpreadInput);
  }

  // ============================================================
  // GRUPO 2: INSTRUMENT PLAY MODE CONTROLS
  // chordMode, arpRate, voiceMode, instrumentKeymap, instrumentLatchBtn
  // ============================================================

  function handleChordModeInput(event) {
    if (typeof state === "undefined") return;
    state.chordMode = event.target.value;
    if (typeof syncHeldInstrumentRoots === "function") {
      syncHeldInstrumentRoots();
    }
    event.target.blur();
  }

  function handleArpRateInput(event) {
    if (typeof state === "undefined") return;
    state.arpRate = event.target.value;
    if (typeof syncHeldInstrumentRoots === "function") {
      syncHeldInstrumentRoots();
    }
    event.target.blur();
  }

  function handleVoiceModeInput(event) {
    if (typeof state === "undefined") return;
    state.voiceMode = event.target.value;
    if (typeof syncHeldInstrumentRoots === "function") {
      syncHeldInstrumentRoots();
    }
    event.target.blur();
  }

  function handleInstrumentKeymapInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentKeyboardMap = event.target.value === "full" ? "full" : "classic";
    if (typeof renderPianoKeyboard === "function") {
      renderPianoKeyboard();
    }
    event.target.blur();
  }

  function handleInstrumentLatchClick() {
    if (typeof state === "undefined") return;
    state.instrumentKeyLatch = !state.instrumentKeyLatch;
    if (!state.instrumentKeyLatch && typeof clearInstrumentHoldState === "function") {
      clearInstrumentHoldState();
    }
    if (typeof refreshInstrumentLatchButton === "function") {
      refreshInstrumentLatchButton();
    }
  }

  function setupInstrumentPlayModeControls() {
    registerListener("chordMode", "input", handleChordModeInput);
    registerListener("arpRate", "input", handleArpRateInput);
    registerListener("voiceMode", "input", handleVoiceModeInput);
    registerListener("instrumentKeymap", "input", handleInstrumentKeymapInput);
    registerListener("instrumentLatchBtn", "click", handleInstrumentLatchClick);
  }

  // ============================================================
  // GRUPO 3: INSTRUMENT SYNTH CONTROLS
  // instrumentGlide, instrumentLfoRate, instrumentLfoDepth, distort, fold, crush, ring, disperse
  // ============================================================

  function handleInstrumentGlideInput(event) {
    if (typeof state !== "undefined") {
      state.instrumentGlide = Number(event.target.value);
    }
  }

  function handleInstrumentLfoRateInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentLfoRate = Number(event.target.value);
    if (typeof instrumentHeldRoots !== "undefined" && instrumentHeldRoots.size > 0) {
      if (typeof syncHeldInstrumentRoots === "function") {
        syncHeldInstrumentRoots();
      }
    }
  }

  function handleInstrumentLfoDepthInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentLfoDepth = Number(event.target.value);
    if (typeof instrumentHeldRoots !== "undefined" && instrumentHeldRoots.size > 0) {
      if (typeof syncHeldInstrumentRoots === "function") {
        syncHeldInstrumentRoots();
      }
    }
  }

  function handleInstrumentDistortInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentDistort = Number(event.target.value);
    if (typeof setInstrumentDistort === "function") {
      setInstrumentDistort(state.instrumentDistort);
    }
    if (typeof maybeCaptureAutomationFromParam === "function") {
      maybeCaptureAutomationFromParam("instrumentDistort", state.instrumentDistort);
    }
    if (typeof refreshTutorialStepGate === "function") {
      refreshTutorialStepGate();
    }
  }

  function handleInstrumentFoldInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentFold = Number(event.target.value);
    if (typeof setInstrumentFold === "function") {
      setInstrumentFold(state.instrumentFold);
    }
    if (typeof maybeCaptureAutomationFromParam === "function") {
      maybeCaptureAutomationFromParam("instrumentFold", state.instrumentFold);
    }
    if (typeof refreshTutorialStepGate === "function") {
      refreshTutorialStepGate();
    }
  }

  function handleInstrumentCrushInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentCrush = Number(event.target.value);
    if (typeof setInstrumentCrush === "function") {
      setInstrumentCrush(state.instrumentCrush);
    }
    if (typeof maybeCaptureAutomationFromParam === "function") {
      maybeCaptureAutomationFromParam("instrumentCrush", state.instrumentCrush);
    }
    if (typeof refreshTutorialStepGate === "function") {
      refreshTutorialStepGate();
    }
  }

  function handleInstrumentRingInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentRing = Number(event.target.value);
    if (typeof setInstrumentRing === "function") {
      setInstrumentRing(state.instrumentRing);
    }
    if (typeof refreshTutorialStepGate === "function") {
      refreshTutorialStepGate();
    }
  }

  function handleInstrumentDisperseInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentDisperse = Number(event.target.value);
    if (typeof setInstrumentDisperse === "function") {
      setInstrumentDisperse(state.instrumentDisperse);
    }
    if (typeof refreshTutorialStepGate === "function") {
      refreshTutorialStepGate();
    }
  }

  function setupInstrumentSynthControls() {
    registerListener("instrumentGlide", "input", handleInstrumentGlideInput);
    registerListener("instrumentLfoRate", "input", handleInstrumentLfoRateInput);
    registerListener("instrumentLfoDepth", "input", handleInstrumentLfoDepthInput);
    registerListener("instrumentDistort", "input", handleInstrumentDistortInput);
    registerListener("instrumentFold", "input", handleInstrumentFoldInput);
    registerListener("instrumentCrush", "input", handleInstrumentCrushInput);
    registerListener("instrumentRing", "input", handleInstrumentRingInput);
    registerListener("instrumentDisperse", "input", handleInstrumentDisperseInput);
  }

  // ============================================================
  // GRUPO 4: INSTRUMENT MIC SAMPLER CONTROLS
  // micRecBtn, micStopBtn, micClearBtn, micImportBtn, micExportBtn, fileInputs
  // ============================================================

  function handleMicRecBtnClick() {
    if (typeof startInstrumentMicRecording === "function") {
      startInstrumentMicRecording();
    }
  }

  function handleMicStopBtnClick() {
    if (typeof stopInstrumentMicRecording === "function") {
      stopInstrumentMicRecording();
    }
  }

  function handleMicClearBtnClick() {
    if (typeof clearInstrumentMicSample === "function") {
      clearInstrumentMicSample();
    }
  }

  function handleMicImportBtnClick() {
    const fileInput = document.getElementById("instrumentMicFileInput");
    if (fileInput) {
      fileInput.click();
    }
  }

  function handleMicImportMultiBtnClick() {
    const fileInput = document.getElementById("instrumentMicMultiFileInput");
    if (fileInput) {
      fileInput.click();
    }
  }

  function handleMicExportBtnClick() {
    if (typeof exportInstrumentSampleTake === "function") {
      exportInstrumentSampleTake();
    }
  }

  function handleMicFileInputChange(event) {
    const file = event.target?.files?.[0];
    if (typeof importInstrumentSampleFromFile === "function") {
      importInstrumentSampleFromFile(file);
    }
    event.target.value = "";
  }

  function handleMicMultiFileInputChange(event) {
    const files = event.target?.files ? Array.from(event.target.files) : [];
    if (typeof importInstrumentMultisampleFromFiles === "function") {
      importInstrumentMultisampleFromFiles(files);
    }
    event.target.value = "";
  }

  function setupInstrumentMicSamplerControls() {
    registerListener("instrumentMicRecBtn", "click", handleMicRecBtnClick);
    registerListener("instrumentMicStopBtn", "click", handleMicStopBtnClick);
    registerListener("instrumentMicClearBtn", "click", handleMicClearBtnClick);
    registerListener("instrumentMicImportBtn", "click", handleMicImportBtnClick);
    registerListener("instrumentMicImportMultiBtn", "click", handleMicImportMultiBtnClick);
    registerListener("instrumentMicExportBtn", "click", handleMicExportBtnClick);
    registerListener("instrumentMicFileInput", "change", handleMicFileInputChange);
    registerListener("instrumentMicMultiFileInput", "change", handleMicMultiFileInputChange);
  }

  // ============================================================
  // GRUPO 5: INSTRUMENT REAL SAMPLER CONTROLS
  // realPreset, samplerBank, sampleRoot, sampleGrain, humanize, roundRobin, length, punch
  // ============================================================

  function handleRealPresetInput(event) {
    const presetKey = String(event.target.value || "");
    if (typeof applyInstrumentRealPreset === "function") {
      applyInstrumentRealPreset(presetKey, { loadBank: true, autoSwitchPreset: true, updateStatus: true }).catch((err) => {
        const detail = err && err.message ? ` (${err.message})` : "";
        if (typeof updateInstrumentMicStatus === "function") {
          updateInstrumentMicStatus(`Sampler de micro: no se pudo aplicar el preset real${detail}.`, true);
        }
      });
    }
  }

  function handleRealPresetApplyBtnClick() {
    const presetInput = document.getElementById("instrumentRealPreset");
    const presetKey = String(presetInput?.value || "");
    if (typeof applyInstrumentRealPreset === "function") {
      applyInstrumentRealPreset(presetKey, { loadBank: true, autoSwitchPreset: true, updateStatus: true }).catch((err) => {
        const detail = err && err.message ? ` (${err.message})` : "";
        if (typeof updateInstrumentMicStatus === "function") {
          updateInstrumentMicStatus(`Sampler de micro: no se pudo aplicar el preset real${detail}.`, true);
        }
      });
    }
  }

  function handleSamplerBankInput(event) {
    const selected = String(event.target.value || "none");
    if (typeof state !== "undefined") {
      state.instrumentSamplerBank = selected;
    }
    if (selected !== "none") {
      if (typeof loadInstrumentSamplerBank === "function") {
        loadInstrumentSamplerBank(selected, true).then(() => {
          if (typeof REAL_INSTRUMENT_PLAY_PRESETS !== "undefined" &&
              Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, selected)) {
            if (typeof applyInstrumentRealPreset === "function") {
              applyInstrumentRealPreset(selected, { loadBank: false, autoSwitchPreset: false, updateStatus: false }).catch(() => {});
            }
          }
        }).catch((err) => {
          const detail = err && err.message ? ` (${err.message})` : "";
          if (typeof updateInstrumentMicStatus === "function") {
            updateInstrumentMicStatus(`Sampler de micro: no se pudo cargar el banco real${detail}.`, true);
          }
        });
      }
    } else {
      if (typeof updateInstrumentMicStatus === "function") {
        updateInstrumentMicStatus("Sampler de micro: banco desactivado.");
      }
    }
    event.target.blur();
  }

  function handleSampleRootInput(event) {
    if (typeof state !== "undefined") {
      state.instrumentSampleRootMidi = Math.max(24, Math.min(96, Math.round(Number(event.target.value))));
    }
  }

  function handleSampleGrainInput(event) {
    if (typeof state !== "undefined") {
      state.instrumentSampleGrain = Math.max(0, Math.min(1, Number(event.target.value)));
    }
  }

  function handleSampleHumanizeInput(event) {
    if (typeof state !== "undefined") {
      state.instrumentSampleHumanize = Math.max(0, Math.min(1, Number(event.target.value)));
    }
  }

  function handleSampleRoundRobinInput(event) {
    if (typeof state === "undefined") return;
    state.instrumentSampleRoundRobin = Math.max(1, Math.min(6, Math.round(Number(event.target.value))));
    if (state.instrumentSamplerBank !== "none" && typeof loadInstrumentSamplerBank === "function") {
      loadInstrumentSamplerBank(state.instrumentSamplerBank, false);
    }
  }

  function handleSampleLengthInput(event) {
    if (typeof state !== "undefined") {
      state.instrumentSampleLength = Math.max(0, Math.min(1, Number(event.target.value)));
    }
  }

  function handleSamplePunchInput(event) {
    if (typeof state !== "undefined") {
      state.instrumentSamplePunch = Math.max(0, Math.min(1, Number(event.target.value)));
    }
  }

  function setupInstrumentRealSamplerControls() {
    registerListener("instrumentRealPreset", "input", handleRealPresetInput);
    registerListener("instrumentRealPresetApplyBtn", "click", handleRealPresetApplyBtnClick);
    registerListener("instrumentSamplerBank", "input", handleSamplerBankInput);
    registerListener("instrumentSampleRoot", "input", handleSampleRootInput);
    registerListener("instrumentSampleGrain", "input", handleSampleGrainInput);
    registerListener("instrumentSampleHumanize", "input", handleSampleHumanizeInput);
    registerListener("instrumentSampleRoundRobin", "input", handleSampleRoundRobinInput);
    registerListener("instrumentSampleLength", "input", handleSampleLengthInput);
    registerListener("instrumentSamplePunch", "input", handleSamplePunchInput);
  }

  // ============================================================
  // API PÚBLICA
  // ============================================================

  let isInitialized = false;

  function init() {
    if (isInitialized) {
      console.log("[InstrumentControls] Ya inicializado, usa refresh() para reinicializar");
      return;
    }
    setupInstrumentBasicControls();
    setupInstrumentPlayModeControls();
    setupInstrumentSynthControls();
    setupInstrumentMicSamplerControls();
    setupInstrumentRealSamplerControls();
    isInitialized = true;
    console.log("[InstrumentControls] Inicializado con", listenerRegistry.size, "listeners");
  }

  function destroy() {
    const count = listenerRegistry.size;
    removeAllListeners();
    isInitialized = false;
    console.log("[InstrumentControls] Destruido,", count, "listeners removidos");
  }

  function refresh() {
    destroy();
    init();
    console.log("[InstrumentControls] Refrescado");
  }

  // Exportar a window
  window.InstrumentControls = {
    init,
    destroy,
    refresh,
    getStats,
    get isActive() { return isInitialized; },
  };

  console.log("[InstrumentControls] Módulo cargado");
})();
