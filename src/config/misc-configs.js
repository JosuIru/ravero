/**
 * Miscellaneous Configurations - Auto-extracted from app.js
 */
(function() {
  'use strict';

  const PROJECT_TEMPLATES = {
    electronic: {
      name: "Electronic Basic",
      icon: "🎹",
      bpm: 128,
      scale: "minor",
      key: "A",
      patterns: {
        kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
        snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
        hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],
        clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1]
      },
      effects: { masterFuzz: 0.2, sidechain: 0.4, returnDelayLevel: 0.15 }
    },
    hiphop: {
      name: "Hip Hop",
      icon: "🎤",
      bpm: 90,
      scale: "minor",
      key: "D",
      patterns: {
        kick: [1,0,0,1,0,0,1,0,0,0,1,0,0,0,0,0],
        snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
        hihat: [1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1],
        clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0]
      },
      effects: { masterFuzz: 0.1, sidechain: 0.2, returnDelayLevel: 0.1 }
    },
    rock: {
      name: "Rock Band",
      icon: "🎸",
      bpm: 110,
      scale: "pentatonicMinor",
      key: "E",
      patterns: {
        kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,0,0,0],
        snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
        hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],
        clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
      },
      effects: { masterFuzz: 0.35, sidechain: 0.1, returnDelayLevel: 0.2 }
    },
    orchestral: {
      name: "Orchestral",
      icon: "🎻",
      bpm: 72,
      scale: "major",
      key: "C",
      patterns: {
        kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
        snare: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
        hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
      },
      effects: { masterFuzz: 0, sidechain: 0, returnDelayLevel: 0.4 }
    },
    techno: {
      name: "Techno",
      icon: "🔊",
      bpm: 135,
      scale: "minor",
      key: "F",
      patterns: {
        kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
        snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0],
        hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
        clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0]
      },
      effects: { masterFuzz: 0.3, sidechain: 0.6, returnDelayLevel: 0.25 }
    },
    ambient: {
      name: "Ambient",
      icon: "🌊",
      bpm: 60,
      scale: "lydian",
      key: "G",
      patterns: {
        kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
      },
      effects: { masterFuzz: 0, sidechain: 0, returnDelayLevel: 0.6 }
    }
  };

  const TRACK_INSTRUMENT_PRESET_OVERRIDES = {
    // Bass
    "bass-finger": "sub",
    "bass-pick": "infernalbass",
    "bass-slap": "pluck",
    "bass-electric": "sub",
    "sub": "sub",
    "infernalbass": "infernalbass",
    // Guitar - Real samples fallbacks
    "guitar-spanish": "guitar-spanish-synth",
    "guitar-electric": "guitar-electric-synth",
    "guitar-acoustic": "guitar-spanish-synth",
    "guitar-nylon": "guitar-spanish-synth",
    // Guitar - Synth variants
    "guitar-clean": "guitar",
    "guitar-crunch": "infernalbass",
    "guitar-distortion": "infernalbass",
    "guitar-metal": "infernalbass",
    "guitar-lead": "lead",
    // Synth
    "synth-lead": "lead",
    "synth-pluck": "pluck",
    "synth-strings": "pad",
    "synth-brass": "supersaw",
    "lead": "lead",
    "supersaw": "supersaw",
    "pluck": "pluck",
    // Keys
    "piano": "piano-grand",
    "piano-grand": "piano-grand",
    "piano-electric": "bell",
    "rhodes": "bell",
    "organ": "organ",
    "accordion": "organ",
    "accordion-real": "organ",
    // Strings
    "violin": "violin",
    "cello": "cello",
    "strings-ensemble": "pad",
    // Brass
    "trumpet": "lead",
    "trombone": "lead",
    "saxophone": "lead",
    "french-horn": "pad",
    "tuba": "sub",
    "brass-section": "supersaw",
    // Acoustic strings (instrumentos de cuerda pulsada)
    "ukulele": "pluck",
    "banjo": "pluck",
    "mandolin": "bell",
    "harp": "bell",
    // Orchestral strings
    "viola": "violin",
    "contrabass": "cello",
    // Percussion
    "timpani": "sub",
    "cowbell": "bell",
    "woodblock": "pluck",
    "triangle": "bell",
    "shaker": "pluck",
    "tambourine": "pluck",
    // Keys adicionales
    "clavinet": "pluck",
    "harpsichord": "pluck",
    // Synth bass variants
    "bass-wobble": "infernalbass",
    "bass-reese": "darkpad",
    // Pads
    "pad": "pad",
    "pad-warm": "pad",
    "pad-evolving": "darkpad",
    "pad-choir": "organ",
    "pad-ambient": "darkpad",
    "pad-analog": "pad",
    "darkpad": "darkpad",
  };

  const TRANSITION_PROFILES = {
    // Fusionadas desde la tabla local de src/core/transitions.js (auditoría
    // 2026-07-08): la copia global carecía de estas claves y los llamadores
    // del initiateTransition GLOBAL caían en silencio a verse_to_chorus.
    genre_to_swap: {
      useFill: true,
      useCrash: false,
      useRiser: false,
      filterSweep: null,
      energyChange: 0,
      snareRoll: true,
    },
    loop_to_loop: {
      useFill: true,
      useCrash: false,
      useRiser: false,
      filterSweep: null,
      energyChange: 0,
    },

    intro_to_verse: {
      useFill: true,
      useCrash: true,
      useRiser: false,
      filterSweep: null,
      energyChange: 0.2,
    },
    verse_to_chorus: {
      useFill: true,
      useCrash: true,
      useRiser: true,
      riserBars: 1,
      filterSweep: 'up',
      energyChange: 0.3,
    },
    chorus_to_verse: {
      useFill: true,
      useCrash: false,
      useRiser: false,
      filterSweep: 'down',
      energyChange: -0.2,
    },
    build_to_drop: {
      useFill: true,
      useCrash: true,
      useRiser: true,
      riserBars: 2,
      filterSweep: 'up',
      energyChange: 0.5,
      snareRoll: true,
    },
    drop_to_break: {
      useFill: false,
      useCrash: false,
      useRiser: false,
      filterSweep: 'down',
      energyChange: -0.4,
      silenceLastBeat: true,
    },
    break_to_drop: {
      useFill: true,
      useCrash: true,
      useRiser: true,
      riserBars: 2,
      filterSweep: 'up',
      energyChange: 0.5,
      snareRoll: true,
    },
    verse_to_bridge: {
      useFill: true,
      useCrash: false,
      useRiser: false,
      filterSweep: null,
      energyChange: 0.1,
    },
    bridge_to_chorus: {
      useFill: true,
      useCrash: true,
      useRiser: true,
      riserBars: 1,
      filterSweep: 'up',
      energyChange: 0.4,
    },
    any_to_outro: {
      useFill: true,
      useCrash: false,
      useRiser: false,
      filterSweep: 'down',
      energyChange: -0.3,
    },
  };

  const SECTION_FX_PROFILES = {
    intro: {
      filter: { frequency: 800, Q: 1.5 },      // Filtro cerrado
      reverb: { wet: 0.45, roomSize: 0.7 },    // Mucha reverb
      delay: { wet: 0.25, feedback: 0.4 },     // Delay atmosferico
      drive: 0.6,                               // Menos drive
      compression: 0.4                          // Menos compresion
    },
    buildup: {
      filter: { frequency: 2000, Q: 2.5 },     // Filtro abriendose con resonancia
      reverb: { wet: 0.3, roomSize: 0.5 },
      delay: { wet: 0.15, feedback: 0.3 },
      drive: 0.8,
      compression: 0.55
    },
    drop: {
      filter: { frequency: 8000, Q: 0.7 },     // Filtro abierto
      reverb: { wet: 0.15, roomSize: 0.3 },    // Reverb seco
      delay: { wet: 0.1, feedback: 0.2 },      // Delay minimo
      drive: 1.0,                               // Maximo drive
      compression: 0.7                          // Maxima compresion
    },
    breakdown: {
      filter: { frequency: 1200, Q: 1.2 },
      reverb: { wet: 0.5, roomSize: 0.75 },    // Mucha reverb
      delay: { wet: 0.35, feedback: 0.45 },    // Delay largo
      drive: 0.5,
      compression: 0.35
    },
    verse: {
      filter: { frequency: 4000, Q: 0.8 },
      reverb: { wet: 0.25, roomSize: 0.45 },
      delay: { wet: 0.15, feedback: 0.25 },
      drive: 0.75,
      compression: 0.5
    },
    chorus: {
      filter: { frequency: 6000, Q: 0.9 },
      reverb: { wet: 0.2, roomSize: 0.4 },
      delay: { wet: 0.12, feedback: 0.22 },
      drive: 0.9,
      compression: 0.6
    },
    bridge: {
      filter: { frequency: 3000, Q: 1.0 },
      reverb: { wet: 0.4, roomSize: 0.6 },
      delay: { wet: 0.28, feedback: 0.35 },
      drive: 0.65,
      compression: 0.45
    },
    outro: {
      filter: { frequency: 600, Q: 1.8 },      // Filtro cerrandose
      reverb: { wet: 0.55, roomSize: 0.8 },    // Reverb larga
      delay: { wet: 0.4, feedback: 0.5 },      // Delay largo con feedback
      drive: 0.4,
      compression: 0.3
    },
    riser: {
      filter: { frequency: 100, Q: 4.0 },      // Filtro muy cerrado con resonancia alta
      reverb: { wet: 0.2, roomSize: 0.3 },
      delay: { wet: 0.05, feedback: 0.1 },
      drive: 0.9,
      compression: 0.65
    }
  };

  // PEDAL_TYPES retirada de aquí (duelo de colisiones 2026-07-09): esta copia
  // (10 pedales) era config MUERTA — nadie lee window.PEDAL_TYPES — y además más
  // pobre que la VIVA del pedalboard-subsystem (12 pedales, con eq/tremolo), que
  // es la que alimenta la UI real y ahora exporta la tabla verdadera.

  window.PROJECT_TEMPLATES = PROJECT_TEMPLATES;
  window.TRACK_INSTRUMENT_PRESET_OVERRIDES = TRACK_INSTRUMENT_PRESET_OVERRIDES;
  window.TRANSITION_PROFILES = TRANSITION_PROFILES;
  window.SECTION_FX_PROFILES = SECTION_FX_PROFILES;
  // export retirado (duelo colisiones 2026-07-09): PEDAL_TYPES — la fuente
  // única es pedalboard-subsystem.js (ver nota donde vivía la tabla).
  console.log('[MiscConfigs] Modulo cargado');
})();
