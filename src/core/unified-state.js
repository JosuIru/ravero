/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                     NEON GRID MIXER - Estado Unificado                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Este módulo centraliza todos los estados dispersos de la aplicación.    ║
 * ║  Objetivo: Reemplazar gradualmente los 33+ estados globales.             ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // Estado centralizado con namespaces
  const UnifiedState = {
  // ============================================
  // CORE
  // ============================================
  project: {
    name: "Untitled",
    bpm: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    createdAt: null,
    modifiedAt: null,
  },

  transport: {
    playing: false,
    recording: false,
    currentStep: 0,
    absoluteStep: 0,
    currentBar: 0,
    looping: false,
    loopStart: 0,
    loopEnd: 16,
    metronomeEnabled: false,
    countIn: false,
  },

  // ============================================
  // SECUENCIADOR
  // ============================================
  patterns: {
    bank: {},           // { trackId: [{ id, name, steps[], velocity[], length, color }] }
    activeIndices: {},  // { trackId: patternIndex }
    clipboard: null,
  },

  arrangement: {
    clips: [],          // [{ id, trackId, patternId, startBar, durationBars, color }]
    markers: [],        // [{ bar, name, color }]
    length: 64,
    loop: { enabled: false, start: 0, end: 16 },
  },

  pianoRoll: {
    activeClipId: null,
    notes: [],          // [{ id, pitch, startTime, duration, velocity }]
    selection: [],
    clipboard: [],
    zoom: { x: 1, y: 1 },
    scroll: { x: 0, y: 0 },
    quantize: 0.25,
    snapEnabled: true,
  },

  // ============================================
  // PISTAS Y MEZCLA
  // ============================================
  tracks: {
    list: [],           // [{ id, name, type, color, muted, solo, armed }]
    order: [],          // [trackId, trackId, ...]
  },

  mix: {
    channels: {},       // { trackId: { volume, pan, muted, solo, sends: {} } }
    buses: {
      drums: { volume: 1, pan: 0, muted: false },
      music: { volume: 1, pan: 0, muted: false },
    },
    master: {
      volume: 1,
      pan: 0,
      limiter: true,
      ceiling: -0.3,
    },
    sends: {
      delay: { level: 0.3, time: 0.3, feedback: 0.3 },
      reverb: { level: 0.3, decay: 2, wet: 0.3 },
    },
  },

  // ============================================
  // EFECTOS
  // ============================================
  effects: {
    chains: {},         // { trackId: [{ type, params, bypassed }] }
    presets: {},
  },

  // Amp & Pedalboard (fusionados)
  guitarRig: {
    amp: {
      model: "clean",
      gain: 0.5,
      bass: 0.5,
      mid: 0.5,
      treble: 0.5,
      presence: 0.5,
      master: 0.7,
    },
    cabinet: {
      type: "1x12",
      mic: "sm57",
      distance: 0.5,
    },
    pedals: [],         // [{ type, params, enabled, order }]
  },

  // Efectos avanzados
  sidechain: {
    chains: [],         // [{ sourceTrackId, targetTrackId, threshold, ratio, attack, release }]
  },

  vocoder: {
    enabled: false,
    bands: 16,
    carrierType: "sawtooth",
    modulatorInput: null,
  },

  spatial: {
    enabled: false,
    listener: { x: 0, y: 0, z: 0 },
    sources: {},        // { sourceId: { x, y, z, panner } }
    hrtfEnabled: true,
  },

  // ============================================
  // INSTRUMENTOS
  // ============================================
  instruments: {
    sampler: {
      zones: [],        // [{ buffer, keyLow, keyHigh, velLow, velHigh, ... }]
      adsr: { attack: 0.01, decay: 0.1, sustain: 0.7, release: 0.3 },
      filter: { type: "lowpass", frequency: 2000, Q: 1 },
    },
    granular: {
      buffer: null,
      position: 0,
      grainSize: 0.1,
      grainDensity: 10,
      pitch: 1,
      spread: 0.1,
    },
    drumKit: {
      currentKit: "acoustic",
      pieces: {},       // { kick: { volume, pan, tune, decay }, ... }
    },
    smartInstruments: {
      current: null,
      autoChord: false,
      scale: "major",
      root: 0,
    },
  },

  // ============================================
  // GRABACIÓN Y EDICIÓN
  // ============================================
  recording: {
    armed: [],          // [trackId, trackId, ...]
    takes: {},          // { trackId: [{ id, buffer, startBar, rating }] }
    countIn: 1,
    preRoll: 0,
  },

  audioEditor: {
    activeRegion: null,
    selection: { start: 0, end: 0 },
    clipboard: null,
    zoom: 1,
    snapToZero: true,
  },

  spectral: {
    fftSize: 2048,
    windowType: "hann",
    selection: null,
    mode: "view",
  },

  // ============================================
  // AUTOMATIZACIÓN
  // ============================================
  automation: {
    lanes: {},          // { paramKey: { points: [{ time, value }], enabled } }
    recording: false,
    readEnabled: true,
    writeEnabled: false,
  },

  // ============================================
  // MIDI
  // ============================================
  midi: {
    inputs: [],
    outputs: [],
    selectedInput: null,
    selectedOutput: null,
    learn: { active: false, targetParam: null },
    mappings: {},       // { ccNumber: paramKey }
    clock: { sending: false, receiving: false },
  },

  midiEffects: {
    arpeggiator: {
      enabled: false,
      pattern: "up",
      rate: 0.25,
      octaves: 1,
      gate: 0.8,
    },
    chordTrigger: {
      enabled: false,
      chordMap: {},     // { rootNote: [intervals] }
    },
    scaleQuantize: {
      enabled: false,
      scale: [0, 2, 4, 5, 7, 9, 11],
      root: 0,
    },
  },

  // ============================================
  // SYNC Y VIDEO
  // ============================================
  videoSync: {
    enabled: false,
    videoElement: null,
    mode: "audio-master",
    offset: 0,
    frameRate: 30,
    markers: [],
  },

  tempoDetection: {
    lastResult: null,
    confidence: 0,
    beats: [],
    timeSignature: null,
  },

  // ============================================
  // EXPORTACIÓN
  // ============================================
  export: {
    format: "wav",
    sampleRate: 48000,
    bitDepth: 16,
    normalize: true,
    dither: false,
    exportStems: false,
    includeProject: false,
    range: { start: 0, end: null },
    // Estado de progreso
    isExporting: false,
    progress: 0,
    lastExport: null,
  },

  // ============================================
  // HISTORIAL (Undo/Redo unificado)
  // ============================================
  history: {
    // Command stack (operaciones granulares)
    commands: {
      undoStack: [],
      redoStack: [],
      maxSize: 50,
    },
    // Snapshot stack (estado completo)
    snapshots: {
      undoStack: [],
      redoStack: [],
      maxSize: 20,
    },
    isExecuting: false,
    batchMode: false,
    batchCommands: [],
  },

  // ============================================
  // UI
  // ============================================
  ui: {
    activePanel: null,
    theme: "dark",
    language: "es",
    zoom: 1,
    showTooltips: true,
    tooltipDensity: "basic",
    workspace: {
      layout: "default",
      pinnedPanels: [],
    },
  },

  // ============================================
  // AUTO DJ / AUTO COMPOSER
  // ============================================
  autoDj: {
    enabled: false,
    genre: "auto",
    secondaryGenre: "none",
    genreBlend: 0,
    genreBlendMode: "smooth",

    // Variación y evolución
    variationRate: 0.45,
    variationBars: 8,
    breakChance: 0.15,
    evolveEnabled: false,
    evolveSpeed: 0.5,
    evolveDepth: 0.4,

    // Estructura macro
    songForm: "auto",
    songLengthBars: "auto",
    macroEnabled: true,
    macroPhase: "intro",
    macroProgress: 0,

    // Comportamiento
    behaviorMode: "club",
    stability: 0.72,
    intensity: 0.55,
    energy: 0.58,
    toneAmount: 0.5,
    hookAmount: 0.68,

    // Modos especiales
    liveSetMode: false,
    ultraStableMode: false,
    infiniteMelodyMode: false,
    songwriterMode: true,
    stableSoundLock: false,

    // Contadores
    cycleCounter: 0,
    barCounter: 0,
    bars: 4,

    // Estado runtime
    pendingGenre: null,
    genreManualLock: false,
    lockedGenre: null,
  },

  // ============================================
  // SEQUENCER (Estado adicional)
  // ============================================
  sequencer: {
    swing: 0.12,
    humanize: 0.04,
    quantize: "1/16",
    currentBar: 0,
    stepsPerBar: 16,
  },
};

// ============================================
// FUNCIONES DE ACCESO Y MODIFICACIÓN
// ============================================

/**
 * Obtiene un valor del estado usando notación de punto
 * @param {string} path - Ej: "transport.playing", "mix.master.volume"
 * @returns {*} El valor o undefined
 */
function getState(path) {
  return path.split('.').reduce((obj, key) => obj?.[key], UnifiedState);
}

/**
 * Establece un valor en el estado usando notación de punto
 * @param {string} path - Ej: "transport.playing"
 * @param {*} value - El valor a establecer
 * @param {boolean} recordHistory - Si debe registrar en historial
 */
function setState(path, value, recordHistory = true) {
  const keys = path.split('.');
  const lastKey = keys.pop();
  // FIX: usar optional chaining como getState; antes lanzaba TypeError si una
  // clave intermedia de la ruta no existía (p.ej. setState('a.b.c') con 'a.b'
  // undefined → undefined['c']).
  const target = keys.reduce((obj, key) => (obj == null ? undefined : obj[key]), UnifiedState);

  if (target && lastKey) {
    const oldValue = target[lastKey];
    target[lastKey] = value;

    if (recordHistory && oldValue !== value) {
      // Emitir evento de cambio
      dispatchStateChange(path, oldValue, value);
    }
  }
}

/**
 * Obtiene un snapshot serializable del estado
 * @param {string[]} paths - Paths a incluir (vacío = todo)
 * @returns {object} Snapshot del estado
 */
function getSnapshot(paths = []) {
  if (paths.length === 0) {
    return JSON.parse(JSON.stringify(UnifiedState));
  }

  const snapshot = {};
  paths.forEach(path => {
    const value = getState(path);
    if (value !== undefined) {
      const keys = path.split('.');
      let target = snapshot;
      keys.slice(0, -1).forEach(key => {
        target[key] = target[key] || {};
        target = target[key];
      });
      target[keys[keys.length - 1]] = JSON.parse(JSON.stringify(value));
    }
  });
  return snapshot;
}

/**
 * Restaura un snapshot al estado
 * @param {object} snapshot - Snapshot a restaurar
 */
function restoreSnapshot(snapshot) {
  function deepMerge(target, source) {
    Object.keys(source).forEach(key => {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        target[key] = target[key] || {};
        deepMerge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    });
  }

  deepMerge(UnifiedState, snapshot);
}

// ============================================
// EVENTOS DE CAMBIO DE ESTADO
// ============================================

const stateChangeListeners = new Map();

function onStateChange(path, callback) {
  if (!stateChangeListeners.has(path)) {
    stateChangeListeners.set(path, []);
  }
  stateChangeListeners.get(path).push(callback);

  // Retornar función para desuscribirse
  return () => {
    const listeners = stateChangeListeners.get(path);
    const index = listeners.indexOf(callback);
    if (index > -1) listeners.splice(index, 1);
  };
}

function dispatchStateChange(path, oldValue, newValue) {
  // Notificar listeners específicos
  if (stateChangeListeners.has(path)) {
    stateChangeListeners.get(path).forEach(cb => cb(newValue, oldValue, path));
  }

  // Notificar listeners de path padre
  const parts = path.split('.');
  for (let i = parts.length - 1; i > 0; i--) {
    const parentPath = parts.slice(0, i).join('.');
    if (stateChangeListeners.has(parentPath)) {
      stateChangeListeners.get(parentPath).forEach(cb => cb(getState(parentPath), null, path));
    }
  }

  // Notificar listener global
  if (stateChangeListeners.has('*')) {
    stateChangeListeners.get('*').forEach(cb => cb(path, newValue, oldValue));
  }
}

// ============================================
// HISTORIAL UNIFICADO
// ============================================

/**
 * Registra un comando en el historial
 * @param {object} command - { type, description, execute(), undo() }
 */
function pushCommand(command) {
  if (UnifiedState.history.isExecuting) return;

  if (UnifiedState.history.batchMode) {
    UnifiedState.history.batchCommands.push(command);
    return;
  }

  UnifiedState.history.commands.undoStack.push(command);
  UnifiedState.history.commands.redoStack = [];

  // Limitar tamaño
  while (UnifiedState.history.commands.undoStack.length > UnifiedState.history.commands.maxSize) {
    UnifiedState.history.commands.undoStack.shift();
  }
}

/**
 * Guarda un snapshot del estado actual
 * @param {string} description - Descripción del cambio
 * @param {string[]} paths - Paths a guardar (vacío = mixer básico)
 */
function pushSnapshot(description = "change", paths = []) {
  if (UnifiedState.history.isExecuting) return;

  const defaultPaths = [
    'mix', 'transport.bpm', 'patterns.activeIndices',
    'automation.lanes', 'instruments.drumKit'
  ];

  const snapshot = {
    timestamp: Date.now(),
    description,
    data: getSnapshot(paths.length > 0 ? paths : defaultPaths),
  };

  UnifiedState.history.snapshots.undoStack.push(snapshot);
  UnifiedState.history.snapshots.redoStack = [];

  while (UnifiedState.history.snapshots.undoStack.length > UnifiedState.history.snapshots.maxSize) {
    UnifiedState.history.snapshots.undoStack.shift();
  }
}

/**
 * Deshace la última acción (comando o snapshot)
 * @param {string} mode - "command" | "snapshot" | "auto"
 * @returns {boolean} Si se deshizo algo
 */
function undoUnified(mode = "auto") {
  UnifiedState.history.isExecuting = true;

  try {
    // Modo automático: intentar comando primero, luego snapshot
    if (mode === "auto" || mode === "command") {
      const commands = UnifiedState.history.commands;
      if (commands.undoStack.length > 0) {
        const command = commands.undoStack.pop();
        command.undo();
        commands.redoStack.push(command);
        return true;
      }
    }

    if (mode === "auto" || mode === "snapshot") {
      const snapshots = UnifiedState.history.snapshots;
      if (snapshots.undoStack.length > 1) {
        const current = snapshots.undoStack.pop();
        snapshots.redoStack.push(current);
        const previous = snapshots.undoStack[snapshots.undoStack.length - 1];
        restoreSnapshot(previous.data);
        return true;
      }
    }

    return false;
  } finally {
    UnifiedState.history.isExecuting = false;
  }
}

/**
 * Rehace la última acción deshecha
 * @param {string} mode - "command" | "snapshot" | "auto"
 * @returns {boolean} Si se rehizo algo
 */
function redoUnified(mode = "auto") {
  UnifiedState.history.isExecuting = true;

  try {
    if (mode === "auto" || mode === "command") {
      const commands = UnifiedState.history.commands;
      if (commands.redoStack.length > 0) {
        const command = commands.redoStack.pop();
        command.execute();
        commands.undoStack.push(command);
        return true;
      }
    }

    if (mode === "auto" || mode === "snapshot") {
      const snapshots = UnifiedState.history.snapshots;
      if (snapshots.redoStack.length > 0) {
        const snapshot = snapshots.redoStack.pop();
        restoreSnapshot(snapshot.data);
        snapshots.undoStack.push(snapshot);
        return true;
      }
    }

    return false;
  } finally {
    UnifiedState.history.isExecuting = false;
  }
}

/**
 * Inicia un batch de comandos que se agrupan como una sola operación
 */
function startBatch() {
  UnifiedState.history.batchMode = true;
  UnifiedState.history.batchCommands = [];
}

/**
 * Finaliza el batch y lo registra como un solo comando
 * @param {string} description - Descripción del batch
 */
function endBatch(description = "batch operation") {
  if (!UnifiedState.history.batchMode) return;

  const commands = UnifiedState.history.batchCommands;
  UnifiedState.history.batchMode = false;
  UnifiedState.history.batchCommands = [];

  if (commands.length === 0) return;

  const batchCommand = {
    type: "BATCH",
    description,
    commands,
    execute() {
      commands.forEach(cmd => cmd.execute());
    },
    undo() {
      // Deshacer en orden inverso
      for (let i = commands.length - 1; i >= 0; i--) {
        commands[i].undo();
      }
    },
  };

  pushCommand(batchCommand);
}

// ============================================
// EXPORTAR
// ============================================

// Para uso como módulo ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    UnifiedState,
    getState,
    setState,
    getSnapshot,
    restoreSnapshot,
    onStateChange,
    pushCommand,
    pushSnapshot,
    undoUnified,
    redoUnified,
    startBatch,
    endBatch,
  };
}

// Para uso global (compatibilidad con app.js actual)
if (typeof window !== 'undefined') {
  window.UnifiedState = UnifiedState;
  window.getState = getState;
  window.setState = setState;
  window.getSnapshot = getSnapshot;
  window.restoreSnapshot = restoreSnapshot;
  window.onStateChange = onStateChange;
  window.pushCommand = pushCommand;
  window.pushSnapshot = pushSnapshot;
  window.undoUnified = undoUnified;
  window.redoUnified = redoUnified;
  // exports retirados (lote colisiones 2026-07-09): startBatch/endBatch —
  // PISADOS por los homónimos de undo-redo-subsystem.js (otro sistema de batch,
  // carga después). NADIE llama a startBatch/endBatch globales en todo el repo:
  // ambas APIs de batch están muertas hacia fuera; si algún día se necesita
  // batching de estado, entrar por el namespace de este módulo.
}

})();
