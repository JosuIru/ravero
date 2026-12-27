/**
 * SIEMBRAS DE DOMINIO para control-de-guardianes.js (2026-09-22): una por guardián de tablas de
 * género, caras, atril, escalas… Cada una reproduce, con el mínimo cambio, el defecto REAL que su
 * guardián dice vigilar (la cabecera de cada guardián cuenta el caso). Si un .replace() deja de
 * encontrar su cadena porque el código cambió, la siembra no siembra nada y el control lo dice:
 * "NO CAZA" — se rehace la siembra, no se toca el guardián.
 */
'use strict';

module.exports = {
  // check:banco — clona LITERALMENTE la lista de frases de 'house' en un género nuevo: dos
  // géneros compartirían la misma melodía nota por nota (el caso techhouse=house real).
  'check:banco': [{
    archivo: 'src/autocomposer/phrase-bank.js',
    cambio: (texto) => `${texto}\nwindow.PhraseBank.PHRASES.semillaGeneroClon = window.PhraseBank.PHRASES.house;\n`,
  }],

  // check:caras — cara nueva con progression que no existe en el <select #harmonyProgression>.
  'check:caras': [{
    archivo: 'src/autocomposer/recetas-y-paletas-data.js',
    cambio: (texto) => texto.replace(
      "    band: [\n      { name: 'crudo',   bpm: [0.35, 0.70], energy: 1.00, intensity: 1.00, progression: 'rock' },",
      "    band: [\n      { name: 'semillacara', bpm: [0.50, 0.50], energy: 1.00, intensity: 1.00, progression: 'semillaProgresionQueNoExiste' },\n      { name: 'crudo',   bpm: [0.35, 0.70], energy: 1.00, intensity: 1.00, progression: 'rock' },"
    ),
  }],

  // check:declarado — entrada de AUTO_COMPOSER_STYLE_POOLS que apunta a una clave que NO
  // existe en STYLE_PRESETS (el bug original: nombres de género donde se esperan presets).
  'check:declarado': [{
    archivo: 'src/config/auto-composer.js',
    cambio: (texto) => `${texto}\nif (typeof window !== 'undefined' && window.AUTO_COMPOSER_STYLE_POOLS) window.AUTO_COMPOSER_STYLE_POOLS.semillaGeneroPoolRoto = ['semillaPresetQueNoExiste'];\n`,
  }],

  // check:emocion — el motor deja de escribir state.autoComposerSongEmotion (renombrada):
  // la capa de sonido se quedaría mirando una clave que nadie escribe, igual que el bug original.
  'check:emocion': [{
    archivo: 'src/autocomposer/emotion-engine.js',
    cambio: (texto) => texto.split('autoComposerSongEmotion').join('autoComposerSongEmotionRenombradaPorSemilla'),
  }],

  // check:faders — el blueprint de jazz crea la pista 'chords' pero ninguna sección de
  // SONG_STRUCTURES.jazz nombra ese rol: fader condenado a 0 (el bug original con chords/pop).
  'check:faders': [{
    archivo: 'src/autodj/composer-track-blueprints.js',
    cambio: (texto) => texto.replace(
      '{ id: "brass", name: "Trumpet", type: "brass" },\n        { id: "guitar_rhythm", name: "Comp Guitar", type: "guitar" }\n      ];\n    }\n    if (/\\bfunk\\b/.test(genre)) {',
      '{ id: "brass", name: "Trumpet", type: "brass" },\n        { id: "guitar_rhythm", name: "Comp Guitar", type: "guitar" },\n        { id: "chords", name: "Comp Chords Semilla", type: "keys" }\n      ];\n    }\n    if (/\\bfunk\\b/.test(genre)) {'
    ),
  }],

  // check:gemelas — clon casi idéntico (18/19 elementos) de la lista de géneros de banda de
  // band-composer.js, en un archivo nuevo: una gemela que diverge en UN elemento (rnb→disco),
  // la forma exacta del bug histórico (una lista se actualiza y la copia no).
  'check:gemelas': [{
    archivo: 'src/audio/semilla-lista-gemela.js',
    cambio: () => `(function () {\n  'use strict';\n  const SEMILLA_GENEROS_BANDA = new Set(['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues', 'jazz', 'pop', 'hardrock', 'salsa', 'latin', 'bossanova', 'soul', 'funk', 'gospel', 'country', 'disco']);\n  window.__semillaListaGemela = SEMILLA_GENEROS_BANDA;\n})();\n`,
  }],

  // check:grave — género que delega el grave en bass_synth (sin bass) pero cuyo blueprint no
  // crea 'bass_synth' (cae al default de composer-track-blueprints, que no lo incluye):
  // el mismo hueco emisor/receptor que dejó a trance/goa/psytrance sin bajo.
  'check:grave': [{
    archivo: 'src/autocomposer/genre-track-instrument-map.js',
    cambio: (texto) => texto.replace(
      'const GENRE_TRACK_INSTRUMENTS = {',
      "const GENRE_TRACK_INSTRUMENTS = {\n    semillaGeneroSinDestinatario: { bass_synth: 'sub' },"
    ),
  }],

  // check:licenciadeploy — simula un deploy que sí copió el Rickenbacker bloqueado.
  'check:licenciadeploy': [{ archivo: 'web-deploy/assets/multisamples/ready-lite/bass-electric-real/sample-semilla.wav', cambio: () => 'RIFF-dummy-semilla' }],

  // check:neighbors — alias ROTO: HOOK_GENRE_ALIAS apunta a una variante que no existe en la
  // tabla destino (AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI) — el fallback cae en nada.
  'check:neighbors': [{
    archivo: 'src/autocomposer/hook-helpers.js',
    cambio: (texto) => texto.replace(
      "      chillout: 'lofi',\n    };",
      "      chillout: 'lofi',\n      semillageneroroto: 'semillaVecinoQueNoExiste',\n    };"
    ),
  }],

  // check:poolsinpista — pool de acompañamiento para una pista que jazz no tiene (jazz no
  // crea 'pistaFantasmaSemilla' en su blueprint): la rotación de timbre nunca se ejecuta.
  'check:poolsinpista': [{
    archivo: 'src/autocomposer/accomp-reroll.js',
    cambio: (texto) => texto.replace(
      "    balkanbeats: { chords: ['accordion-real', 'accordion-real', 'accordion'] },   // saz fuera (2026-09-03): anatolio, no balcánico",
      "    balkanbeats: { chords: ['accordion-real', 'accordion-real', 'accordion'] },   // saz fuera (2026-09-03): anatolio, no balcánico\n    jazz: { pistaFantasmaSemilla: ['rhodes'] },"
    ),
  }],

  // check:propiedadclip — lectura CRUDA de __autoDjManaged fuera de clip-ownership.js.
  'check:propiedadclip': [{
    archivo: 'src/arrangement/apply-automation-step.js',
    cambio: (texto) => `${texto}\nfunction semillaLeeFlagCrudo(clip) { return clip.__autoDjManaged; }\n`,
  }],

  // check:secciones2 — fila 'verse:' en GENRE_SECTION_LAYER_PLANS.indian: el normalizador
  // mapea verse→groove ANTES de buscar la fila, así que esa clave NUNCA se lee (el bug
  // original de rock/pop/funk/soul/reggae/ska con verse/chorus).
  'check:secciones2': [{
    archivo: 'src/autodj/section-layer-plans-data.js',
    cambio: (texto) => texto.replace(
      'groove: { off: ["flute", "strings"], spotlight: "lead" },',
      'groove: { off: ["flute", "strings"], spotlight: "lead" },\n      verse: { off: ["flute"], spotlight: "lead" },'
    ),
  }],

  // check:zonepick — el bug del 07-21 en la ruta del banco GLOBAL: vuelve a elegir por CENTRO de
  // zona y no por la raíz de la muestra, mientras la ruta cacheada sigue por raíz.
  'check:zonepick': [{
    archivo: 'src/instruments/pick-nearest-sample-zone.js',
    cambio: (texto) => texto.replace('? Math.abs(midi - raizDeZona(candidate, min, max))', '? Math.abs(midi - (min + max) / 2)'),
  }],


  // solo lee src/autocomposer/reroll-song-variation.js y RECIPE_FAMILIES salió de ese
  // archivo el 2026-09-21; lee 0 caras de las 6 familias y por eso sale "limpio" siempre,
  // sembrado o no). Sembrar no lo distingue de "no caza nada".

  // Un track nuevo en composer-track-blueprints.js sin entrada en KNOWN_BLUEPRINT_TRACKS
  // (ni en foundation ni en DEL_NUCLEO): sobrevive a un cambio de género.
  'check:blueprinttracks': [{
    archivo: 'src/autodj/composer-track-blueprints.js',
    cambio: (t) => t.replace(
      '{ id: "guitar_lead", name: "Guitar Lead", type: "guitar" },',
      '{ id: "guitar_lead", name: "Guitar Lead", type: "guitar" },\n        { id: "siembra_track", name: "Siembra Track", type: "synth" },',
    ),
  }],

  // Una segunda cara 'anthem' en la MISMA familia (tranceFamily): duplicado dentro de familia.
  'check:carasdup': [{
    archivo: 'src/autocomposer/recetas-y-paletas-data.js',
    // Ancla en el principio de la línea, no en la línea entera (12-07): las caras se retocan a menudo y la siembra caducaba.
    cambio: (t) => t.replace(/^( *)(\{ name: 'anthem',[^\n]*)$/m,
      "$1$2\n$1{ name: 'anthem', intencion: 'epica', subgenre: 'tr-anthem-bis', lead: 'supersaw', bpm: [0.55, 0.95], energy: 1.0, intensity: 1.0, progression: 'uplifting' },"),
  }],

  // GENRE_TRACK_INSTRUMENTS declara un instrumento ('kalimba') para un track ('siembra_track')
  // que ningún blueprint crea para techno: no baseline, es hallazgo NUEVO.
  'check:declared': [{
    archivo: 'src/autocomposer/genre-track-instrument-map.js',
    // Anclada al cierre de la entrada de techno, no a la línea entera: cambiar su pad o sus
    // acordes no debe dejar la siembra sin efecto (le pasó con wt-pad-pulso, 2026-09-25).
    cambio: (t) => t.replace(
      /(\n\s*techno: \{ instrument: [^\n]*?guitar_rhythm: null) \},/,
      '$1, siembra_track: "kalimba" },',
    ),
  }],

  // La melodía de rock queda en escala 'dorian' mientras los riffs siguen en 'minor' (o al
  // revés): dos tablas correctas por separado que se contradicen para el mismo género.
  'check:escalafirma': [{
    // symbolic-composer.js declara rock:'minor'; se deja intacto y solo se cambia el otro
    // lado (riff-to-notes.js), así que la melodía queda en 'minor' y los riffs en 'dorian'.
    archivo: 'src/autodj/riff-to-notes.js',
    cambio: (t) => t.replace("rock: 'minor',", "rock: 'dorian', // SIEMBRA DE CONTROL: distinta de symbolic-composer.js (rock: 'minor')"),
  }],

  // Una clave inventada ('atmosfera') en PROFUNDIDAD_POR_FAMILIA que no está en GENRE_FAMILY.
  'check:familykeys': [{
    archivo: 'src/audio/continuous-automation.js',
    cambio: (t) => t.replace(/^( *)(electronic: \{ cutoff:[^\n]*)$/m,
      "$1atmosfera: { cutoff: 100, reverb: 0.02 }, // SIEMBRA: no existe en GENRE_FAMILY\n$1$2"),
  }],

  // Un género nuevo en AUTO_COMPOSER_ALL_GENRES sin entrada en AUTO_COMPOSER_GENRE_PROFILES
  // (y no está en el BASELINE ni en VIRTUALES del guardián).
  'check:generosinperfil': [{
    archivo: 'src/core/auto-composer-config.js',
    cambio: (t) => t.replace(
      '"house", "techno", "hardtechno", "trance", "goa", "drumandbass",',
      '"generosemilla", "house", "techno", "hardtechno", "trance", "goa", "drumandbass",',
    ),
  }],

  // Ficha de instrumento: se deja fuera a propósito. instrumentos.js YA corre su propio
  // control negativo interno (5 casos rotos sembrados y cazados en cada ejecución, ver
  // "control negativo: 5/5 casos rotos cazados" en su salida) — duplicar aquí una siembra
  // externa exigiría entender su vm completo y no añade cobertura nueva.
  // (sin entrada en la tabla: ver el informe)

  // rockFamily con una cara nueva ('siembra-mano-banda') sin entrada en MANO_POR_CARA:
  // toca la guitarra igual que sus hermanas de género.
  'check:manobanda': [{
    archivo: 'src/autocomposer/recetas-y-paletas-data.js',
    cambio: (t) => t.replace(/^( *)(\{ name: 'classic-rock',[^\n]*)$/m,
      "$1$2\n$1{ name: 'siembra-mano-banda', intencion: 'visceral', subgenre: 'siembra', ampFamily: 'rock', bpm: [0.40, 0.66], energy: 1.0, intensity: 1.0, progression: 'rock' },"),
  }],

  // El pool de PAD de house sortea 'reese' (timbre que isBassLikeTrack reconoce como bajo)
  // en una pista que NO es de bajo: BassLineGen le escribiría una línea de bajo encima.
  'check:padesbajo': [{
    archivo: 'src/autocomposer/accomp-reroll.js',
    // Anclada al pool de pad de la entrada de house, no a la línea entera (su comentario y sus
    // otras pistas cambian: 84c11729 añadió instrument/synth_stab y la dejó sin efecto).
    cambio: (t) => t.replace(
      /(\n\s*house: +\{[^\n]*?\bpad: \[[^\]]*)\]/,
      "$1, 'reese']",
    ),
  }],

  // La portada destaca un estilo ('siembra-portada') que el pool de "Aleatorio" no ofrece.
  'check:portada': [{
    archivo: 'src/ui/simple-mode.js',
    cambio: (t) => t.replace(
      "{ genero: 'techno', nombre: 'Techno', glifo: '🤖', pista: 'oscuro, de motor', grupo: 'PARA BAILAR', hue: 190 },",
      "{ genero: 'siembraportada', nombre: 'Siembra', glifo: '🌱', pista: 'de control', grupo: 'PARA BAILAR', hue: 1 },\n    { genero: 'techno', nombre: 'Techno', glifo: '🤖', pista: 'oscuro, de motor', grupo: 'PARA BAILAR', hue: 190 },",
    ),
  }],

  // El hint de escritura de 'rock' se aleja deliberadamente de su atril (guitar_lead
  // [57,76]): con la ventana [20,30] el solape cae a 0, muy por debajo del mínimo (12),
  // y el baseline de este guardián está vacío ([]), así que cualquier caso nuevo se canta.
  'check:registrocontra': [{
    archivo: 'src/autocomposer/phrase-plan.js',
    cambio: (t) => t.replace(
      'rock:      { cadence: 0, leapMax: 4, register: [48, 72], density: 0.55 },',
      'rock:      { cadence: 0, leapMax: 4, register: [20, 30], density: 0.55 },',
    ),
  }],

  // Mismo género inventado que en check:generosinperfil: el motor lo "conoce" (está en
  // AUTO_COMPOSER_ALL_GENRES) pero ningún <select> principal de index.html tiene su <option>.
  'check:selector': [{
    archivo: 'src/core/auto-composer-config.js',
    cambio: (t) => t.replace(
      '"house", "techno", "hardtechno", "trance", "goa", "drumandbass",',
      '"generosemilla", "house", "techno", "hardtechno", "trance", "goa", "drumandbass",',
    ),
  }],

  // check:atril — ensancha el atril del lead de guitarra de rock (57-76 -> 57-140) muy por encima del banco guitar-electric (40-76): desborda 64 semitonos.
  'check:atril': [{
    archivo: 'src/autodj/registro-y-atril-data.js',
    cambio: (t) => t.replace(/^( *rock: [^\n]*guitar_lead: \[\d+, )\d+(\][^\n]*)$/m, '$1140$2'),
  }],

  // check:cajon — reggae entra en el mundo "duro" (regex de máquina agresiva) pero su ritmo sigue cayendo en el cajón "pop": taxonomías incoherentes.
  'check:cajon': [{
    archivo: 'src/autodj/caracter-de-genero.js',
    cambio: (t) => t.replace(/^( *duro: \/\^\([^\n]*)\)\$\/,$/m, '$1|reggae)$/,'),
  }],

  // check:clamp — NO APLICA: necesita assets/multisamples/*-manifest.json (no está en A_COPIAR).

  // check:director — cambia el default de graciaVelMax (72->40) del director compartido: rompe la equivalencia con la implementación original congelada.
  'check:director': [{
    archivo: 'src/autocomposer/director-de-compas.js',
    cambio: (t) => t.replace(
      'const graciaVelMax = Number.isFinite(Number(opts.graciaVelMax)) ? Number(opts.graciaVelMax) : 72;',
      'const graciaVelMax = Number.isFinite(Number(opts.graciaVelMax)) ? Number(opts.graciaVelMax) : 40;'
    ),
  }],

  // check:escalaprogresion — techno pasa a preferir SOLO escalas mayores mientras sus progresiones/raíces son de modo menor: choque de modo.
  'check:escalaprogresion': [{
    archivo: 'src/config/auto-composer-profiles.js',
    cambio: (t) => t.replace(
      'techno: { _base: \'electronic\', preferredScales: ["phrygian", "minor", "minorPentatonic"], melodyDensity: 0.30, leapSize: 3, repeatChance: 0.72, restChance: 0.42 },',
      'techno: { _base: \'electronic\', preferredScales: ["major"], melodyDensity: 0.30, leapSize: 3, repeatChance: 0.72, restChance: 0.42 },'
    ),
  }],

  // check:filasmuertas — clave que no es ningún género real, inyectada en una tabla por-género real y PEQUEÑA
  // (SUCIEDAD_TOLERADA; la grande REGISTRO_POR_GENERO_Y_ATRIL tiene 35k caracteres de cuerpo y el propio guardián
  // solo casa tablas de hasta 20000 — no la ve, así que sembrar ahí no prueba nada).
  'check:filasmuertas': [{
    archivo: 'src/audio/master-chain-setters.js',
    cambio: (t) => t.replace(
      '  const SUCIEDAD_TOLERADA = {\n',
      '  const SUCIEDAD_TOLERADA = {\n    generofantasmaxyz: 0.30,\n'
    ),
  }],

  // check:gestos — invierte el orden: ensureGenreSignatureFx (sirena/airhorn/zap) vuelve a correr ANTES que ensureFxDirector, el bug del 07-30.
  'check:gestos': [{
    archivo: 'src/autodj/run-bar-maintenance.js',
    cambio: (t) => t.replace(
      `    if (typeof window.ensureFxDirector === 'function') {
      try { window.ensureFxDirector(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureFxDirector'); }
    }
    if (typeof window.ensureGenreSignatureFx === "function") {
      try { window.ensureGenreSignatureFx(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureGenreSignatureFx'); }
    }`,
      `    if (typeof window.ensureGenreSignatureFx === "function") {
      try { window.ensureGenreSignatureFx(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureGenreSignatureFx'); }
    }
    if (typeof window.ensureFxDirector === 'function') {
      try { window.ensureFxDirector(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureFxDirector'); }
    }`
    ),
  }],

  // check:instruments — un id crudo inventado (sin heurística ni alias) colgado en el mapa de country: no resuelve a banco real ni a preset synth.
  'check:instruments': [{
    archivo: 'src/autocomposer/genre-track-instrument-map.js',
    cambio: (t) => t.replace(
      'bass: "upright-bass", instrument: "banjo",',
      'bass: "upright-bass", instrument: "banjo", topping: "raro-inexistente-fantasma",'
    ),
  }],

  // check:material — NO APLICA: necesita assets/multisamples/*-manifest.json (no está en A_COPIAR); sin ellos el guardián nunca encuentra un manifest y aprueba sin comparar nada.

  // check:perc — el guardián decide si un género necesita la cadena completa MIRANDO el eslabón 2 (el mapa
  // declara banco); quitarle el "perc" del mapa a gabber lo reclasifica como "perc de patrón" y deja de exigírsele
  // nada — no caza. En su lugar se rompe el eslabón 5 (el ESCRITOR) para industrial, que SÍ sigue declarando
  // banco (metal-perc) en el mapa: industrial queda con banco declarado y sin escritor que la rellene.
  'check:perc': [{
    archivo: 'src/autodj/refresh-managed-clip-midi.js',
    cambio: (t) => t.replace(
      "if (/(industrial|hardtechno|gabber|hardcore|fusion)/.test(_arpGenre) && trackLower === 'perc') {",
      "if (/(hardtechno|gabber|hardcore|fusion)/.test(_arpGenre) && trackLower === 'perc') {"
    ),
  }],

  // check:presetsregistrados — preset nuevo definido en el motor FM pero nunca añadido a VALID_INSTRUMENT_PRESETS de app.js.
  'check:presetsregistrados': [{
    archivo: 'src/audio/fm-operadores.js',
    cambio: (t) => t.replace(
      'const PRESETS = {',
      'const PRESETS = {\n    "fm-preset-fantasma-semilla": { algoritmo: 1 },'
    ),
  }],

  // check:relojes — deriva un compás dividiendo state.currentStep (0-15, el paso DENTRO del compás) por STEPS: siempre da 0.
  'check:relojes': [{
    archivo: 'src/autodj/fuerte-es-acorde.js',
    cambio: (t) => `${t}\nfunction semillaRelojDePaso() { return Math.floor(state.currentStep / STEPS); }\n`,
  }],

  // check:sindeclarar — arabic pierde su entrada "lead" en el mapa (el blueprint SÍ crea ese track): cae al pool sin gobierno armónico.
  'check:sindeclarar': [{
    archivo: 'src/autocomposer/genre-track-instrument-map.js',
    cambio: (t) => t.replace('      lead: "oud",        // melodía solista (oud / taqsim)\n', ''),
  }],

  // check:atrilcompleto — nueva voz en el blueprint de rock/metal sin fila en el atril
  'check:atrilcompleto': [{
    archivo: 'src/autodj/composer-track-blueprints.js',
    cambio: (t) => t.replace(
      '{ id: "keys", name: "Organ/Keys", type: "keys" }   // 4ª capa (relleno): rellena el espectro, menos vacío',
      '{ id: "keys", name: "Organ/Keys", type: "keys" },   // 4ª capa (relleno): rellena el espectro, menos vacío\n        { id: "semilla_voz_sin_atril", name: "Semilla", type: "synth" }'
    ),
  }],

  // check:canales — NO APLICA: necesita reportes/*-snapshots con JSON frescos (<7 días);
  // esa carpeta no está en A_COPIAR y sin datos el guardián siempre sale 0 sea cual sea el código.

  // check:colchon — nuevo generador que RECIBE chordRootPerBarForClip y no lo lee en ningún cuerpo
  'check:colchon': [{
    archivo: 'src/autodj/refresh-managed-clip-midi.js',
    cambio: (t) => `${t}\ngenerarSemillaSordaProgresion(midiClip, { clip, chordRootPerBarForClip, traceComposition });\nfunction generarSemillaSordaProgresion(midiClip, contexto) { return midiClip; }\n`,
  }],

  // check:drumvariants — variante de reggaeton con 15 pasos en vez de 16 (pierde el último golpe)
  'check:drumvariants': [{
    archivo: 'src/config/pattern-configs.js',
    cambio: (t) => t.replace(
      'clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1],',
      'clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],'
    ),
  }],

  // check:escalas — quitamos 'country' de PENTATONIC_PROFILES: no aplica a este guardián,
  // es para check:perfilgen (ver más abajo). Aquí sembramos quitando una clave de AUTO_COMPOSER_SCALE_MAP
  // que buildAutoComposerScaleSteps SÍ conoce, para que las dos tablas diverjan.
  'check:escalas': [{
    archivo: 'src/core/auto-composer-config.js',
    cambio: (t) => t.replace("celtic: [0, 2, 3, 5, 7, 9, 10],", "celtic: [0, 2, 4, 5, 7, 9, 11],"),
  }],


  // check:gobernador — bass_synth sale de NUNCA_GOBERNADAS: el suelo pasa a rotar como cualquier voz
  'check:gobernador': [{
    archivo: 'src/autocomposer/gobernador-de-densidad.js',
    cambio: (t) => t.replace(
      'const NUNCA_GOBERNADAS = /^(kick|snare|hihat|clap|tom|cymbal|crash|ride|perc|drums?|bass|bass_synth|bass_mid|sub|808|reese)$/;',
      'const NUNCA_GOBERNADAS = /^(kick|snare|hihat|clap|tom|cymbal|crash|ride|perc|drums?|bass|bass_mid|sub|808|reese)$/;'
    ),
  }],

  // check:intencion — 'gospel' pierde su intención por defecto (cae a neutra en silencio)
  'check:intencion': [{
    archivo: 'src/autocomposer/artistic-director.js',
    cambio: (t) => t.replace('gospel: "epica",\n', ''),
  }],

  // check:motivo — la CAPTURA vuelve a consultar state.autoComposerMacroPhase (el reloj de escritura)
  'check:motivo': [{
    archivo: 'src/autocomposer/song-theme.js',
    cambio: (t) => t.replace(
      'if (!Array.isArray(notas) || notas.length < 4) return;',
      'if (!Array.isArray(notas) || notas.length < 4) return;\n    void state.autoComposerMacroPhase;'
    ),
  }],

  // check:perfilgen — 'country' está enrutado al pentatónico pero pierde su perfil propio
  'check:perfilgen': [{
    archivo: 'src/autocomposer/pentatonic-melody.js',
    cambio: (t) => t.replace('    country: {\n', '    countryzzz: {\n'),
  }],

  // check:prioridad — el blueprint crea 'melody' y ya no está en PRIORIDAD (misma siembra que gobernador)
  'check:prioridad': [{
    archivo: 'src/autocomposer/gobernador-de-densidad.js',
    cambio: (t) => t.replace(
      "const PRIORIDAD = ['lead', 'melody', 'guitar_lead', 'instrument', 'chords', 'guitar_rhythm',",
      "const PRIORIDAD = ['lead', 'guitar_lead', 'instrument', 'chords', 'guitar_rhythm',"
    ),
  }],

  // check:secciones — el suelo del kick (tabla Y el Math.max hardcoded fuera de break) cae a
  // 0.05, y el verso de rock declara un kick de 0.2: sin el suelo tapándolo, se oye el hueco.
  'check:secciones': [
    {
      archivo: 'src/arrangement/schedule-note.js',
      cambio: (t) => t
        .replace(
          'const SUELO_POR_PISTA = { kick: 0.66, bass: 0.5, hihat: 0.5, snare: 0.12, clap: 0.12 };',
          'const SUELO_POR_PISTA = { kick: 0.05, bass: 0.5, hihat: 0.5, snare: 0.12, clap: 0.12 };'
        )
        .replace(': Math.max(0.66, sueloBase);', ': Math.max(0.05, sueloBase);'),
    },
    {
      archivo: 'src/config/arrangement-sections.js',
      cambio: (t) => t.replace(
        '{ name: "Verse", bars: 12, gain: { kick: 0.92, snare: 0.86, hihat: 0.78, bass: 0.92, clap: 0.48 } },\n'
        + '    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.9, bass: 1, clap: 0.6 } },',
        '{ name: "Verse", bars: 12, gain: { kick: 0.2, snare: 0.86, hihat: 0.78, bass: 0.92, clap: 0.48 } },\n'
        + '    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.9, bass: 1, clap: 0.6 } },'
      ),
    },
  ],

  // check:tablastempo — 'medieval' se declara también en la extensión: la extensión pisa a la canónica
  'check:tablastempo': [{
    archivo: 'src/config/auto-composer-genre-extensions.js',
    cambio: (t) => t.replace(/^( *)(celtic: \{ min: \d+, max: \d+ \},[^\n]*)$/m, '$1$2\n$1medieval: { min: 60, max: 120 },'),
  }],

  // check:arpfirma — cara electrónica nueva sin su entrada en ARP_POR_RECETA: caería al arpegio
  // genérico. (El guardián llevaba desde el 09-21 sin ver NINGUNA cara: leía el archivo viejo.)
  'check:arpfirma': [{
    archivo: 'src/autocomposer/recetas-y-paletas-data.js',
    cambio: (texto) => texto.replace(/^( *tranceFamily: \[[^\n]*\n)/m, "$1      { name: 'semilla-sin-firma', intencion: 'epica', subgenre: 'tr-anthem', lead: 'supersaw', progression: 'uplifting' },\n"),
  }],

  // check:clamp — el caso del 07-30: el clamp del timpani deja pedir hasta la 72 con su muestra
  // más aguda en la 52 (veinte semitonos de estirado).
  'check:clamp': [{
    archivo: 'src/instruments/sampler-banks.js',
    cambio: (texto) => texto.replace('timpani: { midiMin: 41, midiMax: 52,', 'timpani: { midiMin: 41, midiMax: 72,'),
  }],

  // check:material — el tope de carga del piano vuelve a ser inalcanzable de bajo: sirve un
  // puñado de notas para 87 semitonos (el caso del 08-28, "suena estirado" con el banco bueno).
  'check:material': [{
    archivo: 'src/instruments/sampler-bank-loading.js',
    cambio: (texto) => texto.replace('"piano-acoustic": [45, 130],', '"piano-acoustic": [45, 12],'),
  }],
};
