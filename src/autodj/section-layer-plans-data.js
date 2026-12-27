/**
 * LA MATRIZ DE CAPAS POR GÉNERO Y SECCIÓN — PRIMERA MITAD — mudada aquí el 2026-09-19
 * ============================================================================
 * Géneros de MUNDO/RAÍZ y de CLUB ELECTRÓNICO (indian … acid). Las 948 líneas de datos
 * puros (sección → { off: [...], spotlight, fiel }) vivían dentro de section-layer-plan.js, donde
 * empujaban el archivo 207 líneas por encima de su tope; la lógica (traducción de sección,
 * veto, presupuesto de cuerpo) se queda allí y lee la tabla por `window.GENRE_SECTION_LAYER_PLANS`.
 *
 * POR QUÉ DOS ARCHIVOS: un archivo NUEVO no puede nacer con más de 800 líneas
 * (scripts/audit/check-tamano-archivos.js). La frontera es la que ya había escrito el autor
 * —el rótulo «LOS GÉNEROS DE BANDA» abre la segunda mitad, section-layer-plans-data-2.js— y el
 * corte es CONTIGUO, así que el orden de claves es el del original.
 *
 * Se carga ANTES que section-layer-plan.js (ver scripts/script-manifest.json).
 */
(function() {
  'use strict';

  // Matriz por género: sección → { off: [capas en silencio], spotlight: protagonista }.
  // Las capas usan el nombre de track en minúsculas (chords/pad/lead/synth_stab/arp).
  // bass y percusión NUNCA pasan por este plan (el gate solo ve capas melódicas).
  // ── EL CLÍMAX TIENE QUE SUMAR (2026-08-31) ────────────────────────────────────────
  // Oído: "a las canciones les falta un poco más de intención de ir todos a lo mismo,
  // reventar cuando corresponde". Se midió la tabla entera comparando cuántas capas apaga
  // cada género en `peak` frente a las que apaga en `groove`, y DOCE tenían el clímax más
  // flaco que el cuerpo de la canción — es decir, al llegar el momento de reventar sonaba
  // MENOS gente que antes. Lo contrario de un clímax.
  //   Los peores, y arreglados aquí: fusion apagaba CUATRO capas en el pico (keys, chords,
  // guitar_rhythm y pad) contra una sola en el groove —de ahí el "a fusión le falta frenesí"
  // del usuario—, edm apagaba tres y house/hiphop dos.
  //   Los que apagan SOLO el pad se dejan como están a propósito: en la electrónica quitar
  // el colchón en el drop es producción normal, deja sitio al bajo y al lead. La regla no es
  // "en el pico no se apaga nada", es "en el pico no puede sonar menos gente que en el
  // verso". rock y classical ya lo hacían bien (off: []).
  // ── QUÉ SIGNIFICA `fiel: true` Y POR QUÉ LO LLEVAN ESTOS ────────────────────────────────
  // (2026-09-15, el usuario: "el break parece siempre igual en todos los géneros
  // electrónicos"). Lo era, y la causa no era la tabla sino que NO SE CUMPLÍA: el rescate del
  // director (DIRECTOR_MANDA_SOBRE_VETOS) anula los vetos de cualquier género que no declare
  // `fiel`. Medido capa por capa en el break: drumandbass callaba CERO de las dos que pide,
  // breakbeat una de dos, techno dos de tres. Con `fiel` el plan manda de verdad — ni el
  // director ni el presupuesto de cuerpo lo rescatan.
  // Se ha puesto en los géneros cuyo GROOVE apaga 0-1 capas, que por construcción no pueden
  // quedarse vacíos en la sección larga. Los que apagan 2 (house, deephouse, techhouse,
  // trance, psytrance, goa, edm) siguen SIN fiel a propósito: ahí el veto de sección entera
  // ya aplanó house una vez, y eso pide oído antes que teoría.
  const GENRE_SECTION_LAYER_PLANS = {
    // ══ EL PAD NUNCA CALLABA (2026-08-30, el usuario: "el pad sonando todo el rato en
    // todas las canciones y siempre igual aplana todo en edm pero en synthwave también") ══
    // Medido sobre esta misma tabla: el pad callaba 0 veces en 27 de los 31 géneros con
    // plan. Era la ÚNICA capa que no descansaba nunca — lead, stab, arp, brass y strings
    // tienen todos secciones en las que se apartan. Y un colchón continuo es exactamente
    // lo que aplana un arreglo: si algo suena siempre, deja de oírse y se convierte en el
    // fondo gris sobre el que ya no destaca nada.
    // Ahora calla en dos secciones de las seis en la familia de club: el GROOVE (la
    // sección más larga, donde su presencia constante es la que más pesa) y el PEAK (donde
    // compite con el bajo y el muro de sierras justo cuando hacen falta transitorios). Se
    // queda donde ES la identidad: intro, break y outro, y en cualquier sección donde sea
    // el protagonista. En dark y synthwave, donde el pad es el género, calla en build y
    // peak en vez de en el groove.
    // ══ EL ACOMPAÑAMIENTO TAMPOCO DESCANSA (2026-08-30, segunda vuelta) ═══════════════
    // Resuelto el pad, se midió la tabla entera capa por capa: las voces de PROTAGONISMO
    // (lead 2,6 · stab 3,3 · melody 3,7 secciones en silencio de 6) descansan la mitad del
    // tiempo, y las de ACOMPAÑAMIENTO no descansan nunca — `chords` no callaba en 12 de los
    // 14 géneros que la tienen. El pad era el síntoma; esto es la enfermedad.
    // Aquí se le da UNA sección de respiro a cada una, siempre donde NO es la protagonista
    // (a diferencia del pad, que se calla dos veces): en house y deephouse los acordes SON
    // el género y quitarlos dos veces sería quitarles el género. La guitarra rítmica ya
    // callaba en el break en rock, pop, funk y reggae; solo faltaban soul y ska.
    // ══ LA FAMILIA ACÚSTICA Y DE MUNDO (2026-09-17) ════════════════════════════════════
    // Diecinueve géneros se caían por DOS huecos a la vez: no están en esta tabla y tampoco
    // son BAND_GENRES (que tienen su dramaturgia en section-orchestration). O sea que nadie
    // decidía qué capas descansan en cada sección, y sonaban las mismas de principio a fin.
    // El panel del usuario lo puntuaba con un cero redondo en celta: "2 fases vistas, 0.0
    // capas de diferencia entre la fase más llena y la más vacía".
    //
    // MEDIDO con `npm run eval:dramaturgia` (correlación entre fase macro y densidad):
    //   house, que SÍ tiene plan ...... +0,41
    //   celtic −0,06 · newage −0,11 · arabic −0,14 · world −0,20 · flamenco −0,29
    // Negativo significa que cuando la canción sube de fase suena MENOS gente: lo contrario
    // de un clímax. medieval (+0,41) y orchestral (+0,46) se quedan fuera a propósito: ya
    // respiran sin plan, y meterles uno sería arreglar lo que no está roto.
    //
    // Cada uno lleva SU lógica, no una plantilla: en la música de sesión la textura la
    // marcan la entrada del segundo melodista y el drone, no un breakdown de club.
    // ───────────────────────────────────────────────────────────────────────────────────

    // ══ SEGUNDA TANDA (2026-09-17): los doce que quedaban ══════════════════════════════
    // MEDIDOS a 128 compases —no a 64, que es la ventana que me hizo dar un diagnóstico
    // falso en flamenco esta misma mañana—. Correlación fase↔densidad de partida:
    //   indian −0,38 · acustico −0,27 · balkanbeats −0,15 · nativeamerican −0,08 ·
    //   asiandub +0,01 · gypsyswing +0,04 · mixed +0,05
    // NO SE TOCAN, y conviene decir por qué:
    //   · cinematic (+0,70): el mejor del catálogo entero, mejor que house. Ya respira.
    //   · balkan (+0,24): sano. Meterle plan sería arreglar lo que funciona.
    //   · palimpsesto (+0,12): DOS capas (pad y bajo). Como en flamenco, quitar una no es
    //     respirar, es apagar la música.
    //   · hardstyle: el motor no lo reconoce como género ("género desconocido") — es otro
    //     problema, y meterle una entrada aquí no lo arreglaría.
    // ───────────────────────────────────────────────────────────────────────────────────

    // INDIAN, el peor de todos (−0,38): cuando la canción sube, suena MENOS gente. Y es el
    // que más lo pide, porque una raga TIENE forma escrita: alap sin pulso (el sitar solo
    // sobre el bordón), jor cuando entra el ritmo, y gat donde ya está todo. El harmonium
    // es el bordón y no se va nunca; la flauta y la cuerda son el añadido de la segunda
    // mitad. Aquí la dramaturgia no es un invento de club: es la forma del género.
    indian: {
      // Alap: sitar y bordón, nada más. Es como empieza una raga de verdad.
      // PISTAS QUE EXISTEN (2026-09-17, lector de dramaturgia): el plan callaba `chords` y `pad`,
      // que indian no tiene, y dejaba sonar siempre `instrument` —el doblaje del sitar—, así que
      // alap, gat y respiro sonaban con las mismas voces. El doblaje es lo que se retira.
      intro: { off: ["flute", "strings", "instrument"], spotlight: "lead" },
      groove: { off: ["flute", "strings"], spotlight: "lead" },
      build: { off: ["strings"], spotlight: "flute" },
      break: { off: ["flute", "instrument"], spotlight: "lead" },
      // Gat: todos dentro.
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["flute", "instrument"], spotlight: "lead" },
      fiel: true,
    },
    // ASIANDUB (2026-10-26, censo SIN-RESPIRO en 4 de 7 caras: valle 64 %, contraste 0,23; el usuario: «arregla lo
    // del sin respiro»). No tenía plan: sonaban las seis melódicas en las doce frases de la canción, puente incluido.
    // Un dub vive de QUITAR: el puente (bridge → build) se queda en bajo, batería y el colchón con su eco —el
    // «version» que deja el hueco—, la intro la abre la flauta sola (desde f61fc501 entra en el compás 0) y la
    // salida se va por donde entró. La cuerda (2.ª voz) solo en el pico. `fiel`: el director no rescata capas.
    asiandub: {
      // La intro no calla el lead: la flauta de `instrument` es su 2.ª voz y sin él no tiene qué doblar (medido:
      // 16 compases desnudos en las 7 caras al callarlo). Quién abre lo decide el director (f61fc501).
      intro: { off: ["chords", "strings"], spotlight: "instrument" },
      groove: { off: ["strings"], spotlight: "lead" },
      // El build NO es el hueco: en arabic-journey hay dos builds de verdad (16 + 8 compases) y callarlos dejaba 36
      // compases desnudos (medido). El hueco es el break, que ahora la forma trae siempre; ahí quedan bajo, batería,
      // el colchón y la flauta con su eco —la melódica que en un dub habla sobre el «version»—.
      build: { off: ["strings"], spotlight: "lead" },
      break: { off: ["lead", "chords", "strings"], spotlight: "instrument" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["chords", "strings"], spotlight: "instrument" },
      fiel: true,
    },
    // ACÚSTICO (−0,27): guitarra solista, guitarra rítmica, travesera y cuerda. Es música de
    // salón: empieza alguien tocando y se van sumando. La travesera es la voz invitada — su
    // entrada es el evento— y la cuerda el colchón que aparece cuando la cosa crece.
    acustico: {
      // PROBÉ UNA VERSIÓN MÁS SUAVE Y ERA PEOR: dejando dentro la cuerda, la correlación se
      // quedaba en −0,01 (contra +0,13 de esta) y el protagonista bajaba a 0,76. Medido,
      // revertido. La voz invitada es el viento y la cuerda es el crecimiento: los dos fuera
      // hasta que la canción sube.
      intro: { off: ["instrument", "strings", "chords"], spotlight: "lead" },
      groove: { off: ["instrument", "strings"], spotlight: "lead" },
      build: { off: [], spotlight: "instrument" },
      // Respiro: las dos guitarras solas, sin viento ni cuerda.
      break: { off: ["instrument", "strings"], spotlight: "guitar_rhythm" },
      peak: { off: [], spotlight: "instrument" },
      outro: { off: ["instrument", "strings"], spotlight: "lead" },
      fiel: true,
    },
    // BALKANBEATS (−0,15): fanfarria con base. El violín lleva la melodía y la TROMPETA es
    // la que revienta — en una fanfarria balcánica el metal no está desde el principio,
    // entra y te tira la casa encima. La trompa (pad) sostiene por debajo.
    balkanbeats: {
      // La versión suave (dejando cuerda y acordes en la intro) da lo mismo en correlación
      // y peor en todo lo demás: probada y revertida.
      intro: { off: ["brass", "strings", "chords"], spotlight: "lead" },
      groove: { off: ["brass"], spotlight: "lead" },
      build: { off: [], spotlight: "brass" },
      break: { off: ["brass", "strings"], spotlight: "chords" },
      peak: { off: [], spotlight: "brass" },
      outro: { off: ["brass"], spotlight: "lead" },
      fiel: true,
    },
    // ASIANDUB (+0,01, plano): sitar y ney sobre un dub. Los dos melodistas se turnan igual
    // ASIANDUB: PROBADO Y RETIRADO (2026-09-17). Le escribí un plan y lo MEDÍ:
    // corr +0,01 → −0,05 y el protagonista de 1,00 a 0,61.
    // Se queda sin plan a propósito: escribirlo no basta, tiene que mejorar el número.
    // GYPSYSWING (+0,04, plano): la pompe (guitar_rhythm) es el motor y NO se calla casi
    // nunca —es el género entero—, pero el violín y la trompeta se turnan los solos, que es
    // GYPSYSWING: PROBADO Y RETIRADO (2026-09-17). Le escribí un plan y lo MEDÍ:
    // corr +0,04 → −0,01, cobertura 0,37 → 0,28 y protagonista 1,00 → 0,84.
    // Se queda sin plan a propósito: escribirlo no basta, tiene que mejorar el número.
    // MIXED (+0,05): el género comodín del AutoDJ, rhodes y pad. Con tan poco, lo que puede
    // cambiar es quién manda y si el colchón está o no.
    mixed: {
      intro: { off: ["chords", "strings"], spotlight: "pad" },
      groove: { off: ["strings"], spotlight: "lead" },
      build: { off: [], spotlight: "chords" },
      break: { off: ["lead", "chords"], spotlight: "pad" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["chords", "strings"], spotlight: "pad" },
      fiel: true,
    },
    // NATIVEAMERICAN (−0,08): DOS capas y 4,7 notas por compás — el género más desnudo del
    // catálogo. Aquí casi todo lo que se quite es silencio, así que solo se aparta el
    // NATIVEAMERICAN: PROBADO Y RETIRADO (2026-09-17). Le escribí un plan y lo MEDÍ:
    // corr −0,08 → −0,24, el doble de malo; con DOS capas y 4,7 notas por compás, quitar el colchón es apagar la música.
    // Se queda sin plan a propósito: escribirlo no basta, tiene que mejorar el número.

    // CELTA: una sesión empieza con UN instrumento tocando la tonada y los demás se van
    // sumando vuelta a vuelta — así se toca de verdad en un pub. La flauta al unísono es el
    // segundo melodista y NO debe estar desde el compás 0: su entrada es el primer evento.
    // El rasgueo (instrument) es el motor rítmico y entra con el groove. El drone (pad/
    // strings) sostiene por debajo casi siempre, y el break lo deja desnudo con el violín.
    celtic: {
      intro: { off: ["flute", "instrument", "chords"], spotlight: "lead" },
      groove: { off: ["flute"], spotlight: "lead" },
      build: { off: [], spotlight: "instrument" },
      // El respiro de la sesión: el fiddle y el drone solos, sin rasgueo ni flauta.
      break: { off: ["flute", "instrument"], spotlight: "lead" },
      // Todos a la vez, que es como acaba una tanda de reels.
      peak: { off: [], spotlight: "flute" },
      outro: { off: ["instrument", "chords"], spotlight: "lead" },
      fiel: true,
    },
    // FLAMENCO: es el que peor estaba (−0,29) y el que menos capas tiene — guitarra solista,
    // guitarra rítmica y bajo. Con tan poco, la dramaturgia NO puede ser quitar voces (te
    // quedas sin música): es quién MANDA. La falseta es la guitarra sola; el cuerpo lo lleva
    // el compás de la rítmica; en el clímax tocan las dos.
    flamenco: {
      // OJO, MEDIDO: con la rítmica fuera también en intro y outro, la densidad del género
      // caía un 35 % (17,2 → 11,3 notas por compás) y la cobertura a la mitad. En un género
      // de DOS voces eso no es respirar, es quedarse sin música — y un cierre flamenco es un
      // rasgueado, no un desvanecido. La rítmica solo sale en la FALSETA, que es el momento
      // donde de verdad se calla el compás para que hable la guitarra.
      //
      // CORRECCIÓN (2026-09-17, mismo día): escribí que flamenco "nunca entra en peak" porque
      // la sonda lo daba 48 de 64 compases en groove. ERA LA VENTANA. Su canción es más larga
      // que 64 compases, así que la sonda la cortaba antes del clímax: a 128 compases entra
      // en peak 23 veces y su nota de clímax sube de 0,23 a 0,83, la de final de 0,50 a 1,00.
      // Es exactamente lo que avisa docs/TESTING.md — "una ventana corta no da 'no sé', da
      // 'no hay efecto'" — y lo comprobé DESPUÉS de haberlo escrito como un hecho. Lo que sí
      // es cierto de flamenco: su correlación fase↔densidad se queda plana (−0,03) porque con
      // dos voces melódicas casi no hay nada que sumar ni que quitar.
      intro: { off: [], spotlight: "lead" },
      groove: { off: [], spotlight: "guitar_rhythm" },
      build: { off: [], spotlight: "guitar_rhythm" },
      break: { off: ["guitar_rhythm"], spotlight: "lead" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: [], spotlight: "guitar_rhythm" },
      fiel: true,
    },
    // ÁRABE: el takht tiene DOS melodistas (oud y ney) y su gracia es que se turnan y
    // dialogan, no que toquen a la vez todo el rato. El qanun puntúa. La cuerda es el
    // colchón. Aquí la dramaturgia ES el turno: cada sección tiene su voz.
    arabic: {
      // Taqsim de entrada: el laúd solo, sin aire ni cuerda.
      intro: { off: ["ney", "instrument", "strings"], spotlight: "lead" },
      groove: { off: ["ney"], spotlight: "lead" },
      build: { off: [], spotlight: "instrument" },
      // El turno del ney: entra el aliento y calla el laúd.
      break: { off: ["lead", "instrument"], spotlight: "ney" },
      peak: { off: [], spotlight: "ney" },
      outro: { off: ["instrument", "strings"], spotlight: "ney" },
      fiel: true,
    },
    // MUNDO: kalimba de solista, harmonium de colchón, acordeón de acordes. La kalimba es
    // la voz reconocible y entra sola; el colchón se abre después. Pocas capas, así que se
    // apaga poco: lo que cambia es el protagonista y la presencia del colchón.
    // ASIA 🏯 (2026-11-09, virtual sobre world; la fila se alcanza por claveGeneroVirtual). Música de cámara y de
    // fiesta tradicional: sin bajo ni colchón en toda la canción. El solista abre y cierra solo (el ma: el silencio
    // alrededor de la frase), la segunda voz entra con el groove, y en el break callan los gongs (AsiaIdioma.disparar).
    asia: {
      intro: { off: ["bass", "pad", "chords", "instrument"], spotlight: "lead" },
      groove: { off: ["bass", "pad", "chords"], spotlight: "lead" },
      build: { off: ["bass", "pad", "chords"], spotlight: "instrument" },
      break: { off: ["bass", "pad", "chords"], spotlight: "instrument" },
      peak: { off: ["bass", "pad", "chords"], spotlight: "lead" },
      outro: { off: ["bass", "pad", "chords", "instrument"], spotlight: "lead" },
      fiel: true,
    },
    world: {
      intro: { off: ["chords", "pad"], spotlight: "lead" },
      groove: { off: ["chords"], spotlight: "lead" },
      build: { off: [], spotlight: "chords" },
      break: { off: ["chords"], spotlight: "pad" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["chords"], spotlight: "pad" },
      fiel: true,
    },
    // NEW AGE: el de peor cobertura de todos (0,14 — casi nunca calla nadie). Aquí el
    // problema no es que falte gente en el clímax sino que NUNCA descansa nadie, y en un
    // género de contemplación eso es un muro. El arpa es la voz; la celesta, el destello;
    // el piano y la cuerda, el suelo. Que entren de uno en uno.
    newage: {
      intro: { off: ["instrument", "keys"], spotlight: "pad" },
      groove: { off: ["instrument"], spotlight: "lead" },
      build: { off: [], spotlight: "keys" },
      // Contemplación: solo el colchón y el arpa.
      break: { off: ["instrument", "keys"], spotlight: "lead" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["instrument", "keys"], spotlight: "pad" },
      fiel: true,
    },
    house: {
      // Construcción cálida: acordes+pad sobre el groove; el lead todavía NO existe.
      intro: { off: ["lead", "synth_stab", "arp", "instrument"], spotlight: "chords" },
      // Cuerpo house clásico: los acordes mandan, el stab puntúa; el lead sigue fuera.
      groove: { off: ["lead", "pad", "instrument"], spotlight: "chords" },
      // Tensión: entra el gancho (instrument); el stab empuja hacia el peak. El lead se guarda.
      build: { off: ["pad", "lead"], spotlight: "synth_stab" },
      // Breakdown filtrado cálido (arco HOUSE_GROOVE_ARC): quedan pad+acordes.
      // arp/stab ya los vacía INTENTIONAL_REST; aquí solo garantizamos el lead fuera.
      break: { off: ["lead", "synth_stab", "instrument"], spotlight: "pad" },
      // El drop: entra el lead POR PRIMERA VEZ tras el break — la nueva voz es el evento.
      // EL DROP DE HOUSE SUMA, NO RESTA (2026-09-07 noche, oído: "el house ha ido perdiendo su pegada").
      // Con el presupuesto de cuerpo fuera del pico, quitar el pad en el drop dejaba el clímax más
      // delgado que el build. En house el drop es que ENTRE todo: el contraste ya lo ponen el groove
      // (sin lead ni pad, escalonado) y el break (sin lead). Antes: off ["pad"].
      // `instrument` fuera: gancho y lead son dos melodías y en el drop canta UNA.
      peak: { off: ["instrument"], spotlight: "lead" },
      // Despedida espejo de la intro.
      outro: { off: ["lead", "synth_stab", "arp", "instrument"], spotlight: "pad" },
      // FIEL (2026-09-23, oído: "timbres baratos, muchas cosas a la vez"). Sin fiel el plan no se
      // cumplía: el director y el suelo de cuerpo rescataban sus vetos y `instrument` ni figuraba →
      // medido con el arnés: 3,3 voces melódicas en el groove, 3,4 en el BREAK y 4,5 en el peak, con
      // dos pistas de acordes (chords, synth_stab) y dos de melodía (lead, instrument) a la vez. El aviso
      // de arriba ("el veto fiel ya aplanó house una vez, pide oído") tenía razón en pedir oído: el oído
      // ha pedido lo contrario. Ninguna sección se queda vacía: el groove más ralo son acordes+stab+bajo.
      fiel: true,
    },
    // TRANCE (capas: lead/pad/arp/synth_stab; secciones REAL64: Intro/Build/Breakdown/
    // Build/Drop/Outro). Identidad: el ARP hipnótico es el hilo desde el primer compás;
    // la MELODÍA épica se PRESENTA íntima en el breakdown (pad+lead a solas) y explota
    // en el drop — dos eventos con la misma voz. run-bar (isPsyTranceLeadGenre) ya
    // mantiene el lead audible en los valles: coherente con lead ON en el break.
    trance: {
      // El arp marca el género desde el minuto 1; la melodía aún no existe.
      intro: { off: ["lead", "synth_stab"], spotlight: "arp" },
      groove: { off: ["lead", "pad"], spotlight: "arp" },
      // El stab empuja el ascenso; la melodía se reserva para el breakdown.
      build: { off: ["lead"], spotlight: "synth_stab" },
      // EL momento trance: pad + lead cantando a solas (INTENTIONAL_REST quita el arp).
      break: { off: ["synth_stab"], spotlight: "lead" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead", "synth_stab"], spotlight: "pad" },
    },
    // DEEPHOUSE (capas como house; secciones REAL64: Intro/Verse/Chorus/Break/Outro →
    // verse=groove, chorus=peak). El alma deep son los ACORDES jazzy — protagonizan
    // hasta el clímax (el drop deep es el groove PLENO, no un lead heroico); el lead
    // (topline) solo adorna en build/peak. El break mantiene los acordes flotando.
    deephouse: {
      intro: { off: ["lead", "synth_stab", "arp", "chords"], spotlight: "pad" },
      groove: { off: ["lead", "pad"], spotlight: "chords" },
      build: { off: [], spotlight: "chords" },
      // EL BREAKDOWN TIENE QUE RESTAR (2026-09-22, informe del panel del usuario: "dramaturgia 30 —
      // 1,2 capas de diferencia de media entre la fase más llena y la más vacía"; break 8,6 capas
      // contra build 9,8). Apagando solo el lead, el break se quedaba con acordes, colchón, stab e
      // instrument: el respiro lo hacía únicamente la batería. El breakdown de deep house son los
      // acordes y el pad — de ahí sale la vuelta al drop. El pico no se toca (sigue con todo).
      break: { off: ["lead", "synth_stab", "instrument"], spotlight: "chords" },
      peak: { off: [], spotlight: "chords" },   // el drop suma (2026-09-07 noche, ver house)
      outro: { off: ["lead", "synth_stab"], spotlight: "pad" },
    },
    // TECHHOUSE (capas como house; secciones REAL64 con Groove explícito). Los
    // CHORD-STABS marcan el groove (herencia techno con armonía house); el lead solo
    // en build/drop; el break es el respiro (pad+chords, stab determinista fuera).
    // OJO: el macro-rewrite solo mantiene de CONTINUO las 2 primeras capas del
    // blueprint (pad+chords) — vetar chords en intro/groove dejaba 25 compases de
    // SOLO pad (medido): el plan debe contar con las capas que de verdad existen.
    techhouse: {
      intro: { off: ["lead", "synth_stab"], spotlight: "chords" },
      groove: { off: ["lead", "pad"], spotlight: "chords" },
      build: { off: [], spotlight: "synth_stab" },
      break: { off: ["lead", "synth_stab", "chords"], spotlight: "pad" },
      peak: { off: [], spotlight: "synth_stab" },   // el drop suma (2026-09-07 noche, ver house)
      outro: { off: ["lead", "synth_stab"], spotlight: "pad" },
    },
    // PSYTRANCE / GOA (capas: lead/pad/arp/synth_stab, como trance) — pero AQUÍ el
    // 303/acid y el arp son la firma CONTINUA del género (burbujean también a través
    // del breakdown, igual que isPsyTranceLeadGenre en run-bar): el lead entra pronto
    // y NO se reserva para el breakdown como en trance. El evento psy es el VACIADO
    // hondo del break (kick fuera, pads+acid psicoactivos) y el slam del drop.
    psytrance: {
      // Construcción hipnótica: el lead ácido debe estar vivo desde la intro.
      // El seed mantiene continuas sobre todo las primeras capas (lead+pad); si
      // apagamos lead esperando al arp, la intro cae a colchón casi estático.
      intro: { off: ["synth_stab"], spotlight: "lead" },
      // El acid ya canta y no se irá; el stab se guarda para el empuje.
      groove: { off: ["synth_stab", "pad"], spotlight: "lead" },
      build: { off: [], spotlight: "arp" },
      // Breakdown psicoactivo: el acid sigue cantando sobre el pad; solo el stab calla.
      break: { off: ["synth_stab"], spotlight: "lead" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead", "synth_stab"], spotlight: "pad" },
    },
    // GOA: como psytrance pero el hilo son las SECUENCIAS (arp) hipnóticas — el arp
    // protagoniza el cuerpo del tema; el lead 303 manda en break/drop.
    // UNA CAPA RÁPIDA CADA VEZ (2026-10-21, el usuario oyendo goa: «lo demás lo noto acelerado», «el bpm es
    // acelerado para los instrumentos y melodías»). Medido en 24 compases de forest: lead 7 notas por compás,
    // arp 5, synth_stab 5, instrument 5, TODAS a la vez sobre el rodante de 16: trece ataques melódicos por
    // segundo a 147 bpm. En la psy grabada el rodante es la única capa de semicorcheas; encima canta UNA voz
    // rápida cada vez (la secuencia o el lead) y lo demás son colchones y efectos. Este plan es `fiel` (sin fiel el
    // director rescataba los vetos: el stab sonaba en la intro con el plan diciendo que no) y en cada sección
    // suenan como mucho dos voces melódicas, y cambian de sección en sección: lead sola en la intro, lead+arp en
    // el groove, instrument+sábana en el build, lead sola en el break, lead+sábana en el drop.
    // Knob: window.GOA_UNA_CAPA_RAPIDA = false (el plan de antes, sin fiel).
    goa: window.GOA_UNA_CAPA_RAPIDA === false ? {
      intro: { off: ["synth_stab"], spotlight: "lead" },
      groove: { off: ["synth_stab", "pad"], spotlight: "arp" },
      build: { off: [], spotlight: "arp" },
      break: { off: ["synth_stab"], spotlight: "lead" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead", "synth_stab"], spotlight: "pad" },
    } : {
      fiel: true,
      intro: { off: ["synth_stab", "instrument", "arp"], spotlight: "lead" },
      groove: { off: ["synth_stab", "instrument"], spotlight: "arp" },
      build: { off: ["arp", "lead"], spotlight: "instrument" },
      break: { off: ["synth_stab", "arp", "instrument"], spotlight: "lead" },
      // EL PICO, CON DOS LÍNEAS QUE SE ENTRELAZAN (2026-12-11, el usuario: «no suena a goa… más techno goa que goa»). El
      // plan de arriba salió de la psy grabada (una voz rápida cada vez) y dejaba el pico con el lead y un stab. En el goa
      // de los 90 lo alto es la secuencia y el lead a la vez sobre el rodante: aquí vuelve el arp y calla el stab. Siguen
      // siendo dos voces melódicas, no las cuatro de octubre.
      peak: { off: ["instrument", "synth_stab", "pad"], spotlight: "lead" },
      outro: { off: ["lead", "synth_stab", "instrument"], spotlight: "pad" },
    },
    // ACID (capas: arp="Acid Line"/synth_stab/pad; bass_synth es core). La 303 es LA
    // voz — continua como en psy (isPsyTranceLeadGenre): arranca DESNUDA sobre el
    // kick, canta también el break, y ES el clímax. El stab solo empuja build/drop.
    acid: {
      fiel: true,   // El break del acid es la 303 sola, y para eso hay que callar al stab
      intro: { off: ["synth_stab", "pad"], spotlight: "arp" },
      groove: { off: ["synth_stab"], spotlight: "arp" },
      build: { off: [], spotlight: "synth_stab" },
      break: { off: ["synth_stab"], spotlight: "arp" },
      peak: { off: [], spotlight: "arp" },
      outro: { off: ["synth_stab"], spotlight: "pad" },
    },
  };

  window.GENRE_SECTION_LAYER_PLANS = GENRE_SECTION_LAYER_PLANS;
})();
