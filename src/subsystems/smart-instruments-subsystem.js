/**
 * ============================================================================
 * SMART INSTRUMENTS SUBSYSTEM
 * Acordes automáticos, strumming patterns, autocompletar inteligente
 * ============================================================================
 *
 * Exporta:
 * - CHORD_DEFINITIONS, STRUMMING_PATTERNS
 * - smartInstrumentsState
 * - playSmartChord, getChordNotes, generateStrumPattern
 * - openSmartGuitarPanel, openSmartPianoPanel, openSmartStringsPanel
 */

(function() {
  'use strict';

// === FASE 9: SMART INSTRUMENTS ===
// ============================================================================

/**
 * Definiciones de acordes para Smart Instruments
 */
const CHORD_DEFINITIONS = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  "7": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 4, 7, 14],
  "6": [0, 4, 7, 9],
  "9": [0, 4, 7, 10, 14],
};

/**
 * Patrones de rasgueo para Smart Guitar
 */
const STRUM_PATTERNS = {
  downStroke: { pattern: [1], velocity: [1], timing: [0] },
  upStroke: { pattern: [-1], velocity: [0.8], timing: [0] },
  basic: { pattern: [1, -1, 1, -1], velocity: [1, 0.7, 0.9, 0.7], timing: [0, 0.5, 1, 1.5] },
  folk: { pattern: [1, 1, -1, -1, 1, -1], velocity: [1, 0.6, 0.7, 0.6, 0.8, 0.7], timing: [0, 0.5, 1, 1.25, 1.5, 1.75] },
  reggae: { pattern: [0, 1, 0, 1], velocity: [0, 0.9, 0, 0.9], timing: [0, 0.5, 1, 1.5] },
  punk: { pattern: [1, 1, 1, 1, 1, 1, 1, 1], velocity: [1, 0.9, 1, 0.9, 1, 0.9, 1, 0.9], timing: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75] },
};

/**
 * Estado de Smart Instruments
 */
const smartInstrumentsState = {
  currentInstrument: "guitar", // guitar, bass, keyboard, drums
  selectedChord: "C",
  selectedChordType: "major",
  guitarStrumPattern: "basic",
  bassPattern: "root",
  keyboardVoicing: "simple",
  drumsStyle: "rock",
  autoStrumEnabled: false,
  autoStrumInterval: null,
};

/**
 * Inicializa Smart Instruments
 */
function initSmartInstruments() {
  renderSmartInstrumentsPanel();
  devLog("SmartInstruments"," Sistema inicializado");
}

/**
 * Obtiene las notas de un acorde
 * @param {string} root - Nota raíz (C, D, E, etc.)
 * @param {string} type - Tipo de acorde (major, minor, 7, etc.)
 * @param {number} octave - Octava base
 * @returns {number[]} - Array de notas MIDI
 */
function getChordNotes(root, type, octave = 4) {
  const noteMap = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };

  const rootMidi = noteMap[root] + (octave + 1) * 12;
  const intervals = CHORD_DEFINITIONS[type] || CHORD_DEFINITIONS.major;

  return intervals.map((interval) => rootMidi + interval);
}

/**
 * Toca un acorde con Smart Guitar
 * @param {string} root - Nota raíz
 * @param {string} type - Tipo de acorde
 * @param {string} strumPattern - Patrón de rasgueo
 */
function playSmartGuitarChord(root, type, strumPattern = "basic") {
  const pattern = STRUM_PATTERNS[strumPattern] || STRUM_PATTERNS.basic;
  const chordNotes = getChordNotes(root, type, 3); // Octava de guitarra

  const audioContext = getAudioContext();
  const now = audioContext.currentTime;
  const beatDuration = 60 / (state?.bpm || 120);

  pattern.timing.forEach((time, i) => {
    const direction = pattern.pattern[i];
    if (direction === 0) return; // Silencio

    const velocity = pattern.velocity[i];
    const noteTime = now + time * beatDuration;

    // Ordenar notas según dirección del rasgueo
    const orderedNotes = direction > 0 ? [...chordNotes] : [...chordNotes].reverse();

    orderedNotes.forEach((note, j) => {
      const noteOffset = j * 0.02; // 20ms entre cuerdas
      playGuitarNote(note, velocity, noteTime + noteOffset, 0.5);
    });
  });
}

/**
 * Reproduce una nota de guitarra sintetizada
 */
function playGuitarNote(midiNote, velocity, startTime, duration) {
  const audioContext = getAudioContext();
  const frequency = midiToFrequency(midiNote);

  // Osciladores para timbre de guitarra
  const osc1 = audioContext.createOscillator();
  const osc2 = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();

  osc1.type = "triangle";
  osc1.frequency.value = frequency;

  osc2.type = "square";
  osc2.frequency.value = frequency;

  filter.type = "lowpass";
  filter.frequency.value = 2000;
  filter.Q.value = 2;

  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(velocity * 0.3, startTime + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

  const merger = audioContext.createGain();
  osc1.connect(merger);
  osc2.connect(merger);
  merger.gain.value = 0.5;
  merger.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(audioContext.destination);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration);
  osc2.stop(startTime + duration);
}

/**
 * Toca un patrón de bajo siguiendo el acorde
 */
function playSmartBassPattern(root, type, patternType = "root") {
  const chordNotes = getChordNotes(root, type, 2); // Octava de bajo
  const audioContext = getAudioContext();
  const now = audioContext.currentTime;
  const beatDuration = 60 / (state?.bpm || 120);

  const patterns = {
    root: [{ note: 0, time: 0, dur: 1 }],
    fifths: [
      { note: 0, time: 0, dur: 0.5 },
      { note: 2, time: 0.5, dur: 0.5 },
    ],
    walking: [
      { note: 0, time: 0, dur: 0.25 },
      { note: 1, time: 0.25, dur: 0.25 },
      { note: 2, time: 0.5, dur: 0.25 },
      { note: 1, time: 0.75, dur: 0.25 },
    ],
    octave: [
      { note: 0, time: 0, dur: 0.5 },
      { note: 0, time: 0.5, dur: 0.5, octaveUp: true },
    ],
  };

  const pattern = patterns[patternType] || patterns.root;

  pattern.forEach((step) => {
    const noteIndex = Math.min(step.note, chordNotes.length - 1);
    let midiNote = chordNotes[noteIndex];
    if (step.octaveUp) midiNote += 12;

    playBassNote(midiNote, 0.8, now + step.time * beatDuration, step.dur * beatDuration);
  });
}

/**
 * Reproduce una nota de bajo sintetizada
 */
function playBassNote(midiNote, velocity, startTime, duration) {
  const audioContext = getAudioContext();
  const frequency = midiToFrequency(midiNote);

  const osc = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();

  osc.type = "sawtooth";
  osc.frequency.value = frequency;

  filter.type = "lowpass";
  filter.frequency.value = 500;
  filter.Q.value = 5;

  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(velocity * 0.5, startTime + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

  osc.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(audioContext.destination);

  osc.start(startTime);
  osc.stop(startTime + duration);
}

/**
 * Toca un acorde con Smart Keyboard
 */
function playSmartKeyboardChord(root, type, voicing = "simple") {
  const baseOctave = voicing === "low" ? 3 : voicing === "high" ? 5 : 4;
  const chordNotes = getChordNotes(root, type, baseOctave);

  const audioContext = getAudioContext();
  const now = audioContext.currentTime;

  chordNotes.forEach((note, i) => {
    playKeyboardNote(note, 0.7, now + i * 0.01, 1);
  });
}

/**
 * Reproduce una nota de teclado/piano
 */
function playKeyboardNote(midiNote, velocity, startTime, duration) {
  const audioContext = getAudioContext();
  const frequency = midiToFrequency(midiNote);

  const osc = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  osc.type = "sine";
  osc.frequency.value = frequency;

  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(velocity * 0.4, startTime + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(velocity * 0.2, startTime + 0.1);
  gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

  osc.connect(gainNode);
  gainNode.connect(audioContext.destination);

  osc.start(startTime);
  osc.stop(startTime + duration);
}

/**
 * Renderiza el panel de Smart Instruments
 */
function renderSmartInstrumentsPanel() {
  const container = document.getElementById("smartInstrumentsContent");
  if (!container) return;

  const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const chordTypes = Object.keys(CHORD_DEFINITIONS);

  container.innerHTML = `
    <div class="smart-instruments-tabs">
      <button class="${smartInstrumentsState.currentInstrument === "guitar" ? "active" : ""}"
              onclick="smartInstrumentsState.currentInstrument = 'guitar'; renderSmartInstrumentsPanel()">🎸 Guitar</button>
      <button class="${smartInstrumentsState.currentInstrument === "bass" ? "active" : ""}"
              onclick="smartInstrumentsState.currentInstrument = 'bass'; renderSmartInstrumentsPanel()">🎸 Bass</button>
      <button class="${smartInstrumentsState.currentInstrument === "keyboard" ? "active" : ""}"
              onclick="smartInstrumentsState.currentInstrument = 'keyboard'; renderSmartInstrumentsPanel()">🎹 Keys</button>
    </div>
    <div class="chord-selector">
      <div class="chord-root-selector">
        ${notes.map((note) => `<button class="chord-btn ${smartInstrumentsState.selectedChord === note ? "active" : ""}" onclick="smartInstrumentsState.selectedChord = '${note}'">${note}</button>`).join("")}
      </div>
      <div class="chord-type-selector">
        ${chordTypes.map((type) => `<button class="chord-type-btn ${smartInstrumentsState.selectedChordType === type ? "active" : ""}" onclick="smartInstrumentsState.selectedChordType = '${type}'">${type}</button>`).join("")}
      </div>
    </div>
    <div class="smart-instrument-controls">
      ${renderSmartInstrumentSpecificControls()}
    </div>
    <div class="smart-play-controls">
      <button class="play-chord-btn" onclick="playCurrentSmartChord()">
        ▶ Tocar ${smartInstrumentsState.selectedChord}${smartInstrumentsState.selectedChordType !== "major" ? smartInstrumentsState.selectedChordType : ""}
      </button>
    </div>
  `;
}

/**
 * Renderiza controles específicos del instrumento seleccionado
 */
function renderSmartInstrumentSpecificControls() {
  switch (smartInstrumentsState.currentInstrument) {
    case "guitar":
      return `
        <label>Patrón:</label>
        <select onchange="smartInstrumentsState.guitarStrumPattern = this.value">
          ${Object.keys(STRUM_PATTERNS).map((p) => `<option value="${p}" ${smartInstrumentsState.guitarStrumPattern === p ? "selected" : ""}>${p}</option>`).join("")}
        </select>
      `;
    case "bass":
      return `
        <label>Patrón:</label>
        <select onchange="smartInstrumentsState.bassPattern = this.value">
          <option value="root">Root</option>
          <option value="fifths">Quintas</option>
          <option value="walking">Walking</option>
          <option value="octave">Octavas</option>
        </select>
      `;
    case "keyboard":
      return `
        <label>Voicing:</label>
        <select onchange="smartInstrumentsState.keyboardVoicing = this.value">
          <option value="simple">Simple</option>
          <option value="low">Bajo</option>
          <option value="high">Alto</option>
        </select>
      `;
    default:
      return "";
  }
}

/**
 * Reproduce el acorde actual según el instrumento seleccionado
 */
function playCurrentSmartChord() {
  const { selectedChord, selectedChordType, currentInstrument } = smartInstrumentsState;

  switch (currentInstrument) {
    case "guitar":
      playSmartGuitarChord(selectedChord, selectedChordType, smartInstrumentsState.guitarStrumPattern);
      break;
    case "bass":
      playSmartBassPattern(selectedChord, selectedChordType, smartInstrumentsState.bassPattern);
      break;
    case "keyboard":
      playSmartKeyboardChord(selectedChord, selectedChordType, smartInstrumentsState.keyboardVoicing);
      break;
  }
}

// ============================================================================
// === FIN SMART INSTRUMENTS ===
// ============================================================================

  // ============================================================================
  // === STUBS/DEFINICIONES FALTANTES ===
  // ============================================================================

  // Patrones de rasgueo para guitarra inteligente
  const STRUMMING_PATTERNS = {
    'down': { name: 'Down', pattern: [1, 0, 1, 0, 1, 0, 1, 0] },
    'up-down': { name: 'Up-Down', pattern: [1, -1, 1, -1, 1, -1, 1, -1] },
    'folk': { name: 'Folk', pattern: [1, 0, -1, 0, 1, -1, -1, 0] },
    'pop': { name: 'Pop', pattern: [1, 0, 0, -1, 1, 0, 0, -1] },
    'rock': { name: 'Rock', pattern: [1, 1, 0, 1, 1, 1, 0, 1] },
    'reggae': { name: 'Reggae', pattern: [0, 1, 0, 1, 0, 1, 0, 1] }
  };

  // ============================================================================
  // === FUNCIONES FALTANTES ===
  // ============================================================================

  // getChordNotes real definido ARRIBA: firma (root, type, octave) que SÍ respeta la octava
  // (guitarra oct 3, bajo oct 2 — las llamadas internas pasan 3 args). Este stub ignoraba la
  // octava (notas fijas) y pisaba por hoisting. Eliminado.

  function playSmartChord(root, chordType, velocity = 100) {
    const notes = getChordNotes(root, chordType);
    // (playMidiNotes eliminado: nunca existió; playSmartChord no tiene llamadores
    // — si se activa esta feature, cablear a triggerInstrumentOneShotAt por nota)
    devLog("SmartInstruments", ` Playing chord: ${root} ${chordType}`);
  }

  function generateStrumPattern(patternName) {
    return STRUMMING_PATTERNS?.[patternName]?.pattern || [1, 0, 1, 0, 1, 0, 1, 0];
  }

  function openSmartGuitarPanel() {
    const panel = document.getElementById('smartGuitarPanel');
    if (panel) panel.style.display = 'block';
    devLog("SmartInstruments", " Guitar panel abierto");
  }

  function openSmartPianoPanel() {
    const panel = document.getElementById('smartPianoPanel');
    if (panel) panel.style.display = 'block';
    devLog("SmartInstruments", " Piano panel abierto");
  }

  function openSmartStringsPanel() {
    const panel = document.getElementById('smartStringsPanel');
    if (panel) panel.style.display = 'block';
    devLog("SmartInstruments", " Strings panel abierto");
  }

  // initSmartInstruments real definido arriba (llama a renderSmartInstrumentsPanel).
  // El stub que vivía aquí lo pisaba por hoisting (misma IIFE) y dejaba el panel vacío.

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  window.CHORD_DEFINITIONS = CHORD_DEFINITIONS;
  window.STRUMMING_PATTERNS = STRUMMING_PATTERNS;
  window.smartInstrumentsState = smartInstrumentsState;
  window.playSmartChord = playSmartChord;
  window.getChordNotes = getChordNotes;
  window.generateStrumPattern = generateStrumPattern;
  window.openSmartGuitarPanel = openSmartGuitarPanel;
  window.openSmartPianoPanel = openSmartPianoPanel;
  window.openSmartStringsPanel = openSmartStringsPanel;
  window.initSmartInstruments = initSmartInstruments;

  console.log('[SmartInstruments] Subsistema cargado (10 funciones/estados exportados)');

})();
