/**
 * AUTO-COMPOSER — Mood Immediate (Fase 1) · app.js:27200
 * Aplica cambios inmediatos a multiples sistemas cuando el usuario mueve sliders de mood.
 */
(function() {
  'use strict';

  function applyAutoComposerMoodImmediate() {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const TRACKS = window.TRACKS || [];
    const limits = window.AUTO_DJ_SAFE_LIMITS || { eqBoost: 3, returnReverb: 0.5, returnDelay: 0.4, drive: 0.55, fuzz: 0.35, sidechain: 0.75, masterComp: 0.72, kickBoom: 0.75 };
    const fxReverbWet = window.fxReverbWet;
    const fxDelayWet = window.fxDelayWet;
    const instrumentBus = window.instrumentBus;

    const moodHappy = clamp(Number(state.autoComposerMoodHappy) || 0.5, 0, 1);
    const moodBright = clamp(Number(state.autoComposerMoodBright) || 0.5, 0, 1);
    const moodAggro = clamp(Number(state.autoComposerMoodAggro) || 0.5, 0, 1);
    const moodMelodic = clamp(Number(state.autoComposerMoodMelodic) || 0.5, 0, 1);
    const moodEnergy = clamp(Number(state.autoComposerMoodEnergy) || 0.5, 0, 1);
    const moodSpace = clamp(Number(state.autoComposerMoodSpace) || 0.5, 0, 1);

    const scaleSelect = document.getElementById('autoComposerScale');
    if (scaleSelect && !state.autoComposerCeremonyMode) {
      let targetScale;
      if (moodHappy > 0.7) targetScale = 'major';
      else if (moodHappy > 0.55) targetScale = 'mixolydian';
      else if (moodHappy < 0.3) targetScale = 'phrygian';
      else if (moodHappy < 0.45) targetScale = 'minor';
      if (targetScale) {
        const options = Array.from(scaleSelect.options || []);
        const matchOpt = options.find((o) => o.value === targetScale);
        if (matchOpt && scaleSelect.value !== targetScale) {
          scaleSelect.value = matchOpt.value;
          if (typeof window.setAutoComposerScale === 'function') window.setAutoComposerScale(matchOpt.value);
          // El mood es una acción EXPLÍCITA (setup/receta/canción completa): su escala
          // pasa a ser la DE LA CANCIÓN. Sin esto, el scale-lock de run-bar revertía el
          // mood a la songScale del reroll anterior y ambos se peleaban por frases.
          state.autoComposerSongScale = matchOpt.value;
        }
      }
    }

    const swingInput = document.getElementById('swing');
    if (swingInput) {
      swingInput.value = String(clamp(0.02 + moodHappy * 0.28, 0, 0.35));
      state.swing = parseFloat(swingInput.value);
      swingInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const humanizeInput = document.getElementById('humanize');
    if (humanizeInput) {
      humanizeInput.value = String(clamp(moodHappy * 0.3, 0, 0.5));
      state.humanize = parseFloat(humanizeInput.value);
      humanizeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const eqHigh = document.getElementById('masterEqHigh');
    if (eqHigh) {
      eqHigh.value = String(clamp(-2.5 + moodBright * 5, -limits.eqBoost, limits.eqBoost));
      state.masterEqHigh = parseFloat(eqHigh.value);
      eqHigh.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const eqLow = document.getElementById('masterEqLow');
    if (eqLow) {
      eqLow.value = String(clamp(2.5 - moodBright * 4, -limits.eqBoost, limits.eqBoost));
      state.masterEqLow = parseFloat(eqLow.value);
      eqLow.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const eqMid = document.getElementById('masterEqMid');
    if (eqMid) {
      eqMid.value = String(clamp(-1 + moodBright * 2, -limits.eqBoost, limits.eqBoost));
      state.masterEqMid = parseFloat(eqMid.value);
      eqMid.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const reverbReturn = document.getElementById('returnReverbLevel');
    if (reverbReturn) {
      reverbReturn.value = String(clamp(0.15 + (1 - moodBright) * 0.35, 0.1, limits.returnReverb));
      state.returnReverbLevel = parseFloat(reverbReturn.value);
      if (fxReverbWet) (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxReverbWet.gain, state.returnReverbLevel, window.audioCtx) : (fxReverbWet.gain.value = state.returnReverbLevel));
      reverbReturn.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const delayReturn = document.getElementById('returnDelayLevel');
    if (delayReturn) {
      delayReturn.value = String(clamp(0.1 + (1 - moodBright) * 0.3, 0.05, limits.returnDelay));
      state.returnDelayLevel = parseFloat(delayReturn.value);
      if (fxDelayWet) (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxDelayWet.gain, state.returnDelayLevel, window.audioCtx) : (fxDelayWet.gain.value = state.returnDelayLevel));
      delayReturn.dispatchEvent(new Event('input', { bubbles: true }));
    }

    document.querySelectorAll('.channel .filter').forEach((filterInput) => {
      filterInput.value = String(clamp(3000 + moodBright * 6000, 1500, 10000));
      filterInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const driveInput = document.getElementById('drive');
    if (driveInput) {
      driveInput.value = String(clamp(moodAggro * 0.5, 0, limits.drive || 0.55));
      state.drive = parseFloat(driveInput.value);
      driveInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const fuzzInput = document.getElementById('masterFuzz');
    if (fuzzInput) {
      fuzzInput.value = String(clamp(moodAggro * 0.3, 0, limits.fuzz || 0.35));
      state.masterFuzz = parseFloat(fuzzInput.value);
      fuzzInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const sidechainInput = document.getElementById('sidechain');
    if (sidechainInput) {
      sidechainInput.value = String(clamp(0.25 + moodAggro * 0.45, 0.15, limits.sidechain || 0.75));
      state.sidechain = parseFloat(sidechainInput.value);
      sidechainInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const compInput = document.getElementById('masterComp');
    if (compInput) {
      compInput.value = String(clamp(0.3 + moodAggro * 0.38, 0.2, limits.masterComp || 0.72));
      state.masterComp = parseFloat(compInput.value);
      compInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const kickBoomInput = document.getElementById('kickBoom');
    if (kickBoomInput) {
      kickBoomInput.value = String(clamp(0.35 + moodAggro * 0.35, 0.25, limits.kickBoom || 0.75));
      kickBoomInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const kickTuneInput = document.getElementById('kickTune');
    if (kickTuneInput) {
      kickTuneInput.value = String(clamp(0.6 - moodAggro * 0.35, 0, 1));
      kickTuneInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const chaosInput = document.getElementById('chaos');
    if (chaosInput) {
      chaosInput.value = String(clamp(moodAggro * 0.5, 0, 1));
      state.chaos = parseFloat(chaosInput.value);
      chaosInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const melodyInput = document.getElementById('autoComposerMelody');
    if (melodyInput) {
      melodyInput.value = String(clamp(0.15 + moodMelodic * 0.8, 0, 1));
      state.autoComposerMelody = parseFloat(melodyInput.value);
      melodyInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const rangeInput = document.getElementById('autoComposerMelodyRange');
    if (rangeInput) {
      rangeInput.value = String(clamp(Math.round(4 + moodMelodic * 18), 2, 24));
      state.autoComposerMelodyRange = parseInt(rangeInput.value, 10);
      rangeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const toneInput = document.getElementById('autoComposerToneAmount');
    if (toneInput) {
      toneInput.value = String(clamp(0.3 + moodMelodic * 0.65, 0, 1));
      state.autoComposerToneAmount = parseFloat(toneInput.value);
      toneInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const instVolInput = document.getElementById('instrumentVol');
    if (instVolInput) {
      instVolInput.value = String(clamp(0.4 + moodMelodic * 0.5, 0, 1));
      state.instrumentVol = parseFloat(instVolInput.value);
      if (instrumentBus) instrumentBus.gain.value = state.instrumentVol;
      instVolInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const newTempoRps = 1.0 + moodEnergy * 1.2;
    state.autoComposerTempoRps = newTempoRps;
    state.autoComposerEnergy = clamp(0.28 + moodEnergy * 0.72, 0, 1);
    const densityBoost = 0.2 + moodEnergy * 0.6;
    TRACKS.forEach((track) => {
      const probInput = document.querySelector(`.channel[data-channel="${track}"] .prob`);
      if (probInput) {
        const base = parseFloat(probInput.value) || 0.7;
        probInput.value = String(Math.min(1, base + densityBoost * 0.15));
        probInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    const scInput = document.getElementById('sidechain');
    if (scInput) {
      scInput.value = String(clamp(0.2 + moodEnergy * 0.55, 0.15, 0.85));
      state.sidechain = parseFloat(scInput.value);
      scInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const compInput2 = document.getElementById('masterComp');
    if (compInput2) {
      compInput2.value = String(clamp(0.28 + moodEnergy * 0.32, 0.2, 0.75));
      state.masterComp = parseFloat(compInput2.value);
      compInput2.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const spaceWet = 0.05 + moodSpace * 0.5;
    const spaceDelay = 0.04 + moodSpace * 0.35;
    const reverbReturnSpace = document.getElementById('returnReverbLevel');
    if (reverbReturnSpace) {
      reverbReturnSpace.value = String(clamp(spaceWet, 0.05, 0.6));
      state.returnReverbLevel = parseFloat(reverbReturnSpace.value);
      if (fxReverbWet) (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxReverbWet.gain, state.returnReverbLevel, window.audioCtx) : (fxReverbWet.gain.value = state.returnReverbLevel));
      reverbReturnSpace.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const delayReturnSpace = document.getElementById('returnDelayLevel');
    if (delayReturnSpace) {
      delayReturnSpace.value = String(clamp(spaceDelay, 0.02, 0.45));
      state.returnDelayLevel = parseFloat(delayReturnSpace.value);
      if (fxDelayWet) (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(fxDelayWet.gain, state.returnDelayLevel, window.audioCtx) : (fxDelayWet.gain.value = state.returnDelayLevel));
      delayReturnSpace.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const instrumentReverb = document.getElementById('instrumentReverb');
    if (instrumentReverb) {
      instrumentReverb.value = String(clamp(0.1 + moodSpace * 0.6, 0, 0.8));
      state.instrumentReverb = parseFloat(instrumentReverb.value);
      instrumentReverb.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const spreadInput = document.getElementById('instrumentSpread');
    if (spreadInput) {
      spreadInput.value = String(clamp(6 + moodSpace * 18, 0, 36));
      state.instrumentSpread = parseFloat(spreadInput.value);
      spreadInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const arpRateSelect = document.getElementById('arpRate');
    if (arpRateSelect) {
      let arpValue;
      if (moodMelodic > 0.7) arpValue = '1/2';
      else if (moodMelodic > 0.5) arpValue = '1/4';
      else if (moodMelodic < 0.3) arpValue = '1/16';
      else arpValue = '1/8';
      arpRateSelect.value = arpValue;
      state.arpRate = arpValue;
      arpRateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (moodMelodic < 0.4) {
      TRACKS.forEach((track) => {
        const probInput = document.querySelector(`.channel[data-channel="${track}"] .prob`);
        if (probInput) {
          const currentProb = parseFloat(probInput.value) || 0.8;
          probInput.value = String(Math.min(1, currentProb + (0.4 - moodMelodic) * 0.3));
          probInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
    }

    if (moodMelodic > 0.65 && !state.autoComposerInstrumentEnabled) {
      const instBtn = document.getElementById('autoComposerInstrumentBtn');
      if (instBtn) {
        state.autoComposerInstrumentEnabled = true;
        instBtn.classList.add('active');
        instBtn.textContent = 'Auto instrumento On';
      }
    }
  }

  window.applyAutoComposerMoodImmediate = applyAutoComposerMoodImmediate;
  console.log('[AutoComposer.ApplyMoodImmediate] Modulo cargado');
})();
