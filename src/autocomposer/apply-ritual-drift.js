/**
 * AUTO-COMPOSER — Ritual Drift (Fase 1) · app.js:30214
 * Modula lentamente parametros del instrumento y del master con ondas sinusoidales.
 */
(function() {
  'use strict';

  function applyAutoComposerRitualDrift(intensity, stability) {
    const state = window.state || {};
    if (!state.autoComposerRitualDriftMode) return false;

    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const instrumentReverbSend = window.instrumentReverbSend;
    const applyGenreVoicing = window.applyAutoComposerGenreVoicing;
    const setReturnLevels = window.setReturnLevels;

    const depth = clamp(Number(state.autoComposerRitualDriftDepth) || 0.38, 0, 1);
    const speed = 0.2 + (1 - stability) * 0.14 + intensity * 0.05;
    state.autoComposerRitualDriftPhase += speed;

    const wave = Math.sin(state.autoComposerRitualDriftPhase);
    const waveB = Math.sin(state.autoComposerRitualDriftPhase * 0.61 + 1.4);
    const waveC = Math.sin(state.autoComposerRitualDriftPhase * 0.38 + 2.7);
    const waveD = Math.sin(state.autoComposerRitualDriftPhase * 0.82 + 0.5);

    const toneDelta = wave * 0.08 * depth;
    state.autoComposerToneAmount = clamp(state.autoComposerToneAmount + toneDelta, 0.2, 0.95);
    if (typeof applyGenreVoicing === 'function') applyGenreVoicing(state.autoComposerGenre, 0.12 * depth);

    const reverbDelta = waveB * 0.06 * depth;
    state.instrumentReverb = clamp(state.instrumentReverb + reverbDelta, 0.05, 0.78);
    const instrumentReverbInput = document.getElementById('instrumentReverb');
    if (instrumentReverbInput) instrumentReverbInput.value = String(state.instrumentReverb);
    if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;

    const delayDelta = wave * 0.045 * depth;
    const delayTarget = clamp(state.returnDelayLevel + delayDelta, 0.04, 0.82);
    const reverbTarget = clamp(state.returnReverbLevel + reverbDelta * 0.8, 0.06, 0.86);
    if (typeof setReturnLevels === 'function') setReturnLevels(delayTarget, reverbTarget);
    const delayInput = document.getElementById('returnDelayLevel');
    const reverbInput = document.getElementById('returnReverbLevel');
    if (delayInput) delayInput.value = String(state.returnDelayLevel);
    if (reverbInput) reverbInput.value = String(state.returnReverbLevel);

    const swingDelta = waveC * 0.025 * depth;
    const swingInput = document.getElementById('swing');
    if (swingInput) {
      state.swing = clamp((state.swing ?? 0.12) + swingDelta, 0.02, 0.4);
      swingInput.value = String(state.swing);
      swingInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const scDelta = waveD * 0.04 * depth;
    const scInput = document.getElementById('sidechain');
    if (scInput) {
      state.sidechainAmount = clamp((state.sidechainAmount ?? 0.55) + scDelta, 0.15, 0.9);
      scInput.value = String(state.sidechainAmount);
      scInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const eqDelta = waveB * 1.5 * depth;
    const eqLowInput = document.getElementById('masterEqLow');
    const eqHighInput = document.getElementById('masterEqHigh');
    if (eqLowInput && state.masterEqEnabled) {
      const current = Number(eqLowInput.value) || 0;
      eqLowInput.value = String(clamp(current + eqDelta * 0.5, -8, 8));
      eqLowInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (eqHighInput && state.masterEqEnabled) {
      const current = Number(eqHighInput.value) || 0;
      eqHighInput.value = String(clamp(current - eqDelta * 0.3, -6, 6));
      eqHighInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const lfoDelta = waveC * 0.06 * depth;
    const lfoDepthInput = document.getElementById('instrumentLfoDepth');
    if (lfoDepthInput) {
      state.instrumentLfoDepth = clamp((state.instrumentLfoDepth ?? 0.22) + lfoDelta, 0.05, 0.6);
      lfoDepthInput.value = String(state.instrumentLfoDepth);
      lfoDepthInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    return true;
  }

  window.applyAutoComposerRitualDrift = applyAutoComposerRitualDrift;
  console.log('[AutoComposer.ApplyRitualDrift] Modulo cargado');
})();
