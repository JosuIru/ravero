/**
 * AUTO-MIGRATED: applySonifyPatch (Fase 3)
 */
(function() {
  'use strict';

  function applySonifyPatch(patch) {
    state.bpm = patch.bpm;
    syncTempoUiAndTransport(true);
    state.instrumentPreset = patch.instrumentPreset;
    state.instrumentOctave = patch.instrumentOctave ?? state.instrumentOctave;
    state.instrumentSpread = patch.instrumentSpread;
    state.instrumentReverb = patch.instrumentReverb;
    state.instrumentDistort = patch.instrumentDistort;
    state.instrumentFold = patch.instrumentFold;
    state.instrumentCrush = patch.instrumentCrush;
    state.instrumentRing = patch.instrumentRing;
    state.instrumentDisperse = patch.instrumentDisperse;
    state.instrumentLfoRate = patch.instrumentLfoRate;
    state.instrumentLfoDepth = patch.instrumentLfoDepth;
    state.instrumentGlide = patch.instrumentGlide;
    state.voiceMode = patch.voiceMode;
    state.chordMode = patch.chordMode;
    state.arpRate = patch.arpRate;
    state.masterFuzz = patch.masterFuzz;
    state.sidechain = patch.sidechain;
    state.masterComp = Math.min(1, 0.45 + patch.masterFuzz * 0.35);
    state.masterCeiling = Math.max(0.78, 0.96 - patch.masterFuzz * 0.18);
  
    // Actualizar controles de UI de forma segura (null-safe)
    setElementValue("instrumentSelect", state.instrumentPreset);
    setElementValue("instrumentOctave", String(state.instrumentOctave));
    setElementValue("instrumentSpread", String(state.instrumentSpread));
    setElementValue("instrumentReverb", String(state.instrumentReverb));
    setElementValue("instrumentDistort", String(state.instrumentDistort));
    setElementValue("instrumentFold", String(state.instrumentFold));
    setElementValue("instrumentCrush", String(state.instrumentCrush));
    setElementValue("instrumentRing", String(state.instrumentRing));
    setElementValue("instrumentDisperse", String(state.instrumentDisperse));
    setElementValue("instrumentLfoRate", String(state.instrumentLfoRate));
    setElementValue("instrumentLfoDepth", String(state.instrumentLfoDepth));
    setElementValue("instrumentGlide", String(state.instrumentGlide));
    setElementValue("voiceMode", state.voiceMode);
    setElementValue("chordMode", state.chordMode);
    setElementValue("arpRate", state.arpRate);
    setElementValue("masterFuzz", String(state.masterFuzz));
    setElementValue("masterEqLow", String(state.masterEqLow));
    setElementValue("masterEqMid", String(state.masterEqMid));
    setElementValue("masterEqHigh", String(state.masterEqHigh));
    setElementValue("sidechain", String(state.sidechain));
    setElementValue("masterComp", String(state.masterComp));
    setElementValue("masterCeiling", String(state.masterCeiling));
    setElementValue("drive", String(patch.drive));
    setDrive(patch.drive);
    setMasterFuzz(state.masterFuzz);
    setMasterEqBands(state.masterEqLow, state.masterEqMid, state.masterEqHigh);
    setMasterEqEnabled(state.masterEqEnabled);
    setMasterCompression(state.masterComp);
    setMasterCeiling(state.masterCeiling);
    if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;
    if (instrumentSaturator) setInstrumentDistort(state.instrumentDistort);
    if (instrumentWavefolder) setInstrumentFold(state.instrumentFold);
    if (instrumentCrusher) setInstrumentCrush(state.instrumentCrush);
    if (instrumentRingGain) setInstrumentRing(state.instrumentRing);
    if (instrumentDisperseSend) setInstrumentDisperse(state.instrumentDisperse);
    if (sonifyDroneOsc && audioCtx) sonifyDroneOsc.frequency.setTargetAtTime(sonifyBaseFrequency, audioCtx.currentTime, 0.06);
    syncHeldInstrumentRoots();
    state.currentStyleLabel = "sonify";
    updateStatusStrip();
  }

  window.applySonifyPatch = applySonifyPatch;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applySonifyPatch cargado');
})();
