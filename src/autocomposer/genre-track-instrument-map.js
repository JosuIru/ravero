/**
 * GENRE → TRACK → INSTRUMENT map EXPLICITO.
 *
 * Antes: heuristica dispersa en app.js y apply-instrument-layer.js decidia
 * que sampler cargar por track segun primaryBank del genre + roles derivados.
 * Eso daba resultados inconsistentes (bass recibia guitar-electric, etc.).
 *
 * Ahora: mapa explicito {genre: {trackRole: bankId}}. Si el genero no tiene
 * mapeo para un trackRole, fallback al bank del genre profile.
 *
 * Convencion:
 *   - bass-like tracks (bass, bass_*) NO reciben guitar banks
 *   - lead tracks reciben el primary instrument del genero
 *   - rhythm tracks reciben el rhythm tipico del genero
 *   - pads reciben rhodes o synths segun genre
 */
(function() {
  'use strict';

  const GENRE_TRACK_INSTRUMENTS = {
    // GÉNEROS ORGÁNICOS SIN ENTRADA (2026-07-08, "el bajo suena a golpe y seco"):
    // sin entrada aquí su bass caía al default 'sub' = el synth de pasos legado
    // (pluck fijo de ~0.26s que IGNORA la línea compuesta del clip). Con banco
    // real entran por el camino curado (sustain 0.75, la línea MIDI de verdad).
    // Solo se declara el bass: el resto de pistas conserva su fallback actual.
    // El banjo es la firma del country/bluegrass. Va en `instrument` (color) y no en
    // `lead`, para no quitarle la melodía a la guitarra.
    country: {
      // COUNTRY: el honky-tonk y el bluegrass llevan CONTRABAJO —el slap del upright marcando
      // raíz-quinta es el motor del género— y además su familia de bajo aquí ya es `walking`,
      // que es literalmente lo que toca un contrabajista. Compartía banco con el metal (2026-08-29).
      bass: "upright-bass", instrument: "banjo",
      // LAS CUATRO SIN DECLARAR (2026-08-28, barrido de pistas sin declarar): country
      // solo nombraba bajo y banjo; lead/chords/pad/strings cogían del POOL — timbre
      // ajeno y, peor, fuera del gobierno armónico del género (el bug del rock).
      lead: "guitar-electric-clean",     // Telecaster twang: el solista del country
      chords: "guitar-acoustic-steel",   // el rasgueo que acompaña: acústica de ACERO (2026-09-03; antes la Telecaster doblaba al solista)
      pad: "organ",                      // Hammond discreto bajo la banda
      strings: "violin",                 // EL FIDDLE — la voz que hace country al country
    },
    disco: {
      // BAJO DE DEDOS, NO SLAP (2026-10-29, medido): el bajo de disco —Philadelphia, Salsoul, Munich, y también Bernard
      // el del disco-funk— es de dedos o púa; el slap es del funk. Y el banco de slap solo tiene muestras de Do2 a Do3
      // (36-48): el octave bass (raíz en Mi1-Re#2 y su octava encima) se plegaba entero a una nota. bass-electric
      // cubre 28-60.
      bass: "bass-electric",
      // Barrido 08-28: las cuatro melódicas cogían del pool en un género cuya firma
      // son justamente las CUERDAS (Philadelphia sound) y la guitarra chank.
      lead: "guitar-electric-clean",   // el chank/lick de guitarra
      chords: "rhodes",                // el piano eléctrico del 70s
      pad: "strings-ensemble",         // las cuerdas disco: la firma del género
      strings: "strings-ensemble",
    },
    rnb: {
      bass: "bass-electric-muted",
      // Barrido 08-28: sin declarar cogían del pool. El R&B es rhodes + cuerdas dulces.
      // El solista, el CP80 (2026-10-19): con `lead` sonando de verdad, rhodes sobre los acordes de rhodes no se distinguía.
      lead: "epiano-cp80", chords: "rhodes", pad: "pad", strings: "strings-ensemble",
      brass: "sax",   // los vientos del R&B son un sax con sordina, no una sección de metales
    },    // el apagado con palma del bajo Motown
    gospel: {
      // GOSPEL: hermano del soul y con el mismo instrumento — eléctrico de tono redondo y
      // apagado, que sostiene al coro sin comerle los medios. El brillante de rock competía
      // con las voces, que son el género entero (2026-08-29).
      bass: "bass-electric-muted",
      // Barrido 08-28: el gospel es ÓRGANO Hammond + piano de cola, y los tenía al pool.
      // EL CORO, EN LA PISTA DEL CORO (frente 1, 09-09). Primero puse `voz-coro` en el pad, que
      // en gospel ES el Hammond; el blueprint llama "Coro" a la pista `strings` y le servía una
      // SECCIÓN DE CUERDA — o sea, el coro del género que "son las voces enteras" eran violines.
      // Ahora `strings` canta de verdad (VozFormante) y el Hammond se queda en el pad.
      // Fuera `lead`: el blueprint de gospel no crea esa pista (chords, pad, brass, strings) y
      // la declaración llevaba ahí desde el barrido del 28-08 sin canal donde sonar (check:declared).
      // Vuelve `lead` (2026-10-19) con su pista: el saxo tenor del gospel, la voz a la que contesta el coro
      // (el órgano y el piano ya tienen la suya).
      chords: "piano-acoustic", pad: "organ", strings: "voz-coro", lead: "sax",
      brass: "trumpet",   // los metales del shout final; sin declarar, la pista del blueprint quedaría muda
    },
    // Bandas rock: guitarras electricas para melody, bass real, piano/pad opcional
    // DOS GUITARRISTAS, DOS GUITARRAS (2026-10-06, censo: TIMBRE-DUPLICADO guitar_lead+guitar_rhythm en 8 de 8
    // canciones de metal — «suenan juntas con guitar-electric: se oyen como una sola voz»). Los dos bancos son
    // Karoryfer limpios y el carácter lo pone el ampli de cada pista con el drive del género: la rítmica es la
    // Höfner (guitar-electric) y la solista la Gretsch (guitar-electric-clean), con la MISMA distorsión — como
    // la Les Paul y la Strat de una banda. A/B en metal (mesa_comparar, ruido 0): nivel −0,2 dB, presencia
    // de la mezcla −2,9 dB (la solista más cálida: venía de «toca muy agudo»). El doble del riff (instrument)
    // sigue con la de la rítmica: dos guitarras iguales doblando el riff son el muro del género.
    rock: {
      guitar_lead: "guitar-electric-clean",   // la Gretsch: otra guitarra, misma distorsión (ver rock)
      guitar_rhythm: "guitar-electric",
      lead: "guitar-electric-clean",
      bass: "bass-electric",
      pad: "organ",      // órgano Hammond, no rhodes jazzy → carácter rock
      chords: "organ",
      arp: "organ",
      // LAS DOS PISTAS FANTASMA DEL ROCK (2026-08-28, quienSono del usuario: "las
      // guitarras a veces suenan desafinadas/disonantes, y el órgano y el bajo"). Sin
      // declarar, `instrument` y `synth_pad` COGÍAN DEL POOL — sonaba un rhodes y un
      // PIANO DE COLA dentro de un rock, y al ser pistas que el género no reconoce sus
      // escritores iban por su cuenta armónica: medido en el dump, bajo en Si contra un
      // Do del rhodes (segunda menor) y Lab+La simultáneos con Reb encima. El cluster
      // no era de afinación: eran dos voces ajenas tocando otra armonía.
      // instrument = la SEGUNDA guitarra (la del riff doblado), no un teclado eléctrico.
      instrument: "guitar-electric",
      // synth_pad: el blueprint de rock SÍ crea la pista (lo dice check:declared), así
      // que no vale con callarla — se le da timbre coherente. Preset synth neutro: un
      // colchón que sostiene sin competir, en vez del PIANO DE COLA que cogía del pool.
      synth_pad: "pad",
    },
    hardrock: {
      guitar_lead: "guitar-electric-clean",   // la Gretsch: otra guitarra, misma distorsión (ver rock)
      guitar_rhythm: "guitar-electric",
      lead: "guitar-electric-clean",
      bass: "bass-electric",
      pad: "organ",
    },
    punk: {
      guitar_lead: "guitar-electric-clean",   // la Gretsch: otra guitarra, misma distorsión (ver rock)
      guitar_rhythm: "guitar-electric",
      lead: "guitar-electric-clean",
      bass: "bass-electric",
      // Barrido 08-28 (el mismo bug que el rock: rhodes y piano de cola dentro de un
      // rock): el blueprint de banda dura crea keys y synth_pad, y sin declarar cogían
      // del pool con su propia armonía. Hammond del hard rock + colchón neutro.
      keys: "organ",
      synth_pad: "pad",
    },
    metal: {
      guitar_lead: "guitar-electric-clean",   // la Gretsch: otra guitarra, misma distorsión (ver rock)
      guitar_rhythm: "guitar-electric",
      lead: "guitar-electric-clean",
      bass: "bass-electric",
      // Barrido 08-28 (el mismo bug que el rock: rhodes y piano de cola dentro de un
      // rock): el blueprint de banda dura crea keys y synth_pad, y sin declarar cogían
      // del pool con su propia armonía. Hammond del hard rock + colchón neutro.
      keys: "organ",
      synth_pad: "pad",
    },
    grunge: {
      guitar_lead: "guitar-electric-clean",   // la Gretsch: otra guitarra, misma distorsión (ver rock)
      guitar_rhythm: "guitar-electric",
      lead: "guitar-electric-clean",
      bass: "bass-electric",
      // Barrido 08-28 (el mismo bug que el rock: rhodes y piano de cola dentro de un
      // rock): el blueprint de banda dura crea keys y synth_pad, y sin declarar cogían
      // del pool con su propia armonía. Hammond del hard rock + colchón neutro.
      keys: "organ",
      synth_pad: "pad",
    },
    funkrock: {
      keys: "clavinet",   // mismo clavinet que el funk
      // Al revés que en rock (2026-10-06, TIMBRE-DUPLICADO: las dos con la Gretsch): el chank de la rítmica
      // es la Gretsch, seca y con twang, y la solista la Höfner por el mismo ampli. A/B en un estribillo
      // (mesa_comparar, ruido 0): nivel +0,2 dB, presencia +1,7 dB — el solo corta sobre el chank.
      guitar_lead: "guitar-electric",
      guitar_rhythm: "guitar-electric-clean",
      lead: "guitar-electric",
      // FUNK-ROCK: el slap ES el género (el funk rock californiano, el crossover) y el banco ya existía — lo tenían
      // disco y funk, pero no el híbrido que más lo usa (2026-08-29).
      // SLAP FUERA (2026-08-31, medido). `bass-electric-slap` tiene 5 muestras para 12
      // semitonos, con un hueco máximo de 5 → hasta ±2,5 semitonos de estiramiento: el
      // PEOR banco de bajo del proyecto (bass-pick-kar ±1,0, double-bass ±0,5), y en el
      // instrumento más expuesto de la mezcla. Se veía en el quienSono() del usuario en
      // funk: la columna de semitonos daba 2 y 3 golpe tras golpe (slap_43 sonando un
      // 45, slap_48 un 51), mientras el metal con bass-pick-kar iba a 0-1.
      //   Se pasa a `bass-electric` (13 muestras, ±1,5) y no a bass-pick-kar (±1,0) a
      //   propósito: la púa es de rock y aquí importa que siga sonando a dedos.
      //   SLAP DE VUELTA (2026-09-07): el banco tiene ahora dos capas (pulgar + POP de FluidR3
      //   "Pop Bass", vel ≥ 100) y el acento del slap por fin suena a tirón. Sigue con 5 zonas:
      //   el estiramiento del tramo 43-48 queda; si el oído lo delata, volver a bass-electric.
      bass: "bass-electric-slap",
      pad: "rhodes",
      brass: "trumpet-stac",   // la pista existe desde que tiene blueprint propio; las caras la cambian
    },
    blues: {
      // FSBS bridge-jazz (CC0): amp valvular cálido GRABADO — cuerpo y dulzura que la
      // DI clean + amp simulado no daban ("aguda, sintética, sin cuerpo").
      guitar_lead: "guitar-electric-jazz",
      guitar_rhythm: "guitar-electric-jazz",
      lead: "guitar-electric-jazz",
      bass: "upright-bass",
      pad: "organ",   // órgano Hammond del blues eléctrico, no rhodes
      // BRASS SIN DECLARAR = SINTETIZADOR GENÉRICO (2026-07-30). Medido: la pista `brass` de
      // blues y funk caía al pool y aterrizaba en el preset synth `lead`, 9,2 dB por debajo de
      // la batería en las dos y con centroide de 190-490 Hz — o sea ni sonaba a metal ni se
      // oía. No era un problema de ganancia: era que nadie había dicho qué instrumento es.
      // El blues de sección (jump, Chicago) lleva el saxo al frente.
      brass: "sax",
      chords: null,
      arp: null,
      // Piano ACÚSTICO (barrelhouse/boogie), no rhodes: keys en null caía al fallback
      // de familia (rhodes, medido en vivo con el contador de disparos) y el rhodes es
      // fusión/soul — el teclado del blues clásico es el piano de taberna. Banco ya
      // probado como comping en jazz/salsa.
      keys: "piano-acoustic",
      strings: null,
    },

    // Bandas caribe/ska: guitarra eléctrica LIMPIA para el skank (upstrokes nítidos),
    // trumpet lead. (Antes guitar-spanish/nylon, que no da el skank.)
    reggae: {
      // MUTED (2026-07-28): el bajo de reggae se toca apagado con la palma — notas cortas y
      // redondas que dejan sitio al one-drop. Con el banco sostenido, las notas se solapaban
      // y emborronaban el hueco del contratiempo.
      bass: "bass-electric-muted",
      guitar_rhythm: "guitar-electric-clean",
      // La solista con la hollow cálida (2026-09-23, lector `timbre`: con la misma limpia que el
      // skank sonaban juntas 61 compases y se oían como una sola voz). El skank sigue limpio y
      // seco; la línea solista toma el color redondo de la guitarra de jazz del rocksteady.
      guitar_lead: "guitar-electric-jazz",
      // MELODÍA de horns = TROMPETA brillante (U Iowa, 3 capas), no trombón: un trombón solo en
      // registro grave llevando la melodía sonaba "tétrico/fúnebre". La trompeta canta arriba
      // (alegre, soleado) y el trombón queda de APOYO grave (brass) → sección de horns real.
      lead: "trumpet",
      keys: "trumpet",   // la pista keys recibe los clips de melodía → horns brillantes
      // SECCIÓN DE TROMPETAS (2026-09-06): con el riff de HornsDeReggae (dos voces en bloque,
      // a contratiempo) la pista brass es la sección, no un apoyo grave; el trombón solo con
      // el riff sonaba a "funeral". Vuelta: "trombone".
      brass: "trumpet",
      // bubble del reggae = SYNTH Hammond aditivo (trigger-one-shot fuerza synth por
      // defecto: drawbars en frec. exactas + key-click; NO el sample que desafina).
      organ: "organ",
      pad: "organ",
      chords: "organ",   // colchón Hammond sostenido (2026-09-07: cuerpo)
      arp: null,
      strings: null,
    },
    ska: {
      guitar_rhythm: "guitar-electric-clean",
      guitar_lead: "guitar-electric-clean",
      // Melodía de horns = TROMPETA brillante (ska es enérgico/soleado); trombón de apoyo (brass).
      lead: "trumpet",
      keys: "trumpet",   // horns melódicos brillantes (la pista keys recibe los clips)
      brass: "trombone", // stabs graves de apoyo
      organ: "organ",    // synth Hammond aditivo (default), no el sample
      bass: "bass-electric",
      arp: "rhodes",
      // EL YUNQUE QUE SE COLÓ (2026-08-03, quienSono() del usuario en ska): la pista `perc`
      // no estaba declarada, así que cogía del pool del género… y le tocaba `metal-perc`,
      // que es el yunque/brake-drum de industrial y hardtechno — el golpe de fábrica de
      // EBM sonando en un ska. Tercer sitio donde aparece el mismo "slot sin
      // declarar" (instrument en ska/reggae, brass en balcánica, y ahora este).
      // Un ska lleva batería, guitarra, metales y bajo: no hay percusión de apoyo que
      // añadir, así que se calla en vez de sortear otro forastero.
      perc: null,
    },

    // Jazz / funk: piano y contrabajo predominan. El viento solista es el SAX (no la
    // trompeta: su sample sonaba a "pato/moscardón" expuesto; el sax no pasa por la
    // saturación brass y suena más limpio). El sax se turna el solo con el piano (keys).
    jazz: {
      lead: "sax",
      keys: "piano-acoustic",   // comping de combo CLÁSICO: piano ACÚSTICO real (antes rhodes eléctrico = más fusión/soul)
      // TROMPETA, no un tercer saxo (2026-08-10): jazz declaraba `sax` en lead, brass Y
      // guitar_lead, y el que suena es guitar_lead. Con la trompeta el combo tiene los dos
      // vientos del hard bop, que exponen el tema juntos (ver la estructura en band-composer).
      brass: "trumpet",
      guitar_lead: "sax",
      pad: "piano-acoustic",
      chords: "piano-acoustic",
      bass: "upright-bass",
      // guitar-classical→jazz (2026-07-10): el comping de combo es la eléctrica
      // de jazz limpia (banco con 3 capas de velocidad), no la clásica de concierto.
      guitar_rhythm: "guitar-electric-jazz",
    },
    funk: {
      lead: "rhodes",
      pad: "organ",
      // CLAVINET (2026-07-28): el teclado que DEFINE el funk (el del soul-funk de los 70).
      // Va en `keys` — comping rítmico — y el rhodes se queda con la melodía.
      keys: "clavinet",
      // SLAP (2026-07-28): el pulgar y el pop SON el funk. Hasta ahora el funk usaba el
      // mismo bajo sostenido que el resto y le faltaba justo el gesto que lo define.
      // SLAP FUERA (2026-08-31, medido). `bass-electric-slap` tiene 5 muestras para 12
      // semitonos, con un hueco máximo de 5 → hasta ±2,5 semitonos de estiramiento: el
      // PEOR banco de bajo del proyecto (bass-pick-kar ±1,0, double-bass ±0,5), y en el
      // instrumento más expuesto de la mezcla. Se veía en el quienSono() del usuario en
      // funk: la columna de semitonos daba 2 y 3 golpe tras golpe (slap_43 sonando un
      // 45, slap_48 un 51), mientras el metal con bass-pick-kar iba a 0-1.
      //   Se pasa a `bass-electric` (13 muestras, ±1,5) y no a bass-pick-kar (±1,0) a
      //   propósito: la púa es de rock y aquí importa que siga sonando a dedos.
      //   SLAP DE VUELTA (2026-09-07): el banco tiene ahora dos capas (pulgar + POP de FluidR3
      //   "Pop Bass", vel ≥ 100) y el acento del slap por fin suena a tirón. Sigue con 5 zonas:
      //   el estiramiento del tramo 43-48 queda; si el oído lo delata, volver a bass-electric.
      bass: "bass-electric-slap",
      // Mismo caso que el blues (ver su nota): `brass` sin declarar caía al preset synth
      // `lead`, a −9 dB y con centroide de 192 Hz. El stab de metales del funk lo lidera la
      // trompeta.
      brass: "trumpet",
      guitar_rhythm: "guitar-electric-clean",
      // La plantilla de funk TRAE pista guitar_lead ("Guitar"), pero sin esta línea el
      // resolutor devolvía null y el trigger caía al preset synth "lead": la guitarra
      // solista del funk sonaba a sintetizador.
      // SOLISTA CON CUERPO, CHANK LIMPIO (2026-09-23, lector `timbre`): con la misma limpia en las
      // dos, sonaban juntas 26 compases por canción y se oían como UNA guitarra — el solo se
      // perdía dentro del chank. La rítmica se queda en la single-coil limpia (el chank ES el
      // funk); la solista pasa a la de ataque gordo, la del solo largo de funk psicodélico.
      guitar_lead: "guitar-electric",
    },

    // Salsa/latin/bossanova/soul: combo híbrido tipo jazz (piano/keys + viento solista por
    // guitar_lead + metales). Piano acústico para salsa/latin/bossa, rhodes para soul.
    salsa: {
      keys: "piano-acoustic",
      guitar_lead: "trumpet",   // viento solista = TROMPETA VSCO CC0 (susvib, suena bien; registro 41-72). La icónica de salsa.
      // Apoyo de metales por debajo: dos trompetas simultáneas (guitar_lead + brass)
      // creaban "dos voces agudas" y una capa chillona poco natural.
      brass: "trombone",
      strings: "strings-ensemble",        // cuerda de CHARANGA (violines, entra en chorus/bridge)
      bass: "upright-bass",
      guitar_rhythm: "guitar-spanish",
    },
    latin: {
      keys: "piano-acoustic",
      guitar_lead: "trumpet",
      brass: "sax",
      pad: "strings-ensemble",   // era "conga": percusión pitcheada NO sostiene armonía; colchón de cuerdas
      // BAJO (07-24, "en latin sigue el bajo palo"): era bass-electric (eléctrico de púa) → en capa
      // pp sonaba PLUCKY/seco = "palo", percusión y no cuerda. El bajo de latin es un CONTRABAJO/baby
      // bass, redondo, con tumbao — como jazz/bossa/SALSA (que ya lo tenían aquí). ESTE mapa es el que
      // asigna de verdad la pista bass (getGenreTrackInstrument/sync-genre-instruments), NO el pool
      // GENRE_BANKS. Diagnóstico por quienSono() del usuario: bass=bass-electric aún en r214.
      bass: "upright-bass",
      guitar_rhythm: "guitar-spanish",
    },
    bossanova: {
      keys: "piano-acoustic",
      guitar_lead: "sax",
      guitar_rhythm: "guitar-spanish",
      bass: "upright-bass",
      // `pad` NO se declara: el blueprint de bossanova no crea esa pista, así que la
      // declaración era letra muerta (lo canta check:declared). El vibráfono seguía
      // colándose igual, pero por la puerta de atrás — el POOL se lo daba a `strings`,
      // duplicando color y amontonando la octava. Ahora strings lleva su cuerda.
      chords: "guitar-spanish",
      arp: "marimba",
      // `brass` sin declarar caía al preset synth genérico (ver la nota del blues). En la bossa
      // el metal es el saxo suave — el sonido de la bossa con saxo—, no una sección de fanfarria.
      brass: "sax",
      // strings e instrument SIN DECLARAR (2026-08-07): al no estar en el mapa caían al
      // POOL, y salía lo peor posible — `instrument` cogía GUITAR-SPANISH, o sea una
      // SEGUNDA guitarra española tocando otra línea encima del violão y en su mismo
      // registro, y `strings` cogía vibraphone, duplicando el color del arp/marimba.
      // Dos veces el mismo timbre en un trío acústico es duplicación, no arreglo; y
      // dejar que el pool elija por una pista no declarada es la puerta por la que se
      // cuelan los timbres del género anterior. En una bossa la voz que contesta al
      // violão es la FLAUTA (la bossa con saxo de los 60) y las cuerdas son colchón.
      // OJO, medido: esto NO arregla el amontonamiento de medios (A/B sembrado: 16%→26%
      // y 22%→20% de pasos apiñados, sin efecto). Esa sigue siendo una deuda abierta y
      // su causa es de ORQUESTACIÓN —cuántas voces suenan a la vez—, no de timbre.
      instrument: "transverse-flute",
      strings: "strings-ensemble"
    },
    soul: {
      keys: "rhodes",
      guitar_lead: "sax",
      // brass: TROMBONE (VSCO, cálido) en vez de trumpet — los stabs Memphis del
      // soul piden metal grave-medio; la trompeta susvib clásica sonaba orquestal
      // y "a pato" en frases cortas. strings: cuerda Motown (violin VSCO).
      brass: "trombone",
      strings: "strings-ensemble",
      // SOUL: el bajo de Motown es un P-Bass con cuerdas FLATWOUND y espuma bajo el puente —
      // apagado, redondo, sin brillo de traste. El bajo del soul de los 60 no suena a bajo de rock con otras
      // notas: suena a otro instrumento. Compartía banco con metal y punk (2026-08-29).
      bass: "bass-electric-muted",
      guitar_rhythm: "guitar-electric-clean",
    },

    // Pop: limpio con rhodes/fm-piano
    pop: {
      // fm-piano → pluck synth (2026-08-04, informe integral): el banco fm-piano tiene
      // TRES muestras (C3/C4/C5) para 24 semitonos — el lead de pop tocaba el 21 % de sus
      // notas a ≥4 st de la muestra más cercana (registro-fuera-de-banco ALTA, y el peor
      // "muestra-estirada" del catálogo tras palimpsesto). Sin más wavs disponibles no hay
      // clamp que lo arregle: el hueco de 12 st es del material. El pluck sintetizado no
      // estira nunca y ES el lead del pop moderno (synth-pop); el color FM queda para
      // palimpsesto, cuyo plegado sí se apretó al entorno real de esas 3 muestras.
      lead: "pluck",
      pad: "pad",   // synth pad limpio del pop moderno, no rhodes
      bass: "bass-electric",
      guitar_rhythm: "guitar-electric",
      // CHORDS SIN DECLARAR = PAD SOSTENIDO (2026-08-10, oído: "pop mejorable, con parones y
      // silencios constantes"). El quienSono del usuario lo enseñaba crudo: las únicas voces
      // que sonaban eran `chords` con "(synth) pad", `bass` y el lead. Sin entrada aquí,
      // `chords` caía al pad — y un colchón sostenido no MARCA: no tiene ataque, así que la
      // armonía no da pulso y entre frase y frase no queda nada sujetando la canción. Eso es
      // lo que se oye como parón, aunque técnicamente haya notas sonando.
      // El piano es el instrumento de acordes del pop, y además ataca en cada golpe.
      chords: "piano-acoustic",
      keys: "piano-acoustic",
      // CUERDAS DE VERDAD EN EL ESTRIBILLO (2026-09-29, censo: pad+strings con el mismo "pad" en las
      // 3 canciones, 30 compases). La política de colchón le da a pop "cuerdas en el estribillo", pero
      // `strings` no estaba declarada y caía al preset synth `pad`, el mismo timbre del pad. En el
      // estribillo sonaba un segundo colchón en vez de la sección de cuerda.
      strings: "strings-ensemble",
    },
    synthwave: {
      // EL SOLISTA ERA UN PIANO FM DE NUEVE MUESTRAS (2026-09-09, oído "los sintes se oyen
      // enterrados"). `fm-piano` es el banco que el comentario del arp, tres líneas más abajo,
      // critica por eso mismo: nueve muestras separadas 3 semitonos, casi todas las notas
      // estiradas y cada una de un color. Como ARPEGIO se corrigió en agosto; como LEAD —la
      // melodía del género— se quedó. Medido con eval:balance en tres corridas: el lead a
      // −18,0 / −24,3 / −26,8 dB con la batería en −17,8 / −18,9 / −17,5, o sea el
      // protagonista hasta 9 dB por debajo del acompañamiento, y por debajo también del pad.
      // El solista de synthwave es un LEAD de sierra con cuerpo (3 voces de unísono y sub),
      // que además es lo idiomático del género. El piano eléctrico sigue en la paleta del
      // reroll como color ocasional, que es su sitio.
      lead: "lead",
      pad: "supersaw",   // supersaw ochentero brillante — diferencia synthwave del darkpad de techno
      // synth_stab: RETIRADO del blueprint el 2026-09-22 — se creaba y el plan lo apagaba en
      // las seis secciones, así que no sonó nunca. Su timbre declarado (`pluck`, del barrido
      // del 08-28) se va con ella: declarar timbre para una pista que no existe es lo que
      // hace creer que suena. Si vuelve, vuelve con su sección.
      // OJO al ponerle timbre si vuelve: `pluck` es HOY el del arp, tres líneas más abajo.
      // ARP DECLARADO (2026-08-28) — al arp no le llegó aquel barrido y le pasaba lo mismo
      // que al stab, pero peor. Cazado con quienSono: estaba cogiendo del pool el
      // `fm-piano`… que es el banco del LEAD de este mismo género, un piano FM de NUEVE
      // muestras separadas 3 semitonos. Un arpegio recorre muchas notas seguidas, así que
      // casi todas salían estiradas 1-3 semitonos y cada una con un color distinto: parte
      // de "los instrumentos van a distinto rollo" era esto, timbre y no armonía.
      // `bell` es sintético (sin muestras que estirar), es el arpegio de campana de
      // la escuela de Berlín y las bandas sonoras de sintetizador, y no pisa a nadie: el stab ya es pluck y el pad
      // supersaw. Si en 16avos tintinea de más, `pluck` es la alternativa obvia.
      arp: "pluck",   // 2026-09-08: el motor a 16avos pide el PLUCK (sierra + snap de filtro); la campana (seno) no tiene armónicos que mover → "sin vidilla"
      // BAJO: bass-electric, Y ME DESDIGO DEL sub (2026-08-11, dos horas después). Lo cambié
      // a `sub` leyendo "es como fallback" como queja contra el eléctrico — pero la queja
      // real era el CONTRABAJO heredado de otro género (eso lo curan las recetas, abajo).
      // El sub es un seno redondo que en altavoces normales desaparece, y el usuario lo
      // clavó en cuanto lo oyó: "antes sonaba mucho más completo, ahora parece ambiental".
      // Medido: bass a −28,8 dB, el fondo del género evaporado. El bass-electric con el EQ
      // del género ES el pulso synthwave con cuerpo; se queda.
      bass: "bass-electric",
      // LA SEGUNDA VOZ SONABA CON EL TIMBRE DEL COLCHÓN (2026-09-21, el usuario: "parece que
      // hay sintetizadores compitiendo entre sí o duplicados"). `instrument` no estaba
      // declarada aquí —ni en la tabla extendida de electrónicos—, así que caía al
      // `fallbackPreset` de la identidad del género, que es **supersaw**: exactamente el mismo
      // preset que el `pad` de tres líneas más arriba. Y no es un solape teórico:
      //   · el plan de capas le da voz en intro, build y outro, que son tres de las secciones
      //     donde el pad TAMBIÉN suena (el colchón entra desde el compás 1 desde el 09-09);
      //   · las dos escriben con el mismo generador (ElectronicMelodyGenerator), que es lo que
      //     ya se cazó el 09-15 con "suenan dos leads";
      //   · y synthwave es familia `club`, así que la excepción de la contramelodía de club
      //     deja a `instrument` FUERA del registro negociado: ni siquiera se aparta por octavas.
      // Dos voces, un timbre, la misma altura y ninguna autoridad separándolas.
      //
      // `bell` es el que pedía el hueco: sintético (no hay muestras que estirar), es el arpegio
      // de campana de la escuela de Berlín y el cine de sintetizador que este mismo archivo cita como idioma del
      // género, y está lejos de todos — seno+triángulo con filtro a 4400 contra las dos sierras
      // del supersaw a 3200, y con una cola de 0,55 que el pluck del arp (0,24) no tiene. El
      // aviso de "si tintinea de más" del arp era para un ostinato de 16avos; esto es un
      // contracanto de pocas notas en las secciones donde el lead calla.
      instrument: "bell",
      // La cama del synthwave (2026-08-31): darkpad, el colchón analógico oscuro de fondo.
      // Distinto del `pad` (supersaw, ancho y brillante) a propósito: si fueran el mismo
      // timbre no habría capa nueva, habría el pad sonando dos veces.
      texture: "darkpad",
    },

    // Urban: 808 no es un bank, usa synth nativo. Solo mapeamos lead/pad melodicos.
    trap: {
      lead: "bell",     // campana melódica = sonido icónico del trap (antes fm-piano genérico)
      pad: "darkpad",   // pad oscuro/atmosférico del trap, no rhodes cálido
    },
    // UNA VOZ, UN TIMBRE (2026-09-17, inventario de timbres): el mapa solo declaraba lead y pad, y
    // las otras tres pistas melódicas caían al mismo repuesto — CINCO voces de rhodes sonando a la
    // vez (medido). Un disco de boom-bap tiene el rhodes del sample, el órgano del coro, la campana
    // del gancho y el piano del bucle: los cuatro timbres salen de su propia paleta de lead, no de
    // fuera del género.
    hiphop: {
      // OJO (2026-09-17): el blueprint urbano NO crea pista `lead` — crea melody, chords,
      // arp y pad. Declarar aquí el rhodes lo dejaba MUDO: al dar timbre propio a melody
      // se le quitó el repuesto que lo hacía sonar por debajo. El rhodes del sample es el
      // colchón sostenido de un disco de boom-bap, así que su sitio real es `pad`.
      lead: "rhodes",   // boom-bap: el rhodes cálido SÍ es idiomático aquí
      pad: "rhodes",    // el colchón del sample; las otras tres voces ya tienen timbre propio
      chords: "organ",
      arp: "bell",
      melody: "piano-acoustic",   // el bucle de piano del hook
    },
    drill: {
      lead: "bell",     // campana oscura = el lead siniestro icónico del drill (antes fm-piano)
      pad: "darkpad",   // drill = oscuro/siniestro
      // Mismo caso: chords repetía el darkpad del pad y melody la campana del lead (medido).
      chords: "dark-chord",
      melody: "pluck",
    },
    reggaeton: {
      lead: "trumpet",
      // melody = el HOOK del peak (plan de capas urbano: entra solo en el clímax).
      // Del pool le caía TROMPETA susvib (banco real, "a pato" en frases cortas
      // expuestas); el hook urbano moderno es synth. (2026-07-09)
      melody: "lead",
      pad: "pluck",     // pluck/marimba sintético del dembow, no rhodes
    },
    afrobeats: {
      lead: "rhodes",
      melody: "lead",   // hook del peak en synth (ídem reggaetón)
      pad: "marimba",   // marimba/balafón — color africano, no otro rhodes
      bass: "bass-electric",
    },

    // CELTIC: paleta acústica del folk atlántico. lead = fiddle (violin); flute =
    // txistu aprox.; strings/pad sostienen el BORDÓN con cello/acordeón (el alma del
    // sonido celta); bass = contrabajo. La rotación del solista (gaita/acordeón/flauta)
    // por canción llega en Fase 2 vía GENRE_LEAD_PALETTE.
    // MEDIEVAL. El reparto no es "qué instrumento pega" sino QUÉ EXISTÍA: el oud es
    // literalmente el antepasado del laúd europeo (entró por al-Ándalus), el qanun hace de
    // salterio, el framedrum es el pandero de marco y el harmonium sostiene el bordón como
    // lo haría un organetto o una zanfona (que no tenemos). La viela se aproxima con cello.
    // NO hay guitarra ni piano: son siglos posteriores.
    medieval: {
      // 2026-09-16: era "oud", que salía de un sf2 sin licencia y se retiró; ese nombre
      // suena hoy a saz (43-64) y el atril medieval pide 55-72. El arpa de folk (VCSL CC0,
      // 48-92) cubre el atril entero y es, además, más medieval que un laúd árabe.
      lead: "folk-harp",
      flute: "flute",
      // CUERDA MEDIEVAL (2026-08-03, oído: "hay instrumentos que no pegan"). El chelo
      // y el CONTRABAJO son de los siglos XVI-XVIII: en el s. XIII no existían. La
      // cuerda frotada de esta música es la VIELA/fídula, un instrumento de brazo y
      // registro agudo — la viola es su pariente vivo más cercano de los bancos que
      // hay (49 notas cromáticas, 48-96). El grave lo lleva el chelo como sucedáneo
      // de viola da gamba: sigue sin ser medieval, pero es de familia y está una
      // época más cerca que el contrabajo. Continúa la limpieza que ya hizo el 07-27
      // con el pad y los acordes (harmonium→órgano renacentista, qanun→salterio) y
      // que dejó estas dos pistas sin revisar.
      strings: "viola",
      // Sustituidos por los instrumentos EUROPEOS reales (2026-07-27, VCSL CC0):
      // el harmonium es del s. XIX e indio, y el qanun es árabe. El órgano renacentista
      // y el salterio son los que de verdad tocaban esta música. Los proxies siguen
      // siendo correctos para arabic e indian, donde no se tocan.
      pad: "renaissance-organ",
      chords: "psaltery",
      keys: "organ",
      bass: "cello",   // viola da gamba de mentira, pero de familia (ver nota en strings)
      guitar_lead: null,
      guitar_rhythm: null,
    },
    celtic: {
      lead: "violin",
      fiddle: "violin",
      // EL SEGUNDO VIOLÍN QUE NADIE PIDIÓ (2026-09-14, el usuario oyendo celta: "el violín aún
      // tiene algún pequeño bug, hay cosas que no le están saliendo bien del todo"). Es el MISMO
      // fallo que documenta balkan aquí abajo, entrando por la misma puerta: el arreglo crea
      // `instrument`, suena (44 disparos en 90 s, fader 0,81) y este mapa no lo declaraba, así
      // que cogía del pool del género… donde está el violín. O sea DOS violines: uno tocando la
      // tonada y otro haciendo de acompañamiento con el banco de un SOLISTA.
      // Y salía mal por partida triple, medido en el panel del usuario: como no es cuerda
      // pulsada, CeltaDrone lo mandaba a la rama de bordón en vez de a la de rasgueo, y la red
      // de registro subía ese bordón a la tesitura del violín solista → notas 69-86 saltando
      // 7,9 semitonos de media (el 47 % de los pasos con saltos ≥7) y bucles de 1,32 s para
      // sostener lo que un violín no sostiene. Un bordón agudo, saltarín y estirado.
      // El banjo lo arregla de tres maneras a la vez: no duplica al lead, entra por la rama de
      // COMPING de CeltaDrone (rasgueo raíz+5ª en 43-55, que es lo que hace un backing de
      // sesión) y, siendo pulsado, no necesita bucle para durar. El tenor banjo es instrumento
      // de sesión celta de pleno derecho — el género ya tiene caras banjo-reel y banjo-jig.
      instrument: "banjo",
      // flute = flauta TRAVESERA (VSCO-2, "aire cálido, más presente que el recorder") en vez
      // del recorder fino: es el Irish flute de madera, más auténtico y bonito para el folk celta.
      flute: "transverse-flute",
      strings: "cello",
      pad: "accordion",
      chords: "accordion",
      bass: "upright-bass",
    },
    // BALKAN / brass band: lead = clarinete/violín gitano (melodía adornada); flute =
    // travesera; strings/pad sostienen con violín/acordeón; chords = acordeón (oom-pah);
    // bass = tuba (upright-bass aprox.). La rotación del solista por canción llega vía
    // GENRE_LEAD_PALETTE (clarinete/trompeta/violín/acordeón).
    balkan: {
      lead: "clarinet",
      // EL SLOT SIN DECLARAR (2026-08-03, oído: "balcánica suena feo, fantasmal"). El
      // arreglo crea `instrument` y suena —medido, 116 disparos— pero este mapa no lo
      // declaraba, así que cogía lo que hubiera en el pool del género… donde está el
      // ACORDEÓN. Y `chords` ya es acordeón: el mismo choque de dos acordeones que se
      // diagnosticó el 07-29 aquí abajo, entrando por otra puerta. El violín es la otra
      // voz cantable de una banda balcánica (clarinete y violín se turnan el solo) y no
      // duplica a nadie: ni al clarinete del lead, ni al acordeón del ritmo, ni a los
      // metales. Ver el mismo hueco en ska/reggae, del mismo día.
      instrument: "violin",
      // FORMACIÓN DE TRES (2026-07-30, oído): flute, strings y pad
      // salieron del blueprint porque clarinete + flauta + cuerdas + trompa + trompeta +
      // acordeón como capas CONTINUAS no es una fanfarria — son seis melodías pisándose,
      // y el oído lo lee como desafine (no lo era: cada voz estaba en su escala, ver
      // r375/r380). La formación clara es clarinete líder + trompeta de respuesta +
      // acordeón al ritmo. Sus declaraciones se retiran de aquí porque sin track en el
      // blueprint son inertes y check:declared las marca. Si algún día vuelven al
      // blueprint, los bancos son transverse-flute / strings-ensemble / french-horn
      // (balkanbeats los conserva, ahí sí existen esos tracks).
      // DOS ACORDEONES (2026-07-29, oído: "las dos acordeones suenan a destiempo y suena
      // fantasmal" + "el acordeonista parece que no sabe tocar más que dos notas"). El
      // blueprint crea `pad` ("Acordeón") y `chords` ("Acordeón ritmo") y AMBOS tenían el
      // mismo banco: dos capas del mismo timbre con ritmos distintos no se oyen como dos
      // instrumentos, se oyen como UNO mal tocado, y al solaparse en el mismo rango se
      // cancelan por fase — lo "fantasmal". Celtic ya lo había resuelto en su día ("sin
      // chords: duplicaba accordion y embarraba").
      //
      // El acordeón se queda con el RITMO, que es su papel en una banda balcánica y donde
      // tiene movimiento; en `pad` sostenía una o dos notas por compás, de ahí lo del
      // acordeonista de dos notas. El colchón pasa a la trompa: en una fanfarria el "pah"
      // del oom-pah lo hacen los metales medios mientras la tuba pone el "oom".
      chords: "accordion",
      brass: "trumpet",   // la voz de la fanfarria; su track no existía en el blueprint
      // TUBA real (auditoría 07-17): el banco existía (MIDI 22-62) pero el oom-pah
      // sonaba con contrabajo — la seña del brass band es el "oom" de tuba. Las
      // recetas afinan por subgénero (bulgaro→eléctrico, anatolio→contrabajo).
      bass: "tuba",
    },
    // BALKANBEATS: misma paleta balcánica/gitana (clarinete/violín/acordeón/trompeta) PERO sobre
    // base electrónica → BASS ELÉCTRICO (dub) en vez de contrabajo. El solista rota por
    // GENRE_LEAD_PALETTE. Sin guitarras (no es banda de guitarras).
    fusion: {
      // La banda de electro-funk: metales y teclados REALES sobre producción electrónica.
      // El lead lo rota la paleta por canción (la más ancha del catálogo — el "con todo"
      // del encargo, un invitado por canción); aquí solo el defecto.
      // El defecto es SOLO red de seguridad: en fusión el solista lo sortea la paleta por
      // canción y no hay voz de la casa. Era `trumpet`, que es exactamente el banco de
      // `brass` — cuando el sorteo no llegaba a tiempo, el solista y su propia sección de
      // metales eran el mismo timbre y la voz principal no se despegaba del fondo (el
      // mismo choque que el clon heterofónico). `sax` sigue siendo la voz de metal del
      // funk sin doblar a la sección.
      lead: "sax",
      brass: "trumpet",
      keys: "clavinet",           // clavinet de soul-funk sobre un four-on-the-floor
      // chords: la voz armónica SOSTENIDA (vuelve 2026-09-02 tarde, "le falta armonía").
      // En caras de máquina el resolutor lo pasa a dark-chord; aquí el defecto de banda.
      chords: "rhodes",
      // guitar_rhythm/guitar_lead FUERA del blueprint (2026-09-02, "me chirría"): la voz
      // de color es brass. Declararlos sin pista sería el descarte silencioso de check:declared.
      bass: "bass-electric",
      // pad EXPLÍCITO al preset synth (2026-08-25: "sin declarar" lo dejó MUDO — el
      // maratón lo cazó a la primera). El colchón electrónico es media identidad.
      pad: "pad",
      synth_stab: "organ",   // el stab de house prestado (caras rave/sintenocturno/darkpop)
      // arp DECLARADO (2026-08-26). El blueprint lo crea desde el 08-25 ("el rave melódico ES un
      // arpegio") pero aquí no estaba, así que cogía del pool: pista sin declarar =
      // timbre que nadie ha decidido y que puede cambiar según lo que haya cargado.
      // Medido en radio: 139 disparos de `pluck` —el mayor contribuyente de síntesis del
      // género— sin que nadie lo hubiera elegido. `pluck` es buena elección para este
      // arpegio, así que se FIJA: la misma nota, pero decidida.
      arp: "pluck",
      // PERC (2026-08-27, "acompañada de más electro"): el clang metálico de industrial
      // como capa de lift/clímax — cadena de 5 eslabones (validate:cadena-de-la-pista-perc).
      perc: "metal-perc",
    },
    balkanbeats: {
      lead: "violin",
      // flute RETIRADA (2026-09-03): el blueprint propio no crea la pista; el solista lo pone la cara.
      strings: "strings-ensemble",
      pad: "french-horn",      // mismo motivo que balkan: dos acordeones se anulaban entre sí
      chords: "accordion",     // el acordeón al ritmo, que es donde tiene movimiento
      brass: "trumpet-stac",
      bass: "bass-electric",
      guitar_lead: null,
      guitar_rhythm: null,
    },
    // ASIANDUB: cuerda/viento índico (oud≈sitar, flauta≈bansuri, violín) + GUITARRA distorsionada
    // (el filo del dub asiático) sobre bajo dub. pad oscuro. La percusión índica (framedrum/djembe) por GENRE_BANKS.
    asiandub: {
      // SITAR (2026-07-28): asiandub es indio-británico; su lead era `oud`, ÁRABE,
      // por el mismo motivo que el indio. Ya hay sitar real.
      lead: "sitar",
      // flute→ney (oído 2026-07-09 "le falta bastante"): el recorder soprano
      // (zonas 72+) tocaba las frases de 67-71 ESTIRADO −5 st (quienSono:
      // Recorder-C4 sonando en notas 67/69 = desafinado y chillón). El ney cubre
      // 60-93 sin estirar y su aliento pega con el "bansuri sobre dub" del género.
      // ney → TRAVESERA RECTA (2026-10-26, el usuario: «aún suena rara la flauta en asian»). Desde el 09-16 el «ney» es la
      // PANFLAUTA de FluidR3 (el ney se retiró por licencia): una muestra cada 3 semitonos, así que casi cada nota sonaba
      // estirada hasta ±1,5 st (medido en directo, tabla-step: 118 de 214 notas). La travesera de Iowa tiene una muestra
      // por semitono (59-97), afinada por muestra el 10-26, y el bansuri ES una travesera: más cerca que una flauta de pan.
      flute: "transverse-flute-recta",
      // CUERDAS (2026-08-27, oído "suenan todas las cuerdas estiradas"): el ensemble es
      // el banco del SWELL (t60 3 s — la nota entra hinchándose y lee como estirada,
      // diagnóstico 08-23), y un tutti sinfónico no es idioma de dub. Violín real:
      // ataque de arco, zonas cubiertas — la cuerda sobre dub del dub cinematográfico.
      strings: "violin",
      pad: "darkpad",
      // El SKANK va con órgano, como en el reggae: el chop de darkpad no corta, difumina.
      chords: "organ",
      // BAJO DE DUB (2026-08-05): `bass-electric` es un bajo tocado a dedo, con ataque —
      // el dub vive de un SUB redondo que sostiene. Una de las tres cosas que el género
      // pedía y no tenía (con el skank y su segunda voz).
      bass: "sub",
      // EL SEGUNDO ATRIL, DECLARADO: el arreglo crea `instrument` y sonaba con VIOLÍN
      // sacado del pool — occidental y ajeno al género. Mismo bug ya corregido en balkan
      // y sin corregir aquí. La segunda voz que pide es el bansuri: travesera recta (ver `flute`).
      instrument: "transverse-flute-recta",
      // guitar_lead/guitar_rhythm iban a guitar-electric y el blueprint NO crea esas
      // pistas: inertes desde siempre. Si vuelve el filo de guitarra del dub asiático, primero la pista.
      guitar_lead: null,
      guitar_rhythm: null,
    },
    // JUNGLE: pads/cuerdas ATMOSFÉRICOS sobre el break (el lead melódico es secundario);
    // órgano para el skank, bajo eléctrico solo si el track lo pide (el sub va por synth).
    jungle: {
      pad: "darkpad",
      strings: "strings-ensemble",
      chords: "organ",
      lead: "lead",
      arp: "pluck",
      // JUNGLE: su bajo es un SUB sintético siguiendo al amen, no un eléctrico grabado.
      // Compartir banco con el rock era herencia de cuando no había sub (2026-08-29).
      bass: "sub",
      // + 2026-10-08 (jungle-por-cara.js): la segunda capa de bajo y los stabs de las caras oscuras.
      reese: "reese",
      synth_stab: "dark-chord",
    },
    // RAGGAMUFFIN: órgano skank (el sello del riddim), hook synth corto tipo toasting.
    raggamuffin: {
      chords: "organ",
      // keys = TROMPETA, como en reggae (2026-10-27, lector `timbre`: chords+keys sonaban juntas
      // con "organ" 78 de 96 compases y se oían como una sola voz). La pista keys recibe líneas
      // de notas (horns), no el colchón: el bubble del órgano ya lo llevan chords y organ.
      keys: "trumpet",
      organ: "organ",   // sin declarar caía del pool a un rhodes en subgraves (17 Hz, nacimiento)
      melody: "lead",
      lead: "lead",
      guitar_rhythm: "guitar-electric",
      // BAJO SINTETIZADO, NO ELÉCTRICO (2026-08-16, oído: "al pasar a raggamuffin sigue el
      // bajo machacando"). Medida de la transición rock→raggamuffin: el bajo SÍ cambia —se
      // reescriben 18 clips y la densidad baja de 4,9 a 4,0 notas por compás— y SÍ tiene
      // idioma propio (BassLineGen lo mapea al one-drop de reggae). Lo único que no cambiaba
      // era el TIMBRE: `bass-electric`, exactamente el mismo que rock. Por eso se oye "lo
      // mismo" aunque técnicamente haya cambiado; el oído reconoce el timbre antes que la
      // densidad.
      //   Y el timbre correcto aquí no es opinable: el raggamuffin ES el dancehall DIGITAL —
      // el género que a partir del riddim digital de 1985 sustituyó el bajo eléctrico por el
      // sintetizado, y esa es su seña. El bajo de púa se queda en reggae roots, que sí es
      // banda real (allí mide bass-electric-muted, correcto).
      // REVERTIR A OÍDO: si pierde cuerpo o se hace demasiado liso, volver a "bass-electric".
      pad: "darkpad",   // el colchón de dub (2026-09-03, "más cuerpo"): oscuro y bajo, sostiene el riddim
      bass: "sub",
    },
    // GYPSYSWING: manouche gitano — violín/clarinete solistas, acordeón, y la GUITARRA ESPAÑOLA
    // como comping rítmico (la pompe del jazz manouche); contrabajo. Sobre groove electro-swing.
    // CANTAUTOR — la canción de guitarra. Reparto pensado como un directo de tres:
    // el que canta (la melodía la lleva la guitarra punteada, cantabile), el que acompaña
    // (guitarra española en arpegios y acordes abiertos) y el contrabajo. La flauta es la
    // SEGUNDA VOZ que contesta en los huecos, no una capa continua — por eso va en
    // `instrument` y no en un pad. Cuerdas discretas como colchón ocasional.
    // Nada de percusión melódica ni sintes: si suena algo eléctrico, deja de ser esto.
    acustico: {
      // LAS DOS GUITARRAS ERAN EL MISMO ARCHIVO (auditoría 2026-08-12). `guitar-classical`
      // es un ALIAS byte a byte de `guitar-spanish`: los dos manifests listan los MISMOS 124
      // wavs, y lo único que los separaba era el gainMul (0.43 vs 0.55) = 2,14 dB. Acustico
      // era el único género del catálogo que usaba las dos a la vez, así que el cantautor no
      // tenía "guitarra que canta" + "guitarra que acompaña": tenía una guitarra doblada
      // consigo misma en el mismo registro, 2 dB más floja. Sin diálogo posible entre ellas.
      //
      // El acompañamiento pasa a `guitar-flamenca`. OJO, ESTO CAMBIÓ (verificado 2026-09-21):
      // cuando se escribió lo de arriba, flamenca tenía 48 ficheros PROPIOS, cero en común con
      // spanish, y clamps distintos (40-72 contra 45-77). Hoy NO: la sustitución de Philharmonia
      // por licencia (4a4c532f, 09-16) repuntó spanish y classical al MISMO directorio que
      // flamenca —los 48 ficheros son ahora idénticos, y el manifest de spanish lo declara a
      // propósito ("es la MISMA guitarra… una sola descarga")—, y las fichas de las dos son
      // iguales (31-96, regla común en fichas-de-instrumento.js:50).
      //
      // El reparto SIGUE EN PIE, pero por otra razón: lo que las separa ya no son las muestras
      // sino el PROCESADO. flamenca va con grain 0,10 + plucked (ventana corta, seca, brillante:
      // el ataque de ciprés) y spanish con grain 0,28 sin plucked (cálida, con cola). Y la
      // separación de ALTURA la pone RegistroNegociado en runtime, que aparta guitar_rhythm del
      // lead por octavas desde el 09-09. Antes de volver a tocar esto: comprobar primero si las
      // dos voces siguen distinguiéndose, porque la premisa de las muestras propias ya no vale.
      lead: "guitar-spanish",        // la voz: melodía punteada con respiración de cantante
      guitar_rhythm: "guitar-flamenca", // el acompañamiento: arpegio y acorde abierto, con el ataque de ciprés
      instrument: "transverse-flute",    // la segunda voz, que responde en los huecos
      strings: "strings-ensemble",   // colchón discreto (entra en estribillos)
      // OJO (check:declared, 2026-09-03): el blueprint de acustico NO crea `chords` — esta
      // fila es letra muerta desde el 08-12. La acústica de ACERO nueva (guitar-acoustic-steel)
      // no se enchufa aquí hasta oír si sustituye a la flamenca en guitar_rhythm.
      chords: "guitar-flamenca",
      bass: "upright-bass",          // contrabajo cálido, con arco de dedo
      // keys NO se declara: el blueprint no crea esa pista (tres voces y aire) y el piano
      // ya entra como SOLISTA por la rotación de canción (receta `nana`), que es como
      // aparece en una canción de autor: llevando el tema, no acompañando de continuo.
      pad: null,                     // sin colchón sintético: aquí no pinta nada
      arp: null,
      brass: null,
      guitar_lead: null,             // el solista ya es `lead`; dos guitarras solistas se pisan
    },
    gypsyswing: {
      lead: "violin",
      strings: "strings-ensemble",
      pad: "accordion",
      chords: "accordion",
      arp: null,
      keys: null,
      brass: "trumpet",
      // LA POMPE, DE ACERO (2026-09-29): era "guitar-spanish" (nylon). El manouche es guitarra de
      // cuerdas de acero (la Selmer manouche): brillo y ataque seco que la pompe necesita para
      // hacer de batería. Además la solista de la cara swing-manouche era el MISMO banco de
      // nylon y las dos se oían como una sola voz (censo: TIMBRE-DUPLICADO en 65 compases).
      guitar_rhythm: "guitar-acoustic-steel",
      bass: "upright-bass",
      guitar_lead: null,
    },
    flamenco: {
      // Flamenco DESNUDO: falseta (lead) + rasgueo (guitar_rhythm) + bajo + palmas/cajón. NADA más.
      // La líder usa el banco español porque guitar-flamenca puede caer a un timbre
      // sintético/fino en algunas rutas; el carácter flamenco lo pone el fraseo.
      // DESDE EL 09-16 LOS DOS BANCOS COMPARTEN LAS MUESTRAS (la sustitución de Philharmonia
      // por licencia los repuntó al mismo directorio; verificado el 09-21: 48 de 48 ficheros
      // comunes). Falseta y rasgueo siguen sonando distinto porque el procesado difiere
      // —flamenca seca y pulsada (grain 0,10), spanish con cola (0,28)— y porque
      // RegistroNegociado aparta al rasgueo por octavas, no porque sean guitarras distintas.
      // Si algún día aparece una segunda nylon CC0, este es el primer sitio donde enchufarla.
      lead: "guitar-spanish",
      guitar_rhythm: "guitar-flamenca",
      // LOS TRES INVITADOS DE LOS PALOS FESTIVOS (2026-09-15): existen SOLO cuando la cara los
      // abre — el blueprint crea la pista únicamente si la receta le declara banco, y al pasar a
      // un palo hondo la poda se la lleva. Declararlos aquí es lo que les da escritor: el
      // enrutador salta las pistas que el género no nombra, y con `null` se creaban MUDAS.
      // No contradicen el "sin 3ª guitarra que emborrone" de abajo: la prohibición era para una
      // tercera GUITARRA, y ninguno de los tres lo es.
      strings: null,                 // sin 3ª guitarra/cuerdas que emborrone
      // `flute` (la VOZ INVITADA de los palos festivos) NO se declara aquí a propósito: la pista
      // existe solo en las caras que le ponen banco, así que declararla en el mapa —que es por
      // GÉNERO— la daría por fija y `check:declarado` la cantaría como "declarada sin track".
      // Su banco sale de `bancos: { flute: … }` de la receta, que pisa este mapa en el punto único.
      keys: null,                    // el piano del flamenco-jazz queda fuera: flamenco no tiene ruta de teclado
      bass: "upright-bass",
      pad: null,
      arp: null,
      chords: null,
      brass: null,
      guitar_lead: null,
      instrument: null,       // sin capa "instrument" extra (era otra guitarra apilada)
    },
    // Classical / arabic / world. Mapeo EXPLÍCITO por nombre de track (los tracks de
    // arabic son "lead" y "ney"). Sin la entrada "ney", getGenreTrackInstrument
    // devolvía null → fallback a primaryBank "oud" → la flauta sonaba a oud y la
    // asignación salía cruzada (lead↔ney). Definir cada track por nombre lo fija.
    arabic: {
      lead: "oud",        // melodía solista (oud / taqsim)
      ney: "ney",         // segunda voz: flauta árabe
      // QANUN, no un segundo oud (2026-08-25, el mismo cuadro que el doble sitar de
      // indian): la heterofonía dobla `instrument` al unísono del lead, y dos ouds
      // idénticos suenan a copia desafinada/flanger, no a takht. El qanun ES la otra
      // cuerda pulsada del takht clásico (oud + qanun + ney + kamanjah) y ya está en la
      // paleta del género. Roza con el invitado qanun-lead (1 de cada 4 canciones dobla
      // qanun con qanun), pero es un cuarto del tiempo frente al oud doble constante.
      instrument: "qanun",
      // strings/pad ya NO doblan con ney: con la pista "ney" (segunda voz) y el
      // reroll pudiendo elegir ney de lead, había hasta 3-4 capas del mismo banco
      // → "el ney se ha subido mucho / la flauta tapa al resto". Violin = kamanjah
      // (cuerda frotada del takht) y accordion = sostén tipo harmonium; ambos ya
      // están en la paleta del género y reciben los microtonos del maqam.
      strings: "strings-ensemble",
      pad: "accordion",
      chords: "oud",
      arp: null,
      guitar_lead: null,
      guitar_rhythm: null,
      keys: null,
      // CONTRABAJO REAL de vuelta (2026-06-05, "el bass está sonando un sinte"):
      // el 808 synth era un parche por el bug de caché ("banco perdido del caché a
      // mitad de canción → caía a synth, inconsistente"), pero esa causa ya está
      // arreglada: MAX_CACHED_INSTRUMENT_BANKS subió 12→32 en desktop (fix "todo
      // suena sintético") y upright-bass está en GENRE_BANKS.arabic (precarga al
      // aplicar el género). Si el banco aún no está cacheado, el fallback natural
      // sigue siendo el synth (sin silencio). En móvil (cap 12, sin carga de
      // bancos en vivo) seguirá el synth por ese mismo fallback — sin regresión.
      bass: "upright-bass",
    },
    indian: {
      // SITAR REAL (2026-07-28). Historial de sustitutos: primero "dantranh" (cítara
      // VIETNAMITA) → el raga "sonaba a vietnamita"; luego "saz"/bağlama (laúd TURCO),
      // que era el mejor sustituto disponible mientras el criterio fue CC0 estricto.
      // Al aceptar MIT aparece el sitar de FluidR3, que es el instrumento de verdad.
      // Merece la pena subrayarlo: el indio no sonaba a indio por el FRASEO, sonaba
      // raro porque llevaba dos iteraciones tocando con el instrumento equivocado.
      lead: "sitar",
      // LA SOMBRA NO ES OTRO SITAR (2026-08-25, oído: "los dos sitar suenan raros").
      // La heterofonía dobla `instrument` al unísono del lead (maqamSegundaVozDobla), y
      // con el MISMO banco eso son dos copias del mismo sample a la vez: con zonas
      // distintas (el round-robin por banco) sonaba desafinado; con la misma, a flanger.
      // En un conjunto indostaní quien sombrea la línea del solista es el HARMONIUM —
      // el acompañante de bhajan/khyal sigue la melodía nota a nota— y el banco ya está
      // en el género (pad/chords): mismo intérprete, ahora también con su papel melódico.
      instrument: "harmonium",
      // HARMONIUM real (2026-07-03, Freesound CC0) de colchón: el acompañamiento
      // devocional índico por excelencia (bhajan/qawwali) — antes violín genérico.
      pad: "harmonium",
      chords: "harmonium",
      strings: "strings-ensemble",
      flute: "transverse-flute",
      bass: "upright-bass",
      guitar_lead: null,
      guitar_rhythm: null,
    },
    nativeamerican: {
      // NEY, NO PANFLUTE (2026-08-07, oído: "las flautas suenan extrañas, sintéticas").
      // La de pan era la idea correcta (soplo vertical) con el banco equivocado: 8 zonas
      // para 42 semitonos = ~6 st de estirado por nota, "el timbre le viaja de una nota
      // a otra" (la nota del propio repo en auto-composer-advanced — sueño la descartó
      // por esto mismo). El ney es el pariente bueno: soplo vertical directo, MUCHO
      // aire audible, ancestral, y banco denso (10 zonas, 52-88, del árabe).
      // LA FLAUTA DE PAN VUELVE (2026-08-31) — el banco de 2026-08-07 YA NO ES ESE.
      // Aquella nota descartó `panflute` con un dato correcto en su momento: "8 zonas para
      // 42 semitonos = ~6 st de estirado por nota", y el usuario lo oyó ("las flautas suenan
      // extrañas, sintéticas"). El banco se ha densificado desde entonces y hoy, medido:
      //     panflute  15 zonas · 54-96 · hueco máx 3 → ±1,5 st
      //     ney       12 zonas · 62-93 · hueco máx 3 → ±1,5 st
      // Empatan en estiramiento, y la de pan tiene MÁS zonas y baja ocho semitonos más
      // (54 frente a 62): justo el registro cálido y medio-grave de la courting flute, que
      // es de soplo por bloque como la de pan, no de caña como el nay árabe.
      //   Lo apuntó el propio usuario: "la flauta pan igual sonaban extrañas porque estaba
      // sin trabajar". Era el banco, no la elección.
      //   (knob retirado el 2026-10-17: maduro, inlineado).
      lead: "panflute",
      // UNA flauta, no dos (2026-08-25, el mismo barrido que cazó el doble sitar de
      // indian): `instrument` es pista de núcleo y con "ney" tejía una SEGUNDA línea
      // independiente con la misma flauta — y este género no está en la lista
      // heterofónica, así que ni siquiera doblaban al unísono: eran dos solistas
      // compitiendo. El idioma es UNA flauta sobre tambor de marco y bordón; el
      // instrument pasa al papel de bordón (pad sostenido, como chords).
      // …pero NO con el mismo preset que `pad` (2026-10-27, lector `timbre`: instrument+pad
      // sonaban juntas con "pad" 42 compases = una sola voz). El bordón es un CORO (voces
      // sostenidas, canto ancestral: banco real). Sigue sin haber segunda flauta. `chords`
      // no se declara: el blueprint de este género no crea esa pista (check:declared).
      instrument: "choir",
      pad: "pad",
      bass: "upright-bass",
      guitar_lead: null,
      guitar_rhythm: null,
    },
    world: {
      // lead era "conga" (percusión pitcheada tocando la melodía). La kalimba es la
      // voz melódica natural de la paleta world; la percusión va por su propia capa.
      lead: "kalimba",
      // pad strings-ensemble→harmonium (2026-08-07, detector "muestra-estirada" en
      // saz-semai): pad Y la pista strings llevaban EL MISMO banco — dos copias del
      // mismo timbre, una estirada por registro → batido desafinado ("fantasmal").
      // El harmonium sostiene igual de bien y es voz world legítima (drone de fuelle).
      pad: "harmonium",
      chords: "accordion",
      // brass: trumpet RETIRADO (2026-09-03): world rehecho por geografías, sin pista de metal.
      bass: "upright-bass",   // era "conga": percusión pitcheada haciendo de BAJO (sin fundamento grave)
      guitar_lead: null,
      guitar_rhythm: null,
    },

    // Ambient / lofi / chillout
    ambient: {
      instrument: "musicbox",  // caja de música: textura frágil y lejana
      // Pad sostenido del synth nativo (no rhodes: era un piano eléctrico
      // percusivo que hacía que ambient no sonara a ambient).
      pad: "pad",
      chords: "pad",
      // KEYS CON PIANO DE VERDAD (2026-09-10, oído artificial con el export ya arreglado). Sin
      // declarar, `keys` caía al preset synth `pad`: tres colchones sintéticos a la vez (keys, chords y
      // pad) — lo "denso/industrial" del ambient. Medido en luminoso con base y control deterministas:
      // parecido a ambient real frente a industrial +0,062 (ruido 0,018), más bello (+0,11), más limpio
      // (+0,14) y mucho más amplio (+0,65); algo menos "serio" (−0,17). El banco ya se precarga para
      // ambient. `strings` queda sin declarar: strings-ensemble no está entre sus bancos y en la prueba
      // cayó al sinte, así que su efecto no está medido.
      keys: "piano-acoustic",
      lead: "fm-piano",
      // Sub synth suave: sin entrada, el canal bass conservaba el contrabajo
      // heredado del género anterior (mismo arrastre que el fix urbano/electrónico).
      bass: "sub",
    },
    // chillout con identidad PROPIA (caras 07-20): era un clon de ambient (pad/pad/
    // fm-piano) — el rhodes y el vibráfono de su GENRE_BANKS nunca aterrizaban porque
    // chords/keys no estaban declarados. Sofá downtempo: e-piano cálido + vibráfono.
    chillout: {
      pad: "pad",
      chords: "rhodes",
      keys: "rhodes",   // 2026-09-03: piano eléctrico para el piano a dos manos (vibráfono → chords)
      lead: "fm-piano",
      strings: "strings-ensemble",
      bass: "sub",   // mismo motivo que ambient: desalojo explícito del bajo heredado
    },
    // LOFI diversificado (2026-07-09, barrido: TODAS las capas caían al fallback
    // rhodes — cero variedad tímbrica, "beat + hiss + un solo teclado bajito").
    // El pool del género (piano/vibráfono/kalimba/guitarra/harp) nunca aterrizaba
    // porque solo lead/pad/bass estaban declarados. Paleta lofi clásica:
    lofi: {
      lead: "rhodes",
      keys: "rhodes",                 // el alma polvorienta (spotlight del plan) se queda
      instrument: "piano-acoustic",   // piano de cinta gastada
      pad: "pad",                     // colchón synth suave (rhodes en pad duplicaba timbre)
      strings: "vibraphone",          // el vibráfono soñoliento
      arp: "kalimba",                 // motivo de caja de música
      chords: "guitar-spanish",       // acordes cálidos de nylon
      // LOFI: el tono apagado de cinta pide el muted, no el eléctrico brillante — su carácter
      // entero es la falta de agudos (2026-08-29).
      bass: "bass-electric-muted",
    },
    mixed: {
      lead: "rhodes",
      pad: "pad",
      chords: "rhodes",
      bass: "bass-electric",
      guitar_lead: null,
      guitar_rhythm: null,
      // `strings` ESTABA EN EL BLUEPRINT Y NO AQUÍ (2026-08-31): cogía instrumento del POOL
      // y, peor, quedaba fuera del gobierno armónico del género (su escritor iba por libre).
      // Se declara la cuerda de sección, que es lo que pide un colchón genérico.
      strings: "strings-ensemble",
    },
    newage: {
      instrument: "celesta",   // textura cristalina (FluidR3, MIT)
      keys: "piano-acoustic",   // el piano a dos manos (2026-09-03): la voz principal de la balada
      lead: "harp",
      pad: "pad",
      // chords: rhodes RETIRADO (2026-09-03): el blueprint nuevo no crea la pista; la armonía la lleva el piano a dos manos (keys).
      strings: "strings-ensemble",  // sección de cuerda real para el lecho atmosférico
      bass: "sub",   // mismo motivo que ambient: desalojo explícito del bajo heredado
      guitar_lead: null,
      guitar_rhythm: null,
    },
    // CLASSICAL — antes SIN mapa explícito → asignación heurística inconsistente: el cello
    // apenas tocaba y el arpa/flauta acaparaban ("algunos instrumentos apenas se escuchan").
    // Orquestación de cuerdas+vientos: el solista (lead) lo ROTA el reroll (violin/cello/
    // flauta/trompeta/arpa/piano); las CUERDAS sostienen (strings=cello, pad=cello,
    // chords=violin) para que tengan presencia; piano y arpa como color.
    // NOTA: el blueprint orquestal solo crea lead/strings/winds/keys (+bass); las claves
    // chords/pad/arp/brass de abajo solo aplican si esos tracks existen (p.ej. heredados
    // de otro género antes de la poda) — el arpa/trompeta "de color" suenan sobre todo
    // cuando el reroll las sortea como LEAD.
    classical: {
      lead: "violin",          // solista por defecto (lo rota el reroll por canción)
      strings: "strings-ensemble",  // SECCIÓN de cuerda real (VSCO-2 CC0), no un solista
      winds: "clarinet",       // VIENTO (madera) — la capa que faltaba
      // EL SEGUNDO ATRIL, CON TIMBRE PROPIO (2026-08-05, oído: "los instrumentos compiten
      // entre sí" en la clásica). `instrument` no está en el blueprint orquestal pero el
      // arreglo lo crea igual y recibe clips: sin declaración caía al timbre por defecto y
      // sonaba DOBLANDO al clarinete en su MISMA octava (medido: clips idénticos entre
      // winds e instrument). Con flauta travesera es otra madera, otro registro y otro
      // color — un atril de verdad, no la sombra del clarinete.
      instrument: "transverse-flute",
      chords: "strings-ensemble",
      pad: "strings-ensemble",
      // ÓRGANO SINFÓNICO (2026-08-23): pista NUEVA en el blueprint, no una declaración más.
      // `chords` y `pad` de aquí arriba llevan años siendo LETRA MUERTA —el blueprint de
      // orquesta solo crea lead/strings/winds/brass/keys— y por eso el colchón sostenido
      // no existía: la cuerda hacía de todo. El órgano es el otro instrumento sinfónico
      // capaz de sostener sin flaquear, y no compite con la sección de cuerda. Es el mismo
      // arreglo que trajo los metales el 07-29 (mapa que declara ↔ blueprint que crea).
      organ: "pipe-organ",
      keys: "piano-acoustic",
      arp: "harp",
      brass: "french-horn",    // trompa sinfónica (VSCO-2), más orquestal que la trompeta
      bass: "double-bass",     // el CONTRABAJO de arco real (V3 fase 2; antes cello estirado)
      guitar_lead: null,
      guitar_rhythm: null,
    },
    // ORCHESTRAL comparte el blueprint orquestal de classical (composer-track-blueprints
    // matchea classical|orchestral) → necesita su propio mapa o los tracks caen a la
    // heurística (winds acababa en rhodes/glass). Mismo reparto que classical.
    orchestral: {
      lead: "violin",
      strings: "strings-ensemble",  // SECCIÓN de cuerda real (VSCO-2 CC0)
      winds: "clarinet",
      instrument: "transverse-flute",   // el segundo atril, con timbre propio (ver classical)
      chords: "strings-ensemble",
      pad: "strings-ensemble",
      // ÓRGANO SINFÓNICO (2026-08-23): pista NUEVA en el blueprint, no una declaración más.
      // `chords` y `pad` de aquí arriba llevan años siendo LETRA MUERTA —el blueprint de
      // orquesta solo crea lead/strings/winds/brass/keys— y por eso el colchón sostenido
      // no existía: la cuerda hacía de todo. El órgano es el otro instrumento sinfónico
      // capaz de sostener sin flaquear, y no compite con la sección de cuerda. Es el mismo
      // arreglo que trajo los metales el 07-29 (mapa que declara ↔ blueprint que crea).
      organ: "pipe-organ",
      keys: "piano-acoustic",
      arp: "harp",
      brass: "french-horn",    // trompa sinfónica (VSCO-2)
      bass: "tuba",            // tuba: bajo de metal orquestal (diferencia orchestral del cello de classical)
      // TIMBALES (2026-08-26): la percusión del género era el kit de rock del blueprint
      // base — centroide medido en 94 Hz, un bombo apagado. El banco existía y estaba en
      // la paleta de orchestral, pero sin pista `perc` no sonaba nunca. El arco de sección
      // ya trata `perc` como PERCUSION, así que entra solo en lift/climax: exactamente el
      // papel de capa dramática que la cabecera de ethnic-section-arc le atribuye.
      perc: "timpani",
      guitar_lead: null,
      guitar_rhythm: null,
    },
    cinematic: {
      lead: "cello",
      // `instrument` DECLARADO (2026-08-14): es el canal global de la app —existe SIEMPRE,
      // aunque el blueprint del compositor no lo cree— y cinematic era el único de la
      // familia orquestal sin declararlo: orchestral y classical piden travesera, newage
      // celesta, lofi piano… y a cinematic el pool le ponía RHODES. Un piano eléctrico de
      // jazz-funk como segunda voz de una banda sonora, medido en 7 mediciones seguidas.
      // La trompa es su color declarado en winds/brass y encaja con el cello del lead.
      instrument: "french-horn",
      strings: "strings-ensemble",
      winds: "french-horn",
      chords: "strings-ensemble",
      pad: "pad",
      keys: "piano-acoustic",
      arp: "harp",
      perc: "timpani",         // el golpe de tráiler (2026-09-02); pista en el blueprint de cinematic
      brass: "french-horn",
      bass: "tuba",
      guitar_lead: null,
      guitar_rhythm: null,
    },
    // INGRAVIDEZ — mapa EXPLÍCITO. Sin él, el reparto automático de GENRE_BANKS
    // le daba la GAITA al pad/synth_pad ("este pad es abusivo, muy alto y
    // protagonista": caña nasal + drone constante de colchón). La gaita queda
    // SOLO para el reroll de lead y el solo atmosférico (bagpipesolo), donde es
    // puntual. El colchón es cristal/aire DETRÁS del arpa.
    ingravidez: {
      // lead/instrument SIN fijar: manda el sorteo por canción (sessionLeadBank —
      // travesera/gaita/flauta/arpa/cello). Con lead:"harp" fijo, cada regeneración
      // del barrido re-imponía el arpa pisando al sorteo ("el arpa siempre vuelve").
      pad: "pad",            // pad synth suave (como ambient), no un banco de caña
      synth_pad: "pad",
      // El bajo, declarado (2026-09-23, censo SIN-MAPA): caía al "sub" genérico por omisión. Mismo
      // timbre, pero ahora es una decisión escrita, como en la familia ambient.
      bass: "sub",
      // glass/kalimba FUERA de TODO el género: eran "los cascabeles todo el rato"
      // — los ACORDES con armónica de cristal tintineaban cada compás-par
      // (IngravidezSustain) y el oído los archivaba como campanillas eternas.
      // Los acordes ahora son colchón synth; las teclas, pad también.
      chords: "pad",
      keys: "pad",
      // strings: vibraphone→cello — el toque ÉPICO: cuerda real sostenida en las
      // oleadas (el vibráfono era otra capa campanil más; el cello da la masa
      // emocional del clímax sin dejar de flotar).
      strings: "cello",
      // arp/guitar_lead ya NO fijados a "flute" — era una causa de "siempre flauta":
      // aunque el lead principal rotase de instrumento, estas capas seguían siendo flauta
      // perpetua. arp→arpa (idiomático del arpegio, banco real); guitar_lead fuera del
      // mapa para que herede el sessionLeadBank rotante por canción.
      arp: "harp",
      guitar_rhythm: "pad",
      synth_stab: "pad",
    },

    // PALIMPSESTO: el contraste de ATAQUES es el material del género — el lead lo pone el
    // sorteo por canción (paleta de campana/mazo/cuerda pulsada: ataque definido, cola
    // larga), el pad da el fondo de ataque LENTO contra el que ese ataque se recorta, y el
    // bajo es sub limpio (peso sin opinión). Pocas capas a propósito: el corpus necesita
    // aire para que se oiga qué motivo vuelve y en qué estado. lead SIN fijar (lección
    // ingravidez: fijarlo pisa el sorteo y "siempre vuelve el mismo").
    palimpsesto: { bass_synth: "sub", pad: "pad", chords: null, arp: null, keys: null, strings: null, synth_stab: null, guitar_lead: null, guitar_rhythm: null },

    // Electronica: los tracks melodicos van a fm-piano/rhodes como proxy de
    // synth (no hay banks de saw/square/reese en el sampler). Los tracks de
    // banda (guitar_*) se MUTAN para que el app no los solape con timpani/
    // bass-electric. Bass lo lleva el synth engine nativo.
    // LA SEGUNDA VOZ DE LOS ELECTRÓNICOS ERA UN PIANO ELÉCTRICO (2026-08-11). De los 18
    // géneros electrónicos, DIECISIETE no declaraban `instrument` — solo hardtechno— y esa
    // pista caía a un fallback que en la práctica es `rhodes`. El usuario lo pilló pegando un
    // quienSono(): en acid y en breakbeat, un Rhodes tocando en MIDI 62-76 sin parar como voz
    // principal. Y no es una capa testimonial: lleva cientos de notas por canción (171 en
    // techno, 195 en minimal, contadas al investigar su nivel) y es la capa MÁS ALTA de la
    // mezcla en los electrónicos.
    //
    // Lo importante: esto se llevaba parcheando por NIVEL desde hace semanas —el comentario
    // de INSTRUMENT_VOL_MUL en run-bar cuenta la historia, "9,5 dB por encima de la siguiente
    // capa melódica en techno, 11,9 en minimal"— cuando el problema no era cuánto sonaba sino
    // QUÉ sonaba: un piano eléctrico en un gabber no se arregla bajándole el fader.
    //
    // Cada género declara ahora su segunda voz, que NO es un segundo solista: en techno y
    // minimal es un arp hipnótico de fondo, en acid la propia 303, en la familia dura el
    // industrial-stab (lo mismo que ya tenía hardtechno). deephouse conserva el rhodes, pero
    // DECLARADO a propósito: ahí el piano eléctrico sí es el timbre del género.
    // SIN `lead`: techno no crea ese track (ver composer-track-blueprints). Declararlo aquí
    // sería pintar timbre para un destinatario inexistente — el no-op silencioso que ya
    // pasó dos veces con `lead: "supersaw"` y `lead: "fm"`, y que caza check:declared.
    // Su voz de arriba es `instrument` (electro-arp), y NO canta melodía: toca el arpegio
    // del pedal, que es el idioma del género.
    // instrument: electro-arp -> pluck y bass_synth: sub (2026-08-16). El arpa sale del
    // género entero por petición del usuario; el sub entra porque techno era el ÚNICO de la
    // familia de club sin pista de bajo (ver composer-track-blueprints).
    // 2026-09-17: pad y chords salían de presets con TRES sierras desafinadas (y voz-ah
    // además con vibrato a 5,4 Hz) = un acordeón por construcción. Ver la nota larga en
    // accomp-reroll.js. Aquí manda la misma regla: en techno, nada que bata.
    techno: { instrument: "fm-golpe-oscuro", bass_synth: "sub", bass_mid: "bass-mid", texture: "cama", pad: "wt-pad-pulso", chords: "wt-stab-synthwave", guitar_lead: null, guitar_rhythm: null },
    // synth_stab declarado en la familia house (2026-07-09): el chord stab ES la
    // firma del género pero el tope de siembra lo cortaba contra chords/pad/lead
    // → SIN-NOTAS. Declararlo aquí lo sella (garantía del mapa) y fija su timbre.
    // ARP SEPARADO (07-29, barrido de "muros de timbre"): house y techhouse tenían rhodes
    // en CUATRO pistas (lead, pad, chords, arp), deephouse pluck en tres y hardtechno
    // industrial-stab en cuatro. Varias pistas con el mismo timbre no se perciben como
    // varios instrumentos: se suman y forman un bloque. Se cambia solo el ARP —el cambio
    // mínimo que rompe el muro— siguiendo lo que ya hacen trance y techno, que son los que
    // suenan abiertos. El timbre de carácter de cada género (rhodes en house, el stab en
    // hardtechno) se conserva en las pistas donde ES la firma.
    // NO se tocan los géneros de banda ni los étnicos: guitar-electric en las tres pistas
    // de guitarra de un rock, o el oud en un árabe, no son un muro — son su instrumentación.
    // FUERA EL ÓRGANO (2026-09-09, oído: "el puto órgano hace que suene a house de hace 20 años,
    // aplana todo"). Tenía razón dos veces: el stab era `organ` (el sonido del house de 1995) y
    // había RHODES en tres pistas a la vez (lead, pad y chords) — de ahí "siempre los mismos
    // sintes". Reparto de disco actual: el stab es un acorde de club corto y oscuro (dark-chord),
    // el pad un colchón sintético, los acordes se quedan en Rhodes (eso SÍ es house) y el solista
    // es un pluck moderno. El órgano se queda donde ES el género: reggae, ska, gospel, funk.
    // SIN ACORDEÓN (2026-09-23, "¿el house sonará a house?"): el stab que sonaba en house era dark-chord
    // —saw+triangle batiendo tras un filtro nasal, el "acordeón por construcción" que ya se sacó de techno
    // el 09-16—. Pasa a fm-epiano: UNA voz, sin detune ni vibrato, ataque corto (la regla de "nada que
    // bata"). Atribuido con el oído artificial (semilla 7, cara jackin, solo este cambio): igual de
    // "house" contra música real (0,725 → 0,727), más duro (+0,23), club↔juguete neutro (+0,02).
    // dark-chord queda solo en la cara `dark`, que lo pide por sus bancos.
    house: { instrument: "pluck", lead: "pluck", pad: "darkpad", chords: "rhodes", arp: "pluck", synth_stab: "fm-epiano", guitar_lead: null, guitar_rhythm: null },
    // trance/goa/psytrance viven SOLO en el bloque trance-family de más abajo.
    // OJO: estuvieron definidos AQUÍ también (claves duplicadas en el mismo literal,
    // gana la última) y el bloque de abajo revirtió en silencio el lead ACID de goa/psy.
    // minimal arp fm-piano→pluck (07-11): mismo estirado ±6 st que trance (raíces C3/C4/C5).
    // UN SOLO GRAVE (2026-10-15, censo de electrónicos, lector `timbre`): minimal no declaraba
    // bass_synth, así que elGraveLoLlevaElSintetico no delegaba y sonaban TRES bajos los 96
    // compases — bass (BassLineGen, sub), bass_synth (TechnoSubOffbeat, sub, el mismo registro:
    // medianas 40 y 38) y bass_mid. Techno, su pariente, ya delega: bass_synth + capa de medios.
    // Knob (se lee al cargar, vale por URL): window.MINIMAL_UN_SOLO_GRAVE = false.
    minimal: { ...(window.MINIMAL_UN_SOLO_GRAVE === false ? {} : { bass_synth: "sub" }), instrument: "electro-arp", bass_mid: "bass-mid", texture: "cama", pad: "rhodes", chords: "rhodes", arp: "pluck", synth_stab: "pluck", guitar_lead: null, guitar_rhythm: null },   // synth_stab declarado (barrido 08-28): el stab seco del minimal, no lo que hubiera en el pool
    // TIMBRE PROPIO (2026-08-30, "el techouse se parece demasiado al house"): techhouse
    // era el mapa de house con UN campo distinto (synth_stab) — mismo rhodes en lead,
    // pad y chords, mismo pluck en instrument y arp. Dos géneros con la misma paleta en
    // cinco pistas suenan al mismo género por mucho que difieran patrón y BPM. El tech
    // house se reconoce por el filtro resonante arriba y el stab de órgano seco, no por
    // el Rhodes cálido, que es la firma del house y del deep: lead → acid (primero de su
    // pool en AUTO_COMPOSER_GENRE_INSTRUMENTS), chords → organ como stab, pad → pad
    // sintético. Así solo comparte con house el pluck de arp/instrument.
    techhouse: { instrument: "pluck", lead: "acid", pad: "pad", chords: "dark-chord", arp: "pluck", synth_stab: "pluck", guitar_lead: null, guitar_rhythm: null },
    deephouse: { instrument: "rhodes", lead: "pluck", pad: "darkpad", chords: "pluck", arp: "rhodes", synth_stab: "dark-chord", keys: null, strings: null, guitar_lead: null, guitar_rhythm: null },   // stab organ→dark-chord (09-09, ver house)
    // LA 303 EN LA VOZ QUE SUENA (2026-08-04, oído en radio: "a acid el lead no le pega").
    // Medido: la ÚNICA voz melódica sonando era el ARP — escrito por AcidLine303, la seña
    // del género — pero con timbre `pluck`: la línea ácida sin resonancia ni slide. El
    // reparto del 07-29 (arp≠lead) dejó la 303 en la voz que apenas suena. La 303 va al arp
    // (donde vive la línea); lead y chords a NULL: el guardián de canales sin ruta
    // confirma que el blueprint de acid NO crea esos tracks — declararles instrumento
    // era la mentira que escondía el bug.
    acid: { instrument: "acid", lead: null, bass_synth: "acid", pad: "darkpad", chords: null, arp: "acid", keys: null, strings: null, synth_stab: "industrial-stab", guitar_lead: null, guitar_rhythm: null },   // synth_stab declarado (barrido 08-28): sin él cogía del pool
    edm: { instrument: "pluck", lead: "supersaw", pad: "darkpad", chords: "pluck", arp: "pluck", keys: null, bass_synth: "sub", strings: "supersaw", guitar_lead: null, guitar_rhythm: null },   // strings=muro de sierras SOSTENIDO (big-room); antes null → preset "pad" por fallback, timbre sin decidir
    // lead: supersaw -> dark-chord (2026-08-16). El supersaw es de trance; ver la nota de
    // la tabla por cara de arriba, que manda sobre esta línea cuando hay receta activa.
    // Este valor es el fallback para la primera canción, antes de que el reroll sortee.
    // EL REESE SONABA DOS VECES (2026-08-16, oído del usuario: "¿el reese sigue duplicado en
    // dnb?" — sí, y de dos maneras). El blueprint de drumandbass/dubstep/breakbeat declara
    // una pista DEDICADA `reese`, y aquí `bass_synth` pedía TAMBIÉN el timbre reese: por
    // defecto sonaban dos reeses a la vez, y encima al mismo nivel (medido: reese −16,7 dB
    // y bass_synth −17,0, las dos pistas más altas tras la batería).
    //   La línea de bass_synth NO está mal escrita — al contrario: mide mediana D2 con notas
    // de 16 pasos (compás entero), que es exactamente un SUB. Lo que estaba mal era el
    // timbre: se le daba el growl móvil de medios a una línea que hace de cimiento. Sub +
    // reese es la arquitectura canónica del género (el sub abajo, el growl encima).
    //   Y la pista `reese` SE DECLARA aquí explícitamente. Sin declarar heredaba el timbre de
    // bass_synth, así que las dos sonaban siempre IGUAL pasara lo que pasara: al cambiar
    // bass_synth a `sub` la primera vez, el duplicado no desapareció — las dos pasaron a
    // sonar `sub` (medido: inst=sub en las dos, en dos pasadas). Es el patrón de siempre:
    // una pista sin declarar no se queda sin timbre, coge el que haya.
    drumandbass: { instrument: "pluck", lead: "dark-chord", bass_synth: "sub", reese: "reese", pad: "darkpad", chords: "pluck", arp: "pluck", guitar_lead: null, guitar_rhythm: null },
    // BREAKBEAT / BIG BEAT (07-30): tenía la paleta IDÉNTICA a edm (supersaw + darkpad +
    // pluck + pluck), y el supersaw es el lead de festival —big room, trance, edm—, justo lo
    // que el big beat no es. El lead pasa a `acid`: el 303 es la firma que comparten sus
    // referentes (el big beat de rave y el big beat psicodélico) porque el
    // big beat británico sale del acid house y del rave, no del techno de club.
    // OJO al arreglar esto: `distorted` parecía la opción obvia por el riff sucio de
    // big beat punk, pero deja la paleta EFECTIVA idéntica a la de dubstep (reese+distorted+
    // darkpad) — se cambia un clon por otro. Con acid no colisiona con nadie: psytrance y goa
    // también llevan lead acid, pero sobre four-on-floor y con tres capas más.
    // Y `bass_synth` estaba SIN DECLARAR pese a que el blueprint lo crea (comparte bloque
    // con drumandbass/dubstep, que sí declaran reese): caía al banco del perfil, sin gobierno.
    breakbeat: { instrument: "pluck", lead: "acid", bass_synth: "sub", reese: "reese", pad: "darkpad", chords: "pluck", arp: "pluck", keys: null, strings: null, guitar_lead: null, guitar_rhythm: null },
    dubstep: { instrument: "pluck", lead: "distorted", bass_synth: "sub", reese: "reese", pad: "darkpad", chords: "pluck", guitar_lead: null, guitar_rhythm: null },
    // DUROS/INDUSTRIALES (hardtechno/industrial/gabber/hardcore/dark): NADA de pianos
    // reales (fm-piano/rhodes sonaban "a piano, agudo, suave"). Synths SECOS y GRAVES:
    // bajo reese/infernalbass, stabs distorted, lead acid/distorted, pad darkpad (frío),
    // + percusión metálica (metal-perc: yunque/chapa) para el golpe EBM/Front-242/fábrica.
    // Los cuatro duros declaraban `drone: "industrial-drone"` y era LETRA MUERTA que
    // engañaba: composer-track-blueprints NO crea ese track a propósito, y lo dice con
    // todas las letras ("el industrial-drone tocando la melodía sonaba a ACORDEÓN"). Al
    // leer solo el mapa parecía que faltaba una capa y que había que añadir el track —
    // justo el "arreglo" que estropearía el sonido. La cama oscura la dan las capas de
    // TEXTURA (industrial-texture = hum de máquina + industrial-rumble-bed = peso grave
    // de samples), que son drones de verdad y no melódicos. Declaración retirada.
    hardtechno: { instrument: "industrial-stab", texture: "cama", lead: "industrial-stab", bass_synth: "infernalbass", synth_stab: "industrial-stab", pad: "darkpad", chords: "industrial-stab", arp: "electro-arp", perc: "metal-perc", guitar_lead: null, guitar_rhythm: null },   // 2026-09-17: MISMO preset sostenido en pad Y chords = el fuelle que el usuario lleva diciendo desde el 09-15 (ver la nota de `dark`, donde ya se arregló). Dos instancias del mismo colchón con voicings distintos baten entre sí. chords pide un acorde CORTO con cola.
    // TRANCE-FAMILY: lead/pad/strings con PRESETS SYNTH (supersaw/darkpad), NO pianos
    // reales — el rol electrónico genérico les colaba fm-piano/rhodes y "no sonaba a
    // trance" (mismo patrón que el fix de techno con violin/cello).
    // arp fm-piano→pluck (07-11): el banco fm-piano solo tiene raíces C3/C4/C5 → el
    // arp (la pista MÁS activa del género, 129 voces/15s medidas) sonaba estirado
    // hasta ±6 st ("⚠ MUY estirado" en el anillo) = gomoso. El pluck synth es el
    // mismo gesto percusivo gated sin estirar samples. SIN OÍR.
    // bass ADEMÁS de bass_synth (2026-08-03): trance/goa/psytrance/dark declaraban el grave
    // SOLO en bass_synth, y su blueprint no crea esa pista (lead/pad/arp/synth_stab). La
    // delegación vaciaba el clip de `bass` y no había nadie al otro lado: medido con espía
    // sobre triggerBass, 400 pasos con clip activo y CERO disparos — cuatro géneros sin grave.
    // El timbre es el mismo que ya pedía el sintético; lo que cambia es que ahora lo toca la
    // pista que de verdad existe. Ver scripts/validate/grave-delegado-tiene-destinatario.js.
    trance: { instrument: "pluck", lead: "supersaw", bass: "reese", bass_synth: "reese", pad: "darkpad", strings: null, synth_stab: "supersaw", arp: "pluck", keys: null, guitar_lead: null, guitar_rhythm: null },
    // goa/psy: el LEAD es un acid/303 chillón y retorcido (su firma), el arp también acid,
    // y los pads OSCUROS. (El bloque de timbres de trance los había pisado a supersaw.)
    // goa bass reese→sub (auditoría 07-16): el canon goa es un sub/saw CORTO rodando
    // en 16ths; el reese detunado lo emborrona. El rolling ya lo pone bassDecayMul 0.38.
    // PENDIENTE OÍR.
    // ARP ≠ LEAD (07-29, oído: "el lead y los instrumentos tapan todo" en psytrance).
    // psytrance/goa/acid tenían el MISMO timbre `acid` en lead Y arp, y medido en vivo con
    // quienSono() los dos disparaban a ~9 notas/segundo con los registros solapados
    // (arp 57-72, lead 69-86). Dos voces del mismo timbre no se perciben como dos
    // instrumentos: se suman en las frecuencias que comparten y forman un muro que tapa
    // percusión y graves. Es el mismo "triple unísono" que ya se cazó en 07-11.
    // El LEAD conserva `acid` —es la firma del género— y el arp pasa a `pluck`, que es
    // justo lo que hacen trance y techno, los dos que el usuario da por buenos.
    goa: { instrument: "pluck", lead: "acid", bass: "sub", bass_synth: "sub", pad: "darkpad", strings: null, synth_stab: "supersaw", arp: "pluck", keys: null, guitar_lead: null, guitar_rhythm: null },   // 2026-09-17: `chords` NO es una pista de este blueprint (crea lead, pad, arp, synth_stab, perc): declararla era una promesa muda. El fuelle que se intentaba arreglar aquí —el mismo preset sostenido en pad Y chords— no podía existir en goa/psytrance. Si algún día el blueprint crea `chords`, el timbre tiene que ser CORTO con cola, no otro darkpad.
    psytrance: { instrument: "pluck", lead: "acid", bass: "reese", bass_synth: "reese", pad: "darkpad", strings: null, synth_stab: "supersaw", arp: "pluck", keys: null, guitar_lead: null, guitar_rhythm: null },   // 2026-09-17: `chords` NO es una pista de este blueprint (crea lead, pad, arp, synth_stab, perc): declararla era una promesa muda. El fuelle que se intentaba arreglar aquí —el mismo preset sostenido en pad Y chords— no podía existir en goa/psytrance. Si algún día el blueprint crea `chords`, el timbre tiene que ser CORTO con cola, no otro darkpad.
    // perc → metal-perc (yunque/brake drum VCSL): la capa "Metal Perc" del blueprint
    // de industrial estaba MUDA (sin instrumento ni escritor) = le faltaba el clang.
    // instrument: industrial-stab -> cama (2026-08-16, oído: "el industrial stab queda mal
    // y tan protagonista, ¿no hay otros sonidos más industriales?"). El problema era de
    // REPARTO: el mismo timbre metálico estaba en DOS pistas —`instrument` y `synth_stab`—
    // y las dos tocaban melodía, así que no es que el stab mandara mucho: es que sonaba
    // DOBLADO. Y el blueprint de industrial solo declara bass_synth, synth_stab y perc, o
    // sea que ese `instrument` es una capa extra de la siembra genérica (mismo caso que la
    // "cuarta capa que sobra" de ska).
    // Pasa a ser la CAMA: drone de fábrica sostenido, sin figura y sin protagonismo. Le
    // quita el doblaje al stab y le da al género el cuerpo que le faltaba, que es más
    // industrial que otro golpe melódico — el industrial metal de Birmingham y de Chicago vive del zumbido continuo,
    // no de dos stabs cantando lo mismo.
    industrial: { instrument: "cama", bass_mid: "bass-mid", lead: "distorted", bass_synth: "infernalbass", synth_stab: "industrial-stab", pad: "darkpad", chords: "industrial-stab", perc: "metal-perc", guitar_lead: null, guitar_rhythm: null },   // 2026-09-17: MISMO preset sostenido en pad Y chords = el fuelle que el usuario lleva diciendo desde el 09-15 (ver la nota de `dark`, donde ya se arregló). Dos instancias del mismo colchón con voicings distintos baten entre sí. chords pide un acorde CORTO con cola.
    gabber: { instrument: "industrial-stab", texture: "cama", lead: "distorted", bass_synth: "sub", synth_stab: "industrial-stab", pad: "darkpad", perc: "metal-perc", guitar_lead: null, guitar_rhythm: null },
    // HARDCORE (07-30): tenía la paleta de gabber IDÉNTICA carácter por carácter (y el mismo
    // perfil de idiom y la misma armonía). Los separaba solo el tempo y el bombo, que ya
    // estaban bien. Pero no son el mismo género: el gabber de Rotterdam es un bombo
    // distorsionado que hace de ritmo y prescinde de melodía; el hardcore de los 90
    // (happy hardcore, Dutch/UK) es trance acelerado — riff cantable y STABS DE PIANO, que
    // son su firma. De ahí lead supersaw (el hoover melódico) y stab fm-piano en vez del
    // muro `distorted` + `industrial-stab`. Mismas pistas: solo cambia el timbre, no se
    // enciende ni se enmudece ninguna capa.
    // (`pad` sigue en darkpad porque el blueprint de hardcore NO crea track de pad — es
    // deuda muda ya conocida; cambiarlo solo habría ensuciado el baseline sin sonar.)
    hardcore: { instrument: "industrial-stab", lead: "supersaw", bass_synth: "sub", synth_stab: "fm-piano", pad: "darkpad", perc: "metal-perc", guitar_lead: null, guitar_rhythm: null },
    // DARK (07-29): tenía TRES pistas con el mismo `darkpad` (synth_stab, pad y chords) —
    // el mismo muro que psytrance, con una capa más. Y un `synth_stab` hecho con un PAD es
    // una contradicción: el stab es un golpe corto que puntúa, el pad es sostenido; puesto
    // así no puntuaba nada, solo engordaba el colchón. Tres capas sostenidas superpuestas
    // es lo que hace que un género oscuro suene a masa en vez de a amenaza.
    // stab → industrial-stab (corto y oscuro, ya en uso en 4 géneros de la familia dura).
    // DOS PADS SOSTENIDOS SUMÁNDOSE = BARRO (2026-08-11, "dark se oye sucio cuando se juntan
    // todos los instrumentos"). dark declaraba `darkpad` en `pad` Y en `chords`: el mismo
    // timbre sostenido, dos veces. Y medido contra techno como control, su pista de acordes
    // dispara 528 notas en 60 s (8,8/s) frente a las 82 de techno (1,4/s) — 6,4 veces más.
    // Un pad tiene release largo, así que a esa cadencia cada nota sigue sonando cuando ya han
    // entrado las siguientes: decenas de voces solapadas de forma permanente. No clippea nada
    // (el SaturationMonitor da 0,00 % en el máster, comprobado) pero embarra el espectro, que
    // es justo lo que se oye como "sucio al juntarse".
    // `chords` pasa a pluck —el mismo remedio que ya usa techno— y así marca la armonía sin
    // acumularse. El colchón oscuro no se pierde: para eso está `pad`, que sigue siendo darkpad.
    //
    // EN EL GRAVE NO HABÍA DUPLICADO, y conviene dejarlo escrito: viendo `infernalbass`
    // declarado en `bass` Y en `bass_synth` supuse dos capas saturadas sumándose y cambié una
    // a `sub`. El guardián check:declared lo paró en seco — el blueprint de dark NO crea la
    // pista `bass_synth`, así que esa segunda declaración era FANTASMA y dark solo tiene un
    // bajo. Mi "arreglo" le habría quitado el infernalbass al género entero, dejándole un seno
    // limpio donde debe haber carácter. Revertido, y la declaración muerta fuera.
    dark: { instrument: "industrial-stab", lead: "distorted", bass: "infernalbass", synth_stab: "industrial-stab", pad: "darkpad", chords: "dark-chord", arp: null, keys: null, strings: "bell", guitar_lead: null, guitar_rhythm: null },   // strings ES la campana fúnebre (DarkBell escribe ahí su tañido "que decae solo"): bell tiene esa envolvente; antes null → preset "pad" sostenido, que aplastaba el gesto. chords ERA "darkpad" (09-15, oído: "el dark chords y el pad suenan un poco como un acordeón"): el MISMO preset sostenido en dos pistas a la vez, con voicings distintos, bate entre sí y suena a fuelle. chords pide un acorde CORTO con cola, no un segundo colchón → dark-chord
  };

  // Géneros electronicos: caller debe evitar dar bancos "de banda" a sus
  // tracks por fallback (timpani → pad, bass-electric → guitar_rhythm).
  // FUENTE ÚNICA: genre-taxonomy.js (window.ELECTRONIC_FX_GENRES). Fallback inline por si
  // la taxonomía aún no cargó (mismo contenido). Antes esta lista divergía de la de
  // symbolic-composer → tratamiento de género inconsistente; ahora ambas salen del taxonomy.
  const ELECTRONIC_GENRES = (window.ELECTRONIC_FX_GENRES instanceof Set)
    ? window.ELECTRONIC_FX_GENRES
    : new Set([
      "techno", "house", "trance", "goa", "psytrance", "minimal", "techhouse",
      "deephouse", "acid", "edm", "drumandbass", "breakbeat", "dubstep",
      "hardtechno", "industrial", "gabber", "hardcore", "dark", "synthwave",
      "orbita",   // +orbita (caza 08-28): el canónico lo lleva y este fallback prometía "mismo contenido"
    ]);

  function isElectronicGenre(genreKey) {
    return ELECTRONIC_GENRES.has(String(genreKey || "").toLowerCase());
  }

  /**
   * Obtiene el instrumento asignado explicitamente a un trackId para un genero.
   * Devuelve null si no hay mapeo explicito → el caller usa su fallback habitual.
   */
  // REPARTO DE PAPELES (2026-10-05, mezcla de géneros). Va ANTES que la paleta, que los bancos de la
  // cara y que la voz invitada: con la base en techno seguía sonando el contrabajo del flamenco porque
  // su cara fijaba `bancos.bass` y devolvía antes de llegar aquí. Reglas:
  //   · lead → el género que tiene la VOZ según el reparto, con su instrumento.
  //   · bass* (no bass_mid) → el bajo de la BASE, buscado en su propia pista de bajo (techno no tiene
  //     `bass`, tiene `bass_synth`).
  // Presets siempre; bancos reales solo si ya están cacheados (applyBlendedGenreSettings precarga los
  // del secundario; un banco frío cambiado en vivo es el micro-corte de siempre). null = sigue la ruta normal.
  function instrumentoDelReparto(genreKey, trackId) {
    if (!window.RepartoDePapeles) return null;
    const genre = String(genreKey || '').toLowerCase();
    const track = String(trackId || '').toLowerCase();
    const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const listo = (inst) => inst && inst !== 'none'
      && (!Object.prototype.hasOwnProperty.call(bancosReales, inst)
        || (typeof window.isBankCached === 'function' && window.isBankCached(inst)));
    // De la TABLA del otro género, no de getGenreTrackInstrument: la receta viva (bassBank, lead de la
    // cara, voz invitada) es la del género PRIMARIO y se aplica a cualquier genreKey que se le pase —
    // preguntar por el bajo del techno devolvía el contrabajo de la cara del flamenco (medido 10-05).
    const deLaTabla = (otroGenero, pista) => {
      const tabla = GENRE_TRACK_INSTRUMENTS[otroGenero] || null;
      const declarado = tabla && typeof tabla[pista] === 'string' ? tabla[pista] : null;
      return declarado || null;
    };
    // La pista de VOZ de la base (lead, o instrument si no tiene lead) lleva el instrumento del que canta.
    // EN LA JAM, CUALQUIER PISTA DE VOZ (2026-11-09): el solista de turno canta en la pista de voz de la base, que en
    // las bandas es `guitar_lead` (blues, rock, soul, jazz) o `melody` (hiphop): con la regla de solo lead/instrument,
    // el soul entraba sobre el blues con la acústica del blues en vez de su saxo. Fuera de la jam, como siempre.
    const enLaJam = !!(window.JamSession && window.JamSession.dirige());
    const pistaDeVoz = (track === 'lead' || track === 'instrument' || enLaJam) ? window.RepartoDePapeles.pistaDeVozDe(genre) : null;
    if (track === pistaDeVoz) {
      const generoDelLead = window.RepartoDePapeles.generoDe('lead');
      if (!generoDelLead || generoDelLead === genre) return null;
      // Y si el que canta no declara `lead` (soul, latin, salsa, bossa), el de SU pista de voz (el saxo del soul).
      const instrumentoDeLaVozDeTabla = deLaTabla(generoDelLead, 'lead')
        || (enLaJam ? deLaTabla(generoDelLead, window.RepartoDePapeles.pistaDeVozDe(generoDelLead)) : null)
        || deLaTabla(generoDelLead, 'instrument')
        // Sin tabla (asia) o sin voz en ella (ingravidez/sueño), 12-15: su paleta o el solista de su cara (CapasDelAlma).
        || window.CapasDelAlma?.vozDeLaCaraDelAlma?.(generoDelLead) || null;
      // La nylon del alma, de acero sobre la electrónica (CapasDelAlma.guitarraDelAlmaSobreLaElectronica).
      const instrumentoDeLaVoz = window.CapasDelAlma && typeof window.CapasDelAlma.guitarraDelAlmaSobreLaElectronica === 'function'
        ? window.CapasDelAlma.guitarraDelAlmaSobreLaElectronica(instrumentoDeLaVozDeTabla) : instrumentoDeLaVozDeTabla;
      return listo(instrumentoDeLaVoz) ? instrumentoDeLaVoz : null;
    }
    if (track === 'segunda_voz' && window.CapasDelAlma) {
      const generoDeLaVoz = window.RepartoDePapeles.generoDe('lead');
      // Sin exigir caché: el sampler cae a síntesis mientras carga (la precarga del secundario lo trae).
      const instrumentoDeSegunda = (generoDeLaVoz && generoDeLaVoz !== genre) ? (window.CapasDelAlma.instrumentoDeSegundaVoz(generoDeLaVoz) || null) : null;
      return (instrumentoDeSegunda && typeof window.CapasDelAlma.guitarraDelAlmaSobreLaElectronica === 'function')
        ? window.CapasDelAlma.guitarraDelAlmaSobreLaElectronica(instrumentoDeSegunda) : instrumentoDeSegunda;
    }
    // El COLOR del alma con SU guitarra (capas-del-alma: instrumentoDelColorDe), solo con el banco cacheado.
    const guitarraDelColor = window.CapasDelAlma && typeof window.CapasDelAlma.instrumentoDelColorDe === 'function'
      ? window.CapasDelAlma.instrumentoDelColorDe(genre, track) : null;
    if (guitarraDelColor && listo(guitarraDelColor)) return guitarraDelColor;
    if (/^bass/.test(track) && track !== 'bass_mid') {
      const generoDeLaBase = window.RepartoDePapeles.generoDe('base');
      if (!generoDeLaBase || generoDeLaBase === genre) return null;
      const candidatos = [track, 'bass_synth', 'bass'].map((pistaDeBajo) => deLaTabla(generoDeLaBase, pistaDeBajo));
      return candidatos.find(listo) || null;
    }
    return null;
  }

  // CADA CARA, SU ACOMPAÑAMIENTO (2026-10-10, «en fusión hay instrumentos que se repiten mucho»).
  // Medido en 12 canciones: chords = dark-chord en 10, synth_stab = organ en 10, keys = pluck en 9 —
  // la regla de abajo daba EL MISMO par a las 25 caras máquina y el órgano era el defecto del mapa,
  // así que big beat, outrun, EBM y art-pop se acompañaban igual. Ahora la cara elige por su
  // referente (presets de síntesis: sin banco que cargar), sin repetir el timbre de su solista. Lo
  // que la receta fije en `bancos` sigue mandando (se resuelve antes); la cara que no esté en la tabla
  // cae al par de siempre. Knob: window.FUSION_PALETA_POR_CARA = false.
  const PALETA_DE_FUSION_POR_CARA = {
    bigbeat:     { keys: "acid-stab",       chords: "organ",             synth_stab: "hard-electro-stab" }, // big beat de rave
    psicobeat:     { keys: "wt-pluck",        chords: "wt-pad-pulso",      synth_stab: "hard-electro-stab" }, // big beat psicodélico
    indusrock:         { keys: "fm-metal",        chords: "dark-chord",        synth_stab: "wt-stab-digital" },   // industrial-rock
    ebm:         { keys: "wt-pluck",        chords: "wt-stab-digital",   synth_stab: "hard-electro-stab" }, // EBM
    hardtek:     { keys: "wt-metal",        chords: "dark-chord",        synth_stab: "acid-stab" },         // hard techno británico
    digitalduro:         { keys: "acid-stab",       chords: "hard-electro-stab", synth_stab: "industrial-stab" },   // digital hardcore
    indusjungle: { keys: "fm-metal",        chords: "dark-chord",        synth_stab: "industrial-stab" },
    darkpop:     { keys: "fm-marimba",      chords: "wt-pad-oscuro",     synth_stab: "wt-stab-synthwave" }, // synthpop frío
    sintenocturno:    { keys: "fm-epiano",       chords: "wt-stab-synthwave", synth_stab: "fm-brass-80s" },      // outrun / darksynth
    electrofrances:     { keys: "wt-pluck",        chords: "hard-electro-stab", synth_stab: "wt-stab-digital" },   // French electro
    rave:        { keys: "electro-arp",     chords: "hard-electro-stab", synth_stab: "organ" },             // rave: el piano-órgano de stab
    cine:        { keys: "fm-bell",         chords: "wt-pad-vocal",      synth_stab: "fm-brass-80s" },
    riffsaturado:        { keys: "fm-metal",        chords: "wt-pad-oscuro" },                                      // art-pop de riff pesado (stab por bancos)
  };

  // LA VOZ DE LA CARA TAMBIÉN OCUPA SU TIMBRE (2026-10-15, censo de 9 canciones de fusión: en dark-synthpop el
  // arpegio y el lead sonaban los dos con `pluck` en 30 compases — una sola voz para el oído). El sorteo del
  // acompañamiento ya aparta los papeles del timbre de la voz (evitarUnisonoDeTimbre), pero mira la voz del MAPA del
  // género, y en fusión la voz la pone la cara; además el reroll sortea el acompañamiento ANTES de elegir la receta
  // de la canción, así que allí vería la cara anterior. Aquí, al resolver, la receta ya es la de esta canción: si el
  // timbre sorteado es el de su lead, pasa al siguiente libre de la lista del papel. Knob: window.CARA_OCUPA_SU_TIMBRE = false.
  function apartarDeLaVozDeLaCara(genre, papel, elegido) {
    if (window.CARA_OCUPA_SU_TIMBRE === false || typeof elegido !== "string" || !elegido) return elegido;
    const receta = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
    if (!receta || String(receta.genre || "").toLowerCase() !== genre || receta.lead !== elegido) return elegido;
    const lista = ((window.GENRE_ACCOMP_PALETTE || {})[genre] || {})[papel] || [];
    const inicio = Math.max(0, lista.indexOf(elegido));
    for (let salto = 1; salto < lista.length; salto += 1) {
      const candidato = lista[(inicio + salto) % lista.length];
      if (candidato !== elegido) return candidato;
    }
    return elegido;
  }

  function getGenreTrackInstrument(genreKey, trackId) {
    // LOS INVITADOS DEL PLAN (el timbre de una vez y la voz invitada; carta de la canción I4-I6, 2026-10-15): durante
    // su tramo mandan sobre todo, también sobre el banco que la cara declara para esa pista (que, si no, ganaba antes de
    // llegar a la consulta de la voz invitada de más abajo — la guitarra del solista de rock tapaba al piano invitado).
    if (window.PlanDeCancion && typeof window.PlanDeCancion.bancoInvitadoEn === 'function') {
      const pasosPorCompas = Number(window.STEPS) || 16;
      const compasQueSuena = Math.floor(Math.max(0, Number((window.state || {}).playbackStepCounter) || 0) / pasosPorCompas);
      const delPlan = window.PlanDeCancion.bancoInvitadoEn(trackId, compasQueSuena);
      if (delPlan) return delPlan;
    }
    const delReparto = instrumentoDelReparto(genreKey, trackId);
    if (delReparto) return delReparto;
    // LA GUITARRA METAL DE LOS DUROS (guitarra-metal-de-los-duros.js, 2026-10-08): su pista, su banco.
    if (trackId === 'guitarra_metal' && window.GuitarraMetalDeLosDuros
        && window.GuitarraMetalDeLosDuros.activaEnElGenero(genreKey)) return window.GuitarraMetalDeLosDuros.BANCO;
    // LA MÁQUINA DEL ALMA (maquina-del-alma.js, 2026-10-11): su pista, el sinte del alma electrónica.
    if (trackId === 'maquina' && window.MaquinaDelAlma) {
      const sinteDeLaMaquina = window.MaquinaDelAlma.instrumentoDe(genreKey);
      if (sinteDeLaMaquina) return sinteDeLaMaquina;
    }
    // LA BANDA DEL ALMA (banda-del-alma.js, 2026-12-09): su pista, el instrumento de la banda invitada.
    if (trackId === 'banda_del_alma' && window.MaquinaDelAlma && window.MaquinaDelAlma.banda) {
      const instrumentoDeLaBanda = window.MaquinaDelAlma.banda.instrumentoDe(genreKey);
      if (instrumentoDeLaBanda) return instrumentoDeLaBanda;
    }
    // BANCOS POR CARA (2026-09-09, el usuario: "usa siempre los mismos sintes… ¿podemos añadir más
    // variedad cogiendo como referencia la electrónica de hoy? igual ya los tenemos pero no los
    // usamos bien"). Lo segundo: el motor tiene ~20 presets de síntesis y un género gastaba tres.
    // La cara ya podía fijar su solista (`lead`) y su bajo (`bassBank`); ahora puede fijar CUALQUIER
    // pista con `bancos: { synth_stab: 'dark-chord', pad: 'darkpad', arp: 'pluck' }`. Es el eje que
    // convierte diez caras de un género en diez paletas distintas.
    // PALETA DE TECHNO A OÍDO (2026-09-16 noche): quitar el acordeón dejó un techno "soso que da
    // ganas de echarse a dormir". El gusto no lo mide ninguna vara (CLAP no discrimina), así que
    // se elige en directo: window.TECHNO_PALETA = 'epica' | 'acida' | 'rave' | 'metalica' | 'oscura'.
    // Se consulta por nota, así que cambia en la siguiente vuelta sin reiniciar. Manda sobre caras y sorteo.
    // SIN arp NI synth_stab (2026-09-17, check:declared + censo de fallos silenciosos): el blueprint de
    // techno no crea esas pistas, así que la paleta 'acida' prometía un arp ácido que no sonaba NUNCA.
    // Si una paleta las quiere de verdad, primero hay que crear la pista y oírla.
    // ── LAS PALETAS TAMBIÉN ESTABAN LLENAS DE LO EXPULSADO (2026-09-21) ────────────────────
    // El oído probó `window.TECHNO_PALETA='rave'` y `quienSono()` devolvió exactamente lo que este
    // bloque prometía: `chords → industrial-stab` y `pad → wt-pad-vocal`. O sea que el knob no era
    // una alternativa: era OTRA puerta a los timbres que el género había ido expulsando — y encima
    // se consulta ANTES que las caras, que el pool y que `timbreDeLaVozDeTechno`, así que con la
    // paleta puesta TODO el trabajo anti-feria quedaba muerto.
    // Revisión paleta por paleta, con lo que ya estaba decidido por oído:
    //   epica    pad voz-coro (familia vetada: 3 voces + vibrato) · chords supersaw (7 voces,
    //            detune 14 = la "manta" de 1996) · instrument wt-lead (2 voces, detune 7)
    //   rave     pad wt-pad-vocal (3 voces, detune 10) · instrument hoover (3 voces, detune 24)
    //   oscura   pad darkpad + chords/instrument dark-chord (el "fuelle" del 09-16)
    //   acida    bass_synth acid (el 303 fuera del bajo del techno, 09-21) · instrument acid
    //   metalica chords wt-metal (LA campana)
    // Nada de eso vuelve. La paleta pasa a elegir SOLO el timbre de los acordes; el pad y la voz
    // del proceso salen de donde ya están decididos (mapa + pool + caras: wt-pad-oscuro y
    // fm-golpe-oscuro). Son cinco paletas y cuatro timbres de acorde electrónicos: `oscura`
    // reutiliza el 303, el más oscuro del banco — si hace falta un acorde oscuro propio se
    // construye, no se recicla la campana.
    const PALETAS_TECHNO = {
      epica:    { chords: 'wt-stab-synthwave' },
      acida:    { chords: 'acid-stab' },
      rave:     { chords: 'hard-electro-stab' },
      metalica: { chords: 'wt-stab-digital' },
      oscura:   { chords: 'acid-stab' },
    };
    const paletaTechno = String(genreKey || '').toLowerCase() === 'techno' && PALETAS_TECHNO[String(window.TECHNO_PALETA || '')];
    if (paletaTechno && paletaTechno[String(trackId || '').toLowerCase()]) {
      return paletaTechno[String(trackId || '').toLowerCase()];
    }
    try {
        const recetaBancos = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
        const porCara = recetaBancos && recetaBancos.bancos && recetaBancos.bancos[String(trackId || '').toLowerCase()];
        // LA VOZ DEL PROCESO DEL TECHNO MANDA SOBRE EL BANCO DE LA CARA (2026-09-21, oído: "melodías
        // tontas… parece una canción infantil" / "una fábrica de pasteles"). Las caras fijan el banco
        // de CUALQUIER pista desde 09-09 (variedad que el usuario pidió), pero sus valores de
        // `instrument` — fm-epiano en deep-dub, fm-marimba en melódica, fm-metal en warehouse,
        // wt-growl en búnker — se escribieron ANTES de las decisiones anti-feria del género: 08-01
        // ("parece un organillo de fiestas", que expulsó a bell/fm) y 09-16 (el golpe FM sustituye a
        // la campana como voz del proceso). Al resolverse los bancos ANTES que la tabla, esas
        // decisiones quedaban MUERTAS en 4 de las 7 caras. Medido con sonda en deep-dub: con el banco
        // salía `fm-epiano` (campana DX7 — caja de música sobre un pedal de 8 compases) y sin él
        // `fm-golpe-oscuro` ×22. La tabla por cara es la CORRECCIÓN del género; la variedad de la cara
        // sigue viva en chords/pad/arp/bass, y si la tabla no opina (tk-warehouse, el groove seco de
        // nave, que no quiere nada arriba) el banco de la cara manda como siempre.
        const vozDelProceso = timbreDeLaVozDeTechno(String(genreKey || '').toLowerCase(), String(trackId || '').toLowerCase());
        // EL STAB JUNO (2026-10-14, scripts/build/generar-juno-stab.py): knob de A/B JUNO_STAB = false → el pluck de antes.
        if (porCara === 'juno-stab' && window.JUNO_STAB === false) return 'pluck';
        // LA SEGUNDA 303 DE GOA (2026-10-14): APAGADA desde el 2026-10-19 («pollos haciendo puy puyùyùy», ver
        // voz-que-habla-goa.js); GOA_SEGUNDA_303 = true la devuelve. Sin ella la segunda voz es pluck.
        if (porCara === 'acid' && String(trackId || '').toLowerCase() === 'instrument' && String(genreKey || '').toLowerCase() === 'goa'
          && window.GOA_SEGUNDA_303 !== true) return 'pluck';
        // EL BAJO NO DOBLA AL REESE, tampoco por `bancos` (2026-10-27, dnb «jump-up»: bass_synth=reese con la pista reese
        // sonando, 93 compases como una sola voz). Mismo criterio que el bassBank de abajo.
        const trackParaReese = String(trackId || '').toLowerCase();
        const generoParaReese = String(genreKey || '').toLowerCase();
        const dobleReese = porCara === 'reese' && /^bass/.test(trackParaReese) && trackParaReese !== 'reese'
          && String((GENRE_TRACK_INSTRUMENTS[generoParaReese] || {}).reese || '').toLowerCase() === 'reese';
        if (typeof porCara === 'string' && porCara && !vozDelProceso && !dobleReese) return window.TimbresHermanos ? window.TimbresHermanos.variar(genreKey, trackId, porCara, recetaBancos) : porCara;   // hermano por canción (timbres-hermanos.js)
      } catch (e) { window.RedDeFallos?.avisar(e, 'bancos por cara'); }

    if (!genreKey || !trackId) return null;
    // VOZ INVITADA DEL PLAN (2026-09-08, director): en el segundo pico la pista elegida suena con
    // el banco invitado y al salir vuelve al suyo. Manda sobre todo lo demás durante ese tramo.
    if (window.PlanDeCancion && typeof window.PlanDeCancion.bancoInvitadoEn === 'function') {
      const STEPS_VI = Number(window.STEPS) || 16;
      const barVI = Math.floor(Math.max(0, Number((window.state || {}).playbackStepCounter) || 0) / STEPS_VI);
      const invitado = window.PlanDeCancion.bancoInvitadoEn(trackId, barVI);
      if (invitado) return invitado;
    }
    let genre = String(genreKey).toLowerCase();
    // Los TRES géneros virtuales se resuelven por su base (el setter los reescribe en
    // runtime, así que su tabla de pistas es la del tronco). `palimpsesto-hard` faltaba:
    // getGenreTrackInstrument('palimpsesto-hard', 'lead') devolvía null y el llamador caía
    // a su fallback genérico — lo cantaba validate:resolvability con
    // "palimpsesto-hard/lead" como pista huérfana. En el directo el género vivo ya es
    // 'palimpsesto' y no se nota, pero cualquier ruta que consulte por la clave VIRTUAL
    // (las hay: ver claveGeneroVirtual) se quedaba sin instrumento.
    if (genre === "sueno" || genre === "orbita") genre = "ingravidez";
    if (genre === "palimpsesto-hard") genre = "palimpsesto";
    if (genre === "taller") genre = "industrial";
    if (genre === "asia") genre = "world";
    if (genre === "dub") genre = "reggae";
    const track = String(trackId).toLowerCase();
    const map = GENRE_TRACK_INSTRUMENTS[genre];
    if (!map) return null;
    // EL LEAD DE INGRAVIDEZ/SUEÑO SEGUÍA AL POOL, NO AL SORTEO (2026-08-14, y explica el
    // "¿faltan las melodías de flautas que había antes en sueño?" del usuario). Su mapa
    // deja lead/instrument SIN FIJAR a propósito para que mande el sorteo por canción
    // (travesera/gaita/flauta/arpa/cello). Pero ese sorteo alimenta el SLOT de
    // `instrument` (apply-instrument-layer), no el track `lead` del arreglo: sin
    // declaración, `lead` caía al pool y salía con el preset synth genérico — medido en
    // los snapshots de sueño e ingravidez: instrument=harp, strings=cello… y lead='lead'.
    // O sea la voz con más notas del género tocando el sinte de fábrica mientras las
    // flautas del sorteo sonaban en la voz secundaria.
    // ÓRBITA NO: ahí el lead synth sideral es deliberado ("las flautas suenan muy
    // terrenales", ver orbitaSynthLead en apply-instrument-layer).
    // + PALIMPSESTO (2026-08-14, misma enfermedad): su pool curado son voces de ATAQUE
    // DEFINIDO Y COLA LARGA (fm-piano, vibráfono, arpa, kalimba, caja de música) porque
    // "la ley del corpus se oye en cómo EMPIEZA y cómo MUERE cada nota; un timbre
    // sostenido taparía justo eso" — y medido, su lead sonaba con el preset synth
    // sostenido de fábrica, o sea el único timbre que su propio comentario prohíbe.
    if ((track === 'lead' && (genre === 'ingravidez' || genre === 'palimpsesto'))
        && !(typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode())) {
      const st = window.state || {};
      const bancoSorteado = (st.autoComposerSessionLeadGenre === st.autoComposerGenre)
        ? String(st.autoComposerSessionLeadBank || '') : '';
      const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      if (bancoSorteado && bancoSorteado !== 'none'
          && Object.prototype.hasOwnProperty.call(bancosReales, bancoSorteado)) {
        return bancoSorteado;
      }
    }
    // FUSIÓN BANDA×ELECTRÓNICO — color synth en la ARMONÍA: hoy la fusión solo metía batería y sub
    // electrónicos → sonaba a "banda con batería electrónica", no a banda + síntesis integrada. Aquí
    // las capas de APOYO ARMÓNICO (pad/synth_pad/chords/arp) heredan el TIMBRE del mundo electrónico
    // cuando la base es banda → los pads/arpegios suenan a synth y el electrónico se INTEGRA en la
    // armonía. NO toca el lead solista (lleva el género base) ni el bajo (ya tiene su sub). SOLO si el
    // timbre electrónico es un PRESET SYNTH (no un banco real → sin carga de buffers en vivo, evita el
    // dropout de cambiar de banco). La guarda edmGenre!==genre corta la recursión. Opt-out:
    // AUTODJ_FUSION_TIMBRE (inlineado el 2026-10-16: siempre activo) = false.
    // …SALVO los acordes de los géneros que SOSTIENEN (2026-10-08, «ingravidez no se mezcla»): sus `chords`
    // son tenidas largas (IngravidezSustain) y heredaban el STAB del techno (wt-stab-synthwave): una tenida
    // por un stab es un golpe y silencio. El pad sí hereda (un pad por un pad).
    const SOSTIENEN_LOS_ACORDES = /^(ingravidez|ambient|newage)$/;
    if ((/^(pad|synth_pad|chords|arp)$/.test(track))
        && !(track === 'chords' && SOSTIENEN_LOS_ACORDES.test(genre))
        && typeof window.getGenreFusion === 'function') {
      const fz = window.getGenreFusion();
      if (fz && fz.active && fz.baseSide === 'band' && fz.fusionStrength > FUERZA_QUE_PRESTA_TIMBRE
          && fz.edmGenre && fz.edmGenre !== genre) {
        const edmInst = getGenreTrackInstrument(fz.edmGenre, track);
        const realBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
        // Solo presets synth (sin carga de banco). Si el electrónico resolviera a banco real, se
        // ignora y cae al timbre normal del primario (sin riesgo de micro-corte).
        if (edmInst && edmInst !== 'none' && !Object.prototype.hasOwnProperty.call(realBanks, edmInst)) {
          return edmInst;
        }
      }
    }
    // BAJO POR SUB-ESTILO (receta de canción): si la receta activa trae bassBank
    // (recetas árabes: taqsim/saba/andalusí → upright-bass clásico del takht;
    // baladi/shaabi → bass-electric del pop árabe moderno), manda sobre la tabla
    // → el bajo ALTERNA entre canciones igual que el lead. Punto único: todos
    // los consumidores (sync-genre-instruments, ensureTrackInstrument...) lo ven.
    // …SALVO `bass_mid` (2026-09-22, lector `timbre`): el banco de la cara es el del GRAVE, y /^bass/
    // lo copiaba también al bajo medio — en techno y minimal `bass_mid` y `bass_synth` sonaban los dos
    // `sub` en 29-62 compases por canción, y la capa de medios que existe para dar cuerpo desaparecía.
    if (/^bass/.test(track) && track !== "bass_mid" && typeof window.getActiveSongRecipe === "function") {
      const recipeBassBank = window.getActiveSongRecipe()?.bassBank;
      // EL BAJO OUTRUN (2026-10-15): knob de A/B SYNTHWAVE_BAJO_OUTRUN = false → el eléctrico de antes.
      if (recipeBassBank === "bajo-outrun" && window.SYNTHWAVE_BAJO_OUTRUN === false) return "bass-electric";
      // EL BAJO NO DOBLA AL REESE (2026-10-27, lector `timbre` en jungle: `bass` y `reese` sonaban los dos con «reese»
      // en 94 de 96 compases, 3 de 3 canciones). Si el género ya tiene una pista `reese` con ese timbre, el `bassBank`
      // de la cara no se lo cuelga también al bajo: el bajo se queda con el suyo del mapa (sub), que es el reparto.
      const reeseDelGenero = String((GENRE_TRACK_INSTRUMENTS[genre] || {}).reese || "").toLowerCase();
      // …ni el bass_synth (dnb: bass_synth y reese con «reese» 93 compases, mismo lector): cualquier pista de bajo.
      if (recipeBassBank === "reese" && reeseDelGenero === "reese" && track !== "reese") return (GENRE_TRACK_INSTRUMENTS[genre] || {})[track] || "sub";
      // EL BAJO TAMBIÉN TIENE HERMANOS (2026-11-23, el bajo de órgano del uk-garage): solo si la cara declara su lista
      // `hermanos.bass`; sin ella el bassBank manda como siempre y ninguna otra cara cambia.
      const recetaDelBajo = window.getActiveSongRecipe();
      if (typeof recipeBassBank === "string" && recipeBassBank && window.TimbresHermanos && recetaDelBajo && recetaDelBajo.hermanos && Array.isArray(recetaDelBajo.hermanos[track])) {
        return window.TimbresHermanos.variar(genre, track, recipeBassBank, recetaDelBajo);
      }
      if (typeof recipeBassBank === "string" && recipeBassBank) return recipeBassBank;
    }
    // LA VOZ INVITADA de fusión (2026-08-26): la receta puede traer la voz de OTRA cara
    // montada en `brass` (receta.vozInvitada — la fusión ENTRE caras que pidió el
    // usuario). Mismo contrato que bassBank: punto único, nadie la pisa. La partitura
    // del director ya le da el arco (responde en el cuerpo, manda en el clímax).
    // FUSIÓN, TIMBRE POR BANDO (oído 08-26): en caras máquina los teclados de banda
    // (clavinet/rhodes) teñían todo de banda — pasan a preset synth (sin carga de banco).
    if ((genre === "fusion" && /^(keys|chords|synth_stab)$/.test(track)) && typeof window.getActiveSongRecipe === "function") {
      const caraTimbre = String(window.getActiveSongRecipe()?.subgenre || "").toLowerCase();
      const paletaDeLaCara = window.FUSION_PALETA_POR_CARA !== false ? PALETA_DE_FUSION_POR_CARA[caraTimbre] : null;
      if (paletaDeLaCara && paletaDeLaCara[track]) return paletaDeLaCara[track];
      if (track !== "synth_stab" && /^(bigbeat|rave|darkpop|dublento|cine|psicobeat|indusjungle|hardtek|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|art|fundamental|digitalduro|ebm|electrofrances|sintenocturno|indusrock|riffsaturado|raiztribal|rabia)$/.test(caraTimbre)) {
        return track === "keys" ? "pluck" : "dark-chord";
      }
    }
    // REGGAE: LA MELODÍA VA POR `keys` Y SIGUE A LA CARA (2026-09-03, oído: "suena lento
    // y apagado"; quienSono: keys=trumpet siempre). El blueprint de reggae no tiene pista
    // lead: los clips de melodía caen en `keys`, que estaba clavada a trompeta — así que
    // roots (organ), rocksteady/lovers (rhodes) y rockers (guitarra) sonaban TODOS a
    // trompeta, como le pasó a fusión con los metales. La cara manda; trompeta de respaldo.
    // + bossanova por guitar_lead (2026-09-03): su melodía va por esa pista, fija a sax en el
    // mapa; el sorteo de sesión no la alcanza (los géneros de guitarra limpian el lead de
    // sesión), así que la cara manda aquí directamente.
    if (((track === "keys" && (genre === "reggae" || genre === "ska")) || (track === "guitar_lead" && genre === "bossanova"))
        && typeof window.getActiveSongRecipe === "function") {
      const leadDeLaCara = window.getActiveSongRecipe()?.lead;
      // …SALVO QUE LA CARA PIDA EL TIMBRE QUE YA ESTÁ SONANDO DEBAJO (2026-09-18, dictamen de
      // oído: "en reggae parece que se va a parar"; su quienSono: chords, keys y organ los TRES
      // con "(synth) organ").
      //
      // Dos caras de reggae declaran `lead: 'organ'` —one-drop/roots y steppers— y el bubble
      // vive en la pista `organ` con ese mismo timbre por definición del género. Con la cara
      // mandando sin mirar, la MELODÍA salía con el mismo órgano que el acompañamiento: no se
      // distingue quién canta y quién acompaña, y el conjunto se oye como una masa que no va a
      // ninguna parte. Medido en la cara one-drop: keys y organ resolvían los dos a `organ`.
      // Aquí no se discute que la cara mande —eso curó el "suena lento y apagado" del 09-03—:
      // se discute que mande hacia un timbre YA OCUPADO. Cuando choca, entra el respaldo que
      // este mismo bloque anuncia dos líneas más arriba ("trompeta de respaldo"), que es la
      // sección de metales del género y la voz que de verdad canta en un reggae.
      const timbreDelBubble = String(map.organ || "").toLowerCase();
      const chocaConElBubble = timbreDelBubble && String(leadDeLaCara || "").toLowerCase() === timbreDelBubble;
      if (typeof leadDeLaCara === "string" && leadDeLaCara && !chocaConElBubble) return leadDeLaCara;
    }
    // EL SOLISTA DE LA CARA EN COUNTRY (2026-09-13, oído: "…hace que la música parezca otra cosa").
    // `country.lead` está fijo a guitar-electric-clean (el twang de Telecaster del honky-tonk), y ese
    // es el solista de dos de sus cuatro caras — pero en bluegrass no hay eléctrica (fiddle, banjo y
    // mandolina) y la balada de carretera la lleva el fiddle. Sin esto, la cara declaraba `lead:
    // violin` y la pista seguía sonando a guitarra: medido con quienSono (leadDeLaCara "violin",
    // lead sonando "guitar-electric-clean" 10 golpes). Mismo patrón que el keys de reggae/ska de
    // arriba: cuando la cara nombra solista, la cara manda.
    // + rnb (2026-10-19): estrena pista `lead` y sus caras nombran solista (cp80, piano).
    if ((track === "lead" && (genre === "country" || genre === "rnb"))
        && typeof window.getActiveSongRecipe === "function") {
      const solistaDeLaCara = window.getActiveSongRecipe()?.lead;
      if (typeof solistaDeLaCara === "string" && solistaDeLaCara) return solistaDeLaCara;
    }
    // EL SOLISTA DE LA CARA EN FUSIÓN (2026-09-17, mismo contrato que country): el lead salía del sorteo de
    // sesión, que se salta la cara cuando pide un timbre fuera de su bolsa — la cara EBM declaraba
    // `industrial-stab` y sonaba `distorted` (medido en el censo, 2 de 2 canciones). La cara es el
    // referente: si nombra solista, manda.
    if ((track === "lead" && genre === "fusion")
        && typeof window.getActiveSongRecipe === "function") {
      const solistaDeLaCara = window.getActiveSongRecipe()?.lead;
      if (typeof solistaDeLaCara === "string" && solistaDeLaCara) return solistaDeLaCara;
    }
    // EL SOLISTA DE LA CARA EN JUNGLE (2026-10-08, mismo contrato): jungle no tuvo pista lead hasta jungle-por-cara.js, y
    // la cara techstep declaraba `dark-chord` pero sonaba el lead del sorteo. Knob: window.JUNGLE_LEAD_POR_CARA = false.
    if (track === "lead" && genre === "jungle" && window.JUNGLE_LEAD_POR_CARA !== false
        && typeof window.getActiveSongRecipe === "function") {
      const caraDeJungle = window.getActiveSongRecipe();
      const solistaDeLaCara = caraDeJungle?.lead;
      // …Y CAMBIA DE UNA CANCIÓN A OTRA (2026-12-26, auditoría de caras: el solista, el mismo timbre en las tres canciones de
      // las seis caras). Solo si la cara declara `hermanos.lead`; darkside no lo hace: su hoover es la carta.
      if (typeof solistaDeLaCara === "string" && solistaDeLaCara) return window.TimbresHermanos ? window.TimbresHermanos.variar(genre, track, solistaDeLaCara, caraDeJungle) : solistaDeLaCara;
    }
    if (track === "brass" && genre === "fusion" && typeof window.getActiveSongRecipe === "function") {
      const vozInvitada = window.getActiveSongRecipe()?.vozInvitada;
      if (typeof vozInvitada === "string" && vozInvitada) return vozInvitada;
      // EL BRASS ROTA CON LA CARA (2026-08-28, oído: "el lead lo pusimos aleatorio pero
      // parece que han vuelto las trompetas"). No habían vuelto: el lead SÍ rota entre las
      // 20 caras —solo `cine` lleva trompeta— pero esta pista tenía `brass: "trumpet"` FIJO
      // en el mapa, así que la trompeta sonaba también en la celta, la árabe y la rave.
      // Ahora cada bando tiene su metal: los de banda lo llevan real, los de máquina lo
      // llevan sintético. Los bancos son los que YA carga fusión (trumpet/sax) más presets
      // synth sin carga: meter aquí un trombón o una trompa añadiría un banco frío y el
      // timbre se descartaría en la primera canción. Las caras ÉTNICAS no aparecen: ahí el
      // brass CALLA, y el silencio se firma dejando su clip vacío (en este resolutor no se
      // puede: devolver null no calla, hace caer al preset por defecto del canal).
      const caraBrass = String(window.getActiveSongRecipe()?.subgenre || "").toLowerCase();
        const metalPorCara = {
          cine: "trumpet",      // banda sonora de breaks: metales de verdad
          trip: "trumpet",      // la trompeta con sordina del trip-hop
          clasica: "trumpet",   // metal orquestal
          funk: "sax",          // sección de vientos funk
          indietronica: "sax",
          dublento: "sax",
          ragga: "sax",         // los horns del dancehall
          bigbeat: "distorted", // de aquí abajo, metal de MÁQUINA
          psicobeat: "distorted",
          indusjungle: "distorted",
          hardtek: "distorted",
          fundamental: "distorted",
          rave: "supersaw",
          darkpop: "supersaw",
          art: "strings-ensemble",   // cuerda en bloques (2026-09-25): la respuesta es de la cuerda, no de otro supersaw
          // Caras nuevas de la fusión explosiva (2026-09-02): metal de máquina.
          indusrock: "distorted",
          // El metal sucio del riff pesado (2026-09-25)… que la receta de riffsaturado YA pone en synth_stab (`bancos`): medido el 10-15,
          // metales y stab con el MISMO industrial-stab en 26 compases de subida y pico, una sola voz para el oído. Los
          // metales pasan a la sierra sucia de las otras caras de máquina. Knob: window.RIFF_SATURADO_METAL_PROPIO = false.
          riffsaturado: window.RIFF_SATURADO_METAL_PROPIO === false ? "industrial-stab" : "distorted",
          ebm: "industrial-stab",
          digitalduro: "distorted",
          sintenocturno: "supersaw",
          electrofrances: "supersaw",
          rabia: "distorted",
        };
        if (metalPorCara[caraBrass]) return metalPorCara[caraBrass];
    }
    // MODO ÓRBITA (género virtual sobre ingravidez): las pistas de apoyo también
    // deben sonar SIDERALES — la tabla fija de ingravidez sirve cello/arpa reales
    // ("todo suena muy terrenal"). Este mapa va ANTES del sorteo de sesión para
    // que el arp de órbita sea pluck synth aunque el sorteo del lead incluya arp.
    if (genre === "ingravidez" && typeof window.isIngravidezOrbitaMode === "function"
        && window.isIngravidezOrbitaMode() && window.ORBITA_TRACK_INSTRUMENTS
        && Object.prototype.hasOwnProperty.call(window.ORBITA_TRACK_INSTRUMENTS, track)) {
      return window.ORBITA_TRACK_INSTRUMENTS[track];
    }
    // SOLISTA INVITADO de vientos (ska/reggae, ~1 de cada 4 canciones): la línea
    // de horns (keys) la toma el ÓRGANO (el solo de dub/two-tone) o, en ska y si
    // su banco está caliente, el SAX (ska-jazz) — el mismo espíritu que el
    // solista invitado de rock/blues. El órgano de reggae/ska es el Hammond
    // aditivo SINTÉTICO (cero carga, siempre disponible). Determinista por
    // canción (songCounter).
    if ((/^keys/.test(track))
        && /^(ska|reggae)$/.test(genre)) {
      const cancionVientos = Math.abs(Number(window.state?.autoComposerSongCounter) || 0);
      if ((cancionVientos % 4) === 3) {
        if (genre === 'ska' && (cancionVientos % 8) === 7
            && typeof window.isBankCached === 'function' && window.isBankCached('sax')) {
          return 'sax';
        }
        return 'organ';
      }
    }
    // INVITADO EXÓTICO por género (r229-r230, idea del usuario "enriquecer con un instrumento exótico pero
    // RELACIONADO, sin ensuciar"): ~1 de cada 4 canciones, el LEAD lo toma un solista invitado de timbre
    // exótico relacionado — el MISMO rol de solista (NO una capa añadida sobre lo que ya suena → NO
    // emborrona). flamenco→OUD (laúd árabe-andalusí, ancestro de la guitarra flamenca), balkan→SAZ (bağlama
    // turco-balcánico), asiandub→DANTRANH (cítara asiática, el "asian" del dub), arabic→QANUN (cítara del
    // ensemble árabe). Determinista por canción; solo si el banco está caliente (precargado en
    // sync-genre-instruments GUEST_BANKS_BY_GENRE). Knobs: EXOTIC_GUEST_SOLOIST, FLAMENCO_GUEST_OUD (compat).
    const GUEST_SOLOIST_BY_GENRE = { flamenco: 'oud', balkan: 'saz', asiandub: 'dantranh', arabic: 'qanun' };
    const guestBankGenero = GUEST_SOLOIST_BY_GENRE[genre];
    const guestActivo = !(genre === 'flamenco' && window.FLAMENCO_GUEST_OUD === false);
    // La banda de metales romaní es la trompeta (2026-12-27, juez: racenica-roma sin su solista una canción de cada cuatro): la
    // cara cuyo solista la define no cede el sitio (`sinSolistaInvitado` en su receta).
    const caraSinInvitado = typeof window.getActiveSongRecipe === 'function' && (window.getActiveSongRecipe() || {}).sinSolistaInvitado === true;
    if (guestActivo && !caraSinInvitado && guestBankGenero && track === 'lead') {
      const cancionGuest = Math.abs(Number(window.state?.autoComposerSongCounter) || 0);
      if ((cancionGuest % 4) === 2 && typeof window.isBankCached === 'function' && window.isBankCached(guestBankGenero)) {
        return guestBankGenero;
      }
    }
    // LA VOZ DE ARRIBA DE DRUM AND BASS, POR CARA (2026-08-16, oído: "drumandbass también
    // suena a tirapichón"). Medido antes de tocar: su `lead` salía con timbre `lead`
    // (brillante), MEDIANA en 70 (A#4), p90 en 79 (G5) y el 56% de las notas de un solo
    // paso. Los tres síntomas de feria a la vez —timbre brillante, figura picada corriendo,
    // registro agudo— y encima el mapa le fijaba `supersaw`, que es el timbre de TRANCE que
    // ya sacamos de techno por lo mismo.
    // En dnb el protagonista es el BAJO y el BREAK: arriba van pads, stabs y texturas. Las
    // caras las distingue `name` y no `subgenre` (bassFamily no lo declara), al revés que
    // technoFamily.
    if ((genre === 'drumandbass')
        && /^(lead|instrument)$/.test(track)) {
      const TIMBRE_POR_CARA_DNB = {
        // Liquid: la cara cálida y melódica del género (el dnb líquido belga y galés) — Rhodes y
        // acordes, que es de donde viene su sonido. Es la única que quiere cantar.
        liquid: 'rhodes',
        // Neuro (neurofunk holandés y alemán): metálico y oscuro, y arriba casi nada. El stab industrial
        // es textura, no melodía.
        neuro: 'industrial-stab',
        // Roller: hipnótico, rueda sobre sí mismo. El acorde con cola del techno le sirve
        // igual: se queda quieto y deja trabajar al filtro.
        roller: 'dark-chord',
        // Halftime: pesado y espacioso. Colchón oscuro, sin figura que persiga nada.
        halftime: 'darkpad',
        // Jungle: el sabor del 94 es el stab de órgano del sound system sobre el break.
        jungle: 'organ',
        // jump-up NO está: es la cara declaradamente saltarina y chillona del género, y ahí
        // el lead brillante es el idioma, no un defecto. Que se quede como estaba.
      };
      let caraDnb = '';
      try {
        const receta = (typeof window.getActiveSongRecipe === 'function')
          ? (window.getActiveSongRecipe() || {}) : {};
        caraDnb = String(receta.subgenre || receta.name || '').toLowerCase();
      } catch (e) { caraDnb = ''; }
      const timbreDnb = TIMBRE_POR_CARA_DNB[caraDnb];
      if (timbreDnb) return timbreDnb;
    }
    // La voz de arriba del techno, por cara de canción: el bloque vive en timbreDeLaVozDeTechno
    // (abajo), extraído aquí por el guardián de tamaño de función. Devuelve null si la cara no fija.
    const timbreTechno = timbreDeLaVozDeTechno(genre, track);
    if (timbreTechno) return timbreTechno;
    // LEAD POR SORTEO DE CANCIÓN (simétrico al bajo de arriba): si el reroll eligió un lead
    // para ESTE género (sessionLeadBank real o sessionLeadPreset synth), manda sobre la
    // tabla FIJA → el TIMBRE del solista (lead/instrument/arp) ALTERNA entre canciones en
    // vez de ser SIEMPRE el mismo synth (la monotonía reportada: hardtechno siempre
    // industrial-stab, techno siempre supersaw). Acotado al género activo (sessionLeadGenre)
    // y al rol SOLISTA (no pad/chords/drone/bass). Opt-out: window.AUTODJ_LEAD_REROLL=false.
    // Incluye guitar_lead: SEGURO para géneros de guitarra (rock/metal) porque su reroll
    // limpia sessionLead → el guard sessionLeadGenre===genre nunca se cumple para ellos;
    // solo se activa en band-like de viento/teclado (salsa/latin/soul) que sí lo sortean.
    // arp FUERA del sorteo de lead (07-11): con arp incluido, un preset de BAJO del
    // pool (reese/sub en trance/trap/dnb) pintaba A LA VEZ lead+instrument+melody+arp
    // → "triple unísono reese" visto en vivo (misma línea, mismo timbre, 3+ pistas).
    // El arp tiene timbre propio en la tabla fija y ALTERNA vía accomp-reroll.
    // DEDUPE UNÍSONO (B#3): antes 'instrument'/'melody'/'solo' también recibían el banco de sesión
    // del lead → varias voces solistas con el MISMO timbre al unísono (doble trompeta = flam/barro).
    // El banco de sesión va SOLO al lead canónico; las voces secundarias conservan su timbre propio
    // (una sección real es armonía/timbres distintos, no un clon).
    // guitar_lead SOLO SI NO HAY `lead` (2026-11-15, barrido + quienSono en funk jazz-funk: guitar_lead sonaba `rhodes`, el
    // MISMO solista del sorteo que `lead` —timbre duplicado—, y entraba de respuesta en 22 de 96 compases como «voz
    // principal muda»). El «solo se activa en band-like de viento/teclado» de arriba no veía a funk, que sortea teclado
    // y tiene las DOS pistas. Mismo criterio que la melodía urbana de abajo: con `lead`, guitar_lead se queda su tabla.
    const leadRerollTrackRe = /^lead$/;
    const guitarraSolistaSinLead = track === "guitar_lead" && !((window.state || {}).channels || {}).lead;
    // LA MELODÍA URBANA TAMBIÉN SORTEA (2026-09-22, censo de variedad entre canciones): el blueprint
    // urbano (trap, drill, hiphop, afrobeats, raggamuffin) no crea pista `lead` — su voz es `melody`—,
    // así que el sorteo de solista nunca le llegaba y las tres canciones medidas de cada uno sonaban
    // con el MISMO timbre (trap siempre bell, drill siempre pluck, hiphop siempre piano). Solo cuando
    // no hay `lead`: con las dos pistas, darle el banco de sesión a las dos es el unísono de B#3.
    const melodiaSinLead = track === "melody" && true
      && !((window.state || {}).channels || {}).lead;
    // …Y LA VOZ DE ARRIBA DEL CLUB SIN `lead` (2026-10-03, el usuario: "¿es posible que suenan todas las canciones
    // parecidas?… en minimal por ejemplo"). Mismo agujero que la melodía urbana: minimal, hardtechno y gabber no crean
    // `lead` y su voz es `instrument`, así que el `lead:` de la cara y la paleta del género no llegaban a sonar. Medido
    // con `npm run variedad` (5 canciones): minimal electro-arp, hardtechno y gabber industrial-stab en las 5 — y las
    // `leadPalette` de las variantes de hardtechno, muertas. techno tiene su tabla por cara; acid (la 303 ES el género)
    // e industrial (su `instrument` es la cama, no una voz) se quedan fuera.
    const vozDeClubSinLead = track === "instrument" && true
      && /^(minimal|hardtechno|gabber)$/.test(genre) && !((window.state || {}).channels || {}).lead;
    if (window.AUTODJ_LEAD_REROLL !== false && (leadRerollTrackRe.test(track) || guitarraSolistaSinLead || melodiaSinLead || vozDeClubSinLead)) {
      const st = window.state || {};
      if (String(st.autoComposerSessionLeadGenre || "").toLowerCase() === genre) {
        // EL SOLISTA NO LE ROBA EL TIMBRE AL GÉNERO (2026-09-22, oído: "el house no me suena bonito").
        // El sorteo de solista había elegido `rhodes` —que en house es el timbre de los ACORDES, o sea
        // el sonido del género— y la regla de no-unísono apartó a los acordes a fm-epiano: house se
        // quedó sin su Rhodes. Quien rota es el solista, así que es el solista quien cede: si su
        // sorteo coincide con lo que el mapa da al acompañamiento, se queda el timbre de su tabla.
        // EN GOA LA CARA RECOLOCA EL ACOMPAÑAMIENTO (2026-10-14, usuario: «la melodía no es goa»; medido: lead
        // acid en las 7 canciones aunque melodic/full-on piden supersaw y night/morning pluck). Esos timbres son los
        // del stab y el arp en el MAPA, así que el solista cedía siempre. Las caras que cambian de solista
        // mueven su acompañamiento con `bancos` (stab acid-stab, arp wt-pluck): se mira lo que la CARA pone en
        // cada pista, no el mapa. Knob: window.GOA_SOLISTA_DE_LA_CARA = false.
        const recetaDeLaCara = genre === "goa" && window.GOA_SOLISTA_DE_LA_CARA !== false
          && typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
        const mapaDelGenero = Object.assign({}, GENRE_TRACK_INSTRUMENTS[genre] || {}, (recetaDeLaCara && recetaDeLaCara.bancos) || {});
        const delAcompanamiento = new Set(["chords", "pad", "keys", "arp", "synth_stab", "texture"]
          .map((otra) => mapaDelGenero[otra]).filter((timbre) => typeof timbre === "string" && timbre && timbre !== "none"));
        // …SALVO QUE ESE SOLISTA LO DECLARE LA CARA (2026-10-26, usuario: «en arin-arin no suenan bien los
        // violines, parece una gaita»). La regla es para el SORTEO; una cara que pide su solista lo pide
        // a propósito. Medido: las cinco caras vascas (zortziko, arin-arin, fandango, eresia, gavotte)
        // piden `accordion` —la trikitixa ES el subgénero— y como el mapa celta tiene `accordion` en
        // pad/chords, el acordeón cedía y sonaba el violín del mapa en las 48 barras. El unísono con el
        // acompañamiento ya lo evita apartarDeLaVozDeLaCara, que mueve al acompañamiento y no a la voz.
        const recetaActiva = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
        const solistaDeLaCara = recetaActiva && String(recetaActiva.genre || "").toLowerCase() === genre
          && typeof recetaActiva.lead === "string" ? recetaActiva.lead : null;
        const roba = (timbre) => timbre !== solistaDeLaCara && delAcompanamiento.has(timbre);
        const sessionBank = st.autoComposerSessionLeadBank;
        const sessionPreset = st.autoComposerSessionLeadPreset;
        if (sessionBank && sessionBank !== "none" && !roba(sessionBank)) return sessionBank;
        if (sessionPreset && sessionPreset !== "none" && !roba(sessionPreset)) return sessionPreset;
      }
    }
    // ACOMPAÑAMIENTO POR SORTEO DE CANCIÓN (simétrico al lead de arriba, tras él para
    // que el arp del solista conserve su prioridad): si el reroll sorteó timbres de
    // apoyo armónico para ESTE género (accomp-reroll.js), mandan sobre la tabla fija →
    // el colchón (pad/chords/arp) también ALTERNA entre canciones, no solo el lead.
    // GUARDAS: nunca reactiva pistas suprimidas (null explícito). Los presets synth
    // entran siempre; los bancos reales solo si ya están cacheados, para evitar
    // micro-cortes por carga de samples en mitad del audio.
    // Opt-out: window.AUTODJ_ACCOMP_REROLL = false.
    // bass_synth y synth_stab AÑADIDOS (07-29, oído: "se usan siempre los mismos
    // instrumentos dentro de un mismo género", dicho ya varias veces).
    // El SORTEO de accomp-reroll siempre fue genérico (recorre las claves de la paleta),
    // pero la APLICACIÓN estaba limitada a pad/chords/keys/arp — así que el bajo y el stab
    // se quedaban clavados en el valor fijo del mapa canción tras canción: reese en todo
    // psytrance/trance/dubstep, supersaw en todo stab. En electrónica el timbre del bajo es
    // media personalidad del tema, así que era de lo más audible que se repetía.
    // Los pools van en GENRE_ACCOMP_PALETTE y son siempre timbres de la MISMA función (no
    // cambia lo que toca la pista, solo su color). Opt-out: AUTODJ_ACCOMP_REROLL = false.
    // `instrument` SOLO en techno (2026-09-16): es la voz del proceso (proceso-de-techno.js) y su
    // timbre rota entre el golpe FM y el pluck. No se abre a todos: el pool de `instrument` de
    // acustico lleva meses sin aplicarse y encenderlo sería un cambio de sonido que nadie ha oído.
    const esVozDelProcesoTechno = track === "instrument" && genre === "techno";
    if (window.AUTODJ_ACCOMP_REROLL !== false
        && (/^(pad|synth_pad|chord|keys|arp|bass_synth|synth_stab)/.test(track) || esVozDelProcesoTechno)
        // keys en ska/reggae es el LEAD de vientos (trompeta, SKA_HORN_SECTION):
        // el sorteo de acompañamiento (organ/rhodes) le ROBABA el track y la
        // línea de horns salía con órgano grave ("melodías lentas sin sentido").
        && !(/^keys/.test(track) && /^(ska|reggae)$/.test(genre))) {
      const st = window.state || {};
      const accompPick = st.autoComposerSessionAccomp;
      if (accompPick && String(st.autoComposerSessionAccompGenre || "").toLowerCase() === genre) {
        const accompRole = esVozDelProcesoTechno ? "instrument" : /^bass_synth/.test(track) ? "bass_synth"
          : (/^synth_stab/.test(track) ? "synth_stab"
            : (/^arp/.test(track) ? "arp" : (/^(chord|keys)/.test(track) ? "chords" : "pad")));
        const chosenTimbre = apartarDeLaVozDeLaCara(genre, accompRole,
          accompPick[accompRole] === "de-la-cara" ? null : accompPick[accompRole]);
        const baseForRole = map[accompRole] || map[track];
        const realBanksForAccomp = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
        const chosenIsReal = Object.prototype.hasOwnProperty.call(realBanksForAccomp, chosenTimbre);
        const chosenReady = !chosenIsReal || (typeof window.isBankCached === "function" && window.isBankCached(chosenTimbre));
        if (typeof chosenTimbre === "string" && chosenTimbre
            && typeof baseForRole === "string" && baseForRole
            && chosenReady) {
          return chosenTimbre;
        }
      }
    }
    // EL SOLISTA DE LA RECETA DUPLICABA EL TIMBRE DE OTRA PISTA (2026-08-23). En balkan el
    // lead lo pinea la receta, y en 6 de las 7 coincidía con el banco de otra pista del
    // blueprint: trompeta en čoček/račenica-roma/brass-band (= `brass`), acordeón en
    // pravo-horo (= `chords`), violín en gankino (= `instrument`). Dos capas del MISMO timbre
    // en el mismo registro no se oyen como dos instrumentos: se oyen como uno mal tocado y se
    // cancelan por fase — la patología "las dos acordeones suenan a destiempo y fantasmal"
    // diagnosticada el 07-29 aquí abajo, reentrando por la puerta de las recetas.
    // La pista que cede es la de ACOMPAÑAMIENTO, y cede hacia el instrumento que de verdad
    // hace ese papel en la formación: segundo metal → TROMBÓN (toda banda gitana lo lleva),
    // acompañamiento de cuerda pulsada → SAZ (el papel de la tambura), y segunda voz cantable
    // → CLARINETE, que es justo lo que el comentario de `instrument` describe ("clarinete y
    // violín se turnan el solo").
    if ((/^(balkan|balkanbeats)$/.test(genre))
        && /^(brass|chords|instrument|strings)$/.test(track)
        && typeof window.getActiveSongRecipe === "function") {
      const leadDeReceta = String(window.getActiveSongRecipe()?.lead || "").toLowerCase();
      const propio = String(map[track] || "").toLowerCase();
      if (leadDeReceta && propio && leadDeReceta === propio) {
        const CEDE_HACIA = {
          trumpet: "trombone",     // el segundo metal de la banda gitana
          accordion: "saz",        // el papel de la tambura en el acompañamiento
          violin: "clarinet",      // las dos voces cantables se turnan, no se doblan
          clarinet: "violin",
        };
        const alternativa = CEDE_HACIA[propio];
        if (alternativa && alternativa !== leadDeReceta) return alternativa;
      }
    }
    // Match exacto primero, despues prefijo/sufijo comun.
    // hasOwnProperty (no truthiness): un valor null EXPLÍCITO en la tabla (p.ej.
    // techno.guitar_lead = null para SUPRIMIR la guitarra en electrónica) debe
    // devolver null —y NO caer a la normalización de abajo, que con `map.guitar_lead
    // || map.lead` resolvería al lead del género (supersaw), "reactivando" una pista
    // que el género quiso silenciar. Distinguir "clave ausente" (→ normaliza abajo)
    // de "clave presente con null" (→ suprimida a propósito, devuelve null).
    if (Object.prototype.hasOwnProperty.call(map, track)) return map[track];
    // Normalizaciones: distinguir guitarra SOLISTA de guitarra RÍTMICA.
    // BUG (causa de "jazz no suena a jazz" / "ni a guitarra clásica"): antes TODO
    // /^guitar/ devolvía map.guitar_rhythm primero. En jazz/funk (que NO definen
    // guitar_lead) la MELODÍA, que va por el track "guitar_lead", recibía la guitarra
    // RÍTMICA (jazz.guitar_rhythm = "guitar-classical") — instrumento equivocado y
    // encima NO precargado en jazz → caía a un sinte. Ahora la guitarra solista
    // prefiere guitar_lead → el LEAD idiomático del género (jazz.lead = "trumpet").
    if (/^guitar/.test(track)) {
      if (/(lead|solo|melody)/.test(track)) return map.guitar_lead || map.lead || map.guitar_rhythm || null;
      return map.guitar_rhythm || map.guitar_lead || null;
    }
    // BASS / BASS_SYNTH. Prioridad: bass explícito → bass_synth (lo definen los duros) →
    // para ELECTRÓNICOS sin bass mapeado, synth bass "sub" (NO null: el caller caía a su
    // upright-bass por defecto → "el bass suena a contrabajo en edm"). El comentario "bass lo
    // lleva el synth engine" era una intención no implementada; aquí se cumple. Tunable por
    // género añadiendo bass/bass_synth al literal.
    // "reese" es una PISTA de bajo (blueprint dnb/dubstep/breakbeat/jungle) pero no
    // empieza por "bass" → se escapaba de esta rama Y del filtro de bajo del caller,
    // caía al pool de bancos del género y acababa ASIGNADA A FM-PIANO (medido 07-11:
    // la pista Reese tocando piano FM en dubstep/breakbeat). Es la capa de bajo
    // SYNTH por definición: nunca un banco real (map.bass de jungle es bass-electric
    // y duplicaría el bajo de fundación) — bass_synth del género o el preset reese.
    if (track === "reese") return map.bass_synth || "reese";
    // bass_synth es la capa de bajo SYNTH por definición (mismo razonamiento que reese):
    // NUNCA hereda map.bass — caía al patrón /^bass/ y en fusión recibía bass-electric,
    // el mismo banco que la fundación: dos graves con la misma línea (+6 dB en la banda
    // sin margen) y, peor, la red de supresión daba la pista leftover por "declarada en
    // el mapa" gracias a este fallback. Solo bass_synth explícito o el sub electrónico.
    if (track === "bass_synth") {
      if (map.bass_synth) return map.bass_synth;
      return (ELECTRONIC_GENRES.has(genre)) ? "sub" : null;
    }
    if (/^bass/.test(track)) {
      if (map.bass) return map.bass;
      if (map.bass_synth) return map.bass_synth;
      if (ELECTRONIC_GENRES.has(genre)) return "sub";
      // URBANOS (familia urban de genre-taxonomy): su bajo ES el 808/sub del synth
      // nativo — null aquí significa que el caller CONSERVA el instrument heredado
      // del canal ("el bajo cae a contrabajo de jazz" en trap: mismo arrastre que
      // curó el fallback electrónico de arriba, la familia urban quedaba fuera).
      const genreFamily = typeof window.getGenreFamily === "function"
        ? window.getGenreFamily(genre)
        : (/^(trap|hiphop|drill|reggaeton|afrobeats)$/.test(genre) ? "urban" : null);
      if (genreFamily === "urban") return "sub";
      return null;
    }
    // GUITARRAS antes que el patrón de lead: "guitar_lead" contiene "lead", pero un track de
    // guitarra sin declarar NO debe caer al solista del género (en funk eso era el rhodes) ni,
    // peor, al preset synth "lead" del default de canal — que es donde acababa, porque este
    // resolutor devolvía null y el trigger tiraba de getDefaultMelodicInstrumentForTrack.
    // Una pista de guitarra cae a la OTRA guitarra del género: si hay rítmica, la solista usa
    // ese banco y viceversa. Los null explícitos (géneros sin guitarra) ya salieron arriba por
    // hasOwnProperty, así que esto no resucita pistas suprimidas a propósito.
    if (/^guitar/.test(track)) return map.guitar_rhythm || map.guitar_lead || null;
    if (/^(lead|solo|melody)/.test(track)) return map.lead || null;
    if (/^(pad|synth_pad|strings)/.test(track)) return map.pad || null;
    if (/^(chord|keys)/.test(track)) return map.chords || map.pad || null;
    if (/^arp/.test(track)) {
      if (map.arp) return map.arp;
      // NO caer a un banco SOSTENIDO (cello/strings/violín/viola) como arp: el arp toca notas rápidas/
      // agudas → el sample se estira a chipmunk ("arp tocando cello MUY estirado"). En ese caso, pluck synth.
      const leadBank = String(map.lead || '');
      if (/cello|strings|violin|viola|contrabass|ensemble|flute|sax|trumpet|clarinet/.test(leadBank)) return "pluck";
      return map.lead || null;
    }
    return null;
  }

  /**
   * LA VOZ DE ARRIBA DEL TECHNO, POR CARA DE CANCIÓN (2026-08-15). El oído fue "el arpa
   * electrónica suena muy cutre, en techno no pega mucho", y era cuestión de ÉPOCA: el
   * `electro-arp` es saw con wah resonante barriendo por nota — electro francés de los
   * 2000, brillante y melódico. El techno de club actual apenas lleva
   * voz melódica arriba, y cuando la lleva es un acorde corto con cola larga sobre el que
   * trabaja el filtro (el acorde de dub techno berlinés).
   *
   * Pero NO se sustituye en todo el género, y esto lo señaló el usuario: technoFamily ya
   * tiene SEIS caras de canción, y elegir un solo timbre para todas aplanaría justo lo
   * que da variedad entre canciones. Cada cara lleva lo que le corresponde — el arpegio
   * se queda donde sí pega, que es la cara declarada MELÓDICA.
   * Knob: window.TECHNO_VOZ_POR_CARA = false vuelve al electro-arp siempre.
   *
   * Extraída de getGenreTrackInstrument (guardián de tamaño de función, 2026-09-19).
   * Devuelve el timbre, o null si no aplica (la cara no lo fija) para que el resolutor siga.
   */
  function timbreDeLaVozDeTechno(genre, track) {
    if (window.TECHNO_VOZ_POR_CARA === false || genre !== 'techno' || track !== 'instrument') return null;
    // La tabla por cara vive en techno-por-cara.js (TechnoPorCara.vozDelProceso) desde 2026-11-05: cada cara
    // tiene varias voces y cada canción elige una. Sin el módulo cargado, la red final de abajo.
    let caraTechno = '';
    try {
      caraTechno = String((typeof window.getActiveSongRecipe === 'function'
        ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
    } catch (e) { caraTechno = ''; }
    // EL GOLPE FM DEL PROCESO (2026-09-16): el sorteo de canción (accomp-reroll) elige entre el
    // golpe FM y 'de-la-cara'. Tiene que consultarse AQUÍ: esta tabla manda antes que el sorteo y
    // lo dejaba mudo (medido con sonda: canal en dark-chord con el sorteo en fm-golpe-oscuro).
    // Mitad y mitad a propósito: el proceso con dark-chord es el que el usuario oyó y aprobó.
    // Knob para A/B: window.PROCESO_TECHNO_TIMBRE = 'fm-golpe-oscuro' | 'de-la-cara' fija el resultado.
    const sorteoDeCancion = (window.state || {}).autoComposerSessionAccomp;
    const timbreForzado = window.PROCESO_TECHNO_TIMBRE;
    // Con la paleta de un solo timbre, el sorteo "elegía el golpe" SIEMPRE y pisaba la tabla por
    // cara (2026-09-23): solo cuenta como elección si la paleta ofrece más de uno.
    const paletaDelProceso = (((window.GENRE_ACCOMP_PALETTE || {}).techno || {}).instrument) || [];
    const eligioElGolpe = timbreForzado ? timbreForzado === 'fm-golpe-oscuro'
      : (window.AUTODJ_ACCOMP_REROLL !== false && !!sorteoDeCancion && paletaDelProceso.length > 1
        && String((window.state || {}).autoComposerSessionAccompGenre || '').toLowerCase() === 'techno'
        && sorteoDeCancion.instrument === 'fm-golpe-oscuro');
    if (eligioElGolpe && caraTechno !== 'tk-warehouse') {
      return 'fm-golpe-oscuro';
    }
    const timbreDeLaCara = window.TechnoPorCara && typeof window.TechnoPorCara.vozDelProceso === 'function'
      ? window.TechnoPorCara.vozDelProceso(caraTechno, (window.state || {}).autoComposerSongCounter) : null;
    if (timbreDeLaCara) return timbreDeLaCara;
    // Red final: ninguna cara de techno deja la voz del proceso al sorteo de lead (pluck/lead = arpas).
    if (caraTechno !== 'tk-warehouse' && window.PROCESO_TECHNO !== false) return 'fm-golpe-oscuro';
    return null;
  }

  window.GENRE_TRACK_INSTRUMENTS = GENRE_TRACK_INSTRUMENTS;
  // EL ACOMPAÑAMIENTO NO SE DISFRAZA DE SOLISTA (2026-09-22, lector `timbre`): tras apartar el
  // sorteo de acompañamiento del timbre de la voz (accomp-reroll), el unísono seguía llegando por
  // otras dos puertas — el mapa fijo (techhouse: instrument y synth_stab los dos pluck) y el sorteo
  // del lead (psytrance y goa: lead supersaw sobre el stab supersaw) —, 39-45 compases por canción.
  // Se resuelve donde se decide el timbre: la pista que coincide con otra que SUENA antes que ella en
  // ORDEN_DE_TIMBRE pasa al primer timbre libre de su paleta o del género. Sin alternativa, se queda.
  // Orden de prioridad: cada pista se aparta SOLO de las que van antes (que ya se resolvieron con la
  // misma regla), así dos pistas nunca se cruzan ni se persiguen. La voz manda sobre el acompañamiento.
  // `texture` antes que `pad`: es la cama con timbre propio A PROPÓSITO (synthwave: darkpad para ser
  // distinta del pad); cuando el sorteo le da al pad el mismo darkpad, se aparta el pad, no la cama.
  // `organ` antes que `chords` (2026-09-23, lector `timbre`: reggae con chords y organ en Hammond
  // 79 compases de 96): el órgano del bubble ES el riddim; el colchón es quien cede.
  // + strings, brass, flute y winds AL FINAL (2026-10-02, lector `timbre`): las secciones no estaban
  // en la lista, así que cuando la cara o el sorteo daban al SOLISTA el timbre de su propia sección
  // —el fiddle de country sobre la cuerda de fiddle, la trompeta de balkanbeats sobre los metales
  // de trompeta, la travesera india sobre la flauta— nadie se apartaba: 40-67 compases con la voz
  // que el oyente sigue fundida con su acompañamiento. Ceden ellas, que la voz manda.
  const ORDEN_DE_TIMBRE = ["lead", "melody", "instrument", "texture", "organ", "chords", "pad", "keys", "arp", "synth_stab", "strings", "brass", "flute", "winds"];
  // ADÓNDE SE APARTAN (solo cuando hay choque; sin él cada pista conserva su timbre de siempre). No
  // va en la paleta de sorteo porque ahí cambiaría el timbre de la sección en canciones sin choque:
  // el fiddle de fondo ES country y solo debe ceder cuando el solista es otro fiddle.
  const TIMBRE_DE_RESERVA = {
    country: { strings: ["strings-ensemble"] },          // fiddle solista → la cuerda de fondo pasa a sección
    balkanbeats: { brass: ["trombone"] },                 // trompeta solista → los metales bajan al trombón
    indian: { flute: ["violin"] },                        // bansuri solista → la segunda voz es el sarangi
    // arabic (2026-12-28, lector `timbre`, canción 2 de 4 medidas): el qanun invitado toma el lead una de cada cuatro
    // canciones y la voz que lo dobla (`instrument`, heterofonía) ya era el qanun del mapa: 40 compases de 100 con dos
    // qanun idénticos, la «copia desafinada» que el mapa quiso evitar con los dos ouds. Con el qanun de solista dobla el
    // saz, la otra cuerda pulsada del takht (su banco es el del oud del género).
    arabic: { instrument: ["saz", "cuerda-oud"] },
    cinematic: { brass: ["trombone"], winds: ["transverse-flute"] },
    chillout: { arp: ["pluck", "bell"] },
    mixed: { chords: ["fm-epiano", "piano-acoustic"] },
    // hardcore (2026-10-27, lector `timbre`, cara «rave»): el lead rota a `distorted` y el stab sorteado también era
    // `distorted` (40 compases como una sola voz); su pool solo tenía industrial-stab (ya del instrument) y distorted.
    hardcore: { synth_stab: ["hard-electro-stab", "wt-stab-digital"] },
    // house (2026-12-28, lector `timbre`, censo de 6: «peak» y «dark» con instrument y synth_stab los dos en wt-pluck, 26, 10
    // y 6 compases como una sola voz). El stab de las caras duras (supersaw, dark-chord) lo pisan sus propios acordes y se
    // aparta a la paleta de sorteo, cuyo primer timbre es el mismo wt-pluck al que ya se ha apartado `instrument`; lo
    // siguiente en esa paleta es fm-epiano, el piano eléctrico del que el oído se quejó («parece una banda», 10-11). Cuando
    // el wt-pluck está cogido va a otro sinte de GOLPE que el género ya usa: el de los acordes de uk-garage y de jackin.
    house: { synth_stab: ["wt-stab-digital", "acid-stab"] },
  };
  // Adónde se aparta un SINTE sin paleta propia cuando la cara ya ha dado su timbre a otra pista (ver el uso).
  const RESERVA_GENERICA_DE_SINTESIS = {
    instrument: ["wt-pluck", "fm-bell", "bell", "fm-epiano"],
    texture: ["cama", "wt-pad-pulso", "pad"],
    chords: ["wt-stab-synthwave", "fm-epiano", "pluck"],
    synth_stab: ["wt-stab-digital", "fm-bell", "pluck"],
    arp: ["wt-pluck", "fm-bell", "pluck"],
  };
  // MEMORIA: se consulta en CADA paso que dispara (track-step-trigger) y la regla hace hasta ~36
  // llamadas por pista. El resultado solo cambia con la canción, la cara, los sorteos o las pistas.
  const FUERZA_QUE_PRESTA_TIMBRE = 0.25;
  let firmaDeLaMemoria = "";
  const memoriaDeTimbre = new Map();
  let resincroniaPendiente = false;
  let ultimoRepartoActivo = false;
  function firmaDelMomento() {
    const estado = window.state || {};
    let cara = "";
    try { cara = String((typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null)?.name || ""); } catch (e) { cara = ""; }
    // El REPARTO DE PAPELES también cambia el timbre (lead del alma, bajo de la base): sin él en la
    // firma, la memoria devolvía el contrabajo del flamenco con la base ya en techno (10-05).
    const reparto = (window.RepartoDePapeles && window.RepartoDePapeles.resumen()) || "";
    // Y LOS BANCOS QUE HAN LLEGADO (2026-10-06, techno + arabic: «no parece technoarabic»): la voz del
    // alma solo adopta su banco real si ya está cacheado, y el oud se precarga en segundo plano. La
    // memoria se llenaba con fm-metal antes de que cargara y lo servía toda la canción (medido headless:
    // oud cacheado a los 0,5 s y el mapa siguió dando fm-metal hasta la canción siguiente). El censo
    // de bancos cargados cambia al cargar o expulsar uno: cada llegada vacía la memoria.
    const bancosCargados = (typeof loadedRealInstrumentBanks !== "undefined" && loadedRealInstrumentBanks && typeof loadedRealInstrumentBanks.size === "number")
      ? `${loadedRealInstrumentBanks.size}/${window.PoliticasDeBanco?.bancosExpulsados?.() ?? ""}` : "";
    // Y SI LA MEZCLA YA PRESTA TIMBRE: el pad electrónico de una base de banda entra pasado este umbral de la
    // fuerza de fusión; mover el deslizador sin cruzar de nivel del reparto no cambiaba la firma.
    let fusionQuePresta = false;
    if (String(estado.autoComposerSecondaryGenre || "none") !== "none" && typeof window.getGenreFusion === "function") {
      try {
        const fusionViva = window.getGenreFusion();
        fusionQuePresta = !!(fusionViva && fusionViva.active && fusionViva.fusionStrength > FUERZA_QUE_PRESTA_TIMBRE);
      } catch (e) { fusionQuePresta = false; }
    }
    // Y EL INVITADO QUE SUENA AHORA (2026-10-15): la voz invitada del plan y el timbre de una vez cambian el banco
    // POR COMPÁS; sin esto en la firma, la memoria guardaba el banco del primer compás y lo servía toda la canción
    // (medido en el arnés: la frase del timbre de una vez en 80-87 seguía en supersaw). La voz invitada del 09-08
    // tampoco llegaba a sonar por lo mismo.
    let invitados = '';
    try {
      if (window.PlanDeCancion && typeof window.PlanDeCancion.invitadosEn === 'function') {
        invitados = window.PlanDeCancion.invitadosEn(Math.floor(Math.max(0, Number(estado.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)));
      }
    } catch (e) { invitados = ''; }
    return [estado.autoComposerGenre, estado.autoComposerSongCounter, cara, reparto, bancosCargados, fusionQuePresta, invitados, estado.autoComposerSessionLeadBank,
      estado.autoComposerSessionLeadPreset, estado.autoComposerSessionAccompGenre,
      JSON.stringify(estado.autoComposerSessionAccomp || null), Object.keys(estado.channels || {}).join(",")].join("|");
  }
  // LA FIRMA, UNA VEZ POR PASO (2026-11-03, rendimiento): esto se consulta por pista y paso (cientos de veces por
  // segundo) y cada llamada rehacía la receta activa, el reparto, los invitados del plan, la fusión y un
  // JSON.stringify. Dentro de un mismo paso del transporte nada de eso cambia salvo los bancos que llegan
  // (asíncronos, entre pasos) o lo que reescribe un compás nuevo (siempre en otro paso): guardarla por paso da
  // la MISMA firma, y por tanto el mismo timbre. Fuera del transporte (export, sondas) se calcula siempre.
  // Ojo: dentro de un paso SÍ puede cambiar algo —run-bar re-sortea la canción en el paso 15, un clic cambia de
  // género o de cara entre dos ticks— y justo después se sincronizan los canales con el mapa. Por eso la clave
  // lleva también lo barato que cambia en esos casos (género, nº de canción, cara forzada, mezcla, bancos
  // cargados, pistas): si cualquiera se mueve, se recalcula la firma entera en el acto.
  let firmaDelPaso = "";
  let claveDeLaFirma = "";
  function firmaDelMomentoPorPaso() {
    const estado = window.state || {};
    const paso = Number(estado.playbackStepCounter);
    if (!estado.playing || !Number.isFinite(paso) || window.__RADIO_RENDER_OFFLINE === true) return firmaDelMomento();
    const bancos = (typeof loadedRealInstrumentBanks !== "undefined" && loadedRealInstrumentBanks) ? loadedRealInstrumentBanks.size : -1;
    const clave = paso + "|" + estado.autoComposerBarCounter + "|" + estado.autoComposerGenre + "|" + estado.autoComposerSongCounter
      + "|" + (window.__forceSongRecipe || "") + "|" + estado.autoComposerSecondaryGenre + "|" + estado.autoComposerGenreBlend
      + "|" + bancos + "|" + estado.autoComposerSessionLeadBank + "|" + estado.autoComposerSessionAccompGenre
      + "|" + (estado.channels ? Object.keys(estado.channels).length : 0);
    if (clave !== claveDeLaFirma) {
      firmaDelPaso = firmaDelMomento();
      claveDeLaFirma = clave;
    }
    return firmaDelPaso;
  }
  function timbreSinUnisono(genreKey, trackId) {
    const firma = firmaDelMomentoPorPaso();
    if (firma !== firmaDeLaMemoria) {
      firmaDeLaMemoria = firma; memoriaDeTimbre.clear();
      // EL CANAL TAMBIÉN SE ENTERA (2026-10-08, techno + flamenco en la web): el instrumento del CANAL se
      // fija al sembrar la canción, y la voz del alma, cuyo banco llega segundos después, se quedaba en el
      // fm-metal de la base toda la canción aunque el mapa ya diera guitar-spanish (medido en vivo:
      // state.channels.instrument.instrument = fm-metal, mapa = guitar-spanish). Con mezcla activa, cada
      // cambio de firma resincroniza los canales, una vez y fuera de esta llamada (se consulta por paso).
      // Y AL QUITAR LA MEZCLA (2026-10-31, «al quitar la mezcla algunas pistas de acid seguían sonando»): el
      // reparto pasaba a inactivo, la firma cambiaba, y como la condición pedía reparto ACTIVO el canal se
      // quedaba con el sinte del alma. Se resincroniza también la primera vez que el reparto se apaga.
      const repartoActivo = !!(window.RepartoDePapeles && window.RepartoDePapeles.actual().activo);
      const repartoSeAcabaDeApagar = ultimoRepartoActivo && !repartoActivo;
      ultimoRepartoActivo = repartoActivo;
      if ((repartoActivo || repartoSeAcabaDeApagar) && !resincroniaPendiente
          && typeof window.syncArrangementTrackInstrumentState === "function") {
        resincroniaPendiente = true;
        setTimeout(() => {
          resincroniaPendiente = false;
          try { window.syncArrangementTrackInstrumentState(); } catch (e) { window.RedDeFallos?.avisar(e, 'resincronizar canales tras cambio de timbre'); }
        }, 0);
      }
    }
    const clave = `${genreKey}|${trackId}`;
    if (memoriaDeTimbre.has(clave)) return memoriaDeTimbre.get(clave);
    const resultado = timbreSinUnisonoSinMemoria(genreKey, trackId);
    memoriaDeTimbre.set(clave, resultado);
    return resultado;
  }
  function timbreSinUnisonoSinMemoria(genreKey, trackId) {
    const timbre = getGenreTrackInstrument(genreKey, trackId);
    const pista = String(trackId || "").toLowerCase();
    const posicion = ORDEN_DE_TIMBRE.indexOf(pista);
    if ((posicion <= 0)
        || typeof timbre !== "string" || !timbre || timbre === "none") return timbre;
    // EL UNÍSONO QUE LA CARA PIDE (2026-09-25, cara de cuerda en bloques: la cuerda es UNA sección —colchón,
    // acordes y golpes con el mismo timbre, como un octeto—). La cara lo declara con
    // `seccionDeUnTimbre` y solo vale para las pistas que ella misma nombra en `bancos`.
    const recetaDelUnisono = (typeof window.getActiveSongRecipe === "function") ? window.getActiveSongRecipe() : null;
    if (recetaDelUnisono && recetaDelUnisono.seccionDeUnTimbre && recetaDelUnisono.bancos
        && recetaDelUnisono.bancos[pista] === timbre) return timbre;
    // EL CUADRO DEL INVITADO (2026-12-10, medido en render: techno + flamenco y + acústico). La voz del alma ya es la
    // guitarra de acero y el rasgueo de su color pide la misma: el unísono lo pasaba al stab del techno —el rasgueo
    // flamenco otra vez en un sinte, lo que se arregló el 10-08—. Dos guitarras, una rasguea y otra hace la falseta, son
    // un cuadro, no un unísono: el color del alma conserva su instrumento.
    if (window.CapasDelAlma && typeof window.CapasDelAlma.instrumentoDelColorDe === "function"
        && window.CapasDelAlma.instrumentoDelColorDe(genreKey, pista) === timbre) return timbre;
    const genero = String(genreKey || "").toLowerCase();
    const canales = (window.state || {}).channels || {};
    const hayCanales = Object.keys(canales).length > 0;
    let ocupados = ORDEN_DE_TIMBRE.slice(0, posicion)
      .filter((anterior) => !hayCanales || canales[anterior])
      .map((anterior) => timbreSinUnisono(genero, anterior));
    const timbresDeDelante = ocupados;   // lo que YA suena delante, lo declare la cara o no (ver elegirAlternativaDeTimbre)
    // LA CARA MANDA EN EL CHOQUE (2026-10-11, house: «el piano muy presente… parece una banda»). El orden
    // fijo hacía ceder a la pista que va DETRÁS aunque su timbre lo pidiera la cara: house peak pide
    // chords=pluck, `instrument` (mapa del género) ya era pluck y los acordes acababan en Rhodes; el stab
    // supersaw chocaba con el pad y caía en fm-epiano → 91 % de las notas en teclado en una cara de
    // festival. Ahora la pista que la cara declara solo cede ante otra declarada por la cara, y la que
    // NO declara cede también ante los timbres declarados de las pistas de detrás.
    // 2026-10-11 (revisión de electrónicos): a TODOS los géneros — techhouse acababa con Rhodes en el arp de las seis
    // caras, breakbeat con Rhodes en los acordes, y varias caras (minimal túnel, trance campana, rotterdam, rave,
    // cuerda-volcanica) perdían el timbre que declaraban. Knob: window.CARA_MANDA_EN_EL_UNISONO = false (nadie) · = 'house'.
    const generosDondeLaCaraManda = window.CARA_MANDA_EN_EL_UNISONO === 'house' ? /^(house)$/ : /./;
    let chocaConLaCara = false;   // ¿el unísono lo provoca un timbre que la CARA declara? (ver la reserva genérica)
    if (window.CARA_MANDA_EN_EL_UNISONO !== false && generosDondeLaCaraManda.test(genero)
        && recetaDelUnisono && recetaDelUnisono.bancos
        && (!recetaDelUnisono.genre || String(recetaDelUnisono.genre).toLowerCase() === genero)) {
      const bancosDeLaCara = recetaDelUnisono.bancos;
      // LA VOZ DE LA CARA TAMBIÉN ESTÁ DECLARADA (2026-10-27, lector `timbre` en 30 caras): la cara fija su solista en
      // `lead`, no en `bancos`, así que el stab supersaw de trance «campana» o el arp acid de psytrance «fullon» no le
      // cedían (24-48 compases como una sola voz). El lead de la cara cuenta como declarado, delante de todos.
      const vozDeLaCara = typeof recetaDelUnisono.lead === "string" && recetaDelUnisono.lead && recetaDelUnisono.lead !== "none";
      const declarada = (otra) => (otra === "lead" && vozDeLaCara)
        || (typeof bancosDeLaCara[otra] === "string" && bancosDeLaCara[otra] !== "none");
      if (declarada(pista) && bancosDeLaCara[pista] === timbre) {
        ocupados = ORDEN_DE_TIMBRE.slice(0, posicion)
          .filter((anterior) => (!hayCanales || canales[anterior]) && declarada(anterior))
          .map((anterior) => timbreSinUnisono(genero, anterior));
        chocaConLaCara = ocupados.includes(timbre);
      } else {
        const deLasDeDetras = ORDEN_DE_TIMBRE.slice(posicion + 1)
          .filter((posterior) => (!hayCanales || canales[posterior]) && declarada(posterior))
          .map((posterior) => bancosDeLaCara[posterior]);
        const deLasDeDelante = ORDEN_DE_TIMBRE.slice(0, posicion)
          .filter((anterior) => (!hayCanales || canales[anterior]) && declarada(anterior))
          .map((anterior) => (anterior === "lead" ? recetaDelUnisono.lead : bancosDeLaCara[anterior]));
        chocaConLaCara = deLasDeDetras.includes(timbre) || deLasDeDelante.includes(timbre);
        ocupados = ocupados.concat(deLasDeDetras);
      }
    }
    if (!ocupados.includes(timbre)) return timbre;
    // Alternativas, por orden: la paleta de sorteo de ESTA pista y, si se agota (psytrance: stab
    // supersaw|pluck, los dos ya en voces), los timbres que el propio género pone en sus otras
    // pistas. Nunca un timbre de fuera del género.
    // La alternativa no puede ser EL TIMBRE DE OTRA PISTA (2026-09-22, oído: "el house no me suena
    // bonito"): apartando `instrument` de un choque se llevaba el `rhodes` de los acordes —el sonido
    // del house— y los acordes acababan en fm-epiano. Se busca en la paleta de sorteo de esta pista,
    // saltando lo que el mapa ya da a otra; si no queda ninguna libre, se queda con el suyo (dos voces
    // con el mismo timbre molestan menos que un género sin su timbre).
    const mapaDelGenero = GENRE_TRACK_INSTRUMENTS[genero] || {};
    const ajenos = new Set(Object.entries(mapaDelGenero)
      .filter(([otra, valor]) => otra !== pista && typeof valor === "string" && valor && valor !== "none")
      .map(([, valor]) => valor));
    // RESERVA GENÉRICA DE SÍNTESIS (2026-10-27, lector `timbre`): `instrument` y `texture` no están en ninguna paleta de
    // sorteo, así que cuando la cara declaraba su timbre en otra pista (trance «vocal»: stab=pluck sobre instrument=pluck;
    // synthwave «arcade-chase»: pad=darkpad sobre texture=darkpad) no tenían adónde apartarse y se quedaban en el
    // unísono (34-78 compases como una sola voz). Solo en la electrónica (dos guitarras o dos trompas en una banda son
    // una sección; dos Rhodes en deephouse, no: «lounge» tenía chords e instrument con el mismo Rhodes 42 compases).
    // Solo cuando el choque lo provoca la cara: si es el MAPA del género el que pone el mismo stab en varias pistas
    // (hardtechno, industrial, minimal), eso es el sonido del género y el guardián check:declared lo vigila.
    const reservaGenerica = (isElectronicGenre(genero) && chocaConLaCara) ? (RESERVA_GENERICA_DE_SINTESIS[pista] || []) : [];
    const reservaDelGenero = (TIMBRE_DE_RESERVA[genero] || {})[pista] || [];
    const alternativas = (((window.GENRE_ACCOMP_PALETTE || {})[genero] || {})[pista] || [])
      .concat(reservaDelGenero)
      .concat(reservaGenerica);
    const estaLibre = (candidato) => typeof candidato === "string" && candidato && candidato !== "none"
      && !ocupados.includes(candidato) && !ajenos.has(candidato);
    return elegirAlternativaDeTimbre(alternativas, reservaDelGenero, estaLibre, timbresDeDelante) || timbre;
  }
  // DOS QUE SE APARTAN NO CAEN EN EL MISMO SITIO (2026-12-28, lector `timbre`, house: instrument y synth_stab los dos en
  // wt-pluck en 3 canciones de 6). La pista que la cara declara solo mira a las DECLARADAS de delante, así que el stab,
  // al apartarse de los acordes, tomaba la primera alternativa libre sin ver que `instrument` (del mapa, no declarada) ya
  // se había apartado a esa misma. Si la salida de siempre ya suena delante se busca otra que no suene en ninguna pista
  // de delante: primero en la reserva del género —el sitio pensado para apartarse—, luego en el resto de la lista. Probado
  // sin lo primero y retirado: el stab bajaba por la paleta de sorteo hasta fm-epiano (48-73 compases de piano eléctrico).
  // Sin choque entre las dos que se apartan no cambia nada; si no queda otra, la de siempre.
  function elegirAlternativaDeTimbre(alternativas, reservaDelGenero, estaLibre, timbresDeDelante) {
    const laDeSiempre = alternativas.find(estaLibre);
    if (!laDeSiempre || !timbresDeDelante.includes(laDeSiempre)) return laDeSiempre;
    const noSuenaDelante = (candidato) => estaLibre(candidato) && !timbresDeDelante.includes(candidato);
    return reservaDelGenero.find(noSuenaDelante) || alternativas.find(noSuenaDelante) || laDeSiempre;
  }
  window.getGenreTrackInstrument = timbreSinUnisono;
  // BUG RAÍZ: isElectronicGenre se definía aquí pero NUNCA se exportaba a window, aunque
  // ~10 módulos la consultan vía `window.isElectronicGenre` (apply-instrument-layer,
  // refresh-managed-clip-midi, apply-counterline, sync-genre-instruments...). Al ser
  // undefined, TODOS trataban los géneros electrónicos como NO electrónicos → el lead no
  // rotaba a synth (cargaba bancos de cuerda → "siempre el mismo timbre"), y las lógicas
  // de stab/arp/variación electrónica quedaban muertas. Exportarla las reactiva.
  window.isElectronicGenre = isElectronicGenre;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[GenreTrackInstruments] Modulo cargado');
  }
})();
