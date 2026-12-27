/**
 * AUTO-MIGRATED: randomizeDrumSounds (Fase 3)
 */
(function() {
  'use strict';

  function randomizeDrumSounds(trackNames = []) {
    const tracksToRandomize = trackNames.length > 0
      ? trackNames.filter(t => TRACKS_SET.has(t))
      : TRACKS;
  
    const changes = {};
  
    for (const trackName of tracksToRandomize) {
      const presets = DRUM_PRESETS[trackName];
      const randomPreset = presets[Math.floor(AzarDeAudio.tirar() * presets.length)];
      setDrumPreset(trackName, randomPreset);
      changes[trackName] = randomPreset;
    }
  
    return changes;
  }

  window.randomizeDrumSounds = randomizeDrumSounds;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] randomizeDrumSounds cargado');
})();
