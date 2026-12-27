/**
 * Misc FX & Performance - Consolidated module
 * Contains: KILLSWITCH_GENRE_PATTERNS, PERFORMANCE_PROFILE_PRESETS, RIFF_GENRE_PRESETS
 */
(function() {
  'use strict';

  // ========== KILLSWITCH_GENRE_PATTERNS ==========
  const KILLSWITCH_GENRE_PATTERNS = {
    // Crossover funk metal - patrones complejos y sincopados
    metal: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,1,0,0,1,1,0,0], // Básico con variación
        [1,0,0,1,0,0,1,0, 1,0,1,0,0,1,0,1], // Sincopado
        [1,1,1,0,1,1,1,0, 1,0,1,0,1,0,1,0], // Staccato agresivo
      ],
      rate: 16,
      probability: 0.15,
    },
    hardrock: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0], // Básico
        [1,1,0,1,1,0,1,0, 1,1,0,1,1,0,1,0], // Gallop
      ],
      rate: 8,
      probability: 0.1,
    },
    funk: {
      patterns: [
        [1,0,1,1,0,1,0,1, 1,0,1,1,0,1,0,1], // Funky
        [1,1,0,1,0,1,1,0, 1,1,0,1,0,1,1,0], // Syncopated
        [1,0,0,1,1,0,0,1, 1,0,0,1,1,0,0,1], // Offbeat
      ],
      rate: 16,
      probability: 0.2,
    },
    punk: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0], // Simple y directo
        [1,1,1,1,0,0,0,0, 1,1,1,1,0,0,0,0], // On/off por compás
      ],
      rate: 8,
      probability: 0.08,
    },
    rock: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,1,0,0],
      ],
      rate: 8,
      probability: 0.05,
    },
    // Géneros que no usan kill switch típicamente
    reggae: { patterns: [], rate: 8, probability: 0 },
    ska: { patterns: [], rate: 8, probability: 0 },
    blues: { patterns: [], rate: 8, probability: 0 },
    jazz: { patterns: [], rate: 8, probability: 0 },
  };

  // ========== PERFORMANCE_PROFILE_PRESETS ==========
  const PERFORMANCE_PROFILE_PRESETS = {
    ultra: {
      poorFps: 32,
      goodFps: 58,
      poorLagAvg: 24,
      poorLagPeak: 44,
      goodLagAvg: 7,
      goodLagPeak: 16,
      stressTrigger: 5,
      reliefTrigger: 7,
      protectCooldownMs: 3200,
      reliefCooldownMs: 4200,
      minVizQuality: "medium",
      maxVizQuality: "high",
      maxPreviewStride: 2,
      minPreviewStride: 1,
      minParticles: 40,
      particleStepDown: 8,
      particleStepUp: 6,
    },
    balanced: {
      poorFps: 40,
      goodFps: 54,
      poorLagAvg: 14,
      poorLagPeak: 30,
      goodLagAvg: 6,
      goodLagPeak: 14,
      stressTrigger: 3,
      reliefTrigger: 6,
      protectCooldownMs: 2400,
      reliefCooldownMs: 3200,
      minVizQuality: "low",
      maxVizQuality: "high",
      maxPreviewStride: 3,
      minPreviewStride: 1,
      minParticles: 24,
      particleStepDown: 12,
      particleStepUp: 8,
    },
    eco: {
      poorFps: 46,
      goodFps: 52,
      poorLagAvg: 10,
      poorLagPeak: 24,
      goodLagAvg: 5,
      goodLagPeak: 12,
      stressTrigger: 2,
      reliefTrigger: 10,
      protectCooldownMs: 1600,
      reliefCooldownMs: 6000,
      minVizQuality: "low",
      maxVizQuality: "medium",
      maxPreviewStride: 3,
      minPreviewStride: 2,
      minParticles: 16,
      particleStepDown: 16,
      particleStepUp: 6,
    },
  };

  // ========== RIFF_GENRE_PRESETS ==========
  const RIFF_GENRE_PRESETS = {
    rock: {
      guitar: ["hardrock-riff", "indie-jangle"],
      bass: ["blues-walking"],
      probability: 0.4,
    },
    metal: {
      guitar: ["metal-chug", "djent-groove"],
      bass: ["bass-slap"],
      probability: 0.6,
    },
    punk: {
      guitar: ["punk-power"],
      bass: null,
      probability: 0.5,
    },
    hardrock: {
      guitar: ["hardrock-riff", "crossover-groove"],
      bass: ["blues-walking"],
      probability: 0.5,
    },
    funk: {
      guitar: ["funk-rock"],
      bass: ["bass-slap"],
      probability: 0.6,
    },
    blues: {
      guitar: ["blues-shuffle"],
      bass: ["blues-walking"],
      probability: 0.5,
    },
    reggae: {
      guitar: ["reggae-skank"],
      bass: ["reggae-bass"],
      probability: 0.7,
    },
    ska: {
      guitar: ["ska-upstroke"],
      bass: ["reggae-bass"],
      probability: 0.65,
    },
    jazz: {
      guitar: ["indie-jangle"],
      bass: null,
      probability: 0.2,
    },
    grunge: {
      guitar: ["grunge-heavy", "crossover-groove"],
      bass: null,
      probability: 0.55,
    },
    mixed: {
      guitar: null,
      bass: null,
      probability: 0,
    }
  };

  // Exports
  window.KILLSWITCH_GENRE_PATTERNS = KILLSWITCH_GENRE_PATTERNS;
  window.PERFORMANCE_PROFILE_PRESETS = PERFORMANCE_PROFILE_PRESETS;
  window.RIFF_GENRE_PRESETS = RIFF_GENRE_PRESETS;

  console.log('[MiscFX] Módulo cargado (3 constantes)');
})();
