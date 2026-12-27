/**
 * RiffSequencer - Secuenciador de riffs para guitarra y bajo
 *
 * Permite definir secuencias de notas con técnicas específicas
 * para crear riffs estilo rock/metal.
 *
 * Características:
 * - Definición de riffs con notas, duraciones y técnicas
 * - Técnicas: palm-mute, slide, power-chord, hammer-on, pull-off
 * - Sincronización con el transport principal
 * - Presets de riffs por género
 */

class RiffSequencer {
  constructor() {
    // Riffs por track
    this.riffs = {};

    // Estado de reproducción
    this.currentStep = 0;
    this.isPlaying = false;

    // Presets de técnicas
    this.techniques = {
      'palm-mute': {
        filterCutoff: 800,
        decay: 0.1,
        velocity: 0.9,
        attack: 0.005,
      },
      'open': {
        filterCutoff: 4000,
        decay: 0.4,
        velocity: 1,
        attack: 0.01,
      },
      'power-chord': {
        addFifth: true,
        addOctave: true,
        velocity: 1.1,
        decay: 0.35,
      },
      'slide-up': {
        pitchBend: 2,
        bendTime: 0.1,
        velocity: 0.95,
      },
      'slide-down': {
        pitchBend: -2,
        bendTime: 0.1,
        velocity: 0.95,
      },
      'hammer-on': {
        attack: 0.002,
        velocity: 0.8,
        accent: true,
      },
      'pull-off': {
        attack: 0.001,
        velocity: 0.75,
        decay: 0.15,
      },
      'bend': {
        pitchBend: 2,
        bendTime: 0.2,
        velocity: 1,
      },
      'vibrato': {
        vibratoRate: 6,
        vibratoDepth: 0.3,
        velocity: 1,
      },
      'muted-strum': {
        filterCutoff: 400,
        decay: 0.05,
        velocity: 0.7,
        noise: true,
      },
      'chug': {
        filterCutoff: 600,
        decay: 0.08,
        velocity: 1.1,
        attack: 0.002,
      },
    };

    // Presets de riffs por género
    this.presets = this.initializePresets();
  }

  /**
   * Inicializar presets de riffs
   */
  initializePresets() {
    return {
      // Riff de crossover funk metal en drop D
      'crossover-groove': {
        name: 'Crossover Groove',
        bpm: 108,
        steps: [
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: null, duration: '16n' }, // Silencio
          { note: 'E2', duration: '16n', technique: 'palm-mute' },
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'G2', duration: '8n', technique: 'power-chord' },
          { note: null, duration: '16n' },
          { note: 'E2', duration: '16n', technique: 'palm-mute' },
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
        ],
      },

      // Riff drop-D metal
      'metal-chug': {
        name: 'Metal Chug',
        bpm: 140,
        steps: [
          { note: 'D2', duration: '8n', technique: 'chug' },
          { note: 'D2', duration: '16n', technique: 'chug' },
          { note: 'D2', duration: '16n', technique: 'chug' },
          { note: null, duration: '16n' },
          { note: 'D2', duration: '16n', technique: 'chug' },
          { note: 'D2', duration: '8n', technique: 'chug' },
          { note: 'E2', duration: '8n', technique: 'power-chord' },
          { note: 'D2', duration: '8n', technique: 'chug' },
        ],
      },

      // Riff funk-rock
      'funk-rock': {
        name: 'Funk Rock',
        bpm: 100,
        steps: [
          { note: 'E3', duration: '16n', technique: 'open' },
          { note: null, duration: '16n' },
          { note: 'E3', duration: '16n', technique: 'muted-strum' },
          { note: 'G3', duration: '16n', technique: 'open' },
          { note: null, duration: '8n' },
          { note: 'A3', duration: '8n', technique: 'open' },
          { note: 'G3', duration: '16n', technique: 'slide-down' },
          { note: 'E3', duration: '16n', technique: 'open' },
        ],
      },

      // Riff punk rock
      'punk-power': {
        name: 'Punk Power',
        bpm: 180,
        steps: [
          { note: 'E4', duration: '8n', technique: 'power-chord' },
          { note: 'E4', duration: '8n', technique: 'power-chord' },
          { note: 'A4', duration: '8n', technique: 'power-chord' },
          { note: 'A4', duration: '8n', technique: 'power-chord' },
          { note: 'D4', duration: '8n', technique: 'power-chord' },
          { note: 'D4', duration: '8n', technique: 'power-chord' },
          { note: 'E4', duration: '4n', technique: 'power-chord' },
        ],
      },

      // Riff bajo slap de crossover
      'bass-slap': {
        name: 'Bass Slap',
        bpm: 95,
        steps: [
          { note: 'E1', duration: '16n', technique: 'open', slap: true },
          { note: null, duration: '16n' },
          { note: 'E2', duration: '16n', technique: 'open', pop: true },
          { note: null, duration: '16n' },
          { note: 'E1', duration: '8n', technique: 'open', slap: true },
          { note: 'G1', duration: '16n', technique: 'slide-up' },
          { note: 'A1', duration: '16n', technique: 'open' },
          { note: null, duration: '8n' },
        ],
      },

      // Riff djent
      'djent-groove': {
        name: 'Djent Groove',
        bpm: 130,
        steps: [
          { note: 'F#1', duration: '8n', technique: 'chug' },
          { note: null, duration: '8n' },
          { note: 'F#1', duration: '16n', technique: 'chug' },
          { note: 'F#1', duration: '16n', technique: 'chug' },
          { note: null, duration: '16n' },
          { note: 'F#1', duration: '16n', technique: 'chug' },
          { note: 'A1', duration: '8n', technique: 'power-chord' },
          { note: 'F#1', duration: '8n', technique: 'chug' },
        ],
      },

      // Riff reggae - offbeat skank
      'reggae-skank': {
        name: 'Reggae Skank',
        bpm: 75,
        steps: [
          { note: null, duration: '8n' },
          { note: 'A3', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'A3', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'D3', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'E3', duration: '8n', technique: 'open' },
        ],
      },

      // Riff reggae bajo - one drop
      'reggae-bass': {
        name: 'Reggae Bass',
        bpm: 75,
        steps: [
          { note: null, duration: '4n' },
          { note: 'A1', duration: '8n', technique: 'open' },
          { note: 'A2', duration: '16n', technique: 'open' },
          { note: null, duration: '16n' },
          { note: null, duration: '8n' },
          { note: 'E1', duration: '8n', technique: 'open' },
          { note: 'A1', duration: '8n', technique: 'slide-up' },
          { note: null, duration: '8n' },
        ],
      },

      // Riff blues - shuffle
      'blues-shuffle': {
        name: 'Blues Shuffle',
        bpm: 85,
        steps: [
          { note: 'E2', duration: '8t', technique: 'open' },
          { note: null, duration: '8t' },
          { note: 'G2', duration: '8t', technique: 'open' },
          { note: 'E2', duration: '8t', technique: 'open' },
          { note: null, duration: '8t' },
          { note: 'A2', duration: '8t', technique: 'open' },
          { note: 'E2', duration: '8t', technique: 'open' },
          { note: 'B2', duration: '8t', technique: 'slide-down' },
        ],
      },

      // Riff blues bajo - walking bass
      'blues-walking': {
        name: 'Blues Walking Bass',
        bpm: 85,
        steps: [
          { note: 'E1', duration: '4n', technique: 'open' },
          { note: 'G1', duration: '4n', technique: 'open' },
          { note: 'A1', duration: '4n', technique: 'open' },
          { note: 'B1', duration: '4n', technique: 'slide-up' },
        ],
      },

      // Riff ska - uptempo skank
      'ska-upstroke': {
        name: 'Ska Upstroke',
        bpm: 160,
        steps: [
          { note: null, duration: '8n' },
          { note: 'C4', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'C4', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'F4', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'G4', duration: '8n', technique: 'open' },
        ],
      },

      // Riff hard rock de estadio
      'hardrock-riff': {
        name: 'Hard Rock Riff',
        bpm: 120,
        steps: [
          { note: 'A3', duration: '8n', technique: 'power-chord' },
          { note: 'A3', duration: '8n', technique: 'power-chord' },
          { note: 'D4', duration: '8n', technique: 'power-chord' },
          { note: 'A3', duration: '8n', technique: 'power-chord' },
          { note: 'G3', duration: '4n', technique: 'power-chord' },
          { note: 'A3', duration: '8n', technique: 'power-chord' },
          { note: null, duration: '8n' },
        ],
      },

      // Riff grunge de cuatro acordes
      'grunge-heavy': {
        name: 'Grunge Heavy',
        bpm: 116,
        steps: [
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'G2', duration: '8n', technique: 'open' },
          { note: null, duration: '8n' },
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'A2', duration: '4n', technique: 'power-chord' },
          { note: 'G2', duration: '8n', technique: 'slide-down' },
        ],
      },

      // Riff indie rock
      'indie-jangle': {
        name: 'Indie Jangle',
        bpm: 125,
        steps: [
          { note: 'D4', duration: '16n', technique: 'open' },
          { note: 'A4', duration: '16n', technique: 'open' },
          { note: 'F#4', duration: '16n', technique: 'open' },
          { note: 'A4', duration: '16n', technique: 'open' },
          { note: 'E4', duration: '16n', technique: 'open' },
          { note: 'A4', duration: '16n', technique: 'open' },
          { note: 'D4', duration: '16n', technique: 'open' },
          { note: 'A4', duration: '16n', technique: 'open' },
        ],
      },

      // === VARIANTES B ===

      // Reggae skank variante B — con acorde cambiante
      'reggae-skank-b': {
        name: 'Reggae Skank B',
        bpm: 75,
        steps: [
          { note: null, duration: '8n' },
          { note: 'D3', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '16n' },
          { note: 'D3', duration: '16n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'G3', duration: '8n', technique: 'muted-strum' },
          { note: null, duration: '8n' },
          { note: 'A3', duration: '8n', technique: 'open' },
        ],
      },

      // Reggae bass variante B — más sincopado
      'reggae-bass-b': {
        name: 'Reggae Bass B',
        bpm: 75,
        steps: [
          { note: 'A1', duration: '8n', technique: 'open' },
          { note: null, duration: '8n' },
          { note: 'A2', duration: '16n', technique: 'open' },
          { note: 'G2', duration: '16n', technique: 'slide-down' },
          { note: null, duration: '8n' },
          { note: 'E1', duration: '16n', technique: 'open' },
          { note: null, duration: '16n' },
          { note: 'A1', duration: '8n', technique: 'slide-up' },
        ],
      },

      // Ska upstroke variante B — más rápido y staccato
      'ska-upstroke-b': {
        name: 'Ska Upstroke B',
        bpm: 165,
        steps: [
          { note: null, duration: '16n' },
          { note: 'C4', duration: '16n', technique: 'muted-strum' },
          { note: null, duration: '16n' },
          { note: 'C4', duration: '16n', technique: 'muted-strum' },
          { note: null, duration: '16n' },
          { note: 'F4', duration: '16n', technique: 'muted-strum' },
          { note: null, duration: '16n' },
          { note: 'F4', duration: '16n', technique: 'muted-strum' },
        ],
      },

      // Rock riff con bend
      'rock-bend-riff': {
        name: 'Rock Bend Riff',
        bpm: 120,
        steps: [
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'G2', duration: '8n', technique: 'bend' },
          { note: null, duration: '8n' },
          { note: 'E2', duration: '8n', technique: 'palm-mute' },
          { note: 'A2', duration: '16n', technique: 'slide-up' },
          { note: 'B2', duration: '16n', technique: 'open' },
          { note: 'A2', duration: '8n', technique: 'slide-down' },
        ],
      },

      // Blues call-and-response
      'blues-call': {
        name: 'Blues Call',
        bpm: 85,
        steps: [
          { note: 'E3', duration: '8t', technique: 'bend' },
          { note: 'D3', duration: '8t', technique: 'open' },
          { note: 'C3', duration: '8t', technique: 'open' },
          { note: 'A2', duration: '4n', technique: 'open' },
          { note: null, duration: '8t' },
          { note: 'B2', duration: '8t', technique: 'open' },
          { note: 'C3', duration: '8t', technique: 'open' },
        ],
      },
    };
  }

  /**
   * Establecer riff para un track
   * @param {string} trackId - ID del track (guitar, bass, etc.)
   * @param {Array} riffSteps - Array de pasos del riff
   */
  setRiff(trackId, riffSteps) {
    if (!Array.isArray(riffSteps)) return this;

    this.riffs[trackId] = riffSteps.map(step => ({
      note: step.note || null,
      duration: step.duration || '8n',
      technique: step.technique || 'open',
      velocity: step.velocity || 1,
      slap: step.slap || false,
      pop: step.pop || false,
      ...step,
    }));

    return this;
  }

  /**
   * Cargar preset de riff
   * @param {string} trackId - ID del track
   * @param {string} presetName - Nombre del preset
   */
  loadPreset(trackId, presetName) {
    // Un proyecto guardado o una acción del asistente pueden traer la clave de antes.
    const preset = this.presets[presetName] || this.presets[window.NombresDeAntes ? window.NombresDeAntes.dePresetDeRiff(presetName) : presetName];
    if (!preset) return this;

    this.setRiff(trackId, preset.steps);
    return this;
  }

  /**
   * Obtener nota del riff en un step específico
   * @param {string} trackId - ID del track
   * @param {number} step - Número de step
   * @returns {Object|null} - Datos de la nota o null
   */
  getRiffAtStep(trackId, step) {
    const riff = this.riffs[trackId];
    if (!riff || riff.length === 0) return null;

    const riffIndex = step % riff.length;
    return riff[riffIndex];
  }

  /**
   * Aplicar técnica a una nota
   * @param {Object} noteData - Datos de la nota
   * @returns {Object} - Nota procesada con parámetros de técnica
   */
  applyTechnique(noteData) {
    if (!noteData || !noteData.note) return null;

    const technique = this.techniques[noteData.technique] || this.techniques['open'];
    const processed = { ...noteData, ...technique };

    // Calcular notas adicionales para power chords
    if (technique.addFifth) {
      processed.additionalNotes = processed.additionalNotes || [];
      processed.additionalNotes.push({
        interval: 7, // Quinta justa en semitonos
        velocity: noteData.velocity * 0.9,
      });
    }

    if (technique.addOctave) {
      processed.additionalNotes = processed.additionalNotes || [];
      processed.additionalNotes.push({
        interval: 12, // Octava
        velocity: noteData.velocity * 0.7,
      });
    }

    return processed;
  }

  /**
   * Convertir nombre de nota a frecuencia MIDI
   * @param {string} noteName - Nombre de nota (ej: 'E2', 'G#3')
   * @returns {number} - Número MIDI
   */
  noteToMidi(noteName) {
    if (!noteName || typeof noteName !== 'string') return null;

    const noteMap = {
      'C': 0, 'C#': 1, 'Db': 1,
      'D': 2, 'D#': 3, 'Eb': 3,
      'E': 4,
      'F': 5, 'F#': 6, 'Gb': 6,
      'G': 7, 'G#': 8, 'Ab': 8,
      'A': 9, 'A#': 10, 'Bb': 10,
      'B': 11,
    };

    // Parsear nota (ej: "E2" -> note="E", octave=2)
    const match = noteName.match(/^([A-Ga-g][#b]?)(-?\d+)$/);
    if (!match) return null;

    const noteLetter = match[1].charAt(0).toUpperCase() + match[1].slice(1);
    const octave = parseInt(match[2], 10);

    const semitone = noteMap[noteLetter];
    if (semitone === undefined) return null;

    // MIDI note number: C-1 = 0, C0 = 12, C4 = 60
    return (octave + 1) * 12 + semitone;
  }

  /**
   * Convertir número MIDI a frecuencia en Hz
   * @param {number} midiNote - Número MIDI
   * @returns {number} - Frecuencia en Hz
   */
  midiToFrequency(midiNote) {
    if (typeof midiNote !== 'number') return 440;
    // A4 (MIDI 69) = 440 Hz
    return 440 * Math.pow(2, (midiNote - 69) / 12);
  }

  /**
   * Convertir duración a segundos
   * @param {string} durationNotation - Notación de duración ('4n', '8n', '16n', etc.)
   * @param {number} bpm - Tempo en BPM
   * @returns {number} - Duración en segundos
   */
  durationToSeconds(durationNotation, bpm = 120) {
    const beatDuration = 60 / bpm; // Duración de un beat en segundos

    const durationMap = {
      '1n': 4,      // Redonda (4 beats)
      '2n': 2,      // Blanca (2 beats)
      '4n': 1,      // Negra (1 beat)
      '8n': 0.5,    // Corchea (1/2 beat)
      '16n': 0.25,  // Semicorchea (1/4 beat)
      '32n': 0.125, // Fusa (1/8 beat)
      '4t': 2/3,    // Tresillo de negras
      '8t': 1/3,    // Tresillo de corcheas
      '16t': 1/6,   // Tresillo de semicorcheas
      '4d': 1.5,    // Negra con puntillo
      '8d': 0.75,   // Corchea con puntillo
    };

    const beats = durationMap[durationNotation] || 0.5;
    return beats * beatDuration;
  }

  /**
   * Obtener datos completos para disparar una nota
   * @param {string} trackId - ID del track
   * @param {number} step - Step actual
   * @param {number} bpm - Tempo actual
   * @returns {Object|null} - Datos para el trigger o null
   */
  getTriggerData(trackId, step, bpm) {
    const noteData = this.getRiffAtStep(trackId, step);
    if (!noteData || !noteData.note) return null;

    const processed = this.applyTechnique(noteData);
    if (!processed) return null;

    const midiNote = this.noteToMidi(processed.note);
    if (midiNote === null) return null;

    const frequency = this.midiToFrequency(midiNote);
    const duration = this.durationToSeconds(processed.duration, bpm);

    return {
      frequency,
      midiNote,
      duration,
      velocity: processed.velocity,
      filterCutoff: processed.filterCutoff,
      attack: processed.attack,
      decay: processed.decay,
      pitchBend: processed.pitchBend,
      bendTime: processed.bendTime,
      vibratoRate: processed.vibratoRate,
      vibratoDepth: processed.vibratoDepth,
      additionalNotes: processed.additionalNotes,
      technique: noteData.technique,
      slap: processed.slap,
      pop: processed.pop,
    };
  }

  /**
   * Obtener lista de presets disponibles
   * @returns {Array} - Lista de presets
   */
  getPresetList() {
    return Object.keys(this.presets).map(key => ({
      id: key,
      name: this.presets[key].name,
      bpm: this.presets[key].bpm,
      steps: this.presets[key].steps.length,
    }));
  }

  /**
   * Limpiar riff de un track
   * @param {string} trackId
   */
  clearRiff(trackId) {
    delete this.riffs[trackId];
    return this;
  }

  /**
   * Limpiar todos los riffs
   */
  clearAll() {
    this.riffs = {};
    return this;
  }

  /**
   * Obtener estado actual
   */
  getState() {
    return {
      riffs: { ...this.riffs },
      currentStep: this.currentStep,
      isPlaying: this.isPlaying,
    };
  }

  /**
   * Restaurar estado
   * @param {Object} stateData
   */
  setState(stateData) {
    if (!stateData) return this;

    if (stateData.riffs) {
      this.riffs = { ...stateData.riffs };
    }
    if (typeof stateData.currentStep === 'number') {
      this.currentStep = stateData.currentStep;
    }
    if (typeof stateData.isPlaying === 'boolean') {
      this.isPlaying = stateData.isPlaying;
    }

    return this;
  }

  /**
   * Añadir preset personalizado
   * @param {string} presetId - ID único del preset
   * @param {Object} presetData - Datos del preset
   */
  addPreset(presetId, presetData) {
    if (!presetId || !presetData || !Array.isArray(presetData.steps)) return this;

    this.presets[presetId] = {
      name: presetData.name || presetId,
      bpm: presetData.bpm || 120,
      steps: presetData.steps,
    };

    return this;
  }
}

// Exportar para uso como módulo ES6 y global
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RiffSequencer };
}
if (typeof window !== 'undefined') {
  window.RiffSequencer = RiffSequencer;
}
