/**
 * Music Theory - Consolidated module
 * Contains: scales, chords, progressions, modulations, frequencies
 */
(function() {
  'use strict';

  // ============================================
  // DIATONIC SCALES
  // ============================================
  const DIATONIC_SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    melodicMinor: [0, 2, 3, 5, 7, 9, 11],
    pentatonicMajor: [0, 2, 4, 7, 9],
    pentatonicMinor: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    wholeTone: [0, 2, 4, 6, 8, 10],
    chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  };

  // ============================================
  // CHORD SUGGESTIONS
  // ============================================
  const CHORD_SUGGESTIONS = {
    // I puede ir a cualquier lugar
    0: { next: [3, 4, 5, 1], weights: [0.3, 0.3, 0.25, 0.15] },
    // ii suele ir a V o vii
    1: { next: [4, 6, 0], weights: [0.5, 0.3, 0.2] },
    // iii suele ir a vi o IV
    2: { next: [5, 3, 0], weights: [0.4, 0.35, 0.25] },
    // IV suele ir a V o I
    3: { next: [4, 0, 1], weights: [0.45, 0.35, 0.2] },
    // V casi siempre resuelve a I
    4: { next: [0, 5, 3], weights: [0.6, 0.25, 0.15] },
    // vi suele ir a IV, ii o V
    5: { next: [3, 1, 4, 2], weights: [0.35, 0.25, 0.25, 0.15] },
    // vii° resuelve a I
    6: { next: [0, 5], weights: [0.7, 0.3] }
  };

  // ============================================
  // GENRE CHORD PROGRESSIONS
  // ============================================
  const GENRE_CHORD_PROGRESSIONS = {
    // Pop/Rock: I-V-vi-IV (C-G-Am-F) - la progresion mas comun
    pop: [0, 4, 5, 3],
    rock: [0, 4, 5, 3],
    hardrock: [0, 3, 4, 3],   // I-IV-V-IV: el vaivén de riff clásico
    // FUNK: el vamp i-bVII de su pool (`modal`). Sin fila tomaba la de funkrock, porque el nombre se casaba por
    // subcadena; los géneros ya solo se casan enteros.
    funk: [0, 6, 0, 6],
    funkrock: [0, 3, 0, 4],   // vamp I-IV con salida al V (groove por encima de armonía)
    grunge: [5, 3, 0, 4],     // vi-IV-I-V: el giro oscuro que sube al estribillo
    // ACUSTICO: I-vi-IV-V, el círculo del cancionero de autor (do-lam-fa-sol). Se separa
    // a propósito del I-V-vi-IV de pop/rock: en la guitarra es el giro que se toca solo,
    // porque los cuatro acordes caen en primera posición con cuerdas al aire.
    acustico: [0, 5, 3, 4],
    // House/EDM: i-VI-III-VII o vi-IV-I-V
    house: [5, 3, 0, 4],
    trance: [5, 3, 0, 4],
    techno: [5, 5, 3, 3], // Mas minimalista
    // Hip-hop/Trap: vi-IV-I-V o i-iv-VII-III
    trap: [5, 3, 0, 4],
    hiphop: [5, 3, 0, 4],
    // Jazz: ii-V-I-vi
    jazz: [1, 4, 0, 5],
    // Reggae: I-IV-I-V (reggaeOne, el skank clásico). Era [0,3,4,3] — IDÉNTICA a la de
    // ska, así que las dos familias compartían suelo armónico y se confundían de oído
    // (2026-09-01). Alineada con reggaeOne del HarmonyEngine; las caras declaran además
    // su propia `progression`, esto es el suelo, no la última palabra.
    reggae: [0, 3, 0, 4],
    // Raggamuffin: i-bVII-i-iv en grados de la relativa mayor (vi-V-vi-ii) = el vamp
    // menor del riddim digital. Sin fila caía al genérico y sonaba a pop.
    raggamuffin: [5, 4, 5, 1],
    // SYNTHWAVE (2026-08-28): i-VI-III-VII, el bucle épico-melancólico de los 80 (Am-F-C-G
    // en la menor). Sin fila caía al genérico y componía sobre los mismos acordes que pop
    // y house, que es lo que hacía sonar igual a todas sus canciones por muy distinto que
    // fuera el tempo. El VII sin sensible es lo que le da el aire modal de neón en vez de
    // la resolución clásica; sus caras declaran además su propia `progression`, así que
    // esto es el suelo, no la última palabra.
    synthwave: [5, 3, 0, 4],
    // Dark/Ambient: vi-iv-I-V (menor)
    dark: [5, 1, 0, 4],
    ambient: [5, 3, 0, 5],
    lofi: [1, 4, 0, 5],
    // Generos adicionales
    psytrance: [5, 5, 3, 5],       // Hipnotico, menor constante con tension
    breakbeat: [5, 3, 0, 4],       // Groovy, progresion house
    minimal: [5, 5, 5, 3],         // Muy estatico, cambio minimo
    // VAMP DE DOS ACORDES (2026-08-30): era [5,3,0,5] — tres grados de cuatro iguales a
    // los del house [5,3,0,4], y con el mismo giro vi-IV-I. Su propia ficha ya declaraba
    // el idioma real (AUTO_COMPOSER_GENRE_CHORDS.techhouse: "i-bVII-i-bVII", style
    // "minimal"): el tech house no recorre un círculo, se queda meciéndose entre dos
    // acordes para que mande el groove. En grados de la mayor, vi-V-vi-V ES el i-bVII de
    // la relativa menor.
    techhouse: [5, 4, 5, 4],       // vamp i-bVII: dos acordes, manda el groove
    deephouse: [1, 4, 5, 3],       // Soulful, jazz influence
    acid: [5, 5, 3, 5],            // Repetitivo, menor
    // Un solo acorde: LA TÓNICA. El [5,5,5,5] que había se apoyaba toda la canción en la sexta (Lab sobre Do).
    gabber: [0, 0, 0, 0],
    hardcore: [0, 0, 0, 0],
    industrial: [5, 1, 5, 3],      // Oscuro, disonante
    hardtechno: [5, 5, 3, 5],      // Menor, driving
    drumandbass: [5, 3, 0, 4],     // Progresion liquida
    dubstep: [5, 3, 5, 3],         // Wobbly bass feel
    metal: [5, 3, 5, 5],           // Power chords menores
    punk: [0, 3, 4, 0],            // Rapido, simple I-IV-V
    ska: [0, 3, 4, 3],             // Alegre, offbeat
    latin: [0, 4, 5, 3],           // I-V-vi-IV
    // REGGAETON: i-VI-III-VII, la misma que publica phrase-plan (GENRE_PROGRESSIONS.reggaeton). Sin fila tomaba la
    // de reggae por subcadena: un I-IV-I-V mayor que no es el suyo.
    reggaeton: [0, 5, 2, 6],
    // FUSION (banda electro-funk): i-iv-i-bVII — LA MISMA progresión que publica
    // phrase-plan (GENRE_PROGRESSIONS.fusion: grados 0,3,6), que es la autoridad
    // efectiva. La fila nació como ii-IV-I-V y el detector cazó el desacuerdo el
    // mismo día (bajo-fuera-de-tono ALTA: bajo A# contra E, tritono sostenido el 50%
    // de compases): dos tablas de armonía para un género = dos armonías a la vez.
    fusion: [0, 3, 0, 6],
    // NEWAGE: I-vi-IV-I — LA MISMA progresión que publica phrase-plan
    // (GENRE_PROGRESSIONS.newage verse: 0,5,3,0). Nació como I-V-IV-I y se alineó el
    // mismo día que la de fusion: una sola verdad armónica por género.
    newage: [0, 5, 3, 0],
    // Default: I-vi-IV-V
    default: [0, 5, 3, 4]
  };

  // ============================================
  // MODULATION RELATIONSHIPS
  // ============================================
  const MODULATION_RELATIONSHIPS = {
    // Modulaciones hacia arriba (mas brillantes)
    upFifth: 7,           // Dominante (ej: C -> G)
    upFourth: 5,          // Subdominante (ej: C -> F)
    upMajorSecond: 2,     // Tono arriba (ej: C -> D)
    upMinorThird: 3,      // Relativo menor/mayor (ej: C -> Eb)
    upMajorThird: 4,      // Mediante (ej: C -> E)

    // Modulaciones hacia abajo (mas oscuras)
    downFifth: -7,        // (ej: C -> F)
    downMinorSecond: -1,  // Semitono abajo (ej: C -> B)
    downMajorSecond: -2,  // Tono abajo (ej: C -> Bb)
    downMinorThird: -3,   // (ej: C -> A)

    // Modulaciones dramaticas
    tritone: 6,           // Muy dramatico (ej: C -> F#)
    parallelMinor: 0,     // Cambio de modo (C mayor -> C menor)
  };

  // ============================================
  // FREQUENCY CONFLICTS
  // ============================================
  const FREQUENCY_CONFLICTS = {
    'kick_bass': {
      description: 'Kick y Bass compiten en sub-bajos',
      solution: 'sidechain',
      eqCut: { target: 'bass', frequency: 60, gain: -3, q: 2 },
    },
    'snare_clap': {
      description: 'Snare y Clap compiten en medios',
      solution: 'timing',
      eqCut: { target: 'clap', frequency: 200, gain: -2, q: 1.5 },
    },
    'hihat_synth': {
      description: 'Hi-hat y Synth compiten en altos',
      solution: 'eq',
      eqCut: { target: 'synth', frequency: 8000, gain: -2, q: 1 },
    },
  };

  // ============================================
  // CADENCE STYLE PRESETS
  // ============================================
  const CADENCE_STYLE_PRESETS = {
    house: {
      bassSteps: [0, 4, 8, 12],
      melodicSteps: [0, 2, 4, 7, 8, 10, 12, 14],
      bassOffsets: [0, 0, 7, 5],
      melodicOffsets: [0, 4, 7, 11],
    },
    techno: {
      bassSteps: [0, 4, 8, 12],
      melodicSteps: [0, 2, 5, 7, 8, 10, 12, 14],
      bassOffsets: [0, 0, 7, 10],
      melodicOffsets: [0, 3, 7, 10],
    },
    trance: {
      bassSteps: [0, 4, 8, 12],
      melodicSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      bassOffsets: [0, 7, 10, 12],
      melodicOffsets: [0, 7, 10, 14],
    },
    trap: {
      bassSteps: [0, 3, 6, 8, 10, 12, 15],
      melodicSteps: [0, 3, 7, 11, 12, 15],
      bassOffsets: [0, -5, 7, 10],
      melodicOffsets: [0, 3, 7, 10],
    },
    ambient: {
      bassSteps: [0, 8],
      melodicSteps: [0, 4, 8, 12],
      bassOffsets: [0, 5, 7, 10],
      melodicOffsets: [0, 5, 9, 12],
    },
    default: {
      bassSteps: [0, 4, 8, 12],
      melodicSteps: [0, 2, 4, 7, 8, 10, 12, 15],
      bassOffsets: [0, 0, 7, 5],
      melodicOffsets: [0, 3, 7, 10],
    },
  };

  // ============================================
  // PIANO LAYOUT
  // ============================================
  const PIANO_LAYOUT = [
    { note: "C", type: "white", semitone: 0 },
    { note: "C#", type: "black", semitone: 1 },
    { note: "D", type: "white", semitone: 2 },
    { note: "D#", type: "black", semitone: 3 },
    { note: "E", type: "white", semitone: 4 },
    { note: "F", type: "white", semitone: 5 },
    { note: "F#", type: "black", semitone: 6 },
    { note: "G", type: "white", semitone: 7 },
    { note: "G#", type: "black", semitone: 8 },
    { note: "A", type: "white", semitone: 9 },
    { note: "A#", type: "black", semitone: 10 },
    { note: "B", type: "white", semitone: 11 },
    { note: "C", type: "white", semitone: 12 },
    { note: "C#", type: "black", semitone: 13 },
    { note: "D", type: "white", semitone: 14 },
    { note: "D#", type: "black", semitone: 15 },
    { note: "E", type: "white", semitone: 16 },
    { note: "F", type: "white", semitone: 17 },
    { note: "F#", type: "black", semitone: 18 },
    { note: "G", type: "white", semitone: 19 },
    { note: "G#", type: "black", semitone: 20 },
    { note: "A", type: "white", semitone: 21 },
    { note: "A#", type: "black", semitone: 22 },
    { note: "B", type: "white", semitone: 23 },
    { note: "C", type: "white", semitone: 24 },
  ];

  // ============================================
  // EXPORTS
  // ============================================
  window.DIATONIC_SCALES = DIATONIC_SCALES;
  window.CHORD_SUGGESTIONS = CHORD_SUGGESTIONS;
  window.GENRE_CHORD_PROGRESSIONS = GENRE_CHORD_PROGRESSIONS;
  window.MODULATION_RELATIONSHIPS = MODULATION_RELATIONSHIPS;
  window.FREQUENCY_CONFLICTS = FREQUENCY_CONFLICTS;
  window.CADENCE_STYLE_PRESETS = CADENCE_STYLE_PRESETS;
  window.PIANO_LAYOUT = PIANO_LAYOUT;

  console.log('[MusicTheory] Modulo consolidado cargado');
})();
