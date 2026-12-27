/**
 * MOTOR DE EMOCIÓN — una emoción objetivo por canción que tiñe la composición
 * ============================================================================
 * La música del AutoDJ sonaba emocionalmente NEUTRA: compone por género y reglas
 * teóricas, no por una EMOCIÓN. Tiene la gramática bien (escalas/acordes que encajan)
 * pero le falta la intención afectiva — como una frase correcta dicha sin entonación.
 *
 * Cada canción (reroll-song-variation) RULETEA una emoción y la guarda en
 * state.autoComposerSongEmotion. La emoción coordina varias palancas a la vez:
 *   - MODO/ESCALA: el color armónico (mayor=alegría, frigio=furia, lidio=asombro...).
 *     Sesga la elección de escala del reroll hacia los modos de la emoción.
 *   - TEMPO: empuja el bpm dentro del rango del género (furia rápido, tristeza lento).
 *   - DINÁMICA: multiplicador global de velocity (furia fuerte, amor suave).
 *   - ARTICULACIÓN: gate de nota (staccato agresivo vs legato tierno).
 *
 * Automática por canción (variedad emocional del set).
 * Diag: window.__emotionDiag(). Forzar: window.forceSongEmotion('furia').
 */
(function () {
  'use strict';

  // Perfiles emocionales. modos = escalas preferidas (de AUTO_COMPOSER_SCALE_MAP) en
  // orden de preferencia; tempoBias = fracción del rango de tempo (−0.3..+0.3);
  // dynamics = multiplicador de velocity (~0.6..1.2); articulation = 0 legato … 1
  // staccato; dissonance = tendencia a la tensión armónica (0..1; la consumen symbolic-composer, tension-ornaments y emotion-contour).
  // contour: tendencia direccional de la línea (−1 desciende … +1 asciende; el valor
  // se usa como sesgo de octava en el voice-leading). Asombro/alegría/esperanza suben
  // (apertura), tristeza/nostalgia bajan (caída), furia/agresividad neutro pero con
  // dinámica/articulación que muerden.
  const EMOTIONS = {
    // LA ALEGRÍA NO PUEDE EMPUJAR MENOS QUE LO NEUTRO (2026-08-31). Estaba en 0.95, o sea
    // por DEBAJO de 1: una canción alegre sonaba algo más floja que una sin emoción. Su
    // empuje lo llevaban solo el tempo (+0.18) y la articulación (0.55). Sube a 1.06 —el
    // realce más suave del catálogo, muy por debajo de furia (1.18) y agresividad (1.22)—:
    // alegre es luminoso y con brío, no eufórico.
    alegria:     { modos: ['major', 'lydian', 'mixolydian', 'pentatonic'], tempoBias: 0.18, dynamics: 1.06, articulation: 0.55, dissonance: 0.10, contour: 0.5 },
    tristeza:    { modos: ['minor', 'aeolian', 'dorian'],                  tempoBias: -0.28, dynamics: 0.62, articulation: 0.12, dissonance: 0.22, contour: -0.6 },
    furia:       { modos: ['phrygian', 'locrian', 'hungarian', 'harmonicMinor'], tempoBias: 0.30, dynamics: 1.18, articulation: 0.85, dissonance: 0.50, contour: 0.0 },
    agresividad: { modos: ['phrygian', 'harmonicMinor', 'minor'],          tempoBias: 0.26, dynamics: 1.22, articulation: 0.90, dissonance: 0.46, contour: 0.1 },
    amor:        { modos: ['major', 'lydian', 'dorian'],                   tempoBias: -0.08, dynamics: 0.72, articulation: 0.15, dissonance: 0.10, contour: 0.25 },
    nostalgia:   { modos: ['dorian', 'mixolydian', 'minor'],              tempoBias: -0.10, dynamics: 0.74, articulation: 0.25, dissonance: 0.20, contour: -0.25 },
    asombro:     { modos: ['lydian', 'wholetone', 'major'],               tempoBias: -0.12, dynamics: 0.80, articulation: 0.20, dissonance: 0.28, contour: 0.55 },
    serenidad:   { modos: ['major', 'dorian', 'pentatonic'],              tempoBias: -0.18, dynamics: 0.66, articulation: 0.18, dissonance: 0.06, contour: 0.0 },
    esperanza:   { modos: ['major', 'mixolydian', 'lydian'],              tempoBias: 0.06, dynamics: 0.84, articulation: 0.40, dissonance: 0.12, contour: 0.45 },
    // SEIS EMOCIONES NUEVAS (2026-10-21, el usuario pidió «angustia, ansiedad, épica, osado»). Las nueve
    // de arriba cubrían luz × energía pero dejaban tres esquinas vacías: lo TENSO Y CONTENIDO (todo lo
    // tenso era furia: fuerte y rápido), lo GRANDE Y LUMINOSO que no sea el himno de la esperanza, y lo
    // OSCURO Y QUIETO que no sea pena. Cada una con su pariente más cercano para calibrar a oído.
    // Ansiedad: tensión sin descarga. Tempo algo arriba pero dinámica baja, articulación cortísima y
    // disonancia alta; el contorno no sube ni baja, da vueltas. Es miedo sin gritar (furia = con grito).
    ansiedad:    { modos: ['minor', 'phrygian', 'harmonicMinor', 'locrian'], tempoBias: 0.12, dynamics: 0.78, articulation: 0.92, dissonance: 0.44, contour: 0.0 },
    // Épica: grande y solemne. Dinámica alta con articulación LARGA (el himno de esperanza es ligero;
    // esto pesa), contorno hacia arriba. Pariente: asombro, pero sin su quietud.
    epica:       { modos: ['major', 'lydian', 'mixolydian'],               tempoBias: 0.0, dynamics: 1.14, articulation: 0.30, dissonance: 0.16, contour: 0.6 },
    // Osadía: la hermana ligera de la furia. Chulería, no rabia: modos abiertos con blue notes
    // (mixolidio/dórico), tempo arriba, dinámica alta y marcada, disonancia media, contorno que sube.
    osadia:      { modos: ['mixolydian', 'dorian', 'pentatonic'],          tempoBias: 0.20, dynamics: 1.12, articulation: 0.70, dissonance: 0.26, contour: 0.4 },
    // Misterio: oscuro, quieto y abierto, lo contrario de la ansiedad. Inquietud sin pena: dórico y
    // menor, lento, bajo, ligado, disonancia media. Pariente: serenidad, pero sin su luz.
    // Lleva también la japonesa y la de tonos enteros: ambient solo tiene modos luminosos en su pool
    // (lidio, mayor, tonos enteros, japonesa, pentatónica) y sin ellas el misterio no salía nunca
    // ahí (pedido el 10-21); las dos son misteriosas de verdad y no abren el pool de ambient.
    misterio:    { modos: ['dorian', 'minor', 'melodicMinor', 'japanese', 'wholetone', 'locrian'],  tempoBias: -0.16, dynamics: 0.68, articulation: 0.14, dissonance: 0.30, contour: -0.1 },
    // Deseo: amor con cuerpo. Lento, caliente, ligado pero con acentos; el contorno rodea una nota en
    // vez de subir. Pariente: amor (tierno); esto es sensual.
    deseo:       { modos: ['dorian', 'mixolydian', 'minor'],              tempoBias: -0.14, dynamics: 0.86, articulation: 0.32, dissonance: 0.20, contour: 0.05 },
    // Euforia: alegría sin freno. Ya vivía a medias en el motor (emoción de color de las caras de club y
    // carácter 'epica' del escalofrío) pero el menú no la ofrecía. Tempo y dinámica por encima de alegría.
    euforia:     { modos: ['major', 'mixolydian', 'pentatonic'],          tempoBias: 0.24, dynamics: 1.16, articulation: 0.62, dissonance: 0.10, contour: 0.55 },
  };
  const EMOTION_NAMES = Object.keys(EMOTIONS);
  // La emoción de siempre más cercana a cada una de las seis (SEIS_EMOCIONES=false las devuelve ahí).
  const PARIENTE_DE_LAS_SEIS = { ansiedad: 'furia', epica: 'asombro', osadia: 'furia', misterio: 'serenidad', deseo: 'amor', euforia: 'alegria' };

  // Algunas emociones no encajan en ciertos géneros (furia en un ambient suave). El
  // reroll igual rulea, pero estos sesgos hacen el set coherente sin prohibir nada:
  // géneros "duros" tienden a furia/agresividad; "suaves" a calma/tristeza/amor.
  const GENRE_EMOTION_BIAS = {
    hardtechno: ['furia', 'agresividad'], gabber: ['furia', 'agresividad'], hardcore: ['furia', 'agresividad'],
    industrial: ['furia', 'agresividad', 'nostalgia'], metal: ['furia', 'agresividad'], punk: ['furia', 'agresividad', 'alegria'],
    techno: ['furia', 'esperanza', 'nostalgia'], dubstep: ['furia', 'agresividad'],
    ingravidez: ['asombro', 'serenidad', 'tristeza', 'nostalgia'], ambient: ['serenidad', 'asombro', 'nostalgia', 'misterio'],
    // sueño/órbita llegan como 'ingravidez' y paletaDelGenero mira primero ESTA tabla vía
    // claveGeneroVirtual: sus filas en PALETA_EXPLICITA_EXTRA (indexada por el género
    // crudo) eran inalcanzables y heredaban la 'tristeza' de ingravidez (09-09).
    sueno: ['serenidad', 'amor', 'asombro'], orbita: ['asombro', 'serenidad', 'nostalgia', 'misterio'],
    newage: ['serenidad', 'esperanza', 'asombro'], chillout: ['serenidad', 'nostalgia', 'amor'], lofi: ['nostalgia', 'serenidad', 'amor'],
    jazz: ['nostalgia', 'alegria', 'amor'], blues: ['tristeza', 'nostalgia'], soul: ['amor', 'nostalgia', 'tristeza', 'deseo'],
    salsa: ['alegria', 'amor'], bossanova: ['amor', 'nostalgia', 'serenidad', 'deseo'], reggae: ['alegria', 'serenidad', 'esperanza'],
    country: ['nostalgia', 'alegria', 'tristeza', 'esperanza'], gospel: ['esperanza', 'alegria', 'amor', 'epica'],
    rnb: ['amor', 'deseo', 'nostalgia', 'tristeza'], disco: ['alegria', 'euforia', 'amor', 'deseo'],
    nativeamerican: ['serenidad', 'asombro', 'nostalgia', 'misterio'],
    pop: ['alegria', 'amor', 'esperanza'], trance: ['esperanza', 'asombro', 'alegria'], house: ['alegria', 'esperanza', 'euforia'],
    classical: ['nostalgia', 'tristeza', 'esperanza', 'asombro'], cinematic: ['asombro', 'furia', 'tristeza', 'esperanza', 'epica', 'misterio', 'ansiedad'],
    // FALTABAN (07-21, oído "celta suena triste/apagado/lento"): sin entrada caían al
    // pool ALEATORIO → la mitad de las canciones salían tristes/lentas aunque el género
    // sea FESTIVO por naturaleza. Sesgos idiomáticos: folk celta = reels/jigs bailables
    // (alegría/esperanza), nostalgia solo para los aires; rock/funk/ska con su garra.
    celtic: ['alegria', 'esperanza', 'alegria', 'nostalgia'],   // festivo dominante; algún aire nostálgico
    rock: ['alegria', 'furia', 'esperanza', 'nostalgia'], funk: ['alegria', 'amor', 'esperanza', 'osadia'],
    // fusión (2026-08-26, dirección del usuario: "bonito/emocionante/épico/intriga/
    // ansiedad"): sin entrada caía al pool aleatorio y salía emocionalmente plana.
    // asombro=intriga · agresividad=ansiedad · esperanza+asombro=épica · furia=caña.
    fusion: ['asombro', 'furia', 'esperanza', 'agresividad', 'nostalgia', 'epica'],
    funkrock: ['furia', 'alegria', 'esperanza'], grunge: ['furia', 'nostalgia', 'agresividad'],
    hardrock: ['furia', 'alegria', 'agresividad', 'osadia'], ska: ['alegria', 'esperanza', 'furia'],
    latin: ['alegria', 'amor', 'esperanza'], flamenco: ['furia', 'amor', 'tristeza', 'alegria'],
    balkan: ['alegria', 'furia', 'nostalgia'], gypsyswing: ['alegria', 'nostalgia', 'furia'],
    world: ['alegria', 'esperanza', 'asombro'], afrobeats: ['alegria', 'esperanza', 'amor'],
    reggaeton: ['alegria', 'amor', 'furia'], synthwave: ['nostalgia', 'esperanza', 'asombro'],
    arabic: ['nostalgia', 'amor', 'asombro'], edm: ['esperanza', 'alegria', 'asombro', 'euforia'],
    // ── ELECTRÓNICOS QUE FALTABAN (auditoría 07-28) ────────────────────────────
    // Mismo fallo que se cazó con el celta, once géneros más tarde: sin entrada aquí
    // la emoción salía del pool ALEATORIO de las nueve → un goa con 'tristeza' o un
    // psytrance con 'amor', que arrastran tempo abajo (tempoBias −0.28), dinámica a
    // 0.62 y articulación legato. En electrónica eso no es un color: es otro género.
    // OJO a la clave: era 'dnb' y el lookup recibe SIEMPRE el nombre canónico
    // ('drumandbass', desde state.autoComposerGenre) → el sesgo nunca se aplicaba.
    // Es el mismo tropiezo ya documentado en AUTO_COMPOSER_BASS_ROLE_WEIGHTS.
    drumandbass: ['furia', 'agresividad', 'esperanza'],   // amen break + reese: rabia con luz al fondo
    // Deep house: la cara CÁLIDA del four-on-the-floor — acordes de 7ª, nocturno, sensual.
    deephouse: ['amor', 'nostalgia', 'serenidad'],
    // Tech house: groove de pista, funcional y alegre; no busca la épica del trance.
    techhouse: ['alegria', 'esperanza', 'furia'],
    // Minimal: hipnosis e introspección — el vacío es el material.
    minimal: ['serenidad', 'nostalgia', 'asombro'],
    // Acid: el 303 muerde. Tensión y extrañeza psicodélica, nunca ternura.
    acid: ['furia', 'asombro', 'agresividad'],
    // Goa/psytrance: psicodelia cósmica. Asombro dominante (modo lidio/tono entero),
    // con la furia del kick rodante debajo.
    goa: ['asombro', 'esperanza', 'furia'],
    psytrance: ['asombro', 'furia', 'esperanza'],
    // Breakbeat: rave británica, festiva y con empuje.
    breakbeat: ['alegria', 'esperanza', 'furia'],
    // Jungle/ragga: rabia y fiesta a la vez — el sound system, no el lamento.
    jungle: ['furia', 'agresividad', 'alegria'],
    // Dark: literalmente el género del sótano.
    dark: ['tristeza', 'furia', 'nostalgia', 'ansiedad', 'misterio'],
    // Asian dub: dub político y místico (el asian underground londinense) — nostalgia y garra.
    asiandub: ['nostalgia', 'furia', 'asombro'],
    // ── EL TRÍO URBANO Y LA ORQUESTA, QUE SEGUÍAN FUERA (auditoría 08-03) ──────
    // Tercera vez que aparece el mismo agujero (celta 07-21, electrónicos 07-28). Sin
    // entrada, una de cada tres canciones les caía 'serenidad'/'amor'/'tristeza', que
    // arrastra tempoBias −0.28 y dinámica 0.62: un trap lento y blando no es un trap.
    // Trap/drill: el frío del 808 y la amenaza; la nostalgia del sample soul de fondo.
    trap: ['furia', 'agresividad', 'nostalgia', 'osadia'],
    drill: ['agresividad', 'furia', 'tristeza'],   // UK drill: más sombrío que el trap
    hiphop: ['furia', 'nostalgia', 'alegria', 'osadia'],     // boom bap: garra y sample cálido
    // orchestral faltaba mientras classical y cinematic sí estaban — misma familia,
    // descuido claro. Hereda el color de classical con más épica (asombro al frente).
    orchestral: ['asombro', 'nostalgia', 'esperanza', 'tristeza'],
  };

  // LA EMOCIÓN ES IDENTIDAD DE LA CANCIÓN (2026-11-03, PLAN-DIEZ F5.2): `rollSongEmotion` siembra este dado con
  // (género, nº de canción) antes de ruletear, sin sal de la sesión, como receta, forma y tono: el enlace ?n= trae la
  // misma emoción. Fuera de la ruleta (o sin Semillas) es el azar de siempre.
  let dadoDeLaEmocion = Math.random;
  function pick(arr) { return arr[Math.floor(dadoDeLaEmocion() * arr.length)]; }

  // PALETA PARA LOS GÉNEROS QUE NO TENÍAN NINGUNA (2026-08-18, pregunta del usuario:
  // "dark tiene que tener sus propias emociones, ¿no? no puede ser feliz, alegre,
  // esperanzadora").
  //
  // La pregunta era sobre dark, que YA estaba cubierto (identidad cerrada desde el 08-12,
  // justo por un dark que salió 'alegria'). Al comprobarlo aparecieron ONCE géneros de la
  // taxonomía sin entrada en GENRE_EMOTION_BIAS —`sueno`, `orbita`, `palimpsesto`,
  // `acustico`, `balkanbeats`, `indian`, `medieval`, `nativeamerican`,
  // `raggamuffin`, `mixed`— que sorteaban emoción TOTALMENTE AL AZAR entre las nueve.
  // (Primero conté 34: mal. El regex del recuento solo veía la primera clave de cada
  // línea y varios géneros van declarados a media línea. El problema era real pero un
  // tercio de grande — queda anotado porque el método del recuento es el que falló.)
  //
  // Y la emoción no es un adorno: mueve el tempo (±30 %), la dinámica, la articulación,
  // la disonancia y LA ELECCIÓN DE MODO. Un `sueno` con 'furia' es rápido, fuerte, picado
  // y en modo frigio — o sea, lo contrario de un género para dormir. Un `gabber` con
  // 'amor' sale lento, blando y en mayor.
  //
  // En vez de escribir 34 paletas a mano (que envejecerían mal y dejarían fuera al
  // siguiente género nuevo), se DERIVA del propio género: sus `preferredScales` ya
  // declaran su color armónico, y las emociones ya declaran en qué modos viven. Se cruza
  // una cosa con la otra: un género de escalas frigias solo puede caer en emociones que
  // usen frigio. Es la misma información, leída al derecho.
  //
  // Los casos donde el modo NO basta llevan paleta explícita abajo (un ambient y un doom
  // pueden compartir escala menor y no comparten emoción).
  const PALETA_EXPLICITA_EXTRA = {
    // Géneros de CALMA: la furia y la agresividad les rompen la función, no solo el color.
    ambient: ['serenidad', 'asombro', 'nostalgia', 'misterio'],
    chillout: ['serenidad', 'amor', 'nostalgia'],
    lofi: ['nostalgia', 'serenidad', 'tristeza'],
    palimpsesto: ['nostalgia', 'asombro', 'tristeza'],
    // Géneros de GARRA: la serenidad y el amor los desactivan (tempo −28 %, dinámica 0,62).
    gabber: ['agresividad', 'furia'],
    hardcore: ['agresividad', 'furia'],
    metal: ['furia', 'agresividad', 'tristeza'],
    punk: ['furia', 'agresividad', 'alegria'],
    grunge: ['furia', 'tristeza', 'nostalgia'],
    dubstep: ['agresividad', 'furia', 'asombro'],
    // Fiesta y baile: alegres por definición, pero no ñoños.
    ska: ['alegria', 'esperanza', 'furia'],
    reggae: ['serenidad', 'alegria', 'nostalgia'],
    raggamuffin: ['alegria', 'furia', 'agresividad'],
    afrobeats: ['alegria', 'esperanza', 'amor'],
    house: ['alegria', 'esperanza', 'amor', 'euforia'],
    edm: ['alegria', 'esperanza', 'asombro', 'euforia'],
    trance: ['asombro', 'esperanza', 'nostalgia'],
    synthwave: ['nostalgia', 'asombro', 'esperanza'],
    funk: ['alegria', 'amor', 'esperanza', 'osadia'],
    soul: ['amor', 'nostalgia', 'esperanza', 'deseo'],
    bossanova: ['amor', 'nostalgia', 'serenidad', 'deseo'],
    blues: ['tristeza', 'nostalgia', 'furia'],
    gypsyswing: ['alegria', 'nostalgia', 'amor'],
    flamenco: ['furia', 'tristeza', 'amor'],          // el duende: rabia y pena, no alegría de feria
    medieval: ['asombro', 'nostalgia', 'serenidad'],
    cinematic: ['asombro', 'tristeza', 'esperanza', 'epica', 'misterio', 'ansiedad'],
    indian: ['serenidad', 'asombro', 'amor'],
    nativeamerican: ['asombro', 'serenidad', 'nostalgia'],
    balkanbeats: ['alegria', 'furia', 'nostalgia'],
    acustico: ['nostalgia', 'amor', 'serenidad'],
  };

  // Modos de cada emoción → qué emociones encajan con las escalas que el género pide.
  function paletaDerivadaDeEscalas(genre) {
    let escalas = null;
    try {
      const perfiles = window.AUTO_COMPOSER_GENRE_PROFILES;
      const perfil = perfiles && (perfiles[genre] || null);
      if (perfil && Array.isArray(perfil.preferredScales)) escalas = perfil.preferredScales;
    } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    if (!escalas || !escalas.length) return null;
    const pedidas = new Set(escalas.map((x) => String(x).toLowerCase()));
    const compatibles = EMOTION_NAMES.filter((nombre) => {
      const modos = EMOTIONS[nombre] && EMOTIONS[nombre].modos;
      return Array.isArray(modos) && modos.some((m) => pedidas.has(String(m).toLowerCase()));
    });
    // Menos de dos = el cruce se quedó corto y una sesión entera con una sola emoción es
    // monotonía: mejor devolver null y que decida quien llama.
    return compatibles.length >= 2 ? compatibles : null;
  }

  // EMOCIÓN SIN MODO EN EL POOL (2026-09-07, informe del panel: synthwave 'vhs-ballad' salió
  // con ESPERANZA —que pide mayor/mixolidio/lidio— y su pool solo tiene menor/dórico/menor
  // armónica; el sesgo de escala no tenía nada que sesgar y la canción se compuso en la escala
  // más dramática del pool mientras declaraba esperanza). La paleta del género y la ruleta
  // libre elegían la emoción SIN mirar el pool: aquí se descartan las que no tienen ningún
  // modo ahí. Si ninguna encaja (pools exóticos: maqam, 'profile'), no se filtra nada.
  function conModoEnElPool(candidatas, genre) {
    let escalas = null;
    try {
      const perfil = window.AUTO_COMPOSER_GENRE_PROFILES && window.AUTO_COMPOSER_GENRE_PROFILES[genre];
      if (perfil && Array.isArray(perfil.preferredScales)) escalas = perfil.preferredScales;
    } catch (e) { window.RedDeFallos?.avisar(e, 'conModoEnElPool: leer preferredScales del género'); }
    if (!escalas || !escalas.length) return candidatas;
    const pedidas = new Set(escalas.map((x) => String(x).toLowerCase()));
    const conModo = candidatas.filter((nombre) => {
      const modos = EMOTIONS[nombre] && EMOTIONS[nombre].modos;
      return Array.isArray(modos) && modos.some((m) => pedidas.has(String(m).toLowerCase()));
    });
    return conModo.length > 0 ? conModo : candidatas;
  }

  function paletaDelGenero(genre) {
    // GÉNERO VIRTUAL (2026-08-25): órbita llega como 'ingravidez' (el setter lo reescribe),
    // así que su fila `orbita: ['asombro','serenidad','nostalgia']` era inalcanzable y
    // heredaba la paleta de ingravidez. Mismo helper que artistic-director.
    const claveVirtualEmo = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(GENRE_EMOTION_BIAS, genre) : genre;
    if (GENRE_EMOTION_BIAS[claveVirtualEmo]) return GENRE_EMOTION_BIAS[claveVirtualEmo];
    if (GENRE_EMOTION_BIAS[genre]) return GENRE_EMOTION_BIAS[genre];
    if (PALETA_EXPLICITA_EXTRA[genre]) return PALETA_EXPLICITA_EXTRA[genre];
    return paletaDerivadaDeEscalas(genre);
  }

  // Las emociones que puede sortear un género: su paleta (con modo en el pool) y si su identidad
  // está cerrada. La comparten el sorteo por canción y el que repiensa el timón.
  function candidatasDelGenero(genre) {
    const sesgo = paletaDelGenero(genre);
    // GÉNEROS DE IDENTIDAD EMOCIONAL CERRADA (2026-08-12, radiografía: un dark salió
    // con 'alegria' — y con el sesgo de escala ya VIVO eso lo empuja a modos MAYORES:
    // otro género). El 30% de ruleta libre es color en pop o jazz; en dark es ruptura
    // de identidad. Estos géneros sortean SIEMPRE dentro de su paleta (que ya tiene
    // 3-4 emociones: variedad dentro del carácter).
    // AMPLIADA (2026-08-18): el 30 % de ruleta libre es color en pop o jazz, pero en
    // estos géneros la emoción equivocada no cambia el matiz — rompe la FUNCIÓN. Un
    // `sueno` o un `ambient` con furia van rápidos, fuertes y picados: ya no sirven para
    // lo que existen. Y un gabber con 'amor' arrastra tempo −28 % y dinámica 0,62, o sea
    // deja de ser gabber. En los tres casos la paleta propia ya trae 2-3 emociones, que
    // es variedad suficiente DENTRO del carácter.
    const identidadCerrada = /^(dark|ingravidez|sueno|orbita|ambient|chillout|lofi|newage|palimpsesto|gabber|hardcore|metal|punk|hardtechno|industrial|drill|dubstep)$/.test(genre);
    // Si el filtro deja la paleta en una sola emoción (synthwave: nostalgia/esperanza/
    // asombro con pool menor → solo nostalgia), se completa con las demás emociones que SÍ
    // tienen modo en el pool, con la paleta propia doblada para que siga mandando (~2/3).
    let sesgoConModo = sesgo ? conModoEnElPool(sesgo, genre) : null;
    if (sesgoConModo && sesgoConModo.length < 2) {
      const ajenasConModo = conModoEnElPool(EMOTION_NAMES, genre).filter((e) => !sesgoConModo.includes(e));
      sesgoConModo = sesgoConModo.concat(sesgoConModo, ajenasConModo);
    }
    return { paleta: sesgoConModo, todas: conModoEnElPool(EMOTION_NAMES, genre), identidadCerrada };
  }

  // Ruleta una emoción para la canción. Tres modos:
  //   - SESIÓN FIJA (el usuario eligió una emoción dominante): 75% esa emoción, 25%
  //     variedad (para que la sesión tenga ese color sin volverse monótona).
  //   - 'auto'/sin fijar (DEFECTO): sesgo por género (70%) + variedad (30%).
  function rollSongEmotion(genreKey) {
    const genre = String(genreKey || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    dadoDeLaEmocion = window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar(genre, Number(window.state && window.state.autoComposerSongCounter) || 0, 'emocion')
      : Math.random;
    // Emociones MARCADAS por el usuario (chips): el set rota SOLO entre ellas. Una sola
    // marcada = sesión monotemática; varias = rota entre esas; ninguna = aleatorio
    // sesgado por género. Tolera también el campo viejo (single) por compatibilidad.
    const seleccion = window.state && window.state.autoComposerSessionEmotions;
    const validas = Array.isArray(seleccion) ? seleccion.filter((e) => EMOTIONS[e]) : [];
    let emotion;
    if (validas.length > 0) {
      emotion = pick(validas);
    } else {
      const { paleta: sesgoConModo, todas, identidadCerrada } = candidatasDelGenero(genre);
      // EL TIMÓN INCLINA (plan de sesiones S3): con el eje de oscuridad o el de energía movidos, las
      // emociones de su lado pesan más dentro de la MISMA lista (la paleta del género no se abre).
      const elegir = (lista) => (window.Timon && typeof window.Timon.elegirEmocion === 'function' ? window.Timon.elegirEmocion(lista) : pick(lista));
      emotion = (sesgoConModo && (identidadCerrada || dadoDeLaEmocion() < 0.7))
        ? elegir(sesgoConModo) : elegir(todas);
    }
    // Para la escucha A/B de las seis del 10-21: `EMOCION_FORZADA=ansiedad` fija la emoción de cada
    // canción (knob de texto por URL, vale para A y B) y `SEIS_EMOCIONES=false` devuelve cada una a su
    // pariente de las nueve de siempre — la B que la juzga: ¿se nota la emoción nueva frente a la vieja?
    const forzada = String(window.EMOCION_FORZADA || '').toLowerCase();
    if (EMOTIONS[forzada]) emotion = forzada;
    if (window.SEIS_EMOCIONES === false && PARIENTE_DE_LAS_SEIS[emotion]) emotion = PARIENTE_DE_LAS_SEIS[emotion];
    if (window.state) window.state.autoComposerSongEmotion = emotion;
    oscuridadAlSortear = oscuridadDelTimon();
    return emotion;
  }

  // ── EL TIMÓN REPIENSA LA EMOCIÓN, EN LA SIGUIENTE SECCIÓN (2026-10-19) ─────────────────────
  // El eje de oscuridad solo pesaba en el sorteo por canción: movido a mitad de tema, la emoción
  // de la canción no se enteraba hasta la siguiente, minutos después. Ahora, al cambiar de fase, si
  // el eje se ha movido de verdad desde el sorteo (≥ 0,2) y la emoción quedó del otro lado, se
  // vuelve a sortear DENTRO de la paleta del género y solo entre las de su lado. Lo que se queda
  // quieto a propósito: el TEMPO (lo fija el cambio de género) y la ESCALA (la elige el reroll de
  // canción); cambiarlos a media canción sería otra canción. Lo que sigue a la emoción nueva es lo
  // que va por nota y por frase: dinámica, articulación, contorno, disonancia, el sonido.
  // Con el timón quieto no pasa nada: el modo automático sigue sorteando por canción, como siempre.
  // Knob: window.TIMON_AL_MOMENTO = false (el mismo que el del sonido: las dos velocidades del eje).
  let oscuridadAlSortear = null;
  let ultimaFaseVista = null;
  const MOVIMIENTO_QUE_REPIENSA = 0.2;

  function oscuridadDelTimon() {
    const timon = window.Timon;
    if (!timon || typeof timon.leer !== 'function' || (typeof timon.activo === 'function' && !timon.activo())) return null;
    const oscuridad = Number(timon.leer('oscuridad'));
    return Number.isFinite(oscuridad) ? oscuridad : null;
  }

  /** Lo llama run-bar cada compás con la fase que suena; solo actúa al cambiar de fase. */
  function reconsiderarPorElTimon(genreKey, fase) {
    if (fase !== undefined) {
      const esFronteraDeFase = ultimaFaseVista !== null && fase !== ultimaFaseVista;
      ultimaFaseVista = fase;
      if (!esFronteraDeFase) return null;
    }
    if (window.TIMON_AL_MOMENTO === false || !window.state) return null;
    const seleccion = window.state.autoComposerSessionEmotions;
    if (Array.isArray(seleccion) && seleccion.some((e) => EMOTIONS[e])) return null;   // los chips mandan
    const ahora = oscuridadDelTimon();
    if (ahora === null || oscuridadAlSortear === null) return null;
    const movimiento = ahora - oscuridadAlSortear;
    if (Math.abs(movimiento) < MOVIMIENTO_QUE_REPIENSA) return null;
    const ladoPedido = movimiento > 0 ? 1 : -1;
    const ladoDe = (nombre) => (typeof window.Timon.ladoDeEmocion === 'function' ? window.Timon.ladoDeEmocion(nombre) : 0);
    const actual = window.state.autoComposerSongEmotion;
    // Ya está de su lado: no se toca (y el sorteo se da por actualizado, para no volver a mirar).
    if (ladoDe(actual) === ladoPedido) { oscuridadAlSortear = ahora; return null; }
    const genre = String(genreKey || window.state.autoComposerGenre || '').toLowerCase();
    const { paleta, todas, identidadCerrada } = candidatasDelGenero(genre);
    const delLado = (lista) => (Array.isArray(lista) ? [...new Set(lista)].filter((nombre) => ladoDe(nombre) === ladoPedido) : []);
    let candidatas = delLado(paleta);
    if (!candidatas.length && !identidadCerrada) candidatas = delLado(todas);
    oscuridadAlSortear = ahora;
    if (!candidatas.length) return null;   // el género no tiene emoción de ese lado: su identidad manda
    const emocion = typeof window.Timon.elegirEmocion === 'function' ? window.Timon.elegirEmocion(candidatas) : pick(candidatas);
    window.state.autoComposerSongEmotion = emocion;
    return { antes: actual, ahora: emocion };
  }

  function getEmotionProfile() {
    const e = window.state && window.state.autoComposerSongEmotion;
    return (e && EMOTIONS[e]) ? { name: e, ...EMOTIONS[e] } : null;
  }

  // ARCO EMOCIONAL POR SECCIÓN (fase 3): la emoción no es plana toda la canción — su
  // INTENSIDAD respira con la estructura (intro/break suave, clímax intenso). Devuelve
  // un factor 0.6..1.4 que amplifica la DESVIACIÓN de las palancas respecto a neutro.
  // Flag: window.EMOTION_SECTION_ARC = false (intensidad fija = 1).
  const PHASE_INTENSITY = {
    intro: 0.6, break: 0.65, breakdown: 0.65, outro: 0.7, bridge: 0.85,
    verse: 0.95, groove: 1.0, prechorus: 1.1, build: 1.25,
    chorus: 1.3, drop: 1.4, peak: 1.4, final: 1.15, loop: 1.0,
  };
  function emotionPhaseIntensity() {
    const fase = String((window.state && window.state.autoComposerMacroPhase) || 'groove').toLowerCase();
    const key = (typeof window.getAutoComposerSectionKey === 'function')
      ? window.getAutoComposerSectionKey(fase) : fase;
    return PHASE_INTENSITY[key] != null ? PHASE_INTENSITY[key]
      : (PHASE_INTENSITY[fase] != null ? PHASE_INTENSITY[fase] : 1);
  }
  // Amplifica la desviación de `valor` respecto a `neutro` por la intensidad de la fase.
  function escalarPorFase(valor, neutro) {
    return neutro + (valor - neutro) * emotionPhaseIntensity();
  }

  // Dada una lista de escalas candidatas (preferredScales del género), reordena para
  // que las que coinciden con el modo emocional vayan primero. Si ninguna coincide,
  // devuelve la lista igual (el género manda su color). NO inventa escalas fuera del
  // género (coherencia idiomática).
  function biasScalePool(scalePool) {
    const prof = getEmotionProfile();
    if (!prof || !Array.isArray(scalePool) || scalePool.length < 2) return scalePool;
    const preferidas = scalePool.filter((s) => prof.modos.includes(s));
    if (preferidas.length === 0) return scalePool;
    const resto = scalePool.filter((s) => !prof.modos.includes(s));
    // POR PESO, NO POR ORDEN (2026-08-12). Esto devolvía "preferidas primero" pero su
    // único consumidor (pickAvoiding, reroll) sortea UNIFORME sobre el pool: el orden
    // no significa nada y el sesgo emocional de escala llevaba muerto desde que nació
    // (medido en eval:artistica: medieval sorteaba "amor" y tocaba phrygian teniendo
    // dorian/lydian en su pool). Duplicar las preferidas les da ~2/3 de probabilidad
    // frente al resto — sigue siendo preferencia, no contrato (los modos ajenos a la
    // emoción siguen saliendo, que la identidad del género también cuenta).
    return preferidas.concat(preferidas, resto);
  }

  // Multiplicador de velocity de la emoción (1 si desactivado). Lo aplican las voces.
  // La desviación respecto a 1 (neutro) crece en el clímax y baja en intro/break.
  function getEmotionDynamics() {
    const prof = getEmotionProfile();
    if (!prof) return 1;
    // PROFUNDIDAD (oído 07-20 "todo tenue/apagado en casi todos los géneros"): 7 de 9
    // emociones tienen dynamics<1 (tristeza 0.62, serenidad 0.66...) y esto multiplicaba
    // la velocity melódica DIRECTA → las melodías salían hundidas bajo bajo/batería en la
    // mayoría de canciones. Comprimimos la desviación respecto a 1 (mantiene el CONTRASTE
    // emocional —furia sigue más fuerte que tristeza— sin el aplastamiento global).
    // Knob window.EMOTION_DYNAMICS_DEPTH (0=sin efecto, 1=crudo de antes; def 0.45,
    // bajado de 0.6 el 07-21: "siguen apagadas" — apagaba aún demasiado).
    let depth = Number.isFinite(Number(window.EMOTION_DYNAMICS_DEPTH)) ? Number(window.EMOTION_DYNAMICS_DEPTH) : 0.45;
    // GÉNEROS DE BANDA (oído 07-21 "apagadas SOBRE TODO en banda"): una banda de rock/
    // blues/soul tiene GARRA aunque la canción sea melancólica (el batería pega, el
    // guitarrista ataca) — la emoción no debe hundir su velocity como a un pad ambient.
    // La mitad de profundidad → las melodías de banda conservan cuerpo. Solo baja el
    // apagado (dynamics<1); no toca el realce de furia.
    const st = window.state || {};
    const esBanda = window.AUTO_COMPOSER_REAL_BAND_GENRES
      && typeof window.AUTO_COMPOSER_REAL_BAND_GENRES.has === 'function'
      && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(String(st.autoComposerGenre || '').toLowerCase());
    if (esBanda && prof.dynamics < 1) {
      depth *= 0.5;
    }
    // APAGAR Y REALZAR NO SON LO MISMO (2026-08-31, oído: "les falta un poco más de
    // intención de… alegrarse, frenetizarse o ponerse tristes o enfadarse").
    //   La profundidad se bajó dos veces (0.6 → 0.45) por una razón REAL y bien medida: 7
    // de las 9 emociones tienen dynamics<1, y con el valor crudo las melodías salían
    // hundidas bajo el bajo y la batería. Pero esa razón vale SOLO para el apagado. El
    // realce —furia 1.18, agresividad 1.22— no hunde nada: es justo lo que se pide cuando
    // una canción tiene que enfadarse, y la compresión simétrica lo dejaba en 1.08.
    //   Así que el techo sube y el suelo se queda como estaba: la furia pega de verdad sin
    // reintroducir el problema que motivó el recorte. Knob propio para poder afinarlo sin
    // tocar el del apagado. Con 0.9: furia 1.16 y agresividad 1.20 (antes 1.08 y 1.10).
    const realzando = prof.dynamics > 1;
    const depthRealce = Number.isFinite(Number(window.EMOTION_DYNAMICS_BOOST_DEPTH))
      ? Number(window.EMOTION_DYNAMICS_BOOST_DEPTH) : 0.9;
    const profundidadFinal = realzando ? depthRealce : depth;
    const comprimido = 1 + (prof.dynamics - 1) * Math.max(0, Math.min(1, profundidadFinal));
    return escalarPorFase(comprimido, 1);
  }

  // Gate de articulación (0 legato .. 1 staccato), o null si sin emoción. Neutro 0.5
  // (gate ~0.85); el clímax acentúa el carácter (más staccato si agresivo, etc.).
  function getEmotionArticulation() {
    const prof = getEmotionProfile();
    return prof ? Math.max(0, Math.min(1, escalarPorFase(prof.articulation, 0.5))) : null;
  }

  // Sesgo de contorno (−1 desciende .. +1 asciende), 0 si sin emoción. El arco lo
  // acentúa en el clímax (la apertura/caída se pronuncia hacia el drop).
  function getEmotionContourBias() {
    const prof = getEmotionProfile();
    return prof && Number.isFinite(prof.contour) ? escalarPorFase(prof.contour, 0) : 0;
  }

  // Disonancia/tensión (0 consonante .. 1 tenso), o null si sin emoción. La consume el
  // voice-leading para abrir/cerrar la amplitud de salto (furia=saltos dramáticos,
  // amor=conjunto suave). Neutro ~0.28; el clímax tensa más.
  function getEmotionDissonance() {
    const prof = getEmotionProfile();
    return prof && Number.isFinite(prof.dissonance)
      ? Math.max(0, Math.min(1, escalarPorFase(prof.dissonance, 0.28))) : null;
  }

  // Bpm objetivo de la emoción DENTRO del rango del género (empuja hacia rápido/lento).
  // base = bpm que se aplicaría sin emoción; [min,max] = rango del género.
  function applyEmotionTempo(baseBpm, min, max) {
    const prof = getEmotionProfile();
    if (!prof || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) return baseBpm;
    const semirango = (max - min) / 2;
    // ANCLAR AL BPM INTENCIONADO (oído 07-20 "monótona, lenta en casi todas"): antes esto
    // recalculaba desde el CENTRO del rango (centro + bias*semirango) IGNORANDO baseBpm —
    // el tempo que la receta/subgénero eligió se DESCARTABA y toda canción caía cerca del
    // centro; y como casi todos los tempoBias son negativos, POR DEBAJO del centro → todo
    // lento y sin variedad de tempo. Ahora se desplaza el BPM INTENuido por el sesgo
    // emocional (empuje, no reinicio), con profundidad ajustable. Knob
    // window.EMOTION_TEMPO_DEPTH (0=respeta baseBpm tal cual, 1=empuje pleno; def 0.7).
    const base = Number.isFinite(Number(baseBpm)) ? Number(baseBpm) : (min + max) / 2;
    const depth = Number.isFinite(Number(window.EMOTION_TEMPO_DEPTH)) ? Number(window.EMOTION_TEMPO_DEPTH) : 0.7;
    const objetivo = base + prof.tempoBias * semirango * Math.max(0, Math.min(1, depth));
    return Math.round(Math.max(min, Math.min(max, objetivo)));
  }

  window.EmotionEngine = {
    rollSongEmotion, reconsiderarPorElTimon, getEmotionProfile, biasScalePool,
    getEmotionDynamics, getEmotionArticulation, getEmotionContourBias, getEmotionDissonance, applyEmotionTempo,
    EMOTIONS, EMOTION_NAMES,
  };
  window.forceSongEmotion = function (name) {
    if (window.state && EMOTIONS[name]) { window.state.autoComposerSongEmotion = name; return name; }
    return null;
  };
  window.__emotionDiag = function () {
    return {
      emocion: window.state && window.state.autoComposerSongEmotion,
      perfil: getEmotionProfile(),
      dynamics: getEmotionDynamics(),
    };
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[EmotionEngine] cargado');
})();
