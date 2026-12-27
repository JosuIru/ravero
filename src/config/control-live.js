/**
 * Control Live - Configuracion de control en vivo
 * Consolida: LIVE_LEARN, LIVE_MIDI, RISER_TYPES, TRANSITION_TYPES
 */
(function() {
  'use strict';

  // ============================================================================
  // LIVE LEARN - Mapeo de elementos a targets
  // ============================================================================
  const LIVE_LEARN_ELEMENT_TARGETS = {
    masterVol: "master.masterVol",
    drive: "master.drive",
    masterFuzz: "master.fuzz",
    monoCheckBtn: "master.monoCheck",
    vizBgMix: "viz.bgMix",
    vizGlow: "viz.glow",
    vizTrails: "viz.trails",
    vizParticles: "viz.particles",
    reactorX: "reactor.x",
    reactorY: "reactor.y",
    thereminOutput: "theremin.output",
    markovTemperature: "markov.temperature",
    markovDensity: "markov.density",
    markovSimilarity: "markov.similarity",
    sonifyVibe: "sonify.vibe",
    sceneTransitionMs: "scene.transition",
    macroMorph: "macro.morph"
  };

  // ============================================================================
  // LIVE MIDI - Opciones de target para asignacion MIDI
  // ============================================================================
  const LIVE_MIDI_TARGET_OPTIONS = [
    { key: "none", label: "Sin asignar" },
    { key: "viz.bgMix", label: "Mezcla de fondo" },
    { key: "viz.glow", label: "Visualizer Glow" },
    { key: "viz.trails", label: "Visualizer Trails" },
    { key: "viz.particles", label: "Visualizer Particulas" },
    { key: "reactor.x", label: "Reactor X" },
    { key: "reactor.y", label: "Reactor Y" },
    { key: "theremin.output", label: "Theremin Output" },
    { key: "master.masterVol", label: "Master Vol" },
    { key: "master.drive", label: "Master Drive" },
    { key: "master.fuzz", label: "Master Fuzz" },
    { key: "master.monoCheck", label: "Master Mono Check" },
    { key: "markov.temperature", label: "Markov Temp" },
    { key: "markov.density", label: "Markov Density" },
    { key: "markov.similarity", label: "Markov Similarity" },
    { key: "sonify.vibe", label: "Sonify Vibe" },
    { key: "scene.transition", label: "Scene Transition ms" },
    { key: "macro.morph", label: "Macro Morph" }
  ];

  // RISER_TYPES y TRANSITION_TYPES: definicion unica en music-configs.js (consolidado;
  // antes habia copias identicas aqui que music-configs.js sobreescribia por orden de carga).

  // ============================================================================
  // Exports
  // ============================================================================
  window.LIVE_LEARN_ELEMENT_TARGETS = LIVE_LEARN_ELEMENT_TARGETS;
  window.LIVE_MIDI_TARGET_OPTIONS = LIVE_MIDI_TARGET_OPTIONS;

  console.log('[CONTROL_LIVE] Modulo cargado');
})();
