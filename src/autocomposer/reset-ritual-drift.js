/**
 * AUTO-MIGRATED: resetAutoComposerRitualDriftToBaseline (Fase 3)
 */
(function() {
  'use strict';

  function resetAutoComposerRitualDriftToBaseline() {
    state.autoComposerRitualDriftPhase = 0;
    state.autoComposerToneAmount = clamp(Number(state.autoComposerRitualBaseToneAmount) || 0.78, 0, 1);
    const toneInput = document.getElementById("autoComposerToneAmount");
    if (toneInput) toneInput.value = String(state.autoComposerToneAmount);
    state.instrumentReverb = clamp(Number(state.autoComposerRitualBaseInstrumentReverb) || 0.22, 0, 0.8);
    const instrumentReverbInput = document.getElementById("instrumentReverb");
    if (instrumentReverbInput) instrumentReverbInput.value = String(state.instrumentReverb);
    if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;
    setReturnLevels(
      clamp(Number(state.autoComposerRitualBaseDelay) || 0.35, 0, 1),
      clamp(Number(state.autoComposerRitualBaseReverb) || 0.4, 0, 1),
    );
    const delayInput = document.getElementById("returnDelayLevel");
    const reverbInput = document.getElementById("returnReverbLevel");
    if (delayInput) delayInput.value = String(state.returnDelayLevel);
    if (reverbInput) reverbInput.value = String(state.returnReverbLevel);
    applyAutoComposerGenreVoicing(state.autoComposerGenre, 1);
  }

  window.resetAutoComposerRitualDriftToBaseline = resetAutoComposerRitualDriftToBaseline;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resetAutoComposerRitualDriftToBaseline cargado');
})();
