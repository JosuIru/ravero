/**
 * AUTO-MIGRATED: applyPendingModuleSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function applyPendingModuleSnapshot() {
    if (!pendingModuleSnapshot || typeof pendingModuleSnapshot !== "object") return;
    const modules = pendingModuleSnapshot;
  
    if (modules.visualizer && typeof modules.visualizer === "object") {
      const v = modules.visualizer;
      if (typeof v.mode === "string") visualizerState.mode = v.mode;
      if (typeof v.quality === "string") applyVisualizerQuality(v.quality);
      if (Number.isFinite(v.smoothing)) visualizerState.smoothing = Number(v.smoothing);
      if (visualizerState.analyser) visualizerState.analyser.smoothingTimeConstant = visualizerState.smoothing;
      if (typeof v.color === "string") visualizerState.color = v.color;
      if (typeof v.fxStyle === "string") visualizerState.fxStyle = v.fxStyle;
      if (Number.isFinite(v.glow)) visualizerState.glow = Number(v.glow);
      if (Number.isFinite(v.trails)) visualizerState.trails = Number(v.trails);
      if (Number.isFinite(v.particleCount)) visualizerState.particleCount = Number(v.particleCount);
      if (Number.isFinite(v.bgMix)) visualizerState.bgMix = Number(v.bgMix);
      if (typeof v.mediaFit === "string") visualizerState.mediaFit = v.mediaFit;
      if (typeof v.embedUrl === "string" && v.embedUrl) applyVisualizerEmbedUrl(v.embedUrl);
      else clearVisualizerEmbedUrl();
  
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (!el || value === undefined || value === null) return;
        el.value = String(value);
      };
      setVal("vizQuality", visualizerState.quality);
      setVal("vizSmoothing", visualizerState.smoothing);
      setVal("vizColor", visualizerState.color);
      setVal("vizFxStyle", visualizerState.fxStyle);
      setVal("vizGlow", visualizerState.glow);
      setVal("vizTrails", visualizerState.trails);
      setVal("vizParticles", visualizerState.particleCount);
      setVal("vizBgMix", visualizerState.bgMix);
      setVal("vizMediaFit", visualizerState.mediaFit);
      setVal("vizEmbedUrl", visualizerState.embedUrl);
    }
  
    if (modules.theremin && typeof modules.theremin === "object") {
      const t = modules.theremin;
      if (typeof t.scale === "string") thereminState.scale = t.scale;
      if (Number.isFinite(t.rangeOctaves)) thereminState.rangeOctaves = Number(t.rangeOctaves);
      if (Number.isFinite(t.baseMidi)) thereminState.baseMidi = Number(t.baseMidi);
      if (typeof t.quantize === "boolean") thereminState.quantize = t.quantize;
      if (typeof t.edgeInfinite === "boolean") thereminState.edgeInfinite = t.edgeInfinite;
      if (typeof t.oscillatorType === "string") thereminState.oscillatorType = t.oscillatorType;
      if (Number.isFinite(t.glideTime)) thereminState.glideTime = Number(t.glideTime);
      if (Number.isFinite(t.vibratoRate)) thereminState.vibratoRate = Number(t.vibratoRate);
      if (Number.isFinite(t.vibratoDepthCents)) thereminState.vibratoDepthCents = Number(t.vibratoDepthCents);
      if (Number.isFinite(t.outputLevel)) thereminState.outputLevel = Number(t.outputLevel);
  
      const quantBtn = document.getElementById("thereminQuantize");
      if (quantBtn) {
        quantBtn.textContent = thereminState.quantize ? "Cuantización activa" : "Cuantización inactiva";
        quantBtn.classList.toggle("active", thereminState.quantize);
      }
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) el.value = String(value);
      };
      setVal("thereminScale", thereminState.scale);
      setVal("thereminRange", thereminState.rangeOctaves);
      setVal("thereminBase", thereminState.baseMidi);
      setVal("thereminWave", thereminState.oscillatorType);
      setVal("thereminGlide", thereminState.glideTime);
      setVal("thereminVibratoRate", thereminState.vibratoRate);
      setVal("thereminVibratoDepth", thereminState.vibratoDepthCents);
      setVal("thereminOutput", thereminState.outputLevel);
      refreshThereminInfiniteButton();
    }
  
    if (modules.sawblade && typeof modules.sawblade === "object") {
      const s = modules.sawblade;
      if (typeof s.mode === "string") sawBladeState.mode = s.mode === "mallet" ? "mallet" : "bow";
      if (Number.isFinite(s.rangeOctaves)) sawBladeState.rangeOctaves = Number(s.rangeOctaves);
      if (Number.isFinite(s.baseMidi)) sawBladeState.baseMidi = Number(s.baseMidi);
      if (typeof s.edgeInfinite === "boolean") sawBladeState.edgeInfinite = s.edgeInfinite;
      if (Number.isFinite(s.brightness)) sawBladeState.brightness = Number(s.brightness);
      if (Number.isFinite(s.metal)) sawBladeState.metal = Number(s.metal);
      if (Number.isFinite(s.vibratoRate)) sawBladeState.vibratoRate = Number(s.vibratoRate);
      if (Number.isFinite(s.vibratoDepthCents)) sawBladeState.vibratoDepthCents = Number(s.vibratoDepthCents);
      if (Number.isFinite(s.outputLevel)) sawBladeState.outputLevel = Number(s.outputLevel);
      if (Number.isFinite(s.malletSensitivity)) sawBladeState.malletSensitivity = Number(s.malletSensitivity);
      if (Number.isFinite(s.malletRollHits)) sawBladeState.malletRollHits = Number(s.malletRollHits);
      if (Number.isFinite(s.malletHardness)) sawBladeState.malletHardness = Number(s.malletHardness);
      if (typeof s.malletPreset === "string") sawBladeState.malletPreset = s.malletPreset;
  
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) el.value = String(value);
      };
      setVal("sawbladeMode", sawBladeState.mode);
      setVal("sawbladeRange", sawBladeState.rangeOctaves);
      setVal("sawbladeBase", sawBladeState.baseMidi);
      setVal("sawbladeBrightness", sawBladeState.brightness);
      setVal("sawbladeMetal", sawBladeState.metal);
      setVal("sawbladeVibratoRate", sawBladeState.vibratoRate);
      setVal("sawbladeVibratoDepth", sawBladeState.vibratoDepthCents);
      setVal("sawbladeOutput", sawBladeState.outputLevel);
      setVal("sawbladeMalletSensitivity", sawBladeState.malletSensitivity);
      setVal("sawbladeRoll", sawBladeState.malletRollHits);
      setVal("sawbladeHardness", sawBladeState.malletHardness);
      setVal("sawbladeMalletPreset", sawBladeState.malletPreset || "custom");
      refreshSawBladeInfiniteButton();
      updateSawBladeReadout();
      drawSawBladeCanvas(-100, -100);
    }
  
    if (modules.markov && typeof modules.markov === "object") {
      const m = modules.markov;
      if (Number.isFinite(m.order)) markovState.order = Number(m.order);
      if (Number.isFinite(m.temperature)) markovState.temperature = Number(m.temperature);
      if (Number.isFinite(m.targetDensity)) markovState.targetDensity = Number(m.targetDensity);
      if (Number.isFinite(m.similarity)) markovState.similarity = Number(m.similarity);
      if (typeof m.preserveAnchors === "boolean") markovState.preserveAnchors = m.preserveAnchors;
      if (typeof m.paused === "boolean") markovState.paused = m.paused;
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) el.value = String(value);
      };
      setVal("markovOrder", markovState.order);
      setVal("markovTemperature", markovState.temperature);
      setVal("markovDensity", markovState.targetDensity);
      setVal("markovSimilarity", markovState.similarity);
      const anchorBtn = document.getElementById("markovAnchors");
      if (anchorBtn) {
        anchorBtn.textContent = markovState.preserveAnchors ? "Anclas activas" : "Anclas inactivas";
        anchorBtn.classList.toggle("active", markovState.preserveAnchors);
      }
      refreshMarkovPauseButton();
      updateMarkovStatus(markovState.paused ? "Markov en pausa" : (markovState.trained ? "listo" : "sin entrenar"));
    }
  
    if (modules.sonify && typeof modules.sonify === "object") {
      const s = modules.sonify;
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) el.value = String(value);
      };
      setVal("sonifyColor", s.color);
      setVal("sonifyMaterial", s.material);
      setVal("sonifyMaterialB", s.materialB);
      setVal("sonifyMorph", s.morph);
      setVal("sonifyMacro", s.macro);
      setVal("sonifyVibe", s.vibe);
      setVal("sonifyDroneWave", s.droneWave);
      setVal("sonifyDroneLevel", s.droneLevel);
      const paused = typeof s.paused === "boolean" ? s.paused : false;
      if (paused) setSonifyPaused(false, false);
      mapMatterToSound();
      refreshSonifyDroneParams();
      setSonifyPaused(paused, false);
    }
  
    if (modules.sceneRecall && typeof modules.sceneRecall === "object") {
      if (typeof modules.sceneRecall.smooth === "boolean") state.sceneRecallSmooth = modules.sceneRecall.smooth;
      if (Number.isFinite(modules.sceneRecall.transitionMs)) state.sceneTransitionMs = Number(modules.sceneRecall.transitionMs);
    }
        if (modules.external && typeof modules.external === "object") {
          if (typeof modules.external.wsUrl === "string") {
            externalLiveControl.wsUrl = modules.external.wsUrl;
            const wsInput = document.getElementById("liveWsUrl");
            if (wsInput) wsInput.value = externalLiveControl.wsUrl;
          }
          if (modules.external.midiCcMap && typeof modules.external.midiCcMap === "object") {
            externalLiveControl.midiCcMap = { ...DEFAULT_MIDI_CC_MAP, ...modules.external.midiCcMap };
            renderMidiMappingUi();
            saveStoredMidiCcMap(externalLiveControl.midiCcMap);
          }
          if (typeof modules.external.midiLearnTarget === "string") {
            setMidiLearnTarget(modules.external.midiLearnTarget, "snapshot");
          }
        }
  
    refreshSceneRecallControls();
    pendingModuleSnapshot = null;
  }

  window.applyPendingModuleSnapshot = applyPendingModuleSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPendingModuleSnapshot cargado');
})();
