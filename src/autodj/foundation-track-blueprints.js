/**
 * AUTO-MIGRATED: getAutoDjFoundationTrackBlueprints (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjFoundationTrackBlueprints(genreKey = state.autoComposerGenre) {
    const genre = String(genreKey || "").toLowerCase();
    const foundation = [
      { id: "kick", name: "Kick", type: "drum" },
      { id: "snare", name: "Snare", type: "drum" },
      { id: "hihat", name: "Hi-Hat", type: "drum" },
      { id: "clap", name: "Clap", type: "drum" },
      { id: "bass", name: "Bass", type: "bass" },
    ];
  
    if (/(afrobeats|reggae|ska|latin|salsa|bossa)/.test(genre)) {
      foundation.push({ id: "perc", name: "Perc", type: "percussion" });
    }
    if (/(trap|drill|hiphop|reggaeton)/.test(genre)) {
      foundation.push({ id: "808", name: "808", type: "bass" });
    }
  
    return foundation;
  }

  window.getAutoDjFoundationTrackBlueprints = getAutoDjFoundationTrackBlueprints;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjFoundationTrackBlueprints cargado');
})();
