/**
 * TABLAS DEL ENRUTADOR DE CLIPS — registro por género y atril, voz del motivo y progresión modal.
 * ============================================================================
 * SALEN de `refresh-managed-clip-midi.js` el 2026-09-21. Ese archivo se troceó en septiembre
 * (15.604 → 5.606, veintiuna familias fuera) y **ya recrecía a 26 líneas/día**. Lo que queda es
 * el enrutador —quién escribe cada pista—, y el analizador de bloques dice que NO se parte por
 * tramos: es una tubería de estado y tocaría rediseñar el enrutado. Pero el catálogo sí sale, y
 * `REGISTRO_POR_GENERO_Y_ATRIL` son 430 líneas de tabla: dónde suena cómodo cada instrumento en
 * cada género.
 *
 * LITERALES PUROS, comprobado con parser. El enrutador las recupera por desestructuración con
 * los mismos nombres: ni un uso cambia. CARGA ANTES que refresh-managed-clip-midi.js.
 */
(function() {
  'use strict';

  // VOZ QUE LLEVA EL MOTIVO cuando el género no tiene pista llamada "lead" (2026-07-30).
  // El motor de tema mira /(lead|solo|melody)/ y estos géneros llaman a su voz principal
  // synth_stab, arp o keys → nunca se les capturaba un tema (10 de los 16 géneros que
  // eval:dramaturgia marcaba "SIN-MOTIVO"). El valor es el trackId del blueprint.
  //
  // QUIÉNES NO ESTÁN, Y ES A PROPÓSITO: hardtechno, gabber, hardcore, industrial y minimal.
  // Viven del machaque hipnótico y sus propios blueprints lo dicen ("cualquier pista melódica
  // se llenaba de una melodía protagonista que PISABA todo y le quitaba seriedad"); ahí no
  // tener un tema que vuelve ES la identidad del género, igual que section-layer-plan los
  // deja fuera a propósito. Tampoco están los que SÍ tienen lead reconocido y no capturan
  // por otra causa (asiandub, blues, hiphop, ingravidez, nativeamerican): ese es otro hilo.
  // NO están ambient/chillout/lofi/newage aunque su voz principal sea `keys` y encajaran
  // aquí: song-theme.js los tiene en `GENEROS_SIN_TEMA` por una decisión ANTERIOR y
  // deliberada ("atmósfera/drone" — ahí flotar ES el objetivo, y órbita se sacó de esa lista
  // a mano justo porque no es ambiental). Meterlos en esta tabla solo dejaría configuración
  // muerta: el motor capturaría y se negaría a inyectar.
  // EXPUESTA (2026-08-10): `run-bar` necesita saber si el stab es LA VOZ del género o
  // acompañamiento, para decidir si respira como solista o como colchón. La respuesta ya
  // vivía aquí; no hacía falta otra tabla que poblar y mantener en sincronía.
  const VOZ_DE_MOTIVO_POR_GENERO = {
    // Acid: la línea de 303 ES el tema, y vive en el arp. Es la que más probabilidades tiene
    // de pasar el filtro de dignidad del motor (rango ≥ 5ª y movimiento por grado conjunto).
    acid: 'arp',
    // Techno y jungle: los más discutibles, y por eso conviene saber qué esperar. Su material
    // suele NO pasar ese filtro —un stab de acorde o una raíz de bajo no tienen contorno
    // melódico— y eso es correcto: el filtro pregunta "¿esto es una melodía que merezca
    // recordarse?" y un stab no lo es. Se dejan cableados porque el generador melódico
    // electrónico SÍ escribe líneas con contorno en algunas canciones, y en esas el tema se
    // capturará. Si algún día suena forzado, estas dos son las primeras en salir.
    techno: 'synth_stab',
    jungle: 'chords',
    // REGGAE y SKA (auditoría 08-03): su blueprint crea keys + guitar_rhythm + brass, y
    // NINGUNA se llama lead/solo/melody, que es por donde el motor captura el motivo. No
    // están en GENEROS_SIN_TEMA —o sea, el diseño SÍ quiere que tengan tema— pero se
    // quedaron sin voz asignada: dos géneros enteros sin exposición ni cita, es decir, sin
    // canción que vuelva sobre nada.
    // La melodía de metales va por `keys`, NO por `brass`. Cuidado con los nombres, que aquí
    // engañan: GENRE_TRACK_INSTRUMENTS declara para los dos géneros `keys: "trumpet"` — con
    // el comentario "la pista keys recibe los clips de melodía → horns brillantes" — y
    // `brass: "trombone"`, que son los stabs GRAVES de apoyo. Así que la voz que canta el
    // tema es keys (trompeta), y brass es el acompañamiento.
    // (Primera versión de esta entrada puso 'brass' fiándose del nombre: eso ponía el motivo
    // en la voz de apoyo. Se vio en un quienSono() del usuario, con keys sonando a trompeta.)
    // Los conteos lo confirman: keys 244/154 notas frente a las 24/36 de brass.
    reggae: 'keys',
    ska: 'keys',
  };

  const REGISTRO_POR_GENERO_Y_ATRIL = {
    // BANDA DE ROCK (2026-08-25, `medios-amontonados` hasta 36% en metal): medido en
    // snapshots frescos de metal/punk/grunge, guitar_lead (p50 63-67), keys (58-67) e
    // instrument (67-70) viven las TRES en 58-75, y el synth_pad se estira de 33 a 69
    // solapando con todo. Reparto de arreglista: el colchón SOSTIENE abajo, el teclado
    // rellena el medio, el solista canta y la segunda voz le contesta encima. La
    // guitarra rítmica y el bajo NO se tocan (su registro es el idioma), y el
    // guitar_lead tampoco (ya tiene ventana propia por banco).
    // REPARTO EN FRANJAS (2026-08-28, 2ª calibración: medios-amontonados 34 % en metal —
    // guitar_rhythm+synth_pad+guitar_lead+keys en la MISMA octava un tercio del tiempo).
    // El chug de la rítmica vive en 40-58 y no se mueve (su registro ES el idioma), así
    // que las otras voces se apartan de esa banda en vez de pelearla. Dos intentos
    // medidos: con el colchón en el SÓTANO (36-49) metal se limpió pero rock amontonó
    // abajo (bass+chug+synth_pad 31 %) — mover el problema no es resolverlo. El sitio
    // del colchón en una banda es el AIRE, por encima de todos (el mellotron del rock
    // progresivo), no debajo del bajo. Franjas finales:
    //   bass 28-48 · chug 40-58 · Hammond 62-74 · 2ª gtr y solista 64-76 · colchón 69-81.
    // EL SOLISTA BAJA A SU CUERDA MEDIA (2026-10-06, oído: "la guitarra lead de metal, rock y
    // punk suena mucho mejor que antes pero siempre toca como muy agudo"). Medido con
    // eval:guitarras: mediana 64 (rock), 69 (metal) y 67 (punk), p90 71-72 — el CENTRO de la
    // ventana [57, 76], que el pliegue de frase entera usa como imán: la octava que deja más
    // notas dentro gana, y con 19 semitonos de techo y solo 5 por debajo del E4 cualquier
    // riff escrito en 52-60 subía una octava. Una guitarra de banda canta sus riffs en la
    // cuerda media (D3-B4) y SUBE para el estribillo y el solo; esa subida ya la da
    // OFFSET_REGISTRO_SECCION (verso −2, drop +4). Con [52, 72] el verso queda en 50-70 y el
    // drop en 56-76: el agudo se reserva para cuando toca, no es la casa de siempre.
    rock:     { synth_pad: [69, 81], keys: [62, 74], instrument: [64, 76], guitar_rhythm: [42, 62], guitar_lead: [55, 74] },
    // EL METAL NO USABA EL GRAVE QUE TIENE (2026-08-31). El usuario preguntó a qué grupos
    // debería sonar nuestro metal y la respuesta honesta era "al europeo de los 80-90":
    // le falta lo que define al moderno, y lo primero es el PESO de la afinación grave.
    //   No hace falta bajar la afinación por pitch-shift (que sería cambiar un problema por
    // otro: estirar el sample). El banco guitar-electric tiene muestras REALES hasta el midi
    // 40 —la sexta cuerda al aire en afinación estándar— y en el quienSono() del usuario la
    // rítmica del metal tocaba en 46-59: seis semitonos POR ENCIMA del grave disponible,
    // desaprovechándolo. Se le acota a la zona baja, que es donde vive el riff moderno.
    metal:    { guitar_rhythm: [40, 57], synth_pad: [69, 81], keys: [62, 74], instrument: [64, 76], guitar_lead: [50, 71] },   // 11-05: «siempre muy aguda» — el solo y el puente, una cuerda más abajo
    punk:     { synth_pad: [69, 81], keys: [62, 74], instrument: [64, 76], guitar_rhythm: [42, 62], guitar_lead: [55, 74] },
    grunge:   { synth_pad: [69, 81], keys: [62, 74], instrument: [64, 76], guitar_rhythm: [40, 60], guitar_lead: [55, 76] },
    // bass (2026-10-29, medido en las caras nuevas: el bajo subía hasta Do#4, 61, el registro de la rítmica): Mi1-Re3.
    hardrock: { bass: [28, 50], synth_pad: [69, 81], keys: [62, 74], instrument: [64, 76], guitar_rhythm: [42, 62], guitar_lead: [55, 74] },
    // GOSPEL (2026-09-05, al darle entrada al catálogo). Reparto de arreglista de iglesia,
    // escalonado para que las cuatro voces no se peleen el mismo medio:
    //   Hammond abajo sosteniendo (los drawbars graves son el colchón del género), el piano
    //   haciendo comping por encima, el coro en registro vocal real, y los metales arriba
    //   para el shout. El bajo y el solista no se tocan: su registro ya es el idioma.
    // + el solista (2026-10-19, estrena pista): el saxo tenor canta en el registro de la voz principal,
    //   que en la iglesia va por encima del coro.
    gospel:   { pad: [48, 64], chords: [55, 72], strings: [60, 76], brass: [58, 79], lead: [60, 80] },
    // COUNTRY: la acústica rasguea en su banda de siempre, el banjo pica por encima, la
    // Telecaster canta en el medio-agudo y el fiddle vuela arriba del todo.
    country:  { lead: [57, 76], chords: [45, 64], instrument: [60, 76], pad: [50, 66], strings: [67, 84] },
    // RNB: Rhodes en el medio, colchón por debajo y cuerdas por encima, dejando libre la
    // franja aguda para la voz —que en este género es la protagonista—. Desde el 2026-10-19 la tocamos: `lead`
    // (CP80 o piano de la cara) canta en esa franja.
    rnb:      { pad: [45, 60], chords: [52, 70], strings: [64, 79], brass: [58, 76], lead: [60, 81] },
    // DEEPHOUSE (`medios-amontonados` MEDIA en la foto del 08-25): mismo criterio que
    // house, con el colchón algo más grave (su seña es la profundidad).
    deephouse: { pad: [43, 57], chords: [55, 69], instrument: [64, 79], synth_stab: [62, 76], arp: [60, 72], lead: [70, 84] },   // arp (10-21): el pluck entre acordes y stab
    // ELECTRÓNICOS CON VOCES APILADAS (2026-08-25, medidos uno a uno en snapshot fresco;
    // edm/techno/minimal salieron ya repartidos y NO se tocan). Criterio: colchón abajo,
    // stab en el medio, arpegio por encima y el solista arriba del todo.
    // OJO GOA/PSYTRANCE: su `lead` es la línea 303, ANCLADA a 40-52 por su generador —
    // ese registro ES el género y queda FUERA del atril; se separan las otras voces.
    trance:    { pad: [45, 58], instrument: [50, 63], synth_stab: [55, 67], arp: [62, 76], lead: [69, 86] },
    // EDM y TECHNO (2026-08-31, oído: "el pad en edm machaca todo"). No tenían fila, y NO
    // hay fila genérica: sin ventana, el pad se extiende por donde quiera —incluido el
    // registro del lead y del stab— y lo tapa todo. Sus hermanos (house, deephouse,
    // techhouse, trance, goa, psytrance) sí la tenían; estos dos se habían quedado fuera.
    // El pad va DEBAJO, en la misma franja grave-media estrecha [45-58]: su papel es
    // sostener, no ocupar. El resto de voces se reparte en franjas que no se pisan.
    edm:       { pad: [45, 58], chords: [55, 67], instrument: [57, 69], synth_stab: [60, 72], arp: [64, 78], strings: [62, 74], lead: [69, 86] },
    techno:    { pad: [45, 58], chords: [55, 67], instrument: [57, 69], synth_stab: [60, 72], arp: [64, 78], texture: [40, 55] },
    // EL LEAD DE GOA NO TENÍA VENTANA (2026-08-31, oído: "goa lo escucho como un poco
    // desordenado"). `lead` es la PRIMERA pista de su blueprint y era la única de las cinco
    // sin fila en el atril: sus otras cuatro voces ya se amontonan entre sí (pad 43-55,
    // stab 55-67, instrument 58-72, arp 65-79 — cada una solapa con dos vecinas) y encima
    // el lead entraba sin registro asignado, por donde quisiera. Cinco voces peleando por
    // el mismo espacio es exactamente lo que se oye como desorden.
    //   Va arriba, igual que en trance (lead: [69, 86]): la línea aguda por encima del arp
    // hipnótico, en vez de bajar a disputarle el sitio al colchón y al stab. psytrance
    // tenía el mismo hueco y su arp llega más arriba (72-84), así que su lead sube acorde.
    // 2026-09-07: mismo silbido que psytrance (arp y lead apilados sobre do5): el piso de arriba baja una cuarta.
    goa:       { pad: [43, 55], synth_stab: [55, 67], instrument: [58, 72], arp: [62, 75], lead: [64, 79] },
    // (segunda pasada de calibración: la primera dejó tres géneros aún apretados —
    // la separación se ajusta MIDIENDO, no a ojo.)
    // TODO EL PISO DE ARRIBA BAJA UNA CUARTA (2026-09-07, oído en forest: "suena pitido todo
    // junto tan agudo"; el panel daba lead mediana 80 (89 % sobre do5), arp 80 (90 %) e
    // instrument 73). La separación por atril estaba bien pensada, pero apilada hacia arriba:
    // tres voces en 73-87 a la vez es un silbido, no un arreglo. Se conserva el orden
    // (instrument < arp < lead) y se baja el conjunto: el 303 del lead vive cómodo en 66-81.
    psytrance: { pad: [43, 55], synth_stab: [59, 68], instrument: [60, 71], arp: [64, 77], lead: [66, 81] },
    // BARRIDO DEL ATRIL (2026-08-31). Tras cazar el mismo fallo cuatro veces en un día
    // —el pad de edm, el instrument de dubstep, la rítmica de metal y el lead de goa— se
    // barrió el catálogo entero: 58 géneros tienen voces del blueprint SIN ventana de
    // registro. Aquí van los tres casos urgentes; el resto queda medido y vigilado por
    // `npm run check:atrilcompleto`, que impide que la lista crezca.
    //   · synthwave: `arp` e `instrument` tenían el registro IDÉNTICO (62-72 los dos), o
    //     sea que se pisaban exactamente; y faltaban el `lead` y la `texture` que se le
    //     acaba de añadir hoy. Separados, y la cama al grave, que es su sitio.
    //     El lead va a [58, 71] y NO arriba como en sus hermanos: su banco por defecto es
    //     `fm-piano`, que acaba en el midi 72 — lo cazó `check:atril` (el guardián que cruza
    //     atril contra banco) al proponerle [70, 86]: catorce semitonos fuera del material,
    //     o sea estirado y desafinado con el banco perfecto en disco.
    //   · house y deephouse: `lead` suelto, igual que goa. Su hermano techhouse sí lo
    //     tiene acotado ([70, 84]) — se copia ese criterio.
    // ARP = MOTOR MEDIO-GRAVE (2026-09-08): el atril lo subía a 66-78 (y con el desplazamiento por
    // sección a 70-82) por ENCIMA del lead, y el arp brillaba en vez de empujar — la firma de la
    // cara decía 48-60 y la mediana medida era 72: dos tablas en guerra y ganaba esta, que es la
    // última en tocar el clip. El ostinato va debajo de la voz: 50-64. Instrument se queda arriba.
    synthwave: { texture: [38, 50], pad: [45, 58], synth_stab: [55, 64], arp: [50, 64], instrument: [60, 71], lead: [58, 71] },
    // FUSION — EL GÉNERO CON MÁS VOCES Y NINGÚN REPARTO (2026-08-30, el usuario: "en fusion
    // hay mucho mejunge"). Y era literal: es el blueprint más ancho del catálogo —bass,
    // chords, guitar_rhythm, keys, brass, arp, synth_stab, pad, lead, perc: DIEZ capas— y
    // el único de su tamaño sin fila aquí, así que cada voz elegía su octava por su cuenta.
    // Su `quienSono()` lo enseñaba: la guitarra rítmica en C6 y F5 (72 y 65), el arp entre
    // 60 y 77 y el clavinet entre 55 y 72 — tres capas peleando la MISMA octava — mientras
    // el lead se iba a 86-96, que es un chillido, no una melodía.
    //   Reparto de arreglista de banda electro-funk: el clavinet y el chank abajo (que es
    // donde se tocan de verdad: un chank en C6 no es un chank, es un twang), los teclados y
    // los metales en el medio, la producción —stab y arp— por encima, el colchón debajo de
    // todo y el solista arriba pero con techo. El bajo no aparece a propósito: su registro
    // es el ancla y no se toca.
    // 2026-09-07: arp y lead bajan una cuarta ("fusión me chirría" del 09-02 y el silbido de psytrance).
    fusion:    { pad: [43, 57], chords: [48, 60], guitar_rhythm: [52, 64], keys: [58, 70],
      brass: [58, 74], synth_stab: [62, 74], arp: [62, 75], instrument: [64, 76], lead: [62, 76],
      // La pista de la base (2026-10-19): la campana de dark y la cama de synthwave, a la altura de los acordes. Empezaba
      // en 43 y el censo dio BARRO-GRAVE (sol2 con si2 en el 37 % de los compases): por debajo de do3 no van terceras.
      strings: [50, 67] },
    techhouse: { pad: [43, 54], chords: [54, 64], instrument: [58, 68], synth_stab: [64, 74], arp: [60, 72], lead: [70, 84] },
    // URBANOS (2026-08-25, medidos: trap arp+chords+pad en 48-55, drill chords+arp+pad
    // en 52-57, hiphop CUATRO voces en 55-62, reggaeton pad+melody+lead en 60-65).
    // Idioma: 808 abajo, loop de acordes en el medio-bajo, y la voz que canta (campana
    // de trap, flauta, trompeta de dembow) ARRIBA, con aire entre ellas. afrobeats no se
    // toca: salió ya repartido (bass 45 · chords 49 · pad 57 · melody/arp 64).
    trap:      { pad: [43, 54], chords: [52, 63], arp: [62, 74], melody: [64, 79] },
    drill:     { pad: [43, 54], chords: [52, 63], arp: [62, 74], melody: [64, 79] },
    hiphop:    { pad: [43, 54], chords: [54, 64], arp: [64, 74], melody: [68, 80] },
    reggaeton: { pad: [45, 56], chords: [52, 63], melody: [64, 76], lead: [67, 82] },
    // DOWNTEMPO (chillout amontonaba CUATRO voces en 56-67, lofi tres en 67-69). Aquí el
    // empaste es parte del idioma, así que la separación es la MÍNIMA que deshace el
    // barro: colchón, teclado, segunda voz y arpegio en escalones de ~6 st. ambient no
    // se toca (ya repartido: pad 58 · arp 69 · instrument 72 · strings 84).
    chillout:  { pad: [45, 56], keys: [56, 67], lead: [56, 72], instrument: [64, 75], arp: [62, 72], strings: [46, 62] },   // lead: fm-piano (2026-09-03), dentro del banco 48-72
    lofi:      { pad: [45, 57], keys: [58, 68], arp: [66, 76], instrument: [70, 80], strings: [53, 66] },   // strings = vibráfono (banco 53-90): su zona baja, bajo el arp
    // HOUSE (2026-08-25, detector `medios-amontonados` 16% del tiempo con 3-5 alturas
    // apiladas): medido en snapshot fresco, chords p50=55, pad p50=53 e instrument
    // p50=59 — las tres voces viviendo en la MISMA octava (48-64), que es la definición
    // del barro de arreglo. Reparto de arreglista de club: el colchón abajo sosteniendo,
    // el stab de acordes en el medio (su sitio de siempre en el house de Chicago) y la
    // voz que canta por encima de los dos. El bajo y la percusión no se tocan.
    // EL COLCHÓN SALE DEL BARRO (2026-10-24, motor de club; directo contra 8 referencias de house: la octava de 250 Hz
    // 5-7 dB por encima en todas las canciones, y con el total limitado el grave entero —bombo y bajo— quedaba bajo). El
    // pad en 45-58 pone su fundamental en 110-233 Hz y los acordes en 55-69 la suya en 196-350: los dos justo en la octava
    // que sobra. En el house de verdad el colchón y los acordes viven de Do4 hacia arriba y el grave es del bajo y el
    // bombo. Knob: window.HOUSE_COLCHON_ARRIBA = false (se lee al cargar: A/B con página nueva).
    house: {
      pad: [55, 67],
      chords: [58, 70],
      instrument: [64, 79],
      synth_stab: [62, 76], lead: [70, 84],
      arp: [60, 72] },   // EL ARPEGIO DE HOUSE (2026-10-21): el pluck a corcheas del progressive, entre acordes y stab
    // asiandub (2026-08-13): el raga camina hacia el Sa grave y el lead caía por
    // debajo de la primera muestra del sitar (52) — 37% de notas fuera de registro,
    // la peor a 5 st = deja de sonar a sitar. La ventana del atril es la del banco
    // horneado (52-96) recortada al canto medio del sitar.
    // SITAR EN SU REGISTRO (2026-08-28, medido: el lead tocaba en 53-62 — la octava más
    // GRAVE de un banco que llega hasta 91, donde el sitar suena apagado y sin el brillo
    // metálico de las cuerdas simpáticas). La ventana de 3 octavas (52-88) no lo subía:
    // el pliegue solo garantiza estar DENTRO, y la melodía nacía abajo. 60-79 es el
    // registro donde el sitar canta, y deja libre el agudo para el ney de la 2ª voz.
    asiandub: {
      lead: [60, 79],
      instrument: [72, 88],      // ney segunda voz: registro de flauta, por encima
      pad: [40, 55],             // el darkpad de dub, al fondo
      chords: [48, 64],          // el órgano en el medio
      // 60-82 → 55-79 (2026-10-26, censo BARRO-GRAVE en tabla-step: el cello de la 2.ª voz a 35-61 con el pad de dub
      // a 37-52 y el sub debajo). 60-82 es ventana de violín; cruzada con el cello (38-69) daba 9 semitonos, menos
      // del mínimo, y el pliegue le fabricaba una franja 47-69 que la sección bajaba a 44-66: ahí cabía entera la
      // copia a la octava grave del erhu. Con 55 el cruce vale (55-69) y la cuerda vive por encima de Do3; al
      // violín de las otras caras apenas le cambia (su banco empieza en 55).
      strings: [55, 79],
    },
    // INDIAN no tenía atril y su sitar salía igual de grave (53-62). Mismo criterio;
    // el harmonium de `instrument` se queda debajo, sosteniendo como el bordón.
    indian: {
      lead: [60, 79],
      instrument: [48, 64], strings: [48, 66], flute: [62, 82] },
    // DRUM AND BASS (2026-08-16, "suena a tirapichón"). Aquí y no en el bloque por género
    // del compositor porque a dnb le escribe el lead el BANCO DE FRASES, que retorna antes;
    // su pliegue sí pasa por esta tabla. Y hacía falta por atril y no por banco porque sus
    // voces son presets de SÍNTESIS (dark-chord, industrial-stab, darkpad, pluck) y la
    // tabla de ventanas por banco solo cubre bancos acústicos: medido, con el timbre ya
    // curado por cara el registro seguía en p90 86 (dark-chord) y 82 (industrial-stab).
    // 50-72 es la zona media donde viven los chops y los stabs del género; el sub y el
    // reese están por debajo de 48, así que no se estorban.
    // INDUSTRIAL (2026-08-16): el stab tocaba con la MEDIANA en 72 (C5) — dos octavas por
    // encima de donde vive un golpe de EBM. El bloque por género del compositor NO le
    // llega: su melodía la escribe ElectronicMelodyGenerator, que retorna antes (mismo
    // caso que dnb con el banco de frases). Esta tabla sí la consulta el pliegue.
    // 33-55 (A1-G3) es el registro del martillazo industrial; el bass_synth va por debajo
    // de 33 con su infernalbass, así que no se pisan.
    industrial: {
      instrument: [33, 55],
      synth_stab: [33, 55],
      lead: [36, 60],          // el lead (distorted) puede cantar algo más arriba
    },
    drumandbass: {
      lead: [50, 72],
      instrument: [45, 67],      // la segunda voz, por debajo del lead
      pad: [40, 55],             // el darkpad al fondo, sin invadir el reese
    },
    // LA ORQUESTA NO ESTABA SENTADA (2026-08-31). classical, orchestral y cinematic eran los
    // peores del barrido: SEIS voces cada uno y ninguna con ventana de registro. De ahí venían
    // las quejas de la mañana sobre las trompas y los violines — no es solo que la trompa
    // ametrallara (eso era su figura), es que nadie le había dicho en qué tesitura toca, así
    // que las seis familias se amontonaban en la misma franja.
    //   Se sientan como una orquesta de verdad, de grave a agudo, y cada franja COMPROBADA
    // contra el banco que la toca (la lección de hace un rato: un atril fuera del banco suena
    // estirado con el material perfecto en disco):
    //     órgano 36-96 · trompas 34-77 · cuerda 36-86 · piano 21-108 · clarinete 50-96 · violín 55-96
    // Los solapes entre vecinos son de 6-10 semitonos, que es lo que hay en una orquesta real:
    // lo que no puede haber es a todos en el mismo sitio.
    // EL VIOLÍN BAJA A CANTAR (2026-10-07, oído del usuario: "lo que más me chirrían son las cuerdas de clásica",
    // "viene de hace tiempo"). Medido en 3 canciones: el violín solista con mediana Fa5 y techo en Sol#6, a −1,6 dB
    // (la voz más fuerte) en 94-95 de 96 compases y en la capa ff del banco. Ninguna desafinación ni roce: era el
    // REGISTRO. [69,88] es la ventana que tenía dubstep cuando el 09-14 se bajó por sonar "un pitido por encima de
    // todo". El violín de una orquesta canta sobre todo entre Re4 y La5: [64,84] (Mi4–Do6, centro Re5), y los
    // vientos y el piano bajan un poco para conservar los solapes de 6-10 semitonos de arriba.
    // LA SEGUNDA VOZ CON ATRIL (2026-11-05, F3): `instrument` (el contrapunto, la melodía secundaria) se plegaba a la viola
    // de TESITURAS_ORQUESTA (48-64) y, al no ser atril, el reparto no la cubría: RegistroNegociado la movía otra vez contra
    // el solista (162-186 alturas por canción) y el pliegue de capas agudas otras 197-328. Y esa viola era una FLAUTA: el
    // banco de la 2.ª voz de classical es la travesera (59-97; xilófono en pulso-ostinato), así que se oía estirada por
    // debajo de sus muestras. 59-72: desde el suelo de la flauta hasta bajo la cima del violín (check:atril).
    classical:  { organ: [40, 55], brass: [45, 62], strings: [50, 67], instrument: [59, 72], keys: [55, 72], winds: [58, 74], lead: [64, 84] },
    // ORCHESTRAL, LA MISMA BAJADA (2026-11-01, oído: "los violines agudos son muy agudos, hacen mal al oído,
    // casi estridentes"). El 10-07 se dejó "sin tocar, a oír" con la fila vieja de classical; oído: chirría igual.
    // Es el mismo violín, el mismo banco y la misma franja del "pitido": lead, vientos y piano a la fila de classical.
    orchestral: { organ: [40, 55], brass: [45, 62], strings: [50, 67], keys: [55, 72], winds: [58, 74], lead: [64, 84] },
    // CINEMATIC va al revés que sus hermanos porque su solista es el CELLO (banco 36-84), no
    // el violín: canta en la zona medio-grave y es la voz protagonista, así que el resto se
    // coloca POR ENCIMA de él en vez de por debajo.
    // EL PAD TAMBIÉN, NO AL SÓTANO (2026-09-29, oído: "algo suena muy grave y distorsiona"). Estaba en
    // 38-52 "de colchón", pero el pad de cinematic es un SINTE (sierra + triángulo, acordes tenidos), no
    // unos contrabajos: a 46-110 Hz, encima de la tuba, era un zumbido. Medido en plena mezcla: el canal
    // del pad a −16,5 dB con el 77 % de su energía en 45-90 Hz, 6 dB por encima del cello, y el máster
    // con el 76-79 % en esa misma banda. Arriba, entre el cello y las cuerdas, colchón de aire; el grave
    // queda para la tuba y el timbal. En 62-76 (sin solapar al cello) el roce tenido lead+pad salía en
    // 2 de 3 canciones frente a 1 de 3 aquí: es armónico (notas de paso del cello contra el acorde),
    // no de registro, y abajo existía igual a dos octavas. A/B en vivo, sin recargar (la tabla se lee en cada pliegue):
    // window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL.cinematic.pad = [38, 52].
    cinematic:  { pad: [57, 72], lead: [42, 62], brass: [55, 70], winds: [58, 72], strings: [62, 81], keys: [66, 84] },

    // LOS ÚLTIMOS TRES REALES (2026-08-31), con lo que cierra el barrido del atril.
    //
    //   FLAMENCO — dos guitarras y nada más: la FLAMENCA rasguea abajo (su banco, 40-72, ya
    //   es el de una guitarra de rasgueo) y la ESPAÑOLA canta la falseta por encima. Que la
    //   falseta la lleve la española y no la flamenca está decidido y sigue vigente: la
    //   flamenca tiene 1,0 capas de velocity contra 2,8, y una falseta sin dinámica suena
    //   plana. Aquí solo se les reparte la altura.
    flamenco:    { guitar_rhythm: [40, 60], lead: [52, 74] },
    //   RAGGAMUFFIN — `chords` y `keys` son AMBOS órgano: separarlos es lo que los hace dos
    //   manos (el bubble abajo, los acordes arriba) en vez de un órgano doblado. La melodía
    //   sintética, por encima de los dos.
    raggamuffin: { chords: [45, 60], keys: [55, 70], melody: [62, 80], guitar_rhythm: [50, 66], pad: [40, 58] },   // guitar_rhythm/pad: cuerpo 2026-09-03

    // ELECTRÓNICOS Y URBANOS QUE QUEDABAN (2026-08-31). Sin fila ninguna, y con el mismo
    // problema de siempre: varias voces sintéticas en la misma franja media, que es donde
    // todo synth suena por defecto.
    //   NO se les da ventana al `reese` ni a los `bass_synth`/`bass_mid`: los graves los
    // gobierna bass-line-generator, no esta tabla (cero entradas en los 68 géneros, y el
    // guardián se corrige hoy para dejar de pedirlas). El reese además es la FIRMA de
    // dubstep y dnb y suena donde el usuario ya dio por bueno: no se toca.
    //
    //   ACID — la 303 es el bajo-que-canta y vive en el grave-medio; el stab industrial por
    //   encima y el darkpad al fondo, sin invadirla.
    acid:       { pad: [38, 52], arp: [45, 64], synth_stab: [55, 70] },
    //   MINIMAL — su idioma es el hueco: pocas voces, bien separadas. La cama abajo del todo.
    minimal:    { texture: [36, 50], synth_stab: [55, 72] },
    //   GABBER — la cama de fábrica al sótano y el stab duro arriba, que es todo su material
    //   melódico (el resto es bombo).
    gabber:     { texture: [36, 50], synth_stab: [52, 70] },
    //   HARDCORE — igual, pero con el supersaw del himno hardcore cantando por encima.
    hardcore:   { synth_stab: [50, 66], lead: [64, 84] },
    //   HARDTECHNO — solo la cama: su stab ya está gobernado y el resto es percusión.
    hardtechno: { texture: [36, 50] },
    //   DARK — dos darkpad (pad y chords) que sin repartir son la misma capa doblada, el
    //   bell arriba dando el brillo frío y el lead distorsionado en el medio-agudo.
    // chords 48-63 → 55-69 (2026-11-11, repaso de los duros): desde que MiedoDeDark baja el lead una octava (10-02, pedido del
    // usuario: la voz grave y lenta), voz (mediana 53-55), acordes (56) y segunda voz (54) cantaban en la misma octava. Los
    // acordes suben una quinta: la voz grave queda debajo, sola, y la campana (strings) sigue arriba.
    // lead 58-76 → 46-84 (12-12): la frase tétrica (frase-tetrica.js) va entera una octava abajo en el break y una arriba en
    // el pico; con la ventana estrecha el plegado le subía notas sueltas de octava y la línea saltaba.
    dark:       { pad: [38, 52], chords: [55, 69], lead: [46, 84], strings: [60, 78] },   // strings 66-84 → 55-72 (12-12, «suena alegre»): la campana fúnebre tañía arriba, como un carillón. Una octava menos, no dos: es la voz que lleva los medios de dark (con 48-64, 1 kHz caía 5 dB)
    //   FUNKROCK — banda: rítmica abajo, clavinet y rhodes en el medio, solo por encima.
    funkrock:   { guitar_rhythm: [45, 63], keys: [48, 66], pad: [52, 70], guitar_lead: [57, 76], brass: [60, 80] },
    //   POP — `pad` y `strings` son AMBOS el preset pad: separarlos es lo que los hace dos
    //   capas. El piano arma la armonía en el centro y el pluck canta arriba, que es el lead
    //   del pop moderno (por eso se le quitó el fm-piano en su día: estiraba).
    //   EL PAD SUBE SOBRE LA MANO IZQUIERDA (2026-10-19, PLAN-DIEZ F2.10): el piano de `chords` toca a dos manos y su
    //   izquierda baja a 37-42 (la raíz con el bajo); el pad en [40, 55] le ponía cuartas y terceras debajo de Do3 en
    //   el 18-23 % de los compases (lector barro-grave, las dos únicas parejas con barro de 10 géneros de banda). El
    //   pad pasa por encima de Do3 y las strings, a su vez, por encima del pad. Knob: window.POP_PAD_SOBRE_EL_PIANO = false.
    pop:        { pad: [48, 60], strings: [55, 72], chords: [52, 70], guitar_rhythm: [50, 66], lead: [64, 82] },
    //   PALIMPSESTO — su `lead` es null a propósito (la voz la pone el corpus citado); solo
    //   se coloca el colchón para que no suba a la zona de las citas.
    palimpsesto: { pad: [40, 55] },

    // ÉTNICOS (2026-08-31). Aquí el criterio NO es el de una orquesta occidental: en los
    // géneros de maqam las voces son HETERÓFONAS —doblan la melodía con adornos propios en
    // vez de repartirse una armonía— así que el atril solo evita que se pisen literalmente,
    // no las separa en papeles. Y varios bancos imponen su registro: el ney empieza en el 71
    // y el salterio medieval en el 70; ahí no hay elección, se les da su zona real.
    //
    //   ARABIC — el oud grave lleva el taqsim, el acordeón sostiene y el NEY vuela arriba
    //   porque su banco no baja del 71. La cuerda arropa en el medio.
    // 2026-09-16: el lead de arabic era el oud de ArabTurk (38-74) y hoy es el SAZ (43-64,
    // CC0) tras retirar aquel por licencia; el atril baja su techo a 64 para no pedir diez
    // semitonos estirados. Y el "ney" es hoy la PANFLAUTA (54-96, MIT FluidR3): su atril cabe.
    // Suelo del lead 54→52 (2026-09-17, check:registrocontra): 54-64 son diez semitonos, menos de la
    // octava que necesita una frase; el banco del saz baja a 43, así que 52 no estira ninguna muestra.
    arabic:     { pad: [45, 62], strings: [48, 66], lead: [52, 64], ney: [71, 88] },
    //   INDIAN ya tenía lead e instrument; le faltaban el bansuri y la cuerda (sarangi).
    //   CELTIC — el cello hace de BORDÓN abajo (su papel en la sesión), el acordeón acompaña,
    //   y arriba el fiddle y el whistle, que son las dos voces que se turnan la tonada.
    // lead [62,84] → [55,81] (2026-10-11, el usuario: el fiddle celta «parece más una gaita que violines, muy aguda y
    // sin cuerpo»). Medido contra «30 Different Fiddle Styles»: el fiddle real baja a La3 (p10) y el nuestro no pasaba
    // de Mi4 — el suelo en Re4 subía una octava toda nota grave de la tonada y le quitaba las cuerdas de Sol y Re, que
    // es donde un violín tiene el cuerpo. Sol3 es la cuerda al aire más grave; el techo baja un tono para chillar menos.
    // techo 81 → 86 (2026-10-16, el usuario: «¿por qué tocamos más grave?»). Las tonadas en Re y La suben a Si5-Re6;
    // con el techo en La5 esos picos se doblaban una octava ABAJO y la línea quedaba hundida: censo de 30 canciones con
    // mediana Fa#4-Sol4 y techo Do5-Re5, frente a La4-Si4 y Fa#5-Sol#5 de los violinistas de referencia (oido:fiddle).
    // Con 86 la tonada se queda donde está escrita. Knob: window.FIDDLE_A_SU_ALTURA = false (el techo de 81, lo lee
    // aplicarPliegueRegistroLead).
    // EL RASGUEO DE LA SESIÓN, DEBAJO DE LA MELODÍA (2026-11-05, F3): `instrument` (banjo, guitarra, bouzouki: CeltaStrum)
    // no tenía atril, así que el reparto no lo cubría y RegistroNegociado lo movía a posteriori contra lo que el solista
    // tocara —y como el banjo no baja de 50, lo SUBÍA una octava, encima del violín (392 alturas por canción)—. En una
    // sesión el acompañamiento va debajo de la tonada: 50-62, desde el suelo del banjo (su banco empieza en 50; por debajo
    // lo estiraría, check:atril) hasta donde empieza a cantar el violín. El reparto no lo mueve: abajo es terreno del bajo.
    celtic:     { strings: [40, 58], pad: [48, 64], instrument: [50, 62], lead: [55, 86], flute: [66, 86] },
    //   MEDIEVAL — organetto y órgano abajo, la viola en el medio, el laúd cantando, y el
    //   SALTERIO y la flauta en el agudo porque sus bancos empiezan en 70 y 72.
    // EL ATRIL DEL SOLISTA, DONDE ESTÁN SUS INSTRUMENTOS (2026-09-17, check:instrumentos): el lead de
    // medieval pedía 55-72 y su paleta entera vive por encima — gaita 67-96, ocarina 66-92, qanun
    // 70-108, flauta 72-108 —, así que las tres últimas se plegaban fuera del atril y el arreglo
    // perdía el registro que pedía. 62-84 las cubre a todas y deja sitio al arpa (48-100).
    medieval:   { pad: [40, 58], keys: [45, 62], strings: [50, 68], lead: [62, 84], chords: [70, 88], flute: [72, 90] },
    //   GYPSYSWING — la pompe de guitarra y el acordeón abajo sujetando el vaivén, la
    //   trompeta en el medio y el VIOLÍN manouche volando por encima de todos.
    gypsyswing: { pad: [45, 62], guitar_rhythm: [48, 66], strings: [50, 66], brass: [58, 78], lead: [64, 88] },
    //   BALKAN — el acordeón al contratiempo abajo, la trompeta de la fanfarria, el violín
    //   como segunda voz y el CLARINETE virtuoso arriba, que es el solista del horo.
    balkan:     { chords: [48, 64], brass: [55, 74], instrument: [60, 80], lead: [62, 86] },
    //   ASIANDUB (completa su fila existente) — el darkpad de dub al fondo, el órgano en el
    //   medio y el violín indio cantando arriba sobre el bajo.

    // LATINOS Y ACÚSTICOS (2026-08-31). Mismo criterio: cada uno según su idioma.
    //
    //   SALSA — el trombón sujeta abajo, el TRES/guitarra y la cuerda en el medio, el
    //   MONTUNO de piano en su zona media-aguda (que es donde se toca) y la TROMPETA
    //   arriba del todo: es la voz que corta por encima del conjunto.
    salsa:     { brass: [45, 64], guitar_rhythm: [50, 68], strings: [52, 68], keys: [55, 74], guitar_lead: [62, 84] },
    //   LATIN — igual, pero con el saxo ocupando algo más de medio que el trombón salsero.
    latin:     { guitar_rhythm: [48, 66], brass: [50, 70], strings: [52, 68], keys: [55, 74], guitar_lead: [62, 84] },
    //   BOSSANOVA ya tenía casi toda su fila; le faltaban el saxo —que en la bossa CANTA,
    //   no acompaña— y la cuerda de arrope.
    //   AFROBEATS — `pad` y `chords` son AMBOS marimba: separarlos de altura es lo que los
    //   convierte en dos capas (grave sosteniendo, media respondiendo) en vez de una doblada.
    afrobeats: { pad: [45, 60], chords: [55, 70], arp: [60, 76], melody: [64, 82] },
    //   ACUSTICO — la flamenca rasguea abajo, la cuerda arropa, la guitarra española CANTA
    //   en el medio (es el lead del cantautor) y la travesera vuela por encima.
    acustico:  { guitar_rhythm: [45, 64], strings: [48, 64], lead: [55, 74], instrument: [64, 84] },
    //   WORLD — el harmonium hace de drone abajo, el acordeón en el medio, y la kalimba
    //   canta en su zona (su banco es estrecho, 53-75: la ventana se ajusta a él).
    world:     { pad: [40, 58], chords: [50, 66], lead: [57, 74], brass: [60, 82] },

    // RAÍCES NEGRAS (2026-08-31): blues, soul, funk, jazz, reggae y ska, ninguno con fila.
    // Son seis bandas con vientos, teclas y dos guitarras cada una —hasta SEIS voces
    // melódicas— y todas repartiéndose el mismo espacio a ciegas. Cada una se sienta según
    // su idioma, no con una plantilla común, y toda franja cabe en su banco:
    //
    //   BLUES — el Hammond sostiene abajo, la rítmica sobre él, el piano en el medio y
    //   arriba los dos solistas que se turnan la respuesta: guitarra y saxo.
    blues:  { pad: [40, 55], guitar_rhythm: [45, 62], keys: [52, 70], guitar_lead: [55, 76], brass: [58, 79] },
    //   SOUL — el trombón grave sujeta, la cuerda arropa en el medio y el SAXO canta arriba:
    //   es la voz solista del género y necesita aire por encima del rhodes.
    soul:   { brass: [45, 65], guitar_rhythm: [48, 64], strings: [50, 67], keys: [55, 72], guitar_lead: [60, 82] },
    //   FUNK — la rítmica va ARRIBA a propósito (el rasgueo picado del disco-funk vive en
    //   la zona aguda, no en el grave), el clavinet y el órgano abajo, y los stabs de metal
    //   rematando por encima de todo.
    //   DISCO — los violines de Philadelphia ARRIBA (la escala que sube es su firma), los metales y la guitarra
    //   rítmica en el medio, el colchón abajo y la voz entre medias. Y el BAJO DE OCTAVAS entero: la raíz en la cuerda
    //   grave (Mi1) y su octava hasta Re#3. Sin esta fila caía en la ventana genérica (~La1-Do3), que plegaba golpe a
    //   golpe la raíz o la octava y el «raíz↔octava» sonaba en una sola nota (medido 2026-10-29: 4 % de saltos).
    //   (lead hasta Mi5: la guitarra de funk-chic no tiene más; el colchón desde Re3, que en las caras de banda son
    //   cuerdas —las de verdad no bajan del Sol3— o las trompas de philadelphia.)
    disco:  { bass: [28, 51], pad: [50, 66], chords: [55, 72], lead: [58, 76], strings: [64, 86] },
    funk:   { pad: [40, 55], keys: [48, 64], guitar_rhythm: [50, 66], guitar_lead: [55, 74], lead: [58, 76], brass: [60, 80] },
    //   JAZZ — el comping de guitarra abajo, el piano ocupando el centro (es el que arma la
    //   armonía) y los dos vientos arriba turnándose el solo.
    jazz:   { guitar_rhythm: [45, 64], keys: [50, 72], guitar_lead: [55, 79], brass: [58, 80] },
    //   REGGAE — el bubble del órgano abajo y el SKANK de guitarra en la zona aguda, que es
    //   donde vive: un skank grave no es un skank. El trombón responde en el medio.
    reggae: { organ: [45, 62], chords: [50, 66], guitar_rhythm: [52, 68], guitar_lead: [57, 76], brass: [57, 79], keys: [60, 80] },   // chords = colchón Hammond bajo las teclas; guitar_lead = licks encima del skank, dentro del banco de guitarra limpia 40-76 (2026-09-07)   // brass = sección de trompetas (HornsDeReggae, 2026-09-06); antes 48-66 para trombón
    //   SKA — igual que su primo pero más arriba y más picado: el skank sube y el metal
    //   remata en el agudo (los horns del ska jamaicano son voces de jazz, brillantes).
    ska:    { organ: [45, 62], brass: [48, 68], guitar_rhythm: [55, 70], keys: [60, 82] },

    // LAS BANDAS DE ROCK: EL SOLO TOCABA DONDE QUERÍA (2026-08-31). Las cinco tenían el
    // `guitar_lead` sin ventana de registro —y punk, grunge y hardrock, también la rítmica—.
    // (rock SÍ tenía fila: un barrido con el regex mal escapado la dio por ausente y estuvo a
    // punto de crear una CLAVE DUPLICADA; lo cazó ESLint en el pre-commit. Se conservan sus
    // valores y solo se le añaden las dos guitarras.) Con ambas compartiendo el mismo
    // banco (guitar-electric 40-76) y sin repartir la altura, el solo se metía en la zona
    // del riff: dos guitarras eléctricas en el mismo registro no son dos voces, son barro.
    //   Se reparten como una banda de verdad: la RÍTMICA abajo, donde viven los power chords
    // y las cuerdas graves, y el SOLO por encima, en la zona aguda del banco. metal ya tenía
    // su rítmica en [40,57] (la más grave de las cinco, puesta hoy al bajar su registro) y
    // solo le faltaba el solo. Todas dentro de guitar-electric 40-76.

    // AMBIENT: TRES COLCHONES EN EL MISMO SITIO (2026-08-31). Sus pistas `pad`, `keys` y
    // `strings` resuelven las TRES al mismo preset `pad`, y sin ventana de registro eso no
    // es densidad: es la misma capa sonando tres veces. Repartidas en alturas distintas se
    // convierten en lo que un ambient necesita —un colchón ANCHO con profundidad, grave,
    // medio y medio-alto— sin tocarles el timbre, que ya está decidido ("no rhodes: era un
    // piano eléctrico percusivo que hacía que ambient no sonara a ambient").
    //   El `arp` es fm-piano y su banco acaba en 72: se queda dentro.
    // PAD UNA OCTAVA ARRIBA (2026-09-10, oído del usuario: "el de arriba suena mejor"). En
    // [36, 50] (Do2-Re3) el pad era la ÚNICA pista áspera del ambient: acordes tan graves que
    // terceras y cuartas baten a 17-40 Hz, lo que se oye como ronquido/"industrial", y sonaba
    // tan fuerte como la mezcla entera. Medido con scripts/oido (3 semillas): aspereza 0,48 →
    // 0,42, más amplitud, menos barro grave. Se eligió de oído frente al término medio [43, 57],
    // que no cambiaba nada. Ver docs/OIDO-ARTIFICIAL.md.
    // STRINGS FUERA DE LA VENTANA DEL PAD (2026-09-10, guardián de registros idénticos): al subir el
    // pad quedó exactamente en [48, 62], la misma ventana que strings — dos colchones en las mismas
    // notas, justo lo que la tabla separa atril a atril. Strings sube a [52, 66], entre el pad y las
    // keys [55, 69]; el pad aprobado de oído no se toca. PENDIENTE OÍR.
    // bass (2026-10-20): el dron de ambient (BajoDeClip.generarDronDeAmbient) en el grave del sub, Sol1-Sol2.
    ambient: { bass: [31, 43], pad: [48, 62], strings: [52, 66], keys: [55, 69], arp: [60, 72] },

    // NATIVEAMERICAN (2026-08-31): la flauta vuelve a ser de pan (ver la nota en el mapa) y
    // necesita ventana, porque su banco llega al 96 y ahí arriba pierde justo lo que se busca:
    // el registro cálido y medio-grave de la courting flute. Se le da [57, 78], dentro de su
    // banco (54-96) y en la zona templada.
    //   Los dos bordones —`pad` y `strings`, ambos preset `pad`— se separan un poco entre sí
    // para que no sean la misma nota exacta dos veces. Que haya DOS es deliberado y está
    // documentado en el mapa: el idioma es una flauta sobre tambor de marco y bordón.
    nativeamerican: { pad: [40, 54], strings: [45, 59], lead: [57, 78] },

    // NEWAGE Y MIXED: BANCOS ENORMES Y NINGUNA VOZ ACOTADA (2026-08-31). Los otros dos
    // géneros sin una sola decisión documentada en su mapa. Ninguno tenía fila, y sus
    // instrumentos son de rango descomunal: el arpa de newage cubre 28-102 (setenta y cuatro
    // semitonos) y el rhodes 29-96. Sin ventana, cuatro voces con esos bancos se cruzan por
    // todas partes — y en música que vive de la calma y la claridad, eso es barro.
    //   newage se ordena como su idioma pide: colchón abajo, cuerda y rhodes en el medio y
    // EL ARPA ARRIBA, cristalina, que es la voz que canta.
    // `instrument` (la segunda voz de newage, PeriodoDelSolista/OrchestralMelody) sin atril: RegistroNegociado la movía
    // contra el solista (51-58 por canción). Debajo del lead, junto a las cuerdas (2026-11-05, F3).
    newage: { pad: [40, 54], strings: [48, 64], instrument: [52, 67], chords: [55, 70], keys: [50, 72], lead: [64, 84] },   // keys: piano a dos manos (2026-09-03)
    // mixed tiene además `lead` y `chords` con EL MISMO banco (rhodes los dos): no se les
    // cambia el timbre —es el género genérico y su sonido es el fallback de medio catálogo—
    // pero separarlos de registro basta para que dejen de confundirse: el rhodes que
    // acompaña abajo y el que canta arriba ya se distinguen aunque sean el mismo banco.
    mixed: { pad: [40, 55], strings: [48, 63], chords: [52, 67], lead: [64, 82] },

    // BALKANBEATS: SEIS VOCES Y NINGUNA CON SITIO (2026-08-31). Elegido por ser el género
    // con más pistas melódicas sin una sola decisión documentada en su mapa (nueve pistas,
    // cero comentarios), y sin fila de atril. Su blueprint mete SEIS voces —violín, travesera,
    // trompeta, trompas, acordeón y cuerda— y tres de ellas viven en la misma zona media-aguda:
    // es el caso de goa (cinco voces peleando) pero con una más.
    //   Se sientan como la banda que son: las trompas hacen el colchón grave —que en una
    // fanfarria balcánica es su papel real, junto a la tuba—, el acordeón en el medio con su
    // contratiempo, la trompeta por encima, y arriba las dos voces solistas que se turnan el
    // canto (travesera y violín). Cada franja comprobada contra su banco:
    //     french-horn 34-77 · strings 36-86 · accordion 45-76 · trumpet 52-86 ·
    //     transverse-flute 59-97 · violin 55-96
    balkanbeats: { pad: [45, 60], strings: [50, 65], chords: [52, 67], brass: [58, 74], flute: [66, 81], lead: [69, 88] },

    // LOS BREAKS QUE NO TENÍAN ATRIL (2026-08-31, oído: "en dubstep hay algo como el pad
    // que aplana todo, no lo localizo dentro de arrangement"). Su hermano drumandbass sí
    // tenía fila —con `instrument` acotado a [45,67], "la segunda voz, por debajo del
    // lead"— y dubstep, breakbeat y jungle no. Sin ventana, el `instrument` de dubstep
    // tocaba en 38-43 (D2-G2) en el quienSono del usuario: POR DEBAJO del suelo del
    // hermano, o sea dentro del territorio del sub y del reese, sonando sin parar. Eso es
    // lo que aplana, y no se localiza en el arreglo porque `instrument` no figura en el
    // blueprint del género (está exento de la poda a propósito: es un dispositivo del
    // núcleo, como theremin/sawblade).
    //   No se toca el reese ni el bajo: son la firma del género y suenan donde deben
    // (60-70 el reese en la misma traza). Solo se le da sitio propio a la segunda voz.
    // EL LEAD BAJA DE [69,88] A [60,79] (2026-09-14, informe del panel del usuario: el lead de
    // dubstep con mediana MIDI 77, máx 86 y el 98 % de las notas por encima de 72). Esa ventana
    // era la MÁS AGUDA de toda la tabla —más que trance/edm [69,86] y que sus propios hermanos
    // breakbeat y jungle [64,84]— así que el lead cabía dentro y ningún guardián avisaba. Pero lo
    // que toca ahí arriba son las frases `dubstep-dark-lead` y `dubstep-half-time-hook`: un "lead
    // oscuro" a medio tiempo en Fa5-Mi6 no es oscuro ni pesa, es un pitido por encima de todo.
    // [60,79] lo deja algo por debajo de breakbeat (el dubstep es más oscuro y más lento), encima
    // del instrument [45,67] y lejos del reese, que sigue sin declararse porque su registro ES el
    // idioma del género.
    dubstep:   { instrument: [45, 67], pad: [48, 62], lead: [60, 79] },
    breakbeat: { instrument: [45, 67], pad: [48, 62], lead: [64, 84] },
    jungle:    { instrument: [45, 67], pad: [48, 62], lead: [64, 84], chords: [50, 66], strings: [55, 70], synth_stab: [52, 68] },   // el órgano ragga y la cuerda, en el medio · stabs (2026-10-08, jungle-por-cara): el hueco del skank —que calla en darkside y techstep—, un pelo más arriba
    bossanova: {
      guitar_rhythm: [45, 64],   // violão: el patrón, abajo
      chords: [45, 64],
      // EL PIANO, POR ENCIMA DEL VIOLÃO (2026-12-19). Con [48, 67] compartía casi toda la franja del violão (45-64) y la
      // ventana devolvía abajo las voces que comping-de-clip sube sobre el do central (medido: 9-30 % de notas ≥ 60).
      // Desde que el violão lleva la batida, el piano comenta: su sitio es el medio-alto. El suelo se queda en 55 y no
      // en 60 por las canciones sin violão, donde el piano lleva la batida y necesita su bajo.
      keys: [55, 76],
      guitar_lead: [55, 74],     // el saxo canta (su banco llega a 74)
      instrument: [67, 84],      // la flauta contesta por encima
      // El `brass` de bossanova es TAMBIÉN sax, igual que el guitar_lead: si compartieran
      // franja serían el mismo instrumento doblado. El solista canta arriba (55-74) y la
      // sección responde por debajo. La cuerda, de arrope.
      brass: [50, 66],          // 50 es el suelo real del banco de sax (lo cazó check:atril con 45)
      strings: [48, 64],
    },
  };
  // B de la tarjeta del pad de pop (ver la fila de pop): las ventanas de antes del 2026-10-19. Se lee EN VIVO (getter):
  // el arnés pone los knobs después de cargar la página, y una decisión tomada al cargar no los veía.
  const POP_CON_EL_PAD_NUEVO = REGISTRO_POR_GENERO_Y_ATRIL.pop;
  const POP_CON_EL_PAD_DE_ANTES = Object.assign({}, POP_CON_EL_PAD_NUEVO, { pad: [40, 55], strings: [48, 62] });
  // EL COLCHÓN DE DEEP HOUSE, UNA QUINTA ARRIBA (2026-10-23, ficha por octavas contra 3 deep house de referencia de Chicago,
  // Nueva Jersey y Detroit). La octava de 125 Hz sobraba 2 dB y todo lo de 250 Hz a 8 kHz quedaba 5-8 dB bajo
  // las referencias: «oscuro», tapado. El arnés: el pad tocaba el 91 % de sus notas en Sol2-Si3 (100-250 Hz) y los
  // acordes el 52-62 %, sostenidos encima del bajo. La «profundidad» del 08-25 era la caja. El grave, para el bajo y el
  // bombo; el colchón, por encima. Knob: DEEPHOUSE_COLCHON_ARRIBA = false (las ventanas de antes).
  const DEEPHOUSE_DE_ANTES = REGISTRO_POR_GENERO_Y_ATRIL.deephouse;
  const DEEPHOUSE_CON_EL_COLCHON_ARRIBA = Object.assign({}, DEEPHOUSE_DE_ANTES, { pad: [50, 64], chords: [57, 72] });
  if (window.HOUSE_COLCHON_ARRIBA === false) Object.assign(REGISTRO_POR_GENERO_Y_ATRIL.house, { pad: [45, 58], chords: [55, 69] });   // A/B (ver house arriba)
  Object.defineProperty(REGISTRO_POR_GENERO_Y_ATRIL, 'deephouse', {
    enumerable: true,
    get: () => (window.DEEPHOUSE_COLCHON_ARRIBA === false ? DEEPHOUSE_DE_ANTES : DEEPHOUSE_CON_EL_COLCHON_ARRIBA),
  });
  Object.defineProperty(REGISTRO_POR_GENERO_Y_ATRIL, 'pop', {
    enumerable: true,
    get: () => (window.POP_PAD_SOBRE_EL_PIANO === false ? POP_CON_EL_PAD_DE_ANTES : POP_CON_EL_PAD_NUEVO),
  });

    // Acorde POR-COMPÁS del clip: la misma lógica que chordRootForClip pero evaluada en
    // cada compás (clip.startBar + bar). Sin esto, el lead y el bajo se quedaban en el
    // acorde del PRIMER compás durante todo un clip multi-compás mientras la rítmica sí
    // cambiaba → choque armónico ("bajo/melodía no encajan"). El composer y el bajo lo
    // consumen por índice y caen a chordRootForClip si un compás no resuelve. En clips de
    // 1 acorde o géneros no-banda todos los elementos son iguales a chordRootForClip.
    // PROGRESIÓN MODAL para géneros folk NO-banda (celta/balcánico): sin el sistema de
    // CHORD_PROGRESSIONS de banda, su armonía se quedaba en UN solo acorde (la tónica) toda la
    // canción → "no evoluciona, mismo ritmo". Les damos una DOBLE TÓNICA modal (i-i-bVII-bVII por
    // fase de 4 compases; bVII=-2 = tono debajo, diatónico en dórico/mixolidio/eólico) que MUEVE la
    // armonía sin sacar la melodía del modo. La siguen bajo y comping (usan chordRootPerBar). Los
    // electrónicos/árabe/étnicos se dejan estáticos (su vamp de un acorde / maqam es de diseño).
    // Flag window.MODAL_PROGRESSION = false. Patrón por género en NON_BAND_MODAL_PROG.
    // CELTA: doble tónica i-i-bVII-bVII (offset -2); su melodía es la PLANTILLA DE TONADA (fija a la
    // tónica) → el bajo/comping se mueven y la melodía se queda en el modo = doble tónica real.
    // BALCÁNICO/GYPSY: su melodía se GENERA por acorde (generateMelodyForClip lee chordRootPerBar)
    // → moverla regenera sobre el nuevo acorde = progresión REAL. Uso i-V (offset +7, cadencia
    // csardas/gitana) en vez del bVII (que a tono entero sonaría a modulación). Reversible: si al
    // oírlo suena a "cambio de tono raro", quitar del mapa (o MODAL_PROGRESSION=false).
    const NON_BAND_MODAL_PROG = {
      // CELTA EN PERÍODO DE OCHO (2026-10-01): la doble tónica de cuatro acababa SIEMPRE en el bVII
      // (lector `cadencia`: 1 de 12 frases cierra en I). La tonada real hace la segunda vuelta con
      // regreso: i-i-bVII-bVII · i-i-bVII-i.
      celtic: [0, 0, -2, -2, 0, 0, -2, 0], celta: [0, 0, -2, -2, 0, 0, -2, 0],
      balkan: [0, 0, 7, 0], balkanbeats: [0, 0, 7, 0], gypsyswing: [0, 5, 7, 0],
      // FLAMENCO (2026-07-13): sin esto el acorde quedaba CONGELADO ("inmutable") — flamenco no es
      // género de banda y la cadencia andaluza del perfil la consume un motor DOM legado que NO
      // alimenta chordRootPerBar. Andaluza i-bVII-bVI-V (Am-G-F-E) por defecto; el override por palo
      // de abajo pone la MAYOR I-V-vi-IV en alegrías/rumba.
      // 2026-07-30 — LA CADENCIA IBA UNA CUARTA POR DEBAJO DE LA FALSETA. Oído: "cuando
      // cambian de compás a veces disuena o parece como que desafina". Medido en el snapshot
      // headless: la falseta toca el 100% de sus notas en SOL frigio (sol la♭ si♭ do re mi♭ fa)
      // y el rasgueo solo el 87% — porque estos offsets construyen la andaluza tomando como
      // referencia la tónica MENOR (Am-G-F-E), y aquí la referencia que llega es la tónica
      // FRIGIA. Desde sol daban Sol-Fa-Mi♭-Re, que es la andaluza de RE frigio: un modo
      // distinto (re mi♭ fa sol LA si♭ do), y ese LA natural choca de medio tono con el
      // LA♭ de la falseta. Además la cadencia nunca resolvía: bajaba y volvía a empezar.
      // Expresados desde la tónica frigia, los mismos cuatro acordes son [+5,+3,+1,0] —
      // Cm-B♭-A♭-Sol, la andaluza de verdad, que CAE en la tónica y tiene las cuatro quintas
      // justas. El acorde de reposo mayor (el "por arriba") pasa a caer donde debe: el último.
      flamenco: [5, 3, 1, 0],
      // ORQUESTAL/CLÁSICO/CINE (r269): mismo mal que tenía flamenco — sin entrada aquí su
      // acorde quedaba CONGELADO, y eso arrastraba TODO lo demás: el detector marcaba a
      // orchestral con armonía inerte (una sola raíz en 12 compases, también en keys), bajo
      // fuera de tono, bucle machacado y arco muerto A LA VEZ. Una orquesta que no modula no
      // es una orquesta. Cadencia auténtica I-IV-V-I para el repertorio tonal; el cine va en
      // menor con el giro épico i-bVI-bVII-i, que es justo lo que declara su perfil de armonía.
      classical: [0, 5, 7, 0], orchestral: [0, 5, 7, 0],
      cinematic: [0, 8, 10, 0],
    };

    // LA PARTE B (2026-10-01, análisis sobre la grabación del arnés). Las progresiones de arriba
    // son UN bucle de cuatro compases que sonaba idéntico en toda la canción: el 83 % de los
    // compases en balkan, balkanbeats, celtic, flamenco y gypsyswing, igual en el verso que en el
    // pico. El folk también tiene forma: la tonada celta y la danza balcánica son AABB, el
    // manouche es un tema de dieciséis, y en el flamenco la copla hace el CAMBIO al relativo mayor
    // antes de volver a caer por la andaluza. Esta es la segunda progresión, la que suena en el
    // pico y en el break; el resto de la canción (y el final, que recapitula) sigue con la A.
    // Todas son períodos de ocho que cierran en la tónica, con raíces diatónicas en sus modos:
    //   celta      IV-I-bVII-I · IV-I-bVII-I        (la vuelta alta de la tonada)
    //   balcánica  iv-iv-i-i · iv-iv-V-i            (la subida a la subdominante)
    //   manouche   iv-iv-i-i · V-V-i-i              (la segunda mitad del estándar manouche en menor)
    //   flamenco   bIII-bVI-bIII-bVI · iv-bIII-bII-I (el cambio: Sol-Do, y la andaluza de vuelta)
    //   alegrías   IV-IV-I-I · V-V-I-I              (mayor; offsets hacia abajo como su parte A)
    // Knob MODAL_PARTE_B (en window; a false vuelve al bucle único).
    const NON_BAND_MODAL_PROG_PARTE_B = {
      celtic: [5, 0, -2, 0, 5, 0, -2, 0], celta: [5, 0, -2, 0, 5, 0, -2, 0],
      balkan: [5, 5, 0, 0, 5, 5, 7, 0], balkanbeats: [5, 5, 0, 0, 5, 5, 7, 0],
      gypsyswing: [5, 5, 0, 0, 7, 7, 0, 0],
      flamenco: [3, 8, 3, 8, 5, 3, 1, 0],
      'flamenco:alegrias': [-7, -7, 0, 0, -5, -5, 0, 0],
    };
    // ALEGRÍAS Y CANTIÑAS (2026-10-01): heredaban I-V-vi-IV, que es la progresión del pop y acaba
    // cada frase en el IV (lector `cadencia`: 1 de 12 cierra). El compás de alegrías es tónica y
    // dominante: I-I-V-V · V-V-I-I. La rumba y el tanguillo conservan la suya.
    const FLAMENCO_ALEGRIAS_PARTE_A = [0, 0, -5, -5, -5, -5, 0, 0];
    // EL TANGUILLO TAMBIÉN ES TÓNICA Y DOMINANTE (2026-10-17, lector `cadencia`: tanguillo 1 de 12 frases cierra en I y 11
    // sin rumbo, la única canción de flamenco acusada). Se quedó con el I-V-vi-IV del pop, que acaba cada frase en el IV.
    // El tanguillo de Cádiz es mayor y festivo sobre tónica y dominante con el vaivén corto del compás binario:
    // I-V-V-I · I-V-V-I, que cierra en la tónica cada cuatro. La rumba conserva el suyo (allí el ciclo pop es idioma).
    // Knob: window.TANGUILLO_TONICA_DOMINANTE = false (el I-V-vi-IV de antes).
    const FLAMENCO_TANGUILLO = [0, -5, -5, 0, 0, -5, -5, 0];

  window.RegistroYAtrilData = {
    VOZ_DE_MOTIVO_POR_GENERO,
    REGISTRO_POR_GENERO_Y_ATRIL,
    NON_BAND_MODAL_PROG,
    NON_BAND_MODAL_PROG_PARTE_B,
    FLAMENCO_ALEGRIAS_PARTE_A,
    FLAMENCO_TANGUILLO,
  };
})();
