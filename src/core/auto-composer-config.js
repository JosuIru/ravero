/**
 * ============================================================================
 *  NEON GRID MIXER - Auto Composer Config
 * ============================================================================
 *  Configuraciones del sistema Auto Composer / Auto DJ.
 *
 *  Responsabilidades:
 *  - Style Pools por género
 *  - Transiciones entre géneros compatibles
 *  - Song Forms (estructuras de canción)
 *  - Genre Profiles (BPM, chaos, presets, scales)
 *  - Scale Map (escalas musicales)
 *  - Melody Profiles por género
 *  - Tone Profiles (EQ, compresión, efectos por género)
 *  - Multiband Profiles (compresión multibanda por género)
 *  - Phrase Profiles (estructura de frases por género)
 *
 *  CHANGELOG v2:
 *  - Añadidos TONE_PROFILES para: psytrance, breakbeat, minimal, techhouse,
 *    deephouse, acid, gabber, hardcore
 *  - Añadidos MELODY_PROFILES para: hardtechno, psytrance, breakbeat, minimal,
 *    techhouse, deephouse, acid, gabber, hardcore
 *  - Añadidos MULTIBAND_PROFILES para: hardtechno, psytrance, breakbeat,
 *    minimal, techhouse, deephouse, acid, gabber
 *  - Corregido MULTIBAND_PROFILE de "mixed" (enabled: true)
 *  - Ampliado PHRASE_PROFILE con todos los géneros principales
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // STYLE POOLS
  // ============================================

  /**
   * Pools de estilos compatibles para cada género
   * Define qué estilos de preset pueden usarse en cada género
   */
  const AUTO_COMPOSER_STYLE_POOLS = {
    // ========= FAMILIA OSCURA / INDUSTRIAL (propia, no contamina afuera) =========
    industrial: ["industrial", "ritualDrone"],
    hardtechno: ["hardTechno", "industrial", "acidGoa", "gabber"],
    // GABBER y HARDCORE se citaban MUTUAMENTE en su pool, así que cada uno podía sortear el
    // estilo del otro: dos géneros que se prestan estilo son, en la práctica, el mismo.
    // Gabber se queda en la familia dura; el happy hardcore recupera su ascendencia real,
    // el breakbeat hardcore/rave británico del que salió (de ahí sus amen breaks).
    gabber:     ["gabber", "hardTechno", "industrial"],
    hardcore:   ["hardcore", "breakbeat", "industrial"],
    dark:       ["ritualDrone", "industrial", "ambient", "minimal"],

    // ========= FAMILIA HOUSE / TECHNO (sin industrial cruzado) =========
    // SIN «ambient» (2026-11-21, juez de caras: house:jackin con la palmada en 2 y 4 en el 38 % de compases). La rotación
    // de estilo a mitad de canción le ponía a house la rejilla de ambient —palmada solo en el 4, bombo en 1 y 3— y el pico
    // entero de jackin sonaba sin el 2. El ambient no es un estilo de house; deep y tech sí llevan la palmada en 2 y 4.
    house:      ["deephouse", "techhouse"],
    techno:     ["hardTechno", "acidGoa", "minimal", "acid"],
    deephouse:  ["deephouse", "ambient", "techhouse", "house"],
    techhouse:  ["techhouse", "minimal", "deephouse", "house"],
    minimal:    ["minimal", "techhouse", "ambient", "deephouse"],
    acid:       ["acid", "acidGoa", "hardTechno"],

    // ========= FAMILIA TRANCE / PSY =========
    trance:     ["goa", "acidGoa", "psytrance"],
    goa:        ["goa", "acidGoa", "psytrance"],
    psytrance:  ["psytrance", "goa", "acidGoa", "trance"],

    // ========= FAMILIA BASS / BREAK =========
    drumandbass: ["hardTechno", "breakbeat"],
    breakbeat:   ["breakbeat", "hardTechno"],
    dubstep:     ["hardTechno", "breakbeat"],
    trap:        ["trap", "lofi"],
    drill:       ["trap", "lofi"],
    hiphop:      ["trap", "lofi", "deephouse"],

    // ========= FAMILIA BANDAS =========
    rock:     ["rock", "hardcore"],
    hardrock: ["rock", "hardcore"],
    punk:     ["punk", "rock", "hardcore"],
    metal:    ["hardcore", "rock"],
    grunge:   ["rock", "punk"],
    funkrock: ["rock", "deephouse", "house"],
    blues:    ["rock", "ambient", "deephouse"],
    jazz:     ["ambient", "deephouse", "minimal"],
    funk:     ["deephouse", "house", "rock"],

    // ========= FAMILIA LATINO / CALIDO =========
    reggae:    ["reggae", "ambient"],
    ska:       ["ska", "rock", "reggae"],
    reggaeton: ["house", "trap", "deephouse"],
    afrobeats: ["deephouse", "house", "ambient"],
    pop:       ["house", "deephouse", "ambient"],
    // --- Géneros añadidos (familia latino / soul / world) ---
    salsa:     ["deephouse", "house", "rock"],
    latin:     ["deephouse", "house", "rock"],
    soul:      ["deephouse", "house", "rock"],
    gospel:    ["rock", "deephouse"],   // claves de STYLE_PRESETS, no géneros: sólo afecta a la fusión "mixed"
    country:   ["rock"],
    rnb:       ["rock", "deephouse"],
    // DISCO (2026-10-29): claves de STYLE_PRESETS, como sus vecinos funk y soul — deephouse (el four-on-the-floor que
    // heredó el house) y rock (banda tocada). Sin fila no salía en el selector del compositor ni en el de modo simple.
    disco:     ["deephouse", "rock"],
    bossanova: ["ambient", "deephouse", "minimal"],
    world:     ["deephouse", "house", "ambient"],
    // --- FOLK / MUNDO añadidos (2026-07-13): faltaban como CLAVE de STYLE_POOLS, que es el
    // registro canónico que la UI usa para reconstruir el <select> Pro y para validar el género
    // (hasOwnProperty ? genre : "mixed"/"auto"). Sin la clave, elegirlos en modo sencillo caía la
    // cadena unificado→Pro a "Combinar" (el <option> desaparecía del Pro al reconstruirlo). Cada
    // uno reutiliza el pool de estilos de preset de su hermano más cercano. Ver [[orphan-genres-added]].
    celtic:      ["ambient", "newage", "deephouse"],
    medieval:    ["ambient", "newage", "deephouse"],
    balkan:      ["ambient", "deephouse", "house"],
    balkanbeats: ["breakbeat", "deephouse", "house"],
    // FUSIÓN ⚡ (2026-08-25, encargo: "una banda de música fusión electrónica con todo").
    // Género DEDICADO con receta fija —la lección de balkanbeats/asiandub: receta curada,
    // no blend 50/50— con identidad de banda electro-funk (acid jazz × french touch ×
    // house británico): metales y clavinet reales sobre kit 909 con sidechain. Lo de "coger
    // de todos los géneros" lo pone la PALETA DE LEAD, la más ancha del catálogo: un
    // invitado de otro mundo por canción (violín, acordeón, oud, sitar, kalimba…), de uno
    // en uno — que es como una banda de fusión invita, no en sopa.
    fusion: ["breakbeat", "deephouse", "techhouse"],
    gypsyswing:  ["ambient", "deephouse", "house"],
    acustico:   ["ambient", "chillout", "newage"],
    flamenco:    ["ambient", "deephouse", "house"],
    jungle:      ["breakbeat", "hardTechno", "reggae"],
    raggamuffin: ["reggae", "trap", "breakbeat"],
    asiandub:    ["breakbeat", "ambient", "reggae"],

    // ========= FAMILIA AMBIENTAL / MEDITATIVO =========
    ambient:  ["ambient", "deephouse"],
    lofi:     ["ambient", "deephouse"],
    chillout: ["ambient", "deephouse", "techhouse"],
    synthwave: ["ambient", "deephouse", "techhouse"],
    arabic:   ["ambient", "ritualDrone", "goa"],
    indian:   ["ambient", "ritualDrone", "goa"],
    nativeamerican: ["ambient", "ritualDrone", "newage"],
    // --- Géneros añadidos (familia cinemática / orquestal / meditativa) ---
    classical:  ["ambient", "deephouse"],
    orchestral: ["ambient", "deephouse"],
    cinematic:  ["ritualDrone", "industrial", "ambient", "minimal"],
    newage:     ["ambient", "deephouse"],
    ingravidez: ["ambient", "newage", "chillout"],
    // "Sueño": género VIRTUAL para dormir. El setter lo reescribe a 'ingravidez'
    // (hereda toda la config) + enciende autoComposerSuenoMode; este pool solo lo
    // hace aparecer como opción en los selectores. Ver src/audio/ingravidez-sleep-mode.js.
    sueno: ["ambient", "newage", "chillout"],
    // "Órbita": género VIRTUAL bailable sobre ingravidez (espejo de sueño: suma
    // pulso). Reescrito a 'ingravidez' por el setter + autoComposerOrbitaMode.
    orbita: ["ambient", "deephouse", "minimal"],
    // "Taller" 🏭: género VIRTUAL sobre industrial (2026-11-05), mismo contrato que sueño/órbita: el setter lo
    // reescribe a 'industrial' + autoComposerTallerMode; este pool solo lo hace aparecer en los selectores que se
    // construyen desde aquí (el compacto de escritorio: «no me deja seleccionar taller desde la vista compacta»).
    taller: ["industrial", "ritualDrone"],
    // "Asia" 🏯: género VIRTUAL sobre world (2026-11-09), el mismo contrato: el setter lo reescribe a 'world' +
    // autoComposerAsiaMode y el pool de caras le da las suyas (Asia oriental y sudeste, tradicional).
    // "Dub" 🎚: VIRTUAL sobre reggae (2026-12-14), el mismo contrato: setter → 'reggae' + autoComposerDubMode.
    dub: ["reggae", "ambient"],
    asia: ["ambient", "ritualDrone"],   // claves de STYLE_PRESETS: lo contemplativo y lo ritual (gamelan, templo)
    // Palimpsesto: vecinos contemplativos y escasos (el pool solo pesa en la fusión mixed;
    // el material real lo pone su corpus). Minimal por la austeridad, no por el club.
    palimpsesto: ["ambient", "minimal", "newage"],
    // Palimpsesto Hard: el mismo tronco pero por el lado visceral, así que sus vecinos de
    // fusión son los de la electrónica dura, no los contemplativos.
    // ESTA FILA NO ES DECORATIVA (2026-08-22, el usuario: "si selecciono palimpsesto hard
    // se selecciona combinar"): rebuildAutoDjGenreSelect construye las opciones del selector
    // Pro DESDE ESTA TABLA, y cuando el valor elegido no está aquí cae a "mixed" — que en ese
    // desplegable se llama 🎨 Combinar. O sea que el género se elegía y el selector saltaba
    // solo a otro modo. Sueño y órbita tienen su fila por lo mismo.
    "palimpsesto-hard": ["industrial", "hardTechno", "minimal"],

    // ========= META =========
    mixed: ["industrial", "hardTechno", "goa", "acidGoa", "ambient", "ritualDrone"],
    edm:   ["house", "techno", "trance", "dubstep"],
  };

  /**
   * Géneros que usan instrumentación de banda real
   */
  const AUTO_COMPOSER_REAL_BAND_GENRES = new Set(["rock", "punk", "reggae", "ska", "metal", "funkrock", "grunge", "blues", "jazz", "pop", "hardrock", "salsa", "latin", "bossanova", "soul", "funk", "gospel", "country", "rnb"]);

  // ============================================
  // TRANSICIONES ENTRE GÉNEROS
  // ============================================

  /**
   * Mapa de géneros compatibles para transiciones suaves
   */
  const AUTO_COMPOSER_GENRE_TRANSITIONS = {
    house: ["techno", "trance", "lofi", "ambient", "drumandbass", "deephouse", "techhouse"],
    techno: ["house", "hardtechno", "industrial", "drumandbass", "trance", "minimal", "acid"],
    hardtechno: ["techno", "industrial", "drumandbass", "dubstep", "gabber", "acid"],
    trance: ["house", "techno", "goa", "ambient", "psytrance"],
    goa: ["trance", "ambient", "techno", "psytrance"],
    drumandbass: ["techno", "dubstep", "trap", "hardtechno", "breakbeat"],
    trap: ["dubstep", "drumandbass", "lofi", "dark", "drill", "reggaeton"],
    dubstep: ["trap", "drumandbass", "hardtechno", "breakbeat"],
    lofi: ["ambient", "house", "trap", "deephouse"],
    ambient: ["lofi", "trance", "goa", "house", "deephouse", "synthwave"],
    industrial: ["techno", "hardtechno", "dark", "dubstep", "gabber", "metal"],
    dark: ["industrial", "ambient", "techno", "dubstep", "minimal"],
    rock: ["punk", "ska", "industrial", "metal"],
    punk: ["rock", "ska", "hardcore", "metal"],
    reggae: ["ska", "lofi", "ambient", "afrobeats"],
    ska: ["reggae", "punk", "rock"],
    mixed: ["house", "techno", "trance", "ambient"],
    psytrance: ["goa", "trance", "techno", "hardtechno"],
    breakbeat: ["drumandbass", "dubstep", "hardtechno", "techno"],
    minimal: ["techhouse", "techno", "ambient", "deephouse", "dark"],
    techhouse: ["house", "minimal", "deephouse", "techno"],
    deephouse: ["house", "techhouse", "ambient", "lofi", "afrobeats"],
    acid: ["techno", "hardtechno", "minimal", "industrial"],
    gabber: ["hardtechno", "industrial", "hardcore", "acid"],
    hardcore: ["punk", "gabber", "industrial", "hardtechno", "metal"],
    metal: ["rock", "punk", "hardcore", "industrial", "grunge"],
    synthwave: ["ambient", "deephouse", "lofi", "trance"],
    drill: ["trap", "dark", "dubstep"],
    afrobeats: ["reggae", "deephouse", "house", "reggaeton"],
    reggaeton: ["trap", "afrobeats", "house"],
    // Transiciones para nuevos géneros
    hardrock: ["rock", "metal", "punk", "hardcore"],
    hiphop: ["trap", "lofi", "drill", "reggaeton"],
    chillout: ["ambient", "lofi", "deephouse", "synthwave"],
    jazz: ["blues", "lofi", "ambient", "funk"],
    funk: ["blues", "soul", "house", "hiphop"],
    gospel: ["soul", "blues", "funk", "jazz"],   // su vecindario natural: la familia negra americana
    country: ["blues", "rock", "acustico", "pop"],   // del honky-tonk al folk: sus vecinos de verdad
    rnb: ["soul", "hiphop", "lofi", "funk"],         // el R&B moderno vive entre el soul y el hiphop
    // DISCO (2026-10-29): sale del funk y el soul de Filadelfia y engendra el house; su pariente pop es el dance.
    disco: ["funk", "soul", "house", "pop"],
    pop: ["house", "synthwave", "edm", "deephouse"],
    arabic: ["ambient", "trance", "goa", "dark"],
    edm: ["house", "trance", "dubstep", "techno"],
    funkrock: ["rock", "funk", "blues", "grunge", "punk"],
    grunge: ["rock", "punk", "metal", "industrial", "funkrock", "blues"],
    // Folk atlántico: transiciona hacia vecinos acústicos/atmosféricos.
    celtic: ["world", "ambient", "newage", "arabic"],
    medieval: ["celtic", "ambient", "newage", "arabic", "classical"],
    // Balcánico: vecinos modales/étnicos y acústicos.
    balkan: ["arabic", "world", "celtic", "ambient"],
    balkanbeats: ["balkan", "breakbeat", "drumandbass", "world"],
    fusion: ["funk", "breakbeat", "house", "edm"],
    asiandub: ["drumandbass", "reggae", "indian", "breakbeat"],   // 'dub' no existe como género → caía a "mixed" (industrial)
    // PAREJA SOUND SYSTEM (2026-07-09): jungle (breaks 160+ con alma reggae) y
    // raggamuffin (dancehall digital) comparten raíces con reggae/dub/dnb.
    jungle: ["drumandbass", "breakbeat", "reggae", "raggamuffin"],   // 'dub'→raggamuffin (dub no es clave; caía a mixed)
    raggamuffin: ["reggae", "jungle", "hiphop"],                     // 'dub'→jungle (la pareja sound system)
    gypsyswing: ["balkan", "balkanbeats", "breakbeat", "world"],
    flamenco: ["world", "arabic", "gypsyswing", "salsa", "acustico"],
    acustico: ["flamenco", "bossanova", "celtic", "chillout"],
    // FUERA DEL GRAFO POR COMPLETO hasta la auditoría del 2026-08-12: estos seis no tenían
    // NI vecinos de salida NI nadie que les apuntara, así que la rotación solo llegaba a
    // ellos por el fallback al pool entero — en la práctica, casi nunca (medido: 0,00 % del
    // tiempo en 200.000 cambios). No era una decisión: es que nunca se les escribió la fila.
    // Se declaran sus SALIDAS con afinidades idiomáticas; las ENTRADAS las genera sola la
    // simetrización de abajo.
    latin: ["salsa", "bossanova", "afrobeats", "world"],          // familia latina
    nativeamerican: ["world", "ambient", "newage", "celtic"],      // étnico contemplativo
    orchestral: ["classical", "cinematic", "medieval"],            // orquestal
    cinematic: ["orchestral", "classical", "dark", "ambient"],     // banda sonora: épica y sombra
    palimpsesto: ["ambient", "newage", "minimal", "chillout"],     // contemplativo con memoria
    ingravidez: ["ambient", "newage", "chillout"],                 // atmosférico puro
  };

  // ============================================
  // LISTA DE TODOS LOS GÉNEROS
  // ============================================

  const AUTO_COMPOSER_ALL_GENRES = [
    "house", "techno", "hardtechno", "trance", "goa", "drumandbass",
    "trap", "dubstep", "lofi", "ambient", "industrial", "dark",
    "rock", "punk", "reggae", "ska", "mixed",
    "psytrance", "breakbeat", "minimal", "techhouse", "deephouse",
    "acid", "gabber", "hardcore",
    "metal", "synthwave", "drill", "afrobeats", "reggaeton",
    "hardrock", "hiphop", "chillout", "jazz", "blues", "funk", "pop", "arabic", "edm",
    "funkrock", "grunge",
    // --- Géneros añadidos ---
    "salsa", "latin", "bossanova", "soul", "indian", "nativeamerican",
    // GOSPEL (2026-09-05): llevaba meses poblado en seis tablas —órgano Hammond y piano de
    // cola en el mapa de instrumentos, la suspensión más alta de todo el motor (0,7), pedal
    // armónico, préstamo modal— y NO estaba en el catálogo, así que nada de eso sonaba
    // jamás. El propio repo lo había diagnosticado el 31-08 y aun así se le siguieron
    // escribiendo filas: los barridos por familia escriben "soul, funk, gospel, rnb" de
    // corrido porque musicalmente van juntos, y nadie mira el catálogo.
    "gospel",
    // COUNTRY y RNB: los otros dos fantasmas del mismo diagnóstico. El country tenía ya
    // Telecaster, banjo, contrabajo y FIDDLE declarados; el R&B, Rhodes y cuerdas. Todo
    // escrito en barridos por familia y nada de ello sonaba.
    "country", "rnb",
    // DISCO (2026-10-29, el usuario: «sácalo»): el último fantasma. Tenía baterías propias desde el 08-11 y caras de
    // disco de verdad desde hoy (philadelphia, salsoul, funk-chic, eurodisco, cósmica), pero nunca estuvo aquí: no
    // salía en el selector ni en la radio.
    "disco",
    // TALLER 🏭 (2026-11-05): virtual sobre industrial, como sueño y órbita sobre ingravidez (el setter lo reescribe).
    "taller",
    // ASIA 🏯 (2026-11-09): virtual sobre world (Japón, China, Corea, Java, Bali; la India sigue en indian).
    "asia",
    // DUB 🎚 (2026-12-14): virtual sobre reggae; el técnico de dub (tecnico-de-dub.js) toca la mesa.
    "dub",
    "classical", "orchestral", "cinematic", "newage", "ingravidez", "sueno", "orbita", "world",
    // Folk atlántico (celta/gallego/vasco): modal diatónico con bordón, fiddle/
    // gaita/acordeón. Los sub-estilos (jig/reel/muñeira/aire) entran por receta.
    "celtic",
    "medieval",
    // Balcánico (brass band / horo búlgaro / roma): métrica aksak (9/8, 7/8),
    // escalas con 2ª aumentada (frigio dominante), clarinete/trompeta/acordeón.
    "balkan",
    // Balkan beats: la banda balcánica/gitana (clarinete/violín/acordeón/trompeta, frigio
    // dominante) sobre base electrónica breakbeat/dub — balkan de club, balkan-dub y swing gitano electrónico.
    "balkanbeats",
    "fusion",
    // Asian dub: jungle/drum&bass + dub + raga/bhangra (oud/flauta/violín + guitarra
    // distorsionada) — el asian underground londinense de los 90.
    "asiandub",
    "jungle",
    "raggamuffin",
    // Gypsy swing: electro-swing + manouche gitano (violín/clarinete/acordeón/guitarra
    // española) en menor gitana (doble armónica) — swing gitano electrónico y balkan-dub.
    "gypsyswing",
    // CANCIÓN DE AUTOR (2026-08-05, encargo del usuario): guitarra española que ACOMPAÑA
    // (arpegios y acordes abiertos, no falsetas), melodía cantable con respiración de voz
    // y flauta que responde. Emparentado con flamenco por el instrumento y con celtic por
    // el fraseo, pero no es ninguno de los dos: aquí manda la CANCIÓN.
    "acustico",
    // Flamenco: guitarra española, cadencia andaluza (frigio), rasgueo/palmas/cajón. Ruta MACRO
    // (como gypsyswing), NO band-composer. Palos: bulería/soleá/rumba/tangos/alegrías/fandango.
    "flamenco",
    // Palimpsesto: el género con MEMORIA ENTRE CANCIONES. El lead no se genera: se CITA de
    // un corpus persistente (motivos heredados, correcciones enlazadas, decadencia de lo no
    // citado). Contemplativo, escaso, el ataque como material. Ver palimpsesto-corpus.js.
    "palimpsesto",
    // Palimpsesto Hard 🪓: género VIRTUAL, igual que sueño y órbita — el setter canónico
    // (set-auto-composer-genre) lo reescribe a "palimpsesto" y enciende
    // autoComposerPalimpsestoDuro, con lo que el sorteo de recetas rota solo las dos
    // viscerales (raspado / sobrescritura). Estaba en los dos selectores estáticos del
    // HTML desde que se creó, pero NO aquí — y la radio de Ravero no lee el HTML: construye
    // su desplegable desde esta lista (render-ahead-probe: TODOS_GENEROS). Resultado, el
    // usuario: "haz que aparezca palimpsesto hard para poder seleccionar en el autodj".
    // Sueño y órbita sí estaban en la lista y por eso ellos sí salían: era esta ausencia,
    // no el mecanismo, lo que lo hacía inalcanzable desde la radio.
    "palimpsesto-hard"
  ];

  // ============================================
  // SONG FORMS (Estructuras de canción)
  // ============================================

  const AUTO_COMPOSER_SONG_FORMS = {
    classic: ["intro", "build", "drop", "break", "build", "drop", "outro"],
    extended: ["intro", "build", "drop", "break", "build", "drop", "break", "build", "drop", "outro"],
    minimal: ["intro", "drop", "break", "drop", "outro"],
    progressive: ["intro", "build", "build", "drop", "break", "build", "drop", "drop", "outro"],
    live: ["intro", "loop", "loop", "loop", "outro"],
    dj: ["drop", "drop", "break", "drop"],
    band: ["intro", "verse", "chorus", "verse", "chorus", "bridge", "chorus", "outro"],
    punk: ["intro", "verse", "chorus", "verse", "chorus", "breakdown", "chorus", "outro"],
    reggae: ["intro", "verse", "chorus", "bridge", "verse", "chorus", "outro"],
    techno_loop: ["intro", "loop", "build", "drop", "loop", "drop", "break", "drop", "outro"],
    trap_song: ["intro", "verse", "hook", "verse", "hook", "bridge", "hook", "outro"],
    ambient_drone: ["intro", "evolve", "peak", "evolve", "decay", "outro"],
    lofi_session: ["intro", "loop", "loop", "bridge", "loop", "outro"],
    metal_song: ["intro", "verse", "chorus", "verse", "chorus", "solo", "breakdown", "chorus", "outro"],
    synthwave_drive: ["intro", "verse", "chorus", "bridge", "chorus", "outro"],
    drill_track: ["intro", "verse", "hook", "verse", "hook", "outro"],
    afro_groove: ["intro", "groove", "chorus", "groove", "chorus", "break", "groove", "outro"],
  };

  // ============================================
  // SONG FORM VALIDATION & OPTIONS
  // ============================================

  /**
   * Set de IDs válidos de formas de canción para validación de UI.
   * Incluye tanto las formas del objeto AUTO_COMPOSER_SONG_FORMS como
   * variantes especiales para géneros específicos.
   */
  const AUTO_COMPOSER_VALID_SONG_FORM_IDS = new Set([
    "auto",
    "classic",
    "festival-edm",
    "deep-house-journey",
    "cinematic-drop",
    "techno-peak-time",
    "lofi-tape",
    "dnb-roller",
    "warmup-set",
    "prime-time-set",
    "closing-set",
    // Tres dramaturgias que no son la de siempre (2026-09-15): sin-respiro (techno sin
    // breakdown), corte-temprano (el hueco al 28 % y luego todo subida) y doble-caida (dos
    // drops con un break corto en medio). Ver get-macro-phase-profile.
    "sin-respiro",
    "corte-temprano",
    "doble-caida",
    "punk-fast",
    "reggae-dub",
    "rock-anthem",
    "metal-breakdown",
    "pop-radio",
    "ska-party",
    "reggae-roots",
    "arabic-journey",
  ]);

  /**
   * Opciones válidas de longitud de canción (en barras o "auto").
   */
  const AUTO_COMPOSER_SONG_LENGTH_OPTIONS = new Set(["auto", 32, 64, 96]);

  /**
   * Pools de estilos para géneros con instrumentación real (banda).
   * Permite combinar géneros relacionados en estilos.
   */
  const AUTO_COMPOSER_REAL_STYLE_POOLS = {
    rock: ["rock", "punk"],
    punk: ["punk", "rock"],
    hardrock: ["hardrock", "rock", "metal"],
    funkrock: ["funkrock", "funk", "rock"],
    grunge: ["grunge", "rock", "punk"],
    reggae: ["reggae", "ska"],
    ska: ["ska", "reggae"],
  };

  /**
   * Tamaño del historial de géneros recientes para evitar repeticiones.
   */
  const AUTO_COMPOSER_GENRE_HISTORY_SIZE = 5;

  // ============================================
  // GENRE PROFILES
  // ============================================

  // AUTO_COMPOSER_GENRE_PROFILES: copia hardcodeada (metadatos por genero) eliminada. La version de
  // composicion que usa el sistema vive en src/config/auto-composer-profiles.js -> window.

  // ============================================
  // SCALE MAP
  // ============================================

  const AUTO_COMPOSER_SCALE_MAP = {
    chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    melodicMinor: [0, 2, 3, 5, 7, 9, 11],
    pentatonic: [0, 2, 4, 7, 9],
    minorPentatonic: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    wholetone: [0, 2, 4, 6, 8, 10],
    diminished: [0, 2, 3, 5, 6, 8, 9, 11],
    augmented: [0, 3, 4, 7, 8, 11],
    arabic: [0, 1, 4, 5, 7, 8, 11],
    japanese: [0, 1, 5, 7, 8],
    // ASIA 🏯 (2026-11-09). `yo`: la pentatónica japonesa SIN semitonos de las canciones de fiesta y de trabajo (frente
    // a in-sen = japanese, la de la cámara y el templo). `pelog` y `selisir` son las escalas de los gamelanes de los
    // bancos, por RANURAS: cada grado es la tecla grabada más cercana (pelog: saron/demung de Java, relativo a D;
    // selisir: gangsa de Bali, relativo a D#). Sus caras fijan esa tónica, porque el gamelan no se transporta.
    yo: [0, 2, 5, 7, 9],
    pelog: [0, 1, 3, 6, 7, 8, 10],
    selisir: [0, 1, 5, 6, 11],
    hungarian: [0, 2, 3, 6, 7, 8, 11],
    // Folk celta/vasco: dórico es el modo nuclear (la 6ª mayor sobre tónica menor
    // es la firma del jig/reel y del aire vasco); el mixolidio lo aporta el reroll.
    celtic: [0, 2, 3, 5, 7, 9, 10],
    // MEDIEVAL: dórico. De los ocho modos eclesiásticos es el más reconocible y el
    // que menos se parece a mayor/menor moderno sin llegar al exotismo del frigio.
    // Las recetas cambian a phrygian/lydian/mixolydian por subgénero.
    medieval: [0, 2, 3, 5, 7, 9, 10],
    // Balcánico: menor "gitana"/húngara — la 2ª aumentada (3→6) es la firma del horo
    // y del brass band roma. Pariente de hungarian/arabic; da el sabor inconfundible.
    balkan: [0, 2, 3, 6, 7, 8, 11],
    balkanbeats: [0, 2, 3, 6, 7, 8, 11],   // frigio dominante gitano, heredado de balkan
    fusion: [0, 2, 3, 5, 7, 9, 10],        // dórico: el modo del funk y del acid-jazz
  };

  // ============================================
  // MELODY PROFILES
  // ============================================

  /**
   * Perfiles de melodía por género
   * Nota: acid tiene densidad alta y leapSize pequeño — el carácter del
   * TB-303 es repetitivo y cromático, no melódico en saltos.
   * gabber y minimal tienen restChance alto — el espacio es el punto.
   */
  // AUTO_COMPOSER_MELODY_PROFILES: copia hardcodeada eliminada (consolidado). La version efectiva
  // la construye src/config/auto-composer-profiles.js (dinamica) y se exporta a window.

  // ============================================
  // TONE PROFILES (stub - definición real en auto-composer-profiles.js)
  // ============================================

  /**
   * NOTA: Los tone profiles completos están definidos en:
   * src/config/auto-composer-profiles.js
   *
   * Este stub existe solo para compatibilidad durante la carga inicial.
   * Se sobrescribe cuando auto-composer-profiles.js se carga.
   */
  const AUTO_COMPOSER_TONE_PROFILES = {
    mixed: {
      kick: 7600, snare: 7000, hihat: 9800, bass: 1500, clap: 7000, drive: 12, fuzz: 0.10,
      swing: 0.12, humanize: 0.05, sidechain: 0.50, sidechainSource: "kick",
      eqLow: 0, eqMid: 0, eqHigh: 0, busDrums: 0.94, busMusic: 0.92,
      freeverb: { enabled: false, roomSize: 0.6, damping: 0.35, wet: 0.22, dry: 0.78 },
      delayMix: 0.16, comp: 0.50, channelVols: { kick: 0.94, snare: 0.86, hihat: 0.78, bass: 0.92, clap: 0.82 },
      saturationType: "tube"
    }
  };

  // ============================================
  // MULTIBAND PROFILES
  // ============================================

  /**
   * Perfiles de compresión multibanda por género.
   * v2: añadidos hardtechno, psytrance, breakbeat, minimal, techhouse,
   *     deephouse, acid, gabber. Corregido mixed → enabled: true.
   */
  // Tabla local ELIMINADA (auditoría 2026-07-08): la que SUENA es la de
  // src/config/auto-composer.js (34 géneros, superset); esta copia solo la leía
  // la auto-validación interna, que validaba contra una tabla que no sonaba.

  // ============================================
  // PHRASE PROFILES
  // ============================================

  /**
   * Perfiles de estructura de frases por género.
   * v2: añadidos todos los géneros principales. Los géneros extra (pop,
   * reggaeton, etc.) se mantienen como extensiones futuras.
   */
  const AUTO_COMPOSER_GENRE_PHRASE_PROFILE = {
    // ACUSTICO: canción de autor — frases de 8 y forma verso/estribillo, con la canción
    // MÁS CORTA del catálogo (80 compases ≈ 3,5 min a su tempo): una canción de guitarra
    // y voz se acaba cuando se acaba la letra, no cuando el DJ decide.
    acustico:    { bars: 8,  livePhraseBars: 16, songLengthBars: 80, songForm: "classic" },
    // Géneros principales
    // GOSPEL: forma de CANCIÓN, no de pista de baile — frases de 8, tema corto (120 compases
    // ≈ 5 min a su tempo) y estructura clásica verso/estribillo, porque el que manda es el
    // texto que canta el coro, no la mezcla.
    gospel:      { bars: 8,  livePhraseBars: 16, songLengthBars: 120, songForm: "classic" },
    // COUNTRY: canción de tres minutos y medio con estribillo — la forma más corta y clásica
    // del catálogo junto a la del cantautor, porque aquí manda la historia que se cuenta.
    country:     { bars: 8,  livePhraseBars: 16, songLengthBars: 96,  songForm: "classic" },
    // RNB: tema de radio, con espacio para que la voz respire entre frases.
    rnb:         { bars: 8,  livePhraseBars: 16, songLengthBars: 112, songForm: "classic" },
    house:       { bars: 8,  livePhraseBars: 16, songLengthBars: 168, songForm: "classic" },
    disco:       { bars: 8,  livePhraseBars: 16, songLengthBars: 144, songForm: "classic" },   // canción de banda: un poco más corta que el set de house
    techno:      { bars: 8,  livePhraseBars: 16, songLengthBars: 64, songForm: "techno_loop" },
    hardtechno:  { bars: 8,  livePhraseBars: 16, songLengthBars: 200, songForm: "extended" },
    trance:      { bars: 8,  livePhraseBars: 32, songLengthBars: 232, songForm: "progressive" },
    goa:         { bars: 8,  livePhraseBars: 32, songLengthBars: 232, songForm: "progressive" },
    psytrance:   { bars: 8,  livePhraseBars: 32, songLengthBars: 240, songForm: "progressive" },
    drumandbass: { bars: 4,  livePhraseBars: 8,  songLengthBars: 196, songForm: "classic" },
    breakbeat:   { bars: 4,  livePhraseBars: 8,  songLengthBars: 160, songForm: "classic" },
    trap:        { bars: 8,  livePhraseBars: 16, songLengthBars: 56, songForm: "trap_song" },
    dubstep:     { bars: 8,  livePhraseBars: 16, songLengthBars: 160, songForm: "classic" },
    lofi:        { bars: 8,  livePhraseBars: 16, songLengthBars: 48, songForm: "lofi_session" },
    ambient:     { bars: 16, livePhraseBars: 32, songLengthBars: 64, songForm: "ambient_drone" },
    // Palimpsesto: piezas LARGAS a propósito — la ley del corpus (citar/corregir/decaer)
    // necesita tiempo para producir consecuencias audibles. Frases largas, forma de deriva.
    palimpsesto: { bars: 16, livePhraseBars: 32, songLengthBars: 96, songForm: "ambient_drone" },
    industrial:  { bars: 8,  livePhraseBars: 16, songLengthBars: 176, songForm: "classic" },
    dark:        { bars: 8,  livePhraseBars: 16, songLengthBars: 144, songForm: "classic" },
    minimal:     { bars: 16, livePhraseBars: 32, songLengthBars: 208, songForm: "minimal" },
    techhouse:   { bars: 8,  livePhraseBars: 16, songLengthBars: 176, songForm: "classic" },
    deephouse:   { bars: 8,  livePhraseBars: 16, songLengthBars: 184, songForm: "classic" },
    acid:        { bars: 8,  livePhraseBars: 16, songLengthBars: 168, songForm: "classic" },
    gabber:      { bars: 4,  livePhraseBars: 8,  songLengthBars: 140, songForm: "extended" },
    hardcore:    { bars: 4,  livePhraseBars: 8,  songLengthBars: 108, songForm: "punk" },
    rock:        { bars: 8,  livePhraseBars: 16, songLengthBars: 96, songForm: "band" },
    hardrock:    { bars: 8,  livePhraseBars: 16, songLengthBars: 112, songForm: "band" },
    funkrock:    { bars: 8,  livePhraseBars: 16, songLengthBars: 96, songForm: "band" },
    grunge:      { bars: 8,  livePhraseBars: 16, songLengthBars: 96, songForm: "band" },
    punk:        { bars: 4,  livePhraseBars: 8,  songLengthBars: 104, songForm: "punk" },
    reggae:      { bars: 8,  livePhraseBars: 16, songLengthBars: 88, songForm: "reggae" },
    ska:         { bars: 8,  livePhraseBars: 16, songLengthBars: 120, songForm: "band" },
    mixed:       { bars: 8,  livePhraseBars: 16, songLengthBars: 120, songForm: "classic" },
    // Orquestales (2026-07-10 'el navegador se congela'): caían al default (mixed,
    // songLength 64 = ~258 clips sembrados). Con sus voces REALES pesadas (orquesta),
    // 258 clips ahogaban el scheduler ANTES de que el mantenimiento pudiera podar →
    // congelación. Timeline a la MITAD (32) + frases largas (bars 8) = ~130 clips,
    // sostenible como techno (que sobra CPU con voces synth ligeras).
    classical:   { bars: 8,  livePhraseBars: 16, songLengthBars: 104, songForm: "classic" },
    orchestral:  { bars: 8,  livePhraseBars: 16, songLengthBars: 104, songForm: "classic" },
    cinematic:   { bars: 8,  livePhraseBars: 16, songLengthBars: 88, songForm: "classic" },

    // Géneros adicionales con perfiles completos
    metal:       { bars: 8,  livePhraseBars: 16, songLengthBars: 96, songForm: "metal_song" },
    synthwave:   { bars: 8,  livePhraseBars: 16, songLengthBars: 64, songForm: "synthwave_drive" },
    drill:       { bars: 8,  livePhraseBars: 16, songLengthBars: 48, songForm: "drill_track" },
    afrobeats:   { bars: 8,  livePhraseBars: 16, songLengthBars: 64, songForm: "afro_groove" },
    reggaeton:   { bars: 8,  livePhraseBars: 16, songLengthBars: 88, songForm: "classic" },

    // Géneros de extensión futura (mantenidos por compatibilidad)
    pop:         { bars: 8,  livePhraseBars: 16, songLengthBars: 88, songForm: "classic" },
    arabic:      { bars: 8,  livePhraseBars: 16, songLengthBars: 32, songForm: "arabic-journey" },
    // Celtic NECESITA songForm propio (≠"auto"): sin él, al aplicar el género el songForm
    // caía a "auto", que RESETEA autoComposerGenreManualLock=false (set-song-form.js:11) →
    // el AutoDJ rotaba a otro género (p.ej. hardtechno) y "celta sonaba a techno". Con un
    // songForm fijo el lock aguanta y el género se queda en celta. (Igual que arabic.)
    celtic:      { bars: 8,  livePhraseBars: 16, songLengthBars: 112, songForm: "classic" },
    // Frases LARGAS: la música medieval respira por puncta repetidas, no por
    // estribillos de 8 compases. songForm "classic" sirve; el doble final ouvert/clos
    // lo pone el idioma, no la forma de canción.
    medieval:    { bars: 8,  livePhraseBars: 16, songLengthBars: 88, songForm: "classic" },
    // Balcánico: songForm propio (≠"auto") por la misma razón que celtic/arabic — que el
    // lock de género aguante y no rote a un set de DJ ("balcánico sonaba a techno").
    balkan:      { bars: 8,  livePhraseBars: 16, songLengthBars: 112, songForm: "classic" },
    balkanbeats: { bars: 8,  livePhraseBars: 16, songLengthBars: 128, songForm: "classic" },
    fusion:      { bars: 8,  livePhraseBars: 16, songLengthBars: 128, songForm: "classic" },
    asiandub:    { bars: 4,  livePhraseBars: 8,  songLengthBars: 160, songForm: "classic" },
    jungle:      { bars: 4,  livePhraseBars: 8,  songLengthBars: 188, songForm: "classic" },
    raggamuffin: { bars: 4,  livePhraseBars: 8,  songLengthBars: 76, songForm: "classic" },
    gypsyswing:  { bars: 8,  livePhraseBars: 16, songLengthBars: 144, songForm: "classic" },
    flamenco:    { bars: 8,  livePhraseBars: 16, songLengthBars: 88, songForm: "classic" },
    // chillout: downtempo suave — frases de 8 como lofi pero canciones más largas
    // (sesión de sofá, no loop de estudio).
    chillout:    { bars: 8,  livePhraseBars: 16, songLengthBars: 72, songForm: "classic" },
    // newage: respira como ambient — frases LARGAS (16) y forma de deriva, sin
    // verso/estribillo; la pieza es un paisaje, no una canción.
    newage:      { bars: 16, livePhraseBars: 32, songLengthBars: 64, songForm: "ambient_drone" },
    // nativeamerican: la flauta frasea largo y con aire — frases de 8 y pieza corta,
    // lo que dura el canto alrededor del tambor.
    nativeamerican: { bars: 8, livePhraseBars: 16, songLengthBars: 64, songForm: "classic" },
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  function getToneProfile(genre) {
    // Usa la versión de window (definida en auto-composer-profiles.js) si existe
    const profiles = window.AUTO_COMPOSER_TONE_PROFILES || AUTO_COMPOSER_TONE_PROFILES;
    return profiles[genre] || null;
  }

  function getCompatibleTransitions(genre) {
    return AUTO_COMPOSER_GENRE_TRANSITIONS[genre] || [];
  }

  function getScaleIntervals(scaleName) {
    // Caía a CROMÁTICA ante cualquier nombre desconocido: 12 semitonos = ninguna
    // cuantización, el peor fallback posible para un motor modal (y su gemelo
    // src/autocomposer/get-scale-intervals.js caía a menor, así que las dos
    // funciones homónimas discrepaban). Ahora ambas resuelven por clave canónica
    // y comparten el mismo respaldo conservador, avisando una vez.
    if (typeof window !== 'undefined' && typeof window.gradosDeEscala === 'function') {
      return window.gradosDeEscala(scaleName, 'getScaleIntervals');
    }
    return AUTO_COMPOSER_SCALE_MAP[scaleName] || AUTO_COMPOSER_SCALE_MAP.minor;
  }

  function isRealBandGenre(genre) {
    return AUTO_COMPOSER_REAL_BAND_GENRES.has(genre);
  }

  function getStylePool(genre) {
    return AUTO_COMPOSER_STYLE_POOLS[genre] || AUTO_COMPOSER_STYLE_POOLS.mixed;
  }

  function getSongForm(formId) {
    return AUTO_COMPOSER_SONG_FORMS[formId] || AUTO_COMPOSER_SONG_FORMS.classic;
  }

  function getAutoComposerConfigInfo() {
    return {
      totalGenres: AUTO_COMPOSER_ALL_GENRES.length,
      genres: AUTO_COMPOSER_ALL_GENRES,
      scales: Object.keys(AUTO_COMPOSER_SCALE_MAP),
      songForms: Object.keys(AUTO_COMPOSER_SONG_FORMS),
      realBandGenres: [...AUTO_COMPOSER_REAL_BAND_GENRES],
    };
  }

  /**
   * Valida que todos los géneros tienen todos sus perfiles.
   * Útil para detectar futuros desajustes en desarrollo.
   * @returns {Object} Reporte de géneros con perfiles faltantes
   */
  function validateProfiles() {
    const report = {};
    // Usa versiones de window si están disponibles (definidas en auto-composer-profiles.js)
    const toneProfiles = window.AUTO_COMPOSER_TONE_PROFILES || AUTO_COMPOSER_TONE_PROFILES;
    const melodyProfiles = window.AUTO_COMPOSER_MELODY_PROFILES || {};
    const genreProfiles = window.AUTO_COMPOSER_GENRE_PROFILES || {};
    for (const genre of AUTO_COMPOSER_ALL_GENRES) {
      const missing = [];
      if (!genreProfiles[genre])                   missing.push("genreProfile");
      if (!toneProfiles[genre])                    missing.push("toneProfile");
      if (!melodyProfiles[genre])                  missing.push("melodyProfile");
      if (!AUTO_COMPOSER_GENRE_PHRASE_PROFILE[genre]) missing.push("phraseProfile");
      if (missing.length > 0) report[genre] = missing;
    }
    const ok = Object.keys(report).length === 0;
    if (ok) {
      console.log('[AutoComposerConfig] Todos los perfiles completos');
    } else {
      console.warn('[AutoComposerConfig] Perfiles faltantes:', report);
    }
    return report;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const AutoComposerConfig = {
    AUTO_COMPOSER_STYLE_POOLS,
    AUTO_COMPOSER_REAL_BAND_GENRES,
    AUTO_COMPOSER_GENRE_TRANSITIONS,
    AUTO_COMPOSER_ALL_GENRES,
    AUTO_COMPOSER_SONG_FORMS,
    AUTO_COMPOSER_VALID_SONG_FORM_IDS,
    AUTO_COMPOSER_SONG_LENGTH_OPTIONS,
    AUTO_COMPOSER_REAL_STYLE_POOLS,
    AUTO_COMPOSER_GENRE_HISTORY_SIZE,
    AUTO_COMPOSER_SCALE_MAP,
    AUTO_COMPOSER_TONE_PROFILES,
    AUTO_COMPOSER_GENRE_PHRASE_PROFILE,

    getToneProfile,
    getCompatibleTransitions,
    getScaleIntervals,
    isRealBandGenre,
    getStylePool,
    getSongForm,
    getAutoComposerConfigInfo,
    validateProfiles,
  };

  window.AutoComposerConfig = AutoComposerConfig;

  window.AUTO_COMPOSER_STYLE_POOLS = AUTO_COMPOSER_STYLE_POOLS;
  window.AUTO_COMPOSER_REAL_BAND_GENRES = AUTO_COMPOSER_REAL_BAND_GENRES;
  /**
   * LA VECINDAD SE SIMETRIZA: si de A se puede ir a B, de B se puede volver a A.
   *
   * Origen (auditoría 2026-08-12, medido): el ravero se quedaba ATRAPADO en la electrónica.
   * `pickNextAutoComposerGenre` sortea dentro de `AUTO_COMPOSER_GENRE_TRANSITIONS[actual]`,
   * así que esta tabla ES el grafo por el que se mueve la sesión — y estaba a medias:
   *   · 110 de sus 222 aristas (el 50 %) iban en UN SOLO SENTIDO
   *   · DIEZ géneros tenían CERO vías de entrada (jazz, pop, hardrock, latin, orchestral,
   *     cinematic, nativeamerican…): nadie podía saltar a ellos salvo desde los 16 géneros
   *     sin entrada propia, que caen al pool completo. Inalcanzables en la práctica.
   * Simulado sobre 200.000 cambios: la electrónica ocupaba el **71,6 %** del tiempo (le
   * tocaría 33,3 %), world y band un 9 % cada una (les tocaría 32 % y 27 %), y jazz, pop o
   * cinematic salían el 0,00 %. Estando en un electrónico solo había un 17 % de salir de la
   * familia: SEIS géneros electrónicos seguidos de media, que a 3-4 min por canción son
   * 20-25 minutos sin salir de ahí. Eso es lo que se oye como "al rato suena monótono".
   *
   * No es una decisión artística: es una tabla que creció a trozos. Se corrige añadiendo la
   * VUELTA de cada arista que ya existe — no se inventa ninguna afinidad nueva, y en un DJ
   * set la relación es simétrica: si de house se sale a drumandbass, de drumandbass se
   * vuelve a house. Tras simetrizar (mismos 200.000 cambios): electrónica 45,8 %, world
   * 24,5 %, band 21,6 %, y ningún género por debajo del 0,3 %.
   *
   * Los VIRTUALES quedan fuera como destino: `sueno` y `orbita` se reescriben a ingravidez
   * en el setter y `mixed` es el fallback — meterlos en la rotación los haría sonar como si
   * fueran géneros propios. Sí conservan sus vecinos de salida si los tenían.
   * Knob: window.VECINDAD_SIMETRICA = false para volver al grafo dirigido de antes.
   */
  (function simetrizarVecindadDeGeneros() {
    if (typeof window !== 'undefined' && window.VECINDAD_SIMETRICA === false) return;
    const VIRTUALES = new Set(['sueno', 'orbita', 'taller', 'asia', 'dub', 'mixed']);
    for (const [origen, vecinos] of Object.entries(AUTO_COMPOSER_GENRE_TRANSITIONS)) {
      if (!Array.isArray(vecinos)) continue;
      for (const destino of vecinos) {
        if (VIRTUALES.has(destino)) continue;
        if (!Array.isArray(AUTO_COMPOSER_GENRE_TRANSITIONS[destino])) {
          // Un género sin lista propia caía al pool COMPLETO; al darle una, pasa a tener
          // vecindad de verdad. Se siembra con quien ya le apuntaba, que es justo la
          // afinidad que alguien declaró en su día.
          AUTO_COMPOSER_GENRE_TRANSITIONS[destino] = [];
        }
        if (!AUTO_COMPOSER_GENRE_TRANSITIONS[destino].includes(origen)) {
          AUTO_COMPOSER_GENRE_TRANSITIONS[destino].push(origen);
        }
      }
    }
  })();

  window.AUTO_COMPOSER_GENRE_TRANSITIONS = AUTO_COMPOSER_GENRE_TRANSITIONS;
  window.AUTO_COMPOSER_ALL_GENRES = AUTO_COMPOSER_ALL_GENRES;
  window.AUTO_COMPOSER_SONG_FORMS = AUTO_COMPOSER_SONG_FORMS;
  window.AUTO_COMPOSER_VALID_SONG_FORM_IDS = AUTO_COMPOSER_VALID_SONG_FORM_IDS;
  window.AUTO_COMPOSER_SONG_LENGTH_OPTIONS = AUTO_COMPOSER_SONG_LENGTH_OPTIONS;
  window.AUTO_COMPOSER_REAL_STYLE_POOLS = AUTO_COMPOSER_REAL_STYLE_POOLS;
  window.AUTO_COMPOSER_GENRE_HISTORY_SIZE = AUTO_COMPOSER_GENRE_HISTORY_SIZE;
  window.AUTO_COMPOSER_SCALE_MAP = AUTO_COMPOSER_SCALE_MAP;
  // export retirado (colisiones 2026-07-09, la ÚLTIMA copia rancia): el stub
  // local de AUTO_COMPOSER_TONE_PROFILES (solo 'mixed') existía "para la carga
  // inicial" y lo PISABA el builder de auto-composer-profiles.js (fuente única;
  // genre-extensions muta ESE por-clave). Todos los lectores son runtime y
  // window-first; verificado por huella: el objeto final en window es IDÉNTICO
  // (60 géneros, mismo hash) con y sin este export. El stub local se conserva
  // como fallback léxico de las lecturas window-first de este archivo.
  // export retirado (auditoría 2026-07-08): la fuente única exporta la real; exportar el proxy diferido causaría recursión.
  window.AUTO_COMPOSER_GENRE_PHRASE_PROFILE = AUTO_COMPOSER_GENRE_PHRASE_PROFILE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AutoComposerConfig;
  }

  console.log('[AutoComposerConfig] Módulo cargado v2');
  // validateProfiles() se llama después de que auto-composer-profiles.js cargue los tone profiles completos

})();
