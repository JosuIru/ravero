/**
 * AUTO-MIGRATED: startInstrumentNote (Fase 3)
 */
(function() {
  'use strict';

  // `nivelDelMando` (19-11): el volumen de una tecla del móvil con «✨ Por defecto» (mando-instrumento.js), 0..1.
  // Sin él —el teclado de Ravero, siempre— nada cambia.
  function startInstrumentNote(rootMidi, nivelDelMando) {
    if (state.voiceMode === "mono") {
      Array.from(instrumentHeldRoots).forEach((heldRoot) => {
        if (heldRoot !== rootMidi) highlightPianoKey(noteIdFromMidi(heldRoot), false);
      });
      instrumentHeldRoots.clear();
      instrumentRootNotes.clear();
      stopAllInstrumentVoices();
    } else if (instrumentHeldRoots.has(rootMidi)) {
      return;
    }
  
    instrumentHeldRoots.add(rootMidi);
    window.TemaDelOyente?.oir(rootMidi);   // lo que toca el oyente puede volver como tema
    highlightPianoKey(noteIdFromMidi(rootMidi), true);
    recordClipStep(rootMidi);
  
    if (isArpEnabled()) {
      startArpTimer();
      return;
    }
  
    const notes = getRootNoteSet(rootMidi);
    instrumentRootNotes.set(rootMidi, notes);
    notes.forEach((midi) => startInstrumentRef(midi, nivelDelMando));
  }

  window.startInstrumentNote = startInstrumentNote;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startInstrumentNote cargado');
})();
