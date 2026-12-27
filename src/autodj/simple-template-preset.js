/**
 * AUTO-MIGRATED: applyAutoDjSimpleTemplatePreset (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjSimpleTemplatePreset(templateKey, options = {}) {
    const applySongForm = options.applySongForm !== false;
    const key = normalizeAutoDjSimpleTemplate(templateKey);
    const presets = {
      auto: {
        songForm: "auto",
        scale: "profile",
        songLengthBars: "auto",
        drummerStyle: "human",
        stabilityFloor: 0.62,
      },
      edm: {
        songForm: "festival-edm",
        scale: "minor",
        songLengthBars: 64,
        drummerStyle: "tight",
        stabilityFloor: 0.56,
      },
      pop: {
        songForm: "pop-radio",
        scale: "major",
        songLengthBars: 64,
        drummerStyle: "human",
        stabilityFloor: 0.66,
      },
      urban: {
        songForm: "classic",
        scale: "minor",
        songLengthBars: 64,
        drummerStyle: "tight",
        stabilityFloor: 0.68,
      },
      rock: {
        songForm: "rock-anthem",
        scale: "minor",
        songLengthBars: 64,
        drummerStyle: "human",
        stabilityFloor: 0.64,
      },
      ambient: {
        songForm: "cinematic-drop",
        scale: "dorian",
        songLengthBars: 96,
        drummerStyle: "loose",
        stabilityFloor: 0.72,
      },
    };
    const preset = presets[key] || presets.auto;
    state.autoDjSimpleTemplate = key;
    setAutoComposerScale(preset.scale);
    state.autoComposerSongLengthBars = normalizeAutoComposerSongLengthBars(preset.songLengthBars);
    state.autoComposerDrummerStyle = preset.drummerStyle;
    state.autoComposerStability = Math.max(Number(state.autoComposerStability) || 0, preset.stabilityFloor);
    if (applySongForm) {
      state.autoComposerSongForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(preset.songForm) ? preset.songForm : "auto";
    }
  }

  window.applyAutoDjSimpleTemplatePreset = applyAutoDjSimpleTemplatePreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjSimpleTemplatePreset cargado');
})();
