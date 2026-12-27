/**
 * ============================================================================
 * ADVANCED EFFECTS SUBSYSTEM — esqueleto de estado
 * ============================================================================
 *
 * Las features (Sidechain, Vocoder, Sampler avanzado, Síntesis granular, MIDI
 * Effects) eran implementación VIEJA huérfana: las 15 funciones (createSidechain*,
 * createVocoder, createSamplerZone, initGranular, processArpeggiator…) y los open*
 * tenían 0 llamadas en todo el código (verificado grep en app.js+src/+index.html),
 * sin init a nivel de módulo, y los paneles ya no son alcanzables (el modular routing
 * y el video sync vivos están en src/ui/open-*.js; sampler/granular/vocoder no tienen
 * panel). Eliminadas 2026-06-17 (-~350 líneas).
 *
 * Se conserva SOLO midiEffectsState: garageband-features-subsystem.js escribe en
 * midiEffectsState.arpeggiator para sincronizar el arpegiador (borrarlo rompería ese
 * sync). Los estados sidechain/vocoder/sampler/granular no se usaban fuera.
 */

(function() {
  'use strict';

  const midiEffectsState = {
    arpeggiator: {
      enabled: false,
      mode: 'up', // up, down, updown, random, order
      rate: 8, // divisions per beat
      octaves: 1,
      gate: 0.8,
      heldNotes: [],
      currentIndex: 0,
    },
    chordTrigger: {
      enabled: false,
      chordMap: {
        60: [0, 4, 7], // C -> major
        62: [0, 3, 7], // D -> minor
      },
    },
    scaleQuantize: {
      enabled: false,
      root: 0,
      scale: [0, 2, 4, 5, 7, 9, 11], // major
    },
    humanize: {
      enabled: false,
      timingAmount: 0.02,
      velocityAmount: 10,
    },
  };

  window.midiEffectsState = midiEffectsState;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AdvancedEffects] esqueleto de estado cargado');
})();
