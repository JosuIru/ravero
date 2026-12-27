/**
 * AUTO-COMPOSER — Band Realism (Fase 1) · app.js:27032
 * Aplica swing/humanize/vol/melody range + ajustes de sampler real segun genero de banda.
 */
(function() {
  'use strict';

  function applyAutoComposerBandRealism(genreKey, intensity, sectionName = 'loop') {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    const REAL_BAND_FEEL = window.AUTO_COMPOSER_REAL_BAND_FEEL || {};
    const REAL_BAND_SECTION_FEEL = window.AUTO_COMPOSER_REAL_BAND_SECTION_FEEL || {};
    const REAL_SAMPLER_BANKS = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getRiffProfile = window.getAutoComposerRiffProfile || (() => ({ accentMul: 1 }));
    const nudgeRangeValueWithInput = window.nudgeRangeValueWithInput || (() => false);
    const instrumentBus = window.instrumentBus;

    if (!REAL_BAND_GENRES.has(genreKey)) return 0;
    const profile = REAL_BAND_FEEL[genreKey];
    if (!profile) return 0;
    const sectionKey = getSectionKey(sectionName);
    const sectionFeel = REAL_BAND_SECTION_FEEL[sectionKey] || REAL_BAND_SECTION_FEEL.loop || {};
    const riff = getRiffProfile(genreKey);
    const smooth = 0.45 + clamp(Number(intensity) || 0, 0, 1) * 0.35;
    let actions = 0;

    const targetSwing = clamp(profile.swing * (sectionFeel.swingMul ?? 1), 0.02, 0.28);
    const targetHumanize = clamp(profile.humanize * (sectionFeel.humanizeMul ?? 1), 0.01, 0.18);
    const targetVol = clamp(
      profile.instrumentVol * (sectionFeel.volMul ?? 1)
        * (genreKey === 'rock' || genreKey === 'metal' || genreKey === 'pop' || genreKey === 'reggae' || genreKey === 'ska'
          ? (0.94 + riff.accentMul * 0.08)
          : 1),
      0.55,
      0.92,
    );
    const targetMelodyRange = genreKey === 'punk'
      ? 8
      : (genreKey === 'rock' ? 9 : (genreKey === 'reggae' ? 7 : (genreKey === 'ska' ? 8 : 11)));
    const targetMelodyAmount = genreKey === 'punk'
      ? 0.5
      : (genreKey === 'rock' ? 0.52 : (genreKey === 'reggae' ? 0.44 : (genreKey === 'ska' ? 0.46 : 0.58)));
    if (nudgeRangeValueWithInput('swing', targetSwing, 0.012 * smooth)) actions += 1;
    if (nudgeRangeValueWithInput('humanize', targetHumanize, 0.01 * smooth)) actions += 1;
    if (nudgeRangeValueWithInput('instrumentVol', targetVol, 0.02 * smooth)) {
      const volInput = document.getElementById('instrumentVol');
      const nextVol = volInput ? Number(volInput.value) : targetVol;
      if (typeof setInstrumentVolume === "function") setInstrumentVolume(nextVol);
      else state.instrumentVol = clamp(nextVol, 0, 1);
      actions += 1;
    }
    if (nudgeRangeValueWithInput('autoComposerMelodyRange', targetMelodyRange, 1)) actions += 1;
    if (nudgeRangeValueWithInput('autoComposerMelody', targetMelodyAmount, 0.03 * smooth)) actions += 1;

    const hasRealSamplerLoaded = state.instrumentSamplerBank !== 'none'
      && Object.prototype.hasOwnProperty.call(REAL_SAMPLER_BANKS, state.instrumentSamplerBank)
      && Boolean(window.instrumentSampleBuffer);
    if (!hasRealSamplerLoaded) return actions;

    const targetSampleHumanize = clamp(profile.sample.humanize * (sectionFeel.humanizeMul ?? 1), 0.08, 0.32);
    const targetSampleLength = clamp(profile.sample.length * (sectionFeel.lengthMul ?? 1), 0.48, 0.94);
    const targetSamplePunch = clamp(profile.sample.punch * (sectionFeel.punchMul ?? 1), 0.08, 0.56);
    const targetRoundRobin = Math.max(1, Math.min(6, Math.round(Number(profile.sample.roundRobin) || 3)));

    if (nudgeRangeValueWithInput('instrumentSampleHumanize', targetSampleHumanize, 0.02 * smooth)) {
      const input = document.getElementById('instrumentSampleHumanize');
      state.instrumentSampleHumanize = clamp(Number(input?.value ?? targetSampleHumanize), 0, 1);
      actions += 1;
    }
    if (nudgeRangeValueWithInput('instrumentSampleLength', targetSampleLength, 0.02 * smooth)) {
      const input = document.getElementById('instrumentSampleLength');
      state.instrumentSampleLength = clamp(Number(input?.value ?? targetSampleLength), 0, 1);
      actions += 1;
    }
    if (nudgeRangeValueWithInput('instrumentSamplePunch', targetSamplePunch, 0.018 * smooth)) {
      const input = document.getElementById('instrumentSamplePunch');
      state.instrumentSamplePunch = clamp(Number(input?.value ?? targetSamplePunch), 0, 1);
      actions += 1;
    }
    const rrInput = document.getElementById('instrumentSampleRoundRobin');
    if (rrInput) {
      const current = Math.max(1, Math.min(6, Math.round(Number(rrInput.value) || state.instrumentSampleRoundRobin || 3)));
      if (current !== targetRoundRobin) {
        rrInput.value = String(targetRoundRobin);
        rrInput.dispatchEvent(new Event('input', { bubbles: true }));
        state.instrumentSampleRoundRobin = targetRoundRobin;
        actions += 1;
      }
    }

    return actions;
  }

  window.applyAutoComposerBandRealism = applyAutoComposerBandRealism;
  console.log('[AutoComposer.ApplyBandRealism] Modulo cargado');
})();
