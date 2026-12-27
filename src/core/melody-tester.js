/**
 * ============================================================================
 * MELODY TESTER - Prueba de melodías por género
 * ============================================================================
 * Permite probar cómo suenan las melodías de diferentes géneros.
 * Usa los perfiles de AUTO_COMPOSER_MELODY_PROFILES y AUTO_COMPOSER_GENRE_PROFILES.
 * ============================================================================
 */

(function() {
  'use strict';

  // Escalas musicales (intervalos desde la raíz)
  const TESTER_SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    melodicMinor: [0, 2, 3, 5, 7, 9, 11],
    pentatonic: [0, 2, 4, 7, 9],
    minorPentatonic: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    arabic: [0, 1, 4, 5, 7, 8, 11],
    japanese: [0, 1, 5, 7, 8],
    hungarian: [0, 2, 3, 6, 7, 8, 11],
    wholetone: [0, 2, 4, 6, 8, 10]
  };

  // Patrones rítmicos por familia de género
  const RHYTHM_PATTERNS = {
    trance: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0],      // Uplifting, fluido
    techno: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],      // Minimalista, repetitivo
    house: [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],       // Groove suave
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],        // Espaciado, pesado
    chill: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],       // Muy espaciado
    rock: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0]         // Riffs
  };

  // Mapeo de géneros a familia de ritmo
  const GENRE_RHYTHM_MAP = {
    trance: 'trance', goa: 'trance', psytrance: 'trance',
    techno: 'techno', hardtechno: 'techno', industrial: 'techno',
    house: 'house', deephouse: 'house', techhouse: 'house',
    drumandbass: 'bass', dubstep: 'bass', trap: 'bass',
    lofi: 'chill', ambient: 'chill', chillout: 'chill',
    rock: 'rock', punk: 'rock', metal: 'rock', reggae: 'rock', ska: 'rock',
    hardrock: 'rock', funkrock: 'rock', grunge: 'rock',
    dark: 'techno', mixed: 'house'
  };

  /**
   * Genera una melodía basada en el perfil del género
   */
  function generateMelody(genre, bars = 2) {
    const melodyProfile = window.AUTO_COMPOSER_MELODY_PROFILES?.[genre] ||
                          window.AUTO_COMPOSER_MELODY_PROFILES?.mixed;
    const genreProfile = window.AUTO_COMPOSER_GENRE_PROFILES?.[genre] ||
                         window.AUTO_COMPOSER_GENRE_PROFILES?.mixed;

    if (!melodyProfile || !genreProfile) {
      console.error('[MelodyTester] Perfiles no encontrados para:', genre);
      return [];
    }

    // Obtener escala del género
    const scaleName = melodyProfile.preferredScales?.[0] || 'minor';
    const scale = TESTER_SCALES[scaleName] || TESTER_SCALES.minor;

    // Obtener patrón rítmico
    const rhythmFamily = GENRE_RHYTHM_MAP[genre] || 'house';
    const rhythmPattern = RHYTHM_PATTERNS[rhythmFamily];

    // Obtener octava base del género
    const octaves = genreProfile.octaves || [4];
    const baseOctave = octaves[Math.floor(octaves.length / 2)];
    const baseMidi = 12 * (baseOctave + 1); // Convertir octava a MIDI (C4 = 60)

    // Parámetros de melodía
    const { melodyDensity = 0.5, leapSize = 4, repeatChance = 0.3, restChance = 0.25, octaveJump = 0.05 } = melodyProfile;

    const notes = [];
    const stepsPerBar = 16;
    const totalSteps = bars * stepsPerBar;
    let lastScaleIndex = Math.floor(scale.length / 2); // Empezar en el medio de la escala
    let currentOctaveOffset = 0;

    for (let step = 0; step < totalSteps; step++) {
      const patternIdx = step % rhythmPattern.length;
      const shouldPlay = rhythmPattern[patternIdx] === 1 && Math.random() < melodyDensity;

      if (!shouldPlay || Math.random() < restChance) {
        continue; // Silencio
      }

      // Decidir si repetir nota anterior
      if (Math.random() < repeatChance && notes.length > 0) {
        notes.push({ ...notes[notes.length - 1], step });
        continue;
      }

      // Calcular siguiente nota
      let scaleIndex = lastScaleIndex;

      // Movimiento melódico
      const movement = Math.floor(Math.random() * (leapSize * 2 + 1)) - leapSize;
      scaleIndex = Math.max(0, Math.min(scale.length - 1, scaleIndex + movement));

      // Salto de octava ocasional
      if (Math.random() < octaveJump) {
        currentOctaveOffset = Math.random() < 0.5 ? -12 : 12;
      } else {
        currentOctaveOffset = 0;
      }

      const midiNote = baseMidi + scale[scaleIndex] + currentOctaveOffset;
      const velocity = 0.6 + Math.random() * 0.3; // 0.6 - 0.9

      notes.push({
        step,
        midi: Math.max(24, Math.min(96, midiNote)), // Limitar rango MIDI
        velocity,
        duration: 0.3 + Math.random() * 0.3 // 0.3 - 0.6
      });

      lastScaleIndex = scaleIndex;
    }

    return notes;
  }

  /**
   * Reproduce una melodía generada
   */
  function playMelody(notes, bpm = 120) {
    const audioCtx = window.audioCtx;
    if (!audioCtx || audioCtx.state !== 'running') {
      console.error('[MelodyTester] AudioContext no está corriendo. Haz click en Play primero.');
      return;
    }

    const triggerFn = window.triggerInstrumentOneShotAt;
    if (typeof triggerFn !== 'function') {
      console.error('[MelodyTester] Función triggerInstrumentOneShotAt no encontrada.');
      return;
    }

    const stepDuration = 60 / bpm / 4; // Duración de 1/16
    const now = audioCtx.currentTime;

    notes.forEach(note => {
      const time = now + (note.step * stepDuration);
      triggerFn(note.midi, time, note.duration, note.velocity, { stable: true });
    });

    console.log(`[MelodyTester] Reproduciendo ${notes.length} notas @ ${bpm} BPM`);
  }

  /**
   * Prueba un género específico
   */
  function testGenre(genre, options = {}) {
    const { bars = 2, bpm, autoPlay = true } = options;

    const genreProfile = window.AUTO_COMPOSER_GENRE_PROFILES?.[genre];
    const melodyProfile = window.AUTO_COMPOSER_MELODY_PROFILES?.[genre];

    if (!genreProfile || !melodyProfile) {
      console.error(`[MelodyTester] Género "${genre}" no encontrado.`);
      console.log('Géneros disponibles:', Object.keys(window.AUTO_COMPOSER_GENRE_PROFILES || {}).join(', '));
      return null;
    }

    // Usar BPM del género si no se especifica
    const useBpm = bpm || Math.round((genreProfile.bpmMin + genreProfile.bpmMax) / 2);

    console.log(`\n🎵 Testing: ${genre.toUpperCase()}`);
    console.log(`   Escala: ${melodyProfile.preferredScales?.[0] || 'minor'}`);
    console.log(`   Octavas: ${genreProfile.octaves?.join(', ')}`);
    console.log(`   BPM: ${useBpm}`);
    console.log(`   Densidad: ${(melodyProfile.melodyDensity * 100).toFixed(0)}%`);
    console.log(`   Preset sugerido: ${genreProfile.presets?.[0] || 'lead'}`);

    const melody = generateMelody(genre, bars);
    console.log(`   Notas generadas: ${melody.length}`);

    if (autoPlay && melody.length > 0) {
      playMelody(melody, useBpm);
    }

    return melody;
  }

  /**
   * Demo: prueba varios géneros en secuencia
   */
  async function demoAllGenres(genres = null, delayBetween = 5000) {
    const testGenres = genres || ['trance', 'techno', 'house', 'lofi', 'rock', 'dubstep'];

    console.log('🎹 DEMO DE MELODÍAS POR GÉNERO');
    console.log('================================');
    console.log(`Géneros a probar: ${testGenres.join(', ')}`);
    console.log(`Delay entre géneros: ${delayBetween}ms`);
    console.log('');

    for (let i = 0; i < testGenres.length; i++) {
      const genre = testGenres[i];

      // Cambiar preset si es posible
      const genreProfile = window.AUTO_COMPOSER_GENRE_PROFILES?.[genre];
      if (genreProfile?.presets?.[0] && window.state) {
        window.state.instrumentPreset = genreProfile.presets[0];
        console.log(`   → Preset cambiado a: ${genreProfile.presets[0]}`);
      }

      testGenre(genre, { bars: 2 });

      if (i < testGenres.length - 1) {
        console.log(`\n⏳ Esperando ${delayBetween / 1000}s para siguiente género...\n`);
        await new Promise(resolve => setTimeout(resolve, delayBetween));
      }
    }

    console.log('\n✅ Demo completada');
  }

  /**
   * Lista todos los géneros disponibles
   */
  function listGenres() {
    const genres = Object.keys(window.AUTO_COMPOSER_GENRE_PROFILES || {});
    console.log('🎵 Géneros disponibles:');
    genres.forEach(g => {
      const profile = window.AUTO_COMPOSER_GENRE_PROFILES[g];
      const melody = window.AUTO_COMPOSER_MELODY_PROFILES?.[g];
      console.log(`   ${g}: ${profile.bpmMin}-${profile.bpmMax} BPM, escala ${melody?.preferredScales?.[0] || '?'}`);
    });
    return genres;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  window.MelodyTester = {
    generateMelody,
    playMelody,
    testGenre,
    demoAllGenres,
    listGenres,
    TESTER_SCALES,
    RHYTHM_PATTERNS
  };

  // Atajos globales para consola
  window.testMelody = testGenre;
  window.demoMelodies = demoAllGenres;
  window.listMelodyGenres = listGenres;

  console.log('[MelodyTester] Módulo cargado');
  console.log('  → testMelody("trance") - Probar un género');
  console.log('  → demoMelodies() - Demo de varios géneros');
  console.log('  → listMelodyGenres() - Ver géneros disponibles');

})();
