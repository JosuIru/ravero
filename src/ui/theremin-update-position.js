/**
 * AUTO-MIGRATED: updateThereminFromPosition (Fase 3)
 */
(function() {
  'use strict';

  function updateThereminFromPosition(normalizedX, normalizedY) {
    if (!thereminState.active || !thereminState.oscillator) return;
  
    // SINCRONIZACIÓN: Solo sonar si hay clip activo en el arrangement
    if (state.autoComposerEnabled && !canExpressiveInstrumentPlay("theremin")) {
      // Silenciar suavemente si no hay clip
      if (thereminState.gainNode && audioCtx) {
        thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      }
      return;
    }
  
    const baseMidi = thereminState.baseMidi;
    const rangeInSemitones = thereminState.rangeOctaves * 12;
    let targetMidi = baseMidi + normalizedX * rangeInSemitones;
    if (thereminState.edgeInfinite) {
      // Fuera del canvas vertical: extiende expresividad en semitonos.
      const verticalLift = clamp(-normalizedY * 12, -24, 24);
      targetMidi += verticalLift;
    }
    if (thereminState.quantize) {
      targetMidi = quantizeToScaleTheremin(Math.round(targetMidi), thereminState.scale);
    }
  
    const targetFreq = clamp(midiToFrequency(targetMidi), 20, 6000);
    const yForAmp = thereminState.edgeInfinite ? clamp(normalizedY, -1.25, 2.25) : normalizedY;
    const rawAmp = clamp(1 - yForAmp, 0, 2.25);
    const targetVol = clamp(Math.pow(rawAmp, 1.8), 0, 1.35) * thereminState.outputLevel;
  
    thereminState.currentFreq = targetFreq;
    thereminState.currentVol = targetVol;
  
    const currentTime = audioCtx.currentTime;
    thereminState.oscillator.frequency.setTargetAtTime(targetFreq, currentTime, thereminState.glideTime);
    thereminState.gainNode.gain.setTargetAtTime(targetVol, currentTime, 0.03);
    if (thereminState.filterNode) {
      const cutoffDrive = thereminState.edgeInfinite
        ? clamp(1 - normalizedY, 0, 1.8)
        : clamp(1 - normalizedY, 0, 1);
      const cutoff = 1200 + cutoffDrive * (thereminState.edgeInfinite ? 4200 : 2600);
      thereminState.filterNode.frequency.setTargetAtTime(cutoff, currentTime, 0.04);
    }
  
    const freqText = `Freq: ${Math.round(targetFreq)} Hz`;
    const volText = `Vol: ${Math.round(targetVol * 100)}%`;
    if (freqText !== thereminState.lastFreqReadout) {
      const freqEl = document.getElementById("thereminFreq");
      if (freqEl) freqEl.textContent = freqText;
      thereminState.lastFreqReadout = freqText;
    }
    if (volText !== thereminState.lastVolReadout) {
      const volEl = document.getElementById("thereminVol");
      if (volEl) volEl.textContent = volText;
      thereminState.lastVolReadout = volText;
    }
  }

  window.updateThereminFromPosition = updateThereminFromPosition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateThereminFromPosition cargado');
})();
