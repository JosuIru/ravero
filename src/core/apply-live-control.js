/**
 * AUTO-MIGRATED: applyLiveControlValue (Fase 3)
 */
(function() {
  'use strict';

  function applyLiveControlValue(target, rawValue) {
    const value = Number(rawValue);
    if (target === "master.masterVol") {
      const v = clamp(value, 0, 1);
      const input = document.getElementById("masterVol");
      if (input) input.value = String(v);
      // Ley POST (12-07): por el punto único del volumen, no en masterBus (empujaba la saturación y no movía la cabecera).
      if (typeof window.applyMasterUserVolume === "function") window.applyMasterUserVolume(v);
      else if (masterBus) masterBus.gain.value = v;
      return;
    }
    if (target === "master.drive") {
      const v = clamp(value, 0, 30);
      const input = document.getElementById("drive");
      if (input) input.value = String(v);
      setDrive(v);
      return;
    }
    if (target === "master.fuzz") {
      const v = clamp(value, 0, 1);
      state.masterFuzz = v;
      const input = document.getElementById("masterFuzz");
      if (input) input.value = String(v);
      setMasterFuzz(v);
      return;
    }
    if (target === "master.monoCheck") {
      setMonoCheck(value >= 0.5);
      return;
    }
    if (target === "viz.bgMix") {
      const v = clamp(value, 0, 1);
      visualizerState.bgMix = v;
      const input = document.getElementById("vizBgMix");
      if (input) input.value = String(v);
      refreshVisualizerEmbedLayerOpacity();
      return;
    }
    if (target === "viz.glow") {
      const v = clamp(value, 0, 40);
      visualizerState.glow = v;
      const input = document.getElementById("vizGlow");
      if (input) input.value = String(v);
      return;
    }
    if (target === "viz.trails") {
      const v = clamp(value, 0, 0.92);
      visualizerState.trails = v;
      const input = document.getElementById("vizTrails");
      if (input) input.value = String(v);
      return;
    }
    if (target === "viz.particles") {
      const v = clamp(value, 0, 160);
      visualizerState.particleCount = Math.round(v / 4) * 4;
      const input = document.getElementById("vizParticles");
      if (input) input.value = String(visualizerState.particleCount);
      return;
    }
    if (target === "reactor.x") {
      applyReactor(clamp(value, 0, 1), state.reactorY, "live", { record: true });
      return;
    }
    if (target === "reactor.y") {
      applyReactor(state.reactorX, clamp(value, 0, 1), "live", { record: true });
      return;
    }
    if (target === "theremin.output") {
      thereminState.outputLevel = clamp(value, 0, 1);
      const input = document.getElementById("thereminOutput");
      if (input) input.value = String(thereminState.outputLevel);
      return;
    }
    if (target === "markov.temperature") {
      markovState.temperature = clamp(value, 0, 2);
      const input = document.getElementById("markovTemperature");
      if (input) input.value = String(markovState.temperature);
      return;
    }
    if (target === "markov.density") {
      markovState.targetDensity = clamp(value, 0.1, 0.9);
      const input = document.getElementById("markovDensity");
      if (input) input.value = String(markovState.targetDensity);
      return;
    }
    if (target === "markov.similarity") {
      markovState.similarity = clamp(value, 0, 1);
      const input = document.getElementById("markovSimilarity");
      if (input) input.value = String(markovState.similarity);
      return;
    }
    if (target === "sonify.vibe") {
      const input = document.getElementById("sonifyVibe");
      if (input) {
        input.value = String(clamp(value, 0, 1));
        mapMatterToSound();
      }
      return;
    }
    if (target === "scene.transition") {
      state.sceneTransitionMs = Math.round(clamp(value, 200, 4000) / 50) * 50;
      refreshSceneRecallControls();
      return;
    }
    if (target === "macro.morph") {
      applyMacroMorph(clamp(value, 0, 1));
    }
  }

  window.applyLiveControlValue = applyLiveControlValue;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyLiveControlValue cargado');
})();
