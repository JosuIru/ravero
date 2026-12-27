/**
 * AUTO-MIGRATED: buildAutoComposerGuitarEntry (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 3 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('build-guitar-entry') : Math.random());

  function buildAutoComposerGuitarEntry(midi, step, stepDur, intensity, genreKey) {
    const normalizedMidi = Math.max(36, Math.min(84, Math.round(Number(midi) || 48)));
    const previousChordMode = state.chordMode;
    const targetChordMode = getAutoComposerChordModeForGenre(genreKey);
    if (targetChordMode && targetChordMode !== "off") state.chordMode = targetChordMode;
    const rawChord = typeof getRootNoteSet === "function" ? getRootNoteSet(normalizedMidi) : [normalizedMidi];
    state.chordMode = previousChordMode;
  
    let notes = Array.isArray(rawChord) && rawChord.length
      ? rawChord.map((note) => Math.max(36, Math.min(96, Math.round(note))))
      : [normalizedMidi];
  
    if (genreKey === "punk") notes = notes.slice(0, 2);
    if (genreKey === "metal") notes = notes.slice(0, Math.min(3, notes.length));
    if (genreKey === "rock" || genreKey === "pop") notes = notes.slice(0, Math.min(3, notes.length));
    if (genreKey === "reggae" || genreKey === "ska") notes = notes.slice(0, Math.min(3, notes.length));
  
    const velocityBase = genreKey === "punk"
      ? 1
      : (genreKey === "metal" ? 0.96 : (genreKey === "reggae" || genreKey === "ska" ? 0.88 : 0.92));
    const durationBase = genreKey === "reggae" || genreKey === "ska"
      ? 0.72 + tiradaDelCompas() * 0.18
      : (genreKey === "punk" ? 0.82 + tiradaDelCompas() * 0.16 : 0.9 + tiradaDelCompas() * 0.18);
    const offset = (genreKey === "reggae" || genreKey === "ska")
      ? Math.min(stepDur * 0.35, stepDur * 0.12)
      : 0;
  
    return {
      midi: normalizedMidi,
      notes,
      velocity: Math.max(0.35, Math.min(1.15, velocityBase + intensity * 0.12)),
      duration: durationBase,
      offset,
    };
  }

  window.buildAutoComposerGuitarEntry = buildAutoComposerGuitarEntry;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildAutoComposerGuitarEntry cargado');
})();
