/**
 * AUTO-MIGRATED: updateSawBladeFromPosition (Fase 3)
 */
(function() {
  'use strict';

  function updateSawBladeFromPosition(normalizedX, normalizedY, trigger = false) {
    if (!sawBladeState.active) return;
    if (!sawBladeState.noiseSource) initSawBlade();
    if (!audioCtx || !sawBladeState.outputGain || !sawBladeState.exciterGain) return;
  
    // SINCRONIZACIÓN: Solo sonar si hay clip activo en el arrangement
    if (state.autoComposerEnabled && !canExpressiveInstrumentPlay("sawblade")) {
      // Silenciar suavemente si no hay clip
      sawBladeState.outputGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
      return;
    }
  
    const baseMidi = sawBladeState.baseMidi;
    const rangeSemitones = sawBladeState.rangeOctaves * 12;
    const targetMidi = baseMidi + normalizedX * rangeSemitones;
    const targetFreq = clamp(midiToFrequency(targetMidi), 30, 3200);
    const pressure = clamp(1 - normalizedY, 0, 1);
    sawBladeState.lastNormX = normalizedX;
    sawBladeState.lastNormY = normalizedY;
  
    sawBladeState.currentFreq = targetFreq;
    sawBladeState.currentPressure = pressure;
    updateSawBladeNodesFromState(targetFreq);
  
    const now = audioCtx.currentTime;
    if (sawBladeState.toneOsc) {
      sawBladeState.toneOsc.frequency.setTargetAtTime(targetFreq, now, 0.02);
    }
    if (sawBladeState.toneGain) {
      const toneLevel = clamp(0.06 + pressure * 0.28, 0.04, 0.46);
      sawBladeState.toneGain.gain.setTargetAtTime(toneLevel, now, 0.03);
    }
    if (sawBladeState.mode === "mallet") {
      if (trigger) {
        triggerSawBladeStrike(pressure);
      } else {
        sawBladeState.exciterGain.gain.setTargetAtTime(0.0001, now, 0.02);
        sawBladeState.outputGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }
    } else {
      const exciteAmount = clamp((0.01 + pressure * 0.1) * (0.52 + sawBladeState.brightness * 0.48), 0.0001, 0.12);
      const outAmount = clamp(Math.pow(pressure, 1.1) * sawBladeState.outputLevel, 0, 1);
      sawBladeState.exciterGain.gain.setTargetAtTime(exciteAmount, now, 0.025);
      sawBladeState.outputGain.gain.setTargetAtTime(outAmount, now, 0.035);
    }
    updateSawBladeReadout();
  }

  window.updateSawBladeFromPosition = updateSawBladeFromPosition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateSawBladeFromPosition cargado');
})();
