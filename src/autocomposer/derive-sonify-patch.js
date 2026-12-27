/**
 * AUTO-MIGRATED: deriveSonifyPatch (Fase 3)
 */
(function() {
  'use strict';

  function deriveSonifyPatch(colorHex, material, vibe, materialB = "none", morph = 0, macro = 0.58) {
    const { r, g, b } = hexToRgb(colorHex);
    const { h, s, v } = rgbToHsv(r, g, b);
    const hueNorm = h / 360;
    const hueProfile = getHueProfile(h);
    const morphAmount = clamp(morph, 0, 1);
    const macroAmount = clamp(macro, 0, 1);
    const profiles = {
      metal: { preset: "infernalbass", fuzz: 0.34, dirt: 0.52, fold: 0.44, crush: 0.4, ring: 0.42, disperse: 0.2, reverb: 0.18, spread: 10, lfoRate: 5.6, lfoDepth: 0.22, mode: "mono" },
      glass: { preset: "flute", fuzz: 0.12, dirt: 0.14, fold: 0.12, crush: 0.1, ring: 0.28, disperse: 0.46, reverb: 0.5, spread: 18, lfoRate: 4.4, lfoDepth: 0.18, mode: "poly" },
      wood: { preset: "guitar", fuzz: 0.26, dirt: 0.42, fold: 0.3, crush: 0.24, ring: 0.3, disperse: 0.24, reverb: 0.24, spread: 16, lfoRate: 2.6, lfoDepth: 0.13, mode: "mono" },
      stone: { preset: "organ", fuzz: 0.3, dirt: 0.36, fold: 0.4, crush: 0.34, ring: 0.22, disperse: 0.16, reverb: 0.16, spread: 12, lfoRate: 1.9, lfoDepth: 0.1, mode: "mono" },
      plasma: { preset: "darkpad", fuzz: 0.22, dirt: 0.3, fold: 0.26, crush: 0.2, ring: 0.56, disperse: 0.62, reverb: 0.58, spread: 30, lfoRate: 7.8, lfoDepth: 0.35, mode: "poly" },
    };
    const pA = profiles[material] || profiles.metal;
    const pB = profiles[materialB] || pA;
    const p = {
      preset: morphAmount < 0.5 ? pA.preset : pB.preset,
      fuzz: lerp(pA.fuzz, pB.fuzz, morphAmount),
      dirt: lerp(pA.dirt, pB.dirt, morphAmount),
      fold: lerp(pA.fold, pB.fold, morphAmount),
      crush: lerp(pA.crush, pB.crush, morphAmount),
      ring: lerp(pA.ring, pB.ring, morphAmount),
      disperse: lerp(pA.disperse, pB.disperse, morphAmount),
      reverb: lerp(pA.reverb, pB.reverb, morphAmount),
      spread: lerp(pA.spread, pB.spread, morphAmount),
      lfoRate: lerp(pA.lfoRate, pB.lfoRate, morphAmount),
      lfoDepth: lerp(pA.lfoDepth, pB.lfoDepth, morphAmount),
      mode: morphAmount < 0.5 ? pA.mode : pB.mode,
    };
    const huePresetWeight = 0.55 + s * 0.45;
    const hueSelector = ((h + Math.round(vibe * 100) + Math.round(morphAmount * 55)) % 100) / 100;
    const selectedPreset = hueSelector < huePresetWeight ? hueProfile.preset : p.preset;
    sonifyBaseFrequency = 32 + hueNorm * 860 + (1 - v) * 90 + vibe * 120 + morphAmount * 80;
    const hueDrive = 6 + Math.abs(0.5 - hueNorm) * 16;
    const macroPush = 0.8 + macroAmount * 0.7;
    const macroCalm = 1 - macroAmount * 0.35;
    return {
      bpm: Math.round(82 + vibe * 86 + Math.abs(0.5 - hueNorm) * 10 + macroAmount * 10),
      instrumentPreset: selectedPreset,
      instrumentOctave: Math.max(2, Math.min(6, hueProfile.octave + (v > 0.75 ? 1 : 0) - (v < 0.25 ? 1 : 0))),
      instrumentSpread: Math.round(Math.max(0, (p.spread + hueProfile.spread + s * 10) * macroPush)),
      instrumentReverb: Math.min(0.8, Math.max(0.05, (p.reverb + hueProfile.reverb + v * 0.1) * macroCalm)),
      instrumentDistort: Math.min(1, (p.dirt + vibe * 0.25 + (1 - v) * 0.18 + Math.abs(0.5 - hueNorm) * 0.14) * macroPush),
      instrumentFold: Math.min(1, (p.fold + vibe * 0.25 + Math.abs(0.5 - hueNorm) * 0.2) * macroPush),
      instrumentCrush: Math.min(1, (p.crush + hueProfile.crush + (1 - v) * 0.24) * macroPush),
      instrumentRing: Math.min(1, p.ring + hueProfile.ring + s * 0.24 + macroAmount * 0.14),
      instrumentDisperse: Math.min(1, p.disperse + (1 - s) * 0.24 + morphAmount * 0.2),
      instrumentLfoRate: p.lfoRate + hueNorm * 4.4 + vibe * 1.4 + macroAmount * 1.6,
      instrumentLfoDepth: Math.min(1, p.lfoDepth + s * 0.22 + Math.abs(0.5 - hueNorm) * 0.24 + macroAmount * 0.1),
      instrumentGlide: material === "plasma" || materialB === "plasma" ? 0.12 : 0.04 + vibe * 0.08 + morphAmount * 0.04,
      voiceMode: p.mode,
      chordMode: material === "plasma" || materialB === "plasma" ? "minor" : hueProfile.chord,
      arpRate: material === "plasma" || materialB === "plasma" ? "1/16" : hueProfile.arp,
      masterFuzz: Math.min(1, (p.fuzz + vibe * 0.15) * macroPush),
      drive: Math.round(8 + vibe * 16 + s * 5 + hueDrive + macroAmount * 6),
      sidechain: Math.max(0.1, Math.min(0.85, 0.22 + vibe * 0.45)),
      hueName: hueProfile.name,
      hue: h,
      morph: morphAmount,
      macro: macroAmount,
      materialA: material,
      materialB,
    };
  }

  window.deriveSonifyPatch = deriveSonifyPatch;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] deriveSonifyPatch cargado');
})();
