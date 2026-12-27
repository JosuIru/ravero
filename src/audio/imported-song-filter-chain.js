/**
 * AUTO-MIGRATED: buildImportedSongFilterChain (Fase 3)
 */
(function() {
  'use strict';

  function buildImportedSongFilterChain(source, gain) {
    if (!audioCtx || !source || !gain) {
      source?.connect(gain);
      return;
    }
    clearImportedSongFilters();
    importedSongLowShelf = audioCtx.createBiquadFilter();
    importedSongLowShelf.type = "lowshelf";
    importedSongLowShelf.frequency.value = 120;
    importedSongMidPeak = audioCtx.createBiquadFilter();
    importedSongMidPeak.type = "peaking";
    importedSongMidPeak.frequency.value = 800;
    importedSongMidPeak.Q.value = 1.2;
    importedSongHighShelf = audioCtx.createBiquadFilter();
    importedSongHighShelf.type = "highshelf";
    importedSongHighShelf.frequency.value = 4200;
    importedSongLowShelf.connect(importedSongMidPeak);
    importedSongMidPeak.connect(importedSongHighShelf);
    importedSongHighShelf.connect(gain);
    applyImportedSongEqValues();
    source.connect(importedSongLowShelf);
  }

  window.buildImportedSongFilterChain = buildImportedSongFilterChain;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildImportedSongFilterChain cargado');
})();
