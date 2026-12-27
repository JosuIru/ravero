/**
 * ============================================================================
 *  NEON GRID MIXER - Virtual Instruments
 * ============================================================================
 *  Catálogo de instrumentos virtuales estilo GarageBand.
 *
 *  Responsabilidades:
 *  - Catálogo de instrumentos virtuales (Alchemy, Retro Synth, etc.)
 *  - Configuración de Drummer virtual
 *  - Smart Instruments (autocompletado inteligente)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // GARAGEBAND VIRTUAL INSTRUMENTS CATALOG
  // ============================================

  /**
   * Catálogo completo de instrumentos virtuales estilo GarageBand
   * Incluye: Alchemy, Retro Synth, Vintage B3, Vintage Electric Piano, etc.
   */
  const GARAGEBAND_VIRTUAL_INSTRUMENTS = {
    // ========== SINTETIZADORES ==========
    alchemy: {
      name: "Alchemy Synth",
      category: "synth",
      icon: "🎛️",
      description: "Sintetizador avanzado con síntesis aditiva, granular, espectral, FM y analógica virtual",
      synthesis: ["additive", "granular", "spectral", "fm", "analog"],
      hasTransformPad: true,
      presets: {
        leads: ["Acid Lead", "Bright Lead", "Detuned Lead", "FM Lead", "Warm Lead"],
        pads: ["Ambient Pad", "Evolving Pad", "Granular Pad", "Spectral Pad", "Warm Pad"],
        bass: ["Analog Bass", "FM Bass", "Sub Bass", "Wobble Bass", "Growl Bass"],
        keys: ["Electric Keys", "Soft Keys", "Crystal Keys", "Vintage Keys"],
        plucks: ["Bell Pluck", "Guitar Pluck", "Harp Pluck", "Synth Pluck"],
        textures: ["Atmosphere", "Cinematic", "Drone", "Noise", "Sweep"]
      }
    },

    retroSynth: {
      name: "Retro Synth",
      category: "synth",
      icon: "🎹",
      description: "Sintetizador con 4 motores: Analog, FM, Wavetable y Sync",
      engines: ["analog", "fm", "table", "sync"],
      presets: {
        analog: ["Classic Saw", "Fat Bass", "Warm Pad", "Pulse Lead"],
        fm: ["DX Keys", "FM Bass", "Glass Bells", "Metallic"],
        table: ["Wave Pad", "Digital Lead", "PWM Strings", "Formant"],
        sync: ["Sync Lead", "Hard Sync", "Vintage Sync", "Screamer"]
      }
    },

    // ========== TECLADOS VINTAGE ==========
    vintageB3: {
      name: "Vintage B3",
      category: "keys",
      icon: "🎹",
      description: "Emulación de órgano Hammond B3 con gabinete Leslie",
      hasDrawbars: true,
      hasLeslie: true,
      presets: ["Gospel", "Jazz", "Rock", "Full Bars", "Ballad", "Percussive", "Mellow"]
    },

    vintageElectricPiano: {
      name: "Vintage Electric Piano",
      category: "keys",
      icon: "🎹",
      description: "Emulación de Rhodes, Wurlitzer y otros pianos eléctricos",
      models: ["rhodes", "wurlitzer", "clavinet"],
      presets: {
        rhodes: ["Classic Rhodes", "Bright Rhodes", "Chorus Rhodes", "Phaser Rhodes"],
        wurlitzer: ["Classic Wurly", "Bright Wurly", "Tremolo Wurly"],
        clavinet: ["Funky Clav", "Muted Clav", "Wah Clav"]
      }
    },

    vintageClavinet: {
      name: "Vintage Clav",
      category: "keys",
      icon: "🎹",
      description: "Emulación del Clavinet Hohner D6",
      pickupPositions: ["both", "upper", "lower"],
      presets: ["Funky", "Muted", "Brilliance", "Soft", "Classic"]
    },

    // ========== DRUMMER ==========
    drummer: {
      name: "Drummer",
      category: "drums",
      icon: "🥁",
      description: "28 bateristas virtuales + 3 percusionistas en 6 géneros",
      genres: {
        rock: {
          drummers: ["Kyle", "Anders", "Logan", "Max"],
          kits: ["SoCal", "East Bay", "Stadium", "Vintage"]
        },
        alternative: {
          drummers: ["Finn", "Nikki", "Nicky", "Aidan"],
          kits: ["Brooklyn", "East Bay", "Bluebird", "Retro"]
        },
        songwriter: {
          drummers: ["Jesse", "Macy", "Kristin", "Tyrell"],
          kits: ["Nashville", "Detroit", "Austin", "Motown"]
        },
        rnb: {
          drummers: ["Dez", "Anton", "Leah", "Rose"],
          kits: ["Neo Soul", "Modern R&B", "Vintage Soul", "Trap Soul"]
        },
        electronic: {
          drummers: ["Magnus", "Chiara", "Julius", "Niklas"],
          kits: ["Techno", "House", "EDM", "Dubstep", "Trap"]
        },
        latin: {
          drummers: ["Beto", "Luis", "Rosa"],
          kits: ["Salsa", "Bossa", "Cumbia", "Reggaeton"]
        }
      },
      controls: {
        complexity: { min: 0, max: 1, default: 0.5 },
        loudness: { min: 0, max: 1, default: 0.6 },
        swing: { min: 0, max: 1, default: 0 },
        fillFrequency: { min: 0, max: 1, default: 0.3 }
      },
      pieces: ["kick", "snare", "hihat", "toms", "cymbals", "percussion"]
    },

    // ========== PERCUSIONISTAS ==========
    percussionists: {
      name: "Percussionists",
      category: "percussion",
      icon: "🪘",
      drummers: ["Rodrigo", "Emanuel", "Gabriel"],
      kits: ["Latin Percussion", "World Percussion", "Electronic Perc"]
    }
  };

  // ============================================
  // SMART INSTRUMENTS
  // ============================================

  /**
   * Configuración de Smart Instruments (autocompletado inteligente)
   * Instrumentos que ayudan al usuario a tocar con acordes y patrones automáticos
   */
  const SMART_INSTRUMENTS = {
    guitar: {
      name: "Smart Guitar",
      icon: "🎸",
      modes: ["chords", "notes", "autoplay"],
      chordStrips: true,
      autoStrumPatterns: ["basic", "folk", "pop", "rock", "reggae", "latin"]
    },
    bass: {
      name: "Smart Bass",
      icon: "🎸",
      modes: ["notes", "patterns", "autoplay"],
      patterns: ["root", "fifths", "walking", "funk", "reggae"]
    },
    keyboard: {
      name: "Smart Keyboard",
      icon: "🎹",
      modes: ["chords", "notes", "autoplay"],
      chordStrips: true,
      arpeggiator: true
    },
    drums: {
      name: "Smart Drums",
      icon: "🥁",
      modes: ["pads", "patterns", "autoplay"],
      padLayout: "4x4"
    },
    strings: {
      name: "Smart Strings",
      icon: "🎻",
      modes: ["chords", "notes", "autoplay"],
      sections: ["violins", "violas", "cellos", "basses"]
    }
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene un instrumento virtual por ID
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|null} Configuración del instrumento
   */
  function getVirtualInstrument(instrumentId) {
    return GARAGEBAND_VIRTUAL_INSTRUMENTS[instrumentId] || null;
  }

  /**
   * Obtiene un Smart Instrument por ID
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|null} Configuración del instrumento
   */
  function getSmartInstrument(instrumentId) {
    return SMART_INSTRUMENTS[instrumentId] || null;
  }

  /**
   * Lista todos los instrumentos virtuales
   * @returns {string[]} IDs de instrumentos
   */
  function getVirtualInstrumentIds() {
    return Object.keys(GARAGEBAND_VIRTUAL_INSTRUMENTS);
  }

  /**
   * Lista todos los Smart Instruments
   * @returns {string[]} IDs de instrumentos
   */
  function getSmartInstrumentIds() {
    return Object.keys(SMART_INSTRUMENTS);
  }

  /**
   * Obtiene instrumentos por categoría
   * @param {string} category - Categoría (synth, keys, drums, percussion)
   * @returns {Object[]} Instrumentos de esa categoría
   */
  function getInstrumentsByCategory(category) {
    return Object.entries(GARAGEBAND_VIRTUAL_INSTRUMENTS)
      .filter(([_, instrument]) => instrument.category === category)
      .map(([id, instrument]) => ({ id, ...instrument }));
  }

  /**
   * Obtiene los bateristas disponibles para un género
   * @param {string} genre - Género musical
   * @returns {Object|null} Drummers y kits del género
   */
  function getDrummersForGenre(genre) {
    const drummer = GARAGEBAND_VIRTUAL_INSTRUMENTS.drummer;
    return drummer?.genres?.[genre] || null;
  }

  /**
   * Obtiene los presets de un instrumento
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|Array|null} Presets del instrumento
   */
  function getInstrumentPresets(instrumentId) {
    const instrument = GARAGEBAND_VIRTUAL_INSTRUMENTS[instrumentId];
    return instrument?.presets || null;
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  function getVirtualInstrumentsInfo() {
    const instruments = GARAGEBAND_VIRTUAL_INSTRUMENTS;
    const categories = {};

    Object.values(instruments).forEach(inst => {
      categories[inst.category] = (categories[inst.category] || 0) + 1;
    });

    return {
      totalVirtualInstruments: Object.keys(instruments).length,
      totalSmartInstruments: Object.keys(SMART_INSTRUMENTS).length,
      categories,
      drummerGenres: Object.keys(instruments.drummer?.genres || {}),
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const VirtualInstruments = {
    // Catálogos
    GARAGEBAND_VIRTUAL_INSTRUMENTS,
    SMART_INSTRUMENTS,

    // Funciones de consulta
    getVirtualInstrument,
    getSmartInstrument,
    getVirtualInstrumentIds,
    getSmartInstrumentIds,
    getInstrumentsByCategory,
    getDrummersForGenre,
    getInstrumentPresets,

    // Diagnóstico
    getVirtualInstrumentsInfo,
  };

  // Exportación dual
  window.VirtualInstruments = VirtualInstruments;

  // Compatibilidad con constantes globales
  // export retirado (consolidación duplicados): fuente única gana por orden de carga; const local se conserva para uso interno. Ver scripts/audit/find-duplicate-globals.js
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (SMART_INSTRUMENTS)

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = VirtualInstruments;
  }

  console.log('[VirtualInstruments] Módulo cargado');

})();
