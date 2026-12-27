/**
 * AUTO-MIGRATED: applyVisualizerPreset (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualizerPreset(presetKey) {
    const preset = VISUALIZER_PRESETS[presetKey];
    if (!preset) return;
    visualizerState.mode = preset.mode;
    visualizerState.fxStyle = preset.fxStyle;
    visualizerState.color = preset.color;
    visualizerState.glow = preset.glow;
    visualizerState.trails = preset.trails;
    visualizerState.particleCount = preset.particleCount;
    visualizerState.bgMix = preset.bgMix;
    visualizerState.smoothing = preset.smoothing;
    if (visualizerState.analyser) {
      visualizerState.analyser.smoothingTimeConstant = visualizerState.smoothing;
    }
  
    const modeMap = {
      waveform: "vizWaveform",
      spectrum: "vizSpectrum",
      bars: "vizBars",
      circle: "vizCircle",
    };
    const modeButtons = ["vizWaveform", "vizSpectrum", "vizBars", "vizCircle"];
    modeButtons.forEach((id) => document.getElementById(id)?.classList.remove("active"));
    document.getElementById(modeMap[preset.mode])?.classList.add("active");
    const inputMap = {
      vizFxStyle: preset.fxStyle,
      vizColor: preset.color,
      vizGlow: String(preset.glow),
      vizTrails: String(preset.trails),
      vizParticles: String(preset.particleCount),
      vizBgMix: String(preset.bgMix),
      vizSmoothing: String(preset.smoothing),
    };
    Object.entries(inputMap).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    });
    ["vizPresetCinematic", "vizPresetClub", "vizPresetPsy"].forEach((id) => {
      document.getElementById(id)?.classList.remove("active");
    });
    const presetButtonMap = {
      cinematic: "vizPresetCinematic",
      club: "vizPresetClub",
      psy: "vizPresetPsy",
    };
    document.getElementById(presetButtonMap[presetKey])?.classList.add("active");
  }

  window.applyVisualizerPreset = applyVisualizerPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualizerPreset cargado');
})();
