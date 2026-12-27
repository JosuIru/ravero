/**
 * Auto Composer Advanced Configuration
 * Configuraciones avanzadas para el compositor automatico
 */
(function () {
  "use strict";

  // === GENRE BANKS ===
  // Mapeo de generos a bancos de instrumentos reales recomendados para Auto DJ
  const AUTO_COMPOSER_GENRE_BANKS = {
    // TROMPETA: los géneros que usan "trumpet" precargan TAMBIÉN "trumpet-stac" (2026-07-27).
    // No es un banco alternativo: trigger-one-shot cambia AUTOMÁTICAMENTE al hermano staccato
    // en las notas cortas, porque el banco `trumpet` es SUSVIB (sustain con vibrato grabado) y
    // recortarlo a nota corta da el "cuac de pato". Ese mecanismo ya existía y estaba bien
    // afinado —umbral ampliado a 0.85 s para salsa/latin/ska, justo los stabs de mambo— pero
    // solo actúa "si el hermano está CACHEADO", y NINGUNO de los ocho géneros con trompeta lo
    // precargaba. O sea que caía a la carga diferida y, mientras tanto, sonaba el susvib: el
    // mismo pato que el arreglo venía a quitar, y otra vez en cada cambio de género.
    // === ROCK/PUNK/METAL - Guitarras electricas y bajo ===
    rock: ["guitar-electric", "bass-electric", "organ"],
    hardrock: ["guitar-electric", "bass-electric", "organ"],
    punk: ["guitar-electric", "bass-electric"],
    metal: ["guitar-electric", "bass-electric"],
    hardcore: [],   // synth puro (distorted/reese/darkpad); guitar/bass reales sonaban a rock, no a hardcore
    // === REGGAE/SKA - Guitarra ELÉCTRICA LIMPIA (skank/upstrokes) + percusión ===
    // guitar-electric-clean (DI limpia) → el skank es limpio; "guitar-electric" ahora
    // es la distorsionada (mal para skank).
    // trombone añadido a reggae/ska/salsa/soul (guardián clase-tuba 2026-07-10):
    // el mapa declara brass→trombone pero nadie lo precargaba (reggae −50 MUDA).
    reggae: ["guitar-electric-clean", "bass-electric", "organ", "trumpet", "trumpet-stac", "sax", "trombone", "conga", "bongo"],
    ska: ["guitar-electric-clean", "organ", "trumpet", "trumpet-stac", "sax", "trombone", "bongo", "conga"],
    // === CHILL/AMBIENT - Cuerdas y atmosferas ===
    // (sin acordeón: no pega en chill/ambient; cuerdas + e-piano + flauta)
    lofi: ["guitar-spanish", "violin", "rhodes", "piano-acoustic", "harp", "kalimba", "vibraphone"],
    ambient: ["violin", "cello", "flute", "fm-piano", "piano-acoustic", "harp", "glass", "tubular-bells", "kalimba", "vibraphone", "accordion"],
    dark: [],   // synth (darkpad); antes cello/violin/glass acústicos tapaban el synth
    newage: ["rhodes", "violin", "cello", "accordion", "flute", "piano-acoustic", "harp", "glass", "tubular-bells", "kalimba"],
    ingravidez: ["harp", "cello", "glass", "bagpipe", "flute", "kalimba", "vibraphone", "tubular-bells"],
    // palimpsesto: solo las voces de ataque definido que usa su paleta de lead — el resto
    // del género es síntesis (sub/pad) y no gasta precarga.
    palimpsesto: ["fm-piano", "vibraphone", "harp", "kalimba", "musicbox"],
    // SUEÑO — dirección artística del usuario (07-29): "melodías de flauta místicas,
    // incluso de duelo, que recuerden a canciones lejanas de pueblos olvidados; añoranza
    // de volver, sueños sin mucho sentido que vienen y van, niebla, naturaleza, origen —
    // y a la vez calidez y confort".
    // El NEY es exactamente eso y no es una metáfora: la flauta sufí de caña con la que
    // Rumi abre el Masnavi ("escucha la flauta contar su historia, se queja de la
    // separación") es el símbolo del anhelo de volver al origen. Aire, madera, lamento.
    // transverse-flute (travesera, cálida en registro medio) y NO `flute`, que es la dulce
    // C5-C7 y en un género que busca dormir resulta punzante. folk-harp y harp ponen el
    // confort; el cello, el duelo y la gravedad.
    // Fuera el VIOLÍN: es el más agudo y penetrante de los tres que había, justo lo
    // contrario del objetivo del género.
    // Sobre `panflute`, que sería idónea por lo ancestral: se descartó por estar "declarada
    // sin muestras", y ESO YA NO ES CIERTO — el banco llegó después con FluidR3 y hoy tiene
    // 8 zonas reales (midi 54-96, archivos verificados 2026-07-29). El motivo para no
    // meterla ahora es otro y más flojo: 8 muestras para 42 semitonos son ~6 st cada una,
    // de los bancos más estirados del repo, y el timbre le viaja de una nota a otra.
    // Queda como decisión de oído, no como imposibilidad técnica.
    sueno: ["ney", "transverse-flute", "folk-harp", "harp", "cello"],
    // Orbita es virtual sobre ingravidez, pero algunas rutas consultan el genero
    // antes de la reescritura. Mantener una paleta synth propia evita caer a
    // identidad vacia o arrastrar el timbre anterior.
    orbita: ["orbita-bleep", "orbita-baliza", "orbita-modem", "orbita-bloop"],
    chillout: ["rhodes", "fm-piano", "flute", "violin", "kalimba", "harp", "piano-acoustic", "glass", "vibraphone", "ukulele"],
    // === INDUSTRIAL/EXPERIMENTAL ===
    // NOTA: techno/hardtechno/industrial van SIN banco real en el slot melodico
    // (lista vacia). Antes usaban fm-piano/bass-electric como "proxy de synth",
    // pero eso forzaba el lead a un sample grave (bass-electric 28-48) que
    // clampaba los agudos y sonaba apagado. Vacio => el lead usa el preset synth
    // BRILLANTE (lead/supersaw/acid) del pool electronico, en registro agudo.
    // El bajo lo sigue llevando el synth engine nativo (track aparte).
    industrial: [],
    // === ELECTRONICA ===
    drumandbass: ["fm-piano", "rhodes", "bass-electric"],
    trap: ["fm-piano", "rhodes", "bass-electric"],
    hiphop: ["rhodes", "fm-piano", "bass-electric"],
    dubstep: ["fm-piano", "rhodes", "bass-electric"],
    breakbeat: ["rhodes", "fm-piano", "bass-electric"],
    // === HOUSE/TECHNO ===
    // HOUSE SIN BANCO DE TECLAS (2026-10-13, «parece un recital de piano»): como techno, la ranura melódica va vacía y
    // la voz usa los presets de sinte. El órgano ya estaba vetado (09-09) y seguía aquí. Las teclas que quedan en house
    // las pide su cara (bancos: soulful-house con Rhodes en los acordes).
    house: [],
    deephouse: ["rhodes", "fm-piano", "bass-electric", "organ", "piano-acoustic"],
    techhouse: ["fm-piano", "rhodes", "bass-electric"],
    techno: [],
    hardtechno: [],
    edm: [],   // synth puro (supersaw/pluck); sin entrada caía a GENRE_BANKS.mixed = rhodes/cello/violin ACÚSTICOS
    minimal: ["rhodes", "fm-piano", "bass-electric"],
    acid: ["fm-piano", "rhodes", "bass-electric"],
    // === TRANCE/PSY ===
    // trance/psytrance SIN banco real en el slot melodico (lista vacia, igual que
    // techno/hardtechno): el sonido definitorio del trance es SYNTH (supersaw lead +
    // pads saw). Antes cargaban violin/flute/tubular-bells/glass acusticos que tapaban
    // el supersaw (el banco real gana sobre el fallbackPreset) → sonaba a cuerdas
    // delgadas, "ni a trance ni a nada". Vacio => el lead usa el preset synth brillante
    // (supersaw/lead/pad) del pool electronico. Reversible: re-poblar esta lista.
    trance: [],
    psytrance: [],
    goa: [],   // synth (acid/supersaw/infernalbass); antes violin/cello tapaban el synth
    gabber: [],   // synth puro (distorted/reese/darkpad + metal-perc); fm-piano/rhodes sonaban "a piano"
    // === JAZZ/SOUL/FUNK ===
    jazz: ["rhodes", "upright-bass", "sax", "trumpet", "flute", "piano-acoustic", "organ", "clarinet", "vibraphone"],
    soul: ["rhodes", "bass-electric", "trumpet", "sax", "sax-stac", "trombone", "conga", "piano-acoustic", "organ"],   // +sax-stac (09-17): el sax de su guitar_lead
    // El gospel es ÓRGANO Hammond + PIANO de cola, en ese orden (ya lo decía su fila del mapa
    // de instrumentos, escrita en el barrido del 28-08 para un género que no sonaba).
    // Se parece a la de soul pero NO lleva conga, y la diferencia es a propósito: la
    // percusión de mano del gospel es pandereta y palmas de la congregación, no tumbadora
    // —eso es soul/latin—. El guardián de listas gemelas ve el 88 % de parecido y avisa;
    // queda documentado aquí para que la próxima lectura no "arregle" la diferencia.
    gospel: ["organ", "piano-acoustic", "bass-electric", "rhodes", "trumpet", "trombone", "sax"],
    // Country: cuerdas reales, ni un sintetizador. El fiddle (violin) es la voz del género.
    // PIANO Y NYLON AÑADIDOS (2026-09-14): las cuatro caras tocaban con el mismo banjo, y darles
    // color propio por cara (`bancos` en la receta) NO funcionaba porque esta lista es la que se
    // PRECARGA: un banco fuera de ella no está cargado cuando la pista lo pide y cae a síntesis
    // — medido, `instrument` sonaba como "(synth) pad". Los dos son country de manual: el piano
    // de bar del honky-tonk y la guitarra de nylon del outlaw (la clásica, gastada).
    // UKELELE (2026-09-24): el chop de la cara bluegrass (no hay banco de mandolina). Misma razón.
    country: ["guitar-acoustic-steel", "guitar-electric-clean", "banjo", "upright-bass", "violin", "organ", "piano-acoustic", "guitar-classical", "ukulele", "jaw-harp"],
    // R&B: el Rhodes manda, con cuerdas dulces detrás.
    rnb: ["rhodes", "bass-electric", "strings-ensemble", "piano-acoustic", "sax"],
    funk: ["rhodes", "bass-electric", "trumpet", "trumpet-stac", "sax", "conga", "organ", "piano-acoustic"],
    // === LATINO ===
    // BAJO (07-24, "en latin sigue el bajo palo"): latin/salsa llevaban bass-electric (eléctrico
    // de púa/dedo) → en capa pp sonaba PLUCKY y seco = "palo", percusión y no cuerda. El bajo de
    // latin/salsa es un CONTRABAJO / baby bass: redondo y con tumbao. Igual que jazz/bossanova
    // (que ya usaban upright-bass). No era fallo de carga (por eso el fallback r206 no entraba),
    // era el banco equivocado en el pool del género.
    latin: ["guitar-spanish", "upright-bass", "conga", "bongo", "trumpet", "trumpet-stac", "sax", "sax-stac", "piano-acoustic", "marimba", "trombone"],   // +sax-stac (09-17): su `brass` es el SAXO
    salsa: ["trumpet", "trumpet-stac", "sax", "trombone", "conga", "bongo", "upright-bass", "fm-piano", "piano-acoustic", "marimba", "flute", "clarinet"],
    bossanova: ["guitar-spanish", "upright-bass", "transverse-flute", "piano-acoustic", "clarinet", "marimba", "vibraphone", "sax", "ukulele"],
    reggaeton: ["bass-electric", "guitar-spanish", "trumpet", "trumpet-stac", "conga"],
    // === CLASICA/ORQUESTAL ===
    // 2026-07-10 "el navegador se atasca": los bancos de ARTICULACIÓN (spic/trem/
    // pizz/sord/swell) salen de la precarga EAGER — colgaban el clásico (18 bancos
    // decodificando de golpe). El swap ORCH_ARTICULATIONS cae a arco si no están
    // cacheados (sin romper). Pendiente: precarga DIFERIDA tras el arranque.
    classical: ["violin", "cello", "timpani", "piano-acoustic", "harp", "clarinet", "viola", "double-bass", "violin-pizz", "violin-trem", "violin-sord", "cello-spic"],   // +cello-spic (09-17): su `strings` es el CHELO, no el violín   // +articulaciones (09-09): las conmuta por sección articulacion-por-seccion.js
    // tuba y piano-acoustic FALTABAN aunque el mapa los declara → sus voces abortaban
    // real-bank-pending PARA SIEMPRE (tuba/keys MUDA crónicas, pasada 2026-07-10).
    orchestral: ["violin", "cello", "timpani", "harp", "clarinet", "tuba", "piano-acoustic", "viola", "double-bass", "violin-trem", "violin-sord", "french-horn-swell"],   // +articulaciones (09-09)
    cinematic: ["cello", "violin", "violin-sord", "violin-trem", "cello-spic", "rhodes", "timpani", "piano-acoustic", "harp", "tuba", "viola", "double-bass"],   // +cello-spic (09-17): su solista es el chelo   // +trémolo (09-09): la tensión del build   // sordina: el color velado solo entraba como gesto; como voz propia da el tema íntimo de cine
    // === WORLD MUSIC ===
    world: ["conga", "bongo", "accordion", "violin", "panflute", "djembe", "kalimba", "marimba", "dantranh", "ukulele", "xylophone"],
    afrobeats: ["guitar-electric", "bass-electric", "conga", "bongo", "djembe", "kalimba", "marimba"],
    // LOS QUE DE VERDAD SUENAN (2026-08-05): esta lista precargaba `saz` —turco, y dos
    // iteraciones obsoleto: el lead de indian es SITAR desde hace tiempo— mientras los
    // bancos reales del mapa (sitar, transverse-flute, strings-ensemble, upright-bass)
    // no se precargaban. Solo coincidía `harmonium`.
    indian: ["sitar", "transverse-flute", "strings-ensemble", "upright-bass", "harmonium", "bongo", "djembe", "jaw-harp"],
    nativeamerican: ["transverse-flute", "panflute", "flute", "kalimba", "framedrum", "cello"],   // panflute (FluidR3, 15 zonas) estaba sin uso en ninguna tabla (inventario 2026-08-23)
    // upright-bass: el bass de arabic vuelve a contrabajo REAL (antes 808 synth,
    // parche del bug de caché ya resuelto con cap 32); en la lista para que se
    // PRECARGUE al aplicar el género — sin precarga el primer trigger no lo
    // encuentra cacheado y cae a synth ("el bass está sonando un sinte").
    // upright-bass + bass-electric: el bajo de arabic ALTERNA por sub-género de
    // canción (taqsim/saba/andalusí → contrabajo; baladi/shaabi → eléctrico);
    // ambos precargados para que el cambio de receta nunca caiga a synth.
    arabic: ["oud", "ney", "bagpipe", "violin", "accordion", "qanun", "dantranh", "saz", "upright-bass", "bass-electric"],
    medieval: ["folk-harp", "psaltery", "renaissance-organ", "folk-harp", "flute", "bagpipe", "cello", "double-bass", "framedrum", "timpani", "tubular-bells"],
    // balkan FALTABA (auditoría 07-17): sin lista, ninguno de sus bancos se precargaba
    // al aplicar el género. Con tuba (el oom-pah real) y los dos bajos de las recetas.
    balkan: ["clarinet", "accordion", "violin", "trumpet", "transverse-flute", "saz", "tuba", "bass-electric", "upright-bass", "jaw-harp"],
    balkanbeats: ["accordion", "clarinet", "violin", "trumpet", "trumpet-stac", "transverse-flute", "trombone", "bass-electric", "jaw-harp"],
    fusion: ["trumpet", "trumpet-stac", "sax", "guitar-electric-clean", "clavinet", "rhodes", "bass-electric", "violin", "accordion", "oud", "kalimba", "tubular-bells", "panflute", "guitar-flamenca", "ney", "transverse-flute", "clarinet", "cello", "organ"],
    // AL DÍA (2026-08-05): esta lista precargaba `oud` (árabe, sustituido por sitar en
    // 07-28), `violin` y `guitar-electric` (ni siquiera tienen pista) — y NO precargaba
    // `organ`, que es el timbre del skank que el mapa declara: por eso el chop sonaba con
    // ney. Un banco que no se precarga no está disponible cuando la pista lo pide.
    asiandub: ["sitar", "ney", "organ", "strings-ensemble", "transverse-flute", "framedrum", "djembe"],
    jungle: ["strings-ensemble", "rhodes", "organ", "bass-electric"],
    raggamuffin: ["organ", "rhodes", "guitar-electric", "bass-electric"],
    gypsyswing: ["violin", "clarinet", "accordion", "guitar-spanish", "upright-bass", "trumpet", "trumpet-stac"],
    acustico: ["guitar-spanish", "guitar-flamenca", "guitar-acoustic-steel", "transverse-flute", "upright-bass", "strings-ensemble", "piano-acoustic"],
    // + guitar-spanish (lead de la rumba) y tapa-de-madera (slap del cajón): precargados
    // para que ni el timbre de la rumba ni la tapa caigan a synth/silencio (Lote 3 largo).
    flamenco: ["guitar-flamenca", "guitar-spanish", "tapa-de-madera", "upright-bass"],
    // === OTROS ===
    mixed: ["rhodes", "cello", "bass-electric", "violin"],
    synthwave: [],   // synth (supersaw/lead/pad); antes violin/glass/bells acústicos tapaban el synth
    drill: ["bass-electric", "cello", "guitar-electric"],
    pop: ["guitar-electric", "guitar-spanish", "violin", "rhodes", "piano-acoustic", "marimba"],
    // BLUES: el género NO estaba aquí → su preload (genre-transition startDjCrossfade y
    // syncGenreInstrumentsToMelodicTracks) caía a [] / GENRE_BANKS.mixed y NUNCA precargaba
    // el banco 'organ'. Resultado: la pista 'pad' (= organ, ver genre-track-instrument-map)
    // pedía organ a triggerInstrumentOneShotAt, isBankCached('organ')=false con la
    // guitar-electric-jazz del lead cargada → la nota ABORTABA (real-bank-pending) → el
    // órgano "ni sonaba a órgano" (estaba MUDO). Listar sus bancos reales lo precarga al
    // entrar a blues y el órgano suena con su sample Hammond (afinación del organ-manifest).
    blues: ["guitar-electric-jazz", "upright-bass", "organ", "rhodes", "piano-acoustic"],
  };

  // === GENRE INSTRUMENT IDENTITY ===
  const AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY = {
    // Skank ska/reggae = guitarra eléctrica LIMPIA (corto, brillante, seco). Antes
    // guitar-spanish (nylon) contradecía a GENRE_BANKS de este mismo archivo (línea ~19).
    reggae: { primaryBank: "guitar-electric-clean", fallbackPreset: "guitar", minVol: 0.88, scMax: 0.24 },
    ska: { primaryBank: "guitar-electric-clean", fallbackPreset: "guitar", minVol: 0.86, scMax: 0.25 },
    rock: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.84, scMax: 0.24 },
    punk: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.86, scMax: 0.22 },
    metal: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.88, scMax: 0.2 },
    pop: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.82, scMax: 0.24 },
    hardrock: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.88, scMax: 0.22 },
    grunge: { primaryBank: "guitar-electric", fallbackPreset: "guitar-electric-synth", minVol: 0.86, scMax: 0.2 },
    blues: { primaryBank: "guitar-electric-clean", fallbackPreset: "organ", minVol: 0.90, scMax: 0.20, altPresets: ["rhodes", "piano-acoustic"] },
    dark: { fallbackPreset: "darkpad", minVol: 0.82, scMax: 0.6, altPresets: ["infernalbass", "reese", "sub"] },
    // TECHO DE SIDECHAIN EN LA ELECTRÓNICA (2026-09-08, "los sintes sin vidilla" → "esto es lo que
    // faltaba en house, acid, goa…"): scMax nació para que los bancos ACÚSTICOS no bombearan, y
    // se copió a los géneros de sinte con 0,16-0,22. Pero edm-engine les declara un pump de
    // 0,55-0,85 (goa 0,78, industrial 0,85, trance 0,72) y este techo lo recortaba a un cuarto:
    // el bombo no hacía respirar a nada. Ahora el techo va a la par de lo que el género pide.
    // === ELECTRONICA MELODICA ===
    // trance: SIN primaryBank (como techno/hardtechno) → el lead NO carga banco real
    // acustico (violin) que tapaba el supersaw; usa el preset synth supersaw/lead/pad.
    // El supersaw es el sonido definitorio del trance. Reversible: re-añadir primaryBank.
    trance: { fallbackPreset: "supersaw", minVol: 0.88, scMax: 0.65, altPresets: ["lead", "pad", "darkpad"] },
    synthwave: { fallbackPreset: "supersaw", minVol: 0.82, scMax: 0.5, altPresets: ["lead", "pad", "darkpad"] },   // scMax 0,24→0,5 (2026-09-08, "los sintes sin vidilla"): el pump contra el bombo ES la respiración del synthwave
    // === ELECTRONICA OSCURA/PSICODELICA ===
    goa: { fallbackPreset: "supersaw", minVol: 0.86, scMax: 0.7, altPresets: ["darkpad", "infernalbass", "acid"] },
    // psytrance: SIN primaryBank (era cello acustico que tapaba el synth) → lead synth
    // supersaw/acid/reese, el carácter psy. Reversible: re-añadir primaryBank.
    psytrance: { fallbackPreset: "supersaw", minVol: 0.88, scMax: 0.5, altPresets: ["acid", "lead", "supersaw"] },
    // ambient: lead en violín (agudo) en vez de cello (grave), para que se oigan
    // las cuerdas agudas que el usuario echaba en falta. La atmósfera grave la
    // sostienen pad/cello de las otras capas.
    ambient: { primaryBank: "violin", fallbackPreset: "pad", minVol: 0.72, scMax: 0.18, altPresets: ["pad", "darkpad", "flute", "harp", "glass", "bell"] },
    // === BASS MUSIC AGRESIVA ===
    drill: { primaryBank: "bass-electric", fallbackPreset: "infernalbass", minVol: 0.86, scMax: 0.22, altPresets: ["infernalbass", "reese", "sub"] },
    trap: { primaryBank: "bass-electric", fallbackPreset: "reese", minVol: 0.84, scMax: 0.22, altPresets: ["sub", "infernalbass"] },
    dubstep: { primaryBank: "bass-electric", fallbackPreset: "infernalbass", minVol: 0.88, scMax: 0.5, altPresets: ["reese", "distorted", "fm", "acid"] },
    // DnB: bass reese potente con volumen alto, sidechain moderado para mantener punch
    drumandbass: { primaryBank: "bass-electric", fallbackPreset: "reese", minVol: 0.9, scMax: 0.4, altPresets: ["infernalbass", "sub", "acid"] },
    mixed: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.78, scMax: 0.22 },
    // === TECHNO - Lead synth BRILLANTE en agudos (sin primaryBank: no carga
    // banco real grave; el lead usa estos presets synth, el bajo va por el synth
    // nativo). acid = clasico 303 brillante; lead/supersaw aportan los agudos. ===
    techno: { fallbackPreset: "lead", minVol: 0.82, scMax: 0.6, altPresets: ["acid", "supersaw", "pluck", "fm", "bell"] },
    // edm sin identidad caía a IDENTITY.mixed (primaryBank rhodes — acústico para EDM).
    edm: { fallbackPreset: "supersaw", minVol: 0.84, scMax: 0.6, altPresets: ["lead", "pluck", "pad"] },
    hardtechno: { fallbackPreset: "supersaw", minVol: 0.84, scMax: 0.6, altPresets: ["lead", "acid", "distorted", "infernalbass", "pluck"] },
    industrial: { fallbackPreset: "acid", minVol: 0.84, scMax: 0.7, altPresets: ["distorted", "infernalbass", "acid", "pluck", "fm"] },
    // === HOUSE ===
    house: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.78, scMax: 0.26 },
    deephouse: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.78, scMax: 0.24, altPresets: ["pad", "sub", "fm", "bell"] },
    techhouse: { primaryBank: "bass-electric", fallbackPreset: "acid", minVol: 0.8, scMax: 0.24, altPresets: ["acid", "fm", "pluck", "bell", "distorted"] },
    minimal: { primaryBank: "bass-electric", fallbackPreset: "acid", minVol: 0.82, scMax: 0.22, altPresets: ["sub", "acid", "pluck", "bell"] },
    // === ACID - Sonido 303 caracteristico ===
    acid: { primaryBank: "bass-electric", fallbackPreset: "acid", minVol: 0.86, scMax: 0.18, altPresets: ["infernalbass", "fm", "distorted"] },
    // === HARDCORE/GABBER - Extremadamente duro ===
    gabber: { fallbackPreset: "distorted", minVol: 0.86, scMax: 0.6, altPresets: ["hoover", "acid", "infernalbass", "reese"] }, // minVol 0.92→0.86: el bajo iba "muy alto" (r245)
    breakbeat: { primaryBank: null, fallbackPreset: "reese", minVol: 0.84, scMax: 0.20, altPresets: ["acid", "fm", "sub"] },
    balkanbeats: { primaryBank: "accordion", fallbackPreset: "accordion", minVol: 0.82, scMax: 0.22, altPresets: ["clarinet", "violin", "trumpet"] },
    fusion: { primaryBank: "trumpet", fallbackPreset: "pluck", minVol: 0.84, scMax: 0.26, altPresets: ["rhodes", "clavinet", "supersaw"] },
    // altPresets es el pool de SÍNTESIS (acaba en state.instrumentPreset), no de bancos. Con
    // "violin"/"flute" ahí, cuando el banco real no está disponible sonaba un violín
    // SINTETIZADO — "los violines suenan mal, como electrónico en vez de como notas" (07-27).
    // Un synth que finge ser un acústico suena peor que un timbre honesto: si hay que caer a
    // síntesis, que caiga en el órgano y el pluck del dub, que son de la casa. Los
    // instrumentos reales (oud, ney, strings) siguen entrando por el mapa de bancos.
    asiandub: { primaryBank: "sitar", fallbackPreset: "organ", minVol: 0.84, scMax: 0.30, altPresets: ["organ", "pluck", "sub"] },   // primaryBank oud→sitar (2026-08-05: dos iteraciones obsoleto)
    jungle: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.78, scMax: 0.20, altPresets: ["reese", "darkpad", "pluck"] },
    raggamuffin: { primaryBank: "sub", fallbackPreset: "sub", minVol: 0.86, scMax: 0.22, altPresets: ["organ", "pluck"] },   // dancehall/riddim digital = SUB SYNTH profundo sostenido, NO bass-electric pulsado (sonaba a "golpe"/percusión); el sub va por triggerBass y recibe el sustain de r203
    gypsyswing: { primaryBank: "violin", fallbackPreset: "violin", minVol: 0.82, scMax: 0.20, altPresets: ["clarinet", "accordion", "trumpet"] },
    flamenco: { primaryBank: "guitar-flamenca", fallbackPreset: "guitar-spanish-synth", minVol: 0.84, scMax: 0.18, altPresets: ["guitar-spanish", "upright-bass"] },
    hardcore: { fallbackPreset: "distorted", minVol: 0.92, scMax: 0.6, altPresets: ["hoover", "acid", "infernalbass", "reese"] },
    reggaeton: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.84, scMax: 0.26, altPresets: ["pluck", "lead", "fm-piano"] },
    // HipHop: 808 bass pesado caracteristico, sidechain moderado para punch
    hiphop: { primaryBank: "bass-electric", fallbackPreset: "reese", minVol: 0.88, scMax: 0.28, altPresets: ["sub", "lead", "acid"] },
    // Nuevos generos
    // jazz: combo CLÁSICO → comping en PIANO ACÚSTICO (keys/chords) y solista de VIENTO
    // (sax). El lead solista es el sax (caña, suena limpio); piano acústico/trompeta/
    // clarinete entran como color alterno por sección (incl. solos de piano). Antes el
    // lead era rhodes (eléctrico), que con el comping también rhodes sonaba a fusión, no
    // a combo acústico clásico.
    jazz: { primaryBank: "sax", fallbackPreset: "sax", minVol: 0.78, scMax: 0.22, altPresets: ["piano-acoustic", "trumpet", "clarinet"] },
    soul: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.8, scMax: 0.24 },
    gospel: { primaryBank: "organ", fallbackPreset: "pad", minVol: 0.82, scMax: 0.18 },
    country: { primaryBank: "guitar-acoustic-steel", fallbackPreset: "pad", minVol: 0.84, scMax: 0.10 },
    rnb: { primaryBank: "rhodes", fallbackPreset: "pad", minVol: 0.78, scMax: 0.26 },
    funk: { primaryBank: "rhodes", fallbackPreset: "organ", minVol: 0.84, scMax: 0.26 },
    latin: { primaryBank: "conga", fallbackPreset: "pluck", minVol: 0.86, scMax: 0.28 },
    salsa: { primaryBank: "trumpet", fallbackPreset: "lead", minVol: 0.86, scMax: 0.26 },
    bossanova: { primaryBank: "guitar-spanish", fallbackPreset: "guitar-spanish-synth", minVol: 0.76, scMax: 0.2, altPresets: ["flute", "vibraphone", "marimba"] },
    classical: { primaryBank: "violin", fallbackPreset: "violin", minVol: 0.72, scMax: 0.18 },
    orchestral: { primaryBank: "violin", fallbackPreset: "violin", minVol: 0.78, scMax: 0.08 },
    world: { primaryBank: "conga", fallbackPreset: "kalimba", minVol: 0.86, scMax: 0.24, altPresets: ["accordion", "violin"] },
    afrobeats: { primaryBank: "conga", fallbackPreset: "pluck", minVol: 0.86, scMax: 0.28 },
    indian: { primaryBank: "saz", fallbackPreset: "pluck", minVol: 0.8, scMax: 0.24, altPresets: ["flute", "violin"] },
    nativeamerican: { primaryBank: "transverse-flute", fallbackPreset: "flute", minVol: 0.8, scMax: 0.2, altPresets: ["flute", "kalimba"] },
    arabic: { primaryBank: "oud", fallbackPreset: "pluck", minVol: 0.82, scMax: 0.22 },
    medieval: { primaryBank: "folk-harp", fallbackPreset: "pluck", minVol: 0.82, scMax: 0.10 },
    cinematic: { primaryBank: "cello", fallbackPreset: "cello", minVol: 0.76, scMax: 0.2, altPresets: ["violin", "cello", "pad"] },
    newage: { primaryBank: "harp", fallbackPreset: "pad", minVol: 0.74, scMax: 0.18, altPresets: ["pad", "flute", "glass"] },
    // chillout FALTABA en las 3 tablas de identidad (caras 07-20): caía a defaults
    // genéricos — mismo carácter de kick/bass/espacio que cualquier género sin perfil.
    chillout: { primaryBank: "rhodes", fallbackPreset: "rhodes", minVol: 0.74, scMax: 0.16, altPresets: ["pad", "vibraphone", "fm-piano"] },
    ingravidez: { primaryBank: "harp", fallbackPreset: "pad", minVol: 0.7, scMax: 0.16, altPresets: ["pad", "glass", "flute", "bell"] },
    sueno: { primaryBank: "harp", fallbackPreset: "pad", minVol: 0.58, scMax: 0.06, altPresets: ["pad", "cello", "violin"] },
    orbita: { primaryBank: "orbita-bleep", fallbackPreset: "orbita-bleep", minVol: 0.72, scMax: 0.18, altPresets: ["orbita-glass", "orbita-pulse", "darkpad"] },
    lofi: { primaryBank: "piano-acoustic", fallbackPreset: "rhodes", minVol: 0.8, scMax: 0.18, altPresets: ["guitar-spanish", "vibraphone"] },
    dnb: { primaryBank: "bass-electric", fallbackPreset: "sub", minVol: 0.82, scMax: 0.24 }, // recuperado de real-sampler-config.js (alias de drumandbass)
  };

  // === TRACK INSTRUMENT ROLES ===
  // Mapeo de nombres de tracks a instrumentos apropiados
  // Evita asignaciones incorrectas como synth_pad con bass-electric
  const TRACK_INSTRUMENT_ROLES = {
    // Guitarras
    guitar_lead: ["guitar-electric", "guitar-spanish", "guitar-classical"],
    guitar_rhythm: ["guitar-electric", "guitar-spanish"],
    guitar_clean: ["guitar-spanish", "guitar-classical"],
    guitar_dist: ["guitar-electric"],
    guitar: ["guitar-electric", "guitar-spanish", "guitar-classical"],
    // Synths
    synth_pad: ["rhodes", "fm-piano", "violin", "cello"],
    synth_lead: ["violin", "trumpet", "flute", "rhodes"],
    synth_bass: ["bass-electric"],
    synth_arp: ["rhodes", "fm-piano", "violin"],
    synth: ["rhodes", "fm-piano"],
    pad: ["rhodes", "fm-piano", "violin", "cello"],
    // Bajos
    bass: ["bass-electric", "upright-bass"],
    bass_synth: ["bass-electric"],
    bass_acoustic: ["upright-bass"],
    sub: ["bass-electric"],
    // Teclados
    keys: ["rhodes", "fm-piano"],
    piano: ["rhodes", "fm-piano"],
    electric_piano: ["rhodes", "fm-piano"],
    organ: ["rhodes", "fm-piano"],
    // Cuerdas
    strings: ["violin", "cello"],
    violin: ["violin"],
    viola: ["violin", "cello"],
    cello: ["cello"],
    contrabass: ["upright-bass", "cello"],
    // Vientos
    brass: ["trumpet"],
    trumpet: ["trumpet"],
    horn: ["trumpet"],
    flute: ["flute"],
    woodwind: ["flute"],
    // Arpegios
    arp: ["rhodes", "fm-piano", "violin", "flute"],
    arpegg: ["rhodes", "fm-piano", "violin"],
    // Percusión melódica
    marimba: ["bongo", "conga"],
    vibes: ["rhodes"],
    bells: ["rhodes", "fm-piano"],
    mallet: ["rhodes", "bongo"],
    // Percusión latina
    conga: ["conga"],
    bongo: ["bongo"],
    djembe: ["djembe", "conga"],
    timbales: ["conga", "bongo"],
    // Leads genéricos
    lead: ["violin", "trumpet", "guitar-electric", "flute"],
    melody: ["violin", "trumpet", "guitar-electric", "flute", "rhodes"],
    solo: ["guitar-electric", "violin", "trumpet"],
    // Chords/Acordes
    chords: ["guitar-spanish", "guitar-electric", "rhodes"],
    rhythm: ["guitar-electric", "guitar-spanish", "rhodes"],
    comping: ["rhodes", "guitar-spanish"],
    // Efectos especiales
    // Theremin: timbre agudo sostenido → violín + flauta (ambos agudos).
    // Antes caía a cello (grave) cuando violin no estaba disponible.
    theremin: ["violin", "flute"],
    // Sawblade: sintetizador agresivo → violin (attack más incisivo que cello).
    sawblade: ["bass-electric", "violin"],
    ambient: ["cello", "violin", "rhodes"],
    texture: ["cello", "rhodes"],
    // Instrumentos genéricos
    instrument: ["rhodes", "violin", "guitar-electric"],
    melodic: ["violin", "rhodes", "guitar-electric", "trumpet"],
  };

  // === REAL BAND SECTION ROLES ===
  const AUTO_COMPOSER_REAL_BAND_SECTION_ROLES = {
    rock: {
      verse: { role: "rhythm", banks: ["guitar-electric", "guitar-spanish"] },
      build: { role: "lead", banks: ["guitar-electric", "violin"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "cello"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    hardrock: {
      verse: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-electric", "organ"] },
      drop: { role: "lead", banks: ["guitar-electric", "organ"] },
      break: { role: "bass", banks: ["bass-electric", "guitar-electric"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    // funkrock: el bajo NO es acompañamiento, es la voz principal del groove (slap).
    funkrock: {
      verse: { role: "bass", banks: ["bass-electric", "guitar-electric"] },
      build: { role: "rhythm", banks: ["guitar-electric", "organ"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "bass", banks: ["bass-electric"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    // grunge: quiet/loud — el verso se queda con la guitarra limpia y el drop revienta.
    grunge: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      drop: { role: "lead", banks: ["guitar-electric"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "cello"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    punk: {
      verse: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      drop: { role: "lead", banks: ["guitar-electric", "trumpet"] },
      break: { role: "bass", banks: ["bass-electric"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    reggae: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "accordion"] },
      build: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "accordion", "trumpet"] },
      drop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet", "accordion"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "accordion"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
    },
    ska: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet"] },
      build: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet", "accordion"] },
      drop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet", "accordion"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "accordion"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet"] },
    },
    // Recuperados de real-sampler-config.js (antes sin roles de seccion propios).
    metal: {
      verse: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
      build: { role: "lead", banks: ["guitar-electric"] },
      drop: { role: "lead", banks: ["guitar-electric", "bass-electric"] },
      break: { role: "rhythm", banks: ["guitar-electric"] },
      loop: { role: "rhythm", banks: ["guitar-electric", "bass-electric"] },
    },
    afrobeats: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
      build: { role: "rhythm", banks: ["guitar-spanish", "bass-electric", "trumpet"] },
      drop: { role: "lead", banks: ["guitar-spanish", "trumpet", "accordion"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "accordion"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "bass-electric"] },
    },
    jazz: {
      verse: { role: "rhythm", banks: ["rhodes", "upright-bass", "sax"] },
      build: { role: "lead", banks: ["sax", "trumpet", "rhodes"] },
      drop: { role: "lead", banks: ["trumpet", "sax", "piano-acoustic"] },
      break: { role: "rhythm", banks: ["rhodes", "clarinet", "vibraphone"] },
      loop: { role: "rhythm", banks: ["rhodes", "upright-bass", "sax"] },
    },
    bossanova: {
      verse: { role: "rhythm", banks: ["guitar-spanish", "upright-bass", "flute"] },
      build: { role: "lead", banks: ["guitar-spanish", "flute", "vibraphone"] },
      drop: { role: "lead", banks: ["flute", "guitar-spanish", "marimba"] },
      break: { role: "rhythm", banks: ["guitar-spanish", "vibraphone"] },
      loop: { role: "rhythm", banks: ["guitar-spanish", "upright-bass", "flute"] },
    },
  };

  // === GROOVE TEMPLATES ===
  const AUTO_COMPOSER_GROOVE_TEMPLATES = {
    rock: {
      velocity: {
        kick: [1.08, 0.94, 0.98, 0.92, 1.1, 0.95, 0.98, 0.92, 1.08, 0.95, 0.98, 0.9, 1.12, 0.95, 1.02, 0.92],
        snare: [0.86, 0.84, 0.86, 0.84, 1.2, 0.86, 0.88, 0.86, 0.86, 0.84, 0.86, 0.84, 1.2, 0.86, 0.88, 0.86],
        hihat: [0.96, 0.9, 0.94, 0.88, 0.96, 0.9, 0.94, 0.88, 0.96, 0.9, 0.94, 0.88, 0.98, 0.9, 0.94, 0.88],
      },
      timing: {
        hihat: [0, -0.012, -0.006, -0.014, 0, -0.012, -0.006, -0.014, 0, -0.012, -0.006, -0.014, 0, -0.012, -0.006, -0.014],
        snare: [0, 0, 0, 0, 0.007, 0, 0, 0, 0, 0, 0, 0, 0.007, 0, 0, 0],
      },
    },
    punk: {
      velocity: {
        kick: [1.1, 1.0, 1.06, 0.98, 1.12, 1.0, 1.06, 0.98, 1.1, 1.0, 1.06, 0.98, 1.14, 1.0, 1.08, 0.98],
        snare: [0.88, 0.86, 0.88, 0.86, 1.24, 0.9, 0.9, 0.88, 0.88, 0.86, 0.88, 0.86, 1.24, 0.9, 0.9, 0.88],
        hihat: [1.02, 0.96, 1.0, 0.94, 1.02, 0.96, 1.0, 0.94, 1.02, 0.96, 1.0, 0.94, 1.04, 0.96, 1.0, 0.94],
      },
      timing: {
        hihat: [0, -0.008, -0.01, -0.01, 0, -0.008, -0.01, -0.01, 0, -0.008, -0.01, -0.01, 0, -0.008, -0.01, -0.01],
        snare: [0, 0, 0, 0, 0.004, 0, 0, 0, 0, 0, 0, 0, 0.004, 0, 0, 0],
      },
    },
    reggae: {
      velocity: {
        kick: [0.76, 0.74, 0.72, 0.74, 0.78, 0.74, 1.18, 0.76, 0.76, 0.74, 0.72, 0.74, 0.78, 0.74, 1.18, 0.76],
        snare: [0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1.2, 0.74, 0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1.2, 0.74],
        hihat: [0.84, 0.84, 1.12, 0.84, 0.84, 0.84, 1.12, 0.84, 0.84, 0.84, 1.12, 0.84, 0.84, 0.84, 1.12, 0.84],
        bass: [1.06, 0.88, 0.86, 1.0, 0.86, 0.84, 0.86, 1.0, 0.9, 0.84, 1.02, 0.86, 0.86, 0.84, 0.86, 1.02],
      },
      timing: {
        hihat: [0, 0, -0.02, 0, 0, 0, -0.02, 0, 0, 0, -0.02, 0, 0, 0, -0.02, 0],
        kick: [0, 0, 0, 0, 0, 0, 0.012, 0, 0, 0, 0, 0, 0, 0, 0.012, 0],
        snare: [0, 0, 0, 0, 0, 0, 0.01, 0, 0, 0, 0, 0, 0, 0, 0.01, 0],
        bass: [0, 0.01, 0, 0.008, 0, 0.01, 0, 0.008, 0, 0.01, 0, 0.008, 0, 0.01, 0, 0.008],
      },
    },
  };

  // === REAL DRUM MICRO ===
  const AUTO_COMPOSER_REAL_DRUM_MICRO = {
    rock: {
      verse: { timing: { kick: -0.001, snare: 0.002, hihat: -0.007, bass: -0.002 }, velocity: { kick: 1.02, snare: 1.04, hihat: 0.98 }, hatAlt: 0.08 },
      drop: { timing: { kick: -0.002, snare: 0.003, hihat: -0.006, bass: -0.001 }, velocity: { kick: 1.06, snare: 1.08, hihat: 1.02 }, hatAlt: 0.1 },
      build: { timing: { kick: 0, snare: 0.003, hihat: -0.005, bass: 0 }, velocity: { kick: 1, snare: 1.02, hihat: 1.04 }, hatAlt: 0.12 },
      break: { timing: { kick: 0.001, snare: 0.001, hihat: -0.008, bass: 0.001 }, velocity: { kick: 0.92, snare: 0.96, hihat: 0.94 }, hatAlt: 0.07 },
      loop: { timing: { kick: 0, snare: 0.002, hihat: -0.006, bass: 0 }, velocity: { kick: 1, snare: 1, hihat: 1 }, hatAlt: 0.08 },
    },
    punk: {
      verse: { timing: { kick: -0.002, snare: 0.002, hihat: -0.009, bass: -0.002 }, velocity: { kick: 1.06, snare: 1.08, hihat: 1.02 }, hatAlt: 0.12 },
      drop: { timing: { kick: -0.003, snare: 0.003, hihat: -0.008, bass: -0.002 }, velocity: { kick: 1.1, snare: 1.12, hihat: 1.06 }, hatAlt: 0.14 },
      build: { timing: { kick: -0.001, snare: 0.003, hihat: -0.007, bass: -0.001 }, velocity: { kick: 1.03, snare: 1.05, hihat: 1.06 }, hatAlt: 0.13 },
      break: { timing: { kick: 0, snare: 0.001, hihat: -0.01, bass: 0 }, velocity: { kick: 0.95, snare: 0.96, hihat: 0.95 }, hatAlt: 0.1 },
      loop: { timing: { kick: -0.002, snare: 0.002, hihat: -0.008, bass: -0.001 }, velocity: { kick: 1.04, snare: 1.06, hihat: 1.03 }, hatAlt: 0.12 },
    },
    reggae: {
      verse: { timing: { kick: 0.001, snare: 0.003, hihat: -0.012, bass: 0.001 }, velocity: { kick: 0.96, snare: 1.03, hihat: 1.06 }, hatAlt: 0.16 },
      drop: { timing: { kick: 0.001, snare: 0.004, hihat: -0.011, bass: 0.002 }, velocity: { kick: 1, snare: 1.06, hihat: 1.08 }, hatAlt: 0.18 },
      build: { timing: { kick: 0.002, snare: 0.004, hihat: -0.01, bass: 0.002 }, velocity: { kick: 0.96, snare: 1.01, hihat: 1.1 }, hatAlt: 0.18 },
      break: { timing: { kick: 0.001, snare: 0.002, hihat: -0.013, bass: 0.001 }, velocity: { kick: 0.9, snare: 0.95, hihat: 0.98 }, hatAlt: 0.14 },
      loop: { timing: { kick: 0.001, snare: 0.003, hihat: -0.011, bass: 0.001 }, velocity: { kick: 0.95, snare: 1.02, hihat: 1.05 }, hatAlt: 0.16 },
    },
    ska: {
      verse: { timing: { kick: 0, snare: 0.003, hihat: -0.01, bass: 0 }, velocity: { kick: 0.98, snare: 1.04, hihat: 1.04 }, hatAlt: 0.14 },
      drop: { timing: { kick: 0, snare: 0.004, hihat: -0.009, bass: 0.001 }, velocity: { kick: 1.02, snare: 1.07, hihat: 1.06 }, hatAlt: 0.15 },
      build: { timing: { kick: 0, snare: 0.004, hihat: -0.009, bass: 0.001 }, velocity: { kick: 0.99, snare: 1.03, hihat: 1.08 }, hatAlt: 0.15 },
      break: { timing: { kick: 0.001, snare: 0.002, hihat: -0.011, bass: 0.001 }, velocity: { kick: 0.93, snare: 0.96, hihat: 0.98 }, hatAlt: 0.12 },
      loop: { timing: { kick: 0, snare: 0.003, hihat: -0.01, bass: 0 }, velocity: { kick: 0.98, snare: 1.03, hihat: 1.04 }, hatAlt: 0.14 },
    },
  };

  // === RHYTHM VOICE PROFILES ===
  const AUTO_COMPOSER_RHYTHM_VOICE_PROFILES = {
    rock: {
      kickPunch: 1.06,
      kickDecayMul: 1.04,
      snareCrack: 1.08,
      hatDecayMul: 0.94,
      hatMetalMul: 0.9,
      bassWave: "sawtooth",
      bassCutoffMul: 0.92,
      bassDecayMul: 0.96,
      bassSubMul: 1.02,
    },
    punk: {
      // 1,14 / 1,16 → 0,80 / 0,81 (2026-11-05): medido lo que pedía punk antes del techo —bombo de estribillo 1,6-2,7,
      // caja 1,4-2,9—; con ×1,15 encima todo salía al techo y la batería no tenía dinámica. Con un 30 % menos el verso
      // queda bajo la rodilla y el estribillo sube hasta el techo.
      kickPunch: 0.80,
      kickDecayMul: 0.86,
      snareCrack: 0.81,
      hatDecayMul: 0.78,
      hatMetalMul: 1.08,
      bassWave: "square",
      bassCutoffMul: 1.06,
      bassDecayMul: 0.72,
      bassSubMul: 0.92,
    },
    reggae: {
      kickPunch: 0.82,
      kickDecayMul: 1.18,
      snareCrack: 0.86,
      hatDecayMul: 1.14,
      hatMetalMul: 0.82,
      bassWave: "triangle",
      bassCutoffMul: 0.88,
      bassDecayMul: 1.24,
      bassSubMul: 1.22,
    },
    ska: {
      kickPunch: 0.95,
      kickDecayMul: 1.06,
      snareCrack: 1.02,
      hatDecayMul: 1.04,
      hatMetalMul: 0.94,
      bassWave: "triangle",
      bassCutoffMul: 0.84,
      bassDecayMul: 1.16,
      bassSubMul: 1.1,
    },
    hardrock: { kickPunch: 1.12, kickDecayMul: 0.92, snareCrack: 1.10, hatDecayMul: 0.88, hatMetalMul: 1.02, bassWave: "sawtooth", bassCutoffMul: 1.02, bassDecayMul: 0.92, bassSubMul: 1.06 },
    grunge: { kickPunch: 1.04, kickDecayMul: 1.02, snareCrack: 1.05, hatDecayMul: 0.96, hatMetalMul: 0.98, bassWave: "triangle", bassCutoffMul: 0.88, bassDecayMul: 1.00, bassSubMul: 1.08 },
    funkrock: { kickPunch: 1.08, kickDecayMul: 0.96, snareCrack: 1.04, hatDecayMul: 0.92, hatMetalMul: 1.00, bassWave: "sawtooth", bassCutoffMul: 1.04, bassDecayMul: 0.88, bassSubMul: 1.12 },
    metal: { kickPunch: 1.20, kickDecayMul: 0.84, snareCrack: 1.12, hatDecayMul: 0.86, hatMetalMul: 1.12, bassWave: "square", bassCutoffMul: 1.10, bassDecayMul: 0.60, bassSubMul: 1.02 },
    blues: { kickPunch: 1.00, kickDecayMul: 1.08, snareCrack: 0.98, hatDecayMul: 1.02, hatMetalMul: 0.94, bassWave: "triangle", bassCutoffMul: 0.94, bassDecayMul: 1.10, bassSubMul: 1.04 },
    pop: { kickPunch: 1.02, kickDecayMul: 0.98, snareCrack: 1.04, hatDecayMul: 1.02, hatMetalMul: 0.92, bassWave: "sawtooth", bassCutoffMul: 0.96, bassDecayMul: 0.78, bassSubMul: 1.06 },
    jazz: { kickPunch: 0.88, kickDecayMul: 1.16, snareCrack: 0.78, hatDecayMul: 1.06, hatMetalMul: 0.86, bassWave: "sine", bassCutoffMul: 0.68, bassDecayMul: 1.08, bassSubMul: 1.04 },
    soul: { kickPunch: 0.98, kickDecayMul: 1.1, snareCrack: 0.92, hatDecayMul: 1.06, hatMetalMul: 0.88, bassWave: "triangle", bassCutoffMul: 0.86, bassDecayMul: 0.94, bassSubMul: 1.06 },
    gospel: { kickPunch: 1.02, kickDecayMul: 1.06, snareCrack: 1.06, hatDecayMul: 1.0, hatMetalMul: 0.9, bassWave: "triangle", bassCutoffMul: 0.9, bassDecayMul: 0.96, bassSubMul: 1.04 },
    country: { kickPunch: 0.92, kickDecayMul: 1.0, snareCrack: 1.0, hatDecayMul: 0.94, hatMetalMul: 0.84, bassWave: "triangle", bassCutoffMul: 0.8, bassDecayMul: 0.9, bassSubMul: 0.94 },
    rnb: { kickPunch: 1.0, kickDecayMul: 1.16, snareCrack: 0.9, hatDecayMul: 0.9, hatMetalMul: 0.92, bassWave: "sine", bassCutoffMul: 0.84, bassDecayMul: 1.06, bassSubMul: 1.14 },
    bossanova: { kickPunch: 0.94, kickDecayMul: 1.12, snareCrack: 0.98, hatDecayMul: 1.08, hatMetalMul: 0.88, bassWave: "triangle", bassCutoffMul: 0.78, bassDecayMul: 1.14, bassSubMul: 1.16 },
    afrobeats: { kickPunch: 1.06, kickDecayMul: 1.04, snareCrack: 0.96, hatDecayMul: 1.08, hatMetalMul: 0.88, bassWave: "triangle", bassCutoffMul: 0.90, bassDecayMul: 0.92, bassSubMul: 1.18 },
    latin: { kickPunch: 0.96, kickDecayMul: 1.12, snareCrack: 0.94, hatDecayMul: 1.08, hatMetalMul: 0.86, bassWave: "triangle", bassCutoffMul: 0.82, bassDecayMul: 1.06, bassSubMul: 1.14 },
    classical: { kickPunch: 0.72, kickDecayMul: 1.24, snareCrack: 0.64, hatDecayMul: 1.18, hatMetalMul: 0.74, bassWave: "triangle", bassCutoffMul: 0.78, bassDecayMul: 1.28, bassSubMul: 1.14 },
    newage: { kickPunch: 0.92, kickDecayMul: 1.14, snareCrack: 0.84, hatDecayMul: 1.08, hatMetalMul: 0.86, bassWave: "sine", bassCutoffMul: 0.82, bassDecayMul: 1.08, bassSubMul: 1.12 },
    // chillout (caras 07-20): downtempo redondo — bombo blando con cola, caja suave,
    // hats oscuros y lentos, bajo sinusoidal con sub presente (sofá, no pista).
    chillout: { kickPunch: 0.86, kickDecayMul: 1.18, snareCrack: 0.78, hatDecayMul: 1.12, hatMetalMul: 0.78, bassWave: "sine", bassCutoffMul: 0.8, bassDecayMul: 1.12, bassSubMul: 1.12 },
    lofi: { kickPunch: 0.92, kickDecayMul: 1.14, snareCrack: 0.9, hatDecayMul: 1.04, hatMetalMul: 0.86, bassWave: "triangle", bassCutoffMul: 0.84, bassDecayMul: 1.06, bassSubMul: 1.08 },
    // === FAMILIA ELECTRÓNICA ===
    // Antes TODOS los electrónicos caían a 'mixed' (bajo genérico largo sin carácter)
    // → "no suena a psy/goa/techno". El carácter del bajo es lo que más define cada
    // subfamilia. Clave: bassDecayMul BAJO = nota corta y gateada = el "rolling" psy.
    // Tight rolling (psy/goa/acid/minimal/hardtechno): bajo corto que rueda entre kicks.
    psytrance: { kickPunch: 1.18, kickDecayMul: 0.82, snareCrack: 1.0, hatDecayMul: 0.84, hatMetalMul: 1.0, bassWave: "sawtooth", bassCutoffMul: 0.88, bassDecayMul: 0.50, bassSubMul: 1.02 },
    goa: { kickPunch: 1.18, kickDecayMul: 0.8, snareCrack: 1.0, hatDecayMul: 0.82, hatMetalMul: 0.94, bassWave: "sawtooth", bassCutoffMul: 1.08, bassDecayMul: 0.38, bassSubMul: 1.0 },
    acid: { kickPunch: 1.12, kickDecayMul: 0.88, snareCrack: 1.0, hatDecayMul: 0.9, hatMetalMul: 1.0, bassWave: "sawtooth", bassCutoffMul: 1.12, bassDecayMul: 0.42, bassSubMul: 0.96 },
    minimal: { kickPunch: 1.08, kickDecayMul: 0.96, snareCrack: 0.96, hatDecayMul: 0.94, hatMetalMul: 0.96, bassWave: "sawtooth", bassCutoffMul: 0.96, bassDecayMul: 0.48, bassSubMul: 1.04 },
    // EL KICK DE ESTOS TRES NO ES EL CULPABLE DEL "SUCIO" — DESCARTADO MIDIENDO (2026-08-16).
    // Su kickPunch (1,32 / 1,3 / 1,30) es el más alto del catálogo —el siguiente es metal con
    // 1,20— e IGUALA O SUPERA el clamp de trigger-kick.js:
    //     finalVelocity = clamp(velocity * kickPunch * (1 + humanize), 0.08, 1.3)
    // Eso parece un defecto: si el punch pasa del techo, los acentos deberían aplastarse
    // todos contra 1,3 y el kick sonar plano y siempre al máximo. Se probó a bajarlo a 1,22 y
    // NO CAMBIA NADA, porque la velocity media es 0,73 y casi nunca llega al techo:
    //     punch 1,32 → 6 % de golpes en el tope, media 0,953, 93 valores distintos de 109
    //     punch 1,22 → 7 % de golpes en el tope, media 0,950, 79 valores distintos de 92
    // La dinámica ya estaba sana. Se revirtió el cambio: el kick más pegado del catálogo es
    // el CARÁCTER de estos géneros y no se toca sin un problema demostrado. El "sucio" que se
    // oyó en hardtechno venía del exciter de radio con la dosis del género de arranque y del
    // growl `reese` en el bajo peleándole la banda al kick, los dos ya corregidos.
    hardtechno: { kickPunch: 1.32, kickDecayMul: 0.78, snareCrack: 1.06, hatDecayMul: 0.82, hatMetalMul: 1.15, bassWave: "square", bassCutoffMul: 1.18, bassDecayMul: 0.48, bassSubMul: 0.98 },
    gabber: { kickPunch: 1.3, kickDecayMul: 0.68, snareCrack: 1.1, hatDecayMul: 0.76, hatMetalMul: 1.12, bassWave: "square", bassCutoffMul: 1.15, bassDecayMul: 0.52, bassSubMul: 0.94 },
    hardcore: { kickPunch: 1.30, kickDecayMul: 0.74, snareCrack: 1.1, hatDecayMul: 0.8, hatMetalMul: 1.1, bassWave: "square", bassCutoffMul: 1.12, bassDecayMul: 0.48, bassSubMul: 0.96 },
    industrial: { kickPunch: 1.18, kickDecayMul: 0.82, snareCrack: 1.06, hatDecayMul: 0.84, hatMetalMul: 1.15, bassWave: "square", bassCutoffMul: 1.08, bassDecayMul: 0.48, bassSubMul: 0.98 },
    dark: { kickPunch: 0.96, kickDecayMul: 1.08, snareCrack: 0.98, hatDecayMul: 1.02, hatMetalMul: 0.96, bassWave: "sawtooth", bassCutoffMul: 0.82, bassDecayMul: 0.72, bassSubMul: 1.18 },
    // Punchy 4/4 (techno/techhouse/edm): bajo con pegada, decay medio-corto.
    techno: { kickPunch: 1.14, kickDecayMul: 0.9, snareCrack: 1.0, hatDecayMul: 0.9, hatMetalMul: 1.0, bassWave: "sawtooth", bassCutoffMul: 1.08, bassDecayMul: 0.56, bassSubMul: 1.14 },
    techhouse: { kickPunch: 1.06, kickDecayMul: 0.94, snareCrack: 1.0, hatDecayMul: 0.96, hatMetalMul: 0.98, bassWave: "sawtooth", bassCutoffMul: 1.02, bassDecayMul: 0.58, bassSubMul: 1.06 },
    edm: { kickPunch: 1.08, kickDecayMul: 0.92, snareCrack: 1.04, hatDecayMul: 0.94, hatMetalMul: 1.08, bassWave: "sawtooth", bassCutoffMul: 1.0, bassDecayMul: 0.7, bassSubMul: 1.08 },
    // Redondo/cálido (house/deephouse/trance/synthwave): bajo más largo y con cuerpo.
    house: { kickPunch: 1.02, kickDecayMul: 1.0, snareCrack: 0.98, hatDecayMul: 1.08, hatMetalMul: 0.96, bassWave: "triangle", bassCutoffMul: 1.0, bassDecayMul: 0.82, bassSubMul: 1.12 },
    deephouse: { kickPunch: 1.04, kickDecayMul: 1.06, snareCrack: 0.94, hatDecayMul: 1.04, hatMetalMul: 0.98, bassWave: "sawtooth", bassCutoffMul: 0.82, bassDecayMul: 0.9, bassSubMul: 1.16 },
    trance: { kickPunch: 1.06, kickDecayMul: 0.94, snareCrack: 1.0, hatDecayMul: 0.92, hatMetalMul: 1.0, bassWave: "sawtooth", bassCutoffMul: 1.04, bassDecayMul: 0.54, bassSubMul: 1.08 },
    synthwave: { kickPunch: 1.0, kickDecayMul: 1.02, snareCrack: 1.02, hatDecayMul: 0.98, hatMetalMul: 0.94, bassWave: "sawtooth", bassCutoffMul: 0.88, bassDecayMul: 0.88, bassSubMul: 1.1 },
    // Sub pesado / breaks (dnb/dubstep/breakbeat): el grave manda; el wobble lo lleva el EDM engine.
    drumandbass: { kickPunch: 1.2, kickDecayMul: 0.9, snareCrack: 1.12, hatDecayMul: 0.88, hatMetalMul: 1.08, bassWave: "sawtooth", bassCutoffMul: 0.94, bassDecayMul: 0.65, bassSubMul: 1.18 },
    dnb: { kickPunch: 1.2, kickDecayMul: 0.9, snareCrack: 1.12, hatDecayMul: 0.88, hatMetalMul: 1.08, bassWave: "sawtooth", bassCutoffMul: 0.94, bassDecayMul: 0.65, bassSubMul: 1.18 },
    dubstep: { kickPunch: 1.14, kickDecayMul: 0.92, snareCrack: 1.14, hatDecayMul: 0.9, hatMetalMul: 1.0, bassWave: "sawtooth", bassCutoffMul: 0.92, bassDecayMul: 0.82, bassSubMul: 1.2 },
    breakbeat: { kickPunch: 1.06, kickDecayMul: 0.94, snareCrack: 1.06, hatDecayMul: 0.88, hatMetalMul: 1.12, bassWave: "sawtooth", bassCutoffMul: 1.02, bassDecayMul: 0.80, bassSubMul: 1.0 },
    // === Géneros antes sin perfil propio (caían al genérico 'mixed') ===
    // Urbanos: 808 sine con sub potente y decay largo (el "boom" sostenido), hats crujientes.
    trap: { kickPunch: 1.16, kickDecayMul: 0.94, snareCrack: 1.10, hatDecayMul: 0.86, hatMetalMul: 1.12, bassWave: "sine", bassCutoffMul: 0.80, bassDecayMul: 1.18, bassSubMul: 1.24 },
    hiphop: { kickPunch: 1.04, kickDecayMul: 1.06, snareCrack: 1.02, hatDecayMul: 1.0, hatMetalMul: 0.92, bassWave: "triangle", bassCutoffMul: 0.84, bassDecayMul: 1.08, bassSubMul: 1.14 },
    drill: { kickPunch: 1.12, kickDecayMul: 0.90, snareCrack: 1.06, hatDecayMul: 0.82, hatMetalMul: 1.10, bassWave: "sine", bassCutoffMul: 0.74, bassDecayMul: 1.14, bassSubMul: 1.22 },
    reggaeton: { kickPunch: 1.10, kickDecayMul: 0.96, snareCrack: 1.04, hatDecayMul: 0.94, hatMetalMul: 1.0, bassWave: "triangle", bassCutoffMul: 0.92, bassDecayMul: 0.88, bassSubMul: 1.12 },
    // Funk: bajo slap brillante y CORTO (cutoff alto, decay bajo).
    funk: { kickPunch: 1.06, kickDecayMul: 0.94, snareCrack: 1.06, hatDecayMul: 0.96, hatMetalMul: 1.0, bassWave: "sawtooth", bassCutoffMul: 1.08, bassDecayMul: 0.74, bassSubMul: 1.04 },
    // Salsa: tumbao cálido, bajo triangular con sostenido, kick suave.
    salsa: { kickPunch: 0.94, kickDecayMul: 1.12, snareCrack: 0.96, hatDecayMul: 1.06, hatMetalMul: 0.86, bassWave: "triangle", bassCutoffMul: 0.80, bassDecayMul: 1.10, bassSubMul: 1.12 },
    // Ambient: sine suave, sin pegada, decays largos.
    ambient: { kickPunch: 0.78, kickDecayMul: 1.22, snareCrack: 0.68, hatDecayMul: 1.16, hatMetalMul: 0.78, bassWave: "sine", bassCutoffMul: 0.76, bassDecayMul: 1.24, bassSubMul: 1.12 },
    celtic: { kickPunch: 0.84, kickDecayMul: 1.18, snareCrack: 0.76, hatDecayMul: 1.14, hatMetalMul: 0.78, bassWave: "triangle", bassCutoffMul: 0.78, bassDecayMul: 1.18, bassSubMul: 1.06 },
    medieval: { kickPunch: 0.55, kickDecayMul: 1.35, snareCrack: 0.42, hatDecayMul: 1.30, hatMetalMul: 0.45, bassWave: "triangle", bassCutoffMul: 0.62, bassDecayMul: 1.60, bassSubMul: 0.88 },
    // Balcánico: tapan/davul — "dum" grave y profundo (kick con cuerpo y cola), "tek" seco
    // de baqueta (hihat metálico corto); bajo de tuba (triangle redondo, sub presente).
    balkan: { kickPunch: 0.9, kickDecayMul: 1.24, snareCrack: 0.82, hatDecayMul: 0.92, hatMetalMul: 0.9, bassWave: "triangle", bassCutoffMul: 0.82, bassDecayMul: 1.12, bassSubMul: 1.14 },
    fusion: { kickPunch: 1.32, kickDecayMul: 0.96, snareCrack: 1.16, hatDecayMul: 0.85, hatMetalMul: 0.95, bassWave: "sawtooth", bassCutoffMul: 0.92, bassDecayMul: 0.9, bassSubMul: 1.3 },   // 2026-09-02: más punch y sub, hats menos metálicos
    balkanbeats: { kickPunch: 1.0, kickDecayMul: 1.08, snareCrack: 0.95, hatDecayMul: 0.9, hatMetalMul: 1.0, bassWave: "triangle", bassCutoffMul: 0.92, bassDecayMul: 0.96, bassSubMul: 1.06 },
    asiandub: { kickPunch: 1.06, kickDecayMul: 0.92, snareCrack: 1.04, hatDecayMul: 0.88, hatMetalMul: 1.1, bassWave: "sawtooth", bassCutoffMul: 1.0, bassDecayMul: 0.82, bassSubMul: 1.05 },
    // jungle: la CAJA manda (el amen es caja+ghost notes), sub sinusoidal LARGO a medio tiempo.
    jungle: { kickPunch: 1.0, kickDecayMul: 0.9, snareCrack: 1.18, hatDecayMul: 0.85, hatMetalMul: 0.95, bassWave: "sine", bassCutoffMul: 0.85, bassDecayMul: 1.05, bassSubMul: 1.1 },
    // raggamuffin: bombo digital seco + sub con cola (la lección del 808 de trap/drill).
    raggamuffin: { kickPunch: 1.05, kickDecayMul: 1.0, snareCrack: 1.1, hatDecayMul: 0.9, hatMetalMul: 1.0, bassWave: "sine", bassCutoffMul: 0.8, bassDecayMul: 1.25, bassSubMul: 1.25 },
    gypsyswing: { kickPunch: 0.92, kickDecayMul: 1.18, snareCrack: 0.88, hatDecayMul: 0.92, hatMetalMul: 0.95, bassWave: "triangle", bassCutoffMul: 0.85, bassDecayMul: 1.1, bassSubMul: 1.12 },
    flamenco: { kickPunch: 0.90, kickDecayMul: 1.0, snareCrack: 0.85, hatDecayMul: 0.85, hatMetalMul: 0.9, bassWave: "triangle", bassCutoffMul: 0.9, bassDecayMul: 1.05, bassSubMul: 1.0 }, // percusión de mano (cajón/palmas), no máquina
    ingravidez: { kickPunch: 0.58, kickDecayMul: 1.36, snareCrack: 0.48, hatDecayMul: 1.28, hatMetalMul: 0.62, bassWave: "sine", bassCutoffMul: 0.58, bassDecayMul: 1.48, bassSubMul: 0.86 },
    sueno: { kickPunch: 0.42, kickDecayMul: 1.5, snareCrack: 0.32, hatDecayMul: 1.36, hatMetalMul: 0.45, bassWave: "sine", bassCutoffMul: 0.5, bassDecayMul: 1.65, bassSubMul: 0.7 },
    // órbita (virtual, vía claveGeneroVirtual en el getter): el club sideral — pegada de
    // techno suavizada, nada del algodón de ingravidez (que era lo que heredaba sin fila).
    orbita: { kickPunch: 1.0, kickDecayMul: 0.98, snareCrack: 0.7, hatDecayMul: 1.05, hatMetalMul: 0.8, bassWave: "sawtooth", bassCutoffMul: 0.9, bassDecayMul: 0.7, bassSubMul: 1.1 },
    // palimpsesto-hard (virtual): la escritura que borra — golpe seco industrial, sin el
    // legato contemplativo del tronco.
    // 2026-09-01 ("más hard"): kick con más pegada y cola más corta, charles más metálico,
    // bajo más seco — el raspado violento, no el susurro del tronco.
    'palimpsesto-hard': { kickPunch: 1.35, kickDecayMul: 0.78, snareCrack: 1.1, hatDecayMul: 0.82, hatMetalMul: 1.15, bassWave: "square", bassCutoffMul: 1.05, bassDecayMul: 0.5, bassSubMul: 1.0 },
    // acustico: caía al perfil 'mixed' (synth de club) para el bajo de respaldo; si algún
    // golpe cae a síntesis debe sonar a madera: triángulo, sin filo, decay largo.
    acustico: { kickPunch: 0.85, kickDecayMul: 1.1, snareCrack: 0.8, hatDecayMul: 0.95, hatMetalMul: 0.7, bassWave: "triangle", bassCutoffMul: 0.8, bassDecayMul: 1.15, bassSubMul: 1.0 },
    mixed: {
      kickPunch: 1,
      kickDecayMul: 1,
      snareCrack: 1,
      hatDecayMul: 1,
      hatMetalMul: 1,
      bassWave: "sawtooth",
      bassCutoffMul: 1,
      bassDecayMul: 1,
      bassSubMul: 1,
    },
  };

  // === INSTRUMENT BANK TUNING ===
  const AUTO_COMPOSER_INSTRUMENT_BANK_TUNING = {
    // Mientras baja el banco, el stab suena con el pluck de siempre y no con el pad de house (2026-10-14).
    "juno-stab": { minVol: 0.9, scMax: 0.2, reverb: 0.08, sampleLength: 1.0, samplePunch: 0.9, sampleHumanize: 0.06, presetFallback: "pluck" },
    // FIX: Mas volumen, menos reverb, mas punch para igualar synths
    "guitar-classical": { minVol: 0.96, scMax: 0.14, reverb: 0.05, sampleLength: 0.85, samplePunch: 0.80, sampleHumanize: 0.10, presetFallback: "guitar-spanish-synth" },
    "guitar-spanish": { minVol: 1.0, scMax: 0.10, reverb: 0.03, sampleLength: 0.90, samplePunch: 0.92, sampleHumanize: 0.10, presetFallback: "guitar-spanish-synth" },
    "bass-electric": { minVol: 0.94, scMax: 0.14, reverb: 0.03, sampleLength: 0.75, samplePunch: 0.85, sampleHumanize: 0.08, presetFallback: "sub" },
    "upright-bass": { minVol: 0.90, scMax: 0.18, reverb: 0.12, sampleLength: 0.78, samplePunch: 0.65, sampleHumanize: 0.12, presetFallback: "sub" },
    trumpet: { minVol: 0.90, scMax: 0.16, reverb: 0.10, sampleLength: 0.70, samplePunch: 0.38, sampleHumanize: 0.12, presetFallback: "lead" },
    violin: { minVol: 0.86, scMax: 0.16, reverb: 0.12, sampleLength: 0.88, samplePunch: 0.42, sampleHumanize: 0.14, presetFallback: "violin" },
    cello: { minVol: 0.90, scMax: 0.18, reverb: 0.10, sampleLength: 0.85, samplePunch: 0.65, sampleHumanize: 0.12, presetFallback: "cello" },
    "strings-ensemble": { minVol: 0.78, scMax: 0.14, reverb: 0.18, sampleLength: 0.92, samplePunch: 0.24, sampleHumanize: 0.14, presetFallback: "violin" },
    "accordion-real": { minVol: 0.84, scMax: 0.18, reverb: 0.12, sampleLength: 0.78, samplePunch: 0.30, sampleHumanize: 0.10, presetFallback: "organ" },
    // Nuevos instrumentos
    rhodes: { minVol: 0.78, scMax: 0.22, reverb: 0.32, sampleLength: 0.72, samplePunch: 0.42, sampleHumanize: 0.12, presetFallback: "pad" },
    wurlitzer: { minVol: 0.8, scMax: 0.24, reverb: 0.26, sampleLength: 0.64, samplePunch: 0.32, sampleHumanize: 0.14, presetFallback: "organ" },
    viola: { minVol: 0.76, scMax: 0.22, reverb: 0.3, sampleLength: 0.8, samplePunch: 0.2, sampleHumanize: 0.16, presetFallback: "violin" },
    flute: { minVol: 0.74, scMax: 0.26, reverb: 0.35, sampleLength: 0.58, samplePunch: 0.22, sampleHumanize: 0.2, presetFallback: "lead" },
    clarinet: { minVol: 0.76, scMax: 0.24, reverb: 0.28, sampleLength: 0.62, samplePunch: 0.26, sampleHumanize: 0.18, presetFallback: "lead" },
    sax: { minVol: 0.80, scMax: 0.20, reverb: 0.24, sampleLength: 0.68, samplePunch: 0.38, sampleHumanize: 0.16, presetFallback: "lead" },
    oboe: { minVol: 0.74, scMax: 0.22, reverb: 0.3, sampleLength: 0.6, samplePunch: 0.24, sampleHumanize: 0.16, presetFallback: "lead" },
    conga: { minVol: 0.84, scMax: 0.18, reverb: 0.14, sampleLength: 0.32, samplePunch: 0.72, sampleHumanize: 0.22, presetFallback: "pluck" },
    bongo: { minVol: 0.82, scMax: 0.16, reverb: 0.12, sampleLength: 0.24, samplePunch: 0.76, sampleHumanize: 0.24, presetFallback: "pluck" },
    djembe: { minVol: 0.86, scMax: 0.2, reverb: 0.16, sampleLength: 0.42, samplePunch: 0.68, sampleHumanize: 0.2, presetFallback: "pluck" },
    tabla: { minVol: 0.8, scMax: 0.18, reverb: 0.18, sampleLength: 0.36, samplePunch: 0.7, sampleHumanize: 0.22, presetFallback: "bell" },
    timpani: { minVol: 0.88, scMax: 0.22, reverb: 0.28, sampleLength: 0.68, samplePunch: 0.58, sampleHumanize: 0.14, presetFallback: "sub" },
    choir: { minVol: 0.72, scMax: 0.2, reverb: 0.42, sampleLength: 0.88, samplePunch: 0.14, sampleHumanize: 0.2, presetFallback: "pad" },
    "guitar-electric": { minVol: 0.90, scMax: 0.18, reverb: 0.04, sampleLength: 0.52, samplePunch: 0.64, sampleHumanize: 0.08, presetFallback: "guitar-electric-synth" }, // recuperado de instrument-tuning.js
    "guitar-electric-clean": { minVol: 0.88, scMax: 0.18, reverb: 0.08, sampleLength: 0.58, samplePunch: 0.58, sampleHumanize: 0.18, presetFallback: "guitar-electric-synth" },
  };

  // === GENRE INSTRUMENT TUNING ===
  const AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING = {
    reggae: { minVol: 0.88, scMax: 0.24, reverbMul: 1.04, strumGateMul: 0.9, strumSpreadMul: 1.06, accentMul: 1.1 },
    ska: { minVol: 0.86, scMax: 0.25, reverbMul: 1.02, strumGateMul: 0.92, strumSpreadMul: 1.04, accentMul: 1.08 },
    rock: { minVol: 0.84, scMax: 0.24, reverbMul: 0.96, strumGateMul: 0.98, strumSpreadMul: 0.94, accentMul: 1.08 },
    punk: { minVol: 0.86, scMax: 0.22, reverbMul: 0.9, strumGateMul: 0.84, strumSpreadMul: 0.9, accentMul: 1.12 },
    metal: { minVol: 0.90, scMax: 0.18, reverbMul: 0.82, strumGateMul: 0.72, strumSpreadMul: 0.80, accentMul: 1.20 },
    hardrock: { minVol: 0.86, scMax: 0.22, reverbMul: 0.92, strumGateMul: 0.96, strumSpreadMul: 0.92, accentMul: 1.12 },
    pop: { minVol: 0.82, scMax: 0.24, reverbMul: 1.05, strumGateMul: 1.02, strumSpreadMul: 0.98, accentMul: 1.04 },
    reggaeton: { minVol: 0.8, scMax: 0.32, reverbMul: 0.92, strumGateMul: 0.9, strumSpreadMul: 0.96, accentMul: 1.05 },
    afrobeats: { minVol: 0.8, scMax: 0.3, reverbMul: 1.02, strumGateMul: 0.94, strumSpreadMul: 1.04, accentMul: 1.07 },
    synthwave: { minVol: 0.78, scMax: 0.28, reverbMul: 1.1, strumGateMul: 1.06, strumSpreadMul: 1.04, accentMul: 1.02 },
    drill: { minVol: 0.82, scMax: 0.24, reverbMul: 0.9, strumGateMul: 0.86, strumSpreadMul: 0.9, accentMul: 1.08 },
    // Nuevos generos
    jazz: { minVol: 0.76, scMax: 0.2, reverbMul: 0.92, strumGateMul: 1.12, strumSpreadMul: 1.08, accentMul: 1.08 }, // reverb 1.18→0.92 (sonaba "fantasmal"/lavado) + accent 0.92→1.08 (acentos que pegan, no "plano")
    soul: { minVol: 0.78, scMax: 0.22, reverbMul: 1.14, strumGateMul: 1.08, strumSpreadMul: 1.04, accentMul: 0.96 },
    funk: { minVol: 0.84, scMax: 0.26, reverbMul: 0.94, strumGateMul: 0.88, strumSpreadMul: 0.92, accentMul: 1.16 },
    latin: { minVol: 0.86, scMax: 0.28, reverbMul: 1.0, strumGateMul: 0.86, strumSpreadMul: 1.08, accentMul: 1.12 },
    salsa: { minVol: 0.88, scMax: 0.3, reverbMul: 0.98, strumGateMul: 0.84, strumSpreadMul: 1.1, accentMul: 1.14 },
    bossanova: { minVol: 0.74, scMax: 0.18, reverbMul: 1.2, strumGateMul: 1.14, strumSpreadMul: 1.06, accentMul: 0.88 },
    classical: { minVol: 0.78, scMax: 0.14, reverbMul: 1.42, strumGateMul: 1.12, strumSpreadMul: 0.98, accentMul: 0.9 },
    orchestral: { minVol: 0.72, scMax: 0.18, reverbMul: 1.32, strumGateMul: 1.16, strumSpreadMul: 1.04, accentMul: 0.86 },
    world: { minVol: 0.84, scMax: 0.26, reverbMul: 1.06, strumGateMul: 0.92, strumSpreadMul: 1.06, accentMul: 1.08 },
    indian: { minVol: 0.8, scMax: 0.24, reverbMul: 1.12, strumGateMul: 0.96, strumSpreadMul: 1.08, accentMul: 1.02 },
    nativeamerican: { minVol: 0.8, scMax: 0.2, reverbMul: 1.18, strumGateMul: 0.96, strumSpreadMul: 1.08, accentMul: 1.0 },
    cinematic: { minVol: 0.74, scMax: 0.2, reverbMul: 1.36, strumGateMul: 1.2, strumSpreadMul: 1.04, accentMul: 0.9 },
    newage: { minVol: 0.72, scMax: 0.18, reverbMul: 1.28, strumGateMul: 1.16, strumSpreadMul: 1.06, accentMul: 0.86 },
    chillout: { minVol: 0.74, scMax: 0.16, reverbMul: 1.18, strumGateMul: 1.1, strumSpreadMul: 1.04, accentMul: 0.88 },   // caras 07-20: entre lofi y newage — cálido, sin lavado
    ingravidez: { minVol: 0.7, scMax: 0.16, reverbMul: 1.55, strumGateMul: 1.35, strumSpreadMul: 1.14, accentMul: 0.68 },
    lofi: { minVol: 0.78, scMax: 0.16, reverbMul: 1.08, strumGateMul: 1.06, strumSpreadMul: 1.04, accentMul: 0.92 },
  };

  // === REAL BAND FEEL ===
  const AUTO_COMPOSER_REAL_BAND_FEEL = {
    rock: {
      swing: 0.09,
      humanize: 0.085, // +natural: timing/velocity menos cuadriculados (antes 0.045 ≈ casi cuantizado)
      instrumentVol: 0.78,
      sample: { humanize: 0.18, length: 0.76, punch: 0.28, roundRobin: 4 },
    },
    // Hermanos del rock (cobertura 07-25): sin entrada caían al feel por defecto.
    hardrock: {
      swing: 0.08,
      humanize: 0.09,
      instrumentVol: 0.80,
      sample: { humanize: 0.18, length: 0.82, punch: 0.34, roundRobin: 4 },
    },
    funkrock: {
      swing: 0.12,              // el 16avo respira hacia delante (el "pocket" funk)
      humanize: 0.10,
      instrumentVol: 0.79,
      sample: { humanize: 0.20, length: 0.52, punch: 0.44, roundRobin: 4 },  // nota CORTA = funk
    },
    grunge: {
      swing: 0.06,
      humanize: 0.135,          // sucio a propósito: el desajuste ES el género
      instrumentVol: 0.80,
      sample: { humanize: 0.24, length: 0.86, punch: 0.24, roundRobin: 4 },
    },
    punk: {
      swing: 0.05,
      humanize: 0.05, // punk sigue tight, pero un punto menos máquina (antes 0.03)
      instrumentVol: 0.82,
      sample: { humanize: 0.14, length: 0.66, punch: 0.4, roundRobin: 4 },
    },
    reggae: {
      swing: 0.17,
      humanize: 0.11, // reggae laid-back: más respiración rítmica (antes 0.065)
      instrumentVol: 0.84,
      sample: { humanize: 0.21, length: 0.72, punch: 0.34, roundRobin: 4 },
    },
    ska: {
      swing: 0.15,
      humanize: 0.10,
      instrumentVol: 0.86,
      sample: { humanize: 0.17, length: 0.68, punch: 0.38, roundRobin: 4 },
    },
    // metal/afrobeats/synthwave + pop/reggaeton/drill: consolidados aquí desde el Object.assign
    // que antes vivía en app.js:5730 (pisaba esta config). Fuente ÚNICA = este literal. [consolidación]
    metal: {
      swing: 0.04,
      humanize: 0.04, // metal sigue tight a propósito (precisión); pelín menos rígido
      instrumentVol: 0.88,
      sample: { humanize: 0.1, length: 0.58, punch: 0.5, roundRobin: 4 },
    },
    afrobeats: {
      swing: 0.2,
      humanize: 0.08,
      instrumentVol: 0.76,
      sample: { humanize: 0.22, length: 0.78, punch: 0.22, roundRobin: 4 },
    },
    synthwave: {
      swing: 0.08,
      humanize: 0.045,
      instrumentVol: 0.74,
      sample: { humanize: 0.16, length: 0.8, punch: 0.2, roundRobin: 3 },
    },
    classical: {
      swing: 0.18,
      humanize: 0.11,
      instrumentVol: 0.88,
      sample: { humanize: 0.12, length: 0.82, punch: 0.22, roundRobin: 4 },
    },
    pop: {
      swing: 0.11,
      humanize: 0.08, // +natural
      instrumentVol: 0.82,
      sample: { humanize: 0.16, length: 0.7, punch: 0.32, roundRobin: 4 },
    },
    reggaeton: {
      swing: 0.18,
      humanize: 0.07,
      instrumentVol: 0.8,
      sample: { humanize: 0.2, length: 0.68, punch: 0.34, roundRobin: 4 },
    },
    drill: {
      swing: 0.13,
      humanize: 0.04,
      instrumentVol: 0.82,
      sample: { humanize: 0.14, length: 0.66, punch: 0.4, roundRobin: 3 },
    },
  };


  // === GENRE INSTRUMENTS ===
  const AUTO_COMPOSER_GENRE_INSTRUMENTS = {
    industrial: ["lead", "supersaw", "bell", "synth", "dark"],
    hardrock: ["guitar", "lead", "organ", "keys"],
    house: ["piano", "neon", "bright", "keys", "smooth", "classic"],
    deephouse: ["piano", "smooth", "warm", "pad", "keys", "rhodes"],
    techhouse: ["acid", "piano", "stab", "synth", "keys", "lead"],
    techno: ["lead", "supersaw", "pluck", "stab", "synth"],
    hardtechno: ["lead", "supersaw", "pluck", "distort", "synth"],
    minimal: ["click", "soft", "clean", "stab", "bell", "synth"],
    acid: ["acid", "303", "squelch", "synth", "bass", "lead"],
    trance: ["saw", "bright", "pad", "pluck", "lead", "super"],
    psytrance: ["acid", "psy", "goa", "lead", "stab", "synth"],
    drumandbass: ["reese", "bass", "neuro", "liquid", "pad", "stab"],
    breakbeat: ["funky", "bass", "stab", "synth", "lead", "pad"],
    trap: ["808", "bell", "dark", "hard", "sub", "brass"],
    hiphop: ["808", "piano", "keys", "bell", "sub", "brass"],
    dubstep: ["wobble", "growl", "reese", "bass", "lfo", "wub"],
    gabber: ["distort", "hard", "kick", "raw", "synth", "lead"],
    lofi: ["mellow", "soft", "warm", "tape", "piano", "keys"],
    ambient: ["pad", "strings", "glass", "ethereal", "soft", "bell"],
    rock: ["guitar", "power", "dist", "bass", "rock", "lead"],
    punk: ["guitar", "power", "dist", "bass", "raw", "punk"],
    reggae: ["guitar", "bass", "organ", "dub", "melodica", "keys"],
    ska: ["guitar", "brass", "horn", "organ", "stab", "punch"],
    dark: ["dark", "drone", "evil", "pad", "doom", "horror"],
    goa: ["acid", "psy", "goa", "bass", "trance", "stab"],
    metal: ["guitar", "dist", "power", "bass", "raw", "aggressive"],
    arabic: ["flute", "oud", "organ", "bell", "strings", "ethnic"],
    hardcore: ["gabber", "distort", "hard", "raw", "aggressive", "synth"],
    mixed: ["neon", "classic", "piano", "smooth", "pad", "bright"]
  };

  // === DRUM PROB ANCHORS ===
  const AUTO_COMPOSER_DRUM_PROB_ANCHORS = {
    hardrock: { kick: 0.95, snare: 0.9, hihat: 0.8, clap: 0.3, bass: 0.92 },
    funkrock: { kick: 0.94, snare: 0.88, hihat: 0.95, clap: 0.35, bass: 0.96 },
    grunge: { kick: 0.93, snare: 0.92, hihat: 0.72, clap: 0.25, bass: 0.9 },
    industrial: { kick: 0.96, snare: 0.84, hihat: 0.88, clap: 0.62, bass: 0.92 },
    house: { kick: 0.96, snare: 0.84, hihat: 0.86, clap: 0.68, bass: 0.9 },
    techno: { kick: 0.97, snare: 0.8, hihat: 0.9, clap: 0.62, bass: 0.92 },
    trance: { kick: 0.95, snare: 0.82, hihat: 0.9, clap: 0.66, bass: 0.88 },
    goa: { kick: 0.96, snare: 0.84, hihat: 0.92, clap: 0.7, bass: 0.9 },
    // DnB: kick mas fuerte para presencia, bass reese potente
    drumandbass: { kick: 1.0, snare: 0.94, hihat: 0.85, clap: 0.7, bass: 0.96 },
    trap: { kick: 0.95, snare: 0.86, hihat: 0.9, clap: 0.6, bass: 0.94 },
    dubstep: { kick: 0.93, snare: 0.88, hihat: 0.86, clap: 0.58, bass: 0.96 },
    lofi: { kick: 0.84, snare: 0.8, hihat: 0.78, clap: 0.52, bass: 0.84 },
    ambient: { kick: 0.70, snare: 0.62, hihat: 0.60, clap: 0.38, bass: 0.82 },
    rock: { kick: 0.95, snare: 0.9, hihat: 0.86, clap: 0.58, bass: 0.92 },
    punk: { kick: 0.97, snare: 0.94, hihat: 0.95, clap: 0.72, bass: 0.94 },
    reggae: { kick: 0.9, snare: 0.86, hihat: 0.82, clap: 0.46, bass: 0.9 },
    ska: { kick: 0.9, snare: 0.9, hihat: 0.86, clap: 0.7, bass: 0.9 },
    dark: { kick: 1.0, snare: 0.82, hihat: 0.84, clap: 0.62, bass: 0.65 },   // kick 0,92 → 1 (12-12): el bombo manda
    pop: { kick: 0.94, snare: 0.9, hihat: 0.86, clap: 0.78, bass: 0.9 },
    reggaeton: { kick: 0.96, snare: 0.88, hihat: 0.92, clap: 0.88, bass: 0.94 },
    afrobeats: { kick: 0.9, snare: 0.84, hihat: 0.9, clap: 0.82, bass: 0.88 },
    metal: { kick: 0.98, snare: 0.94, hihat: 0.94, clap: 0.5, bass: 0.93 },
    synthwave: { kick: 0.92, snare: 0.86, hihat: 0.84, clap: 0.72, bass: 0.88 },
    drill: { kick: 0.96, snare: 0.86, hihat: 0.96, clap: 0.5, bass: 0.94 },
    mixed: { kick: 0.92, snare: 0.86, hihat: 0.86, clap: 0.62, bass: 0.9 },
  };

  // === VOCAL PHONEME MACRO MAP ===
  const AUTO_COMPOSER_VOCAL_PHONEME_MACRO_MAP = {
    default: {
      loop: ["mm", "oo", "ah", "eh"],
      verse: ["mm", "ah", "oo", "eh"],
      build: ["oo", "ah", "eh", "ah"],
      drop: ["ah", "oh", "ah", "eh"],
      chorus: ["ah", "oo", "ah", "oh"],
    },
    "pop-radio": {
      verse: ["oo", "eh", "ah", "oo"],
      chorus: ["ah", "ah", "oh", "eh"],
      drop: ["ah", "oh", "ah", "ah"],
    },
    "cinematic-drop": {
      intro: ["mm", "ng", "oo", "eh"],
      build: ["oo", "oo", "ah", "eh"],
      drop: ["ah", "oh", "ah", "eh"],
    },
    "reggae-dub": {
      verse: ["oo", "mm", "ah", "oo"],
      drop: ["ah", "eh", "oh", "ah"],
      loop: ["mm", "oo", "mm", "ah"],
    },
  };

  // === DRUM PHRASE2 PROFILES ===
  const AUTO_COMPOSER_DRUM_PHRASE2_PROFILES = {
    rock: {
      build: { snare: [0, 1, 0, 1, 1, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 0, 1, 0, 1, 1, 0], kick: [1, 0, 1, 0, 1, 1, 0, 1] },
      drop: { snare: [0, 0, 0, 1, 0, 0, 1, 1], hihat: [0, 1, 1, 1, 0, 1, 1, 1], clap: [0, 0, 0, 1, 0, 0, 1, 0], kick: [1, 0, 0, 1, 1, 0, 0, 1] },
    },
    pop: {
      build: { snare: [0, 0, 1, 0, 0, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 1, 0, 0, 1, 1, 1], kick: [1, 0, 0, 1, 1, 0, 1, 1] },
      drop: { snare: [0, 0, 0, 1, 0, 0, 0, 1], hihat: [0, 1, 1, 1, 0, 1, 1, 1], clap: [0, 0, 0, 1, 0, 0, 0, 1], kick: [1, 0, 0, 1, 1, 0, 0, 1] },
    },
    reggaeton: {
      build: { snare: [0, 1, 0, 1, 1, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 1, 0, 1, 0, 1, 1, 1], kick: [1, 0, 1, 0, 1, 1, 0, 1] },
      drop: { snare: [0, 0, 0, 1, 0, 0, 0, 1], hihat: [1, 0, 1, 1, 1, 0, 1, 1], clap: [0, 0, 0, 1, 0, 0, 0, 1], kick: [1, 0, 1, 0, 1, 0, 1, 0] },
    },
    afrobeats: {
      build: { snare: [0, 1, 0, 1, 1, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 1, 0, 1, 0, 1, 1, 1], kick: [1, 0, 0, 1, 1, 0, 1, 1] },
      drop: { snare: [0, 0, 1, 1, 0, 0, 1, 1], hihat: [0, 1, 1, 1, 0, 1, 1, 1], clap: [0, 0, 1, 1, 0, 0, 1, 1], kick: [1, 0, 0, 1, 1, 0, 0, 1] },
    },
    metal: {
      build: { snare: [1, 0, 1, 0, 1, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 0, 0, 0, 0, 0, 0], kick: [1, 1, 0, 1, 1, 1, 1, 1] },
      drop: { snare: [0, 0, 1, 1, 0, 0, 1, 1], hihat: [1, 0, 1, 1, 1, 0, 1, 1], clap: [0, 0, 0, 0, 0, 0, 0, 0], kick: [1, 1, 0, 1, 1, 1, 0, 1] },
    },
    synthwave: {
      build: { snare: [0, 0, 1, 0, 0, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 1, 0, 0, 1, 1, 1], kick: [1, 0, 0, 1, 1, 0, 1, 1] },
      drop: { snare: [0, 0, 0, 1, 0, 0, 0, 1], hihat: [0, 1, 1, 1, 0, 1, 1, 1], clap: [0, 0, 0, 1, 0, 0, 0, 1], kick: [1, 0, 0, 1, 1, 0, 0, 1] },
    },
    drill: {
      build: { snare: [0, 0, 1, 0, 0, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 0, 0, 0, 0, 0, 0], kick: [1, 0, 1, 0, 1, 1, 0, 1] },
      drop: { snare: [0, 0, 0, 1, 0, 0, 0, 1], hihat: [1, 0, 1, 1, 1, 0, 1, 1], clap: [0, 0, 0, 0, 0, 0, 0, 0], kick: [1, 0, 1, 0, 1, 0, 1, 0] },
    },
  };

  // === INSTRUMENT SEND PROFILES ===
  // Perfiles de reverb/delay por tipo de instrumento para separación dry/wet
  // reverb: 0-1 (cantidad de reverb), delay: 0-1 (cantidad de delay)
  // Instrumentos "dry" (guitarras, percusión melódica) tienen menos efectos
  // Instrumentos "wet" (pads, strings, ambientes) tienen más efectos
  const INSTRUMENT_SEND_PROFILES = {
    // Guitarras y plucked - sonido más directo/dry
    'guitar-electric': { reverb: 0.15, delay: 0.1, category: 'dry' },
    'guitar-spanish': { reverb: 0.2, delay: 0.08, category: 'dry' },
    'guitar-classical': { reverb: 0.25, delay: 0.1, category: 'dry' },
    // Bajos - muy dry, presencia directa
    'bass-electric': { reverb: 0.05, delay: 0, category: 'dry' },
    'upright-bass': { reverb: 0.1, delay: 0, category: 'dry' },
    // Teclados - medio, depende del contexto
    'rhodes': { reverb: 0.35, delay: 0.15, category: 'medium' },
    'fm-piano': { reverb: 0.3, delay: 0.12, category: 'medium' },
    'accordion': { reverb: 0.25, delay: 0.08, category: 'medium' },
    // Strings - más wet para atmósfera
    'violin': { reverb: 0.5, delay: 0.2, category: 'wet' },
    'cello': { reverb: 0.55, delay: 0.18, category: 'wet' },
    // Vientos - reverb natural de sala
    'trumpet': { reverb: 0.4, delay: 0.1, category: 'medium' },
    'flute': { reverb: 0.45, delay: 0.15, category: 'wet' },
    // Percusión melódica - dry con algo de room
    'bongo': { reverb: 0.15, delay: 0.05, category: 'dry' },
    'conga': { reverb: 0.18, delay: 0.05, category: 'dry' },
    'djembe': { reverb: 0.2, delay: 0.08, category: 'dry' },
    'timpani': { reverb: 0.35, delay: 0.1, category: 'medium' },
    // Defaults por categoría
    '_default_dry': { reverb: 0.15, delay: 0.08, category: 'dry' },
    '_default_medium': { reverb: 0.35, delay: 0.15, category: 'medium' },
    '_default_wet': { reverb: 0.5, delay: 0.2, category: 'wet' },
  };

  /**
   * Obtiene el perfil de send para un instrumento
   * @param {string} instrumentId - ID del banco de instrumento
   * @returns {object} Perfil con reverb, delay y category
   */
  function getInstrumentSendProfile(instrumentId) {
    const normalizedId = String(instrumentId || '').toLowerCase();

    // Buscar coincidencia exacta
    if (INSTRUMENT_SEND_PROFILES[normalizedId]) {
      return { ...INSTRUMENT_SEND_PROFILES[normalizedId] };
    }

    // Buscar por prefijo parcial
    for (const [key, profile] of Object.entries(INSTRUMENT_SEND_PROFILES)) {
      if (key.startsWith('_')) continue;
      if (normalizedId.includes(key) || key.includes(normalizedId)) {
        return { ...profile };
      }
    }

    // Determinar categoría por nombre
    const dryKeywords = ['guitar', 'bass', 'pluck', 'bongo', 'conga', 'djembe'];
    const wetKeywords = ['pad', 'string', 'ambient', 'violin', 'cello', 'choir'];

    if (dryKeywords.some(k => normalizedId.includes(k))) {
      return { ...INSTRUMENT_SEND_PROFILES['_default_dry'] };
    }
    if (wetKeywords.some(k => normalizedId.includes(k))) {
      return { ...INSTRUMENT_SEND_PROFILES['_default_wet'] };
    }

    return { ...INSTRUMENT_SEND_PROFILES['_default_medium'] };
  }

  // === IMAGEN ESTÉREO POR ROL (paneo profesional, mono-compatible) ===
  // Reglas, no aleatorio: el low-end y el protagonista van al centro (suma en mono
  // sin cancelación), el resto se abre a izquierda/derecha para dar ANCHURA.
  // Valores moderados (|pan| ≤ 0.42) para que en altavoz de móvil/mono no se pierda
  // nada. Se busca por subcadena del nombre de track para tolerar variantes.
  function getAutoDjStereoPanForTrack(trackId) {
    const trackName = String(trackId || "").toLowerCase();
    // Centro absoluto (low-end y elementos foco): mono-compatibles
    if (/(^|_)(kick|bass|sub|lead|snare|vocal|voc)(_|$)/.test(trackName)) {
      if (trackName.includes("snare")) return -0.04; // caja un pelín a la izq
      return 0;
    }
    const stereoImageByRole = [
      [/clap/, 0.14],
      [/openhat|ohat/, 0.30],
      [/hihat|hat|hh/, 0.27],
      [/ride/, -0.22],
      [/crash|cymbal/, -0.30],
      [/tom/, -0.12],
      [/conga|bongo|djembe|tabla|darbuka|hand/, -0.33], // percusión de mano a la izq
      [/shaker|tamb|perc|clave|cascara|guiro/, 0.35],    // percusión menuda a la der
      [/guitar_rhythm|rhythm/, 0.40],
      [/guitar_lead/, -0.26],
      [/guitar/, 0.30],
      [/rhodes|keys|piano|wurli/, -0.30],
      [/organ/, 0.22],
      [/arp/, 0.34],
      [/pluck/, -0.28],
      [/pad|string|choir/, 0.18],
      [/brass|trumpet|sax|horn|trombone/, -0.14],
    ];
    for (const [pattern, panValue] of stereoImageByRole) {
      if (pattern.test(trackName)) return panValue;
    }
    return 0;
  }

  function applyAutoDjStereoPan(trackId) {
    const stateRef = window.state;
    if (!stateRef) return;
    const panValue = getAutoDjStereoPanForTrack(trackId);

    // 1) Estado lógico del canal
    if (!stateRef.channels) stateRef.channels = {};
    if (!stateRef.channels[trackId]) stateRef.channels[trackId] = {};
    stateRef.channels[trackId].pan = panValue;

    // 2) Slider DOM .pan: el sync de volúmenes por género (applyMixEnhancements) LEE
    //    el pan del DOM y lo reaplica; si no lo fijamos aquí, lo resetea a 0.
    const channelPanel = document.querySelector(`.channel[data-channel="${trackId}"]`);
    const panInput = channelPanel?.querySelector(".pan");
    if (panInput) panInput.value = String(panValue);

    // 3) Nodo de audio vivo (StereoPanner del canal)
    const liveChannels = window.channels;
    const ctx = window.audioCtx;
    const channelNode = liveChannels && liveChannels[trackId];
    if (channelNode?.pan?.pan) {
      if (ctx) channelNode.pan.pan.setTargetAtTime(panValue, ctx.currentTime, 0.02);
      else channelNode.pan.pan.value = panValue;
    }
  }

  /**
   * Aplica el perfil de send a un track
   * @param {string} trackId - ID del track
   * @param {string} instrumentId - ID del instrumento
   */
  function applyInstrumentSendProfile(trackId, instrumentId) {
    const state = window.state;
    if (!state || !state.channelSends) return;

    const profile = getInstrumentSendProfile(instrumentId);

    if (!state.channelSends[trackId]) {
      state.channelSends[trackId] = {
        delay: 0,
        reverb: 0,
        delayPre: false,
        reverbPre: false,
      };
    }

    // Aplicar perfil
    state.channelSends[trackId].reverb = profile.reverb;
    state.channelSends[trackId].delay = profile.delay;

    // CLAVE: actualizar el estado NO bastaba — los nodos de ganancia del send
    // (preReverbSend/postReverbSend) solo se leen al CREAR el canal. Sin empujar el
    // routing en vivo, la profundidad por instrumento (bajo seco, pads/cuerdas al
    // fondo) quedaba dormida en el grafo. applyChannelSendRouting copia el estado a
    // los nodos vivos → la separación dry/wet ahora SÍ se oye.
    if (typeof window.applyChannelSendRouting === "function") {
      window.applyChannelSendRouting(trackId);
    }

    // Imagen estéreo por rol: el nodo de paneo por canal existía pero quedaba
    // SIEMPRE centrado (todo en mono mental). Una mezcla pro reparte el campo:
    // graves/bombo/caja/lead al centro (mono-compatible), hi-hats/percusión/teclados
    // a los lados. Solo en modo AutoDJ; el usuario puede repanear a mano luego.
    applyAutoDjStereoPan(trackId);

    console.log(`[InstrumentSend] Track "${trackId}" → ${instrumentId}: reverb=${profile.reverb}, delay=${profile.delay} (${profile.category})`);
  }

  // Exportar al scope global
  window.AUTO_COMPOSER_GENRE_BANKS = AUTO_COMPOSER_GENRE_BANKS;
  window.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY = AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY;
  window.TRACK_INSTRUMENT_ROLES = TRACK_INSTRUMENT_ROLES;
  window.AUTO_COMPOSER_REAL_BAND_SECTION_ROLES = AUTO_COMPOSER_REAL_BAND_SECTION_ROLES;
  window.AUTO_COMPOSER_GROOVE_TEMPLATES = AUTO_COMPOSER_GROOVE_TEMPLATES;
  window.AUTO_COMPOSER_REAL_DRUM_MICRO = AUTO_COMPOSER_REAL_DRUM_MICRO;
  window.AUTO_COMPOSER_RHYTHM_VOICE_PROFILES = AUTO_COMPOSER_RHYTHM_VOICE_PROFILES;
  window.AUTO_COMPOSER_INSTRUMENT_BANK_TUNING = AUTO_COMPOSER_INSTRUMENT_BANK_TUNING;
  window.AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING = AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING;
  window.AUTO_COMPOSER_REAL_BAND_FEEL = AUTO_COMPOSER_REAL_BAND_FEEL;
  window.AUTO_COMPOSER_GENRE_INSTRUMENTS = AUTO_COMPOSER_GENRE_INSTRUMENTS;
  window.AUTO_COMPOSER_DRUM_PROB_ANCHORS = AUTO_COMPOSER_DRUM_PROB_ANCHORS;
  window.AUTO_COMPOSER_VOCAL_PHONEME_MACRO_MAP = AUTO_COMPOSER_VOCAL_PHONEME_MACRO_MAP;
  window.AUTO_COMPOSER_DRUM_PHRASE2_PROFILES = AUTO_COMPOSER_DRUM_PHRASE2_PROFILES;
  window.INSTRUMENT_SEND_PROFILES = INSTRUMENT_SEND_PROFILES;
  window.getInstrumentSendProfile = getInstrumentSendProfile;
  window.applyInstrumentSendProfile = applyInstrumentSendProfile;
  window.applyAutoDjStereoPan = applyAutoDjStereoPan;
  window.getAutoDjStereoPanForTrack = getAutoDjStereoPanForTrack;
})();
