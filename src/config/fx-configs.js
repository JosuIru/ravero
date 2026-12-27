/**
 * Configuraciones de FX, perfiles de rendimiento y constantes de UI extraídas de app.js
 * @module fx-configs
 */
(function(global) {
  "use strict";

  /**
   * Títulos de paneles del workspace por idioma
   */
  const WORKSPACE_PANEL_TITLES_I18N = {
    en: {
      mixer: "Mixer",
      tracks: "Track Manager",
      master: "Master FX",
      autodj: "Auto DJ",
      instrument: "Instrument",
      theremin: "Theremin",
      sawblade: "Musical Saw",
      visualizer: "Visualizer",
      markov: "Markov",
      sonify: "Sonic Lab",
      livecontrol: "Live Control",
      guide: "Style Guide",
      metering: "Metering",
      multiband: "Multiband",
      harmony: "Harmony",
      aiagent: "AI Agent",
      midi: "MIDI",
      automation: "Automation",
      freeverb: "Freeverb",
      export: "Export",
      promidi: "Pro MIDI",
      aichat: "AI Chat",
    },
    eu: {
      mixer: "Mixer",
      tracks: "Pisten Kudeatzailea",
      master: "Master FX",
      autodj: "Auto DJ",
      instrument: "Instrumentua",
      theremin: "Theremin",
      sawblade: "Musika Zerra",
      visualizer: "Bisualizatzailea",
      markov: "Markov",
      sonify: "Soinu Lab",
      livecontrol: "Live Kontrola",
      guide: "Estilo Gida",
      metering: "Neurketa",
      multiband: "Multibanda",
      harmony: "Harmonia",
      aiagent: "AI Agentea",
      midi: "MIDI",
      automation: "Automatizazioa",
      freeverb: "Freeverb",
      export: "Esportatu",
      promidi: "Pro MIDI",
      aichat: "AI Chat",
    },
  };

  /**
   * Patrones de Kill Switch por género - el interruptor de pastillas del rap metal
   */
  const KILLSWITCH_GENRE_PATTERNS = {
    // Crossover funk metal - patrones complejos y sincopados
    metal: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,1,0,0,1,1,0,0], // Básico con variación
        [1,0,0,1,0,0,1,0, 1,0,1,0,0,1,0,1], // Sincopado
        [1,1,1,0,1,1,1,0, 1,0,1,0,1,0,1,0], // Staccato agresivo
      ],
      rate: 16,
      probability: 0.15, // 15% de probabilidad de activarse
    },
    hardrock: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0], // Básico
        [1,1,0,1,1,0,1,0, 1,1,0,1,1,0,1,0], // Gallop
      ],
      rate: 8,
      probability: 0.1,
    },
    funk: {
      patterns: [
        [1,0,1,1,0,1,0,1, 1,0,1,1,0,1,0,1], // Funky
        [1,1,0,1,0,1,1,0, 1,1,0,1,0,1,1,0], // Syncopated
        [1,0,0,1,1,0,0,1, 1,0,0,1,1,0,0,1], // Offbeat
      ],
      rate: 16,
      probability: 0.2,
    },
    punk: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0], // Simple y directo
        [1,1,1,1,0,0,0,0, 1,1,1,1,0,0,0,0], // On/off por compás
      ],
      rate: 8,
      probability: 0.08,
    },
    rock: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,1,0,0],
      ],
      rate: 8,
      probability: 0.05,
    },
    // Géneros que no usan kill switch típicamente
    reggae: { patterns: [], rate: 8, probability: 0 },
    ska: { patterns: [], rate: 8, probability: 0 },
    blues: { patterns: [], rate: 8, probability: 0 },
    jazz: { patterns: [], rate: 8, probability: 0 },
  };

  /**
   * Perfiles de Efectos de Guitarra por Género
   * Configura automáticamente Amp Designer y Pedalboard según el género
   */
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
    // GRUNGE (r260): medios HUNDIDOS y fuzz alto — el jcm800 con mid 0.5 sonaba a hard rock
    // limpio, no a Seattle. Los valores vienen de r255, que se escribieron por error en
    // src/config/effects-guitar.js: ese archivo carga JUSTO ANTES que este y su tabla queda
    // pisada, así que aquello no llegó a sonar nunca (lo cazó el test en vivo del informe).
    grunge: {
      amp: { model: "plexi", gain: 0.62, bass: 0.72, mid: 0.38, treble: 0.55, presence: 0.45 },
      pedals: { overdrive: 0.3, distortion: 0.55, fuzz: 0.45, chorus: 0.18, delay: 0.15, noiseGate: 0.2 },
      cabinet: "4x12",
    },
    // FUNKROCK (r260): el sonido NO es el muro — guitarra picada con wah y poco gain
    // (funk rock californiano/crossover). Sin entrada caía al perfil genérico y sonaba a rock cualquiera.
    funkrock: {
      amp: { model: "twin", gain: 0.34, bass: 0.5, mid: 0.72, treble: 0.68, presence: 0.6 },
      pedals: { overdrive: 0.35, distortion: 0.1, wah: 0.55, compressor: 0.5, chorus: 0.1, delay: 0.1 },
      cabinet: "2x12",
    },

    // Default
    mixed: {
      amp: { model: "twin", gain: 0.4, bass: 0.5, mid: 0.5, treble: 0.5, presence: 0.5 },
      pedals: { overdrive: 0.2, distortion: 0, chorus: 0.15, delay: 0.2 },
      cabinet: "2x12",
    }
  };

  /**
   * Mapeo de géneros a presets de riffs del RiffSequencer
   * Cada género tiene presets específicos para guitarra y bajo
   */
  const RIFF_GENRE_PRESETS = {
    // Géneros de banda con riffs característicos
    rock: {
      guitar: ["hardrock-riff", "indie-jangle"],
      bass: ["blues-walking"],
      probability: 0.4, // 40% de probabilidad de activar riffs
    },
    metal: {
      guitar: ["metal-chug", "djent-groove"],
      bass: ["bass-slap"],
      probability: 0.6,
    },
    punk: {
      guitar: ["punk-power"],
      bass: null,
      probability: 0.5,
    },
    hardrock: {
      guitar: ["hardrock-riff", "crossover-groove"],
      bass: ["blues-walking"],
      probability: 0.5,
    },
    funk: {
      guitar: ["funk-rock"],
      bass: ["bass-slap"],
      probability: 0.6,
    },
    blues: {
      guitar: ["blues-shuffle"],
      bass: ["blues-walking"],
      probability: 0.5,
    },
    reggae: {
      guitar: ["reggae-skank"],
      bass: ["reggae-bass"],
      probability: 0.7, // Reggae depende mucho del skank
    },
    ska: {
      guitar: ["ska-upstroke"],
      bass: ["reggae-bass"],
      probability: 0.65,
    },
    jazz: {
      guitar: ["indie-jangle"], // Arpegios suaves
      bass: null,
      probability: 0.2, // Jazz es más improvisado
    },
    grunge: {
      guitar: ["grunge-heavy", "crossover-groove"],
      bass: null,
      probability: 0.55,
    },
    // Default - sin riffs automáticos
    mixed: {
      guitar: null,
      bass: null,
      probability: 0,
    }
  };

  /**
   * Presets de perfil de rendimiento para ajuste automático
   */
  const PERFORMANCE_PROFILE_PRESETS = {
    ultra: {
      poorFps: 32,
      goodFps: 58,
      poorLagAvg: 24,
      poorLagPeak: 44,
      goodLagAvg: 7,
      goodLagPeak: 16,
      stressTrigger: 5,
      reliefTrigger: 7,
      protectCooldownMs: 3200,
      reliefCooldownMs: 4200,
      minVizQuality: "medium",
      maxVizQuality: "high",
      maxPreviewStride: 2,
      minPreviewStride: 1,
      minParticles: 40,
      particleStepDown: 8,
      particleStepUp: 6,
    },
    balanced: {
      poorFps: 40,
      goodFps: 54,
      poorLagAvg: 14,
      poorLagPeak: 30,
      goodLagAvg: 6,
      goodLagPeak: 14,
      stressTrigger: 3,
      reliefTrigger: 6,
      protectCooldownMs: 2400,
      reliefCooldownMs: 3200,
      minVizQuality: "low",
      maxVizQuality: "high",
      maxPreviewStride: 3,
      minPreviewStride: 1,
      minParticles: 24,
      particleStepDown: 12,
      particleStepUp: 8,
    },
    eco: {
      poorFps: 46,
      goodFps: 52,
      poorLagAvg: 10,
      poorLagPeak: 24,
      goodLagAvg: 5,
      goodLagPeak: 12,
      stressTrigger: 2,
      reliefTrigger: 10,
      protectCooldownMs: 1600,
      reliefCooldownMs: 6000,
      minVizQuality: "low",
      maxVizQuality: "medium",
      maxPreviewStride: 3,
      minPreviewStride: 2,
      minParticles: 16,
      particleStepDown: 16,
      particleStepUp: 6,
    },
  };

  // Exportar al ámbito global
  // export retirado (lote colisiones 2026-07-09): WORKSPACE_PANEL_TITLES_I18N —
  // copia RANCIA pisada por workspace-ui.js (fuente única de los paneles).
  global.KILLSWITCH_GENRE_PATTERNS = KILLSWITCH_GENRE_PATTERNS;
  global.GUITAR_FX_GENRE_PROFILES = GUITAR_FX_GENRE_PROFILES;
  // export retirado (lote colisiones 2026-07-09): RIFF_GENRE_PRESETS — copia
  // RANCIA pisada por misc-fx.js (carga después y gana).
  global.PERFORMANCE_PROFILE_PRESETS = PERFORMANCE_PROFILE_PRESETS;

})(typeof window !== "undefined" ? window : globalThis);
