// Helpers varios de AutoDJ. Migrados del monolito app.js (lote 28). Deps globales:
// structuredClone, getMidiClip, normalizeAutoDjSimpleTemplate (ya en src/), state, DOM.
// Consumidos por src/autodj/ y la UI simple de AutoDJ.
(function () {
  "use strict";

  // Copia profunda de una fuente de género (structuredClone con fallback a JSON).
  function cloneAutoDjGenreSource(value) {
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  // Nº de notas MIDI del clip gestionado (0 si no tiene midiClip).
  function getAutoDjClipMidiNotesCount(clip) {
    if (!clip || !clip.midiClipId) return 0;
    const midiClip = getMidiClip(clip.midiClipId);
    const notes = Array.isArray(midiClip?.notes) ? midiClip.notes : [];
    return notes.length;
  }

  // Plantilla seleccionada en la UI simple (input normal/pro o estado), normalizada.
  function getAutoDjSimpleTemplateInputValue() {
    return normalizeAutoDjSimpleTemplate(
      document.getElementById("autoDjSimpleTemplate")?.value
      || document.getElementById("autoDjSimpleTemplatePro")?.value
      || state.autoDjSimpleTemplate
      || "auto",
    );
  }

  // Construye el prompt de la UI simple para la IA (mezcla inputs DOM + state). [lote 36]
  function buildAutoDjSimplePromptForAi() {
    const prompt = String(document.getElementById("autoDjSimplePrompt")?.value || state.autoDjSimplePrompt || "").trim();
    const genre = String(document.getElementById("autoDjSimpleGenre")?.value || state.autoComposerGenre || "mixed");
    const bpm = Math.round(Number(document.getElementById("autoDjSimpleBpm")?.value) || Number(state.bpm) || 120);
    const bars = normalizeAutoDjSimpleBars(document.getElementById("autoDjSimpleBars")?.value || state.autoDjSimpleBars || 8);
    const template = getAutoDjSimpleTemplateInputValue();
    const userPrompt = prompt || `Genera una cancion ${genre} armonica con evolucion real y secciones claras`;
    return `${userPrompt}. Objetivo tecnico: Auto DJ continuo en arrangement, ${genre}, ${bpm} BPM, frase ${bars} bars, plantilla ${template}, Songwriter ON, estructura de cancion, variaciones armonicas por seccion, y clips nuevos cuando falten tracks.`;
  }

  // Logger condicionado por la flag global DEBUG_AUTODJ_LOGGING (definida en app.js,
  // accesible en runtime; ya la consumen otros módulos de src/).
  function autoDjLog(...args) {
    if (!DEBUG_AUTODJ_LOGGING) return;
    console.log('[AutoDJ]', ...args);
  }

  window.cloneAutoDjGenreSource = cloneAutoDjGenreSource;
  window.getAutoDjClipMidiNotesCount = getAutoDjClipMidiNotesCount;
  window.getAutoDjSimpleTemplateInputValue = getAutoDjSimpleTemplateInputValue;
  window.buildAutoDjSimplePromptForAi = buildAutoDjSimplePromptForAi;
  window.autoDjLog = autoDjLog;
})();
