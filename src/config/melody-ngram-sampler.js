/**
 * MelodyNgramSampler — generador de frases melodicas por (genero, acorde).
 *
 * Carga assets/models/melody-ngram-v1.json y samplea grados de escala
 * relativos al root del acorde. Resuelve a MIDI con utilidad scaleDegreeToMidi.
 *
 * API publica:
 *   window.MelodyNgramSampler.isReady()
 *   window.MelodyNgramSampler.generatePhrase(genre, chordSymbol, opts)
 *     -> ["1","3","5","3"]
 *   window.MelodyNgramSampler.generateMelodyForProgression(genre, chordSequence, opts)
 *     -> [{chord:"I", degrees:[...]}, {chord:"V", degrees:[...]}, ...]
 *   window.MelodyNgramSampler.toMidi(degree, chordSymbol, keyRootMidi)
 *   window.MelodyNgramSampler.progressionToMidi(genre, chordSequence, keyRootMidi, opts)
 *
 * Flag: window.SYMBOLIC_SAMPLERS_ENABLED = false (default: activo; se lee en este archivo)
 *       El `USE_LEARNED_MELODY` que anunciaba esta línea no lo lee nadie desde que los
 *       interruptores por módulo se unificaron: apagarlo no apagaba nada.
 */
(function() {
  'use strict';

  const MODEL_URL = 'assets/models/melody-ngram-v1.json';
  const DEFAULT_NOTES_PER_CHORD = 4;

  // Semitonos desde el tonic del key para cada cifrado romano.
  // Convencion: mayusculas en III/VI/VII = version plana (modo menor);
  // minusculas en iii/vi/vii = version diatonica (modo mayor).
  const ROMAN_SEMITONES = {
    'I': 0,  'i': 0,
    'bII': 1,
    'II': 2, 'ii': 2,
    'bIII': 3, 'III': 3,
    'iii': 4,
    'IV': 5, 'iv': 5,
    '#IV': 6, 'bV': 6,
    'V': 7,  'v': 7,
    'bVI': 8, 'VI': 8,
    'vi': 9,
    'bVII': 10, 'VII': 10,
    'vii': 11
  };

  // Semitonos desde el root del acorde para cada grado melodico.
  const SCALE_DEGREE_SEMITONES = {
    '1': 0, '2': 2, '3': 4, '4': 5, '5': 7, '6': 9, '7': 11,
    'b2': 1, 'b3': 3, 'b5': 6, 'b6': 8, 'b7': 10, 'b9': 13,
    '#4': 6, '#5': 8, '#9': 15
  };

  const state = {
    model: null,
    modelLoadPromise: null
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function weightedPick(probabilityMap, temperature) {
    const entries = Object.entries(probabilityMap || {});
    if (entries.length === 0) return null;
    const temperatureSafe = Math.max(0.05, Number(temperature) || 1);
    const weights = entries.map(([, probability]) => Math.pow(Math.max(probability, 1e-9), 1 / temperatureSafe));
    const total = weights.reduce((accumulator, weight) => accumulator + weight, 0);
    if (total <= 0) return entries[Math.floor(Math.random() * entries.length)][0];
    let roll = Math.random() * total;
    for (let index = 0; index < entries.length; index += 1) {
      roll -= weights[index];
      if (roll <= 0) return entries[index][0];
    }
    return entries[entries.length - 1][0];
  }

  function normalizeRomanSymbol(chordSymbol) {
    const cleaned = String(chordSymbol || 'I')
      .replace(/_.*/, '')
      .replace(/x+$/i, '')
      .replace(/[°ø+]/g, '')
      .trim();
    if (ROMAN_SEMITONES[cleaned] != null) return cleaned;
    const accidental = cleaned.match(/^([b#])(.+)$/);
    if (accidental) {
      const normalized = accidental[1] + accidental[2].toUpperCase();
      if (ROMAN_SEMITONES[normalized] != null) return normalized;
    }
    const upper = cleaned.toUpperCase();
    if (ROMAN_SEMITONES[upper] != null) return upper;
    const lower = cleaned.toLowerCase();
    if (ROMAN_SEMITONES[lower] != null) return lower;
    return cleaned;
  }

  function getGenreTemperature(genreKey) {
    const map = window.AUTO_COMPOSER_LEARNED_HARMONY || {};
    const entry = map[genreKey];
    if (entry && Number.isFinite(entry.temperature)) return entry.temperature;
    return 1;
  }

  // Backoff IDIOMÁTICO (tarea 3): un género sin datos de melodía propios toma del
  // género musicalmente más cercano QUE SÍ tiene datos, en vez de caer a 'pop' a
  // ciegas (que metía melodía pop en todo). Solo mapeos coherentes; los géneros
  // sin equivalente acústico razonable caen a 'pop' como último recurso.
  const MELODY_GENRE_BACKOFF = {
    hardrock: 'rock', funkrock: 'rock', grunge: 'rock', funk: 'rock', afrobeats: 'rock',
    jazz: 'lofi', chillout: 'lofi', hiphop: 'lofi', trap: 'lofi', drill: 'lofi',
    goa: 'trance', psytrance: 'trance', synthwave: 'trance',
    industrial: 'dark', hardtechno: 'dark', techno: 'dark', acid: 'dark', gabber: 'dark', hardcore: 'dark',
    house: 'pop', deephouse: 'pop', techhouse: 'pop', minimal: 'pop', edm: 'pop',
    drumandbass: 'metal', dubstep: 'metal', breakbeat: 'metal',
    arabic: 'dark', reggaeton: 'reggae',
    // FUSION NO TENÍA NADA (2026-08-30, el usuario: "en fusion hay mucho mejunge y no está
    // muy clara la intención… las melodías siguen ortopédicas, en synthwave las noto más
    // fluidas"). Y era literal: sin modelo propio, sin backoff y sin banco de frases, caía
    // al ÚLTIMO RECURSO —`byGenre.pop`, el corpus de folk inglés— así que un electro-funk
    // cantaba tonadas de Nottingham. Su familia melódica es el FUNK: dórico, síncopa y
    // reposo en la b7. Es el mismo error que ya se corrigió con jungle y balkan.
    fusion: 'funk',
    // Jungle/raggamuffin/asiandub: de raíz JAMAICANA (soundsystem/dancehall/dub). Sin corpus propio
    // caían al fallback 'pop' → "sonaban a pop". Al corpus reggae (su familia melódica), no al pop.
    jungle: 'reggae', raggamuffin: 'reggae', asiandub: 'reggae',
    // Balcánico: sin corpus propio. Comparte el sabor modal/microtonal con árabe
    // (frigio dominante / 2ª aumentada); el contorno árabe es el más cercano.
    // balkanbeats FALTABA (auditoría 07-17): sin entrada caía al último recurso 'pop'
    // → contorno pop en un brass band balcánico. Mismo destino que su hermano balkan.
    balkan: 'arabic', balkanbeats: 'arabic',
    // Nativeamerican: sin corpus propio caía al último recurso 'pop' (tonadas de folk
    // inglés en una flauta de cedro). El corpus celta es el pariente con datos: modal,
    // monódico y de tonada de aliento — mucho más cerca que cualquier otro con modelo.
    nativeamerican: 'celtic',
    // Gypsyswing: su generador primario es OrchestralMelody (familia gypsy); esto es la
    // RED DE SEGURIDAD si isReady()===false (modelo sin cargar) — antes caía a 'pop'.
    // 'lofi' es el corpus jazzy más cercano (jazz también cae ahí).
    gypsyswing: 'lofi',
    // Sub-géneros celtas (pools por tipo de tonada): si falta el modelo de sub-género,
    // cae al pool celta GENÉRICO (todas las tonadas). vasco/gaélico/gallego usan 'celtic'
    // directamente (no tienen clave propia). Ver scripts/ingest/celtic-tunes.js.
    'celtic-irlandes': 'celtic', 'celtic-escoces': 'celtic',
    'celtic-vasco': 'celtic', 'celtic-gaelico': 'celtic', 'celtic-celta': 'celtic',
    'celtic-jig': 'celtic', 'celtic-slipjig': 'celtic',
    // MEDIEVAL: YA TIENE MODELO PROPIO (scripts/ingest/medieval-tunes.js): 31 frases de
    // repertorio real del s. XII-XIV. Los subgéneros mapean al pool genérico cuando la
    // receta pide uno que no tenga contexto suficiente para el acorde en curso.
    'medieval-monodia': 'medieval', 'medieval-danza': 'medieval',
    'medieval-cantiga': 'medieval', 'medieval-arsnova': 'medieval',
  };
  // FUSIÓN CANTA CON LA MELODÍA DE SU BASE (2026-12-21, el usuario: «es muy housero… housero de melodía y flojo; busco algo
  // más contundente, agresivo»). Las catorce caras cantaban del MISMO corpus de fusión (canonical-genre-melody.js,
  // fusionElectroFunk: 20 frases de agosto, un tercio de groove funk sincopado), también las viscerales —digital-hardcore,
  // indus-jungle, industrial-rock, electro-rage—. El kit y el bajo ya los toma cada cara de su `base`
  // (fusion-material-de-la-base.js); la melodía, ahora también: el modelo del género base si tiene uno. La base funk
  // (electro-funk) sigue con el de fusión. Mismo interruptor que el material de la base.
  const MELODIA_DE_LA_BASE = /^(industrial|hardtechno|dark|breakbeat|drumandbass|metal|synthwave)$/;
  function melodiaDeLaBaseDeFusion(genreKey) {
    if (genreKey !== 'fusion' || window.FUSION_MATERIAL_DE_LA_BASE === false) return null;
    const base = typeof window.fusionBaseActiva === 'function' ? String(window.fusionBaseActiva() || '').toLowerCase() : '';
    return MELODIA_DE_LA_BASE.test(base) ? base : null;
  }
  function resolveChordModel(genreKey, chordSymbol) {
    if (!state.model || !state.model.byGenre) return null;
    const byGenre = state.model.byGenre;
    let genreModel = byGenre[melodiaDeLaBaseDeFusion(genreKey)] || byGenre[genreKey];
    if (!genreModel || !genreModel.byChord) {
      const backoff = MELODY_GENRE_BACKOFF[genreKey];
      if (backoff) genreModel = byGenre[backoff];
    }
    if (!genreModel || !genreModel.byChord) genreModel = byGenre.pop; // último recurso
    if (!genreModel || !genreModel.byChord) return null;
    const bc = genreModel.byChord;
    // Backoff por ACORDE: el corpus nunca generó frases con raíz 'bV' (y faltan
    // III/VI/VII/ii/vii en muchos géneros). Sin backoff, byChord[symbol] daba null y
    // la melodía aprendida se perdía en silencio. Probar variantes de caja y la tónica
    // I/i (lo más consonante), y por último cualquier acorde disponible.
    if (bc[chordSymbol]) return bc[chordSymbol];
    const upper = String(chordSymbol).toUpperCase();
    const lower = String(chordSymbol).toLowerCase();
    if (bc[upper]) return bc[upper];
    if (bc[lower]) return bc[lower];
    if (bc.i) return bc.i;
    if (bc.I) return bc.I;
    const keys = Object.keys(bc);
    return keys.length ? bc[keys[0]] : null;
  }

  // Parse "degree:duration" token ("3:2", "b7:4", legado "3" sin ":" asume duration=2).
  function parseToken(token) {
    const string = String(token || '');
    const colonIndex = string.indexOf(':');
    if (colonIndex === -1) return { degree: string, duration: 2 };
    const duration = Number(string.slice(colonIndex + 1));
    return {
      degree: string.slice(0, colonIndex),
      duration: Number.isFinite(duration) && duration > 0 ? duration : 2
    };
  }

  // ── SESGO DE MOVIMIENTO CONJUNTO (forma de tonada) ────────────────────────
  // El n-gram crudo arpegia por 3ªs (medido: ~60% de los saltos son 3ªs en escala dórica de 7
  // notas = arpegio, NO grado conjunto). Una tonada irlandesa CAMINA paso a paso. Reponderamos la
  // distribución de transición para PENALIZAR los saltos de 3ª+ (no eliminarlos: los saltos a la
  // 5ª siguen siendo idiomáticos, solo menos probables) → la melodía sale ya más escalar desde el
  // generador, donde el post-proceso no llegaba (corcheas dur 1). Scoped a celta. strength 0–1.
  function degreeSemitone(token) {
    const s = SCALE_DEGREE_SEMITONES[parseToken(token).degree];
    return Number.isFinite(s) ? s : 0;
  }
  function conjunctStrengthForGenre(genreKey) {
    const genreLower = String(genreKey || '').toLowerCase();
    if (!/(celtic|celta|irish|gaita|folkatl)/.test(genreLower)) return 0;
    const biasOverride = Number(window.CELTA_CONJUNCT_BIAS);
    return Number.isFinite(biasOverride) ? clamp(biasOverride, 0, 1) : 0.7;
  }
  function pickConjunct(row, temperature, prevToken, strength) {
    if (!row || !(strength > 0) || prevToken == null) return weightedPick(row, temperature);
    const prevS = degreeSemitone(prevToken);
    const reweighted = {};
    let any = false;
    for (const tok of Object.keys(row)) {
      const dist = Math.abs(degreeSemitone(tok) - prevS);
      // factor acotado a un suelo (no anula del todo las 3ªs/4ªs: siguen posibles, solo menos
      // probables). strength puede pasar de 1 (escocés) → penalti más duro sin llegar a 0.
      const factor = dist >= 5 ? Math.max(0.06, 1 - 0.7 * strength)
        : (dist >= 3 ? Math.max(0.1, 1 - 0.55 * strength) : 1);
      const weight = (Number(row[tok]) || 0) * factor;
      if (weight > 0) { reweighted[tok] = weight; any = true; }
    }
    return any ? weightedPick(reweighted, temperature) : weightedPick(row, temperature);
  }

  // Samplea N tokens crudos desde el bigrama/trigrama condicionado a (genero, acorde).
  function sampleRawTokens(chordModel, temperature, noteCount, conjunctStrength) {
    if (!chordModel || noteCount < 1) return [];
    const tokens = [];
    const first = weightedPick(chordModel.starts, temperature);
    if (!first) return tokens;
    tokens.push(first);
    for (let step = 1; step < noteCount; step += 1) {
      let next = null;
      const prevTok = tokens[step - 1];
      if (step >= 2 && chordModel.transitions3) {
        const contextKey = `${tokens[step - 2]}|${tokens[step - 1]}`;
        const trigramRow = chordModel.transitions3[contextKey];
        if (trigramRow) next = pickConjunct(trigramRow, temperature, prevTok, conjunctStrength);
      }
      if (!next) {
        const bigramRow = chordModel.transitions ? chordModel.transitions[prevTok] : null;
        next = pickConjunct(bigramRow, temperature, prevTok, conjunctStrength);
      }
      if (!next) next = weightedPick(chordModel.starts, temperature);
      if (!next) break;
      tokens.push(next);
    }
    return tokens;
  }

  // API legacy: retorna solo los grados (sin duraciones). Samplea por cuenta de notas.
  function generatePhrase(genreKey, chordSymbol, options) {
    const chordModel = resolveChordModel(genreKey, chordSymbol);
    if (!chordModel) return null;
    const config = options || {};
    const length = Math.max(1, Math.min(64, Number(config.length) || DEFAULT_NOTES_PER_CHORD));
    const temperature = Math.max(0.05, Number(config.temperature) || getGenreTemperature(genreKey));
    const tokens = sampleRawTokens(chordModel, temperature, length, conjunctStrengthForGenre(genreKey));
    if (tokens.length === 0) return null;
    return tokens.map((token) => parseToken(token).degree);
  }

  // API ritmica: samplea hasta completar barDuration (16 por defecto) o maxNotes.
  // Retorna { tokens, degrees, durations, totalDuration }.
  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const chordModel = resolveChordModel(genreKey, chordSymbol);
    if (!chordModel) return null;
    const config = options || {};
    const barDuration = Math.max(1, Number(config.barDuration) || 16);
    const maxNotes = Math.max(1, Math.min(64, Number(config.maxNotes) || 32));
    const temperature = Math.max(0.05, Number(config.temperature) || getGenreTemperature(genreKey));
    const conjunct = conjunctStrengthForGenre(genreKey);   // sesgo a grados conjuntos (celta)

    const tokens = [];
    const degrees = [];
    const durations = [];
    let accumulated = 0;
    let first = true;

    while (accumulated < barDuration && tokens.length < maxNotes) {
      let nextToken = null;
      if (first) {
        nextToken = weightedPick(chordModel.starts, temperature);
        first = false;
      } else {
        const prevTok = tokens[tokens.length - 1];
        if (tokens.length >= 2 && chordModel.transitions3) {
          const contextKey = `${tokens[tokens.length - 2]}|${prevTok}`;
          const trigramRow = chordModel.transitions3[contextKey];
          if (trigramRow) nextToken = pickConjunct(trigramRow, temperature, prevTok, conjunct);
        }
        if (!nextToken) {
          const bigramRow = chordModel.transitions ? chordModel.transitions[prevTok] : null;
          nextToken = pickConjunct(bigramRow, temperature, prevTok, conjunct);
        }
        if (!nextToken) nextToken = weightedPick(chordModel.starts, temperature);
      }
      if (!nextToken) break;

      const parsed = parseToken(nextToken);
      // Si esta nota desborda el bar, truncar su duracion al hueco restante.
      const remaining = barDuration - accumulated;
      const effectiveDuration = Math.min(parsed.duration, remaining);
      if (effectiveDuration < 1) break;

      tokens.push(effectiveDuration === parsed.duration ? nextToken : `${parsed.degree}:${effectiveDuration}`);
      degrees.push(parsed.degree);
      durations.push(effectiveDuration);
      accumulated += effectiveDuration;
    }

    if (tokens.length === 0) return null;
    return { tokens, degrees, durations, totalDuration: accumulated };
  }

  function generateMelodyForProgression(genreKey, chordSequence, options) {
    if (!Array.isArray(chordSequence) || chordSequence.length === 0) return null;
    const config = options || {};
    const notesPerChord = Math.max(1, Number(config.notesPerChord) || DEFAULT_NOTES_PER_CHORD);
    return chordSequence.map((chordSymbol) => {
      const degrees = generatePhrase(genreKey, chordSymbol, { length: notesPerChord, temperature: config.temperature });
      return { chord: chordSymbol, degrees: degrees || [] };
    });
  }

  function toMidi(degree, chordSymbol, keyRootMidi) {
    const keyMidiSafe = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    let chordOffset = ROMAN_SEMITONES[chordSymbol];
    if (!Number.isFinite(chordOffset)) {
      // Sanear símbolos del corpus de acordes que ROMAN_SEMITONES no tiene tal cual
      // (p.ej. 'ii_dim', 'viix', '#iii_dim', 'bv_dim'): quitar sufijo de calidad (_dim…),
      // 'x' final y símbolos de acorde (°ø+) para quedarnos con el grado romano. Sin esto
      // caían a offset 0 = tónica → la melodía sonaba desafinada respecto al acorde.
      const cleaned = normalizeRomanSymbol(chordSymbol);
      chordOffset = ROMAN_SEMITONES[cleaned];
      if (!Number.isFinite(chordOffset)) chordOffset = 0;
    }
    const degreeOffset = Number.isFinite(SCALE_DEGREE_SEMITONES[degree]) ? SCALE_DEGREE_SEMITONES[degree] : 0;
    return clamp(keyMidiSafe + chordOffset + degreeOffset, 0, 127);
  }

  function progressionToMidi(genreKey, chordSequence, keyRootMidi, options) {
    const melody = generateMelodyForProgression(genreKey, chordSequence, options);
    if (!melody) return null;
    return melody.map((entry) => ({
      chord: entry.chord,
      notes: entry.degrees.map((degree) => toMidi(degree, entry.chord, keyRootMidi))
    }));
  }

  // CARGA POR TROZOS (2026-10-26, «las intros se ralentizan y se atascan al cargar»). El monolito eran 6,5 MB
  // de `response.json()` en UNA tarea: 300 ms con CPU ×1 y hasta 900 ms con ×2-×4, medidos en plena intro,
  // contra un margen de 0,3 s del planificador (setInterval en el hilo principal) → la rejilla saltaba.
  // Partido por género (scripts/build/partir-modelo-melodico.js) el trozo mayor son 0,74 MB, y entre trozo y
  // trozo se cede el hilo para que el planificador programe sus pasos. El modelo solo se publica ENTERO
  // (isReady igual que antes): lo que se compone no cambia, cambia cuánto bloquea cargarlo.
  // Sin índice (servidor viejo, despliegue a medias) se carga el monolito como siempre.
  const MODEL_CHUNKS_URL = 'assets/models/melody-ngram-v1/';
  const PAUSA_ENTRE_TROZOS_MS = 60;
  function leerJson(url) {
    const opciones = window.MODEL_FETCH_OPTS || { cache: 'no-cache' };
    // Prioridad baja (carga-de-fondo.js): el modelo solo se publica entero y tarda decenas de segundos en 4G;
    // que no le gane la conexión a los bancos que la portada está esperando para dar la primera nota.
    return fetch(url, window.CargaDeFondo ? window.CargaDeFondo.opcionesDeFetch(opciones) : opciones).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} en ${url}`);
      return response.json();
    });
  }
  const cederElHilo = () => new Promise((resolve) => setTimeout(resolve, PAUSA_ENTRE_TROZOS_MS));
  async function cargarPorTrozos() {
    const indice = await leerJson(`${MODEL_CHUNKS_URL}indice.json`);
    const { generos, ...cabecera } = indice;
    if (!Array.isArray(generos) || !generos.length) throw new Error('índice sin géneros');
    const byGenre = {};
    for (const genero of generos) {
      await cederElHilo();
      // Y durante la ventana de arranque de la portada, el trozo siguiente espera (carga-de-fondo.js).
      if (window.CargaDeFondo) await window.CargaDeFondo.esperarSitio();
      byGenre[genero] = await leerJson(`${MODEL_CHUNKS_URL}${encodeURIComponent(genero)}.json`);
    }
    return { ...cabecera, byGenre };
  }

  function loadModel() {
    if (state.modelLoadPromise) return state.modelLoadPromise;
    state.modelLoadPromise = cargarPorTrozos()
      .catch((error) => {
        console.warn('[MelodyNgramSampler] sin modelo partido, cargo el monolito:', error.message);
        return leerJson(MODEL_URL);
      })
      .then((model) => {
        state.model = model;
        console.log(`[MelodyNgramSampler] Modelo v${model.version} cargado (${model.stats?.genres || 0} generos, ${model.stats?.chordContexts || 0} contextos acordicos)`);
        return model;
      })
      .catch((error) => {
        console.warn('[MelodyNgramSampler] No se pudo cargar el modelo:', error.message);
        state.model = null;
        return null;
      });
    return state.modelLoadPromise;
  }

  window.MelodyNgramSampler = {
    load: loadModel,
    isReady: () => Boolean(state.model),
    generatePhrase,
    generateRhythmicPhrase,
    generateMelodyForProgression,
    toMidi,
    progressionToMidi,
    getModel: () => state.model,
    getSupportedGenres: () => state.model ? Object.keys(state.model.byGenre) : [],
    ROMAN_SEMITONES,
    normalizeRomanSymbol,
    SCALE_DEGREE_SEMITONES
  };

  // Activo por defecto. Opt-out explicito con SYMBOLIC_SAMPLERS_ENABLED = false.
  if (window.SYMBOLIC_SAMPLERS_ENABLED !== false) {
    window.scheduleModelLoad(loadModel, { heavy: true }); // perf móvil: diferido y AL FINAL de la cola (6,4 MB de JSON.parse)
  } else if (window.SYMBOLIC_SAMPLERS_ENABLED === false) {
    console.log('[MelodyNgramSampler] Desactivado por flag.');
  }
})();
