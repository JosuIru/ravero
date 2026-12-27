/**
 * AUTO-COMPOSER — Vocal Timbre Shaping (Fase 1) · app.js:27840
 * Ajusta parametros de sintesis/sampler del instrumento para emular prosodia vocal.
 */
(function() {
  'use strict';

  const PROFILE_BY_MODE = {
    hum: { lfoDepth: 0.22, lfoRate: 0.34, reverb: 0.34, spread: 0.44, fold: 0.2, distort: 0.12, crush: 0.08 },
    ooh: { lfoDepth: 0.3, lfoRate: 0.46, reverb: 0.4, spread: 0.52, fold: 0.24, distort: 0.14, crush: 0.1 },
    ahh: { lfoDepth: 0.36, lfoRate: 0.56, reverb: 0.46, spread: 0.58, fold: 0.28, distort: 0.16, crush: 0.12 },
  };

  function applyAutoComposerVocalTimbreShaping(intensity, options = {}) {
    const state = window.state || {};
    if (!state.autoComposerEnabled || !state.playing) return 0;

    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const nudgeRangeValueWithInput = window.nudgeRangeValueWithInput || (() => false);
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);

    const startupWarmupActive = Boolean(options.startupWarmupActive);
    if (startupWarmupActive) return 0;
    const vocalBars = Math.max(0, Number(state.autoComposerVocalLayerBarsLeft) || 0);
    const mode = String(state.autoComposerVocalLayerMode || 'hum');
    const role = String(state.autoComposerVocalPhraseRole || 'call');
    const intent = String(state.autoComposerVocalIntent || 'question');
    const shapingActive = vocalBars > 0;
    const isPhraseBoundary = Boolean(options.isPhraseBoundary);
    const level = clamp(Number(intensity) || Number(state.autoComposerIntensity) || 0.55, 0, 1);

    const nudge = (id, target, step) => (nudgeRangeValueWithInput(id, target, step) ? 1 : 0);
    let actions = 0;

    if (!shapingActive) {
      if (isPhraseBoundary) {
        actions += nudge('instrumentLfoDepth', 0.12, 0.05);
        actions += nudge('instrumentLfoRate', 0.28, 0.06);
        actions += nudge('instrumentReverb', 0.22, 0.04);
        actions += nudge('instrumentSpread', 0.28, 0.05);
        actions += nudge('instrumentFold', 0.16, 0.05);
        actions += nudge('instrumentDistort', 0.14, 0.05);
        actions += nudge('instrumentCrush', 0.12, 0.04);
      }
      return actions;
    }

    const profile = PROFILE_BY_MODE[mode] || PROFILE_BY_MODE.hum;
    const energy = getEnergy01();
    const amount = clamp(0.72 + energy * 0.24 + level * 0.2, 0.72, 1.24);
    const clipNotes = Array.isArray(state.clipNotes) ? state.clipNotes : [];
    const voicedSteps = clipNotes.filter((note) => note && typeof note === 'object' && note.syllable);
    const syllableCounts = voicedSteps.reduce((acc, note) => {
      const syl = String(note.syllable || '').toLowerCase();
      acc[syl] = (acc[syl] || 0) + 1;
      return acc;
    }, {});
    const ahEnergy = (syllableCounts.ah || 0) + (syllableCounts.oh || 0);
    const humEnergy = (syllableCounts.mm || 0) + (syllableCounts.nn || 0) + (syllableCounts.ng || 0);
    const ooEnergy = (syllableCounts.oo || 0) + (syllableCounts.eh || 0);
    const totalSyl = Math.max(1, ahEnergy + humEnergy + ooEnergy);
    const ahRatio = ahEnergy / totalSyl;
    const humRatio = humEnergy / totalSyl;
    const ooRatio = ooEnergy / totalSyl;
    const spreadHintAvg = clamp(
      voicedSteps.reduce((acc, note) => acc + (Number(note.spreadHint) || 1), 0) / Math.max(1, voicedSteps.length),
      0.72,
      1.18,
    );
    const prosodyAvg = clamp(
      voicedSteps.reduce((acc, note) => acc + (Number(note.prosodyIntensity) || 1), 0) / Math.max(1, voicedSteps.length),
      0.72,
      1.24,
    );
    const roleMul = role === 'resp' ? 0.92 : 1.06;
    const intentPresenceMul = intent === 'exclaim'
      ? 1.12
      : (intent === 'cadence' ? 0.9 : (intent === 'answer' ? 0.94 : 1));

    actions += nudge('instrumentLfoDepth', clamp(profile.lfoDepth * amount * (0.92 + ooRatio * 0.24) * (0.92 + (prosodyAvg - 1) * 0.3), 0.05, 0.68), 0.04);
    actions += nudge('instrumentLfoRate', clamp(profile.lfoRate * (0.9 + level * 0.28) * roleMul * (intent === 'question' ? 1.06 : 0.96), 0.05, 1.2), 0.05);
    actions += nudge('instrumentReverb', clamp(profile.reverb * (0.9 + (1 - energy) * 0.24) * (0.9 + humRatio * 0.2), 0.08, 0.7), 0.035);
    actions += nudge('instrumentSpread', clamp(profile.spread * (0.9 + level * 0.18) * (0.88 + ahRatio * 0.28) * spreadHintAvg, 0.08, 0.88), 0.045);
    actions += nudge('instrumentFold', clamp(profile.fold * (0.86 + level * 0.2) * (0.9 + ahRatio * 0.18) * intentPresenceMul, 0.05, 0.5), 0.035);
    actions += nudge('instrumentDistort', clamp(profile.distort * (0.84 + level * 0.16) * (0.9 + ahRatio * 0.22) * intentPresenceMul, 0.02, 0.34), 0.03);
    actions += nudge('instrumentCrush', clamp(profile.crush * (0.9 + level * 0.14) * (0.88 + ooRatio * 0.2), 0.01, 0.26), 0.025);
    actions += nudge('instrumentSampleLength', clamp(0.54 + humRatio * 0.2 + ooRatio * 0.1 - ahRatio * 0.08 + (intent === 'cadence' ? 0.08 : 0) + (prosodyAvg - 1) * 0.06, 0.28, 0.92), 0.035);
    actions += nudge('instrumentSamplePunch', clamp(0.46 + ahRatio * 0.22 + (role === 'call' ? 0.08 : 0) + (intent === 'exclaim' ? 0.08 : 0), 0.2, 0.9), 0.03);
    actions += nudge('instrumentSampleHumanize', clamp(0.34 + ooRatio * 0.12 + humRatio * 0.1, 0.1, 0.78), 0.03);
    return actions;
  }

  window.applyAutoComposerVocalTimbreShaping = applyAutoComposerVocalTimbreShaping;
  console.log('[AutoComposer.ApplyVocalTimbreShaping] Modulo cargado');
})();
