/**
 * midi-controller.js - Controlador MIDI centralizado
 * Maneja MIDI Learn, CC mapping, y procesamiento de mensajes
 *
 * Dependencias externas (de window):
 * - externalLiveControl: Estado de control MIDI
 * - LIVE_MIDI_TARGET_OPTIONS: Opciones de targets
 * - TimerRegistry: Registro de timers
 * - clamp, lerp: Utilidades matemáticas
 */
(function() {
  "use strict";

  // ========================================
  // CONSTANTES
  // ========================================

  const STORAGE_KEY = "mesa_midi_cc_map_v2";

  const DEFAULT_CC_MAP = {
    1: "viz.bgMix",
    2: "viz.glow",
    3: "viz.trails",
    4: "reactor.x",
    5: "reactor.y",
    6: "theremin.output",
    7: "master.masterVol",
    8: "scene.transition",
    9: "macro.morph",
  };

  // CC ranges para diferentes tipos de controladores
  const CC_RANGES = {
    modWheel: 1,
    breath: 2,
    footPedal: 4,
    portamento: 5,
    volume: 7,
    balance: 8,
    pan: 10,
    expression: 11,
    effect1: 12,
    effect2: 13,
    sustain: 64,
    portamentoSwitch: 65,
    sostenuto: 66,
    softPedal: 67,
    legato: 68,
    hold2: 69,
  };

  // MIDI command types
  const MIDI_COMMANDS = {
    NOTE_OFF: 0x80,
    NOTE_ON: 0x90,
    POLY_AFTERTOUCH: 0xA0,
    CONTROL_CHANGE: 0xB0,
    PROGRAM_CHANGE: 0xC0,
    CHANNEL_AFTERTOUCH: 0xD0,
    PITCH_BEND: 0xE0,
    SYSTEM: 0xF0,
  };

  // ========================================
  // ESTADO INTERNO
  // ========================================

  let isInitialized = false;
  let midiAccess = null;
  let activeInput = null;
  let learnTimerId = null;
  let highlightTimerId = null;
  let highlightedElement = null;

  // Callbacks registrados
  const messageCallbacks = new Set();
  const ccCallbacks = new Map(); // cc number -> Set of callbacks

  // ========================================
  // UTILIDADES DE VALIDACIÓN
  // ========================================

  /**
   * Valida un número de CC MIDI
   */
  function isValidCc(cc) {
    const num = Number(cc);
    return Number.isFinite(num) && num >= 0 && num <= 127;
  }

  /**
   * Valida un valor MIDI (0-127)
   */
  function isValidMidiValue(value) {
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 && num <= 127;
  }

  /**
   * Valida una nota MIDI (0-127)
   */
  function isValidNote(note) {
    return isValidMidiValue(note);
  }

  /**
   * Normaliza un valor MIDI a 0-1
   */
  function normalizeValue(value) {
    return Math.max(0, Math.min(1, value / 127));
  }

  /**
   * Desnormaliza un valor 0-1 a MIDI 0-127
   */
  function denormalizeValue(value) {
    return Math.round(Math.max(0, Math.min(1, value)) * 127);
  }

  // ========================================
  // PARSEO DE MENSAJES MIDI
  // ========================================

  /**
   * Parsea un mensaje MIDI raw
   * @param {Uint8Array} data - Datos del mensaje MIDI
   * @returns {Object} Mensaje parseado
   */
  function parseMessage(data) {
    if (!data || data.length < 1) return null;

    const status = data[0];
    const command = status & 0xF0;
    const channel = status & 0x0F;

    const result = {
      raw: data,
      status,
      command,
      channel,
      type: null,
      data1: data[1],
      data2: data[2],
    };

    switch (command) {
      case MIDI_COMMANDS.NOTE_OFF:
        result.type = "noteOff";
        result.note = data[1];
        result.velocity = data[2];
        break;
      case MIDI_COMMANDS.NOTE_ON:
        result.type = data[2] > 0 ? "noteOn" : "noteOff";
        result.note = data[1];
        result.velocity = data[2];
        break;
      case MIDI_COMMANDS.CONTROL_CHANGE:
        result.type = "cc";
        result.cc = data[1];
        result.value = data[2];
        result.normalized = normalizeValue(data[2]);
        break;
      case MIDI_COMMANDS.PROGRAM_CHANGE:
        result.type = "programChange";
        result.program = data[1];
        break;
      case MIDI_COMMANDS.PITCH_BEND:
        result.type = "pitchBend";
        result.value = (data[2] << 7) | data[1];
        result.normalized = (result.value - 8192) / 8192; // -1 to 1
        break;
      case MIDI_COMMANDS.CHANNEL_AFTERTOUCH:
        result.type = "aftertouch";
        result.pressure = data[1];
        break;
      case MIDI_COMMANDS.POLY_AFTERTOUCH:
        result.type = "polyAftertouch";
        result.note = data[1];
        result.pressure = data[2];
        break;
      default:
        result.type = "unknown";
    }

    return result;
  }

  // ========================================
  // CC MAPPING
  // ========================================

  /**
   * Carga el mapa de CC desde localStorage
   */
  function loadCcMap() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_CC_MAP };

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return { ...DEFAULT_CC_MAP };

      const map = {};
      Object.entries(parsed).forEach(([cc, target]) => {
        const ccNum = Number(cc);
        if (!isValidCc(ccNum)) return;
        if (typeof target !== "string") return;
        map[ccNum] = target;
      });

      return { ...DEFAULT_CC_MAP, ...map };
    } catch (error) {
      console.debug("[MidiController] Error loading CC map:", error.message);
      return { ...DEFAULT_CC_MAP };
    }
  }

  /**
   * Guarda el mapa de CC en localStorage
   */
  function saveCcMap(map) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (error) {
      console.debug("[MidiController] Error saving CC map:", error.message);
    }
  }

  /**
   * Resetea el mapa de CC a los valores por defecto
   */
  function resetCcMap() {
    saveCcMap(DEFAULT_CC_MAP);
    return { ...DEFAULT_CC_MAP };
  }

  /**
   * Asigna un CC a un target
   */
  function assignCc(cc, target, existingMap = null) {
    if (!isValidCc(cc)) return null;

    const map = existingMap || loadCcMap();

    // Remover asignaciones previas del mismo target
    Object.keys(map).forEach(key => {
      if (map[key] === target) {
        map[key] = "none";
      }
    });

    map[cc] = target;
    saveCcMap(map);

    return map;
  }

  /**
   * Obtiene el target asignado a un CC
   */
  function getCcTarget(cc, map = null) {
    const ccMap = map || loadCcMap();
    return ccMap[cc] || "none";
  }

  // ========================================
  // CALLBACKS
  // ========================================

  /**
   * Registra un callback para todos los mensajes MIDI
   */
  function onMessage(callback) {
    messageCallbacks.add(callback);
    return () => messageCallbacks.delete(callback);
  }

  /**
   * Registra un callback para un CC específico
   */
  function onCc(cc, callback) {
    if (!ccCallbacks.has(cc)) {
      ccCallbacks.set(cc, new Set());
    }
    ccCallbacks.get(cc).add(callback);
    return () => ccCallbacks.get(cc)?.delete(callback);
  }

  /**
   * Dispara callbacks para un mensaje
   */
  function dispatchMessage(parsedMessage) {
    messageCallbacks.forEach(cb => {
      try { cb(parsedMessage); } catch (e) { console.error(e); }
    });

    if (parsedMessage.type === "cc" && ccCallbacks.has(parsedMessage.cc)) {
      ccCallbacks.get(parsedMessage.cc).forEach(cb => {
        try { cb(parsedMessage); } catch (e) { console.error(e); }
      });
    }
  }

  // ========================================
  // MIDI LEARN
  // ========================================

  let learnState = {
    armed: false,
    target: null,
    onLearn: null,
  };

  /**
   * Arma el modo MIDI Learn
   */
  function armLearn(target, options = {}) {
    const { duration = 5000, onLearn = null, onTimeout = null } = options;

    learnState = {
      armed: true,
      target,
      onLearn,
    };

    // Limpiar timer previo
    if (learnTimerId && window.TimerRegistry) {
      window.TimerRegistry.clear(learnTimerId);
    }

    // Timer de expiración
    if (duration > 0) {
      const timerFn = window.TimerRegistry?.setTimeout || setTimeout;
      learnTimerId = timerFn(() => {
        if (learnState.armed) {
          disarmLearn();
          if (onTimeout) onTimeout();
        }
      }, duration, "midi");
    }

    return true;
  }

  /**
   * Desarma el modo MIDI Learn
   */
  function disarmLearn() {
    learnState = {
      armed: false,
      target: null,
      onLearn: null,
    };

    if (learnTimerId) {
      if (window.TimerRegistry) {
        window.TimerRegistry.clear(learnTimerId);
      } else {
        clearTimeout(learnTimerId);
      }
      learnTimerId = null;
    }
  }

  /**
   * Verifica si MIDI Learn está armado
   */
  function isLearnArmed() {
    return learnState.armed;
  }

  /**
   * Procesa un CC en modo learn
   */
  function processLearnCc(cc) {
    if (!learnState.armed || !learnState.target) return false;

    const map = assignCc(cc, learnState.target);
    const callback = learnState.onLearn;
    const target = learnState.target;

    disarmLearn();

    if (callback) {
      callback({ cc, target, map });
    }

    return true;
  }

  // ========================================
  // HIGHLIGHT
  // ========================================

  function highlightElement(el, durationMs = 5000) {
    clearHighlight();

    if (!el || !(el instanceof HTMLElement)) return;

    highlightedElement = el;
    el.classList.add("midi-learn-highlight");

    const timerFn = window.TimerRegistry?.setTimeout || setTimeout;
    highlightTimerId = timerFn(() => {
      clearHighlight();
    }, durationMs, "midi");
  }

  function clearHighlight() {
    if (highlightTimerId) {
      if (window.TimerRegistry) {
        window.TimerRegistry.clear(highlightTimerId);
      } else {
        clearTimeout(highlightTimerId);
      }
      highlightTimerId = null;
    }

    if (highlightedElement) {
      highlightedElement.classList.remove("midi-learn-highlight");
      highlightedElement = null;
    }
  }

  // ========================================
  // NOTE HELPERS
  // ========================================

  const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  /**
   * Convierte nota MIDI a nombre
   */
  function noteToName(midi) {
    if (!isValidNote(midi)) return null;
    const octave = Math.floor(midi / 12) - 1;
    const note = NOTE_NAMES[midi % 12];
    return `${note}${octave}`;
  }

  /**
   * Convierte nombre de nota a MIDI
   */
  function nameToNote(name) {
    if (!name || typeof name !== "string") return null;

    const match = name.match(/^([A-Ga-g])([#b]?)(-?\d)$/);
    if (!match) return null;

    let note = NOTE_NAMES.indexOf(match[1].toUpperCase());
    if (note === -1) return null;

    if (match[2] === "#") note++;
    if (match[2] === "b") note--;

    const octave = parseInt(match[3], 10) + 1;
    const midi = octave * 12 + note;

    return isValidNote(midi) ? midi : null;
  }

  // ========================================
  // INIT & STATS
  // ========================================

  function init() {
    if (isInitialized) return;
    isInitialized = true;

    console.log("[MidiController] Inicializado");
  }

  function getStats() {
    return {
      isInitialized,
      hasMidiAccess: midiAccess !== null,
      hasActiveInput: activeInput !== null,
      isLearnArmed: learnState.armed,
      learnTarget: learnState.target,
      messageCallbackCount: messageCallbacks.size,
      ccCallbackCount: ccCallbacks.size,
    };
  }

  // ========================================
  // EXPORT
  // ========================================

  window.MidiController = {
    // Init
    init,
    getStats,

    // Constants
    DEFAULT_CC_MAP,
    CC_RANGES,
    MIDI_COMMANDS,
    STORAGE_KEY,

    // Validation
    isValidCc,
    isValidMidiValue,
    isValidNote,
    normalizeValue,
    denormalizeValue,

    // Message parsing
    parseMessage,

    // CC Mapping
    loadCcMap,
    saveCcMap,
    resetCcMap,
    assignCc,
    getCcTarget,

    // Callbacks
    onMessage,
    onCc,
    dispatchMessage,

    // MIDI Learn
    armLearn,
    disarmLearn,
    isLearnArmed,
    processLearnCc,

    // Highlight
    highlightElement,
    clearHighlight,

    // Note helpers
    noteToName,
    nameToNote,
    NOTE_NAMES,
  };

  // Alias corto
  window.MC = window.MidiController;

  console.log("[MidiController] Módulo cargado");
})();
