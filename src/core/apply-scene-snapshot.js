/**
 * AUTO-MIGRATED: applySceneSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function applySceneSnapshot(scene) {
    if (!scene) return;
    applyPreset(scene);
    state.muted = new Set(Array.isArray(scene.muted) ? scene.muted : []);
    state.soloed = new Set(Array.isArray(scene.soloed) ? scene.soloed : []);
    state.lockedTracks = new Set(
      Array.isArray(scene.locked)
        ? scene.locked.map((t) => String(t || "").trim()).filter(Boolean)
        : [],
    );
    if (scene.visualizer && typeof scene.visualizer === "object") {
      const v = scene.visualizer;
      if (typeof v.mode === "string") visualizerState.mode = v.mode;
      if (typeof v.quality === "string") applyVisualizerQuality(v.quality);
      if (typeof v.fxStyle === "string") visualizerState.fxStyle = v.fxStyle;
      if (typeof v.color === "string") visualizerState.color = v.color;
      if (Number.isFinite(v.smoothing)) visualizerState.smoothing = Number(v.smoothing);
      if (Number.isFinite(v.glow)) visualizerState.glow = Number(v.glow);
      if (Number.isFinite(v.trails)) visualizerState.trails = Number(v.trails);
      if (Number.isFinite(v.particleCount)) visualizerState.particleCount = Number(v.particleCount);
      if (Number.isFinite(v.bgMix)) visualizerState.bgMix = Number(v.bgMix);
      if (typeof v.mediaFit === "string") visualizerState.mediaFit = v.mediaFit;
      if (typeof v.embedUrl === "string" && v.embedUrl) applyVisualizerEmbedUrl(v.embedUrl);
      else clearVisualizerEmbedUrl();
  
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) el.value = String(value);
      };
      setVal("vizFxStyle", visualizerState.fxStyle);
      setVal("vizColor", visualizerState.color);
      setVal("vizSmoothing", visualizerState.smoothing);
      setVal("vizGlow", visualizerState.glow);
      setVal("vizTrails", visualizerState.trails);
      setVal("vizParticles", visualizerState.particleCount);
      setVal("vizBgMix", visualizerState.bgMix);
      setVal("vizMediaFit", visualizerState.mediaFit);
      setVal("vizQuality", visualizerState.quality);
      setVal("vizEmbedUrl", visualizerState.embedUrl);
      const modeMap = {
        waveform: "vizWaveform",
        spectrum: "vizSpectrum",
        bars: "vizBars",
        circle: "vizCircle",
      };
      ["vizWaveform", "vizSpectrum", "vizBars", "vizCircle"].forEach((id) => {
        document.getElementById(id)?.classList.remove("active");
      });
      document.getElementById(modeMap[visualizerState.mode] || "vizWaveform")?.classList.add("active");
    }
    TRACKS.forEach((track) => updateChannelButtonState(track));
  }

  window.applySceneSnapshot = applySceneSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applySceneSnapshot cargado');
})();
