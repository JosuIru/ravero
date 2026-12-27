/**
 * UI Configs - Configuraciones de interfaz y presets
 * Extraido de app.js para modularizacion
 */
(function () {
  "use strict";

  // LOS SEIS PRESETS INDUSTRIALES NO TENÍAN PARÁMETROS (2026-09-21; lo apuntó la auditoría
  // del AutoDJ del 08-12 como "la trampa hermana" de los 19 kits corregidos entonces).
  // El reparto es la causa: la lista de presets VÁLIDOS (`DRUM_PRESETS`) vive en
  // src/ui/ui-config.js y nombra industrialkick, industrialsnare, chains, clang,
  // industrialbass y gatedsynth; los PARÁMETROS los manda esta tabla, que es la que se
  // cuelga de window (ui-configs.js carga después y hace el window.X =). Los seis pasaban
  // la validación de set-drum-preset.js y caían en su rama `else`, que solo escribe la
  // ETIQUETA del preset: los valores de pitch/decay/filter/drive se quedaban los del
  // GÉNERO ANTERIOR. O sea, el kit industrial de nueve kits —ht-schranz, ht-industrial,
  // dublento, hardtek, indusjungle, fundamental, digitalduro, ebm y darksynth— sonaba a lo que hubiera
  // sonado antes, y por tanto distinto en cada pase según de dónde vinieras.
  //
  // Los valores de abajo no se inventan de cero: se derivan del vecino más cercano que ya
  // existía, subiendo drive y cerrando filtro, que es lo que separa una chapa industrial de
  // su hermana limpia. Están marcados para poder oírlos y ajustarlos de una pasada.
  const DRUM_PRESET_PARAMS = {
    kick: {
      "808": { pitch: -5, decay: 0.6, attack: 0, filter: 1, drive: 0.1 },
      "909": { pitch: 0, decay: 0.4, attack: 0.02, filter: 0.9, drive: 0.2 },
      "acoustic": { pitch: -1, decay: 0.5, attack: 0.015, filter: 0.82, drive: 0.08, volume: 0.96 },
      "industrial": { pitch: -2, decay: 0.5, attack: 0.01, filter: 0.7, drive: 0.6 },
      "minimal": { pitch: 2, decay: 0.3, attack: 0, filter: 1, drive: 0 },
      "gabber": { pitch: -8, decay: 0.7, attack: 0, filter: 0.6, drive: 0.9 },
      // mismo sonido que `industrial` con otro nombre: no se inventa nada, se le dan SUS valores
      "industrialkick": { pitch: -2, decay: 0.5, attack: 0.01, filter: 0.7, drive: 0.6 },
    },
    snare: {
      "808": { pitch: 0, decay: 0.3, attack: 0, filter: 1, drive: 0.1 },
      "909": { pitch: 2, decay: 0.45, attack: 0.01, filter: 0.85, drive: 0.15 },
      "acoustic": { pitch: 1, decay: 0.38, attack: 0.012, filter: 0.8, drive: 0.06, volume: 0.92 },
      "clap909": { pitch: 0, decay: 0.4, attack: 0.02, filter: 0.9, drive: 0.2 },
      "noise": { pitch: 5, decay: 0.25, attack: 0, filter: 0.7, drive: 0.3 },
      "rim": { pitch: 8, decay: 0.15, attack: 0, filter: 1, drive: 0.05 },
      // entre `noise` y `909`: más drive y el filtro más cerrado = chapa, no caja de estudio
      "industrialsnare": { pitch: 3, decay: 0.28, attack: 0, filter: 0.66, drive: 0.5 },
    },
    hihat: {
      "808closed": { pitch: 0, decay: 0.1, attack: 0, filter: 0.8, drive: 0 },
      "808open": { pitch: 0, decay: 0.5, attack: 0, filter: 0.75, drive: 0 },
      "909closed": { pitch: 3, decay: 0.12, attack: 0, filter: 0.9, drive: 0.1 },
      "acoustic": { pitch: 1, decay: 0.14, attack: 0, filter: 0.78, drive: 0.03, volume: 0.82 },
      "metallic": { pitch: 5, decay: 0.2, attack: 0, filter: 1, drive: 0.15 },
      "noise": { pitch: 0, decay: 0.15, attack: 0, filter: 0.6, drive: 0.2 },
      // cadenas: `metallic` con más cola y más suciedad; el brillo lo pone el pitch alto
      "chains": { pitch: 7, decay: 0.26, attack: 0, filter: 0.95, drive: 0.35 },
    },
    bass: {
      "sub": { pitch: 0, decay: 0.7, attack: 0, filter: 0.3, drive: 0 },
      "acid": { pitch: 0, decay: 0.5, attack: 0.01, filter: 0.4, drive: 0.3 },
      "fm": { pitch: 0, decay: 0.45, attack: 0, filter: 0.8, drive: 0.1 },
      "distorted": { pitch: -2, decay: 0.55, attack: 0, filter: 0.6, drive: 0.7 },
      "reese": { pitch: 0, decay: 0.6, attack: 0.02, filter: 0.5, drive: 0.25 },
      // `distorted` llevado al extremo: el bajo industrial es un muro, no una nota
      "industrialbass": { pitch: -2, decay: 0.5, attack: 0, filter: 0.55, drive: 0.8 },
      // de puerta: decae corto y seco, que es lo que hace el gate; sin cola que arrastre
      "gatedsynth": { pitch: 0, decay: 0.22, attack: 0.005, filter: 0.7, drive: 0.35 },
    },
    clap: {
      "909": { pitch: 0, decay: 0.4, attack: 0.03, filter: 0.85, drive: 0.1 },
      "808": { pitch: -2, decay: 0.3, attack: 0.02, filter: 0.9, drive: 0.05 },
      "reverb": { pitch: 0, decay: 0.7, attack: 0.03, filter: 0.8, drive: 0 },
      "layered": { pitch: 2, decay: 0.5, attack: 0.04, filter: 0.85, drive: 0.15 },
      "snap": { pitch: 5, decay: 0.2, attack: 0, filter: 1, drive: 0 },
      // golpe de chapa: el ataque de `snap` con la cola de `layered` y drive de sobra
      "clang": { pitch: 7, decay: 0.34, attack: 0.01, filter: 0.95, drive: 0.4 },
    },
  };

  const STYLE_GUIDES = {
    industrial: {
      title: "Guia Industrial",
      styleKey: "industrial",
      body: "1) BPM 138-148. 2) Kick 4x4 con probabilidad 1. 3) Snare seca en 5 y 13. 4) Distorsion media-alta y reverb corta. 5) Usa Reactor X alto para tension mecanica.",
      objectives: ["style", "play", "kick_boom_mid", "reactor_x_mid", "macro_recorded"],
    },
    hardTechno: {
      title: "Guia Hard Techno",
      styleKey: "hardTechno",
      body: "1) BPM 148-156. 2) Sidechain alto. 3) Kick grave con Tune bajo y Boom alto. 4) Hats densos con probabilidad 0.7-0.9. 5) Reactor Hit antes del drop.",
      objectives: ["style", "play", "kick_sub_extreme", "sidechain_high", "reactor_hit"],
    },
    goa: {
      title: "Guia Goa Trance",
      styleKey: "goa",
      body: "1) BPM 142-150. 2) Bassline sincopada. 3) Arp 1/16 con acordes minor/sus. 4) Ring moderado y disperse medio. 5) Sonify color azul/magenta para psicodelia.",
      objectives: ["style", "arp_on", "chord_on", "ring_mid", "sonify_mapped"],
    },
    darkAmbient: {
      title: "Guia Dark Ambient",
      styleKey: "ambient",
      body: "1) BPM 88-118. 2) Menos percusion, mas drone. 3) Reverb/disperse altos, drive bajo. 4) Pads y organos oscuros. 5) Reactor Y alto para espacio ritual.",
      objectives: ["style", "bpm_low", "reverb_high", "disperse_high", "drone_on"],
    },
    experimental: {
      title: "Guia Experimental",
      styleKey: "ritualDrone",
      body: "1) Activa Ritual Drone. 2) Bloquea Kick y Bass si quieres caos controlado. 3) Usa Evolve + Latch. 4) Graba macro, luego Quantize/Smooth/Humanize. 5) Invert para segunda escena instantanea.",
      objectives: ["style", "lock_kick_bass", "evolve_on", "latch_on", "macro_recorded"],
    },
  };

  const SHORTCUT_DEFAULTS = {
    togglePlay: "Space",
    toggleRec: "Shift+T",
    sceneA: "Shift+A",
    sceneB: "Shift+B",
    sceneC: "Shift+C",
    styleRitual: "Shift+D",
    evolveToggle: "Shift+E",
    reactorLatchToggle: "Shift+L",
    reactorHit: "Shift+H",
    macroArmToggle: "Shift+Q",
    macroPlayToggle: "Shift+W",
    macroLoadA: "Shift+V",
    macroLoadB: "Shift+N",
    nextGuide: "Shift+G",
    macroHumanize: "Shift+Z",
    macroInvert: "Shift+X",
    mutate: "Shift+M",
    panic: "Shift+P",
    fill: "Shift+F",
    resetPatterns: "Shift+R",
    toggleToolsDock: "Alt+D",
    focusMixer: "Alt+1",
    focusMaster: "Alt+2",
    focusInstrument: "Alt+3",
    focusLab: "Alt+4",
    focusTheremin: "Alt+5",
    focusVisualizer: "Alt+6",
    popoutFocusedPanel: "Alt+P",
    toggleTheremin: "Shift+O",
    fullscreenTheremin: "Shift+I",
    fullscreenVisualizer: "Shift+U",
  };

  const SHORTCUT_COMMANDS = [
    { id: "togglePlay", label: "Play / Stop" },
    { id: "toggleRec", label: "Toggle Rec" },
    { id: "sceneA", label: "Load Scene A" },
    { id: "sceneB", label: "Load Scene B" },
    { id: "sceneC", label: "Load Scene C" },
    { id: "styleRitual", label: "Apply Ritual Drone" },
    { id: "evolveToggle", label: "Toggle Evolve" },
    { id: "reactorLatchToggle", label: "Toggle Latch" },
    { id: "reactorHit", label: "Reactor Hit" },
    { id: "macroArmToggle", label: "Toggle Macro Arm" },
    { id: "macroPlayToggle", label: "Toggle Macro Play" },
    { id: "macroLoadA", label: "Load Macro A" },
    { id: "macroLoadB", label: "Load Macro B" },
    { id: "nextGuide", label: "Next Guide" },
    { id: "macroHumanize", label: "Macro Humanize" },
    { id: "macroInvert", label: "Macro Invert" },
    { id: "mutate", label: "Mutate Patterns" },
    { id: "panic", label: "Panic" },
    { id: "fill", label: "Fill Patterns" },
    { id: "resetPatterns", label: "Reset Patterns" },
    { id: "toggleToolsDock", label: "Toggle Tools Dock" },
    { id: "focusMixer", label: "Focus Mixer" },
    { id: "focusMaster", label: "Focus Master" },
    { id: "focusInstrument", label: "Focus Instrument" },
    { id: "focusLab", label: "Focus Lab" },
    { id: "focusTheremin", label: "Focus Theremin" },
    { id: "focusVisualizer", label: "Focus Visualizer" },
    { id: "popoutFocusedPanel", label: "Popout Focused Panel" },
    { id: "toggleTheremin", label: "Toggle Theremin" },
    { id: "fullscreenTheremin", label: "Fullscreen Theremin" },
    { id: "fullscreenVisualizer", label: "Fullscreen Visualizer" },
  ];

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

  const ARPEGGIATOR_GENRE_PROFILES = {
    // Generos electronicos - arpegiadores tipicos
    trance: { enabled: true, pattern: "up", rate: "1/16", octaves: 3, gate: 0.6, velocity: "pattern" },
    psytrance: { enabled: true, pattern: "up", rate: "1/16T", octaves: 3, gate: 0.5, velocity: "pattern" },
    goa: { enabled: true, pattern: "updown", rate: "1/16", octaves: 3, gate: 0.55, velocity: "pattern" },
    techno: { enabled: true, pattern: "up", rate: "1/16", octaves: 2, gate: 0.4, velocity: "fixed" },
    hardtechno: { enabled: true, pattern: "up", rate: "1/16", octaves: 2, gate: 0.35, velocity: "fixed" },
    house: { enabled: true, pattern: "chord", rate: "1/8", octaves: 1, gate: 0.7, velocity: "fixed" },
    deephouse: { enabled: true, pattern: "up", rate: "1/8", octaves: 2, gate: 0.6, velocity: "fixed" },
    synthwave: { enabled: true, pattern: "updown", rate: "1/8", octaves: 2, gate: 0.65, velocity: "pattern" },
    drumandbass: { enabled: true, pattern: "random", rate: "1/16", octaves: 2, gate: 0.45, velocity: "random" },
    dubstep: { enabled: false, pattern: "chord", rate: "1/8", octaves: 1, gate: 0.8, velocity: "fixed" },
    industrial: { enabled: true, pattern: "up", rate: "1/8", octaves: 2, gate: 0.5, velocity: "fixed" },

    // 10 que faltaban (auditoría 2026-08-24) — caían al perfil 'mixed'. enabled refleja
    // el idioma: el acid ARPEGIA (es la 303), el acústico y el gabber NO.
    acid: { enabled: true, pattern: "updown", rate: "1/16", octaves: 2, gate: 0.45, velocity: "pattern" },
    techhouse: { enabled: true, pattern: "up", rate: "1/16", octaves: 2, gate: 0.45, velocity: "fixed" },
    minimal: { enabled: true, pattern: "up", rate: "1/8", octaves: 1, gate: 0.4, velocity: "fixed" },
    edm: { enabled: true, pattern: "up", rate: "1/16", octaves: 3, gate: 0.55, velocity: "pattern" },
    breakbeat: { enabled: true, pattern: "random", rate: "1/16", octaves: 2, gate: 0.5, velocity: "random" },
    dark: { enabled: true, pattern: "down", rate: "1/8", octaves: 2, gate: 0.5, velocity: "fixed" },
    gabber: { enabled: false, pattern: "up", rate: "1/16", octaves: 1, gate: 0.35, velocity: "fixed" },
    hardcore: { enabled: false, pattern: "up", rate: "1/16", octaves: 1, gate: 0.35, velocity: "fixed" },
    newage: { enabled: true, pattern: "updown", rate: "1/8", octaves: 2, gate: 0.8, velocity: "pattern" },
    acustico: { enabled: false, pattern: "played", rate: "1/8", octaves: 1, gate: 0.7, velocity: "fixed" },

    // Generos urbanos - menos arpegiadores
    trap: { enabled: false, pattern: "up", rate: "1/8", octaves: 1, gate: 0.6, velocity: "fixed" },
    drill: { enabled: false, pattern: "up", rate: "1/8", octaves: 1, gate: 0.5, velocity: "fixed" },
    reggaeton: { enabled: false, pattern: "chord", rate: "1/4", octaves: 1, gate: 0.8, velocity: "fixed" },
    afrobeats: { enabled: false, pattern: "played", rate: "1/8", octaves: 1, gate: 0.7, velocity: "fixed" },
    pop: { enabled: false, pattern: "up", rate: "1/8", octaves: 2, gate: 0.6, velocity: "fixed" },

    // Generos de banda - sin arpegiadores tipicamente
    rock: { enabled: false, pattern: "chord", rate: "1/4", octaves: 1, gate: 0.9, velocity: "fixed" },
    hardrock: { enabled: false, pattern: "chord", rate: "1/8", octaves: 1, gate: 0.85, velocity: "fixed" },
    funkrock: { enabled: false, pattern: "up", rate: "1/16", octaves: 1, gate: 0.35, velocity: "accent" },
    grunge:   { enabled: false, pattern: "chord", rate: "1/4", octaves: 1, gate: 0.95, velocity: "fixed" },
    metal: { enabled: false, pattern: "down", rate: "1/16", octaves: 1, gate: 0.4, velocity: "fixed" },
    punk: { enabled: false, pattern: "chord", rate: "1/8", octaves: 1, gate: 0.8, velocity: "fixed" },
    reggae: { enabled: false, pattern: "played", rate: "1/8", octaves: 1, gate: 0.7, velocity: "fixed" },
    ska: { enabled: false, pattern: "chord", rate: "1/8", octaves: 1, gate: 0.6, velocity: "fixed" },
    // Recuperados de copias muertas (genre-profiles.js / genre-fx-profiles.js): antes
    // caian al default. Ver docs/consolidacion-configs-pendiente.md.
    hiphop: { enabled: false, pattern: "up", rate: "1/8", octaves: 1, gate: 0.5, velocity: "fixed" },
    funk: { enabled: false, pattern: "up", rate: "1/16", octaves: 1, gate: 0.5, velocity: "pattern" },
    blues: { enabled: false, pattern: "up", rate: "1/8", octaves: 1, gate: 0.6, velocity: "fixed" },
    jazz: { enabled: false, pattern: "random", rate: "1/8", octaves: 2, gate: 0.7, velocity: "random" },
    dnb: { enabled: true, pattern: "random", rate: "1/16", octaves: 2, gate: 0.45, velocity: "random" },

    // Generos ambient/chill - arpegiadores suaves
    ambient: { enabled: true, pattern: "updown", rate: "1/4", octaves: 3, gate: 0.9, velocity: "pattern" },
    lofi: { enabled: false, pattern: "up", rate: "1/8", octaves: 2, gate: 0.7, velocity: "random" },
    chillout: { enabled: true, pattern: "updown", rate: "1/8", octaves: 2, gate: 0.75, velocity: "pattern" },
    // Rescatada de la copia muerta de genre-fx-profiles.js (auditoría 2026-07-08):
    // sin esta clave, ingravidez caía a mixed (enabled:false) y su arp etéreo
    // de diseño quedaba silenciado.
    ingravidez: { enabled: true, pattern: "updown", rate: "1/4", octaves: 3, gate: 0.95, velocity: "pattern" },

    // Default
    mixed: { enabled: false, pattern: "up", rate: "1/8", octaves: 2, gate: 0.5, velocity: "fixed" }
  };

  const HIHAT_GENRE_PROFILES = {
    // Generos electronicos - hi-hats mas cerrados y precisos
    house: { defaultOpenness: 0.2, offbeatOpenness: 0.5, accentSteps: [2, 6, 10, 14] },
    // DISCO: el charles ABIERTO en cada «y» es la firma del género (más que en house): cerrado en la negra, abierto en
    // la corchea de en medio.
    disco: { defaultOpenness: 0.12, offbeatOpenness: 0.78, accentSteps: [2, 6, 10, 14] },
    // EL CHARLES DE TECHNO NO ABRÍA NUNCA (2026-08-14, oído: "techno lo veo rudimentario
    // todavía"). configureHihatForGenre solo aplica `offbeatOpenness` en los pasos de
    // `accentSteps`, y el de techno estaba VACÍO: su apertura declarada no la leía nadie y
    // sus ocho charles salían TODOS cerrados a 0,15 — una rejilla plana, sin el "tss" del
    // contratiempo que ES el groove del género. House y trance sí lo tienen y por eso
    // mecen. Mismo contratiempo, apertura algo menor que house (0,38 vs 0,5): el techno
    // abre menos y más seco.
    techno: { defaultOpenness: 0.15, offbeatOpenness: 0.38, accentSteps: [2, 6, 10, 14] },
    trance: { defaultOpenness: 0.25, offbeatOpenness: 0.6, accentSteps: [2, 6, 10, 14] },
    // industrial se queda CERRADO a propósito (su charles es una máquina seca); se le
    // iguala la apertura declarada a la real para que la tabla no prometa lo que no hace.
    industrial: { defaultOpenness: 0.1, offbeatOpenness: 0.1, accentSteps: [] },
    drumandbass: { defaultOpenness: 0.3, offbeatOpenness: 0.5, accentSteps: [3, 7, 11, 15] },
    dubstep: { defaultOpenness: 0.2, offbeatOpenness: 0.4, accentSteps: [4, 12] },
    // trap: mismo caso. Su seña son los redobles cerrados de 16avos/32avos, así que el
    // abierto va SOLO al cierre de compás — un respiro, no un vaivén (abrir los cuatro
    // contras lo convertiría en house).
    trap: { defaultOpenness: 0.15, offbeatOpenness: 0.35, accentSteps: [15] },
    // Recuperados de copias muertas (genre-profiles.js / genre-fx-profiles.js) al
    // consolidar: antes estos generos no tenian perfil de hihat y caian al default
    // generico. Valores diseñados originales. Ver docs/consolidacion-configs-pendiente.md.
    synthwave: { defaultOpenness: 0.2, offbeatOpenness: 0.35, accentSteps: [2, 6, 10, 14] },
    drill: { defaultOpenness: 0.6, offbeatOpenness: 0.75, accentSteps: [3, 7, 11, 15], slidingHats: true },
    afrobeats: { defaultOpenness: 0.4, offbeatOpenness: 0.7, accentSteps: [2, 6, 10, 14], offbeatAccent: true },
    reggaeton: { defaultOpenness: 0.1, offbeatOpenness: 0.25, accentSteps: [] },
    dnb: { defaultOpenness: 0.3, offbeatOpenness: 0.5, accentSteps: [3, 7, 11, 15] },
    edm: { defaultOpenness: 0.2, offbeatOpenness: 0.5, accentSteps: [2, 6, 10, 14] },

    // Generos de banda - mas variacion y expresividad
    rock: { defaultOpenness: 0.25, offbeatOpenness: 0.5, accentSteps: [6, 14], crashOnOne: true },
    // Hermanos del rock que caían al hihat genérico (auditoría de cobertura 07-25):
    // hardrock abre más el charles (hard rock de estadio, el "chuu" del 2 y el 4); funkrock lo cierra
    // y lo pica en 16avos (funk rock californiano/crossover); grunge lo lleva sucio y medio abierto, con el
    // crash comiéndose el uno.
    hardrock: { defaultOpenness: 0.32, offbeatOpenness: 0.62, accentSteps: [6, 14], crashOnOne: true },
    funkrock: { defaultOpenness: 0.12, offbeatOpenness: 0.34, accentSteps: [2, 6, 10, 14], crashOnOne: false },
    grunge:   { defaultOpenness: 0.38, offbeatOpenness: 0.68, accentSteps: [4, 12], crashOnOne: true },
    metal: { defaultOpenness: 0.15, offbeatOpenness: 0.4, accentSteps: [], crashOnOne: true },
    punk: { defaultOpenness: 0.2, offbeatOpenness: 0.3, accentSteps: [], crashOnOne: false },

    // Generos con mucho hi-hat abierto
    reggae: { defaultOpenness: 0.6, offbeatOpenness: 0.8, accentSteps: [2, 6, 10, 14] },
    ska: { defaultOpenness: 0.5, offbeatOpenness: 0.7, accentSteps: [2, 6, 10, 14] },
    funk: { defaultOpenness: 0.4, offbeatOpenness: 0.75, accentSteps: [2, 6, 10, 14], ghostHats: true },
    // fusion: el charles de funk pero algo más seco (kit 909): abre a contratiempo con fantasmas
    fusion: { defaultOpenness: 0.3, offbeatOpenness: 0.65, accentSteps: [2, 6, 10, 14], ghostHats: true },
    blues: { defaultOpenness: 0.35, offbeatOpenness: 0.6, accentSteps: [2, 5, 10, 13] },
    jazz: { defaultOpenness: 0.45, offbeatOpenness: 0.7, accentSteps: [], rideMode: true },

    // Generos ambient/chill
    ambient: { defaultOpenness: 0.5, offbeatOpenness: 0.5, accentSteps: [], sparse: true },
    lofi: { defaultOpenness: 0.35, offbeatOpenness: 0.5, accentSteps: [6, 14] },

    // Default
    mixed: { defaultOpenness: 0.18, offbeatOpenness: 0.32, accentSteps: [] }
  };

  const BEAT_SEQUENCER_CONFIG = {
    kits: {
      '808': {
        name: '808',
        color: '#E74C3C',
        sounds: ['kick', 'snare', 'hihat-close', 'hihat-open', 'clap', 'rimshot', 'tom-low', 'tom-mid', 'tom-hi', 'cowbell', 'conga-low', 'conga-mid', 'conga-hi', 'clave', 'maracas', 'cymbal']
      },
      '909': {
        name: '909',
        color: '#3498DB',
        sounds: ['kick', 'snare', 'hihat-close', 'hihat-open', 'clap', 'rimshot', 'tom-low', 'tom-mid', 'tom-hi', 'crash', 'ride']
      },
      'linndrum': {
        name: 'Caja de los 80',
        color: '#9B59B6',
        sounds: ['kick', 'snare', 'sidestick', 'hihat', 'openhat', 'tom1', 'tom2', 'tom3', 'crash', 'cabasa', 'tamb', 'cowbell']
      },
      'dmx': {
        name: 'DMX',
        color: '#F1C40F',
        sounds: ['kick', 'snare', 'hihat', 'openhat', 'tom', 'conga', 'clap', 'crash', 'shaker']
      },
      // Kits rescatados de la copia muerta beat-sequencer-config.js (auditoría
      // 2026-07-08): existían pero eran INALCANZABLES (esta tabla carga la última
      // y pisaba a aquella, y el selector solo ve esta).
      'cr78': {
        name: '78',
        color: '#1ABC9C',
        sounds: [
          'kick', 'snare', 'hihat', 'metal', 'cowbell', 'guiro', 'bongo',
          'tambourine'
        ]
      },
      'sp1200': {
        name: 'E-mu SP-1200',
        color: '#E67E22',
        sounds: [
          'kick', 'snare', 'hihat', 'openhat', 'clap', 'ride', 'crash'
        ]
      }
    },
    defaultSteps: 16,
    maxSteps: 64,
    swingValues: [0, 10, 20, 30, 40, 50, 60, 70],
    accentVelocity: 127,
    normalVelocity: 100,
    ghostVelocity: 60,
    // Rescatados de la copia muerta (opciones de pasos y rango de velocity):
    stepOptions: [8, 12, 16, 24, 32, 48, 64],
    minVelocity: 1,
    maxVelocity: 127
  };

  // Exportar al scope global
  window.DRUM_PRESET_PARAMS = DRUM_PRESET_PARAMS;
  window.STYLE_GUIDES = STYLE_GUIDES;
  window.SHORTCUT_DEFAULTS = SHORTCUT_DEFAULTS;
  window.SHORTCUT_COMMANDS = SHORTCUT_COMMANDS;
  window.SMART_INSTRUMENTS = SMART_INSTRUMENTS;
  window.ARPEGGIATOR_GENRE_PROFILES = ARPEGGIATOR_GENRE_PROFILES;
  window.HIHAT_GENRE_PROFILES = HIHAT_GENRE_PROFILES;
  window.BEAT_SEQUENCER_CONFIG = BEAT_SEQUENCER_CONFIG;
})();
