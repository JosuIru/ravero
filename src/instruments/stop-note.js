/**
 * AUTO-MIGRATED: stopInstrumentNote (Fase 3)
 */
(function() {
  'use strict';

  function stopInstrumentNote(rootMidi) {
    if (!instrumentHeldRoots.has(rootMidi)) return;
    finalizeClipRecordedStep(rootMidi);
    instrumentHeldRoots.delete(rootMidi);
    highlightPianoKey(noteIdFromMidi(rootMidi), false);
  
    if (isArpEnabled()) {
      if (instrumentHeldRoots.size === 0) stopArpTimer();
      return;
    }
  
    const notes = instrumentRootNotes.get(rootMidi) || [];
    notes.forEach((midi) => stopInstrumentRef(midi));
    instrumentRootNotes.delete(rootMidi);
  }

  window.stopInstrumentNote = stopInstrumentNote;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopInstrumentNote cargado');
})();
