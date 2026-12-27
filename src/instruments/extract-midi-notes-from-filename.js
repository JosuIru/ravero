/**
 * AUTO-MIGRATED: extractMidiNotesFromFilename (Fase 3)
 */
(function() {
  'use strict';

  function extractMidiNotesFromFilename(name) {
    const text = String(name || "");
    const matches = Array.from(text.matchAll(/([A-Ga-g])([#b]?)(-?\d)(?=[^0-9]|$)/g));
    if (!matches.length) return [];
    const baseMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    return matches
      .map((match) => {
        const letter = String(match[1] || "").toUpperCase();
        const accidental = String(match[2] || "");
        const octave = Number(match[3]);
        let semitone = baseMap[letter] ?? 0;
        if (accidental === "#") semitone += 1;
        if (accidental.toLowerCase() === "b") semitone -= 1;
        const midi = (octave + 1) * 12 + semitone;
        return Number.isFinite(midi) ? Math.max(0, Math.min(127, Math.round(midi))) : null;
      })
      .filter((value) => Number.isFinite(value));
  }

  window.extractMidiNotesFromFilename = extractMidiNotesFromFilename;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] extractMidiNotesFromFilename cargado');
})();
