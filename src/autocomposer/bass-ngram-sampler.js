/**
 * BassNgramSampler — bajo aprendido de la voz de bajo de los corales de Bach.
 *
 * Carga assets/models/bass-ngram-v1.json (entrenado de la voz B de JSB) y genera
 * líneas de bajo funcionales (fundamental + quinta + notas de paso) por
 * (género, acorde). Solo para ambient/dark (material clásico). Opt-out:
 * window.BASS_LEARNED_ENABLED = false.
 *
 * Devuelve notas listas (createMidiNote) en octava grave, para que el wiring en
 * refresh-managed-clip-midi sea trivial.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('bass-ngram-sampler') : Math.random());

  const MODEL_URL = 'assets/models/bass-ngram-v1.json';
  const BASS_MIN = 28, BASS_MAX = 50;
  // token de grado → semitonos sobre la tónica.
  const DEGREE_SEMI = {
    '1': 0, '2': 2, '3': 4, '4': 5, '5': 7, '6': 9, '7': 11,
    'b2': 1, 'b3': 3, 'b5': 6, 'b6': 8, 'b7': 10, 'b9': 1,
    '#4': 6, '#5': 8, '#1': 1,
  };

  let model = null, ready = false;

  // Temperatura por género (igual que chord/melody/drums samplers): >1 aplana la
  // distribución (más variedad), <1 la agudiza. Default 1 = sampleo proporcional.
  function getGenreTemperature(genreKey) {
    const learnedHarmony = window.AUTO_COMPOSER_LEARNED_HARMONY || {};
    const entry = learnedHarmony[genreKey];
    if (entry && Number.isFinite(entry.temperature)) return entry.temperature;
    return 1;
  }

  // Conditioning por SECCIÓN (serve-time): a diferencia de la melodía (que se
  // suelta en chorus/build), el bajo debe BLOQUEARSE en drop/chorus (groove
  // consistente, repetitivo) y soltarse algo en build/bridge (tensión). <1 agudiza
  // la distribución (menos variedad), >1 la aplana.
  const SECTION_TEMP_MULT = {
    intro: 0.95, verse: 1.0, build: 1.06, chorus: 0.85, drop: 0.8,
    bridge: 1.1, outro: 0.9, loop: 1.0, break: 0.95,
  };
  function getSectionTempMultiplier(section) {
    const key = String(section || '').toLowerCase();
    return Number.isFinite(SECTION_TEMP_MULT[key]) ? SECTION_TEMP_MULT[key] : 1;
  }

  // Sampleo ponderado robusto: recalcula el total (NO asume Σp=1, porque el
  // entrenador redondea a 4 decimales y poda las que quedan en 0) y aplica
  // temperatura. Alineado con los samplers de acordes/melodía/batería.
  function weightedPick(distribution, temperature) {
    if (!distribution) return null;
    const entries = Object.entries(distribution);
    if (!entries.length) return null;
    const temperatureSafe = Math.max(0.05, Number(temperature) || 1);
    const weights = entries.map(([, probability]) => Math.pow(Math.max(probability, 1e-9), 1 / temperatureSafe));
    const totalWeight = weights.reduce((accumulator, weight) => accumulator + weight, 0);
    if (totalWeight <= 0) return entries[Math.floor(tiradaDelCompas() * entries.length)][0];
    let roll = tiradaDelCompas() * totalWeight;
    for (let index = 0; index < entries.length; index += 1) {
      roll -= weights[index];
      if (roll <= 0) return entries[index][0];
    }
    return entries[entries.length - 1][0];
  }

  // Backoff de género para el bajo: un género jazzy sin datos propios toma el
  // bajo funcional/walking de 'lofi' (bajo de Bach del corpus, idiomático para
  // jazz). Solo géneros idiomáticamente compatibles con walking tonal.
  const BASS_GENRE_BACKOFF = { jazz: 'lofi', funk: 'lofi', funkrock: 'lofi', soul: 'lofi', chillout: 'lofi' };

  // Genera una frase de bajo (tokens degree:duration) para (genero, acorde).
  function samplePhrase(genre, chord, section) {
    if (!ready || !model) return null;
    let g = genre;
    if (!model.byGenre[g]) { const bk = BASS_GENRE_BACKOFF[g]; if (bk && model.byGenre[bk]) g = bk; }
    if (!model.byGenre[g]) return null;
    const chordContexts = model.byGenre[g].byChord || {};
    const chordContext = chordContexts[chord]
      || chordContexts[String(chord).toLowerCase()]
      || chordContexts[String(chord).toUpperCase()]
      || chordContexts.I || chordContexts.i;
    if (!chordContext || !chordContext.starts) return null;

    const temperature = getGenreTemperature(genre) * getSectionTempMultiplier(section);
    const notes = [];
    const sampledTokens = [];
    let accumulatedDuration = 0;
    let guard = 0;
    let token = weightedPick(chordContext.starts, temperature);
    while (token && accumulatedDuration < 16 && guard++ < 24) {
      const [degree, durationStr] = token.split(':');
      const duration = Number(durationStr) || 2;
      notes.push({ deg: degree, dur: duration });
      sampledTokens.push(token);
      accumulatedDuration += duration;
      // Orden 3: usar el contexto de 2 tokens (trigrama) si existe; si no, bigrama.
      let nextToken = null;
      if (sampledTokens.length >= 2 && chordContext.transitions3) {
        const trigramKey = `${sampledTokens[sampledTokens.length - 2]}|${sampledTokens[sampledTokens.length - 1]}`;
        if (chordContext.transitions3[trigramKey]) nextToken = weightedPick(chordContext.transitions3[trigramKey], temperature);
      }
      if (!nextToken) nextToken = weightedPick(chordContext.transitions && chordContext.transitions[token], temperature);
      token = nextToken;
    }
    if (notes.length < 2) return null;
    // normalizar a 16 pasos
    const totalDuration = notes.reduce((sum, note) => sum + note.dur, 0);
    notes[notes.length - 1].dur += 16 - totalDuration;
    if (notes[notes.length - 1].dur < 1) notes[notes.length - 1].dur = 1;
    return notes;
  }

  // Devuelve notas createMidiNote en octava grave, o null.
  function generateBassForClip(genre, chordSymbol, keyRootMidi, section) {
    const phrase = samplePhrase(String(genre || '').toLowerCase(), String(chordSymbol || 'I'), section);
    if (!phrase) return null;
    const keyRoot = Number(keyRootMidi) || 48;
    const mk = (typeof window.createMidiNote === 'function')
      ? window.createMidiNote
      : (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity });
    const notes = [];
    let step = 0;
    for (const n of phrase) {
      const semi = DEGREE_SEMI[n.deg];
      if (semi == null) { step += n.dur; continue; }
      let midi = keyRoot - 24 + semi;
      while (midi > BASS_MAX) midi -= 12;
      while (midi < BASS_MIN) midi += 12;
      notes.push(mk(midi, step, n.dur, 96));
      step += n.dur;
    }
    return notes.length >= 2 ? notes : null;
  }

  if (typeof fetch === 'function') {
    // Perf móvil: diferido a primer gesto vía la política central.
    window.scheduleModelLoad(() => fetch(MODEL_URL, window.MODEL_FETCH_OPTS || { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => { if (m && m.byGenre) { model = m; ready = true; console.log('[BassNgramSampler] modelo de bajo cargado'); } })
      .catch(() => {}));
  }

  window.BassNgramSampler = { isReady: () => ready, samplePhrase, generateBassForClip };
})();
