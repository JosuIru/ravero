/**
 * CATÁLOGO DE RECETAS Y PALETAS — las CARAS de cada género y con qué timbres se tocan.
 * ============================================================================
 * SALE de `reroll-song-variation.js` el 2026-09-21, donde ocupaba el **45 % del archivo**:
 * RECIPE_FAMILIES sola son 1.523 líneas. Es el material del que se sortea una canción —qué
 * caras tiene cada familia de género, qué paleta de solista, qué voces se cruzan— no las
 * reglas que lo sortean, y mezclarlos hacía parecer monolito a un módulo que no lo es.
 *
 * LITERALES PUROS, comprobado con parser: se mueven sin tocar una línea de las reglas, que
 * los recuperan por desestructuración con los mismos nombres.
 *
 * CARGA ANTES que reroll-song-variation.js (manifest; lo vigila check:load-order).
 */
(function() {
  'use strict';

  // Paleta de lead por género para rotar el timbre por canción. Curada para
  // mantener el carácter del género + agudos (ver memoria de agudos). Entradas
  // que son banco real (violin/flute/trumpet/oud/ney...) se cargan como sampler;
  // las que son preset synth (lead/supersaw/pluck...) tocan por el motor synth.
  const GENRE_LEAD_PALETTE = {
    // UN BAJO NO PUEDE SER LA VOZ PRINCIPAL (2026-08-09, oído: "el reese suena muy alto, más
    // que canciones parece el reese haciendo solos" en breakbeat, dnb y dubstep; y en dark
    // "¿no tiene leader? se está saturando"). Estas paletas eligen el timbre del LEAD por
    // canción, y varias tenían dentro presets de BAJO — reese, sub, infernalbass — así que
    // cuando salía esa carta la voz principal era un bajo: registro grave, sub, drive y nada
    // que cantar. Peor aún, `bass_synth` suele ser reese también, así que sonaban DOS reeses
    // y ninguna melodía. Medido en dnb: reese a −13,9 dB (la pista más alta, por encima de la
    // batería a −17,5) y el lead 24 dB por debajo; en dark el lead salía con instrumento
    // `reese` y veredicto ATRONA, +8,5 dB sobre su objetivo.
    //
    // El criterio ya estaba escrito en esta misma tabla, en goa: "sin darkpad/reese (pad/bajo,
    // no lead)". Solo faltaba aplicarlo a los demás. Fuera también los PADS de los géneros de
    // baile: un lead que es un colchón no cuenta nada (es parte de "edm no tiene mucho que
    // decir"). Se quedan en ambient y newage, donde la voz principal ES textura por diseño.
    // Knob LEAD_PALETTE_SIN_BAJOS=false para volver a las paletas de antes.
    // techno SIN "bell" ni "fm" (oído 2026-08-01: "parece un organillo de fiestas" —
    // las campanitas FM son feria, no Berlín). darkpad entra como cara hipnótica oscura.
    // OJO — ESTA FILA ESTÁ INERTE, y conviene saberlo antes de tocarla creyendo que suena:
    // el sorteo de lead solo se aplica a los tracks `lead`/`guitar_lead` (leadRerollTrackRe
    // en genre-track-instrument-map) y techno NO crea ninguno de los dos a propósito — su
    // voz de arriba es un arpegiador, no un solista. Se queda escrita, y no muerta del todo:
    // es la paleta que valdría si el género volviera a tener lead algún día, y ya está
    // curada. El 08-15 salió "supersaw" (timbre de TRANCE, eufórico y brillante) y entró
    // "distorted" (el filo EBM de industrial/dubstep, sin robarle el industrial-stab a
    // hardtechno). Si alguna vez se le crea un lead a techno, esto ya está decidido.
    techno: ["lead", "pluck", "acid", "distorted"],
    // hardtechno: SOLO timbres con FILO/agresivos (EBM ácido). reese/infernalbass eran de
    // BAJO (la rotación no se oía). Se probó añadir acid/fm/pluck por variedad, pero pluck y
    // fm sonaban BLANDOS → "el lead no parece hardtechno" cuando la canción los rodaba.
    // Quitados: la paleta queda con el stab industrial definitorio, el acid 303 y el distorted
    // — los tres SUENAN a hardtechno. Menos variedad de timbre, carácter consistente.
    // Reversible: re-añadir "fm"/"pluck" para más variedad a costa del filo.
    // + "hoover" (09-09): el sonido rave por excelencia (el Mentasm de los 90, vivo hoy en el
    // hard techno). Entra donde fm y pluck fueron expulsados por BLANDOS — hoover no lo es, y ya
    // estaba curado en la paleta industrial, que es el mismo mundo. Un timbre más de filo.
    hardtechno: ["industrial-stab", "acid", "distorted", "electro-arp", "hoover"],
    // FAMILIA DURA (industrial/gabber/hardcore/dark) — como hardtechno: SOLO timbres
    // OSCUROS y AGRESIVOS. Antes llevaban lead/supersaw/fm (brillantes/blandos) que cuando
    // el reroll los rodaba "descafeinaban" el género. Curadas a distorted/industrial-stab
    // (EBM con filo), infernalbass/reese (graves que muerden), acid (303 chirriante) y
    // darkpad (atmósfera tenebrosa). Reversible: re-añadir lead/fm para más variedad.
    industrial: ["distorted", "industrial-stab", "acid", "hoover"],
    house: ["pluck", "rhodes", "lead", "dark-chord"],   // sin organ (09-09: "suena a house de hace 20 años")
    deephouse: ["rhodes", "pluck", "lead", "dark-chord"],   // sin organ (09-09)
    // PURGA DE ORGANILLO (oído 2026-08-01, "en trance pasa igual… en todos los blandos"):
    // "bell" y "fm" fuera de TODAS las paletas de electrónica de baile. Son timbres de
    // campanita FM brillante = feria/organillo cuando cantan la melodía en un drop. Se
    // conservan solo donde la campana ES el género (trap/drill/hiphop) o flota como
    // textura (ambient/newage).
    techhouse: ["lead", "pluck", "rhodes", "acid"],
    minimal: ["pluck", "lead", "rhodes", "acid"],
    acid: ["acid", "lead", "pluck", "distorted"],
    // trance (oído 07-20 "el trance es horrible"): la paleta de LEAD llevaba reese (un
    // BAJO growl) y darkpad/pad (PADS) → si el sorteo por canción los elegía como solista,
    // la MELODÍA la "cantaba" un growl grave o un pad difuso = horrible. El lead de trance
    // es el supersaw eufórico + pluck/lead brillante; los pads/bajos van en SUS roles, no
    // de lead. Solo presets synth melódicos (nada de bancos acústicos, tapaban el supersaw).
    trance: ["supersaw", "lead", "pluck"],
    goa: ["acid", "supersaw", "lead", "pluck"],   // sin darkpad/reese (pad/bajo, no lead)
    // OJO (2026-09-17): la regla la cumplía la PALETA y se la saltaban las CARAS, que clavan su
    // `lead:` y no pasan por aquí — goa/night y psytrance/darkpsy llevaban `reese` desde siempre
    // (medido: el lead de goa tocó 96 compases con timbre de bajo). Ahora `check:padesbajo`
    // también mira el lead clavado de cada cara.
    psytrance: ["supersaw", "acid", "lead", "pluck"],   // sin reese/infernalbass (bajos, no lead)
    // dnb SIN "supersaw" (2026-08-16): es el timbre de TRANCE —eufórico y brillante— y ya
    // salió de techno por lo mismo. En dnb la euforia la pone el break, no un saw ancho
    // cantando arriba. Entra "rhodes", que es el sonido de la cara liquid y el único
    // teclado que el género usa de verdad. Revertir: cambiar "rhodes" por "supersaw".
    drumandbass: ["lead", "rhodes", "pluck", "acid", "distorted"],
    dubstep: ["distorted", "lead", "pluck", "acid"],
    breakbeat: ["rhodes", "lead", "pluck", "acid"],
    // trap LEAD: campana icónica + pluck + lead melódico + piano oscuro. Antes la paleta era
    // reese/sub/infernalbass (timbres de BAJO) que pisaban la campana → el hook sonaba con un
    // patch de sub, no melódico (el 808 grave ya lo pone la pista bass, no el lead).
    trap: ["bell", "pluck", "lead", "fm-piano"],
    // drill LEAD: campana siniestra + pluck + lead. Antes lideraba con fm-piano/reese/sub → el
    // lead de drill sonaba a piano FM genérico o a bajo, no a la campana oscura del género.
    drill: ["bell", "pluck", "lead", "fm-piano"],
    // hiphop caía al pool genérico de IDENTITY (reese/sub/acid = BAJOS, no un lead melódico):
    // boom-bap soul rotando teclados cálidos y campana (muestreo de soul/jazz).
    hiphop: ["rhodes", "bell", "pluck", "organ", "piano-acoustic"],
    reggaeton: ["trumpet", "lead", "trumpet", "pluck", "sax"],      // dembow: trumpet ×2 (2026-08-24, censo: la pista lead nueva salía con preset de fábrica — la trompeta ES la seña, como el hoover de gabber)
    funk: ["rhodes", "organ", "sax", "trumpet", "piano-acoustic"],
    // Band-like de viento/teclado (solista por track guitar_lead): rotan su solista por canción.
    // (salsa/latin se definen más abajo con paleta ampliada — no duplicar aquí.)
    soul: ["sax", "rhodes", "organ", "trumpet", "epiano-cp80"],   // Motown/R&B (+CP80 2026-09-07)
    gospel: ["organ", "piano-acoustic", "sax", "trumpet"],     // el Hammond primero: es la voz del género
    country: ["violin", "guitar-electric-clean", "banjo", "guitar-acoustic-steel"],   // fiddle, Telecaster y banjo se turnan de solistas
    rnb: ["rhodes", "sax", "strings-ensemble", "piano-acoustic", "epiano-cp80"],  // 2026-09-07
    // reggae/ska caían al pool genérico (guitar/rhodes/piano), PERDIENDO su identidad:
    // reggae = el bubble del ÓRGANO Hammond + rhodes (lovers) + vientos (nyabinghi/rockers);
    // ska = la SECCIÓN DE VIENTOS al frente (skatalites) + órgano. Coinciden con el lead: de sus familias.
    reggae: ["organ", "rhodes", "trumpet", "guitar-electric"],
    ska: ["trumpet", "sax", "trombone", "organ"],
    edm: ["supersaw", "lead", "pluck", "acid", "wt-lead", "wt-pluck"],   // wavetable (frente 3): lead digital y pluck moderno
    gabber: ["hoover", "distorted", "industrial-stab", "hoover", "acid", "fm-metal"],   // fm-metal (frente 2): el clang FM   // hoover ×2: EL timbre del género
    hardcore: ["hoover", "distorted", "industrial-stab", "hoover", "acid"],
    dark: ["distorted", "industrial-stab", "acid", "hoover"],   // sin lead brillante ni acústicos; y sin bajos/pads: la voz principal tiene que CANTAR (ver cabecera)
    ambient: ["violin", "transverse-flute", "accordion", "piano-acoustic", "harp", "glass", "kalimba", "pad", "darkpad", "bell", "hang"],  // 2026-09-07: handpan
    // newage caía a la paleta genérica: timbres CURADOS que flotan (arpa/campanas/
    // flauta/piano lejano), sin arcos dramáticos ni synths con filo.
    newage: ["harp", "transverse-flute", "glass", "kalimba", "piano-acoustic", "bell", "pad", "harp", "hang", "ocarina"],  // 2026-09-07
    // Ingravidez: arpa protagonista (+ glass/flauta/kalimba/vibráfono), SIN violín → el reroll
    // por canción nunca pone el lead en un banco que tape el arpa cristalina.
    // SOLO voces que CANTAN (cuerda pulsada/viento/arco): los timbres campanil
    // (glass/kalimba/vibraphone) hacían que las apariciones sonaran a "campanillas
    // todo el rato iguales" — el oído no las reconocía como melodías.
    // travesera ×2 primera ("más travesera o medieval, más grave y lejana");
    // recorder/flute después; el arpa y la gaita como colores alternos
    // MÁS VARIEDAD de timbre (antes 3/7 eran flauta → "solo oigo flautas"). Menos
    // flauta y plucked ancestrales que el usuario pidió de vez en cuando: oud (laúd
    // árabe), ukulele, guitar-spanish (laúd/vihuela). + gaita, arpa, cello épico.
    // SOLO bancos REALES (los no-reales —bagpipe/oud/ukulele— caían a synth genérico
    // indistinto → "siempre suena igual/flauta"). 10 timbres reales DISTINTOS: flauta,
    // piano acústico y eléctrico, arpa, cello, violín, laúd (guitar-classical), guitarra
    // española, acordeón, campanas tubulares. Da la variedad de instrumento por canción
    // que el usuario pidió (piano/violín/laúd/etc.).
    // Ingravidez: SOLO timbres ETÉREOS que CANTAN y que están PRECARGADOS (GENRE_BANKS
    // ingravidez) → el reroll los aplica de verdad sin saltarlos. Antes la paleta tenía
    // piano/fm-piano/violín/guitarra/acordeón: ni encajaban en ingravidez NI estaban
    // cacheados → el anti-glitch los saltaba SIEMPRE y el lead se quedaba clavado en
    // flauta ("solo oigo flautas"). Arpa/cello/kalimba/vibráfono dan la variedad real
    // por canción; la flauta es uno más, no el único. (cello añadido a la precarga.)
    // flute 2× (r248, "las flautas místicas y lejanas del sueño, ¿las has visto?"): en Sueño el filtro
    // BANCOS_NO_SUENO quita kalimba/vibraphone → antes quedaba flute 1/6 (rara). Con 2× queda 1/3 en Sueño
    // (a la par de arpa/cello, NO domina) y en ingravidez normal sigue variado (no vuelve el "solo flautas").
    ingravidez: ["harp", "cello", "harp", "kalimba", "flute", "cello", "vibraphone", "flute"],
    // PALIMPSESTO: voces de ATAQUE DEFINIDO Y COLA LARGA — campana, mazo, cuerda pulsada.
    // La ley del corpus se oye en cómo EMPIEZA y cómo MUERE cada nota; un timbre sostenido
    // (pad/strings de lead) taparía justo eso. fm-piano 2×: es la lengua franca del género.
    palimpsesto: ["fm-piano", "vibraphone", "fm-piano", "harp", "kalimba", "musicbox"],
    chillout: ["violin", "transverse-flute", "rhodes", "piano-acoustic", "harp", "kalimba", "glass", "vibraphone", "hang", "epiano-pianet"],  // 2026-09-07: handpan y Pianet
    lofi: ["piano-acoustic", "rhodes", "guitar-spanish", "vibraphone", "vibraphone", "vibraphone", "epiano-pianet", "epiano-cp80"],  // 2026-09-07: dos eléctricos más
    // Jazz lidera con VIENTOS reales (trompeta/saxo/clarinete/flauta) + piano acústico.
    // Quitados rhodes/órgano/vibráfono: son eléctricos/mallets y sonaban "synth" como
    // solista ("no hay trompetas, suena a sinte"). Así el lead de jazz es un viento real.
    jazz: ["trumpet", "sax", "clarinet", "transverse-flute", "piano-acoustic"],  // flute→travesera real (el jazz-flute es travesera, no recorder)
    // POP (variedad 07-19): no tenía paleta Y estaba congelado por la rama de banda →
    // lead=1. Los mismos bancos que precarga GENRE_BANKS.pop (teclados + color acústico).
    // POP: la tabla base decidió `pluck` como lead tras medir que el fm-piano estira (tres
    // muestras para 24 semitonos, 21 % de las notas a ≥4 st) — y esta paleta lo reponía por
    // canción, junto con acordeón, violín y guitarra española. Oído 2026-08-10 con el
    // quienSono delante: el lead de pop sonando con `accordion-real`. Un acordeón no es el
    // lead del pop. Se queda lo que sí lo es y no estira: pluck y lead sintéticos (synth-pop),
    // rhodes (pop cálido) y piano acústico.
    pop: ["pluck", "lead", "rhodes", "piano-acoustic", "epiano-cp80"],  // 2026-09-07: el CP80 de las baladas de los 80
    // oud (laúd) + ney (flauta) + kamanjah (violín árabe, estrella del takht) +
    // accordion (muy usado en la música egipcia/árabe moderna). El reroll por canción
    // elige uno → unas canciones las lidera el oud, otras el violín o el acordeón.
    // La afinación maqam (microtonos por canal de cents en trigger-one-shot) se aplica
    // sea cual sea el banco, así que kamanjah/accordion también suenan con cuartos de tono.
    // bagpipe ×2: la caña nasal es LA seña buscada para arabic ("encantador de
    // serpientes") y con peso 1/7 casi nunca tocaba ("la gaita no suena").
    // gaita QUITADA de arabic: su banco tiene 12 muestras todas AGUDAS (G4-G5) y el lead
    // de arabic toca en registro medio-grave → pitch-shift extremo hacia abajo = suena a
    // "fuelle grave / acordeón", no a caña (verificado de oído). La caña árabe idiomática
    // es el mizmar/zurna (preset synth), no la gaita escocesa.
    // saz añadido (2026-07-03, Freesound CC0): el bağlama es primo del oud y suena
    // idiomático en el maqam (la afinación por cents se aplica sea cual sea el banco).
    // cuerda-oud (frente 4, 09-09): el laúd por MODELO FÍSICO entra al sorteo junto a los bancos.
    // No los sustituye: alterna por canción, que es como se descubre a oído cuál gana.
    // 2026-09-16: fuera el qanun del LEAD — su banco es 70-90 y el atril del solista de
    // arabic va de 54 a 64 desde que el "oud" lo sirve el saz (CC0). Sigue sonando en su
    // propia pista; lo que se quita es que le toque el turno de solista y suene plegado.
    // Lo mismo con el ney (hoy panflauta, atril propio 71-88): como solista se plegaba.
    arabic: ["oud", "violin", "accordion", "dantranh", "saz", "cuerda-oud"],
    // India: cítara (dantranh≈sitar) + flauta (bansuri) + violín (sarangi) + HARMONIUM
    // (2026-07-03: el instrumento devocional índico por excelencia, ya con banco real).
    // El raga y el microtono los pone GENRE_FIDELITY['indian'] (motor de maqam reutilizado).
    // cuerda-sitar ×2 (frente 4, 09-09): el banco `sitar` son OCHO grabaciones GM estiradas a
    // tres octavas y sin cuerdas simpáticas; el modelo físico las tiene y afina en todo el
    // registro. Doble peso porque es EL timbre del género, y alterna con los bancos reales.
    // SIN SAZ (2026-09-17, check:instrumentos): el saz es turco y además vive en 43-64, una octava
    // por debajo del atril del solista indio (60-79) — se plegaba fuera y no sonaba donde el arreglo
    // lo quería. Mismo criterio con el que ya salió de los acordes de balkanbeats el 09-03.
    indian: ["cuerda-sitar", "cuerda-sitar", "transverse-flute", "violin", "harmonium"],
    nativeamerican: ["transverse-flute", "flute", "ocarina"],  // 2026-09-07: la ocarina es de barro, como las flautas precolombinas
    // SYNTHWAVE (2026-08-28, el usuario: "buena intención pero le falta variedad de
    // melodía y sonido"). Eran TRES voces para siete caras: cada canción cambiaba de
    // tempo y progresión y volvía a entrar la misma. Las cinco nuevas son las que definen
    // el género en los 80 y ya existen en el motor: el FM eléctrico (el DX7 de todas las
    // baladas de la década), las campanas del estribillo, el órgano del terror ochentero, el
    // pluck de arpegio y el darkpad del darksynth. Nada acústico — la nota original de
    // "sin violin/glass/bells acústicos" sigue valiendo: aquí `bell` es el sintético.
    // PALETA RECORTADA (2026-09-09, oído "los sintes se oyen enterrados" + eval:balance en dos
    // corridas): el sorteo puso CAMPANA como lead las dos veces, y una campana —ataque corto,
    // cuerpo fino— sobre un arpegio de 420 notas desaparece; medido, el lead salió a −18 y
    // −24,3 dB con la batería en −17,8 y −18,9. Fuera `bell` y fuera `darkpad` (un PAD no es un
    // solista). Entran los idiomáticos con peso: supersaw ×2 y lead ×2 (el saw brillante del
    // género) y `fm-brass-80s`, que es justo el metal sintético de los 80. Los eléctricos se
    // quedan como COLOR ocasional (1 de 8), que para eso se añadieron el 09-07.
    // Y FUERA `pluck` (segunda pasada, 09-09): el sorteo se lo dio al lead en dos corridas
    // seguidas y un pluck —decaimiento corto, sin sostén— de MELODÍA es el mismo error de
    // categoría que la campana. El pluck es de arpegio y de stab, y ahí sigue declarado.
    // Quedan cinco voces con cuerpo de siete: el solista de synthwave siempre sostiene.
    // Y FUERA `fm-brass-80s` (2026-09-11, oído del usuario: "trompeta sobra en synthwave"): de
    // melodía se oye como una trompeta, no como el metal sintético de fondo que se buscaba.
    synthwave: ["supersaw", "supersaw", "lead", "lead", "epiano-cp80", "organ"],  // 2026-09-07: CP80 (el de cola del pop de los 80), eléctrico de cola
    // LA VIOLA SALE DE LAS PALETAS DE *LEAD* (2026-07-28), no del catálogo: sigue tocando
    // en la orquesta como voz de apoyo. El motivo está medido y ya escrito en
    // sampler-bank-loading.js: su banco tiene una dispersión de afinación de ±20,4 cents y
    // 30 muestras desviadas MÁS DE 25 (la peor, −58, medio semitono), frente a ±10,8 del
    // violín y del cello. En una voz interna eso pasa; llevando la MELODÍA no, porque el
    // oído sigue al solista y ahí un cuarto de tono se oye como "está desafinado".
    // Es exactamente lo que reportó el usuario ("parece que los violines están desafinados
    // otra vez") con una traza de quienSono en la que el `lead` tocaba VIOLA, no violín.
    classical: ["violin", "cello", "transverse-flute", "trumpet", "harp", "piano-acoustic", "xylophone"],
    // orchestral/cinematic caían al pool genérico de IDENTITY (orchestral traía 'accordion'
    // y el violín duplicado, ajeno a la orquesta). Solistas orquestales reales rotando por canción.
    orchestral: ["violin", "cello", "trumpet", "transverse-flute", "harp"],   // viola fuera: ver nota arriba
    // Travesera y trompeta FUERA del solista (2026-09-17): el atril del lead de cine es 42-62 —el
    // registro del chelo, que es su voz— y las dos viven en 58-89; se plegaban arriba y el tema
    // dejaba de ser grave. Siguen en sus pistas propias (brass 55-70, winds 58-72).
    cinematic:  ["cello", "violin", "harp"],
    afrobeats: ["lead", "pluck", "organ", "trumpet", "sax", "accordion"],
    world: ["marimba", "violin", "accordion", "kalimba", "xylophone", "transverse-flute", "erhu", "hang", "ocarina"],  // 2026-09-07
    salsa: ["trumpet", "sax", "transverse-flute", "piano-acoustic", "clarinet", "xylophone"],   // flauta de charanga = travesera, no recorder (como jazz)
    latin: ["trumpet", "sax", "trombone", "piano-acoustic", "marimba", "xylophone"],   // sin "conga": percusión pitcheada NO puede liderar la línea melódica (pisaba el trumpet)
    bossanova: ["guitar-spanish", "transverse-flute", "sax", "piano-acoustic", "vibraphone"],   // sin "ukulele": 5 muestras sin techo de registro → chipmunk como lead
    // CELTIC: el solista ROTA por canción → unas las lidera el fiddle, otras la gaita,
    // el acordeón (trikitixa) o la flauta (txistu aprox.). Todos son bancos REALES y
    // están precargados en GENRE_BANKS.celtic → el reroll los aplica de verdad (no los
    // salta el anti-glitch). violin ×2 = el fiddle es la voz más reconociblemente celta,
    // lidera algo más a menudo. NOTA gaita: su banco es agudo (G4-G5) y el lead celta
    // toca agudo (octaves 4-5) → encaja sin el pitch-shift extremo que la afeaba en
    // arabic; si aun así suena a "fuelle grave", quitar "bagpipe" (ver memoria arabic).
    celtic: ["violin", "accordion", "flute", "harp", "bagpipe", "violin", "ocarina"],  // 2026-09-07: ocarina como color raro (1/7)
    // MEDIEVAL: el laúd (oud) lidera el doble porque es la voz más reconocible del
    // periodo; el resto rota entre salterio, arpa, flauta dulce, chirimía y organetto.
    // 2026-09-16: fuera el "oud" (era ArabTurk sin licencia; hoy ese nombre suena a saz,
    // 43-64, y el atril medieval pide 55-72). El arpa de folk lo cubre entero y es más
    // medieval que un laúd árabe; el salterio entra donde estaba el segundo oud.
    medieval: ["folk-harp", "qanun", "folk-harp", "flute", "bagpipe", "folk-harp", "organ", "ocarina"],  // 2026-09-07
    // BALKAN: el solista rota clarinete/trompeta/violín/acordeón — las voces SOLISTAS
    // (agudo-medio) del brass band y del horo gitano-balcánico. Todos bancos REALES
    // precargados. clarinet ×2 = la voz más característica del virtuosismo (lidera más a
    // menudo). El trombón/tuba (graves) los reserva GENRE_BANKS para el oom-pah, NO de solo.
    // saz añadido a la paleta con DOBLE función: (a) el preload de paleta en escritorio
    // lo deja CACHEADO para cuando la receta 'saz-semai' pinee el lead (sin esto, el
    // anti-glitch saltaría el pin la primera vez); (b) fallback si la receta no pinea.
    balkan: ["clarinet", "trumpet", "violin", "accordion", "transverse-flute", "clarinet"],  // arpa de boca fuera 11-08: de solista tocaba siempre Do# (una sola lengüeta); ahora va en ritmo, arpa-de-boca.js · saz fuera 09-17 (anatolio, y 43-64 contra un atril de 62-86)
    balkanbeats: ["violin", "clarinet", "trumpet", "accordion", "transverse-flute"],  // arpa de boca fuera 11-08 (va en ritmo, arpa-de-boca.js) · trombón fuera 09-17: es la voz GRAVE del metal (40-67) y el atril del solista pide 69-88
    // La paleta más ancha del catálogo A PROPÓSITO (ver la nota en STYLE_POOLS): el
    // invitado de fusión trae un mundo distinto por canción.
    // FUSIÓN: no hay solista de la casa — cada canción trae un invitado distinto, y la
    // mitad electrónica del género también tiene derecho a ser la voz principal
    // (2026-08-28, el usuario: "es fusión, no veo un líder fijo; debería ser aleatorio,
    // también líderes electrónicos"). Antes eran nueve nombres y NI UNO sintético, en un
    // género que es medio electro: el sorteo solo podía elegir entre acústicos y
    // eléctricos, así que la mitad synth nunca se ponía delante.
    // Los cuatro synth son ids de INSTRUMENT_PRESETS/paletas ya en uso en electrónicos:
    // supersaw (el lead ancho), lead (saw+square clásico, el moog funk), acid (303) y
    // pluck (el corto y percutivo, hermano del clavinet).
    // 2026-09-16: fuera el "oud" del turno de solista mientras ese nombre lo sirva el saz
    // (43-68): el atril del lead de fusión es 62-74 y solo compartían siete semitonos, así
    // que sonaba en su última zona, estirado. Vuelve el día que haya un oud con licencia.
    fusion: ["trumpet", "sax", "rhodes", "clavinet", "guitar-electric-clean", "violin",
      "cello", "accordion", "guitar-flamenca", "kalimba",
      "supersaw", "lead", "acid", "pluck"],
    // Paleta al día (2026-08-05): fuera `oud` (árabe, sustituido por sitar en 07-28),
    // `violin` (occidental, ajeno) y `guitar-electric` (sin pista en el blueprint).
    // 2026-10-26: "ney" (que desde el 09-16 es la panflauta, una muestra cada 3 st) y la travesera CON bucle (la del
    // «estira sus notas de forma rara» del 10-22) → la travesera recta, cromática y afinada por muestra. Mismos pesos.
    asiandub: ["sitar", "transverse-flute-recta", "transverse-flute-recta", "sitar", "erhu"],  // 2026-09-07: erhu real CC0
    // Sin strings-ensemble (2026-10-08): jungle ya tiene su pista de cuerdas, y con el solista nuevo (jungle-por-cara.js)
    // sonaban DOS capas de cuerda en vez de una voz. El rhodes es el sonido del jungle atmosférico.
    jungle: ["rhodes", "organ", "lead"],
    raggamuffin: ["organ", "rhodes", "guitar-electric"],
    // 29-09: la guitarra solista, archtop de jazz (acero), no nylon; la pompe ya es acústica de
    // acero y así las dos guitarras suenan a dos instrumentos (ver genre-track-instrument-map).
    gypsyswing: ["violin", "clarinet", "accordion", "trumpet", "guitar-electric-jazz"],
    // Cantautor: el solista rota entre la guitarra que canta, la flauta y el piano —
    // los tres instrumentos que un acustico tiene a mano. Sin sintes ni cuerdas solistas.
    // Sin guitar-classical: era un ALIAS byte a byte de guitar-spanish, así que una de las
    // cuatro opciones de solista sonaba idéntica a otra. Quedan tres timbres REALES. No se
    // pone guitar-flamenca en su lugar: tiene 1 sola capa de velocidad y por eso mismo se
    // sacó en su día del lead de flamenco — como acompañamiento sí entra (ver el mapa).
    acustico: ["guitar-spanish", "transverse-flute", "piano-acoustic"],
    flamenco: ["guitar-spanish"],   // líder real/nylon; el color flamenco lo da fraseo + rasgueo.
  };

  // ──────────────────────────────────────────────────────────────────────────
  // SUB-ESTILOS ("recetas de canción"): el reroll ya rotaba tónica/escala/lead,
  // pero el CARÁCTER (BPM, energía, progresión, feel) quedaba clavado por género
  // → todas las canciones se parecían (el oído agrupa por groove/progresión/
  // energía, no por tonalidad ni timbre del solista). Cada canción elige ahora
  // una RECETA coherente dentro de su género que mueve esas dimensiones A LA VEZ:
  //   bpm: [f0,f1]   → franja DENTRO del rango de tempo del género (fracciones 0-1)
  //   energy/intensity → multiplicadores sobre la curva macro del género
  //   progression    → clave de progresión preferida (se antepone al pool)
  //   ampFamily      → familia de tono de ampli (solo banda; claves de GUITAR_TONE_RANGES)
  //   ghost          → parámetros de la melodía fantasmal (solo ingravidez)
  // Consumidores: run-bar (BPM), get-macro-phase-profile (energía),
  // macro-harmony-plan (progresión), la rama banda de este reroll (amp) y
  // refresh-managed-clip-midi (ghost). Las claves de progression son SOLO las ya
  // usadas por macro-harmony-plan (válidas; la auditoría 2026-06 cazó claves
  // inventadas = inertes).
  // CARÁCTER POR CARA (2026-10-22, censo: 153 de 463 caras sin intención ni emoción tocaban con la actitud del género y
  // una emoción sorteada). Tres tandas cubren todo el catálogo salvo mixed/abierta. `caracterAnadido` dice qué campos se
  // añadieron; con el knob CARAS_CON_CARACTER = false, reroll-song-variation los quita y suena lo de antes.
  // EL VERSO DE HIP-HOP ES BATERÍA, BAJO, EL LOOP Y LA VOZ (2026-11-24, juez: SIN-RESPIRO en boom-bap, jazzy, soul y bounce,
  // valle 66-71 %). El verso sonaba con cinco capas melódicas —el loop de Rhodes, el piano encima, la guitarra del arp y la voz
  // (melody, que hace de rap desde el 10-16)— y el hook solo añadía el pad. En el verso callan el piano, el arp y el pad, y vuelven
  // en el hook. Como plan de la cara es fiel (nadie los rescata); en el hook no se veta nada.
  const PLAN_DEL_VERSO_DE_HIPHOP = {
    intro: { off: ['melody', 'arp', 'instrument'], spotlight: 'chords' },
    groove: { off: ['instrument', 'arp', 'pad'], spotlight: 'chords' },
    build: { off: [], spotlight: 'arp' },
    break: { off: ['melody', 'arp'], spotlight: 'pad' },
    peak: { off: [], spotlight: 'melody' },
    outro: { off: ['melody', 'arp'], spotlight: 'pad' },
  };
  // LA VUELTA MEDIEVAL GUARDA EL ÓRGANO Y LA FLAUTA PARA EL CLÍMAX (2026-12-08; carole, 12-25; cantiga, 12-26, valle 82 %. Juez: SIN-RESPIRO en ars-nova 67 %, estampie
  // 71 %, saltarello, trovador y organum 61 %). Su forma no tiene break: vuelta, clímax, vuelta, clímax… y el arpa da sus
  // acordes igual en todas (13-14 notas por compás), con el órgano y la flauta encima también en las vueltas. En la vuelta la tonada la llevan el
  // solista, el arpa, el chelo y la viola; el órgano y la flauta se suman en el clímax, como un conjunto que dobla la
  // estampida al repetirla. El género no tiene plan propio (section-layer-plans-data lo dejó fuera con buen contraste).
  // Con `arpaLigeraEnLaVuelta` el arpa, además, da en la vuelta solo los acordes del 1 y el 3 (ritmica-desde-patron.js); con
  // `panderoLigeroEnLaVuelta`, las sonajas del pandero de danza callan en la vuelta (percusion-de-seccion-etnica.js).
  const PLAN_DE_LA_VUELTA_MEDIEVAL = {
    intro: { off: [] }, groove: { off: ['keys', 'flute'] }, build: { off: [] }, peak: { off: [] }, outro: { off: [] },
  };
  // LA ESTROFA DE BANDA GUARDA CAPAS PARA EL ESTRIBILLO (2026-12-08, juez: SIN-RESPIRO en ska two-tone, valle 71 %, y rock
  // powerpop, 73 %). Las dos van de estrofa a estribillo sin break ni puente, y la estrofa sonaba con casi todo: en two-tone
  // el piano del skank y los metales; en powerpop la segunda guitarra y los teclados. En la estrofa quedan batería, bajo, la
  // rítmica y el solista; lo demás entra en el estribillo, que es lo que hace una banda para que el estribillo despegue.
  // En powerpop, además, la rítmica toca la estrofa en una cuerda (`estrofaEnUnaCuerda`, ritmica-desde-patron.js).
  // Una fila de la cara SUSTITUYE a la del género (section-layer-plan.js, filaDelPlanDeLaCara) y las que no declara siguen
  // siendo las del género: por eso solo se declara la estrofa, con lo que el género ya callaba en ella y su mismo foco.
  const PLAN_DE_LA_ESTROFA_DEL_SKA = {
    groove: { off: ['keys', 'brass'], spotlight: 'guitar_rhythm' },   // el órgano es el solista de two-tone: el género lo apaga en la estrofa sobre el papel, pero sonaba
  };
  // EL HOOK DE UK DRILL TRAE EL PLUCK Y LA CAMPANA (2026-12-14, juez: SIN-RESPIRO en uk-drill, valle 73 %). Su forma alterna
  // verso y hook sin break, y el pluck entraba con el primer verso y la campana con el primer hook, y ninguno volvía a salir:
  // el hook solo añadía el pad. En el verso quedan batería, el 808 que se desliza y el acorde oscuro (el sitio del rap); la
  // campana y el pluck son el hook. Para que el arreglo por canción no la devolviera al verso, partitura-desde-el-arco.js
  // ya no adelanta el protagonista del pico al groove. Medido: contraste 0,24 → 0,32, valle 73 → 66 % (aún sobre el 60: lo
  // que llena el verso de drill es su batería —charles en ráfagas— y el 808, y eso es su idioma).
  const PLAN_DEL_VERSO_DE_UK_DRILL = {
    groove: { off: ['arp', 'pad', 'melody'], spotlight: 'chords' },
  };
  const PLAN_DE_LA_ESTROFA_DEL_POWERPOP = {
    groove: { off: ['guitar_lead', 'synth_pad', 'instrument', 'keys'], spotlight: 'guitar_rhythm' },
  };
  // DOS CARAS SIN VALLE (2026-12-08, juez: SIN-RESPIRO en dark industrial 61 % y palimpsesto raspadura 60 %; indian danza,
  // 63 %, se deja: lo que separa su vuelta del pico es la tabla, el motor del baile, y eso se decide de oído). Ninguna baja
  // de verdad en el cuerpo: el industrial daba el stab, la campana y los acordes en la vuelta igual que en el pico; en raspadura el solista seguía en el
  // break. En el industrial la vuelta es batería, bajo, el pad y el stab, y los acordes y la campana entran con el build; en el break de raspadura quedan el dron y el sub (lo viejo asoma debajo).
  // Solo se declara la fila que cambia, con lo que el género ya callaba en ella (ver la nota de la estrofa del ska).
  const PLAN_DEL_INDUSTRIAL_OSCURO = {
    // spotlight pad → instrument (12-13): el pad de dark es ahora el zumbido grave inmóvil (acordes-de-dark.js); de protagonista
    // dejaba el groove sin nada por encima del grave (ficha contra techno oscuro: medios −17,9, agudos −32,8). Manda el stab.
    groove: { off: ['lead', 'strings', 'chords'], spotlight: 'instrument' },
  };
  // UNA FRASE CADA VEZ (2026-12-26, juez de caras: ambient íntimo a 7,8 ataques por compás donde su carta pide 4 o menos). Sonaban a la
  // vez el teclado, la voz solista y un arpegio encima de los colchones. Aquí la frase corta pasa de una a otra —la voz en
  // el groove, el teclado al abrir y al cerrar— y solo se juntan en el pico; el arpegio, que corre, no es de esta cara.
  const PLAN_DEL_INTIMO = {
    intro: { off: ['arp', 'instrument'], spotlight: 'keys' },
    groove: { off: ['arp', 'keys'], spotlight: 'instrument' },
    build: { off: ['arp', 'instrument'], spotlight: 'keys' },
    break: { off: ['arp', 'instrument'], spotlight: 'keys' },
    peak: { off: ['arp'], spotlight: 'instrument' },
    outro: { off: ['arp', 'instrument'], spotlight: 'keys' },
  };
  const PLAN_DE_LA_RASPADURA = {
    break: { off: ['lead'] },
  };
  // EL RIDDIM DIGITAL DEL RAGGA (2026-12-22): sin guitarra ni colchón. Filas enteras: la de la cara sustituye a la del género. El
  // groove es bajo, máquina, el teclado y la voz; el segundo teclado entra con el build, y eso es lo que el pico trae de nuevo.
  const PLAN_DEL_RIDDIM_DIGITAL = {
    intro: { off: ['melody', 'lead', 'keys', 'guitar_rhythm', 'pad'], spotlight: 'chords' },
    groove: { off: ['lead', 'keys', 'guitar_rhythm', 'pad'], spotlight: 'melody' },
    build: { off: ['lead', 'guitar_rhythm', 'pad'], spotlight: 'melody' },
    break: { off: ['melody', 'lead', 'keys', 'guitar_rhythm'], spotlight: 'chords' },
    peak: { off: ['guitar_rhythm', 'pad'], spotlight: 'melody' },
    outro: { off: ['melody', 'lead', 'keys', 'guitar_rhythm', 'pad'], spotlight: 'chords' },
  };
  // El de las caras con guitarra (lovers, dub, afro, consciente): la segunda voz —vientos, cuerdas, kalimba— contesta desde el build.
  const PLAN_DEL_RAGGA_CON_GUITARRA = {
    intro: { off: ['melody', 'lead', 'keys'], spotlight: 'chords' },
    groove: { off: ['lead', 'pad', 'keys'], spotlight: 'melody' },
    build: { off: ['lead', 'pad'], spotlight: 'melody' },
    break: { off: ['melody', 'lead', 'keys'], spotlight: 'chords' },
    peak: { off: [], spotlight: 'melody' },
    outro: { off: ['melody', 'lead', 'keys'], spotlight: 'chords' },
  };
  // El de sound system (steppers): la melódica o el golpe digital desde el groove, y el colchón oscuro solo en el break y el pico.
  const PLAN_DEL_RIDDIM_DE_SISTEMA = {
    intro: { off: ['melody', 'lead', 'keys', 'guitar_rhythm', 'pad'], spotlight: 'chords' },
    groove: { off: ['lead', 'guitar_rhythm', 'pad'], spotlight: 'melody' },
    build: { off: ['lead', 'guitar_rhythm', 'pad'], spotlight: 'melody' },
    break: { off: ['melody', 'lead', 'guitar_rhythm'], spotlight: 'chords' },
    peak: { off: ['guitar_rhythm'], spotlight: 'melody' },
    outro: { off: ['melody', 'lead', 'keys', 'guitar_rhythm'], spotlight: 'chords' },
  };
  const RECIPE_FAMILIES = {
    // ROCK / HARDROCK — subestilos con su TONO DE AMPLI (`ampFamily`, el lever tímbrico del rock:
    // pickGuitarToneForGenre rota cab/drive por canción) + tempo/energía. El lead es la guitarra
    // (no rota de timbre, identidad del género); la variedad viene del amp, el tempo y el riff. EL RIFF ES DE LA CANCIÓN (11-03, riffs-de-rock.js): `riffDeBajo: 'riff-*'` en rock, hardrock, grunge, punk y funk rock; sin él, las caras con mano de carta (boogie, shuffle, galope), el órgano y las baladas.
    rockFamily: [
    // PALETA POR CARA (2026-09-15, censo `npm run censo:caras`): las NUEVE caras declaraban
    // exactamente el mismo sonido — guitar-electric al lead y a la rítmica, Hammond en keys —
    // y se distinguían solo por progresión y tempo. Nueve recetas escritas con cariño sonando
    // las nueve igual. Los bancos que faltaban ya estaban en el repo, no hace falta material:
    //   · arena → CP80, que ES el piano eléctrico del rock de estadio de los 80.
    //   · power-balada → piano de cola: una balada se escribe al piano, no al órgano.
    //   · indie y powerpop → guitarra LIMPIA (el jangle), no el crunch de la Marshall.
    //   · blues-rock → caja hueca en el lead, el tono redondo del solo de blues.
    //   · stoner → armonio: fuelle sucio y sostenido bajo el riff, no el Hammond de club.
    // classic-rock, hard-rock y garage se quedan con el DEFAULT: es el sonido validado del
    // género y son justo las tres caras a las que ese sonido les pertenece.

    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      // ACORDES DE FUERA (2026-12-24, encargo del usuario; lo piden sus cartas). classic-rock: I-bVII-IV en mixolidio, donde el bVII es
      // de la casa. hard-rock: bIII, IV y bVII mayores sobre pentatónica menor = dórico. En los dos el V sería menor, así
      // que la frase la cierra el bVII (`dominanteDeLaCadencia`). powerpop se queda en mayor y toma prestados bVII y III
      // (`calidadesDeFuera`: semitonos desde la tónica → calidad, ver BandComposer.calidadDeFuera).
      { name: 'classic-rock', scale: 'mixolydian', dominanteDeLaCadencia: 10, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 10, 5, 0], [0, 0, 10, 5], [0, 5, 10, 5], [0, 5, 0, 10]], chorus: [[0, 10, 5, 5], [5, 10, 0, 0], [9, 5, 10, 0], [0, 9, 10, 5]], bridge: [[5, 5, 10, 10], [9, 10, 5, 10]] }, drumVariant: 'backbeat-rock' /* 11-21, juez de caras: la batería de su carta */, riffDeBajo: 'riff-rock', bassBank: 'bass-finger-kar', intencion: 'visceral', subgenre: 'classic', ampFamily: 'rock',     bpm: [0.40, 0.66], energy: 1.00, intensity: 1.00, progression: 'rock' },
      { name: 'hard-rock', scale: 'dorian', dominanteDeLaCadencia: 10, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 0, 10, 5], [0, 3, 5, 0], [0, 0, 3, 5], [0, 10, 0, 5]], chorus: [[3, 5, 0, 0], [0, 10, 5, 3], [0, 3, 10, 5]], bridge: [[5, 5, 3, 10], [3, 10, 5, 5]] }, bajistaDelRiff: 'corcheas' /* 11-21: su carta, «corcheas pedaleando la raíz» (8 ataques; doblando el riff, 6) */, drumVariant: 'backbeat-rock' /* 11-21, juez de caras: la batería de su carta */, riffDeBajo: 'riff-hardrock', bassBank: 'bass-pick-kar', intencion: 'visceral',    subgenre: 'hard',    ampFamily: 'hardrock', bpm: [0.55, 0.85], energy: 1.12, intensity: 1.10, progression: 'epic' },
      { name: 'arena', drumVariant: 'arena-himno' /* 12-17, juez de caras: la batería de su carta, tres que rotan */, riffDeBajo: 'riff-rock', emocion: 'himno', caracterAnadido: 'emocion', bassBank: 'bass-pick-kar', bancos: { keys: 'epiano-cp80' }, hermanos: { keys: [] }, tecladoTendidoEnElEstribillo: true /* 12-26, juez de caras: CP80 tendido bajo el estribillo (daba 50 % de compases y salía con el armonio de una hermana) */, intencion: 'epica',        subgenre: 'arena',   ampFamily: 'hardrock', bpm: [0.45, 0.72], energy: 1.14, intensity: 1.10, progression: 'epic' },
      { name: 'blues-rock', riffDeBajo: 'riff-hardrock', emocion: 'lamento', caracterAnadido: 'emocion', bassBank: 'bass-finger-kar', bancos: { guitar_lead: 'guitar-electric-jazz' }, intencion: 'intima',   subgenre: 'blues',   ampFamily: 'blues',    bpm: [0.34, 0.60], energy: 0.96, intensity: 0.96, progression: 'minor' },
      { name: 'garage', tempoPropio: { min: 120, max: 170 } /* 11-14, juez de caras: su carta */, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 5, 7, 5], [0, 0, 5, 7], [0, 5, 0, 7]], chorus: [[0, 5, 7, 7], [5, 0, 7, 0], [0, 7, 5, 7]], bridge: [[5, 5, 7, 7], [5, 0, 7, 7]] } /* 12-05, juez de caras: su carta, tres acordes mayores I-IV-V; con la tabla del género sonaban seis raíces. Queda sitio para el acorde de sorpresa de la canción */, riffDeBajo: 'riff-punk', bassBank: 'bass-pick-kar', bancos: { guitar_lead: 'guitar-electric', synth_pad: 'organ', keys: 'organ' }, hermanos: { keys: [] } /* 12-18, carta: el órgano combo ES el garage; TimbresHermanos lo cambiaba por piano en 2 de 2 canciones */, intencion: 'visceral',       subgenre: 'garage',  ampFamily: 'rock',     bpm: [0.55, 0.85], energy: 1.10, intensity: 1.06, progression: 'rock' },
      { name: 'indie', emocion: 'nostalgia', caracterAnadido: 'emocion', bassBank: 'bass-pick-kar', bancos: { guitar_lead: 'guitar-electric-clean', guitar_rhythm: 'guitar-acoustic-steel' }, intencion: 'neutra',        subgenre: 'indie',   drumVariant: 'indie-motorik', ampFamily: 'rock',     bpm: [0.40, 0.68], energy: 0.94, intensity: 0.92, progression: 'pop' },
      { name: 'stoner', drumVariant: 'stoner-groove' /* 11-21: la batería de su carta (audit:bateria + arnés) */, riffDeBajo: 'riff-grunge', bassBank: 'bass-pick-kar', bancos: { keys: 'harmonium' }, intencion: 'hipnotica',       subgenre: 'stoner',  ampFamily: 'grunge',   bpm: [0.20, 0.46], energy: 0.98, intensity: 1.08, progression: 'dark' },
      // POWER-BALADA (2026-08-03): declaraba `intima` y la MISMA energía que `balada`
      // (0,78), así que dos palabras que existen para diferenciarse no diferenciaban
      // nada — el caso que destapó la auditoría de la paleta. Una power ballad es una
      // balada que CRECE hasta el estribillo de estadio: sigue empezando baja (bpm y
      // energía se quedan como están) pero la dirección es épica — arco ancho, el
      // protagonista manda y el final se toma su tiempo.
      { name: 'power-balada', hermanos: { keys: [] } /* 12-18, lista de riesgo: la balada es de piano; salía órgano en 27/40 */, drumVariant: 'balada-de-estadio' /* 11-21: la batería de su carta (audit:bateria + arnés) */, emocion: 'nostalgia', caracterAnadido: 'emocion', bassBank: 'bass-finger-kar', bancos: { keys: 'piano-acoustic' }, intencion: 'epica', subgenre: 'ballad',  ampFamily: 'blues',    bpm: [0.20, 0.70], tempoPropio: { min: 60, max: 85 }, energy: 0.78, intensity: 0.82, progression: 'minor' },
      // POWERPOP (mayor, rápido, brillante): el rock alegre no existía — el pool
      // de escalas ni tenía 'major' y ninguna receta lo fijaba.
      // powerpop: el jangle de la rítmica es la Gretsch, así que la solista va con la Höfner (10-06: desde que la solista
      // de rock es la Gretsch, las dos coincidían — TIMBRE-DUPLICADO en el censo). El doble del riff (instrument)
      // sigue a la rítmica, como en todas las bandas.
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 114 BPM y su carta pide 120-160: el power pop va a 120-160; el rango del rock lo dejaba en 114. La franja bpm se lee dentro de ese rango.
      { name: 'powerpop', calidadesDeFuera: { 10: 'dom7', 4: 'dom7' }, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 10, 5, 0], [0, 4, 9, 5], [0, 7, 10, 5], [0, 5, 10, 7]], chorus: [[0, 7, 9, 5], [0, 4, 9, 5, 0, 10, 5, 7], [5, 7, 0, 10]], bridge: [[9, 4, 5, 7], [10, 5, 0, 7]] }, planDeCapas: PLAN_DE_LA_ESTROFA_DEL_POWERPOP, estrofaEnUnaCuerda: true, bassBank: 'bass-pick-kar', bancos: { guitar_rhythm: 'guitar-electric-clean', instrument: 'guitar-electric-clean', guitar_lead: 'guitar-electric' }, intencion: 'epica', emocion: 'himno', subgenre: 'powerpop', drumVariant: 'powerpop', ampFamily: 'rock', tempoPropio: { min: 120, max: 160 }, bpm: [0.60, 0.90], energy: 1.12, intensity: 1.05, progression: 'pop', scale: 'major' },
    ],
    // HARDROCK CON CARAS PROPIAS (2026-10-29, carta de idioma de rock: «hardrock = rock», las nueve caras
    // de rockFamily idénticas salvo el tempo; indie, powerpop y la power-balada no son hard rock). Mismo
    // arreglo que hardcore≈gabber: familia propia, rock conserva las suyas. Aquí el hard rock de 110-140:
    // el RIFF de blues-rock con huecos (hard rock de estadio: I-bVII-IV en mixolidio), el shuffle duro de boogie, el
    // Hammond saturado de los setenta (rock setentero), el medio tiempo que aplasta (heavy primitivo), el galope que
    // empuja sin subir el tempo (NWOBHM) y el himno de estadio de los 80 en mayor. Lo que las separa no es
    // el tempo: es el ESQUELETO de batería (`drumVariant` → BAND_DRUM_VARIANTS.hardrock), la mano de la
    // rítmica (MANO_POR_CARA), el bajo por subestilo (generarCompasRock) y la progresión. El kit es el
    // del género (Unruly de rock, más pesado que el de rock por afinación y pegada). Bancos: solo los
    // que la precarga de hardrock calienta (guitarras, bass-electric, organ, piano, CP80, y el `bassBank` de cada cara desde el 10-30:
    // las 18 canciones de la auditoría iban con el mismo bajo) — púa en el riff de estadio y el galope, dedos en el shuffle y en el heavy primitivo.
    hardrockFamily: [
      { name: 'riff-boogie', timbresFijos: true, bassBank: 'bass-pick-kar', drumVariant: 'recto', intencion: 'visceral', emocion: 'osadia', caracterAnadido: 'emocion', subgenre: 'hard', ampFamily: 'hardrock', scale: 'mixolydian', bancos: { keys: 'piano-acoustic' }, bpm: [0.40, 0.80], energy: 1.12, intensity: 1.10, progresionesDeBanda: { verse: [[0, 10, 5, 0], [0, 5, 10, 5], [0, 10, 0, 5]], chorus: [[5, 0, 10, 0], [0, 10, 5, 5]], bridge: [[5, 5, 0, 0], [10, 5, 0, 0]] } },                                         // 122-134: I-bVII-IV-I, riff con huecos (hard rock de estadio); piano de boogie, no el Hammond del mapa: era GEMELA de hammond-setentas, timbre 0,00; fijo, prestado volvía GEMELA a himno-estadio (2026-10-30)
      { name: 'shuffle-duro', timbresFijos: true, bassBank: 'bass-finger-kar', swing: 0.5, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'emocion', subgenre: 'blues', ampFamily: 'rock', drumVariant: 'shuffle', scale: 'major', bancos: { keys: 'piano-acoustic' }, bpm: [0.20, 0.53], energy: 1.04, intensity: 1.02, progresionesDeBanda: { verse: [[0, 0, 5, 0, 7, 5, 0, 7], [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7]], chorus: [[5, 5, 0, 0, 7, 5, 0, 7]], bridge: [[5, 7, 5, 0]] } },   // 116-126: boogie de ocho compases con el piano de taberna
      { name: 'hammond-setentas', timbresFijos: true, drumVariant: 'recto', intencion: 'visceral', emocion: 'furia', caracterAnadido: 'emocion', subgenre: 'classic', ampFamily: 'rock', scale: 'minor', bancos: { keys: 'organ', synth_pad: 'organ' }, bpm: [0.33, 0.73], energy: 1.08, intensity: 1.06, progresionesDeBanda: { verse: [[0, 10, 8, 10], [0, 3, 10, 5]], chorus: [[8, 10, 0, 0], [3, 10, 0, 0], [0, 8, 10, 0]], bridge: [[5, 8, 10, 10], [8, 3, 10, 10]] } },     // 120-132: riff unísono con el Hammond saturado
      { name: 'medio-tiempo-pesado', riffDeBajo: 'riff-grunge', bassBank: 'bass-finger-kar', intencion: 'hipnotica', emocion: 'agresividad', caracterAnadido: 'emocion', subgenre: 'stoner', ampFamily: 'grunge', drumVariant: 'medio-tiempo', scale: 'minor', bancos: { guitar_lead: 'guitar-electric' }, bpm: [0.00, 0.27], energy: 1.00, intensity: 1.10, progresionesDeBanda: { verse: [[0, 8, 10, 0], [0, 0, 8, 10], [0, 3, 0, 10]], chorus: [[8, 10, 0, 0], [0, 8, 3, 10]], bridge: [[5, 5, 8, 10]] } }, // 110-118: caja en el 3, bajo sostenido
      // EL GALOPE VA A MÁS DE 150 (2026-10-29, carta de idioma): «The Trooper» ~160, «Run to the Hills» ~172. Con el techo de
      // hardrock (140) la cara se quedaba en 132-140 y el galope sonaba a trote. tempoPropio 140-168 → 160-168 con su franja.
      { name: 'galope-heavy', bassBank: 'bass-pick-kar', intencion: 'epica', emocion: 'furia', caracterAnadido: 'emocion', subgenre: 'hard', ampFamily: 'hardrock', drumVariant: 'galope', scale: 'minor', bpm: [0.73, 1.00], tempoPropio: { min: 140, max: 168 }, energy: 1.18, intensity: 1.14, progresionesDeBanda: { verse: [[0, 8, 3, 10], [0, 10, 8, 10]], chorus: [[8, 10, 0, 0], [0, 8, 10, 7]], bridge: [[5, 10, 3, 8], [8, 10, 7, 7]] } },   // 132-140: ta-ka-ta del bombo bajo el backbeat
      { name: 'himno-estadio', riffDeBajo: 'riff-rock', bajistaDelRiff: 'corcheas' /* 11-21: su carta, «bajo en corcheas» */, drumVariant: 'recto', intencion: 'epica', emocion: 'alegria', caracterAnadido: 'emocion', subgenre: 'arena', ampFamily: 'hardrock', scale: 'major', bancos: { keys: 'epiano-cp80', synth_pad: 'organ' }, bpm: [0.47, 0.80], energy: 1.14, intensity: 1.08, progresionesDeBanda: { verse: [[0, 7, 9, 5], [0, 5, 9, 7]], chorus: [[5, 7, 0, 9], [0, 7, 9, 4, 5, 0, 5, 7]], bridge: [[9, 5, 0, 7], [2, 5, 7, 7]] } },   // 124-134: el estribillo mayor de los 80
    ],
    // PARTIDA EN DOS (auditoría 07-06: 4 recetas para 6 géneros era el mayor
    // cuello de variedad estructural — techno/acid/minimal/techhouse/hardtechno/
    // industrial sonaban iguales por estructura). Acid ya tiene acidFamily;
    // minimal/techhouse se van a techhouseFamily; y techno/hardtechno/industrial
    // se quedan aquí con 2 recetas más (warehouse crudo y techno melódico).
    technoFamily: [
      // CARÁCTER POR CARA (2026-09-17, sonda de las siete: todas sonaban igual —el sorteo ponía fm-golpe en todas y
      // mandaba antes que la tabla por cara—). `bancos` va por delante de todo: push y peaktime con el stab
      // industrial (la furia), warehouse con percusión metálica FM en vez de silencio. Y el resto (mismo día): hipnótico
      // metal wavetable girando con eco, deep-dub el acorde FM de piano eléctrico que se va en ecos, melódica
      // marimba FM (melodía sin arpa ni acordeón) y búnker una sola sierra que se abre, negra y seca.
      // Ninguno bate: FM o wavetable de una voz.
      // ── FUERA LA CAMPANA DE TODAS LAS CARAS (2026-09-21) ─────────────────────────────────
      // Oído: "el wt metal suena a iglesia… ¿no tenemos sonidos más electrónicos, synthwave, acid,
      // hard electro? Es que al final TODAS las canciones llevan ese timbre". La campana no estaba
      // solo en el pool: `wt-metal` estaba PINNEADO aquí (el banco de una cara manda sobre el pool)
      // en hipnótico (instrument), deep-dub (chords) y búnker (pad + synth_stab), y el
      // `industrial-stab` con el que se tiró en peaktime/industrial-push tampoco vale ("suena sucio,
      // se hacen dueños del sonido y recuerdan acordeón"). Cada cara estrena ahora un timbre
      // ELECTRÓNICO distinto del banco nuevo (wt-stab-synthwave / wt-stab-digital / hard-electro-stab
      // / acid-stab / wt-pluck): siete caras, cinco timbres de acorde, ninguno campana, ninguno batiendo.
      { name: 'hipnotico', intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', subgenre: 'tk-hipnotico', tempoPropio: { min: 128, max: 136 }, bancos: { instrument: 'fm-golpe-oscuro', chords: 'wt-stab-synthwave' }, bpm: [0.20, 0.50], energy: 0.88, intensity: 0.90, progression: 'technoMinimal', pedal: { pasos: [0, 8], dur: 3, quinta: false }, planDeCapas: { intro: { off: ['instrument', 'pad', 'chords'] }, groove: { off: ['pad', 'chords'], spotlight: 'instrument' }, build: { off: ['pad'] }, peak: { off: [], spotlight: 'instrument' }, outro: { off: ['instrument', 'pad', 'chords'] } } },
      // peaktime y deep-dub al PEDAL (2026-08-15). La receta manda sobre el pool de
      // macro-harmony-plan, así que sin tocarlas el technoDark habría seguido entrando por
      // aquí en la cara más visceral del género — justo donde menos pinta un napolitano.
      // deep-dub sale de 'modal' (i-VII-i-VII, cambio cada compás) por el mismo motivo: el
      // dub techno berlinés de los 90 es UN acorde con el filtro y el eco haciendo el resto.
      { name: 'peaktime', variantesDeBateria: ['variantB', 'rolling', 'cajaFantasma', 'variantA'] /* 12-17, «base que no cambia»: sin lista, el esqueleto salía del NOMBRE de la cara (el mismo ocho canciones seguidas) */, emocion: 'euforia', caracterAnadido: 'emocion', intencion: 'visceral', subgenre: 'tk-peaktime', tempoPropio: { min: 132, max: 142 }, bancos: { chords: 'hard-electro-stab' }, bpm: [0.60, 1.00], energy: 1.15, intensity: 1.15, progression: 'technoPedal', pedal: { pasos: [0, 4, 8, 12], dur: 1.5, quinta: true }, planDeCapas: { intro: { off: ['instrument', 'pad'], spotlight: 'chords' }, groove: { off: ['instrument', 'pad'], spotlight: 'chords' }, build: { off: ['pad'], spotlight: 'chords' }, peak: { off: [], spotlight: 'instrument' }, outro: { off: ['instrument'], spotlight: 'chords' } } },
      // 2026-09-17: las caras de techno NO pueden traer presets que BATAN (varias voces
      // desafinadas): eso es un acordeón por construcción, se llame como se llame. bunker
      // traía voz-ah (3 sierras, detune 9, vibrato 5,4 Hz) y las dos el wt-pad-oscuro
      // (3 sierras, detune 8). Ver la nota larga en accomp-reroll.js.
      // EL PAD VUELVE AL COLCHÓN (2026-09-21): aquella purga dejó a techno SIN ningún pad limpio en
      // el catálogo, y el slot de `pad` acabó ocupado por un BAJO (wt-growl) — medido en deep-dub:
      // tres fuentes apiladas en 20-150 Hz (kick + pad + cama) y el medio en −14 dB = "feria".
      // wt-pad-oscuro ya cumple la regla (1 voz, detune 0) y ES el pad de techno: entra aquí y en el mapa.
      // A SU TEMPO (10-29, cartas de idioma): el rango de techno (130-150) dejaba melodica en 137 y deep-dub en 132. El
      // melodic techno de festival actual vive en 120-126 y el dub techno berlinés en 118-128: a 135
      // la marimba y el eco largo corren como peaktime. El 10-30, hipnotico, peaktime y warehouse, que se pasaban 2-6 BPM de su carta, también.
      { name: 'deep-dub', variantesDeBateria: ['offbeatBerlin', 'variantA', 'tribalSinCaja'] /* 12-17, «base que no cambia»: sin lista, el esqueleto salía del NOMBRE de la cara (el mismo ocho canciones seguidas) */, intencion: 'intima', emocion: 'misterio', caracterAnadido: 'intencion,emocion',  subgenre: 'tk-deepdub', bancos: { instrument: 'fm-epiano', chords: 'wt-stab-digital', pad: 'wt-pad-oscuro' }, hermanos: { chords: [] }, tempoPropio: { min: 118, max: 128 }, bpm: [0.30, 0.80], energy: 0.75, intensity: 0.80, progression: 'technoPedal', esVamp: true /* 12-26, juez de caras: su carta, un acorde 16+ compases. Ya declaraba el pedal y no lo leía nadie */, pedal: { pasos: [0], dur: 8, quinta: false }, planDeCapas: { intro: { off: ['instrument'], spotlight: 'chords' }, groove: { off: ['instrument'], spotlight: 'chords' }, build: { off: ['instrument'], spotlight: 'pad' }, peak: { off: [], spotlight: 'instrument' }, outro: { off: ['instrument'], spotlight: 'pad' } } },
      { name: 'industrial-push', ultimaVuelta: ['hemiolia', 'desplazada'], pistasDeLaUltimaVuelta: ['pad'] /* 12-25, juez: el pad que bombea repetía el pulso del primer pico 40 compases */, intencion: 'visceral', emocion: 'furia', caracterAnadido: 'intencion,emocion', subgenre: 'tk-push', variantesDeBateria: ['variantA', 'variantB', 'cajaFantasma'], bancos: { instrument: 'industrial-stab', chords: 'acid-stab' }, bpm: [0.50, 0.85], energy: 1.08, intensity: 1.10, progression: 'industrial', pedal: { pasos: [0, 3, 8, 11], dur: 1.2, quinta: true }, planDeCapas: { intro: { off: ['pad', 'chords'], spotlight: 'instrument' }, groove: { off: ['pad'], spotlight: 'instrument' }, build: { off: ['pad'], spotlight: 'instrument' }, peak: { off: ['pad'], spotlight: 'instrument' }, outro: { off: ['pad', 'chords'], spotlight: 'instrument' } } },
      { name: 'warehouse', variantesDeBateria: ['variantA', 'rolling', 'offbeatBerlin', 'variantB'] /* 12-17, «base que no cambia»: sin lista, el esqueleto salía del NOMBRE de la cara (el mismo ocho canciones seguidas) */, intencion: 'visceral', emocion: 'danza', caracterAnadido: 'intencion,emocion', subgenre: 'tk-warehouse', linea303: true, acid: { slide: 0.38, oct: 0.24, dens: 0.8 }, tempoPropio: { min: 132, max: 140 }, bancos: { instrument: 'acid' }, bpm: [0.40, 0.75], energy: 1.05, intensity: 1.05, progression: 'technoMinimal', pedal: { pasos: [0, 6, 8, 14], dur: 2, quinta: false }, planDeCapas: { intro: { off: ['instrument', 'pad', 'chords'] }, groove: { off: ['pad', 'chords'], spotlight: 'instrument' }, build: { off: ['pad'], spotlight: 'instrument' }, peak: { off: ['pad'], spotlight: 'instrument' }, outro: { off: ['instrument', 'pad', 'chords'] } } }, // ACID TECHNO (12-11, «más protagonismo de la 303… ok a tus propuestas»): el groove seco de nave con la 303 sola arriba desde el groove (antes iba vacía hasta el pico, con percusión metálica)
      { name: 'melodica', ultimaVuelta: ['hemiolia', 'desplazada'], pistasDeLaUltimaVuelta: ['pad'] /* 12-25, como industrial-push */, emocion: 'asombro', caracterAnadido: 'emocion', intencion: 'epica', subgenre: 'tk-melodica', variantesDeBateria: ['variantA', 'offbeatBerlin', 'tribalSinCaja', 'cajaFantasma'], bancos: { instrument: 'fm-marimba', chords: 'wt-pluck' }, tempoPropio: { min: 120, max: 126 }, bpm: [0.20, 0.80], energy: 0.94, intensity: 0.94, progression: 'epic', progresionPropia: true /* 12-19, juez de caras: su carta es «menor con progresión de 4 acordes lenta (i-VI-III-VII)», y sonaban 3 raíces de la partitura de techno; modal era un vamp */, pedal: { pasos: [0, 4, 8, 12], dur: 3, quinta: true }, planDeCapas: { intro: { off: ['instrument', 'chords'], spotlight: 'pad' }, groove: { off: [], spotlight: 'instrument' }, build: { off: [], spotlight: 'instrument' }, peak: { off: [], spotlight: 'instrument' }, outro: { off: ['chords'], spotlight: 'pad' } } },         // techno melódico: la emoción sobre el pulso · pad del sorteo, no el oscuro fijo (09-25, mesa)
      // BÚNKER (2026-09-14, censo de caras oscuras): de las seis caras, peaktime e
      // industrial-push eran las únicas con filo; hipnótico, deep-dub, warehouse y melódica
      // van de neutras a luminosas. Falta la que para mucha gente ES el techno: el de sala
      // negra a las cuatro de la mañana (el techno de club berlinés) — hipnótico como el
      // hipnótico, pero en menor y sin una sola nota amable. No es hardtechno, que tiene
      // familia propia: aquí no hay distorsión ni velocidad, hay negrura y un pedal que no
      // resuelve nunca.
      // EL TIMBRE, que es lo que se nota (medido el mismo día): una cara que solo cambia
      // escala, progresión y tempo apenas mueve el sonido — seis palos de flamenco con la misma
      // instrumentación se parecían 0,954 contra un 0,381 de la música real. Por eso esta cara
      // trae bancos y solista PROPIOS, oscuros, y no solo notas distintas.
      // BUNKER DEJA DE SER LA CARA TRISTE (2026-09-21, oído: "las melodías eran melodías, y
      // además melancólicas y pobres" — se le pide "agresivo, violento, duro, serio, que haría
      // dar saltos a un DJ de techno de Detroit"). bunker es la cara de SALA NEGRA: 'visceral', subgénero
      // 'tk-bunker' ("negro y seco, con grano"), registro el más grave del bloque. Y era la
      // ÚNICA de las siete caras de techno que declara `scale` propia — 'minor' — con lo que
      // era también la única a la que NO llegaba el frigio que el género puso al frente del
      // pool esa misma mañana: la cara manda sobre el género (syncAutoComposerGenreScale), así
      // que las otras seis se volvieron frigias y bunker se quedó en menor natural, la escala
      // del SUSPIRO (b6 y b3 con reposo en la tríada). Confirmado en el panel del usuario con
      // la cara viva: `escala minor · grados vivos 0,2,3,5,7,8,10` — hay 2, no hay b2. Eso
      // dejaba INERTE aquí todo el trabajo melódico del día, porque el color del proceso sólo
      // mete la b2 si la escala viva la tiene (proceso-de-techno.js).
      // La emoción iba en la misma dirección: 'melancolia' declarada en la cara más dura del
      // género. 'agresividad' es la que ya llevan las caras duras de la familia.
      // Revertir: scale 'minor', emocion 'melancolia'.
      // 12-16 (usuario: «la base búnker no cambia nunca»): sin `variantesDeBateria` le tocaba siempre el mismo esqueleto;
      // ahora cada canción saca uno de cinco, y kit, charles y bajo de su base del sótano (techno-por-cara.js).
      { name: 'bunker', ultimaVuelta: ['desplazada', 'hemiolia'], pistasDeLaUltimaVuelta: ['chords'] /* 12-26, juez: con el pedal de su carta el golpe de acorde repetía sus últimos 55 compases */, intencion: 'visceral', emocion: 'agresividad', subgenre: 'tk-bunker', scale: 'phrygian', variantesDeBateria: ['variantA', 'rolling', 'tribalSinCaja', 'cajaFantasma', 'offbeatBerlin'], bancos: { instrument: 'wt-growl', synth_stab: 'wt-stab-synthwave', pad: 'wt-pad-oscuro', chords: 'fm-golpe-oscuro', arp: 'acid' }, lead: 'wt-growl', bassBank: 'sub', bpm: [0.38, 0.62], energy: 1.10, intensity: 1.12, progression: 'technoPedal', esVamp: true /* 12-26, juez de caras: carta «una nota pedal, sin acordes», 1 raíz por 16; el pedal oscuro del género respiraba con un acorde por frase */, pedal: { pasos: [0, 8], dur: 2, quinta: false }, planDeCapas: { intro: { off: ['instrument', 'pad', 'chords'] }, groove: { off: ['pad'], spotlight: 'instrument' }, build: { off: ['pad'], spotlight: 'instrument' }, peak: { off: [], spotlight: 'instrument' }, outro: { off: ['pad', 'chords'] } } },
    ],
    // HARDTECHNO — caras propias (07-29, oído: "hay muchos estilos y sonidos distintos
    // dentro de los géneros duros"). Compartía technoFamily con techno, o sea que sus
    // canciones salían con caras de TECHNO —hipnótico, deep-dub, warehouse, melódica— y
    // el género quedaba reducido a "techno con el kick más fuerte". Hardtechno tiene sus
    // propios subestilos, y suenan muy distinto entre sí: el schranz es loop distorsionado
    // y velocidad, el hipnótico es un solo stab rodando media hora, el acid-hard es una
    // 303 con filo, el hard groove es casi funk. Cada cara trae su `lead` porque en los
    // duros el timbre ES el subestilo.
    hardtechnoFamily: [
      // EL STAB DEL SCHRANZ ES DE METAL (2026-11-11, «en hard techno aún quedan muy tapados algunos instrumentos»). La pista
      // instrument —la voz del schranz— salía con wt-lead, que el sorteo de timbres traía de una cara hermana: medido solo,
      // −28,3 dB y −40 en 800-3000 Hz; con industrial-stab −18,8 y −32,1, con distorted −21,1 y −36,5. La cara la fija en
      // industrial-stab y solo la deja rotar con distorted, los dos que ya declaraba.
      // LA BATERÍA DE SU CARTA (2026-11-12, juez de caras: las seis tocaban el bombo rodante a corcheas —0 % de compases a
      // negras, que piden cinco de sus seis cartas—: el bombo se sorteaba antes de saber la cara). Ver variantesDeBateria.
      // EL BAJO DE CADA CARA (2026-12-18, «sonidos guapos, pero siempre los mismos»): en el juez de siete noches el hard techno
      // tocaba casi siempre el infernalbass del mapa. Cada cara su bajo; la rotación al volver la cara ya la da BAJOS_DEL_GENERO.
      // acid-hard e hipnotico no rotan: su `instrument` es acid / reese y el bajo no puede doblarlo.
      { name: 'schranz', bassBank: 'reese', bomboQueNoRedobla: true /* 12-06, juez de caras: el bucle no se rompe; el relleno de fin de frase no toca el bombo */, variantesDeBateria: ['schranz'] /* 11-30, juez de caras: el bucle de semicorcheas de su carta (antes golpeSeco, charles a contratiempo) */, intencion: 'visceral', subgenre: 'ht-schranz', lead: 'distorted', leadsAfines: ['industrial-stab'], bancos: { instrument: 'industrial-stab' }, hermanos: { instrument: ['distorted', 'fm-metal-pleno', 'fm-golpe-oscuro'], texture: ['industrial-drone', 'wt-pad-oscuro'] } /* 11-22, «mayor paleta, más estridente u oscuro, aunque sea a veces»: el golpe oscuro de FM, el stab ácido o el digital de tabla de ondas, y una cama oscura en la textura — por canción, nunca todos */ /* 11-17, censo de motores: todo sustractivo; el clang de FM, igual de oscuro (banco de timbre: 307 Hz frente a 267) */, bpm: [0.20, 0.60] /* 11-12, carta 150-160 BPM: sin el tempo de la variante sonaba más rápida */, energy: 1.20, intensity: 1.18, progression: 'technoPedal', esVamp: true /* 12-19, juez de caras: carta «sin progresión: pedal sobre la tónica, ≤1 raíz por 16»; industrialHard (i-bII) eran dos */, golpe: { pasos: [0, 4, 8, 12], dur: 3 } },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 160 BPM y su carta pide 145-152: lo hipnótico vive en la parte baja del rango duro. La franja bpm se lee dentro de ese rango.
      { name: 'hipnotico', bassBank: 'sub', bajosAfines: ['sub'], variantesDeBateria: ['golpeSeco'], bancos: { instrument: 'reese', texture: 'darkpad' }, hermanos: { instrument: ['infernalbass', 'wt-growl', 'fm-golpe-oscuro'], texture: ['wt-pad-oscuro', 'industrial-drone'] } /* 11-22, «mayor paleta, más estridente u oscuro, aunque sea a veces»: el golpe oscuro de FM, el stab ácido o el digital de tabla de ondas, y una cama oscura en la textura — por canción, nunca todos */ /* 11-12, «todos parecidos, tirirí; más oscuro, denso, bestia»: banco de timbre con la pista instrument —reese 228 Hz, industrial-drone 288, industrial-stab 331, hoover 462, wt-growl 495, acid 510, electro-arp 782— */, intencion: 'hipnotica', caracterAnadido: 'intencion', emocion: 'hipnotico', subgenre: 'ht-hipnotico', lead: 'industrial-stab', leadsAfines: ['distorted'], tempoPropio: { min: 145, max: 152 }, bpm: [0.45, 0.75], energy: 1.12, intensity: 1.12 /* 11-22, «flojísimo»: era la más baja del género (1,02) */, progression: 'technoMinimal', golpe: { pasos: [0, 8], dur: 4 } /* dos golpes de un tiempo, no dos notas de medio compás que se quedaban en colchón */ },
      { name: 'acid-hard', bassBank: 'sub', bajosAfines: ['sub'], variantesDeBateria: ['golpeSeco', 'schranz'] /* 12-25, juez de caras (canciones 2 y 4): su carta pide el bombo a negras; `variantA` le mete un golpe de más en el paso 14 a todos los compases (0 %). La otra manera es el charles a semicorcheas del schranz, con el mismo bombo */, bancos: { instrument: 'acid' }, hermanos: { instrument: ['distorted', 'acid-stab'], texture: ['wt-pad-oscuro'] } /* 11-12: la 303 es su seña; el stab sonaba distorted */, intencion: 'visceral', emocion: 'furia', caracterAnadido: 'intencion,emocion', subgenre: 'ht-acid', lead: 'acid', leadsAfines: ['distorted'], bpm: [0.12, 0.60] /* 11-12, carta 148-160 BPM: sin el tempo de la variante sonaba más rápida */, energy: 1.10, intensity: 1.12, progression: 'technoDark', golpe: { pasos: [0, 3, 8, 11], dur: 2 } },
      { name: 'industrial-hard', variantesDeBateria: ['golpeSeco', 'schranz'] /* 12-25, juez de caras (canciones 2 y 4): su carta pide el bombo a negras; `variantA` le mete un golpe de más en el paso 14 a todos los compases (0 %). La otra manera es el charles a semicorcheas del schranz, con el mismo bombo */, intencion: 'visceral', emocion: 'agresividad', caracterAnadido: 'intencion,emocion', subgenre: 'ht-industrial', bassBank: 'infernalbass', bancos: { instrument: 'industrial-stab', pad: 'industrial-drone', texture: 'industrial-drone' /* 11-12: la cama es la única capa sostenida que suena: el zumbido de nave */, synth_stab: 'hard-electro-stab', chords: 'industrial-stab', arp: 'electro-arp' }, hermanos: { instrument: ['fm-metal-pleno', 'wt-metal', 'fm-golpe-oscuro'], texture: ['wt-pad-oscuro'] } /* 11-17, censo de motores: el golpe de chapa también en FM y en tabla de ondas; 11-22: y el golpe oscuro de FM */, lead: 'industrial-stab', leadsAfines: ['distorted'], bpm: [0.00, 0.52] /* 11-12, carta 145-158 BPM: sin el tempo de la variante sonaba más rápida */, energy: 1.12, intensity: 1.14, progression: 'technoPedal', esVamp: true /* 12-25, juez de caras (canción 2): carta «drone y stabs sobre una raíz», ≤3 raíces por 32; sonaban 4 de la bolsa del género */, golpe: { pasos: [0, 6, 8, 14], dur: 1.5 } },
      { name: 'hard-groove', bassBank: 'sub', swing: 0.35 /* 11-12, carta: swing perceptible 54-60 % (MPC = 50 + 15 × swing) */, variantesDeBateria: ['variantB', 'sincopaDeFabrica', 'variantA'], tempoPropio: { min: 135, max: 148 } /* 11-12, carta: el hard groove va más lento que el hard techno de hoy (sonaba a 153) */, bancos: { instrument: 'wt-growl' }, hermanos: { instrument: ['hard-electro-stab', 'acid-stab', 'wt-stab-digital'] } /* 11-12: gruñido con barrido en negras en vez del distorted de todas */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', subgenre: 'ht-groove', lead: 'electro-arp', leadsAfines: ['distorted'], bpm: [0.35, 0.65], energy: 1.00, intensity: 1.02, progression: 'technoDark', golpe: { pasos: [0, 4, 6, 8, 12, 14], dur: 1.5 } },
      { name: 'mainstage', bassBank: 'reese', variantesDeBateria: ['golpeSeco'], bancos: { instrument: 'hoover' }, hermanos: { instrument: ['supersaw', 'distorted'] } /* 11-12: el grito de rave, la bestia del escenario grande; 11-22: o el distorsionado */, intencion: 'epica', subgenre: 'ht-mainstage', lead: 'supersaw', bpm: [0.20, 0.60] /* 11-12, carta 150-160 BPM: sin el tempo de la variante sonaba más rápida */, energy: 1.18, intensity: 1.14, progression: 'tension', golpe: { pasos: [0, 8], dur: 6 } },
      // NEO-RAVE (2026-11-22, «¿algo más para hard techno?»). Lo que más suena hoy en el hard techno: el bombo duro a
      // negras de siempre y, encima, el rave de los 90 — un break troceado que rueda por encima del bombo (break-de-rave.js,
      // `breakDeRave`), el stab de piano de rave en acorde a contratiempo (`acordeDelStab`, HypnoStab) con el hoover y el
      // juno de hermanos por canción, en menor y con progresión que se mueve. Rompe a propósito la regla del género («nada
      // melódico arriba»), como mainstage, y solo aquí: es la cara eufórica. Caja acústica de break (kit ht-neorave).
      { name: 'neo-rave', variantesDeBateria: ['golpeSeco'], breakDeRave: true, acordeDelStab: true, intencion: 'epica', emocion: 'euforia', caracterAnadido: 'intencion,emocion', subgenre: 'ht-neorave', scale: 'minor', lead: 'supersaw', leadsAfines: ['hoover'], bassBank: 'infernalbass', bancos: { instrument: 'piano-acoustic' }, hermanos: { instrument: ['hoover', 'juno-stab'] }, tempoPropio: { min: 155, max: 165 }, bpm: [0.30, 0.80], energy: 1.16, intensity: 1.14, progression: 'tension', golpe: { pasos: [2, 6, 10, 14], dur: 2 } },
      // DESCONTROL (2026-11-21, «canciones con más kaos y descontrol, duras y agresivas… una locura controlada»). La más
      // rápida y la más sucia de la familia (160-170: el borde del hardtechno antes del hardcore), con el bombo a negras de
      // golpeSeco como suelo fijo contra el que romper. Lo que la hace ella no es el timbre sino la FORMA: descontrol.js le
      // planifica golpes de caos por toda la canción (estallido, apagón, tartamudeo, medio tiempo, embestida), cada vez
      // más seguidos. Chapa de stab con el hoover y el clang FM como hermanos: el grito encima del machaque.
      { name: 'descontrol', variantesDeBateria: ['golpeSeco'], intencion: 'visceral', emocion: 'furia', caracterAnadido: 'intencion,emocion', subgenre: 'ht-descontrol', lead: 'distorted', leadsAfines: ['hoover'], bassBank: 'infernalbass', bancos: { instrument: 'hoover' }, hermanos: { instrument: ['industrial-stab', 'wt-metal'] } /* 11-21, «algunos sonidos tipo gabber… no el bombo»: el stab a contratiempo de hardtechno (instrument, su única voz de arriba: no tiene synth_stab) suena con el hoover del gabber de Rotterdam; por canción rota con la chapa industrial y la metálica del uptempo */, tempoPropio: { min: 160, max: 170 }, bpm: [0.40, 0.90], energy: 1.26, intensity: 1.24, progression: 'industrialHard', golpe: { pasos: [0, 3, 8, 11], dur: 2 } },
    ],
    // INDUSTRIAL: caras propias (antes compartía technoFamily con techno/hardtechno → estructura
    // y armonía ≈ techno; las INDUSTRIAL_VARIANTS solo cambiaban rumble/texturas, no progresión).
    // rhythmic-noise/power-electronics/machine-techno/ebm/warehouse. Espacio por cara (bloque
    // industrial en recipeSpaceShape). Progresiones ya seleccionables.
    // PLUMA POR RECETA (2026-08-28, oído: "me gusta el industrial pero todas las
    // canciones son igual… falta menos suelta y más fraseos continuos"): las 5 recetas
    // escribían con la MISMA pluma del género (hueco 0.26, célula corta = entrecortado).
    // El campo melody: (que aplicarCaracterDeReceta honra tal cual) da a cada cara su
    // fraseo — y 4 de 5 pierden el hueco: la secuencia EBM no calla, el muro no respira,
    // el machine-techno rueda. Solo rhythmic-noise conserva el aire (su idioma ES la
    // estática). Variedad por canción + continuidad, con la misma tabla.
    // PALETA POR CARA (2026-10-21, mismo censo: 5 caras, 1 timbre; las máquinas por cara ya existían
    // en maquinas-ritmicas.js, esto es el resto del equipo). rhythmic-noise = stab metálico; power-
    // electronics = hoover y growl; machine-techno = 303 y acid-stab; ebm = secuencia FM y stab
    // digital; warehouse-dark = golpe FM oscuro. Knob: CARAS_CON_PALETA = false.
    industrialFamily: [
      { name: 'rhythmic-noise', variantesDeBateria: ['martillo'] /* 11-30, juez de caras: su carta, bombo marcial a negras (tocaba el sorteo de la nave) */, intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion', lead: 'distorted', bassBank: 'infernalbass', bajosAfines: ['wt-growl', 'reese'], bancos: { synth_stab: 'wt-metal', bass_mid: 'bass-mid' }, subgenre: 'industrial', bpm: [0.20, 0.55], energy: 1.00, intensity: 1.10, progression: 'technoPedal', esVamp: true /* 12-21, juez: carta «drone, sin progresión», ≤1 raíz por sección; 'drone' es i-i-♭VII-♭VII y sonaban 2-3 */, breakDesnudo: true /* 12-21, juez: PLANA (contraste 0,18, valle 74 %): el muro de ruido se queda sin bombo ni caja en el break */, planDeCapas: { groove: { off: ['bass_mid', 'chords'], spotlight: 'synth_stab' }, break: { off: ['synth_stab', 'bass_mid', 'bass_synth'], spotlight: 'chords' } } /* 12-21: el plan del género no apaga nada en groove, subida ni pico (de ahí lo plano): el verso va sin el grave medio ni los acordes y el pico los suelta; el break se queda sin sub */, golpe: { pasos: [0, 3, 5, 8, 11, 13], dur: 0.5 }, melody: { densidad: 3, celda: 4, salto: 0.6, repite: 0.50, hueco: 0.30, arp: -0.10 } },        // estático textural (ruidismo japonés / techno industrial)
      { name: 'power-electronics', emocion: 'furia', caracterAnadido: 'emocion', lead: 'hoover', bassBank: 'wt-growl', bajosAfines: ['infernalbass', 'reese'], bancos: { synth_stab: 'hard-electro-stab', bass_mid: 'distorted' }, subgenre: 'industrial', intencion: 'visceral', bpm: [0.55, 0.90], energy: 1.20, intensity: 1.20, progression: 'industrialHard', golpe: { pasos: [0], dur: 4 }, melody: { densidad: 7, celda: 3, salto: 0.6, repite: 0.45, hueco: 0.02, arp: -0.10 } }, // muro extremo: continuo
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 151 BPM y su carta pide 130-145: el techno industrial de máquina va a 130-145, no al rango de industrial. La franja bpm se lee dentro de ese rango.
      { name: 'machine-techno', variantesDeBateria: ['ebm'] /* 11-30, juez de caras: su carta, bombo a negras (tocaba el sorteo de la nave) */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', lead: 'acid', bassBank: 'sub', bajosAfines: ['acid', 'fm-bass-lately'], bancos: { synth_stab: 'acid-stab', bass_mid: 'reese' }, subgenre: 'industrial', tempoPropio: { min: 130, max: 145 }, bpm: [0.50, 0.85], energy: 1.12, intensity: 1.10, progression: 'technoDark', golpe: { pasos: [0, 4, 8, 12], dur: 1 }, melody: { densidad: 6, celda: 4, salto: 0.8, repite: 0.35, hueco: 0.06, arp: 0.05 } },    // bailable rodante (Sandwell District)
      { name: 'ebm', variantesDeBateria: ['ebm'], tempoPropio: { min: 110, max: 130 } /* 11-12, juez: EBM clásico 110-130 (sonaba a 152) */, intencion: 'visceral', emocion: 'osadia', caracterAnadido: 'intencion,emocion', lead: 'wt-lead', bassBank: 'fm-bass-lately', bajosAfines: ['bajo-outrun', 'sub'], bancos: { synth_stab: 'wt-stab-digital', bass_mid: 'electro-arp' }, subgenre: 'industrial', bpm: [0.45, 0.78], energy: 1.06, intensity: 1.04, progression: 'modal', progresionPropia: true, esVamp: true /* 12-26, juez: su carta, menor de 1-2 acordes; en una canción sonaban cuatro en el verso */, golpe: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 0.7 }, melody: { densidad: 6, celda: 4, salto: 0.7, repite: 0.50, hueco: 0.04, arp: -0.05 } },                    // la secuencia que NO calla (EBM alemana y belga de los 80)
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 150 BPM y su carta pide 130-145: techno oscuro de nave, 130-145. La franja bpm se lee dentro de ese rango.
      { name: 'warehouse-dark', intencion: 'visceral', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion', lead: 'fm-golpe-oscuro', bassBank: 'infernalbass', bajosAfines: ['reese', 'sub'], bancos: { synth_stab: 'fm-metal', bass_mid: 'bass-mid' }, hermanos: { synth_stab: [] } /* 11-17, juez: su carta pide el golpe FM metálico y el sorteo de hermanos lo cambiaba por wt-metal (0 % de compases) */, subgenre: 'industrial', tempoPropio: { min: 130, max: 145 }, bpm: [0.40, 0.75], energy: 1.05, intensity: 1.08, progression: 'technoPedal', esVamp: true /* 12-21, juez: carta «sin progresión: raíz menor estática con golpes atonales», ≤2 raíces por 32 y sonaban 3 */, breakDesnudo: true /* 12-21, juez: PLANA (contraste 0,17, valle 75 %) */, planDeCapas: { groove: { off: ['bass_mid', 'chords'], spotlight: 'synth_stab' }, break: { off: ['synth_stab', 'bass_mid', 'bass_synth'], spotlight: 'chords' } } /* 12-21: el plan del género no apaga nada en groove, subida ni pico (de ahí lo plano): el verso va sin el grave medio ni los acordes y el pico los suelta; el break se queda sin sub */, golpe: { pasos: [0, 10], dur: 2.5 }, melody: { densidad: 5, celda: 3, salto: 0.7, repite: 0.40, hueco: 0.12 } },    // nave cruda
      // TALLER (2026-11-04 noche, el usuario: «crear un subgénero del industrial que sería el taller»): la cara donde mandan
      // las máquinas grabadas (src/audio/taller-de-industrial.js: en esta cara suena SIEMPRE y +2 dB; en las otras cinco
      // es invitado de una canción de cada tres). Tempo de nave, más pesado que el resto de industrial (132-145: la prensa
      // pesa más despacio); la melodía escasa y con aire, porque la frase la dicen las máquinas y la armonía el canto de la
      // nave en el break; el bajo es sub limpio, para no pelear con la base del taladro afinada a la raíz.
      { name: 'taller', delTaller: true, intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion', lead: 'industrial-stab', leadsAfines: ['distorted'], bassBank: 'sub', bajosAfines: ['infernalbass'], bancos: { synth_stab: 'fm-metal', bass_mid: 'bass-mid' }, subgenre: 'industrial', tempoPropio: { min: 132, max: 145 }, bpm: [0.30, 0.80], energy: 1.08, intensity: 1.10, progression: 'industrial', golpe: { pasos: [0, 8], dur: 2 }, melody: { densidad: 3, celda: 3, salto: 0.6, repite: 0.55, hueco: 0.30, arp: -0.10 } },    // la nave: las máquinas dicen la frase
      // LAS NAVES DEL TALLER (11-05, «más de una cara»: con una sola, melodía, bajo y tempo se parecían canción a
      // canción y solo cambiaban las máquinas). Cada una fija su NAVE (taller-de-industrial.js, NAVES) y con ella sus
      // máquinas. Bancos tomados de las caras hermanas de industrial (ya resueltos y oídos).
      //   · fundición: lenta y pesada, el dron de la acería y la forja; armonía de bordón, melodía casi callada.
      { name: 'nave-fundicion', delTaller: true, nave: 'fundicion', intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion', lead: 'fm-golpe-oscuro', leadsAfines: ['industrial-stab'], bassBank: 'infernalbass', bajosAfines: ['sub'], bancos: { synth_stab: 'fm-metal', bass_mid: 'bass-mid', pad: 'industrial-drone' }, subgenre: 'industrial', tempoPropio: { min: 126, max: 132 }, bpm: [0.20, 0.80], energy: 1.04, intensity: 1.08, progression: 'drone', golpe: { pasos: [0], dur: 4 }, melody: { densidad: 2, celda: 3, salto: 0.5, repite: 0.60, hueco: 0.40, arp: -0.15 } },    // la acería: lento, el metal al rojo
      //   · cadena de montaje: rápida, la prensa y el martillo eléctrico; la secuencia que no calla (idioma EBM).
      { name: 'cadena-de-montaje', delTaller: true, nave: 'taller-mecanico', intencion: 'visceral', emocion: 'osadia', caracterAnadido: 'intencion,emocion', lead: 'wt-lead', leadsAfines: ['industrial-stab'], bassBank: 'fm-bass-lately', bajosAfines: ['sub'], bancos: { synth_stab: 'wt-stab-digital', bass_mid: 'electro-arp' }, subgenre: 'industrial', tempoPropio: { min: 145, max: 155 }, bpm: [0.30, 0.85], energy: 1.12, intensity: 1.10, progression: 'minor', golpe: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 0.7 }, melody: { densidad: 6, celda: 4, salto: 0.6, repite: 0.55, hueco: 0.04, arp: -0.05 } },    // la cadena: corre, no para
      //   · galería de mina: oscura, los picos y la vagoneta en la roca; armonía industrial, ansiedad de túnel.
      { name: 'galeria-de-mina', delTaller: true, nave: 'mina', tomsRituales: true, intencion: 'visceral', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion', lead: 'distorted', leadsAfines: ['fm-golpe-oscuro'], bassBank: 'infernalbass', bajosAfines: ['reese'], bancos: { synth_stab: 'wt-metal', bass_mid: 'bass-mid' }, subgenre: 'industrial', tempoPropio: { min: 128, max: 138 }, bpm: [0.20, 0.80], energy: 1.06, intensity: 1.10, progression: 'industrial', golpe: { pasos: [0, 10], dur: 2.5 }, melody: { densidad: 3, celda: 3, salto: 0.7, repite: 0.50, hueco: 0.28, arp: -0.10 } },    // el túnel: oscuro, a golpe de pico
    ],
    // minimal + techhouse: el groove pequeño y la microescucha — nada que ver con
    // el martillo de peaktime que heredaban de technoFamily.
    // PALETA POR CARA (2026-10-21, censo de caras clonadas: 4 de 6 con acid+pluck+dark-chord). Knob: CARAS_CON_PALETA = false.
    techhouseFamily: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'groove', variantesDeBateria: ['variantA', 'bomboYPalma', 'hatRodado'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, tempoPropio: { min: 124, max: 127 } /* 11-18, juez de electrónicos: su carta (124-127); la franja del género llega a 130 */, lead: 'pluck', bassBank: 'sub', bancos: { synth_stab: 'rhodes', pad: 'pad', chords: 'wt-stab-synthwave' }, intencion: 'festiva',      bpm: [0.30, 0.65], energy: 1.00, intensity: 1.00, progression: 'technoMinimal', progresionPropia: true /* 12-26, juez: su carta, casi sin armonía (≤2 raíces por 8 compases); cambiaba cada compás */, pluck: { pasos: [3, 7, 11], dur: 0.4 } },
      { name: 'micro', variantesDeBateria: ['variantA', 'bajoRebote', 'percusivo'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'hipnotica', caracterAnadido: 'intencion',       lead: 'wt-pluck', bassBank: 'sub', bancos: { synth_stab: 'wt-stab-digital', pad: 'wt-pad-pulso', chords: 'fm-marimba' }, emocion: 'hipnotico', bpm: [0.10, 0.40], energy: 0.78, intensity: 0.84, progression: 'modal', progresionPropia: true, esVamp: true /* 12-22, juez: carta «sin progresión: un stab o nota sostenida, ≤2 raíces por 8» y sonaban 3 */, pluck: { pasos: [3, 7, 11, 15], dur: 0.3 } },
      { name: 'rodante', variantesDeBateria: ['hatRodado', 'variantB', 'bajoRebote'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, riffDeBajo: 'bajo-tocado' /* 11-21: su carta, «bajo funky de dedo con octavas y notas de paso» (6-10 ataques; la rueda de bajistas del club le daba el contratiempo de house, 5) */, tempoPropio: { min: 124, max: 127 } /* 11-18, juez de electrónicos: su carta (124-127); la franja del género llega a 130 */, lead: 'fm-epiano', bassBank: 'bass-finger-kar', bancos: { synth_stab: 'clavinet', pad: 'wt-pad-vocal', chords: 'rhodes' }, hermanos: { synth_stab: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, scale: 'mixolydian', intencion: 'festiva',     bpm: [0.45, 0.80], energy: 1.06, intensity: 1.04, progression: 'disco', pluck: { pasos: [1, 3, 7, 9, 11, 15], dur: 0.3 } },
      { name: 'click', remateDeFrase: 'contratiempo' /* 12-25, juez: el bajo no estrenaba nada en 30 compases */, variantesDeBateria: ['percusivo', 'variantA', 'bomboYPalma'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, lead: 'fm-metal', bassBank: 'sub', bancos: { synth_stab: 'wt-stab-digital', pad: 'wt-pad-oscuro', chords: 'fm-golpe-oscuro' }, hermanos: { synth_stab: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, ultimaVuelta: ['desplazada', 'hemiolia'] /* 12-22, juez: con un acorde, los acordes reciclaban sus últimos 50 compases */, intencion: 'hipnotica',       bpm: [0.00, 0.30], energy: 0.70, intensity: 0.78, progression: 'technoPedal', esVamp: true /* 12-19, juez de caras: carta «modal estático, ≤1 raíz por 8»: un acorde; sonaba la bolsa de techhouse (3 por 8) */, pluck: { pasos: [3, 11], dur: 0.25 } },
      { name: 'tech-oscuro', variantesDeBateria: ['variantB', 'hatRodado', 'percusivo'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, lead: 'acid', bassBank: 'reese', bancos: { synth_stab: 'hard-electro-stab', pad: 'darkpad', chords: 'dark-chord' }, intencion: 'hipnotica', bpm: [0.50, 0.85], energy: 1.02, intensity: 1.05, progression: 'modal', progresionPropia: true, esVamp: true /* 12-22, juez: carta «menor estático, ≤2 raíces por 8» y sonaban 3 */, pluck: { pasos: [3, 6, 11, 14], dur: 0.5 } },
      // ÁCIDO CON FILO (2026-09-14, censo de caras oscuras): de cinco caras, cuatro eran
      // groove amable —festiva, micro, rodante, click— y `tech-oscuro` cargaba solo con todo el
      // lado sombrío. Esta es la otra manera de que un tech house muerda: la 303 con resonancia
      // arriba sobre el mismo groove, que es tech house de verdad (Jamie Jones oscuro, Chicago
      // crudo) y no un techno disfrazado. Visceral y la más rápida de la familia.
      // EL TIMBRE, que es lo que se nota (medido el mismo día): una cara que solo cambia
      // escala, progresión y tempo apenas mueve el sonido — seis palos de flamenco con la misma
      // instrumentación se parecían 0,954 contra un 0,381 de la música real. Por eso esta cara
      // trae bancos y solista PROPIOS, oscuros, y no solo notas distintas.
      { name: 'acido-con-filo', linea303: true /* 12-06, juez de caras: su voz es la línea 303 en semicorcheas de su carta, no las frases del banco */, variantesDeBateria: ['bomboYPalma', 'bajoRebote', 'hatRodado', 'percusivo'] /* 11-13, juez de caras: la batería de su carta */, intencion: 'visceral', emocion: 'agresividad', scale: 'minor', bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'dark-chord', arp: 'acid' }, lead: 'acid', bassBank: 'sub', bpm: [0.78, 1.00], energy: 1.14, intensity: 1.16, progression: 'technoPedal', esVamp: true /* 12-22, juez: carta «menor/frigio, sin acordes, 1 raíz por 8 compases» y sonaban 3 */, marchasDelBajo: { desdeNotas: 4 } /* y el sub, que ya reciclaba 24 compases, cambia de marcha sobre la raíz quieta */, ultimaVuelta: ['desplazada', 'hemiolia'] /* con un acorde, los acordes reciclaban 28 compases */, pluck: { pasos: [0, 2, 6, 8, 10, 14], dur: 0.35 } },
    ],
    // MINIMAL: caras propias (antes compartía techhouseFamily → clon estructural de techhouse;
    // era el más monótono en la sonda, lead=2/scale=2). microhouse/hypnotic/dub-minimal/clicky.
    // Espacio por cara (bloque minimal en recipeSpaceShape). Progresiones ya seleccionables.
    // CADA CARA CON SU INSTRUMENTACIÓN (2026-10-03, el usuario: "¿es posible que suenen todas las canciones
    // parecidas?… en minimal por ejemplo"). Cinco de ocho caras solo cambiaban progresión, tempo y energía —lo
    // que, medido el 09-14 (ver `acido-con-filo`), apenas mueve el sonido— y todas sonaban con el mismo bajo,
    // el mismo stab y el mismo solista. Ahora cada una trae su voz (`lead`, que en minimal toca `instrument`),
    // su bajo y, donde su referente lo pide, su stab o su cama. Solo timbres que ya existen y suenan:
    //   · microhouse (microhouse de cortes de los 2000): pluck digital cortado, acorde de Rhodes, bajo eléctrico cálido.
    //   · hypnotic (minimal hipnótico de Detroit-Windsor): clang FM frío que gira, stab digital seco, sub.
    //   · dub-minimal (dub minimal de Detroit): golpe FM oscuro con cola sobre una cama wavetable que se abre.
    //   · clicky (minimal de 303 de los 90): la 303 ABAJO y un tic metálico arriba.
    //   · dub-techno (berlinés): el acorde con filtro que respira, cama de pulso.
    //   · clicks (glitch): la 303 como voz entre chasquidos, stab digital.
    //   · groove-loop (minimal orgánico): marimba FM, el loop orgánico que muta.
    // `leadsAfines` (2026-10-04): un segundo solista DEL MISMO referente, que entra cuando la cara vuelve en la
    // vuelta siguiente de la bolsa (aplicarSolistaDeLaVuelta). Solo timbres que ya son solista en esta familia.
    minimalFamily: [
      { name: 'microhouse', variantesDeBateria: ['granoFino', 'variantB'] /* 12-14: con el patrón de la sección sonaba UN charles por compás (agudos −39 dB contra −17 de las referencias; sin semicorcheas su shuffle 54-58 % no se oía): las esquirlas de su carta */, septimaEnElStab: true /* 12-06, juez de caras: acordes de jazz troceados (m7/m9) de su carta; el stab salía en díada */, swing: 0.35 /* 11-17, juez de electrónicos: shuffle de su carta (MPC = 50 + 15 × swing) */, intencion: 'intima', emocion: 'asombro', caracterAnadido: 'intencion,emocion', subgenre: 'minimal', lead: 'wt-pluck', leadsAfines: ['fm-marimba'], bancos: { synth_stab: 'rhodes' }, bassBank: 'bass-electric', bpm: [0.28, 0.55], energy: 0.85, intensity: 0.88, progression: 'deepHouse' },
      { name: 'hypnotic', variantesDeBateria: ['variantA', 'clickSincopado', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'hipnotica', caracterAnadido: 'intencion',   subgenre: 'minimal', emocion: 'hipnotico', lead: 'fm-metal', leadsAfines: ['wt-metal'], bancos: { synth_stab: 'wt-stab-digital' }, bassBank: 'sub', bpm: [0.10, 0.38], energy: 0.78, intensity: 0.82, progression: 'technoMinimal' },
      { name: 'dub-minimal', variantesDeBateria: ['variantA', 'pulsoDesnudo', 'clickSincopado'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, emocion: 'serenidad', caracterAnadido: 'emocion', subgenre: 'minimal', intencion: 'intima', lead: 'fm-golpe-oscuro', leadsAfines: ['wt-stab-synthwave'], bancos: { texture: 'wt-pad-oscuro' }, bassBank: 'sub', bpm: [0.05, 0.30], energy: 0.70, intensity: 0.80, progression: 'technoPedal', esVamp: true /* 12-26, juez de caras: carta «stab con eco, pedal», 1 raíz por 8; la bolsa de minimal le metía un segundo acorde por frase */ },
      { name: 'clicky', variantesDeBateria: ['granoFino', 'clickSincopado', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion',     subgenre: 'minimal', lead: 'wt-metal', leadsAfines: ['fm-metal'], bassBank: 'acid', bpm: [0.20, 0.48], energy: 0.74, intensity: 0.82, progression: 'technoMinimal' },
      // AMPLIACIÓN 2026-08-30 (censo: 12 familias con 4 caras o menos; el oído del usuario
      // ya había detectado la escasez en acid/goa/trance sin contar nada).
      { name: 'dub-techno', variantesDeBateria: ['variantA', 'variantB', 'pulsoDesnudo'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'hipnotica', emocion: 'hipnotico', subgenre: 'minimal', bpm: [0.20, 0.48], energy: 0.86, intensity: 0.84, progression: 'technoPedal', esVamp: true /* 12-26, juez de caras: su carta, un acorde 16+ compases. Ya declaraba el pedal y no lo leía nadie */, bassBank: 'sub', lead: 'wt-stab-synthwave', leadsAfines: ['fm-golpe-oscuro'], bancos: { texture: 'wt-pad-pulso' } },   // dub techno berlinés: acorde con cola infinita sobre un pedal
      { name: 'clicks', variantesDeBateria: ['granoFino', 'clickSincopado', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.25 /* 11-14, juez de caras: el shuffle de su carta */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', subgenre: 'minimal', bpm: [0.35, 0.62], energy: 0.90, intensity: 0.88, progression: 'technoMinimal', bassBank: 'sub', lead: 'acid', leadsAfines: ['wt-metal'], bancos: { synth_stab: 'wt-stab-digital' } },   // glitch: el ritmo hecho de chasquidos
      { name: 'groove-loop', variantesDeBateria: ['variantB', 'granoFino', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.35 /* 11-17, juez de electrónicos: shuffle de su carta (MPC = 50 + 15 × swing) */, intencion: 'hipnotica', subgenre: 'minimal', bpm: [0.40, 0.70], energy: 0.96, intensity: 0.92, progression: 'modal', bassBank: 'bass-electric', lead: 'fm-marimba', leadsAfines: ['wt-pluck'] },   // Villalobos: el loop que muta despacísimo
      // LA CARA QUE FALTABA (2026-09-14, mismo censo que deephouse): siete caras y ninguna
      // oscura. Minimal es sobrio por definición, pero sobrio no es amable: Sleeparchive y el
      // Berghain de madrugada son mínimos Y hostiles. Un solo golpe en menor, sin acorde que
      // consuele, repetido hasta que incomoda — por eso `dur` corta y `technoDark` en vez de
      // los `technoMinimal`/`modal` de las demás.
      // EL TIMBRE, que es lo que se nota (medido el mismo día): una cara que solo cambia
      // escala, progresión y tempo apenas mueve el sonido — seis palos de flamenco con la misma
      // instrumentación se parecían 0,954 contra un 0,381 de la música real. Por eso esta cara
      // trae bancos y solista PROPIOS, oscuros, y no solo notas distintas.
      // DOS VOCES, DOS TIMBRES (2026-10-15, lector `timbre`): minimal no tiene pista lead y el solista
      // de la cara cae en `instrument`, en el mismo registro que el stab (medianas 67 y 65) y con el
      // MISMO dark-chord: se oían como una sola voz 35 compases. El golpe FM oscuro —ya era su afín—
      // canta; el acorde oscuro se queda en el stab. Knob (al cargar): window.MINIMAL_TUNEL_DOS_TIMBRES = false.
      { name: 'tunel', variantesDeBateria: ['variantA', 'variantB', 'clickSincopado'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, ultimaVuelta: ['desplazada', 'hemiolia'] /* 12-22, juez: el stab reciclaba sus últimos 36 compases; el tres contra cuatro es de la casa */, intencion: 'hipnotica', emocion: 'melancolia', subgenre: 'minimal', scale: 'minor', bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'dark-chord', arp: 'acid' }, ...(window.MINIMAL_TUNEL_DOS_TIMBRES === false ? { lead: 'dark-chord', leadsAfines: ['fm-golpe-oscuro'] } : { lead: 'fm-golpe-oscuro', leadsAfines: ['wt-metal'] }), bpm: [0.45, 0.78], energy: 1.00, intensity: 1.04, progression: 'technoDark', bassBank: 'sub' },
    ],
    // ACID por fin con familia PROPIA (antes compartía las 4 de technoFamily con
    // otros 5 géneros → estructuralmente indistinguible de techno). El bloque
    // `acid: { slide, oct, dens }` moldea la secuencia 303 del AcidSequenceGenerator
    // por canción: unas resbalan (deep-acid), otras saltan octavas (hard-acid).
    acidFamily: [
      // bpm (11-03): fracciones del rango NUEVO 118-145, cada cara a su tempo de referencia.
    // PALETA POR CARA (2026-09-15, censo `npm run censo:caras`): ocho caras, dos timbres. El
    // arp 'acid' NO se toca —la 303 es la seña del género, igual que la distorsión en metal—,
    // así que la diferencia va por el COLCHÓN y el STAB, que es lo que de verdad separa un acid
    // house de Chicago de un acid trance o de un braindance:
    //   · acid-house → Rhodes cálido; jack-track → stab de órgano (las dos caras de Chicago).
    //   · acid-trance → sábana de supersaw: es lo que convierte una 303 en trance.
    //   · deep-acid → colchón vocal de wavetable; acido-oscuro → stab industrial sin brillo.
    //   · hard-acid → acorde saturado, la única cara a la que la suciedad le pertenece.
    //   · braindance → campanas de IDM, su color tanto como la propia 303.
    // squelch-hipnotico se queda con el default a propósito: es la cara MINIMAL, y ahí lo que
    // define es que no haya nada más que la máquina.

      { name: 'acid-house', variantesDeBateria: ['variantA', 'cajaDe909', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { chords: 'rhodes' },        bpm: [0.07, 0.26], energy: 0.98, intensity: 0.98, progression: 'deepHouse',
        acid: { slide: 0.22, oct: 0.22, dens: 0.7 } },
      { name: 'squelch-hipnotico', ultimaVuelta: ['desplazada', 'hemiolia'], pistasDeLaUltimaVuelta: ['synth_stab'] /* 12-26, juez (dos canciones): el golpe de acorde llevaba el mismo ritmo en el 72-91 % de sus compases */, variantesDeBateria: ['variantA', 'bomboSeco', 'warehouse'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'hipnotica', caracterAnadido: 'intencion', emocion: 'hipnotico', bpm: [0.26, 0.44], energy: 0.92, intensity: 0.94, progression: 'technoMinimal',
        acid: { slide: 0.32, oct: 0.16, dens: 0.66 } },
      { name: 'acido-oscuro', ultimaVuelta: ['desplazada', 'hemiolia'], pistasDeLaUltimaVuelta: ['synth_stab'] /* 12-27, juez (dos canciones): el golpe de acorde llevaba el mismo ritmo en el 93-97 % de sus compases, como en hard-acid */, tempoPropio: { min: 132, max: 138 } /* 12-26, juez: su carta; caía a 131 */, variantesDeBateria: ['bomboSeco', 'warehouse'] /* 11-13, juez de caras: la batería de su carta */, intencion: 'visceral', emocion: 'misterio', caracterAnadido: 'intencion,emocion', bancos: { chords: 'industrial-stab' }, hermanos: { chords: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */,      bpm: [0.44, 0.63], energy: 1.06, intensity: 1.08, progression: 'darkPsy',
        acid: { slide: 0.18, oct: 0.3, dens: 0.74 } },
      { name: 'hard-acid', ultimaVuelta: ['desplazada', 'hemiolia'], pistasDeLaUltimaVuelta: ['synth_stab'] /* 12-26, juez (dos canciones): el golpe de acorde llevaba el mismo ritmo en el 72-91 % de sus compases */, variantesDeBateria: ['warehouse', 'cajaDe909', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, bancos: { chords: 'distorted' }, intencion: 'visceral',         bpm: [0.74, 1.00], energy: 1.14, intensity: 1.12, progression: 'technoDark',
        acid: { slide: 0.24, oct: 0.36, dens: 0.82 } },
      { name: 'deep-acid', bomboQueNoRedobla: true /* 12-18, juez de caras: a negras en el 89,7 % de groove y pico; los rellenos de cierre de frase sumaban bombos y la cara es hipnótica — el relleno queda en caja, palmada y charles */, variantesDeBateria: ['bomboSeco', 'variantA', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'intima', caracterAnadido: 'intencion', bancos: { pad: 'wt-pad-vocal' },         emocion: 'hipnotico', bpm: [0.00, 0.15], energy: 0.82, intensity: 0.86, progression: 'modal',
        acid: { slide: 0.38, oct: 0.12, dens: 0.58 } },
      // AMPLIACIÓN 2026-08-30 (oído: "acid, goa y trance están flojas de caras"). Las cinco
      // que había cubrían el eje house→duro, pero faltaban tres ramas reales del 303:
      // ACID TRANCE (el acid trance alemán y británico de los 90): el 303 deja de ser el groove y se vuelve MELODÍA
      // — la línea sube y sube con la resonancia abriéndose. Es el puente con el trance.
      { name: 'acid-trance', ultimaVuelta: ['desplazada', 'hemiolia'], pistasDeLaUltimaVuelta: ['synth_stab'] /* 12-26, juez (dos canciones): el golpe de acorde llevaba el mismo ritmo en el 72-91 % de sus compases */, variantesDeBateria: ['variantB', 'cajaDe909', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, bancos: { pad: 'supersaw' }, intencion: 'epica', subgenre: 'acid', bpm: [0.63, 0.81], energy: 1.12, intensity: 1.10, progression: 'uplifting', bassBank: 'acid',
        // La línea CANTA: mucho slide (las notas se ligan y trepan) y saltos de octava
        // frecuentes. Densidad alta pero no saturada: tiene que oírse el contorno.
        acid: { slide: 0.44, oct: 0.34, dens: 0.76 } },
      // BRAINDANCE (IDM británica de ácido roto): el 303 sobre ritmo ROTO, no sobre cuatro-por-cuatro.
      // Juguetón y desencajado; su gracia es que la máquina suene fuera de la rejilla.
      { name: 'braindance', variantesDeBateria: ['bomboSeco', 'variantB', 'warehouse'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, marchasDelBajo: { desdeNotas: 5 } /* 12-22, juez: la 303 reciclaba sus últimos 36 compases y su carta pide «cambios de patrón frecuentes» */, intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion', bancos: { chords: 'bell' }, subgenre: 'acid', bpm: [0.44, 0.81], energy: 1.00, intensity: 0.98, progression: 'modal', bassBank: 'acid',
        // Desencajada a propósito: los saltos de octava al MÁXIMO (es lo que la hace sonar
        // "mal" de la manera buena) y densidad alta. Poco slide: aquí las notas se pegan,
        // no se ligan — el gesto es el brinco, no el glissando.
        acid: { slide: 0.16, oct: 0.52, dens: 0.88 } },
      // JACK TRACK (Chicago 1987): el original y el más crudo — lento, seco,
      // repetición hipnótica y casi nada más que caja de ritmos y una 303 mal domada.
      { name: 'jack-track', variantesDeBateria: ['cajaDe909', 'variantA', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.5 /* 11-17, juez de electrónicos: shuffle de su carta (MPC = 50 + 15 × swing) */, emocion: 'danza', caracterAnadido: 'emocion', bancos: { chords: 'organ' }, intencion: 'intima', subgenre: 'acid', bpm: [0.07, 0.22], energy: 0.90, intensity: 0.88, progression: 'technoMinimal', bassBank: 'acid',
        // Chicago 1987: crudo y REPETITIVO. Pocas notas, casi sin octavas y sin apenas
        // slide — la hipnosis viene de que no pasa nada, no de que la línea viaje.
        acid: { slide: 0.10, oct: 0.08, dens: 0.52 } },
    ],
    // GRUNGE y FUNKROCK con familia propia (auditoría de pobreza 07-06: eran los
    // géneros más pálidos — compartían las 5 recetas de 'band' con punk/metal sin
    // nada propio). La batería sigue siendo del BandComposer; aquí va la
    // personalidad ESTRUCTURAL: tempo, energía y progresión por sub-carácter.
    // chillout con familia propia (compartía chillFamily con ambient/newage/lofi):
    // el downtempo con PULSO — trip-hop, balearic, lounge — no el flote ambiental.
    // subgenre añadido (caras 07-20): sin él, las caras no encendían su bloque de
    // espacio en recipeSpaceShape (los nombres no matchean el regex genérico) →
    // espacio PLANO, la cara solo movía bpm/energía ("chillout flojo").
    // PALETA POR CARA (2026-10-21, censo de caras clonadas: 5 caras, 1 timbre). triphop = vibráfono
    // y cuerda con sordina sobre pad oscuro (trip-hop de Bristol); balearic = nylon y CP80; lounge = saxo tenor
    // y rhodes; nocturno = piano y cello; horizonte = kalimba y pianet. Knob: CARAS_CON_PALETA = false.
    chilloutFamily: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'triphop', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['arp'] /* 12-25, juez: el arpegio no estrenaba nada en sus últimos 28 compases */, bajoDeContrapunto: false /* 11-26, juez de caras: «sub con notas largas», y el bajo de Bach caminaba a corcheas en el 40 % de compases */, hermanos: { keys: [], strings: [] } /* 11-26, juez de caras: el Rhodes y la cuerda con sordina son la firma de su carta */, emocion: 'nostalgia', caracterAnadido: 'emocion', lead: 'vibraphone', bancos: { keys: 'rhodes', pad: 'wt-pad-oscuro', arp: 'pluck', strings: 'violin-sord' }, intencion: 'hipnotica',   subgenre: 'chillout', bpm: [0.15, 0.45], energy: 0.92, intensity: 0.95, progression: 'minor' },
      { name: 'balearic', cantaPorGrados: true, umbralDeTenida: 8 /* 12-25, juez: SALTARINA; el motivo que volvía en A y A' era un arpegio del acorde y la guitarra es la voz de su carta */, ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['arp'] /* 12-25, juez: el arpegio no estrenaba nada en sus últimos 28 compases */, scale: 'major' /* 11-20, juez de caras: su carta pide mayor cálido con la progresión de house soleado (I–IV) y salía menor natural sobre i-VII-VI-VII */, drumVariant: 'downtempoBrush', emocion: 'serenidad', caracterAnadido: 'emocion', lead: 'guitar-spanish', bancos: { keys: 'epiano-cp80', pad: 'pad', arp: 'wt-pluck', strings: 'strings-ensemble' }, hermanos: { pad: ['wt-pad-campana'] } /* 11-23: el pad de campana (tabla que tintinea y se funde en colchón, con su Dimension), por canción */, intencion: 'neutra',  subgenre: 'chillout', bpm: [0.35, 0.65], energy: 0.95, intensity: 0.92, progression: 'houseVamp' },
      { name: 'lounge', breakDesnudo: true /* 11-26, juez: SIN-RESPIRO, valle 72 % */, hermanos: { keys: [], arp: [] } /* 11-26, juez de caras: Rhodes y vibráfono son su firma */, swing: 0.47 /* 11-13, juez de caras: la batería de su carta */, emocion: 'deseo', caracterAnadido: 'emocion', lead: 'sax-tenor', bancos: { keys: 'rhodes', pad: 'wt-pad-vocal', arp: 'vibraphone', strings: 'strings-ensemble' }, intencion: 'intima',    subgenre: 'chillout', bpm: [0.25, 0.55], energy: 0.85, intensity: 0.85, progression: 'soulfulHouse' },
      { name: 'nocturno-chill', scale: 'minor', cantaPorGrados: true, umbralDeTenida: 8 /* 12-26, juez de caras: su carta, modo menor; salía mixolidio porque en menor el fm-piano saltaba (44 %), y el tema por grados (12-25, balearic) ya no salta */, ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['arp'] /* 12-25, juez: el arpegio no estrenaba nada en sus últimos 28 compases */, timbresFijos: true /* 11-14, juez de caras: la firma de su carta no varía */ , drumVariant: 'nocturnoEscaso' /* 11-26, juez de caras: batería «muy escasa». */, emocion: 'misterio', caracterAnadido: 'emocion', lead: 'fm-piano', bancos: { keys: 'piano-acoustic', pad: 'wt-pad-oscuro', arp: 'bell', strings: 'cello' }, intencion: 'intima', subgenre: 'chillout', bpm: [0.00, 0.30], energy: 0.78, intensity: 0.82, progression: 'minor' /* 12-26: 'ambient' es mayor (I-iii-vi-IV) y en menor dos de sus raíces no existen */ },
      { name: 'horizonte-chill', breakDesnudo: true /* 11-26, juez: SIN-RESPIRO, valle 63 % */, tempoPropio: { min: 90, max: 99 } /* 11-18, juez de caras: su carta pide 88-100; con la franja del género caía fuera */, emocion: 'esperanza', caracterAnadido: 'emocion', lead: 'kalimba', bancos: { keys: 'epiano-pianet', pad: 'wt-pad-pulso', arp: 'pluck', strings: 'strings-ensemble' }, intencion: 'neutra', subgenre: 'chillout', bpm: [0.70, 1.00], energy: 1.00, intensity: 0.95, progression: 'modal' }, // 2026-10-30, GEMELA de balearic: bpm 98-110 (carta: «el tempo más alto»); balearic, el 4×4 lento de su carta
    ],
    // PALETA POR CARA (2026-10-21, mismo censo: 5 caras, 1 timbre; el tono de la guitarra sigue en
    // GUITAR_TONE_RANGES). quiet-loud = Gretsch limpia y órgano; sludge = dos eléctricas, pianet y pad
    // oscuro; garaje = clavinet; melancolico = jazz-box, acústica de acero, piano y cuerdas;
    // himno-sucio = órgano y pad vocal. Knob: CARAS_CON_PALETA = false.
    grungeFamily: [
      { name: 'quiet-loud', ultimaVuelta: { guitar_lead: ['picada'] } /* 12-26, juez: el último estribillo repetía el primero nota por nota; ahora pica las tenidas, como buzzsaw */, riffDeBajo: 'riff-grunge', intencion: 'visceral', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion',  lead: 'guitar-electric-clean', bassBank: 'bass-pick-kar', bancos: { guitar_rhythm: 'guitar-electric', keys: 'organ', synth_pad: 'pad' }, bpm: [0.35, 0.65], energy: 1.08, intensity: 1.12, progression: 'minor' },  // el vaivén quiet-loud del rock alternativo
      { name: 'sludge', drumVariant: 'sludge' /* 11-21: la batería de su carta (audit:bateria + arnés) */, riffDeBajo: 'riff-grunge', intencion: 'visceral', emocion: 'lamento', caracterAnadido: 'intencion,emocion',      lead: 'guitar-electric', bassBank: 'bass-finger-kar', bancos: { guitar_rhythm: 'guitar-electric', keys: 'epiano-pianet', synth_pad: 'wt-pad-oscuro' }, bpm: [0.00, 0.28], tempoPropio: { min: 50, max: 90 }, energy: 0.95, intensity: 1.05, progression: 'dark' },   // lodo lento
      { name: 'garaje', tempoPropio: { min: 124, max: 150 } /* 11-18, juez de caras: su carta pide 120-160; con la franja del género caía fuera */, riffDeBajo: 'riff-punk', intencion: 'visceral', emocion: 'osadia', caracterAnadido: 'intencion,emocion',      lead: 'guitar-electric', bassBank: 'bass-pick-kar', bancos: { guitar_rhythm: 'guitar-electric', keys: 'clavinet', synth_pad: 'pad' }, bpm: [0.50, 0.80], energy: 1.12, intensity: 1.10, progression: 'blues' },  // crudo y rápido
      { name: 'melancolico', emocion: 'tristeza', caracterAnadido: 'emocion', lead: 'guitar-electric-jazz', bassBank: 'bass-finger-kar', bancos: { guitar_rhythm: 'guitar-acoustic-steel', keys: 'piano-acoustic', synth_pad: 'strings-ensemble' }, intencion: 'intima', bpm: [0.20, 0.50], tempoPropio: { min: 60, max: 95 }, energy: 0.90, intensity: 0.95, progression: 'rockModal' },
      // HIMNO EN MAYOR (2026-12-25, juez de caras: CARTA-NO-CUMPLE armonía): su carta pide tónica mayor con bVII y salía en
      // frigio, la escala del género, con los cambios de la tabla común: el himno sonaba tan oscuro como el sludge. Mixolidio
      // y sus propios cambios (I, bVII y IV; el vi solo de paso en el puente), con la cadencia por el bVII y no por el V.
      // Toda rueda acaba en la tónica menos la del puente (con las ruedas abiertas solo 3 de 12 frases cerraban en I), y el
      // solo lleva la suya: la de la tabla del género trae bII y bIII, que chocan con la tercera mayor del himno.
      { name: 'himno-sucio', scale: 'mixolydian', dominanteDeLaCadencia: 10, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 0, 10, 0], [0, 10, 5, 0], [0, 5, 10, 0]], chorus: [[0, 10, 5, 0], [5, 10, 0, 0], [10, 5, 0, 0]], solo: [[0, 10, 5, 0], [0, 5, 10, 0]], bridge: [[5, 5, 10, 10], [9, 5, 10, 10]] }, riffDeBajo: 'riff-rock' /* el de grunge machaca la 2ª menor y el tritono: en mayor, 37 % de sus notas fuera de escala (juez: ROZA en guitarra y bajo) */, intencion: 'epica', emocion: 'himno', caracterAnadido: 'intencion,emocion', lead: 'guitar-electric-clean', bassBank: 'bass-electric', bancos: { guitar_rhythm: 'guitar-electric', keys: 'organ', synth_pad: 'wt-pad-vocal' }, bpm: [0.40, 0.70], energy: 1.05, intensity: 1.05, progression: 'rockClassic' },
    ],
    // METAL: familia propia (antes 'band' plana compartida con punk). thrash/doom/power/groove.
    // El timbre de guitarra ya lo da GUITAR_TONE_RANGES por género; esto aporta variedad
    // estructural por canción (tempo/energía/progresión). Progresiones ya seleccionables.
    metalFamily: [
    // TEMPO REAL POR CARA (2026-10-06): el rango del género pasó a 60-200 y cada franja se
    // recolocó para caer donde toca ese subgénero — doom 60-80 · groove y djent 101-124 ·
    // prog 101-150 · metalcore 120-150 · death melódico 130-171 · power 150-185 ·
    // thrash 159-200 · black 171-200. Antes el doom salía a 120-141: el doble.
    // PALETA POR CARA (2026-09-15, censo `npm run censo:caras`): nueve caras, dos timbres. Aquí
    // la guitarra NO es el eje —el metal es guitarra distorsionada por definición y cambiarla
    // sería falsear el género—, así que la diferencia va por el TECLADO, que es justo donde los
    // subgéneros de metal sí se separan y donde las nueve llevaban el mismo Hammond:
    //   · doom → órgano de iglesia bajo el riff lento.
    //   · black → teclado frío y medieval, su color desde el sinfónico noruego.
    //   · power → cuerda sinfónica (Rhapsody, Blind Guardian).
    //   · prog → Rhodes, el teclado del prog desde siempre.
    //   · djent → ambiente frío en el pad; metalcore → el sinte ancho del estribillo.
    // thrash, groove y melodic-death se quedan SIN color de teclado a propósito: son las tres
    // caras a las que un teclado les sobra, y el default (Hammond de fondo) ya las sirve.

      { name: 'thrash', emocion: 'furia', /* 11-04: bajado de [0.71,1.00] (159-200): «apelotonado, demasiado rápido» */ bateriaDb: 0, bomboDb: -6, presenciaKitDb: 8, fuerzaDelKit: { snare: 3.5, hihat: 1.41, ride: 1.41, crash: 1.41 } /* 11-06: platos +3 dB y caja 2,5→3,5 — frente a las 8 refs separadas SIN voz, 5,6-11 kHz thrash −21,3→−18,8 y groove −19,8→−17,2 (refs −18), 2,8-5,6 +0,7, bombo y cresta igual; la entrada de la tabla de convergencia no movía nada */, toqueDeCaja: { cuerpoDb: -2, chasquidoDb: 12, chasquidoColaDb: 1, suelo: 1, vaivenDb: 1.5 }, cajaApartaDb: -10, /* 11-01, también groove y metalcore: el total de batería era casi todo bombo; separada, caja y ataque −34 dB (refs −15/−21) y platos −25 */ caracterAnadido: 'emocion', subgenre: 'thrash', riffDeBajo: 'riff-thrash', intencion: 'visceral', drumVariant: 'thrash', bpm: [0.64, 0.80] /* 11-12: 116-150 → 133-164 («le falta fuerza, suena lento»; carta 160-240, el 11-04 a 159-200 era «apelotonado») → 150-172 con el skank siempre (el usuario: «dale»; el bombo a negras del skank deja más aire que la pared) */, energy: 1.20, intensity: 1.20, progression: 'tension' },
      { name: 'doom', scale: 'phrygian' /* 11-12, juez de caras: DESAFINADO 11 % — el riff machaca la b2 y la cara iba en menor natural (carta: menor/frigio con tritono) */, riffDeBajo: 'riff-doom', riffAMedioTiempo: true /* 11-12: su riff va en negras; a medio tiempo cada nota es una blanca que se deja sonar (carta: notas largas y graves, medido 2 %) */, intencion: 'hipnotica', emocion: 'lamento', caracterAnadido: 'intencion,emocion', bancos: { keys: 'pipe-organ' }, drumVariant: 'doom',   subgenre: 'doom-metal', bpm: [0.00, 0.14], energy: 0.95, intensity: 1.10, progression: 'dark' },
      { name: 'power', ultimaVuelta: { guitar_lead: ['picada'] } /* 12-26, juez (canción 3): el último estribillo no estrenaba nada; la solista lo pica a semicorcheas */, hermanos: { keys: ['pipe-organ', 'renaissance-organ'] } /* 12-18, lista de riesgo: cuerdas u órgano de catedral; fuera el Rhodes y el dark-chord */, tempoPropio: { min: 156, max: 190 } /* 11-18, juez de caras: su carta pide 150-200; con la franja del género caía fuera */, bomboDb: -6, presenciaKitDb: 8, fuerzaDelKit: { snare: 3.5, hihat: 1.41, ride: 1.41, crash: 1.41 }, toqueDeCaja: { cuerpoDb: -2, chasquidoDb: 12, chasquidoColaDb: 1, suelo: 1, vaivenDb: 1.5 }, cajaApartaDb: -10 /* 12-16, «a power le falta chispa»: la batería de thrash y groove (11-06, contra las refs separadas). Sin ella, contra las 8 refs de metal: brillo 1564 (refs 2541), 4 kHz −24,6 (−11,2), 8 kHz −27,8 (−18,2) y graves −2,6 (−5,3): el doble bombo a semicorcheas cargaba el grave y aplastaba los medios en el máster */, riffDeBajo: 'riff-power', emocion: 'himno', caracterAnadido: 'emocion', bancos: { keys: 'strings-ensemble' },  subgenre: 'power-metal', intencion: 'epica', drumVariant: 'doble-bombo-power' /* 11-21: era ['galope', 'pared'] y su carta pide «doble bombo continuo a semicorcheas» (12-16 golpes; daba 10): el galope lo llevan la guitarra y las cuerdas */, bpm: [0.50, 0.70] /* 11-12: 120-150 → 130-158 */ /* 11-04: «aceleradísimo»; era 150-185 */, energy: 1.14, intensity: 1.12, progression: 'epic' },
      { name: 'groove', intencion: 'visceral', emocion: 'agresividad', bajoDb: -2, bateriaDb: 0, bomboDb: -6, presenciaKitDb: 8, fuerzaDelKit: { snare: 3.5, hihat: 1.41, ride: 1.41, crash: 1.41 } /* 11-06: platos +3 dB y caja 2,5→3,5 — frente a las 8 refs separadas SIN voz, 5,6-11 kHz thrash −21,3→−18,8 y groove −19,8→−17,2 (refs −18), 2,8-5,6 +0,7, bombo y cresta igual; la entrada de la tabla de convergencia no movía nada */, toqueDeCaja: { cuerpoDb: -2, chasquidoDb: 12, chasquidoColaDb: 1, suelo: 1, vaivenDb: 1.5 }, cajaApartaDb: -10, caracterAnadido: 'intencion,emocion', subgenre: 'groove-metal', scale: 'phrygian' /* 11-12, juez: guitarra DESAFINADO 9 % — el riff contesta con la b2 */, riffDeBajo: 'riff-groove', drumVariant: ['medio-tiempo', 'pared'], bassBank: 'bass-pick-kar', bancos: { guitar_lead: 'guitar-electric', keys: 'dark-chord', synth_pad: 'wt-pad-oscuro' }, bpm: [0.29, 0.46], energy: 1.10, intensity: 1.12, progression: 'minor' },
      // AMPLIACIÓN 2026-08-30: metal tenía 4 caras para el género con más subestilos del rock.
      { name: 'black-metal', scale: 'phrygian' /* 11-12, juez: carta «menor y frigio»; bajo y guitarra rozaban un 7 % */, riffDeBajo: 'riff-black', drumVariant: 'blast', bancos: { keys: 'renaissance-organ' }, tecladoSostenido: true, intencion: 'visceral', emocion: 'furia', subgenre: 'metal', bpm: [0.79, 0.97] /* 11-12, juez de caras: 145-180 → 171-196 (carta 170-240; sonaba a 166) */, energy: 1.26, intensity: 1.22, progression: 'minor', bassBank: 'bass-electric' },   // tremolo continuo y blast: el muro helado        // riff picado a toda velocidad
      { name: 'prog-metal', riffDeBajo: 'riff-djent', drumVariant: ['pared', 'galope', 'medio-tiempo'], bancos: { keys: 'rhodes' }, intencion: 'epica', emocion: 'asombro', subgenre: 'metal', bpm: [0.29, 0.64], energy: 1.16, intensity: 1.12, progression: 'dark', bassBank: 'bass-electric' },      // riffs de compás impar y cambios de sección               // lentísimo y aplastante
      { name: 'melodic-death', riffDeBajo: 'riff-thrash', emocion: 'furia', caracterAnadido: 'emocion', intencion: 'epica', subgenre: 'metal', drumVariant: ['d-beat', 'blast'] /* 11-13, juez: la carta pide d-beat o blast; con el thrash rotaba al skank */, bpm: [0.50, 0.75] /* 11-12: 120-155 → 130-165 */, energy: 1.22, intensity: 1.16, progression: 'dark', bassBank: 'bass-electric' },                           // armonías gemelas de guitarra
      // METAL MODERNO (2026-08-31). El usuario preguntó a qué grupos debía sonar nuestro
      // metal: la respuesta era "al europeo de los 80-90" (thrash + death melódico), y le
      // faltaba lo que define al moderno. Estas dos lo traen, y su peso viene del registro
      // grave nuevo en REGISTRO_POR_GENERO_Y_ATRIL.metal, no de estirar el sample.
      { name: 'metalcore', riffDeBajo: 'riff-groove', ideaDelCuerpo: 'breakdown' /* 12-05, su carta: el breakdown en todas */, bateriaDb: 0, bomboDb: -6, presenciaKitDb: 8, fuerzaDelKit: { snare: 3.5, hihat: 1.41, ride: 1.41, crash: 1.41 } /* 11-06: platos +3 dB y caja 2,5→3,5 — frente a las 8 refs separadas SIN voz, 5,6-11 kHz thrash −21,3→−18,8 y groove −19,8→−17,2 (refs −18), 2,8-5,6 +0,7, bombo y cresta igual; la entrada de la tabla de convergencia no movía nada */, toqueDeCaja: { cuerpoDb: -2, chasquidoDb: 12, chasquidoColaDb: 1, suelo: 1, vaivenDb: 1.5 }, cajaApartaDb: -10, bancos: { synth_pad: 'supersaw' }, drumVariant: ['pared', 'medio-tiempo'], intencion: 'visceral', emocion: 'furia',   subgenre: 'metal', bpm: [0.43, 0.64], energy: 1.20, intensity: 1.18, progression: 'dark' },
      { name: 'djent', riffDeBajo: 'riff-djent', bancos: { synth_pad: 'darkpad' }, drumVariant: 'medio-tiempo',     intencion: 'visceral', emocion: 'asombro', subgenre: 'metal', bpm: [0.29, 0.46], energy: 1.18, intensity: 1.20, progression: 'tension' },
    ],
    // PUNK: familia propia. hardcore/melódico/oi/dirge.
    // PALETA POR CARA (2026-10-21, mismo censo: 7 caras, 2 timbres). La distorsión sigue en el tono de
    // género; cambia qué guitarra, qué teclado y qué colchón: melodic = piano y pad vocal; oi = coro
    // gritado; dirge = dos limpias y pad oscuro; post-punk = limpia con bajo melódico y sinte frío.
    // Knob: CARAS_CON_PALETA = false.
    punkFamily: [
      // TEMPO PROPIO DE CARA (2026-10-29, cartas de idioma docs/caras/cartas/rock.json): dirge, oi y post-punk no llegaban a su tempo real
      // dentro del rango de punk (dirge salía a 159-173 BPM; uno real va a 60-110). Igual power-balada (rock y hardrock) y melancolico/sludge de grunge.
      { name: 'hardcore', drumVariant: 'skank' /* 11-18, cartas de idioma: la batería de su carta */, riffDeBajo: 'riff-punk', estribilloACorcheas: true /* 12-05, su carta: corcheas sin aflojar */, emocion: 'furia', caracterAnadido: 'emocion', lead: 'guitar-electric', bassBank: 'bass-pick-kar', bancos: { guitar_rhythm: 'guitar-electric', keys: 'organ', synth_pad: 'pad' }, subgenre: 'hardcore-punk', intencion: 'visceral', bpm: [0.70, 1.00], energy: 1.20, intensity: 1.16, progression: 'tension' },
      { name: 'melodic', drumVariant: 'skank-y-backbeat' /* 11-18, cartas de idioma: la batería de su carta */, riffDeBajo: 'riff-punk', intencion: 'festiva', emocion: 'esperanza', caracterAnadido: 'intencion,emocion',  lead: 'guitar-electric-clean', bassBank: 'bass-pick-kar', bancos: { guitar_rhythm: 'guitar-electric', keys: 'piano-acoustic', synth_pad: 'wt-pad-vocal' }, subgenre: 'melodic-punk', bpm: [0.55, 0.85], energy: 1.10, intensity: 1.04, progression: 'rock' },
      { name: 'oi', drumVariant: 'oi-backbeat' /* 11-18, cartas de idioma: la batería de su carta */, riffDeBajo: 'riff-punk', intencion: 'festiva', emocion: 'himno', caracterAnadido: 'intencion,emocion',       lead: 'guitar-electric', bassBank: 'bass-pick-kar', bancos: { guitar_rhythm: 'guitar-electric', keys: 'organ', synth_pad: 'voz-coro' }, subgenre: 'oi-punk', bpm: [0.50, 0.80], tempoPropio: { min: 120, max: 160 }, energy: 1.12, intensity: 1.08, progression: 'rock' },
      { name: 'dirge', drumVariant: 'dirge' /* 11-18, cartas de idioma: la batería de su carta */, emocion: 'lamento', caracterAnadido: 'emocion',    lead: 'guitar-electric-clean', bassBank: 'bass-finger-kar', bancos: { guitar_rhythm: 'guitar-electric-clean', keys: 'organ', synth_pad: 'wt-pad-oscuro' }, subgenre: 'dirge-punk', scale: 'minor', intencion: 'intima', bpm: [0.20, 0.50], tempoPropio: { min: 60, max: 110 }, energy: 0.92, intensity: 1.02, progression: 'minor' },
      // DIRGE EN MENOR (2026-11-05, F2): la cara declara progresión menor y lamento, y el riff del bajo lo toca (1-♭6:
      // Mi-Do-Do-Do), pero la escala seguía en el mixolidio de punk, donde el Do no existe: FuerteEsAcorde convertía el
      // lamento en quintas (73 compases de 96). La escala la dice la cara.
      // AMPLIACIÓN 2026-08-30.
      { name: 'buzzsaw', ultimaVuelta: { guitar_lead: ['picada'] }, drumVariant: 'buzzsaw' /* 11-25, juez de caras: la batería de su carta */, riffDeBajo: 'riff-punk', lead: 'guitar-electric', bancos: { guitar_rhythm: 'guitar-electric', keys: 'epiano-pianet', synth_pad: 'pad' }, intencion: 'festiva', emocion: 'alegria', subgenre: 'punk', bpm: [0.70, 0.92], energy: 1.20, intensity: 1.12, progression: 'rockClassic', bassBank: 'bass-electric' },  // punk de tres acordes: downstroke sin tregua y estribillo pegadizo           // coreable, de tres acordes y a la calle
      { name: 'skate-punk', drumVariant: 'skank' /* 11-13, juez de caras: la batería de su carta */, riffDeBajo: 'riff-punk', estribilloACorcheas: true /* 12-25: guitarra y bajo pasaban de 8 ataques a 2 justo en el estribillo; el skate punk canta encima de las corcheas, no las suelta */, emocion: 'alegria', caracterAnadido: 'emocion', lead: 'guitar-electric-clean', bancos: { guitar_rhythm: 'guitar-electric', keys: 'organ', synth_pad: 'pad' }, intencion: 'festiva', subgenre: 'punk', bpm: [0.82, 1.00], energy: 1.24, intensity: 1.18, progression: 'pop', bassBank: 'bass-electric' },                              // rápido y melódico, estribillo en mayor
      // POCOS ACORDES O PEDAL (2026-12-25, juez de caras: CARTA armonía, 3-4 raíces en todas las secciones). Su carta pide
      // menor con uno o dos acordes por sección: sonaban los cambios comunes del punk más la cadencia formal. Ruedas de
      // dos raíces y `esVamp`, que quita la cadencia y el acorde de sorpresa.
      { name: 'post-punk', ultimaVuelta: { guitar_lead: ['picada'] }, esVamp: true, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 0, 0, 0], [0, 0, 10, 10], [0, 0, 8, 8]], chorus: [[0, 8, 0, 8], [0, 10, 0, 10], [5, 0, 5, 0]], bridge: [[8, 8, 10, 10], [5, 5, 5, 5]], solo: [[0, 0, 10, 10]] }, drumVariant: 'postpunk-motorik' /* 11-14, juez de caras: la batería de su carta */, lead: 'guitar-electric-clean', bancos: { guitar_rhythm: 'guitar-electric-clean', keys: 'pad', synth_pad: 'wt-pad-oscuro' }, intencion: 'intima', emocion: 'nostalgia', subgenre: 'punk', bpm: [0.35, 0.62], tempoPropio: { min: 110, max: 160 }, energy: 0.98, intensity: 0.96, progression: 'minor', bassBank: 'bass-finger-kar' },        // anguloso y frío: el bajo lleva la melodía
    ],
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; cinco caras sin un solo timbre propio). Knob: CARAS_CON_PALETA = false.
    funkrockFamily: [
      // EL VAMP DE UN ACORDE (2026-12-25, juez de caras: CARTA armonía, 4-5 raíces por sección). La carta de groove-uno
      // es un solo acorde durante 4-8 compases y la de fiesta-funk el vaivén I7-IV7; las dos tocaban los cambios comunes
      // del género con la cadencia formal encima. Ruedas de una o dos raíces y `esVamp`, como classic-funk.
      { name: 'groove-uno', remateDeFrase: 'funk' /* 12-25, juez: el último estribillo del bajo no traía nada nuevo (28 compases) */, esVamp: true, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 0, 0, 0]], chorus: [[0, 0, 5, 5], [5, 5, 0, 0]], bridge: [[5, 5, 5, 5], [10, 10, 0, 0]], solo: [[0, 0, 0, 0]] }, rascadoASemicorcheas: true /* 12-06, juez de caras: la guitarra rascada a semicorcheas de su carta (guitarra-del-riff.js) */, riffDeBajo: 'riff-funkrock', intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion',  bancos: { keys: 'clavinet', pad: 'rhodes', guitar_lead: 'guitar-electric', brass: 'trumpet-stac', guitar_rhythm: 'guitar-electric-clean' }, bpm: [0.35, 0.65], energy: 1.05, intensity: 1.05, progression: 'disco' },  // el One
      { name: 'fuzz-funk', riffDeBajo: 'riff-funkrock', intencion: 'visceral', emocion: 'osadia', caracterAnadido: 'intencion,emocion',   bancos: { keys: 'organ', pad: 'wt-pad-oscuro', guitar_lead: 'guitar-electric', brass: 'sax-tenor', guitar_rhythm: 'guitar-electric' }, bpm: [0.45, 0.75], energy: 1.12, intensity: 1.10, progression: 'blues' },
      { name: 'slow-burn', tempoPropio: { min: 78, max: 96 } /* 11-18, juez de caras: su carta pide 70-100; con la franja del género caía fuera */, emocion: 'deseo', caracterAnadido: 'emocion', bancos: { keys: 'rhodes', pad: 'organ', guitar_lead: 'guitar-electric-jazz', brass: 'trombone', guitar_rhythm: 'guitar-electric-clean' }, bassBank: 'bass-finger-kar', intencion: 'intima',   bpm: [0.05, 0.35], energy: 0.90, intensity: 0.95, progression: 'minor' },
      { name: 'fiesta-funk', esVamp: true, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 0, 5, 5], [0, 5, 0, 5]], chorus: [[5, 5, 0, 0], [0, 5, 0, 5]], bridge: [[5, 5, 5, 5]], solo: [[0, 0, 5, 5]] }, riffDeBajo: 'riff-funkrock', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { keys: 'clavinet', pad: 'fm-brass-80s', guitar_lead: 'guitar-electric-clean', brass: 'trumpet-stac', guitar_rhythm: 'guitar-electric-clean' }, bpm: [0.60, 0.95], energy: 1.15, intensity: 1.10, progression: 'funkHouse' },
      { name: 'stadium', riffDeBajo: 'riff-funkrock', emocion: 'himno', caracterAnadido: 'emocion', bancos: { keys: 'piano-acoustic', pad: 'supersaw', guitar_lead: 'guitar-electric', brass: 'french-horn', guitar_rhythm: 'guitar-electric' }, bassBank: 'bass-pick-kar', intencion: 'epica',     bpm: [0.40, 0.70], energy: 1.08, intensity: 1.06, progression: 'heroic' },
    ],
    // El TRÍO CLÁSICO deja de ser clon (compartían 6 recetas): cada uno con su
    // dramaturgia — classical se queda classicalFamily (cámara), orchestral el
    // sinfonismo, cinematic la tensión/épica de banda sonora.
    // PALETA POR CARA (2026-10-21, mismo censo: 1 timbre para todas). Cada cara cambia de atril:
    // tutti = violín, trompas en swell y timbales; adagio = cello, sordinas y arpa; scherzo = flauta,
    // pizzicato, trompeta picada y xilófono; marcha = trompeta y trombón; nocturno = viola y piano.
    // Knob: CARAS_CON_PALETA = false.
    orchestralFamily: [
      { name: 'tutti-epico', intencion: 'epica', emocion: 'himno', caracterAnadido: 'intencion,emocion',    lead: 'violin', bancos: { brass: 'french-horn-swell', winds: 'clarinet', keys: 'piano-acoustic', perc: 'timpani' }, bpm: [0.50, 0.85], energy: 1.15, intensity: 1.12, progression: 'epic' },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 91 BPM y su carta pide 55-76: un adagio de verdad; el rango orquestal (88-120) no lo dejaba bajar. La franja bpm se lee dentro de ese rango.
      { name: 'adagio', fraseo: 'sostenido', emocion: 'lamento', caracterAnadido: 'emocion', lead: 'cello', bancos: { strings: 'violin-sord', winds: 'transverse-flute', brass: 'french-horn', keys: 'harp' }, intencion: 'intima',         tempoPropio: { min: 55, max: 76 }, bpm: [0.00, 0.25], energy: 0.75, intensity: 0.80, progression: 'ethereal' },   // 11-03: travesera en las maderas (la dulce solo existe de 72 arriba)
      { name: 'scherzo', hermanos: { strings: [], instrument: [] } /* 12-18, lista de riesgo: el pizzicato ES el scherzo; salía chelo o sordina en 22/40 */, tempoPropio: { min: 160, max: 176 } /* 11-30, juez de caras: su carta pide presto (negra 160-200); a 113 era un allegretto, el rango orquestal (88-120) no lo dejaba subir */, lead: 'transverse-flute', bancos: { instrument: 'xylophone' /* 12-27, juez (tres canciones): su carta pide el xilófono; la segunda voz era otra flauta, igual que el solista */, strings: 'violin-pizz', winds: 'clarinet', brass: 'trumpet-stac', keys: 'celesta' }, intencion: 'festiva',        bpm: [0.65, 1.00], energy: 1.05, intensity: 1.00, progression: 'uplifting' },   // 11-03: celesta en keys: el xilófono no hace acordes
      { name: 'marcha-heroica', metalesEnBloque: true /* 12-26, juez de caras: trombón con la trompeta en ≥70 % de compases (daba 48 %); ver seccion-de-metales.js */, tempoPropio: { min: 109, max: 119 } /* 11-18, juez de caras: su carta pide 108-120; con la franja del género caía fuera */, intencion: 'epica', emocion: 'esperanza', caracterAnadido: 'intencion,emocion', lead: 'trumpet', bancos: { brass: 'trombone', strings: 'strings-ensemble', winds: 'clarinet', keys: 'piano-acoustic', perc: 'timpani' }, bpm: [0.40, 0.70], energy: 1.10, intensity: 1.08, progression: 'modal' },
      { name: 'nocturno-orq', laBlancaCamina: true /* 12-27, juez (dos canciones): SALTARINA, 32-40 % de paso, y la viola repetía la misma blanca; como clásica oscuro */, fraseo: 'sostenido' /* 11-30, juez de caras: su carta pide notas largas (≥4 pasos en la mitad o más) */, lead: 'viola', bancos: { keys: 'piano-acoustic', strings: 'cello', winds: 'transverse-flute', brass: 'french-horn' }, intencion: 'intima',   bpm: [0.20, 0.80], tempoPropio: { min: 60, max: 75 }, energy: 0.85, intensity: 0.90, progression: 'minor' },   // 11-03: travesera en las maderas (la dulce solo existe de 72 arriba)
    ],
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; tensión, lamento y batalla iban al mapa entero). Knob: CARAS_CON_PALETA = false.
    cinematicFamily: [
      { name: 'tension-creciente', ostinatoDeCuerda: 'corcheas', ostinatoEnPedal: true, hermanos: { strings: [] } /* 11-26, juez: ostinato spiccato sobre la tónica; el spiccato es su firma, no se presta */, intencion: 'hipnotica', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion', lead: 'violin-trem', cantaPorGrados: true, fraseo: 'sostenido', laBlancaCamina: true, registroDelLead: 24 /* 12-26, juez (3 canciones): su carta es el trémolo de violín agudo en notas tenidas, y cantaba en 41-63 a saltos; el chelo prestado queda fuera porque es el del ostinato */, bancos: { strings: 'violin-spic', winds: 'clarinet', brass: 'french-horn', keys: 'piano-acoustic', pad: 'wt-pad-oscuro' }, bpm: [0.25, 0.55], energy: 0.95, intensity: 1.05, progression: 'tension' },   // 11-03: ostinato de violines en spiccato: el atril de strings es de violín y el chelo sonaba en su techo
      // +xilófono (2026-09-17): el banco estaba en cuatro paletas sin sonar nunca y el ostinato de
      // xilófono es idioma de cine (el motor que no para). Va en `instrument`, no en el solista.
      { name: 'pulso-ostinato', ostinatoDeCuerda: 'corcheas', scale: 'phrygian', hermanos: { strings: [] } /* 11-26, juez: ostinato de pizzicato que no para, menor oscuro (salía dórico; en eólico la melodía saltaba: SALTARINA 46 %; frigio, el modo del ostinato de cine, limpio) */, intencion: 'visceral', emocion: 'misterio', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'xylophone', strings: 'violin-pizz', winds: 'french-horn', brass: 'trombone', pad: 'wt-pad-pulso' },    bpm: [0.45, 0.75], energy: 1.05, intensity: 1.08, progression: 'dark' },   // el motor del ostinato de cine épico moderno
      { name: 'lamento-epico', ultimaVueltaDelBajo: ['color'] /* 12-26, juez: 36 compases del mismo bajo al final */, motivoQueCae: true, hermanos: { pad: [] } /* 12-18, lista de riesgo: el lamento ES el coro; salían pads de sinte en 23/40 */, cantaPorGrados: true, laBlancaCamina: true /* 12-26, juez (canciones 4 y 5): SALTARINA; la nota tenida puede ser apoyatura */, fraseo: 'sostenido' /* 11-26, juez de caras: SALTARINA 42 %; por grados, el fraseo sostenido ya no salta */, scale: 'minor' /* 11-18, juez de caras: su carta pide modo menor y salía dórico. Probado también fraseo 'sostenido' para la línea larga (≥6 pasos de media; da 4,5): alarga, pero el chelo pasa a ir a saltos (25 % de paso), lo contrario de un lamento → no se pone. Probado también un fraseo propio de blancas y negras en orchestral-melody.js: la media apenas sube (otras etapas vuelven a rellenar: 3,1-3,5 notas por compás) y en una de dos canciones el paso baja a 36 % → retirado */, intencion: 'epica', emocion: 'tristeza', caracterAnadido: 'intencion,emocion',     lead: 'cello', leadsAfines: ['violin-sord'], bancos: { strings: 'violin-sord', winds: 'french-horn-swell', brass: 'french-horn', keys: 'piano-acoustic', pad: 'voz-coro' }, bpm: [0.05, 0.35], energy: 0.85, intensity: 0.92, progression: 'minor' },
      // +campanas tubulares (2026-09-17): solo sonaban en una cara de fusión; el asombro de cine es su sitio.
      { name: 'asombro', melodiaSobreLosCambios: 'maravilla' /* 12-25, juez de caras: su carta pide el salto de 6.ª u 8.ª arriba y daba 1-3 %; ver melodia-sobre-los-cambios.js */, registroDelLead: 26 /* 11-26, juez de caras: la celesta cantaba en el registro del chelo (media 64, su carta pide ≥76) */, hermanos: { keys: [] } /* 11-20, juez de caras: las campanas tubulares son su firma y sonaba el piano */, emocion: 'asombro', caracterAnadido: 'emocion', bancos: { keys: 'tubular-bells', strings: 'strings-ensemble', winds: 'transverse-flute', brass: 'french-horn-swell', pad: 'wt-pad-vocal' }, lead: 'celesta', leadsAfines: ['harp'], intencion: 'intima',           bpm: [0.15, 0.45], energy: 0.90, intensity: 0.90, progression: 'maravilla', progresionPropia: true, cambiosDeFuera: [0, 2, 0, 7, 9, 2, 7, 0], scale: 'lydian' /* 12-24: su carta, lidio con el II mayor; tocaba I-iii-vi-IV en mayor. Los cambios son la misma maravilla, desde el primer compás */ }, // wonder/descubrimiento · 11-03: travesera en las maderas: la dulce soprano solo existe de 72 arriba
      { name: 'batalla', melodiaSobreLosCambios: 'fanfarria' /* 12-25, juez de caras: su carta pide fanfarria de 4.ª y 5.ª; saltaba por terceras */, ostinatoDeCuerda: 'semicorcheas', hermanos: { strings: [] } /* 11-26, juez: ostinato spiccato en semicorcheas; heredaba el pizzicato de pulso-ostinato */, intencion: 'visceral', emocion: 'epica', caracterAnadido: 'intencion,emocion',           lead: 'trumpet', leadsAfines: ['french-horn'], bancos: { strings: 'violin-spic', winds: 'french-horn', brass: 'trombone', keys: 'piano-acoustic', pad: 'pad' }, bpm: [0.55, 0.90], energy: 1.18, intensity: 1.15, progression: 'heroic', scale: 'major', cambiosDeFuera: [0, 8, 10, 0, 5, 8, 10, 0], calidadesDeFuera: { 8: 'maj7', 10: 'maj7' } /* 12-24: su carta, «mayor heroico con bVI y bVII mayores»; los aplastaba el ajuste a la escala */ },   // 11-03: ostinato de violines en spiccato: el atril de strings es de violín y el chelo sonaba en su techo
      // PLAY DEAD (2026-09-25, la cantante islandesa con un compositor de cine, banda sonora de los 90): la
      // orquesta de cine sobre un beat de trip-hop lento — la única cara de cinematic con batería
      // de Bristol debajo (`tripHopLento`, soloPorCara) y sub en vez de tuba. Menor armónica para el
      // color de cine de espías de la melodía; la voz de formantes canta (no es la cantante, pero canta). Reparto: la
      // cuerda sola abre, la voz entra con el beat y la cuerda, los metales crecen en el build y
      // el clímax es de la orquesta entera; el piano solo tiene el break.
      {
        name: 'orquesta-y-beat-lento', intencion: 'epica', emocion: 'tristeza', drumVariant: 'tripHopLento', grooveUnico: true,
        leadPool: ['voz-ah'], bassBank: 'sub', scale: 'harmonicMinor',
        bpm: [0.20, 0.40], energy: 1.00, intensity: 1.02, progression: 'dark',
        planDeCapas: {
          intro:  { off: ['lead', 'brass', 'winds', 'keys', 'instrument', 'perc'], spotlight: 'strings' },
          groove: { off: ['brass', 'winds', 'keys', 'instrument', 'perc'], spotlight: 'lead' },
          build:  { off: ['winds', 'keys', 'lead'], spotlight: 'strings' },
          peak:   { off: ['winds', 'keys'], spotlight: 'lead' },
          // El piano tiene su momento solo aquí: en el clímax arpegiaba 13 notas por compás y tapaba la orquesta.
          break:  { off: ['lead', 'brass', 'winds', 'perc', 'instrument'], spotlight: 'keys' },
          outro:  { off: ['lead', 'brass', 'winds', 'keys', 'instrument', 'perc'], spotlight: 'strings' },
        },
      },
    ],
    // GOSPEL: las cuatro caras de un servicio. La forma del género es el CRESCENDO —se
    // empieza recogido y se acaba con todo el mundo de pie—, así que las caras se reparten
    // ese arco en vez de ser cuatro variaciones del mismo sitio.
    // OJO: estas caras NO llevan `progression`. En un género de BANDA ese campo es
    // decorativo —lo dice el guardián de progresiones y lo confirmó el barrido de 08-22—:
    // la armonía la deciden las tablas de band-composer, no la receta. Escribirlo daría la
    // falsa impresión de que cada cara cambia de acordes cuando no lo hace.
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; las cuatro caras sin timbre propio). Knob: CARAS_CON_PALETA = false.
    gospelFamily: [
      { name: 'coro-domingo', lead: 'organ', leadsAfines: ['sax'], bancos: { chords: 'piano-acoustic', pad: 'organ', strings: 'voz-coro', brass: 'trumpet' }, intencion: 'intima', emocion: 'esperanza', subgenre: 'gospel', bpm: [0.10, 0.40], energy: 0.88, intensity: 0.90 },
      { name: 'balada-hammond', tresillo: 0.9 /* 11-21, carta: balada ternaria (swing 65-100 %); sonaba a corcheas rectas (52 %) */, tempoPropio: { min: 56, max: 72 } /* 11-18, juez de caras: su carta pide 50-75; con la franja del género caía fuera */, lead: 'sax', leadsAfines: ['organ'], bancos: { chords: 'rhodes', pad: 'organ', strings: 'strings-ensemble', brass: 'trombone' }, intencion: 'intima', emocion: 'nostalgia', subgenre: 'gospel', bpm: [0.00, 0.30], energy: 0.82, intensity: 0.86 },
      { name: 'marcha-victoria', scale: 'major' /* 11-20, juez de caras: la marcha triunfal es mayor y salía mixolidia (séptima menor) */, lead: 'trumpet', leadsAfines: ['sax'], bancos: { chords: 'piano-acoustic', pad: 'organ', strings: 'voz-coro', brass: 'trombone' }, intencion: 'epica', emocion: 'alegria', subgenre: 'gospel', bpm: [0.45, 0.75], energy: 1.08, intensity: 1.05 },
      // El shout es el final: tempo arriba, todo el mundo tocando, y la armonía más simple
      // que en el resto del tema (cuando la iglesia entera canta, no hay sitio para sutilezas).
      { name: 'shout', esVamp: true, acordesSinSustituir: true, progresionesDeBanda: { verse: [[0, 0, 0, 0], [0, 0, 5, 5]], chorus: [[0, 0, 5, 5], [5, 5, 0, 0]], bridge: [[5, 5, 5, 5]], solo: [[0, 0, 0, 0]] } /* 12-25, juez de caras: su carta, el órgano machacando un acorde de séptima (≤2 raíces por 4 compases); sonaban 3 con la cadencia formal */, tempoPropio: { min: 135, max: 160 } /* 11-13, juez de caras: su carta */, lead: 'sax-tenor', leadsAfines: ['trumpet'], bancos: { chords: 'piano-acoustic', pad: 'organ', strings: 'voz-coro', brass: 'trumpet-stac' }, bassBank: 'bass-finger-kar', intencion: 'epica', emocion: 'alegria', subgenre: 'gospel', bpm: [0.70, 1.00], energy: 1.18, intensity: 1.12 },
    ],
    // COUNTRY: del bar al porche. Tres caras bien separadas en tempo, que es lo que de
    // verdad distingue un honky-tonk de una balada de carretera.
    countryFamily: [
      // EL SOLISTA DE CADA CARA (2026-09-13): las cuatro sonaban con la misma Telecaster. El twang
      // eléctrico es el solista del bar (honky-tonk) y del outlaw, pero en el bluegrass no hay
      // eléctrica —fiddle, banjo y mandolina— y la balada de carretera se la lleva el fiddle
      // lloroso. El banjo sigue de color en `instrument` en las cuatro.
      // …Y CADA CARA SU COLOR (`bancos`, 2026-09-14). Con solista propio las cuatro seguían al
      // 0,987: quienSono enseñó que las cuatro tocaban con LAS MISMAS pistas y la misma densidad
      // —banjo incluido, 20/23 golpes, también en la balada—. Primer intento: callar capas por
      // cara (`capasFuera`). Medido y REVERTIDO: quitar no separa, IGUALA (7,3 % desde 8,0 %, y
      // honky-tonk↔outlaw se acercaron de 0,919 a 0,934), porque cada cara se queda en el mismo
      // esqueleto de acordes+bajo+batería. Lo que separa es SUSTITUIR: que `instrument` traiga un
      // color distinto en cada cara, que es lo que de verdad distingue a estas cuatro bandas —
      // el piano de bar del honky-tonk (rock and roll y slip-note), el órgano cálido de la balada,
      // el banjo que ES el bluegrass, y la guitarra de nylon del outlaw (la "Trigger" de Willie).
      // EL PEDAL STEEL (2026-09-24, oído: «country tiene instrumentos pero no identidad»): el sonido que
      // más dice country y que no existía — ahora es la cuerda física `cuerda-pedal-steel` (entra
      // deslizando, crece con el pedal de volumen, vibra lento). Ocupa el `pad` que tocaba el órgano en
      // tres de las cuatro caras: los colchones que crecen de la balada y los rellenos del bar. En el
      // bluegrass no: allí la barra la toca el dobro y el pad es el chop de la mandolina.
      { name: 'honky-tonk', scale: 'major', progresionesDeBanda: { verse: [[0, 0, 5, 0], [0, 5, 7, 0], [0, 0, 7, 7]], chorus: [[5, 0, 7, 0], [5, 5, 0, 7]], bridge: [[5, 5, 0, 0], [7, 7, 0, 0]] }, acordesSinSustituir: true /* 12-06, juez de caras: su carta, I-IV-V mayor; salía en mixolidio y con cinco raíces */, intencion: 'festiva', emocion: 'alegria', subgenre: 'country', lead: 'guitar-electric-clean', leadsAfines: ['violin'], bancos: { instrument: 'piano-acoustic', pad: 'cuerda-pedal-steel' }, bpm: [0.60, 0.95], energy: 1.10, intensity: 1.04, drumVariant: 'tren' },
      // EL SILBIDO (2026-10-28): la balada y el outlaw lo traen de solista en alguna vuelta (leadsAfines), no en cada
      // canción — la tonada silbada del que va solo por la carretera. Es síntesis (VozFormante.silbar), sin muestras.
      { name: 'balada-carretera', scale: 'major' /* 11-30, juez de caras: su carta, mayor con I-IV-V; salía mixolidio */, bassBank: 'bass-finger-kar', intencion: 'intima', emocion: 'nostalgia', subgenre: 'country', lead: 'violin', leadsAfines: ['guitar-electric-clean', 'silbido'], bancos: { instrument: 'organ', pad: 'cuerda-pedal-steel' }, bpm: [0.20, 0.70], tempoPropio: { min: 60, max: 85 }, energy: 0.84, intensity: 0.88, drumVariant: 'balada' },
      // BLUEGRASS COMO ES (2026-09-24, oído: «country tiene instrumentos pero no identidad»): sin
      // batería y sin órgano. El pulso lo llevan el contrabajo, el boom-chick de la guitarra y el CHOP
      // de la mandolina en 2 y 4 —acorde seco y ahogado—, que aquí toca el ukelele (no hay banco de
      // mandolina) en la pista del colchón. No es "callar capas" (lo revertido el 09-14): se SUSTITUYE
      // el baterista y el órgano por lo que en un bluegrass hace su trabajo.
      // A LA BLANCA Y EN MAYOR (2026-10-11): el fiddle toca tonadas de old-time (fiddle-de-bluegrass.js), corchea =
      // 2 pasos como el reel celta; un breakdown va a ~110-128 la blanca (techo de tempo de cara, hasta 260).
      // Las tonadas del banco están en mayor.
      { name: 'bluegrass', toqueDelBajo: [] /* 12-25, juez de caras: su carta pide el contrabajo en 1 y 3 (≥80 % de compases) y en la canción 2 el toque de la canción le quitaba el 1 (51 %); sin batería el contrabajo es el pulso y no se adorna. Con ['color'] seguía en el 51 % */, tempoPropio: { min: 192, max: 208 } /* 12-06, juez de caras: su carta pide 192-208 y sonaba a 231; va en la dirección del 11-10 («tan rápido que las notas salen mal») */, scale: 'major', intencion: 'festiva', emocion: 'danza', subgenre: 'country', lead: 'violin', leadsAfines: ['guitar-electric-clean'], bancos: { instrument: 'banjo', pad: 'ukulele' }, colchon: 'chop', bpm: [0.00, 0.50] /* 2026-11-10: de 247-256 a 220-238 — «suena tan rápido que las notas e instrumentos salen mal»; el jam de fiddle va a 105-120 a la blanca */, energy: 1.14, intensity: 1.08, drumVariant: 'sin-bateria' },
      // CAJÚN Y WESTERN SWING (2026-10-13, el usuario tras comparar con «30 Different Fiddle Styles»: «dale a las caras
      // nuevas de cajún y western swing»). CAJÚN: el fiddle y el acordeón de Luisiana a dúo, contrabajo y batería
      // sencilla, en two-step; el fiddle toca tonadas con el motor del bluegrass (fiddle-de-bluegrass.js: shuffle,
      // dobles cuerdas, deslizamientos) y el acordeón la MISMA tonada a su lado.
      // TEMPO (2026-10-13, «suenan como acelerados»): nació a 216-248 contado a la blanca como el reel, pero el two-step
      // de baile va a 140-175 a la negra: a 243 el chun-chun de guitarra y bajo corría al doble de lo que se baila.
      { name: 'cajun', tempoPropio: { min: 140, max: 176 }, scale: 'major', intencion: 'festiva', emocion: 'danza', subgenre: 'country', lead: 'violin', bancos: { instrument: 'accordion-real', pad: 'guitar-acoustic-steel' }, colchon: 'chop', bpm: [0.60, 0.95], energy: 1.12, intensity: 1.08, bassBank: 'upright-bass' },   // 11-03: colchon chop: la guitarra hace el chank en 2 y 4, no un colchón
      // WESTERN SWING: fiddle que canta con vibrato, pedal steel y piano, contrabajo; corcheas en SWING de
      // tresillo (get-step-timing lo da a esta cara como al jazz) y un tempo de baile de 150-190.
      // WESTERN SWING a 120-165 con su batería de swing (2026-10-13, «el resto de instrumentos acelerados»: a 150-190
      // con la caja de tren del sorteo corría).
      { name: 'western-swing', empujeDelBajo: false /* 11-21: su carta, two-beat en 0 y 8 */, tempoPropio: { min: 120, max: 165 }, drumVariant: 'swing', swing: 0.55, tresillo: 0.75 /* 11-20, juez de caras: el swing de baile se quedaba en 58,6 % (el techo de `swing`); como jazz:swing */, scale: 'major', intencion: 'festiva', emocion: 'alegria', subgenre: 'country', lead: 'violin', bancos: { instrument: 'piano-acoustic', pad: 'cuerda-pedal-steel' }, bpm: [0.30, 0.80], energy: 1.04, intensity: 1.02, bassBank: 'upright-bass' },
      { name: 'outlaw', bassBank: 'upright-bass', intencion: 'intima', emocion: 'melancolia', subgenre: 'country', lead: 'guitar-electric-clean', leadsAfines: ['violin', 'silbido'], bancos: { instrument: 'guitar-classical', pad: 'cuerda-pedal-steel' }, bpm: [0.35, 0.65], energy: 0.96, intensity: 0.98 },
    ],
    // RNB: todo lento y de noche. Aquí las caras no se separan por tempo sino por COLOR
    // armónico, que es donde el R&B se juega su identidad.
    // UN SOLISTA POR CARA (2026-09-23, censo:caras: las 3 caras de rnb declaraban el mismo timbre).
    // quiet storm = el piano eléctrico CP80 de las baladas de los 80; slow jam = piano de balada;
    // neo-soul sigue sorteando (rhodes y sax ya son de chords y brass: como lead doblarían timbre).
    rnbFamily: [
      { name: 'quiet-storm', toqueDelBajo: [] /* 12-06, juez de caras: el bajo que canta de su carta (figuraDelBajoPorCara), sin fantasmas entre las notas largas */, bassBank: 'bass-finger-kar', lead: 'epiano-cp80', leadsAfines: ['piano-acoustic'], intencion: 'intima', emocion: 'nostalgia', subgenre: 'rnb', bpm: [0.00, 0.28], energy: 0.80, intensity: 0.84 },
      { name: 'neo-soul', bassBank: 'bass-finger-kar', intencion: 'intima', emocion: 'esperanza', subgenre: 'rnb', bpm: [0.25, 0.55], energy: 0.92, intensity: 0.94 },
      { name: 'slow-jam', drumVariant: 'slow-jam-noventas', charlesDeIdioma: true, bassBank: 'fm-bass-lately', toqueDelBajo: [] /* 11-21: su carta — charles de los 90 a semicorcheas y el bajo de sinte largo y redondo */, lead: 'piano-acoustic', leadsAfines: ['epiano-cp80'], intencion: 'intima', emocion: 'melancolia', subgenre: 'rnb', bpm: [0.10, 0.40], energy: 0.86, intensity: 0.88 },
    ],
    // TEMPO ESCALONADO (2026-10-03, el usuario dice sí a abrir house a 118-128). La bolsa saca primero las caras
    // duras y, con 120-124 y las franjas solapadas, las cinco primeras canciones salían a 122-123 (MISMO-TEMPO).
    // Ahora cada cara tiene su sitio: lo suave abajo (deep ~119, soulful ~120, classic ~121), la fiesta en medio
    // (soulful-house, disco, garage, jackin ~122-124) y lo duro arriba (progressive ~125, dark ~126, peak ~127).
    houseFamily: [
      // subgenre hs-* (2026-08-23): clave ÚNICA para el bloque HOUSE de recipeSpaceShape
      // (las caras sin subgenre solo recibían el regex genérico por nombre — casi inaudible).
      // `swing` POR CARA (2026-10-11, swingIdiomaticoDelGenero): todas mecían a 0,18 (~52,7 % de MPC, tímido).
      // De casi recto (progressive 0,06, peak/disco 0,10) a arrastrado (jackin 0,32, uk-garage 0,34 ≈ 55 %).
      // uk-garage además vive a SU tempo (130-136, no el 118-128 de house), con el bombo roto (garageRoto) y swing 0,46 (10-30, carta 56-62 % MPC).
      // `scale` en las caras de progresión MAYOR (2026-10-11, «¿me suenan todas con la misma emoción melancólica,
      // tristona?»): el pool de house es solo menor (minor/dorian/minorPentatonic) y ESCALA_SEGUN_PROGRESION está
      // apagado, así que I-IV-vi-V sonaba i-iv-VI-v. classic/soulful/soulful-house/disco-house → major; uk-garage
      // (I-IV-I-V) → dorian: tónica menor con el IV mayor, el color del garage. Las menores lo son a propósito.
      // `arco: 'apoteosico'` (2026-10-11, «momentos apoteósicos… frenéticos… sin romper el house»): peak, progressive y
      // jackin dejan el arco paciente por uno de breakdown hondo, build frenético y drop final más alto (get-macro-phase-profile).
      // MENOS RECITAL DE PIANO (2026-10-13, el usuario: «lo sigo escuchando poco moderno… mucho piano, parece un recital de
      // piano más que house… poco sonido electrónico de líder o de composición… les falta calidez y arriesgar un poco»).
      // Siete de diez caras llevaban piano/Rhodes de solista o de acordes, y casi todas piano de solista alternativo.
      // Ahora: ningún solista de piano; Rhodes SOLO en los acordes de soulful-house (house gospel, su seña). El calor lo
      // ponen los pads y el wt-lead (2 voces, detune suave); el riesgo, jackin con 303 (acid + acid-stab: el acid house
      // de Chicago). Levanta el veto de 09-23 («no cambiar timbres de house sin preguntar»): lo pide el usuario.
      // EL STAB JUNO (2026-10-14, house «rústico»): classic, soulful, soulful-house y disco-house, las caras que vienen
      // del disco y del garage de Nueva York, tocan el stab con `juno-stab`: sierra+pulso+sub, filtro de escalera y el
      // chorus del Juno, fabricado offline (scripts/build/generar-juno-stab.py) porque en directo no cabe. Las caras
      // duras siguen con su supersaw y deep con su dark-chord. Knob: JUNO_STAB = false → el pluck de antes.
      // `fraseo: 'onda'` (2026-10-11, «más en onda que en partículas… frases más largas»): peak y progressive cantan con
      // notas largas (electronic-melody), acordes TENIDOS en supersaw en vez de pluck a golpes, y progressive con wt-lead.
      { name: 'deep', variantesDeBateria: ['variantA', 'hatsShuffle', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.26, formaCancion: 'warmup-set', bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'pad', arp: 'pluck' }, hermanos: { chords: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, intencion: 'intima', subgenre: 'hs-deep', lead: 'wt-lead', leadsAfines: ['lead'], bpm: [0.00, 0.20], energy: 0.85, intensity: 0.88, progression: 'deepHouse', stab: { pasos: [2, 10], dur: 3, septima: true } },
      { name: 'classic', variantesDeBateria: ['chicagoClasico', 'variantA', 'bajoSaltarin'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', scale: 'major', swing: 0.18, formaCancion: 'deep-house-journey', bancos: { synth_stab: 'juno-stab', pad: 'pad', chords: 'wt-stab-synthwave', arp: 'pluck' }, subgenre: 'hs-classic', lead: 'lead', leadsAfines: ['wt-lead'], bpm: [0.20, 0.40], energy: 1.00, intensity: 1.00, progression: 'houseVamp', stab: { pasos: [2, 6, 10, 14], dur: 0.8, septima: false } },
      // CARTAS DE IDIOMA (10-29): el shuffle de soulful/soulful-house (0,24 ≈ 53,6 % MPC) no llegaba al 54-58 % del
      // house de Nueva York y el de jackin (0,32 ≈ 54,8 %) al 56-62 % de las cajas de Chicago → 0,30 y 0,42. Soulful
      // sonaba con pad y sub donde el idioma pide Rhodes y bajo tocado; melodic-house corría a 125 (el melodic actual, 120-124).
      { name: 'soulful', variantesDeBateria: ['variantA', 'hatsShuffle', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'intima', emocion: 'esperanza', caracterAnadido: 'intencion,emocion', scale: 'major', swing: 0.30, formaCancion: 'deep-house-journey', bassBank: 'bass-finger-kar', bancos: { synth_stab: 'juno-stab', pad: 'pad', chords: 'rhodes', arp: 'pluck' }, subgenre: 'hs-soulful', lead: 'wt-lead', leadsAfines: ['lead'], bpm: [0.20, 0.40], energy: 0.95, intensity: 0.95, progression: 'soulfulHouse', stab: { pasos: [2, 6, 10, 14], dur: 1.6, septima: true } },
      { name: 'peak', variantesDeBateria: ['variantB', 'variantA', 'bajoSaltarin'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, arpegio: true, redobleDeBuild: true, fraseo: 'onda', arco: 'apoteosico', swing: 0.1, formaCancion: 'festival-edm', bancos: { synth_stab: 'supersaw', pad: 'supersaw', chords: 'supersaw', arp: 'pluck' }, intencion: 'epica', subgenre: 'hs-peak', lead: 'lead', leadsAfines: ['supersaw'], bpm: [0.80, 1.00], energy: 1.12, intensity: 1.10, progression: 'uplifting', stab: { pasos: [2, 4, 6, 10, 12, 14], dur: 0.7, septima: false } },
      // AMPLIACIÓN 2026-08-30: house con 4 caras para uno de los géneros con más ramas vivas.
      { name: 'uk-garage', scale: 'dorian', swing: 0.46, tempoPropio: { min: 130, max: 136 }, drumVariant: 'garageRoto', drumVariantAlta: 'garageRotoAlto' /* 12-05: lo alto caía en el 4×4 sorteado de house */, formaCancion: 'prime-time-set', bancos: { synth_stab: 'pluck', pad: 'darkpad', chords: 'wt-stab-digital', arp: 'pluck' }, hermanos: { bass: ['wt-bajo-garage'] } /* 11-23, «electrónicos club… dales a todo»: el bajo de órgano del garage británico (wavetable.js), por canción */, intencion: 'festiva', emocion: 'danza', subgenre: 'house', lead: 'pluck', leadsAfines: ['wt-pluck'], bpm: [0.45, 0.65], energy: 1.10, intensity: 1.04, progression: 'funkHouse', stab: { pasos: [2, 5, 10, 13], dur: 0.6, septima: false }, bassBank: 'sub', techoDelBajo: 45 /* 12-26, juez en dos canciones: el bajo subía a Fa3 (la mitad de sus notas por encima de 45); la carta lo quiere en MIDI 28-45 */ },                   // UK garage: swing marcado y bajo saltarín
      { name: 'disco-house', variantesDeBateria: ['chicagoClasico', 'hatsShuffle', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, bajoDb: 3 /* 12-13, con el ampli suave de house (trigger-one-shot): el bombo le sacaba 7,5 dB al bajo (referencia 4,7); ahora 6,4 */, riffDeBajo: 'disco-octavas', bajoEnElBombo: true, scale: 'major', swing: 0.1, formaCancion: 'prime-time-set', bancos: { synth_stab: 'juno-stab', pad: 'pad', chords: 'wt-stab-synthwave', arp: 'pluck' }, intencion: 'festiva', emocion: 'alegria', subgenre: 'house', lead: 'lead', leadsAfines: ['wt-lead'], bpm: [0.40, 0.60], energy: 1.08, intensity: 1.02, progression: 'disco', stab: { pasos: [0, 4, 8, 12], dur: 1.2, septima: true }, bassBank: 'bass-electric' },      // el filtro que abre sobre un loop de disco
      { name: 'soulful-house', variantesDeBateria: ['variantA', 'hatsShuffle', 'chicagoClasico'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, riffDeBajo: 'bajo-tocado', scale: 'major', swing: 0.30, formaCancion: 'deep-house-journey', bancos: { synth_stab: 'juno-stab', pad: 'pad', chords: 'rhodes', arp: 'pluck' }, intencion: 'intima', emocion: 'esperanza', subgenre: 'house', lead: 'wt-lead', leadsAfines: ['lead'], bpm: [0.30, 0.50], energy: 0.98, intensity: 0.94, progression: 'soulfulHouse', stab: { pasos: [2, 6, 10, 14], dur: 2.2, septima: true }, bassBank: 'bass-electric' },  // acordes de séptima y aire gospel
      // SOLISTA POR CARA (09-09, 'no se nota mucho el cambio entre caras'): una cara cambiaba progresión,
      // tempo y stab pero no el TIMBRE; el oído reconoce el timbre antes que las notas → `lead` por cara.
      // LAS CARAS QUE FALTABAN (2026-09-09, el usuario: "house lo noto siempre muy fiestero, happy;
      // ¿tiene alguna cara más dark, épica, frenética?"): seis de las siete eran mayores y festivas.
      // dark: menor, pedal oscuro y stab corto en el contratiempo — el house de sótano (el deep house melódico alemán).
      { name: 'dark', variantesDeBateria: ['variantB', 'variantA', 'bajoSaltarin'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, riffDeBajo: 'rodante-oscuro', arpegio: true, swing: 0.12, formaCancion: 'techno-peak-time', bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'dark-chord', arp: 'acid' }, intencion: 'hipnotica', emocion: 'melancolia', subgenre: 'hs-deep', lead: 'lead', leadsAfines: ['pluck'], scale: 'minor', bpm: [0.70, 0.90], energy: 1.04, intensity: 1.06, progression: 'modal', esVamp: true /* 12-19, juez de caras: su carta pide «un acorde o pedal 8+ compases» y sonaban 4 raíces por 8 — technoDark (i-bII-bVII-i) son tres, y su bII se tocaba como ii; modal es el vamp i-VII */, stab: { pasos: [2, 10], dur: 1.2, septima: true }, bassBank: 'sub' },
      // progressive: acordes largos de menor que suben hacia el clímax (el progressive house de los 2000) — el usuario: "¿progressive?".
      { name: 'progressive', variantesDeBateria: ['variantA', 'variantB', 'hatsShuffle'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, presenciaKitDb: 12, fuerzaDelKit: { hihat: 2.2 }, /* 12-11, ficha contra referencias: 4 y 8 kHz 6 dB bajo la mediana (charles y aire apagados; las dos referencias de progressive son las más brillantes) */ riffDeBajo: 'rodante-progresivo', arpegio: true, fraseo: 'onda', arco: 'apoteosico', swing: 0.06, formaCancion: 'deep-house-journey', bancos: { synth_stab: 'supersaw', pad: 'darkpad', chords: 'supersaw', arp: 'pluck' }, intencion: 'epica', emocion: 'asombro', subgenre: 'hs-peak', lead: 'wt-lead', leadsAfines: ['supersaw'], scale: 'minor', bpm: [0.60, 0.80], energy: 1.12, intensity: 1.10, progression: 'epicTrance', progresionPropia: true /* 12-22, juez: su carta es un ciclo lento de cuatro acordes y sonaba la bolsa de house (5 raíces) */, stab: { pasos: [0, 8], dur: 6, septima: true }, bassBank: 'sub' },
      // jackin': frenética, stab a semicorcheas y bajo saltando — el house de Chicago que corre.
      // Acordes en Rhodes, NO en órgano (2026-09-23): nació el mismo 09-09 en que el usuario sacó el
      // órgano de house ("suena a house de hace 20 años, aplana todo") y se lo devolvía por la cara.
      // Medido con el oído artificial (semilla 7, un render por rama): el órgano es lo más "club" para
      // CLAP —el jackin de Chicago ES órgano—, pero el veto es del oído del usuario. Sin órgano, Rhodes
      // gana al piano: piano −0,41 en club↔juguete y −0,32 en limpio; Rhodes −0,27 y −0,03; los dos
      // igual de "house" contra música real (0,72).
      { name: 'jackin', variantesDeBateria: ['chicagoClasico', 'bajoSaltarin', 'variantB'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, riffDeBajo: 'chicago', arco: 'apoteosico', swing: 0.42, formaCancion: 'prime-time-set', bancos: { synth_stab: 'pluck', pad: 'pad', chords: 'acid-stab', arp: 'pluck' }, intencion: 'festiva', emocion: 'danza', subgenre: 'hs-peak', lead: 'acid', leadsAfines: ['pluck'], scale: 'minor', bpm: [0.50, 0.70], energy: 1.16, intensity: 1.12, progression: 'funkHouse', stab: { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 0.5, septima: false }, bassBank: 'sub' },   // acidHouse no está en el selector (guardián check:caras)
      // MELODIC HOUSE (2026-10-13, el usuario: «poco moderno» → «hazlo»). La house de hoy (el melodic house y techno
      // de festival): menor, oscura y épica a la vez; el ARPEGIO que evoluciona es la voz (wt-pluck, eco largo), los pads
      // anchos (wt-pad-oscuro), acordes tenidos en darkpad, solista wt-lead en onda, bombo profundo y casi recto (swing
      // 0,04), arco apoteósico con breakdown hondo. Progresión deepHouse (i-VII-VI-VII), el giro menor del género.
      { name: 'melodic-house', variantesDeBateria: ['variantA', 'variantB', 'hatsShuffle'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, arpegio: true, fraseo: 'onda', arco: 'apoteosico', swing: 0.04, formaCancion: 'deep-house-journey', bancos: { synth_stab: 'wt-pluck', pad: 'wt-pad-oscuro', chords: 'darkpad', arp: 'wt-pluck' }, intencion: 'epica', emocion: 'asombro', subgenre: 'hs-melodic', lead: 'wt-lead', leadsAfines: ['supersaw'], scale: 'minor', tempoPropio: { min: 118, max: 124 }, bpm: [0.30, 0.80], energy: 1.06, intensity: 1.06, progresionPropia: true, progression: 'uplifting' /* 12-26, juez en dos canciones: su carta es «i-VI-III-VII, un acorde cada dos compases» y deepHouse vuelve al VII (tres raíces) */, stab: { pasos: [0, 8], dur: 6, septima: true }, bassBank: 'sub' },
    ],
    // DISCO CON CARAS PROPIAS (2026-10-29, carta de idioma de club: «el catálogo da a disco EXACTAMENTE
    // las 11 caras de house»; ninguna era disco — ni Philly, ni Salsoul, ni eurodisco, ni la cósmica).
    // Era el único género que tocaba la familia de otro sin tener la suya (el mismo calco que
    // hardcore≈gabber). house conserva sus once caras. El idioma: bombo a negras DE BANDA, charles
    // abierto en el contratiempo, bajo de octavas, cuerdas y metales de sección, recto (swing ≤ 52 %).
    // Lo que separa a las cinco: el esqueleto (`drumVariant` → GENRE_PATTERN_VARIATIONS.disco), el gesto
    // del bajo (BAJO_POR_CARA), el kit de muestras (KITS_DE_MUESTRAS_POR_CARA), la progresión y el modo.
    // Pistas de disco (blueprint por defecto): lead, chords, pad, strings. Los metales van en `chords`:
    // en disco la sección de vientos es un golpe de acorde, no una melodía. Bancos: los de la precarga
    // de disco (bajo slap, guitarra limpia, Rhodes, cuerdas, piano, Juno) más trumpet-stab-phil, que la
    // precarga calienta por estar en `bancos` de una cara (genre-transition, bancosQueNecesitaElGenero).
    // OJO: `disco` no está en AUTO_COMPOSER_ALL_GENRES ni en el selector; hoy solo lo alcanza quien fuerza
    // el género (el arnés, las cartas).
    discoFamily: [
      { name: 'philadelphia', bajoSinGolpesApagados: true, empujeDelBajo: false /* 12-26, juez (canción 2): 11 ataques por compás y su carta pide 7-9; el octavado de Filadelfia cae en el uno, sin golpes de relleno */, ultimaVueltaDelBajo: ['fantasma', 'color'] /* 12-26, juez: el bajo tocaba cinco figuras y desde el compás 23 ninguna nueva */, planDeCapas: { build: { off: ['chords'], spotlight: 'strings' }, break: { off: ['chords', 'pad'], spotlight: 'strings' } } /* 12-26, juez: PLANA (contraste 0,19), la orquesta entera de principio a fin; los metales se guardan en la subida y entran con el pico, y en el break queda la cuerda con el ritmo */, hermanos: { chords: [], pad: [] } /* 11-14, juez de caras: la firma de su carta no varía (las cuerdas en sección chocaban con su lead strings-ensemble y timbreSinUnisono saltaba a Rhodes y pad) */ , timbresDeEpoca: true, intencion: 'epica', emocion: 'amor', caracterAnadido: 'emocion', scale: 'major', swing: 0.06, drumVariant: 'philly', lead: 'strings-ensemble', bancos: { chords: 'trumpet-stab-phil', pad: 'french-horn', strings: 'violin' }, bpm: [0.12, 0.50], energy: 1.02, intensity: 1.00, progression: 'soulfulHouse' },   // 114-120: MFSB, cuerdas al frente y charles en semicorcheas; el colchón son las trompas de la orquesta (no un pad de sinte)
      { name: 'salsoul', ultimaVueltaDelBajo: ['fantasma', 'color'], planDeCapas: { intro: { off: ['chords', 'strings'], spotlight: 'lead' }, groove: { off: ['chords'], spotlight: 'lead' }, build: { off: ['chords'], spotlight: 'strings' }, break: { off: ['chords', 'pad'], spotlight: 'strings' }, outro: { off: ['strings'], spotlight: 'lead' } } /* 12-27, juez (dos canciones): PLANA, como philadelphia: el golpe de metales se guarda en la subida y entra con el pico */, bajoSinGolpesApagados: true, empujeDelBajo: false /* 12-27, juez (dos canciones): 11-12 ataques por compás y su carta pide 7-9, como philadelphia */, remateDeFrase: 'disco-octavas' /* 12-25, como eurodisco */, timbresDeEpoca: true, intencion: 'festiva', emocion: 'euforia', caracterAnadido: 'emocion', scale: 'major', swing: 0.08, drumVariant: 'palmas', lead: 'piano-acoustic', bancos: { chords: 'trumpet-stab-phil', pad: 'strings-ensemble', strings: 'violin' }, bpm: [0.38, 0.75], energy: 1.10, intensity: 1.06, progression: 'disco' },   // 118-124: piano góspel y golpe de metales, palmas en 2 y 4
      { name: 'funk-chic', planDeCapas: { build: { off: ['pad', 'strings'], spotlight: 'lead' }, break: { off: ['chords', 'pad', 'strings'], spotlight: 'lead' } } /* 12-26, juez: PLANA y SIN-RESPIRO; la subida es la base de Chic a solas —guitarra, Rhodes, bajo y batería—, el break se queda en guitarra, bajo y platos, y la cuerda entra con el pico */, breakDesnudo: true /* 12-25, juez de caras: PLANA y SIN-RESPIRO, valle al 70 % del bloque más lleno */, timbresDeEpoca: true, intencion: 'festiva', emocion: 'deseo', caracterAnadido: 'emocion', scale: 'dorian', swing: 0.10, drumVariant: 'funky', lead: 'guitar-electric-clean', bancos: { chords: 'rhodes', pad: 'strings-ensemble', strings: 'violin' }, bpm: [0.00, 0.38], energy: 1.04, intensity: 1.02, progression: 'celticDorian', esVamp: true /* 12-19, juez de caras: carta «Am7–D9, ≤3 raíces por 8»: su dórico i-IV-i-VII ya lo declaraba y sonaba la bolsa de disco (5 por 8) */ }, // 112-118: Good Times — vamp dórico i-IV, guitarra que pica. Las tres de orquesta: `timbresDeEpoca` (timbres-hermanos) y violín en `strings` (el conjunto ya es su lead o su pad: no doblarlo)
      { name: 'eurodisco', remateDeFrase: 'disco-octavas' /* 12-25, juez: el bajo no estrenaba nada en 56 compases */, intencion: 'epica', emocion: 'euforia', caracterAnadido: 'emocion', scale: 'minor', swing: 0.04, lead: 'strings-ensemble', bancos: { chords: 'piano-acoustic', pad: 'cuerdas-de-maquina' /* 11-23: el colchón de Munich es una máquina de cuerdas con su ensemble (coro-de-maquina.js), no un pad */ }, bpm: [0.62, 1.00], energy: 1.14, intensity: 1.10, progression: 'minor' },                                  // 122-128: Munich, menor y galopando
      { name: 'cosmica', cantaPorGrados: true /* 12-27, juez: SALTARINA, 48 % de paso */, remateDeFrase: 'disco-octavas' /* 12-25, como eurodisco */, intencion: 'hipnotica', emocion: 'deseo', caracterAnadido: 'emocion', scale: 'minor', swing: 0.04, lead: 'lead', bancos: { chords: 'juno-stab', pad: 'wt-pad-vocal' }, hermanos: { pad: ['pad', 'cuerdas-de-maquina'] /* 11-23: la space disco también va sobre cuerdas de máquina, por canción */ } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, bpm: [0.25, 0.62], energy: 1.00, intensity: 1.00, progression: 'deepHouse', progresionPropia: true /* 12-26, juez de caras: carta «menor, acordes que se sostienen», ≤4 raíces por 8; sonaba la bolsa de disco (5 por 8) y su i-VII-VI-VII no lo leía nadie */, bassBank: 'sub' },                         // 116-122: italo/space disco, sintes y bajo de máquina
    ],
    // DEEPHOUSE: familia propia (antes compartía houseFamily → heredaba 'peak'/'classic', que
    // contradicen su carácter profundo/cálido/lento). Todas lentas y cálidas, energía ≤0.92, sin
    // uplifting/disco. Espacio por cara (bloque deephouse en recipeSpaceShape). Progres. seleccionables.
    // TEMPO REPARTIDO (2026-10-03): las franjas `bpm` se solapaban en 0,0-0,6 y las ocho caras salían a 118-119
    // (y de hecho a 120, ver deephouse en AUTO_COMPOSER_GENRE_TEMPOS). Ahora van escalonadas de la más honda
    // (deep, dubby, lounge ~119) a la que empuja (organic, sótano ~123) sobre el rango 118-124.
    // PALETA POR CARA (2026-10-21, censo: 3 clonadas; el rhodes y el pluck eran de las ocho). Knob: CARAS_CON_PALETA = false.
    deephouseFamily: [
      { name: 'deep', variantesDeBateria: ['variantA', 'swingSuave', 'bomboRedondo'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.40 /* 11-13, juez de caras: la batería de su carta */,    lead: 'pluck', bassBank: 'sub', bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'rhodes' }, subgenre: 'deephouse', intencion: 'intima', bpm: [0.00, 0.20], energy: 0.82, intensity: 0.86, progression: 'modal', progresionPropia: true /* 12-21, juez: carta «m7/m9/m11 sostenidos, 1-2 por frase»; con la bolsa sonaban 4 raíces por 8: i-VII, dos acordes que se dejan sonar */, stab: { pasos: [2, 10], dur: 3.5, septima: true } },   // séptima tenida (2026-10-30, carta «m7/m9/m11»: el dark-chord tocaba tríada en el 100 % del groove; los rhodes la escondían a la vara)
      { name: 'soulful', variantesDeBateria: ['swingSuave', 'variantA', 'congaImaginaria'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.40 /* 11-14, juez de caras: el shuffle de su carta */, hermanos: { chords: [] } /* 11-14, juez de caras: la firma de su carta no varía (con ['rhodes'] chocaba con su synth_stab Rhodes y timbreSinUnisono saltaba a un stab de synthwave) */ , intencion: 'intima', emocion: 'esperanza', caracterAnadido: 'intencion,emocion', lead: 'fm-epiano', bassBank: 'bass-finger-kar', bancos: { synth_stab: 'rhodes', pad: 'wt-pad-vocal', chords: 'piano-acoustic' }, scale: 'major', subgenre: 'deephouse', bpm: [0.40, 0.60], energy: 0.92, intensity: 0.92, progression: 'soulfulHouse', stab: { pasos: [2, 6, 10, 14], dur: 1.8 } },
      { name: 'dubby', variantesDeBateria: ['bomboRedondo', 'variantB', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, riffDeBajo: 'sub-de-dub', acordesTenidos: true, emocion: 'serenidad', caracterAnadido: 'emocion',   lead: 'wt-pluck', bassBank: 'sub', bancos: { synth_stab: 'organ', pad: 'wt-pad-oscuro', chords: 'dark-chord' }, subgenre: 'deephouse', intencion: 'intima', bpm: [0.05, 0.25], energy: 0.80, intensity: 0.85, progression: 'technoPedal', esVamp: true /* 12-19: carta «un acorde menor (o dos) en eco»; sonaba la bolsa de deephouse (3-4 raíces por 8). UN acorde, el stab del dub techno: con un segundo acorde el sub se sale de su franja grave, porque el generador pone toda raíz en 36-47 y el VII cae en el 46 (medido: 75 % de notas en 24-40, pide 80) */, stab: { pasos: [6, 14], dur: 2.5 } },   // dub-house: eco cálido
      { name: 'lounge', variantesDeBateria: ['swingSuave', 'congaImaginaria', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.35 /* 11-17, juez de electrónicos: shuffle de su carta (MPC = 50 + 15 × swing) */, intencion: 'intima', emocion: 'deseo', caracterAnadido: 'intencion,emocion', lead: 'vibraphone', bassBank: 'upright-bass', bancos: { synth_stab: 'epiano-cp80', pad: 'pad', chords: 'rhodes' }, scale: 'major',  subgenre: 'deephouse', bpm: [0.15, 0.35], energy: 0.86, intensity: 0.88, progression: 'soulfulHouse', stab: { pasos: [2, 10], dur: 4 } },
      // AMPLIACIÓN 2026-08-30.
      { name: 'jazzy-deep', variantesDeBateria: ['swingSuave', 'variantB', 'congaImaginaria'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.45 /* 11-17, juez de electrónicos: shuffle de su carta (MPC = 50 + 15 × swing) */, lead: 'guitar-electric-jazz', bancos: { synth_stab: 'rhodes', pad: 'wt-pad-vocal', chords: 'epiano-pianet' }, intencion: 'intima', subgenre: 'deephouse', bpm: [0.50, 0.70], energy: 0.90, intensity: 0.88, progression: 'jazz251', bassBank: 'upright-bass', stab: { pasos: [2, 6, 11, 14], dur: 1.4 } },                       // rhodes y ii-V-I: el deep house que viene del jazz
      { name: 'organic', hermanos: { synth_stab: [] } /* 12-18, lista de riesgo: la marimba es de su carta; salía dark-chord, órgano o Rhodes en 28/40 */, variantesDeBateria: ['congaImaginaria', 'swingSuave', 'bomboRedondo'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, tempoPropio: { min: 116, max: 121 } /* 11-18, juez de electrónicos: su carta; con la franja del género caía en el borde */, lead: 'kalimba', bancos: { synth_stab: 'marimba', pad: 'pad', chords: 'guitar-acoustic-steel' }, intencion: 'hipnotica', emocion: 'serenidad', subgenre: 'deephouse', bpm: [0.65, 0.85], energy: 0.92, intensity: 0.86, progression: 'modal', progresionPropia: true, esVamp: true /* 12-22, juez: su carta es un drone o dos acordes y sonaba la bolsa de deephouse (4 raíces) */, stab: { pasos: [2, 6, 10, 14], dur: 1 }, bassBank: 'bass-electric' },  // percusión de madera y cuerda, poco sintético
      { name: 'lofi-deep', variantesDeBateria: ['swingSuave', 'variantA', 'bomboRedondo'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, swing: 0.5 /* 11-17, juez de electrónicos: shuffle de su carta (MPC = 50 + 15 × swing) */, lead: 'epiano-pianet', bancos: { synth_stab: 'wt-stab-synthwave', pad: 'wt-pad-oscuro', chords: 'rhodes' }, hermanos: { chords: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, intencion: 'intima', emocion: 'nostalgia', subgenre: 'deephouse', bpm: [0.25, 0.45], energy: 0.84, intensity: 0.82, progression: 'modal', esVamp: true /* 12-19: su carta es un loop de 2 acordes; deepHouse eran tres (i-VII-VI) */, stab: { pasos: [3, 11], dur: 3 }, bassBank: 'sub' },         // crudo y saturado, como una cinta vieja
      // LA CARA QUE FALTABA (2026-09-14, el usuario: "puede que las caras de algunos géneros
      // electrónicos sean muy pasteleras y happy; ¿hay oscuras, frenéticas, agresivas?").
      // Censado: deephouse tenía SIETE caras y NINGUNA oscura — íntima, soulful, jazzy, lounge,
      // orgánica, lofi: todas cálidas. Y el deep house crudo existe y es un clásico: el sótano
      // de Nueva York y Berlín (el deep de almacén), que es deep por profundo, no por amable.
      // Menor y pedal oscuro, hats secos y el stab corto y seco en el contratiempo. Sube la
      // energía por encima de toda la familia (1.02 contra un máximo de 0.92) porque su carácter
      // no es la calma: es la tensión sostenida.
      // EL TIMBRE, que es lo que se nota (medido el mismo día): una cara que solo cambia
      // escala, progresión y tempo apenas mueve el sonido — seis palos de flamenco con la misma
      // instrumentación se parecían 0,954 contra un 0,381 de la música real. Por eso esta cara
      // trae bancos y solista PROPIOS, oscuros, y no solo notas distintas.
      { name: 'sotano', variantesDeBateria: ['bomboRedondo', 'variantB', 'variantA'] /* 12-17, auditoría de caras: sin lista la bolsa daba el mismo esqueleto a la cara en todas sus canciones */, intencion: 'hipnotica', emocion: 'melancolia', subgenre: 'deephouse', scale: 'minor', bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'dark-chord', arp: 'acid' }, lead: 'dark-chord', bpm: [0.80, 1.00], energy: 1.02, intensity: 1.06, progression: 'technoPedal', esVamp: true /* 12-21, juez: carta «menor, acorde único o pedal»; technoDark movía 4 raíces por 8 */, melody: { densidad: 3, celda: 2, salto: 0.4, repite: 0.5, hueco: 0.22, arp: -0.15, pasoDeDosGrados: 0.1 } /* 12-21, juez: SALTARINA (46 % de paso): el solista es un stab oscuro que insiste en una o dos notas, no un arpegio */, stab: { pasos: [2, 10], dur: 0.9 }, bassBank: 'sub' },
    ],
    // Antes solo 3 recetas para TODA la familia trance/goa/psytrance (celta tiene 11) →
    // las canciones de un mismo género variaban poco. Ampliada a 6 sub-estilos con 5
    // progresiones distintas y rangos de BPM/energía separados (de minimal hipnótico a
    // full-on). Solo claves de progresión ya seleccionables (el validador lo exige).
    // TRANCE — caras propias (reescritas 07-29). Antes esta familia era, literalmente, el
    // catálogo de PSYTRANCE: de sus seis recetas, cinco eran forest, fullon, minimal-psy,
    // oscuro y un progressive con progresión psyProgressive. Solo 'anthem' era trance.
    // Cuando se separaron psytrance/goa/edm en familias propias, sus caras se quedaron
    // aquí y nadie escribió las de trance. Efecto medido con el usuario: pidiendo trance
    // salía `receta: 'forest'` — psicodelia con lead corto y percusivo donde se esperaba
    // una melodía sostenida. (Las caras psy no se pierden: siguen en psytranceFamily y
    // goaFamily, que es su sitio.)
    // El trance de verdad se distingue por el ARCO: breakdown largo, melodía que se
    // presenta íntima y vuelve enorme. De ahí que casi todas lleven `lead: supersaw` —el
    // sonido sostenido que aguanta una nota larga— y progresiones uplifting/epicTrance.
    // PALETA POR CARA (2026-10-21, censo: 3 clonadas; el lead rotaba pero pad/arp/stab eran siempre darkpad+pluck+supersaw). Knob: CARAS_CON_PALETA = false.
    tranceFamily: [  // leadsAfines (11-02, «varía un poco leads y pluck, tenemos cientos de sonidos»): rotan en cada canción; sin campanas, que suenan a feria.
      // bpm (11-03): fracciones del rango NUEVO 128-148 (auto-composer.js), puestas al tempo de referencia de cada cara.
      // Tampoco hoover ni fm-brass-80s fuera de hard-trance (11-03, «el timbre me sigue pareciendo de tirapichón»): en directo una
      // canción de trance salió con el lead en hoover —makina— y el metal FM es color de los ochenta; con la rotación, el supersaw
      // solo sonaba una canción de cada cuatro en anthem y campana.
      // El himno: la cara canónica. Melodía épica sobre el four-on-the-floor.
      // LAS CARAS DE TRANCE QUE CANTAN (2026-11-30, juez de caras: SALTARINA en las 10; 31-34 % de terceras y 19-22 % de cuartas y
      // quintas). Trance es familia de arpegio y el paso del solista no entraba; en dream, balearic y hands-up el lead es una
      // melodía y `solistaQueCanta` lo devuelve al camino (paso 37 → ≥50 % en balearic, 42 → 48 en hands-up, 40 → 43 en dream).
      // Probado también en anthem, uplifting y vocal: ni una nota distinta (su frase es el riff de gate del banco, en
      // semicorcheas sin sitio para la nota de paso), así que no lo llevan.
      { name: 'anthem', emocion: 'himno', caracterAnadido: 'emocion', bassBank: 'reese', bancos: { pad: 'pad', arp: 'pluck', synth_stab: 'supersaw' }, fraseo: 'onda', intencion: 'epica', subgenre: 'tr-anthem', lead: 'supersaw', leadsAfines: ['wt-lead', 'voz-ah', 'pluck'], bpm: [0.45, 0.60], energy: 1.15, intensity: 1.12, progression: 'uplifting', arp: { paso: 1, forma: 'updown' } },
      // Uplifting/euphoric: más rápido y más alto; el clímax es el tema entero.
      { name: 'uplifting', emocion: 'esperanza', caracterAnadido: 'emocion', bassBank: 'sub', bancos: { pad: 'wt-pad-vocal', arp: 'wt-pluck', synth_stab: 'hoover' }, fraseo: 'onda', intencion: 'epica', subgenre: 'tr-uplifting', lead: 'supersaw', leadsAfines: ['wt-lead', 'violin', 'voz-ah'], bpm: [0.40, 0.60], energy: 1.20, intensity: 1.16, progression: 'epicTrance', arp: { paso: 1, forma: 'up' } },
      // Progressive: paciente y rodante — la tensión se construye por capas, no por notas.
      { name: 'progressive', intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion', bassBank: 'sub', bancos: { pad: 'wt-pad-pulso', arp: 'wt-pluck', synth_stab: 'wt-stab-digital' }, subgenre: 'tr-progressive', lead: 'supersaw', leadsAfines: ['wt-lead', 'wt-pluck', 'pluck'], bpm: [0.00, 0.30], energy: 0.90, intensity: 0.92, progression: 'modal', arp: { paso: 2, forma: 'up' } },
      // Vocal trance: íntimo, la melodía canta en primer plano y el resto le deja sitio.
      { name: 'vocal', emocion: 'amor', caracterAnadido: 'emocion', bassBank: 'sub', bancos: { pad: 'voz-coro', arp: 'bell', synth_stab: 'pluck' }, intencion: 'intima', subgenre: 'tr-vocal', lead: 'lead', leadsAfines: ['pluck'], leadPool: ['voz-ah', 'voz-ooh', 'lead'], bpm: [0.30, 0.50], energy: 0.96, intensity: 0.98, progression: 'uplifting', arp: { paso: 4, forma: 'up' } },   // leadPool (frente 1): la cara vocal canta con voz
      // Tech-trance: la cara dura y percusiva, emparentada con el techno, sin irse a psy.
      { name: 'tech-trance', intencion: 'visceral', emocion: 'danza', caracterAnadido: 'intencion,emocion', bassBank: 'reese', bancos: { pad: 'darkpad', arp: 'acid', synth_stab: 'hard-electro-stab' }, subgenre: 'tr-tech', lead: 'pluck', leadsAfines: ['wt-pluck', 'acid', 'distorted'], bpm: [0.35, 0.60], energy: 1.10, intensity: 1.10, progression: 'technoDark', arp: { paso: 1, forma: 'octava' } },
      // Dream/balearic: lento y atmosférico, el trance que no va a pista.
      { name: 'dream', solistaQueCanta: true, bassBank: 'sub', bancos: { pad: 'wt-pad-vocal', arp: 'bell', synth_stab: 'pad' }, intencion: 'intima', emocion: 'asombro', subgenre: 'tr-dream', lead: 'supersaw', leadsAfines: ['voz-ooh', 'wt-lead', 'transverse-flute'], bpm: [0.20, 0.40], energy: 0.78, intensity: 0.82, progression: 'deepHouse', arp: { paso: 8, forma: 'up' } },
      // AMPLIACIÓN 2026-08-30: seis caras para el género con MÁS subdivisiones reales del
      // catálogo. Las tres que más se echaban en falta:
      // HARD TRANCE (Alemania, finales de los 90): kick de bombo duro, stabs cortantes y
      // ganchos en menor. Entre el trance y el hardstyle; la familia no tenía polo duro.
      { name: 'hard-trance', bancos: { pad: 'wt-pad-oscuro', arp: 'hoover', synth_stab: 'hard-electro-stab' }, intencion: 'visceral', emocion: 'agresividad', subgenre: 'trance', lead: 'supersaw', leadsAfines: ['hoover', 'distorted', 'wt-lead'], bpm: [0.80, 1.00], energy: 1.24, intensity: 1.20, progression: 'minor', arp: { paso: 1, forma: 'octava' }, bassBank: 'reese' },
      // BALEARIC: el trance de atardecer ibicenco — lento, cálido, con aire acústico y sin
      // prisa por el drop. Es el ancestro del género y el único polo REALMENTE tranquilo
      // junto a dream (que es otra cosa: dream es etéreo, esto es cálido).
      { name: 'balearic', solistaQueCanta: true, hermanos: { arp: [] } /* 11-14, juez de caras: la firma de su carta no varía */ , tempoPropio: { min: 100, max: 122 } /* 11-14, juez de caras: su carta */, bancos: { pad: 'pad', arp: 'guitar-classical', synth_stab: 'rhodes' }, intencion: 'intima', emocion: 'nostalgia', subgenre: 'trance', lead: 'pluck', leadsAfines: ['wt-pluck', 'transverse-flute', 'guitar-electric-clean'], bpm: [0.00, 0.30], energy: 0.84, intensity: 0.82, progression: 'pop', scale: 'major', arp: { paso: 4, forma: 'updown' }, bassBank: 'bass-electric' },
      // HANDS-UP / EURO: el trance de gancho vocal y estribillo inmediato, más pop que
      // épico. Rápido, brillante y sin vergüenza — el polo comercial que faltaba.
      { name: 'hands-up', solistaQueCanta: true, bancos: { pad: 'supersaw', arp: 'pluck', synth_stab: 'wt-stab-synthwave' }, intencion: 'epica', emocion: 'euforia', subgenre: 'trance', lead: 'lead', leadsAfines: ['supersaw', 'wt-lead', 'pluck'], bpm: [0.60, 0.80], energy: 1.18, intensity: 1.12, progression: 'pop', scale: 'major', arp: { paso: 2, forma: 'updown' }, bassBank: 'sub' },
    // CAMPANA (2026-09-09) — la prueba acotada del timbre que el veredicto del 08-01 echó de las
      // paletas de baile por "organillo de fiestas". Tres cosas la justifican: (1) la cara
      // `melodico` de edm YA lleva lead 'bell' —la purga fue de las PALETAS de sorteo, no de las
      // caras— y va dentro del bloque que el usuario acaba de puntuar alto; (2) el pluck de
      // campana es la firma del trance melódico actual (la referencia que él mismo puso); (3) la base de septiembre no es la de agosto: kit de club nuevo, sin órgano.
      // Va en UNA cara de doce, no en la paleta: si suena a feria, sale sola y se borra la cara.
      // LA CAMPANA DEJA DE SER SOLISTA (2026-10-08, «lead enterrado» en trance y edm; el usuario elige cambiarla). `bell`
      // es seno+triángulo con sostenido 0,15: medido con track-balance, de solista quedaba 8-13 dB bajo el darkpad aun
      // con fader de protagonista (y darle más sostén no movió nada). Solista supersaw; la campana sigue en el ARPEGIO.
      // Lo mismo en edm `melodico`, y fuera de los leadsAfines de dream, balearic y future.
      { name: 'campana', formaCancion: 'festival-edm', bancos: { pad: 'darkpad', arp: 'bell', synth_stab: 'wt-stab-synthwave' }, hermanos: { arp: [], synth_stab: [] } /* 11-04: la campana del arpegio ES la cara (los hermanos la cambiaban por wt-pluck). Fuera `chords: 'pluck'` (trance no tiene esa pista, y aun así contaba como ocupada) y el stab supersaw, que chocaba con el lead supersaw: cedía y caía en el preset `pad` */, intencion: 'epica', emocion: 'nostalgia', subgenre: 'trance', lead: 'supersaw', leadsAfines: ['wt-lead', 'pluck', 'voz-ah'], bpm: [0.40, 0.60], energy: 1.02, intensity: 1.04, progression: 'uplifting', arp: { paso: 2, forma: 'up' }, bassBank: 'sub' },
    ],
    // EDM (festival/mainstream): caras PROPIAS. Antes edm→tranceFamily = clon estructural de trance
    // (subgénero 'tr-fullon' con dramaturgia de psy-trance uplifting, no la suya). Ahora big-room
    // (drop de estadio, riff simple gigante), future-house (bouncy filtrado), festival-progressive
    // (build melódico), electro (drop sucio), melódico (emotivo, de folk sobre festival) y bounce (melbourne).
    // PALETA POR CARA (2026-10-21, censo de caras clonadas: 9 caras, 4 timbres; el solista ya rotaba, el
    // resto no). Cada cara pone su bajo y su arp/pad: future = bajo FM y pad vocal; electro = bajo
    // infernal y arp electro; rave = hoover y reese; hardstyle = stab duro; future-bass = acordes de
    // supersaw con campana. Knob: CARAS_CON_PALETA = false.
    edmFamily: [
      { name: 'big-room', emocion: 'himno', caracterAnadido: 'emocion',  bassBank: 'sub', bancos: { arp: 'hard-electro-stab', pad: 'darkpad' }, intencion: 'epica',    subgenre: 'edm-bigroom',  lead: 'supersaw', leadsAfines: ['lead'], bpm: [0.55, 0.90], energy: 1.20, intensity: 1.16, progression: 'modal', progresionPropia: true, esVamp: true /* 12-21, juez: carta «casi sin acordes en el drop; menor», ≤2 raíces por 8 y sonaban 3 con 'epic'; esVamp: sin la cadencia añadida del período, que ponía la tercera raíz */ },
      { name: 'future',    bassBank: 'fm-bass-lately', bancos: { arp: 'wt-pluck', pad: 'wt-pad-vocal' }, intencion: 'festiva',  subgenre: 'edm-future',   lead: 'pluck', leadsAfines: ['supersaw'],    bpm: [0.35, 0.62], energy: 1.02, intensity: 1.00, progression: 'soulfulHouse', scale: 'major' },
      { name: 'festival', emocion: 'himno', caracterAnadido: 'emocion', bassBank: 'sub', bancos: { arp: 'bell', pad: 'pad' }, fraseo: 'onda',  intencion: 'epica',    subgenre: 'edm-festival', lead: 'supersaw', leadsAfines: ['lead'], bpm: [0.45, 0.78], energy: 1.12, intensity: 1.10, progression: 'pop', progresionPropia: true /* 12-26, juez: su carta, cuatro acordes (I-V-vi-IV); en el pico, además, el pedal de GanchoRearmonizado, que es a propósito */, scale: 'major' },
      { name: 'electro',   bassBank: 'infernalbass', bancos: { arp: 'electro-arp', pad: 'wt-pad-oscuro' }, intencion: 'visceral', subgenre: 'edm-electro',  lead: 'lead', leadsAfines: ['supersaw'],     bpm: [0.55, 0.85], energy: 1.18, intensity: 1.16, progression: 'technoMinimal', esVamp: true /* 12-19, juez de caras: carta «menor o atonal, riffs de 1-2 notas»: tension (i-bII-i-v) eran tres acordes y la bolsa de edm daba 4 raíces por 8 */ },
      { name: 'melodico', variantesDeBateria: ['festival', 'buildConstante'] /* 11-13, juez de caras: la batería de su carta */, emocion: 'esperanza', caracterAnadido: 'emocion', fraseo: 'onda',  intencion: 'epica',    subgenre: 'edm-melodic',  ultimaVuelta: ['desplazada'], pistasDeLaUltimaVuelta: ['instrument'] /* 12-22, juez: la segunda voz reciclaba sus últimos 26 compases; en el último pico contesta una semicorchea más tarde */, lead: 'supersaw', leadsAfines: ['pluck'], bassBank: 'sub', bancos: { arp: 'bell', pad: 'wt-pad-vocal' },     bpm: [0.30, 0.58], energy: 0.96, intensity: 0.98, progression: 'uplifting', progresionPropia: true /* 12-25, juez (canción 2): carta «progresión emotiva de 4 acordes», 4 raíces por 8; sonaban 3 de la bolsa del género */ },
      { name: 'bounce', bassBank: 'sub', bancos: { arp: 'wt-stab-digital', pad: 'darkpad' }, scale: 'major',    intencion: 'festiva',  subgenre: 'edm-bounce',   lead: 'pluck', leadsAfines: ['lead'],    bpm: [0.50, 0.80], energy: 1.10, intensity: 1.08, progression: 'funkHouse', loop: { pasos: [0, 3, 6, 11], dur: 1.5, septima: false, laid: 0 } },
      // CUATRO DE LAS SEIS CARAS COMPARTÍAN ARMONÍA (2026-08-31): `epic` y `uplifting` son la
      // MISMA progresión byte a byte (i-VI-III-VII), y las usaban big-room, festival, melodico
      // y bounce. Se dejan en las dos donde ese himno ES el gesto (big-room y melodico); festival
      // pasa al I-V-vi-IV de estadio y bounce al funkHouse, que es lo que le pega al salto.
      //
      // Y EL RANGO ERA ESTRECHO POR LOS DOS LADOS. edm era el ÚNICO electrónico cuyo suelo de
      // energía no bajaba de 0,96 (trance 0,78, house 0,85, dubstep 0,85): nunca se calmaba, así
      // que todas sus canciones sonaban de pico. Tres caras nuevas abren el abanico —dos por
      // arriba ("¿podría ser más frenético en algunas canciones?") y una por abajo, que es la que
      // hace que las frenéticas se noten.
      { name: 'rave',      ultimaVuelta: ['rebote', 'desplazada'] /* 12-22, juez: el arp de hoover reciclaba sus últimos 24 compases */, bassBank: 'reese', bancos: { arp: 'hoover', pad: 'wt-pad-oscuro' }, hermanos: { arp: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, intencion: 'visceral', emocion: 'agresividad', subgenre: 'edm-rave',   lead: 'supersaw', leadsAfines: ['lead'], bpm: [0.85, 1.00], energy: 1.28, intensity: 1.24, progression: 'technoDark' },
      { name: 'hardstyle', planDeCapas: { groove: { off: ['lead'], spotlight: 'bass' } }, ultimaVuelta: { arp: ['hemiolia', 'desplazada'] } /* 12-26, juez en dos canciones: en la vuelta el solista decía un compás suelto del gancho y callaba el siguiente, así que la frase nunca aterrizaba. Su carta guarda el gancho para el break y el pico: la vuelta es bombo y reverse bass */, bassBank: 'infernalbass', bancos: { arp: 'hard-electro-stab', pad: 'darkpad' }, intencion: 'visceral', emocion: 'agresividad', subgenre: 'edm-hard',   lead: 'lead', leadsAfines: ['supersaw'],     bpm: [0.15, 0.60], tempoPropio: { min: 148, max: 160 } /* 2026-11-05: en la franja de edm caía a 131-132; el hardstyle vive a ~150 */, energy: 1.32, intensity: 1.28, progression: 'industrial' },
      { name: 'future-bass', drumVariant: 'futureBass', tempoPropio: { min: 145, max: 152 } /* 2026-11-08: su carta — medio tiempo a 140-160; a 125-128 con bombo a negras era house */, bassBank: 'sub', bancos: { arp: 'bell', pad: 'supersaw' }, hermanos: { pad: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, intencion: 'intima', emocion: 'nostalgia',   subgenre: 'edm-future-bass', lead: 'pluck', leadsAfines: ['wt-lead'] /* 12-26, juez: con el supersaw también de solista, los acordes le cedían el timbre (sin unísono) y sonaban a darkpad; los acordes son su firma */, bpm: [0.15, 0.45], energy: 0.86, intensity: 0.88, progression: 'ethereal', scale: 'major' },
    ],
    // GOA: caras propias (antes compartía tranceFamily con trance/psytrance/edm → sonaban igual,
    // feedback usuario 2026-07-13). Las 4 identidades del goa, cada una con lead PIN-EADO (requiere
    // 'goa' en el gate de recipe.lead ~1655) y tratamiento tímbrico distinto vía recipeSpaceShape
    // (bloque goa más abajo). Progresiones ya seleccionables. oldschool=acid 303 noventero,
    // forest=oscuro cavernoso, melodic=uplifting brillante, night=íntimo reverberante.
    // HIJAZ Y LA SEGUNDA 303 (2026-10-14, tanda 3 de goa). twilight y night cantan en `arabic` (doble armónica,
    // 0-1-4-5-7-8-11: la segunda menor y la tercera mayor, el color oriental del goa); las dos van sobre darkPsy
    // (i-bII-v-bII), cuyas raíces caben todas en la escala — psyProgressive y goaTrance llevan bVII, que no cabe,
    // por eso oldschool y forest siguen en frigio. Knob: GOA_HIJAZ = false. Y las caras cuyo solista ya no es la
    // 303 la conservan DEBAJO, en `instrument` (línea 303 viva de AcidSequenceGenerator). Knob: GOA_SEGUNDA_303 = true (apagada por defecto desde el 10-19: los «pollos»).
    // EL SOLISTA DE LA CARA SUENA (2026-10-14): melodic y full-on cantan con la sierra ancha (supersaw) y su stab
    // pasa a acid-stab —acordes ácidos, el color del goa—; night y morning cantan con pluck y su arp va en wt-pluck.
    // Sin esos `bancos` el solista cedía ante el mapa del género y salía la 303 en las siete caras (ver
    // GOA_SOLISTA_DE_LA_CARA en genre-track-instrument-map).
    goaFamily: [
      // BATERÍA Y ESCALA DE GOA (2026-12-11, «no suena a goa… más techno goa que goa»): cada cara elige entre las variantes
      // idiomáticas de goa (`variantesDeBateria`: charles abierto a contratiempo o semicorcheas parejas, palmada en 2 y 4),
      // que antes no sonaban; y las que su carta pide con segunda menor la fijan (oldschool y forest, phrygian;
      // melodic, menor armónica). Medido contra referencias/goa.
      // bpm (11-03): fracciones del rango NUEVO 130-150, cada cara a su tempo de referencia.
      { name: 'oldschool', variantesDeBateria: ['variantA', 'abiertoYCerrado', 'trance96', 'rodilloGoa'], scale: 'phrygian' /* arabic no puede tocar el bVII de su progresión (check:escalaprogresion) */, intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion', subgenre: 'goa-oldschool', lead: 'acid', leadsAfines: ['pluck'], acid: { slide: 0.45, oct: 0.22, dens: 0.85 /* 12-11: línea corrida; con 0,6 quedaba en 9 notas por compás */ },                       bpm: [0.30, 0.60], energy: 1.05, intensity: 1.08, progression: 'psyProgressive' },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 138 BPM y su carta pide 148-155: el forest va como el de psytrance, 148-155. La franja bpm se lee dentro de ese rango.
      { name: 'forest', variantesDeBateria: ['abiertoYCerrado', 'variantB', 'rodilloGoa'], scale: 'phrygian', intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion',    subgenre: 'goa-forest', bassBank: 'reese', bancos: { pad: 'industrial-drone', arp: 'wt-pluck', synth_stab: 'acid-stab' },    lead: 'acid', leadsAfines: ['pluck'], acid: { slide: 0.4, oct: 0.26, dens: 0.58 },                        tempoPropio: { min: 148, max: 155 }, bpm: [0.30, 0.50], energy: 1.10, intensity: 1.14, progression: 'darkPsy' },
      // pad claro bajo el lead (2026-10-29): melodic y full-on eran gemelas (auditoria-de-caras.js; ver goa:melodic en genre-drum-presets)
      { name: 'melodic', variantesDeBateria: ['abiertoYCerrado', 'variantA', 'trance96'], scale: 'harmonicMinor', bancos: { synth_stab: 'acid-stab', instrument: 'acid', pad: 'wt-pad-vocal' },   subgenre: 'goa-melodic',   lead: 'supersaw', leadsAfines: ['pluck'], intencion: 'epica', bpm: [0.50, 0.70], energy: 1.02, intensity: 1.00, progression: 'uplifting' },
      { name: 'night', variantesDeBateria: ['variantA', 'rodilloGoa', 'abiertoYCerrado'], tempoPropio: { min: 138, max: 145 } /* 11-13, juez de caras: su carta */, emocion: 'misterio', caracterAnadido: 'emocion', bancos: { arp: 'wt-pluck', instrument: 'acid' }, scale: 'arabic', knobDeEscala: 'GOA_HIJAZ',     subgenre: 'goa-night',     lead: 'pluck', leadsAfines: ['acid'],    intencion: 'intima', bpm: [0.10, 0.40], energy: 0.86, intensity: 0.96, progression: 'darkPsy' },
      // AMPLIACIÓN 2026-08-30: goa era la familia MÁS POBRE del catálogo (4 caras) para un
      // género que en la realidad se subdivide muchísimo. Las tres ramas que faltaban:
      // FULL-ON: el psy bailable de festival — bajo rodante de tresillo bajo el kick, agudo
      // brillante y melodía directa. Es la cara más popular del género y no estaba.
      { name: 'full-on', variantesDeBateria: ['variantB', 'abiertoYCerrado'], bancos: { synth_stab: 'acid-stab', instrument: 'acid' }, intencion: 'visceral', subgenre: 'goa', lead: 'acid', leadsAfines: ['supersaw'], acid: { slide: 0.4, oct: 0.25, dens: 0.8 /* línea corrida: su carta pide 12-16 notas por compás (con 0,62 a media densidad tocaba 6) */ }, /* 12-11, «y más [303] en goa»: su carta ya pedía «acid + lead con motivo»; la 303 pasa a solista y el supersaw a afín */ bpm: [0.75, 1.00], energy: 1.20, intensity: 1.16, progression: 'uplifting', bassBank: 'sub' },
      // MORNING: el goa de amanecer — MAYOR, luminoso, melódico y amable. El contrapeso de
      // forest y night, que son los dos oscuros; sin él la familia entera vivía de noche.
      { name: 'morning', cantaPorGrados: true, melody: { arp: -0.14, pasoDeDosGrados: 0.12 } /* 12-26, juez (canciones 4 y 7): SALTARINA, 27-35 % de paso; el goa de mañana canta frases que suben, no arpegios: los valores que se midieron en trance */, variantesDeBateria: ['abiertoYCerrado', 'variantA', 'trance96'], tempoPropio: { min: 141, max: 146 } /* 11-18, juez de electrónicos: su carta (140-147); con la franja del género caía a 139 */, bancos: { arp: 'wt-pluck', instrument: 'acid' }, intencion: 'epica', emocion: 'euforia', subgenre: 'goa', lead: 'pluck', leadsAfines: ['supersaw'], bpm: [0.40, 0.60], energy: 1.08, intensity: 1.02, progression: 'uplifting', bassBank: 'sub' },
      // TWILIGHT: el escalón entre night y forest — más rápido y retorcido, arpegios que se
      // muerden la cola, sin llegar a la locura del dark psy.
      { name: 'twilight', variantesDeBateria: ['abiertoYCerrado', 'variantB', 'rodilloGoa'], tempoPropio: { min: 144, max: 148 } /* 11-18, juez de electrónicos: su carta; con la franja del género caía en el borde */, emocion: 'misterio', caracterAnadido: 'emocion', scale: 'arabic', knobDeEscala: 'GOA_HIJAZ', intencion: 'visceral', subgenre: 'goa', lead: 'acid', leadsAfines: ['supersaw'], acid: { slide: 0.42, oct: 0.3, dens: 0.64 }, bpm: [0.50, 0.80], energy: 1.14, intensity: 1.12, progression: 'darkPsy', bassBank: 'reese' },
    ],
    // PSYTRANCE: caras propias (antes compartía tranceFamily con trance/edm → igual que goa).
    // fullon/forest/twilight/darkpsy/progressive, cada una con lead pin-eado + espacio por cara
    // (bloque psy en recipeSpaceShape). Requiere 'psytrance' en el gate de recipe.lead ~1680.
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; pad, arp y stab del mapa en las cinco). Knob: CARAS_CON_PALETA = false.
    psytranceFamily: [
      // bpm (11-03): fracciones del rango NUEVO 130-165, cada cara a su subgénero (progressive 130-136 … darkpsy 150-165).
      // BATERÍA Y ESCALA DE PSYTRANCE (2026-12-11, «haz lo mismo con psytrance», tras goa): el charles de sus variantes no sonaba
      // (lo ponía la sección) y nunca se abría; en 6 de 11 grabaciones de referencias/psytrance el agudo se abre en la «y».
      // Cada cara pide las variantes de su género con `variantesDeBateria` (sin `quiebro`, que quitaba el bombo del 4 en
      // todos los compases, ni `offbeatPuro`, que deja el bajo en silencio). forest y twilight fijan phrygian: su carta pide
      // la segunda menor y las tres canciones medidas salieron en menor armónica, sin ella. La melodía no se toca: ya
      // llena el 71-94 % de las semicorcheas (referencias 80-100 %).
      { name: 'fullon', variantesDeBateria: ['variantA', 'variantB', 'bajoRodante', 'hatsRapidos'], tempoPropio: { min: 143, max: 147 } /* 11-18, juez de electrónicos: su carta (140-148, centro 144-146); sonaba a 139 */, bassBank: 'sub', bancos: { pad: 'darkpad', arp: 'acid', synth_stab: 'supersaw' }, subgenre: 'psy-fullon',      lead: 'acid', leadsAfines: ['lead'],     intencion: 'visceral', bpm: [0.23, 0.43], energy: 1.22, intensity: 1.18, progression: 'dubVamp', progresionPropia: true, esVamp: true /* 12-26, juez de caras: carta «un solo centro casi inmóvil, ≤2 acordes por 16, la tónica en ≥80 %»; nadie leía su progresión y sonaba la bolsa del género (v-iv-III-iv en el pico) sobre un bajo clavado en la tónica. i-i-iv-i: el iv lleva la tónica dentro */ }, // rodante, energía máxima
      { name: 'forest', variantesDeBateria: ['variantA', 'variantB', 'bajoRodante', 'hatsRapidos'], scale: 'phrygian', intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion',      bassBank: 'reese', bancos: { pad: 'industrial-drone', arp: 'wt-pluck', synth_stab: 'wt-stab-digital' }, subgenre: 'psy-forest',      lead: 'acid', leadsAfines: ['lead'], acid: { dens: 0.45 } /* 11-24, juez: su carta pide el lead escaso o como efecto (≤6 notas/compás: aquí manda la percusión orgánica) y salía a 8; va en la dirección del «guau guau» del 10-21 */,     bpm: [0.51, 0.80], energy: 1.10, intensity: 1.16, progression: 'technoPedal', esVamp: true /* 12-26, juez de caras: carta «sin progresión: acorde fijo o sin acorde»; sonaban hasta cuatro raíces de la bolsa del género (bVII-bII-III-bII en el pico) */ },                                // orgánico, squelch cavernoso
      { name: 'twilight', techoDelBajo: 40 /* 12-26, juez: su carta, MIDI 28-40 */, variantesDeBateria: ['variantA', 'variantB', 'bajoRodante', 'hatsRapidos'], scale: 'phrygian', tempoPropio: { min: 143, max: 148 } /* 11-18, juez de electrónicos: su carta; con la franja del género caía en el borde */, frasesFuera: ['psy-rolling-line', 'psy-morphing-lead', 'psy-acid-twist', 'psy-octave-chase', 'psy-alternancia-octava'] /* 11-18, carta: lead ≤8 notas/compás; estas son rodantes de 13-16 */, intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion',    bassBank: 'sub', bancos: { pad: 'wt-pad-oscuro', arp: 'pluck', synth_stab: 'hoover' }, subgenre: 'psy-twilight',    lead: 'supersaw', leadsAfines: ['acid'], bpm: [0.29, 0.46], energy: 1.02, intensity: 1.06, progression: 'technoMinimal', progresionPropia: true, esVamp: true /* 12-26, juez de caras: carta «frigio oscuro, tónica fija, ≤2 acordes por 16»; sonaba bII-iv-bVII-i de la bolsa, sin la tónica al empezar. i-i-i-bVII: el bVII frigio trae la b2 */ },                                  // medio, melódico
      { name: 'darkpsy', variantesDeBateria: ['variantA', 'variantB', 'bajoRodante', 'hatsRapidos'],     leadDeEfecto: true, bajoSinTregua: true, bassBank: 'infernalbass', bancos: { pad: 'industrial-drone', arp: 'hard-electro-stab', synth_stab: 'industrial-stab' }, subgenre: 'psy-dark',        lead: 'lead', leadsAfines: ['acid'],     intencion: 'visceral', bpm: [0.57, 1.00], energy: 1.24, intensity: 1.22, progression: 'dark' },            // rápido y oscuro
      { name: 'progressive', variantesDeBateria: ['variantA', 'variantB', 'bajoRodante', 'hatsRapidos'], tempoPropio: { min: 133, max: 137 } /* 11-18, juez de electrónicos: su carta (132-138); sonaba a 131 */, frasesFuera: ['psy-rolling-line', 'psy-morphing-lead', 'psy-acid-twist', 'psy-octave-chase', 'psy-alternancia-octava'] /* 11-18, carta: pluck de 6-12 notas/compás; estas son rodantes de 13-16 */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', bassBank: 'sub', bancos: { pad: 'wt-pad-pulso', arp: 'wt-pluck', synth_stab: 'pluck' }, subgenre: 'psy-progressive', riffDeBajo: 'contratiempo-psy', lead: 'supersaw', leadsAfines: ['acid'], melody: { densidad: 2, hueco: 0.4, repite: 0.5 } /* 11-03: la cara con más lead (5,9 notas/compás); el psy progresivo susurra un motivo */, bpm: [0.00, 0.17], energy: 0.94, intensity: 0.96, progression: 'uplifting' },                              // hipnótico, aireado
    ],
    // SYNTHWAVE: antes compartía tranceFamily y podía salir como "minimal-psy",
    // que cambia parámetros pero no identidad. Aquí la variedad es retro: neon
    // nocturno, persecución arpegiada, balada VHS y clímax de estadio.
    // bassBank FIJADO (2026-08-11, oído del usuario: "¿el bajo de cuerda es correcto en
    // synthwave?" — NO lo es): sin bassBank en la receta, el bajo HEREDA el del género
    // anterior (la clase de arrastre documentada en asiandub/celta) y un contrabajo de jazz
    // se quedaba sonando bajo los sintes. bass-electric es lo que el mapa del género ya
    // declara; la receta lo IMPONE en el límite de canción, que es donde vive el arrastre.
    // (sub probado y REVERTIDO el mismo día: sin cuerpo, "parece ambiental" — ver el mapa.)
    // EL BAJO TAMBIÉN ES LA CARA (2026-08-28): seis de las siete caras declaraban el
    // MISMO bassBank ('bass-electric'), así que por mucho que cambiaran tempo, progresión
    // y energía, el cimiento sonaba idéntico en todas. Ahora el sub para las nocturnas
    // (neon-noir, night-drive), el reese para la persecución (arcade-chase) y el eléctrico
    // se queda donde es idiomático: la balada VHS, el himno retro y outrun.
    // PALETA POR CARA (2026-10-21, censo: 3 clonadas; seis caras sin lead propio y un solo pad). Knob: CARAS_CON_PALETA = false.
    // LA SEGUNDA VOZ TAMBIÉN ES DE LA CARA (2026-12-16, auditoría de caras): `instrument` —el contracanto donde el lead
    // calla— sonaba con la `bell` del mapa en 9 de las 10 caras. Ahora cada una pone la suya, de los 80 y lejos de su
    // lead y su arpegio: campana FM, pluck de tabla de ondas, el coro «aah» de los Fairlight, marimba FM o el CP80.
    // Darksynth y carpenter se quedan la campana del mapa: el terror de sintetizador.
    // LA BATERÍA ROTA POR CANCIÓN (2026-12-25, el usuario: «arregla lo que flojea»; auditoría de caras: batería 0,00-0,13
    // entre las canciones de una cara, siete de diez RÍGIDAS). Cada cara lleva su lista de esqueletos, todos dentro de su
    // carta (cuatro al suelo donde la pide, la caja en 2 y 4), y la máquina cambia con la canción (bases-de-club-data.js).
    // Neon-noir, la balada e italo-disco se quedan con su único ritmo, que es su carta; ahí solo cambia la máquina.
    synthwaveFamily: [
      // EL VAMP DE NEON-NOIR Y EL bII DE ARCADE-CHASE (2026-12-25, juez de caras: CARTA armonía en las dos). Sus progresiones
      // —i-VII de cine negro y i-bII-i-v de persecución— estaban declaradas y no las leía nadie: sonaba la bolsa del género,
      // cuatro raíces por frase en la cara más quieta y ni un bII en la más tensa. `esVamp` y `progresionPropia` hacen que
      // se lean. La escala va fijada porque es la que hace verdad el acorde: en menor armónica el VII es la sensible
      // (disminuido, no el bVII que baja), y el bII solo existe en frigio.
      { name: 'neon-noir', esVamp: true, scale: 'minor', drumVariant: 'cajaEnorme' /* 12-06, juez de caras: su carta, batería sobria con la caja en 2 y 4 y poco charles; sonaban 14 golpes por compás */, emocion: 'misterio', caracterAnadido: 'emocion', lead: 'wt-lead', bancos: { pad: 'wt-pad-oscuro', arp: 'wt-pluck', instrument: 'fm-bell' }, intencion: 'intima', subgenre: 'synthwave', bpm: [0.10, 0.40], energy: 0.86, intensity: 0.88, progression: 'modal' , bassBank: 'sub' },
      { name: 'outrun', variantesDeBateria: ['tomsDeCierre', 'variantA', 'cajaQueSeAdelanta'] /* 11-13, juez de caras: la batería de su carta; 12-25: tres maneras, todas a cuatro al suelo con la caja en 2 y 4 */, emocion: 'osadia', caracterAnadido: 'emocion', lead: 'lead', bancos: { pad: 'supersaw', arp: 'wt-stab-synthwave', instrument: 'wt-pluck' }, intencion: 'visceral', subgenre: 'synthwave', bpm: [0.58, 0.95], energy: 1.16, intensity: 1.12, progression: 'uplifting' , bassBank: 'bajo-outrun' },
      { name: 'vhs-ballad', drumVariant: 'baladaAMedioTiempo', drumVariantAlta: 'baladaAMedioTiempo' /* 12-06, juez de caras: su carta, balada a medio tiempo con la caja sola en el 3; el bombo daba cuatro golpes */, tempoPropio: { min: 65, max: 95 } /* 11-14, juez de caras: su carta */, lead: 'fm-epiano', bancos: { pad: 'wt-pad-vocal', arp: 'bell', instrument: 'voz-ah' }, hermanos: { pad: ['cuerdas-de-maquina'] } /* 11-23: las cuerdas de máquina, por canción */, intencion: 'intima', subgenre: 'synthwave', bpm: [0.00, 0.28], energy: 0.78, intensity: 0.80, progression: 'minor' , bassBank: 'bass-electric' },
      { name: 'arcade-chase', variantesDeBateria: ['charlesEnSemis', 'variantA', 'italoCuatro'], progresionPropia: true, scale: 'phrygian', intencion: 'visceral', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion', lead: 'wt-stab-digital', bancos: { pad: 'darkpad', arp: 'electro-arp', instrument: 'fm-marimba' }, subgenre: 'synthwave', bpm: [0.62, 1.00], energy: 1.12, intensity: 1.10, progression: 'tension' , bassBank: 'reese' },
      { name: 'retro-anthem', frasesFuera: ['synthwave-chase', 'synthwave-pulso-corchea', 'synthwave-bajo-melodico', 'synthwave-cromatismo-noir'] /* 12-25, juez: SALTARINA; su carta es un himno y esas cuatro son persecución, arpegio de corcheas, bajo cantado y suspense: de ahí salía también el tema del estribillo */, variantesDeBateria: ['italoCuatro', 'cajaQueSeAdelanta', 'variantA'], emocion: 'himno', caracterAnadido: 'emocion', lead: 'supersaw', leadsAfines: ['lead', 'wt-lead'] /* 12-16: era fm-brass-80s, puesto por la paleta automática del 10-21 sobre el «trompeta sobra en synthwave» del usuario (09-11) */, bancos: { pad: 'supersaw', arp: 'pluck', instrument: 'voz-ah', texture: 'cuerdas-de-maquina' }, hermanos: { pad: ['wt-pad-vocal', 'wt-pad-pulso'] } /* 12-16: el supersaw no tiene familia y heredaba el pad oscuro de las hermanas en un himno mayor; y el colchón de fondo, la máquina de cuerdas en vez del darkpad de las nocturnas */, fraseo: 'onda', scale: 'major', intencion: 'epica', subgenre: 'synthwave', bpm: [0.42, 0.75], energy: 1.08, intensity: 1.04, progression: 'pop' , bassBank: 'bajo-outrun' },
      { name: 'night-drive', variantesDeBateria: ['italoCuatro', 'variantA'], intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', lead: 'wt-lead', leadsAfines: ['lead', 'supersaw'] /* 12-16: era pluck (paleta automática del 10-21); un pluck de melodía se entierra bajo el arpegio (09-09) */, bancos: { pad: 'wt-pad-pulso', arp: 'fm-bell', instrument: 'epiano-cp80' }, hermanos: { arp: ['bell', 'electro-arp'], pad: [] /* 12-18, carta: «pad que pulsa»; heredaba el pad genérico, que no pulsa */ } /* 12-16: la campana no tiene familia y heredaba cualquier sinte de sus hermanas, hasta el stab duro de darksynth en una cara íntima */, subgenre: 'synthwave', bpm: [0.25, 0.58], energy: 0.94, intensity: 0.92, progression: 'deepHouse' , bassBank: 'sub' },
      // DARKSYNTH (2026-08-26, del radar del usuario — el darksynth francés): el
      // synthwave que muerde — menor oscura, caña arriba, bajo SYNTH gordo (no el
      // eléctrico de las demás caras) y la agresividad como emoción declarada.
      { name: 'darksynth', variantesDeBateria: ['charlesEnSemis', 'variantB', 'italoCuatro'], lead: 'hoover', bancos: { pad: 'wt-pad-oscuro', arp: 'hard-electro-stab' }, intencion: 'visceral', emocion: 'agresividad', subgenre: 'synthwave', bpm: [0.55, 0.90], energy: 1.22, intensity: 1.18, progression: 'minor', bassBank: 'reese' },
      // CARPENTER (2026-08-31, oído: "¿podemos dar más caña a synthwave?… se ha quedado un
      // poco flojo"). Le faltaba el extremo duro del género —el synthwave de terror, el del
      // cine de miedo de los 80— y su cara más agresiva era `darksynth` a 1,22. Esta es la que
      // corre: la más rápida del género, visceral, con el lead distorsionado en vez de
      // supersaw y la progresión más oscura del pool. Con el pulso a semicorcheas por estar
      // por encima de 1,14, que es lo que de verdad da la sensación de velocidad.
      { name: 'carpenter', variantesDeBateria: ['charlesEnSemis', 'variantB', 'pulsoElectro'], tempoPropio: { min: 118, max: 126 } /* 11-18, juez de electrónicos: su carta; con la franja del género caía en el borde */, bancos: { pad: 'darkpad', arp: 'wt-pluck' }, intencion: 'visceral', emocion: 'agresividad', subgenre: 'synthwave', lead: 'distorted', leadsAfines: ['supersaw'], bpm: [0.82, 1.00], energy: 1.30, intensity: 1.26, progression: 'darkPsy', bassBank: 'bajo-outrun' /* 12-16: sin bajo propio heredaba el eléctrico del mapa; el terror de sintetizador va sobre un bajo de secuenciador */ },
      // HOMENAJE AL TEMA DE SERIE DE ACCIÓN DE LOS 80 (2026-08-30, a petición del oído:
      // "que incluya también un homenaje"). El modelo es el instrumental de televisión de
      // 1982: NO es una cara más de synthwave, es un tipo de pieza distinto y por eso va
      // aparte en vez de retocar las otras siete.
      // Lo que lo hace reconocible NO son los timbres, son tres decisiones:
      //   · la armonía casi INMÓVIL — un vamp menor, no una progresión que viaja. De ahí
      //     `progression: 'modal'`: la tensión no la pone el acorde, la pone la insistencia.
      //   · el bajo SECUENCIADO sin tregua, que es el motor de la pieza (ver el patrón de
      //     dieciseisavos que se le cablea aparte).
      //   · un lead MONOFÓNICO y declamado, casi de fanfarria, no un colchón de acordes.
      // Tempo de persecución contenida (~110-120), menor, y épica sin grandilocuencia:
      // la energía viene del pulso, así que ni intensity ni energy se disparan.
      { name: 'pursuit-theme', emocion: 'ansiedad', caracterAnadido: 'emocion', bancos: { pad: 'supersaw', arp: 'electro-arp', instrument: 'fm-bell' }, fraseo: 'onda', intencion: 'epica', subgenre: 'synthwave', lead: 'supersaw', leadsAfines: ['wt-lead', 'lead'] /* 12-16: era ['pluck'] (08-30), anterior a sacar el pluck de la melodía (09-09) */, bpm: [0.45, 0.72], energy: 1.04, intensity: 1.00, progression: 'modal', bassBank: 'sub', pulso: 1 },   // persecución de serie ochentera: el secuenciador que NO PARA (pulso denso aunque su energía sea media) y el lead ancho y punzante, no el saw+square genérico
      // ITALO-DISCO (2026-08-30): el ANCESTRO del género — el disco de secuenciador de finales de los 70. Las otras
      // ocho caras son casi todas menores y nocturnas; a synthwave le faltaba el polo de LUZ.
      // Lo que la define: MAYOR (progression 'uplifting', la única con esta pareja de
      // mayor + bailable), tempo alto de pista de baile, y el ARPEGIO como protagonista
      // absoluto — no un adorno de fondo, la melodía misma. Bajo `sub` redondo y continuo
      // bajo el cuatro-por-cuatro, sin el mordiente del reese ni el pulso del eléctrico.
      { name: 'italo-disco', drumVariant: 'italoCuatro' /* 11-14, juez de caras: la batería de su carta */, bancos: { pad: 'wt-pad-vocal', arp: 'wt-stab-synthwave', instrument: 'voz-ah', texture: 'cuerdas-de-maquina' /* 12-16: el polo de luz no va sobre el darkpad de las nocturnas; las cuerdas de máquina de Múnich */ }, intencion: 'epica', emocion: 'euforia', subgenre: 'synthwave', lead: 'pluck', leadsAfines: ['supersaw'], bpm: [0.62, 0.92], energy: 1.14, intensity: 1.06, progression: 'uplifting', bassBank: 'sub', hermanos: { bass: ['bajo-sh101'] } /* 11-23, «¿algo más de las Roland?»: en algunas canciones, el bajo de la monofónica de bolsillo */ },
    ],
    // NIVELACIÓN DE FAMILIAS POBRES (auditoría 2026-07-02: 9 familias con solo 3
    // recetas frente a las 26 de celta → poca variedad estructural real; varios
    // géneros COMPARTEN la misma familia, así que ampliar una beneficia a todos).
    // Solo claves de progresión ya seleccionables (el validador lo exige).
    hardFamily: [
    // PALETA POR CARA (2026-09-16, censo): seis caras, un timbre. Hasta el 2026-10-29 las compartía
    // hardcore; ahora tiene las suyas (hardcoreFamily, abajo).
    // early-rave lleva HOOVER (el Alpha Juno del 92: aquí es retro A PROPÓSITO, es la cara del
    // rave de época) y uptempo, que es el hardcore de ahora, la wavetable metálica. El
    // `synth_stab` NUNCA usa `distorted`: es el timbre del lead de estos géneros y el
    // acompañamiento sonaba con la voz del solista (ver el pool en accomp-reroll).

    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      // EL BAJO DE CADA CARA (2026-12-18, «siempre los mismos»): gabber sonaba infernalbass en 11 de 11 canciones. Cada cara
      // un bajo sucio de su idioma y `bajosAfines` para cuando vuelve; nada limpio. martillo no: su carta, «el bombo ES el bajo».
      { name: 'martillo', variantesDeBateria: ['negras'], bancos: { synth_stab: 'industrial-stab' }, hermanos: { synth_stab: ['electro-arp', 'fm-metal'] } /* 11-17, censo de motores: todo sustractivo; entra el clang de FM */, intencion: 'visceral', subgenre: 'hard', bpm: [0.50, 0.90], energy: 1.15, intensity: 1.15, progression: 'industrialHard' },
      { name: 'rave', ultimaVuelta: ['desplazada'], pistasDeLaUltimaVuelta: ['instrument', 'synth_stab'] /* 12-26, como makina: la segunda voz llevaba el mismo ritmo en el 70 % de 108 compases (canción 1) */, bassBank: 'reese', bajosAfines: ['infernalbass', 'fm-bass-lately'], variantesDeBateria: ['negras'], emocion: 'himno', caracterAnadido: 'emocion', bancos: { pad: 'supersaw' }, intencion: 'epica',     subgenre: 'hard', bpm: [0.00, 0.60] /* 11-12, carta 175-190 */, energy: 1.05, intensity: 1.05, progression: 'tension' },
      { name: 'doom', hermanos: { pad: [] } /* 12-18, lista de riesgo: el drone ES la cara; salía supersaw en 23/40 */, bassBank: 'infernalbass', bajosAfines: ['wt-growl'], variantesDeBateria: ['negrasDoom'], bancos: { pad: 'industrial-drone' }, intencion: 'hipnotica',     subgenre: 'hard', bpm: [0.00, 0.40], tempoPropio: { min: 150, max: 170 } /* 2026-11-05: doomcore 150-158; en la franja de gabber caía a 175-185 */, energy: 0.92, intensity: 1.00, progression: 'dark' },
      { name: 'rotterdam', bassBank: 'infernalbass', bajosAfines: ['reese', 'wt-growl'], variantesDeBateria: ['negras'], riffDeStab: true /* 11-17: su stab da los cuatro contratiempos (acabado-saneo-y-registro.js) */, bancos: { chords: 'industrial-stab', synth_stab: 'industrial-stab' }, hermanos: { synth_stab: ['electro-arp', 'fm-metal'] }, intencion: 'visceral', subgenre: 'hard', bpm: [0.55, 0.85], energy: 1.18, intensity: 1.16, progression: 'industrialHard' }, // gabber clásico: martillo constante
      { name: 'uptempo', bassBank: 'wt-growl', bajosAfines: ['infernalbass', 'fm-bass-lately'], variantesDeBateria: ['negras'], bancos: { synth_stab: 'wt-metal' }, intencion: 'visceral',   subgenre: 'hard', tempoPropio: { min: 200, max: 208 } /* 11-17, juez: su carta pide 200-230 y la franja de gabber acaba en 200 (sonaba a 197) */, bpm: [0.80, 1.00], energy: 1.25, intensity: 1.20, progression: 'darkPsy' },        // el extremo moderno: velocidad como estética
      { name: 'early-rave', bassBank: 'reese', bajosAfines: ['infernalbass'], variantesDeBateria: ['negras'], emocion: 'danza', caracterAnadido: 'emocion', bancos: { synth_stab: 'hoover' }, intencion: 'epica', subgenre: 'hard', bpm: [0.20, 0.50], tempoPropio: { min: 155, max: 175 } /* 2026-11-05: el gabber temprano iba a 160-165, no a 180-187 */, energy: 1.00, intensity: 1.00, progression: 'tension' },       // hoover/rave 92: más groove que muro
    ],
    // HARDCORE CON CARAS PROPIAS (2026-10-29, carta de idioma de los duros, punto 1). Compartía
    // hardFamily con gabber: las mismas seis caras 20 BPM más lentas, con lo que uptempo caía a
    // 171-175 (el real va a 200-230), rotterdam por debajo de 175 y rave en `tension`, cuando a
    // 160-170 el idioma es el happy hardcore, en MAYOR y con piano. Aquí el hardcore de su tempo
    // (155-175): el happy (mayor, piano y stabs, I-V-vi-IV), el UK hardcore (himno trance acelerado
    // con supersaw), la makina (el riff melódico sobre el bombo rebotón) y las dos caras de gabber
    // que la carta da por buenas a este tempo, early-rave y doom. Martillo, rotterdam y uptempo
    // se quedan en gabber: solo tienen sentido a su tempo.
    hardcoreFamily: [
      // MEDIDO CARA A CARA (2026-10-29): las cinco sonaban con la 303 de gabber en el bajo, el stab industrial del mapa en
      // `instrument`, escala de blues las que no declaraban otra y swing 0,11; y el piano de happy iba a `chords`, una
      // pista que hardcore NO tiene (nunca sonaba). El piano del happy hardcore se toca a golpes de acorde: va al stab.
      { name: 'happy-hardcore', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['instrument'] /* 12-25, juez: los golpes de la segunda voz no estrenaban nada en el último pico */, timbresFijos: true, drumVariant: ['happy', 'happyPalmadaDoble', 'happyCorrido'], scale: 'major', emocion: 'euforia', caracterAnadido: 'emocion', intencion: 'festiva', lead: 'supersaw', swing: 0.02, bassBank: 'sub', bancos: { synth_stab: 'piano-acoustic', instrument: 'juno-stab' }, subgenre: 'hard', bpm: [0.55, 1.00], energy: 1.12, intensity: 1.08, progression: 'pop' },          // 166-175: piano en los acordes, stab y supersaw arriba
      { name: 'uk-hardcore', drumVariant: ['ukHardcore', 'ukHardcoreAbierto', 'ukHardcoreSubida'], emocion: 'himno', caracterAnadido: 'emocion', intencion: 'epica', lead: 'supersaw', scale: 'minor', swing: 0.02, bassBank: 'sub', bancos: { pad: 'supersaw', synth_stab: 'hard-electro-stab', instrument: 'piano-acoustic' }, hermanos: { pad: ['pad'] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, subgenre: 'hard', bpm: [0.70, 1.00], energy: 1.15, intensity: 1.12, progression: 'epicTrance' },                     // 169-175: el trance de festival a tempo de hardcore. 10-30 (timbre 0,00 en 3 canciones): el piano pasa a `instrument` y el stab, de la mitad dura, cambia de hermano por canción
      { name: 'makina', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['instrument'] /* 12-26, como happy: la segunda voz llegaba al final del último pico sin estrenar nada (canción 2, 24 compases) */, drumVariant: ['makina', 'makinaCaja', 'makinaMaquina'], emocion: 'danza', caracterAnadido: 'emocion', intencion: 'festiva', lead: 'hoover', scale: 'minor', swing: 0.02, bassBank: 'sub', bancos: { synth_stab: 'hard-electro-stab', instrument: 'pluck' }, hermanos: { synth_stab: [] } /* 11-17, juez: los stabs de makina son su carta y el sorteo de hermanos ponía acid-stab (0 % de compases) */, subgenre: 'hard', bpm: [0.50, 0.90], energy: 1.10, intensity: 1.10, progression: 'uplifting' },                                    // 165-173: riff melódico y bajo a contratiempo
      // EL RAVE DE 1991-92 VA A 135-150 (2026-10-29, carta de idioma): «Charly» ~140, «On a Ragga Tip» ~150. El suelo de
      // hardcore (155) la dejaba en 159-165, ya happy hardcore. tempoPropio 136-156 → 140-146 con su franja.
      { name: 'early-rave', timbresFijos: true, drumVariant: ['breakDeRave', 'breakDeRaveAmen', 'breakDeRavePalmas'], emocion: 'danza', caracterAnadido: 'emocion', scale: 'minor', swing: 0.02, bassBank: 'sub', bancos: { synth_stab: 'hoover', instrument: 'piano-acoustic' }, intencion: 'epica', subgenre: 'hard', bpm: [0.20, 0.50], tempoPropio: { min: 136, max: 156 }, energy: 1.00, intensity: 1.00, progression: 'tension' },                                                                 // 159-165: el hoover del 92 a su tempo
      { name: 'doom', ultimaVuelta: ['desplazada', 'rebote'] /* 12-26, juez (canción 3): el stab acababa el último pico con 29 compases ya oídos */, hermanos: { pad: [] } /* 12-18, lista de riesgo: el drone ES la cara; salía supersaw en 24/40 */, drumVariant: ['doomcore', 'doomcoreCadena', 'doomcoreGolpe'], scale: 'phrygian', swing: 0.02, bassBank: 'sub', lead: 'distorted', bancos: { pad: 'industrial-drone', instrument: 'industrial-stab', synth_stab: 'acid-stab' }, intencion: 'hipnotica', subgenre: 'hard', bpm: [0.00, 0.40], energy: 0.92, intensity: 1.00, progression: 'dark' },                                                                                                                  // 155-163: doomcore, drone y lentitud. 10-30: el lead del sorteo era industrial-stab, el MISMO de `instrument` (dos voces iguales); su lead y un stab duro que varía
    ],
    bassFamily: [
    // PALETA POR CARA (2026-09-16, censo): seis caras de drum and bass con un solo timbre.
    // liquid → Rhodes (el liquid ES el soul del dnb); neuro → growl de wavetable (el neurofunk
    // son bajos diseñados); jump-up → reese; jungle → coro vocal en el pad; halftime → pad vocal.

      // subgenre dnb-* (2026-08-23): clave ÚNICA para el bloque DNB de recipeSpaceShape.
      { name: 'roller', buclesDelBreak: ['rodante'], scale: 'minor' /* 11-12, juez: sin escala le tocaba blues; carta menor/dórico */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', subgenre: 'dnb-roller', bpm: [0.40, 0.80], energy: 1.05, intensity: 1.05, progression: 'technoMinimal', esVamp: true /* 12-21, juez de caras: carta «casi estática, un acorde o un pedal» (≤2 raíces) y psyProgressive i-bVII-VI-bVII daba 6 raíces; el tema es el bajo rodante, la armonía solo lo sostiene */, rollo: { paso: 2, salto: 0 } },
      { name: 'liquid', solistaProtagonista: true /* 12-07, juez de caras: SALTARINA; en el drop al solista solo le quedaba la cola de la frase (2 notas por compás, 57 % de saltos grandes); en la cara melódica del género canta la frase entera */, buclesDelBreak: ['rodante'], emocion: 'nostalgia', caracterAnadido: 'emocion', bancos: { chords: 'rhodes' }, intencion: 'intima', subgenre: 'dnb-liquid', bpm: [0.20, 0.55], energy: 0.85, intensity: 0.85, progression: 'soulfulHouse', scale: 'major', rollo: { paso: 8, salto: 0 } },
      { name: 'neuro', buclesDelBreak: ['rodante'], intencion: 'visceral', emocion: 'furia', caracterAnadido: 'intencion,emocion', bancos: { bass_synth: 'wt-growl' },  subgenre: 'dnb-neuro', bpm: [0.55, 0.95], energy: 1.15, intensity: 1.18, progression: 'darkPsy', rollo: { paso: 1, salto: 0.45 } },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 178 BPM y su carta pide 165-175: el jungle dentro del DnB vive en 165-175; el rango del DnB lo subía. La franja bpm se lee dentro de ese rango.
      { name: 'jungle', buclesDelBreak: ['amen', 'amen-cortado'] /* 12-04, juez: el Amen de su carta (partido y saltón no lo tocaban) */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { pad: 'voz-coro' }, subgenre: 'dnb-jungle', tempoPropio: { min: 165, max: 175 }, bpm: [0.60, 0.95], energy: 1.10, intensity: 1.08, progression: 'minor' },   // breaks troceados, sabor 94
      { name: 'halftime', buclesDelBreak: ['medio-tiempo'], scale: 'minor' /* 11-12, juez: sin escala le tocaba blues; carta menor/frigio */, intencion: 'visceral', emocion: 'misterio', caracterAnadido: 'intencion,emocion', bancos: { pad: 'wt-pad-vocal' }, subgenre: 'dnb-halftime', bpm: [0.15, 0.45], energy: 0.92, intensity: 1.00, progression: 'technoMinimal', esVamp: true /* 12-25, juez de caras: carta «oscura, estática, ≤2 acordes por 8»; sonaban 5 raíces de la bolsa del género (su i-v-iv-i no lo leía nadie, y son tres acordes) */, rollo: { paso: 8, salto: 0.15} },    // pesado a medio tiempo
      { name: 'jump-up', buclesDelBreak: ['regular'], intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { bass_synth: 'reese' }, subgenre: 'dnb-jumpup', bpm: [0.45, 0.80], energy: 1.12, intensity: 1.10, ultimaVueltaDelBajo: ['mover', 'fantasma', 'color'] /* 12-26, juez: el reese daba 91 compases con seis figuras */, progression: 'technoPedal', esVamp: true /* 12-25, juez de caras: carta «sin armonía real: el riff sobre una tónica»; sonaban 4 raíces por 8 compases de la bolsa del género */, rollo: { paso: 4, salto: 0.7} }, // bajo saltarín protagonista
    ],
    // DUBSTEP: caras propias (antes compartía bassFamily con dnb → sonaba a dnb). deep/tearout/
    // melodic/riddim/halftime, cada una con su wobble/sub (CARACTER_POR_RECETA en trigger-bass) y
    // su espacio (bloque dubstep en recipeSpaceShape). Progresiones ya seleccionables.
    // PALETA POR CARA (2026-10-21, censo de caras clonadas: las 5 caras declaraban el MISMO
    // timbre — solo cambiaba la partitura, y el oído oye el altavoz). Cada cara pone su solista
    // (`lead`), su bajo (`bassBank` → bass_synth) y el reese/pad que la distingue: deep = sub limpio
    // y pad vocal; tearout = growl y bajo infernal; melodic = supersaw ancho; riddim = metal y growl
    // martilleante; halftime = reese y pad oscuro. Mismo método que flamenco (09-15). Knob de A/B:
    // window.CARAS_CON_PALETA = false (vuelve a la receta sin timbres).
    dubstepFamily: [
      { name: 'deep', variantesDeBateria: ['sincopaDeBajo'] /* 11-12, juez: kick 1-3 en {0,3,10,11,14}, caja en 8 */, emocion: 'misterio', caracterAnadido: 'emocion',     subgenre: 'dubstep', lead: 'pluck', bassBank: 'sub', bancos: { pad: 'wt-pad-vocal' }, intencion: 'intima', bpm: [0.10, 0.40], energy: 0.85, intensity: 0.90, progression: 'technoMinimal', esVamp: true /* 12-19, juez de caras: carta ≤2 raíces por 8: i-i-i-VII; dark (i-v-iv-i) eran tres y la bolsa daba 4 */ /* 11-12: ambient es mayor (I-iii-vi-IV); en menor, la oscura */, scale: 'minor' /* 11-12, juez: carta «menor/frigio con b2»; iba en mayor */, wobble: { paso: 8, hueco: 0.35, octava: false } },  // sub limpio, espacioso
      { name: 'tearout',  subgenre: 'dubstep', lead: 'distorted', bassBank: 'infernalbass', bancos: { reese: 'wt-growl', pad: 'industrial-drone' }, intencion: 'visceral', bpm: [0.45, 0.80], energy: 1.18, intensity: 1.20, progression: 'darkPsy', wobble: { paso: 1, hueco: 0.05, octava: true } }, // agresivo, filo
      { name: 'melodic', solistaProtagonista: true /* 12-06, juez de caras: su carta, melodía cantable sobre el drop; el director dejaba al solista «respondiendo» al bajo */, intencion: 'epica', emocion: 'esperanza', caracterAnadido: 'intencion,emocion',  subgenre: 'dubstep', lead: 'wt-lead', bassBank: 'sub', bancos: { pad: 'supersaw' }, hermanos: { pad: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, bpm: [0.35, 0.65], energy: 1.00, intensity: 1.00, progression: 'epic', wobble: { paso: 4, hueco: 0.20, octava: false } },                          // emotivo, brillante
      { name: 'riddim', variantesDeBateria: ['halfTime'] /* 11-12, juez: kick 0, caja 8, charles ≤4 */, intencion: 'visceral', emocion: 'agresividad', caracterAnadido: 'intencion,emocion',   subgenre: 'dubstep', lead: 'wt-metal', bassBank: 'reese', bancos: { reese: 'wt-growl', pad: 'darkpad' }, bpm: [0.40, 0.70], energy: 1.10, intensity: 1.12, progression: 'technoPedal', esVamp: true /* 12-25, juez de caras: carta «sin armonía: 0-1 acorde por 16»; sonaban 4 raíces de la bolsa del género bajo el martilleo del riddim */, wobble: { paso: 3, hueco: 0.10, octava: true } },                        // medio, martilleante hueco
      { name: 'halftime', intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion', subgenre: 'dubstep', lead: 'fm-metal', bassBank: 'sub', bancos: { reese: 'reese', pad: 'wt-pad-oscuro' }, bpm: [0.15, 0.45], energy: 0.92, intensity: 1.02, progression: 'minor', wobble: { paso: 8, hueco: 0.15, octava: true } },                          // pesado a medio tiempo
    ],
    // BREAKBEAT: caras propias (antes compartía bassFamily con dnb/dubstep → sonaba a dnb,
    // feedback usuario 2026-07-13). nu-skool/electro/big-beat/funky/oldskool: cada una con su
    // carácter de bajo (CARACTER_POR_RECETA en trigger-bass) y su espacio (bloque breakbeat en
    // recipeSpaceShape). Progresiones ya seleccionables. big beat = lento y pesado; funky = shuffle
    // (el perfil breakbeat ya trae swing 0.22); oldskool = rave 92 hardcore breaks.
    // PALETA POR CARA (2026-10-21, mismo censo: 5 caras, 1 timbre). nuskool = 303 y growl; electro =
    // lead wavetable y bajo FM; bigbeat = distorsión, bajo infernal y hoover; funky = rhodes y bajo
    // eléctrico; oldskool = el hoover del rave del 92 sobre supersaw. Knob: CARAS_CON_PALETA = false.
    breakbeatFamily: [
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 144 BPM y su carta pide 130-140: nu skool breaks a 130-140. La franja bpm se lee dentro de ese rango.
      { name: 'nuskool', buclesDelBreak: ['rodado', 'funky', 'rodado-tenso'] /* 12-25, juez de caras (canción 3): su carta pide el bombo en el 1 y en el «y» del 3; por número de canción le caía el break gordo del big beat, con el bombo adelantado al 3 */, umbralDeTenida: 8 /* 12-07, juez de caras: SALTARINA; solo se ancla al acorde la nota de medio compás o más, no las de una negra (lead-con-modelo.js) */, intencion: 'visceral', emocion: 'furia', caracterAnadido: 'intencion,emocion',  lead: 'acid', leadsAfines: ['distorted', 'wt-lead', 'hoover'] /* 12-26: su carta deja libre «acid 303 o no» y era la 303 en todas */, bassBank: 'reese', bancos: { reese: 'reese', instrument: 'wt-stab-digital', pad: 'darkpad' }, hermanosEnRotacion: true, hermanos: { reese: ['wt-growl', 'infernalbass'], instrument: ['acid-stab', 'pluck'], pad: ['wt-pad-oscuro', 'wt-pad-pulso'] } /* 12-10, declarado-que-no-suena: con reese: 'wt-growl' el reese que la cara pide no sonaba en NINGUNA pista (el bajo no dobla al reese); el reese ancho de los breaks de los 2000 unas canciones, el growl otras */, subgenre: 'breakbeat', tempoPropio: { min: 130, max: 140 }, bpm: [0.60, 0.90], energy: 1.12, intensity: 1.10, progression: 'drone', progresionPropia: true /* 12-25, juez de caras (canciones 3 y 4): carta «menor oscura, estática, ≤2 acordes por 8»; sonaban 3 raíces de la bolsa del género (su i-bII-v-bII no lo leía nadie, y son tres). Dos compases en i y dos en bVII, leídos tal cual. No `esVamp`: con las anclas del vamp el 303 se ponía a saltar (SALTARINA en la canción 1, que estaba limpia) */ },
      { name: 'electro', tempoPropio: { min: 110, max: 132 } /* 11-12, juez: carta del electro clásico 110-132; sonaba a 144 */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion',  lead: 'wt-lead', bassBank: 'sub', bancos: { reese: 'fm-bass-lately', instrument: 'electro-arp', pad: 'wt-pad-pulso' }, buclesDelBreak: ['electro-recto', 'electro-doble', 'electro-corto'], hermanosEnRotacion: true, hermanos: { reese: ['bajo-sh101', 'reese'], instrument: ['wt-pluck', 'hard-electro-stab'], pad: ['pad', 'darkpad'] } /* 12-26: la monofónica de bolsillo (11-23) estaba en `bass`, una pista que breakbeat no crea: no sonó nunca. El riff del bajo es `reese` */, subgenre: 'breakbeat', bpm: [0.55, 0.85], energy: 1.08, intensity: 1.06, progression: 'technoMinimal' },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 139 BPM y su carta pide 100-135: el big beat va de 100 a 135, los clásicos hacia 110. La franja bpm se lee dentro de ese rango.
      { name: 'bigbeat', cantaPorGrados: true, umbralDeTenida: 8, solistaQueCanta: true /* 12-25, juez: SALTARINA; con el tema por grados (partitura-de-cancion.js), el riff anda también en el build y el pico */, melody: { salto: 0.4, repite: 0.4, arp: -0.15, pasoDeDosGrados: 0.08 }, fraseo: 'onda' /* 12-21, juez: SALTARINA (35 % de paso) y, sin la onda, frases sin reposo: el riff de big beat insiste, anda y descansa; no arpegia */, emocion: 'osadia', caracterAnadido: 'emocion',  lead: 'distorted', bassBank: 'sub', bancos: { reese: 'infernalbass', instrument: 'guitar-electric', pad: 'darkpad' }, buclesDelBreak: ['gordo', 'gordo-de-rock', 'gordo-arrastrado'], hermanosEnRotacion: true, hermanos: { reese: ['reese', 'wt-growl'], instrument: ['organ', 'pluck'], pad: ['wt-pad-oscuro', 'wt-pad-vocal'] } /* 12-26: como en funky, el bajo de la cara tocaba UNA nota por compás (bass_synth es el sub tenido) y era lo más fuerte de la mezcla, −11,7 dB; ahora toca el riff y el suelo es un sub */, subgenre: 'breakbeat', intencion: 'visceral', tempoPropio: { min: 100, max: 135 }, bpm: [0.30, 0.62], energy: 1.15, intensity: 1.12, progression: 'houseVamp', esVamp: true /* 12-19, juez de caras: carta «riff de blues/rock sobre 1-2 acordes»: I-IV; heroic eran ocho acordes y sonaban 3 raíces por 8 */, scale: 'major' },
      { name: 'funky', cantaPorGrados: true, umbralDeTenida: 8, solistaQueCanta: true, melody: { salto: 0.6, arp: -0.12, pasoDeDosGrados: 0.12 } /* 12-25, juez: SALTARINA; el Rhodes arpegiaba: ver bigbeat */, tempoPropio: { min: 125, max: 135 }, swing: 0.4 /* 11-30, juez de caras: el break de funk swinguea (carta 54-62 % MPC; sonaba al 53) */ /* 11-12, juez: carta 125-135; sonaba a 142 */, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', lead: 'rhodes', leadsAfines: ['trumpet', 'organ', 'sax'], bassBank: 'sub', bancos: { reese: 'bass-electric', instrument: 'clavinet', pad: 'wt-pad-vocal' } /* 12-26: el bajo eléctrico de su carta tocaba UNA nota por compás (bass_synth es el sub tenido de la familia, bajo-de-clip.js) y el riff sincopado lo hacía un sub en `reese`: estaban cambiados. Y la segunda voz era el pluck del género en todas las canciones */, hermanosEnRotacion: true, hermanos: { reese: ['bass-finger-kar'], instrument: ['guitar-electric-clean', 'pluck'], pad: ['pad', 'wt-pad-pulso'] }, buclesDelBreak: ['funky', 'funky-doble', 'funky-suelto'], scale: 'mixolydian',    subgenre: 'breakbeat', bpm: [0.45, 0.78], energy: 1.02, intensity: 1.00, progression: 'disco' },
      { name: 'oldskool', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['lead'] /* 12-25, juez: el hoover del último drop era el del primero, 39 compases */, solistaFijo: true /* 12-06, juez de caras: el hoover ES su carta; el solista de la vuelta lo cambiaba por otro sinte */, buclesDelBreak: ['rave', 'rave-partido', 'rave-corrido'] /* 12-06: el break de caja sobre el bombo a negras del rave del 92 (break-troceado.js) */, intencion: 'festiva', emocion: 'euforia', caracterAnadido: 'intencion,emocion', lead: 'hoover', bassBank: 'sub', bancos: { reese: 'reese', pad: 'darkpad', instrument: 'piano-acoustic' } /* 12-25, juez de caras: MOTOR-CONTRA-CARTA; su carta pide los stabs de piano del rave del 92 y «ningún supersaw», y la cara declaraba el supersaw en el colchón y ningún piano. Va en `instrument`: el breakbeat no crea pista de acordes */, hermanosEnRotacion: true, hermanos: { reese: ['fm-bass-lately', 'bajo-sh101'], instrument: ['piano-grand', 'juno-stab'], pad: ['wt-pad-oscuro', 'wt-pad-vocal'] } /* 12-26: las canciones se parecían en todo (0,09); el hoover se queda, rotan el bajo, el piano o el stab de rave y el colchón */, subgenre: 'breakbeat', bpm: [0.50, 0.80], energy: 1.05, intensity: 1.04, progression: 'minor' },
    ],
    // El trío rap (hiphop/trap/drill) compartía urbanFamily → misma variación de carácter por
    // canción (solo cambiaba la batería/808 a nivel de género). Auditoría 2026-07-13: familia
    // propia por género para que las CARAS reflejen la identidad. subgenre por género dispara su
    // firma de espacio (bloque URBAN_SPACE). Cada polo tímbrico ES distinto:
    //   hip-hop = boom-bap cálido, muestreo soul/jazz, cabezeo (85-95 bpm).
    //   trap    = 808 + rolls de hi-hat; dos polos, banger de club vs melódico/cloud.
    //   drill   = 808 deslizante, siniestro, disperso y agresivo (UK/Chicago).
    // EL SOLISTA DE CADA CARA (2026-10-03, `npm run variedad`: piano-acoustic en las 5 canciones). Sin `lead`, la
    // ventana de la paleta daba rhodes/órgano/campana, que son los timbres del colchón, los acordes y el arp: la
    // regla de no robarle el timbre al acompañamiento los descartaba y la melodía caía siempre al piano del mapa.
    // boom-bap el bucle de piano · jazzy vibráfono · soul el e-piano FM del R&B de los 90 · cloud campana FM
    // (no la del arp) · bounce el sinte que silba del G-funk. Y EL ACOMPAÑAMIENTO (2026-10-30, auditoría tanda A: sub, campana, pluck y pad en las 15 canciones de las 5 caras): boom-bap órgano, Rhodes y cuerdas de muestra sobre contrabajo · jazzy Rhodes y guitarra de jazz · soul cuerdas, Rhodes y órgano sobre bajo apagado · cloud pad vocal · bounce clavinet y e-piano FM del G-funk. Sin sierras ni stabs duros: TimbresHermanos presta los bancos entre caras.
    hiphopFamily: [
      { name: 'boom-bap', scale: 'minor', swing: 0.42 /* 12-26, juez: su carta, menor (salía blues) y swing de MPC 54-62 % (sonaba a 53) */, variantesDeBateria: ['boomBap', 'bombosDobles', 'fantasmas', 'variantA'] /* 11-16, juez de caras: «atrasado» corría la caja una semicorchea (167 ms) y la carta la pide en 2 y 4 */, intencion: 'hipnotica', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bassBank: 'upright-bass', bancos: { chords: 'organ', instrument: 'rhodes', arp: 'fm-marimba', pad: 'strings-ensemble' },  subgenre: 'hiphop', lead: 'piano-acoustic', leadsAfines: ['vibraphone'], bpm: [0.20, 0.50], energy: 0.95, intensity: 0.95, progression: 'minor', loop: { pasos: [0, 8], dur: 3, septima: false, laid: 1 }, planDeCapas: PLAN_DEL_VERSO_DE_HIPHOP },     // cabezeo clásico 90s
      { name: 'jazzy',     subgenre: 'hiphop', bassBank: 'upright-bass' /* 11-24: contrabajo que camina (carta); era bajo eléctrico de dedo */, bancos: { chords: 'rhodes', instrument: 'piano-acoustic', arp: 'guitar-electric-jazz', pad: 'pad' }, lead: 'vibraphone', leadsAfines: ['fm-epiano'], intencion: 'intima', bpm: [0.10, 0.40], energy: 0.85, intensity: 0.86, progression: 'modal', loop: { pasos: [0, 6, 10], dur: 2.5, septima: true, laid: 1 }, planDeCapas: PLAN_DEL_VERSO_DE_HIPHOP },  // boom bap laidback de Detroit, muestreo jazz
      { name: 'soul', emocion: 'esperanza', caracterAnadido: 'emocion',      subgenre: 'hiphop', bassBank: 'bass-electric-muted', bancos: { chords: 'strings-ensemble', instrument: 'rhodes', arp: 'bell', pad: 'organ' }, lead: 'fm-epiano', leadsAfines: ['vibraphone'], intencion: 'intima', bpm: [0.15, 0.45], energy: 0.88, intensity: 0.88, progression: 'uplifting', loop: { pasos: [0, 4, 11], dur: 3.5, septima: true, laid: 2 }, planDeCapas: PLAN_DEL_VERSO_DE_HIPHOP }, // cálido, soulful
      { name: 'cloud', variantesDeBateria: ['nubeEnSemis'] /* 11-24: el charles de trap en semicorcheas de su carta */, tempoPropio: { min: 65, max: 72 } /* 2026-11-08: su carta — a 86-90 con caja en 2 y 4 era boom bap; el cloud lento vive a 60-75 */, emocion: 'serenidad', caracterAnadido: 'emocion',     subgenre: 'hiphop', bancos: { chords: 'wt-pad-vocal', arp: 'pluck', pad: 'pad' }, lead: 'fm-bell', leadsAfines: ['fm-epiano'], intencion: 'intima', bpm: [0.05, 0.35], energy: 0.80, intensity: 0.82, progression: 'ethereal', scale: 'major', loop: { pasos: [0], dur: 8, septima: true, laid: 2 } }, // etéreo/ensoñado
      { name: 'bounce', tempoPropio: { min: 97, max: 108 } /* 11-18, juez de caras: su carta pide 95-110; con la franja del género caía fuera */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', scale: 'major',    subgenre: 'hiphop', bancos: { instrument: 'clavinet', chords: 'fm-epiano', arp: 'pluck', pad: 'pad' }, lead: 'lead', bpm: [0.45, 0.78], energy: 1.05, intensity: 1.02, progression: 'technoPedal', esVamp: true /* 12-19, juez de caras: carta «un acorde o ninguno»: un acorde; disco era I-IV-vi-V */, planDeCapas: PLAN_DEL_VERSO_DE_HIPHOP },      // west-coast fiesta
    ],
    // PALETA POR CARA (2026-10-21, mismo censo: 5 caras, 1 timbre). Trap no crea pista `lead`:
    // la voz va en `melody`, así que la cara la fija ahí y `lead` solo marca su timbre para el
    // sorteo. club = campana + stabs de metales FM (banger); melodico = piano FM y pad vocal
    // (cloud); oscuro = golpe FM metálico sobre pad oscuro; laidback = rhodes y órgano; bounce =
    // pluck y stab digital. Knob: window.CARAS_CON_PALETA = false.
    trapFamily: [
      { name: 'club', intencion: 'festiva', emocion: 'osadia', caracterAnadido: 'intencion,emocion',      subgenre: 'trap', lead: 'bell', bancos: { melody: 'bell', chords: 'fm-brass-80s', arp: 'pluck', pad: 'darkpad' }, bpm: [0.45, 0.85], energy: 1.10, intensity: 1.10, progression: 'minor', stab: { pasos: [0, 6, 10], octava: 12, dur: 0.6 } },        // banger, hype
      { name: 'melodico', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['melody'] /* 12-26, juez: la voz reciclaba sus últimos 24 compases */, emocion: 'tristeza', caracterAnadido: 'emocion',  subgenre: 'trap', lead: 'fm-epiano', bancos: { melody: 'fm-epiano', chords: 'wt-pad-vocal', arp: 'bell', pad: 'pad' }, intencion: 'intima', bpm: [0.15, 0.45], energy: 0.85, intensity: 0.85, progression: 'epic', progresionPropia: true, scale: 'minor' /* 12-21, juez: carta «menor triste (i-VI-III-VII o i-iv)» y sonaba en mayor con 'ethereal'; su emoción ya era tristeza */, stab: { pasos: [0, 4, 8, 12], octava: 12, dur: 3.5 } }, // autotune/cloud ensoñado
      { name: 'oscuro', emocion: 'misterio', caracterAnadido: 'emocion',    subgenre: 'trap', lead: 'fm-golpe-oscuro', bancos: { melody: 'fm-golpe-oscuro', chords: 'dark-chord', arp: 'wt-pluck', pad: 'wt-pad-oscuro' }, intencion: 'visceral', bpm: [0.35, 0.68], energy: 1.00, intensity: 1.08, progression: 'modal', progresionPropia: true, esVamp: true, scale: 'phrygian' /* 12-21, juez: carta «menor/frigio con ♭2, 1-2 acordes o solo bordón» y sonaban 3 raíces por 4 compases: dos acordes (i-VII) en frigio, la amenaza de la ♭2 en la campana. Con UN acorde (technoPedal) el 808 reciclaba 34 compases; sin esVamp la cadencia del período ponía la tercera raíz */, stab: { pasos: [0, 11], octava: 0, dur: 1.2 } },   // menacing, tenso
      { name: 'laidback', ultimaVuelta: { melody: ['desplazada'] } /* 12-26, juez (canción 1): la frase de un compás sonaba con el mismo ritmo en el 73 %; en el último pico se queda una semicorchea atrás, que es de donde viene el nombre */, intencion: 'intima', emocion: 'serenidad', caracterAnadido: 'intencion,emocion',  subgenre: 'trap', lead: 'rhodes', bancos: { melody: 'rhodes', chords: 'organ', arp: 'fm-marimba', pad: 'pad' }, bpm: [0.20, 0.50], energy: 0.85, intensity: 0.88, progression: 'modal', stab: { pasos: [0, 9], octava: 12, dur: 2.5 } },        // chill trap
      { name: 'bounce', intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion',    subgenre: 'trap', lead: 'pluck', bancos: { melody: 'pluck', chords: 'wt-stab-digital', arp: 'electro-arp', pad: 'supersaw' }, bpm: [0.50, 0.85], energy: 1.08, intensity: 1.06, progression: 'houseVamp', esVamp: true /* 12-19, juez de caras: carta «≤2 acordes por 4 compases»: I-IV (disco era I-IV-vi-V). No i-VII: la cara fija escala mayor y ahí el VII no existe (check:escalaprogresion) */, scale: 'major', stab: { pasos: [0, 3, 6, 10, 13], octava: 12, dur: 0.5 } },        // festivo, rebote
    ],
    // PALETA POR CARA (2026-10-21, mismo censo: 7 caras, 2 timbres). uk-drill conserva la
    // campana + dark-chord del mapa (ES la marca); sombrio = golpe FM sobre drone industrial;
    // agresivo = metal y stab duro; tenso = campana sobre pad vocal, disperso; melodico = piano FM;
    // ny-drill = piano y cuerdas sampleadas (el drill de Brooklyn vive de samples orquestales);
    // melodic-drill = guitarra punteada de sinte. Knob: window.CARAS_CON_PALETA = false.
    drillFamily: [
      { name: 'sombrio', emocion: 'misterio', caracterAnadido: 'emocion',   subgenre: 'drill', lead: 'fm-golpe-oscuro', bancos: { melody: 'fm-golpe-oscuro', chords: 'dark-chord', arp: 'pluck', pad: 'industrial-drone' }, intencion: 'visceral', bpm: [0.35, 0.68], energy: 1.00, intensity: 1.10, progression: 'dark' },     // oscuro, siniestro
      { name: 'agresivo',  subgenre: 'drill', lead: 'wt-metal', bancos: { melody: 'wt-metal', chords: 'hard-electro-stab', arp: 'wt-pluck', pad: 'wt-pad-oscuro' }, intencion: 'visceral', bpm: [0.45, 0.78], energy: 1.08, intensity: 1.12, progression: 'tension' },   // UK, agresivo
      { name: 'tenso', intencion: 'hipnotica', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion',     subgenre: 'drill', lead: 'bell', bancos: { melody: 'bell', chords: 'wt-pad-vocal', arp: 'fm-metal', pad: 'darkpad' }, bpm: [0.30, 0.60], energy: 0.95, intensity: 1.04, progression: 'minor' },       // disperso, amenaza
      { name: 'melodico', scale: 'minor' /* 12-06, juez de caras: su carta, menor con melodía cantable; salía en frigio */,  subgenre: 'drill', lead: 'fm-epiano', bancos: { melody: 'fm-epiano', chords: 'pad', arp: 'bell', pad: 'wt-pad-vocal' }, intencion: 'intima', bpm: [0.20, 0.50], energy: 0.88, intensity: 0.92, progression: 'epic', progresionPropia: true /* 12-22: su carta pide 4 acordes en menor; con los bucles nuevos de drill le tocaban dos */ },     // drill melódico ensoñado
      // AMPLIACIÓN 2026-08-30.
      { name: 'uk-drill', emocion: 'ansiedad', caracterAnadido: 'emocion', intencion: 'visceral', subgenre: 'drill', lead: 'bell', bancos: { melody: 'bell', chords: 'dark-chord', arp: 'pluck', pad: 'cello' /* 12-26, juez: su carta pide cuerdas oscuras y toda la canción sonaba a sinte; el cello, que es quien vive en el atril grave de este pad (43-54) */ }, hermanos: { pad: [] } /* 12-26: en la canción 3 el hermano devolvía el pad de sinte */, planDeCapas: PLAN_DEL_VERSO_DE_UK_DRILL, bpm: [0.40, 0.68], energy: 1.06, intensity: 1.04, progression: 'dark', bassBank: 'sub' },                                       // el 808 que se DESLIZA, marca de la casa
      { name: 'ny-drill', tempoPropio: { min: 140, max: 145 } /* 12-27, juez (dos canciones): Brooklyn va al tempo del británico, 140-145; salía a 148 */, intencion: 'visceral', emocion: 'agresividad', subgenre: 'drill', lead: 'fm-piano', bancos: { melody: 'fm-piano', chords: 'strings-ensemble', arp: 'pluck', pad: 'wt-pad-pulso' }, bpm: [0.60, 0.88], energy: 1.14, intensity: 1.10, progression: 'minor', bassBank: 'sub' },              // más rápido y más seco que el británico
      { name: 'melodic-drill', intencion: 'intima', emocion: 'nostalgia', subgenre: 'drill', lead: 'guitar-spanish-synth', bancos: { melody: 'guitar-spanish-synth', chords: 'wt-pad-vocal', arp: 'bell', pad: 'pad' }, bpm: [0.35, 0.62], energy: 0.96, intensity: 0.94, progression: 'tension', bassBank: 'sub' },           // el drill con estribillo cantado
    ],
    // REGGAETON: familia propia (antes compartía urbanFamily con el rap → variación por canción
    // idéntica). perreo/romántico/dembow-crudo/trapetón. subgenre 'reggaeton' → espacio seco y
    // frontal (bloque en recipeSpaceShape). El dembow ya es propio a nivel de género.
    // PALETA POR CARA (2026-10-21, mismo censo: 7 caras, 2 timbres). perreo = trompeta y stab digital;
    // romantico = saxo, piano eléctrico y pad vocal; dembow-crudo = órgano y marimba; trapeton =
    // campana y dark-chord; old = lead wavetable y órgano Casio; pop = guitarra de nylon y piano
    // (Despacito); cumbiaton = acordeón. Knob: CARAS_CON_PALETA = false.
    reggaetonFamily: [
      { name: 'perreo', intencion: 'festiva', emocion: 'deseo', caracterAnadido: 'intencion,emocion',       lead: 'trumpet', bassBank: 'sub', bancos: { melody: 'lead', chords: 'wt-stab-digital', pad: 'pluck' }, subgenre: 'reggaeton', bpm: [0.45, 0.80], energy: 1.10, intensity: 1.08, progression: 'minor', golpe: { pasos: [0, 3, 6, 10, 14], dur: 0.6 }, planDeCapas: { intro: { off: ['melody', 'arp', 'lead'], spotlight: 'chords' }, groove: { off: ['melody', 'chords', 'lead'], spotlight: 'pad' }, build: { off: [], spotlight: 'arp' }, break: { off: ['melody', 'arp'], spotlight: 'pad' }, peak: { off: ['pad'], spotlight: 'melody' }, outro: { off: ['melody', 'arp', 'lead'], spotlight: 'pad' } } /* 11-24, juez SIN-RESPIRO (valle 64 %): el plan del reggaeton calla melodía y pad en la estrofa, pero el director los devolvía y la estrofa tras el estribillo sonaba igual de llena que él (con el plan propio es fiel). Y con los acordes de golpe en la estrofa seguía al 61 %: la estrofa es el dembow, el bajo y el pluck; el estribillo trae el golpe de acordes, la trompeta y la melodía, y el pluck se va */ },  // club, energético
      { name: 'romantico', variantesDeBateria: ['dembow-suave'] /* 11-30, juez de caras: el dembow suavizado de su carta (sonaban 8 bombos por compás) */, emocion: 'amor', caracterAnadido: 'emocion',    lead: 'sax', bassBank: 'sub', bancos: { melody: 'fm-epiano', chords: 'epiano-cp80', pad: 'wt-pad-vocal' }, subgenre: 'reggaeton', intencion: 'intima', bpm: [0.20, 0.50], energy: 0.88, intensity: 0.88, cantaPorGrados: true, posaLaFrase: true /* 12-27, cierre-de-frase.js */, bancoDeFrases: 'reggaeton-balada' /* 12-27, phrase-bank.js */, fraseo: 'onda' /* 12-26, juez en dos canciones: el saxo picaba un gancho de corcheas y dos de cada tres notas eran salto; en una balada canta largo y camina */, progression: 'uplifting', progresionPropia: true /* 12-26, su carta: i-VI-III-VII, un acorde por compás; la bolsa del género daba tres raíces */, golpe: { pasos: [0, 6, 10], dur: 1.5 } },
      // DEMBOW CRUDO = EL DOMINICANO (2026-10-29, carta de idioma): su firma es «solo ritmo y voz, más rápido que el resto»;
      // a 92-95 era un perreo con otra paleta. Mismo patrón (bombo a negras, 3-3-2), a 115-130 como El Alfa (118-130).
      { name: 'dembow-crudo', drumVariant: 'dembowCrudo', drumVariantAlta: 'dembowCrudoRedoble' /* 11-19, juez de caras: su carta pide el dembow con redobles */, intencion: 'visceral', emocion: 'danza', caracterAnadido: 'intencion,emocion', lead: 'trumpet', bassBank: 'sub', bancos: { melody: 'pluck', chords: 'organ', pad: 'marimba' }, colchon: 'stab', subgenre: 'reggaeton', bpm: [0.35, 0.65], tempoPropio: { min: 115, max: 130 }, energy: 1.00, intensity: 1.02, progression: 'minor', golpe: { pasos: [0, 3, 6, 8, 11, 14], dur: 0.35 } },   // 11-03: colchon stab: la marimba en el tresillo del dembow (2,5 s sin bucle no sostiene)
      { name: 'trapeton', posaLaFrase: 'gancho' /* 12-27, cierre-de-frase.js */, scale: 'minor' /* 11-21, juez de caras: su carta pide «menor oscura con 1-2 acordes» y la emoción misterio la llevaba a frigio */, emocion: 'misterio', caracterAnadido: 'emocion',     lead: 'bell', bassBank: 'sub', bancos: { melody: 'bell', chords: 'dark-chord', pad: 'darkpad' }, subgenre: 'reggaeton', intencion: 'visceral', bpm: [0.30, 0.60], energy: 0.98, intensity: 1.10, progression: 'drone', progresionPropia: true, esVamp: true /* 12-25, juez de caras: su carta, «menor oscura con 1-2 acordes»; 'dark' (i-v-iv-i) no la leía nadie y sonaban 4 raíces por 4 compases. i-i-bVII-bVII: dos compases por acorde, más quieta que el vaivén de reggaeton-old */, golpe: { pasos: [0, 10], dur: 1.2 } },
      // AMPLIACIÓN 2026-08-30.
      { name: 'reggaeton-old', lead: 'trumpet', bancos: { melody: 'wt-lead', chords: 'organ', pad: 'pluck' }, intencion: 'festiva', emocion: 'danza', subgenre: 'reggaeton', bpm: [0.55, 0.82], energy: 1.14, intensity: 1.08, progression: 'modal', progresionPropia: true, esVamp: true /* 12-22, juez: carta «menor de 2 acordes en bucle» y 'reggaeTwo' son cuatro (i-VII-iv-V), uno por compás */, golpe: { pasos: [0, 3, 6, 10, 14], dur: 0.5 }, bassBank: 'sub' },   // el underground de los 90: más rápido y crudo               // el dembow crudo y directo
      { name: 'reggaeton-pop', posaLaFrase: 'gancho' /* 12-27, cierre-de-frase.js */, hermanos: { chords: [] } /* 12-25, check de hermanos: la guitarra de nailon es su gancho y salía órgano o stab en 16/40 */, lead: 'guitar-spanish', bancos: { melody: 'pluck', chords: 'guitar-classical' /* 12-25, juez de caras: su carta, la guitarra de nailon como gancho; los acordes eran de piano y la guitarra sonaba en el 15 % de los compases */, pad: 'pad' }, scale: 'major', intencion: 'festiva', emocion: 'alegria', subgenre: 'reggaeton', bpm: [0.35, 0.62], energy: 1.06, intensity: 1.00, progression: 'pop', progresionPropia: true /* 12-25: su carta es el ciclo de cuatro acordes, uno por compás; sonaba la bolsa del género (3 raíces por 4 compases) */, golpe: { pasos: [0, 6, 10, 14], dur: 0.9 }, bassBank: 'sub' },       // el de radio: estribillo grande y producción limpia               // melódico, de estribillo cantado
      { name: 'cumbiaton', posaLaFrase: 'gancho' /* 12-27, cierre-de-frase.js */, variantesDeBateria: ['cumbiaton-a-negras'] /* 11-13, juez: güira a semicorcheas sobre el dembow · 12-06: con el bombo a negras de su carta (tocaba el bombo suelto del género: 0, 6, 8 y 13) */, lead: 'pluck', bancos: { melody: 'accordion-real', chords: 'guitar-spanish', pad: 'marimba' } /* 12-26, juez de caras: su carta, el acordeón como GANCHO; el gancho lo canta `melody` en todos los picos y era el pluck (acordeón en el 31 % de los compases). Cambian de sitio: el pluck dobla */, colchon: 'stab', scale: 'major', intencion: 'festiva', emocion: 'danza', subgenre: 'reggaeton', bpm: [0.28, 0.55], energy: 1.02, intensity: 0.98, progression: 'reggaeThree', golpe: { pasos: [0, 4, 6, 10, 12], dur: 0.5 }, bassBank: 'sub' },     // el cruce con la cumbia: acordeón y dembow lento                                   // el cruce con el trap: 808 largo y hi-hats picados · 11-03: colchon stab: la marimba en el tresillo del dembow (2,5 s sin bucle no sostiene)
    ],
    // AFROBEATS: familia propia (luminosa, mayor/mixolidia). afropop/afroswing/amapiano/highlife.
    // subgenre 'afrobeats' → espacio aireado (percusión seca pero con aire). Percusión/clave ya propias.
    // PALETA POR CARA (2026-10-21, mismo censo: 7 caras, 3 timbres). afropop = guitarra limpia de highlife
    // y marimba; afroswing = campana y pad oscuro; amapiano = piano (el género ES piano + log drum);
    // highlife = trompeta, guitarra y órgano; afro-house = pad de pulso; alte = jazz-box y kalimba;
    // azonto = seco, stab digital. Knob: CARAS_CON_PALETA = false.
    afrobeatsFamily: [
      // `scale` POR CARA (2026-10-11, revisión de electrónicos tras el «todo suena tristón» de house): la escala salía de
      // un pool que no miraba la progresión (ESCALA_SEGUN_PROGRESION es opt-in) — progresiones mayores en dórico o menor,
      // y en fusión caras oscuras que podían caer en mixolidio. Las caras que lo necesitaban llevan su modo fijado.
      // AFROPOP ↔ HIGHLIFE GEMELAS (2026-10-29, auditoria-de-caras): las dos con bajo eléctrico, la misma
      // guitarra limpia en los acordes, tempos solapados (106-112 y 107-112) y progresiones de un acorde por
      // compás. La carta (docs/caras/cartas/urbano.md) las separa así, y así quedan:
      //   · afropop — producción de hoy: sub corto en vez de bajo tocado, los acordes son un COLCHÓN de
      //     síntesis (pad) y la guitarra limpia baja al arpegio, de adorno; recto (swing 0,08) y en la franja
      //     baja del género (102-107 BPM). I-IV-vi-V.
      //   · highlife — la banda de Ghana: DOS guitarras entrelazadas (eléctrica en los acordes, limpia en el
      //     arpegio palm-wine), metales en las dos voces (trompeta y saxo), órgano debajo, bajo eléctrico que
      //     camina, I-IV-V-I y el vaivén de 12/8 sentido (swing 0,30); tempo de baile por encima del techo
      //     del género (114-124 BPM). Su kit acústico ya lo pone KITS_DE_MUESTRAS_POR_CARA.
      // Bancos: guitar-electric está en la lista de afrobeats; sax y trumpet en su paleta de lead.
      { name: 'afropop', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', lead: 'rhodes', bassBank: 'sub', bancos: { melody: 'lead', chords: 'pad', arp: 'guitar-electric-clean', pad: 'pad' }, scale: 'major',   subgenre: 'afrobeats', bpm: [0.10, 0.45], energy: 1.02, intensity: 1.00, progression: 'afroOne', swing: 0.08, golpe: { pasos: [2, 5, 8, 11, 14], dur: 0.35 } },   // I-IV-vi-V, el afropop luminoso
      { name: 'afroswing', planDeCapas: { groove: { off: ['arp', 'pad'], spotlight: 'chords' } } /* 12-26, juez: PLANA, valle 84 %; en el verso quedan batería, 808 y Rhodes, y el pico trae colchón y arpegio */, tempoPropio: { min: 96, max: 107 } /* 11-30, juez de caras: su carta, afroswing británico 95-108 (sonaba a 109) */, intencion: 'intima', emocion: 'deseo', caracterAnadido: 'intencion,emocion', lead: 'bell', bassBank: 'sub', bancos: { melody: 'bell', chords: 'rhodes', arp: 'pluck', pad: 'wt-pad-oscuro' }, subgenre: 'afrobeats', bpm: [0.35, 0.65], energy: 0.98, intensity: 1.00, progression: 'modal', golpe: { pasos: [2, 5, 10, 13], dur: 0.4 } },
      { name: 'amapiano', tempoPropio: { min: 108, max: 116 } /* 11-13, juez de caras: su carta */, drumVariant: 'amapianoCuatro', bajoLogDrum: true, emocion: 'hipnotico', caracterAnadido: 'emocion', lead: 'fm-epiano', bassBank: 'sub', bancos: { melody: 'fm-epiano', chords: 'piano-acoustic', arp: 'wt-pluck', pad: 'pad' }, scale: 'major',  subgenre: 'afrobeats', intencion: 'intima', bpm: [0.15, 0.45], energy: 0.85, intensity: 0.88, progression: 'soulfulHouse', golpe: { pasos: [3, 10], dur: 1.6 } }, // deep, log-drum
      { name: 'highlife', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', lead: 'trumpet', bassBank: 'bass-electric', bancos: { melody: 'sax', chords: 'guitar-electric', arp: 'guitar-electric-clean', pad: 'organ' }, scale: 'major',  subgenre: 'afrobeats', bpm: [0.20, 0.80], tempoPropio: { min: 112, max: 126 }, energy: 1.05, intensity: 1.02, progression: 'rock', swing: 0.30, golpe: { pasos: [0, 3, 6, 8, 11, 14], dur: 0.3 } },  // I-IV-V-I, el lilt del highlife
      // AMPLIACIÓN 2026-08-30.
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 112 BPM y su carta pide 118-125: afro house 118-125, un club; el rango de afrobeats (100-116) no llegaba. La franja bpm se lee dentro de ese rango.
      { name: 'afro-house', lead: 'lead', bancos: { melody: 'lead', chords: 'pluck', arp: 'marimba', pad: 'wt-pad-pulso' }, scale: 'dorian' /* 11-07: su carta pide menor/dórico ≥60 % (era mayor) */, intencion: 'hipnotica', emocion: 'danza', subgenre: 'afrobeats', drumVariant: 'afroHouse', tempoPropio: { min: 118, max: 125 }, bpm: [0.55, 0.82], energy: 1.10, intensity: 1.04, progression: 'modal', progresionPropia: true, esVamp: true /* 12-22, juez: 1-2 acordes en bucle largo; afroTwo es mayor y nadie la leía */, golpe: { pasos: [2, 6, 10, 14], dur: 0.5 }, bassBank: 'sub' },      // percusión africana sobre el four-on-the-floor             // el log drum sudafricano y su vacío rítmico
      { name: 'alte', lead: 'guitar-electric-jazz', bancos: { melody: 'guitar-electric-jazz', chords: 'rhodes', arp: 'kalimba', pad: 'wt-pad-vocal' }, scale: 'major', intencion: 'intima', emocion: 'serenidad', subgenre: 'afrobeats', bpm: [0.30, 0.58], energy: 0.94, intensity: 0.90, progression: 'afroOne', golpe: { pasos: [2, 9], dur: 1.2 }, bassBank: 'sub' },           // el alternativo nigeriano: raro, suave y espacioso                                // el cruce británico con el dancehall
      { name: 'azonto', ultimaVueltaDelBajo: ['color'] /* 12-27, juez (dos de seis canciones): 48-52 compases del mismo bajo al final */, tempoPropio: { min: 114, max: 124 } /* 12-27, juez (tres canciones): su carta lo pide rápido y salía a 110-111 */, variantesDeBateria: ['highlife', 'amapianoCuatro'] /* 12-18, juez de caras: su carta pide kick ≥3 por compás con el 0 y el 8 (UK funky); la bolsa del género le daba el afroswing de dos golpes canciones enteras */, lead: 'pluck', bancos: { melody: 'pluck', chords: 'wt-stab-digital', arp: 'marimba', pad: 'pad' }, scale: 'major', intencion: 'festiva', emocion: 'danza', subgenre: 'afrobeats', bpm: [0.60, 0.88], energy: 1.12, intensity: 1.06, progression: 'afroOne', golpe: { pasos: [1, 4, 7, 11, 14], dur: 0.3 }, bassBank: 'bass-electric' }, // Ghana: percusión seca y rápida para bailar       // guitarras entrelazadas de Ghana, el ancestro
    ],
    chillFamily: [
    // PALETA POR CARA (2026-09-16, censo): seis caras, un timbre, COMPARTIDAS por lofi y ambient,
    // que no suenan igual — lofi es rhodes y campana, ambient pads. Por eso aquí SOLO se toca el
    // `pad`, la única pista que los dos usan: un timbre de colchón vale en ambos, un Rhodes no.
    // bruma queda con el default. Desde el 2026-10-29 lofi tiene las suyas (lofiFamily) y esta
    // familia es solo la base de la de ambient (ambientFamily, más abajo).

    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'intimo', hermanos: { pad: ['wt-pad-vocal', 'orbita-shimmer'] } /* 12-18, lista de riesgo: pads vocales o claros; íntimo no es oscuro (fuera darkpad y wt-pad-oscuro) */, bancos: { pad: 'voz-ooh' }, intencion: 'intima',   bpm: [0.00, 0.30], energy: 0.80, intensity: 0.82, progression: 'ambientLento', progresionPropia: true /* 12-26, juez de caras: su carta, un cambio de acorde cada cuatro compases; sonaban cuatro */, planDeCapas: PLAN_DEL_INTIMO },
      { name: 'luminoso', emocion: 'esperanza', caracterAnadido: 'emocion', bancos: { pad: 'orbita-shimmer' }, intencion: 'neutra', bpm: [0.35, 0.70], energy: 0.95, intensity: 0.95, progression: 'ethereal' },
      // ESCALA FIJADA EN LAS CARAS MENORES (2026-09-11, segundo barrido de fichas: lofi nocturno al 12,1 % de notas
      // fuera). `modal` (i-VII) y `drone` (i-bVII) son progresiones MENORES, pero el pool de lofi y chillout es de
      // escalas mayores (major, lydian, pentatonic) más dorian: salía Mi pentatónica mayor con raíces en Re. La
      // receta fija su modo, igual que los lamentos de celta.
      { name: 'nocturno', bancos: { pad: 'darkpad' }, intencion: 'intima', bpm: [0.10, 0.45], energy: 0.85, intensity: 0.88, progression: 'modal', scale: 'dorian' },
      // +keys Pianet (2026-09-17): el epiano-pianet estaba en la paleta de chillout y lofi sin salir nunca;
      // el Hohner Pianet ES el teclado de la cinta gastada, así que su cara es esta.
      { name: 'cassette', hermanos: { keys: [] } /* 11-14, juez de caras: la firma de su carta no varía */ , bancos: { pad: 'wt-pad-vocal', keys: 'epiano-pianet' }, intencion: 'intima',  bpm: [0.20, 0.50], energy: 0.90, intensity: 0.90, progression: 'modal', scale: 'dorian' },  // lofi con polvo y vaivén
      { name: 'horizonte', emocion: 'serenidad', caracterAnadido: 'emocion', bancos: { pad: 'orbita-glass' }, intencion: 'neutra', bpm: [0.40, 0.75], energy: 1.00, intensity: 0.98, progression: 'ethereal' }, // chill con pulso, mirada larga
      { name: 'bruma', emocion: 'misterio', caracterAnadido: 'emocion', intencion: 'intima',     bpm: [0.00, 0.25], energy: 0.72, intensity: 0.76, progression: 'drone', scale: 'aeolian' },  // casi ambient puro, sin prisa
    ],
    // LOFI CON CARAS PROPIAS (2026-10-29, carta de idioma de las atmósferas: lofi tocaba las seis caras
    // de chillFamily, «las caras solo fijan el pad», con progresiones de ambient —'ambient', 'ethereal',
    // 'drone'— cuando el lofi vive de un bucle de 2-4 acordes con séptima, y sin swing ni variante de
    // batería: «el rasgo nº1 del lofi (el swing 55-62 %) no está en la cara»). ambient conserva sus caras.
    // Aquí el lofi de 70-90: boom-bap lento y swingado, Rhodes, piano o Pianet con vinilo. Cada cara con
    // su swing (≈ 55-59 %, anclado a la cara también en el paseo de variation-system), su esqueleto
    // (`drumVariant` → GENRE_PATTERN_VARIATIONS.lofi), su gesto de bajo (BAJO_POR_CARA), su kit de
    // muestras (acústico o escobillas) y su bucle armónico. Pistas de lofi: keys (la voz), arp, pad y
    // strings. Bancos: solo los de su precarga (rhodes, piano, Pianet, vibráfono, kalimba, arpa, violín,
    // guitarra española); el resto son síntesis.
    lofiFamily: [
      { name: 'boom-bap-lento', intencion: 'neutra', emocion: 'nostalgia', caracterAnadido: 'emocion', scale: 'major', swing: 0.44, drumVariant: 'variantB', bancos: { keys: 'rhodes', strings: 'vibraphone' }, bpm: [0.70, 1.00], energy: 0.98, intensity: 0.96, progression: 'jazz251' },                  // 84-90: boom bap de Detroit, ii-V-I sobre bombo perezoso
      { name: 'jazzhop', intencion: 'neutra', emocion: 'serenidad', caracterAnadido: 'emocion', scale: 'major', swing: 0.40, drumVariant: 'arrastrado', bancos: { keys: 'piano-acoustic', arp: 'vibraphone' }, hermanos: { keys: ['rhodes'] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, bpm: [0.50, 0.80], energy: 0.94, intensity: 0.92, progression: 'soulfulHouse' },   // 80-86: Nujabes, piano y vibráfono, I-vi-ii-V
      { name: 'rhodes-nocturno', intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'emocion', scale: 'dorian', swing: 0.36, drumVariant: 'simpleYVago', bancos: { keys: 'rhodes', pad: 'darkpad' }, hermanos: { keys: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, bpm: [0.10, 0.40], energy: 0.86, intensity: 0.88, progression: 'celticDorian' },   // 72-78: el m7 al IV7 dórico, de noche
      { name: 'cinta-pianet', intencion: 'intima', emocion: 'amor', caracterAnadido: 'emocion', scale: 'major', swing: 0.42, drumVariant: 'bomboSuelto', bancos: { keys: 'epiano-pianet', arp: 'kalimba' }, bpm: [0.30, 0.60], energy: 0.90, intensity: 0.90, progression: 'rocksteadySoul' },     // 76-82: la cinta gastada, bombo recortado a mano
      { name: 'lluvia', intencion: 'intima', emocion: 'serenidad', caracterAnadido: 'emocion', scale: 'minor', swing: 0.34, drumVariant: 'escobillas', bancos: { keys: 'piano-acoustic', arp: 'harp', strings: 'violin', instrument: 'rhodes' /* 12-28, lector `timbre`: la cara pone el piano en las teclas y la melodía (`instrument`) ya era el piano del mapa: 60 compases como una sola voz en sus 2 canciones de 6. La melodía toma el Rhodes que las teclas dejan libre */ }, hermanos: { keys: [] } /* 11-17, cruce del sorteo con las cartas: el hermano sacaba el timbre de su carta en más de la mitad de las canciones */, bpm: [0.00, 0.20], energy: 0.78, intensity: 0.80, progression: 'minor' },         // 70-74: la de madrugada, escobillas y piano
      // La guitarra de nailon ES la cara (2026-10-29, vara de cartas): los timbres hermanos le cambiaban las teclas por el pianet de cinta-pianet.
      { name: 'chillhop-guitarra', timbresFijos: true, intencion: 'neutra', emocion: 'serenidad', caracterAnadido: 'emocion', scale: 'major', swing: 0.38, drumVariant: 'variantA', bancos: { keys: 'guitar-spanish', arp: 'kalimba' }, bpm: [0.40, 0.70], energy: 0.94, intensity: 0.92, progression: 'afroTwo' },     // 78-84: la nylon de tarde, I-ii-IV-I
    ],
    // NEWAGE: familia propia (antes compartía chillFamily con lofi/ambient → rodaba las mismas
    // recetas 'cassette'/'bruma' y sonaba a clon de ambient). Etérea y meditativa, energía baja.
    // subgenre añadido (caras 07-20): ver nota en chilloutFamily — sin él el espacio
    // era plano para las 5 caras (ningún nombre matchea el regex genérico).
    // PALETA POR CARA (2026-10-21, mismo censo: 5 caras, 1 timbre). eter = arpa y pad vocal;
    // meditacion = hang y celesta; luz = flauta y violín; santuario = coro y órgano de tubos;
    // oceano = flauta de pan, caja de música y viola. Knob: CARAS_CON_PALETA = false.
    newageFamily: [
      { name: 'eter', emocion: 'serenidad', caracterAnadido: 'emocion',       lead: 'harp', bancos: { keys: 'piano-acoustic', pad: 'wt-pad-vocal', strings: 'strings-ensemble' }, hermanos: { pad: ['wt-pad-campana'] } /* 11-23: el pad de campana (tabla que tintinea y se funde en colchón, con su Dimension), por canción */, subgenre: 'newage', intencion: 'intima', bpm: [0.00, 0.28], energy: 0.72, intensity: 0.76, progression: 'ethereal' },
      { name: 'meditacion', emocion: 'serenidad', caracterAnadido: 'emocion', lead: 'hang', bancos: { keys: 'celesta', pad: 'pad', strings: 'cello', instrument: 'harp' /* 12-28, lector `timbre`: su carta pone la celesta en las teclas y la segunda voz (`instrument`) ya era la celesta del mapa: 32 compases como una sola voz. Toma el arpa, el solista del género que el hang deja libre en esta cara */ }, subgenre: 'newage', intencion: 'intima', bpm: [0.00, 0.22], energy: 0.64, intensity: 0.72, progression: 'bordon', esVamp: true, casaQuieta: true /* 12-25, juez de caras: su carta, pedal sin cadencias (≤1 raíz por 8 compases); 'ambient' (I-iii-vi-IV) daba 4, como océano el 12-19 */ },
      { name: 'luz', cantaPorGrados: true /* 12-26, juez (canción 2): su carta la quiere «larga y cantable» y caminaba el 45 % */, registroDelLead: 7 /* 12-06, juez de caras: su carta, melodía en registro medio-agudo (MIDI 67-91); cantaba en 62-86. 12-26: con 5 la canción 1 dejaba una de cada cinco notas por debajo de Sol4 */, intencion: 'intima', emocion: 'esperanza', caracterAnadido: 'intencion,emocion',        lead: 'transverse-flute', bancos: { keys: 'piano-acoustic', pad: 'wt-pad-pulso', strings: 'violin' }, hermanos: { pad: ['wt-pad-campana'] } /* 11-23: el pad de campana (tabla que tintinea y se funde en colchón, con su Dimension), por canción */, subgenre: 'newage', bpm: [0.22, 0.52], energy: 0.86, intensity: 0.86, progression: 'ethereal' },
      { name: 'santuario', hermanos: { keys: [] } /* 12-18, lista de riesgo: el santuario es del órgano; salía piano, caja de música o celesta en 28/40 */, cantaPorGrados: true, fraseo: 'sostenido' /* 12-06, juez de caras: su carta, canto llano por grados conjuntos con notas largas (duración media ≥4 pasos); en el pico el coro cantaba a corcheas */, intencion: 'hipnotica', emocion: 'serenidad', caracterAnadido: 'intencion,emocion',  lead: 'voz-coro', bancos: { keys: 'pipe-organ', pad: 'pad', strings: 'strings-ensemble' }, subgenre: 'newage', bpm: [0.14, 0.42], energy: 0.80, intensity: 0.82, progression: 'modal', scale: 'dorian' },
      { name: 'oceano', cantaPorGrados: true /* 12-26, juez (2 de 3): SALTARINA; la flauta de pan sube y baja por grados, como la ola */, hermanos: { keys: [] } /* 12-06, juez de caras: la caja de música es de su carta y sonaba el piano */, emocion: 'asombro', caracterAnadido: 'emocion',     lead: 'panflute', bancos: { keys: 'musicbox', pad: 'wt-pad-oscuro', strings: 'viola' }, subgenre: 'newage', intencion: 'intima', bpm: [0.00, 0.24], energy: 0.68, intensity: 0.74, progression: 'bordon', esVamp: true, casaQuieta: true /* 12-19, juez de caras: carta «drone eólico, ≤1 raíz por 8»; drone (i-i-VII-VII) eran dos y la bolsa de newage daba 2 por 8 */, scale: 'aeolian' },
    ],
    // PALIMPSESTO — las recetas son ESTADOS DEL CORPUS, no bailes: la misma biblioteca de
    // motivos leída con más o menos tinta encima. El material melódico real lo pone
    // palimpsesto-corpus.js (citas/correcciones/decadencia); la receta elige el clima.
    palimpsestoFamily: [
    // PALETA POR CARA (2026-09-16, censo `npm run censo:caras`): siete caras, un timbre. Aquí
    // SOLO se toca el `pad`: el mapa del género pone a `null` casi todas las pistas a propósito
    // (un palimpsesto es escueto, capas que se sobrescriben), y el colchón es lo que de verdad
    // suena. Cada cara con la textura de su nombre: vidrio en la cita, coro lejano en la
    // biblioteca, drone raspado en la raspadura, metal en la sobrescritura. primera-tinta queda
    // con el default: es la tinta original, la que las demás tapan.

      { name: 'primera-tinta', breakDesnudo: true /* 12-26, juez: PLANA y SIN-RESPIRO, los dos breaks con la batería entera */, subgenre: 'palimpsesto', intencion: 'intima', bpm: [0.00, 0.30], energy: 0.62, intensity: 0.66, progression: 'drone', esVamp: true, casaQuieta: true /* 12-26, juez de caras: su carta, bordón de tónica que alterna con VII; nadie leía su `drone` y sonaba la bolsa (i-v-IV-bVII) */ },   // la fundación: casi vacío
      { name: 'cita', hermanos: { pad: [] } /* 12-18, lista de riesgo: el cristal ES la cara; salía voz-coro, drone o wt-metal en 26/40 */, intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bancos: { pad: 'orbita-glass' },          subgenre: 'palimpsesto', bpm: [0.25, 0.60], energy: 0.78, intensity: 0.78, progression: 'modal' },                        // la conversación con lo heredado
      { name: 'enmienda', breakDesnudo: true /* 11-25, juez: SIN-RESPIRO */, intencion: 'visceral', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion', bancos: { pad: 'wt-pad-vocal' },      subgenre: 'palimpsesto', bpm: [0.45, 0.85], energy: 0.88, intensity: 0.86, progression: 'minor' },                        // la corrección al frente
      { name: 'raspadura', planDeCapas: PLAN_DE_LA_RASPADURA, emocion: 'misterio', caracterAnadido: 'emocion', bancos: { pad: 'industrial-drone' }, hermanos: { pad: [] } /* 12-18, carta: el drone industrial ES la raspadura; heredaba voz-coro o darkpad */,     subgenre: 'palimpsesto', intencion: 'intima', bpm: [0.10, 0.40], energy: 0.68, intensity: 0.72, progression: 'drone' },   // lo viejo asomando debajo
      { name: 'biblioteca', breakDesnudo: true /* 12-26, juez: SIN-RESPIRO, el break con la batería entera */, intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion', bancos: { pad: 'voz-coro' },    subgenre: 'palimpsesto', bpm: [0.35, 0.75], energy: 0.84, intensity: 0.82, progression: 'modal', esVamp: true /* 12-26: su carta, i-VII hipnótico; lo declaraba y sonaba la bolsa */ },                        // todos los estratos a la vez
      // LAS DOS DURAS (2026-08-05, "más marchoso, más hard"). No son otro género: son la
      // misma idea llevada al otro extremo. Raspar un pergamino para reescribirlo es un
      // acto VIOLENTO, y el corpus lo aguanta — sus leyes (cita, corrección, erosión)
      // funcionan igual a 120 que a 70.
      // REALMENTE HARD (2026-11-19, el usuario: «haz que palimpsesto hard sea realmente hard»). Medido con el arnés: el
      // lead era fm-piano o vibráfono (la paleta del contemplativo), el grave un sub solo y el kit el del tronco. Las dos
      // caras del modo duro (`duro: true`, las únicas que sortea) citan el MISMO corpus con timbres de nave: el stab
      // industrial (la sierra saturada se probó en sobrescritura y quedaba enterrada, −11,6 dB, track-balance), ataque seco que deja oír cómo empieza cada nota (la ley del corpus) sin la cola
      // de campana; el grave del hard techno debajo. Solo EN MODO DURO (`enModoDuro`, lo aplica poolDeCarasDelGeneroVivo):
      // el palimpsesto contemplativo también sortea estas dos caras —su lado marchoso, 08-05— y las sigue tocando con su paleta.
      { name: 'raspado', planDeCapas: { intro: { off: ['lead'], spotlight: 'pad' }, groove: { off: [], spotlight: 'lead' }, break: { off: ['bass_synth', 'lead'], spotlight: 'pad' } } /* 12-26, juez: su colchón oscuro faltaba en la mitad de la canción y es la piel que raspa la cuchilla: abre él solo, la cuchilla llega con el groove y en el break se vuelve a quedar solo */, duro: true, enModoDuro: { lead: 'industrial-stab', bancos: { pad: 'darkpad', bass_synth: 'infernalbass' }, bpm: [0.40, 0.70] /* 148-152 en la franja dura (142-156) */ }, bancos: { pad: 'darkpad' },       subgenre: 'palimpsesto', intencion: 'visceral', bpm: [0.70, 0.95] /* 11-24, juez: 108-121 en el palimpsesto de siempre, lo que pide su carta; el 11-19 se bajó a 0,40-0,70 para el modo duro y el normal se quedó a 92-108 */, energy: 1.12, intensity: 1.10, scale: 'phrygian', progression: 'technoDark', progresionPropia: true /* 12-26, juez de caras: su carta, frigio i-bII-bVII-i; lo declaraba y sonaba i-v-IV-bVII en eólico, sin un bII */, emocion: 'furia' },       // la cuchilla sobre el pergamino
      { name: 'sobrescritura', drumVariant: 'tintaDensa' /* 12-06, juez de caras: su carta, batería densa (bombo recto y charles en semicorcheas) */, duro: true, enModoDuro: { lead: 'industrial-stab', bancos: { pad: 'wt-metal', bass_synth: 'infernalbass' } }, bancos: { pad: 'wt-metal' }, subgenre: 'palimpsesto', intencion: 'visceral', bpm: [0.80, 1.00], energy: 1.20, intensity: 1.16, progression: 'industrial', emocion: 'agresividad' }, // la voz nueva tapando a gritos la vieja
    ],
    // CELTIC — sub-estilos del folk atlántico. Mueven A LA VEZ tempo, empuje y la
    // progresión modal (claves celtic* del HarmonyEngine, ya seleccionables en el
    // select #harmonyProgression). jig/reel/muñeira son bailes vivos en registro alto;
    // el AIRE es la balada lenta (cello+flauta, mucho bordón) que da el contraste de
    // "otra canción". El 6/8 del jig se aproxima con el swing del tono celta (4/4 real).
    // bassBank: el folk atlántico lleva SIEMPRE bajo ACÚSTICO (contrabajo) — sin él, el
    // track bass arrastra el "bass-electric" del género anterior (celtic NO está en
    // BAND_GENRES, así que el fallback ensureTrackInstrument de banda no lo corrige).
    // El reroll (reroll-song-variation.js:1011) lo reasigna por canción vía este campo,
    // igual que arabic. upright-bass está precargado en GENRE_BANKS.celtic.
    // SUB-GÉNEROS del folk atlántico (cada receta fija su IDENTIDAD: instrumento líder +
    // compás + percusión). El campo `lead` PIN-ea el timbre (vasco→trikitixa/acordeón a lo
    // vasco→trikitixa, irlandés→fiddle, escocés→gaita highland) en vez del sorteo genérico; el
    // `name` determina el compás en celta-idiom (jig/muiñeira/arin/fandango=6/8, zortziko=5/8,
    // reel/strathspey/polca=4/4, aire/sean-nós=libre lento); `subgenre` lo lee la percusión.
    // MEDIEVAL — ocho subgéneros que cubren seis siglos y tres densidades. El orden va
    // de menos a más movimiento: monodia → polifonía temprana → danza.
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; el solista rotaba pero flauta, viela, bordón, salterio y órgano eran del mapa en las ocho). Knob: CARAS_CON_PALETA = false.
    medievalFamily: [
    // drumVariant (2026-09-07): la CARA manda el pandero (GENRE_PATTERN_VARIATIONS.medieval).
    // Sin él, el sorteo por canción podía dar 'sinPercusion' a un saltarello y el beat de
    // pop ('base' = mixed) a un canto llano.
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      // CANTO LLANO: una sola voz, sin percusión y sin pulso. La flauta hace de voz
      // (no hay banco vocal). bpm al mínimo del rango: aquí el tempo casi no importa.
      { name: 'canto-llano', nivelDb: -3 /* 12-28: en 40 s con las muestras de verdad salía a −10 LUFS y sus hermanas en −12…−16; con −8 se quedaba en −18 */, planDeCapas: { intro: { off: ['chords', 'keys'], spotlight: 'lead' }, groove: { off: ['chords', 'keys'], spotlight: 'lead' }, break: { off: ['chords', 'keys', 'strings'], spotlight: 'lead' }, peak: { off: [], spotlight: 'lead' }, outro: { off: ['chords'], spotlight: 'lead' } } /* 12-27, juez (dos canciones): SIN-RESPIRO; el canto va solo con su bordón, y el arpa y el órgano de tubos lo visten solo en los picos */, emocion: 'serenidad', caracterAnadido: 'emocion', bancos: { flute: 'ney', strings: 'viola', pad: 'renaissance-organ', chords: 'harp', keys: 'pipe-organ' }, intencion: 'intima',  subgenre: 'monodia',    lead: 'flute', leadsAfines: ['organ'],     bpm: [0.00, 0.14], energy: 0.52, intensity: 0.46, progression: 'medievalDrone',    bassBank: 'cello', drumVariant: 'sinPercusion' },
      // ORGANUM: dos voces en quintas paralelas (s. IX-XII). El órgano lleva la voz.
      { name: 'organum', planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, arpaLigeraEnLaVuelta: true, emocion: 'asombro', caracterAnadido: 'emocion', bancos: { flute: 'flute', strings: 'cello', pad: 'pipe-organ', chords: 'psaltery', keys: 'organ' }, intencion: 'intima',      subgenre: 'polifonia',  lead: 'organ',     bpm: [0.06, 0.26], energy: 0.62, intensity: 0.56, progression: 'medievalOrganum',  bassBank: 'cello', drumVariant: 'sinPercusion' /* 11-14, juez de caras: su carta «el organum no lleva percusión» (era 'procesion') */ },
      // TROVADOR: canción cortés, íntima. Arpa o laúd, sin percusión marcada.
      { name: 'trovador', planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, arpaLigeraEnLaVuelta: true, emocion: 'amor', caracterAnadido: 'emocion', bancos: { flute: 'ocarina', strings: 'viola', pad: 'harmonium', chords: 'psaltery', keys: 'oud' }, intencion: 'intima',     subgenre: 'cortes',     lead: 'folk-harp', leadsAfines: ['qanun'], bpm: [0.20, 0.44], energy: 0.70, intensity: 0.62, progression: 'medievalDorian',   bassBank: 'cello', drumVariant: 'panderoSimple' },   // 11-03: salterio a su atril alto (chords) y oud rasgueado en keys; keys ya no dobla al arpa solista
      // CANTIGA: Alfonso X. El puente con al-Ándalus — de ahí el oud y el descenso andalusí.
      { name: 'cantiga', planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, arpaLigeraEnLaVuelta: true, ligaLasTerceras: true, bancos: { flute: 'ney', strings: 'viola', pad: 'renaissance-organ', chords: 'qanun', keys: 'oud' }, intencion: 'intima',      subgenre: 'andalusi',   lead: 'folk-harp', leadsAfines: ['qanun'], bpm: [0.30, 0.55], energy: 0.82, intensity: 0.74, progression: 'medievalCantiga',  bassBank: 'cello', drumVariant: 'panderoDoble' },
      // CAROLE: danza de corte en círculo, moderada. El salterio marca el pulso.
      { name: 'carole', planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, arpaLigeraEnLaVuelta: true, bancos: { flute: 'flute', strings: 'violin-pizz', chords: 'psaltery', keys: 'harp' }, intencion: 'festiva',       subgenre: 'danza-cantada' /* 12-25: su carta es monodia silábica; con 'danza' cantaba como la estampie, a quintas */,      lead: 'qanun', leadsAfines: ['folk-harp'],     bpm: [0.40, 0.62], energy: 0.88, intensity: 0.80, progression: 'medievalDorian',   bassBank: 'cello', drumVariant: 'panderoDoble' },   // 11-03: sin gaita de colchón: el puntero (67-79) no es un bordón; el pad vuelve al órgano portativo
      // ARS NOVA (s. XIV): el ÚNICO que admite terceras — la tercera se acepta como
      // consonancia en este siglo. Es el contraste interno del género: suena "moderno"
      // al lado de los demás, y esa distancia es histórica, no un descuido.
      { name: 'ars-nova', nivelDb: -3 /* 12-28: según la canción sale a −9 o a −16 LUFS (sus hermanas, −12…−16); con −8 la floja se quedaba en −23 */, planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, arpaLigeraEnLaVuelta: true, emocion: 'asombro', caracterAnadido: 'emocion', bancos: { flute: 'flute', strings: 'viola', pad: 'renaissance-organ', chords: 'harp', keys: 'organ' }, intencion: 'neutra',     subgenre: 'arsnova',    lead: 'qanun', leadsAfines: ['organ'],     bpm: [0.35, 0.58], energy: 0.86, intensity: 0.82, progression: 'medievalLandini',  bassBank: 'cello', drumVariant: 'atabales' },
      // ESTAMPIE: la danza instrumental del periodo. Pandero al frente, doble final.
      { name: 'estampie', planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, panderoLigeroEnLaVuelta: true, arpaLigeraEnLaVuelta: true, bancos: { flute: 'panflute', strings: 'viola', pad: 'harmonium', chords: 'psaltery', keys: 'saz' }, intencion: 'festiva',     subgenre: 'danza',      lead: 'bagpipe', leadsAfines: ['flute'],   bpm: [0.62, 0.86], energy: 1.02, intensity: 0.96, progression: 'medievalEstampie', bassBank: 'double-bass', drumVariant: 'estampieRapida' },   // 11-03: salterio a su atril alto (chords) y saz rasgueado en keys
      // SALTARELLO: danza italiana del XIV, la más rápida y saltarina de todas.
      { name: 'saltarello', planDeCapas: PLAN_DE_LA_VUELTA_MEDIEVAL, panderoLigeroEnLaVuelta: true, arpaLigeraEnLaVuelta: true, bancos: { flute: 'ocarina', strings: 'violin', chords: 'psaltery', keys: 'oud' }, intencion: 'festiva',   subgenre: 'danza',      lead: 'flute', leadsAfines: ['bagpipe'],     bpm: [0.78, 1.00], energy: 1.10, intensity: 1.04, progression: 'medievalEstampie', bassBank: 'double-bass', drumVariant: 'estampieRapida' },   // 11-03: salterio a su atril alto (chords) y oud rasgueado en keys; sin gaita de colchón (sigue de solista en la vuelta)
    ],
    // PAREJAS CLONADAS, SOLO EL ACOMPAÑAMIENTO (2026-09-23, censo:caras: 19 de 29 caras con el timbre de
    // una hermana). Un reel y una jig los toca el MISMO grupo de sesión, así que el solista no se toca;
    // cambia el colchón donde la tradición lo pone: acordeón en polcas y hornpipes (Sliabh Luachra), en
    // el highland fling (banda de baile escocesa) y en plinn/hanter-dro (diatónico bretón); arpa en el
    // slip jig de violín.
    // SEGUNDA VOZ, BORDÓN Y RASGUEO POR CARA (2026-10-21, censo de caras clonadas: aún 17 de 29 con el
    // timbre de una hermana tras las dos pasadas de arriba). El solista sigue sin tocarse (un reel y una jig
    // los toca el mismo grupo), pero el resto del grupo de sesión sí cambia de silla: `instrument` rasguea
    // con guitarra DADGAD, bouzouki (guitar-classical) o banjo —y NUNCA el mismo banjo que ya es solista
    // en banjo-reel/banjo-jig: eran dos banjos—; `flute` es la segunda voz (travesera, pico/txistu/whistle,
    // fiddle, clarinete por la alboka, zurna por la bombarde bretona); `strings` el bordón (cello,
    // contrabajo, viola). Solo guitarras y banjo en `instrument`: lo demás cae a la rama de bordón de
    // CeltaDrone (ver celta-de-clip). Knob: CARAS_CON_PALETA = false. PALETA POR CARA SEGÚN LA CARTA (2026-10-30, auditoria-de-caras: timbre entre canciones 0,16, caoineadh≈eresia): bretonas con acordeón y bombarde/clarinete, vascas con armonio y txistu/alboka, caoineadh con uilleann (bagpipe), eresia con alboka; violin-sord abre el bordón.
    celticFamily: [
    // PALETA POR TRADICIÓN (2026-09-15, censo `npm run censo:caras`): celtic era el género con
    // MÁS caras clonadas del catálogo — 29 caras, 26 partituras distintas y solo 6 timbres, o
    // sea 23 caras que declaran el mismo sonido que una hermana. El lead sí rotaba (fiddle,
    // whistle, banjo, gaita, acordeón, arpa); detrás de él iban las veintinueve con el MISMO
    // acompañamiento, y aquí eso no es un matiz: estas caras son CINCO tradiciones (irlandesa,
    // escocesa, gallega, vasca, bretona) sonando con el fuelle de sesión irlandesa.
    // Y había un choque real, el mismo que documenta el segundo violín del 09-14: el `pad` del
    // género rota entre 'accordion-real' y 'folk-harp' (accomp-reroll), así que las cinco caras
    // con LEAD de acordeón sonaban con DOS acordeones la mitad de las canciones, y las tres de
    // arpa con dos arpas. El `bancos:` de la cara manda sobre ese sorteo y lo cierra.
    //   · lead de acordeón → colchón de arpa (o armonio en la bretona);  lead de arpa → acordeón.
    //   · Escocia y Bretaña → 'harmonium': caña sostenida, el bordón del dúo, no el melodeón
    //     de botones de la sesión irlandesa.
    //   · aires y lamentos (aire, sean-nos, caoineadh) → arpa: el acordeón los volvía de sesión.
    // Irlanda se queda con el DEFAULT a propósito: es el sonido que el género ya tenía validado.

      // IRLANDÉS — fiddle/whistle, jig (6/8) y reel (4/4), bodhrán.
      // EL REEL Y EL JIG SE CUENTAN A LA BLANCA (2026-10-10, el usuario comparando con «30 Different Fiddle
      // Styles»: «nos falta una barbaridad»). La tonada pone su corchea en 2 pasos —todo el idioma celta (cuts,
      // rolls, arcadas) está afinado así—, y a 119 de negra el reel daba 3,9 notas/s y el jig 3,5: la MITAD de
      // una sesión (reel ≈ 112 la blanca, ~7,5 notas/s). Con el compás contado a la blanca el bombo celta (dos
      // golpes por compás) cae en las blancas, que es el pulso del reel. Knob: TEMPO_PROPIO_DE_CARA = false.
      // POR ENCIMA DE 200 (2026-10-11): el motor acotaba a 200; ahora el techo lo da la cara (rangoTempoDelGenero.techo).
      // A RITMO DE SESIÓN RELAJADA (2026-10-15, el usuario: «en celta los fiddles suenan fatal y suena como acelerado
      // ahora otra vez»). Historia: 09-11 «quieren tocar muy rápido»; 10-10 a 119 «nos falta una barbaridad»; 10-11 a
      // 216-240 (velocidad de sesión de concurso); hoy, acelerado. Medido a 236: fiddle 7,4 notas/s, bodhrán 7,9 golpes/s
      // —densidades reales, nada escrito al doble—: lo que sobra es el tempo. Entre los dos: reel 176-196 (88-98 la
      // blanca), jig 168-190; el fiddle a ~5,5-6 notas/s y los cuts/rolls dejan de atropellarse.
      { name: 'reel', intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'guitar-acoustic-steel', flute: 'transverse-flute', strings: 'cello' }, tempoPropio: { min: 176, max: 196 }, subgenre: 'irlandes', lead: 'violin', leadsAfines: ['flute'],    bpm: [0.65, 1.00], energy: 1.14, intensity: 1.10, progression: 'celticModal',  bassBank: 'upright-bass' },
      { name: 'jig', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'banjo', flute: 'flute', strings: 'double-bass' }, tempoPropio: { min: 168, max: 190 }, subgenre: 'irlandes', lead: 'violin', leadsAfines: ['flute'],    bpm: [0.55, 0.85], energy: 1.10, intensity: 1.08, progression: 'celticReel',   bassBank: 'upright-bass' },
      // TIN WHISTLE (preset synth procedural, no hay sample CC0): tan icónico del session
      // irlandés como el fiddle. lead='tin-whistle' → sessionLeadPreset (ruta synth, sin banco).
      // WHISTLE CON MUESTRAS (2026-09-11, usuario: "por caras los instrumentos suenan como extraños"): 'tin-whistle'
      // era el ÚNICO solista de celta sin banco real — un triángulo+seno sintetizado sonando entre violín, arpa y
      // contrabajo de muestra. 'flute' es la flauta dulce soprano (VCSL, 72-96, ventana [72,91]): mismo instrumento
      // de pico y mismo registro agudo que el whistle irlandés, con aire y chiff reales.
      // LA MISMA TONADA CON OTRO SOLISTA VA AL MISMO TEMPO (2026-10-29, cartas de idioma): whistle-/banjo-reel y reel-escoces
      // iban a 117-134 —medio reel, 3,9-4,4 corcheas/s— porque no heredaban el tempoPropio del reel. Llevan el del reel (el
      // ritmo de sesión relajada que fijó el oído el 10-15) y los jig gemelos el del jig. Igual la muñeira (6/8 de gaita a
      // medio tempo: 2,8 corcheas/s → la corchea del jig). Polca, zortziko y plinn suben a la parte baja de su carta.
      { name: 'whistle-reel', intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'banjo', flute: 'violin', strings: 'viola' }, subgenre: 'irlandes', lead: 'flute', bpm: [0.62, 0.95], tempoPropio: { min: 176, max: 196 }, energy: 1.12, intensity: 1.08, progression: 'celticReel',  bassBank: 'upright-bass' },
      { name: 'whistle-jig', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'guitar-acoustic-steel', flute: 'violin', strings: 'cello' }, subgenre: 'irlandes', lead: 'flute', bpm: [0.55, 0.85], tempoPropio: { min: 168, max: 190 }, energy: 1.10, intensity: 1.06, progression: 'celticModal', bassBank: 'upright-bass' },
      // BANJO TENOR (preset synth): pilar del trad irlandés (Barney McKenna), brillante y percusivo;
      // brilla en reels/jigs RÁPIDOS (no en aires). lead='banjo' → sessionLeadPreset (synth, sin banco).
      { name: 'banjo-reel', cierreDelBajo: 'cuatro-por-cuatro', intencion: 'visceral', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'guitar-acoustic-steel', flute: 'flute', strings: 'double-bass' }, subgenre: 'irlandes', lead: 'banjo', bpm: [0.66, 1.00], tempoPropio: { min: 176, max: 196 }, energy: 1.16, intensity: 1.10, progression: 'celticReel',  bassBank: 'upright-bass' },
      { name: 'banjo-jig', intencion: 'festiva', emocion: 'osadia', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'guitar-classical', flute: 'transverse-flute', strings: 'viola' }, subgenre: 'irlandes', lead: 'banjo', bpm: [0.58, 0.88], tempoPropio: { min: 168, max: 190 }, energy: 1.12, intensity: 1.08, progression: 'celticModal', bassBank: 'upright-bass' },
      // SLIP JIG (9/8, "The Butterfly"): grácil y flotante, terreno de whistle/fiddle. El
      // modelo n-gram 'celtic-slipjig' llevaba entrenado desde el ingest SIN NINGUNA receta
      // que lo activara (symbolic-composer lo selecciona por /slip/ en el name; auditoría
      // 07-17). celta-idiom aproxima su vaivén con el esqueleto 6/8 (no hay rejilla 9/8).
      { name: 'slip-jig', cierreDelBajo: 'nueve-por-ocho', intencion: 'intima', emocion: 'aire', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'guitar-classical', flute: 'violin', strings: 'cello' }, subgenre: 'irlandes', lead: 'flute', bpm: [0.50, 0.78], energy: 1.06, intensity: 1.04, progression: 'celticDorian', bassBank: 'upright-bass' },
      { name: 'slip-jig-fiddle', intencion: 'hipnotica', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bancos: { pad: 'harp', instrument: 'guitar-acoustic-steel', flute: 'flute', strings: 'double-bass' }, subgenre: 'irlandes', lead: 'violin',   bpm: [0.52, 0.82], energy: 1.08, intensity: 1.06, progression: 'celticModal',  bassBank: 'upright-bass' },
      // ESCOCÉS — DOS sabores reales: música de FIDDLE (reel/strathspey) y música de GAITA
      // HIGHLAND (pipe march / fling). La gaita activa su DRONE (gaita-drone, gate lead=bagpipe)
      // = el bordón continuo que da el aire highland inconfundible. El "Scotch snap" del
      // strathspey/fling lo pone celta-idiom (esStrathspey).
      // HORNPIPE (2026-09-11, referencia del usuario de formas de fiddle: "hornpipe — 4/4 punteado"). Más lento que el
      // reel y con las corcheas punteadas escritas en la tonada (Fisher's, The Little Beggarman… del banco de sesión).
      { name: 'hornpipe', tresillo: 0.75 /* 11-30, juez de caras: el hornpipe va en corcheas con puntillo, larga-corta ≈2:1 (sonaba recto, 52 %) */, emocion: 'alegria', caracterAnadido: 'emocion', bancos: { pad: 'accordion-real', instrument: 'banjo', flute: 'transverse-flute', strings: 'cello' }, intencion: 'festiva', subgenre: 'irlandes', lead: 'violin', leadsAfines: ['flute'],    bpm: [0.35, 0.62], energy: 1.04, intensity: 1.04, progression: 'celticReel',   bassBank: 'upright-bass' },
      { name: 'reel-escoces', intencion: 'visceral', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { pad: 'accordion-real', instrument: 'guitar-classical', flute: 'flute', strings: 'double-bass' }, subgenre: 'escoces',  lead: 'violin', leadsAfines: ['bagpipe'],    bpm: [0.60, 0.95], tempoPropio: { min: 176, max: 196 }, energy: 1.16, intensity: 1.12, progression: 'celticReel',   bassBank: 'upright-bass' },
      { name: 'strathspey', intencion: 'epica', caracterAnadido: 'intencion', bancos: { pad: 'harmonium', instrument: 'guitar-classical', flute: 'transverse-flute', strings: 'viola' }, emocion: 'himno', subgenre: 'escoces',  lead: 'violin',    bpm: [0.42, 0.68], energy: 1.00, intensity: 1.05, progression: 'celticDorian', bassBank: 'upright-bass' },
      { name: 'pipe-march', intencion: 'epica', caracterAnadido: 'intencion', bancos: { pad: 'harmonium', instrument: 'guitar-acoustic-steel', flute: 'violin', strings: 'double-bass' }, emocion: 'himno', subgenre: 'escoces', lead: 'bagpipe',  bpm: [0.45, 0.72], energy: 1.12, intensity: 1.10, progression: 'celticReel',   bassBank: 'upright-bass' },
      { name: 'highland-fling', intencion: 'festiva', emocion: 'osadia', caracterAnadido: 'intencion,emocion', bancos: { pad: 'accordion-real', instrument: 'guitar-classical', flute: 'flute', strings: 'viola' }, subgenre: 'escoces', lead: 'bagpipe',  bpm: [0.55, 0.85], energy: 1.16, intensity: 1.12, progression: 'celticReel',   bassBank: 'upright-bass' },
      // VASCO — trikitixa (acordeón), zortziko (5/8), arin-arin (6/8 rápido),
      // fandango; percusión de pandero/madera, brillante y bailable.
      { name: 'zortziko', cierreDelBajo: 'cinco-por-ocho', intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bancos: { pad: 'harmonium', instrument: 'guitar-classical', flute: 'flute', strings: 'double-bass' }, subgenre: 'vasco',    lead: 'accordion', leadsAfines: ['flute'], bpm: [0.45, 0.72], tempoPropio: { min: 140, max: 165 }, energy: 1.04, intensity: 1.04, progression: 'celticModal',  bassBank: 'upright-bass' },
      { name: 'arin-arin', scale: 'major' /* 11-30, juez de caras: su carta, tonal mayor I-V; salía mixolidio */, intencion: 'festiva', emocion: 'euforia', caracterAnadido: 'intencion,emocion', bancos: { pad: 'harmonium', instrument: 'guitar-acoustic-steel', flute: 'clarinet', strings: 'cello' }, subgenre: 'vasco',    lead: 'accordion', bpm: [0.72, 1.00], energy: 1.18, intensity: 1.12, progression: 'celticReel',   bassBank: 'upright-bass' },
      { name: 'fandango', intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { pad: 'harmonium', instrument: 'guitar-acoustic-steel', flute: 'flute', strings: 'viola' }, subgenre: 'vasco',    lead: 'accordion', bpm: [0.55, 0.85], energy: 1.10, intensity: 1.08, progression: 'celticDorian', bassBank: 'upright-bass' },
      // GAÉLICO — fiddle/whistle/arpa, aire lento (sean-nós), percusión mínima, melancólico.
      { name: 'aire', bancos: { pad: 'harp', instrument: 'guitar-classical', flute: 'transverse-flute', strings: 'cello' }, intencion: 'intima', calma: true, emocion: 'aire', subgenre: 'gaelico',  lead: 'violin', leadsAfines: ['folk-harp'],    bpm: [0.00, 0.30], energy: 0.78, intensity: 0.82, progression: 'celticAir',    bassBank: 'upright-bass' },
      // EL SEAN-NÓS ES UNA VOZ SOLA (2026-12-25, juez de caras: su carta, «voz sola sin acompañamiento, solo el lead en ≥80 % de
      // compases», y la lead iba sola en el 0-3 %: sonaba la banda entera del aire, con armonio, chelo, flauta y contrabajo).
      // El canto «al estilo viejo» no lleva acompañamiento: la banda es el solista y las demás capas callan toda la canción.
      { name: 'sean-nos', banda: ['lead'], planDeCapas: { intro: { off: ['bass', 'pad', 'strings', 'flute', 'instrument'] }, groove: { off: ['bass', 'pad', 'strings', 'flute', 'instrument'] }, build: { off: ['bass', 'pad', 'strings', 'flute', 'instrument'] }, break: { off: ['bass', 'pad', 'strings', 'flute', 'instrument'] }, peak: { off: ['bass', 'pad', 'strings', 'flute', 'instrument'] }, outro: { off: ['bass', 'pad', 'strings', 'flute', 'instrument'] } }, bancos: { pad: 'harmonium', instrument: 'guitar-acoustic-steel', flute: 'flute', strings: 'cello' }, intencion: 'intima', calma: true, emocion: 'aire', subgenre: 'gaelico',  lead: 'violin', leadsAfines: ['flute'],    bpm: [0.05, 0.35], energy: 0.74, intensity: 0.80, progression: 'celticAir',    bassBank: 'upright-bass' },
      // CELTA genérico (gallego) — muiñeira (6/8) con GAITA líder y polca con fiddle, bodhrán.
      { name: 'muneira', scale: 'mixolydian' /* 12-27, juez (dos canciones): la gaita gallega toca en mayor, a veces con la séptima baja; el sorteo celta la ponía en menor o en dórico */, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { pad: 'accordion-real', instrument: 'guitar-acoustic-steel', flute: 'clarinet', strings: 'double-bass' }, subgenre: 'celta',    lead: 'bagpipe',   bpm: [0.50, 0.80], tempoPropio: { min: 168, max: 190 }, energy: 1.08, intensity: 1.08, progression: 'celticReel', bassBank: 'upright-bass' },
      { name: 'polca', cierreDelBajo: 'cuatro-por-cuatro', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { pad: 'accordion-real', instrument: 'banjo', flute: 'flute', strings: 'cello' }, subgenre: 'celta',    lead: 'violin', leadsAfines: ['flute'],    bpm: [0.40, 0.70], tempoPropio: { min: 120, max: 140 }, energy: 1.00, intensity: 1.00, progression: 'celticReel',   bassBank: 'upright-bass' },
      // ARPA CELTA (folk-harp) — instrumento icónico del género. Aire lento gaélico y planxty
      // (estilo O'Carolan) más vivo. Da el color celta que el fiddle clásico no termina de dar.
      { name: 'harp-air', bancos: { pad: 'accordion-real', instrument: 'guitar-classical', flute: 'transverse-flute', strings: 'violin-sord' }, intencion: 'intima', calma: true, emocion: 'aire', subgenre: 'gaelico',  lead: 'harp', bpm: [0.28, 0.50], energy: 0.82, intensity: 0.84, progression: 'celticAir',   bassBank: 'upright-bass' },
      { name: 'planxty', emocion: 'aire', caracterAnadido: 'emocion', bancos: { pad: 'harmonium', instrument: 'guitar-classical', flute: 'flute', strings: 'viola' }, intencion: 'intima',      subgenre: 'irlandes', lead: 'harp', leadsAfines: ['violin'], bpm: [0.45, 0.72], energy: 0.96, intensity: 0.95, progression: 'celticModal', bassBank: 'upright-bass' },
      // LAMENTO / DUELO — el tono plañidero que pedía el folk atlántico (eresia vasca a lo
      // canción vasca lenta y coral, caoine irlandés = keening, alalá gallega).
      // Metro 'free' (celta-idiom: aire lento sin percusión + misticismo: legato + notas que
      // cuelgan), BPM casi parado, energía/intensidad bajas, MODO MENOR FIJADO por receta
      // (`scale`) para que el duelo NO caiga en mixolidio/mayor alegre del pool celta. Cada
      // cultura su timbre: vasco→trikitixa solemne, irlandés→fiddle que llora, gallego→arpa.
      { name: 'eresia', emocion: 'lamento', caracterAnadido: 'emocion', bancos: { pad: 'harmonium', instrument: 'guitar-classical', flute: 'clarinet', strings: 'double-bass' }, intencion: 'intima', calma: true, subgenre: 'vasco',    lead: 'accordion', leadsAfines: ['flute'], bpm: [0.00, 0.20], energy: 0.60, intensity: 0.72, progression: 'celticLament', scale: 'harmonicMinor', bassBank: 'upright-bass' },
      { name: 'caoineadh', emocion: 'lamento', caracterAnadido: 'emocion', bancos: { pad: 'harp', instrument: 'guitar-classical', flute: 'bagpipe', strings: 'viola' }, intencion: 'intima', calma: true, subgenre: 'irlandes', lead: 'violin',    bpm: [0.00, 0.24], energy: 0.62, intensity: 0.76, progression: 'celticLament', scale: 'minor',         bassBank: 'upright-bass' },
      { name: 'alala', emocion: 'nostalgia', caracterAnadido: 'emocion', bancos: { pad: 'accordion-real', instrument: 'guitar-acoustic-steel', flute: 'flute', strings: 'viola' }, intencion: 'intima', calma: true, subgenre: 'celta',    lead: 'harp', bpm: [0.02, 0.28], energy: 0.66, intensity: 0.78, progression: 'celticAir',    scale: 'dorian',        bassBank: 'upright-bass' },
      // BRETÓN (fest-noz) — la sexta nación celta que faltaba. Danzas en cadena, MODALES e
      // hipnóticas. El dúo icónico es bombarde+biniou: el biniou es una gaita aguda → usamos
      // `bagpipe` como líder, que ADEMÁS dispara el gaita-drone (bordón continuo) = justo el
      // colchón hipnótico del an-dro/plinn. La gavotte vive en el acordeón diatónico ("la boîte",
      // central en el fest-noz). Metro: an-dro/gavotte/plinn van rectos (4/4); el hanter-dro
      // ("media vuelta") es de vaivén ternario → 6/8 (lo marca celta-idiom por el nombre).
      { name: 'an-dro', bancos: { pad: 'accordion-real', instrument: 'guitar-acoustic-steel', flute: 'zurna', strings: 'cello' }, intencion: 'hipnotica', emocion: 'hipnotico', subgenre: 'breton', lead: 'bagpipe', leadsAfines: ['violin'],   bpm: [0.62, 0.92], energy: 1.14, intensity: 1.10, progression: 'celticModal',  bassBank: 'upright-bass' },
      { name: 'gavotte', tempoPropio: { min: 121, max: 136 } /* 12-26, juez (dos canciones): su carta 120-160 y salía a 117-118 */, bancos: { pad: 'harmonium', instrument: 'guitar-classical', flute: 'clarinet', strings: 'double-bass' }, intencion: 'hipnotica', emocion: 'hipnotico', subgenre: 'breton', lead: 'accordion', leadsAfines: ['bagpipe'], bpm: [0.50, 0.80], energy: 1.10, intensity: 1.08, progression: 'celticDorian', bassBank: 'upright-bass' },
      { name: 'plinn', bancos: { pad: 'accordion-real', instrument: 'guitar-classical', flute: 'clarinet', strings: 'double-bass' }, intencion: 'hipnotica', emocion: 'hipnotico', subgenre: 'breton', lead: 'bagpipe', leadsAfines: ['violin'],   bpm: [0.58, 0.88], tempoPropio: { min: 120, max: 150 }, energy: 1.16, intensity: 1.12, progression: 'celticDorian', bassBank: 'upright-bass' },
      { name: 'hanter-dro', bancos: { pad: 'accordion-real', instrument: 'guitar-classical', flute: 'zurna', strings: 'viola' }, intencion: 'hipnotica', emocion: 'hipnotico', subgenre: 'breton', lead: 'violin', leadsAfines: ['flute'],    bpm: [0.40, 0.65], energy: 1.00, intensity: 1.02, progression: 'celticDorian', bassBank: 'upright-bass' },
    ],
    // BALCÁNICO (brass band / horo búlgaro / roma). El NOMBRE de la receta marca el metro
    // aksak que detecta balkan-idiom.js: 'kopanica' → 9/8 (2+2+2+3), 'racenica' → 7/8
    // (2+2+3), el resto → 4/4 (pravo / brass recto). El solista rota clarinete/trompeta/
    // violín/acordeón (el sabor gitano-balcánico).
    // v2 (auditoría 07-17): progresiones BALCÁNICAS propias (las celtas de antes se
    // colaban — celticReel es MAYOR y chocaba con la escala húngara menor) y bajo por
    // SUBGÉNERO: roma/brass → TUBA real (banco propio, el oom-pah de fanfarria),
    // bulgaro → bajo eléctrico (banda de boda), anatolio → contrabajo sobrio.
    // ESCALA POR RECETA (07-26, el informe daba "escala 0" a gypsyswing): ninguna receta de
    // balkan ni de gypsyswing fijaba `scale`, así que la escala salía del sorteo del pool —
    // que incluye minor y dorian genéricos — o caía al fallback 'minor' de
    // GENRE_SIGNATURE_SCALE. Menor natural: sin 2ª aumentada y sin 7ª mayor, es decir, sin
    // exactamente lo que hace que estas dos músicas suenen a lo que son. Flamenco sí lo fija
    // (y por eso su color está clavado). Ahora cada receta trae la suya, y de paso el color
    // varía ENTRE canciones en vez de ser una sola escala para todo el género:
    //   búlgaro → frigio / menor armónica     roma y anatolio → hicaz (la 'arabic': 2ª aum.)
    // 2026-09-03: progresiones que CABEN en la escala de cada cara (húngara → balkanHungaro,
    // armónica → balkanCocek, hijaz → balkanHijaz). Con balkanVamp (bVII) sobre húngara el
    // acorde entero quedaba fuera de la escala — la disonancia crónica de la balcánica.
    // 2026-09-03 (oído: 'bajo raro, trompetas como patos'): contrabajo en todas las caras
    // (tuba/eléctrico fuera) y trompeta STACCATO — la fanfarria pica, no sostiene.
    // PALETA POR CARA (2026-10-21, censo: 3 clonadas; el solista rotaba pero acordeón, violín y trompeta eran de las siete). Knob: CARAS_CON_PALETA = false.
    balkanFamily: [
      // FRANJAS DE BPM ENSANCHADAS (2026-08-23): estaban comprimidas entre 0,42 y 1,00 —
      // centros 0,57-0,83— así que aun aplicándolas las siete danzas quedaban en 15 BPM.
      // Y no se aplicaban: sin entrada `balkan` en AUTO_COMPOSER_GENRE_TEMPOS el snap se
      // saltaba entero, o sea que estos números nunca han sonado y no hay nada validado a
      // oído que respetar. Ahora el pravo-horo es de verdad el horo lento y la račenica la
      // danza rápida: ~37 BPM de separación real entre la más lenta y la más viva.
      // 9/8 kopanica/gankino: el más icónico (el "cojo" del pulso largo final).
      // ESCALAS (2026-08-26, cierre del pendiente 08-23): estas dos pineaban 'phrygian'
      // NATURAL — el error exacto que symbolic-composer:71-83 documenta (3 grados a
      // semitono contra el carácter balcánico). kopanica → hungarian (la validada del
      // género); racenica → 'arabic' (hicaz = frigia DOMINANTE, b2 con 3ª mayor — el
      // color búlgaro real, y la misma que ya usa racenica-roma sin queja).
      // EL AKSAK SE CUENTA POR CICLO (2026-10-29, cartas de idioma). Primero un ciclo de 9/8 o 7/8 ocupaba los 16 pasos
      // (ciclos/min = BPM/4): a 142-162 daba 36-40 ciclos/min, la mitad de una kopanica de baile (60-80) y un tercio de una
      // račenica (90-120), y el remedio de tempo (232-256) dejaba la račenica en 63-64. Ahora el ciclo dura MEDIO compás
      // (REJILLA_AKSAK en balkan-idiom, docs/PLAN-CICLOS-NO-16.md): ciclos/min = BPM/2, y el tempo vuelve a ser de compás.
      // kopanica 133-138 y gankino 134-139 → 66-70 ciclos/min; račenica 193-199 y račenica-roma 195-200 → 97-100.
      // …Y LA KOPANICA ES 11/8 (2026-10-29, misma carta): 2+2+3+2+2, el largo en medio. Once corcheas no caben en medio
      // compás, así que su ciclo vuelve a ocupar el compás entero (REJILLA_AKSAK['11/8']) y ciclos/min = BPM/4: tempoPropio
      // 240-252 y 246-258 → 60-64 ciclos/min, el arranque de una kopanica de baile (el techo del motor es 260).
      { name: 'kopanica', cierreDelBajo: 'once-por-ocho', solistaProtagonista: true /* 12-25: en el horo búlgaro la tonada es del solista de principio a fin. La partitura de balkan es la de la fanfarria (en el clímax mandan los metales y el solista responde): al violín y al clarinete les quedaban las tres últimas notas de cada compás y la frase salía a saltos. Igual en gankino, racenica y pravo-horo */, cantaPorGrados: true /* 12-25, juez de caras: SALTARINA (25-50 % de paso en la canción 1; en kopanica 87 de 344 intervalos eran terceras mayores del arpegio, no la 2ª aumentada). La tonada de horo y el riff de fanfarria andan por grados del modo y adornan; el arpegio es el gesto, no la línea */,      intencion: 'visceral', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'violin', chords: 'accordion-real', brass: 'trumpet' }, subgenre: 'bulgaro', lead: 'clarinet', leadsAfines: ['violin'],  scale: 'hungarian',      bpm: [0.60, 0.78], tempoPropio: { min: 240, max: 252 }, energy: 1.16, intensity: 1.14, progression: 'balkanHungaro',  bassBank: 'upright-bass' },
      { name: 'gankino', solistaProtagonista: true /* 12-25: ver kopanica */, intencion: 'festiva', emocion: 'asombro', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'clarinet', chords: 'accordion', brass: 'trombone' }, subgenre: 'bulgaro', lead: 'violin', leadsAfines: ['clarinet'],    scale: 'harmonicMinor', bpm: [0.62, 0.80], tempoPropio: { min: 246, max: 258 }, energy: 1.18, intensity: 1.14, progression: 'balkanCocek',  bassBank: 'upright-bass' },
      // 7/8 racenica: rápido, de baile.
      { name: 'racenica', sinPremisa: true /* 12-27, juez: PLANA; la premisa de la canción dejaba el pico en dos voces, con menos gente que la copla */, planDeCapas: { intro: { off: ['brass', 'instrument'], spotlight: 'lead' }, groove: { off: ['brass', 'instrument'], spotlight: 'lead', fiel: true }, build: { off: ['brass'], spotlight: 'lead' }, break: { off: ['brass', 'chords'], spotlight: 'lead' }, peak: { off: [], spotlight: 'lead' }, outro: { off: ['brass'], spotlight: 'lead' } } /* 12-27, juez: PLANA en casi todas (contraste 0,17), la banda entera de principio a fin; la copla es del solista con acordeón, contrabajo y tapan, y la segunda voz y los metales entran con el pico */, solistaProtagonista: true /* 12-25: ver kopanica */, cantaPorGrados: true /* 12-25: ver kopanica */, intencion: 'visceral', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'violin-pizz', chords: 'accordion', brass: 'trumpet-stac' }, subgenre: 'bulgaro', lead: 'clarinet', leadsAfines: ['violin'],  scale: 'arabic',      bpm: [0.78, 0.95], tempoPropio: { min: 170, max: 200 }, energy: 1.20, intensity: 1.16, progression: 'balkanHijaz',  bassBank: 'upright-bass' },
      { name: 'racenica-roma', sinPremisa: true /* 12-27, como racenica */, sinSolistaInvitado: true, planDeCapas: { intro: { off: ['brass', 'instrument'], spotlight: 'lead' }, groove: { off: ['brass', 'instrument'], spotlight: 'lead', fiel: true }, build: { off: ['brass'], spotlight: 'lead' }, break: { off: ['brass', 'chords'], spotlight: 'lead' }, peak: { off: [], spotlight: 'lead' }, outro: { off: ['brass'], spotlight: 'lead' } } /* 12-27, como racenica */, intencion: 'festiva', emocion: 'himno', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'clarinet', chords: 'accordion-real', brass: 'trombone' }, subgenre: 'roma',    lead: 'trumpet-stac', leadsAfines: ['clarinet'],   scale: 'arabic',        bpm: [0.82, 1.00], tempoPropio: { min: 170, max: 200 }, energy: 1.22, intensity: 1.18, progression: 'balkanCocek', bassBank: 'upright-bass' },
      // 4/4 brass band (pravo / čoček recto): el oom-pah de metales, el menos asimétrico.
      { name: 'cocek', cantaPorGrados: true /* 12-25: ver kopanica */, tempoPropio: { min: 108, max: 126 } /* 11-18, juez de caras: su carta pide 100-130; con la franja del género caía fuera */,         intencion: 'intima', emocion: 'deseo', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'violin', chords: 'accordion', brass: 'sax' }, subgenre: 'roma',    lead: 'trumpet-stac', leadsAfines: ['clarinet'],   scale: 'arabic',        bpm: [0.35, 0.55], energy: 1.14, intensity: 1.10, progression: 'balkanCocek', bassBank: 'upright-bass' },
      { name: 'pravo-horo', solistaProtagonista: true /* 12-25: ver kopanica */,    intencion: 'hipnotica', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'viola', chords: 'accordion-real', brass: 'trombone' }, subgenre: 'bulgaro', lead: 'accordion', leadsAfines: ['clarinet'], scale: 'harmonicMinor', bpm: [0.10, 0.30], energy: 1.06, intensity: 1.05, progression: 'balkanCocek',  bassBank: 'upright-bass' },   // 11-03: segunda voz de viola (60-80), el registro de la gadulka; el chelo cantaba en su techo
      { name: 'brass-band', cantaPorGrados: true /* 12-25: ver kopanica */, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { instrument: 'trumpet', chords: 'trombone', brass: 'french-horn-swell' }, subgenre: 'roma',    lead: 'trumpet-stac',   scale: 'hungarian',     bpm: [0.45, 0.65], energy: 1.18, intensity: 1.14, progression: 'balkanHungaro', bassBank: 'upright-bass' },
      // ANATOLIO (2026-07-03): el saz/bağlama real (Freesound CC0) lidera un horo lento
      // de sabor turco — el puente natural entre el Bósforo y los Balcanes. Subgénero
      // 'anatolio' sin entrada en el rewriter de percusión → patrón por defecto (seguro).
    ],
    // BALKANBEATS (2026-09-03, dictamen: "lo peor de los dos mundos" — compartía la familia
    // búlgara de balkan y caía al blueprint DEFAULT). Su identidad es la fanfarria sobre
    // BREAK electrónico (balkan de club, gypsy punk y las bandas de metales de Macedonia): cada cara con su
    // esqueleto de break (`drumVariant`), su solista y su escala; el bajo eléctrico camina
    // en oom-pah (estilo balkan, que ya reconoce el género).
    // ESCALA Y PROGRESIÓN QUE CABEN LA UNA EN LA OTRA (2026-09-03, oído: "disonante"): la
    // húngara no tiene bVII ni iv; cada cara lleva una progresión cuyos acordes están en su escala.
    // 2026-09-03 (oído: 'bajo raro, trompetas como patos'): contrabajo en todas las caras
    // (tuba/eléctrico fuera) y trompeta STACCATO — la fanfarria pica, no sostiene.
    // PALETA POR CARA (2026-10-30, auditoría de caras): sin `bancos` propios todas las caras sonaban con el mapa del género
    // y TimbresHermanos (que solo varía lo que la cara declara) no tenía nada que variar — timbre 0,00 entre canciones.
    // Cada cara toma lo que su carta de idioma pide, casi todo de bancos que el género ya precargaba.
    balkanbeatsFamily: [
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 164 BPM y su carta pide 120-140: club balcánico 120-140; el rango del balkan folk (136-170) lo disparaba. La franja bpm se lee dentro de ese rango.
      { name: 'disko-partizani', cantaPorGrados: true /* 12-25: ver kopanica */, subgenre: 'roma',    drumVariant: 'discoPartizani', bancos: { pad: 'trombone', brass: 'trumpet' }, lead: 'trumpet-stac', leadsAfines: ['clarinet'],  scale: 'minor',     tempoPropio: { min: 120, max: 140 }, bpm: [0.55, 0.85], energy: 1.22, intensity: 1.16, progression: 'balkanBrass', bassBank: 'upright-bass', emocion: 'alegria', intencion: 'festiva' },
      { name: 'beat-box', cantaPorGrados: true /* 12-26, juez en dos canciones: como gogol y kopanica */, tempoPropio: { min: 116, max: 136 } /* 11-18, juez de caras: su carta pide 100-140; con la franja del género caía fuera */, intencion: 'visceral', caracterAnadido: 'intencion',        subgenre: 'roma',    drumVariant: 'cocekBreak', bancos: { strings: 'violin' },     lead: 'clarinet', leadsAfines: ['trumpet-stac'], scale: 'arabic',        bpm: [0.45, 0.75], energy: 1.16, intensity: 1.14, progression: 'balkanHijaz', bassBank: 'upright-bass', emocion: 'furia' },
      { name: 'gogol', cantaPorGrados: true, planDeCapas: { groove: { off: ['brass', 'pad'], spotlight: 'lead' }, build: { off: ['brass', 'pad'], spotlight: 'lead' } } /* 12-26, juez (2 de 3): PLANA y SALTARINA; la subida tocaba lo mismo que el pico. Metales y acordeón entran con el estribillo, como la banda de gypsy punk */,           subgenre: 'bulgaro', drumVariant: 'punkBalkan', bancos: { chords: 'guitar-electric', pad: 'accordion' },     lead: 'violin', leadsAfines: ['clarinet'],   scale: 'minor', bpm: [0.75, 1.00], energy: 1.28, intensity: 1.22, progression: 'balkanVamp', bassBank: 'upright-bass', emocion: 'agresividad', intencion: 'visceral' },
      { name: 'dub-cocek', cierreDelBajo: 'cuatro-por-cuatro', cantaPorGrados: true /* 12-25: ver kopanica */, tempoPropio: { min: 96, max: 116 } /* 11-18, juez de caras: su carta pide 90-120; con la franja del género caía fuera */, emocion: 'deseo', caracterAnadido: 'emocion',       subgenre: 'roma',    drumVariant: 'dubCocek', bancos: { chords: 'guitar-electric-clean', pad: 'trombone' },       lead: 'accordion', leadsAfines: ['clarinet'], scale: 'harmonicMinor',       bpm: [0.20, 0.48], energy: 1.00, intensity: 1.02, progression: 'balkanCocek', bassBank: 'upright-bass', intencion: 'intima' },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 163 BPM y su carta pide 125-145: club balcánico 125-145, como disko-partizani. La franja bpm se lee dentro de ese rango.
      { name: 'electro-horo', intencion: 'festiva', caracterAnadido: 'intencion',    subgenre: 'bulgaro', drumVariant: 'discoPartizani', timbresFijos: true /* su supersaw no va de pad a dub-cocek */, bancos: { pad: 'supersaw', chords: 'accordion-real', brass: 'trumpet-stac', strings: 'wt-pad-pulso' }, lead: 'violin', leadsAfines: ['clarinet'],   scale: 'hungarian',     tempoPropio: { min: 125, max: 145 }, bpm: [0.50, 0.80], energy: 1.14, intensity: 1.10, progression: 'balkanHungaro', bassBank: 'reese', emocion: 'esperanza' },
    ],
    // GYPSY SWING (jazz manouche del quinteto de cuerda de los 30): compartía balkanFamily → tocaba
    // kopanicas búlgaras 9/8 con clarinete y progresiones celtas, NADA que ver con el
    // manouche. Familia propia: la pompe (comping swing en guitarra), solista virtuoso
    // (violín / guitarra solista / clarinete), minor swing como himno. subgenre
    // 'manouche' dispara su espacio (sala acústica cálida, bloque GYPSY_SPACE). bassBank
    // contrabajo pizzicato como el resto de acústicos con walking bass.
    // CANTAUTOR: cada receta es un TIPO DE CANCIÓN, no un subgénero. Lo que cambia entre
    // ellas es la intención (íntima/festiva) y con ella el tempo, la energía y la armonía.
    // PALETA POR CARA (2026-10-21, censo: 3 clonadas; cuatro caras con la española delante y la flamenca detrás; romance lleva su travesera). Knob: CARAS_CON_PALETA = false.
    acusticoFamily: [
      { name: 'confesion', cantaPorGrados: true,  bancos: { instrument: 'violin-sord', guitar_rhythm: 'guitar-classical', strings: 'cello' }, intencion: 'intima',  subgenre: 'cancion', lead: 'guitar-spanish', leadsAfines: ['piano-acoustic'],    scale: 'minor',  bpm: [0.05, 0.30], energy: 0.72, intensity: 0.74, progression: 'minor',   bassBank: 'upright-bass', emocion: 'nostalgia', calma: true },   // 11-03: el chelo baja a la cuerda grave (strings) y la sordina canta la segunda voz arriba: el chelo agudo pisaba a la guitarra
      { name: 'copla', tempoPropio: { min: 82, max: 110 } /* 11-18, juez de caras: su carta pide 80-120; con la franja del género caía fuera */,      bancos: { instrument: 'violin', guitar_rhythm: 'guitar-flamenca', strings: 'strings-ensemble' }, intencion: 'intima',  subgenre: 'cancion', lead: 'guitar-spanish', leadsAfines: ['guitar-classical'],    scale: 'minor',  bpm: [0.20, 0.48], energy: 0.86, intensity: 0.86, progression: 'arabicAndalusi', bassBank: 'upright-bass', emocion: 'lamento' },  // la cadencia andaluza REAL del motor
      // ROMANCE con guitarra CLÁSICA (2026-09-17): el banco `guitar-classical` vivía en el pool de `chords`
      // de jazz… y jazz no tiene esa pista, así que no podía sonar nunca. La cuerda de nylon pulsada es
      // de esta canción, no del comping de un combo. La travesera pasa a `instrument`, que es su papel de
      // voz invitada en el romance.
      { name: 'romance',    intencion: 'intima',  subgenre: 'cancion', lead: 'guitar-classical', leadsAfines: ['guitar-spanish'], bancos: { instrument: 'transverse-flute', guitar_rhythm: 'guitar-classical', strings: 'harp' },  scale: 'major',  bpm: [0.24, 0.52], energy: 0.90, intensity: 0.88, progression: 'pop',     bassBank: 'upright-bass', emocion: 'aire' },
      { name: 'cancion-luz', tempoPropio: { min: 92, max: 114 } /* 11-18, juez de caras: su carta pide 90-120; con la franja del género caía fuera */, intencion: 'festiva', caracterAnadido: 'intencion',                       bancos: { instrument: 'accordion-real', guitar_rhythm: 'guitar-acoustic-steel', strings: 'strings-ensemble' }, subgenre: 'cancion', lead: 'guitar-spanish', leadsAfines: ['guitar-classical'],    scale: 'major',  bpm: [0.42, 0.72], energy: 1.02, intensity: 0.98, progression: 'rockClassic', bassBank: 'upright-bass', emocion: 'danza' },  // I-V-vi-IV: la progresión de canción por excelencia
      { name: 'protesta', tempoPropio: { min: 92, max: 124 } /* 11-18, juez de caras: su carta pide 90-130; con la franja del género caía fuera */, intencion: 'visceral', caracterAnadido: 'intencion',                          bancos: { instrument: 'panflute', guitar_rhythm: 'guitar-acoustic-steel', strings: 'cello' }, subgenre: 'cancion', lead: 'guitar-spanish',    scale: 'dorian', bpm: [0.50, 0.80], energy: 1.10, intensity: 1.06, progression: 'modal',   bassBank: 'upright-bass', emocion: 'himno' },
      { name: 'nana', cantaPorGrados: true /* 12-26, juez de caras: su carta pide paso a paso, ≥70 % de intervalos de 0-2 semitonos, y daba 63 % */,       bancos: { instrument: 'musicbox', guitar_rhythm: 'guitar-classical', strings: 'celesta' }, intencion: 'intima',  subgenre: 'cancion', lead: 'piano-acoustic', leadsAfines: ['guitar-classical'],    scale: 'major',  bpm: [0.02, 0.22], energy: 0.62, intensity: 0.66, progression: 'nana', progresionPropia: true /* 12-21, carta: «I-V alternados (≤3 acordes)»; con 'pop' sonaba I-V-vi-IV de la bolsa */, bassBank: 'upright-bass', emocion: 'serenidad', calma: true },
    ],
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; acordeón, cuerdas y trompeta eran de las seis). Knob: CARAS_CON_PALETA = false.
    gypsyswingFamily: [
      { name: 'pompe-menor',    bancos: { pad: 'accordion', strings: 'guitar-electric-jazz', brass: 'clarinet', guitar_rhythm: 'guitar-acoustic-steel' }, intencion: 'festiva', subgenre: 'manouche', lead: 'violin', leadsAfines: ['guitar-electric-jazz'],        scale: 'harmonicMinor', bpm: [0.48, 0.74], energy: 1.06, intensity: 1.04, progression: 'gypsyMinor', bassBank: 'upright-bass' }, // el himno manouche (i-iv-V-i con dominante)
      { name: 'swing-manouche', bancos: { pad: 'accordion-real', strings: 'violin', brass: 'trumpet', guitar_rhythm: 'guitar-acoustic-steel' }, intencion: 'festiva', subgenre: 'manouche', lead: 'guitar-electric-jazz', leadsAfines: ['violin'], scale: 'harmonicMinor', bpm: [0.42, 0.68], energy: 1.02, intensity: 1.00, progression: 'gypsyIIVI', bassBank: 'upright-bass' }, // la pompe al frente, círculo ii-V-i (antes duplicaba gypsyMinor con pompe-menor)  // 29-09: solista archtop de jazz; antes nylon, igual que la pompe, y se fundían
      { name: 'gypsy-bebop', solistaCromatico: true /* 12-27, juez (tres canciones): 13-17 % de semitonos y su carta pide 20; ver gypsyswing-idiom.js */, emocion: 'osadia', caracterAnadido: 'emocion',    bancos: { pad: 'piano-acoustic', strings: 'guitar-electric-jazz', brass: 'trumpet', guitar_rhythm: 'guitar-acoustic-steel' }, intencion: 'festiva', subgenre: 'manouche', lead: 'clarinet', leadsAfines: ['violin'],      scale: 'melodicMinor',  bpm: [0.70, 1.00], energy: 1.18, intensity: 1.14, progression: 'jazz251', bassBank: 'upright-bass' }, // rápido, virtuoso (bebop = ii-V-I)
      { name: 'ballade', cantaPorGrados: true /* 12-25, juez: SALTARINA en 2 de 4; Nuages baja por semitonos y grados: el arpegio es del swing vivo, no de la balada */, cierreDelBajo: 'balada-a-dos',        bancos: { pad: 'strings-ensemble', strings: 'violin-sord', brass: 'clarinet', guitar_rhythm: 'guitar-classical' }, intencion: 'intima',  subgenre: 'manouche', lead: 'accordion', leadsAfines: ['violin'],     scale: 'melodicMinor',  bpm: [0.20, 0.60], tempoPropio: { min: 60, max: 100 }, energy: 0.78, intensity: 0.80, progression: 'minor', bassBank: 'upright-bass' }, // Nuages, tierno
      { name: 'csardas', swing: 0 /* 11-30, juez de caras: la csárdás va en 2/4 recto, sin la pompe ni su swing (sonaba al 55 %) */, bancos: { pad: 'accordion-real', strings: 'clarinet', brass: 'trumpet-stac', guitar_rhythm: 'guitar-acoustic-steel' }, intencion: 'festiva', subgenre: 'manouche', lead: 'violin', leadsAfines: ['clarinet'],        scale: 'hungarian',     bpm: [0.66, 0.98], energy: 1.20, intensity: 1.18, progression: 'gypsyMinor', bassBank: 'upright-bass' }, // floritura dramática del este (menor con dominante)
      { name: 'musette', intencion: 'festiva', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion',        bancos: { pad: 'accordion', strings: 'violin', brass: 'clarinet', guitar_rhythm: 'banjo' }, subgenre: 'manouche', lead: 'accordion', leadsAfines: ['clarinet'],    scale: 'minor',         bpm: [0.40, 0.66], energy: 1.00, intensity: 0.98, progression: 'modal', bassBank: 'upright-bass' }, // bal-musette de París
    ],
    // ghost.dissonance (0-1): cuánto se "rompe" lo armónico — notas cromáticas que
    // rozan, ecos a la octava desafinada (+13) y voces fantasma a 2ª menor/tritono
    // en el colchón (gusto ambient IDM británico SIN llegar al total; abismo el más roto,
    // amanecer casi limpio). Lo consumen los bloques fantasmal y pad de
    // refresh-managed-clip-midi.
    ingravidez: [
      { name: 'nocturno', intencion: 'intima', emocion: 'misterio', caracterAnadido: 'intencion,emocion', vozEnSusApoyos: true /* 12-26, juez de caras: su carta, voz escasa, de media a dos notas por compás; cantaba cuatro */, bpm: [0.10, 0.45], energy: 0.85, intensity: 0.85, progression: 'bordon', esVamp: true, casaQuieta: true /* 12-26, juez de caras: su carta, centro tonal fijo; nadie leía su `drone` y sonaba la bolsa de ingravidez (I-IV, I-iii-IV) */,
        ghost: { presenceLo: 0.15, presenceHi: 0.45, drift: 0.30, dissonance: 0.22 } },
      { name: 'amanecer', emocion: 'esperanza', caracterAnadido: 'emocion', intencion: 'epica', scale: 'lydian' /* 11-30, juez de caras: su carta, mayor o lidio que se abre; salía mixolidio */, bpm: [0.50, 1.00], energy: 1.05, intensity: 1.00, progression: 'ethereal',
        ghost: { presenceLo: 0.35, presenceHi: 0.75, drift: 0.25, dissonance: 0.10 } },
      { name: 'abismo', intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion',   bpm: [0.00, 0.25], energy: 0.70, intensity: 0.75, progression: 'bordon', esVamp: true, casaQuieta: true /* 12-26, juez de caras: su carta, centro tonal fijo; nadie leía su `drone` y sonaba la bolsa de ingravidez (I-IV, I-iii-IV) */,
        ghost: { presenceLo: 0.10, presenceHi: 0.35, drift: 0.55, dissonance: 0.45 } },
      // DUB (ambient/dub techno): pocas notas-disparo que viven en el ECO — cadena
      // de 2-3 repeticiones escritas en corchea con puntillo (+3 steps, el delay
      // "dotted" clásico del dub), cada una más floja. echoChance/echoChain los
      // consume el bloque fantasmal de refresh-managed-clip-midi.
      { name: 'dub', toqueDelBajo: [] /* 12-06, juez de caras: su carta, bajo de dub protagonista (2-5 ataques por compás con silencios); tocaba la nota suelta y larga del resto de ingravidez. La figura: figuraDelBajoPorCara */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion',      scale: 'dorian' /* 11-30, juez de caras: su carta, bucle modal menor i–bVII; salía frigio */, bpm: [0.20, 0.55], energy: 0.90, intensity: 0.88, progression: 'modal', esVamp: true /* 12-26, juez de caras: su carta, bucle i–bVII; lo declaraba y sonaba I-IV y vi-IV-I-V de la bolsa */,
        ghost: { presenceLo: 0.15, presenceHi: 0.40, drift: 0.20, echoChance: 0.75, echoChain: 3, echoStepGap: 3, dissonance: 0.25 } },
      // PSICONAUTA: más lisérgico pero sin hacerse techno/ruido. Pocas notas, mucha
      // deriva, ecos a tritono/octava rota y "dobles" fantasma casi subliminales.
      // Lo consume refresh-managed-clip-midi mediante orbitChance/orbitIntervals.
      { name: 'psiconauta', intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion', bpm: [0.05, 0.40], energy: 0.76, intensity: 0.82, progression: 'bordon', esVamp: true, casaQuieta: true /* 12-26, juez de caras: su carta, centro tonal fijo; nadie leía su `drone` y sonaba la bolsa de ingravidez (I-IV, I-iii-IV) */,
        ghost: { presenceLo: 0.12, presenceHi: 0.36, drift: 0.72, echoChance: 0.68, echoChain: 2, echoStepGap: 5,
          dissonance: 0.58, orbitChance: 0.42, orbitIntervals: [6, 11, 13], melt: 0.65 } },
    ],
    // JAZZ — subestilos (swing/bebop/balada/cool/modal) + bossa y blues-shuffle (cubren los
    // géneros bossanova/blues que comparten esta familia). El `subgenre` lo leerá jazz-idiom (swing
    // feel, comping). `lead` rota sax/trompeta/piano (el solista). bpm = fracción sobre el género.
    // PALETA POR CARA (2026-10-21, mismo censo: 7 caras, 3 timbres; el solista ya rotaba). Cambia el
    // combo: swing = clarinete y trombón; bebop = saxo tenor; balada = tenor y nylon; cool = trompeta
    // y trombón; modal = trompeta y tenor; bossa = nylon y trombón; blues-shuffle = Hammond y guitarra.
    // Knob: CARAS_CON_PALETA = false.
    jazzFamily: [
      { name: 'swing', emocion: 'alegria', caracterAnadido: 'emocion', bancos: { guitar_lead: 'clarinet', brass: 'trombone', keys: 'piano-acoustic', guitar_rhythm: 'guitar-electric-jazz' }, intencion: 'festiva',         subgenre: 'swing',  lead: 'sax', leadsAfines: ['piano-acoustic'],     bpm: [0.45, 0.70], energy: 1.00, intensity: 1.00, progression: 'jazz251', metales: [[4, 12], [0, 6, 12]],
        // Tresillo propio (11-17, su carta: ride «spang-a-lang» con swing ≥0,6): el swing de jazz del motor se quedaba en 56-59 %.
        tresillo: 0.75 },
      { name: 'bebop', emocion: 'asombro', caracterAnadido: 'emocion', bancos: { guitar_lead: 'sax', brass: 'sax-tenor', keys: 'piano-acoustic', guitar_rhythm: 'guitar-electric-jazz' }, intencion: 'festiva',         subgenre: 'bebop',  lead: 'trumpet', leadsAfines: ['sax'], bpm: [0.10, 0.60], tempoPropio: { min: 192, max: 208 } /* 11-13, juez de caras: su carta (sonaba a 221) */, energy: 1.18, intensity: 1.14, progression: 'jazz251', metales: [[0, 3, 6, 10], [4, 8, 12, 14]] },
      { name: 'balada',        intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'sax-tenor', brass: 'trumpet', keys: 'piano-acoustic', guitar_rhythm: 'guitar-classical' }, subgenre: 'ballad', lead: 'piano-acoustic', leadsAfines: ['sax'], bpm: [0.10, 0.60], tempoPropio: { min: 60, max: 80 }, energy: 0.78, intensity: 0.80, progression: 'minor', metales: [[0], [8]],
        // Escobillas (11-17, su carta: caja barrida y charles en 2 y 4, sin bombo): el sorteo le daba el bebop o el patrón base.
        drumVariant: 'escobillas' },
      { name: 'cool',          intencion: 'intima', emocion: 'serenidad', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'trumpet', brass: 'trombone', keys: 'piano-acoustic', guitar_rhythm: 'guitar-electric-jazz' }, subgenre: 'cool',   lead: 'sax', leadsAfines: ['piano-acoustic'],     bpm: [0.34, 0.56], energy: 0.90, intensity: 0.90, progression: 'modal', metales: [[4], [10, 14]] },
      { name: 'modal',         intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'trumpet', brass: 'sax-tenor', keys: 'piano-acoustic', guitar_rhythm: 'guitar-electric-jazz' }, subgenre: 'modal',  lead: 'sax', leadsAfines: ['piano-acoustic'],     bpm: [0.45, 0.72], energy: 1.04, intensity: 1.02, progression: 'modal', metales: [[0, 8], [4, 12]], vamp: { escala: 'dorian', puente: 5 } },   // So What / Impressions: vamp de i m7 en dórico, el puente en el IV7 dórico (band-composer, JAZZ_MODAL_DE_VERDAD)
      { name: 'bossa', swing: 0.05 /* 11-13, juez: la bossa va de corcheas rectas */,         intencion: 'intima', emocion: 'aire', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'sax-tenor', brass: 'trombone', keys: 'piano-acoustic', guitar_rhythm: 'guitar-classical' }, subgenre: 'bossa',  lead: 'piano-acoustic', leadsAfines: ['sax'], bpm: [0.30, 0.54], energy: 0.86, intensity: 0.86, progression: 'soulfulHouse', metales: [[0, 10], [6, 14]],
        // Su batería (11-17, su carta: bombo 1, y-de-2, 3, y-de-4 y el cross-stick en la clave de bossa de dos compases):
        // tocaba la del sorteo de jazz, bebop o ride de swing.
        drumVariant: 'bossaEnClave' },
      { name: 'blues-shuffle', drumVariant: 'shuffle-de-blues', tresillo: 1 /* 11-16, juez de caras: shuffle en tresillo y backbeat */, formaArmonica: 'blues', intencion: 'visceral', emocion: 'lamento', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'guitar-electric-clean', brass: 'sax-tenor', keys: 'organ', guitar_rhythm: 'guitar-electric-jazz' }, subgenre: 'blues',  lead: 'sax', leadsAfines: ['piano-acoustic'],     bpm: [0.40, 0.66], energy: 1.00, intensity: 0.98, progression: 'rockBlues', metales: [[4, 12], [0, 4, 12]] },
    ],
    // FUNK — subestilos del groove (classic funk de los 60 / P-funk / jazz-funk / disco) + soul (cubre el
    // género soul, hermano del funk). `subgenre` para el carácter del groove; `lead` clav/rhodes/
    // órgano/guitarra/vientos. Todos en torno a "the One" (el acento fuerte en el 1).
    // FUSIÓN ⚡ — caras por REFERENCIA (2026-08-25, encargo: que componga como los referentes del big beat,
    // el art-pop islandés, el synthpop frío sueco, los breaks de cine y el rave melódico). El método de la casa: la referencia genera
    // una HIPÓTESIS COMPOSITIVA, no una imitación — de cada grupo se toma el rasgo que lo
    // define y se convierte en parámetros que el motor ya sabe leer (lead + tempo +
    // energía + progresión + intención). El timbre de cada cara manda vía recipe.lead
    // (fusion está en GENEROS_LEAD_POR_SUBGENERO).
    // CAÑA EN LA FRANJA MEDIA (2026-08-28, el usuario: "dales un poco más de caña a las
    // medias"). Las diez caras que estaban entre 0,96 y 1,10 suben +0,06 de energía y
    // +0,05 de intensidad. Cuatro de ellas (rave, art, flamenca, celta) cruzan el umbral
    // de 1,14 y pasan a contar como duras en el sorteo ponderado: era el efecto buscado
    // —fusión pega más de base— y no un descuido. Las cinco calmas (trip-hop, andina,
    // electro-clásica, campanasprog, dub-cinemático) NO se tocan: son el contraste, y sin un
    // polo bajo el género pierde el relieve que hace que las duras peguen.
    // FUSIÓN REESCRITA (2026-09-02, "me chirría… hazla explosiva, me gustan las bases de
    // industrial, synthwave, hardtechno, dark"). Antes: 28 caras de la trompeta al oud y la
    // flauta de pan, y ninguna base propia — todas sobre el four-on-the-floor funk. Ahora
    // cada cara declara su BASE (`base`: el género duro cuyo motor de batería/rumble/
    // textura toma prestado — lo leen kick-rumble, industrial-rumble-bed, industrial-
    // texture y el sorteo de variante de batería vía `drumVariant`) y UNA voz de color.
    // Las étnicas y las calmas salen: un oud sobre una 909 no es fusión, es una colisión.
    // Knob de variante: FUSION_CARA_MANDA_BATERIA=false devuelve el sorteo de esqueleto.
    // `nivelDb` (2026-10-04, "en fusión el sonido se baja o se sube de golpe"): sus caras sonaban de −7,4 a −14 dBFS RMS
    // (render de 30 s, semilla 7, desde el s45): 6,6 dB de salto entre una canción y la siguiente. Corrección del 100 % hacia
    // la mediana (−9,2) —el máster se come la mitad: medido ebm −1,3 pedido → −0,6 a la salida—, las de art-pop algo por
    // debajo a propósito (medio tiempo, íntimas). Lo aplica update-bus-pregains.js.
      // `scale` POR CARA (2026-10-11, revisión de electrónicos tras el «todo suena tristón» de house): la escala salía de
      // un pool que no miraba la progresión (ESCALA_SEGUN_PROGRESION es opt-in) — progresiones mayores en dórico o menor,
      // y en fusión caras oscuras que podían caer en mixolidio. Las caras que lo necesitaban llevan su modo fijado.
    fusionFamily: [
    // `banda` POR CARA (2026-10-13, «parecen haberse homogeneizado todas las caras… es lo de las capas»): las siete
    // pistas melódicas sonaban en siete de cada ocho canciones, y una flauta o una trompeta reales en todas. Cada cara
    // lleva ahora las capas de su referente y las demás callan toda la canción (section-layer-plan.js,
    // conLaBandaDeLaCara): de dos (crossover, hard techno) a cinco (outrun, big beat de cine, la banda de electro-funk).
    // Los metales reales quedan donde el referente los tiene. Knob: BANDA_DE_LA_CARA=false.
    // ARMONÍA E INTENCIÓN POR CARA (2026-09-03, oído: "desordenado y sin una intención
    // clara, las composiciones no son bonitas armónicamente, falta contundencia y
    // dramaturgia"). Doce de quince caras llevaban el MISMO 'minor' (i-iv-VII-III) y
    // siete no declaraban intención: heredaban "festiva", la del electro-funk, aunque
    // fueran EBM o industrial. Cada cara lleva ahora la progresión de su referente
    // (industrial i-bVII-i-v, EBM y digital hardcore i-bII, hard techno bII-bVII, dark
    // machine darkPsy, synthpop i-VI-III-VII, rave epicTrance, cine heroic, funk
    // funkHouse, big beat rockBlues, crossover tension) y una intención (visceral, hipnótica,
    // épica, íntima, festiva) que el director artístico convierte en rubato, densidad y
    // aspereza. Claves validadas en HarmonyEngine + <select #harmonyProgression>.
    // NUEVE CARAS, NO DIECIOCHO (2026-10-15, «hay tantas cosas que no llegan a sonar bien»): fuera las
    // que repetían batería con otra cara (big-beat = crossover-rage en bigBeatBreak, digital-hardcore =
    // hard-techno, dark-machine = dark-synthpop, outrun-fusion = french-electro, rave-melodico =
    // balada-que-crece) o ya son un género del muestrario (industrial-rock y ebm → industrial, hard-techno →
    // techno, indus-jungle → jungle, outrun → synthwave, rave → trance). Fusión es lo que NO está en
    // otro sitio: cada cara que queda tiene su batería, su solista y su referente propios.
      // Big beat psicodélico — la línea ácida sobre el funk-break.
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 134 BPM y su carta pide 105-130: big beat, 105-130. La franja bpm se lee dentro de ese rango.
      { name: 'breaks-psicodelicos', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['lead'] /* 12-27, juez (dos canciones): la línea ácida no estrenaba nada en los últimos 28 compases */, scale: 'minor',        subgenre: 'psicobeat', base: 'breakbeat', drumVariant: 'funkBreak', emocion: 'furia', intencion: 'hipnotica', lead: 'fm-metal' /* 12-28, el usuario: «que cada cara tenga su identidad»: la línea ácida sobre un break a 125 era también big-beat; aquí canta un metal de FM, más lento */, bancos: { arp: 'pluck' }, hermanos: { arp: [] /* sin esto rota a electro-arp, el que chirría */ } /* 12-28, el usuario: «chirría, el silbido agudo; brilla demasiado y no está nítido»: el sorteo le daba electro-arp, tan fuerte como la canción entera en 1,5-4 kHz */, bassBank: 'sub', tempoPropio: { min: 105, max: 130 }, bpm: [0.0, 0.45] /* 12-28: 120-128 pisaba a big-beat (125-135); la parte lenta de su carta, 105-116, es la hipnótica */, energy: 1.16, intensity: 1.10, progression: 'technoDark', banda: ['lead', 'arp', 'chords', 'pad'] },
      // Synthpop frío: arps menores a medio tiempo sobre base dark, frialdad que baila.
      { name: 'dark-synthpop', scale: 'minor' /* 11-20, el usuario: «fusión, cada cara a su cara» — la escala de su carta, que el alma ya no pisa */, tempoPropio: { min: 92, max: 104 } /* 11-18, juez de caras: su carta pide 100-120; 11-27, el usuario: «le falta reventar» → 112-120; 12-21, el usuario: «no son ni cañeras ni baladas, ni chicha ni limonada» → polo tranquilo: lenta y fría */, breakDesnudo: true,   subgenre: 'darkpop', base: 'dark', drumVariant: 'medioTiempoNegro', emocion: 'asombro', intencion: 'intima', lead: 'pluck', bancos: { arp: 'acid', strings: 'fm-epiano' /* la campana de la base (`bell`) son dos ondas a 19 cents, casi tan fuerte como el solista: baten. fm-bell tampoco: sus parciales (2,76 y 5,4) no son armónicos */ }, hermanos: { arp: [], strings: [] }, bassBank: 'bajo-sh101' /* 12-28, el usuario: «me ha parecido que desafina»: el reese son tres sierras a 30 cents, y en notas largas y lentas eso se oye desafinado, no gordo */, bpm: [0.35, 0.60], energy: 0.96, intensity: 0.94, progression: 'uplifting', banda: ['lead', 'arp', 'pad', 'synth_stab'] },
      // ARP POR CARA (2026-09-17): la 303 sonaba en 7 de 10 canciones — también en hard techno, EBM y
      // French electro, que no la usan. Solo donde el referente es claro; breaks-psicodelicos y big-beat conservan el ácido.
      // Los colores de CruceDeFusion solo ocupan pistas libres, así que la cara manda.
      // CARÁCTER POR CARA (2026-09-17): siete de dieciséis caras llevaban el MISMO `distorted` y la
      // canción de hard techno sonaba al mismo sinte que la de dark techno. Se queda en las cuatro donde el
      // referente ES ese grito (big beat, industrial-rock, digital hardcore, French electro); hard-techno pasa al golpe FM metálico
      // (el hard techno puntúa, no canta), indus-jungle al hoover de rave y dark-machine al metal wavetable.
      // French electro — la distorsión FUNK comprimida, acordes que pegan.
      // FRENCH ELECTRO DE VERDAD (2026-12-21, el usuario: «fusión es muy housero… french electro no sorprende nunca»). Era mayor,
      // progresión disco, 4×4 con palmada a 112-124 e intención festiva: house con un lead distorsionado. Ahora el electro francés
      // de sus referencias: menor, bajo gruñón que bombea, 120-128, visceral, el kit que se acelera en lo alto y una sorpresa en
      // cada canción (sorprendeSiempre: parada o vacío, nunca «sin gesto»).
      { name: 'french-electro', ultimaVuelta: { keys: ['rebote', 'hemiolia'], lead: ['espejo', 'desplazada'] } /* 12-25, juez: los acordes del final eran los del primer pico, 36 compases; en la canción 2, el solista */, melody: { salto: 0.5, arp: -0.12 }, umbralDeTenida: 8 /* 12-07, juez de caras: SALTARINA; en el verso el generador escribía un 59 % de saltos de cuarta o más, y el ancla al acorde de las notas de una negra añadía terceras (como en breakbeat:nuskool) */, scale: 'minor', tempoPropio: { min: 120, max: 128 }, nivelDb: -1.6,  bancos: { arp: 'fm-brass-80s' }, banda: ['lead', 'chords', 'synth_stab', 'keys'], subgenre: 'electrofrances', base: 'synthwave', drumVariant: 'rectoOutrun', drumVariantAlta: 'kickIncansable', sorprendeSiempre: true, emocion: 'furia', intencion: 'visceral', lead: 'wt-lead' /* 12-28: el `distorted` lo llevaban también digital-hardcore e industrial-rock; aquí, la sierra digital */, bassBank: 'wt-growl', bpm: [0.30, 0.80], energy: 1.26, intensity: 1.22, progression: 'minor' },
      // CROSSOVER ELECTRÓNICO (2026-12-28, el usuario: «no pega mucho dentro de fusión, tiene que ser más electrónica para que encaje, y
      // aparte es un poco sosa»). Era una banda de tres: guitarra, bajo eléctrico y batería de funk-rock. Se queda lo que es suyo
      // —el riff sincopado a 86-106 ES la melodía, uno por canción (riffs-de-crossover.js)— y lo toca un bajo que gruñe y habla con
      // el filtro; la máquina contesta, dobla y se atasca (maquina-de-la-rabia.js). Es el medio tiempo pesado que faltaba:
      // french-electro va a 120-128 y electro-rage a 160-172, esta última todavía con guitarras.
      { name: 'crossover-rage', intencion: 'visceral', emocion: 'agresividad', subgenre: 'rabia', base: 'breakbeat', drumVariant: ['rabiaQuePisa', 'rabiaQueArrastra', 'rabiaQueTropieza'], drumVariantAlta: 'rabiaQueAplasta', grooveUnico: true,
        riffDeBajo: 'rabia', maquinaDeLaRabia: true, esVamp: true, sinCruce: true, colchonSiempre: true, sorprendeSiempre: true, nivelDb: 0, bateriaDb: 2 /* medido: la caja de máquina quedaba 5-7 dB bajo la música */, scale: 'minor', progression: 'industrialHard', progresiones: ['industrialHard', 'technoDark', 'bordon'],
        tempoPropio: { min: 86, max: 106 }, bpm: [0.20, 0.80], energy: 1.26, intensity: 1.20, lead: 'distorted', leadsAfines: ['wt-metal'], bassBank: 'reese' /* no wt-growl: apenas tiene nada sobre 450 Hz y el filtro abría sin que se oyera (0,6 octavas; el reese, 1,7-2) */, bancos: { synth_stab: 'hard-electro-stab', pad: 'wt-pad-oscuro' }, hermanos: { synth_stab: [], pad: [] },
        banda: ['lead', 'pad', 'synth_stab'],
        planDeCapas: { intro: { off: ['lead', 'synth_stab'], spotlight: 'pad' }, groove: { off: ['synth_stab', 'pad'], spotlight: 'lead' }, build: { off: ['synth_stab'], spotlight: 'lead' }, peak: { off: ['pad'], spotlight: 'lead' }, final: { off: ['pad'], spotlight: 'lead' }, break: { off: ['lead', 'synth_stab'], spotlight: 'pad' }, outro: { off: ['lead', 'synth_stab'], spotlight: 'pad' } } },
      // La cara fundacional (acid jazz y french touch): clavinet sobre four-on-the-floor. La
      // única sin base dura: es la banda; sigue existiendo como respiro entre bombas.
      // BIG BEAT (2026-12-21, el usuario: «me mola fatboy»). Era electro-funk —clavinet, funky drummer, mixolidio, festiva—, la
      // lectura del 08-25 que el usuario nunca pidió. Ahora el big beat de sus referencias (Fatboy Slim, Prodigy, Chemical): break
      // gordo a 125-135, 303 ácido de solista, órgano a golpes y stab de rave, vamp menor, y una sorpresa en cada canción.
      { name: 'big-beat', ultimaVuelta: { lead: ['espejo', 'desplazada'], synth_stab: ['rebote', 'desplazada'] } /* 12-26, juez en dos canciones: el final de 24-32 compases repetía el ácido del pico sin estrenar nada */, scale: 'dorian', nivelDb: 1.4, subgenre: 'bigbeat', base: 'breakbeat', drumVariant: 'bigBeatBreak', drumVariantAlta: 'rotoDoble', sorprendeSiempre: true, emocion: 'furia', intencion: 'visceral', lead: 'acid', bassBank: 'reese', tempoPropio: { min: 125, max: 135 }, bpm: [0.20, 0.80], energy: 1.26, intensity: 1.20, progression: 'modal', banda: ['lead', 'keys', 'chords', 'synth_stab'] },
      // Breaks de ACCIÓN (big beat de cine) — ostinato épico con metales reales.
      // CINE A 170 (2026-12-21, el usuario: «cine breaks suena flojo, mucha trompetilla y poca música frenética»). Era trompeta
      // de solista + sección de metales en mayor heroica a tempo de breakbeat. Ahora drum and bass de tráiler: amen a 170-176,
      // reese, supersaw de solista y arpegio que corre; la trompeta queda como fanfarria del pico (planDeCapas).
      // 12-28 (el usuario: «no me gusta cómo queda»): todo sonaba de principio a fin. Ahora lo escribe maquina-de-la-persecucion.js: un
      // tema por canción que la forma va descubriendo. `sinCruce`: el alma invitada entraba por el metal y lo ponía desde el compás 4.
      { name: 'cine-breaks', maquinaDeLaPersecucion: true, sinCruce: true, colchonSiempre: true, scale: 'minor', subgenre: 'cine', base: 'drumandbass', drumVariant: 'amenClasico', drumVariantAlta: 'rotoDoble', tempoPropio: { min: 170, max: 176 }, emocion: 'furia', lead: 'supersaw', bancos: { arp: 'pluck', brass: 'trombone' }, hermanos: { arp: [], brass: [] } /* sin esto el arpegio rota a electro-arp, el que chirría */, bassBank: 'reese', intencion: 'epica', bpm: [0.20, 0.80], energy: 1.30, intensity: 1.24, progression: 'epicTrance', banda: ['lead', 'brass', 'arp', 'synth_stab', 'pad'],
        planDeCapas: { intro: { off: ['brass', 'lead', 'synth_stab'], spotlight: 'arp' }, groove: { off: ['brass', 'synth_stab'], spotlight: 'arp' }, build: { off: ['brass', 'lead'], spotlight: 'arp' }, break: { off: ['lead', 'arp', 'synth_stab'], spotlight: 'brass' }, peak: { off: [], spotlight: 'lead' }, final: { off: [], spotlight: 'lead' }, outro: { off: ['brass', 'lead', 'synth_stab'], spotlight: 'arp' } } },
      // VUELVEN TRES (2026-10-29, el usuario: «teníamos una cara con jungle que generaba canciones muy chulas,
      // la borramos» y «me gusta la caña del crossover y del thrash, ¿podemos tener en cuenta lo metalero y punk?», parafraseado).
      // Se fueron el 10-15 (e915d781) por «ya existen como género» o «comparten batería»; ninguna de sus
      // gemelas volvió, y sus filas en kits, bajo, metales y máster se dejaron vivas a propósito.
      // Industrial jungle: breaks rotos + chapa + reese — la cara más rota del abanico.
      { name: 'indus-jungle', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['lead'] /* 12-25, juez: el hoover del final era el del primer pico */, scale: 'minor', nivelDb: 4, bateriaDb: -5, /* 10-29: −1,8 y sin bateriaDb → solista, colchón y stab sonaban a −40 dB con la mezcla a −14: medios −22,5 (refs −6,3) */    subgenre: 'indusjungle', base: 'industrial', drumVariant: 'pisadaIndustrial', callaEnElPico: 'pad', emocion: 'agresividad', intencion: 'visceral', lead: 'hoover', bassBank: 'reese',
        // A TEMPO DE JUNGLE (10-29, el usuario: «dales»): vivía en el techo de fusión, 136-142, que es breakbeat. El
        // jungle real va a 160-175 (jungle del muestrario 160-172; dub asiático, digital hardcore, darkcore alemán). El sub sigue a medio tiempo.
        tempoPropio: { min: 160, max: 176 }, bpm: [0.20, 0.80], energy: 1.28, intensity: 1.22, progression: 'dark', banda: ['lead', 'pad', 'synth_stab'], /* 10-29 noche: vuelve el sonido de la mañana — el usuario: «ayer me gustaba más como sonaba el industrial stab, hoy se escucha más sucio y peor». La tanda de la tarde (amen, música +7, dosisSub 0,04, chapa de compañera) arreglaba la ficha (medios −22 → −13,6) pero subía 7 dB los agudos y empujaba la música contra el limitador. Lo indus de lo alto (drumVariantAlta, reroll) se queda. */
        // EL COLCHÓN DE JUNGLE (10-29, «revísala para que suene sin fallos»). La banda da el groove al solista y a su
        // compañera —aquí el colchón, la chapa—, pero la política del colchón trata a fusión como trance y en trance
        // el pad calla en el verso: escribía sus notas y la mezcla lo dejaba a fader 0. Groove = hoover y reese solos
        // (censo: 30 de 32 compases desnudos; ficha: agujero de 25 dB en 500 Hz-2 kHz). El jungle está exento de esa
        // política porque su colchón ES el género; la cara hereda la exención, como cuerda-volcanica.
        colchonSiempre: true },
      // ELECTRO-RAGE (10-30, «la 3 como cara»): el crossover de drum and bass con guitarras y el electro-rock británico — riff crossover a 140-150 (11-01, «suena muy acelerado»: a 173 el riff, escrito para 86-106, iba casi al doble) sobre el 2-step de dnb, bajo reese, el riff a medio tiempo y la máquina contesta en los huecos de la guitarra y marca el estribillo (11-01: doblando cada semicorchea era «super acelerado»; sin ella en el verso, «no lleva nada electro»).
      { name: 'electro-rage', intencion: 'visceral', emocion: 'agresividad', riffDeBajo: 'crossover', guitarraDelRiff: true, maquinaQueContesta: true, riffAMedioTiempo: true, ampFamily: 'metal', sinCruce: true, subgenre: 'electrorage', base: 'drumandbass', drumVariant: 'dosPasosConRiff', drumVariantAlta: 'dosPasosConRiffAlto', grooveUnico: true, dosisSub: 0.3, nivelDb: 0, bateriaDb: -2, scale: 'minor', lead: 'guitar-electric', bassBank: 'reese', bancos: { synth_stab: 'hard-electro-stab', pad: 'wt-pad-oscuro' }, hermanos: { synth_stab: [] } /* 11-12: como crossover-rage */, tempoPropio: { min: 160, max: 172 } /* 11-27, el usuario: «demasiado tranquila, más ritmo caña»: su 2-step es el del drum and bass y a 140-150 sonaba a medio tiempo; el riff sigue a medio tiempo encima */, bpm: [0.20, 0.80], energy: 1.28, intensity: 1.22, progression: 'tension', banda: ['lead', 'synth_stab', 'pad'] },
      // TRIBAL ELECTRÓNICO (2026-12-27, el usuario: «desentona bastante, aparte de que es muy sosa… lo otro es electrónico y esto es
      // muy de guitarreo»). Era una banda de metal a medio tiempo. Ahora mandan los tambores (tambores-de-la-tribu.js), el riff
      // frigio lo lleva solo un bajo sintético y la máquina contesta en sus huecos (maquina-de-la-tribu.js). Bombo roto
      // en el verso y a negras en el estribillo.
      { name: 'raiz-tribal', intencion: 'visceral', emocion: 'agresividad', subgenre: 'raiztribal', base: 'industrial', drumVariant: ['tribuQueAnda', 'tribuQueCojea', 'tribuQueEmpuja'], drumVariantAlta: 'tribuQueCorre', grooveUnico: true,
        riffDeBajo: 'tribal', maquinaDeLaTribu: true, esVamp: true /* sin esto tocaba la bolsa del género (i-iv, bVI-bVII) y no su pedal frigio */, sinCruce: true, colchonSiempre: true, nivelDb: 0, bateriaDb: 2, scale: 'phrygian', progression: 'industrialHard', progresiones: ['industrialHard', 'technoDark', 'bordon'],
        tempoPropio: { min: 126, max: 136 }, bpm: [0.20, 0.80], energy: 1.26, intensity: 1.22, lead: 'wt-growl' /* 12-28: el hoover es de indus-jungle; aquí la voz de la tribu gruñe (tabla vocal que se abre y se cierra a negras) */, bassBank: 'reese', bancos: { synth_stab: 'fm-golpe-oscuro' /* 12-28: el industrial-stab lo llevan industrial-rock y riff-saturado */, pad: 'wt-pad-oscuro' }, hermanos: { synth_stab: [], pad: [] },
        banda: ['lead', 'pad', 'synth_stab'],
        planDeCapas: { intro: { off: ['lead', 'synth_stab'], spotlight: 'pad' }, groove: { off: ['synth_stab'], spotlight: 'lead' }, build: { off: [], spotlight: 'lead' }, peak: { off: [], spotlight: 'lead' }, break: { off: ['lead', 'synth_stab'], spotlight: 'pad' }, outro: { off: ['lead', 'synth_stab'], spotlight: 'pad' } } },
      // Digital hardcore — el punk hecho máquina, distorsión total al techo de BPM: el grito.
      { name: 'digital-hardcore', tempoPropio: { min: 150, max: 175 } /* 11-13, juez de caras: su carta */, melody: { salto: 0.5, arp: -0.12, repite: 0.12 }, umbralDeTenida: 8 /* 12-28, juez: SALTARINA y MELODIA-PLANA; saltaba o repetía nota (46 %) y apenas andaba por grados; mismo arreglo que french-electro */, scale: 'minor', nivelDb: -1.1, subgenre: 'digitalduro',    base: 'hardtechno', drumVariant: 'kickIncansable', emocion: 'agresividad', intencion: 'visceral', lead: 'distorted', bassBank: 'infernalbass' /* 12-28: nueve caras de fusión llevaban el mismo reese; esta toma el bajo de su base, el hard techno */, bpm: [0.92, 1.00], energy: 1.35, intensity: 1.30, progression: 'industrialHard', banda: ['lead', 'chords', 'synth_stab'] },
      // Industrial-rock — marcha mecánica, reese, clang y máquina. (Antes de
      // borrarse llevaba `banda` metida por error DENTRO de `bancos`: sonaba con todas las pistas.)
      { name: 'industrial-rock', scale: 'minor', nivelDb: -1.4, bancos: { synth_stab: 'industrial-stab' }, hermanos: { synth_stab: ['hard-electro-stab'] } /* 12-28: rotaba también al golpe oscuro, que ahora es de raiz-tribal */ /* 12-18, carta de timbre: estaba en `arp`, que esta cara no toca (su banda es lead, stab y pad); el stab sonaba wt-stab-digital */, banda: ['lead', 'synth_stab', 'pad'], subgenre: 'indusrock',     base: 'industrial', drumVariant: 'marchaIndustrial', emocion: 'agresividad', intencion: 'visceral', lead: 'distorted', bassBank: 'wt-growl' /* 12-28: mismo tempo, bajo y golpe que raiz-tribal; aquí el bajo gruñe. El de FM, probado antes, era casi todo sub (1-3 kHz a −40) y el usuario pidió otro */, bpm: [0.55, 0.85], energy: 1.28, intensity: 1.24, progression: 'industrial' },
      // EL ART-POP ISLANDÉS VUELVE (2026-09-25, el usuario echaba de menos la cuerda en bloques sobre beat volcánico). Su cara se borró el
      // 09-02 con las calmas, y ni entonces podía sonar a ella: vivía a 121-130 BPM, dentro del
      // rango del género, y sus canciones son medios tiempos. Vuelve como DOS caras con
      // `tempoPropio` (su franja `bpm` se lee dentro de ese rango, no del de fusión) y `sinCruce`
      // (ya son una canción: un alma encima les cambiaría escala, progresión e invitado).
      // La voz es la de formantes (`voz-ah`): no es la cantante, pero canta en vez de tocar un sinte.
      // Riff pesado: el riff de bajo saturado ES la canción — fijo de principio a fin
      // (`riffDeBajo: 'pesado'`, riff-de-bajo-de-cancion.js), batería lenta y enorme, armonía
      // casi inmóvil (vamp modal) y un stab de metal sucio. Base industrial por el rumble.
      {
        // batería −8 / total +7 (2026-10-25): el bombo le sacaba 11,8 dB a la música (refs de fusión +1,2) → 6,5, música +4,3 dB y −15,6 → −13,9 LUFS. La base industrial reparte los buses a favor del bombo, el medidor de fusión no sube (tope 1,08) y el pico va contra el techo: solo cabe más música bajando el bombo y subiendo el total
        name: 'riff-saturado', solistaQueCanta: true, nivelDb: 7, bateriaDb: -8, intencion: 'visceral', subgenre: 'riffsaturado', base: 'industrial', drumVariant: 'marchaPesada', grooveUnico: true, riffDeBajo: 'pesado',
        sinCruce: true, tempoPropio: { min: 84, max: 100 }, bancos: { synth_stab: 'industrial-stab' },
        emocion: 'agresividad', lead: 'voz-ah', bassBank: 'reese', scale: 'phrygian', /* 11-12: el riff pesado machaca la b2 (y su roce es el carácter); en menor natural la voz y los acordes cantaban la 2 natural contra ella: bajo 30 % fuera de escala */
        bpm: [0.30, 0.70], energy: 1.18, intensity: 1.16, progression: 'modal',
        // Tres cosas enormes y aire: riff, batería y voz. El stab sucio puntúa; el resto entra en
        // lo alto. Ni arpegio ni teclas en toda la canción: no hay nada de eso en el riff pesado.
        planDeCapas: {
          intro:  { off: ['lead', 'arp', 'keys', 'chords', 'pad', 'brass'], spotlight: 'synth_stab' },
          groove: { off: ['arp', 'keys', 'chords', 'pad', 'brass'], spotlight: 'lead' },
          build:  { off: ['arp', 'keys', 'chords', 'lead'], spotlight: 'synth_stab' },
          peak:   { off: ['arp', 'keys'], spotlight: 'lead' },
          break:  { off: ['lead', 'arp', 'keys', 'chords', 'synth_stab', 'brass'], spotlight: 'pad' },
          outro:  { off: ['lead', 'arp', 'keys', 'chords', 'brass'], spotlight: 'synth_stab' },
        },
      },
      // Cuerda sobre beat volcánico (y la balada que crece en su tramo quieto): la CUERDA en bloques largos —el octeto de
      // cuerda de estudio, no un violín solista— sobre el beat volcánico (casi nada: bombo, una caja en el
      // 3 y chasquidos) y el sub de base dark. Subgénero `art`, el de la cara borrada: las
      // doce tablas que lo nombraban (bajo sostenido, kit crujiente, theremin, mezcla) siguen vivas.
      {
        name: 'cuerda-volcanica', solistaQueCanta: true, nivelDb: 2.5, bateriaDb: -4, /* 11-12: voz y acordes 11-16 dB bajo su objetivo frente a la batería. La corrección de mezcla de fusión ya va en su tope de +6: no se puede subir la voz desde la tabla (ver mix-target-table) */ intencion: 'epica', subgenre: 'art', base: 'dark', drumVariant: 'volcanico', grooveUnico: true, sinCruce: true,
        // 12-21, polo experimental (el usuario: «ni cañeras ni baladas»): como Jóga, la cuerda abre y cierra sola y el break se
        // queda sin batería; el beat volcánico solo vive en el cuerpo.
        abrenSolas: ['pad', 'chords'], cierranSolas: ['pad', 'chords'], breakDesnudo: true,
        tempoPropio: { min: 72, max: 92 },
        // Toda la armonía es la sección de cuerda: colchón, acordes, sus golpes cortos (el stab) y
        // la respuesta a la voz (brass). Un solo timbre para las cuatro, como un octeto.
        bancos: { pad: 'strings-ensemble', chords: 'strings-ensemble', synth_stab: 'strings-ensemble' }, seccionDeUnTimbre: true, colchonSiempre: true,
        emocion: 'asombro', lead: 'voz-ah', bassBank: 'sub', scale: 'major',
        bpm: [0.30, 0.60], energy: 1.02, intensity: 1.04, progression: 'ethereal',
        // La cuerda sola abre; la voz entra sobre colchón y acordes; los golpes de cuerda crecen en
        // el build y todo suena en el clímax. Nada de arpegio ni teclas: no son de este mundo.
        planDeCapas: {
          intro:  { off: ['lead', 'arp', 'keys', 'synth_stab', 'brass'], spotlight: 'pad' },
          groove: { off: ['arp', 'keys', 'synth_stab', 'brass'], spotlight: 'lead' },
          build:  { off: ['arp', 'keys'], spotlight: 'synth_stab' },
          peak:   { off: ['arp', 'keys'], spotlight: 'lead' },
          break:  { off: ['lead', 'arp', 'keys', 'synth_stab'], spotlight: 'pad' },
          outro:  { off: ['lead', 'arp', 'keys', 'synth_stab', 'brass'], spotlight: 'pad' },
        },
      },
      // La balada que CRECE — cuerda y voz casi solas con un pulso que apenas se oye
      // (`hyperQuieto`) y, al llegar a lo alto, el 4×4 de club (`drumVariantAlta: 'raveRecto'`) con
      // el arpegio y el stab encima de la misma cuerda. Subgénero `rave`: hereda el bajo a negras,
      // la sección que crece como orquesta y la mezcla de las caras de rave melódico, que es su pariente.
      // Mayor y luminosa, a unos 102 BPM (tempo propio: fusión empieza en 110).
      {
        name: 'balada-que-crece', ultimaVueltaDelBajo: ['fantasma', 'color'], ultimaVuelta: { lead: ['espejo', 'desplazada'] } /* 12-25, juez: el bajo no estrenaba nada en sus últimos 28 compases, ni el solista en la canción 2 */, solistaQueCanta: true, nivelDb: 2.1, bateriaDb: -2, /* 11-12: la batería sola 5 dB sobre la mezcla entera; voz, arpegio, cuerda y stab 4-10 dB bajo su objetivo. 11-27, el usuario: «demasiado tranquila, le falta reventar»: −5 → −2 */ intencion: 'epica', subgenre: 'rave', base: 'synthwave', drumVariant: 'hyperQuieto', drumVariantAlta: 'marchaPesada' /* 11-27: lo alto reventaba con caja grande y palmada sobre el 4×4; 12-21, el usuario: «fusión es muy housero»: revienta a medio tiempo pesado, no en cuatro al suelo */,
        sinCruce: true, tempoPropio: { min: 96, max: 110 },
        bancos: { pad: 'strings-ensemble', chords: 'strings-ensemble', arp: 'pluck', synth_stab: 'organ' }, hermanos: { pad: [] /* la cuerda es su identidad: rotaba a wt-pad-oscuro */, arp: [] /* 12-28: rotaba a electro-arp, el que chirría en breaks-psicodelicos */ }, seccionDeUnTimbre: true, colchonSiempre: true,
        abrenSolas: ['pad', 'strings'], /* 12-04, el usuario: «que la balada empiece solo con cuerda» (quien-abre.js): sin bajo ni batería en la intro */
        cierranSolas: ['pad', 'strings', 'chords'], /* 12-05: y acaba como dice su arco, «la cuerda se queda sola otra vez» */
        emocion: 'esperanza', lead: 'fm-epiano' /* 12-28: cuerda, voz-ah y sub eran también cuerda-volcanica; aquí canta el piano eléctrico y la voz queda para la otra */, bassBank: 'bajo-outrun' /* 12-28: el bajo de su base (synthwave) */, scale: 'major',
        bpm: [0.30, 0.60], energy: 1.08, intensity: 1.06, progression: 'ambient' /* 12-21: era 'disco' (I-IV-vi-V), la armonía de house */,
        // El arco entero: cuerda sola → la voz sobre la cuerda → entra la máquina (arp, stab) →
        // el clímax lo tiene todo → la cuerda se queda sola otra vez.
        planDeCapas: {
          intro:  { off: ['lead', 'arp', 'keys', 'synth_stab', 'brass', 'chords'], spotlight: 'pad' },
          groove: { off: ['arp', 'keys', 'synth_stab', 'brass', 'chords'], spotlight: 'lead' },   // 12-21: voz y cuerda, casi nada
          build:  { off: ['keys', 'brass'], spotlight: 'arp' },
          peak:   { off: ['keys'], spotlight: 'lead' },
          break:  { off: ['lead', 'arp', 'synth_stab', 'brass', 'keys'], spotlight: 'pad' },
          outro:  { off: ['lead', 'arp', 'synth_stab', 'brass', 'keys'], spotlight: 'pad' },
        },
      },
    ],
    funkFamily: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva. PALETA (2026-10-30, auditoría tanda A: rítmica limpia, Rhodes y trompeta en las 15 canciones): clavinet y saxo picado de funk · P-Funk órgano y pianet · jazz-funk vibráfono, clavinet de los Headhunters, guitarra de jazz y saxo (Roy Ayers) · soul cuerdas y saxo tenor (el órgano lo canta el solista, el Rhodes acompaña) · disco-funk cuerdas, Rhodes y metales de Filadelfia. Cada cara declara `keys`: si no, el órgano del mapa y un pad hermano órgano sonaban al unísono.
      { name: 'classic-funk', chankChucking: true, progresionesDeBanda: { verse: [[0, 0, 0, 0]], chorus: [[0, 0, 0, 0]], solo: [[0, 0, 0, 0]], bridge: [[5, 5, 5, 5]] } /* 12-05, juez de caras: su carta, vamp de UN acorde durante muchos compases; sonaban cinco raíces. El puente sube al IV y vuelve */, acordesSinSustituir: true, esVamp: true, drumVariant: 'the-one' /* 11-30, juez de caras (40 → 80 % de carta): rasgueo apagado a semicorcheas y el golpe en «the One» con la caja en 2 y 4 */, bancos: { keys: 'clavinet', brass: 'sax-stac' }, intencion: 'festiva', subgenre: 'classic',  lead: 'guitar-electric', leadsAfines: ['organ'], bpm: [0.45, 0.70], energy: 1.10, intensity: 1.08, progression: 'minor' },
      { name: 'pfunk', drumVariant: 'the-one' /* 11-21: su carta (el One y backbeat plano; el modelo aprendido le daba caja en 2 y 4 en el 29 %) */, tempoPropio: { min: 97, max: 109 } /* 11-18, juez de caras: su carta pide 95-110; con la franja del género caía fuera */, bancos: { pad: 'organ', keys: 'epiano-pianet', guitar_rhythm: 'guitar-electric' }, emocion: 'osadia', caracterAnadido: 'emocion', intencion: 'festiva',        subgenre: 'pfunk',     lead: 'rhodes', leadsAfines: ['guitar-electric'],          bpm: [0.42, 0.66], energy: 1.08, intensity: 1.06, progression: 'minor' },
      { name: 'jazz-funk', bancos: { pad: 'vibraphone', keys: 'clavinet', guitar_rhythm: 'guitar-electric-jazz', brass: 'sax' }, hermanos: { keys: [] } /* 12-18, carta: Rhodes y clavinet; heredaba el pianet de neo-soul. El Rhodes es su lead */, colchon: 'offbeat8', emocion: 'alegria', caracterAnadido: 'emocion', bassBank: 'bass-finger-kar', intencion: 'neutra',    subgenre: 'jazzfunk',  lead: 'rhodes', leadsAfines: ['organ'],          bpm: [0.48, 0.72], energy: 1.06, intensity: 1.04, progression: 'modal', scale: 'dorian' /* 11-21: su carta pide vamps modales en dórico o mixolidio; con la escala del género tocaba en blues */ },   // 11-03: colchon offbeat8: el vibráfono comping al contratiempo (3 s sin bucle no sostiene un colchón)
      { name: 'soul', drumVariant: 'backbeat-soul' /* 11-21: la batería de su carta (el modelo aprendido le daba fantasmas de funk) */, tempoPropio: { min: 84, max: 100 } /* 11-18, juez de caras: su carta pide 75-105; con la franja del género caía fuera */, bancos: { pad: 'strings-ensemble', brass: 'sax-tenor', keys: 'rhodes' }, emocion: 'amor', caracterAnadido: 'emocion', bassBank: 'bass-electric-muted', intencion: 'intima',         subgenre: 'soul',      lead: 'organ', leadsAfines: ['guitar-electric'],           bpm: [0.30, 0.55], energy: 0.92, intensity: 0.92, progression: 'pop' },
      { name: 'disco-funk', chankChucking: true /* 11-20: la rítmica a semicorcheas de su carta, ver guitarras-de-clip.js generarChucking */, drumVariant: 'cuatro-disco' /* 11-20, juez de caras: cuatro en el suelo, 0 % de compases */, bancos: { pad: 'strings-ensemble', keys: 'rhodes', brass: 'trumpet-stab-phil' }, bassBank: 'bass-finger-kar', intencion: 'festiva',   subgenre: 'disco',     lead: 'guitar-electric', leadsAfines: ['organ'], bpm: [0.60, 0.90], energy: 1.16, intensity: 1.12, progression: 'disco' },
    ],
    // BLUES/SOUL/BOSSA — géneros "invitados" que compartían jazzFamily/funkFamily → su identidad
    // (comping shuffle, violão bossa, bajo melódico de soul) solo caía ~1/7 canciones; el resto sonaban
    // a sus hermanos. Familias propias donde TODAS las caras llevan el subgénero correcto → la
    // infra idiomática (ya viva) se abastece SIEMPRE, con variedad de tempo/energía entre caras.
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; saxo, jazz-box, Hammond y piano eran de las siete, y delta/chicago/jump sin solista propio). Knob: CARAS_CON_PALETA = false.
    bluesFamily: [
      { name: 'slow-blues', drumVariant: 'lento-doce-por-ocho' /* 12-27: su batería; el sorteo le daba la del boogie o la del tren */, tresillo: 0.9 /* 11-20, juez de caras: el blues lento va en 12/8 y sonaba a corcheas casi rectas (55 %) */, emocion: 'lamento', caracterAnadido: 'emocion', bancos: { guitar_lead: 'guitar-electric-jazz', pad: 'organ', keys: 'piano-acoustic', brass: 'sax-tenor' }, bassBank: 'upright-bass',  subgenre: 'blues', lead: 'sax', leadsAfines: ['organ'], intencion: 'intima', bpm: [0.00, 0.10], energy: 0.82, intensity: 0.88, progression: 'blues' },
      { name: 'shuffle', drumVariant: 'shuffle-de-la-cara' /* 11-21: la batería de su carta */, toqueDelBajo: ['color'] /* 11-21: su carta pide la línea de boogie; el toque solo puede saltar a la octava */, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'guitar-electric', pad: 'organ', keys: 'piano-acoustic', brass: 'trumpet' }, bassBank: 'bass-finger-kar',     subgenre: 'blues', lead: 'sax', leadsAfines: ['organ'], bpm: [0.40, 0.66], energy: 1.00, intensity: 0.98, progression: 'rockBlues' },
      { name: 'boogie', drumVariant: 'boogie' /* 12-27: la suya, no la del sorteo */, toqueDelBajo: ['color'] /* 11-21: 8 corcheas de boogie: el toque solo salta a la octava */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'guitar-acoustic-steel', pad: 'rhodes', keys: 'piano-acoustic', brass: 'sax' }, bassBank: 'upright-bass',      subgenre: 'blues', lead: 'sax', leadsAfines: ['organ'], bpm: [0.55, 0.82], energy: 1.08, intensity: 1.04, progression: 'rockBlues' },
      { name: 'soul-blues', drumVariant: 'soul-blues-de-la-cara', intencion: 'intima', emocion: 'amor', caracterAnadido: 'intencion,emocion', bancos: { guitar_lead: 'guitar-electric-jazz', pad: 'rhodes', keys: 'epiano-pianet', brass: 'trombone' }, bassBank: 'bass-electric-muted',  subgenre: 'blues', lead: 'organ', leadsAfines: ['sax'], bpm: [0.13, 0.27], energy: 0.90, intensity: 0.92, progression: 'minor' },
      // AMPLIACIÓN 2026-08-30: blues con 4 caras para un repertorio inmenso.
      { name: 'delta', bajoSinGolpesApagados: true, empujeDelBajo: false /* 12-26, juez (canciones 2 y 3): su carta pide cuatro negras y salían cinco golpes, el uno adelantado */, toqueDelBajo: [] /* 11-21: pulgar monótono a negras: el toque no lo adorna */, lead: 'guitar-acoustic-steel', leadsAfines: ['guitar-classical'], bancos: { guitar_lead: 'guitar-acoustic-steel', guitar_rhythm: 'guitar-acoustic-steel', pad: 'harmonium', keys: 'guitar-classical', brass: 'harmonium' }, intencion: 'intima', emocion: 'lamento', subgenre: 'blues', bpm: [0.25, 0.38], energy: 0.86, intensity: 0.84, progression: 'blues', bassBank: 'upright-bass' },              // crudo y solo: slide y pie marcando
      { name: 'chicago', drumVariant: 'chicago-a-negras', hermanos: { keys: [] } /* 12-18, lista de riesgo: el piano de Chicago; salía pianet en 28/40 */, tempoPropio: { min: 100, max: 136 } /* 11-18, juez de caras: su carta pide 90-140; con la franja del género caía fuera */, lead: 'guitar-electric', leadsAfines: ['harmonium'], bancos: { guitar_lead: 'guitar-electric', guitar_rhythm: 'guitar-electric-clean', pad: 'organ', keys: 'piano-acoustic', brass: 'harmonium' /* la armónica, en pista que no varía */ }, intencion: 'visceral', subgenre: 'blues', bpm: [0.45, 0.75], energy: 1.10, intensity: 1.04, progression: 'rockBlues', bassBank: 'bass-electric' },                         // eléctrico y de banda, con armónica
      { name: 'jump-blues', drumVariant: 'jump-de-big-band', bajoSinGolpesApagados: true, empujeDelBajo: false /* 12-26, juez (canciones 2 y 3): su carta pide cuatro negras y salían cinco golpes, el uno adelantado */, swing: 0.85 /* 11-18, juez de caras: su carta pide swing ≥62 % (MPC = 50 + 15 × swing); con el del género daba 55 % */, toqueDelBajo: ['color'] /* 11-18: su carta pide walking a negras; el toque de la canción le añadía un quinto golpe en casi todos los compases */, lead: 'sax-tenor', leadsAfines: ['trumpet'], bancos: { guitar_lead: 'sax-tenor' /* 11-20: su carta pide «saxo tenor gritón» de solista y la pista solista tocaba guitarra; el `lead` de la cara no la alcanzaba */, pad: 'organ', keys: 'piano-acoustic', brass: 'trumpet-stac' }, intencion: 'festiva', emocion: 'alegria', subgenre: 'blues', bpm: [0.78, 0.95], energy: 1.10, intensity: 1.04, progression: 'blues', bassBank: 'upright-bass' },     // el blues de big band: swing rápido y saltarín         // doce por ocho: cada nota pesa
    ],
    // PALETA POR CARA (2026-10-21, censo: 3 clonadas; órgano/Rhodes a pares y philly/southern/neo-soul sin solista propio). Knob: CARAS_CON_PALETA = false.
    soulFamily: [
      { name: 'classic-soul', intencion: 'intima', emocion: 'amor', caracterAnadido: 'intencion,emocion', bancos: { keys: 'rhodes', guitar_lead: 'sax', brass: 'trombone', strings: 'strings-ensemble' }, bassBank: 'bass-electric-muted', subgenre: 'soul', lead: 'organ', leadsAfines: ['rhodes'],  bpm: [0.30, 0.55], energy: 0.92, intensity: 0.92, progression: 'pop' },
      { name: 'motown', tempoPropio: { min: 112, max: 130 } /* 11-13, juez de caras: su carta */, drumVariant: 'caja-a-negras', bajoDeMotown: true, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { keys: 'piano-acoustic', guitar_lead: 'vibraphone', brass: 'trumpet', strings: 'strings-ensemble' }, bassBank: 'bass-electric-muted',       subgenre: 'soul', lead: 'rhodes', leadsAfines: ['organ'], bpm: [0.42, 0.66], energy: 1.02, intensity: 0.98, progression: 'pop' },
      { name: 'deep-soul', drumVariant: 'balada-en-tresillo', tresillo: 0.9 /* 11-16, juez de caras: su pulso ternario */, emocion: 'lamento', caracterAnadido: 'emocion', bancos: { keys: 'organ', guitar_lead: 'guitar-electric-jazz', brass: 'french-horn', strings: 'cello' }, bassBank: 'bass-electric-muted',    subgenre: 'soul', lead: 'organ', leadsAfines: ['rhodes'], intencion: 'intima', bpm: [0.20, 0.80], tempoPropio: { min: 60, max: 75 }, energy: 0.82, intensity: 0.86, progression: 'minor' },
      { name: 'memphis', tempoPropio: { min: 104, max: 124 } /* 11-18, juez de caras: su carta pide 100-140; con la franja del género caía fuera */, intencion: 'visceral', emocion: 'osadia', caracterAnadido: 'intencion,emocion', bancos: { keys: 'organ', guitar_lead: 'guitar-electric-clean', brass: 'sax-tenor', strings: 'strings-ensemble' }, bassBank: 'bass-finger-kar',      subgenre: 'soul', lead: 'rhodes', leadsAfines: ['organ'], bpm: [0.35, 0.60], energy: 0.96, intensity: 0.94, progression: 'soulfulHouse', hermanos: { keys: [] }, progresionesDeBanda: { verse: [[0, 0, 5, 0], [0, 5, 0, 5], [0, 0, 0, 5]], chorus: [[5, 5, 0, 0], [0, 5, 0, 7], [5, 0, 7, 0]], bridge: [[5, 7, 5, 7], [7, 5, 0, 0]] } }, // 11-26, juez de caras: el órgano lo cambiaba TimbresHermanos por el pianet de neo-soul, y la tabla de soul (vi, ii, III7) daba 5 raíces cada 8 compases; la carta pide riffs de 1-2 acordes sobre I-IV-V
      // AMPLIACIÓN 2026-08-30.
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 98 BPM y su carta pide 105-125: soul de Filadelfia bailable, 105-125; el rango del soul (86-106) lo dejaba en balada. La franja bpm se lee dentro de ese rango.
      { name: 'philly', drumVariant: 'philly-contratiempo' /* 12-17, juez de caras: la batería de su carta, tres que rotan */, cuerdasTenidas: true /* 11-26, juez de caras: su carta pide la cuerda larga de colchón */, lead: 'violin', leadsAfines: ['rhodes'], bancos: { keys: 'rhodes', guitar_lead: 'guitar-electric-jazz', brass: 'french-horn', strings: 'strings-ensemble' }, intencion: 'epica', emocion: 'esperanza', subgenre: 'soul', tempoPropio: { min: 105, max: 125 }, bpm: [0.42, 0.70], energy: 1.06, intensity: 1.00, progression: 'soulfulHouse', bassBank: 'bass-electric' }, // Filadelfia: cuerdas y arreglo de lujo              // backbeat, panderetas y bajo que camina
      { name: 'southern', lead: 'sax-tenor', leadsAfines: ['organ'], bancos: { keys: 'organ', guitar_lead: 'guitar-electric', brass: 'trumpet', strings: 'strings-ensemble' }, intencion: 'visceral', subgenre: 'soul', bpm: [0.35, 0.65], energy: 1.06, intensity: 1.02, progression: 'funkHouse', bassBank: 'bass-electric' },                         // Stax: crudo, con la sección de vientos mordiendo
      { name: 'neo-soul', lead: 'rhodes', leadsAfines: ['guitar-electric-jazz'], bancos: { keys: 'epiano-pianet', guitar_lead: 'guitar-electric-jazz', brass: 'sax', strings: 'wt-pad-vocal' }, hermanos: { keys: [] } /* 12-18, carta: piano eléctrico; heredaba órgano o piano de las hermanas (2 de 2 canciones). El Rhodes es su lead */, intencion: 'intima', emocion: 'serenidad', subgenre: 'soul', bpm: [0.20, 0.48], energy: 0.92, intensity: 0.88, progression: 'jazz251', bassBank: 'bass-electric' },       // acordes extendidos y groove que se arrastra
    ],
    // Progresiones diversificadas (2026-07-13): la bossa es armónicamente rica (ii-V-I jazz),
    // antes solo soulfulHouse/modal. soulfulHouse (I-vi-ii-V, Ipanema), minor (melancólica tipo
    // Insensatez), ethereal (I-V-vi-iii jazzy moderna), disco (I-IV-vi-V, samba-jazz con más brío).
    // Solistas por cara (2026-09-03, eval:variety: 8/8 canciones con piano): choro=flauta,
    // violão-voz=guitarra española, samba-jazz=sax, moderna=vibráfono, tropicália=guitarra limpia.
    // PALETA POR CARA (2026-10-30, auditoría de caras): sin `bancos` propios todas las caras sonaban con el mapa del género
    // y TimbresHermanos (que solo varía lo que la cara declara) no tenía nada que variar — timbre 0,00 entre canciones.
    // Cada cara toma lo que pide su carta de idioma, casi todo de bancos ya precargados. En bossa el comping suena en `keys`.
    bossaFamily: [
      { name: 'classic-bossa', intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', subgenre: 'bossa', bancos: { keys: 'guitar-classical', strings: 'strings-ensemble', instrument: 'transverse-flute' /* la del mapa, declarada: así puede cambiar */ }, lead: 'piano-acoustic', leadsAfines: ['guitar-spanish'], bpm: [0.30, 0.54], energy: 0.86, intensity: 0.86, progression: 'soulfulHouse' },
      { name: 'slow-bossa', vocesPorGrados: ['guitar_lead', 'instrument'] /* 12-25, juez: SALTARINA; aquí canta la flauta, el vibráfono de instrument contesta (12-27: también por grados, arpegiaba al 30 % de paso) */, cuerdasTenidas: true /* 11-16, juez de caras: «colchón lento de cuerdas con sordina» */, tempoPropio: { min: 92, max: 110 } /* 11-13, juez de caras: su carta */, emocion: 'lamento', caracterAnadido: 'emocion',    subgenre: 'bossa', bancos: { guitar_lead: 'transverse-flute', brass: 'sax', guitar_rhythm: 'guitar-classical', strings: 'violin-sord', instrument: 'vibraphone' /* la flauta ya canta: el mapa le ponía otra detrás */ }, lead: 'piano-acoustic', leadsAfines: ['vibraphone'], intencion: 'intima', bpm: [0.10, 0.34], energy: 0.78, intensity: 0.80, progression: 'minor' },
      { name: 'samba-jazz', drumVariant: 'samba-jazz-semicorcheas' /* 11-16, juez de caras: la batería de su carta */, tempoPropio: { min: 160, max: 170 } /* 11-21: su carta pide ≥160 y sonaba a 159 */ /* 2026-11-08: su carta — a 126-133 era una bossa; sin llegar a 200, donde las semicorcheas del plato se apelotonan */, intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion',    subgenre: 'bossa', bancos: { keys: 'piano-acoustic', guitar_lead: 'vibraphone', instrument: 'clarinet' }, lead: 'sax', leadsAfines: ['transverse-flute'], bpm: [0.45, 0.70], energy: 0.98, intensity: 0.96, progression: 'disco' },
      { name: 'moderna', vocesPorGrados: ['instrument'] /* 12-25, juez: SALTARINA; su voz es el vibráfono, y arpegiaba el acorde a negras */, intencion: 'hipnotica', emocion: 'serenidad', caracterAnadido: 'intencion,emocion',       subgenre: 'bossa', bancos: { keys: 'rhodes' /* el Rhodes de la bossa de los 70: el que el piano de las hermanas puede tomar */, arp: 'marimba', strings: 'violin-sord', guitar_lead: 'transverse-flute', instrument: 'vibraphone' /* su vibráfono, no una segunda flauta */ }, hermanos: { instrument: [] } /* 12-19, juez: «suena clarinet» — el contracanto de bossa sorteaba vibráfono o clarinete (la flauta la veta el unísono con el lead) y el vibráfono ES esta cara; las otras caras siguen variando */, lead: 'vibraphone', leadsAfines: ['piano-acoustic'], bpm: [0.25, 0.50], energy: 0.88, intensity: 0.88, progression: 'ethereal' },
      // AMPLIACIÓN 2026-08-30.
      { name: 'choro', lead: 'transverse-flute', leadsAfines: ['guitar-spanish'], timbresPropios: ['ukulele'] /* el cavaquinho es del choro */, bancos: { keys: 'ukulele', guitar_rhythm: 'guitar-classical', instrument: 'clarinet' }, intencion: 'festiva', emocion: 'alegria', subgenre: 'bossanova', bpm: [0.58, 0.85], energy: 1.02, intensity: 0.98, progression: 'jazz251', bassBank: 'double-bass' },   // el ancestro virtuoso, anterior a la bossa     // la bossa acelerada, de trío instrumental
      { name: 'violao-voz', sinBajo: true /* 12-26, decisión del usuario: solo guitarra y voz; el bajo es el pulgar (generarBatidaBossa) */, lead: 'guitar-spanish', leadsAfines: ['piano-acoustic'], timbresFijos: true /* solo nylon: el ukelele de choro le entraba */, bancos: { keys: 'guitar-classical' }, intencion: 'intima', emocion: 'serenidad', subgenre: 'bossanova', bpm: [0.10, 0.35], energy: 0.80, intensity: 0.78, progression: 'jazz251' },  // João: guitarra y poco más, susurrado
      { name: 'tropicalia', drumVariant: 'tropicalia-backbeat' /* 11-16, juez de caras: la batería de su carta */, intencion: 'festiva', emocion: 'osadia', caracterAnadido: 'intencion,emocion', lead: 'guitar-electric-clean', bancos: { keys: 'organ', strings: 'strings-ensemble', instrument: 'transverse-flute' }, timbresPropios: ['organ'] /* el órgano psicodélico es suyo: no a la bossa clásica */, leadsAfines: ['guitar-spanish'], subgenre: 'bossanova', bpm: [0.35, 0.62], energy: 0.96, intensity: 0.94, progression: 'modal', bassBank: 'bass-electric' },                                             // la bossa que se cruza con el pop psicodélico
    ],
    // SALSA — los subestilos del Caribe. El `subgenre` lo leerá latin-idiom para la CLAVE
    // (son 2-3/3-2 vs rumba), el patrón de percusión (tumbao/cáscara/campana) y el carácter del
    // montuno. El `lead` melódico rota piano (montuno/guajeo), vientos (trompeta/sax/trombón) o
    // flauta (charanga). bpm = fracción sobre el rango del género. Progresiones (2026-07-13, el
    // "paso posterior"): el montuno ii-V se sirve con soulfulHouse (I-vi-ii-V) en son/romántica/
    // songo; disco (I-IV-vi-V) para el brío del mambo; minor (montuno menor) en dura/guaracha/timba;
    // pop (mayor) en cha-cha-chá. Variedad armónica sin salir del Caribe.
    // PALETA POR CARA (2026-10-21, censo: 2 clonadas; el combo detrás del solista era el mismo en las ocho). Knob: CARAS_CON_PALETA = false.
    salsaFamily: [
    // LA SALSA SE CUENTA A SU TEMPO (2026-10-15). El género corría a 92-106 de negra, pero todo su idioma
    // está escrito en 4/4 a semicorcheas —la clave son en 16 pasos y dos compases, el tumbao con la
    // anticipación en el «y» del 4 (paso 14), el montuno a corcheas—, así que sonaba a la MITAD: una
    // salsa dura real va a 190-215 de negra. A medio tempo, piano + contrabajo + trompeta suenan a jazz,
    // que es justo lo que dijo la vara CLAP del 09-29 (salsa en el puesto 21, más cerca de jazz). Mismo
    // fallo y mismo arreglo que el reel celta: tempoPropio por cara, la franja `bpm` se lee dentro.
    // El chachachá sí es lento (~110-128). La batería, que SÍ estaba comprimida a medio tempo, la
    // reescribe salsa-idiom en notación completa. APAGADO (la vara CLAP lo midió peor, 3 de 3 canciones):
    // knob SALSA_A_SU_TEMPO = true lo enciende (tempo e idioma).
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'son', planDeCapas: { intro: { off: ['brass', 'strings', 'guitar_lead', 'keys'], spotlight: 'guitar_rhythm' }, groove: { off: ['brass', 'strings', 'guitar_lead'], spotlight: 'guitar_rhythm' }, build: { off: ['strings', 'brass'], spotlight: 'guitar_lead' }, break: { off: ['brass', 'strings', 'keys'], spotlight: 'guitar_lead' }, peak: { off: [], spotlight: 'brass' }, outro: { off: ['brass', 'guitar_lead'], spotlight: 'keys' } }, hermanos: { keys: [] } /* 12-26, juez: SIN-RESPIRO en dos canciones; el son guarda la trompeta para el montuno —la copla es tres, piano y bajo—, y el piano es de verdad, no eléctrico */, emocion: 'danza', caracterAnadido: 'emocion', bancos: { keys: 'piano-acoustic', brass: 'trumpet', strings: 'strings-ensemble', guitar_rhythm: 'guitar-acoustic-steel' }, tempoPropio: { min: 165, max: 195, knob: 'SALSA_A_SU_TEMPO' }, intencion: 'neutra',             subgenre: 'son',       lead: 'guitar-spanish' /* 12-28, lector `timbre`: el solista era otro piano sobre el montuno de piano (55 compases de 96 como una sola voz; su carta: «lead piano: en el son la voz es el tres y la trompeta»). Puntea la guitarra de nailon, libre en esta cara: el tres sigue en el guajeo y la trompeta guardada para el montuno. Con la trompeta de solista se probó y sonaba 42 compases sobre la sección de trompeta */, leadsAfines: ['trumpet'], bpm: [0.38, 0.62], energy: 1.00, intensity: 1.00, progression: 'soulfulHouse', metales: [[0, 3, 6, 10], [8, 11, 14]] },
      { name: 'salsa-dura', bancos: { keys: 'piano-acoustic', brass: 'trombone', strings: 'trombone', guitar_rhythm: 'guitar-spanish' }, tempoPropio: { min: 180, max: 215, knob: 'SALSA_A_SU_TEMPO' }, intencion: 'festiva',      subgenre: 'dura',      lead: 'trumpet', leadsAfines: ['trombone'],  bpm: [0.60, 0.90], energy: 1.18, intensity: 1.14, progression: 'minor', metales: [[0, 3, 6, 8, 11, 14], [0, 3, 6, 10, 12], [8, 11, 14], [0, 6, 10, 14]] },
      { name: 'salsa-romantica', planDeCapas: { groove: { off: ['guitar_rhythm'], spotlight: 'keys' } } /* 12-26, juez: SIN-RESPIRO (62 %); en la estrofa la guitarra doblaba el montuno del piano eléctrico: calla y entra con el coro */, cuerdasTenidas: true /* 12-06, juez de caras: su carta, colchón de cuerdas; tocaban un montuno de 12 ataques por compás (notas largas en el 4 %) */, emocion: 'amor', caracterAnadido: 'emocion', bancos: { keys: 'epiano-cp80', brass: 'sax', strings: 'strings-ensemble', guitar_rhythm: 'guitar-classical' }, tempoPropio: { min: 150, max: 180, knob: 'SALSA_A_SU_TEMPO', aMedioTempo: { min: 76, max: 90 } /* 11-14, juez de caras: su carta */ }, bassBank: 'bass-finger-kar', intencion: 'intima', subgenre: 'romantica', lead: 'piano-acoustic', leadsAfines: ['trumpet'], bpm: [0.32, 0.58], energy: 0.92, intensity: 0.92, progression: 'soulfulHouse', metales: [[8, 14], [0, 10]] },
      { name: 'mambo', planDeCapas: { groove: { off: ['brass', 'strings', 'guitar_lead', 'guitar_rhythm'], spotlight: 'keys' }, build: { off: ['strings', 'brass'], spotlight: 'guitar_lead' }, break: { off: ['brass', 'strings', 'keys'], spotlight: 'guitar_rhythm' } } /* 12-26, juez en dos canciones: SIN-RESPIRO, todas las secciones con la orquesta entera; la copla es piano y bajo, y el vibráfono entra con el montuno; la moña de metales es el mambo, no la copla */, bancos: { keys: 'piano-acoustic', brass: 'sax-tenor', strings: 'trumpet-stac', guitar_rhythm: 'vibraphone' }, tempoPropio: { min: 180, max: 215, knob: 'SALSA_A_SU_TEMPO' }, intencion: 'festiva',           subgenre: 'mambo',     lead: 'trumpet', leadsAfines: ['sax'],  bpm: [0.66, 0.96], energy: 1.20, intensity: 1.16, progression: 'disco', metales: [[0, 3, 6, 8, 11, 14], [0, 2, 4, 8, 12], [8, 11, 14], [0, 6, 10, 14]] },
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 100 BPM y su carta pide 110-130: 4/4 medio a 110-130 contado a negras (no es tempo doblado como las otras caras de salsa: no necesita el knob). La franja bpm se lee dentro de ese rango.
      { name: 'chachacha', emocion: 'alegria', caracterAnadido: 'emocion', bancos: { keys: 'piano-acoustic', brass: 'violin', strings: 'violin', guitar_rhythm: 'guitar-spanish' }, seccionDeUnTimbre: true, hermanos: { strings: [], brass: [], keys: [] } /* 11-07, carta: la charanga son violines al unísono y piano (el Rhodes prestado de otra cara no es charanga). seccionDeUnTimbre deja a brass y strings compartir el violín; hermanos vacío impide que TimbresHermanos le preste el strings-ensemble de otra cara (0 % de compases con violín) */, tempoPropio: { min: 110, max: 130 }, intencion: 'neutra',       subgenre: 'chacha',    lead: 'flute', leadsAfines: ['piano-acoustic'],    bpm: [0.40, 0.62], energy: 0.98, intensity: 0.96, progression: 'pop', metales: [[4, 12], [0, 8, 12]] },
      { name: 'guaracha', planDeCapas: { groove: { off: ['brass', 'strings', 'guitar_lead', 'guitar_rhythm'], spotlight: 'keys' }, build: { off: ['strings', 'brass'], spotlight: 'guitar_lead' }, break: { off: ['brass', 'strings', 'keys'], spotlight: 'guitar_rhythm' } } /* 12-26, juez en dos canciones: SIN-RESPIRO, todas las secciones con la orquesta entera; la copla es piano y bajo, y el tres entra con el montuno; los metales se guardan para el montuno */, bancos: { keys: 'piano-acoustic', brass: 'trumpet', strings: 'strings-ensemble', guitar_rhythm: 'guitar-acoustic-steel' }, tempoPropio: { min: 180, max: 215, knob: 'SALSA_A_SU_TEMPO' }, intencion: 'festiva',        subgenre: 'guaracha',  lead: 'sax', leadsAfines: ['trumpet'],      bpm: [0.62, 0.92], energy: 1.16, intensity: 1.12, progression: 'minor', metales: [[0, 3, 6, 10, 13], [8, 11, 14]] },
      { name: 'timba', planDeCapas: { groove: { off: ['brass', 'strings', 'guitar_lead', 'guitar_rhythm'], spotlight: 'keys' }, build: { off: ['strings', 'brass'], spotlight: 'guitar_lead' }, break: { off: ['brass', 'strings', 'keys', 'bass'], spotlight: 'guitar_rhythm' } } /* 12-26, juez en dos canciones: SIN-RESPIRO, todas las secciones con la orquesta entera; la copla es piano y bajo, y el clavinet entra con el montuno; el break es la «presión» de su carta: bajo y piano salen y queda la percusión */, emocion: 'osadia', caracterAnadido: 'emocion', bancos: { keys: 'rhodes', brass: 'trombone', strings: 'strings-ensemble', guitar_rhythm: 'clavinet' }, tempoPropio: { min: 180, max: 215, knob: 'SALSA_A_SU_TEMPO' }, bassBank: 'bass-finger-kar', intencion: 'festiva',           subgenre: 'timba',     lead: 'piano-acoustic', leadsAfines: ['trumpet'], bpm: [0.68, 1.00], energy: 1.24, intensity: 1.18, progression: 'minor', metales: [[0, 2, 4, 6, 8, 10, 12, 14], [0, 3, 6, 8, 11, 14]] },
      { name: 'songo', bancos: { keys: 'epiano-pianet', brass: 'trumpet', strings: 'strings-ensemble', guitar_rhythm: 'guitar-electric-clean' }, tempoPropio: { min: 170, max: 205, knob: 'SALSA_A_SU_TEMPO', aMedioTempo: { min: 86, max: 101 } /* 12-06, juez de caras: sin su rango a medio tempo caía en la franja del género (103; su carta pide 85-102) */ }, bassBank: 'bass-finger-kar', intencion: 'festiva',           subgenre: 'songo',     lead: 'trombone', leadsAfines: ['trumpet'], bpm: [0.55, 0.82], energy: 1.10, intensity: 1.08, progression: 'soulfulHouse', metales: [[0, 3, 8, 11], [6, 10, 14]] },
    ],
    // LATIN / WORLD — la familia ancha (no-salsa): cumbia, merengue, bachata, bolero + los
    // genéricos. Cada uno con su tempo/carácter; subgenre para la percusión/idioma latino.
    latinFamily: [
      // LATIN EN CARAS REALES (2026-09-03, dictamen: "no sabe qué es porque quiere ser tres
      // cosas"). Fuera los tres 'generico': cada cara es un estilo con su esqueleto de
      // batería (`drumVariant`, la cara manda) y su solista. Como se hizo con blues.
      { name: 'cumbia', progresionesDeBanda: { verse: [[0, 7, 0, 7], [0, 0, 7, 7]], chorus: [[0, 7, 0, 7], [7, 7, 0, 0]], bridge: [[5, 5, 7, 7], [5, 7, 0, 0]] }, acordesSinSustituir: true /* 12-06, juez de caras: su carta, tónica y dominante que se alternan; recorría cuatro raíces de la tabla del género */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bassBank: 'bass-finger-kar',     subgenre: 'cumbia',   drumVariant: 'cumbia',        lead: 'accordion', leadsAfines: ['sax'],      bpm: [0.38, 0.62], energy: 1.00, intensity: 0.98, progression: 'minor' },
      { name: 'vallenato', scale: 'major', progresionesDeBanda: { verse: [[0, 5, 7, 0], [0, 0, 7, 7], [0, 5, 0, 7]], chorus: [[5, 7, 0, 0], [0, 7, 7, 0]], bridge: [[5, 5, 0, 0], [7, 7, 0, 0]] }, acordesSinSustituir: true /* 12-06, juez de caras: su carta, mayor con I-IV-V; salía en dórico */, bassBank: 'bass-finger-kar', bancos: { keys: 'guitar-acoustic-steel', brass: 'accordion-real', guitar_rhythm: 'guitar-acoustic-steel', strings: 'strings-ensemble' },  subgenre: 'cumbia',   drumVariant: 'cumbia',        lead: 'accordion',      bpm: [0.55, 0.85], energy: 1.12, intensity: 1.06, progression: 'pop', emocion: 'alegria', intencion: 'festiva' },
      // MERENGUE Y BACHATA A SU TEMPO (2026-10-29, cartas de idioma): su rejilla cuenta a la negra (bombo y bajo en
      // 0/4/8/12, güira en semicorcheas), no a la mitad como la clave del son, y el rango de latin (92-116) no les llegaba:
      // merengue 120-160 (orquesta 130-160), bachata 110-135 (la de baile ~120-130; esta cara es la íntima, va abajo).
      { name: 'merengue', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bassBank: 'bass-pick-kar',   subgenre: 'merengue', drumVariant: 'merengue',      lead: 'sax', leadsAfines: ['accordion'],            bpm: [0.30, 0.75], tempoPropio: { min: 120, max: 160 }, energy: 1.20, intensity: 1.14, progression: 'pop' },
      { name: 'bachata', emocion: 'tristeza', caracterAnadido: 'emocion', bassBank: 'bass-electric-muted', intencion: 'intima', subgenre: 'bachata', drumVariant: 'variantB', lead: 'guitar-electric', bpm: [0.30, 0.60], tempoPropio: { min: 110, max: 135 }, energy: 0.90, intensity: 0.90, progression: 'minor' },
      { name: 'bolero', septima: true /* 11-20, juez de caras: su carta pide acordes de 7.ª y 9.ª y salía con tríadas en más de la mitad de los compases (45 % de cuatro notas) */, emocion: 'amor', caracterAnadido: 'emocion', intencion: 'intima', subgenre: 'bolero', drumVariant: 'bossa',     lead: 'piano-acoustic', leadsAfines: ['guitar-electric'], bpm: [0.08, 0.34], energy: 0.76, intensity: 0.80, progression: 'pop' },
      { name: 'son-cubano', intencion: 'festiva', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', subgenre: 'son',      drumVariant: 'guaguanco',     lead: 'trumpet', leadsAfines: ['piano-acoustic'],        bpm: [0.25, 0.50] /* 11-16, juez: 98-104, su carta pide ≤105 */, energy: 1.04, intensity: 1.02, progression: 'soulfulHouse' },
      { name: 'rumba-guaguanco', subgenre: 'guaguanco', drumVariant: 'guaguanco', lead: 'marimba',     bpm: [0.50, 0.80], energy: 1.10, intensity: 1.08, progression: 'minor', emocion: 'furia', intencion: 'visceral' },
    ],
    // Étnicos (indian): SIN progression — su armonía la decide el motor raga;
    // una clave occidental antepuesta le robaba la identidad. La receta solo
    // mueve tempo y empuje, que sí son dimensiones idiomáticas.
    ethnicFamily: [
    // SIN PALETA POR CARA, Y A PROPÓSITO (2026-09-16). El censo la marca como clonada (seis caras,
    // un timbre) pero esta familia la comparten indian y nativeamerican, que NO tienen un solo
    // instrumento en común: indian es armonio y saz, nativeamerican flauta nativa y drone. Un
    // `bancos:` por cara se aplica igual en los dos géneros — un sitar en la cara `clasico`
    // sonaría también en el nativeamerican. Si algún día se quiere variedad aquí, hay que
    // separar la familia en dos, no ponerle paleta.

      // Sin progression a propósito: la armonía étnica la gobierna el motor maqam/modal.
      { name: 'meditativo', drumVariant: 'sinPercusion' /* 11-30, juez de caras: el alap (y la flauta nativa sola) no llevan tala ni tambor; sonaban 18 golpes por compás */, intencion: 'intima', emocion: 'serenidad', caracterAnadido: 'intencion,emocion', bpm: [0.00, 0.30], energy: 0.78, intensity: 0.80 },
      { name: 'danza', intencion: 'festiva',      bpm: [0.50, 0.90], energy: 1.10, intensity: 1.10 },
      { name: 'clasico', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['instrument'] /* 12-26, juez: el acompañante no estrenaba nada en sus últimos 25-37 compases */, intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion',    bpm: [0.25, 0.60], energy: 0.95, intensity: 0.95 },
      { name: 'procesion', emocion: 'himno', caracterAnadido: 'emocion', intencion: 'epica', bpm: [0.05, 0.32], energy: 0.82, intensity: 0.86 }, // ceremonial lento con peso
      { name: 'ritual', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['instrument', 'lead'] /* 12-26, como clasico (12-27, también el solista: 75 % del mismo ritmo): el acompañante acababa con 24-29 compases ya oídos */, intencion: 'visceral', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion',    bpm: [0.55, 0.90], energy: 1.14, intensity: 1.12 }, // repetitivo hipnótico, hacia el trance
      { name: 'lirico', intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion',    bpm: [0.30, 0.60], energy: 0.94, intensity: 0.94 }, // cantabile, la voz del instrumento
    ],
    // WORLD: familia propia (antes usaba latinFamily → heredaba cumbia/merengue con leads
    // acordeón/trompeta, que peleaban con su identidad real kalimba + djembé + pentatónica).
    // Sin progression (como ethnicFamily): la escala pentatónica manda.
    worldFamily: [
      // SAZ-SEMAI — venía de balkanFamily y era el forastero que hundía el género
      // (2026-08-03, oído: "balcánica suena lenta, fantasmal, sin melodía, con parones").
      // Es una forma CULTA OTOMANA: escala árabe, saz solista, intención íntima, aire
      // contemplativo. Medida contra sus hermanas balcánicas, su lead escribe 1,6 notas
      // por compás frente a las 6,6 de la kopanica — cuando la canción caía aquí no
      // sonaba a los Balcanes, sonaba a música de cámara anatolia con la etiqueta
      // equivocada. No se borra porque la pieza es buena: se muda a `world`, que es su
      // sitio. Los Balcanes conservan su influencia otomana en cocek y racenica-roma,
      // que sí son de allí y sí van a tempo de baile.
      { name: 'saz-semai', intencion: 'intima', emocion: 'aire', subgenre: 'anatolio', lead: 'saz', scale: 'arabic', bpm: [0.35, 0.62], energy: 1.00, intensity: 1.02, progression: 'balkanHijaz', bassBank: 'upright-bass' },
      // WORLD REHECHO (2026-09-03, dictamen: "no es un género, es un pool"). Las cuatro
      // caras sin solista ni subgénero se van; entran cinco geografías, cada una con su
      // banco (todos en el pool de world) y su esqueleto de percusión de mano.
      { name: 'andina',      subgenre: 'andina',   drumVariant: 'panderoSimple', lead: 'panflute', bpm: [0.20, 0.50], energy: 0.92, intensity: 0.92, progression: 'minor', intencion: 'intima' },
      // OSTINATO MODAL (2026-12-25, juez de caras: CARTA armonía en afro-oeste y marimba-ritual, 4 raíces por 8 compases y
      // su carta pide una o dos). Las dos declaraban ya el vaivén i-VII y sonaba la bolsa de world: ahora se lee.
      { name: 'afro-oeste',  subgenre: 'afro',     drumVariant: 'polirritmico',  lead: 'kalimba',  bpm: [0.45, 0.78], energy: 1.10, intensity: 1.06, progression: 'modal', progresionPropia: true, esVamp: true, intencion: 'festiva', emocion: 'alegria' },
      { name: 'marimba-ritual', intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', subgenre: 'ritual', drumVariant: 'atabales',     lead: 'marimba',  bpm: [0.40, 0.70], energy: 1.06, intensity: 1.08, progression: 'modal', progresionPropia: true, esVamp: true },
      { name: 'asia-cuerda', emocion: 'serenidad', caracterAnadido: 'emocion', subgenre: 'asia',     drumVariant: 'suave',         lead: 'dantranh', scale: 'pentatonicMajor' /* 12-07, juez de caras: su carta pide la pentatónica sin semitonos y el solista cantaba el 21 % de las notas fuera */, bpm: [0.05, 0.35], energy: 0.80, intensity: 0.82, progression: 'ethereal', intencion: 'intima' },
      { name: 'atlantica', intencion: 'festiva', caracterAnadido: 'intencion',   subgenre: 'isla',     drumVariant: 'panderoDoble',  lead: 'ukulele',  bpm: [0.40, 0.70], energy: 1.02, intensity: 0.98, progression: 'pop', emocion: 'alegria' },
      // SEDA (2026-09-17): el erhu llevaba en el pool de world desde el 09-07 sin sonar una sola vez en
      // 167 caras medidas — todas las caras de world declaran su solista y la paleta no se consulta. Su
      // cara: el arco chino canta despacio sobre percusión de mano, que es donde ese timbre dice algo.
      { name: 'seda',        subgenre: 'asia',     drumVariant: 'suave',         lead: 'erhu', scale: 'pentatonicMajor' /* 12-07, juez de caras: su carta pide la pentatónica sin semitonos y el solista cantaba el 21 % de las notas fuera */,     bpm: [0.08, 0.38], energy: 0.84, intensity: 0.84, progression: 'ethereal', intencion: 'intima', emocion: 'nostalgia' },
    ],
    // ÁRABE — sub-géneros con armonía ÁRABE propia por canción. No usan
    // `progression` (claves occidentales, bloqueadas para géneros maqam en
    // macro-harmony-plan) sino `maqamProgression`: claves arabic* del
    // HarmonyEngine (vamp frigio del taqsim, baladi, andalusí, saba) que
    // apply-harmony antepone → variedad armónica POR CANCIÓN sin salir del
    // idioma árabe. El maqam melódico (hijaz/bayati/saba/...) sigue rotando
    // aparte en este mismo reroll — sub-género armónico × maqam = muchas
    // combinaciones de canción distintas.
    // bassBank: el BAJO también alterna por sub-género — contrabajo (upright-bass,
    // takht clásico) en taqsim/saba/andalusí; bajo ELÉCTRICO (pop árabe/shaabi
    // moderno) en baladi/shaabi. Lo consume getGenreTrackInstrument (track bass).
    // PALETA POR CARA (2026-10-30, auditoría de caras): sin `bancos` propios todas las caras sonaban con el mapa del género
    // y TimbresHermanos (que solo varía lo que la cara declara) no tenía nada que variar — timbre 0,00 entre canciones.
    // Cada cara toma lo que su carta de idioma pide, casi todo de bancos que el género ya precargaba.
    arabic: [
      { name: 'taqsim', intencion: 'intima', caracterAnadido: 'intencion', calma: true, emocion: 'aire', bancos: { chords: 'qanun', strings: 'violin' }, bpm: [0.00, 0.30], energy: 0.78, intensity: 0.80, maqamProgression: 'arabicTaqsim',   bassBank: 'upright-bass' },
      // baladi/shaabi con bajo ELÉCTRICO de verdad (auditoría 07-17): el comentario de
      // arriba lo prometía pero las 5 recetas traían upright — el eje estaba muerto.
      // bass-electric ya se precarga en GENRE_BANKS.arabic desde entonces.
      { name: 'baladi', intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { pad: 'accordion', strings: 'violin' },   bpm: [0.40, 0.75], energy: 1.05, intensity: 1.05, maqamProgression: 'arabicBaladi',   bassBank: 'bass-electric' },
      { name: 'andalusi', remateDeFrase: 'laud' /* 12-26, juez en tres canciones: el bajo no estrenaba una figura en 36-60 compases. El laúd grave de la nuba lleva el mizan igual y cierra cada frase de ocho corriendo por la escala (remate-de-frase.js) */, intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', bancos: { strings: 'violin', pad: 'strings-ensemble' }, bpm: [0.25, 0.55], energy: 0.92, intensity: 0.95, maqamProgression: 'arabicAndalusi', bassBank: 'upright-bass' },
      { name: 'saba', drumVariant: 'masmoudiLento', drumVariantAlta: 'masmoudiLento' /* 12-06, juez de caras: su carta, iqa lento */, tempoPropio: { min: 70, max: 92 } /* 11-18, juez de caras: su carta pide 60-95; con la franja del género caía fuera */, intencion: 'intima', caracterAnadido: 'intencion', calma: true, emocion: 'lamento', bancos: { chords: 'qanun', strings: 'strings-ensemble' }, bpm: [0.10, 0.40], energy: 0.85, intensity: 0.85, maqamProgression: 'arabicSaba',     bassBank: 'upright-bass' },
      { name: 'shaabi', cierreDelBajo: 'maqsum', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { pad: 'organ', chords: 'accordion', strings: 'violin' },   bpm: [0.60, 0.95], energy: 1.12, intensity: 1.10, maqamProgression: 'arabicClassic',  bassBank: 'bass-electric' },
    ],
    // CLÁSICA (oído 2026-07-10 "no parecen canciones de música clásica"): lo que
    // hace CLÁSICO a lo clásico es la armonía FUNCIONAL con cadencia — las recetas
    // pedían pools modales/genéricos y pisaban las progresiones del género. Ahora
    // piden las funcionales del select: 'rock'=I-IV-V-I (la cadencia auténtica),
    // 'soulfulHouse'=I-vi-ii-V (el círculo de salón), 'jazz251'=ii-V-I, 'heroic'
    // (8 acordes). 'suspense' conserva su tensión (eso SÍ es idiomático de cine).
    classicalFamily: [
    // PALETA POR CARA (2026-09-15, censo `npm run censo:caras`): siete caras y UN timbre. De
    // todo el catálogo era el que más chirriaba musicalmente, porque aquí el timbre no es un
    // adorno: en la orquesta el timbre ES el estilo. Un minueto de salón, un pastoral y un
    // suspense no comparten formación ni por asomo, y los siete sonaban con la misma —
    // violín solista, sección de cuerda, clarinete y piano— cambiando solo la progresión.
    // Todo con bancos que el repo ya tenía y que este género no tocaba en ninguna cara:
    //   · camara → formación pequeña: la sección de cuerda entera es lo contrario de un
    //     cuarteto; un chelo y el piano, que es con lo que se toca en un salón.
    //   · minueto → CLAVECÍN (`cuerda-clave`, cuerda pulsada junto al puente por modelo
    //     físico): el teclado del barroco, y ninguna otra cara lo quiere.
    //   · epico → TROMPETA al frente; heroico → la TROMPA en la pista de viento. Las dos caras
//     del metal, brillante y noble. Ojo: la trompa no puede ir de `lead` —el atril de esa
//     pista es 69-88 y ella vive en 36-67, así que sonaría plegada; lo cazó check:instrumentos.
    //   · oscuro → el CHELO en la sección. Al frente NO puede ir: el atril del `lead` de este
    //     género se escribe en 69-88 (es voz aguda: violín, flauta, trompeta) y no llegan ahí
    //     ni el chelo (36-84) ni la viola (48-79) — lo cazaron check:atril y check:instrumentos
    //     uno tras otro, probando las dos. El color grave lo da la sección, que es además como
    //     se oscurece una orquesta de verdad.
    //   · pastoral → la madera delante, el color del paisaje desde Beethoven.
    //   · suspense → TRÉMOLO de cuerda (`violin-trem`), que es LA manera de escribir tensión
    //     para orquesta y tenía banco propio sin usar.

      // CÁMARA (2026-08-03): sin intención propia heredaba la de classical, que es
      // `epica` — arco ancho, foco duro y cierre ceremonioso sobre la forma más
      // ÍNTIMA del repertorio clásico. Un cuarteto de cámara no toca para un estadio.
      { name: 'camara', drumVariant: 'sinPercusion' /* 12-07, juez de caras: su carta, sin batería */, emocion: 'nostalgia', caracterAnadido: 'emocion', bancos: { lead: 'violin', strings: 'cello', keys: 'piano-acoustic' }, intencion: 'intima', bpm: [0.10, 0.45], energy: 0.82, intensity: 0.82, progression: 'soulfulHouse', scale: 'major', textura: 'alberti' },
      { name: 'minueto', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bancos: { keys: 'cuerda-clave', lead: 'violin' }, bpm: [0.35, 0.60], energy: 0.90, intensity: 0.88, progression: 'rock', scale: 'major', textura: 'alberti' },
      { name: 'epico', intencion: 'epica', emocion: 'himno', caracterAnadido: 'intencion,emocion', bancos: { lead: 'trumpet' }, bpm: [0.50, 0.90], energy: 1.12, intensity: 1.15, progression: 'heroic', textura: 'bloques' },
      { name: 'oscuro', laBlancaCamina: true, hermanos: { strings: [] } /* 12-18, lista de riesgo: el chelo es de su carta; salía violín en trémolo en 23/40 */, fraseo: 'sostenido' /* 11-30, juez de caras: su carta pide notas largas (≥4 pasos en la mitad o más) */, tempoPropio: { min: 66, max: 86 } /* 11-18, juez de caras: su carta pide 60-90; con la franja del género caía fuera */, intencion: 'intima', emocion: 'lamento', caracterAnadido: 'intencion,emocion', bancos: { strings: 'cello' }, bpm: [0.20, 0.55], energy: 0.95, intensity: 1.00, progression: 'minor', textura: 'bloques' },
      { name: 'pastoral', tresillo: 0.9 /* 11-30, juez de caras: la pastoral se mece en 6/8 (siciliana); en corcheas rectas (53 %) era otra cámara */, intencion: 'intima', emocion: 'aire', caracterAnadido: 'intencion,emocion', bancos: { lead: 'transverse-flute' }, bpm: [0.25, 0.55], energy: 0.88, intensity: 0.86, progression: 'ethereal', scale: 'major', textura: 'alberti' }, // luz, cuerdas abiertas
      { name: 'suspense', intencion: 'hipnotica', emocion: 'misterio', caracterAnadido: 'intencion,emocion', bancos: { strings: 'violin-trem', lead: 'violin' }, hermanos: { strings: [] } /* 12-18, carta de timbre: el sorteo de hermanos le daba el chelo de las vecinas en 2 de cada 3 canciones, y el trémolo es la amenaza de la cara */, bpm: [0.15, 0.50], energy: 0.92, intensity: 1.05, progression: 'tension', textura: 'bloques' },  // cine: cuerda contenida que amenaza
      { name: 'heroico', intencion: 'epica', emocion: 'esperanza', caracterAnadido: 'intencion,emocion', bancos: { winds: 'french-horn' }, cantaDesdeElPrimerTema: ['winds'] /* 12-26, juez de caras: la trompa es la voz heroica y callaba todo el primer tema */, bpm: [0.55, 0.90], energy: 1.15, intensity: 1.12, progression: 'heroic', textura: 'bloques' }, // metales arriba, tema grande
    ],
    // REGGAE — los subestilos reales del riddim jamaicano. El campo `subgenre` lo lee
    // reggae-idiom para elegir el patrón de batería (one-drop/steppers/rockers/nyabinghi) y
    // el carácter del bubble de órgano y del skank. El `lead` es el instrumento MELÓDICO
    // (órgano Hammond = el bubble icónico; rhodes para lovers; vientos para nyabinghi/horns);
    // la guitarra rítmica del skank va por su pista aparte, no es el lead. bpm = fracción sobre
    // el rango del género (roots/dub lentos, dancehall rápido). Progresiones PROPIAS del reggae
    // (2026-07-13, el "paso posterior" pendiente): reggaeOne (I-IV-I-V mayor, skank clásico),
    // reggaeTwo (i-VII-iv-V raíz menor), reggaeThree (I-I-IV-V). modal se reserva para dub/
    // nyabinghi (vamp de un acorde que vive en el eco/canto ceremonial).
    // PALETA POR CARA (2026-10-21, censo: roots/one-drop/dub = tres órganos iguales; cambia el colchón, los keys y el metal, no el bubble). Knob: CARAS_CON_PALETA = false.
    // EL BUBBLE TAMBIÉN ES DE LA CARA (2026-12-28, lector `timbre`: rockers y roots-dub con `chords` y `organ` los dos en
    // Hammond, 88 y 74 compases de 96 como una sola voz). El 09-23 se decidió que el colchón cede ante el bubble (el orden
    // de timbre-sin-unísono), pero la paleta del 10-21 declaró `chords: 'organ'` y una pista declarada solo cede ante otra
    // declarada: el bubble, que venía del mapa, no contaba. Las caras que piden el colchón en órgano declaran también
    // `organ: 'organ'`: cuando el dado deja el colchón en su órgano (4 de cada 10 canciones; en el resto ya sale el Rhodes
    // de una hermana) cede al piano de su paleta, que es la pareja de teclados del riddim: piano y órgano.
    reggaeFamily: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'roots', esVamp: true, progresionesDeBanda: { verse: [[0, 10, 0, 10], [0, 0, 10, 10]], chorus: [[0, 5, 0, 5], [5, 0, 5, 0]], bridge: [[0, 0, 0, 0], [0, 0, 10, 10]] } /* 12-25, juez de caras: su carta, menor de dos acordes (i–bVII, i–iv); sonaban 3-4 raíces por sección, como en dub el 12-19 */, emocion: 'esperanza', caracterAnadido: 'emocion', bancos: { organ: 'organ', chords: 'organ', keys: 'trumpet', brass: 'trombone' }, intencion: 'hipnotica',      subgenre: 'roots',      lead: 'organ', leadsAfines: ['rhodes'],          bpm: [0.00, 0.30], energy: 0.86, intensity: 0.88, progression: 'reggaeTwo', golpe: { pasos: [2, 6, 10, 14], dur: 0.5 }, bassBank: 'bass-finger-kar' /* 11-21, juez de caras: sin banco caía en el bajo apagado (suelo Do2) y la línea subía una octava: 57 % en su registro (pide 28-45 en ≥80 %), como one-drop y dancehall el 11-20 */ },
      { name: 'one-drop', emocion: 'serenidad', caracterAnadido: 'emocion', bancos: { chords: 'harmonium', keys: 'guitar-electric-jazz', brass: 'trumpet' }, bassBank: 'bass-finger-kar' /* 11-20, juez de caras: como dancehall, el bajo apagado del mapa empieza en Do2 y plegaba la línea una octava arriba */, intencion: 'intima',   subgenre: 'roots',      lead: 'organ', leadsAfines: ['rhodes'],          bpm: [0.10, 0.40], energy: 0.92, intensity: 0.92, progression: 'reggaeOne', golpe: { pasos: [6, 14], dur: 0.6 } },
      { name: 'dub', bancos: { organ: 'organ', chords: 'organ', keys: 'clavinet', brass: 'trombone', guitar_rhythm: 'guitar-electric-jazz' }, bassBank: 'bass-finger-kar' /* 11-20, juez de caras: como dancehall, el bajo apagado del mapa empieza en Do2 y plegaba la línea una octava arriba */, intencion: 'hipnotica',        subgenre: 'dub',        lead: 'organ', leadsAfines: ['rhodes'],          bpm: [0.05, 0.35], energy: 0.80, intensity: 0.84, progression: 'dubVamp', esVamp: true, progresionesDeBanda: { verse: [[0, 0, 5, 0], [0, 10, 0, 10], [0, 5, 0, 5]], chorus: [[0, 10, 0, 10], [0, 5, 0, 5]], bridge: [[0, 0, 0, 0], [0, 10, 0, 10]] } /* 12-19, juez de caras: su carta pide un vamp de 1-2 acordes por sección y sonaban 3-4 raíces; reggae es banda y dubVamp era decorativa: manda CHORD_PROGRESSIONS (con el i-bVII-bVI-bVII militante y el I-IV-V del lovers). Aquí solo vamps; esVamp quita el acorde-momento y la cadencia formal */, golpe: { pasos: [6, 14], dur: 1.2 } },
      { name: 'rockers', bancos: { organ: 'organ', chords: 'organ', keys: 'clavinet', brass: 'trumpet' }, bassBank: 'bass-finger-kar', intencion: 'festiva',    subgenre: 'rockers',    lead: 'guitar-electric', leadsAfines: ['organ'], bpm: [0.30, 0.62], energy: 1.02, intensity: 1.02, progression: 'reggaeTwo', golpe: { pasos: [2, 6, 10, 14], dur: 0.35 } },
      { name: 'steppers', remateDeFrase: 'steppers' /* 12-25, juez: el bajo cerraba igual todas las frases */, bancos: { organ: 'organ', chords: 'organ', keys: 'trumpet', brass: 'sax-tenor' }, bassBank: 'bass-finger-kar', intencion: 'festiva',   subgenre: 'steppers',   lead: 'organ', leadsAfines: ['trumpet'],          bpm: [0.35, 0.68], energy: 1.08, intensity: 1.06, progression: 'reggaeThree', golpe: { pasos: [2, 4, 6, 10, 12, 14], dur: 0.35 } },
      // rocksteady/lovers (2026-09-01): al doo-wop jamaicano (rocksteadySoul I-vi-IV-V,
      // doo-wop jamaicano) — antes compartían las mismas 3 claves que el resto de la familia.
      { name: 'rocksteady', bancos: { chords: 'rhodes', keys: 'guitar-electric-jazz', brass: 'trombone' }, bassBank: 'bass-finger-kar', intencion: 'intima', subgenre: 'rocksteady', lead: 'rhodes', leadsAfines: ['organ'],         bpm: [0.20, 0.50], energy: 0.96, intensity: 0.96, progression: 'rocksteadySoul', golpe: { pasos: [2, 10], dur: 0.9 } },
      { name: 'lovers', emocion: 'amor', caracterAnadido: 'emocion', bancos: { chords: 'rhodes', keys: 'fm-epiano', brass: 'sax' }, intencion: 'intima', septima: true,     subgenre: 'lovers',     lead: 'rhodes', leadsAfines: ['organ'],         bpm: [0.25, 0.55], energy: 0.94, intensity: 0.94, progression: 'rocksteadySoul', golpe: { pasos: [2, 6, 10, 14], dur: 0.8 } },
      { name: 'dancehall', bancos: { organ: 'organ', chords: 'organ', keys: 'supersaw', brass: 'trumpet-stac' }, bassBank: 'bass-finger-kar' /* 11-20, juez de caras: sin banco propio caía en el bajo apagado del mapa, que empieza en Do2 (36), y la línea se plegaba una octava arriba (39-51, 47 % en el registro de su carta); el de sus hermanas baja a Mi1 */, intencion: 'festiva',  subgenre: 'dancehall',  lead: 'organ', leadsAfines: ['rhodes'],          bpm: [0.55, 0.95], energy: 1.12, intensity: 1.10, progression: 'reggaeTwo', golpe: { pasos: [2, 5, 10, 13], dur: 0.4 } },
      { name: 'nyabinghi', esVamp: true, progresionesDeBanda: { verse: [[0, 0, 0, 0], [0, 0, 5, 0]], chorus: [[0, 5, 0, 5], [0, 0, 5, 5]], bridge: [[0, 0, 0, 0]] } /* 12-25, juez de caras: su carta, cantos de uno o dos acordes o bordón; sonaban 3-4 raíces por sección */, bancos: { chords: 'harmonium', keys: 'guitar-acoustic-steel', brass: 'trombone' }, intencion: 'hipnotica',  subgenre: 'nyabinghi',  lead: 'trumpet', leadsAfines: ['organ'],        bpm: [0.05, 0.30], energy: 0.84, intensity: 0.88, progression: 'modal', golpe: { pasos: [2, 10], dur: 1.4 } },
    ],
    // DUB 🎚 (2026-12-14, el usuario: «¿cómo sería un género dub?» → «dale»). Género VIRTUAL sobre reggae (setter →
    // 'reggae' + autoComposerDubMode; poolDeCarasDelGeneroVivo le da estas). La canción es el riddim casi quieto; lo
    // que cambia lo hace el TÉCNICO DE DUB (src/audio/tecnico-de-dub.js): calla y devuelve pistas, lanza golpes al eco,
    // muelle, filtro y sirena. Aquí solo la base: lenta, el bajo delante, poca melodía.
    //   · roots-dub: one drop (bombo y caja juntos en el 3, el charles con hueco de la rama `dub` de reggae-idiom),
    //     órgano del bubble, skank, trombón y un vamp casi quieto.
    //   · steppers-dub: el sound system inglés — bombo a negras, menor, más oscuro, metal de trompeta en eco.
    dubFamily: [
      { name: 'roots-dub', bancos: { organ: 'organ', chords: 'organ', keys: 'clavinet', brass: 'trombone', guitar_rhythm: 'guitar-electric-jazz' }, bassBank: 'bass-finger-kar', intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'emocion', subgenre: 'dub', lead: 'organ', leadsAfines: ['trombone'], tempoPropio: { min: 68, max: 78 }, bpm: [0.0, 1.0], energy: 0.82, intensity: 0.86, progression: 'dubVamp', golpe: { pasos: [6, 14], dur: 1.2 } },
      { name: 'steppers-dub', scale: 'minor', bancos: { organ: 'organ', chords: 'organ', keys: 'clavinet', brass: 'trumpet', guitar_rhythm: 'guitar-electric-jazz' }, bassBank: 'bass-finger-kar', intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'emocion', subgenre: 'steppers', lead: 'trumpet', leadsAfines: ['organ'], tempoPropio: { min: 72, max: 82 }, bpm: [0.0, 1.0], energy: 0.96, intensity: 0.96, progression: 'dubVamp', golpe: { pasos: [2, 6, 10, 14], dur: 0.35 } },
    ],
    // SKA — las tres olas + rocksteady (el puente ska→reggae). Más rápido que el reggae, con
    // walking bass y la SECCIÓN DE VIENTOS al frente (skatalites). `subgenre` ska1/ska2/ska3
    // marca la ola (1ª jamaicana, 2-tone inglés, ska-punk 3ª ola) para batería y vientos.
    // Progresiones PROPIAS del ska (2026-07-13): skaClassic (I-IV-V-IV, la primera ola) y
    // skaMajor (I-ii-IV-V, jazzy de vientos) en las caras mayores; minor en 2-tone/ska-punk (más oscuras).
    skaFamily: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      // EL SKA DE LA PRIMERA OLA, MÁS PAUSADO (2026-10-29, cartas de idioma): la batería cuenta a la negra (caja en 4 y 12),
      // y a 148-170 eso es tempo de 2 Tone. Jamaicano, el de la primera ola y ska-jazz bajan a 128-142; el rocksteady, a 83-89 (su
      // tempo real es 76-100: a 140 era ska con otro nombre). two-tone y ska-punk ya estaban en el suyo.
      { name: 'ska-jamaican', bassBank: 'upright-bass', intencion: 'festiva',  subgenre: 'ska1',       lead: 'trumpet', leadsAfines: ['sax'],  bpm: [0.55, 0.90], tempoPropio: { min: 110, max: 135 } /* 11-13, juez de caras: su carta */, energy: 1.16, intensity: 1.12, progression: 'skaClassic', golpe: { pasos: [1, 3, 5, 7, 9, 11, 13, 15], dur: 0.4 } },
      { name: 'skatalites', bassBank: 'upright-bass', intencion: 'festiva',    subgenre: 'ska1',       lead: 'sax', leadsAfines: ['trumpet'],      bpm: [0.50, 0.85], tempoPropio: { min: 115, max: 140 }, energy: 1.14, intensity: 1.10, progression: 'skaMajor', golpe: { pasos: [3, 7, 11, 15], dur: 0.5 } },
      { name: 'ska-jazz', septima: true /* 11-25, juez: su carta pide acordes de 7.ª (estándares de jazz); el chank y el órgano daban tríadas */, emocion: 'alegria', caracterAnadido: 'emocion', bassBank: 'upright-bass', intencion: 'neutra',      subgenre: 'ska1',       lead: 'trombone', leadsAfines: ['sax'], bpm: [0.45, 0.80], tempoPropio: { min: 115, max: 145 }, energy: 1.08, intensity: 1.06, progression: 'skaMajor', golpe: { pasos: [3, 6, 11, 14], dur: 0.55 } },
      // two-tone → skaTwoTone (2026-09-01): el descenso andaluz i-bVII-bVI-V es LA firma
      // armónica del ska 2-tone; 'minor' genérico lo dejaba sin ella (ska-punk lo conserva).
      { name: 'two-tone', planDeCapas: PLAN_DE_LA_ESTROFA_DEL_SKA, bassBank: 'bass-pick-kar', intencion: 'festiva',      subgenre: 'ska2',       lead: 'organ', leadsAfines: ['trumpet'],    bpm: [0.65, 1.00], energy: 1.20, intensity: 1.14, progression: 'skaTwoTone', golpe: { pasos: [1, 3, 5, 7, 9, 11, 13, 15], dur: 0.3 } },
      { name: 'ska-punk', intencion: 'visceral',      subgenre: 'ska3',       lead: 'sax', leadsAfines: ['trumpet'],      bpm: [0.80, 1.00], energy: 1.26, intensity: 1.18, progression: 'minor', golpe: { pasos: [1, 3, 5, 7, 9, 11, 13, 15], dur: 0.25 } },
      { name: 'rocksteady-ska', bassBank: 'bass-finger-kar', intencion: 'intima', subgenre: 'rocksteady', lead: 'organ', leadsAfines: ['sax'],   bpm: [0.30, 0.55], tempoPropio: { min: 76, max: 100 }, energy: 1.00, intensity: 1.00, progression: 'skaClassic', golpe: { pasos: [3, 7, 11, 15], dur: 0.8 } },
    ],
    pop: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'balada', emocion: 'amor', caracterAnadido: 'emocion', bassBank: 'bass-finger-kar', intencion: 'intima', bpm: [0.20, 0.80], tempoPropio: { min: 60, max: 80 }, energy: 0.80, intensity: 0.82, progression: 'minor' },
      { name: 'radio', bassBank: 'bass-finger-kar', intencion: 'festiva',  bpm: [0.35, 0.70], energy: 1.00, intensity: 1.00, progression: 'pop' },
      { name: 'dance', remateDeFrase: 'disco-octavas' /* 12-25, juez: el bajo no estrenaba nada en 35 compases */, drumVariant: 'cuatro-al-suelo' /* 11-13, juez de caras: la batería de su carta */, tempoPropio: { min: 118, max: 128 } /* 11-13, juez de caras: su carta */, bassBank: 'bass-electric-slap', intencion: 'festiva',  bpm: [0.65, 1.00], energy: 1.12, intensity: 1.10, progression: 'disco' },
      { name: 'synthpop', tempoPropio: { min: 110, max: 135 } /* 11-14, juez de caras: su carta */, intencion: 'festiva', bpm: [0.45, 0.80], energy: 1.06, intensity: 1.04, progression: 'uplifting' }, // brillo 80s, estribillo que sube
      { name: 'indie', emocion: 'nostalgia', caracterAnadido: 'emocion', bassBank: 'bass-pick-kar', intencion: 'neutra',    bpm: [0.30, 0.60], energy: 0.92, intensity: 0.90, progression: 'modal' },     // menos pulido, más aire
      { name: 'nocturno', scale: 'minor', dominanteDeLaCadencia: 10 /* 12-25, juez de caras: la cadencia formal por el V metía la quinta raíz (carta: ≤4); cierra por su bVII, que ya está en la rueda */, progresionesDeBanda: { verse: [[0, 8, 3, 10], [0, 8, 0, 8]], chorus: [[0, 8, 3, 10], [8, 10, 0, 0]], bridge: [[8, 8, 10, 10], [3, 10, 8, 8]], prechorus: [[8, 8, 10, 10], [3, 3, 10, 10]] }, acordesSinSustituir: true /* 12-06, juez de caras: su carta, menor con i-VI-III-VII o dos acordes; salía pentatónica y con cinco raíces */, emocion: 'misterio', caracterAnadido: 'emocion', bassBank: 'bass-electric-muted', intencion: 'intima', bpm: [0.15, 0.45], energy: 0.86, intensity: 0.88, progression: 'ethereal' },  // pop de madrugada
    ],
    dark: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
    // CARA CON CARÁCTER COMPLETO (09-09, "repasar y enriquecer dark"): las seis caras solo
    // se distinguían por tempo, energía y progresión; emoción, escala y timbre del lead
    // salían del sorteo del género, iguales para todas — por eso "dark es techno con menos
    // notas". Ahora cada cara fija, como las de órbita: su EMOCIÓN (vocabulario del
    // EmotionDirector: hipnotico/himno/lamento/nostalgia), su ESCALA (pin, manda sobre el
    // pool: el frigio para el rito, la húngara para la tensión, la armónica para la marcha)
    // y su PALETA DE LEAD (leadPool: la marcha grita con hoover, el vacío murmura con
    // darkpad). El bajo sigue siendo el infernalbass del mapa: es la identidad del género.
      // EL BAJO DE CADA CARA (2026-12-18, «siempre los mismos»): dark sonaba infernalbass en 10 de 10 canciones. Cada cara un
      // grave oscuro (sub de cama, infernal, reese, growl de tabla vocal en la espectral) y `bajosAfines` para cuando vuelve.
      { name: 'ritual', planDeCapas: { intro: { off: ['lead', 'strings', 'chords'], spotlight: 'pad' }, groove: { off: ['lead', 'strings'], spotlight: 'pad' }, build: { off: ['lead'], spotlight: 'strings' }, break: { off: ['lead', 'strings', 'chords'], spotlight: 'pad' }, peak: { off: [], spotlight: 'pad' }, outro: { off: ['lead', 'strings', 'chords'], spotlight: 'pad' } } /* 12-26, juez: el zumbido, que es su firma, callaba en toda la subida y la mitad del pico (55-60 % de compases). Aquí no para nunca y la canción crece por capas encima */, bassBank: 'sub', bajosAfines: ['infernalbass', 'reese'], droneTenido: true /* 12-06, juez de caras: su carta, drone grave sostenido como cama; en el pico el pad se partía en dos golpes */, bancos: { instrument: 'industrial-stab' }, hermanos: { instrument: ['fm-metal'] } /* 11-17, censo de motores: las seis caras eran sustractivo 100 %; el tañido de FM es tan oscuro como el stab (236 Hz frente a 223) */, tempoPropio: { min: 128, max: 132 } /* 12-12: dark es techno oscuro de nave (antes 90-100, carta del ritual lento) */, intencion: 'hipnotica', emocion: 'hipnotico', scale: 'phrygian', leadPool: ['distorted', 'acid', 'industrial-stab'],   // sin darkpad (09-15): con pad y chords ya oscuros, un lead de darkpad era la TERCERA capa del mismo banco — el fuelle de acordeón que se oía. El acid murmura igual de bajo pero con otra envolvente
        subgenre: 'dark', drumVariant: ['ritoDeTambores', 'ritoProcesion'], bpm: [0.00, 0.35], energy: 0.85, intensity: 0.88, progression: 'terrorFrigio' /* 12-13, era 'drone' */ },       // witchy/ritual: delay y cola, el b2 del rito. 10-30 (gemela de vacío a 0,08): lo separa su percusión, el tambor en 3-3-2 con piel y cascabel (el drone ya es su progresión; fijar el pad lo dejaba con timbre 0,00)
      { name: 'industrial', bassBank: 'infernalbass', bajosAfines: ['wt-growl', 'reese'], bomboDb: -7 /* 12-13, contra techno oscuro: su bombo (el único de dark saturado del todo) sonaba 6,6 dB sobre el de ritual y llenaba de 63 Hz el hueco entre golpes; −7: dinámica 7,5 → 8,6, agudos en rango */, planDeCapas: PLAN_DEL_INDUSTRIAL_OSCURO, bancos: { instrument: 'industrial-stab' }, hermanos: { instrument: ['fm-metal', 'wt-metal'] }, tempoPropio: { min: 132, max: 138 } /* 12-12: dark es techno oscuro de nave (antes 100-115) */, intencion: 'visceral', emocion: 'himno', scale: 'minor', leadPool: ['industrial-stab', 'hoover', 'distorted'],
        subgenre: 'dark', drumVariant: ['fabrica', 'prensa', 'tensionCreciente'], bpm: [0.40, 0.80], energy: 1.05, intensity: 1.08, progression: 'industrial' },  // EBM/industrial: seco y comprimido, el stab manda. 10-30 (gemela de marcha): la fábrica, charles de chapa en semicorcheas y el kit industrial (KIT_POR_RECETA)
      { name: 'tenso', bassBank: 'reese', bajosAfines: ['infernalbass', 'sub'], bancos: { instrument: 'industrial-stab' }, hermanos: { instrument: ['fm-metal'] }, intencion: 'hipnotica', emocion: 'hipnotico', scale: 'hungarian', leadPool: ['acid', 'distorted', 'industrial-stab'],
        subgenre: 'dark', bpm: [0.25, 0.60], energy: 0.95, intensity: 1.00, progression: 'terrorTritono' /* 12-13, era 'tension' */ },     // la 2ª aumentada húngara: tensión que no resuelve
      { name: 'vacio', bassBank: 'sub', bajosAfines: ['reese', 'wt-growl'], bancos: { pad: 'darkpad' }, hermanos: { pad: ['wt-pad-oscuro'] } /* 11-17: el colchón de tabla de ondas se mueve por dentro; el darkpad es inmóvil */, intencion: 'intima', emocion: 'lamento', scale: 'phrygian', leadPool: ['darkpad', 'distorted'],
        subgenre: 'dark', drumVariant: ['golpesAislados', 'pulsoOscuro', 'variantA'], bpm: [0.00, 0.25], energy: 0.75, intensity: 0.80, progression: 'terrorSemitono' /* 12-13, era 'ambient' (I-iii-vi-IV, de mayor) */ },      // dark-ambient: el espacio como amenaza. 10-30 (gemela de ritual): solo las baterías que dejan hueco, y un bombo seco con la palmada en la sala
      { name: 'marcha', bassBank: 'infernalbass', bajosAfines: ['reese', 'sub'], bancos: { instrument: 'industrial-stab' }, hermanos: { instrument: ['fm-metal', 'wt-metal'] }, tempoPropio: { min: 130, max: 136 } /* 12-12: antes 105-120 */ /* 11-12, juez: carta de la marcha */, intencion: 'visceral', emocion: 'himno', scale: 'harmonicMinor', leadPool: ['hoover', 'industrial-stab', 'distorted'],
        subgenre: 'dark', drumVariant: ['marchaMilitar', 'marchaRedoble'], bpm: [0.50, 0.85], energy: 1.12, intensity: 1.14, progression: 'terrorSensible' /* 12-13, era 'industrialHard' (i-bII, y el bII no está en la menor armónica) */ }, // maquinaria en avance, la sensible de la armónica empuja. 10-30 (gemela de industrial): el pulso militar, caja de desfile acústica
      { name: 'espectral', bassBank: 'wt-growl', bajosAfines: ['sub', 'infernalbass'], intencion: 'intima', emocion: 'nostalgia', scale: 'harmonicMinor' /* 12-13, era dórica: su sexta mayor daba nostalgia, no amenaza */, leadPool: ['darkpad', 'distorted', 'dark-chord'],
        subgenre: 'dark', drumVariant: ['golpesAislados', 'pulsoOscuro'] /* 11-19, juez de caras: su carta pide batería casi ausente (charles ≤4) y le tocaba la sorteada, 7; 12-14: la variantA pasó a charles cada tres (6 golpes) → pulsoOscuro */, bpm: [0.15, 0.45], energy: 0.88, intensity: 0.94, progression: 'terrorSensible' /* 12-13, era 'ethereal' (I-V-vi-iii, la del pop: de ahí que sonara alegre) */ },     // cinematic/darkwave: reverb larga, la 6ª mayor del dórico = melancolía, no duelo
    ],
    mixed: [
      { name: 'abierta',  bpm: [0.25, 0.75], energy: 1.00, intensity: 1.00 },
      { name: 'oscura', intencion: 'intima', emocion: 'misterio', caracterAnadido: 'intencion,emocion',   bpm: [0.10, 0.50], energy: 0.90, intensity: 0.95, progression: 'minor' },
      { name: 'luminosa', intencion: 'festiva', emocion: 'alegria', caracterAnadido: 'intencion,emocion', bpm: [0.45, 0.90], energy: 1.08, intensity: 1.05, progression: 'pop' },
      { name: 'groovy', swing: 0.47 /* 11-13, juez de caras: la batería de su carta */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bpm: [0.35, 0.70], energy: 1.02, intensity: 1.00, progression: 'soulfulHouse' },
      { name: 'epica', intencion: 'epica', emocion: 'himno', caracterAnadido: 'intencion,emocion',  bpm: [0.50, 0.90], energy: 1.10, intensity: 1.10, progression: 'epic' },
    ],
    // ASIANDUB: era el ÚNICO género sin familia de recetas (estructura idéntica toda
    // canción). Dub de raíz con color de Asia oriental: del incienso al soundsystem.
    // BANCO DE BAJO EXPLÍCITO (07-27, "se cuela el bajo palero"): ninguna receta de asiandub
    // fijaba bassBank, así que el bajo se quedaba con el banco del género ANTERIOR — si venías
    // de flamenco entraba su contrabajo. Es la misma clase de arrastre que las velocities de
    // percusión (r300): lo que no se fija explícitamente, se hereda.
    // EL BAJO DE DUB (2026-08-05): las tres recetas fijaban bassBank 'bass-electric' —
    // un bajo a dedo con ataque — y eso PISA la declaración del mapa de instrumentos.
    // El dub vive de un sub redondo que sostiene bajo el eco. Es la tercera vez que este
    // patrón muerde: la receta gana al mapa y nadie mira las dos juntas.
    // ASIA 🏯 (2026-11-09, el usuario: «tradicional, género con caras»; solo Asia oriental y sudeste, la India sigue en
    // `indian`). Género VIRTUAL sobre world (los lookups ven world; poolDeCarasDelGeneroVivo le da estas). Cada cara trae
    // su tempo, su escala, sus bancos (muestras CC0 de scripts/ingest/asia/) y su percusión; sin bajo ni colchón (plan
    // de capas `asia`). Lo que no cabe en tablas —tónica del gamelan, peking, kotekan, ciclos de gongs— está en
    // asia-idioma.js. Todas `subgenre: 'asia-…'` y `timbresFijos`: el timbre ES la cara.
    //   · sankyoku (Japón): la cámara de koto y shakuhachi. Gayageum grabado de cítara (el koto de muestras no existe en
    //     CC0; su pariente coreano sí), la flauta recta de shakuhachi con su meri, in-sen, lento, sin percusión.
    //   · matsuri (Japón): la fiesta. Dizi de shinobue; o-daiko, shime y kane los toca AsiaIdioma (parches); escala yo.
    //   · sizhu (China): seda y bambú de Jiangnan. Erhu (o dizi, por vueltas) con el dan tranh de guzheng en heterofonía
    //     y la tablilla del director; pentatónica, deslizado del erhu.
    //   · luogu (China): tambores y gongs de la danza del león. Dizi chillón por encima, dagu, gong grande y platillos.
    //   · sanjo (Corea): el gayageum solo con el janggu; gyemyeonjo (pentatónica menor). Se toca por MOVIMIENTOS, de lento
    //     a vivo (`movimientos`: factor de tempo por fase, TempoQueRespira): tempoPropio es el del movimiento medio.
    //   · gamelan-jawa (Java): saron y demung en pelog con su peking y el ciclo de gongs; tónica fija en Re.
    //   · kebyar (Bali): gangsa con kotekan, kempli, gong, ceng-ceng y angsel; selisir con tónica fija en Re#.
    asiaFamily: [
      { name: 'sankyoku', subgenre: 'asia-japon', scale: 'japanese', tempoPropio: { min: 58, max: 72 }, drumVariant: 'asiaSinPercusion', intencion: 'intima', emocion: 'serenidad', calma: true, meri: true, heterofonia: true, timbresFijos: true, bancos: { lead: 'gayageum', instrument: 'transverse-flute-recta' }, banda: ['lead', 'instrument'], atmosfera: { elements: ['wind'], range: [0.06, 0.2], oneShots: ['stream', 'crickets'] }, bpm: [0.0, 1.0], energy: 0.78, intensity: 0.8, progression: 'bordon', bassBank: 'upright-bass' },
      { name: 'matsuri', cantaPorGrados: true /* 12-27, juez: SALTARINA, 49 % de paso */, subgenre: 'asia-japon', scale: 'yo', tempoPropio: { min: 112, max: 132 }, drumVariant: 'asiaSinPercusion', percusion: 'kane-matsuri', intencion: 'festiva', emocion: 'alegria', heterofonia: true, timbresFijos: true, bancos: { lead: 'dizi', instrument: 'transverse-flute-recta' }, banda: ['lead', 'instrument'], bpm: [0.0, 1.0], energy: 1.14, intensity: 1.1, progression: 'bordon', bassBank: 'upright-bass' },
      { name: 'sizhu', subgenre: 'asia-china', scale: 'pentatonic', tempoPropio: { min: 72, max: 92 }, drumVariant: 'asiaSinPercusion', percusion: 'ban-sizhu', intencion: 'intima', emocion: 'nostalgia', heterofonia: true, deslizHasta: 4, timbresFijos: true, lead: 'erhu', leadsAfines: ['dizi'], bancos: { instrument: 'dantranh' }, banda: ['lead', 'instrument'], bpm: [0.0, 1.0], energy: 0.9, intensity: 0.9, progression: 'bordon', bassBank: 'upright-bass' },
      { name: 'luogu', subgenre: 'asia-china', scale: 'pentatonic', tempoPropio: { min: 120, max: 144 }, drumVariant: 'asiaSinPercusion', percusion: 'luogu', intencion: 'festiva', emocion: 'euforia', timbresFijos: true, bancos: { lead: 'dizi' }, banda: ['lead'], planDeCapas: { intro: { off: ['bass', 'pad', 'chords', 'instrument'] }, groove: { off: ['bass', 'pad', 'chords', 'instrument'] }, build: { off: ['bass', 'pad', 'chords', 'instrument'] }, break: { off: ['bass', 'pad', 'chords', 'instrument'] }, peak: { off: ['bass', 'pad', 'chords', 'instrument'] }, outro: { off: ['bass', 'pad', 'chords', 'instrument'] } }, bpm: [0.0, 1.0], energy: 1.2, intensity: 1.16, progression: 'bordon', bassBank: 'upright-bass' },
      { name: 'sanjo', subgenre: 'asia-corea', scale: 'minorPentatonic', tempoPropio: { min: 84, max: 104 }, drumVariant: 'asiaSinPercusion', percusion: 'janggu', movimientos: { intro: 0.72, groove: 1, build: 1.1, peak: 1.24, outro: 0.8 }, intencion: 'intima', emocion: 'lamento', timbresFijos: true, bancos: { lead: 'gayageum' }, banda: ['lead'], planDeCapas: { intro: { off: ['bass', 'pad', 'chords', 'instrument'] }, groove: { off: ['bass', 'pad', 'chords', 'instrument'] }, build: { off: ['bass', 'pad', 'chords', 'instrument'] }, break: { off: ['bass', 'pad', 'chords', 'instrument'] }, peak: { off: ['bass', 'pad', 'chords', 'instrument'] }, outro: { off: ['bass', 'pad', 'chords', 'instrument'] } }, bpm: [0.0, 1.0], energy: 0.96, intensity: 0.96, progression: 'bordon', bassBank: 'upright-bass' },
      { name: 'gamelan-jawa', subgenre: 'asia-java', scale: 'pelog', tonicaFija: 2, tempoPropio: { min: 60, max: 76 }, drumVariant: 'asiaSinPercusion', percusion: 'colotomico-jawa', intencion: 'hipnotica', emocion: 'serenidad', calma: true, heterofonia: true, timbresFijos: true, bancos: { lead: 'saron-pelog', instrument: 'saron-pelog' }, banda: ['lead', 'instrument'], bpm: [0.0, 1.0], energy: 0.86, intensity: 0.86, progression: 'bordon', bassBank: 'upright-bass' },
      { name: 'kebyar', subgenre: 'asia-bali', scale: 'selisir', tonicaFija: 3, tempoPropio: { min: 120, max: 148 }, drumVariant: 'asiaSinPercusion', percusion: 'colotomico-bali', intencion: 'festiva', emocion: 'osadia', heterofonia: true, timbresFijos: true, bancos: { lead: 'gangsa', instrument: 'gangsa' }, banda: ['lead', 'instrument'], bpm: [0.0, 1.0], energy: 1.18, intensity: 1.16, progression: 'bordon', bassBank: 'upright-bass' },
    ],
    asiandubFamily: [
    // PALETA POR CARA (2026-09-16, censo): siete caras, un timbre — todas con el sitar al frente.
    //   · meditacion → TANPURA (`cuerda-tanpura-voz`): el drone con el que se medita en la India.
    //   · templo → armonio; bazar → CLARINETE, el klarnet del fasıl turco.
    //   · bhangra-dub → saz en la CUERDA; raga-dub → sitar por modelo físico.
    // Dos intentos cayeron por tesitura y los cazaron check:atril y check:instrumentos: el
    // atril del `lead` es 60-79 y NO llegan el oud (38-74), el saz (43-64) ni el qanun (68-92).
    // De ahí el clarinete (50-96) y el saz movido a `strings`. Antes de dar paleta a un lead,
    // cruzar la tesitura del banco con su atril.
    // UN SOLISTA POR CARA (2026-10-22, `npm run variedad`: MISMO-SOLISTA, el sitar en las cuatro canciones —desde el
    // sitar de cuerda, toda cara sin solista propio caía en él—). Atril 60-79 cruzado con cada banco: meditación →
    // bansuri (la travesera sin bucle, 59-97) sobre la tanpura; templo → dan tranh (60-85), la cítara del eco largo;
    // bhangra-dub → cuerda punteada aguda (oud físico) haciendo de tumbi; tabla-step → erhu (62-81) como sarangi, y
    // sus cuerdas pasan al cello para no doblarlo. El sitar se queda en steppers y raga-dub. Knob: CARAS_CON_PALETA. PALETA POR CARTA (10-30, auditoria-de-caras: 6 RIGIDA, meditación≈raga-dub, y la tanpura cedía el pad a harmonium/wt-pad en 2 de 3 canciones): meditación y templo `timbresFijos` (tanpura y armonio SON la cara); bazar con saz y qanun (fasıl), bhangra con armonio en el contratiempo y algoza, sin saz; steppers con el violín del dub cinematográfico (era gemela de bhangra) y su sitar declarado (instrument saca la flauta recta del sorteo del solista y se la daba); tabla-step con cuerdas de orquesta (dub de Bombay), no stab, y sitar de segunda voz; raga-dub con viola y violín de sarangi.

      { name: 'meditacion', ligaLasTerceras: true, tempoPropio: { min: 72, max: 92 } /* 11-18, juez de caras: su carta pide 60-95; con la franja del género caía fuera */, intencion: 'intima', emocion: 'serenidad', caracterAnadido: 'intencion,emocion', bancos: { pad: 'cuerda-tanpura-voz', lead: 'transverse-flute-recta', chords: 'wt-pad-vocal', strings: 'cello', instrument: 'qanun' }, timbresFijos: true, bpm: [0.00, 0.30], energy: 0.78, intensity: 0.80, progression: 'bordon', bassBank: 'sub' },   // cuenco e incienso, casi quieto
      { name: 'templo', drumVariant: 'halftimeTabla' /* 11-30, juez de caras: su carta, pulso lento con bombo blando en 0 y 10 */, intencion: 'hipnotica', emocion: 'asombro', caracterAnadido: 'intencion,emocion', bancos: { pad: 'harmonium', lead: 'dantranh', chords: 'darkpad', strings: 'violin', instrument: 'flute' }, timbresFijos: true, bpm: [0.20, 0.50], energy: 0.92, intensity: 0.92, progression: 'bordon', bassBank: 'sub' }, // dub espacioso, eco largo · 10-25 'ambient' → 'drone' («suena fatal y desafinado»): I-iii-vi-IV (mayor) en escala árabe/frigia y sobre la tanpura, que no se mueve, chocaba contra el bordón
      { name: 'steppers', bomboANegras: true, drumVariant: 'steppersDub' /* 11-20, juez de caras: su carta pide bombo a negras con la caja en el 3 y la cara sorteaba one-drop o medio tiempo (0 % de compases) */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', bancos: { lead: 'sitar', pad: 'darkpad', chords: 'organ', strings: 'cello', instrument: 'violin' }, bpm: [0.45, 0.80], energy: 1.05, intensity: 1.05, progression: 'modal', bassBank: 'sub' },   // el soundsystem marcha
      { name: 'bazar', respondeEnElGrave: true /* 12-27, juez (tres canciones): su carta pide una novena y daba 5-11 semitonos; frase-bajo-el-techo.js */, scale: 'arabic' /* 12-05, su carta: hijaz; es la escala del motor con la 2.ª bemol y la 3.ª mayor */, drumVariant: 'maqsumDarbuka' /* 12-05, su carta: maqsum */, intencion: 'festiva', emocion: 'osadia', caracterAnadido: 'intencion,emocion', bancos: { lead: 'clarinet', pad: 'wt-pad-oscuro', chords: 'saz', strings: 'viola', instrument: 'qanun' }, bpm: [0.50, 0.85], energy: 1.10, intensity: 1.06, progression: 'tension', bassBank: 'sub' }, // denso, bullicioso, percusivo
      // AMPLIACIÓN 2026-08-30.
      { name: 'bhangra-dub', solista: 'tumbi' /* 12-26, juez de caras: su gancho de un compás en notas cortas, idiomas-de-mundo.js */, scale: 'mixolydian' /* 11-30, juez de caras: su carta, bordón mixolidio o menor; salía frigio */, swing: 0.40 /* 11-14, juez de caras: el shuffle de su carta */, drumVariant: 'chaalDhol' /* 11-16: el grave en el tiempo */, bancos: { strings: 'violin', lead: 'cuerda-oud', pad: 'pad', chords: 'harmonium', instrument: 'transverse-flute-recta' }, intencion: 'festiva', emocion: 'danza', subgenre: 'asiandub', bpm: [0.50, 0.78], energy: 1.10, intensity: 1.04, progression: 'reggaeTwo', bassBank: 'sub' },           // el dhol punjabi sobre el bajo dub
      { name: 'tabla-step', ultimaVuelta: ['espejo', 'desplazada'], pistasDeLaUltimaVuelta: ['lead'], laBlancaCamina: true, ultimaVueltaDelBajo: ['mover', 'fantasma', 'color'] /* 12-26, juez: el erhu reciclaba 32 compases en una canción y el sub 40 en otra */, cantaPorGrados: true, fraseo: 'sostenido' /* 11-30, juez de caras: su carta pide notas largas (≥4 pasos en la mitad o más) */, drumVariant: 'halftimeTabla' /* 11-30, juez de caras: su carta, tabla sobre un bombo a medio tiempo (0 y 10) */, emocion: 'danza', caracterAnadido: 'emocion', intencion: 'hipnotica', subgenre: 'asiandub', bancos: { lead: 'erhu', instrument: 'sitar', strings: 'cello', pad: 'wt-pad-pulso', chords: 'strings-ensemble' }, bpm: [0.35, 0.62], energy: 1.00, intensity: 0.96, progression: 'modal', bassBank: 'sub' },                                // la tabla contra la caja de ritmos
      { name: 'raga-dub', variantesDeBateria: ['dubOneDrop', 'steppersDub'] /* 12-18, juez de caras: su carta pide one-drop o rockers (bombo en el 3); la bolsa del género le daba el medio tiempo de tabla, con el bombo en el 10, en canciones enteras */, bancos: { lead: 'cuerda-sitar', pad: 'pad', chords: 'organ', strings: 'viola', instrument: 'violin' }, intencion: 'intima', emocion: 'asombro', subgenre: 'asiandub', bpm: [0.10, 0.38], energy: 0.86, intensity: 0.84, progression: 'drone', bassBank: 'sub' },                 // el bordón y el eco: casi meditativo
      // ASIA ORIENTAL EN EL DUB (2026-11-08, el usuario: «¿en asian dub hay algo de influencia oriental, china, nipona,
      // Vietnam?»). Casi nada: solo el dan tranh de templo y el erhu de tabla-step haciendo de sarangi; el koto por modelo
      // físico existía y no lo tocaba nadie. Dos caras con su escala propia, como bazar:
      //   · koto-dub → Japón: koto (cuerda pulsada, sin meend) sobre bordón, la flauta recta haciendo de shakuhachi
      //     (no el ney: es la panflauta GM que asiandub ya cambió el 10-22) y la escala japonesa (0 1 5 7 8).
      //   · pagoda → China: el erhu de solista (desliza: es lo suyo), el dan tranh de segunda voz como guzheng y la
      //     pentatónica mayor sobre bordón: con la progresión modal los acordes metían la 4.ª y la 7.ª que la escala
      //     evita (Do# y Sol en Re: 128 y 96 notas de acorde por canción) y se perdía el color.
      //   Las dos (11-08, «algo que añadirles»): `heterofonia` (la segunda voz dice la tonada del solista a su manera,
      //   melodico-secundario.js) y `percusion` en la pista strings (campana de templo / woodblock, percusion-de-genero.js).
      { name: 'koto-dub', scale: 'japanese', intencion: 'intima', emocion: 'serenidad', caracterAnadido: 'intencion,emocion', subgenre: 'asiandub', bancos: { lead: 'cuerda-koto', instrument: 'transverse-flute-recta', pad: 'wt-pad-vocal', chords: 'darkpad', strings: 'tubular-bells' }, percusion: 'campana-de-templo', heterofonia: true, meri: true, atmosfera: { elements: ['wind', 'rain'], range: [0.08, 0.26], oneShots: ['stream', 'brook', 'crickets', 'singing-bowl'] }, timbresFijos: true, bpm: [0.15, 0.45], energy: 0.90, intensity: 0.88, progression: 'bordon', bassBank: 'sub' },
      { name: 'pagoda', scale: 'pentatonic', intencion: 'festiva', emocion: 'esperanza', caracterAnadido: 'intencion,emocion', subgenre: 'asiandub', bancos: { lead: 'erhu', instrument: 'dantranh', pad: 'pad', chords: 'strings-ensemble', strings: 'xylophone' }, percusion: 'woodblock', heterofonia: true, deslizHasta: 4, atmosfera: { elements: ['wind'], range: [0.06, 0.22], oneShots: ['stream', 'sparrows', 'dove'] }, timbresFijos: true, bpm: [0.35, 0.65], energy: 1.00, intensity: 0.98, progression: 'bordon', bassBank: 'sub' },
      // · oan → Vietnam (11-08): el dan tranh de solista (en templo va sobre el armonio indio; aquí con lo suyo), la sáo
      //   de bambú haciendo la heterofonía con la flauta recta, el mõ del templo (woodblock) y el modo oán, el del lamento
      //   (pentatónica menor: su 4.ª y su 3.ª se cantan flexibles, que es lo que el dan tranh dobla después de pulsar).
      { name: 'oan', scale: 'minorPentatonic', intencion: 'intima', emocion: 'nostalgia', caracterAnadido: 'intencion,emocion', subgenre: 'asiandub', bancos: { lead: 'dantranh', instrument: 'transverse-flute-recta', pad: 'wt-pad-vocal', chords: 'darkpad', strings: 'xylophone' }, percusion: 'woodblock', heterofonia: true, atmosfera: { elements: ['rain', 'night'], range: [0.08, 0.28], oneShots: ['frogs', 'frogs-crickets', 'stream', 'koel'] }, timbresFijos: true, bpm: [0.15, 0.45], energy: 0.88, intensity: 0.86, progression: 'bordon', bassBank: 'sub' },
      // · tabla-jungle (11-08, «que algunas canciones salgan más cañeras: es muy lasai»): la única cara con empuje de
      //   verdad. Las diez van a 92-115 en dub; la carta lo apunta: el drum and bass con tabla va a 160-175. Break a 162-172
      //   (tablaJungle y su rodillo) con reese en vez de sub y, encima, la bansuri en notas TENIDAS (`fraseo: 'sostenido'`,
      //   el del adagio): a 165 una blanca dura lo que una corchea larga de dub y la flauta no corre. Así se evita lo del
      //   08-23 («muy rápido, los instrumentos estirados»): lo rápido es la batería, no la frase. El sitar en la 2.ª voz.
      { name: 'tabla-jungle', tempoPropio: { min: 162, max: 172 }, drumVariant: 'tablaJungle', cantaPorGrados: true, fraseo: 'sostenido', intencion: 'festiva', emocion: 'osadia', caracterAnadido: 'intencion,emocion', subgenre: 'asiandub', bancos: { lead: 'transverse-flute-recta', instrument: 'sitar', pad: 'wt-pad-oscuro', chords: 'darkpad', strings: 'cello' }, bpm: [0.20, 0.80], energy: 1.20, intensity: 1.16, progression: 'modal', bassBank: 'reese' },
    ],
    // JUNGLE (mandato 2026-07-09: variedad EMOCIONAL dentro del género —
    // emotivo, enérgico, oscuro y animado). Cinco caras del mismo break:
    // PALETA POR CARA (2026-10-21, censo: 4 de 6 clonadas, solo techstep tenía timbre). Knob: CARAS_CON_PALETA = false.
    // UN SONIDO POR CANCIÓN (2026-12-26, el usuario: «sigue con jungle, que es el que más se repite»): `hermanos` abre el
    // solista, el bajo de jumpup y las teclas a los timbres que la carta de cada cara deja libres. PENDIENTE DE OÍR.
    jungleFamily: [
    // INTENCIÓN POR CARA (2026-09-03, censo tras fusión: familia con caras heterogéneas y
    // ninguna intención → todas corrían con la del género). La intención manda rubato,
    // densidad y aspereza en el director artístico; una cara íntima no es una festiva.
      { name: 'atmospheric', septima: true /* 12-04, juez: acordes abiertos maj7/m9 de su carta */, estiloDeBajo: 'sostenido' /* 11-12, juez: el bajo de su carta */, variantesDeBateria: ['amenChop', 'thinkBreak', 'amenLigero'], /* 11-12, juez: la batería de su carta */ emocion: 'serenidad', caracterAnadido: 'emocion', lead: 'wt-lead', hermanosEnRotacion: true, hermanos: { lead: ['transverse-flute-recta', 'vibraphone', 'wt-pluck'] }, bassBank: 'sub', bancos: { pad: 'wt-pad-vocal', strings: 'strings-ensemble', chords: 'rhodes', synth_stab: 'pad' }, intencion: 'intima', bpm: [0.00, 0.25], energy: 0.90, intensity: 0.88, progression: 'ambient', scale: 'major' }, // EMOTIVO: pads y cuerdas del drum and bass atmosférico
      { name: 'rollers', estiloDeBajo: 'reese' /* 11-12, juez: el bajo de su carta */, variantesDeBateria: ['amenClasico', 'amenChop', 'amenVolteado', 'funkCorrido'], /* 11-12, juez: la batería de su carta */ lead: 'pluck', hermanosEnRotacion: true, hermanos: { lead: ['wt-lead', 'vibraphone', 'dark-chord'] }, bassBank: 'reese', bancos: { pad: 'darkpad', strings: 'wt-pad-pulso', chords: 'organ', synth_stab: 'wt-stab-digital' }, intencion: 'hipnotica',     bpm: [0.30, 0.60], energy: 1.02, intensity: 1.00, progression: 'modal', esVamp: true /* 12-19, juez de caras: carta «modal y estática»: sonaba la bolsa de jungle (3 raíces por 8) */ },   // rodante, groove constante
      { name: 'jumpup', variantesDeBateria: ['dosPasosFrio', 'amenChop', 'dosPasosEmpujado'], breakFijo: true /* carta: «break más ordenado, cercano al two-step» */, /* 11-12, juez: la batería de su carta */ lead: 'wt-growl', bassBank: 'infernalbass', bancos: { pad: 'wt-pad-oscuro', chords: 'clavinet', synth_stab: 'hard-electro-stab', strings: 'strings-ensemble' }, hermanosEnRotacion: true, hermanos: { lead: ['hoover', 'wt-lead', 'fm-brass-80s'], bass: ['bajo-sh101', 'wt-bajo-garage'], chords: ['organ', 'wt-stab-synthwave'], strings: ['wt-pad-vocal', 'violin-trem'] }, intencion: 'festiva',      bpm: [0.55, 0.90], energy: 1.12, intensity: 1.10, progression: 'modal' },   // ENÉRGICO: el bajo hace la broma
      // TEMPO DE SU CARTA (2026-11-07, censo con las cartas de idioma): sonaba a 171 BPM y su carta pide 155-165: el darkside del 93-94 es más lento que el jungle tardío. La franja bpm se lee dentro de ese rango.
      { name: 'darkside', estiloDeBajo: 'reese' /* 11-12, juez: el bajo de su carta */, emocion: 'misterio', caracterAnadido: 'emocion', lead: 'hoover', bassBank: 'reese', bancos: { pad: 'industrial-drone', strings: 'violin-trem', chords: 'dark-chord', synth_stab: 'industrial-stab' }, hermanosEnRotacion: true, hermanos: { synth_stab: [], strings: ['strings-ensemble', 'darkpad'] } /* 12-04, juez: el stab de terror de su carta salía cambiado por el de tabla de ondas */, intencion: 'visceral',    tempoPropio: { min: 155, max: 165 }, bpm: [0.70, 1.00], energy: 1.05, intensity: 1.14, progression: 'tension' }, // OSCURO: phrygian, sirenas
      { name: 'raggajungle', variantesDeBateria: ['amenClasico', 'amenCorrido', 'amenContra'], /* 11-12, juez: la batería de su carta (el Amen tal cual: solo cambia el charles) */ lead: 'organ', hermanosEnRotacion: true, hermanos: { lead: ['trumpet', 'fm-brass-80s', 'wt-lead'] } /* los metales y la sirena del sound system */, bassBank: 'sub', bancos: { pad: 'pad', chords: 'organ', synth_stab: 'fm-brass-80s', strings: 'strings-ensemble' }, intencion: 'festiva', bpm: [0.40, 0.75], energy: 1.10, intensity: 1.04, progression: 'modal' },   // ANIMADO: el skank al frente
      // TECHSTEP (2026-09-14, censo de caras oscuras): de las cinco caras, cuatro eran amables
      // —atmosférica, rodante, jumpup, ragga— y solo darkside tiraba a oscuro. El
      // techstep londinense de finales de los 90 es la otra mitad del género y no se parece a ninguna:
      // mecánica, metálica y sin una sola nota que consuele. La más rápida y densa de la familia.
      // EL TIMBRE, que es lo que se nota (medido el mismo día): una cara que solo cambia
      // escala, progresión y tempo apenas mueve el sonido — seis palos de flamenco con la misma
      // instrumentación se parecían 0,954 contra un 0,381 de la música real. Por eso esta cara
      // trae bancos y solista PROPIOS, oscuros, y no solo notas distintas.
      { name: 'techstep', estiloDeBajo: 'reese' /* 11-12, juez: el bajo de su carta */, variantesDeBateria: ['dosPasosFrio', 'dosPasosContra', 'dosPasosSemicorcheas'], breakFijo: true, /* 11-12, juez: la batería de su carta */ hermanosEnRotacion: true, hermanos: { lead: ['hoover', 'industrial-stab', 'distorted'], strings: ['violin-trem', 'industrial-drone'] }, intencion: 'visceral', emocion: 'agresividad', scale: 'phrygian' /* 12-25, juez de caras: carta «atonal/cromático, sin progresión; b2 presente»: el b2 solo existe en frigio, y un solo acorde (sonaban 4 raíces por 8 de la bolsa del género); era menor natural con i-bII-bVII-i sin leer */, bancos: { synth_stab: 'dark-chord', pad: 'darkpad', chords: 'dark-chord', arp: 'acid', strings: 'strings-ensemble' }, lead: 'dark-chord', bassBank: 'reese', bpm: [0.80, 1.00], energy: 1.20, intensity: 1.22, progression: 'technoPedal', esVamp: true }
    ],
    // RAGGAMUFFIN: el mismo arco emocional a tempo dancehall. Enriquecida 2026-09-01
    // ("suenan arcaicos/simples"): era la familia más pobre del archivo — 5 caras sin
    // lead, sin golpe y con TODA la armonía en 'modal' genérico. Ahora cada cara declara
    // su progresión propia (claves ragga* nuevas del HarmonyEngine), su lead (órgano
    // digital = el bubble; rhodes para las caras dulces) y su golpe de skank, al nivel
    // de reggaeFamily/celticFamily.
    raggaFamily: [
    // PALETA POR CARA (2026-09-15, censo `npm run censo:caras`): once caras y cuatro timbres —
    // SIETE de las once llevaban el mismo órgano al lead. En este género el teclado no es un
    // adorno, es la firma: el dancehall digital nace justo de un preset de teclado barato.
    //   · slengteng → FM: el riddim que inventó esto salió de un Casiotone.
    //   · dubwise → armonio, lo más cerca que hay en el repo de la MELÓDICA del dub jamaicano de los 70.
    //   · gunman → clavinet seco; bashment → el sinte ancho de pista moderno.
    //   · consciente → skank de guitarra LIMPIA, que es el roots; afro-dancehall → kalimba.
    //   · dancehall-trap → campanas, la marca del trap tanto como el hi-hat.
    // digitalroots, digital-lovers, soundsystem y singjay se quedan como estaban: las dos
    // primeras ya tenían color propio (organ digital, rhodes de lovers) y las otras dos lo
    // llevan en el LEAD, que es otro eje.

      // CADA CARA CON SU PLANTILLA (2026-12-22, el usuario: «se puede mejorar raggamuffin, ¿la carta de sonidos quizás?»).
      // Medido en cinco canciones: órgano o Rhodes, guitarra eléctrica, darkpad y una segunda voz en el 92-100 % de los compases,
      // en «gunman» igual que en «digital-lovers»: una banda de reggae con bajo de sinte. El riddim digital es una caja de ritmos,
      // un bajo y UN teclado barato: ahí se van la guitarra y el colchón (PLAN_DEL_RIDDIM_*, arriba) y el acorde es de sinte. La
      // guitarra queda en las caras que la llevan (lovers, dub, afro, consciente). La máquina de cada una: KITS_DE_MUESTRAS_POR_CARA.
      { name: 'digitalroots', bancos: { chords: 'dark-chord', keys: 'harmonium' }, hermanos: { chords: [], keys: [] } /* 12-26, juez: el órgano ya es la voz de esta cara; de hermano del acorde chocaba con ella y el reparto acababa en un Rhodes */, planDeCapas: PLAN_DEL_RIDDIM_DE_SISTEMA, tempoPropio: { min: 70, max: 78 } /* 11-18, juez de caras: su carta pide 68-80; con la franja del género caía fuera */, drumVariant: 'steppersDigital' /* 11-19, su carta: steppers de caja de ritmos */, intencion: 'hipnotica', emocion: 'serenidad', caracterAnadido: 'intencion,emocion', lead: 'organ', leadsAfines: ['rhodes'],  bpm: [0.05, 0.35], energy: 0.90, intensity: 0.90, progression: 'raggaBounce', golpe: { pasos: [2, 6, 10, 14], dur: 0.6 } },  // EMOTIVO: órgano y paciencia
      { name: 'slengteng', riddim: 'preset-rock' /* 11-19, su carta: el preset de rock de la caja de ritmos, sin variación */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion', bancos: { chords: 'fm-epiano', keys: 'fm' }, hermanos: { chords: [], keys: [] }, planDeCapas: PLAN_DEL_RIDDIM_DIGITAL,    lead: 'organ', leadsAfines: ['lead'],  bpm: [0.35, 0.65], energy: 1.02, intensity: 0.98, progression: 'raggaSleng',  golpe: { pasos: [2, 6, 10, 14], dur: 0.4 } },  // ANIMADO: el riddim puro
      { name: 'gunman', tempoPropio: { min: 90, max: 104 } /* 12-26, juez: su carta 90-105 BPM y salía a 106-107 */, ultimaVuelta: ['rebote', 'abierta'], pistasDeLaUltimaVuelta: ['keys'] /* 12-26, juez: el teclado no estrenaba nada en 46 compases */, remateDeFrase: 'riddim' /* 12-25, juez: el bajo no estrenaba nada en 72 compases */, scale: 'minor' /* 11-30, juez de caras: su carta, menor y tensa; salía dórico */, intencion: 'visceral', emocion: 'ansiedad', caracterAnadido: 'intencion,emocion', bancos: { chords: 'clavinet', keys: 'wt-stab-digital' }, hermanos: { chords: [], keys: ['hard-electro-stab'] }, planDeCapas: PLAN_DEL_RIDDIM_DIGITAL,       lead: 'lead', leadsAfines: ['wt-lead'] /* 12-22: el órgano cantaba en siete de las once */,  bpm: [0.45, 0.75], energy: 1.00, intensity: 1.10, progression: 'dubVamp', progresionPropia: true, esVamp: true /* 12-22, juez: su carta pide uno o dos acordes y sonaba la bolsa del género (5 raíces) */,     golpe: { pasos: [2, 10], dur: 0.35 } },        // OSCURO: minimal amenazante
      { name: 'bashment', ultimaVuelta: ['rebote', 'abierta'], pistasDeLaUltimaVuelta: ['keys'] /* 12-25, juez: el stab repetía sus últimos 24 compases */, intencion: 'festiva', emocion: 'euforia', caracterAnadido: 'intencion,emocion', bancos: { chords: 'juno-stab', keys: 'supersaw' }, hermanos: { chords: ['pluck'], keys: ['wt-stab-synthwave'] }, planDeCapas: PLAN_DEL_RIDDIM_DIGITAL,     lead: 'lead', leadsAfines: ['pluck'],  bpm: [0.65, 1.00], energy: 1.12, intensity: 1.06, progression: 'houseVamp', progresionPropia: true, esVamp: true /* 12-22, juez: su carta pide uno o dos acordes y sonaba la bolsa del género (5 raíces) */, golpe: { pasos: [2, 5, 10, 13], dur: 0.35 } }, // ENÉRGICO: la fiesta (3+3+2)
      // LOVERS DIGITAL: la cara dulce que faltaba — el ragga de los 80 también tuvo su
      // lado lovers rock (balada). Rhodes + doo-wop jamaicano.
      { name: 'digital-lovers', bancos: { chords: 'fm-epiano', keys: 'strings-ensemble', guitar_rhythm: 'guitar-electric-clean', pad: 'pad' }, hermanos: { chords: ['organ'], keys: [], pad: [] }, planDeCapas: PLAN_DEL_RAGGA_CON_GUITARRA, septima: true /* 12-05, juez de caras: su carta es soul (maj7/m7), como lovers de reggae */, tempoPropio: { min: 74, max: 92 } /* 11-18, juez de caras: su carta pide 70-95; con la franja del género caía fuera */, emocion: 'amor', caracterAnadido: 'emocion', intencion: 'intima', lead: 'rhodes', leadsAfines: ['organ'], bpm: [0.20, 0.48], energy: 0.92, intensity: 0.92, progression: 'rocksteadySoul', golpe: { pasos: [2, 6, 10, 14], dur: 0.8 } },
      // DUBWISE: la cara DUB del ragga (feedback usuario "le falta bastante dub"). subgenre:'dub'
      // dispara el bloque DUB_ECHO de recipeSpaceShape → delay+reverb al frente = el eco jamaicano.
      // Lenta y paciente (el dub vive del espacio), órgano/rhodes flotando en la cola del eco.
      { name: 'dubwise', tempoPropio: { min: 68, max: 82 } /* 11-13, juez de caras: su carta */, intencion: 'hipnotica', emocion: 'hipnotico', caracterAnadido: 'intencion,emocion', bancos: { chords: 'organ', keys: 'trombone' }, hermanos: { chords: [], keys: ['trumpet'] }, planDeCapas: PLAN_DEL_RAGGA_CON_GUITARRA,      subgenre: 'dub', lead: 'harmonium', leadsAfines: ['organ'] /* 12-22: la melódica del dub canta, no acompaña */, bpm: [0.05, 0.32], energy: 0.80, intensity: 0.98, progression: 'dubVamp', golpe: { pasos: [6, 14], dur: 1.2 } }, // DUB: espacio y eco
      // EL RAGGA DEL SIGLO XXI (2026-09-02, "¿le falta inspiración?" + la lista del usuario:
      // dancehall-trap, afro-dancehall, sound system europeo, consciente sobre digital, singjay,
      // Sr. Wilson…). Las seis caras de arriba son TODAS de los 80; estas cinco traen el
      // rasgo compositivo de cada corriente actual (no imitación: ver la memoria de fusión).
      // DANCEHALL-TRAP: half-time, 808 largo, casi nada más — la
      // métrica de ametralladora vive en el hueco que deja la base.
      { name: 'dancehall-trap', ultimaVuelta: ['rebote', 'abierta'], pistasDeLaUltimaVuelta: ['keys'] /* 12-25, juez: el stab repetía sus últimos 24 compases */, scale: 'minor' /* 12-05, juez de caras: su carta pide menor oscura y salía dórica (la sexta mayor la aclaraba) */, bancos: { chords: 'pluck', keys: 'bell' }, hermanos: { chords: [], keys: [] }, planDeCapas: PLAN_DEL_RIDDIM_DIGITAL, subgenre: 'dhtrap', riddim: 'trap-medio-tiempo' /* 12-26, juez en dos canciones: declaraba trapHalftime y la escalera del riddim (reggae-idiom.js) no lo leía: sonaban el 3+3+2 y el steppers */, drumVariant: 'trapHalftime', emocion: 'agresividad', intencion: 'visceral', lead: 'lead', leadsAfines: ['pluck'], bpm: [0.35, 0.62], energy: 1.06, intensity: 1.10, progression: 'technoMinimal', progresionPropia: true, esVamp: true /* 12-22, juez: su carta pide uno o dos acordes y sonaba la bolsa del género (5 raíces) */, golpe: { pasos: [2, 10], dur: 0.3 } },
      // AFRO-DANCEHALL: el rebote 3+3+2 luminoso, melódico, casi mayor.
      { name: 'afro-dancehall', bancos: { chords: 'marimba', keys: 'kalimba', guitar_rhythm: 'guitar-electric-clean' }, hermanos: { chords: [], keys: [] }, planDeCapas: PLAN_DEL_RAGGA_CON_GUITARRA, subgenre: 'afro', drumVariant: 'afroBounce', emocion: 'alegria', intencion: 'festiva', lead: 'pluck', leadsAfines: ['lead'], bpm: [0.50, 0.80], energy: 1.12, intensity: 1.04, progression: 'reggaeOne', golpe: { pasos: [3, 6, 11, 14], dur: 0.45 } },
      // SOUND SYSTEM EUROPEO: steppers digital PESADO, sub y eco —
      // subgenre 'dub' para que entre el bloque DUB_ECHO, pero a energía de festival.
      { name: 'soundsystem', tempoPropio: { min: 70, max: 78 } /* 11-18, juez de caras: su carta pide 68-80; con la franja del género caía fuera */, subgenre: 'dub', drumVariant: 'steppersDigital', bassBank: 'reese', bancos: { chords: 'dark-chord', keys: 'wt-stab-digital', pad: 'wt-pad-oscuro' }, hermanos: { chords: [], keys: ['hard-electro-stab'] }, planDeCapas: PLAN_DEL_RIDDIM_DE_SISTEMA, emocion: 'furia', intencion: 'visceral', lead: 'organ', leadsAfines: ['lead'], bpm: [0.40, 0.70], energy: 1.18, intensity: 1.14, progression: 'raggaSleng', golpe: { pasos: [2, 6, 10, 14], dur: 0.35 } },
      // CONSCIENTE SOBRE DIGITAL: roots en rockers con bounce de hip-hop.
      { name: 'consciente', vocesPorGrados: ['melody'] /* 12-26, juez: SALTOS-SIN-COMPENSAR; su voz va en melody y el pliegue de registro bajaba una octava las dos primeras notas de la frase */, tempoPropio: { min: 70, max: 82 } /* 11-18, juez de caras: su carta pide 68-85; con la franja del género caía fuera */, intencion: 'epica', caracterAnadido: 'intencion', bancos: { chords: 'organ', keys: 'trumpet', guitar_rhythm: 'guitar-electric-clean' }, hermanos: { chords: [], keys: ['trombone'] }, planDeCapas: PLAN_DEL_RAGGA_CON_GUITARRA, subgenre: 'consciente', drumVariant: 'rockersRagga', emocion: 'esperanza', lead: 'organ', leadsAfines: ['rhodes'], bpm: [0.30, 0.58], energy: 0.98, intensity: 0.96, progression: 'reggaeOne', progresionPropia: true /* 12-22: I-IV-I-V, su carta */, golpe: { pasos: [2, 6, 10, 14], dur: 0.5 } },
      // SINGJAY: la métrica hiperveloz sobre el Diwali —
      // el riddim de los 2000 que pide el flow rápido; el lead va denso y en el sitio.
      { name: 'singjay', bancos: { chords: 'pluck', keys: 'juno-stab' }, hermanos: { chords: ['wt-pluck'], keys: ['strings-ensemble'] }, planDeCapas: PLAN_DEL_RIDDIM_DIGITAL, subgenre: 'singjay', drumVariant: 'diwali', emocion: 'alegria', intencion: 'festiva', lead: 'lead', leadsAfines: ['organ'], bpm: [0.55, 0.85], energy: 1.14, intensity: 1.08, progression: 'raggaBounce', golpe: { pasos: [3, 6, 11, 14], dur: 0.35 } },
    ],
    // FLAMENCO: los PALOS (subgéneros). subgenre lo puede leer un idioma de rasgueo futuro;
    // lead guitarra española + bassBank contrabajo. Progresiones seleccionables (la cadencia
    // andaluza real viene de AUTO_COMPOSER_HARMONY_PROFILES.flamenco + escala frigia).
    // scale por PALO (2026-07-13): soleá/bulería/tangos/fandango son de modo FRIGIO (la cadencia
    // andaluza, hondo); alegrías (cante de Cádiz) y rumba son de modo MAYOR (festivos, luminosos).
    // El pin de escala por receta (~línea 1984) fija el modo de la melodía; apply-harmony antepone
    // una progresión MAYOR ('pop') para esos dos palos → melodía Y acordes coherentes en mayor.
    flamencoFamily: [
    // PALETA POR PALO (2026-09-15, "la cara cambia la partitura pero no el SONIDO"): los once
    // palos declaraban EXACTAMENTE la misma instrumentación (lead guitar-spanish + bassBank
    // upright-bass en los once), así que lo único que separaba dos flamencos era el tempo —
    // medido: 0,989 de similitud CLAP entre palos, y alegrías≈tanguillo 0,994 (81 y 85 BPM)
    // contra alegrías↔siguiriya 0,908 (81 vs 65). El eje ya existía y nadie lo usaba: el
    // `bancos:` por cara de 2026-09-09 lo usaban 20 caras, todas electrónicas.
    // El material REAL del género es corto y conviene no inflarlo: guitar-classical resultó ser
    // el MISMO banco que guitar-spanish (119 de 119 archivos comunes, Philharmonia) y
    // guitar-flamenca sigue fuera del LEAD por lo de siempre — 1 sola capa de velocidad, y la
    // falseta es justo donde hace falta dinámica. Quedan dos ejes honestos:
    //   · el RASGUEO: guitar-flamenca (uña seca, ataque de ciprés) en los palos hondos y
    //     jondos; guitar-spanish (nylon dulce) en los líricos y los festivos de Cádiz.
    //   · el BAJO: contrabajo pizzicato en el flamenco de cuadro; bajo eléctrico en los dos
    //     palos que de verdad lo llevan en disco (rumba catalana y tangos del nuevo flamenco).
    // No se toca el LEAD ni se abren pistas: el género es DESNUDO a propósito (falseta +
    // rasgueo + palmas/cajón, ver composer-track-blueprints) y esa decisión está validada.
    // CADENCIA ANDALUZA POR PALO (2026-09-03, censo de progresiones clonadas): cinco palos
    // frigios llevaban el 'minor' genérico (i-iv-VII-III) con la cadencia andaluza a mano.
    // Soleá, bulería, caña, tangos y fandango → arabicAndalusi (i-bVII-bVI-V, LA cadencia);
    // siguiriya y tientos → arabicSaba (descenso modal, más oscuro). Farruca (menor de
    // verdad) y los palos mayores no se tocan. Flamenco NO va por maqam: la receta manda.
    // TEMPOS QUE NO SE PISAN (2026-09-15, tras medir la paleta por cara): los once palos
    // cabían entre 65 y 81 BPM con los rangos SOLAPADOS — farruca [0.28,0.52] y tientos
    // [0.10,0.32] compartían franja, salieron a 79 y 71, y fueron el par MÁS parecido de la
    // tanda (0,990 de CLAP). En el cuadro real el tempo es lo primero que nombra un palo: una
    // siguiriya y una bulería no se parecen en nada, y aquí se llevaban 16 BPM. Ahora los once
    // se reparten en ORDEN de velocidad real y los vecinos de carácter distinto no se tocan.
    // NO se sube el techo del género (64-104): lo fijó el oído el 07-18 ("muy aceleradas
    // TODAS") y esa decisión no se reabre — el reparto se hace DENTRO del rango, que es de
    // sobra para separar un jondo de un festivo.
      // PALETA POR CARA (2026-10-21, censo: soleá, siguiriya, caña, tientos y farruca eran la misma guitarra con el mismo rasgueo y el mismo contrabajo). La soleá se queda DESNUDA
      // como referencia del jondo; las otras cuatro cambian UNA cosa: siguiriya bajo de cello, caña un cello invitado, tientos un violín con sordina (el piano lo tenía ya la bulería), farruca rasgueo de clásica y contrabajo. Knob: CARAS_CON_PALETA = false.
      { name: 'solea', emocion: 'lamento', caracterAnadido: 'emocion',    subgenre: 'solea',    intencion: 'intima', lead: 'guitar-spanish', bpm: [0.00, 0.50], tempoPropio: { min: 60, max: 64 } /* 11-24: vuelve a la parte baja. El 11-08 y el 11-18 se subió a 96-106 leyendo la carta («100-160 tiempos/min») como BPM, pero aquí el compás de 12 + remate ocupa un compás de 16 pasos: a 100 BPM el ciclo dura 2,4 s (≈300 tiempos/min), tan rápida como la bulería. Por ciclo, 100-160 tiempos/min piden 33-53 BPM: el suelo del motor (60) es lo más cerca. El oído del 07-18: «muy aceleradas TODAS» */ /* 2026-11-08: a 60-66 iba más lenta que una soleá real (100-160); la parte baja, sobria */, energy: 0.76, intensity: 0.80, progression: 'arabicAndalusi',   scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-flamenca' }, bassBank: 'upright-bass' }, // 12 tiempos, hondo
      { name: 'buleria', emocion: 'osadia', caracterAnadido: 'emocion',  subgenre: 'buleria',  intencion: 'visceral', lead: 'guitar-spanish', bpm: [0.85, 1.00], energy: 1.05, intensity: 0.98, progression: 'arabicAndalusi',   scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-flamenca', keys: 'piano-acoustic' }, bassBank: 'upright-bass' }, // viva, con remates dosificados
      // rumba con guitar-spanish (Lote 3 largo): el 2º timbre de guitarra que faltaba —
      // la rumba catalana/pop vive en la española "dulce", no en la flamenca de uña;
      // además rompe el lead=1 medido (todas las recetas llevaban el mismo banco).
      { name: 'rumba', tempoPropio: { min: 104, max: 124 } /* 11-13, juez de caras: su carta */,    subgenre: 'rumba',    intencion: 'festiva', lead: 'guitar-spanish', bpm: [0.65, 0.80], energy: 0.98, intensity: 0.88, progression: 'pop',     scale: 'major',    bancos: { guitar_rhythm: 'guitar-spanish', flute: 'sax', keys: 'piano-acoustic' }, bassBank: 'bass-electric' }, // MAYOR, popular festiva
      { name: 'tangos', tempoPropio: { min: 95, max: 130 } /* 11-14, juez de caras: su carta */, intencion: 'festiva', emocion: 'danza', caracterAnadido: 'intencion,emocion',   subgenre: 'tangos',   lead: 'guitar-spanish', bpm: [0.50, 0.65], energy: 0.92, intensity: 0.88, progression: 'arabicAndalusi',    scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-flamenca', flute: 'transverse-flute' }, bassBank: 'bass-electric' },
      { name: 'alegrias', subgenre: 'alegrias', intencion: 'festiva', lead: 'guitar-spanish', bpm: [0.20, 0.80], tempoPropio: { min: 64, max: 72 } /* 11-24: 150-190 tiempos/min por ciclo (16 pasos = 12 tiempos + remate) son 50-63 BPM; entre la soleá (60-64) y la bulería (98-104) */, energy: 0.98, intensity: 0.86, progression: 'pop',     scale: 'major',    bancos: { guitar_rhythm: 'guitar-spanish', strings: 'violin' }, bassBank: 'upright-bass' }, // MAYOR, luminosa (Cádiz)
      { name: 'fandango', subgenre: 'fandango', intencion: 'intima', lead: 'guitar-spanish', bpm: [0.35, 0.50], energy: 0.86, intensity: 0.84, progression: 'arabicAndalusi', scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-spanish' }, bassBank: 'upright-bass' },
      // PALOS QUE EL MOTOR YA SABÍA TOCAR PERO NUNCA SALÍAN (07-26, "¿hay algún subgénero más
      // dentro de flamenco?"): siguiriya, caña, tientos, farruca y tanguillo estaban en las
      // tablas de compás (PALOS_DOCE/PALOS_CUATRO), en el perfil de rasgueo y en la lista de
      // palos hondos — todo el idioma resuelto — pero sin receta que los eligiera jamás. Seis
      // palos sonando de doce implementados. Ahora la rueda de flamenco tiene once.
      { name: 'siguiriya', emocion: 'tristeza', caracterAnadido: 'emocion', subgenre: 'siguiriya', intencion: 'intima', lead: 'guitar-spanish', bpm: [0.00, 0.10], energy: 0.72, intensity: 0.82, progression: 'arabicSaba',   scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-flamenca' }, bassBank: 'cello' }, // el palo MÁS hondo: compás de 12 con acentos propios (1-3-5-8-11), no los de soleá
      { name: 'cana', emocion: 'lamento', caracterAnadido: 'emocion',      subgenre: 'cana',      intencion: 'intima', lead: 'guitar-spanish', bpm: [0.00, 0.50], tempoPropio: { min: 60, max: 62 } /* 11-24: «más lenta que la soleá» y la soleá vuelve al suelo; la caña, a ras de él (ver la soleá: el 11-18 se leyó la carta en tiempos/min como si fueran BPM) */, energy: 0.74, intensity: 0.80, progression: 'arabicAndalusi',   scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-flamenca', strings: 'cello' }, bassBank: 'upright-bass' }, // solemne, de los palos matrices; 12 tiempos como la soleá
      { name: 'tientos',   subgenre: 'tientos',   intencion: 'intima', lead: 'guitar-spanish', bpm: [0.25, 0.40], energy: 0.80, intensity: 0.86, progression: 'arabicSaba',    scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-flamenca', strings: 'violin-sord' }, bassBank: 'upright-bass' }, // el hermano LENTO y grave de los tangos: binario, pesado
      { name: 'farruca', intencion: 'visceral', caracterAnadido: 'intencion',   subgenre: 'farruca',   lead: 'guitar-spanish', bpm: [0.60, 0.75], energy: 0.94, intensity: 0.92, progression: 'minor',   scale: 'phrygian', bancos: { guitar_rhythm: 'guitar-classical' }, bassBank: 'double-bass' }, // binaria y marcial, la del baile varonil
      { name: 'tanguillo', subgenre: 'tanguillo', intencion: 'festiva', lead: 'guitar-spanish', bpm: [0.80, 0.95], energy: 1.00, intensity: 0.86, progression: 'pop',     scale: 'major',    bancos: { guitar_rhythm: 'guitar-spanish', keys: 'piano-acoustic' }, bassBank: 'upright-bass' }, // Cádiz juguetón: binario y MAYOR (apply-harmony ya lo tenía previsto)
    ],
  };

  // AMBIENT CON FAMILIA PROPIA (2026-10-01, el usuario: "en ambient podías añadir alguna cara más
  // instrumental, orquestal… o galáctica, espacial, cósmica"). Ambient compartía chillFamily con
  // lofi, así que una cara nueva ahí le caía también a lofi, donde una orquesta o una nebulosa no
  // pintan nada. Ahora hereda las seis de siempre y suma las suyas.
  // Las dos usan SOLO bancos que ambient ya precarga (violin, cello, flute, harp, glass,
  // tubular-bells) y presets de síntesis: ni una descarga más.
  // Ambient tiene cuatro pistas melódicas (pad, keys, arp, strings) más `instrument`, y NO tiene
  // `lead`: un banco en `lead` sería letra muerta (lo puse en la primera versión y no sonaba).
  //   · orquestal — la cámara dentro de la niebla: el arpa lleva la voz a dos manos (keys), el
  //     violín canta la línea larga (instrument), el cello sostiene y la flauta puntea. El
  //     colchón sintético se queda debajo.
  //   · cosmico — los timbres siderales de órbita (shimmer en el colchón de cuerda, cristal en
  //     el arpegio), la armónica de cristal y campanas lejanas, sin pulso: el espacio de órbita,
  //     pero quieto.
  //
  // CARAS GEMELAS DE AMBIENT (2026-10-29, auditoria-de-caras: luminoso↔horizonte y nocturno↔bruma
  // salían más cerca de su vecina que de sus propias canciones; el usuario quiere que cada cara suene
  // a sí misma). Compartían progresión o modo, franja de tempo y todo menos el pad. Se separan AQUÍ,
  // solo en ambient: en lofi las dos parejas son de verdad casi el mismo estilo (su carta lo dice) y
  // allí la diferencia es la batería, no esto. Lo que pide docs/caras/cartas/atmosferas.md:
  //   · luminoso — la más aguda y la que más mueve la armonía: lidio (la 4ª aumentada es su luz)
  //     sobre I-V-vi-iii, vibráfono y campana arriba, violín; la franja lenta (63-72 BPM).
  //   · horizonte — la mirada larga y con pulso: mixolidio sobre I-bVII-IV-I (la tónica la mitad
  //     del tiempo, sin dominante), hang y kalimba pulsados en vez de campanas que flotan; la
  //     franja alta (76-87 BPM). El lidio y el mixolidio no comparten la 4ª ni la 7ª.
  //   · nocturno — una PIEZA: dórico con el IV mayor (i-IV-i-bVII), piano que dice la frase y
  //     cello debajo; tempo medio (69-76).
  //   · bruma — un ESTADO: eólico sobre bordón (la raíz no se mueve), pad oscuro de síntesis y
  //     sin voces de tema (keys, arp e instrument callan en todas las secciones); lo más lento
  //     del género (60-64).
  // Bancos: solo los que ambient ya precarga (vibraphone, hang, kalimba, piano-acoustic, violin y
  // cello están en su lista de bancos); bell, darkpad, wt-pad-oscuro y orbita-* son síntesis.
  const SIN_TEMA = { off: ['keys', 'arp', 'instrument'], sinTema: true };   // sinTema: ni la baraja de breaks devuelve la melodía
  const SOLO_EL_BORDON = { off: ['keys', 'arp', 'instrument', 'strings'], sinTema: true };   // 12-26: la cuerda entra con la subida y se va después del pico
  const CARAS_PROPIAS_DE_AMBIENT = {
    luminoso: { name: 'luminoso', registroDeLasPistas: { keys: 17, arp: 19 } /* 12-26, juez de caras: su carta, keys y arp en MIDI 72 o más; sonaban en 66 */, hermanos: { pad: [] } /* 11-20, juez de caras: el shimmer es su firma y sonaba orbita-glass */, tempoPropio: { min: 71, max: 80 } /* 11-18, juez de caras: su carta pide 70-81; con la franja del género caía fuera */, emocion: 'esperanza', caracterAnadido: 'emocion', bancos: { pad: 'orbita-shimmer', keys: 'vibraphone', arp: 'bell', strings: 'violin' }, intencion: 'neutra', bpm: [0.10, 0.40], energy: 0.95, intensity: 0.95, progression: 'ethereal', scale: 'lydian' },
    horizonte: { name: 'horizonte', hermanos: { pad: [] } /* 11-30, juez de caras: el cristal es la firma de su carta y sonaba darkpad */, tempoPropio: { min: 73, max: 82 } /* 11-18, juez de caras: su carta pide 72-82,5; con la franja del género caía fuera */, emocion: 'serenidad', caracterAnadido: 'emocion', bancos: { pad: 'orbita-glass', keys: 'hang', arp: 'kalimba' }, intencion: 'neutra', bpm: [0.55, 0.90], energy: 1.00, intensity: 0.98, progression: 'horizonteLargo', progresionPropia: true, casaQuieta: true /* 12-26, juez de caras: su carta, «pedal larga: el horizonte no se mueve»; I-bVII-IV-I a uno por compás eran tres raíces por frase, y la tónica bajaba un tono en el 16 */, scale: 'mixolydian' },
    nocturno: { name: 'nocturno', tempoPropio: { min: 64, max: 72 } /* 11-18, juez de caras: su carta pide 63-73; con la franja del género caía fuera */, bancos: { pad: 'darkpad', keys: 'piano-acoustic', strings: 'cello' }, intencion: 'intima', bpm: [0.30, 0.55], energy: 0.85, intensity: 0.88, progression: 'celticDorian', scale: 'dorian' },
    bruma: { name: 'bruma', emocion: 'misterio', caracterAnadido: 'emocion', bancos: { pad: 'wt-pad-oscuro' }, intencion: 'intima', bpm: [0.00, 0.15], energy: 0.72, intensity: 0.76, progression: 'bordon', esVamp: true, casaQuieta: true /* 12-26: el bordón se rompía en el final (i-VI-v-iv, de la bolsa del género) y la tónica cambiaba en el 16 */, scale: 'aeolian',
      planDeCapas: { intro: SOLO_EL_BORDON, groove: SOLO_EL_BORDON, build: SIN_TEMA, peak: SIN_TEMA, break: SOLO_EL_BORDON, outro: SOLO_EL_BORDON } },
  };
  RECIPE_FAMILIES.ambientFamily = RECIPE_FAMILIES.chillFamily.map((cara) => CARAS_PROPIAS_DE_AMBIENT[cara.name] || cara).concat([
    { name: 'orquestal', hermanos: { keys: [] /* 12-18, lista de riesgo: el arpa es de su carta; salía hang, vibráfono o pianet en 18/40 */, arp: [] /* y la flauta: salía orbita-glass en 24/40 */, strings: [] } /* 12-06, juez de caras: el chelo es de su carta y sonaba orbita-shimmer */, bancos: { keys: 'harp', instrument: 'violin', strings: 'cello', arp: 'transverse-flute' }, fraseo: 'sostenido' /* 12-07, juez de caras: su carta pide la línea larga del violín y tocaba notas de 4,9 pasos de media */, planDeCapas: { outro: { off: ['arp'] } } /* 12-09, juez: COLA-RECICLADA del arp — la flauta reciclaba sus figuras los 16 compases del final sin callar; el final se deshace sobre la cuerda */, intencion: 'intima', bpm: [0.15, 0.50], energy: 0.90, intensity: 0.90, progression: 'ambient' },   // 11-03: travesera en el arpegio: la dulce soprano solo existe de 72 arriba
    { name: 'cosmico', emocion: 'asombro', caracterAnadido: 'emocion', bancos: { keys: 'glass', instrument: 'tubular-bells', arp: 'orbita-glass', strings: 'orbita-shimmer', pad: 'wt-pad-vocal' }, hermanos: { pad: ['wt-pad-campana'], keys: [] /* 12-06, juez de caras: la armónica de cristal es de su carta y sonaba epiano-pianet */ } /* 11-23: el pad de campana (tabla que tintinea y se funde en colchón, con su Dimension), por canción */, intencion: 'neutra', bpm: [0.00, 0.30], energy: 0.78, intensity: 0.82, progression: 'ethereal' },
  ]);

  // Mapa género → familia de recetas (cubre AUTO_COMPOSER_ALL_GENRES).
  const GENRE_RECIPE_FAMILY = {
    rock: 'rockFamily', hardrock: 'hardrockFamily', punk: 'punkFamily', metal: 'metalFamily', grunge: 'grungeFamily', funkrock: 'funkrockFamily',
    techno: 'technoFamily', hardtechno: 'hardtechnoFamily', industrial: 'industrialFamily',
    acid: 'acidFamily', minimal: 'minimalFamily', techhouse: 'techhouseFamily',
    house: 'houseFamily', deephouse: 'deephouseFamily',
    trance: 'tranceFamily', goa: 'goaFamily', psytrance: 'psytranceFamily',
    edm: 'edmFamily', synthwave: 'synthwaveFamily',
    gabber: 'hardFamily', hardcore: 'hardcoreFamily',
    drumandbass: 'bassFamily', dubstep: 'dubstepFamily', breakbeat: 'breakbeatFamily',
    hiphop: 'hiphopFamily', trap: 'trapFamily', drill: 'drillFamily',
    reggaeton: 'reggaetonFamily', afrobeats: 'afrobeatsFamily',
    lofi: 'lofiFamily', chillout: 'chilloutFamily', ambient: 'ambientFamily', newage: 'newageFamily',
    celtic: 'celticFamily',
    // disco era el ÚNICO género (barrido de los 64) sin familia y tocó la de house hasta el
    // 2026-10-29; ahora tiene las suyas (discoFamily).
    disco: 'discoFamily',
    medieval: 'medievalFamily',
    balkan: 'balkanFamily',
    balkanbeats: 'balkanbeatsFamily',   // familia propia desde 2026-09-03 (antes compartía la búlgara de balkan)
    fusion: 'fusionFamily',   // caras por referencia (big beat/rave melódico/art-pop/synthpop frío/breaks de cine) — ver la familia
    gypsyswing: 'gypsyswingFamily',
    acustico: 'acusticoFamily',
    flamenco: 'flamencoFamily',
    ingravidez: 'ingravidez', sueno: 'ingravidez', orbita: 'ingravidez',
    jazz: 'jazzFamily', blues: 'bluesFamily', bossanova: 'bossaFamily', funk: 'funkFamily', soul: 'soulFamily', gospel: 'gospelFamily', rnb: 'rnbFamily', country: 'countryFamily',
    salsa: 'salsaFamily', latin: 'latinFamily', world: 'worldFamily',
    arabic: 'arabic', indian: 'ethnicFamily', nativeamerican: 'ethnicFamily',
    classical: 'classicalFamily', orchestral: 'orchestralFamily', cinematic: 'cinematicFamily',
    reggae: 'reggaeFamily', ska: 'skaFamily',
    // dark POR FIN usa SU familia (2026-08-12): cuando se escribió este mapeo la familia
    // 'dark' no existía y se reusó la industrial; luego se curaron 6 caras propias
    // (ritual/vacío/espectral/tenso/marcha/industrial, con drone/ambient/ethereal — la
    // gramática del género) y se quedaron SIN CONSUMIDOR — recetas muertas mientras dark
    // sonaba siempre al martillo industrial. El patrón árbitro-construido-sin-poblar.
    pop: 'pop', dark: 'dark', mixed: 'mixed',
    asiandub: 'asiandubFamily', // era el único género SIN recetas (auditoría 2026-07-02)
    jungle: 'jungleFamily', raggamuffin: 'raggaFamily',
    palimpsesto: 'palimpsestoFamily',
  };

      // Cada cara puede tener VARIAS parejas: la vertiente bonita-épica y la
      // oscura-contundente ("y oscuro y contundente" — segunda dirección del usuario).
      const PAREJAS_INVITADAS = {
        rave: [['violin', 'art-electronica']],                                     // cuerda ÉPICA sobre el arpegio (cuerda en bloques × rave melódico)
        psicobeat: [['violin', 'art-electronica'], ['rhodes', 'trip-hop']],          // cuerda / fantasma
        darkpop: [['rhodes', 'trip-hop'], ['violin', 'dub-cinematico']],           // hielo / tensión
        indusjungle: [['oud', 'fundamental'], ['violin', 'dub-cinematico']],       // oriental / cuerda tensa
        art: [['tubular-bells', 'campanasprog']],                                      // campanas sobre la cuerda del art-pop
        digitalduro: [['oud', 'fundamental']],                                             // el oud sobre digital hardcore: brutal y bello
      };

      // LEAD CRUZADO (2026-08-26, rediseño validado por el usuario: "cada canción un
      // CRUCE, no un tributo" + "más electrónica y más caña"). La voz invitada era un
      // cameo en `brass`; esto cruza la IDENTIDAD: la base (cara sorteada) manda en
      // ritmo/escritura/forma, y el LEAD viene de OTRO mundo. Dos sentidos curados:
      // las bases máquina reciben una voz REAL narrando encima (el oud sobre big beat,
      // el cello sobre EBM — el gesto del dub asiático y del dub cinematográfico), y las bases étnicas y
      // de banda cruzan hacia el SYNTH (acid sobre la rumba: house británico de los 2000). Así "más
      // electrónica" no borra a la banda: la convierte en invitada sobre la máquina.
      // Knob: window.FUSION_LEAD_CRUZADO (0..1, def 0.5; false = tributos puros).
      const VOCES_CRUZADAS = {
        // bases DURAS → voz real encima (lo bello sobre lo brutal)
        psicobeat: ['violin', 'guitar-flamenca', 'clarinet'],
        indusjungle: ['oud', 'cello'], digitalduro: ['oud', 'violin'],
        electrofrances: ['clavinet', 'trumpet'],
        // bases melódicas máquina → la voz étnica/orgánica que su cara no trae
        rave: ['cello', 'ney', 'kalimba'], darkpop: ['cello', 'clarinet'],
        cine: ['oud', 'violin'], art: ['ney', 'kalimba'],
        // bando banda → el synth como voz (la máquina toma la palabra)
        funk: ['acid', 'supersaw'],
      };

      // LA ESCRITURA SIGUE A LA VOZ (2026-08-27, oído: "la gramática falla un poco").
      // El carácter melódico de fusión es el RIFF de big beat — correcto para un synth,
      // pero el cello cruzado tocaba frases de máquina: célula corta insistente en un
      // instrumento que canta. Cuando el lead es un banco real (cruzado O propio de la
      // cara), la receta fija `melody:` explícito (aplicarCaracterDeReceta lo honra tal
      // cual) con la pluma del instrumento: la cuerda canta en frase larga, el viento
      // respira (el hueco ES su fraseo), la púa ornamenta en corto.
      // Knob: FUSION_FRASEO_POR_VOZ (inlineado el 2026-10-16: siempre activo) = false.
      const CARACTER_POR_VOZ = {
        violin:  { densidad: 4, celda: 5, salto: 1.2, repite: 0.10, hueco: 0.20, arp: -0.05 },
        cello:   { densidad: 4, celda: 5, salto: 1.1, repite: 0.10, hueco: 0.22, arp: -0.05 },
        trumpet: { densidad: 5, celda: 4, salto: 1.1, repite: 0.14, hueco: 0.22, arp: -0.05 },
        clarinet:{ densidad: 5, celda: 4, salto: 1.0, repite: 0.14, hueco: 0.22, arp: -0.05 },
        ney:     { densidad: 4, celda: 4, salto: 0.8, repite: 0.14, hueco: 0.28, arp: -0.08 },
        panflute:{ densidad: 4, celda: 4, salto: 0.8, repite: 0.14, hueco: 0.28, arp: -0.08 },
        'transverse-flute': { densidad: 4, celda: 4, salto: 0.9, repite: 0.14, hueco: 0.26, arp: -0.05 },
        oud:     { densidad: 6, celda: 4, salto: 0.7, repite: 0.22, hueco: 0.18, arp: -0.08 },
        'guitar-flamenca': { densidad: 6, celda: 4, salto: 0.8, repite: 0.24, hueco: 0.16, arp: -0.05 },
        kalimba: { densidad: 5, celda: 3, salto: 0.9, repite: 0.30, hueco: 0.14, arp: 0.00 },
        accordion: { densidad: 5, celda: 4, salto: 0.9, repite: 0.20, hueco: 0.14, arp: 0.00 },
        'tubular-bells': { densidad: 4, celda: 5, salto: 0.9, repite: 0.35, hueco: 0.10, arp: 0.04 },
        // Almas del cruce (09-10): el lead de la casa frasea como el invitado de su mundo.
        sitar:    { densidad: 6, celda: 4, salto: 0.7, repite: 0.22, hueco: 0.18, arp: -0.08 },
        erhu:     { densidad: 4, celda: 5, salto: 1.0, repite: 0.10, hueco: 0.24, arp: -0.05 },
        flute:    { densidad: 4, celda: 4, salto: 0.9, repite: 0.14, hueco: 0.26, arp: -0.05 },
        trombone: { densidad: 4, celda: 4, salto: 0.9, repite: 0.16, hueco: 0.26, arp: -0.05 },
        sax:      { densidad: 5, celda: 4, salto: 1.1, repite: 0.12, hueco: 0.22, arp: -0.05 },
        // clavinet/rhodes fuera a propósito: son voces RÍTMICAS — el riff es su idioma.
      };

  window.RecetasYPaletas = {
    GENRE_LEAD_PALETTE,
    RECIPE_FAMILIES,
    GENRE_RECIPE_FAMILY,
    PAREJAS_INVITADAS,
    VOCES_CRUZADAS,
    CARACTER_POR_VOZ,
  };
})();
