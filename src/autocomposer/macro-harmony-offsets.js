/**
 * AUTO-MIGRATED: getAutoComposerMacroHarmonyOffsets (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerMacroHarmonyOffsets(phaseKey, songForm, genreKey, sectionName = "loop") {
    const phase = String(phaseKey || "groove").toLowerCase();
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(songForm) ? songForm : "auto";
    const genre = String(genreKey || "mixed").toLowerCase();
    const section = String(sectionName || "loop").toLowerCase();
    // window.* explícito: la fuente vive en el IIFE de macro-structure.js (solo exporta
    // a window); antes resolvía vía un puente léxico `const X = window.X` de app.js, eliminado.
    let offsets = [...(window.AUTO_DJ_MACRO_HARMONY_BY_PHASE[phase] || window.AUTO_DJ_MACRO_HARMONY_BY_PHASE.groove)];
    if (form === "cinematic-drop" || form === "festival-edm" || form === "techno-peak-time") {
      if (phase === "build" || phase === "peak" || phase === "final") offsets = [0, 7, 5, 10];
    } else if (form === "warmup-set" || form === "lofi-tape" || form === "closing-set") {
      offsets = phase === "break" || phase === "outro"
        ? [0, -2, 3, 0]
        : [0, 3, 5, 0];
    } else if (form === "dnb-roller") {
      offsets = [0, 7, 10, 5];
    }
    if (genre === "reggae" || genre === "ska") {
      offsets = phase === "build" ? [0, 5, 7, 5] : [0, 7, 5, 7];
    } else if (genre === "rock" || genre === "punk" || genre === "metal") {
      offsets = phase === "break" ? [0, 3, 5, 0] : [0, 5, 7, 0];
    } else if (genre === "pop") {
      offsets = [0, 5, 9, 7];
    }
    if (section.includes("bridge") || section.includes("break")) {
      offsets = [0, 3, 7, 0];
    } else if (section.includes("drop") || section.includes("chorus")) {
      offsets = [0, 5, 7, 10];
    } else if (section.includes("intro") || section.includes("outro")) {
      offsets = [0, 0, 5, 0];
    }
    return offsets;
  }

  window.getAutoComposerMacroHarmonyOffsets = getAutoComposerMacroHarmonyOffsets;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerMacroHarmonyOffsets cargado');
})();
