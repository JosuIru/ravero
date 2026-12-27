/**
 * Chord Modes Configuration
 * Define tipos de acordes, inversiones y voicings
 */
(function() {
  'use strict';

  // ========== CHORD_MODES ==========
  // Intervalos desde la raíz (semitonos)
  const CHORD_MODES = {
    // Triadas básicas
    major: [0, 4, 7],           // Mayor
    minor: [0, 3, 7],           // Menor
    power: [0, 7],              // Power chord (quinta)
    power5: [0, 7],             // Alias explícito de power (root + 5ª) — usado por punk/rock
    octave: [0, 12],            // Doblaje de octava — modo manual del chord trigger
    sus2: [0, 2, 7],            // Suspendido 2
    sus4: [0, 5, 7],            // Suspendido 4

    // Triadas extendidas
    dim: [0, 3, 6],             // Disminuido
    aug: [0, 4, 8],             // Aumentado

    // Séptimas
    maj7: [0, 4, 7, 11],        // Mayor 7
    min7: [0, 3, 7, 10],        // Menor 7
    dom7: [0, 4, 7, 10],        // Dominante 7
    dim7: [0, 3, 6, 9],         // Disminuido 7
    hdim7: [0, 3, 6, 10],       // Semi-disminuido (m7b5)
    minMaj7: [0, 3, 7, 11],     // Menor con mayor 7

    // Add chords
    add9: [0, 4, 7, 14],        // Add 9
    add11: [0, 4, 7, 17],       // Add 11
    sus2add9: [0, 2, 7, 14],    // Sus2 con 9
    madd9: [0, 3, 7, 14],       // Menor add 9

    // Sextas
    maj6: [0, 4, 7, 9],         // Mayor 6
    min6: [0, 3, 7, 9],         // Menor 6

    // Novenas
    dom9: [0, 4, 7, 10, 14],    // Dominante 9
    maj9: [0, 4, 7, 11, 14],    // Mayor 9
    min9: [0, 3, 7, 10, 14],    // Menor 9

    // Slash chords (octava baja)
    majorSlash5: [0, 4, 7, -5], // Mayor con 5ta en bajo
    minorSlash5: [0, 3, 7, -5], // Menor con 5ta en bajo

    // Clusters/Especiales
    quartal: [0, 5, 10],        // Cuartas apiladas
    quintal: [0, 7, 14],        // Quintas apiladas
  };

  // ========== CHORD_ALIASES ==========
  // Alias comunes para nombres de acordes
  const CHORD_ALIASES = {
    M: 'major',
    m: 'minor',
    '5': 'power',
    '7': 'dom7',
    M7: 'maj7',
    m7: 'min7',
    '°': 'dim',
    'o': 'dim',
    '+': 'aug',
    '°7': 'dim7',
    'ø7': 'hdim7',
    '6': 'maj6',
    m6: 'min6',
    '9': 'dom9',
    M9: 'maj9',
    m9: 'min9',
  };

  /**
   * Obtiene los intervalos de un tipo de acorde
   * @param {string} chordType - Tipo de acorde o alias
   * @returns {Array<number>} Intervalos desde la raíz
   */
  function getChordIntervals(chordType) {
    const normalizedType = CHORD_ALIASES[chordType] || chordType || 'major';
    return CHORD_MODES[normalizedType] || CHORD_MODES.major;
  }

  /**
   * Genera las notas MIDI de un acorde con inversión opcional
   * @param {number} rootMidi - Nota MIDI de la raíz
   * @param {string} chordType - Tipo de acorde
   * @param {number} inversion - Número de inversión (0=fundamental, 1=primera, etc.)
   * @returns {Array<number>} Notas MIDI del acorde
   */
  function getChordVoicing(rootMidi, chordType, inversion = 0) {
    const intervals = getChordIntervals(chordType);
    if (!intervals || intervals.length === 0) return [rootMidi];

    // Crear copia y aplicar inversión
    const rotatedIntervals = [...intervals];

    // Rotar notas según inversión (mover las primeras notas una octava arriba)
    const effectiveInversion = inversion % rotatedIntervals.length;
    for (let i = 0; i < effectiveInversion; i++) {
      const note = rotatedIntervals.shift();
      rotatedIntervals.push(note + 12);
    }

    // Normalizar para que la primera nota sea la más baja
    const minInterval = Math.min(...rotatedIntervals);
    const normalizedIntervals = rotatedIntervals.map(i => i - minInterval);

    // Convertir a notas MIDI
    const baseMidi = rootMidi + minInterval;
    return normalizedIntervals.map(i => baseMidi + i);
  }

  /**
   * Genera voicing abierto (notas espaciadas en más de una octava)
   * @param {number} rootMidi - Nota MIDI de la raíz
   * @param {string} chordType - Tipo de acorde
   * @param {string} voicingStyle - 'close', 'open', 'drop2', 'drop3'
   * @returns {Array<number>} Notas MIDI del acorde
   */
  function getChordVoicingStyled(rootMidi, chordType, voicingStyle = 'close') {
    const intervals = getChordIntervals(chordType);
    if (!intervals || intervals.length === 0) return [rootMidi];

    const notes = intervals.map(i => rootMidi + i);

    switch (voicingStyle) {
      case 'guitar':
        // Voicing real de guitarra aprendido (GuitarSet) si está disponible;
        // si no, cae al cerrado teórico (notes). Ver guitar-voicing-sampler.js.
        if (window.GuitarVoicings && window.GuitarVoicings.isReady()) {
          const learned = window.GuitarVoicings.voiceChord(rootMidi, chordType);
          if (learned && learned.length) return learned;
        }
        return notes;

      case 'open':
        // Subir cada nota alterna una octava
        return notes.map((n, i) => i % 2 === 1 ? n + 12 : n);

      case 'drop2':
        // Drop 2: Segunda nota desde arriba baja una octava
        if (notes.length >= 3) {
          const sorted = [...notes].sort((a, b) => a - b);
          const secondHighest = sorted[sorted.length - 2];
          return notes.map(n => n === secondHighest ? n - 12 : n).sort((a, b) => a - b);
        }
        return notes;

      case 'drop3':
        // Drop 3: Tercera nota desde arriba baja una octava
        if (notes.length >= 4) {
          const sorted = [...notes].sort((a, b) => a - b);
          const thirdHighest = sorted[sorted.length - 3];
          return notes.map(n => n === thirdHighest ? n - 12 : n).sort((a, b) => a - b);
        }
        return notes;

      case 'spread':
        // Spread: espaciado amplio para pads
        return notes.map((n, i) => n + (i * 12));

      case 'close':
      default:
        return notes;
    }
  }

  /**
   * Obtiene el voicing recomendado según el contexto del instrumento
   * @param {string} trackRole - Rol del track (rhythm, lead, pad, bass)
   * @param {string} genre - Género musical
   * @returns {object} Configuración de voicing recomendada
   */
  function getVoicingForContext(trackRole, genre) {
    const roleVoicings = {
      // Guitarras rítmicas: voicing cerrado, registro bajo
      rhythm: {
        style: 'close',
        preferredChords: ['power', 'major', 'minor'],
        octaveShift: 0,
        maxNotes: 4,
      },
      // Guitarras lead: single notes o double stops
      lead: {
        style: 'close',
        preferredChords: ['power', 'major'],
        octaveShift: 1,
        maxNotes: 2,
      },
      // Pads: voicing abierto, registro medio-alto
      pad: {
        style: 'open',
        preferredChords: ['maj7', 'min7', 'add9', 'sus2'],
        octaveShift: 1,
        maxNotes: 5,
      },
      // Keys: drop 2 para jazz, close para otros
      keys: {
        style: genre === 'jazz' || genre === 'soul' ? 'drop2' : 'close',
        preferredChords: ['maj7', 'min7', 'dom7', 'dom9'],
        octaveShift: 0,
        maxNotes: 5,
      },
      // Strings: spread voicing
      strings: {
        style: 'spread',
        preferredChords: ['major', 'minor', 'maj7', 'min7'],
        octaveShift: 0,
        maxNotes: 4,
      },
      // Bass: solo raíz o raíz + quinta
      bass: {
        style: 'close',
        preferredChords: ['power'],
        octaveShift: -1,
        maxNotes: 2,
      },
    };

    return roleVoicings[trackRole] || roleVoicings.rhythm;
  }

  /**
   * Sugiere tipo de acorde según género y sección
   * @param {string} genre - Género musical
   * @param {string} section - Sección (verse, chorus, bridge, etc.)
   * @returns {Array<string>} Tipos de acordes sugeridos
   */
  function getSuggestedChordTypesTable() {
    return {
      rock: {
        verse: ['power', 'major'],
        chorus: ['major', 'power', 'sus4'],
        bridge: ['minor', 'major', 'sus2'],
      },
      punk: {
        verse: ['power', 'major'],
        chorus: ['power', 'major'],
        bridge: ['power'],
      },
      hardrock: {
        verse: ['power', 'major', 'minor'],
        chorus: ['major', 'power', 'sus4'],
        bridge: ['power', 'sus4', 'minor'],
      },
      grunge: {
        verse: ['power', 'major', 'minor'],
        chorus: ['major', 'minor', 'sus4'],
        bridge: ['minor', 'power', 'sus2'],
      },
      funkrock: {
        verse: ['dom7', 'major', 'power'],
        chorus: ['dom9', 'major', 'sus4'],
        bridge: ['dom7', 'min7', 'power'],
      },
      jazz: {
        verse: ['maj7', 'min7', 'dom7'],
        chorus: ['maj9', 'min9', 'dom9'],
        bridge: ['hdim7', 'dim7', 'dom7'],
      },
      reggae: {
        verse: ['major', 'minor', 'dom7'],
        chorus: ['major', 'minor', 'sus2'],
        bridge: ['min7', 'dom7'],
      },
      metal: {
        verse: ['power', 'dim'],
        chorus: ['power', 'minor'],
        bridge: ['dim', 'aug', 'power'],
      },
      pop: {
        verse: ['major', 'minor', 'sus2'],
        chorus: ['major', 'add9', 'sus4'],
        bridge: ['min7', 'maj7'],
      },
      blues: {
        verse: ['dom7', 'major'],
        chorus: ['dom7', 'dom9'],
        bridge: ['dim7', 'dom7'],
      },
      funk: {
        verse: ['dom7', 'min7', 'dom9'],
        chorus: ['dom9', 'min7'],
        bridge: ['dom7', 'min7'],
      },
      ska: {
        verse: ['major', 'minor', 'dom7'],
        chorus: ['major', 'dom7', 'sus4'],
        bridge: ['min7', 'major'],
      },
      latin: {
        verse: ['major', 'minor', 'dom7'],
        chorus: ['dom7', 'min7', 'add9'],
        bridge: ['dom9', 'min7'],
      },
      house: {
        verse: ['minor', 'min7'],
        chorus: ['minor', 'min7', 'sus2'],
        bridge: ['min7', 'min9'],
      },
      techno: {
        verse: ['minor', 'power'],
        chorus: ['minor', 'sus2'],
        bridge: ['power', 'minor'],
      },
      trance: {
        verse: ['minor', 'sus2', 'sus4'],
        chorus: ['minor', 'add9', 'sus2'],
        bridge: ['min7', 'sus4'],
      },
      hiphop: {
        verse: ['minor', 'min7', 'dom7'],
        chorus: ['minor', 'min7'],
        bridge: ['min7', 'dom7'],
      },
      ambient: {
        verse: ['maj7', 'add9', 'sus2'],
        chorus: ['maj9', 'add9', 'quartal'],
        bridge: ['sus2', 'sus4', 'maj7'],
      },
      classical: {
        verse: ['major', 'minor', 'dim'],
        chorus: ['major', 'minor', 'aug'],
        bridge: ['dim7', 'dom7', 'minor'],
      },
    };
  }

  /**
   * Sugiere tipo de acorde según género y sección.
   * @param {string} genre - Género musical
   * @param {string} section - Sección (verse, chorus, bridge, etc.)
   * @returns {Array<string>} Tipos de acordes sugeridos
   */
  function getSuggestedChordTypes(genre, section) {
    const genreChordPreferences = getSuggestedChordTypesTable();
    const genrePrefs = genreChordPreferences[String(genre || '').toLowerCase()] || genreChordPreferences.pop;
    return genrePrefs[section] || genrePrefs.verse || ['major', 'minor'];
  }

  /**
   * ¿Este género tiene paleta PROPIA declarada aquí? (2026-09-09)
   * Hace falta porque getSuggestedChordTypes cae a la de pop para cualquier género
   * desconocido: sin esta comprobación, enchufar la paleta le pondría los acordes del pop
   * a los ~50 géneros que no figuran en la tabla, que es exactamente el fallback silencioso
   * que este repo lleva años pagando. Quien no está, no recibe nada.
   */
  function tienePaletaDeAcordesPropia(genre, section) {
    const clave = String(genre || '').toLowerCase();
    const prefs = getSuggestedChordTypesTable()[clave];
    if (!prefs) return false;
    return Boolean(prefs[section] || prefs.verse);
  }

  // Exports
  window.CHORD_MODES = CHORD_MODES;
  window.CHORD_ALIASES = CHORD_ALIASES;
  window.getChordIntervals = getChordIntervals;
  window.getChordVoicing = getChordVoicing;
  window.getChordVoicingStyled = getChordVoicingStyled;
  window.getVoicingForContext = getVoicingForContext;
  window.getSuggestedChordTypes = getSuggestedChordTypes;
  window.tienePaletaDeAcordesPropia = tienePaletaDeAcordesPropia;

  console.log('[ChordModes] Módulo cargado (' + Object.keys(CHORD_MODES).length + ' tipos de acordes)');
})();
