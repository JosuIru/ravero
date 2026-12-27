/**
 * Instrument Configurations Module
 * Contains configuration constants for instruments, samplers, orchestration,
 * drum patterns, amp models, groove templates, and drum fills.
 *
 * @module instrument-configs
 */
(function(global) {
  "use strict";

  // ========================================================================
  // INSTRUMENT_REAL_SAMPLER_BANKS
  // ========================================================================
  // NOTA: La definición canónica de INSTRUMENT_REAL_SAMPLER_BANKS está en
  // src/config/instruments-real.js para evitar duplicación y garantizar
  // valores consistentes (especialmente rootMidi).
  // Este módulo accede a ella mediante window.INSTRUMENT_REAL_SAMPLER_BANKS
  // ========================================================================

  /**
   * Orchestration profiles for different song sections
   * Controls track activation and volume per section
   */
  const ORCHESTRATION_PROFILES = {
    intro: {
      tracks: {
        // OJO: ESTA TABLA NO SE APLICA (comprobado 2026-08-10). Se intentó dar bombo a la
        // intro para curar los huecos del arranque y NO tuvo ningún efecto: medidos en vivo,
        // kick, bass y hihat están los tres a 0,80 uniforme durante la fase intro, no a los
        // valores de aquí (0 / 0,6 / 0,5), y `getOrchestrationState()` ni siquiera responde.
        // Quien gobierna de verdad el volumen de estos canales es otro (SectionOrchestration
        // y el seed de mezcla). Antes de tocar nada aquí, comprobar con un contador que este
        // perfil llega — es la tercera capa de esta sesión que resulta estar escrita y muda.
        kick: { active: false, fadeIn: 4, volume: 0 },
        snare: { active: false, fadeIn: 0, volume: 0 },
        hihat: { active: true, fadeIn: 2, volume: 0.5 },
        clap: { active: false, fadeIn: 0, volume: 0 },
        bass: { active: true, fadeIn: 2, volume: 0.6 },
      },
      description: "Entrada suave, solo hi-hat y bass"
    },
    verse: {
      tracks: {
        kick: { active: true, fadeIn: 1, volume: 0.85 },
        snare: { active: true, fadeIn: 1, volume: 0.7 },
        hihat: { active: true, fadeIn: 0, volume: 0.65 },
        clap: { active: false, fadeIn: 0, volume: 0 },
        bass: { active: true, fadeIn: 0, volume: 0.8 },
      },
      description: "Drums basicos, sin clap"
    },
    chorus: {
      tracks: {
        kick: { active: true, fadeIn: 0, volume: 0.92 },
        snare: { active: true, fadeIn: 0, volume: 0.78 },
        hihat: { active: true, fadeIn: 0, volume: 0.62 },
        clap: { active: true, fadeIn: 0, volume: 0.52 },
        bass: { active: true, fadeIn: 0, volume: 0.84 },
      },
      description: "Seccion abierta, pero con headroom"
    },
    build: {
      tracks: {
        kick: { active: true, fadeIn: 0, volume: 0.9 },
        snare: { active: true, fadeIn: 0, volume: 0.85, roll: true },
        hihat: { active: true, fadeIn: 0, volume: 0.8, openProgression: true },
        clap: { active: false, fadeIn: 0, volume: 0 },
        bass: { active: true, fadeIn: 0, volume: 0.7 },
      },
      description: "Build-up con snare roll y hi-hat abriendo"
    },
    drop: {
      tracks: {
        kick: { active: true, fadeIn: 0, volume: 0.96 },
        snare: { active: true, fadeIn: 0, volume: 0.82 },
        hihat: { active: true, fadeIn: 0, volume: 0.68 },
        clap: { active: true, fadeIn: 0, volume: 0.6 },
        bass: { active: true, fadeIn: 0, volume: 0.9 },
      },
      description: "Maxima energia controlada"
    },
    break: {
      tracks: {
        kick: { active: false, fadeOut: 1, volume: 0 },
        snare: { active: false, fadeOut: 1, volume: 0 },
        hihat: { active: true, fadeIn: 0, volume: 0.4 },
        clap: { active: false, fadeOut: 0, volume: 0 },
        bass: { active: true, fadeIn: 0, volume: 0.5 },
      },
      description: "Breakdown, sin kick ni snare"
    },
    bridge: {
      tracks: {
        kick: { active: true, fadeIn: 2, volume: 0.7 },
        snare: { active: false, fadeIn: 0, volume: 0 },
        hihat: { active: true, fadeIn: 0, volume: 0.55 },
        clap: { active: true, fadeIn: 1, volume: 0.5 },
        bass: { active: true, fadeIn: 0, volume: 0.75 },
      },
      description: "Variacion, clap en lugar de snare"
    },
    outro: {
      tracks: {
        kick: { active: true, fadeOut: 4, volume: 0.6 },
        snare: { active: false, fadeOut: 2, volume: 0 },
        hihat: { active: true, fadeOut: 4, volume: 0.4 },
        clap: { active: false, fadeOut: 0, volume: 0 },
        bass: { active: true, fadeOut: 4, volume: 0.5 },
      },
      description: "Fade out gradual"
    },
  };

  /**
   * Section-specific real sampler bank configurations per genre
   */
  const AUTO_COMPOSER_SECTION_REAL_BANKS = {
    rock: {
      verse: ["guitar-electric", "bass-electric"],
      build: ["guitar-electric", "violin", "organ"],
      drop: ["guitar-electric", "bass-electric", "trumpet", "organ"],
      break: ["guitar-spanish", "cello", "organ"],
      loop: ["guitar-electric", "bass-electric"],
    },
    punk: {
      verse: ["guitar-electric", "bass-electric"],
      build: ["guitar-electric", "bass-electric"],
      drop: ["guitar-electric", "bass-electric", "trumpet"],
      break: ["bass-electric", "guitar-spanish"],
      loop: ["guitar-electric", "bass-electric"],
    },
    reggae: {
      verse: ["guitar-spanish", "bass-electric", "organ"],
      build: ["guitar-spanish", "bass-electric", "organ", "accordion", "trumpet", "sax"],
      drop: ["guitar-spanish", "bass-electric", "organ", "trumpet", "sax", "accordion"],
      break: ["accordion", "organ", "cello", "guitar-spanish"],
      loop: ["guitar-spanish", "bass-electric", "organ", "trumpet"],
    },
    ska: {
      verse: ["guitar-spanish", "bass-electric", "organ", "trumpet", "sax"],
      build: ["guitar-spanish", "bass-electric", "organ", "trumpet", "sax", "accordion"],
      drop: ["guitar-spanish", "bass-electric", "organ", "trumpet", "sax", "accordion"],
      break: ["accordion", "organ", "sax", "guitar-spanish"],
      loop: ["guitar-spanish", "bass-electric", "organ", "trumpet"],
    },
    // techno/hardtechno/industrial: SIN bancos reales por seccion (antes
    // bass-electric/cello/violin). El lead de estos generos es synth brillante
    // (ver AUTO_COMPOSER_GENRE_BANKS vacio + identidad con presets lead/supersaw).
    // Si se dejaran aqui, getAutoComposerPreferredRealBanks cargaria un sample
    // grave en el slot melodico y el lead volveria a sonar apagado y sin agudos.
    goa: {
      verse: ["cello", "violin"],
      build: ["cello", "violin", "bass-electric"],
      drop: ["cello", "bass-electric", "violin"],
      break: ["violin", "cello"],
      loop: ["cello", "violin", "bass-electric"],
    },
    psytrance: {
      verse: ["cello", "bass-electric"],
      build: ["cello", "bass-electric", "violin"],
      drop: ["cello", "bass-electric"],
      break: ["violin", "cello"],
      loop: ["cello", "bass-electric"],
    },
    acid: {
      verse: ["bass-electric"],
      build: ["bass-electric", "cello"],
      drop: ["bass-electric", "cello"],
      break: ["cello"],
      loop: ["bass-electric"],
    },
    dubstep: {
      verse: ["bass-electric"],
      build: ["bass-electric", "cello"],
      drop: ["bass-electric", "cello"],
      break: ["cello", "violin"],
      loop: ["bass-electric"],
    },
    drumandbass: {
      verse: ["bass-electric"],
      build: ["bass-electric", "violin"],
      drop: ["bass-electric", "cello"],
      break: ["violin", "cello"],
      loop: ["bass-electric"],
    },
    // === Consolidado: antes en el Object.assign de app.js (fuente unica aqui) ===
    pop: {
      verse: ["guitar-electric", "guitar-spanish", "bass-electric", "piano-acoustic"],
      build: ["guitar-electric", "violin", "trumpet", "piano-acoustic"],
      drop: ["guitar-electric", "bass-electric", "trumpet"],
      break: ["accordion", "violin", "cello", "piano-acoustic"],
      loop: ["guitar-electric", "guitar-spanish", "bass-electric"],
    },
    reggaeton: {
      verse: ["bass-electric", "guitar-spanish", "trumpet"],
      build: ["guitar-spanish", "trumpet", "accordion"],
      drop: ["bass-electric", "trumpet", "guitar-electric"],
      break: ["accordion", "guitar-spanish", "cello"],
      loop: ["bass-electric", "guitar-spanish", "trumpet"],
    },
    afrobeats: {
      verse: ["guitar-spanish", "bass-electric", "trumpet", "kalimba"],
      build: ["trumpet", "accordion", "violin", "kalimba"],
      drop: ["guitar-spanish", "bass-electric", "trumpet"],
      break: ["accordion", "guitar-spanish", "cello", "kalimba"],
      loop: ["guitar-spanish", "bass-electric", "trumpet"],
    },
    metal: {
      verse: ["guitar-electric", "bass-electric", "guitar-spanish"],
      build: ["guitar-electric", "bass-electric", "cello"],
      drop: ["guitar-electric", "bass-electric", "trumpet"],
      break: ["cello", "bass-electric", "guitar-spanish"],
      loop: ["guitar-electric", "bass-electric", "cello"],
    },
    synthwave: {
      verse: ["violin", "accordion-real", "bass-electric"],
      build: ["violin", "trumpet", "accordion-real", "glass"],
      drop: ["bass-electric", "violin", "trumpet", "tubular-bells"],
      break: ["accordion-real", "cello", "violin", "glass"],
      loop: ["violin", "accordion-real", "bass-electric"],
    },
    drill: {
      verse: ["bass-electric", "cello", "guitar-electric"],
      build: ["cello", "trumpet", "bass-electric"],
      drop: ["bass-electric", "guitar-electric", "trumpet"],
      break: ["cello", "accordion", "bass-electric"],
      loop: ["bass-electric", "cello", "guitar-electric"],
    },
    // === Recuperados de auto-composer.js (antes caian a fallback por orden de carga) ===
    hardrock: {
      verse: ["guitar-electric", "bass-electric"],
      build: ["guitar-electric", "bass-electric", "violin"],
      drop: ["guitar-electric", "bass-electric"],
      break: ["guitar-spanish", "cello"],
      loop: ["guitar-electric", "bass-electric"],
    },
    house: {
      verse: ["rhodes", "bass-electric", "organ", "piano-acoustic"],
      build: ["rhodes", "bass-electric", "organ", "violin", "piano-acoustic"],
      drop: ["rhodes", "bass-electric", "organ", "trumpet"],
      break: ["rhodes", "organ", "cello", "piano-acoustic"],
      loop: ["rhodes", "bass-electric", "organ"],
    },
    deephouse: {
      verse: ["rhodes", "bass-electric", "organ", "piano-acoustic"],
      build: ["rhodes", "bass-electric", "organ", "cello", "piano-acoustic"],
      drop: ["rhodes", "bass-electric", "organ"],
      break: ["rhodes", "organ", "violin", "cello", "piano-acoustic"],
      loop: ["rhodes", "bass-electric", "organ"],
    },
    techhouse: {
      verse: ["bass-electric", "rhodes"],
      build: ["bass-electric", "rhodes", "cello"],
      drop: ["bass-electric", "rhodes"],
      break: ["cello", "rhodes"],
      loop: ["bass-electric", "rhodes"],
    },
    dark: {
      verse: ["cello", "bass-electric", "tubular-bells"],
      build: ["cello", "bass-electric", "violin", "glass"],
      drop: ["cello", "bass-electric", "tubular-bells"],
      break: ["cello", "violin", "glass"],
      loop: ["cello", "bass-electric"],
    },
    trance: {
      verse: ["fm-piano", "rhodes", "bass-electric"],
      build: ["fm-piano", "rhodes", "bass-electric", "violin", "glass"],
      drop: ["fm-piano", "bass-electric", "violin", "trumpet", "tubular-bells"],
      break: ["violin", "cello", "rhodes", "glass"],
      loop: ["fm-piano", "bass-electric", "rhodes"],
    },
    trap: {
      verse: ["bass-electric", "rhodes"],
      build: ["bass-electric", "rhodes", "violin"],
      drop: ["bass-electric", "cello"],
      break: ["rhodes", "violin"],
      loop: ["bass-electric", "rhodes"],
    },
    hiphop: {
      verse: ["bass-electric", "rhodes"],
      build: ["bass-electric", "rhodes", "trumpet"],
      drop: ["bass-electric", "rhodes"],
      break: ["rhodes", "guitar-spanish"],
      loop: ["bass-electric", "rhodes"],
    },
    lofi: {
      verse: ["rhodes", "guitar-spanish", "piano-acoustic"],
      build: ["rhodes", "guitar-spanish", "upright-bass", "piano-acoustic", "harp"],
      drop: ["rhodes", "upright-bass", "piano-acoustic"],
      break: ["guitar-classical", "rhodes", "kalimba", "harp"],
      loop: ["rhodes", "guitar-spanish", "kalimba"],
    },
    ambient: {
      verse: ["violin", "cello", "harp", "piano-acoustic"],
      build: ["violin", "cello", "rhodes", "harp", "glass"],
      drop: ["violin", "cello", "glass", "tubular-bells"],
      break: ["rhodes", "flute", "kalimba", "glass"],
      loop: ["violin", "cello", "harp"],
    },
    ingravidez: {
      verse: ["harp", "glass", "flute", "kalimba"],
      build: ["harp", "glass", "tubular-bells", "flute"],
      drop: ["harp", "glass", "tubular-bells"],
      break: ["harp", "kalimba", "glass"],
      loop: ["harp", "glass", "flute"],
    },
    chillout: {
      verse: ["violin", "rhodes", "piano-acoustic"],
      build: ["violin", "flute", "rhodes", "harp"],
      drop: ["violin", "flute", "harp"],
      break: ["flute", "guitar-classical", "kalimba"],
      loop: ["violin", "rhodes", "piano-acoustic"],
    },
    // jazz: el slot melódico lidera con trompeta/flauta/rhodes (agudo-medio).
    // upright-bass NO va aquí: es el bajo y suena en su propio track; si lideraba
    // el slot melódico, la "melodía" sonaba grave y sin viento agudo.
    jazz: {
      verse: ["sax", "trumpet", "rhodes", "piano-acoustic"],
      build: ["sax", "trumpet", "flute", "rhodes", "clarinet"],
      drop: ["sax", "trumpet", "flute", "violin", "organ"],
      break: ["flute", "rhodes", "clarinet"],
      loop: ["rhodes", "sax", "trumpet", "piano-acoustic"],
    },
    blues: {
      // guitar-electric-jazz = FSBS bridge-jazz CC0 (amp valvular cálido grabado).
      verse: ["guitar-electric-jazz", "upright-bass", "organ"],
      build: ["guitar-electric-jazz", "upright-bass", "trumpet", "sax", "organ"],
      drop: ["guitar-electric-jazz", "upright-bass", "organ", "sax"],
      break: ["guitar-spanish", "rhodes", "piano-acoustic"],
      loop: ["guitar-electric-jazz", "upright-bass"],
    },
    funk: {
      verse: ["bass-electric", "guitar-electric", "organ", "piano-acoustic"],
      build: ["bass-electric", "guitar-electric", "trumpet", "sax", "organ"],
      drop: ["bass-electric", "guitar-electric", "trumpet", "sax", "organ"],
      break: ["rhodes", "guitar-electric", "organ", "piano-acoustic"],
      loop: ["bass-electric", "guitar-electric"],
    },
    hardcore: {
      verse: ["bass-electric", "cello"],
      build: ["bass-electric", "cello", "violin"],
      drop: ["bass-electric", "cello"],
      break: ["cello"],
      loop: ["bass-electric", "cello"],
    },
    // arabic: timbre arabe REAL -> oud (cuerda pulsada) + ney (flauta), renderizados de
    // ArabTurk.sf2 (dominio publico). Antes usaba violin/cello occidentales (no sonaba arabe).
    arabic: {
      verse: ["oud", "ney"],
      build: ["oud", "ney"],
      drop: ["oud", "ney"],
      break: ["ney", "oud"],
      loop: ["oud", "ney"],
    },
    mixed: {
      verse: ["bass-electric", "guitar-electric"],
      build: ["bass-electric", "guitar-electric", "violin"],
      drop: ["bass-electric", "guitar-electric", "trumpet"],
      break: ["rhodes", "cello"],
      loop: ["bass-electric", "guitar-electric"],
    },
  };

  /**
   * Drummer AI patterns by genre
   */
  // DRUMMER_PATTERNS: definicion unica en src/config/drums-rhythm.js (mas completa: incluye arabic
  // maqsum + gabber/hardtechno/goa/psytrance/industrial y el kick "que respira"). Esta copia pobre
  // (13 generos, four-on-floor generico) se elimino; pisaba a la buena por orden de carga.

  /**
   * Amplifier models for guitar processing
   */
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

  /**
   * Groove templates for timing and velocity variations
   */
  // GROOVE_TEMPLATES: definicion unica en src/config/drums-rhythm.js. Copia duplicada eliminada (pisaba por orden de carga).

  /**
   * Drum fill profiles for Auto Composer per genre and energy level
   */
  // AUTO_COMPOSER_DRUM_FILL_PROFILES: definicion unica en src/config/auto-composer.js (mas completa:
  // 19 generos incl. industrial/gabber/hardtechno/techno). Copia pobre (15, sin esos) eliminada; pisaba por orden.

  // Export to global scope
  // NOTA: INSTRUMENT_REAL_SAMPLER_BANKS se exporta desde instruments-real.js
  global.ORCHESTRATION_PROFILES = ORCHESTRATION_PROFILES;
  global.AUTO_COMPOSER_SECTION_REAL_BANKS = AUTO_COMPOSER_SECTION_REAL_BANKS;
  global.AMP_MODELS = AMP_MODELS;

})(typeof window !== "undefined" ? window : this);
