/**
 * LA MATRIZ DE CAPAS POR GÉNERO Y SECCIÓN — SEGUNDA MITAD — mudada aquí el 2026-09-19
 * ============================================================================
 * De los GÉNEROS DE BANDA en adelante (rock … techno), con el rótulo del autor que abre el
 * bloque. Se hace Object.assign sobre la tabla que ya publicó section-layer-plans-data.js
 * (cargado antes): el orden de claves es exactamente el original.
 *
 * La primera línea de abajo es una nota sobre `edm` que en el original ya estaba suelta justo
 * antes del rótulo de banda —su género vive más abajo, en este mismo archivo—; se respeta tal
 * cual, sin reordenar nada.
 *
 * La historia de la matriz —por qué el pad dejó de sonar siempre, qué significa `fiel`— está
 * en la cabecera de section-layer-plans-data.js.
 *
 * Se carga ANTES que section-layer-plan.js (ver scripts/script-manifest.json).
 */
(function() {
  'use strict';

  Object.assign(window.GENRE_SECTION_LAYER_PLANS, {
    // EDM festival (blueprint default: lead/pad/chords/strings). El DROP es el
    // anthem del lead; el break es el momento emotivo de acordes; strings rellenan
    // solo las secciones grandes.
    // ══ LOS GÉNEROS DE BANDA (2026-08-29) ══════════════════════════════════════════
    // No tenían plan: sus capas sonaban en TODAS las secciones. En una banda de verdad el
    // verso quita la mitad de las cosas para que el estribillo sea un acontecimiento — sin
    // eso el arreglo suena plano por muy bien tocado que esté cada instrumento. El reparto
    // sigue la práctica de cada género, no una plantilla común: en el reggae el que se va
    // es el órgano bubble, en el funk se apartan los metales para dejar el chank solo, y
    // en el soul las cuerdas son el acontecimiento del estribillo.
    // (Los electrónicos de machaque siguen sin plan a propósito: ahí no parar es el género.)
    // ══ LAS FILAS `verse` Y `chorus` ERAN CÓDIGO MUERTO (2026-08-30) ══════════════════
    // `normalizeSectionLayerPlanSection` mapea verse→groove y chorus→peak ANTES de buscar
    // la fila, así que `getSectionLayerPlanRow` solo pregunta por `groove` y `peak`. Los
    // seis géneros de banda tenían sus filas escritas con los nombres de banda (verse,
    // chorus) y NUNCA se consultaban: doce filas en total, es decir, el cuerpo del tema
    // —el verso y el estribillo, que es donde vive la canción— se quedaba sin plan y con
    // todas las capas sonando a la vez. El plan de banda se escribió el 29 de agosto para
    // arreglar exactamente eso ("sus capas sonaban en TODAS las secciones") y nació medio
    // muerto. Renombradas a las claves que el normalizador produce, que es la única
    // convención que este archivo puede usar.
    rock: {
      intro:  { off: ["guitar_lead", "keys"], spotlight: "guitar_rhythm" },
      groove:  { off: ["guitar_lead", "synth_pad"], spotlight: "guitar_rhythm" },
      peak: { off: [], spotlight: "guitar_lead" },
      build:  { off: ["keys"], spotlight: "guitar_rhythm" },
      break:  { off: ["guitar_lead", "guitar_rhythm"], spotlight: "keys" },
      outro:  { off: ["guitar_lead"], spotlight: "guitar_rhythm" },
    },
    // ══ BANDA DURA (2026-09-03, plan 08-28 §armonía de banda dura: "lo que queda del
    // amontonamiento es intrínseco: hay que hacer CALLAR a alguien por sección"). Solo
    // `rock` tenía fila y aquí NO hay alias (el director-musical sí lo tiene, pero su
    // gobernador de volumen no corre en banda): metal/punk/hardrock/grunge sonaban con
    // las 6-7 capas (dos guitarras + solista + Hammond + colchón) en TODAS las secciones.
    // Pistas reales de estos blueprints: guitar_rhythm, instrument (la 2ª guitarra que
    // dobla el riff), guitar_lead, lead, keys (Hammond), synth_pad/pad (colchón).
    metal: {
      // El riff manda: intro y breakdown son chug + batería + bajo, sin nadie encima.
      // El Hammond no es del metal: solo se asoma en el build y el clímax lo apaga.
      intro:  { off: ["guitar_lead", "lead", "keys", "instrument", "synth_pad"], spotlight: "guitar_rhythm" },
      groove: { off: ["guitar_lead", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      build:  { off: ["guitar_lead", "keys"], spotlight: "guitar_rhythm" },
      peak:   { off: ["keys"], spotlight: "guitar_lead" },
      break:  { off: ["guitar_lead", "lead", "instrument", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      outro:  { off: ["guitar_lead", "lead", "keys"], spotlight: "guitar_rhythm" },
    },
    punk: {
      // Tres instrumentos y ya: guitarra, bajo y batería. Teclado y colchón son ajenos al
      // género salvo como relleno del estribillo; el solo, si lo hay, es de ocho compases.
      intro:  { off: ["guitar_lead", "lead", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      groove: { off: ["guitar_lead", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      // BUILD TAMBIÉN SIN COLCHÓN (2026-09-04). Aquí faltaba `synth_pad` y la fila
      // incumplía su propia intención, la de dos líneas más arriba: el colchón es "ajeno al
      // género salvo como relleno del estribillo", y el estribillo es PEAK, no build. Medido
      // con `npm run audita punk`, cara hardcore en build: el pad sonaba a 0,64 con 315
      // notas escritas por la ruta genérica — más que la propia guitarra rítmica (300), en
      // un hardcore. Las otras cinco fases sí lo apagaban; esta se quedó fuera.
      build:  { off: ["guitar_lead", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      peak:   { off: ["keys"], spotlight: "guitar_lead" },
      break:  { off: ["guitar_lead", "instrument", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      bridge: { fiel: true, off: ["guitar_lead", "instrument", "keys", "synth_pad"], spotlight: "guitar_rhythm" },   // 12-17: el teclado, ajeno al género, sonaba los 16 compases del puente
      outro:  { off: ["guitar_lead", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
    },
    hardrock: {
      // Aquí el Hammond SÍ es de la casa (rock setentero): acompaña el verso y se queda con
      // el break; el solista es el acontecimiento del estribillo.
      intro:  { off: ["guitar_lead", "lead", "pad"], spotlight: "guitar_rhythm" },
      groove: { off: ["guitar_lead", "pad"], spotlight: "guitar_rhythm" },
      build:  { off: ["guitar_lead"], spotlight: "guitar_rhythm" },
      peak:   { off: [], spotlight: "guitar_lead" },
      break:  { off: ["guitar_lead", "guitar_rhythm", "instrument"], spotlight: "keys" },
      bridge: { fiel: true, off: ["guitar_lead", "guitar_rhythm", "instrument"], spotlight: "keys" },   // 12-17: «Bridge» leía build y el puente iba al 75 %: Hammond y bajo, y vuelven las guitarras
      outro:  { off: ["guitar_lead", "pad"], spotlight: "guitar_rhythm" },
    },
    grunge: {
      // Quiet/loud: el verso es una guitarra sola con el bajo, y el estribillo lo trae
      // TODO de golpe. Sin ese vacío el contraste que define el género no existe.
      intro:  { off: ["guitar_lead", "lead", "keys", "synth_pad", "instrument"], spotlight: "guitar_rhythm" },
      groove: { off: ["guitar_lead", "keys", "synth_pad", "instrument"], spotlight: "guitar_rhythm" },
      build:  { off: ["guitar_lead", "keys"], spotlight: "guitar_rhythm" },
      peak:   { off: ["keys"], spotlight: "guitar_lead" },
      break:  { off: ["guitar_lead", "instrument", "keys", "synth_pad"], spotlight: "guitar_rhythm" },
      outro:  { off: ["guitar_lead", "keys", "instrument"], spotlight: "guitar_rhythm" },
    },
    pop: {
      // La voz principal es el evento del estribillo: en el verso calla y lleva el comping.
      intro:  { off: ["lead", "strings"], spotlight: "chords" },
      groove:  { off: ["lead", "strings", "pad"], spotlight: "guitar_rhythm" },
      peak: { off: ["chords"], spotlight: "lead" },
      build:  { off: ["strings"], spotlight: "chords" },
      break:  { off: ["lead", "guitar_rhythm"], spotlight: "pad" },
      outro:  { off: ["lead"], spotlight: "chords" },
    },
    jazz: {
      // JAZZ NO TENÍA PLAN (2026-09-12). Era el ÚNICO género de la familia de metales sin
      // entrada aquí: funk, soul, ska y reggae le dan a `brass` el spotlight del peak, y ese
      // spotlight es justo lo que mete una voz como PLAZA FIJA en el gobernador de densidad,
      // saltándose la competición por densidad. Sin él, la trompeta del combo es la 8ª de
      // PRIORIDAD y la última de las cinco candidatas de jazz, y en las fases de arco la plaza
      // la gana quien más notas lleva — o sea el comping (173-214) y el piano (125-198) contra
      // un metal que PUNTÚA (8-32). Medido con eval:hambruna: permiso 13 %. Es la banda
      // 800-4k que jazz tenía apagada (−25,6 dB en el barrido del oído).
      //
      // OJO AL SOLISTA: en jazz el solo ROTA entre el piano (keys) y el viento (guitar_lead)
      // cada 8 compases (combo-solo-turns.js). Por eso NINGUNO de los dos entra nunca en
      // `off`: vetar al que tiene el turno dejaría la sección sin solista. Aquí solo se
      // gobierna el metal, que es lo que estaba roto.
      intro:  { off: ["brass"], spotlight: "guitar_rhythm" },
      groove:  { off: ["brass"], spotlight: "keys" },
      peak: { off: [], spotlight: "brass" },
      build:  { off: [], spotlight: "brass" },
      break:  { off: ["brass"], spotlight: "keys" },
      outro:  { off: ["brass"], spotlight: "guitar_rhythm" },
    },
    funk: {
      // El chank de la guitarra ES el género. Los metales son PUNTUACIÓN: entran en el
      // estribillo y en el clímax, no acompañan todo el rato — un metal continuo es lo que
      // convierte una banda de funk en una big band de hotel.
      intro:  { off: ["brass", "guitar_lead", "pad"], spotlight: "guitar_rhythm" },
      groove:  { off: ["brass", "guitar_lead"], spotlight: "guitar_rhythm" },
      peak: { off: [], spotlight: "brass" },
      build:  { off: ["guitar_lead"], spotlight: "keys" },
      break:  { off: ["brass", "guitar_rhythm"], spotlight: "keys" },
      // El puente «de siempre» (uno de cada tres: los otros son solo de batería o solista a capela) leía la fila build y sonaba
      // casi como la estrofa (12-17: al 57 % en la canción 3). La voz lo canta, así que ella no calla.
      bridge: { fiel: true, off: ["brass", "guitar_rhythm"], spotlight: "keys" },
      outro:  { off: ["brass", "guitar_lead"], spotlight: "guitar_rhythm" },
    },
    funkrock: {
      // Igual que en funk los metales puntúan, pero aquí la guitarra solista no se aparta: es rock.
      intro:  { off: ["brass"], spotlight: "guitar_rhythm" },
      groove:  { off: ["brass"], spotlight: "guitar_rhythm" },
      peak: { off: [], spotlight: "brass" },
      build:  { off: [], spotlight: "keys" },
      // 12-17 (juez: stadium 3 sin respiro): el puente solo quitaba los metales y sonaba tan lleno como la estrofa.
      // Calla también la guitarra rítmica, como en funk y en rock: su vuelta es lo que hace grande el último estribillo.
      // Fila fiel: sin eso el director les da papel a las dos y el puente las seguía tocando.
      break:  { fiel: true, off: ["brass", "guitar_rhythm"], spotlight: "keys" },
      bridge: { fiel: true, off: ["brass", "guitar_rhythm"], spotlight: "keys" },   // «Bridge» lee 'build' si no hay fila propia
      outro:  { off: ["brass"], spotlight: "guitar_rhythm" },
    },
    soul: {
      // Las cuerdas Motown son el acontecimiento del estribillo; el rhodes sostiene el
      // verso y los metales puntúan como en el funk.
      intro:  { off: ["strings", "brass", "guitar_lead"], spotlight: "keys" },
      groove:  { off: ["strings", "guitar_lead"], spotlight: "keys" },
      peak: { off: [], spotlight: "strings" },
      build:  { off: ["guitar_lead"], spotlight: "brass" },
      break:  { off: ["brass", "strings", "guitar_rhythm"], spotlight: "keys" },
      bridge: { fiel: true, off: ["brass", "strings", "guitar_rhythm"], spotlight: "keys" },   // como en funk (12-17: puente al 59 % en la canción 3)
      outro:  { off: ["brass", "guitar_lead"], spotlight: "strings" },
    },
    reggae: {
      // El bubble del órgano y el skank de la guitarra se TURNAN: los dos a la vez todo el
      // rato emborronan el contratiempo, que es donde vive el género. El break es dub: se
      // va casi todo y queda el eco.
      intro:  { off: ["brass", "organ", "chords", "guitar_lead"], spotlight: "guitar_rhythm" },
      groove:  { off: ["brass"], spotlight: "organ" },
      peak: { off: [], spotlight: "brass" },
      build:  { off: ["organ"], spotlight: "guitar_rhythm" },
      break:  { off: ["brass", "guitar_rhythm", "keys", "chords", "guitar_lead"], spotlight: "organ" },
      outro:  { off: ["brass"], spotlight: "guitar_rhythm" },
    },
    ska: {
      // Hermano del reggae pero al doble: los metales son la voz principal y llevan el
      // estribillo entero; el verso es del skank a secas.
      intro:  { off: ["brass", "keys"], spotlight: "guitar_rhythm" },
      groove:  { off: ["organ"], spotlight: "guitar_rhythm" },
      peak: { off: [], spotlight: "brass" },
      build:  { off: ["keys"], spotlight: "brass" },
      break:  { off: ["brass", "guitar_rhythm"], spotlight: "organ" },
      outro:  { off: ["keys"], spotlight: "brass" },
    },
    // FUSIÓN (2026-08-29, "no llega en pegada y consistencia"). No tenía plan: sus NUEVE
    // capas sonaban en todas las secciones a la vez. La pegada de este género no viene de
    // subir nada, viene del VACÍO — en un drop de big beat suenan cuatro cosas, no nueve,
    // y por eso golpean. Es el mismo adelgazamiento que se le hizo a edm.
    // El reparto sigue al director de dominio (artistic-director.dominioDeAhora): la banda
    // presenta, la máquina toma el mando en el build, el drop es de la máquina y en el
    // break se cae la producción y quedan los instrumentos reales.
    fusion: {
      // EL PLAN ESTABA ESCRITO Y NO SE CUMPLÍA (2026-09-15, medido con una sonda que pregunta
      // a `sectionLayerPlanSaysRest` capa por capa). Las CINCO que esta tabla apaga —chords,
      // pad y synth_stab en el groove; keys y brass en el build— las rescataba el director
      // musical, que les da papel ("acompana", "colchon") y con
      // DIRECTOR_MANDA_SOBRE_VETOS gana al plan. O sea que todo el trabajo de agosto sobre la
      // pegada de este género —el drop escaso, la dramaturgia de dominio, la curva— estaba
      // escrito y NO ACTUABA: sonaban las nueve capas en todas las secciones, que es
      // exactamente lo que este plan nació para evitar.
      //
      // `fiel: true` lo arregla igual que en synthwave: aquí el arreglo por sección ES la
      // forma y no lo rescata nadie, ni el director ni el presupuesto de cuerpo. Se pone en
      // fusion y no en todos los géneros a propósito: el rescate existe porque el veto fiel
      // aplanó house una vez, y fusion es el caso contrario — el género con MÁS capas, el
      // único que el usuario no llama plano (sostiene 1,92 voces por paso contra 0,81-0,89 de
      // house y synthwave), y el que pidió "reventar cuando corresponde".
      fiel: true,
      // La banda entra sola: clavinet y guitarra, sin electrónica todavía.
      intro:  { off: ["lead", "arp", "synth_stab", "pad"], spotlight: "keys" },
      // El groove es del RIFF (2026-09-02): sin guitar_rhythm en el blueprint, el gancho
      // del solista lleva la canción desde el groove, como en las referencias.
      // EL COMPING, UNO SOLO (2026-09-15). En el groove sonaban OCHO capas melódicas y dos
      // hacían el mismo trabajo: `keys` (FusionAcoplado, 233 notas) y `chords`
      // (TechnoChordTail, 112) son los dos el comping — 345 notas de acompañamiento bajo un
      // groove que, dice la línea de arriba, es del RIFF. Se queda `keys`, el clavinet
      // mestizo del género y protagonista de intro y outro; `chords` vuelve en build y peak,
      // donde la máquina toma el mando y su cola de techno sí pinta.
      //
      // ES UNA DECISIÓN MUSICAL, NO DE RENDIMIENTO, y conviene que quede claro porque nació
      // de una queja de lentitud: fusion va a 0,55× tiempo real contra 1,15× de house (2,1
      // veces más lento, medido en serie y por duplicado; una primera medición dio 4,3× y
      // estaba contaminada por la carga de la máquina). Pero el A/B con la MISMA cara dice
      // que quitar este comping no mueve el coste: 55,1 s con él fuera contra 54,1 s con él
      // dentro. La lentitud no la causa una capa: la causan las ocho a la vez, cada una
      // barata por separado (2,6×-5,2×) y carísimas juntas. Arreglarla de verdad es decidir
      // con cuántas voces toca este género, y eso es de oído.
      //
      // No toca la regla del usuario ("en el pico no puede sonar menos gente que en el
      // verso", 61ea68f9): al contrario, el pico pasa de tener una capa más que el groove a
      // tener dos, así que el contraste que da la pegada crece.
      // Y EL COLCHÓN TAMPOCO (2026-09-15, segunda pasada del mismo hilo: "dale"). Con el
      // comping ya reducido a uno, el verso seguía llevando SEIS capas melódicas. La nota de
      // arriba, del propio usuario el 08-29, dice cómo suena esto bien: "en un drop de big
      // beat suenan cuatro cosas, no nueve, y por eso golpean" — lo que pasa es que aquello
      // se aplicó al drop y el drop es justo donde él pidió después que sonaran todos. Aquí
      // se aplica donde sí corresponde: al VERSO, que es además la sección más larga.
      // Quedan cuatro voces sobre kick y bajo: el solista con el riff, el arp de la máquina,
      // el clavinet y los metales. El pad vuelve en build y peak, donde es el colchón que
      // sostiene el clímax, y en el outro.
      // Contraste resultante — groove 4 melódicas · build 5 · peak 7: la curva sube hasta el
      // pico en vez de estar plana, que es lo que da la pegada que faltaba.
      // UNA IDEA A LA VEZ (2026-09-23, el usuario: "nuestro director de orquesta parece nervioso, se
      // esfuerza en usar todas sus herramientas… no disfruta creando música, más bien la dispara con
      // todo"; sus referentes —el big beat, el art-pop islandés— son pocas ideas fuertes con aire). Medido con el
      // arnés: groove 4,5 voces melódicas, build 6,1, peak 7,0, break 3,5, con siete generadores de
      // mundos distintos (TechnoChordTail, TrancePad, TranceArp, FusionAcoplado, SeccionDeMetales…)
      // tocando a la vez. Y el plan no se cumplía entero: el veto caducaba a los 8 compases.
      // Groove: el riff del solista, el arp y el clavinet — los metales esperan su momento.
      groove: { off: ["synth_stab", "chords", "pad", "brass"], spotlight: "lead" },
      // La máquina toma el mando SOLA: arp, acordes de techno y stab. El solista se guarda para el drop.
      build:  { off: ["brass", "keys", "lead", "pad"], spotlight: "arp" },
      // EL DROP, ESCASO: fuera el comping entero (keys, chords, guitarra) y fuera el pad.
      // Quedan el solista, los metales, el arp y el stab sobre kick y bajo. Cuatro voces
      // donde antes había nueve: eso es lo que se oye como pegada.
      // pad ENCENDIDO en el pico (2026-09-02 tarde, "le falta armonía"): con las caras de
      // máquina el pad es el único colchón sostenido del clímax — synthwave y rave viven de él.
      // Pico: solista, metales, acordes, stab y el pad que pidió el usuario ("le falta armonía"); fuera
      // el clavinet y el arp, que ya contaron lo suyo. Cinco voces, más que el groove (la regla de
      // 61ea68f9 se cumple) y dos menos que antes.
      peak:   { off: ["keys", "arp"], spotlight: "lead" },
      // (Aquí había una fila `drop:` gemela de `peak:`, palabra por palabra. Nunca se
      // consultaba: este normalizador convierte drop→peak ANTES de buscar, así que la
      // tabla solo se pregunta por `peak`. Borrada 2026-08-30 — la cazó el guardián nuevo
      // check:secciones2 en su primera pasada.)
      // El break deja a los reales desnudos: se va toda la síntesis.
      // …y queda la voz invitada del alma con su colchón: dos voces, un momento.
      break:  { off: ["arp", "synth_stab", "lead", "chords", "keys"], spotlight: "brass" },
      outro:  { off: ["lead", "arp", "synth_stab"], spotlight: "keys" },
    },
    // ÓRBITA ÉPICA (2026-10-01, el usuario: "que órbita suene más épico, basándonos en los arreglos
    // de fusión… pero sin que pierda su esencia espacial"). Medido con el arnés: 4,5 voces melódicas
    // en TODAS las secciones —intro 4,5 · subida 4,8 · pico 4,5 · break 4,5—, dramaturgia PLANA
    // (contraste 0,18). Lo épico de fusión no vino de sumar nada: vino de decidir qué NO suena, para
    // que el pico sea la única sección donde está todo el mundo.
    // Los timbres, el fantasma, el dron, la atmósfera y el ritual no se tocan: solo CUÁNDO entra
    // cada capa. Y el reparto está hecho con su propio vocabulario espacial:
    //   intro/outro → el vacío: el colchón y la melodía fantasmal, sola;
    //   subida      → la nave arranca: arpegio y acordes sobre el colchón, el fantasma calla;
    //   pico/final  → todo a la vez, y por eso se abre;
    //   break       → la deriva: colchón y cuerdas, sin pulso melódico.
    // Clave 'orbita': es género virtual (vive como 'ingravidez'), la resuelve section-layer-plan
    // con claveGeneroVirtual; ingravidez y sueño siguen sin plan. Vuelta atrás: ORBITA_EPICA = false.
    orbita: {
      fiel: true,
      intro:  { off: ["arp", "chords", "strings"], spotlight: "lead" },
      groove: { off: ["chords", "strings"], spotlight: "lead" },
      build:  { off: ["lead", "strings"], spotlight: "arp" },
      peak:   { off: [], spotlight: "lead" },
      break:  { off: ["arp", "chords", "lead"], spotlight: "strings" },
      outro:  { off: ["arp", "chords", "strings"], spotlight: "lead" },
    },
    // PALIMPSESTO HARD (2026-10-15, «muy soso»): medido, las mismas tres voces (texto, colchón y
    // sub) de la primera nota a la última — contraste 0,15, dramaturgia PLANA. La única capa que el
    // plan puede callar es el colchón (el sub no es pista melódica: el plan no lo gobierna), así que
    // el contraste es CUÁNDO llega el fondo, y sigue la forma del raspado (palimpsesto-corpus.js):
    //   intro y groove  el texto viejo sobre batería y sub, sin colchón: el pergamino desnudo
    //   build           entra el colchón: la cuchilla raspa con todo debajo
    //   break           se va otra vez: lo viejo asomando, solo
    //   pico y outro    todo: la sobrescritura, y la ruina sobre el fondo
    // El veto dura la sección entera (VETO_POR_GENERO en refresh-managed-clip-midi.js): con el tope de
    // 6 compases el colchón volvía a mitad del groove. Clave virtual: la resuelve claveGeneroVirtual con
    // autoComposerPalimpsestoDuro; el palimpsesto contemplativo sigue sin plan.
    // Vuelta atrás: window.PALIMPSESTO_CAPAS_DURAS = false.
    "palimpsesto-hard": {
      fiel: true,
      intro:  { off: ["pad"], spotlight: "lead" },
      groove: { off: ["pad"], spotlight: "lead" },
      build:  { off: [], spotlight: "lead" },
      peak:   { off: [], spotlight: "lead" },
      break:  { off: ["pad"], spotlight: "lead" },
      outro:  { off: [], spotlight: "lead" },
    },
    edm: {
      // ADELGAZADO (2026-08-11, "dale con lo de adelgazar las capas de edm"). El plan
      // dejaba TODO encendido en build y peak — seis capas melódicas a la vez, y el
      // detector medios-amontonados en MEDIA con chords+pad+instrument+strings apilados
      // en la octava 4. Un drop big-room REAL es escaso: el himno del lead + el muro de
      // sierras + bajo + kick. El comping de pluck y la segunda voz no pintan nada en el
      // drop (compiten con el himno); su sitio es el groove y el break, donde el lead
      // calla y ellos LLEVAN la sección. `instrument` entra al gobierno por primera vez.
      intro: { off: ["lead", "strings", "instrument"], spotlight: "chords" },
      groove: { off: ["lead", "pad"], spotlight: "chords" },
      build: { off: ["instrument"], spotlight: "lead" },
      break: { off: ["lead", "strings"], spotlight: "chords" },
      peak: { off: ["pad"], spotlight: "lead" },   // apagaba tres en el drop: se quedaba más flaco que el groove
      outro: { off: ["lead", "strings", "instrument"], spotlight: "pad" },
    },
    // DNB / DUBSTEP (capas gestionables: lead/pad — reese y bass_synth son bajos y
    // NO pasan por el gate). El protagonista real del drop es el BAJO (reese/wobble),
    // que este plan no toca: aquí solo se administra la voz superior (lead esporádico)
    // y la atmósfera (pad). El break es atmósfera+bajo respirando.
    // CLÁSICA (2026-07-10): música de cámara = PROTAGONISTAS que rotan, no todas
    // las voces a la vez. El piano abre solo (sonata), el violín canta el tema,
    // las maderas entran en el desarrollo, tutti solo en el clímax.
    // v2 (oído 2026-07-10 "van cada uno por su lado, a trompicones"): 'instrument'
    // era un SEGUNDO violín con OTRA melodía n-gram sonando a la vez que el lead
    // (politextura caótica) → descansa salvo en el clímax (ahí dobla el tutti).
    // Y menos on/off bruscos entre secciones: el lead solo descansa en la intro.
    classical: {
      intro: { off: ["winds", "instrument"], spotlight: "keys" },
      groove: { off: ["winds", "instrument"], spotlight: "lead" },
      build: { off: ["instrument"], spotlight: "winds" },
      break: { off: ["winds", "instrument"], spotlight: "strings" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["winds", "instrument"], spotlight: "keys" },
    },
    // EL REESE ERA EL PAD DE LA FAMILIA DEL BREAK (2026-08-30, el usuario: "en dnb el reese
    // le pasa lo mismo que antes le pasaba al pad en synthwave"). Y era el mismo caso
    // exacto: nunca callaba en NINGUNA de las seis secciones, en los tres géneros que lo
    // tienen. Un reese sonando sin parar deja de ser el bajo que da miedo y pasa a ser un
    // zumbido de fondo. Callan en intro y break: son los dos sitios donde el género se
    // abre, y `bass_synth` sigue sosteniendo el grave, así que la mezcla no se queda sin
    // suelo — el reese vuelve a ENTRAR, que es lo que lo hace impresionante.
    drumandbass: {
      // FIEL (2026-09-15): sin esto el plan de este género era papel mojado — medido con la
      // sonda del veto, en el break no callaba NI UNA de las capas que su fila apaga, porque
      // el director les da papel y ganaba. Un dnb cuyo break suena igual que su groove no
      // tiene break. Mismo caso que fusion; el rescate sigue para los géneros que no lo
      // declaran.
      fiel: true,
      intro: { off: ["lead", "reese"], spotlight: "pad" },
      groove: { off: ["lead"], spotlight: "pad" },
      build: { off: [], spotlight: "lead" },
      // MISMO CASO QUE JUNGLE (2026-09-15): el break de un dnb es el rollout — la batería y
      // el sub solos, con el reese esperando a entrar en el drop. El pad aquí era un colchón
      // de trance en mitad de un género que vive del vacío antes del golpe.
      break: { off: ["lead", "pad"], spotlight: "reese" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead"], spotlight: "pad" },
    },
    // JUNGLE: como dnb pero el pad/strings ES el alma — nunca se apaga; el lead solo corona.
    jungle: {
      // FIEL (2026-09-15): su break percusivo solo se sostiene si el plan manda de verdad.
      fiel: true,
      intro: { off: ["lead"], spotlight: "pad" },
      groove: { off: ["lead"], spotlight: "pad" },
      build: { off: [], spotlight: "strings" },
      // EL BREAK DE JUNGLE ES UN BREAK DE BATERÍA (2026-09-15, el usuario: "revisa break,
      // parece siempre igual en todos los géneros electrónicos"). Tenía razón y con datos: de
      // 19 géneros electrónicos, NUEVE tenían el mismo break —apagar el lead y dejar el pad—,
      // y jungle, drumandbass, breakbeat y dubstep lo tenían además COPIADO entre sí, fila por
      // fila. Pero en los géneros de breakbeat el break no es un colchón: es el amen break,
      // la batería sola con el sub. El género se llama así por eso.
      // Aquí cae también el pad: quedan la batería y el bajo, y el arp lleva el foco porque
      // es lo único melódico que sigue —el ragga corta todo menos el pulso—. Que el pad
      // vuelva en el peak hace además que el drop entre con algo que antes no estaba.
      break: { off: ["lead", "pad", "strings"], spotlight: "arp" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead"], spotlight: "pad" },
    },
    // RAGGAMUFFIN: EL HUECO DEL DEEJAY NO SE PUEDE DEJAR VACÍO (revisado 2026-07-30).
    //
    // Oído del usuario: "en raggamuffin en radio hay momentos que se queda casi vacío". El
    // plan anterior callaba el hook en cuatro de las seis secciones, así que en intro, groove,
    // break y outro solo quedaban dos ÓRGANOS (keys = bubble, chords = skank) tocando picados
    // de contratiempo, más el riddim. Dos órganos haciendo lo mismo no llenan: adelgazan.
    //
    // El error de base fue copiar la dramaturgia urbana sin mirar de dónde viene el hueco. El
    // instrumental de ragga ES escaso a propósito —"los skanks reducidos a destellos rítmicos
    // cortos que dejan sitio al deejay"—, pero ese sitio lo ocupa una VOZ que aquí no existe.
    // Sin toaster, la escasez idiomática se convierte en silencio a secas. El hook es lo más
    // parecido que tenemos a un deejay, así que canta el groove, que es justo donde el deejay
    // suelta el verso, y lo que se retira es el órgano, no él.
    //
    // El break sí se queda desnudo, y a propósito: el corte "bass-and-drum" —caen todas las
    // capas melódicas y quedan bajo y batería— es EL corte por defecto del dub, no un bache.
    raggamuffin: {
      intro: { off: ["melody", "lead"], spotlight: "chords" },
      // EL PAD ESPERA AL PICO (2026-12-18, juez de caras: soundsystem y digital-lovers PLANA, contraste 0,18-0,19). Sus
      // caras no tienen break y el `lead` no suena en ellas: el groove y el pico solo se distinguían por la palmada. El
      // groove se queda en riddim, órganos, guitarra y el hook; el colchón entra con el pico, que llega con algo nuevo.
      // Fila fiel: el director le daba papel de colchón al pad en el groove y deshacía el veto (medido: sin `fiel`, nada).
      groove: { off: ["lead", "pad"], spotlight: "melody", fiel: true },
      build: { off: ["lead"], spotlight: "melody" },
      break: { off: ["melody", "keys", "lead"], spotlight: "chords" },
      peak: { off: [], spotlight: "melody" },
      outro: { off: ["melody", "lead"], spotlight: "chords" },
    },
    dubstep: {
      fiel: true,   // Sin break no hay drop, y el drop ES dubstep
      intro: { off: ["lead", "reese"], spotlight: "pad" },
      groove: { off: ["lead"], spotlight: "pad" },
      build: { off: [], spotlight: "lead" },
      break: { off: ["lead", "reese"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead"], spotlight: "pad" },
    },
    // BREAKBEAT: más funky que dnb — el lead vive también en el cuerpo del tema.
    breakbeat: {
      // FIEL (2026-09-15): mismo caso que drumandbass — de las dos capas que su break apaga,
      // solo callaba el lead. El corte ES el género.
      fiel: true,
      intro: { off: ["lead", "reese"], spotlight: "pad" },
      groove: { off: ["pad"], spotlight: "lead" },
      build: { off: [], spotlight: "lead" },
      // El break de un big beat es el corte: fuera el colchón, queda el groove crudo y el
      // bajo (2026-09-15, mismo censo que jungle y dnb — los cuatro tenían el plan copiado).
      break: { off: ["lead", "pad"], spotlight: "reese" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead"], spotlight: "pad" },
    },
    // SYNTHWAVE (capas: lead/pad/arp/synth_stab como trance; continuas lead+pad;
    // secciones REAL64: Intro/Verse/Chorus×2/Bridge/Chorus/Outro — SIN break). El lead
    // nostálgico ES el hilo del cuerpo (teje los versos, no se reserva como en trance);
    // el evento es el pad-swell retro de la intro (lead fuera 8 compases) y el chorus
    // con foco en el lead. La fila break es de robustez (nombres de sección ajenos).
    synthwave: {
      // ARREGLO DE REFERENCIA (2026-09-08, el usuario: "¿por qué el tema de El coche fantástico
      // es más dinámico, emotivo y limpio que nuestro synthwave?"). El original son cuatro voces:
      // OSTINATO de semicorcheas que no para desde el compás 1 (el motor), colchón, UNA melodía y
      // batería seca. Segunda pasada tras oírlo ("se queda muy vacío y sin frenesí"): la primera
      // versión sacó el arp de la intro y del verso, y el arp ES el ostinato — sin él, la voz sola
      // sobre un bajo a contratiempo es vacío, no limpieza. Ahora el arp corre en todas las secciones
      // salvo el puente (su única pausa: que se note cuando vuelve) y el stab no suena nunca a la vez.
      //   intro   batería + bajo + ARP                 (el motor arranca solo)
      //   groove  batería + bajo + ARP + lead          (la voz sobre el motor: el verso)
      //   build   batería + bajo + ARP + pad + textura (crece el colchón; el lead calla para volver)
      //   peak    batería + bajo + ARP + pad + lead    (todo lo que canta; stab y textura fuera)
      //   break   pad + lead                            (el motor para: el único respiro)
      //   outro   ARP + pad                             (el motor se va apagando)
      // `fiel: true` = ni el presupuesto de cuerpo ni la curva de densidad rescatan capas aquí.
      fiel: true,
      // EL COLCHÓN VUELVE A INTRO Y GROOVE (2026-09-09, oído: "suenan un poco sosos… intro,
      // groove y build"). La austeridad del 09-08 salía del arreglo de referencia del coche
      // fantástico —cuatro voces— y dejaba la mayor parte de la canción con batería, bajo,
      // arpegio y voz: sin cama. Medido en eval:balance, el pad y la textura estaban a −36 y
      // −35 dB (ENTERRADAS) justo en las secciones donde vive el género. El pad entra ya en la
      // intro (la cama desde el compás 1; el lead sigue reservado, que ESE es el evento) y en
      // el groove vuelven pad y textura: la pared de sonido bajo la melodía. Lo que NO cambia
      // es la dramaturgia: el lead sigue entrando en el groove, el break sigue siendo del pad
      // y el stab sigue sin sonar nunca a la vez que el arp.
      // UN SOLISTA A LA VEZ (2026-09-15, el usuario: "en synthwave suenan dos leads"). La
      // pista `instrument` no estaba en este plan ni en el mapa de instrumentos del género,
      // pero SÍ compone —y con el mismo generador que el lead (ElectronicMelodyGenerator)—:
      // dos voces principales cantando a la vez, que es justo lo que se oyó. Aquí se le da
      // el sitio que le corresponde: calla donde el lead es el protagonista (groove, peak) y
      // en el break, que es del pad; habla donde el lead NO está (build y outro), como
      // contracanto. El género no la declara en su mapa, así que cuando suena lo hace con el
      // timbre por defecto: si algún día se queda, merece banco propio.
      // SOLO donde el lead manda, y no en más: apagarla también en intro la habría dejado
      // hablando en dos secciones de seis, y una pista que casi nunca suena es la antesala de
      // una pista muda (la lección de banda-muda-tras-seccion-flaca). Aquí habla en intro,
      // build y outro — las tres donde el lead NO está — y calla en groove, peak y break.
      intro: { off: ["lead", "synth_stab", "texture"], spotlight: "arp" },
      groove: { off: ["instrument", "synth_stab"], spotlight: "lead" },
      build: { off: ["synth_stab", "lead"], spotlight: "arp" },
      // EL CLÍMAX ES LO MÁS GRANDE (2026-09-24): desde que el 09-09 la textura volvió al groove, el
      // peak —que la seguía quitando— sonaba MÁS FLACO que el verso (medido, 3 canciones: groove 3,9
      // voces, peak 3,0-3,2, final 3,0). La textura se queda en el peak: la pared del verso sigue ahí
      // y encima canta todo lo demás.
      peak: { off: ["instrument", "synth_stab"], spotlight: "lead" },
      break: { off: ["instrument", "synth_stab", "arp", "texture"], spotlight: "pad" },
      outro: { off: ["lead", "synth_stab", "texture"], spotlight: "arp" },
    },
    // DARK (blueprint default: lead/pad/chords/strings; continuas lead+pad; REAL64
    // con arco completo Intro/Build/Drop/Break como edm). Atmósfera opresiva: el pad
    // es el suelo constante, las cuerdas abren el ascenso, el lead solo emerge en el
    // drop — su ausencia previa es lo que lo vuelve amenazante.
    dark: {
      fiel: true,   // Vive del colchón: su break deja el pad y calla tres, o no se distingue
      intro: { off: ["lead", "strings"], spotlight: "pad" },
      groove: { off: ["lead"], spotlight: "pad" },
      build: { off: ["pad"], spotlight: "strings" },
      break: { off: ["lead", "strings", "chords"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "lead" },
      outro: { off: ["lead", "strings"], spotlight: "pad" },
    },
    // ============ URBANOS (blueprint: melody/chords/arp/pad — OJO: el protagonista
    // se llama "melody", NO "lead"; continuas melody+chords). El beat (drums+808,
    // fuera del gate) lleva el peso: aquí se administra la voz superior. El verso
    // "pertenece" al MC virtual → la melody descansa y las teclas hacen el loop;
    // la melody entra en el hook/drop — ESA entrada es el evento del tema. ============
    // TRAP (REAL64 con arco completo Intro/Verse/Build/Drop/Break/Drop/Outro).
    // URBANOS, LOFI Y JUNGLE (2026-08-30, tercera vuelta): les quedaba el pad sin callar
    // nunca. En los urbanos el protagonismo es del chords y de la melody, así que el
    // colchón se va de las dos secciones grandes como en la familia de club. En lofi,
    // chillout y jungle el colchón ES el género —su pad protagoniza intro, break y outro—
    // y se le quita solo el peak, donde manda otro: quitarles más sería quitarles lo que
    // son, y con el pad ya sosteniendo en vez de reatacar el aplanado baja igual.
    trap: {
      intro: { off: ["melody", "arp"], spotlight: "chords" },
      groove: { off: ["melody", "pad"], spotlight: "chords" },
      build: { off: [], spotlight: "arp" },
      break: { off: ["melody", "arp"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "melody" },
      outro: { off: ["melody", "arp"], spotlight: "pad" },
    },
    // DRILL (REAL64 Verse/Chorus/Bridge, sin break — la fila break es robustez).
    drill: {
      intro: { off: ["melody", "arp"], spotlight: "chords" },
      groove: { off: ["melody", "pad"], spotlight: "chords" },
      build: { off: [], spotlight: "arp" },
      break: { off: ["melody", "arp"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "melody" },
      outro: { off: ["melody", "arp"], spotlight: "pad" },
    },
    // REGGAETON (REAL64 Verse/Chorus/Bridge, sin break): el dembow manda; el riff
    // de teclas sostiene el verso y la melody canta el hook.
    reggaeton: {
      intro: { off: ["melody", "arp"], spotlight: "chords" },
      groove: { off: ["melody", "pad"], spotlight: "chords" },
      build: { off: [], spotlight: "arp" },
      break: { off: ["melody", "arp"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "melody" },
      outro: { off: ["melody", "arp"], spotlight: "pad" },
    },
    // AFROBEATS: a diferencia de trap/drill, la melodía TEJE también el verso
    // (identidad afro: canto instrumental continuo); el contraste viene del break.
    afrobeats: {
      intro: { off: ["melody", "arp"], spotlight: "chords" },
      groove: { off: ["pad"], spotlight: "melody" },
      build: { off: [], spotlight: "arp" },
      break: { off: ["melody"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "melody" },
      outro: { off: ["melody", "arp"], spotlight: "pad" },
    },
    // HIPHOP boom-bap (REAL64 Verse/HOOK/Bridge — "hook" mapeado a peak en el
    // normalizador): el loop de teclas es el alma del verso; la melody responde
    // solo en el hook, como el scratch-chorus de un DJ.
    hiphop: {
      intro: { off: ["melody", "arp"], spotlight: "chords" },
      groove: { off: ["melody", "pad"], spotlight: "chords" },
      build: { off: [], spotlight: "arp" },
      break: { off: ["melody", "arp"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "melody" },   // los chords vuelven al pico
      outro: { off: ["melody", "arp"], spotlight: "pad" },
    },
    // ============ ATMOSFÉRICOS (blueprint: pad/keys/arp/strings; continuas
    // pad+keys). Sin lead heroico: el clímax es el groove pleno con las teclas al
    // frente (modelo deephouse); la dramaturgia es de oleada suave, no de drop. ============
    // AMBIENT: SIN plan a propósito (medido A/B eval:dramaturgia 2026-07-07): su
    // identidad ES el colchón continuo en oleadas — el plan no mejoraba la
    // respiración en vivo (0.62→0.62) y el veto en outro/break vaciaba los clips
    // de la foto final (SIN-MELODIA espurio). Su respiro real ya lo da
    // INTENTIONAL_REST + las capas de atmósfera/drone (fuera del gate).
    // LOFI (REAL64 Verse/Chorus/Bridge, sin break): las teclas polvorientas son el
    // alma — protagonizan de verso a chorus; las cuerdas solo abrigan el bridge.
    lofi: {
      intro: { off: ["arp", "strings"], spotlight: "pad" },
      // Verso = pad+keys a solas (el loop polvoriento y nada más — minimalismo
      // lofi): con solo strings vetado el A/B dio respira plana (0.60→0.60); el
      // chorus a 4 capas es ahora la subida de calidez.
      groove: { off: ["arp", "strings"], spotlight: "keys" },
      build: { off: ["arp"], spotlight: "strings" },
      break: { off: ["keys", "arp"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "keys" },
      outro: { off: ["arp", "strings"], spotlight: "pad" },
    },
    // CHILLOUT (REAL64 Theme/Variation → caen a groove: casi todo es cuerpo, y así
    // debe ser — hipnosis suave con UN respiro real en el Break).
    chillout: {
      intro: { off: ["arp", "strings"], spotlight: "pad" },
      groove: { off: ["strings"], spotlight: "keys" },
      build: { off: [], spotlight: "strings" },
      break: { off: ["keys", "arp"], spotlight: "pad" },
      peak: { off: ["pad"], spotlight: "keys" },
      outro: { off: ["arp", "strings"], spotlight: "pad" },
    },
    // MINIMAL: SIN plan a propósito — su única capa melódica gestionable es
    // synth_stab (bass_synth=core, perc=drums): vetarla = silencio melódico total.
    // Su respiración vive en las secciones Loop/Variation del REAL64 de drums.
    // TECHNO (capas: synth_stab/instrument/pad/chords — SIN lead: su drama es hipnótico, no
    // melódico; secciones REAL64: Intro/Build/Drop/Break/Build/Drop/Outro). El stab
    // percusivo es el hilo; el pad se reserva como color de build/break; el break es
    // SOLO pad filtrado = máxima tensión antes de que el kick vuelva implacable.
    // La CAMA de techno no callaba nunca (2026-08-30, último caso del barrido del pad): es
    // un colchón como los demás, y en el clímax —donde manda el stab— sobra. minimal,
    // hardtechno y gabber tienen la misma capa y se quedan como están: no tienen plan de
    // capas A PROPÓSITO (≤1 capa melódica gestionable, vetarla sería dejarlos mudos).
    // LOS HIPNÓTICOS SIN PLAN (2026-09-07 noche): hardtechno, minimal, industrial, gabber y
    // hardcore no tenían fila → su único contraste era el gesto rítmico y la rampa. Filas
    // mínimas y de su idioma: la textura/cama fuera en intro y break (es lo que hace que
    // ENTRE), el stab fuera en break y outro, y el pico completo. El machaque no se toca.
    hardtechno: {
      fiel: true,   // El corte seco antes del machaque es su dramaturgia entera
      intro: { off: ["texture", "chords", "pad"], spotlight: "synth_stab" },
      // EL PAD ENTRA YA EN EL GROOVE (2026-09-16 noche, "pinta un montón de pistas que no suenan"):
      // callado aquí, el colchón se escribía y no sonaba en media canción. Su hueco lo guardan la
      // intro y el outro; el break sigue siendo solo pad.
      // "EL TECHNO SE HA VUELTO MUY MELÓDICO" (2026-09-17, con el panel delante: en groove
      // sonaban CUATRO voces melódicas a la vez —chords 123 notas, instrument 131, pad 91,
      // texture 42— y la cuenta de capas daba 7,6 en groove y 8,7 en build). El techno se
      // sostiene con el sub, el stab y la textura; los acordes son un color, no una capa
      // permanente. Vuelven en el build, que es donde tienen sentido (y donde ya eran el
      // protagonista). El PAD se queda: callarlo aquí fue el error que se arregló el 09-16
      // ("pinta un montón de pistas que no suenan").
      groove: { off: ["chords"], spotlight: "synth_stab" },
      build: { off: [], spotlight: "chords" },
      break: { off: ["synth_stab", "chords"], spotlight: "texture" },
      peak: { off: [], spotlight: "synth_stab" },
      outro: { off: ["chords", "synth_stab"], spotlight: "texture" },
    },
    minimal: {
      fiel: true,   // Apaga UNA capa en todo el plan; si ni eso se cumple, no tiene plan
      intro: { off: ["texture"], spotlight: "synth_stab" },
      groove: { off: [], spotlight: "synth_stab" },
      build: { off: [], spotlight: "texture" },
      break: { off: ["synth_stab"], spotlight: "texture" },
      peak: { off: [], spotlight: "synth_stab" },
      outro: { off: ["synth_stab"], spotlight: "texture" },
    },
    industrial: {
      fiel: true,   // Su groove no apaga nada, así que fiel solo cambia intro, break y outro
      intro: { off: ["bass_mid", "chords"], spotlight: "synth_stab" },
      groove: { off: [], spotlight: "synth_stab" },
      build: { off: [], spotlight: "bass_mid" },
      break: { off: ["synth_stab", "bass_mid"], spotlight: "chords" },
      peak: { off: [], spotlight: "synth_stab" },
      outro: { off: ["synth_stab"], spotlight: "bass_mid" },
    },
    gabber: {
      intro: { off: ["texture"], spotlight: "synth_stab" },
      groove: { off: [], spotlight: "synth_stab" },
      build: { off: [], spotlight: "texture" },
      break: { off: ["synth_stab"], spotlight: "texture" },
      peak: { off: [], spotlight: "synth_stab" },
      outro: { off: ["synth_stab"], spotlight: "texture" },
    },
    hardcore: {
      intro: { off: ["lead"], spotlight: "synth_stab" },
      groove: { off: ["lead"], spotlight: "synth_stab" },
      build: { off: [], spotlight: "lead" },
      break: { off: ["lead"], spotlight: "synth_stab" },
      peak: { off: [], spotlight: "lead" },
      outro: { off: ["lead"], spotlight: "synth_stab" },
    },
    techno: {
      fiel: true,   // Su breakdown —fuera el comping y el stab, queda el pad— es la mitad del género
      // Solo el stab crudo sobre el kick: el arranque de warehouse.
      // `instrument` (el electro-arp) se veta aquí, en el break y en el outro: es figura de
      // fondo, y las tres secciones se definen por lo que NO suena — el arranque desnudo de
      // stab+kick, el breakdown de solo pad filtrado y el vaciado final. Sin el veto, el arp
      // sonaba en las seis y esos tres huecos dejaban de serlo.
      intro: { off: ["chords", "pad", "instrument"], spotlight: "synth_stab" },
      // Groove hipnótico stab+chords; el pad se guarda para el ascenso.
      // EL PAD ENTRA YA EN EL GROOVE (2026-09-16 noche, "pinta un montón de pistas que no suenan"):
      // callado aquí, el colchón se escribía y no sonaba en media canción. Su hueco lo guardan la
      // intro y el outro; el break sigue siendo solo pad.
      // DEMASIADO MELÓDICO (2026-09-17, oído: "suena demasiado melódico para ser techno"): el groove es
      // bombo, bajo, cama y el golpe del proceso. Acordes y pad se guardan para el build y el pico.
      groove: { off: ["chords", "pad"], spotlight: "synth_stab" },
      // Entra el pad = el suelo se abre; los chord-stabs empujan.
      build: { off: [], spotlight: "chords" },
      // Breakdown filtrado: SOLO la atmósfera. El stab se veta AQUÍ (determinista por
      // sección del clip) y no se delega en INTENTIONAL_REST, que mira la fase macro
      // ACTUAL y no siempre coincide con la sección Break del REAL64 (medido: el stab
      // seguía sonando en el break → sin contraste antes de que el kick vuelva).
      // EL BREAK SE VACÍA DE VERDAD (2026-09-15): callaba tres y la ficha daba casi tantas
      // voces en el break como en el pico. Cae también la cama; queda el pad sobre el sub y la
      // batería. `bass_mid` NO se pone aquí aunque apetezca: los bajos no pasan por el gate
      // del plan (comprobado con isAutoDjMelodicTrackId) y sería configuración muerta.
      break: { off: ["chords", "synth_stab", "instrument", "texture"], spotlight: "pad" },
      // El pico suma, no resta: la cama sigue debajo (antes callaba justo donde más falta hacía).
      peak: { off: [], spotlight: "synth_stab" },
      outro: { off: ["chords", "synth_stab", "instrument"], spotlight: "pad" },
    },
  });
})();
