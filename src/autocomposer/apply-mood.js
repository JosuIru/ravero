/**
 * AUTO-COMPOSER — Mood (Fase 1) · app.js:28253
 * Variaciones periodicas en EQ/drive/sidechain/reverb basadas en sliders de mood.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 8 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-mood') : Math.random());

  function applyAutoComposerMood(intensity) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const fxReverbWet = window.fxReverbWet;

    const moodHappy = clamp(Number(state.autoComposerMoodHappy) || 0.5, 0, 1);
    const moodBright = clamp(Number(state.autoComposerMoodBright) || 0.5, 0, 1);
    const moodAggro = clamp(Number(state.autoComposerMoodAggro) || 0.5, 0, 1);
    const moodMelodic = clamp(Number(state.autoComposerMoodMelodic) || 0.5, 0, 1);

    const deviation = Math.abs(moodHappy - 0.5) + Math.abs(moodBright - 0.5)
      + Math.abs(moodAggro - 0.5) + Math.abs(moodMelodic - 0.5);
    if (deviation < 0.04) return 0;

    let actions = 0;
    const effectStrength = clamp(0.65 + intensity * 0.6, 0.65, 1.25);

    if (tiradaDelCompas() < 0.45 * effectStrength) {
      const eqHigh = document.getElementById('masterEqHigh');
      if (eqHigh) {
        const baseTarget = -4 + moodBright * 8;
        const variation = (tiradaDelCompas() - 0.5) * 1.5;
        const current = parseFloat(eqHigh.value) || 0;
        eqHigh.value = String(clamp(lerp(current, baseTarget + variation, 0.4), -6, 6));
        state.masterEqHigh = parseFloat(eqHigh.value);
        eqHigh.dispatchEvent(new Event('input', { bubbles: true }));
        actions += 1;
      }
    }

    if (tiradaDelCompas() < 0.3 * effectStrength) {
      const driveInput = document.getElementById('drive');
      if (driveInput) {
        const baseTarget = moodAggro * 0.85;
        const variation = (tiradaDelCompas() - 0.5) * 0.15;
        const current = parseFloat(driveInput.value) || 0;
        driveInput.value = String(clamp(lerp(current, baseTarget + variation, 0.35), 0, 1));
        state.drive = parseFloat(driveInput.value);
        driveInput.dispatchEvent(new Event('input', { bubbles: true }));
        actions += 1;
      }
    }

    if (tiradaDelCompas() < 0.25 * effectStrength) {
      const sidechainInput = document.getElementById('sidechain');
      if (sidechainInput) {
        const baseTarget = 0.1 + moodAggro * 0.75;
        const variation = (tiradaDelCompas() - 0.5) * 0.12;
        const current = parseFloat(sidechainInput.value) || 0.5;
        sidechainInput.value = String(clamp(lerp(current, baseTarget + variation, 0.3), 0, 1));
        state.sidechain = parseFloat(sidechainInput.value);
        sidechainInput.dispatchEvent(new Event('input', { bubbles: true }));
        actions += 1;
      }
    }

    if (tiradaDelCompas() < 0.2 * effectStrength) {
      const reverbReturn = document.getElementById('returnReverbLevel');
      if (reverbReturn) {
        const baseTarget = 0.75 - moodBright * 0.55;
        const variation = (tiradaDelCompas() - 0.5) * 0.1;
        const current = parseFloat(reverbReturn.value) || 0.4;
        reverbReturn.value = String(clamp(lerp(current, baseTarget + variation, 0.25), 0, 1));
        state.returnReverbLevel = parseFloat(reverbReturn.value);
        if (fxReverbWet) (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxReverbWet.gain, state.returnReverbLevel, window.audioCtx) : (fxReverbWet.gain.value = state.returnReverbLevel));
        reverbReturn.dispatchEvent(new Event('input', { bubbles: true }));
        actions += 1;
      }
    }

    return actions;
  }

  window.applyAutoComposerMood = applyAutoComposerMood;
  console.log('[AutoComposer.ApplyMood] Modulo cargado');
})();
