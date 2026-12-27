/**
 * Consolidated Guitar Effects Module
 * Combines: guitar-fx.js, amp-models.js, remix-fx.js
 * Exports: GUITAR_FX_GENRE_PROFILES, AMP_MODELS, REMIX_FX_CONFIG
 */
(function() {
  'use strict';

  // ============================================
  // GUITAR FX GENRE PROFILES
  // ============================================
  // ⚠️ ESTA COPIA NO GANA: src/config/fx-configs.js declara la MISMA tabla y carga JUSTO
  // DESPUÉS (index.html 5118 → 5119), así que en runtime manda la suya. Añadir un género
  // aquí es un no-op silencioso — pasó con funkrock/grunge en r255 y lo cazó el test en
  // vivo del informe de excelencia. Editar fx-configs.js.
  const GUITAR_FX_GENRE_PROFILES = {
    // Géneros con alta ganancia
    metal: {
      amp: { model: "rectifier", gain: 0.85, bass: 0.7, mid: 0.5, treble: 0.75, presence: 0.8 },
      pedals: { overdrive: 0, distortion: 0.7, noiseGate: 0.6, eq: { low: 0.6, mid: 0.4, high: 0.7 } },
      cabinet: "4x12",
    },
    hardrock: {
      amp: { model: "plexi", gain: 0.7, bass: 0.6, mid: 0.65, treble: 0.7, presence: 0.65 },
      pedals: { overdrive: 0.5, distortion: 0.3, chorus: 0, delay: 0.2 },
      cabinet: "4x12",
    },

    // funkrock: el sonido NO es el muro — es la guitarra picada con wah y poco gain
    // (funk rock californiano/crossover). Sin entrada caía al perfil genérico y sonaba a rock cualquiera.
    funkrock: {
      amp: { model: "twin", gain: 0.34, bass: 0.5, mid: 0.72, treble: 0.68, presence: 0.6 },
      pedals: { overdrive: 0.35, distortion: 0.1, wah: 0.55, compressor: 0.5, chorus: 0.1, delay: 0.1 },
      cabinet: "2x12",
    },
    // grunge: fuzz sucio de válvula reventada, medios hundidos y nada de brillo pulido.
    grunge: {
      amp: { model: "plexi", gain: 0.62, bass: 0.72, mid: 0.38, treble: 0.55, presence: 0.45 },
      pedals: { overdrive: 0.3, distortion: 0.55, fuzz: 0.45, chorus: 0.18, delay: 0.15, noiseGate: 0.2 },
      cabinet: "4x12",
    },
    punk: {
      amp: { model: "jcm800", gain: 0.6, bass: 0.5, mid: 0.7, treble: 0.65, presence: 0.6 },
      pedals: { overdrive: 0.4, distortion: 0.2, chorus: 0, delay: 0 },
      cabinet: "4x12",
    },
    rock: {
      amp: { model: "twin", gain: 0.5, bass: 0.55, mid: 0.6, treble: 0.6, presence: 0.55 },
      pedals: { overdrive: 0.4, distortion: 0, chorus: 0.15, delay: 0.25 },
      cabinet: "2x12",
    },

    // Géneros limpios/con efectos
    reggae: {
      amp: { model: "twin", gain: 0.25, bass: 0.5, mid: 0.5, treble: 0.45, presence: 0.4 },
      pedals: { overdrive: 0, distortion: 0, chorus: 0.4, delay: 0.5, reverb: 0.4 },
      cabinet: "1x12",
      wahWah: { enabled: false },
    },
    ska: {
      amp: { model: "twin", gain: 0.3, bass: 0.45, mid: 0.55, treble: 0.6, presence: 0.5 },
      pedals: { overdrive: 0.15, distortion: 0, chorus: 0.3, delay: 0.2 },
      cabinet: "2x12",
    },
    funk: {
      amp: { model: "twin", gain: 0.35, bass: 0.5, mid: 0.6, treble: 0.65, presence: 0.55 },
      pedals: { overdrive: 0.2, distortion: 0, chorus: 0.2, phaser: 0.3, compressor: 0.5 },
      cabinet: "2x12",
      wahWah: { enabled: true, mode: "auto", rate: 3, depth: 0.7 },
    },
    blues: {
      amp: { model: "tweed", gain: 0.45, bass: 0.5, mid: 0.55, treble: 0.55, presence: 0.5 },
      pedals: { overdrive: 0.35, distortion: 0, chorus: 0.1, delay: 0.3, reverb: 0.35 },
      cabinet: "1x12",
    },
    jazz: {
      amp: { model: "twin", gain: 0.2, bass: 0.45, mid: 0.5, treble: 0.4, presence: 0.35 },
      pedals: { overdrive: 0, distortion: 0, chorus: 0.25, reverb: 0.4 },
      cabinet: "1x12",
    },

    // Default
    mixed: {
      amp: { model: "twin", gain: 0.4, bass: 0.5, mid: 0.5, treble: 0.5, presence: 0.5 },
      pedals: { overdrive: 0.2, distortion: 0, chorus: 0.15, delay: 0.2 },
      cabinet: "2x12",
    }
  };

  // ============================================
  // AMP MODELS
  // ============================================
  const AMP_MODELS = {
    clean: {
      name: "Clean Twin",
      description: "Sonido limpio estilo Fender Twin Reverb",
      drive: 0.1,
      bass: 0.5,
      mid: 0.5,
      treble: 0.6,
      presence: 0.5,
      preGain: 1,
      postGain: 0.7,
    },
    crunch: {
      name: "British Crunch",
      description: "Crunch estilo Marshall JCM800",
      drive: 0.5,
      bass: 0.6,
      mid: 0.7,
      treble: 0.6,
      presence: 0.6,
      preGain: 1.5,
      postGain: 0.6,
    },
    highGain: {
      name: "High Gain",
      description: "Alta ganancia estilo Mesa Rectifier",
      drive: 0.8,
      bass: 0.7,
      mid: 0.5,
      treble: 0.7,
      presence: 0.7,
      preGain: 2,
      postGain: 0.5,
    },
    vintage: {
      name: "Vintage Vox",
      description: "Sonido vintage estilo Vox AC30",
      drive: 0.4,
      bass: 0.4,
      mid: 0.6,
      treble: 0.7,
      presence: 0.5,
      preGain: 1.2,
      postGain: 0.65,
    },
    metal: {
      name: "Metal Monster",
      description: "Ganancia extrema para metal",
      drive: 0.95,
      bass: 0.8,
      mid: 0.3,
      treble: 0.8,
      presence: 0.8,
      preGain: 3,
      postGain: 0.4,
    },
  };

  // ============================================
  // REMIX FX CONFIG
  // ============================================
  const REMIX_FX_CONFIG = {
    effects: {
      filter: {
        name: "Filter",
        icon: "🎚️",
        type: "xy",
        params: { frequency: [20, 20000], resonance: [0, 20] }
      },
      repeater: {
        name: "Repeater",
        icon: "🔁",
        type: "button",
        divisions: ["1/2", "1/4", "1/8", "1/16", "1/32"]
      },
      orbit: {
        name: "Orbit",
        icon: "🌀",
        type: "xy",
        params: { rate: [0.1, 20], depth: [0, 1] }
      },
      reverse: {
        name: "Reverse",
        icon: "⏪",
        type: "button"
      },
      scratch: {
        name: "Scratch",
        icon: "💿",
        type: "xy",
        params: { position: [-1, 1], speed: [0, 2] }
      },
      downsample: {
        name: "Downsample",
        icon: "📉",
        type: "slider",
        params: { bits: [1, 16], rate: [100, 44100] }
      },
      gater: {
        name: "Gater",
        icon: "🚪",
        type: "button",
        divisions: ["1/4", "1/8", "1/16", "1/32"]
      },
      killswitch: {
        name: "Kill Switch",
        icon: "⚡",
        type: "xy",
        params: { rate: [1, 32], pattern: ["toggle", "rhythmic", "random"] },
        description: "Rhythmic kill switch effect (pickup toggle stutter)"
      }
    }
  };

  // ============================================
  // EXPORTS
  // ============================================
  // export retirado (lote colisiones 2026-07-09): GUITAR_FX_GENRE_PROFILES —
  // copia RANCIA pisada por fx-configs.js (carga justo después y gana, 11 claves).
  window.AMP_MODELS = AMP_MODELS;
  window.REMIX_FX_CONFIG = REMIX_FX_CONFIG;

  console.log('[effects-guitar] Modulo consolidado cargado');
})();
