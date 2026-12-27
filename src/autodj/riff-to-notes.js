/**
 * RIFF → NOTES (fuente compartida) — UNIFICACIÓN DE PIPELINES.
 *
 * Extraído de syncMelodicClipsWithClipNotes (sync-melodic-clips.js) para que el
 * ÚNICO escritor de clips (refreshAutoDjManagedClipMidi) pueda construir notas a
 * partir de los riffs de banda (bandGuitarRiff/bandBassRiff/bandLeadMelody) con el
 * MISMO scale-fit + voice-leading + power chords que el pipeline legacy, sin
 * duplicar la lógica a mano. Ver memoria two-composition-pipelines-unification.
 *
 * window.buildRiffNotes(riff, chordRoot, defaultOctaveShift, options) → [{pitch,startStep,durationSteps,velocity}]
 */
(function() {
  'use strict';

  const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

  // Escala con la que se cuantizan los offsets del riff de guitarra/bajo.
  // FUENTE ÚNICA: la escala VIVA del composer (state.autoComposerScale) — la misma
  // que toca el lead y la que mueve el reroll por canción. Antes esto usaba una
  // tabla GENRE_SIGNATURE_SCALE fija que NO seguía al reroll, así que el lead
  // cambiaba de modo cada canción mientras la guitarra/riff se quedaba clavada en
  // su escala fija → choque de 3ª/5ª recurrente. La tabla por género queda solo
  // como fallback para antes de que se fije la escala viva.
  function getGenreScaleIntervals() {
    const state = window.state || {};
    const SCALE_MAP = window.AUTO_COMPOSER_SCALE_MAP || {
      major: [0, 2, 4, 5, 7, 9, 11],
      minor: [0, 2, 3, 5, 7, 8, 10],
      phrygian: [0, 1, 3, 5, 7, 8, 10],
      dorian: [0, 2, 3, 5, 7, 9, 10],
      mixolydian: [0, 2, 4, 5, 7, 9, 10],
      minorPentatonic: [0, 3, 5, 7, 10],
      blues: [0, 3, 5, 6, 7, 10],
      harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
      // Estos tres faltaban: si el config global aún no había cargado, la tabla
      // por género pedía 'hungarian'/'arabic'/'celtic', no los encontraba aquí y
      // balcánica y árabe se cuantizaban a MENOR NATURAL — que no se oye como otro
      // modo, se oye como desafinado (pierden la 2ª aumentada y el b2).
      hungarian: [0, 2, 3, 6, 7, 8, 11],
      arabic: [0, 1, 4, 5, 7, 8, 11],
      celtic: [0, 2, 3, 5, 7, 9, 10],
    };
    // Por clave canónica, no por coincidencia exacta: un nombre guardado con otra
    // caja tiraba el riff a la tabla por género (o a menor natural) mientras la
    // melodía seguía en su modo — el "cada instrumento desafinando por su cuenta".
    const liveScaleName = (typeof resolverClaveDeEscala === 'function')
      ? resolverClaveDeEscala(state.autoComposerScale)
      : state.autoComposerScale;
    if (liveScaleName && SCALE_MAP[liveScaleName]) {
      return SCALE_MAP[liveScaleName];
    }
    const GENRE_SIGNATURE_SCALE = {
      rock: 'minor',
      hardrock: 'mixolydian',
      pop: 'major',
      punk: 'minor',
      metal: 'phrygian',
      reggae: 'major',
      raggamuffin: 'minor',   // riddim dancehall: i-bVII modal menor, no el mayor roots
      ska: 'major',
      blues: 'blues',
      funkrock: 'dorian',
      grunge: 'minor',
      flamenco: 'phrygian',   // modo frigio = el color andaluz (la escala del flamenco)
    // MISMO DESAJUSTE QUE BALKAN, SEIS GÉNEROS MÁS (auditoría 08-03). r364 alineó la
    // melodía y la armonía de la balcánica y arregló esta tabla para ella, pero symbolic
    // -composer tiene SEIS entradas más que aquí no estaban, así que los riffs seguían
    // entrando en otra escala que la melodía:
    //   goa/psytrance/psy/darkpsy/acid → frigio en la melodía, menor en los riffs (b2 vs 2ª)
    //   funk                           → dorio en la melodía, menor en los riffs (6ª M vs 6ª m)
    // Un semitono de diferencia en un grado que suena a la vez es exactamente lo que el
    // comentario de abajo describe: no se oye como "otro modo", se oye como DESAFINADO.
    // Y cinco de los seis son electrónicos de repertorio ravero.
    goa: 'phrygian', psytrance: 'phrygian', psy: 'phrygian',
    acid: 'phrygian', funk: 'dorian',   // (darkpsy retirado 2026-09-02: no es género)
    // Sin entrada aquí se cae al fallback 'minor' de abajo — menor natural, sin 2ª aumentada
    // ni 7ª mayor: justo lo que le quita el carácter a estas músicas. balkan/gypsyswing lo
    // sufrían (07-26). La escala de la RECETA manda sobre esto; esto es la red por debajo.
    // balkan/balkanbeats: 'phrygian' → 'hungarian' (2026-07-29). r364 alineó la melodía
    // (symbolic-composer) con la armonía porque frigia y húngara difieren en TRES grados y
    // en todos por un SEMITONO —2ª, 4ª y 7ª—, que no se oye como "otro modo" sino como
    // DESAFINADO. Pero solo se arregló aquella tabla: esta se quedó en frigia, así que los
    // riffs seguían entrando en la escala contraria a la melodía.
    // Medido en una traza real del usuario ("cada instrumento va por su cuenta desafinando"):
    // lead y bajo en C, acordeón y cuerdas en C#, flauta en A — entre todos, 11 de las 12
    // notas cromáticas sonando a la vez.
    gypsyswing: 'harmonicMinor', balkan: 'hungarian', balkanbeats: 'hungarian',
    celtic: 'mixolydian', arabic: 'arabic', indian: 'arabic',
    // RED POR DEBAJO COMPLETA (2026-09-02, dictamen: "escala 40" en todo el groove, el jazz
    // y la mitad de la electrónica): sin fila, el fallback era 'minor' para TODOS —soul,
    // salsa, bossa, house y edm en menor natural mientras su armonía (macro-harmony-plan)
    // iba en mayor o dórico: el mismo semitono de desajuste que ya mordió en balkan y funk.
    // Cada fila copia la PRIMERA escala de genreScales del plan armónico, que es la
    // autoridad; la receta sigue mandando por encima de esto.
    soul: 'dorian', salsa: 'major', latin: 'major', bossanova: 'major', jazz: 'dorian', disco: 'major',
    synthwave: 'minor', techno: 'minor', hardtechno: 'phrygian', house: 'major', trance: 'minor',
    drumandbass: 'minor', lofi: 'minor', ambient: 'dorian', afrobeats: 'major', reggaeton: 'minor',
    hiphop: 'minor', drill: 'phrygian', trap: 'minor', chillout: 'dorian', deephouse: 'major',
    techhouse: 'dorian', edm: 'major', hardcore: 'minor', minimal: 'dorian', jungle: 'minor',
    breakbeat: 'dorian', dubstep: 'minor', gabber: 'phrygian', industrial: 'phrygian', dark: 'phrygian',
    classical: 'major', orchestral: 'major', cinematic: 'minor', newage: 'major', world: 'dorian',
    nativeamerican: 'minorPentatonic', medieval: 'dorian', asiandub: 'dorian', fusion: 'dorian',
    acustico: 'major', palimpsesto: 'dorian',
    };
    const genre = String(state.autoComposerGenre || '').toLowerCase();
    const scaleName = GENRE_SIGNATURE_SCALE[genre] || 'minor';
    return SCALE_MAP[scaleName] || SCALE_MAP.minor;
  }

  // A LA MÁS CERCANA DE VERDAD (2026-10-18, espiado en house: el gancho del banco 7-9-7 salía 7-12-7, a cuartas).
  // getAutoComposerScaleIntervals devuelve la escala EXTENDIDA (0,3,5,7,10,12,15…24) y con grados de más de una
  // octava el `%` de JavaScript da negativo: (pc − 24 + 12) % 12 = pc − 12 < 0, esa «distancia» gana a todas y la
  // nota fuera de escala no iba a la vecina sino a la TÓNICA de arriba (Fa# → La en La menor pentatónica, a 3 st en
  // vez de a 1). Los grados se reducen a la octava antes de medir. Knob: window.CUANTIZA_A_LA_MAS_CERCANA = false.
  function gradosEnLaOctava(scaleIntervals) {
    if (window.CUANTIZA_A_LA_MAS_CERCANA === false) return scaleIntervals;
    return scaleIntervals.map((grado) => ((Math.round(Number(grado)) % 12) + 12) % 12);
  }

  function quantizeToScale(pitch, tonic, scaleIntervalsDados) {
    if (!Array.isArray(scaleIntervalsDados) || scaleIntervalsDados.length === 0) return pitch;
    const scaleIntervals = gradosEnLaOctava(scaleIntervalsDados);
    const pc = ((pitch - tonic) % 12 + 12) % 12;
    if (scaleIntervals.includes(pc)) return pitch;
    let bestPc = scaleIntervals[0];
    let bestDist = 12;
    for (const deg of scaleIntervals) {
      const diffUp = (deg - pc + 12) % 12;
      const diffDown = (pc - deg + 12) % 12;
      const d = Math.min(diffUp, diffDown);
      if (d < bestDist) { bestDist = d; bestPc = deg; }
    }
    const diffUp = (bestPc - pc + 12) % 12;
    const diffDown = (pc - bestPc + 12) % 12;
    return diffUp <= diffDown ? pitch + diffUp : pitch - diffDown;
  }

  // POR OCTAVAS, NO A TOPE (2026-12-17, juez: punk post-punk 2, bajo DESAFINADO). Desde la segunda nota del compás la altura se
  // recortaba a 36: en Mi, cada raíz repetida (28), y todo lo que quedaba por debajo, sonaba Do —140 de 338 notas, 45 % fuera de
  // la escala—. Plegar conserva la nota; y el suelo es el Mi grave del bajo de cuatro cuerdas, no Do2, para que repetir la
  // raíz no salte de octava en cada compás.
  const SUELO_DEL_BAJO = 28;
  function plegarPorOctavas(pitch, suelo, techo) {
    let plegada = pitch;
    while (plegada < suelo) plegada += 12;
    while (plegada > techo) plegada -= 12;
    return plegada;
  }

  function buildRiffNotes(riff, chordRoot, defaultOctaveShift, options = {}) {
    if (!Array.isArray(riff)) return null;
    const state = window.state || {};
    const createMidiNote = window.createMidiNote;
    const safeRoot = Number.isFinite(chordRoot)
      ? chordRoot
      : (Number.isFinite(Number(state.autoComposerPhraseRoot)) ? Number(state.autoComposerPhraseRoot) : 48);
    const notes = [];
    let prevPitch = null;
    const applyVoiceLeading = options.voiceLeading !== false;
    const applyScaleFit = options.scaleFit !== false;
    const maxJump = Number(options.maxJump) || 7;
    const baseDurationSteps = Math.max(1, Math.round(Number(options.durationSteps) || 1));
    const extendSparseNotes = options.extendSparseNotes !== false;
    const powerChord = options.powerChord === true;
    const accentDownbeats = options.accentDownbeats === true;
    const accentOffbeats = options.accentOffbeats === true;
    const fifthVelocityMul = Number(options.fifthVelocityMul) || 0.82;
    const powerChordStrongBeatsOnly = options.powerChordStrongBeatsOnly !== false;
    const maxActiveStepsForPowerChord = Math.max(1, Number(options.maxActiveStepsForPowerChord) || 6);
    const scaleIntervals = applyScaleFit ? getGenreScaleIntervals() : null;
    const scaleTonic = Number(state.autoComposerPhraseRoot) || 48;
    const activeSteps = riff.reduce((count, entry) => count + (entry ? 1 : 0), 0);
    const sparseRiff = activeSteps > 0 && activeSteps <= Math.max(4, Math.floor(riff.length * 0.28));
    const allowPowerChord = powerChord && activeSteps <= maxActiveStepsForPowerChord;
    for (let step = 0; step < riff.length; step++) {
      const n = riff[step];
      if (!n) continue;
      const offset = typeof n === "object" ? (Number(n.offset) || 0) : Number(n) || 0;
      const octaveShift = typeof n === "object" && Number.isFinite(n.octaveShift) ? n.octaveShift : defaultOctaveShift;
      let velocity = typeof n === "object" ? (Number(n.velocity) || 0.85) : 0.85;
      let pitch = clamp(safeRoot + offset + octaveShift, 24, 96);
      if (applyScaleFit && scaleIntervals) {
        pitch = quantizeToScale(pitch, scaleTonic, scaleIntervals);
      }
      if (applyVoiceLeading && prevPitch !== null) {
        while (pitch - prevPitch > maxJump) pitch -= 12;
        while (pitch - prevPitch < -maxJump) pitch += 12;
        pitch = plegarPorOctavas(pitch, SUELO_DEL_BAJO, 84);
      }
      prevPitch = pitch;
      let durationSteps = baseDurationSteps;
      if (typeof n === "object" && Number.isFinite(n.durationSteps)) {
        durationSteps = Math.max(durationSteps, Math.round(Number(n.durationSteps) || 1));
      }
      if (extendSparseNotes && sparseRiff) {
        durationSteps = Math.max(durationSteps, 2);
      }
      if (accentDownbeats && step % 4 === 0) velocity *= 1.12;
      if (accentOffbeats && step % 2 === 1) velocity *= 1.06;
      const velInt = Math.max(40, Math.min(120, Math.round(velocity * 100)));
      const createNote = (notePitch, noteVelocity) => (
        typeof createMidiNote === "function"
          ? createMidiNote(notePitch, step, durationSteps, noteVelocity)
          : { pitch: notePitch, startStep: step, durationSteps, velocity: noteVelocity }
      );
      notes.push(createNote(pitch, velInt));
      if (allowPowerChord && (!powerChordStrongBeatsOnly || step % 4 === 0)) {
        const fifthPitch = clamp(pitch + 7, 24, 96);
        const fifthVelocity = Math.max(36, Math.min(116, Math.round(velInt * fifthVelocityMul)));
        notes.push(createNote(fifthPitch, fifthVelocity));
      }
    }
    return notes;
  }

  window.buildRiffNotes = buildRiffNotes;
  window.quantizeToGenreScale = quantizeToScale;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[RiffToNotes] Modulo compartido cargado');
})();
