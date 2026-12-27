/**
 * VALIDADOR DE CALIDAD IDIOMÁTICA POR GÉNERO — window.auditGenreQuality()
 * ============================================================================
 * Responde al hueco real detectado en la auditoría: existía métrica de DATOS
 * (cobertura/perplejidad en scripts/eval) pero NINGÚN validador de IDIOMA musical
 * que dijera "rock: OK riff/bass, FAIL lead disperso" o "ambient: FAIL bpm demasiado
 * alto". Esto inspecciona los objetos de configuración REALES (window.AUTO_COMPOSER_*,
 * EdmEngine, _autoDjBandComposer.DRUM_PATTERNS, GENRE_ENERGY_PROFILES...) y los compara
 * con un BLUEPRINT esperado por género (BPM, densidad de percusión, energía, generador
 * melódico, escala, instrumentos idiomáticos, pureza del style pool y objetivo de mezcla).
 *
 * Corre en el navegador (lee window.*). No suena nada: solo lee config.
 *   auditGenreQuality()           -> reporte completo (console.table) + objeto devuelto
 *   auditGenreQuality("arabic")   -> solo ese género (detalle)
 *
 * Estados por dimensión: "ok" | "warn" | "fail" | "skip" (sin datos para validar).
 */
(function () {
  'use strict';

  // ---- Clase idiomática de cada género (agrupa defaults del blueprint) ----------
  const GENRE_CLASS = {
    ambient: 'atmos', dark: 'techno',
    chillout: 'downtempo', lofi: 'downtempo',
    house: 'house', deephouse: 'house', techhouse: 'house', edm: 'house', festival: 'house', pop: 'house',
    techno: 'techno', minimal: 'techno', acid: 'techno',
    hardtechno: 'hard', gabber: 'hard', hardcore: 'hard', industrial: 'hard',
    trance: 'trance', goa: 'trance', psytrance: 'trance',
    drumandbass: 'breaks', breakbeat: 'breaks', dubstep: 'bass',
    trap: 'urban', hiphop: 'urban', drill: 'urban', reggaeton: 'urban', afrobeats: 'urban',
    synthwave: 'retro',
    rock: 'band', punk: 'band', metal: 'band', grunge: 'band', hardrock: 'band',
    funkrock: 'band', blues: 'band', reggae: 'band', ska: 'band',
    jazz: 'jazz', funk: 'funk', arabic: 'world',
    mixed: 'any',
  };

  // ---- Defaults por clase: bpm esperado, densidad de percusión, banda de energía ---
  // percDensity: fracción de steps con golpe (kick+snare+hihat+clap sobre 16) esperada.
  const CLASS_DEFAULTS = {
    atmos:     { bpm: [50, 85],   perc: [0.0, 0.12], energy: [0.55, 0.95] },
    downtempo: { bpm: [70, 100],  perc: [0.12, 0.40], energy: [0.7, 1.0] },
    house:     { bpm: [118, 128], perc: [0.30, 0.65], energy: [0.9, 1.1] },
    techno:    { bpm: [124, 152], perc: [0.30, 0.70], energy: [0.88, 1.18] },
    hard:      { bpm: [128, 200], perc: [0.35, 0.85], energy: [1.05, 1.25] },
    trance:    { bpm: [134, 148], perc: [0.30, 0.70], energy: [1.0, 1.15] },
    breaks:    { bpm: [160, 180], perc: [0.35, 0.80], energy: [1.0, 1.2] },
    bass:      { bpm: [138, 145], perc: [0.20, 0.55], energy: [1.0, 1.2] },
    urban:     { bpm: [80, 160],  perc: [0.25, 0.70], energy: [0.95, 1.1] },
    retro:     { bpm: [98, 120],  perc: [0.25, 0.55], energy: [0.9, 1.05] },
    band:      { bpm: [80, 200],  perc: [0.25, 0.70], energy: [0.95, 1.15] },
    jazz:      { bpm: [100, 200], perc: [0.20, 0.55], energy: [0.9, 1.1] },
    funk:      { bpm: [95, 120],  perc: [0.30, 0.65], energy: [0.95, 1.1] },
    world:     { bpm: [80, 140],  perc: [0.20, 0.60], energy: [0.95, 1.15] },
    any:       { bpm: [60, 200],  perc: [0.0, 1.0],  energy: [0.6, 1.3] },
  };

  // ---- Blueprint por género: lo idiomático que NO sale del default de clase ---------
  // melody: generador esperado. instruments: al menos uno debe estar cableado.
  // scales: al menos una escala preferida debe coincidir. forbidPool: vecinos que
  // contaminan la identidad (no deberían estar en el style pool salvo modo fusión).
  const GENRE_BLUEPRINT = {
    // --- Atmosférico ---
    ambient:   { bpm: [50, 80], melody: 'ngram', instruments: ['pad', 'violin', 'cello', 'flute', 'harp', 'glass'], scales: ['lydian', 'major', 'wholetone'], forbidPool: ['industrial', 'gabber', 'hardtechno', 'hardcore', 'trance', 'goa'], mix: { sidechainMax: 0.10, compMax: 0.45 } },
    dark:      { bpm: [88, 128], melody: 'ngram', instruments: ['pad', 'darkpad', 'cello'], scales: ['minor', 'phrygian', 'phrygianDominant', 'locrian', 'harmonicMinor'], forbidPool: ['reggae', 'ska'], mix: { sidechainMax: 0.6 } },
    // --- Downtempo ---
    chillout:  { bpm: [85, 110], melody: 'ngram', instruments: ['rhodes', 'fm-piano', 'kalimba', 'flute', 'pad'], scales: ['major', 'dorian', 'minor'], forbidPool: ['gabber', 'hardtechno', 'industrial'] },
    lofi:      { bpm: [70, 95], melody: 'jazz', instruments: ['rhodes', 'fm-piano', 'organ', 'piano-acoustic'], scales: ['dorian', 'minor', 'major'], forbidPool: ['gabber', 'hardtechno', 'industrial', 'trance'] },
    // --- House ---
    house:     { bpm: [120, 128], melody: 'ngram', scales: ['minor', 'dorian', 'major'], forbidPool: ['metal', 'punk', 'arabic'] },
    deephouse: { bpm: [118, 125], melody: 'ngram', instruments: ['rhodes', 'organ', 'pad'], scales: ['dorian', 'minor', 'maj7', 'major'], forbidPool: ['gabber', 'hardcore', 'metal'] },
    techhouse: { bpm: [122, 128], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['ambient', 'reggae'] },
    // --- Techno ---
    techno:    { bpm: [128, 140], melody: 'ngram', scales: ['minor', 'phrygian', 'phrygianDominant'], forbidPool: ['reggae', 'ska', 'arabic'] },
    minimal:   { bpm: [125, 132], perc: [0.15, 0.45], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['metal', 'punk', 'arabic'] },
    acid:      { bpm: [125, 142], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['reggae', 'ska'] },
    // --- Hard ---
    hardtechno:{ bpm: [140, 160], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['reggae', 'ska', 'lofi', 'ambient'] },
    gabber:    { bpm: [150, 200], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['reggae', 'lofi', 'ambient', 'jazz'] },
    hardcore:  { bpm: [150, 200], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['reggae', 'lofi', 'ambient', 'jazz'] },
    industrial:{ bpm: [120, 150], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['reggae', 'ska', 'lofi'] },
    // --- Trance ---
    trance:    { bpm: [136, 142], melody: 'ngram', scales: ['minor', 'major'], forbidPool: ['reggae', 'arabic', 'metal'] },
    goa:       { bpm: [140, 148], melody: 'ngram', scales: ['phrygian', 'phrygianDominant', 'minor'], forbidPool: ['reggae', 'house'] },
    psytrance: { bpm: [140, 150], melody: 'ngram', scales: ['phrygian', 'phrygianDominant', 'minor'], forbidPool: ['reggae', 'house'] },
    // --- Breaks / Bass ---
    drumandbass:{ bpm: [168, 176], melody: 'ngram', scales: ['minor', 'dorian'], forbidPool: ['reggae', 'ambient'] },
    breakbeat: { bpm: [125, 140], melody: 'ngram', scales: ['minor', 'dorian'], forbidPool: ['ambient'] },
    dubstep:   { bpm: [138, 142], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['reggae', 'ambient'] }, // coincide con src/config/auto-composer.js:491
    // --- Urbano ---
    trap:      { bpm: [130, 160], melody: 'ngram', scales: ['minor', 'phrygian', 'phrygianDominant'], forbidPool: ['house', 'trance', 'metal'] },
    hiphop:    { bpm: [85, 100], melody: 'ngram', scales: ['minor', 'dorian'], forbidPool: ['trance', 'metal', 'gabber'] },
    drill:     { bpm: [138, 146], melody: 'ngram', scales: ['minor', 'phrygian'], forbidPool: ['house', 'trance'] },
    reggaeton: { bpm: [88, 96], melody: 'ngram', scales: ['minor', 'major'], forbidPool: ['industrial', 'metal', 'gabber'] },
    afrobeats: { bpm: [100, 118], melody: 'ngram', scales: ['major', 'dorian', 'minor'], forbidPool: ['industrial', 'gabber', 'metal'] },
    // --- Retro ---
    synthwave: { bpm: [98, 118], melody: 'ngram', scales: ['minor', 'major'], forbidPool: ['gabber', 'reggae', 'goa', 'ambient'] },
    // --- Banda ---
    rock:      { bpm: [102, 130], melody: 'ngram', scales: ['major', 'minor', 'mixolydian'], forbidPool: ['gabber', 'trance', 'arabic'] },
    punk:      { bpm: [150, 200], melody: 'ngram', scales: ['major', 'minor'], forbidPool: ['ambient', 'jazz', 'trance'] },
    metal:     { bpm: [120, 180], melody: 'ngram', scales: ['minor', 'phrygian', 'phrygianDominant'], forbidPool: ['reggae', 'house', 'ambient'] },
    grunge:    { bpm: [95, 140], melody: 'ngram', scales: ['minor', 'major'], forbidPool: ['trance', 'gabber'] },
    hardrock:  { bpm: [110, 150], melody: 'ngram', scales: ['major', 'minor', 'mixolydian'], forbidPool: ['ambient', 'trance'] },
    funkrock:  { bpm: [95, 125], melody: 'pentatonic', scales: ['dorian', 'minor', 'mixolydian'], forbidPool: ['ambient', 'trance'] },
    blues:     { bpm: [70, 130], melody: 'pentatonic', scales: ['blues', 'minor', 'mixolydian'], forbidPool: ['trance', 'gabber', 'house'] },
    reggae:    { bpm: [60, 95], melody: 'pentatonic', scales: ['major', 'minor', 'dorian'], forbidPool: ['industrial', 'gabber', 'hardtechno'] },
    ska:       { bpm: [120, 170], melody: 'ngram', scales: ['major', 'mixolydian'], forbidPool: ['industrial', 'gabber', 'ambient'] },
    // --- Idioma fuerte ---
    jazz:      { bpm: [100, 170], melody: 'jazz', instruments: ['piano-acoustic', 'fm-piano', 'rhodes', 'sax', 'upright-bass'], scales: ['dorian', 'mixolydian', 'minor', 'major'], forbidPool: ['gabber', 'hardtechno', 'industrial', 'trance'] },
    funk:      { bpm: [95, 120], melody: 'pentatonic', instruments: ['clavinet', 'organ', 'rhodes'], scales: ['dorian', 'minor', 'mixolydian'], forbidPool: ['ambient', 'trance', 'gabber'] },
    arabic:    { bpm: [90, 130], melody: 'maqam', instruments: ['oud', 'ney', 'qanun', 'mizmar', 'bagpipe', 'flute', 'violin'], scales: ['arabic', 'hijaz', 'phrygianDominant'], forbidPool: ['industrial', 'trance', 'goa', 'house', 'gabber'] },
  };

  // Tokens de los style pools que NO son géneros sino PRESETS de estilo/sabor válidos
  // (applyStylePreset). No deben contar como "vecino desconocido" en la pureza del pool.
  const KNOWN_STYLE_TOKENS = new Set(['ritualdrone', 'acidgoa', 'festival', 'warmup', 'anthem']);

  function clampStatus(...statuses) {
    if (statuses.includes('fail')) return 'fail';
    if (statuses.includes('warn')) return 'warn';
    if (statuses.every((s) => s === 'skip')) return 'skip';
    return 'ok';
  }

  function rangesOverlap(aMin, aMax, bMin, bMax) {
    return aMin <= bMax && bMin <= aMax;
  }

  // Replica pickMelodySampler de symbolic-composer (qué generador usa de verdad cada
  // género), EN EL MISMO ORDEN DE PRIORIDAD. Mantener sincronizado con symbolic-composer.js.
  function actualMelodyGenerator(genre) {
    const jazzGenres = Array.isArray(window.JAZZ_MELODY_GENRES) ? window.JAZZ_MELODY_GENRES : ['lofi', 'jazz', 'bossanova'];
    const pentaGenres = Array.isArray(window.PENTATONIC_MELODY_GENRES) ? window.PENTATONIC_MELODY_GENRES : ['blues', 'funk', 'funkrock', 'reggae', 'rock', 'hardrock', 'punk', 'grunge', 'metal', 'soul'];
    const popGenres = Array.isArray(window.POP_MELODY_GENRES) ? window.POP_MELODY_GENRES : ['pop'];
    const acidGenres = Array.isArray(window.ACID_SEQUENCE_GENRES) ? window.ACID_SEQUENCE_GENRES : ['goa', 'psytrance', 'acid', 'psy', 'darkpsy'];
    const electronicGenres = Array.isArray(window.ELECTRONIC_MELODY_GENRES) ? window.ELECTRONIC_MELODY_GENRES : [
      'techno', 'hardtechno', 'minimal', 'industrial', 'dark', 'gabber', 'hardcore',
      'dubstep', 'drumandbass', 'breakbeat', 'drill', 'trance', 'house', 'deephouse',
      'techhouse', 'synthwave', 'edm', 'psytrance', 'goa', 'acid', 'trap', 'hiphop',
      'reggaeton', 'afrobeats', 'salsa', 'latin', 'world',
    ];
    const orchestralGenres = Array.isArray(window.ORCHESTRAL_MELODY_GENRES) ? window.ORCHESTRAL_MELODY_GENRES : ['classical', 'orchestral', 'cinematic', 'newage', 'ingravidez', 'nativeamerican', 'ambient', 'gypsyswing', 'balkan', 'balkanbeats', 'flamenco', 'asiandub', 'acustico', 'medieval'];
    const hasMaqam = window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function' && window.MaqamTuning.getGenreMaqamName(genre);
    if (hasMaqam && window.MAQAM_MELODY_ENABLED !== false && typeof window.MaqamMelodyGenerator !== 'undefined') return 'maqam';
    if (jazzGenres.includes(genre) && window.JAZZ_MELODY_ENABLED !== false && typeof window.JazzMelodyGenerator !== 'undefined') return 'jazz';
    if (pentaGenres.includes(genre) && window.PENTATONIC_MELODY_ENABLED !== false && typeof window.PentatonicMelodyGenerator !== 'undefined') return 'pentatonic';
    if (popGenres.includes(genre) && window.POP_MELODY_ENABLED !== false && typeof window.PopMelodyGenerator !== 'undefined') return 'pop';
    if (acidGenres.includes(genre) && window.ACID_SEQUENCE_ENABLED !== false && typeof window.AcidSequenceGenerator !== 'undefined') return 'acid';
    if (electronicGenres.includes(genre) && window.ELECTRONIC_MELODY_ENABLED !== false && typeof window.ElectronicMelodyGenerator !== 'undefined') return 'electronic';
    if (orchestralGenres.includes(genre) && window.ORCHESTRAL_MELODY_ENABLED !== false && typeof window.OrchestralMelodyGenerator !== 'undefined') return 'orchestral';
    return 'ngram';
  }

  // Densidad de percusión medida desde el patrón de batería del género (si existe).
  function measuredPercDensity(genre) {
    const bandComposer = window._autoDjBandComposer;
    const drumPatterns = bandComposer && bandComposer.DRUM_PATTERNS;
    if (!drumPatterns || !drumPatterns[genre]) return null;
    const genrePatterns = drumPatterns[genre];
    // Densidad CARACTERÍSTICA del género = media de TODAS sus secciones, no solo el
    // verse. El verse es la sección de build/intro (intencionadamente escasa); medir
    // solo ahí infra-representaba la densidad real (chorus/drop sí son densos).
    const sectionKeys = Object.keys(genrePatterns).filter((k) => genrePatterns[k] && typeof genrePatterns[k] === 'object');
    if (!sectionKeys.length) return null;
    const densities = [];
    sectionKeys.forEach((key) => {
      const section = genrePatterns[key];
      let hitCount = 0;
      let slotCount = 0;
      ['kick', 'snare', 'hihat', 'clap'].forEach((drumTrack) => {
        const steps = section[drumTrack];
        if (Array.isArray(steps)) {
          hitCount += steps.filter((step) => step).length;
          slotCount += steps.length;
        }
      });
      if (slotCount > 0) densities.push(hitCount / slotCount);
    });
    if (!densities.length) return null;
    return densities.reduce((a, b) => a + b, 0) / densities.length;
  }

  function blueprintFor(genre) {
    const genreClass = GENRE_CLASS[genre] || 'any';
    const classDefaults = CLASS_DEFAULTS[genreClass] || CLASS_DEFAULTS.any;
    const specific = GENRE_BLUEPRINT[genre] || {};
    return {
      class: genreClass,
      bpm: specific.bpm || classDefaults.bpm,
      perc: specific.perc || classDefaults.perc,
      energy: specific.energy || classDefaults.energy,
      melody: specific.melody || 'ngram',
      instruments: specific.instruments || null,
      scales: specific.scales || null,
      forbidPool: specific.forbidPool || [],
      mix: specific.mix || null,
    };
  }

  function auditOneGenre(genre) {
    const bp = blueprintFor(genre);
    const profiles = window.AUTO_COMPOSER_GENRE_PROFILES || {};
    const toneProfiles = window.AUTO_COMPOSER_TONE_PROFILES || {};
    const melodyProfiles = window.AUTO_COMPOSER_MELODY_PROFILES || {};
    const energyProfiles = window.GENRE_ENERGY_PROFILES || {};
    const genreBanks = window.AUTO_COMPOSER_GENRE_BANKS || {};
    const instrumentIdentity = window.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY || {};
    const stylePools = window.AUTO_COMPOSER_STYLE_POOLS || {};
    const allGenres = window.AUTO_COMPOSER_ALL_GENRES || [];

    const dims = {};

    // 1. EXISTE como género soportado. NO exigir entrada en GENRE_PROFILES: varios
    // géneros válidos (jazz/funk/hardrock...) toman bpm/densidad de OTRAS fuentes en
    // runtime y aun así suenan bien. La ausencia de profile no es un fallo.
    const profile = profiles[genre];
    dims.exists = (allGenres.length === 0 || allGenres.includes(genre)) ? 'ok' : 'fail';

    // 2. BPM — usar el BPM REAL de runtime (getAutoDjSimpleGenreDefaultBpm: simple-map
    // → AUTO_COMPOSER_GENRE_TEMPOS → 120), que es el que de verdad suena. Los rangos de
    // GENRE_PROFILES no sirven aquí: para varios géneros ni coinciden (techno dice
    // 146-156 ahí pero suena a 130). Fallback al midpoint del profile si la fn no está.
    let runtimeBpm = null;
    if (typeof window.getAutoDjSimpleGenreDefaultBpm === 'function') {
      const candidate = Number(window.getAutoDjSimpleGenreDefaultBpm(genre));
      if (Number.isFinite(candidate) && candidate > 0) runtimeBpm = candidate;
    }
    if (runtimeBpm == null && profile && Number.isFinite(profile.bpmMin) && Number.isFinite(profile.bpmMax)) {
      runtimeBpm = (profile.bpmMin + profile.bpmMax) / 2;
    }
    if (runtimeBpm == null) {
      dims.bpm = { status: 'skip', actual: '—', expected: `${bp.bpm[0]}-${bp.bpm[1]}` };
    } else {
      const within = runtimeBpm >= bp.bpm[0] - 4 && runtimeBpm <= bp.bpm[1] + 4;
      dims.bpm = { status: within ? 'ok' : 'fail', actual: String(Math.round(runtimeBpm)), expected: `${bp.bpm[0]}-${bp.bpm[1]}` };
    }

    // 3. PERCUSIÓN (densidad)
    const percDensity = measuredPercDensity(genre);
    if (percDensity == null) {
      dims.perc = { status: 'skip', actual: '—', expected: `${bp.perc[0]}-${bp.perc[1]}` };
    } else {
      const within = percDensity >= bp.perc[0] - 0.03 && percDensity <= bp.perc[1] + 0.06;
      dims.perc = { status: within ? 'ok' : 'warn', actual: percDensity.toFixed(2), expected: `${bp.perc[0]}-${bp.perc[1]}` };
    }

    // 4. ENERGÍA
    const energyEntry = energyProfiles[genre];
    if (energyEntry && Number.isFinite(energyEntry.energy)) {
      const within = energyEntry.energy >= bp.energy[0] - 0.05 && energyEntry.energy <= bp.energy[1] + 0.05;
      dims.energy = { status: within ? 'ok' : 'warn', actual: energyEntry.energy.toFixed(2), expected: `${bp.energy[0]}-${bp.energy[1]}` };
    } else {
      dims.energy = { status: 'skip', actual: 'neutro(1.0)', expected: `${bp.energy[0]}-${bp.energy[1]}` };
    }

    // 5. GENERADOR MELÓDICO
    const actualMelody = actualMelodyGenerator(genre);
    if (actualMelody === bp.melody) {
      dims.melody = { status: 'ok', actual: actualMelody, expected: bp.melody };
    } else if (actualMelody === 'ngram') {
      // Cae al generador genérico: FAIL si el blueprint esperaba uno idiomático,
      // OK si ya esperaba 'ngram'.
      dims.melody = { status: bp.melody === 'ngram' ? 'ok' : 'fail', actual: actualMelody, expected: bp.melody };
    } else if (bp.melody === 'ngram') {
      // Usa un generador IDIOMÁTICO donde el blueprint solo pedía 'ngram' → es una
      // mejora (nunca peor que el genérico), no una discrepancia.
      dims.melody = { status: 'ok', actual: actualMelody, expected: bp.melody };
    } else {
      // Idiomático pero distinto del esperado → discrepancia real.
      dims.melody = { status: 'warn', actual: actualMelody, expected: bp.melody };
    }

    // 6. INSTRUMENTOS idiomáticos
    if (bp.instruments) {
      const wired = new Set();
      (genreBanks[genre] || []).forEach((b) => wired.add(String(b).toLowerCase()));
      const identity = instrumentIdentity[genre];
      if (identity) {
        if (identity.primaryBank) wired.add(String(identity.primaryBank).toLowerCase());
        if (identity.fallbackPreset) wired.add(String(identity.fallbackPreset).toLowerCase());
        (identity.altPresets || []).forEach((p) => wired.add(String(p).toLowerCase()));
      }
      const matched = bp.instruments.filter((inst) => wired.has(inst.toLowerCase()));
      dims.instruments = {
        status: matched.length > 0 ? 'ok' : 'fail',
        actual: matched.length ? matched.join(',') : '(ninguno idiomático)',
        expected: bp.instruments.join('/'),
      };
    } else {
      dims.instruments = { status: 'skip', actual: '—', expected: '—' };
    }

    // 7. ESCALA preferida
    if (bp.scales) {
      const preferred = (melodyProfiles[genre] && melodyProfiles[genre].preferredScales) || [];
      const lowered = preferred.map((s) => String(s).toLowerCase());
      const matched = bp.scales.filter((s) => lowered.includes(s.toLowerCase()));
      dims.scale = {
        status: matched.length > 0 ? 'ok' : (preferred.length ? 'warn' : 'skip'),
        actual: preferred.length ? preferred.join(',') : '—',
        expected: bp.scales.join('/'),
      };
    } else {
      dims.scale = { status: 'skip', actual: '—', expected: '—' };
    }

    // 8. PUREZA del STYLE POOL (case-insensitive; los style-tokens válidos como
    // ritualDrone/acidGoa NO son "desconocidos", y hardTechno==hardtechno).
    const pool = stylePools[genre] || [];
    const allGenresLower = allGenres.map((g) => String(g).toLowerCase());
    const forbidLower = bp.forbidPool.map((g) => String(g).toLowerCase());
    const contaminants = pool.filter((neighbor) => forbidLower.includes(String(neighbor).toLowerCase()));
    const unknown = pool.filter((neighbor) => {
      const neighborLower = String(neighbor).toLowerCase();
      return allGenres.length && !allGenresLower.includes(neighborLower) && !KNOWN_STYLE_TOKENS.has(neighborLower);
    });
    if (contaminants.length) {
      dims.stylePool = { status: 'warn', actual: pool.join(','), expected: `sin: ${bp.forbidPool.join('/') || '—'}`, note: `contamina: ${contaminants.join(',')}` };
    } else if (unknown.length) {
      dims.stylePool = { status: 'warn', actual: pool.join(','), expected: 'vecinos válidos', note: `desconocido: ${unknown.join(',')}` };
    } else {
      dims.stylePool = { status: pool.length ? 'ok' : 'skip', actual: pool.join(',') || '—', expected: 'limpio' };
    }

    // 9. MEZCLA (objetivo de sidechain/comp para la clase)
    if (bp.mix) {
      const tone = toneProfiles[genre] || {};
      const issues = [];
      if (Number.isFinite(bp.mix.sidechainMax) && Number.isFinite(Number(tone.sidechain)) && Number(tone.sidechain) > bp.mix.sidechainMax) {
        issues.push(`sidechain ${tone.sidechain} > ${bp.mix.sidechainMax}`);
      }
      if (Number.isFinite(bp.mix.compMax) && Number.isFinite(Number(tone.comp)) && Number(tone.comp) > bp.mix.compMax) {
        issues.push(`comp ${tone.comp} > ${bp.mix.compMax}`);
      }
      dims.mix = { status: issues.length ? 'warn' : 'ok', actual: issues.join('; ') || 'ok', expected: JSON.stringify(bp.mix) };
    } else {
      dims.mix = { status: 'skip', actual: '—', expected: '—' };
    }

    const statusOf = (d) => (typeof d === 'string' ? d : (d && d.status) || 'skip');
    const overall = clampStatus(...Object.values(dims).map(statusOf));
    return { genre, class: bp.class, overall, dims };
  }

  function statusIcon(status) {
    return status === 'ok' ? '✓' : status === 'warn' ? '⚠' : status === 'fail' ? '✗' : '·';
  }

  function auditGenreQuality(onlyGenre) {
    if (!window.AUTO_COMPOSER_ALL_GENRES) {
      console.warn('[auditGenreQuality] AUTO_COMPOSER_ALL_GENRES no está cargado todavía.');
      return null;
    }
    const genres = onlyGenre
      ? [String(onlyGenre).toLowerCase()]
      : window.AUTO_COMPOSER_ALL_GENRES.filter((g) => g && g !== 'mixed' && g !== 'edm');

    const results = genres.map(auditOneGenre);

    if (onlyGenre) {
      const r = results[0];
      console.group(`%c[auditGenreQuality] ${r.genre} (${r.class}) → ${r.overall.toUpperCase()}`, 'font-weight:bold');
      const detail = {};
      Object.keys(r.dims).forEach((dimName) => {
        const d = r.dims[dimName];
        if (typeof d === 'string') { detail[dimName] = { status: d }; return; }
        detail[dimName] = { '': statusIcon(d.status), status: d.status, actual: d.actual, esperado: d.expected, nota: d.note || '' };
      });
      console.table(detail);
      console.groupEnd();
      return r;
    }

    // Resumen tipo matriz: una fila por género, una columna por dimensión.
    const matrix = {};
    const dimOrder = ['bpm', 'perc', 'energy', 'melody', 'instruments', 'scale', 'stylePool', 'mix'];
    results.forEach((r) => {
      const row = { '': statusIcon(r.overall) };
      dimOrder.forEach((dimName) => {
        const d = r.dims[dimName];
        row[dimName] = statusIcon(typeof d === 'string' ? d : (d && d.status) || 'skip');
      });
      matrix[r.genre] = row;
    });
    console.log('%c[auditGenreQuality] Matriz de calidad idiomática por género', 'font-weight:bold;font-size:13px');
    console.table(matrix);

    const fails = results.filter((r) => r.overall === 'fail');
    const warns = results.filter((r) => r.overall === 'warn');
    console.log(`%cFAIL (${fails.length}): ${fails.map((r) => r.genre).join(', ') || '—'}`, 'color:#c0392b');
    console.log(`%cWARN (${warns.length}): ${warns.map((r) => r.genre).join(', ') || '—'}`, 'color:#d68910');
    console.log('Detalle de un género: auditGenreQuality("ambient")');

    return { results, fails: fails.map((r) => r.genre), warns: warns.map((r) => r.genre) };
  }

  window.auditGenreQuality = auditGenreQuality;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[auditGenreQuality] cargado — ejecuta auditGenreQuality() en consola');
})();
