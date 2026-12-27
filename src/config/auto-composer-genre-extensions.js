// Extensiones de configuración del Auto-Composer por género. Movidas VERBATIM desde app.js
// (consolidación Vía B): antes app.js extendía/pisaba estas configs base de src/config con
// Object.assign al final, lo que escondía la fuente y causaba "edito la config y no pasa nada".
// Aquí corren en el MISMO punto (tras las bases, justo antes de app.js) → semántica idéntica,
// pero el override es visible en src/config. NO definen las configs base, solo las EXTIENDEN.
(function () {
  "use strict";

  Object.assign(AUTO_COMPOSER_STYLE_POOLS, {
    pop: ["house", "ambient", "rock"],
    // Descontaminado (validador auditGenreQuality): reggaeton no debe arrastrar a
    // industrial (rompe el dembow). Vecinos urbano/latinos coherentes.
    reggaeton: ["reggae", "afrobeats", "hiphop"],
    afrobeats: ["house", "reggae", "ambient"],
    metal: ["rock", "punk", "hardcore"],
    // synthwave puro: sin goa/ambient aleatorio (y se corrige el casing roto "hardTechno"
    // que nunca casaba con el id "hardtechno"). Vecinos retro/electrónicos.
    drill: ["trap", "dark", "industrial"],
    hardcore: ["punk", "metal", "rock"],
    // HipHop y Arabic - géneros compatibles para transiciones
    // Arabic mantiene su identidad: goa/trance/industrial solo tendrían sentido en un
    // modo fusión explícito, no en la rotación normal (descontaminado por el validador).
    arabic: ["arabic", "ambient"],
    // NUEVOS GÉNEROS - Style Pools (géneros compatibles para transiciones)
    psytrance: ["goa", "trance", "techno", "acid"],
    minimal: ["techno", "house", "deephouse", "techhouse"],
    techhouse: ["house", "techno", "minimal", "deephouse"],
    deephouse: ["house", "techhouse", "ambient", "lofi"],
    // OJO: los valores de esta tabla son claves de STYLE_PRESETS, NO nombres de género
    // (el comentario de arriba dice "géneros compatibles" y por eso se pobló con nombres
    // de género: applyStylePreset hace `if (!style) return` y falla en SILENCIO).
    // "hardTechno" va en camelCase; escrito en minúsculas no existía y no rotaba nunca.
    acid: ["techno", "industrial", "hardTechno", "minimal"],
    gabber: ["hardcore", "hardTechno", "industrial", "metal"],
    // Géneros de banda añadidos
    funkrock: ["rock", "punk", "metal", "hiphop"],
    grunge: ["rock", "punk", "metal", "hardcore"],
    blues: ["rock", "jazz", "funk", "soul"],
    celtic: ["celtic", "world", "ambient"],
    balkan: ["balkan", "world", "ambient"],
    balkanbeats: ["balkanbeats", "balkan", "breakbeat", "world"],
    fusion: ["breakbeat", "deephouse", "techhouse"],   // claves de STYLE_PRESETS (el guardián no admite nombres de género)
    jungle: ["jungle", "drumandbass", "raggamuffin", "breakbeat"],
    raggamuffin: ["raggamuffin", "reggae", "jungle", "dub"],

    // LOS 7 QUE NO ROTABAN DE ESTILO JAMÁS (auditoría 2026-08-12). Sus pools eran 100%
    // nombres de GÉNERO y applyStylePreset hace `if (!style) return`: no-op silencioso, y el
    // AutoDJ resetea el cooldown y suma la acción igual, así que se creía que había cambiado
    // de estilo. Solo existen 19 STYLE_PRESETS y sus claves son las de abajo.
    //
    // CRITERIO, y es medible, no de gusto: un preset trae BPM, swing, sidechain, PATRONES y
    // canales de golpe, así que solo vale si su bpm cae DENTRO del rango del género en
    // AUTO_COMPOSER_GENRE_TEMPOS — si no, la rotación se llevaría el tempo por delante.
    // De los compatibles se eligen los dos de carácter más cercano. PENDIENTE OÍR: el
    // encaje de BPM está comprobado; el de timbre y patrón hay que juzgarlo de oído.
    breakbeat: ["breakbeat", "electro"],      // 130-150 · su propio preset, que era el único que le faltaba
    trap: ["ritualDrone", "electro"],         // 130-150 · oscuro y espacioso antes que duro
    hiphop: ["rock", "ambient"],              // 85-115 · los dos únicos compatibles; el boom-bap sampleaba breaks de banda
    gypsyswing: ["ska", "rock"],              // 100-220 · acústicos con empuje; ska aporta el upstroke y el swing
    asiandub: ["goa", "psytrance"],           // 145-172 · lo hipnótico-oriental es lo más cercano a su dub de breaks
    synthwave: ["deephouse", "ambient"],      // 88-124 · sintético cálido, nunca duro
    edm: ["electro", "techhouse"],            // 124-132 · club de anthem
  });

  Object.assign(AUTO_COMPOSER_GENRE_PROFILES, {
    pop: {
      bpmMin: 96, bpmMax: 124, chaosMin: 0.12, chaosMax: 0.34, mutateBase: 0.16, fillBase: 0.22, randomTrackBase: 0.14, styleBase: 0.2, instrumentBase: 0.64,
      presets: ["piano-grand", "organ", "lead", "violin"], chordModes: ["major", "maj7", "sus2", "off"], arpRates: ["off", "1/8"], octaves: [4, 5],
      roots: [48, 50, 52, 55, 57], intervals: [0, 2, 4, 5, 7, 9, 11, 12], density: 0.48, reverbMin: 0.16, reverbMax: 0.36,
      instrumentFx: { dirt: 0.1, fold: 0.08, crush: 0.04, ring: 0.06, disperse: 0.24, glide: 0.03, lfoRate: 1.8, lfoDepth: 0.14, spread: 18 },
    },
    reggaeton: {
      bpmMin: 86, bpmMax: 104, chaosMin: 0.18, chaosMax: 0.46, mutateBase: 0.24, fillBase: 0.26, randomTrackBase: 0.2, styleBase: 0.22, instrumentBase: 0.54,
      presets: ["sub", "guitar", "organ", "lead"], chordModes: ["minor", "off", "sus2"], arpRates: ["off", "1/8"], octaves: [3, 4],
      roots: [36, 38, 41, 43, 45], intervals: [0, 3, 5, 7, 10, 12], density: 0.5, reverbMin: 0.1, reverbMax: 0.24,
      instrumentFx: { dirt: 0.22, fold: 0.14, crush: 0.1, ring: 0.09, disperse: 0.14, glide: 0.02, lfoRate: 2.2, lfoDepth: 0.16, spread: 12 },
    },
    afrobeats: {
      bpmMin: 96, bpmMax: 116, chaosMin: 0.14, chaosMax: 0.4, mutateBase: 0.2, fillBase: 0.26, randomTrackBase: 0.18, styleBase: 0.2, instrumentBase: 0.58,
      presets: ["guitar", "organ", "flute", "lead"], chordModes: ["major", "mixolydian", "off"], arpRates: ["off", "1/8"], octaves: [3, 4, 5],
      roots: [36, 41, 43, 45, 48], intervals: [0, 2, 4, 7, 9, 12], density: 0.54, reverbMin: 0.14, reverbMax: 0.3,
      instrumentFx: { dirt: 0.12, fold: 0.08, crush: 0.06, ring: 0.08, disperse: 0.18, glide: 0.02, lfoRate: 2.0, lfoDepth: 0.14, spread: 16 },
    },
    metal: {
      bpmMin: 120, bpmMax: 176, chaosMin: 0.22, chaosMax: 0.58, mutateBase: 0.28, fillBase: 0.32, randomTrackBase: 0.24, styleBase: 0.3, instrumentBase: 0.52,
      presets: ["guitar", "infernalbass", "sub", "organ"], chordModes: ["minor", "off", "sus2"], arpRates: ["off"], octaves: [2, 3, 4],
      roots: [33, 35, 36, 38, 41], intervals: [0, 3, 5, 7, 10], density: 0.56, reverbMin: 0.08, reverbMax: 0.22,
      instrumentFx: { dirt: 0.48, fold: 0.34, crush: 0.2, ring: 0.14, disperse: 0.1, glide: 0.01, lfoRate: 3.8, lfoDepth: 0.22, spread: 10 },
    },
    synthwave: {
      bpmMin: 88, bpmMax: 124, chaosMin: 0.16, chaosMax: 0.38, mutateBase: 0.22, fillBase: 0.2, randomTrackBase: 0.2, styleBase: 0.24, instrumentBase: 0.68,
      presets: ["supersaw", "lead", "pad", "flute"], chordModes: ["minor", "maj7", "sus2"], arpRates: ["1/8", "off"], octaves: [4, 5],
      roots: [45, 48, 50, 52, 55], intervals: [0, 2, 3, 5, 7, 9, 10, 12], density: 0.5, reverbMin: 0.2, reverbMax: 0.44,
      instrumentFx: { dirt: 0.16, fold: 0.1, crush: 0.06, ring: 0.1, disperse: 0.34, glide: 0.04, lfoRate: 2.6, lfoDepth: 0.24, spread: 22 },
    },
    drill: {
      bpmMin: 130, bpmMax: 150, chaosMin: 0.2, chaosMax: 0.54, mutateBase: 0.26, fillBase: 0.22, randomTrackBase: 0.28, styleBase: 0.24, instrumentBase: 0.5,
      presets: ["sub", "infernalbass", "bell", "lead"], chordModes: ["minor", "phrygian", "off"], arpRates: ["off", "1/8"], octaves: [2, 3, 4],
      roots: [33, 35, 36, 38, 40], intervals: [0, 1, 3, 5, 7, 10], density: 0.46, reverbMin: 0.08, reverbMax: 0.22,
      instrumentFx: { dirt: 0.28, fold: 0.18, crush: 0.14, ring: 0.12, disperse: 0.1, glide: 0.02, lfoRate: 2.8, lfoDepth: 0.16, spread: 11 },
    },
    hardcore: {
      bpmMin: 150, bpmMax: 200, chaosMin: 0.26, chaosMax: 0.65, mutateBase: 0.32, fillBase: 0.36, randomTrackBase: 0.28, styleBase: 0.32, instrumentBase: 0.48,
      presets: ["guitar", "infernalbass", "sub", "lead"], chordModes: ["minor", "off", "sus2"], arpRates: ["off", "1/16"], octaves: [2, 3, 4],
      roots: [33, 36, 38, 40, 43], intervals: [0, 3, 5, 6, 7, 10], density: 0.58, reverbMin: 0.06, reverbMax: 0.18,
      instrumentFx: { dirt: 0.55, fold: 0.38, crush: 0.24, ring: 0.16, disperse: 0.06, glide: 0.01, lfoRate: 4.2, lfoDepth: 0.26, spread: 8 },
    },
    arabic: {
      bpmMin: 90, bpmMax: 130, chaosMin: 0.12, chaosMax: 0.38, mutateBase: 0.18, fillBase: 0.16, randomTrackBase: 0.14, styleBase: 0.2, instrumentBase: 0.7,
      presets: ["flute", "organ", "lead", "bell"], chordModes: ["minor", "phrygian", "off"], arpRates: ["off", "1/8"], octaves: [4, 5],
      roots: [48, 50, 53, 55, 57], intervals: [0, 1, 4, 5, 7, 8, 11], density: 0.55, reverbMin: 0.22, reverbMax: 0.48,
      instrumentFx: { dirt: 0.08, fold: 0.05, crush: 0.02, ring: 0.15, disperse: 0.4, glide: 0.08, lfoRate: 1.8, lfoDepth: 0.28, spread: 24 },
    },
    // Folk atlántico: raíces en RE/SOL/LA (las tonalidades de sesión por las gaitas y
    // el fiddle); intervalos dóricos; densidad alta (las tunes celtas son corrientes de
    // corcheas); poca suciedad, reverb amplio (sala/iglesia de piedra).
    celtic: {
      bpmMin: 92, bpmMax: 138, chaosMin: 0.12, chaosMax: 0.36, mutateBase: 0.18, fillBase: 0.2, randomTrackBase: 0.16, styleBase: 0.2, instrumentBase: 0.68,
      presets: ["flute", "violin", "accordion", "lead"], chordModes: ["sus2", "minor", "major", "off"], arpRates: ["off", "1/8"], octaves: [4, 5],
      roots: [50, 55, 57, 52, 62], intervals: [0, 2, 3, 5, 7, 9, 10, 12], density: 0.64, reverbMin: 0.2, reverbMax: 0.46,
      instrumentFx: { dirt: 0.06, fold: 0.04, crush: 0.02, ring: 0, disperse: 0.3, glide: 0.04, lfoRate: 1.6, lfoDepth: 0.18, spread: 22 },
    },
    balkan: {
      bpmMin: 104, bpmMax: 152, chaosMin: 0.16, chaosMax: 0.42, mutateBase: 0.2, fillBase: 0.24, randomTrackBase: 0.18, styleBase: 0.22, instrumentBase: 0.7,
      presets: ["accordion", "violin", "flute", "lead"], chordModes: ["minor", "phrygian", "off"], arpRates: ["off", "1/8"], octaves: [4, 5],
      roots: [50, 55, 57, 52, 45], intervals: [0, 2, 3, 5, 7, 8, 11], density: 0.7, reverbMin: 0.18, reverbMax: 0.42,
      instrumentFx: { dirt: 0.08, fold: 0.05, crush: 0.02, ring: 0, disperse: 0.3, glide: 0.05, lfoRate: 1.8, lfoDepth: 0.16, spread: 20 },
    },
    // TIMBRE PROPIO (2026-07-27, auditoría de los étnicos). Los tres NO tenían entrada
    // aquí, así que su cadena de síntesis salía del fallback genérico — y son géneros de
    // violín, clarinete, acordeón y oud. balkan y arabic sí la tenían; estos tres no.
    fusion: {
      bpmMin: 104, bpmMax: 138, instrumentBase: 0.7,
      // roots FALTABAN (sonda song-variety 2026-08-25: tónica=1 — las DIEZ canciones en la
      // misma clave; el pool de rotación de tónica sale de aquí). Cinco tónicas en el rango
      // grave-medio del electro-funk. intervals = el dórico de su fila del SCALE_MAP.
      roots: [45, 50, 52, 55, 57], intervals: [0, 2, 3, 5, 7, 9, 10], density: 0.72, reverbMin: 0.14, reverbMax: 0.34,
      presets: ["lead", "pluck", "supersaw"], chordModes: ["minor", "min7", "dom7"], octaves: [3, 4],
      // Electro-funk: suciedad moderada de circuito (más que un acústico, menos que un
      // electrónico duro) — los metales y el clavinet reales ponen el resto del carácter.
      instrumentFx: { dirt: 0.14, fold: 0.04, crush: 0.03, ring: 0, disperse: 0.24, glide: 0.04, lfoRate: 4.5, lfoDepth: 0.14, spread: 26 }
    },
    balkanbeats: {
      bpmMin: 128, bpmMax: 165, instrumentBase: 0.68,
      presets: ["accordion", "violin", "clarinet", "lead"], chordModes: ["minor", "phrygian", "off"], octaves: [4, 5],
      // Fusión: SÍ lleva algo de suciedad (base breakbeat), pero una fracción de la de un
      // electrónico puro. El fold y el crush altos convierten un clarinete en un pato.
      instrumentFx: { dirt: 0.16, fold: 0.06, crush: 0.04, ring: 0, disperse: 0.30, glide: 0.03, lfoRate: 5.2, lfoDepth: 0.16, spread: 30 }
    },
    gypsyswing: {
      bpmMin: 110, bpmMax: 145, instrumentBase: 0.72,
      presets: ["violin", "clarinet", "guitar", "accordion"], chordModes: ["minor", "min7", "dom7"], octaves: [4, 5],
      // Jazz manouche ACÚSTICO: cero crush, cero ring. El lfoRate alto con profundidad
      // marcada es el vibrato rápido del violín gitano, que es su firma más reconocible.
      // Ajustado tras medir: con estos valores salía GEMELO de salsa (distancia 0.33),
      // porque escribí los dos con el mismo criterio de "acústico sin fold ni crush". Pero
      // un manouche son TRES O CUATRO músicos en una sala pequeña y la salsa es una
      // orquesta con metales: de ahí spread 18 frente a 26 y disperse 0.14 frente a 0.22.
      // Y el vibrato del violín gitano es lo más marcado del estilo — lfoDepth 0.30, el
      // más alto del catálogo acústico.
      instrumentFx: { dirt: 0.07, fold: 0.02, crush: 0, ring: 0, disperse: 0.14, glide: 0.05, lfoRate: 6.2, lfoDepth: 0.30, spread: 18 }
    },
    asiandub: {
      bpmMin: 140, bpmMax: 175, instrumentBase: 0.66,
      presets: ["oud", "lead", "sub", "reese"], chordModes: ["minor", "phrygian", "off"], octaves: [3, 4],
      // El dub SÍ lleva procesado (es media identidad del género), pero con movimiento
      // LENTO y mucho espacio: lfoRate bajo y spread ancho = el eco de sala del dub.
      instrumentFx: { dirt: 0.20, fold: 0.08, crush: 0.06, ring: 0.03, disperse: 0.34, glide: 0.05, lfoRate: 2.6, lfoDepth: 0.24, spread: 38 }
    },
    // NUEVOS GÉNEROS
    psytrance: {
      bpmMin: 138, bpmMax: 148, chaosMin: 0.25, chaosMax: 0.55, mutateBase: 0.3, fillBase: 0.28, randomTrackBase: 0.22, styleBase: 0.3, instrumentBase: 0.52,
      presets: ["supersaw", "lead", "acid", "sub"], chordModes: ["minor", "phrygian", "off"], arpRates: ["1/16", "1/8"], octaves: [3, 4, 5],
      roots: [36, 38, 41, 43, 45], intervals: [0, 1, 3, 5, 7, 10, 12], density: 0.62, reverbMin: 0.18, reverbMax: 0.42,
      instrumentFx: { dirt: 0.32, fold: 0.24, crush: 0.16, ring: 0.22, disperse: 0.28, glide: 0.05, lfoRate: 4.5, lfoDepth: 0.38, spread: 14 },
    },
    breakbeat: {
      bpmMin: 120, bpmMax: 140, chaosMin: 0.32, chaosMax: 0.68, mutateBase: 0.38, fillBase: 0.35, randomTrackBase: 0.32, styleBase: 0.34, instrumentBase: 0.48,
      presets: ["sub", "lead", "guitar", "organ"], chordModes: ["minor", "off", "sus2"], arpRates: ["off", "1/8"], octaves: [3, 4],
      roots: [36, 38, 40, 43, 45], intervals: [0, 3, 5, 7, 10, 12], density: 0.54, reverbMin: 0.12, reverbMax: 0.32,
      instrumentFx: { dirt: 0.26, fold: 0.18, crush: 0.12, ring: 0.14, disperse: 0.2, glide: 0.03, lfoRate: 3.2, lfoDepth: 0.22, spread: 12 },
    },
    minimal: {
      bpmMin: 120, bpmMax: 130, chaosMin: 0.08, chaosMax: 0.28, mutateBase: 0.12, fillBase: 0.1, randomTrackBase: 0.1, styleBase: 0.14, instrumentBase: 0.38,
      presets: ["sub", "lead", "organ"], chordModes: ["off", "minor"], arpRates: ["off", "1/16"], octaves: [3, 4],
      roots: [36, 38, 41, 43], intervals: [0, 3, 5, 7, 10], density: 0.32, reverbMin: 0.24, reverbMax: 0.48,
      instrumentFx: { dirt: 0.08, fold: 0.04, crush: 0.02, ring: 0.06, disperse: 0.36, glide: 0.02, lfoRate: 1.4, lfoDepth: 0.12, spread: 20 },
    },
    techhouse: {
      bpmMin: 122, bpmMax: 128, chaosMin: 0.18, chaosMax: 0.42, mutateBase: 0.22, fillBase: 0.24, randomTrackBase: 0.2, styleBase: 0.24, instrumentBase: 0.52,
      presets: ["sub", "organ", "lead", "supersaw"], chordModes: ["minor", "off", "sus2"], arpRates: ["off", "1/8"], octaves: [3, 4],
      roots: [36, 38, 41, 43, 45], intervals: [0, 3, 5, 7, 10, 12], density: 0.48, reverbMin: 0.14, reverbMax: 0.34,
      instrumentFx: { dirt: 0.18, fold: 0.12, crush: 0.08, ring: 0.1, disperse: 0.22, glide: 0.02, lfoRate: 2.4, lfoDepth: 0.18, spread: 14 },
    },
    deephouse: {
      bpmMin: 118, bpmMax: 124, chaosMin: 0.1, chaosMax: 0.32, mutateBase: 0.16, fillBase: 0.18, randomTrackBase: 0.14, styleBase: 0.18, instrumentBase: 0.58,
      presets: ["organ", "pad", "sub", "flute"], chordModes: ["minor", "maj7", "sus2"], arpRates: ["off"], octaves: [3, 4, 5],
      roots: [36, 41, 43, 45, 48], intervals: [0, 2, 3, 5, 7, 9, 10, 12], density: 0.44, reverbMin: 0.26, reverbMax: 0.52,
      instrumentFx: { dirt: 0.08, fold: 0.06, crush: 0.02, ring: 0.08, disperse: 0.42, glide: 0.04, lfoRate: 1.6, lfoDepth: 0.16, spread: 24 },
    },
    acid: {
      bpmMin: 130, bpmMax: 145, chaosMin: 0.22, chaosMax: 0.52, mutateBase: 0.28, fillBase: 0.26, randomTrackBase: 0.24, styleBase: 0.28, instrumentBase: 0.46,
      presets: ["acid", "sub", "lead", "infernalbass"], chordModes: ["off", "minor"], arpRates: ["1/16", "1/8"], octaves: [2, 3, 4],
      roots: [33, 36, 38, 40, 43], intervals: [0, 3, 5, 7, 10, 12], density: 0.56, reverbMin: 0.1, reverbMax: 0.26,
      instrumentFx: { dirt: 0.38, fold: 0.28, crush: 0.18, ring: 0.16, disperse: 0.12, glide: 0.06, lfoRate: 5.2, lfoDepth: 0.42, spread: 10 },
    },
    gabber: {
      bpmMin: 160, bpmMax: 200, chaosMin: 0.35, chaosMax: 0.72, mutateBase: 0.42, fillBase: 0.38, randomTrackBase: 0.34, styleBase: 0.38, instrumentBase: 0.42,
      presets: ["infernalbass", "sub", "guitar"], chordModes: ["off", "minor"], arpRates: ["off"], octaves: [2, 3],
      roots: [33, 36, 38, 40], intervals: [0, 3, 5, 7, 10], density: 0.64, reverbMin: 0.04, reverbMax: 0.14,
      instrumentFx: { dirt: 0.72, fold: 0.52, crush: 0.38, ring: 0.22, disperse: 0.04, glide: 0.01, lfoRate: 6.8, lfoDepth: 0.32, spread: 6 },
    },
    // HipHop: grooves definidos, 808 bass pesado, samples soul, BPM medio-bajo
    hiphop: {
      // loudnessComp movido a TONE_PROFILE_EXTENSIONS: aquí caía en GENRE_PROFILES y
      // el lector mira TONE_PROFILES, así que no se aplicaba nunca.
      bpmMin: 85, bpmMax: 115, chaosMin: 0.12, chaosMax: 0.36, mutateBase: 0.18, fillBase: 0.22, randomTrackBase: 0.16, styleBase: 0.2, instrumentBase: 0.56,
      presets: ["sub", "organ", "bell", "lead"], chordModes: ["minor", "maj7", "off"], arpRates: ["off"], octaves: [2, 3, 4],
      roots: [33, 36, 38, 41, 43], intervals: [0, 3, 5, 7, 10, 12], density: 0.42, reverbMin: 0.12, reverbMax: 0.28,
      instrumentFx: { dirt: 0.18, fold: 0.12, crush: 0.22, ring: 0.08, disperse: 0.16, glide: 0.03, lfoRate: 1.8, lfoDepth: 0.14, spread: 14 },
    },
    // Funk Rock: alternativo funky, californiano, crossover y funk metal de bajo - groove pesado con funk
    funkrock: {
      bpmMin: 95, bpmMax: 125, chaosMin: 0.2, chaosMax: 0.48, mutateBase: 0.26, fillBase: 0.3, randomTrackBase: 0.22, styleBase: 0.28, instrumentBase: 0.54,
      presets: ["guitar", "sub", "organ", "lead"], chordModes: ["minor", "mixolydian", "off"], arpRates: ["off"], octaves: [2, 3, 4],
      roots: [36, 38, 40, 43, 45], intervals: [0, 3, 5, 7, 10, 12], density: 0.52, reverbMin: 0.1, reverbMax: 0.26,
      instrumentFx: { dirt: 0.32, fold: 0.22, crush: 0.12, ring: 0.1, disperse: 0.14, glide: 0.02, lfoRate: 2.4, lfoDepth: 0.18, spread: 12 },
    },
    // Grunge: el de Seattle de principios de los 90 - distorsión sucia, dinámicas extremas
    grunge: {
      bpmMin: 100, bpmMax: 140, chaosMin: 0.18, chaosMax: 0.52, mutateBase: 0.24, fillBase: 0.28, randomTrackBase: 0.2, styleBase: 0.26, instrumentBase: 0.5,
      presets: ["guitar", "sub", "infernalbass", "lead"], chordModes: ["minor", "off", "sus2"], arpRates: ["off"], octaves: [2, 3, 4],
      roots: [33, 36, 38, 40, 43], intervals: [0, 3, 5, 7, 10, 12], density: 0.48, reverbMin: 0.12, reverbMax: 0.32,
      instrumentFx: { dirt: 0.42, fold: 0.28, crush: 0.16, ring: 0.12, disperse: 0.18, glide: 0.02, lfoRate: 2.2, lfoDepth: 0.16, spread: 10 },
    },
    // Blues: eléctrico, Texas shuffle, blues rock británico y Chicago - swing, shuffle, expresivo
    // bpmMax 100: el shuffle creíble vive en 70-100; a 110-120 sonaba a rockabilly.
    blues: {
      // loudnessComp movido a TONE_PROFILE_EXTENSIONS: aquí caía en GENRE_PROFILES y
      // el lector mira TONE_PROFILES, así que no se aplicaba nunca.
      bpmMin: 70, bpmMax: 100, chaosMin: 0.1, chaosMax: 0.32, mutateBase: 0.16, fillBase: 0.2, randomTrackBase: 0.14, styleBase: 0.18, instrumentBase: 0.62,
      presets: ["guitar", "organ", "piano-grand", "lead"], chordModes: ["minor", "mixolydian", "maj7"], arpRates: ["off"], octaves: [3, 4, 5],
      roots: [36, 41, 43, 45, 48], intervals: [0, 3, 5, 7, 10, 12], density: 0.42, reverbMin: 0.18, reverbMax: 0.4,
      instrumentFx: { dirt: 0.24, fold: 0.14, crush: 0.06, ring: 0.08, disperse: 0.28, glide: 0.04, lfoRate: 1.6, lfoDepth: 0.14, spread: 16 },
    },
  });

  // PERFILES INCOMPLETOS QUE TIRABAN EL MOTOR (2026-07-31). Las tres entradas del
  // "timbre propio" del 07-27 (balkanbeats/gypsyswing/asiandub) se escribieron con la
  // vista en instrumentFx y SIN los campos musicales que el resto sí lleva (reverbMin/
  // Max, roots, intervals, density, arpRates…). Como el Object.assign de arriba
  // REEMPLAZA la entrada entera, esas tres quedaron como perfil completo →
  // applyAutoComposerInstrumentLayer computaba NaN con el reverb y el arranque del
  // género PETABA con "AudioParam non-finite" (cazado por el barrido de calibración:
  // los 3 géneros con las 2 pasadas muertas — y en vivo, un throw en cada entrada al
  // género, que encaja con el histórico "balcánica nunca ha sonado bien"). Se
  // completan los campos AUSENTES heredando del hermano musical más cercano; lo
  // escrito a mano manda siempre.
  const COMPLETAR_PERFIL_DESDE = { balkanbeats: "breakbeat", asiandub: "drumandbass", gypsyswing: "jazz" };
  for (const [generoIncompleto, hermanoMusical] of Object.entries(COMPLETAR_PERFIL_DESDE)) {
    const perfilPropio = AUTO_COMPOSER_GENRE_PROFILES[generoIncompleto];
    const perfilHermano = AUTO_COMPOSER_GENRE_PROFILES[hermanoMusical] || AUTO_COMPOSER_GENRE_PROFILES.mixed;
    if (!perfilPropio || !perfilHermano) continue;
    for (const [campo, valorHeredado] of Object.entries(perfilHermano)) {
      if (perfilPropio[campo] === undefined) perfilPropio[campo] = valorHeredado;
    }
  }

  // LAS TÓNICAS DEL CLUB (2026-12-22, 64 géneros × 4 canciones: el 85 % en Do, Re, Fa, Sol o La). Cada género sorteaba
  // entre cuatro o cinco teclas blancas, casi las mismas en todos. En el club nadie toca una guitarra con sus acordes
  // cómodos: se rellenan los huecos ENTRE la más grave y la más aguda que el género ya usaba, así el bajo no sale de su
  // zona. Dentro de la canción no cambia nada (un tema de club vive en su tónica; ver evolvePhraseRoot).
  // Trance y psytrance no ganan Do# ni Mib: su bajo rodante pierde peso ahí (ver TONALIDADES DEL RODANTE en goa, que
  // conserva las suyas). Las tablas de roots de arriba siguen siendo el RANGO de cada género.
  const CLUB_CON_TODAS_LAS_TONICAS = ['techno', 'hardtechno', 'industrial', 'minimal', 'acid', 'gabber', 'hardcore', 'house',
    'deephouse', 'techhouse', 'edm', 'trance', 'psytrance', 'drumandbass', 'dnb', 'jungle', 'dubstep', 'breakbeat'];
  const SIN_PESO_EN_EL_RODANTE = { trance: [1, 3], psytrance: [1, 3] };
  for (const generoDeClub of CLUB_CON_TODAS_LAS_TONICAS) {
    const perfilDeClub = AUTO_COMPOSER_GENRE_PROFILES[generoDeClub];
    if (!perfilDeClub || !Array.isArray(perfilDeClub.roots) || perfilDeClub.roots.length < 2) continue;
    const masGrave = Math.min(...perfilDeClub.roots);
    const clasesFuera = SIN_PESO_EN_EL_RODANTE[generoDeClub] || [];
    perfilDeClub.roots = Array.from({ length: Math.max(...perfilDeClub.roots) - masGrave + 1 }, (_, paso) => masGrave + paso)
      .filter((tonica) => !clasesFuera.includes(tonica % 12));
  }

  // OJO: NO usar Object.assign(AUTO_COMPOSER_TONE_PROFILES, {...}) directo — eso REEMPLAZA
  // la entrada entera por género (Object.assign es shallow), así que las extensiones de solo
  // loudnessComp (classical/rock/house) BORRARÍAN el resto del perfil (kick/snare/drive/...)
  // ya construido por auto-composer-profiles.js. Se mergea campo a campo en su lugar.
  const TONE_PROFILE_EXTENSIONS = {
    // LOUDNESS por género (medido con probeGenreSound): estos sonaban 13-18 dB por debajo
    // de la referencia (arabic ~-21 LUFS) porque no tenían compensación y el lazo de loudness
    // solo BAJA (nunca sube). loudnessComp sube su bus de música de forma estable (cap +3.5 dB;
    // no cierra del todo la brecha estructural por densidad, pero la reduce mucho). El lazo
    // por medidor sigue protegiendo de saturación encima. Calibrado por la sonda de audio.
    classical: { loudnessComp: 1.35 },
    rock: { loudnessComp: 1.28 },
    house: { loudnessComp: 1.2 },
    // ACÚSTICOS SILENCIOSOS SIN COMPENSAR (mezcla 07-20, sonda eval:render): jazz medía
    // -24.4 LUFS (susurro) y soul -16.6 — 10+ dB bajo el resto y "de canción en canción
    // el volumen baja de golpe". No tenían loudnessComp (blues/hiphop sí, inline). Son
    // dinámicos (target -14, no -10) → compensación MODERADA que sube su bus sin comerse
    // el crest (el brickwall + el lazo por medidor protegen de saturación encima). jazz
    // el más flojo (crest 15 = mucho aire) recibe más; los ya comprimidos, menos.
    jazz: { loudnessComp: 1.32 },
    soul: { loudnessComp: 1.2 },
    funk: { loudnessComp: 1.18 },
    bossanova: { loudnessComp: 1.28 },
    flamenco: { loudnessComp: 1.2 },
    world: { loudnessComp: 1.18 },
    newage: { loudnessComp: 1.24 },
    chillout: { loudnessComp: 1.2 },
    lofi: { loudnessComp: 1.18 },
    ambient: { loudnessComp: 1.22 },
    pop: {
      kick: 6800, snare: 7000, hihat: 9600, bass: 1700, clap: 7600, drive: 10, fuzz: 0.08,
      swing: 0.12, humanize: 0.07, sidechain: 0.36, sidechainSource: "kick",
      eqLow: 1, eqMid: 1, eqHigh: 1.5, busDrums: 0.86, busMusic: 0.86,
      freeverb: { enabled: true, roomSize: 0.64, damping: 0.3, wet: 0.24, dry: 0.76 },
      delayMix: 0.18, comp: 0.44, channelVols: { kick: 0.76, snare: 0.70, hihat: 0.56, bass: 0.70, clap: 0.62 },
    },
    reggaeton: {
      kick: 7600, snare: 6600, hihat: 9200, bass: 1200, clap: 7000, drive: 13, fuzz: 0.12,
      swing: 0.18, humanize: 0.08, sidechain: 0.42, sidechainSource: "kick",
      eqLow: 2, eqMid: -0.5, eqHigh: 1, busDrums: 0.86, busMusic: 0.84,
      freeverb: { enabled: true, roomSize: 0.5, damping: 0.36, wet: 0.16, dry: 0.84 },
      delayMix: 0.12, comp: 0.5, channelVols: { kick: 0.82, snare: 0.62, hihat: 0.60, bass: 0.78, clap: 0.58 },
    },
    afrobeats: {
      kick: 6400, snare: 6200, hihat: 9000, bass: 1500, clap: 6800, drive: 9, fuzz: 0.08,
      swing: 0.22, humanize: 0.11, sidechain: 0.28, sidechainSource: "kick",
      eqLow: 1, eqMid: 0.5, eqHigh: 1, busDrums: 0.86, busMusic: 0.86,
      freeverb: { enabled: true, roomSize: 0.62, damping: 0.3, wet: 0.22, dry: 0.78 },
      delayMix: 0.16, comp: 0.4, channelVols: { kick: 0.72, snare: 0.60, hihat: 0.62, bass: 0.74, clap: 0.56 },
    },
    // LA DISTORSIÓN ESTABA EN EL SITIO EQUIVOCADO (2026-08-30, el usuario: "metal suena a
    // rayos, guitarras motosierra y sin estilo ni sonido correcto").
    // Metal llevaba drive 16 y fuzz 0,16 en el MÁSTER — el drive más alto del catálogo, por
    // encima incluso de fusión (8), que ya se consideraba excesivo — con saturación tipo
    // "fuzz" encima. Eso satura la canción ENTERA en un solo punto, que es exactamente lo
    // que inserts-por-genero.js dice que no hay que hacer: comprime todo junto y lo que se
    // gana en fuerza se pierde en definición. De ahí el zumbido sin cuerpo ni ataque: no es
    // un ampli, es un bus reventado, y con él se van también la caja y los platos.
    // Un metal moderno es high-gain APRETADO en la guitarra y un máster limpio que solo
    // pega el conjunto. El drive baja a 9 (sigue siendo de los altos: el género es sucio),
    // el fuzz global casi desaparece, y la suciedad se muda a las guitarras, que es donde
    // se oye como distorsión y no como mugre (ver INSERTS_POR_GENERO.metal).
    // DRIVE 9 → 4,5 (2026-12-16, «a power y thrash les falta chispa»). Con el muro de guitarras graves y el doble bombo,
    // el waveshaper del máster aplastaba los medios contra el grave: medido en thrash s7 (60 s) frente al bus antes del
    // máster, −4/−5 dB entre 500 Hz y 4 kHz; con la mitad, 1 kHz −15,3 → −12,4, 2 kHz −14,2 → −10,9 y 4 kHz −16,5 → −12,9
    // (las tres ya en el rango de las 8 referencias), golpe −4,6 → −5,8 (refs −5,8) y 1,3 dB menos de volumen.
    // CORRECCIÓN (2026-12-17): ESA MEDIDA ERA RUIDO. Este drive casi no suena: gain-staging.js lo recorta cada compás a
    // 0,7 en un deslizador de 0-30 (paso 1 → queda en 1), así que solo vive hasta el compás siguiente. Y thrash s7 sale
    // «claro» u «oscuro» (±4-5 dB en medios/agudos) con el mismo código. Ver AUTO_DJ_SAFE_LIMITS en gain-staging.js.
    metal: {
      kick: 8400, snare: 7800, hihat: 9800, bass: 1100, clap: 7600, drive: 4.5, fuzz: 0.05,
      swing: 0.1, humanize: 0.12, sidechain: 0.24, sidechainSource: "kick",
      eqLow: 2, eqMid: 1.0, eqHigh: 1.0, busDrums: 0.88, busMusic: 0.82,
      freeverb: { enabled: false, roomSize: 0.38, damping: 0.52, wet: 0.1, dry: 0.9 },
      delayMix: 0.06, comp: 0.58, channelVols: { kick: 0.84, snare: 0.78, hihat: 0.52, bass: 0.80, clap: 0.54 },
    },
    synthwave: {
      kick: 6200, snare: 6600, hihat: 9200, bass: 1800, clap: 7600, drive: 11, fuzz: 0.1,
      swing: 0.08, humanize: 0.06, sidechain: 0.5, sidechainSource: "kick",   // 0,34→0,5 (2026-09-08): el pump contra el bombo es la respiración del synthwave (el techo scMax subió a la par)
      eqLow: 1, eqMid: 1.0, eqHigh: 1.8, busDrums: 0.86, busMusic: 0.86,
      freeverb: { enabled: true, roomSize: 0.78, damping: 0.24, wet: 0.3, dry: 0.7 },
      delayMix: 0.24, comp: 0.42, channelVols: { kick: 0.68, snare: 0.64, hihat: 0.56, bass: 0.72, clap: 0.58 },
    },
    drill: {
      kick: 8000, snare: 7000, hihat: 9800, bass: 1000, clap: 6400, drive: 14, fuzz: 0.14,
      swing: 0.16, humanize: 0.05, sidechain: 0.46, sidechainSource: "kick",
      eqLow: 2.2, eqMid: -1, eqHigh: 0.8, busDrums: 0.86, busMusic: 0.82,
      freeverb: { enabled: false, roomSize: 0.44, damping: 0.44, wet: 0.12, dry: 0.88 },
      delayMix: 0.1, comp: 0.54, channelVols: { kick: 0.82, snare: 0.66, hihat: 0.68, bass: 0.84, clap: 0.54 },
    },
    hardcore: {
      kick: 9000, snare: 8200, hihat: 10200, bass: 1050, clap: 7800, drive: 8, fuzz: 0.08,
      swing: 0.1, humanize: 0.14, sidechain: 0.22, sidechainSource: "kick",
      eqLow: 2.2, eqMid: 1.0, eqHigh: 1.5, busDrums: 0.88, busMusic: 0.82,
      freeverb: { enabled: false, roomSize: 0.32, damping: 0.58, wet: 0.1, dry: 0.9 },
      // MEZCLA: hihat/clap subidos (0.62→0.82 / 0.66→0.84) — el usuario "apenas oía la
      // percusión que no es kick" (enterrada bajo el kick distorsionado). + lead/instrument
      // CAPADOS bajos (0.56): el lead salía "muy alto" porque no tenían entrada propia y
      // caían al default. El kick manda, pero ahora el hi-hat/clap cortan y el lead no tapa.
      delayMix: 0.04, comp: 0.56, channelVols: { kick: 0.86, snare: 0.84, hihat: 0.82, bass: 0.80, clap: 0.84, instrument: 0.56, lead: 0.56 },
    },
    arabic: {
      kick: 5200, snare: 4800, hihat: 7600, bass: 1400, clap: 5400, drive: 7, fuzz: 0.04,
      swing: 0.2, humanize: 0.1, sidechain: 0.18, sidechainSource: "kick",
      // Nivel subido (antes arabic salía ~20 dB por debajo del resto): se realzan los buses
      // y los volúmenes de canal, y se AÑADE instrument (el oud/ney lead es la voz protagonista
      // del árabe y antes no tenía volumen propio → caía al default y se perdía). Se preserva el
      // carácter acústico: drive 7 bajo, sidechain 0.18, freeverb de sala y EQ de medios/agudos.
      eqLow: 0.5, eqMid: 1.2, eqHigh: 1.5, busDrums: 0.92, busMusic: 0.98,
      // loudnessComp: arabic es acústico/espacioso (menos densidad y graves) → el
      // SECTION_AUTOMIX (por sección, no por género) lo dejaba ~2-3 dB bajo la
      // electrónica. Esto sube su bus de música de forma ESTABLE. 1.25 ≈ +2 dB;
      // medir y subir hasta 1.35 si sigue por debajo de house. Ver apply-section-automix.js.
      loudnessComp: 1.25,
      freeverb: { enabled: true, roomSize: 0.78, damping: 0.22, wet: 0.35, dry: 0.65 },
      delayMix: 0.28, comp: 0.46, channelVols: { kick: 0.90, snare: 0.80, hihat: 0.74, bass: 0.90, clap: 0.74, instrument: 0.92, lead: 0.92 },
    },
    // NUEVOS GÉNEROS - Tone Profiles
    // SALSA/LATIN: no tenían perfil → caían al default y sonaban APAGADAS y con el bass
    // (contrabajo) poco claro. loudnessComp sube el bus de música (densidad alta de metales/
    // piano/percusión); eqHigh realza el brillo (campana/güiro/metales); eqLow CONTROLADO para
    // que el bass no se enlode con piano+congas; channelVols.bass alto = contrabajo presente.
    salsa: {
      kick: 4200, snare: 5200, hihat: 8800, bass: 1100, clap: 5000, drive: 5, fuzz: 0.03,
      swing: 0.12, humanize: 0.12, sidechain: 0.10, sidechainSource: "kick",
      eqLow: 0.7, eqMid: 1.05, eqHigh: 1.7, busDrums: 0.9, busMusic: 0.98,
      loudnessComp: 1.18,
      freeverb: { enabled: true, roomSize: 0.6, damping: 0.3, wet: 0.2, dry: 0.8 },
      delayMix: 0.12, comp: 0.44, channelVols: { kick: 0.86, snare: 0.74, hihat: 0.7, bass: 0.94, clap: 0.66, instrument: 0.9 },
    },
    latin: {
      kick: 4400, snare: 5400, hihat: 8600, bass: 1000, clap: 5200, drive: 6, fuzz: 0.04,
      swing: 0.10, humanize: 0.10, sidechain: 0.12, sidechainSource: "kick",
      eqLow: 0.85, eqMid: 1.05, eqHigh: 1.6, busDrums: 0.9, busMusic: 0.96,
      loudnessComp: 1.15,
      freeverb: { enabled: true, roomSize: 0.55, damping: 0.32, wet: 0.18, dry: 0.82 },
      delayMix: 0.10, comp: 0.46, channelVols: { kick: 0.86, snare: 0.76, hihat: 0.7, bass: 0.9, clap: 0.68, instrument: 0.9 },
    },
    // CELTIC: acústico y brillante. El bombo bodhrán es suave (drive bajo, sidechain
    // mínimo), el fiddle/gaita es la voz protagonista (instrument alto) y el reverb de
    // sala da el aire de "session" en pub/iglesia. eqHigh realza el chanter y las cuerdas.
    celtic: {
      kick: 4600, snare: 5200, hihat: 8400, bass: 1300, clap: 5200, drive: 6, fuzz: 0.04,
      swing: 0.14, humanize: 0.18, sidechain: 0.10, sidechainSource: "kick",
      // Fiddle de FOLK = cálido, con cuerpo, no brillante/fino. Bajado eqHigh 1.25→1.02 y
      // subido eqLow 0.85→0.97 ("violines muy agudos"); reverb más amortiguada (cola menos
      // brillante) para que el fiddle no chille. Antes realzaba agudos y recortaba graves.
      eqLow: 0.97, eqMid: 1.1, eqHigh: 1.08, busDrums: 0.9, busMusic: 0.98,
      loudnessComp: 1.2,
      freeverb: { enabled: true, roomSize: 0.72, damping: 0.42, wet: 0.3, dry: 0.7 },
      // NITIDEZ: delayMix 0.16→0.06 — el delay de máster es FIJO a 240 ms (app.js) y a
      // 92-138 bpm la corchea dura 217-326 ms: cada eco caía casi encima de la nota
      // siguiente y duplicaba/emborronaba la corriente de corcheas de la tune. Un folk de
      // sesión no lleva delay; dejamos solo un vestigio de ambiente.
      delayMix: 0.06, comp: 0.42,
      // El contrabajo (upright-bass, gain de banco 0.85 = el MÁS alto) es un bordón sostenido
      // y grave que DOMINABA ("suena más alto que todo, parece el protagonista"). En el folk
      // celta el grave solo SOSTIENE; el fiddle/flauta/acordeón mandan. bass bajado a 0.40
      // (muy por detrás). "el bass es lo único que se oye / parece el protagonista" → reequilibrado.
      // El whistle DOBLA al fiddle una 8ª ARRIBA (más brillante) → a igual volumen ECLIPSA al
      // violín ("el lead se oye bajo / al violín le faltan notas" = enmascaradas por la flauta).
      // Regla de sesión: el fiddle MANDA, el whistle ACOMPAÑA. flute 1.0→0.78; strings/pad (bordón)
      // un pelín por detrás para que el solista respire. lead/instrument se quedan a tope (1.0).
      // El contrabajo lleva makeup 3.6 (el más alto, para audibilidad general del bajo) → aun a
      // channelVol 0.36 su CUERPO en graves-medios TAPA cello/acordeón/fiddle grave. Bajado a 0.26:
      // el bordón celta SOLO sostiene, no compite. El fiddle/whistle/acordeón mandan.
      // NITIDEZ: pad (acordeón) 0.78→0.62 y strings (cello) 0.8→0.65 — iban a solo ~2 dB del
      // lead (1.0) y el auto-level no los deja bajar de su floor. El acordeón es lengüeta con
      // armónicos densos en 1-3 kHz (la banda de presencia del fiddle) golpeando en los
      // downbeats, y el cello sostiene TODO el compás en 196-784 Hz (las fundamentales del
      // fiddle): a -2 dB enmascaraban la definición del solista. Ahora ~-4 dB de hueco.
      channelVols: { kick: 0.72, snare: 0.62, hihat: 0.58, bass: 0.26, clap: 0.56, instrument: 1.0, lead: 1.0, flute: 0.5, pad: 0.62, strings: 0.65, chords: 0.78 },
    },
    balkan: {
      // BRASS BAND balcánica = metales con cuerpo y caña; medios cálidos, agudos sin chillar.
      // Tapan (kick) grave y profundo; tek (hihat) seco. El bajo (tuba/oom-pah) SÍ manda
      // aquí — es la mitad del groove brass band — por eso channelVols.bass alto (0.8).
      kick: 3600, snare: 5400, hihat: 8800, bass: 1100, clap: 5200, drive: 8, fuzz: 0.05,
      swing: 0.08, humanize: 0.16, sidechain: 0.08, sidechainSource: "kick",
      // El kit llegaba demasiado por debajo de los metales/acordeon, sobre todo en
      // radio: mantenerlo presente sin convertirlo en una bateria electronica.
      eqLow: 1.12, eqMid: 1.12, eqHigh: 1.06, busDrums: 0.99, busMusic: 0.95,
      loudnessComp: 1.15,
      freeverb: { enabled: true, roomSize: 0.6, damping: 0.5, wet: 0.22, dry: 0.78 },
      delayMix: 0.12, comp: 0.46,
      channelVols: { kick: 0.92, snare: 0.80, hihat: 0.68, bass: 0.82, clap: 0.60, instrument: 0.96, lead: 0.98, flute: 0.92, pad: 0.78, strings: 0.84, chords: 0.82 },
    },
    psytrance: {
      kick: 8200, snare: 6800, hihat: 10000, bass: 1200, clap: 7200, drive: 14, fuzz: 0.12,
      swing: 0.04, humanize: 0.06, sidechain: 0.42, sidechainSource: "kick",
      eqLow: 1.8, eqMid: 0.85, eqHigh: 1.45, busDrums: 0.88, busMusic: 0.84,
      freeverb: { enabled: true, roomSize: 0.68, damping: 0.28, wet: 0.24, dry: 0.76 },
      // El acid (lead) tapaba/ensuciaba: bajado a 0.6 y medios/agudos recortados (eqMid 0.9→0.85,
      // eqHigh 1.6→1.45) para domar su resonancia penetrante sin tocar el preset 'acid' compartido.
      delayMix: 0.18, comp: 0.52, channelVols: { kick: 0.82, snare: 0.62, hihat: 0.64, bass: 0.86, clap: 0.56, instrument: 0.6, lead: 0.6 },
    },
    breakbeat: {
      kick: 7600, snare: 8000, hihat: 9200, bass: 1400, clap: 7800, drive: 12, fuzz: 0.1,
      swing: 0.22, humanize: 0.14, sidechain: 0.32, sidechainSource: "kick",
      eqLow: 1.6, eqMid: 1.1, eqHigh: 1.3, busDrums: 0.9, busMusic: 0.82,
      freeverb: { enabled: true, roomSize: 0.52, damping: 0.38, wet: 0.18, dry: 0.82 },
      delayMix: 0.14, comp: 0.48, channelVols: { kick: 0.78, snare: 0.82, hihat: 0.68, bass: 0.76, clap: 0.72 },
    },
    minimal: {
      kick: 6400, snare: 5600, hihat: 8400, bass: 1600, clap: 5800, drive: 8, fuzz: 0.04,
      swing: 0.08, humanize: 0.04, sidechain: 0.38, sidechainSource: "kick",
      eqLow: 1.2, eqMid: 0.9, eqHigh: 1.1, busDrums: 0.84, busMusic: 0.88,
      freeverb: { enabled: true, roomSize: 0.72, damping: 0.32, wet: 0.28, dry: 0.72 },
      // BASS 0.74 → 0.86 (oído 07-27): en minimal el bajo NO es acompañamiento, es la mitad
      // del género — con el kick son casi lo único que hay, y a 0.74 quedaba por debajo de
      // sus vecinos de familia (techhouse 0.78, techno 0.85) justo donde más tiene que pesar.
      delayMix: 0.22, comp: 0.38, channelVols: { kick: 0.72, snare: 0.58, hihat: 0.52, bass: 0.86, clap: 0.48 },
    },
    techhouse: {
      kick: 7200, snare: 6600, hihat: 9000, bass: 1500, clap: 7000, drive: 10, fuzz: 0.08,
      swing: 0.12, humanize: 0.08, sidechain: 0.4, sidechainSource: "kick",
      eqLow: 1.4, eqMid: 1.0, eqHigh: 1.3, busDrums: 0.86, busMusic: 0.86,
      freeverb: { enabled: true, roomSize: 0.58, damping: 0.34, wet: 0.2, dry: 0.8 },
      delayMix: 0.16, comp: 0.44, channelVols: { kick: 0.76, snare: 0.68, hihat: 0.62, bass: 0.78, clap: 0.64 },
    },
    deephouse: {
      kick: 6000, snare: 5800, hihat: 8200, bass: 1700, clap: 6200, drive: 8, fuzz: 0.04,
      swing: 0.14, humanize: 0.08, sidechain: 0.36, sidechainSource: "kick",
      eqLow: 1.3, eqMid: 1.0, eqHigh: 1.2, busDrums: 0.84, busMusic: 0.9,
      freeverb: { enabled: true, roomSize: 0.74, damping: 0.26, wet: 0.32, dry: 0.68 },
      delayMix: 0.24, comp: 0.38, channelVols: { kick: 0.7, snare: 0.6, hihat: 0.56, bass: 0.76, clap: 0.58 },
    },
    acid: {
      kick: 7800, snare: 7000, hihat: 9400, bass: 1100, clap: 7200, drive: 15, fuzz: 0.16,
      swing: 0.06, humanize: 0.06, sidechain: 0.44, sidechainSource: "kick",
      eqLow: 1.6, eqMid: 1.2, eqHigh: 1.4, busDrums: 0.86, busMusic: 0.84,
      freeverb: { enabled: true, roomSize: 0.48, damping: 0.42, wet: 0.16, dry: 0.84 },
      delayMix: 0.12, comp: 0.5, channelVols: { kick: 0.8, snare: 0.68, hihat: 0.66, bass: 0.84, clap: 0.6 },
    },
    gabber: {
      kick: 9800, snare: 8800, hihat: 10800, bass: 900, clap: 8400, drive: 9, fuzz: 0.09,
      swing: 0.02, humanize: 0.08, sidechain: 0.18, sidechainSource: "kick",
      // EQ ESCARBADA, NO REALZADA EN BLOQUE (2026-08-14, oído: "gabber se oye muy sucio").
      // Era el ÚNICO de la familia dura que subía las TRES bandas a la vez (+2,4/+1,0/+1,8
      // = +5,2 dB de ganancia neta antes del máster) mientras sus hermanos ESCARBAN:
      // techno eqMid −1,5, hardtechno eqHigh −1,3, industrial eqHigh −1,4. Subirlo todo no
      // da carácter, da barro: con drive 9 y fuzz encima, el limitador trabaja de más y la
      // mezcla se emborrona. El grave se queda (el kick ES el género); los medios pasan a
      // escarbado y el agudo se modera — el filo del gabber vive en el ataque del kick
      // distorsionado, no en un realce de banda ancha. PENDIENTE DE OÍDO.
      eqLow: 2.4, eqMid: -1.0, eqHigh: 0.8, busDrums: 0.92, busMusic: 0.78,
      freeverb: { enabled: false, roomSize: 0.24, damping: 0.62, wet: 0.06, dry: 0.94 },
      delayMix: 0.02, comp: 0.62, channelVols: { kick: 0.92, snare: 0.86, hihat: 0.68, bass: 0.88, clap: 0.74 },
    },
    // HipHop: 808 bass pesado, snare fuerte en 2 y 4, swing característico
    hiphop: {
      // loudnessComp: estaba declarado arriba, en el bloque de
      // AUTO_COMPOSER_GENRE_PROFILES, y el ÚNICO lector (bus-playback-multiplier.js) mira
      // AUTO_COMPOSER_TONE_PROFILES → no se aplicaba nunca. Y por verlo escrito, el
      // comentario de más arriba dice "blues/hiphop sí, inline" y el fix de 07-20 los
      // saltó, dando por hecho un arreglo que no existía.
      loudnessComp: 1.28, // medido ~-35 LUFS sin compensar
      kick: 6200, snare: 7200, hihat: 8600, bass: 950, clap: 7400, drive: 12, fuzz: 0.14,
      swing: 0.24, humanize: 0.1, sidechain: 0.38, sidechainSource: "kick",
      eqLow: 2.2, eqMid: 0, eqHigh: 1.2, busDrums: 0.84, busMusic: 0.86,
      freeverb: { enabled: true, roomSize: 0.52, damping: 0.38, wet: 0.18, dry: 0.82 },
      delayMix: 0.14, comp: 0.46, channelVols: { kick: 0.82, snare: 0.76, hihat: 0.54, bass: 0.88, clap: 0.68 },
    },
    // Funk Rock: groove pesado, bajo protagonista, guitarra funk
    funkrock: {
      kick: 7000, snare: 7200, hihat: 9000, bass: 1100, clap: 7000, drive: 14, fuzz: 0.12,
      swing: 0.2, humanize: 0.12, sidechain: 0.3, sidechainSource: "kick",
      eqLow: 1.8, eqMid: 1.1, eqHigh: 1.4, busDrums: 0.86, busMusic: 0.84,
      freeverb: { enabled: true, roomSize: 0.48, damping: 0.36, wet: 0.16, dry: 0.84 },
      delayMix: 0.12, comp: 0.48, channelVols: { kick: 0.78, snare: 0.74, hihat: 0.6, bass: 0.86, clap: 0.66 },
    },
    // Grunge: distorsión sucia, reverb amplio, dinámicas extremas
    grunge: {
      kick: 7400, snare: 7600, hihat: 8800, bass: 1000, clap: 7200, drive: 16, fuzz: 0.18,
      swing: 0.1, humanize: 0.14, sidechain: 0.26, sidechainSource: "kick",
      eqLow: 1.6, eqMid: 1.4, eqHigh: 1.2, busDrums: 0.88, busMusic: 0.82,
      freeverb: { enabled: true, roomSize: 0.62, damping: 0.32, wet: 0.24, dry: 0.76 },
      delayMix: 0.16, comp: 0.44, channelVols: { kick: 0.76, snare: 0.78, hihat: 0.56, bass: 0.82, clap: 0.68 },
    },
    // Blues: sonido cálido, reverb natural, swing pronunciado
    blues: {
      // loudnessComp: estaba declarado arriba, en el bloque de
      // AUTO_COMPOSER_GENRE_PROFILES, y el ÚNICO lector (bus-playback-multiplier.js) mira
      // AUTO_COMPOSER_TONE_PROFILES → no se aplicaba nunca. Y por verlo escrito, el
      // comentario de más arriba dice "blues/hiphop sí, inline" y el fix de 07-20 los
      // saltó, dando por hecho un arreglo que no existía.
      loudnessComp: 1.3, // medido ~-36 LUFS sin compensar
      kick: 5800, snare: 6000, hihat: 8200, bass: 1500, clap: 6200, drive: 10, fuzz: 0.08,
      swing: 0.26, humanize: 0.16, sidechain: 0.22, sidechainSource: "kick",
      eqLow: 1.4, eqMid: 1.2, eqHigh: 1.1, busDrums: 0.82, busMusic: 0.88,
      freeverb: { enabled: true, roomSize: 0.68, damping: 0.28, wet: 0.26, dry: 0.74 },
      delayMix: 0.2, comp: 0.36, channelVols: { kick: 0.7, snare: 0.66, hihat: 0.54, bass: 0.78, clap: 0.58 },
    },
  };

  // Mismo factor/mapa que el post-procesado de auto-composer-profiles.js (que ya corrió antes
  // de que este archivo se cargue): los perfiles NUEVOS de aquí traen drive/fuzz CRUDOS y deben
  // pasar por la misma reducción ×0.65 + saturationType, o sonarán más distorsionados que el
  // resto de géneros sin que nadie lo haya decidido así. Fallback defensivo si el orden de carga
  // cambiara algún día y estas constantes no estuvieran aún expuestas.
  const TONE_FX_REDUCTION = Number(window.AUTO_COMPOSER_TONE_FX_REDUCTION) || 0.65;
  const GENRE_SATURATION_TYPES = window.AUTO_COMPOSER_GENRE_SATURATION_TYPES || {};
  for (const [genreKey, override] of Object.entries(TONE_PROFILE_EXTENSIONS)) {
    const existing = AUTO_COMPOSER_TONE_PROFILES[genreKey] || {};
    const merged = { ...existing, ...override };
    // Solo los perfiles que traen drive/fuzz EXPLÍCITOS son perfiles RAW nuevos que no pasaron
    // por el post-procesado del builder; las extensiones de solo-loudnessComp (classical/rock/
    // house) heredan el drive/fuzz YA reducido del perfil existente, sin tocarlo de nuevo.
    if (Object.prototype.hasOwnProperty.call(override, 'drive') || Object.prototype.hasOwnProperty.call(override, 'fuzz')) {
      merged.saturationType = GENRE_SATURATION_TYPES[genreKey] || merged.saturationType || "tube";
      merged.drive = (Number(merged.drive) || 10) * TONE_FX_REDUCTION;
      merged.fuzz = (Number(merged.fuzz) || 0.1) * TONE_FX_REDUCTION;
    }
    AUTO_COMPOSER_TONE_PROFILES[genreKey] = merged;
  }

  Object.assign(AUTO_COMPOSER_GENRE_PATTERNS, {
    pop: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    },
    reggaeton: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
      clap: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
      bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
    },
    afrobeats: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
      clap: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      bass: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
    },
    metal: {
      kick: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    synthwave: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      bass: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
    },
    drill: {
      kick: [1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1],
    },
    hardcore: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
    },
    arabic: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0],
      clap: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
      bass: [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
    },
    // HipHop: boom bap clásico con kick y snare característicos, hihat swing
    hiphop: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    },
    // ROCK: Kick en 1 y 3, snare en 2 y 4 (backbeat), hihat en 8ths
    rock: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    },
    // PUNK: Ritmo rápido y driving
    punk: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
    },
    // REGGAE: One drop - kick y bass en el 3, rimshot feel
    reggae: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
    },
    // SKA: Offbeat emphasis
    ska: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    },
    // FUNK ROCK: Groove funk con énfasis en síncopa
    funkrock: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    },
    // GRUNGE: Dinámicas extremas, kick pesado
    grunge: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    },
    // BLUES: Shuffle feel, backbeat
    blues: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    },
    // CELTIC: pulso de bodhrán de reel/jig — "dun-da-dun" con golpe grave (kick) y
    // tipper agudo (snare) alternando; hihat en corcheas como pandereta; bajo en bordón
    // sobre la tónica. Vivo pero no machacón (no es four-on-the-floor).
    celtic: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    },
    balkan: {
      kick: [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
    },
  });

  Object.assign(AUTO_COMPOSER_GENRE_INSTRUMENTS, {
    pop: ["piano", "keys", "lead", "strings", "bright", "organ"],
    reggaeton: ["bass", "sub", "guitar", "pluck", "latin", "lead"],
    afrobeats: ["guitar", "keys", "organ", "marimba", "warm", "bass"],
    synthwave: ["saw", "pad", "analog", "retro", "lead", "arp"],
    drill: ["808", "sub", "bell", "dark", "lead", "glide"],
    arabic: ["flute", "oud", "strings", "bell", "organ", "ethnic"],
    hiphop: ["808", "sub", "organ", "bell", "warm", "lead"],
    rock: ["guitar", "lead", "organ", "strings", "brass", "distortion"],
    punk: ["guitar", "lead", "bright", "distortion", "organ", "bass"],
    reggae: ["guitar", "organ", "keys", "brass", "warm", "pad"],
    ska: ["guitar", "brass", "organ", "keys", "bright", "lead"],
    funkrock: ["guitar", "bass", "organ", "lead", "brass", "wah"],
    grunge: ["guitar", "distortion", "lead", "bass", "dark", "fuzz"],
    blues: ["guitar", "organ", "piano", "brass", "warm", "lead"],
    celtic: ["flute", "strings", "accordion", "organ", "warm", "lead"],
    balkan: ["accordion", "violin", "clarinet", "trumpet", "warm", "lead"],
  });

  // TEMPOS: aquí SOLO los géneros que auto-composer.js NO define. Este archivo carga
  // después y Object.assign pisa en silencio: hardcore, ska y reggae se arreglaron en la
  // tabla canónica y siguieron sonando con el valor de aquí (el de reggae, cuatro días).
  // El 2026-09-07 se fusionaron las dos tablas: la canónica tiene fechas, motivos y separa
  // a los vecinos (hardrock 110-140 aparte de rock 96-124, trap aparte de hiphop, hardcore
  // de gabber), así que gana ella. Cambios audibles respecto a lo que sonaba hasta hoy:
  // rock 110-140→96-124, hiphop tope 115→100, synthwave 88-124→95-118, balkan 104-152→112-162,
  // blues 70-100→65-120, drill suelo 130→138, reggaeton 86-104→88-98, grunge 100-140→96-128,
  // funkrock 95-125→100-120, pop 96-124→90-120, afrobeats suelo 96→100, metal/punk tope +4/+5.
  // Guardián: check:tablasduplicadas falla si una clave vuelve a estar en las dos.
  Object.assign(AUTO_COMPOSER_GENRE_TEMPOS, {
    // max 140→152 (julio: "el reel arrastra") → 134 (2026-10-04, el usuario: "parece que lo compone un compositor
    // nervioso con prisa… sabe componer pero está acelerado"). Medido: el solista toca ~7,8 notas por compás
    // (corchea continua, lo idiomático) a 121-124 BPM DE MEDIA, y las franjas de cara ponían los reels en 128-152 y los
    // jigs en ~120-145: cinco notas por segundo sin respirar. Un reel de sesión va a ~112-126 negras (el de baile de
    // competición, 113). Con 134: reels ~118-134, jigs ~113-126, hornpipe/strathspey ~105-118; el suelo (aires) igual.
    celtic: { min: 90, max: 134 },
  });

  Object.assign(AUTO_COMPOSER_MELODY_PROFILES, {
    pop: { preferredScales: ["major", "mixolydian", "pentatonic"], melodyDensity: 0.62, leapSize: 4, repeatChance: 0.34, restChance: 0.2, octaveJump: 0.05 },
    // "major" AL FINAL a propósito (2026-09-01): el default sigue siendo menor (dembow),
    // pero sin ningún modo mayor en el pool una canción con emoción "alegría" cedía al
    // frigio (medido: eval:artistica la señaló tocando lo contrario de lo declarado);
    // el reggaeton alegre en mayor es idiomático y solo lo sube el sesgo emocional.
    reggaeton: { preferredScales: ["minor", "phrygian", "minorPentatonic", "major"], melodyDensity: 0.52, leapSize: 3, repeatChance: 0.42, restChance: 0.22, octaveJump: 0.04 },
    afrobeats: { preferredScales: ["major", "mixolydian", "dorian"], melodyDensity: 0.58, leapSize: 4, repeatChance: 0.36, restChance: 0.2, octaveJump: 0.04 },
    // SIN LOCRIA (2026-09-04, barrido de disonancias: metal en locria daba 25 choques de
    // semitono bajo×guitarra y 6 % de notas fuera). Es la misma lección que ya estaba
    // escrita en dark, industrial y hardtechno —"su 5ª disminuida deja el lead en tritono
    // sobre el pedal"— y a estos dos se les había olvidado aplicar: la locria no es una
    // tonalidad de casa, es el modo de UN acorde. La frigia es la escala del metal.
    metal: { preferredScales: ["minor", "phrygian", "harmonicMinor"], melodyDensity: 0.46, leapSize: 5, repeatChance: 0.38, restChance: 0.3, octaveJump: 0.06 },
    synthwave: { preferredScales: ["minor", "dorian", "harmonicMinor"], melodyDensity: 0.64, leapSize: 5, repeatChance: 0.28, restChance: 0.2, octaveJump: 0.08 },
    drill: { preferredScales: ["minor", "phrygian", "harmonicMinor"], melodyDensity: 0.5, leapSize: 4, repeatChance: 0.4, restChance: 0.24, octaveJump: 0.05 },
    // hardcore: sin locria tampoco (misma razón que metal, arriba).
    hardcore: { preferredScales: ["minor", "phrygian", "blues"], melodyDensity: 0.44, leapSize: 4, repeatChance: 0.45, restChance: 0.32, octaveJump: 0.05 },
    arabic: { preferredScales: ["arabic", "phrygian", "harmonicMinor", "hungarian"], melodyDensity: 0.6, leapSize: 5, repeatChance: 0.25, restChance: 0.18, octaveJump: 0.1 },
    hiphop: { preferredScales: ["minor", "minorPentatonic", "blues", "dorian"], melodyDensity: 0.48, leapSize: 4, repeatChance: 0.38, restChance: 0.26, octaveJump: 0.04 },
    // major añadido 07-06 al pool de rock: el rock ALEGRE (pop-rock británico de los 60/powerpop)
    // no existía — 0 de 60 canciones salían en mayor.
    rock: { preferredScales: ["minorPentatonic", "blues", "mixolydian", "minor", "major"], melodyDensity: 0.55, leapSize: 5, repeatChance: 0.3, restChance: 0.2, octaveJump: 0.08 },
    // Auditoría 07-06: 5 géneros SIN perfil melódico caían al 'mixed' genérico
    // (idioma diluido). Perfiles con el carácter de cada uno:
    acid: { preferredScales: ["minorPentatonic", "minor", "dorian"], melodyDensity: 0.6, leapSize: 3, repeatChance: 0.5, restChance: 0.15, octaveJump: 0.12 },       // el 303: repetitivo con saltos de octava
    minimal: { preferredScales: ["minor", "dorian", "phrygian", "minorPentatonic"], melodyDensity: 0.3, leapSize: 2, repeatChance: 0.6, restChance: 0.45, octaveJump: 0.04 },  // ralo e hipnótico; +2 escalas (scale=2→4) conservando densidad baja
    breakbeat: { preferredScales: ["minorPentatonic", "dorian", "blues"], melodyDensity: 0.5, leapSize: 4, repeatChance: 0.4, restChance: 0.25, octaveJump: 0.08 },
    gabber: { preferredScales: ["phrygian", "minor", "harmonicMinor"], melodyDensity: 0.35, leapSize: 3, repeatChance: 0.55, restChance: 0.3, octaveJump: 0.05 },     // stabs oscuros
    hardrock: { preferredScales: ["minorPentatonic", "blues", "mixolydian", "minor"], melodyDensity: 0.55, leapSize: 4, repeatChance: 0.35, restChance: 0.2, octaveJump: 0.07 },
    punk: { preferredScales: ["major", "minorPentatonic", "mixolydian"], melodyDensity: 0.4, leapSize: 3, repeatChance: 0.5, restChance: 0.35, octaveJump: 0.03 },
    reggae: { preferredScales: ["major", "mixolydian", "dorian"], melodyDensity: 0.35, leapSize: 3, repeatChance: 0.45, restChance: 0.4, octaveJump: 0.02 },
    ska: { preferredScales: ["major", "mixolydian", "pentatonic", "dorian"], melodyDensity: 0.5, leapSize: 4, repeatChance: 0.35, restChance: 0.25, octaveJump: 0.04 },
    // raggamuffin NO tenía perfil (2026-09-01, "suena arcaico") → caía al 'mixed' genérico
    // y su melodía no hablaba jamaicano. Toasting: MENOR (el riddim digital es menor, no el
    // mayor del reggae roots), muy repetitivo (el hook se martillea), saltos cortos, con
    // aire entre frases (el toaster respira; los huecos son parte del flow).
    raggamuffin: { preferredScales: ["minor", "minorPentatonic", "dorian"], melodyDensity: 0.52, leapSize: 3, repeatChance: 0.5, restChance: 0.3, octaveJump: 0.03 },
    funkrock: { preferredScales: ["minorPentatonic", "blues", "mixolydian", "dorian"], melodyDensity: 0.52, leapSize: 4, repeatChance: 0.35, restChance: 0.22, octaveJump: 0.06 },
    grunge: { preferredScales: ["minorPentatonic", "minor", "blues", "phrygian"], melodyDensity: 0.45, leapSize: 4, repeatChance: 0.4, restChance: 0.28, octaveJump: 0.05 },
    blues: { preferredScales: ["blues", "minorPentatonic", "mixolydian", "dorian"], melodyDensity: 0.5, leapSize: 4, repeatChance: 0.32, restChance: 0.26, octaveJump: 0.06 },
    // Folk celta: dórico/mixolidio diatónico; melodía DENSA (corriente de corcheas),
    // saltos arpegiados moderados, poco silencio (las tunes no respiran mucho).
    // SESGO SERIO/ÉPICO (referencia del usuario: himnos y nanas vascos, aires
    // irlandeses/escoceses = solemnes, modales, NO la alegría brincona del reel mayor). El
    // corpus de TheSession está dominado por MAYOR (Gmajor/Dmajor) → salía "alegre". El pool
    // pesa modos SERIOS (dórico/eólico-minor/mixolidio/celta) y deja `major` UNA vez para que
    // alguna canción salga alegre (variedad pedida). El "encaje en escala" (celta-idiom)
    // refuerza el color del modo. harmonicMinor evitado (suena árabe, no celta).
    // ESCALAS MODALES celtas: el DÓRICO es el modo del folk celta (reels/jigs menores con la 6ª
    // mayor que da el color), el MIXOLIDIO cubre las tunes "mayores" con 7ª menor. Antes el array
    // incluía `minor` (×2) y `major` (×1) — el 43% de los temas cuantizaba las frases modales del
    // n-gram a una escala NO celta → la ♭3/♭7 característica se "corregía" y sonaba DESAFINADO
    // respecto al idioma. Ahora domina dórico/mixolidio; minor natural ocasional; sin major puro.
    // DRIVE DE REEL (oído "muy lento para folk irlandés"): un reel VUELA por su stream continuo de
    // corcheas. densidad 0.66→0.82 (línea más continua = la carrera de sesión) y restChance 0.16→0.09
    // (menos silencios = el fiddle no para, el pulso arrastra). Es el FEEL de reel, no solo el BPM.
    celtic: { preferredScales: ["dorian", "dorian", "mixolydian", "celtic", "dorian", "mixolydian", "minor"], melodyDensity: 0.82, leapSize: 5, repeatChance: 0.18, restChance: 0.09, octaveJump: 0.08 },
    // BALKAN: el color viene de la 2ª aumentada — harmonicMinor/phrygian (frigio dominante)
    // son la seña. Densidad y saltos altos (virtuosismo de clarinete/violín gitano).
    // preferredScales SORTEABA entre frigia, dórica, húngara y menor armónica — y frigia y
    // dórica difieren de la húngara en TRES grados, todos por un semitono (2ª, 4ª y 7ª). Como
    // cada subsistema sortea por su cuenta, dos voces de la misma canción acababan en escalas
    // que chocan en tres notas: no suena a "otro modo", suena a DESAFINADO (traza real del
    // usuario: lead y bajo en C, acordeón y cuerdas en C#, flauta en A). Solo quedan las dos
    // compatibles entre sí: húngara y menor armónica difieren en un único grado (la 4ª).
    balkan: { preferredScales: ["hungarian", "harmonicMinor"], melodyDensity: 0.7, leapSize: 6, repeatChance: 0.22, restChance: 0.14, octaveJump: 0.08 },
  });

  // FUSIÓN, NO SUSTITUCIÓN (2026-08-03). Esto era un Object.assign, que reemplaza el
  // ARRAY ENTERO de cada género — y como este fichero carga DESPUÉS que
  // auto-composer-advanced.js, su lista curada se perdía en silencio. Medido: 6 géneros
  // perdían bancos, y no cualquiera — arabic se quedaba sin qanun, saz ni dantranh;
  // balkan sin saz; pop sin piano ni marimba; blues sin piano; rock sin órgano. El caso
  // que lo destapó fue ska, donde además el pisotón METÍA un rhodes que no es del género
  // y que acababa tocando un cuarto de la música (ver el commit del skank).
  // Ahora se UNEN las dos listas. Medido antes de hacerlo: el pool fusionado más grande
  // de los 66 géneros queda en 12 bancos, cómodamente bajo el tope de caché (16), así
  // que no re-crea el thrashing que documenta sampler-bank-loading.
  const fusionarBancosDeGenero = (extra) => {
    for (const [genero, lista] of Object.entries(extra)) {
      const previa = Array.isArray(AUTO_COMPOSER_GENRE_BANKS[genero]) ? AUTO_COMPOSER_GENRE_BANKS[genero] : [];
      AUTO_COMPOSER_GENRE_BANKS[genero] = [...new Set([...previa, ...lista])];
    }
  };
  fusionarBancosDeGenero({
    // Rock/metal/punk: guitar como ancla pero con variedad para otros tracks
    rock: ["guitar-electric", "bass-electric", "rhodes", "drums-acoustic"],
    punk: ["guitar-electric", "bass-electric", "drums-acoustic"],
    // hardcore NO va aquí: es synth puro (advanced.js lo vació a propósito — guitar/bass
    // reales sonaban a rock, no a hardcore). Este assign lo estaba re-añadiendo.
    metal: ["guitar-electric", "bass-electric", "timpani", "drums-acoustic"],
    // REGGAE/SKA — OJO: este Object.assign SUSTITUYE el array entero, no lo fusiona, así
    // que esta lista PISA la curada de auto-composer-advanced.js (que se carga antes).
    // Y lo que pisaba estaba mal (2026-08-03, oído: "ska sigue sonando extraño de
    // narices"): metía un RHODES —que no es de ska ni de reggae, y encima es un banco de
    // 15 muestras para 67 semitonos con saltos de 6 st, así que sale estirado hasta +4—
    // y se llevaba por delante el ÓRGANO, el TROMBÓN, el SAX y la trompeta staccato. El
    // comentario viejo decía "Hammond sustituto" creyendo que el rhodes hacía de órgano:
    // el órgano de verdad ya estaba en la lista curada, y esta línea lo borraba.
    // Consecuencia medida: cualquier pista melódica que el mapa de ska no declare —y
    // `instrument` no lo declaraba— tiraba del pool y se llevaba el rhodes; 26 de 107
    // notas, un cuarto de la música, con el timbre bailando entre −2 y +4 semitonos.
    // Ahora la lista es la UNIÓN de las dos, sin rhodes. Son 9 bancos, cómodamente por
    // debajo del tope de caché (16). Si hay que tocar estos pools, tocar LOS DOS sitios.
    reggae: ["guitar-electric-clean", "bass-electric", "organ", "trumpet", "trumpet-stac", "sax", "trombone", "conga", "bongo"],
    ska: ["guitar-electric-clean", "bass-electric", "organ", "trumpet", "trumpet-stac", "sax", "trombone", "bongo", "conga"],
    // raggamuffin no tenía fila (2026-09-01) → heredaba los bancos del género ANTERIOR
    // (el arrastre conocido: lo que no se fija, se hereda). Órgano (bubble/skank digital),
    // rhodes (cara lovers) y percusión de mano; el bajo del ragga es SINTETIZADO a
    // propósito (genre-track-instrument-map), por eso no va bass-electric aquí.
    raggamuffin: ["organ", "rhodes", "guitar-electric-clean", "conga", "bongo"],
    // Blues: Hammond REAL (la pista pad pide 'organ', GENRE_TRACK_INSTRUMENTS.blues.pad);
    // sin precargarlo, el órgano caía SIEMPRE al synth de respaldo (sonaba "zumbón"). Con el
    // banco precargado, el pad usa el sample Hammond cálido. rhodes se mantiene como teclado
    // alterno; trumpet como sax sustituto; guitarra FSBS jazz (amp cálido).
    blues: ["guitar-electric-jazz", "organ", "rhodes", "upright-bass", "trumpet"],
    // Funkrock/grunge: guitar-first con teclados/trompetas para secciones de color
    funkrock: ["guitar-electric", "bass-electric", "rhodes", "trumpet"],
    grunge: ["guitar-electric", "bass-electric", "rhodes"],
    // Pop/reggaeton/synthwave/drill: mixtos
    pop: ["guitar-spanish", "violin", "accordion", "rhodes", "fm-piano"],
    reggaeton: ["bass-electric", "guitar-spanish", "trumpet", "conga", "bongo"],
    synthwave: [],   // synth (supersaw/lead); este override de app.js PISA advanced.js → si lleva violin, gana el violín y synthwave suena acústico
    drill: ["bass-electric", "cello", "guitar-electric", "fm-piano"],
    // Mundo: oud (cuerda pulsada) + ney (flauta) reales; antes violin/guitar-spanish
    // sonaban occidentales (este override pisa la base de advanced.js). NOTA: darbuka
    // NO va aquí — es un banco de PERCUSIÓN; si entra en esta lista, syncGenreInstruments
    // lo asigna a un track MELÓDICO (p.ej. strings tocaba notas con samples de darbuka).
    // El banco darbuka lo precarga y usa src/audio/arabic-percussion.js (lazy), solo
    // para el beat vía triggerKick/Snare/Hat.
    arabic: ["oud", "ney"],
    hiphop: ["bass-electric", "guitar-spanish", "rhodes", "fm-piano"],
    // CELTIC: paleta acústica real. fiddle (violin) + gaita (bagpipe) + acordeón
    // (trikitixa) + flauta (txistu aprox.) como voces; cello para bordón/strings;
    // upright-bass de fundamento; marimba como guiño percusivo a la txalaparta.
    // flute + folk-harp (radio 07-19): el pool de lead de sesión y las recetas harp-air/
    // planxty/alala los FUERZAN, pero no estaban aquí → en el modo Radio (precarga por
    // esta lista + bucle de composición SÍNCRONO donde el retry no llega a tiempo) esas
    // canciones salían renderizadas con el timbre de la canción anterior.
    celtic: ["violin", "cello", "accordion", "transverse-flute", "flute", "harp", "bagpipe", "upright-bass", "marimba"],   // harp: ver accomp-reroll (11-04)
    balkan: ["accordion", "violin", "clarinet", "trumpet", "trombone", "tuba", "transverse-flute", "upright-bass"],
  });

  Object.assign(AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY, {
    // CELTIC: el fiddle (violin) es la voz primaria; gaita/acordeón/flauta rotan como
    // solistas alternos (el reroll por canción los elegirá en Fase 2). Volumen alto y
    // sidechain bajo: es música acústica, el lead debe quedar al frente sin bombeo.
    celtic: { primaryBank: "violin", fallbackPreset: "violin", minVol: 0.8, scMax: 0.18, altPresets: ["flute", "accordion", "bagpipe"] },
    balkan: { primaryBank: "accordion", fallbackPreset: "accordion", minVol: 0.82, scMax: 0.2, altPresets: ["clarinet", "violin", "trumpet"] },
    rock: { primaryBank: "guitar-electric", fallbackPreset: "guitar", minVol: 0.84, scMax: 0.24 },
    punk: { primaryBank: "guitar-electric", fallbackPreset: "guitar", minVol: 0.86, scMax: 0.22 },
    metal: { primaryBank: "guitar-electric", fallbackPreset: "guitar", minVol: 0.88, scMax: 0.2 },
    // hardcore NO va aquí: identidad synth pura en advanced.js (fallbackPreset distorted,
    // sin primaryBank). Este assign le re-colgaba la guitarra real como primaryBank.
    hardrock: { primaryBank: "guitar-electric", fallbackPreset: "guitar", minVol: 0.86, scMax: 0.22 },
    funkrock: { primaryBank: "guitar-electric", fallbackPreset: "guitar", minVol: 0.84, scMax: 0.24 },
    grunge: { primaryBank: "guitar-electric", fallbackPreset: "guitar", minVol: 0.86, scMax: 0.2 },
    blues: { primaryBank: "guitar-electric-jazz", fallbackPreset: "guitar", minVol: 0.8, scMax: 0.24 },
    // Ska/reggae usan guitarra ELÉCTRICA LIMPIA para el skank (corto, brillante, seco),
    // no la española nylon (que sonaba apagada y "folk"). Verificado: este pisador de
    // identidad ganaba sobre los bancos preferidos guitar-electric-clean de otros módulos.
    reggae: { primaryBank: "guitar-electric-clean", fallbackPreset: "guitar", minVol: 0.88, scMax: 0.24 },
    ska: { primaryBank: "guitar-electric-clean", fallbackPreset: "guitar", minVol: 0.86, scMax: 0.25 },
  });

  Object.assign(AUTO_COMPOSER_GROOVE_TEMPLATES, {
    reggaeton: {
      velocity: {
        kick: [1.08, 0.9, 0.92, 1.02, 0.92, 0.9, 1.06, 0.92, 1.08, 0.9, 0.92, 1.02, 0.92, 1.06, 0.92, 0.9],
        snare: [0.74, 0.76, 0.78, 1.06, 0.74, 0.76, 0.78, 1.08, 0.74, 0.76, 0.78, 1.06, 0.74, 0.76, 0.78, 1.08],
        hihat: [0.96, 0.88, 1.02, 0.94, 0.96, 0.88, 1.02, 0.94, 0.96, 0.88, 1.02, 0.94, 0.96, 0.88, 1.02, 0.94],
      },
      timing: {
        hihat: [0, -0.01, -0.004, -0.012, 0, -0.01, -0.004, -0.012, 0, -0.01, -0.004, -0.012, 0, -0.01, -0.004, -0.012],
        snare: [0, 0, 0, 0.006, 0, 0, 0, 0.006, 0, 0, 0, 0.006, 0, 0, 0, 0.006],
      },
    },
    afrobeats: {
      velocity: {
        kick: [1.02, 0.92, 0.88, 1.0, 0.9, 0.88, 1.06, 0.9, 1.02, 0.9, 0.88, 1.0, 0.9, 0.88, 1.06, 0.9],
        snare: [0.82, 0.84, 1.04, 0.84, 0.82, 0.84, 1.04, 0.84, 0.82, 0.84, 1.04, 0.84, 0.82, 0.84, 1.04, 0.84],
        hihat: [0.94, 0.9, 1.06, 0.92, 0.94, 0.9, 1.06, 0.92, 0.94, 0.9, 1.06, 0.92, 0.94, 0.9, 1.06, 0.92],
      },
      timing: {
        hihat: [0, -0.012, -0.006, -0.01, 0, -0.012, -0.006, -0.01, 0, -0.012, -0.006, -0.01, 0, -0.012, -0.006, -0.01],
        kick: [0, 0.008, 0, 0.006, 0, 0.008, 0, 0.006, 0, 0.008, 0, 0.006, 0, 0.008, 0, 0.006],
      },
    },
    metal: {
      velocity: {
        kick: [1.14, 0.98, 1.06, 1.02, 1.16, 0.98, 1.06, 1.02, 1.14, 0.98, 1.06, 1.02, 1.18, 0.98, 1.08, 1.02],
        snare: [0.9, 0.88, 0.9, 0.88, 1.26, 0.9, 0.9, 0.88, 0.9, 0.88, 0.9, 0.88, 1.26, 0.9, 0.9, 0.88],
        hihat: [1.04, 0.96, 1.02, 0.94, 1.04, 0.96, 1.02, 0.94, 1.04, 0.96, 1.02, 0.94, 1.06, 0.96, 1.02, 0.94],
      },
      timing: {
        hihat: [0, -0.006, -0.008, -0.008, 0, -0.006, -0.008, -0.008, 0, -0.006, -0.008, -0.008, 0, -0.006, -0.008, -0.008],
        snare: [0, 0, 0, 0, 0.004, 0, 0, 0, 0, 0, 0, 0, 0.004, 0, 0, 0],
      },
    },
    hardcore: {
      velocity: {
        kick: [1.18, 1.02, 1.14, 1.04, 1.2, 1.02, 1.12, 1.06, 1.18, 1.04, 1.14, 1.02, 1.22, 1.04, 1.16, 1.08],
        snare: [0.88, 0.86, 0.9, 0.88, 1.28, 0.88, 0.92, 0.86, 0.88, 0.86, 0.9, 0.88, 1.3, 0.9, 0.92, 0.86],
        hihat: [1.06, 0.94, 1.04, 0.92, 1.06, 0.94, 1.04, 0.92, 1.08, 0.94, 1.04, 0.92, 1.08, 0.96, 1.04, 0.92],
      },
      timing: {
        kick: [0, 0.006, -0.004, 0.004, 0, 0.006, -0.006, 0.004, 0, 0.008, -0.004, 0.004, 0, 0.006, -0.006, 0.006],
        hihat: [0, -0.008, -0.01, -0.01, 0, -0.008, -0.01, -0.01, 0, -0.01, -0.01, -0.01, 0, -0.008, -0.012, -0.01],
        snare: [0, 0, 0, 0, 0.006, 0, 0, 0, 0, 0, 0, 0, 0.008, 0, 0, 0],
      },
    },
    // NUEVOS GÉNEROS - Groove Templates
    psytrance: {
      velocity: {
        kick: [1.12, 0.96, 1.08, 0.98, 1.12, 0.96, 1.08, 0.98, 1.14, 0.96, 1.08, 0.98, 1.12, 0.96, 1.1, 0.98],
        bass: [1.06, 0.94, 1.04, 0.92, 1.06, 0.94, 1.04, 0.92, 1.08, 0.94, 1.04, 0.92, 1.06, 0.94, 1.06, 0.92],
        hihat: [0.88, 0.92, 1.02, 0.9, 0.88, 0.92, 1.02, 0.9, 0.88, 0.92, 1.04, 0.9, 0.88, 0.92, 1.02, 0.9],
      },
      timing: {
        bass: [0, -0.002, 0, -0.002, 0, -0.002, 0, -0.002, 0, -0.002, 0, -0.002, 0, -0.002, 0, -0.002],
        hihat: [0, 0, -0.006, 0, 0, 0, -0.006, 0, 0, 0, -0.006, 0, 0, 0, -0.006, 0],
      },
    },
    breakbeat: {
      velocity: {
        kick: [1.08, 0.88, 0.92, 0.86, 0.9, 0.88, 1.06, 0.9, 0.92, 1.04, 0.88, 0.86, 0.88, 0.86, 1.08, 0.9],
        snare: [0.78, 0.82, 0.86, 0.84, 1.16, 0.82, 0.88, 1.12, 0.78, 0.84, 0.88, 0.84, 1.14, 0.82, 0.86, 0.84],
        hihat: [1.0, 0.88, 1.04, 1.02, 0.86, 1.06, 1.0, 0.88, 1.04, 0.9, 1.04, 1.0, 0.86, 1.04, 1.02, 0.88],
      },
      timing: {
        kick: [0, 0.008, 0, 0.006, 0, 0.01, 0, 0.004, 0, -0.004, 0, 0.006, 0, 0.008, 0, 0.004],
        snare: [0, 0, 0.008, 0, 0.004, 0, 0.01, -0.004, 0, 0, 0.008, 0, 0.006, 0, 0.008, 0],
        hihat: [0, -0.01, -0.008, -0.006, 0, -0.012, -0.008, 0, 0, -0.01, -0.006, -0.008, 0, -0.01, -0.006, 0],
      },
    },
    minimal: {
      velocity: {
        kick: [1.04, 0.94, 0.98, 0.96, 1.02, 0.94, 0.98, 0.96, 1.04, 0.94, 0.98, 0.96, 1.02, 0.94, 0.98, 0.96],
        hihat: [0.86, 0.84, 0.96, 0.84, 0.86, 0.84, 0.96, 0.84, 0.88, 0.84, 0.96, 0.84, 0.86, 0.84, 0.98, 0.84],
      },
      timing: {
        hihat: [0, 0, -0.004, 0, 0, 0, -0.004, 0, 0, 0, -0.004, 0, 0, 0, -0.006, 0],
      },
    },
    gabber: {
      velocity: {
        kick: [1.22, 1.08, 1.18, 1.1, 1.24, 1.08, 1.18, 1.12, 1.22, 1.1, 1.18, 1.08, 1.26, 1.1, 1.2, 1.12],
        snare: [0.86, 0.84, 0.88, 0.86, 1.32, 0.86, 0.9, 0.84, 0.86, 0.84, 0.88, 0.86, 1.34, 0.88, 0.9, 0.84],
        hihat: [1.08, 0.96, 1.06, 0.94, 1.08, 0.96, 1.06, 0.94, 1.1, 0.96, 1.06, 0.94, 1.1, 0.98, 1.06, 0.94],
      },
      timing: {
        kick: [0, 0.004, -0.002, 0.002, 0, 0.004, -0.004, 0.002, 0, 0.006, -0.002, 0.002, 0, 0.004, -0.004, 0.004],
      },
    },
    acid: {
      velocity: {
        kick: [1.1, 0.96, 1.06, 0.98, 1.1, 0.96, 1.06, 0.98, 1.12, 0.96, 1.06, 0.98, 1.1, 0.96, 1.08, 0.98],
        bass: [1.08, 0.92, 1.06, 1.04, 0.94, 1.08, 1.04, 0.92, 1.08, 0.94, 1.06, 1.04, 0.94, 1.1, 1.06, 0.92],
        hihat: [0.98, 0.9, 1.0, 0.88, 0.98, 0.9, 1.0, 0.88, 1.0, 0.9, 1.0, 0.88, 0.98, 0.9, 1.02, 0.88],
      },
      timing: {
        bass: [0, -0.004, 0, -0.006, 0, -0.004, 0, -0.006, 0, -0.004, 0, -0.006, 0, -0.004, 0, -0.006],
      },
    },
    deephouse: {
      velocity: {
        kick: [1.02, 0.94, 0.98, 0.96, 1.02, 0.94, 0.98, 0.96, 1.04, 0.94, 0.98, 0.96, 1.02, 0.94, 0.98, 0.96],
        hihat: [0.84, 0.86, 0.98, 0.86, 0.84, 0.86, 0.98, 0.86, 0.86, 0.86, 0.98, 0.86, 0.84, 0.86, 1.0, 0.86],
        clap: [0.78, 0.8, 0.82, 0.8, 1.04, 0.8, 0.82, 0.8, 0.78, 0.8, 0.82, 0.8, 1.04, 0.8, 0.82, 0.8],
      },
      timing: {
        hihat: [0, 0, -0.008, 0, 0, 0, -0.008, 0, 0, 0, -0.008, 0, 0, 0, -0.01, 0],
        clap: [0, 0, 0, 0, 0.006, 0, 0, 0, 0, 0, 0, 0, 0.006, 0, 0, 0],
      },
    },
    techhouse: {
      velocity: {
        kick: [1.04, 0.96, 1.0, 0.98, 1.04, 0.96, 1.0, 0.98, 1.06, 0.96, 1.0, 0.98, 1.04, 0.96, 1.02, 0.98],
        hihat: [0.86, 0.88, 1.0, 0.88, 0.86, 0.88, 1.0, 1.02, 0.88, 0.88, 1.0, 0.88, 0.86, 0.88, 1.02, 1.0],
        clap: [0.8, 0.82, 0.84, 1.06, 0.8, 0.82, 0.84, 1.06, 0.8, 0.82, 0.84, 1.06, 0.8, 0.82, 0.84, 1.08],
      },
      timing: {
        hihat: [0, 0, -0.006, 0, 0, 0, -0.006, -0.004, 0, 0, -0.006, 0, 0, 0, -0.008, -0.004],
      },
    },
    // HipHop: swing pronunciado, snare fuerte en 2 y 4, kick con bounce característico
    hiphop: {
      velocity: {
        kick: [1.1, 0.86, 0.88, 0.92, 0.86, 0.84, 1.06, 0.88, 0.92, 1.04, 0.86, 0.88, 0.84, 0.82, 1.08, 0.86],
        snare: [0.76, 0.78, 0.8, 0.78, 1.18, 0.78, 0.8, 0.78, 0.76, 0.78, 0.8, 0.78, 1.2, 0.78, 0.8, 0.78],
        hihat: [0.94, 0.86, 1.04, 0.98, 0.88, 1.02, 0.96, 0.84, 0.94, 0.88, 1.06, 0.96, 0.86, 1.0, 0.98, 0.84],
        bass: [1.08, 0.9, 0.88, 0.98, 0.86, 0.88, 1.04, 0.92, 0.96, 1.02, 0.88, 0.92, 0.86, 0.84, 1.06, 0.88],
      },
      timing: {
        kick: [0, 0.012, 0, 0.01, 0, 0.014, 0, 0.008, 0, -0.006, 0, 0.01, 0, 0.012, 0, 0.008],
        snare: [0, 0, 0, 0, 0.008, 0, 0, 0, 0, 0, 0, 0, 0.01, 0, 0, 0],
        hihat: [0, -0.014, -0.008, -0.01, 0, -0.016, -0.01, 0, 0, -0.012, -0.008, -0.012, 0, -0.014, -0.008, 0],
        bass: [0, 0.01, 0, 0.008, 0, 0.012, 0, 0.006, 0, -0.004, 0, 0.008, 0, 0.01, 0, 0.006],
      },
    },
  });

  Object.assign(AUTO_COMPOSER_REAL_STYLE_POOLS, {
    pop: ["house", "rock", "ambient"],
    reggaeton: ["reggae", "house", "industrial"],
    afrobeats: ["reggae", "house", "ambient"],
    metal: ["rock", "punk", "hardcore"],
    synthwave: ["ambient", "goa", "house"],
    drill: ["trap", "dark", "industrial"],
    hardcore: ["punk", "metal", "rock"],
  });

  Object.assign(AUTO_COMPOSER_REAL_BAND_SECTION_ROLES, {
    pop: {
      verse: { role: "rhythm", banks: ["guitar-electric", "guitar-spanish"] },
      build: { role: "rhythm", banks: ["guitar-electric", "violin"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "rhythm", banks: ["accordion", "violin"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    reggaeton: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
      build: { role: "lead", banks: ["trumpet", "accordion"] },
      drop: { role: "bass", banks: ["bass-electric", "guitar-electric"] },
      break: { role: "rhythm", banks: ["accordion", "guitar-spanish"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
    },
    afrobeats: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
      build: { role: "lead", banks: ["trumpet", "violin"] },
      drop: { role: "lead", banks: ["trumpet", "guitar-spanish"] },
      break: { role: "rhythm", banks: ["accordion", "guitar-spanish"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
    },
    metal: {
      verse: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "bass", banks: ["bass-electric", "cello"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    synthwave: {
      verse: { role: "rhythm", banks: ["violin", "accordion-real"] },
      build: { role: "lead", banks: ["violin", "trumpet"] },
      drop: { role: "lead", banks: ["trumpet", "violin"] },
      break: { role: "rhythm", banks: ["accordion-real", "cello"] },
      loop: { role: "rhythm", banks: ["violin", "bass-electric"] },
    },
    drill: {
      verse: { role: "bass", banks: ["bass-electric", "cello"] },
      build: { role: "lead", banks: ["cello", "trumpet"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "bass", banks: ["bass-electric", "cello"] },
      loop: { role: "bass", banks: ["bass-electric", "guitar-electric"] },
    },
    jazz: {
      verse: { role: "rhythm", banks: ["rhodes", "upright-bass", "sax"] },
      build: { role: "lead", banks: ["sax", "trumpet", "rhodes"] },
      drop: { role: "lead", banks: ["trumpet", "sax", "piano-acoustic"] },
      break: { role: "rhythm", banks: ["rhodes", "clarinet", "vibraphone"] },
      loop: { role: "rhythm", banks: ["rhodes", "upright-bass", "sax"] },
    },
  });

})();
