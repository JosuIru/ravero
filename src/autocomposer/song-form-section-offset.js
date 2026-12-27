/**
 * AUTO-MIGRATED: getAutoComposerSongFormSectionOffset (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerSongFormSectionOffset(songForm, sectionName, genreKey) {
    const section = String(sectionName || "verse").toLowerCase();
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(songForm) ? songForm : "auto";
    if (form === "punk-fast") {
      if (section.includes("chorus")) return 7;
      if (section.includes("bridge")) return 5;
      return 0;
    }
    if (form === "reggae-dub") {
      if (section.includes("chorus")) return 5;
      if (section.includes("bridge")) return 7;
      return 0;
    }
    if (form === "festival-edm") {
      if (section.includes("build")) return 7;
      if (section.includes("drop") || section.includes("chorus")) return 5;
      return 0;
    }
    if (form === "deep-house-journey") {
      if (section.includes("bridge")) return 7;
      if (section.includes("chorus") || section.includes("drop")) return 5;
      return 0;
    }
    if (form === "cinematic-drop") {
      if (section.includes("intro")) return 0;
      if (section.includes("build") || section.includes("bridge")) return 7;
      if (section.includes("drop") || section.includes("chorus")) return 5;
      return 0;
    }
    if (form === "techno-peak-time") {
      if (section.includes("build")) return 7;
      if (section.includes("drop") || section.includes("chorus")) return 5;
      return 0;
    }
    if (form === "lofi-tape") {
      if (section.includes("bridge")) return 5;
      if (section.includes("chorus")) return 7;
      return 0;
    }
    if (form === "dnb-roller") {
      if (section.includes("drop") || section.includes("chorus")) return 7;
      if (section.includes("bridge") || section.includes("build")) return 5;
      return 0;
    }
    if (form === "warmup-set") {
      if (section.includes("build")) return 5;
      if (section.includes("drop") || section.includes("chorus")) return 7;
      return 0;
    }
    if (form === "prime-time-set") {
      if (section.includes("build")) return 7;
      if (section.includes("drop") || section.includes("chorus")) return 5;
      return 0;
    }
    if (form === "closing-set") {
      if (section.includes("intro")) return 0;
      if (section.includes("bridge")) return 7;
      if (section.includes("drop") || section.includes("chorus")) return 5;
      return 0;
    }
    if (form === "rock-anthem") {
      if (section.includes("chorus") || section.includes("drop")) return 7;
      if (section.includes("bridge")) return 5;
      return 0;
    }
    if (form === "metal-breakdown") {
      if (section.includes("drop") || section.includes("bridge")) return 3;
      if (section.includes("chorus")) return 5;
      return 0;
    }
    if (form === "pop-radio") {
      if (section.includes("chorus") || section.includes("pre-chorus")) return 5;
      if (section.includes("bridge")) return 7;
      return 0;
    }
    if (form === "ska-party") {
      if (section.includes("chorus")) return 7;
      if (section.includes("bridge")) return 5;
      return 0;
    }
    if (form === "reggae-roots") {
      if (section.includes("chorus")) return 5;
      if (section.includes("bridge")) return 7;
      return 0;
    }
    if (form === "classic" || AUTO_COMPOSER_REAL_BAND_GENRES.has(genreKey)) {
      if (section.includes("chorus")) return 5;
      if (section.includes("bridge")) return 7;
      return 0;
    }
    return 0;
  }

  window.getAutoComposerSongFormSectionOffset = getAutoComposerSongFormSectionOffset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerSongFormSectionOffset cargado');
})();
