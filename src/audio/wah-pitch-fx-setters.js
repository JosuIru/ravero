// Setters de los efectos wah-wah y pitch-shifter (escriben state + delegan en la
// instancia del efecto). Migrados del monolito app.js (lote 13). Deps globales:
// state.wahWah / state.pitchShifter y wahWahEffectInstance / pitchShifterEffectInstance.
// Consumidos por src/core/ai-music-creator.js (vía window.*) y los paneles de UI.
(function () {
  "use strict";

  // ---- Wah-wah ----
  function setWahWahEnabled(enabled) {
    state.wahWah.enabled = enabled;
    if (wahWahEffectInstance) wahWahEffectInstance.setActive(enabled);
  }

  function setWahWahMode(mode) {
    state.wahWah.mode = mode;
    if (wahWahEffectInstance) wahWahEffectInstance.setMode(mode);
  }

  function setWahWahPosition(position) {
    state.wahWah.position = position;
    if (wahWahEffectInstance) wahWahEffectInstance.setPosition(position);
  }

  function setWahWahLfoRate(rate) {
    state.wahWah.lfoRate = rate;
    if (wahWahEffectInstance) wahWahEffectInstance.setLfoRate(rate);
  }

  function setWahWahLfoDepth(depth) {
    state.wahWah.lfoDepth = depth;
    if (wahWahEffectInstance) wahWahEffectInstance.setLfoDepth(depth);
  }

  function setWahWahResonance(resonance) {
    state.wahWah.resonance = resonance;
    if (wahWahEffectInstance) wahWahEffectInstance.setResonance(resonance);
  }

  // ---- Pitch shifter ----
  function setPitchShifterEnabled(enabled) {
    state.pitchShifter.enabled = enabled;
    if (pitchShifterEffectInstance) pitchShifterEffectInstance.setActive(enabled);
  }

  function setPitchShifterSemitones(semitones) {
    state.pitchShifter.semitones = semitones;
    if (pitchShifterEffectInstance) pitchShifterEffectInstance.setSemitones(semitones);
  }

  function setPitchShifterMode(mode) {
    state.pitchShifter.mode = mode;
    if (pitchShifterEffectInstance) pitchShifterEffectInstance.setMode(mode);
  }

  function setPitchShifterMix(mix) {
    state.pitchShifter.mix = mix;
    if (pitchShifterEffectInstance) pitchShifterEffectInstance.setMix(mix);
  }

  window.setWahWahEnabled = setWahWahEnabled;
  window.setWahWahMode = setWahWahMode;
  window.setWahWahPosition = setWahWahPosition;
  window.setWahWahLfoRate = setWahWahLfoRate;
  window.setWahWahLfoDepth = setWahWahLfoDepth;
  window.setWahWahResonance = setWahWahResonance;
  window.setPitchShifterEnabled = setPitchShifterEnabled;
  window.setPitchShifterSemitones = setPitchShifterSemitones;
  window.setPitchShifterMode = setPitchShifterMode;
  window.setPitchShifterMix = setPitchShifterMix;
})();
