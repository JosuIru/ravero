/**
 * Instrument Engine Module
 * Motor centralizado para síntesis y reproducción de instrumentos.
 * Gestiona presets, voice management y sample handling.
 */

(function () {
  "use strict";

  // ============================================
  // CONSTANTES DE CONFIGURACIÓN
  // ============================================

  // Móvil 4→6 ("suena mal en el Redmi 8"): con 4, una banda acústica (celta: fiddle +
  // cello + acordeón + bajo + drone) agota el cupo y el robo de voz CORTA notas del
  // lead a mitad — se oye a trompicones. 6 cubre la banda típica; la protección real
  // bajo carga la lleva tune-mobile-runtime-caps (capa dinámicamente si la CPU sufre).
  const MAX_SUSTAINED_VOICES_MOBILE = 6;
  const MAX_SUSTAINED_VOICES_DESKTOP = 12;
  const DEFAULT_RELEASE_TIME = 0.28;

  // ============================================
  // PRESETS DE INSTRUMENTOS
  // ============================================

  /**
   * Configuraciones de síntesis por preset.
   * Cada preset define: wave1, wave2, detune, ADSR, filter, subGain, noise
   */
  const INSTRUMENT_PRESETS = {
    lead: {
      wave1: "sawtooth", wave2: "square", detune: 7,
      attack: 0.006, decay: 0.2, sustain: 0.48, release: 0.26,
      filter: 3000, q: 0.8, noise: 0, subGain: 0
    },
    pluck: {
      wave1: "triangle", wave2: "sine", detune: 5,
      attack: 0.004, decay: 0.24, sustain: 0.22, release: 0.18,
      filter: 2800, q: 0.8, noise: 0, subGain: 0
    },
    pad: {
      wave1: "sawtooth", wave2: "triangle", detune: 8,
      attack: 0.12, decay: 0.3, sustain: 0.5, release: 0.55,
      filter: 1600, q: 0.8, noise: 0, subGain: 0
    },
    sub: {
      wave1: "square", wave2: "sine", detune: 0,
      attack: 0.01, decay: 0.22, sustain: 0.55, release: 0.32,
      filter: 1100, q: 0.8, noise: 0, subGain: 0
    },
    supersaw: {
      wave1: "sawtooth", wave2: "sawtooth", detune: 14,
      attack: 0.008, decay: 0.2, sustain: 0.52, release: 0.26,
      filter: 3200, q: 0.8, noise: 0, subGain: 0
    },
    bell: {
      wave1: "sine", wave2: "triangle", detune: 19,
      attack: 0.003, decay: 0.55, sustain: 0.15, release: 0.45,
      filter: 4400, q: 0.8, noise: 0, subGain: 0
    },
    darkpad: {
      wave1: "triangle", wave2: "sawtooth", detune: 11,
      attack: 0.18, decay: 0.52, sustain: 0.62, release: 0.78,
      filter: 1200, q: 1.2, noise: 0.06, subGain: 0.2
    },
    infernalbass: {
      wave1: "sawtooth", wave2: "square", detune: 3,
      attack: 0.006, decay: 0.22, sustain: 0.48, release: 0.24,
      filter: 1100, q: 1.2, noise: 0.02, subGain: 0.42
    },
    organ: {
      // Hammond más CÁLIDO: antes lideraba con square (zumbona) a filter 1800 → órgano
      // chillón/barato que sonaba mal, sobre todo bajo las guitarras distorsionadas del
      // hard rock. Ahora triangle como cuerpo + square como armónico hueco secundario,
      // filtro más bajo (1800→1400) y q más suave (0.9→0.78) → redondo, menos buzz.
      wave1: "triangle", wave2: "square", detune: 2,
      attack: 0.01, decay: 0.18, sustain: 0.78, release: 0.32,
      filter: 1400, q: 0.78, noise: 0, subGain: 0.2
    },
    flute: {
      wave1: "sine", wave2: "triangle", detune: 1,
      attack: 0.035, decay: 0.2, sustain: 0.58, release: 0.28,
      filter: 3600, q: 0.6, noise: 0.06, subGain: 0
    },
    guitar: {
      wave1: "triangle", wave2: "sawtooth", detune: 7,
      attack: 0.008, decay: 0.26, sustain: 0.42, release: 0.24,
      filter: 2600, q: 1.4, noise: 0.12, subGain: 0.12
    },
    "guitar-electric-synth": {
      wave1: "sawtooth", wave2: "square", detune: 9,
      attack: 0.008, decay: 0.18, sustain: 0.52, release: 0.28,
      filter: 3200, q: 1.2, noise: 0.06, subGain: 0.12
    },
    "guitar-spanish-synth": {
      wave1: "triangle", wave2: "sawtooth", detune: 6,
      attack: 0.012, decay: 0.22, sustain: 0.48, release: 0.35,
      filter: 2800, q: 1.3, noise: 0.1, subGain: 0.1
    },
    "piano-grand": {
      wave1: "triangle", wave2: "sine", detune: 2,
      attack: 0.004, decay: 0.38, sustain: 0.32, release: 0.55,
      filter: 3400, q: 0.5, noise: 0.03, subGain: 0.15
    },
    cello: {
      wave1: "sawtooth", wave2: "triangle", detune: 4,
      attack: 0.045, decay: 0.3, sustain: 0.68, release: 0.72,
      filter: 1400, q: 0.8, noise: 0.01, subGain: 0.25
    },
    violin: {
      wave1: "sawtooth", wave2: "triangle", detune: 6,
      attack: 0.025, decay: 0.25, sustain: 0.58, release: 0.42,
      filter: 2800, q: 1.0, noise: 0.02, subGain: 0.1
    },
    "mic-sample": {
      wave1: "sine", wave2: "sine", detune: 0,
      attack: 0.006, decay: 0.16, sustain: 0.75, release: 0.28,
      filter: 3800, q: 0.7, noise: 0, subGain: 0
    }
  };

  // Default preset si no se encuentra
  const DEFAULT_PRESET = {
    wave1: "sawtooth", wave2: "square", detune: 7,
    attack: 0.01, decay: 0.22, sustain: 0.45, release: 0.28,
    filter: 2600, q: 0.8, noise: 0, subGain: 0
  };

  // ============================================
  // UTILIDADES MIDI
  // ============================================

  /**
   * Pre-computed MIDI to frequency table (A4 = 440Hz)
   */
  const MIDI_FREQ_TABLE = new Float32Array(128);
  for (let i = 0; i < 128; i++) {
    MIDI_FREQ_TABLE[i] = 440 * Math.pow(2, (i - 69) / 12);
  }

  /**
   * Convierte nota MIDI a frecuencia Hz.
   * @param {number} midi - Nota MIDI (0-127)
   * @returns {number} Frecuencia en Hz
   */
  function midiToFrequency(midi) {
    const clamped = Math.max(0, Math.min(127, Math.round(midi)));
    return MIDI_FREQ_TABLE[clamped];
  }

  /**
   * Convierte frecuencia Hz a nota MIDI más cercana.
   * @param {number} freq - Frecuencia en Hz
   * @returns {number} Nota MIDI (0-127)
   */
  function frequencyToMidi(freq) {
    if (freq <= 0) return 0;
    const midi = 69 + 12 * Math.log2(freq / 440);
    return Math.max(0, Math.min(127, Math.round(midi)));
  }

  /**
   * Obtiene el nombre de nota desde MIDI.
   * @param {number} midi - Nota MIDI
   * @returns {string} Nombre de nota (e.g., "C4", "F#3")
   */
  function midiToNoteName(midi) {
    const noteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const octave = Math.floor(midi / 12) - 1;
    const noteName = noteNames[midi % 12];
    return `${noteName}${octave}`;
  }

  // ============================================
  // CONFIGURACIÓN DE PRESETS
  // ============================================

  /**
   * Obtiene la configuración de síntesis para un preset.
   * Compatible con la función original getInstrumentConfig().
   * @param {string} preset - Nombre del preset
   * @returns {Object} Configuración de síntesis
   */
  function getPresetConfig(preset) {
    return INSTRUMENT_PRESETS[preset] || DEFAULT_PRESET;
  }

  /**
   * Lista todos los presets disponibles.
   * @returns {string[]} Nombres de presets
   */
  function listPresets() {
    return Object.keys(INSTRUMENT_PRESETS);
  }

  /**
   * Añade o modifica un preset personalizado.
   * @param {string} name - Nombre del preset
   * @param {Object} config - Configuración de síntesis
   */
  function setCustomPreset(name, config) {
    INSTRUMENT_PRESETS[name] = { ...DEFAULT_PRESET, ...config };
  }

  // ============================================
  // VOICE POOL MANAGEMENT
  // ============================================

  /**
   * Pool de voces activas para limitar polifonía.
   */
  const voicePool = {
    maxVoices: 12,
    activeVoices: new Map(),

    /**
     * Configura el límite de voces según el dispositivo.
     * @param {boolean} isMobile - Si es dispositivo móvil
     */
    configure(isMobile) {
      // Knob en vivo para calibrar en el dispositivo (consola o ?voices= en el shim
      // del deploy): window.MOBILE_MAX_SUSTAINED_VOICES.
      const mobileOverride = Number(window.MOBILE_MAX_SUSTAINED_VOICES);
      const mobileMax = Number.isFinite(mobileOverride)
        ? Math.max(2, Math.min(12, mobileOverride))
        : MAX_SUSTAINED_VOICES_MOBILE;
      this.maxVoices = isMobile ? mobileMax : MAX_SUSTAINED_VOICES_DESKTOP;
    },

    /**
     * Verifica si se puede añadir una nueva voz.
     * @returns {boolean}
     */
    canAddVoice() {
      return this.activeVoices.size < this.maxVoices;
    },

    /**
     * Registra una voz activa.
     * @param {number} midi - Nota MIDI
     * @param {Object} voiceData - Datos de la voz
     */
    addVoice(midi, voiceData) {
      this.activeVoices.set(midi, voiceData);
    },

    /**
     * Elimina una voz del pool.
     * @param {number} midi - Nota MIDI
     * @returns {Object|undefined} Datos de la voz eliminada
     */
    removeVoice(midi) {
      const voice = this.activeVoices.get(midi);
      this.activeVoices.delete(midi);
      return voice;
    },

    /**
     * Verifica si una voz está activa.
     * @param {number} midi - Nota MIDI
     * @returns {boolean}
     */
    hasVoice(midi) {
      return this.activeVoices.has(midi);
    },

    /**
     * Obtiene una voz activa.
     * @param {number} midi - Nota MIDI
     * @returns {Object|undefined}
     */
    getVoice(midi) {
      return this.activeVoices.get(midi);
    },

    /**
     * Obtiene todas las notas activas.
     * @returns {number[]}
     */
    getActiveMidiNotes() {
      return Array.from(this.activeVoices.keys());
    },

    /**
     * Limpia todas las voces.
     */
    clear() {
      this.activeVoices.clear();
    },

    /**
     * Estadísticas del pool.
     * @returns {Object}
     */
    getStats() {
      return {
        activeCount: this.activeVoices.size,
        maxVoices: this.maxVoices,
        utilization: `${((this.activeVoices.size / this.maxVoices) * 100).toFixed(1)}%`
      };
    }
  };

  // ============================================
  // SAMPLE UTILITIES
  // ============================================

  /**
   * Analiza el nombre de archivo de sample para extraer info MIDI.
   * @param {string} name - Nombre del archivo
   * @returns {number|null} Nota MIDI o null
   */
  function parseMidiFromFilename(name) {
    if (!name) return null;

    // Formato: C4.wav, D#3.wav, etc.
    const noteMatch = name.match(/^([A-Ga-g])([#b]?)(-?\d+)/);
    if (noteMatch) {
      const noteNames = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
      const base = noteNames[noteMatch[1].toUpperCase()];
      if (base === undefined) return null;

      let semitone = base;
      if (noteMatch[2] === "#") semitone += 1;
      if (noteMatch[2] === "b") semitone -= 1;

      const octave = parseInt(noteMatch[3], 10);
      return (octave + 1) * 12 + semitone;
    }

    // Formato: 60.wav (número MIDI directo)
    const midiMatch = name.match(/^(\d{1,3})\b/);
    if (midiMatch) {
      const midi = parseInt(midiMatch[1], 10);
      if (midi >= 0 && midi <= 127) return midi;
    }

    return null;
  }

  /**
   * Detecta si un archivo es un sample de release.
   * @param {string} name - Nombre del archivo
   * @returns {boolean}
   */
  function isReleaseSample(name) {
    if (!name) return false;
    const lower = name.toLowerCase();
    return lower.includes("_rel") || lower.includes("-rel") || lower.includes("release");
  }

  /**
   * Analiza el rango MIDI desde el nombre del archivo.
   * Formato: C3-C5.wav o 48-72.wav
   * @param {string} name - Nombre del archivo
   * @returns {Object|null} { low, high } o null
   */
  function parseMidiRange(name) {
    if (!name) return null;

    // Formato numérico: 48-72.wav
    const numMatch = name.match(/(\d{1,3})-(\d{1,3})/);
    if (numMatch) {
      const low = parseInt(numMatch[1], 10);
      const high = parseInt(numMatch[2], 10);
      if (low >= 0 && low <= 127 && high >= 0 && high <= 127) {
        return { low: Math.min(low, high), high: Math.max(low, high) };
      }
    }

    return null;
  }

  // ============================================
  // CLASIFICACIÓN DE INSTRUMENTOS
  // ============================================

  const DRUM_LIKE_INSTRUMENTS = new Set([
    "drums", "drum", "kick", "snare", "hihat", "percussion", "perc",
    "tom", "cymbal", "crash", "ride", "808", "909", "clap", "shaker"
  ]);

  const BASS_LIKE_INSTRUMENTS = new Set([
    "bass", "sub", "synth-bass", "electric-bass", "upright-bass",
    "808-bass", "acid-bass", "reese"
  ]);

  /**
   * Determina si un instrumento es de tipo percusión.
   * @param {string} instrumentId - ID del instrumento
   * @returns {boolean}
   */
  function isDrumLike(instrumentId) {
    if (!instrumentId) return false;
    const lower = instrumentId.toLowerCase();
    for (const keyword of DRUM_LIKE_INSTRUMENTS) {
      if (lower.includes(keyword)) return true;
    }
    return false;
  }

  /**
   * Determina si un instrumento es de tipo bajo.
   * @param {string} instrumentId - ID del instrumento
   * @returns {boolean}
   */
  function isBassLike(instrumentId) {
    if (!instrumentId) return false;
    const lower = instrumentId.toLowerCase();
    for (const keyword of BASS_LIKE_INSTRUMENTS) {
      if (lower.includes(keyword)) return true;
    }
    return false;
  }

  // ============================================
  // EFECTOS HELPERS
  // ============================================

  /**
   * Calcula parámetros de distorsión normalizados.
   * @param {number} amount - Cantidad (0-1)
   * @returns {Object} { drive, mix, curve }
   */
  function calculateDistortionParams(amount) {
    const normalized = Math.max(0, Math.min(1, amount));
    return {
      drive: normalized * 4,
      mix: 0.3 + normalized * 0.5,
      curve: Math.floor(normalized * 50) + 10
    };
  }

  /**
   * Calcula parámetros de wavefolder.
   * @param {number} amount - Cantidad (0-1)
   * @returns {Object} { folds, mix }
   */
  function calculateFoldParams(amount) {
    const normalized = Math.max(0, Math.min(1, amount));
    return {
      folds: 1 + normalized * 3,
      mix: 0.2 + normalized * 0.6
    };
  }

  /**
   * Calcula parámetros de bitcrusher.
   * @param {number} amount - Cantidad (0-1)
   * @returns {Object} { bits, sampleRateReduction }
   */
  function calculateCrushParams(amount) {
    const normalized = Math.max(0, Math.min(1, amount));
    return {
      bits: 16 - Math.floor(normalized * 12),
      sampleRateReduction: 1 + Math.floor(normalized * 15)
    };
  }

  // ============================================
  // ESTADÍSTICAS Y DIAGNÓSTICO
  // ============================================

  /**
   * Obtiene estadísticas del motor de instrumentos.
   * @returns {Object}
   */
  function getStats() {
    return {
      presetsCount: Object.keys(INSTRUMENT_PRESETS).length,
      voicePool: voicePool.getStats(),
      constants: {
        maxVoicesMobile: MAX_SUSTAINED_VOICES_MOBILE,
        maxVoicesDesktop: MAX_SUSTAINED_VOICES_DESKTOP,
        defaultRelease: DEFAULT_RELEASE_TIME
      }
    };
  }

  // ============================================
  // INICIALIZACIÓN
  // ============================================

  /**
   * Inicializa el motor de instrumentos.
   * @param {Object} options - Opciones de configuración
   */
  function init(options = {}) {
    // Móvil REAL: bajo el disfraz del deploy IS_MOBILE_DEVICE es false en teléfonos
    // y el pool quedaba en 12 voces de escritorio (y el knob ?voices= era no-op).
    const isMobile = options.isMobile
      || (typeof window.isRealMobileAudioDevice === "function"
        ? window.isRealMobileAudioDevice()
        : (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE));
    voicePool.configure(isMobile);
    console.log(`[InstrumentEngine] Inicializado - max voces: ${voicePool.maxVoices}`);
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  window.InstrumentEngine = {
    // Inicialización
    init,
    getStats,

    // Presets
    INSTRUMENT_PRESETS,
    DEFAULT_PRESET,
    getPresetConfig,
    listPresets,
    setCustomPreset,

    // MIDI utilities
    midiToFrequency,
    frequencyToMidi,
    midiToNoteName,
    MIDI_FREQ_TABLE,

    // Voice pool
    voicePool,

    // Sample utilities
    parseMidiFromFilename,
    isReleaseSample,
    parseMidiRange,

    // Clasificación
    isDrumLike,
    isBassLike,
    DRUM_LIKE_INSTRUMENTS,
    BASS_LIKE_INSTRUMENTS,

    // Efectos
    calculateDistortionParams,
    calculateFoldParams,
    calculateCrushParams,

    // Constantes
    MAX_SUSTAINED_VOICES_MOBILE,
    MAX_SUSTAINED_VOICES_DESKTOP,
    DEFAULT_RELEASE_TIME
  };

  // Alias para compatibilidad
  window.IE = window.InstrumentEngine;

  console.log("[InstrumentEngine] Módulo cargado");
})();
