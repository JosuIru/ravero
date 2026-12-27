/**
 * AUTO-MIGRATED: syncHeldInstrumentRoots (Fase 3)
 */
(function() {
  'use strict';

  function syncHeldInstrumentRoots() {
    stopAllInstrumentVoices();
    instrumentRootNotes.clear();
    if (isArpEnabled()) {
      startArpTimer();
      return;
    }
  
    stopArpTimer();
    instrumentHeldRoots.forEach((root) => {
      const notes = getRootNoteSet(root);
      instrumentRootNotes.set(root, notes);
      notes.forEach((midi) => startInstrumentRef(midi));
    });
  }

  window.syncHeldInstrumentRoots = syncHeldInstrumentRoots;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncHeldInstrumentRoots cargado');
})();
