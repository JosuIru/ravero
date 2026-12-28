/**
 * Batería REAL por samples (CC0, VCSL) — opcional, sustituye a la batería sintetizada
 * (DrumSynthEngine) pieza a pieza cuando hay sample cargado.
 *
 * Por qué: toda la percusión era sintetizada; un kit acústico real (kick/snare/hihat/
 * crash) suena mucho más natural en géneros de banda. Esto NO toca el motor synth: se
 * engancha al PRINCIPIO de triggerDrumSound y, si hay sample real para esa pieza y está
 * activado, lo reproduce al drumsBus (misma cadena de mezcla) en vez del synth. Si no hay
 * sample para una pieza (p.ej. ride), cae al synth como siempre.
 *
 * Carga perezosa: loadRealDrumKit() baja+decodifica los wav una vez. window.enableRealDrums()
 * para activar/cargar; state.realDrumsEnabled controla el uso en vivo.
 */
(function() {
  'use strict';
  // La sala de la caja gated (synthwave y familia): una por contexto y destino, compartida.
  const salasGated = new WeakMap(); // ctx → Map(destino → { convolver, puerta })
  function salaGatedPara(ctx, destino) {
    let porDestino = salasGated.get(ctx);
    if (!porDestino) { porDestino = new Map(); salasGated.set(ctx, porDestino); }
    let sala = porDestino.get(destino);
    if (!sala) {
      const convolver = ctx.createConvolver();
      convolver.normalize = true;
      convolver.buffer = window.__impulsoGated;
      const puerta = ctx.createGain();
      puerta.gain.value = 0.0001;
      convolver.connect(puerta);
      puerta.connect(destino);
      sala = { convolver, puerta };
      porDestino.set(destino, sala);
    }
    return sala;
  }

  // pieza -> ARRAY de AudioBuffers (variantes round-robin; los kits de 1 sample por
  // pieza son arrays de 1). Kit ACÚSTICO (jazz/blues/pop/world), ROCK e INDUSTRIAL.
  const realDrumBuffers = {};
  const rockDrumBuffers = {};
  const industrialDrumBuffers = {};
  const clubDrumBuffers = {};
  const brushDrumBuffers = {};
  let kitLoading = false;
  let kitLoaded = false;

  const KIT_DIR = "assets/multisamples/ready-lite/drumkit";        // Virtuosity acústico (velocity)
  const ROCK_KIT_DIR = "assets/multisamples/ready-lite/drumkit-rock"; // Unruly Drums (CC0, punchy, velocity)
  // Kit de ESCOBILLAS de jazz (Unruly CC0): snare con escobilla + barrido "stir",
  // hi-hat/ride/crash de escobilla. El sonido icónico del jazz suave (sustituye al
  // acústico de baquetas en jazz/bossanova).
  const BRUSH_KIT_DIR = "assets/multisamples/ready-lite/drumkit-brush";
  // Kit INDUSTRIAL de METAL REAL (VCSL CC0): snare=YUNQUE (3 golpes), ride=BRAKE DRUM
  // (2), crash=GONG. kick/hihat NO tienen archivo a propósito → siguen synth
  // (industrialkick distorsionado + chains, que sí son idiomáticos). Esto es lo que
  // hace sonar "industrial" de verdad: chapa golpeada, no solo synth con drive.
  const INDUSTRIAL_KIT_DIR = "assets/multisamples/ready-lite/drumkit-industrial";
  // KIT DE CLUB (2026-09-09, frente 6 "sonido actual"): palmada con cola de reverb, charles
  // metálico en capas, ride y crash, sintetizados OFFLINE con procesado que en directo no nos
  // podemos permitir (scripts/build/generar-kit-club.py, licencia propia). HÍBRIDO: el bombo
  // sigue siendo el sintético (lleva el pump y kick-character); el resto va a muestra.
  const CLUB_KIT_DIR = "assets/multisamples/ready-lite/drumkit-club";
  // LA 909 DEL HOUSE (2026-10-13, usuario: house y deephouse «mucho más rústicos que lo que se escucha por ahí»).
  // El charles metálico, la palmada y la caja de una 909 no salen de ruido filtrado: golpes de la 909 de un Roland
  // JD-Xi, CC0 (GRD-music, Freesound pack 23395), fabricados con scripts/build/generar-kit-909.py al mismo formato
  // y nivel que el kit de club. Pisa SOLO sus piezas (charles cerrado, palmada y caja: ver KIT_909_PIEZAS) sobre el kit de club,
  // y solo en house y deephouse: el bombo sigue sintético (bombeo y carácter) y el ride es el de club.
  // Knob: window.KIT_909_HOUSE = false.
  const KIT_909_DIR = "assets/multisamples/ready-lite/drumkit-909";
  // Sin crash ni charles abierto (2026-10-13, usuario: «agudos ahogados… solo algunos agudos»). Medido pieza a pieza
  // contra el club: el crash de esta 909 trae 14 dB menos de aire (6-16 kHz) y el abierto 5 dB menos; el cerrado, en
  // cambio, +2 dB de aire y +5 de presencia. Se queda lo mejor de cada kit: cerrado, palmada y caja de la 909; crash y
  // abierto del club. Los archivos de la 909 siguen en drumkit-909 por si un día se quieren.
  const KIT_909_PIEZAS = ["hihat", "clap", "snare"];
  const KIT_909_GENEROS = new Set(["house", "deephouse"]);
  // TECHNO Y TRANCE (2026-10-15, usuario: «van mejorando, pero ¿aún les falta algo?»). La 909 es LA máquina de los
  // dos —el charles de techno y la palmada de trance salen de ella— y en house fue de lo que más se notó (oído ✓).
  // Seguían con el kit de club fabricado. Mismas piezas que house. Knob propio: window.KIT_909_CLUB_RESTO = false.
  // (KIT_909_GENEROS sigue siendo solo house y deep: es también la lista de las caras «sintéticas» que pasan a la 909.)
  const KIT_909_RESTO_DEL_CLUB = new Set(["techno", "trance"]);
  function quiere909(genero) {
    if (window.KIT_909_HOUSE === false) return false;
    if (KIT_909_GENEROS.has(genero)) return true;
    return KIT_909_RESTO_DEL_CLUB.has(genero) && window.KIT_909_CLUB_RESTO !== false;
  }
  const kit909Buffers = {};
  let clubCon909 = null;
  function kitDeClubDelGenero(genero) {
    if (!quiere909(genero) || !Object.keys(kit909Buffers).length) return clubDrumBuffers;
    // Se rehace si el de club ganó piezas después (carga diferida en móvil).
    if (!clubCon909 || clubCon909.__piezasDeClub !== Object.keys(clubDrumBuffers).length) {
      clubCon909 = Object.assign({}, clubDrumBuffers, kit909Buffers);
      Object.defineProperty(clubCon909, "__piezasDeClub", { value: Object.keys(clubDrumBuffers).length, enumerable: false });
    }
    return clubCon909;
  }
  // KITS DE MUNDO POR SÍNTESIS MODAL (2026-09-09, frente 5 del plan de síntesis). El hueco
  // medido: flamenco pide cajón y palmas, indio tabla, celta bodhrán, balcánico tapan y árabe
  // riq — y ninguno tenía banco: TODOS sonaban con el bombo y la caja del kit acústico
  // occidental reafinados, que es de dónde viene el "aire de máquina" de su base. Se fabrican
  // offline por modos de membrana (scripts/build/generar-percusion-modal.py, licencia propia),
  // con las mismas 3 bandas × 2 rr y los mismos nombres de pieza: cero código de carga nuevo.
  // CADA KIT DECLARA LO QUE TIENE (2026-09-09, consola del usuario en el hosting: cascada de
  // 404 —crash, ride, clap, hihat-open— por cada kit modal). El bucle de carga pedía a todos
  // las ocho KIT_PIECES más la palmada, y estos kits son una membrana: tienen golpe grave,
  // golpe agudo y poco más. Un platillo de bronce no existe en un cajón ni en una tabla, así
  // que no es que falte el fichero: es que no debe existir.
  //
  // El comentario de la carga daba por hecho que pedir de más era inocuo ("devuelve [] sin
  // pedir nada raro"), y no lo es: cada pieza ausente son dos fetch (dos round-robin) que
  // acaban en 404 —unos sesenta por sesión—, ruido que tapa los errores de verdad en consola
  // y retrasa el arranque de los kits que sí están. Verificado contra el disco pieza a pieza.
  const KITS_MODALES = {
    flamenco: { dir: "assets/multisamples/ready-lite/drumkit-flamenco", generos: ["flamenco"], piezas: ["kick", "snare", "hihat", "hihat-open", "clap"], buffers: {} },
    tabla: { dir: "assets/multisamples/ready-lite/drumkit-tabla", generos: ["indian", "asiandub"], piezas: ["kick", "snare", "hihat", "hihat-open"], buffers: {} },
    bodhran: { dir: "assets/multisamples/ready-lite/drumkit-bodhran", generos: ["celtic", "medieval"], piezas: ["kick", "snare", "hihat", "hihat-open"], buffers: {} },
    tapan: { dir: "assets/multisamples/ready-lite/drumkit-tapan", generos: ["balkan", "balkanbeats"], piezas: ["kick", "snare", "hihat"], buffers: {} },
    riq: { dir: "assets/multisamples/ready-lite/drumkit-riq", generos: ["arabic"], piezas: ["kick", "snare", "hihat", "hihat-open"], buffers: {} },
  };
  const GENERO_A_KIT_MODAL = new Map();
  for (const [nombre, kit] of Object.entries(KITS_MODALES)) {
    for (const g of kit.generos) GENERO_A_KIT_MODAL.set(g, nombre);
  }
  function kitModalDe(genero) {
    if (window.KITS_MODALES === false) return null;
    const nombre = GENERO_A_KIT_MODAL.get(String(genero || "").toLowerCase());
    if (!nombre) return null;
    const kit = KITS_MODALES[nombre];
    return Object.keys(kit.buffers).length > 0 ? kit.buffers : null;
  }
  // tom-hi/tom-lo: piezas reales solo en el acústico (Virtuosity). Rock/brush/industrial
  // no las traen → loadVelocityLayers devuelve [] y los toms caen al synth.
  const KIT_PIECES = ["kick", "snare", "hihat", "hihat-open", "crash", "ride", "tom-hi", "tom-lo"];
  // Variantes por pieza del kit industrial (round-robin → un yunque real nunca
  // suena dos veces igual; clave anti-"mecánico").
  const INDUSTRIAL_VARIANTS = { snare: 3, ride: 2, crash: 1 };

  // Géneros que usan el kit de ROCK punchy (en vez del acústico orquestal, que sonaba
  // flojo en estos). El resto de géneros de banda (jazz/blues/funk/pop/world) usan el kit
  // acústico.
  const ROCK_KIT_GENRES = new Set([
    "rock", "metal", "punk", "hardrock", "grunge", "funkrock",
    // JUNGLE: usa batería REAL (no está en SYNTH_DRUM_GENRES) pero con el kit acústico ORQUESTAL
    // suave → sonaba limpio/flojo, "no a break". El amen es una batería SECA y PUNCHY: el kit de
    // rock Unruly (CC0) es lo más cercano a un break real sin samples nuevos. Con los ghost snares
    // densos + rolls (apply-snare-ghost/schedule-note) el break ya suena crudo y picado.
    "jungle",
  ]);
  // Géneros con percusión METÁLICA real encima del motor synth.
  const INDUSTRIAL_KIT_GENRES = new Set(["industrial", "dark"]);
  // Géneros con el kit de club híbrido (knob KIT_DE_CLUB=false vuelve a la batería sintética).
  // synthwave fuera (09-09, oído: "en otros géneros canta demasiado"): tiene su caja con puerta.
  // TECHNO añadido (2026-09-20, "el techno suena cutre"): era el ÚNICO género de club fuera de
  // este set, así que su caja, charles, crash y palmada salían del motor synth mientras house y
  // techhouse —sus vecinos— llevaban el kit muestreado. El BOMBO NO cambia: el kit de club no
  // trae kick (realDrumPieceForSound devuelve null para 'kick' aquí) y sigue siendo sintético con
  // su pump y su carácter (ahora con la cola correcta, ver drum-synth-processor.js).
  const CLUB_KIT_GENRES = new Set(["house", "deephouse", "techhouse", "trance", "edm", "breakbeat", "techno"]);
  // Recorte por género y pieza del kit de club (oído 09-09): la palmada con cola es la seña de
  // house/edm y en el resto va detrás. 1 = tal cual.
  const CLUB_TRIM_POR_GENERO = {
    deephouse: { clap: 0.55, snare: 0.7, "hihat-open": 0.8 },
    techhouse: { clap: 0.7 },
    trance: { clap: 0.8 },
    breakbeat: { clap: 0.75 },
    fusion: { clap: 0.75 },
  };
  // KIT DE BIG BEAT para fusión (2026-09-09, "¿cómo ves fusión con lo aprendido hoy?"): el big beat
  // vive de BREAKS sampleados (el big beat de rave y el psicodélico) y fusión llevaba batería sintética.
  // Híbrido: caja, charles, ride y crash del kit de ROCK (Unruly, el mismo que da el amen de jungle),
  // la palmada con cola del kit de club, y el bombo sintético (pump y carácter).
  let bigBeatKit = null;
  const ultimoGolpeDeMano = { snare: NaN, clap: NaN };
  // `sinEsperarlo`: basta con que el estilo lo pida, aunque sus muestras no estén bajadas (ver realDrumsActiveNow).
  function kitDeBigBeatActivo(genero, sinEsperarlo = false) {
    return (String(genero || "").toLowerCase() === "fusion") && !kitDeLaCara()
      && (sinEsperarlo || Object.keys(rockDrumBuffers).length > 0);
  }
  function bigBeatBuffers() {
    if (!bigBeatKit || bigBeatKit.__rock !== rockDrumBuffers.snare || bigBeatKit.__club !== clubDrumBuffers.clap) {
      bigBeatKit = Object.assign({}, rockDrumBuffers, clubDrumBuffers.clap ? { clap: clubDrumBuffers.clap } : {});
      bigBeatKit.__rock = rockDrumBuffers.snare; bigBeatKit.__club = clubDrumBuffers.clap;
    }
    return bigBeatKit;
  }
  window.kitDeBigBeatActivo = kitDeBigBeatActivo;   // lo consulta trigger-snare (capa de palmada del big beat)
  // ── EL KIT DE MUESTRAS LO ELIGE LA CARA (2026-10-05) ─────────────────────────────────────────
  // Usuario: "en techno todas las canciones son iguales, aunque cambie la cara" y "¿y el ritmo?".
  // Medido en 70 géneros × 6 canciones: el kit era el mismo en 55. El kit sintético ya seguía a la
  // cara (KIT_POR_RECETA), pero en los géneros de club solo obedecía el BOMBO —caja, charles,
  // palmada y platos salen de este kit de muestras— y en los de banda el kit lo fijaba el género.
  // Aquí la cara (`género:cara`) puede pedir otro kit de muestras, o `sintetico` para que suenen sus
  // presets. En los géneros electrónicos el bombo sigue sintético (pump y carácter de club). Si el kit
  // pedido no ha cargado (móvil: secundarios diferidos 15 s), sigue el de siempre: nunca enmudece.
  // Kits por oído, PENDIENTES DE OÍR. Knob: window.KIT_REAL_POR_CARA = false.
  // Las caras de club con la máquina entera (12-10). Aparte porque velocidadDeKitDeClub les aplica la regla del kit de
  // club «caja y palmada no se suman»: sin ella la caja salía a tope encima de la palmada (medido 12-11 en goa oldschool
  // y acid house: el agudo del 2 y el 4, 7-10 dB sobre el charles abierto; en las grabaciones queda 5-8 dB por debajo).
  const MAQUINAS_EN_EL_CLUB = {
    'techno:hipnotico': '909', 'techno:warehouse': '909', 'techno:deep-dub': '808',
    'acid:acid-house': '909', 'acid:jack-track': '909',
    'goa:oldschool': '909', 'psytrance:progressive': '909', 'gabber:rave': '909',
    'minimal:dub-minimal': '808', 'edm:future': '808', 'edm:future-bass': '808',
  };
  const KITS_DE_MUESTRAS_POR_CARA = {
    // TECHNO: tres familias en vez de una. Club para la pista grande, chapa industrial para las
    // caras duras, y la máquina sintética (con el kit de KIT_POR_RECETA) para las hipnóticas.
    'fusion:electro-rage': 'sintetico',   // 11-01: que suene el 909 de su fila, no un kit de muestras
    'fusion:raiz-tribal': 'sintetico',    // 12-27: igual
    // (12-10: las tres pasan a su máquina entera —909 y 808—, más abajo en LAS MÁQUINAS DE LA MAKINA EN EL CLUB.)
    'techno:industrial-push': 'industrial', 'techno:bunker': 'industrial',
    // INDUSTRIAL (2026-10-31): las de secuencia, con máquina; las de nave se quedan con el yunque del género.
    'industrial:machine-techno': 'sintetico', 'industrial:ebm': 'sintetico',
    // BANDA: el criterio de un estudio. Escobillas en lo lento e íntimo, el kit acústico (más fino que
    // el de rock) en las caras de canción, el de rock en las que empujan, y club o máquina en las
    // caras de baile o de caja de ritmos. La cara que no aparece se queda con el kit de su género.
    'rock:power-balada': 'acustico', 'rock:blues-rock': 'acustico', 'rock:indie': 'acustico', 'rock:powerpop': 'acustico',
    // hardrock (2026-10-29) ya no tiene power-balada, blues-rock, indie ni powerpop: sus seis caras son de
    // baquetas y suenan todas con el kit de rock del género; lo que las separa es el esqueleto (drumVariant).
    'punk:post-punk': 'acustico', 'punk:dirge': 'acustico',
    'funkrock:slow-burn': 'acustico', 'funkrock:fiesta-funk': 'acustico',
    'grunge:melancolico': 'acustico',
    'blues:chicago': 'rock', 'blues:boogie': 'rock', 'blues:slow-blues': 'escobillas', 'blues:delta': 'escobillas',
    'jazz:bebop': 'acustico', 'jazz:blues-shuffle': 'acustico', 'jazz:modal': 'acustico',
    'funk:pfunk': 'rock', 'funk:disco-funk': 'club',
    'soul:deep-soul': 'escobillas', 'soul:neo-soul': 'escobillas', 'soul:memphis': 'rock',
    'reggae:dancehall': 'sintetico',
    'ska:ska-punk': 'rock', 'ska:two-tone': 'rock', 'ska:ska-jazz': 'escobillas',
    'pop:balada': 'escobillas', 'pop:indie': 'rock', 'pop:dance': 'club', 'pop:synthpop': 'sintetico',
    'bossanova:samba-jazz': 'acustico', 'bossanova:tropicalia': 'acustico',
    'gospel:shout': 'rock', 'gospel:balada-hammond': 'escobillas',
    'country:balada-carretera': 'escobillas', 'country:bluegrass': 'escobillas', 'country:outlaw': 'rock',
    'rnb:quiet-storm': 'escobillas',
    // ELECTRÓNICOS: los breaks muestreados donde el idioma los pide (big beat, liquid, boom bap, jungle
    // atmosférico), la chapa en las caras duras, y fuera del kit de club las caras de máquina, que
    // llevan su kit sintético en KIT_POR_RECETA (genre-drum-presets). El bombo sigue sintético.
    'breakbeat:bigbeat': 'rock', 'breakbeat:funky': 'acustico', 'breakbeat:oldskool': 'rock',
    'drumandbass:liquid': 'rock', 'drumandbass:jungle': 'rock',
    'jungle:atmospheric': 'acustico', 'jungle:techstep': 'sintetico', 'jungle:darkside': 'industrial',
    'hiphop:boom-bap': 'acustico', 'hiphop:jazzy': 'escobillas', 'hiphop:soul': 'acustico',
    'reggaeton:cumbiaton': 'acustico', 'afrobeats:highlife': 'acustico',
    'edm:hardstyle': 'industrial',
    'deephouse:organic': 'acustico', 'deephouse:lofi-deep': 'escobillas', 'deephouse:sotano': 'sintetico', 'deephouse:dubby': 'sintetico',
    'techhouse:tech-oscuro': 'industrial', 'techhouse:micro': 'sintetico',
    'house:deep': 'sintetico', 'house:disco-house': 'acustico',
    // DISCO (2026-10-29, caras propias): batería de BANDA en las de orquesta (el charles de la orquesta de
    // Filadelfia, la de Salsoul), la del rock —seca y con pegada— en el disco-funk de bolsillo seco,
    // el club en Munich (bombo de máquina, platos de muestra) y la caja de ritmos en la cósmica.
    'disco:philadelphia': 'acustico', 'disco:salsoul': 'acustico', 'disco:funk-chic': 'rock',
    'disco:cosmica': 'sintetico',
    // LOFI (2026-10-29): el break de vinilo de muestra en las de boom-bap y escobillas en las de noche.
    'lofi:boom-bap-lento': 'acustico', 'lofi:jazzhop': 'acustico', 'lofi:cinta-pianet': 'acustico', 'lofi:chillhop-guitarra': 'acustico',
    'lofi:rhodes-nocturno': 'escobillas', 'lofi:lluvia': 'escobillas',
    'trance:progressive': 'sintetico', 'trance:dream': 'sintetico',
    // FUSIÓN (2026-10-29): el crossover es una banda — caja, charles y platos del kit de rock en vez de los del club de su base.
    'fusion:crossover-rage': 'sintetico',   // 12-28: ya no es una banda; que suene su fila de máquina
    // ASIANDUB (2026-11-08, el usuario: «aún las veo un poco bajas de electrónica»). La capa de tabla del género
    // (asiandub-hand-percussion, 08-13) se escribió para tocar SU ciclo encima de la batería electrónica, «como un
    // tablista invitado»; el 09-09 los kits de mundo metieron asiandub en el de tabla y desde entonces la tabla
    // sustituía también al bombo, la caja y el charles: tabla sobre tabla, sin máquina. Las caras de baile vuelven a la
    // máquina de club con la tabla encima; las íntimas (meditación, raga-dub, koto-dub, oan), templo y tabla-step —la
    // tabla ES la cara— siguen con el kit de tabla.
    'asiandub:steppers': 'club', 'asiandub:bazar': 'club', 'asiandub:bhangra-dub': 'club',
    'asiandub:pagoda': 'club', 'asiandub:tabla-jungle': 'club',
    // LAS MÁQUINAS ENTERAS (2026-11-23, el usuario: «conoces las Roland?… dale a tope»). Hasta hoy una cara de caja de
    // ritmos solo podía pedir 'sintetico' (los presets del motor) o el club. Ahora pide la máquina de su idioma, entera
    // (maquinas-de-ritmo.js): la CR-78 —el «tic» y el «bom» frágiles— en las caras íntimas de máquina; la 707 —muestra
    // de pocos bits, caja seca, palmada brillante— en el house de Chicago y el italo; la 808 entera en el electro y el
    // slow jam. En los géneros de club el bombo sigue sintético (pump y carácter), como con los demás kits.
    'pop:nocturno': 'cr78', 'synthwave:vhs-ballad': 'cr78', 'chillout:balearic': 'cr78',
    'house:classic': '707', 'house:jackin': '707', 'synthwave:italo-disco': '707', 'disco:eurodisco': '707',
    'rnb:slow-jam': '808', 'breakbeat:electro': '808',
    // La 606 con su 303 (11-23, segunda tanda): charles finos y caja seca en el acid que gira, el hondo y el braindance.
    'acid:squelch-hipnotico': '606', 'acid:deep-acid': '606', 'acid:braindance': '606',
    // RAGGAMUFFIN (2026-12-22): el género de caja de ritmos sonaba en todas sus caras con los presets del motor. La del
    // preset de teclado (CR-78, lo más cercano al Casio), la digital de los 80 (707), la de fiesta (909, palmada) y la 808
    // en trap y afro. Consciente vuelve a la batería tocada. El bombo sigue sintético (SYNTH_DRUM_GENRES).
    'raggamuffin:slengteng': 'cr78', 'raggamuffin:gunman': '707', 'raggamuffin:digital-lovers': '707',
    'raggamuffin:digitalroots': '707', 'raggamuffin:dubwise': '707', 'raggamuffin:soundsystem': '707',
    'raggamuffin:bashment': '909', 'raggamuffin:singjay': '909', 'raggamuffin:dancehall-trap': '808',
    'raggamuffin:afro-dancehall': '808', 'raggamuffin:consciente': 'acustico',
    // LAS MÁQUINAS DE LA MAKINA EN EL CLUB (2026-12-10, el usuario: «¿los instrumentos de Makina del mando se usan en
    // goa, acid, psytrance, techno y demás géneros de club que encajen?… dale, hazlo todo»). La 909 y la 727 del mando
    // no sonaban en ninguna canción, y estas caras tocaban su «909»/«808» con los presets de ruido filtrado del motor.
    // Ahora llevan la máquina entera: charles, abierto, caja, palmada, platos y toms. El bombo sigue sintético, con el
    // carácter de su cara. La 727 no es un kit: es la percusión que se añade encima (percusion-727.js).
    ...MAQUINAS_EN_EL_CLUB,
  };
  const BUFFERS_POR_KIT = {
    acustico: () => realDrumBuffers, rock: () => rockDrumBuffers, escobillas: () => brushDrumBuffers,
    industrial: () => industrialDrumBuffers, club: () => clubDrumBuffers,
    // Las máquinas enteras: sus buffers los tiene MaquinasDeRitmo (vacío hasta que cargan: suena el de siempre).
    cr78: () => bufferDeMaquina("cr78"), 707: () => bufferDeMaquina("707"), 808: () => bufferDeMaquina("808"),
    606: () => bufferDeMaquina("606"), 909: () => bufferDeMaquina("909"),
  };
  const KITS_DE_MAQUINA = new Set(["cr78", "707", "808", "606", "909"]);
  const SIN_PIEZAS = Object.freeze({});
  function bufferDeMaquina(maquina) {
    return (window.MaquinasDeRitmo && window.MaquinasDeRitmo.buffersDelKit(maquina)) || SIN_PIEZAS;
  }
  function kitDeLaCara() {
    if (window.KIT_REAL_POR_CARA === false || typeof window.getActiveSongRecipe !== "function") return "";
    try {
      const receta = window.getActiveSongRecipe();
      const genero = (typeof state !== "undefined" && state) ? String(state.autoComposerGenre || "").toLowerCase() : "";
      // El kit de muestras lo trae la base de ESTA canción (bases-por-cancion.js: techno 12-16, resto del club 12-17).
      const baseDeLaCancion = window.BasesPorCancion ? window.BasesPorCancion.deLaCancion(genero) : null;
      const pedido = (baseDeLaCancion && baseDeLaCancion.kitReal)
        || (receta && KITS_DE_MUESTRAS_POR_CARA[genero + ":" + String(receta.name || "").toLowerCase()]) || "";
      // LAS CARAS «SINTÉTICAS» DE HOUSE Y DEEP SE PASAN A LA 909 (2026-10-14). house:deep, deephouse:sotano y
      // deephouse:dubby pedían 'sintetico' = los presets 808 fabricados (charles '808closed', palmada 'reverb'), el
      // mismo kit de ruido filtrado que el usuario llamó «rústico». Se pidieron así el 10-05 porque no había otra
      // máquina; ahora la hay. Con '' caen al kit de club con la 909 encima (kitDeClubDelGenero); el bombo sigue
      // sintético y con el carácter de su cara. Knob: window.KIT_909_EN_CARAS_SINTETICAS = false.
      if (pedido === "sintetico" && KIT_909_GENEROS.has(genero) && window.KIT_909_EN_CARAS_SINTETICAS !== false
        && window.KIT_909_HOUSE !== false) return "";
      return pedido;
    } catch (error) { window.RedDeFallos?.avisar(error, 'kit de la cara'); return ""; }
  }
  // Los buffers del kit que pide la cara, o null si no pide ninguno de muestras o aún no cargó.
  function buffersDeLaCara() {
    const fabrica = BUFFERS_POR_KIT[kitDeLaCara()];
    const buffers = fabrica ? fabrica() : null;
    return buffers && Object.keys(buffers).length > 0 ? buffers : null;
  }
  function kitDeClubActivo(genero, sinEsperarlo = false) {
    const pedidoPorLaCara = kitDeLaCara();
    if (pedidoPorLaCara && (pedidoPorLaCara === "sintetico" || buffersDeLaCara())) {
      return pedidoPorLaCara === "club" && window.KIT_DE_CLUB !== false;
    }
    return window.KIT_DE_CLUB !== false && CLUB_KIT_GENRES.has(String(genero || "").toLowerCase())
      && (sinEsperarlo || Object.keys(clubDrumBuffers).length > 0);
  }
  // Géneros con ESCOBILLAS: jazz suave y bossanova (el barrido de escobilla ES su
  // sonido). El jazz remapea además hi-hat→ride (ver realDrumPieceForSound) → el
  // ride de escobilla queda de protagonista, como en un trío de jazz real.
  // acustico AÑADIDO (2026-08-25, diagnóstico del 36/100 en excelencia — percusión 16):
  // la batería de un cantautor son ESCOBILLAS, no baquetas; el kit brush es exactamente
  // su sonido y el género era el único acústico de canción sin él.
  // gypsyswing AÑADIDO (2026-09-29, «no suena a manouche»): el batería de un grupo manouche
  // toca con escobillas (cuando hay batería: la percusión la lleva la pompe). Sus propias
  // tablas ya lo decían —drum-phase-mask «kit de escobillas», kick-character «casi no hay
  // bombo»— pero sonaba el kit acústico de baquetas. (Knob KIT_ESCOBILLAS_GITANO inlineado el 2026-10-24.)
  const BRUSH_KIT_GENRES = new Set(["jazz", "bossanova", "acustico", "gypsyswing"]);

  // AFINACIÓN DE CAJA POR GÉNERO (07-24): ~15 géneros de banda acústica comparten el
  // MISMO sample de caja (realDrumBuffers) → "siempre suena la misma caja / el mismo
  // ritmo" al rotar en radio. Un baterista real afina la caja según el estilo: reggae
  // fofa y grave, latin como timbal (aguda y seca), funk tirante, celta/folk marchosa.
  // Desplazamos el pitch de la CAJA (semitonos → playbackRate) para darle carácter propio
  // sin samples nuevos. Solo la caja (snare/rimshot/sidestick, que mapean a "snare"); el
  // kick lo dejamos estable porque ES el pulso. Rango contenido (±2.5) para que una caja
  // no se convierta en tom. Reversión: window.DRUM_SNARE_TUNE_BY_GENRE = false (o un objeto
  // propio que reemplaza la tabla).
  const SNARE_TUNE_BY_GENRE_DEFAULT = {
    // graves y fofas (one-drop, dub): la caja "cae"
    reggae: -2, ska: -1.5, dub: -2, raggamuffin: -2, dancehall: -1.5, reggaeton: -1.5,
    // agudas y secas (timbal/tumbadora, caja brasileña)
    latin: 2, salsa: 2.2, bossanova: 1, samba: 1.8, cumbia: 1.5, afrobeats: 1,
    // tirantes (funk/soul/disco): caja afinada arriba, corta
    funk: 1.2, soul: 0.8, disco: 1, funkrock: 0.8,
    // marchosas y secas (folk de banda): caja de marcha, algo grave
    celta: -1, celtic: -1, folk: -0.8, folkrock: -0.6, bluegrass: -0.5, country: -0.6,
    // gitano/balcánico: caja chasqueante
    // gypsyswing: con escobillas (29-09) la caja no chasquea: afinada como la del jazz.
    gypsyswing: 0.3, balkan: 1.4, balkanbeats: 1.4,
    flamenco: 0.5, world: 0.6, blues: -0.4, jazz: 0.3, pop: 0, acustico: -0.5,   // caja blanda y algo grave, de escobillas
    // ── Añadidos 2026-07-28 (F2/F3 del plan) ──
    // En estas músicas la pista "snare" no toca una caja de batería: representa el
    // parche agudo del instrumento de mano que hace ese papel. Afinarla como una caja
    // de rock es justo lo que las delata como MIDI genérico.
    arabic: 2.2,        // el tak del riq/darbuka: agudo, seco, chasqueante
    indian: 2,          // tabla — el "tin" y el "na" son de los golpes más agudos que hay
    medieval: 0.8,      // nakers y tambor de marco: secos, de parche tenso, sin bordón
    nativeamerican: -1.5, // tambor grande de marco: grave y con cuerpo
    asiandub: -1.8,     // hereda del dub: la caja cae
    jungle: 1,          // el break acelerado pide caja tirante para que corte
    // rock (usan su propio kit, pero el matiz de afinación les da personalidad)
    rock: 0.6, metal: 1, punk: 1.2, grunge: 0.4, hardrock: 0.8,
  };

  // EL BOMBO POR GÉNERO Y POR CANCIÓN (2026-08-28, "los kicks muy genéricos"): los
  // ~15 géneros de banda comparten UNA muestra de bombo — con el humanize de ±2.5% como
  // única diferencia, todos los temas pegan el mismo kick. Gemelo de la caja: afinación
  // de CARÁCTER por género (metal gordo y grave, punk seco arriba) + una desviación POR
  // CANCIÓN (determinista, ±0.7 st) — cada tema afina su bombo, como cambia de caja.
  // Reversión: window.DRUM_KICK_TUNE_BY_GENRE = false (o un objeto propio).
  const KICK_TUNE_BY_GENRE_DEFAULT = {
    metal: -2, hardrock: -1.2, doom: -2.5, grunge: -0.8, punk: 1.2, rock: -0.4,
    funkrock: 0.5, funk: 0.4, soul: -0.3, blues: -0.6, country: 0.3, jazz: -0.8,
    reggae: -1.5, ska: -0.5, celtic: -1, latin: 0.8, salsa: 1, pop: 0, acustico: -0.6,
  };
  function kickTuneForGenre() {
    if (window.DRUM_KICK_TUNE_BY_GENRE === false) return 0;
    const tabla = (window.DRUM_KICK_TUNE_BY_GENRE && typeof window.DRUM_KICK_TUNE_BY_GENRE === "object")
      ? window.DRUM_KICK_TUNE_BY_GENRE : KICK_TUNE_BY_GENRE_DEFAULT;
    const genero = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
    const base = Number(tabla[genero]) || 0;
    // La toma de ESTA canción: desviación determinista ±0.7 st (semilla por songCounter).
    const cancion = Math.abs(Math.round(Number((typeof state !== "undefined" && state && state.autoComposerSongCounter) || 0)));
    const semilla = ((cancion + 7) * 2654435761) >>> 0;
    const porCancion = (((semilla >>> 9) % 141) / 100 - 0.7);   // >>> sin signo: con >> el resto salía negativo y el bombo bajaba hasta −2,1 st
    return base + porCancion;
  }

  // Semitonos de afinación de la caja para el género vivo (0 si desactivado o no listado).
  function snareTuneForGenre() {
    if (window.DRUM_SNARE_TUNE_BY_GENRE === false) return 0;
    const tabla = (window.DRUM_SNARE_TUNE_BY_GENRE && typeof window.DRUM_SNARE_TUNE_BY_GENRE === "object")
      ? window.DRUM_SNARE_TUNE_BY_GENRE
      : SNARE_TUNE_BY_GENRE_DEFAULT;
    const generoVivo = (typeof state !== "undefined" && state) ? String(state.autoComposerGenre || "").toLowerCase() : "";
    return Number.isFinite(tabla[generoVivo]) ? tabla[generoVivo] : 0;
  }

  // Devuelve el set de buffers del kit que toca según el género.
  // El género cuyo kit de muestras suena: en fusión, el de la base de la cara (fusion-material-de-la-base.js).
  function generoDelKitDeMuestras(genero) {
    const generoPedido = String(genero || "").toLowerCase();
    return window.MaterialDeLaBase ? window.MaterialDeLaBase.generoDelKit(generoPedido) : generoPedido;
  }
  function activeKitBuffers() {
    const g = generoDelKitDeMuestras((typeof state !== "undefined" && state) ? state.autoComposerGenre : "");
    const kitPedidoPorLaCara = buffersDeLaCara();
    if (kitPedidoPorLaCara) return kitPedidoPorLaCara;
    if (BRUSH_KIT_GENRES.has(g)
        && Object.keys(brushDrumBuffers).length > 0) return brushDrumBuffers;
    // BLUES por VARIANTE de canción (07-20): el blues lento y el train beat se tocan
    // con ESCOBILLAS en la realidad; el shuffle clásico, con baquetas. La variante de
    // esqueleto (BAND_DRUM_VARIANTS, elegida por canción) decide también el kit →
    // patrón y timbre cambian JUNTOS, una cara rítmica coherente por canción.
    if (g === "blues" && Object.keys(brushDrumBuffers).length > 0) {
      const varianteCancion = (typeof state !== "undefined" && state)
        ? String(state.autoComposerSongDrumVariant || "") : "";
      if (varianteCancion === "lento" || varianteCancion === "tren") return brushDrumBuffers;
    }
    if (ROCK_KIT_GENRES.has(g) && Object.keys(rockDrumBuffers).length > 0) return rockDrumBuffers;
    // Industrial/dark: SOLO su kit metálico (si no cargó, objeto vacío → cae al
    // synth; nunca al kit acústico, que sonaría fuera de lugar ahí).
    if (INDUSTRIAL_KIT_GENRES.has(g)) return industrialDrumBuffers;
    // Kit modal del género (flamenco/indio/celta/balcánico/árabe) si cargó; si no, sigue el
    // camino de siempre — nunca se queda mudo por esto.
    const modal = kitModalDe(g);
    if (modal) return modal;
    if (kitDeClubActivo(g)) return kitDeClubDelGenero(g);
    if (kitDeBigBeatActivo(g)) return bigBeatBuffers();
    return realDrumBuffers;
  }

  // Mapeo de los "sound" del secuenciador/composer a la pieza real disponible. Solo las
  // piezas con sample real se desvían; el resto sigue por el synth. (ride/tom/perc no
  // tienen sample aún -> synth.)
  const SOUND_TO_REAL_PIECE = {
    kick: "kick", bass: "kick",
    snare: "snare", rimshot: "snare", sidestick: "snare",
    hihat: "hihat", "hihat-close": "hihat", "hihat-closed": "hihat",
    "hihat-open": "hihat-open", openhat: "hihat-open",
    crash: "crash",
    ride: "ride",
    // Toms reales (antes synth): los graves/medios al tom bajo, el agudo al tom alto.
    tom: "tom-lo", "tom-low": "tom-lo", "tom-mid": "tom-lo", tom1: "tom-lo", tom2: "tom-lo",
    "tom-hi": "tom-hi", tom3: "tom-hi", hightom: "tom-hi", floortom: "tom-lo",
  };

  function realDrumPieceForSound(sound) {
    const key = String(sound || "").toLowerCase();
    // JAZZ: el RIDE es el cymbal protagonista (el "ding-ding-da-ding"). El patrón de swing
    // va por el slot de hi-hat cerrado → en jazz lo mandamos al RIDE, no al hi-hat. Es lo
    // que de verdad DEFINE la batería de jazz al oído.
    const kit = activeKitBuffers();
    const genreNow = generoDelKitDeMuestras((typeof state !== "undefined" && state) ? state.autoComposerGenre : "");
    if (genreNow === "jazz"
        && (key === "hihat" || key === "hihat-close" || key === "hihat-closed")
        && kit.ride) {
      return "ride";
    }
    // bossa NO remapea hi-hat→ride: su hi-hat es corcheas rectas (8/compás) que por el ride daban un
    // lavado de platillo ajetreado (lo contrario de la bossa delicada). Se queda con escobillas (brush
    // kit) + su clave brasileña (latin-aux). El ride de jazz es esparcido (spang-a-lang), por eso jazz sí.
    if (kitDeClubActivo(genreNow)) {
      // ASIANDUB CON MÁQUINA (2026-11-08): el bombo de MUESTRA del club, no el sintético. El sintético hereda el carácter
      // grave del dub y medido en steppers echaba el 55 % de la energía de la canción en 20-60 Hz (antes el 1 %): un
      // retumbo de sub que tapaba la tabla y el sitar. La muestra pega en los medios.
      if ((key === "kick" || key === "bass") && genreNow === "asiandub" && kit.kick) return "kick";
      if (key === "kick" || key === "bass") return null;   // el bombo sigue sintético (pump + carácter)
      if (key === "clap") return kit.clap ? "clap" : null;     // palmada con cola, pieza propia (la caja es la 909 corta)
    }
    if (kitDeBigBeatActivo(genreNow)) {
      if (key === "kick" || key === "bass") return null;              // bombo sintético (pump + carácter)
      if (key === "clap") return kit.clap ? "clap" : null;             // palmada con cola del kit de club
    }
    if ((key === "kick" || key === "bass") && kitDeLaCara() && SYNTH_DRUM_GENRES.has(genreNow)) return null;
    // LA PALMADA DE LA MÁQUINA (12-10): la cara pedía la 707 «de palmada brillante» y la palmada seguía saliendo del
    // sinte, porque fuera del kit de club `clap` no tenía pieza. La 606 y la CR-78 no traen palmada: ahí sigue el sinte.
    if (key === "clap" && KITS_DE_MAQUINA.has(kitDeLaCara())) return kit.clap ? "clap" : null;
    const piece = SOUND_TO_REAL_PIECE[key];
    return (piece && kit[piece]) ? piece : null;
  }

  // Géneros que QUIEREN batería sintética (808/909): la electrónica y el urban con 808.
  // Para esos NO usamos el kit acústico real (sonaría fuera de lugar). El resto (banda,
  // jazz, funk, pop, world acústico...) sí.
  // (industrial/dark YA NO están aquí: tienen su kit de metal real — yunque/brake
  // drum/gong — y activeKitBuffers les sirve SOLO ese kit, con fallback a synth.)
  const SYNTH_DRUM_GENRES = new Set([
    "techno", "house", "trance", "goa", "psytrance", "minimal", "techhouse",
    "deephouse", "acid", "edm", "drumandbass", "breakbeat", "dubstep", "hardtechno",
    "gabber", "hardcore", "trap", "drill", "reggaeton",
    "hiphop", "afrobeats", "synthwave",
    // RAGGAMUFFIN: es el género de caja de ritmos por definición — lo que separa al ragga del
    // reggae roots es justamente que la batería deja de ser una banda y pasa a ser una máquina
    // (Casiotone MT-40, Oberheim DX, LinnDrum, Yamaha RX-5). Estaba fuera de esta lista porque
    // su familia es 'band', así que se le servía el kit acústico y encima afinado −2 semitonos
    // (SNARE_TUNE_BY_GENRE): una caja de banda destemplada y sin filo. Eso es lo que el usuario
    // oyó como "algo en la percusión que apenas se oye, muy bajo y casi indistinguible".
    "raggamuffin",
    // FUSIÓN (2026-08-27, "el bombo no suena electro"): el MISMO bug que raggamuffin —
    // no estaba aquí, así que sonaba el kit acústico de banda y los kicks 909/808/
    // industrial de KIT_POR_RECETA (elegidos cara a cara) no llegaban a sonar NUNCA.
    // La base es la máquina; el sabor banda de sus caras vive en el patrón y en los
    // presets 'acoustic' de caja del propio motor synth.
    "fusion",
  ]);

  function realDrumsActiveNow() {
    if (typeof state === "undefined" || !state || !state.realDrumsEnabled) return false;
    pedirElKitDeLaCancion();
    // FUSIÓN con base electrónica (slider ≥50%): el beat es 4x4 synth del género
    // electrónico → NO usar el kit acústico (los instrumentos reales tocan ENCIMA del
    // beat electrónico). En la dirección acústica-base (slider <50%) sí se usa el kit.
    if (typeof window.getGenreFusion === "function") {
      const fusionNow = window.getGenreFusion();
      if (fusionNow && fusionNow.active && fusionNow.baseSide === "edm") return false;
    }
    // Solo aplica el gate por género cuando el AutoDJ manda; en uso manual del secuenciador
    // se respeta lo que el usuario tenga activado.
    if (state.autoComposerEnabled) {
      // REPARTO DE PAPELES (10-05): el KIT es de la BASE. Con la base en el secundario, los gates de
      // abajo preguntan por él; el kit de la cara solo vale si la base sigue siendo el género vivo.
      const generoVivo = generoDelKitDeMuestras(state.autoComposerGenre);
      const baseDelReparto = generoDelKitDeMuestras((window.RepartoDePapeles && window.RepartoDePapeles.generoDe("base")) || generoVivo);
      const g = baseDelReparto;
      const laBaseEsElGeneroVivo = baseDelReparto === generoVivo;
      // ÓRBITA (2026-09-29): el estado dice «ingravidez», que no está en ninguna lista, así que
      // sonaba el kit ACÚSTICO de banda (medido: 451 bombos de muestra en 300 s, 0 sintéticos) y
      // su kit declarado —industrialkick, caja y charles 909— se cargaba y no sonaba. Es el mismo
      // fallo que raggamuffin y fusion. (Knob ORBITA_KIT_SINTETICO inlineado el 2026-10-20: siempre activo.)
      if ((typeof window.isIngravidezOrbitaMode === "function")
          && window.isIngravidezOrbitaMode()) return false;
      const kitCara = laBaseEsElGeneroVivo ? kitDeLaCara() : null;
      if (kitCara === "sintetico") return false;
      if (kitCara && buffersDeLaCara()) return true;
      // En la mezcla la base es de otro estilo: decide si suena batería de muestra, pero las muestras son las del género vivo
      // (activeKitBuffers). El kit de la base no se toca, así que no se baja ni se espera (2026-12-24).
      if (kitDeClubActivo(g, !laBaseEsElGeneroVivo)) return true;   // híbrido: muestra en palmada/charles/ride/crash, bombo sintético
      if (kitDeBigBeatActivo(g, !laBaseEsElGeneroVivo)) return true;   // fusión: break del kit de rock + palmada del club
      if (SYNTH_DRUM_GENRES.has(g)) return false;
    }
    return true;
  }

  function esMovilRealKits() {
    return (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE) || window.__NGM_REAL_MOBILE === true;
  }

  // UNA PIEZA, UNA DESCARGA (2026-10-14, el primer play): el kit del género se adelanta (ver
  // cargarKitDelGenero) y luego la carga completa pasa por las mismas piezas; con la promesa
  // guardada por URL la segunda pasada no vuelve a pedirlas. Lo que falla se olvida y se reintenta.
  let megasDePiezasGuardadas = 0;
  const piezasPorUrl = new Map();
  function fetchDrumBuffer(url) {
    if (!piezasPorUrl.has(url)) {
      const promesa = descargarPiezaDeKit(url);
      piezasPorUrl.set(url, promesa);
      promesa.then((buffer) => {
        if (!buffer) piezasPorUrl.delete(url);
        else megasDePiezasGuardadas += window.CajaNegraDelMotor ? window.CajaNegraDelMotor.megasDeBuffer(buffer) : 0;
      }, () => piezasPorUrl.delete(url));
    }
    return piezasPorUrl.get(url);
  }
  // Esta caché no suelta nada: cada género visitado deja aquí su kit. La caja negra apunta cuánto pesa.
  window.CajaNegraDelMotor?.registrarMedidor('kitsDeBateria', () => megasDePiezasGuardadas);
  async function descargarPiezaDeKit(url) {
    // MÓVIL real: caché HTTP normal — con "no-cache" se RE-DESCARGABAN ~14,7 MB de kits
    // en cada visita, parte del petardeo de arranque (auditoría 07-15). En desktop se
    // mantiene no-cache (desarrollo: samples recién ingeridos deben refrescar).
    // Bajo ráfaga el hosting contesta «202 text/html» (ver sampler-bank-loading.js): es ok, pero el HTML no decodifica
    // y la pieza se perdía. Solo vale 200/206 que no sea HTML; lo demás (salvo 4xx, permanente) se reintenta dos veces.
    let res = null;
    for (let intento = 0; intento < 3; intento += 1) {
      if (intento > 0) await new Promise((resolver) => setTimeout(resolver, 300 * intento + Math.random() * 300));
      try { res = await fetch(url, { cache: esMovilRealKits() ? "default" : "no-cache" }); } catch (error) { res = null; continue; }
      const esHtml = /text\/html/i.test(res.headers.get("content-type") || "");
      if ((res.status === 200 || res.status === 206) && !esHtml) break;
      if (res.status >= 400 && res.status < 500 && res.status !== 429) return null;
      res = null;
    }
    if (!res) return null;
    // DECODE SOBRE UN CONTEXTO VIVO (2026-08-25, "en modo radio la percusión suena sin
    // pegada"). Durante la radio, `audioCtx` global apunta al OfflineAudioContext del
    // trozo — y entre trozos, a uno ya TERMINADO: decodeAudioData rechaza ahí, así que
    // cualquier kit que se cargue mientras suena la radio se queda sin buffers y la
    // percusión cae a la síntesis inline (otro timbre, ~1 dB más flojo). Pasa con los
    // kits SECUNDARIOS (brush/industrial), que en móvil se difieren 15 s a propósito, y
    // con cualquier carga que pille la radio ya arrancada.
    // sampler-bank-loading ya resolvía esto para los bancos melódicos con el mismo
    // contexto dedicado (`__decodeAudioCtx`, que el probe apunta al ctx de reproducción);
    // la batería se quedó sin ello. Fuera de la radio no existe y manda `audioCtx`.
    const ctxDecode = (window.__decodeAudioCtx && window.__decodeAudioCtx.state !== "closed")
      ? window.__decodeAudioCtx : audioCtx;
    const buf = await ctxDecode.decodeAudioData(await res.arrayBuffer());
    // Respiro entre decodes MIENTRAS SUENA en móvil: los 127 archivos en ráfaga serial
    // competían con el hilo de audio justo en el arranque (petardeo inicial).
    if (esMovilRealKits() && typeof state !== "undefined" && state && state.playing) {
      await new Promise((resolve) => setTimeout(resolve, 35));
    }
    return buf;
  }

  // Nº EXACTO de variantes round-robin por pieza en cada kit. Cargar el número conocido
  // (en vez de "probar hasta el primer 404") evita el ruido de peticiones 404 en consola.
  // Si en el futuro se añaden/quitan samples, actualizar estos conteos.
  // KIT ACÚSTICO = CAPAS DE VELOCITY REALES (Virtuosity, esquema {pieza}-v{1,2,3}-{N}):
  // 3 bandas (1=soft, 2=mid, 3=hard) tomadas de niveles vlN distintos del banco real
  // → el TIMBRE cambia con la fuerza del golpe (más brillo/armónicos al pegar fuerte),
  // no solo el volumen. Cada banda con round-robin (anti-"máquina"). Las 8 piezas
  // tienen las 3 bandas × 2 rr (ver scripts/ingest/virtuosity-velocity-layers.sh).
  // El acústico, el rock y el brush usan el MISMO esquema de capas de velocity
  // ({pieza}-v{1,2,3}-{1,2}.wav). El rock y el brush no traen toms propios → reusan los
  // toms REALES del kit acústico genérico (ver KITS_SIN_TOM; antes caían al synth).
  const ACOUSTIC_VELOCITY_PIECES = new Set(KIT_PIECES);
  const ACOUSTIC_VELOCITY_BANDS = 3;
  const ACOUSTIC_VELOCITY_RR = 2;
  // Piezas que los kits rock/brush NO traen: reusan el sample real del kit acústico
  // genérico (Virtuosity) en lugar de pedirlo y fallar (evita los 404 de tom-* en consola).
  const KITS_SIN_TOM = new Set(["tom-hi", "tom-lo"]);

  // UN TAMBOR DE MANO ES UNA FUENTE PUNTUAL (2026-10-16, cazado al bisecar la caída de la árabe en la vara CLAP: 0,533 →
  // 0,364 el día que el kit del género empezó a cargar a tiempo en las grabaciones). Los cinco kits modales (cajón,
  // tabla, bodhrán, tapan, riq) se sintetizaron con un ruido distinto en cada canal: correlación L/R media ~0 y en
  // algunas piezas −0,75. En estéreo la percusión se abría de lado a lado con el grave en fase (el bus de batería de la
  // árabe pasó de lado/medio −52 a −7 dB; la vara la oyó «máquina» y «bucle») y en un altavoz mono —el del móvil— esos
  // golpes se cancelaban hasta ~9 dB. Sumar L+R no vale por eso mismo: se toma UN canal (cada uno es una realización
  // completa del golpe, con su nivel y su timbre) y se le deja una pizca de anchura del otro (correlación ~0,9).
  // Knob: window.KIT_MODAL_ESTEREO = true (las muestras tal cual).
  const DIRECTORIOS_DE_KITS_MODALES = new Set(Object.values(KITS_MODALES).map((kit) => kit.dir));
  const piezasYaEstrechadas = new WeakSet();
  function estrecharPiezaModal(dir, buffer) {
    if (!buffer || window.KIT_MODAL_ESTEREO === true || !DIRECTORIOS_DE_KITS_MODALES.has(dir)) return buffer;
    if (buffer.numberOfChannels < 2 || piezasYaEstrechadas.has(buffer)) return buffer;
    const izquierdo = buffer.getChannelData(0);
    const derecho = buffer.getChannelData(1);
    for (let indice = 0; indice < izquierdo.length; indice += 1) derecho[indice] = 0.85 * izquierdo[indice] + 0.35 * derecho[indice];
    piezasYaEstrechadas.add(buffer);
    return buffer;
  }

  // Carga las 3 bandas de velocity (cada una array de round-robin) de una pieza.
  // Devuelve [bandaSoft[], bandaMid[], bandaHard[]] o [] si no hay nada.
  async function loadVelocityLayers(dir, piece) {
    const bands = [];
    for (let banda = 1; banda <= ACOUSTIC_VELOCITY_BANDS; banda += 1) {
      const rrBuffers = [];
      for (let rr = 1; rr <= ACOUSTIC_VELOCITY_RR; rr += 1) {
        let buf = null;
        try { buf = estrecharPiezaModal(dir, await fetchDrumBuffer(`${dir}/${piece}-v${banda}-${rr}.wav`)); } catch (e) { buf = null; }
        if (buf) rrBuffers.push(buf);
      }
      if (rrBuffers.length) bands.push(rrBuffers);
    }
    return bands;
  }

  // PRIMERO EL KIT DEL GÉNERO (2026-10-14, el primer play). Medido con scripts/eval/primer-play.js
  // en 4G contra web-deploy: tras pulsar flamenco —que no lleva batería, solo palmas y cajón— la
  // red bajaba el kit acústico, el de rock, el de escobillas, el de club y el industrial (14 MB,
  // archivo a archivo y en serie) a la vez que la guitarra, que no se pudo usar hasta el segundo
  // 15; el cajón de flamenco, el último de la cola. Y en escritorio la batería real se encendía al
  // acabar TODOS los kits (a los 60 s): un rock sonaba con la sintética el primer minuto.
  // Ahora: las piezas del kit que pide el género (y su cara, si ya se sabe) en paralelo, la
  // batería se enciende con ellas, y el resto espera a que los bancos del estilo terminen (como
  // mucho ESPERA_KITS_RESTO_MS).
  const ESPERA_KITS_RESTO_MS = 30000;
  function unidadDelKit(kit) {
    return KITS_MODALES[kit] ? "modal:" + kit : (KITS_DE_MAQUINA.has(kit) ? "maquina:" + kit : kit);
  }
  // Los kits del género, sin mirar la cara.
  function unidadesPropias(g) {
    const unidades = new Set();
    const modal = window.KITS_MODALES !== false ? GENERO_A_KIT_MODAL.get(g) : null;
    if (modal) unidades.add("modal:" + modal);
    if (BRUSH_KIT_GENRES.has(g) || g === "blues") unidades.add("escobillas");
    if (ROCK_KIT_GENRES.has(g) || g === "fusion" || g === "blues") unidades.add("rock");
    if (INDUSTRIAL_KIT_GENRES.has(g) || g === "fusion") unidades.add("industrial");
    if (CLUB_KIT_GENRES.has(g) || g === "fusion") unidades.add("club");
    if (g === "fusion") unidades.add("acustico");   // la cara de base funk (fusion-material-de-la-base.js)
    if (quiere909(g)) unidades.add("909");
    if (!unidades.size && !SYNTH_DRUM_GENRES.has(g)) unidades.add("acustico");
    return unidades;
  }
  function esElGeneroQueSuena(claveDelGenero) {
    return typeof state !== "undefined" && Boolean(state) && String(state.autoComposerGenre || "").toLowerCase() === claveDelGenero;
  }
  // Lo que hace falta YA: el kit de la canción si el género es el que suena; si aún no ha entrado, los suyos.
  function unidadesDeKitDelGenero(genero) {
    const claveDelGenero = String(genero || "").toLowerCase();
    // La cara es de la canción que SUENA: preparando techno con rock indie en marcha se pedía el kit de rock indie.
    const kitCara = esElGeneroQueSuena(claveDelGenero) ? kitDeLaCara() : "";
    // EL KIT DE LA CARA, SOLO (2026-10-22, primer play de rock en 4G: el kit de rock y el acústico de la cara powerpop
    // bajaban a la vez, 9,3 MB en los primeros 12 s, robándole la red al bajo y a la guitarra). Si la cara pide su kit,
    // suena ese (activeKitBuffers): el del género no hace falta para ESTA canción, y el resto llega igual cuando acaban
    // los bancos (cargarRestoDelGenero). Fusión mezcla kits por diseño: ahí no. Knob: ARRANQUE_SOLO_KIT_DE_LA_CARA = false.
    if (kitCara && kitCara !== "sintetico") {
      if (claveDelGenero !== "fusion" && window.ARRANQUE_SOLO_KIT_DE_LA_CARA !== false) return [unidadDelKit(kitCara)];
      return [...unidadesPropias(claveDelGenero).add(unidadDelKit(kitCara))];
    }
    return [...unidadesPropias(claveDelGenero)];
  }
  // SOLO LOS KITS QUE ESTE ESTILO PUEDE TOCAR (2026-12-24, auditoría de la web: techno bajaba en el primer medio minuto
  // las palmas de flamenco, la tabla, el rock y las escobillas, que no suenan ahí). Los de TODAS sus caras y bases, para
  // que la canción siguiente los tenga aunque cambie de cara, y el acústico, que es la red cuando no hay otro (mezclas,
  // secuenciador a mano). Los de otro estilo se piden cuando va a entrar. Las máquinas enteras siguen yendo por canción.
  function unidadesPosibles(genero) {
    const claveDelGenero = String(genero || "").toLowerCase();
    const unidades = unidadesPropias(claveDelGenero);
    const kits = Object.keys(KITS_DE_MUESTRAS_POR_CARA).filter((cara) => cara.startsWith(claveDelGenero + ":")).map((cara) => KITS_DE_MUESTRAS_POR_CARA[cara]);
    if (window.BasesPorCancion) kits.push(...window.BasesPorCancion.kitsDe(claveDelGenero));
    kits.filter((kit) => kit !== "sintetico" && !KITS_DE_MAQUINA.has(kit)).forEach((kit) => unidades.add(unidadDelKit(kit)));
    // Fusión toca con el kit del género de su base (fusion-material-de-la-base.js).
    if (claveDelGenero === "fusion") {
      const caras = window.RecetasYPaletas?.RECIPE_FAMILIES?.fusionFamily || [];
      caras.forEach((cara) => { if (cara.base) unidadesPropias(String(cara.base).toLowerCase()).forEach((unidad) => unidades.add(unidad)); });
    }
    return [...unidades.add("acustico")];
  }
  // `enSerie`: pieza a pieza, para lo que baja de fondo mientras suena la música.
  async function cargarUnidadDeKit(unidad, enSerie = false) {
    const piezasSinTom = KIT_PIECES.filter((piece) => !KITS_SIN_TOM.has(piece));
    const conTomsDelAcustico = async (destino) => {
      for (const tom of KITS_SIN_TOM) {
        if (!realDrumBuffers[tom]) { const capas = await loadVelocityLayers(KIT_DIR, tom); if (capas.length) realDrumBuffers[tom] = capas; }
        if (realDrumBuffers[tom]) destino[tom] = realDrumBuffers[tom];
      }
    };
    const cargarPieza = async (dir, piece, destino) => {
      if (destino[piece]) return;
      const capas = await loadVelocityLayers(dir, piece);
      if (capas.length) destino[piece] = capas;
    };
    const unaTanda = async (dir, piezas, destino) => {
      if (!enSerie) return Promise.all(piezas.map((piece) => cargarPieza(dir, piece, destino)));
      for (const piece of piezas) await cargarPieza(dir, piece, destino);
      return undefined;
    };
    // EL PULSO PRIMERO (2026-10-22, primer play de rock en 4G: la batería real se encendía a los 12 s, cuando
    // llegaban las OCHO piezas, platos y toms incluidos). Bombo, caja, charles y palmada bajan solos y encienden la
    // batería; lo que no ha llegado sigue sonando sintético pieza a pieza (triggerRealDrumSample devuelve false) hasta
    // que llegue. Un `false` explícito del usuario se respeta. Knob: KIT_EL_PULSO_PRIMERO = false.
    const PIEZAS_DEL_PULSO = new Set(["kick", "snare", "hihat", "clap"]);
    const enParalelo = async (dir, piezas, destino) => {
      if (window.KIT_EL_PULSO_PRIMERO === false) return unaTanda(dir, piezas, destino);
      await unaTanda(dir, piezas.filter((piece) => PIEZAS_DEL_PULSO.has(piece)), destino);
      if ((destino.kick || destino.snare) && typeof state !== "undefined" && state && state.realDrumsEnabled !== false) {
        state.realDrumsEnabled = true;
      }
      return unaTanda(dir, piezas.filter((piece) => !PIEZAS_DEL_PULSO.has(piece)), destino);
    };
    if (unidad === "acustico") return enParalelo(KIT_DIR, KIT_PIECES, realDrumBuffers);
    if (unidad === "rock") return Promise.all([enParalelo(ROCK_KIT_DIR, piezasSinTom, rockDrumBuffers), conTomsDelAcustico(rockDrumBuffers)]);
    if (unidad === "escobillas") return Promise.all([enParalelo(BRUSH_KIT_DIR, piezasSinTom, brushDrumBuffers), conTomsDelAcustico(brushDrumBuffers)]);
    if (unidad === "club") return enParalelo(CLUB_KIT_DIR, [...piezasSinTom, "clap"], clubDrumBuffers);
    if (unidad === "909") return enParalelo(KIT_909_DIR, KIT_909_PIEZAS, kit909Buffers);
    if (unidad === "industrial") {
      return Promise.all(Object.entries(INDUSTRIAL_VARIANTS).map(async ([piece, cuantas]) => {
        if (industrialDrumBuffers[piece]) return;
        const variantes = (await Promise.all(Array.from({ length: cuantas }, (_vacio, indice) =>
          fetchDrumBuffer(`${INDUSTRIAL_KIT_DIR}/${piece}${indice === 0 ? "" : `-${indice + 1}`}.wav`).catch(() => null)))).filter(Boolean);
        if (variantes.length) industrialDrumBuffers[piece] = [variantes];
      }));
    }
    if (unidad.startsWith("maquina:")) {
      if (!window.MaquinasDeRitmo) return undefined;
      const cargada = await window.MaquinasDeRitmo.cargar(unidad.slice(8));
      if (cargada && typeof state !== "undefined" && state && state.realDrumsEnabled !== false) state.realDrumsEnabled = true;
      return undefined;
    }
    if (unidad.startsWith("modal:")) {
      const kit = KITS_MODALES[unidad.slice(6)];
      if (kit) return enParalelo(kit.dir, (kit.piezas || KIT_PIECES).filter((piece) => !KITS_SIN_TOM.has(piece)), kit.buffers);
    }
    return undefined;
  }
  // La PROMESA por género, no un «ya lo pedí»: el kit lo adelanta la sincronización del género y, al
  // momento, lo pide también cargarKitsEnOrden para encender la batería; con un Set la segunda llamada
  // devolvía false al instante y la batería esperaba a TODOS los kits (medido en reggae: nunca en 60 s).
  const promesaDelKitPorGenero = new Map();
  function cargarKitDelGenero(genero, conTodasSusCaras = false) {
    const g = String(genero || "").toLowerCase();
    if (!g) return Promise.resolve(false);
    // Por género Y unidades: con el kit de la cara, la canción siguiente (otra cara) pide el suyo.
    const unidades = conTodasSusCaras ? unidadesPosibles(g) : unidadesDeKitDelGenero(g);
    const claveDelKit = g + "|" + unidades.join(",");
    if (!promesaDelKitPorGenero.has(claveDelKit)) {
      promesaDelKitPorGenero.set(claveDelKit, Promise.all(unidades.map((unidad) => cargarUnidadDeKit(unidad)
        .catch((e) => window.RedDeFallos?.avisar(e, "kit del género: " + unidad))))
        .then(() => unidades.length > 0));
    }
    return promesaDelKitPorGenero.get(claveDelKit);
  }
  // El resto de kits, cuando los bancos del estilo han terminado de bajar (o pasado el tope).
  async function esperarAQueBajenLosBancos() {
    const PASO_MS = 500;
    await new Promise((resolver) => setTimeout(resolver, 1500));   // la precarga de bancos arranca con el género
    for (let esperadoMs = 1500; esperadoMs < ESPERA_KITS_RESTO_MS
      && typeof window.precargasDeBancosActivas === "function" && window.precargasDeBancosActivas() > 0; esperadoMs += PASO_MS) {
      await new Promise((resolver) => setTimeout(resolver, PASO_MS));
    }
  }

  function hayAlgunaPieza() {
    return [realDrumBuffers, rockDrumBuffers, brushDrumBuffers, clubDrumBuffers, industrialDrumBuffers,
      ...Object.values(KITS_MODALES).map((kit) => kit.buffers)].some((buffers) => Object.keys(buffers).length > 0);
  }
  // Los kits de las demás caras del género que suena, de fondo y en serie. Si el estilo cambia a medias se deja: el que
  // entra pide los suyos, y si vuelve, lo ya bajado no se repite.
  const restoPorGenero = new Map();
  function cargarRestoDelGenero(genero) {
    const claveDelGenero = String(genero || "").toLowerCase();
    if (!restoPorGenero.has(claveDelGenero)) {
      restoPorGenero.set(claveDelGenero, (async () => {
        await esperarAQueBajenLosBancos();
        // En móvil, fuera de la ventana crítica del arranque: la ráfaga de decodificaciones petardeaba.
        if (esMovilRealKits()) await new Promise((resolver) => setTimeout(resolver, 15000));
        for (const unidad of unidadesPosibles(claveDelGenero)) {
          if (!esElGeneroQueSuena(claveDelGenero)) { restoPorGenero.delete(claveDelGenero); return; }
          try { await cargarUnidadDeKit(unidad, true); } catch (e) { window.RedDeFallos?.avisar(e, "resto de kits: " + unidad); }
        }
      })());
    }
    return restoPorGenero.get(claveDelGenero);
  }
  // LA RED: cada golpe pregunta (realDrumsActiveNow) y, si la canción o el estilo han cambiado sin que nadie preparase su
  // kit, se pide aquí. Lo normal es que ya esté y esto no haga nada.
  let ultimoKitComprobado = "";
  function pedirElKitDeLaCancion() {
    const claveDelGenero = String(state.autoComposerGenre || "").toLowerCase();
    const loQueSuena = claveDelGenero + "|" + kitDeLaCara();
    if (loQueSuena === ultimoKitComprobado) return;
    ultimoKitComprobado = loQueSuena;
    if (!claveDelGenero || claveDelGenero === "auto") return;
    cargarKitDelGenero(claveDelGenero);
    cargarRestoDelGenero(claveDelGenero);
  }

  // LA PROMESA DE LA CARGA EN CURSO (2026-09-24): antes, una segunda llamada mientras cargaba devolvía
  // `false` al momento, así que nadie podía ESPERAR a que el kit estuviera. Ver asegurarKitsParaExport.
  let promesaDeCargaDeKits = null;
  async function loadRealDrumKit() {
    if (kitLoaded) return kitLoaded;
    if (kitLoading && promesaDeCargaDeKits) return promesaDeCargaDeKits;
    if (kitLoading) return kitLoaded;
    promesaDeCargaDeKits = cargarKitsEnOrden();
    return promesaDeCargaDeKits;
  }
  async function cargarKitsEnOrden() {
    if (typeof audioCtx === "undefined" || !audioCtx) return false;
    kitLoading = true;
    const generoVivo = (typeof state !== "undefined" && state) ? state.autoComposerGenre : "";
    // «auto» aún no es un estilo: su kit lo adelanta prepararKitDelGenero cuando el género cuaje.
    const hayEstilo = Boolean(generoVivo) && generoVivo !== "auto";
    if (hayEstilo && await cargarKitDelGenero(generoVivo)) {
      // La batería se enciende YA con el kit del género (lo mismo que hace autoEnableWhenReady al final).
      if (hayAlgunaPieza() && typeof state !== "undefined" && state) state.realDrumsEnabled = true;
    }
    if (hayEstilo) await cargarRestoDelGenero(generoVivo);
    // Sin estilo (secuenciador a mano, «auto» sin cuajar) o si el estilo cambió a medias, al menos el acústico.
    await cargarUnidadDeKit("acustico", true);
    kitLoaded = hayAlgunaPieza();
    kitLoading = false;
    return kitLoaded;
  }

  // Reproduce el sample real de una pieza al drumsBus en el tiempo programado `when`
  // (del scheduler del AutoDJ). Devuelve true si sonó (false → el llamador sintetiza).
  // Trim por género del kit de club y la regla de que caja y palmada no se sumen en el mismo
  // golpe (2026-09-09, oído: "el clap se realza aún con el snare"). Devuelve la velocity ajustada.
  function velocidadDeKitDeClub(piece, velocity, when) {
    const generoTrim = (typeof state !== "undefined" && state) ? String(state.autoComposerGenre || "").toLowerCase() : "";
    const caraDeLaMaquina = generoTrim + ":" + String(window.getActiveSongRecipe?.()?.name || "").toLowerCase();
    // La máquina que pide la base de la canción (12-16 techno, 12-17 resto del club) también es «máquina en el club»: caja y palmada no se suman.
    const baseConMaquina = Boolean(window.BasesPorCancion && (window.BasesPorCancion.deLaCancion(generoTrim) || {}).kitReal);
    const maquinaEnElClub = (Boolean(MAQUINAS_EN_EL_CLUB[caraDeLaMaquina]) || baseConMaquina) && KITS_DE_MAQUINA.has(kitDeLaCara());
    if (kitDeClubActivo(generoTrim) || kitDeBigBeatActivo(generoTrim) || maquinaEnElClub) {
      const trim = (CLUB_TRIM_POR_GENERO[generoTrim] || {})[piece];
      if (Number.isFinite(trim)) velocity = velocity * trim;
      // CAJA Y PALMADA NO SE SUMAN (2026-09-09, oído: "el clap se parece mucho y se realza aún con
      // el snare"). En el backbeat de club los dos patrones marcan los mismos pasos: sonaban
      // juntos y el golpe salía doble y sucio. En un disco, en ese golpe manda UNO — la palmada
      // es la seña del house — y el otro queda como capa muy por debajo. Ventana de 30 ms porque
      // el orden de disparo entre pistas no está garantizado.
      if (piece === "snare" || piece === "clap") {
        const ahora = Number(when) || audioCtx.currentTime;
        const otro = piece === "snare" ? ultimoGolpeDeMano.clap : ultimoGolpeDeMano.snare;
        if (Number.isFinite(otro) && Math.abs(ahora - otro) < 0.03) {
          velocity = velocity * (piece === "snare" ? 0.28 : 0.85);   // la palmada manda; la caja queda de capa
        }
        // En las máquinas la caja suele dispararse ANTES que la palmada del mismo paso y la ventana no la veía (medido
        // 12-11: palmada recortada, caja entera). Se mira el patrón: si este paso lleva palmada, la caja es la capa.
        else if (maquinaEnElClub && piece === "snare" && Number(state.patterns?.clap?.[state.step]) > 0) velocity = velocity * 0.28;
        ultimoGolpeDeMano[piece] = ahora;
      }
      if (piece === "clap") velocity = velocity * (Number.isFinite(Number(window.CLUB_CLAP_TRIM)) ? Number(window.CLUB_CLAP_TRIM) : 0.8);
    }
    return velocity;
  }

  // La cara reparte su kit (2026-10-31): medido por separado, la caja de una banda real iba 13 dB por encima de la nuestra.
  function fuerzaDeLaCara(pieza) {
    const fuerza = Number(window.getActiveSongRecipe?.()?.fuerzaDelKit?.[pieza]);
    return Number.isFinite(fuerza) ? Math.max(1, fuerza) : 1;
  }

  // EL TIMBRE DE LA CAJA ES DE LA CARA (2026-11-01, «la batería sigue baja»). La muestra del kit de rock es opaca: 1-4 kHz
  // 11-14 dB bajo su cuerpo de 150-400 Hz. Subirla solo engordaba el golpe, sin chasquido que cortara entre guitarras.
  // `toqueDeCaja: { cuerpoDb, chasquidoDb, chasquidoColaDb }` reparte parche y ataque, solo en esta pieza. Filtros por golpe, como el corte del bombo.
  // EL CHASQUIDO ES DEL PALO, NO DEL BORDÓN (2026-11-01, «suena a escobillas»): fijo, subía también la cola de ruido de los
  // bordones, que acababa 12 dB sobre el parche. Con `chasquidoColaDb` el realce vive los primeros 50 ms y cae: corta igual
  // entre guitarras, porque corta en el ataque, y lo que queda después es tambor.
  function toqueDeCaja(pieza, destino, cuando) {
    const toque = pieza === "snare" ? window.getActiveSongRecipe?.()?.toqueDeCaja : null;
    if (!toque) return null;
    const cuerpo = audioCtx.createBiquadFilter();
    cuerpo.type = "peaking"; cuerpo.frequency.value = 260; cuerpo.Q.value = 1; cuerpo.gain.value = Number(toque.cuerpoDb) || 0;
    const chasquido = audioCtx.createBiquadFilter();
    chasquido.type = "peaking"; chasquido.frequency.value = 2300; chasquido.Q.value = 0.8; chasquido.gain.value = Number(toque.chasquidoDb) || 0;
    if (Number.isFinite(Number(toque.chasquidoColaDb))) {
      const inicio = Number.isFinite(cuando) ? cuando : audioCtx.currentTime;
      chasquido.gain.setValueAtTime(chasquido.gain.value, inicio + 0.02);
      chasquido.gain.linearRampToValueAtTime(Number(toque.chasquidoColaDb), inicio + 0.05);
    }
    cuerpo.connect(chasquido);
    chasquido.connect(destino);
    return { entrada: cuerpo, nodos: [cuerpo, chasquido] };
  }

  // LA CAJA DE METAL DEJA LA OCTAVA DE 125 Hz A LA PARED (2026-11-03, el usuario: «falta un poco de consistencia en
  // metal», con dos referencias de metal de los 90). Separando con demucs thrash del motor y tres temas de referencia (30 s del
  // tramo medio), relativo al total: en 90-180 Hz la batería da −7,8 frente a −10,3/−12,0/−15,6 y es la que manda en
  // esa octava (antes del máster: batería −8,8, bajo −15,4, guitarra −20,1). En las referencias la mandan el bajo y las
  // guitarras: eso es la pared. No es el bombo (su pecho está en 75-90 Hz; recortarle 125 Hz movió la octava 0,6 dB):
  // el bus de batería tiene UN pico estrecho a 155 Hz, que es la fundamental de la caja del kit de rock (135-150 Hz,
  // +1 st en metal), con 1,4 s de anillo y un golpe por tiempo en thrash. Una campana estrecha sobre ese tono: el
  // cuerpo de 200-260 Hz (el que pone `toqueDeCaja`) y el chasquido se quedan.
  const TONO_DE_CAJA_QUE_CEDE = { metal: { hz: 152, q: 3.5, db: -8 } };
  function cajaQueDejaLaPared(pieza, destino) {
    if (pieza !== "snare") return null;
    const recorte = TONO_DE_CAJA_QUE_CEDE[String(window.state?.autoComposerGenre || "").toLowerCase()];
    if (!recorte) return null;
    const campana = audioCtx.createBiquadFilter();
    campana.type = "peaking"; campana.frequency.value = recorte.hz; campana.Q.value = recorte.q; campana.gain.value = recorte.db;
    campana.connect(destino);
    return { entrada: campana, nodos: [campana] };
  }

  // EL SUELO IGUALA, NO FOTOCOPIA (2026-11-01, «suena a escobillas»): con el suelo todos los golpes salían a la misma fuerza
  // y de la misma capa, dos muestras del mismo golpe a tope. `vaivenDb` deja cada golpe hasta ese tanto por debajo del suelo:
  // un brazo real no da dos iguales, y poco, porque el golpe flojo es el que se entierra en la guitarra.
  function golpeConSuelo(velocidad) {
    const toque = window.getActiveSongRecipe?.()?.toqueDeCaja;
    const suelo = Number(toque?.suelo) || 0;
    if (velocidad >= suelo) return velocidad;
    return suelo * Math.pow(10, -(Number(toque.vaivenDb) || 0) * AzarDeAudio.tirar() / 20);
  }

  // Un golpe de cada tres cae en la capa vecina: otro punto del parche, otro tono. Con la fuerza de la cara nunca salía de la de arriba.
  function capaDelGolpeDeCaja(pieza, capa) {
    if (pieza !== "snare" || !window.getActiveSongRecipe?.()?.toqueDeCaja?.vaivenDb) return capa;
    return capa > 0 && AzarDeAudio.tirar() < 1 / 3 ? capa - 1 : capa;
  }

  // LA BANDA HACE SITIO A LA CAJA (2026-11-01, «la caja queda tapada»): el nivel medio cuadraba, pero en el golpe la guitarra
  // estaba encima. `cajaApartaDb` baja el bus de música unos 90 ms en cada golpe fuerte, como un sidechain de mezcla. En el
  // bus y no por canal: bajando los canales apenas cambiaba (+0,4 dB), porque las guitarras salen por el ampli compartido.
  function bandaHaceSitioALaCaja(pieza, velocidad, cuando) {
    if (pieza !== "snare" || velocidad < 0.5) return;
    const apartaDb = Number(window.getActiveSongRecipe?.()?.cajaApartaDb);
    const ganancia = window.musicDuckGainNode?.gain;
    if (!Number.isFinite(apartaDb) || !ganancia) return;
    // Con Bombeo o Picado del mando el bus es suyo, como en el bombeo del bombo: los dos a la vez no se distinguen y la
    // suma de hundidos puede cruzar el cero (fase invertida en el golpe, no silencio).
    const pedidoDelMando = window.MandoDesvio?.pedidoEnCanal;
    if (typeof pedidoDelMando === "function" && (pedidoDelMando("bombeo") !== 0 || pedidoDelMando("picado") !== 0)) return;
    const inicio = Number.isFinite(cuando) ? cuando : audioCtx.currentTime;
    ganancia.setValueAtTime(1, inicio);
    ganancia.linearRampToValueAtTime(Math.pow(10, apartaDb / 20), inicio + 0.004);
    ganancia.linearRampToValueAtTime(1, inicio + 0.09);
  }

  function triggerRealDrumSample(sound, velocity = 1, when) {
    if (typeof audioCtx === "undefined" || !audioCtx) return false;
    const piece = realDrumPieceForSound(sound);
    if (!piece) return false;
    velocity = velocidadDeKitDeClub(piece, velocity, when);
    const fuerzaDeLaPieza = fuerzaDeLaCara(piece);
    // Medido en thrash: los golpes reales de caja iban de 0,4 a 1,2 (hasta 10 dB) y los flojos quedaban enterrados en la guitarra.
    // Un batería de metal los da casi todos a tope: `toqueDeCaja.suelo` los iguala y los fantasmas (<0,4) no se tocan.
    if (piece === "snare" && velocity >= 0.4) velocity = golpeConSuelo(velocity);
    bandaHaceSitioALaCaja(piece, velocity, when);
    velocity *= fuerzaDeLaPieza;
    const bands = activeKitBuffers()[piece];
    if (!bands || !bands.length) return false;
    // TOPE DE POLIFONÍA en móvil real (auditoría 07-15 "punk/cañeros se atascan"): la
    // batería real era el ÚNICO elemento denso EXENTO del governor — d-beat a ~180 BPM
    // = ~34 golpes/compás creando BufferSource+Gain sin techo (colas reales largas →
    // decenas de voces vivas) mientras el pool de synth sí se capaba. En móvil cuenta
    // contra el pool de drums y respeta su cap adaptativo (soltar golpes bajo carga es
    // la degradación elegante). En desktop, intacto (cap 32 nunca fue problema).
    // Render OFFLINE (radio/export): ni cap del pool ni safety-timer — las voces no se
    // liberan en reloj de pared durante un render y el timer desconectaría los nodos
    // antes de que el render llegue a su instante (ver el porqué en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== "undefined" && audioCtx instanceof OfflineAudioContext;
    const contarEnPool = !esCtxOffline && esMovilRealKits()
      && typeof activeDrumVoiceCount !== "undefined" && typeof runtimeMaxDrumVoices !== "undefined";
    // Bombo y caja con sitio reservado por encima del tope (11-03, plan de fluidez 2.3): bajo carga caen antes
    // los adornos (platos, shakers, toms) que el pulso.
    const reservaDelPulso = (piece === 'kick' || piece === 'snare') ? 4 : 0;
    if (contarEnPool && activeDrumVoiceCount >= runtimeMaxDrumVoices + reservaDelPulso) return false;
    // CAPA DE VELOCITY: la fuerza de la nota elige la banda (soft/mid/hard). Con 1
    // sola banda (rock/industrial) siempre es esa. El TIMBRE de la banda lleva el peso,
    // el nivel fino lo pone la ganancia de abajo. Umbrales 0.27/0.44 CALIBRADOS al
    // rango real que produce el AutoDJ (medido: ~0.09-0.70, mayoría 0.26-0.48 → con
    // 0.45/0.78 la banda hard nunca entraba). Override: window.DRUM_VELOCITY_THRESHOLDS
    // = [soft, hard].
    const velNorm = Math.max(0, Math.min(1.4 * fuerzaDeLaPieza, Number(velocity) || 1));
    const umbrales = Array.isArray(window.DRUM_VELOCITY_THRESHOLDS) ? window.DRUM_VELOCITY_THRESHOLDS : [0.27, 0.44];
    let bandIndex = 0;
    if (bands.length > 1) {
      // TIMBRE ≠ VOLUMEN, también en la batería (2026-08-28, oído: "unas pistas se oyen
      // mucho más que otras... ¿se puede que no suene apagado?"). La velocity hacía aquí
      // DOBLE TRABAJO: elegía la capa (timbre) y más abajo multiplicaba la ganancia. Es el
      // mismo fallo que trigger-one-shot resolvió para los melódicos con `layerVelocity`
      // —una nota suave caía a la muestra 'pp' y el timbre se partía— y que en percusión
      // seguía sin resolver.
      //
      // Medido en synthwave: charles a velocity 0,29 y clap a 0,35, con los umbrales en
      // [0,27 · 0,44]. O sea que el charles vive PEGADO al borde de la banda más apagada,
      // y encima su pieceGain (0,6) ya lo aparta del frente por separado: 0,29×0,6 = 0,17
      // contra 0,88×0,95 = 0,84 del bombo. Sonaba flojo Y apagado por la misma cifra.
      //
      // El realce toca SOLO la elección de capa; la ganancia sigue intacta más abajo, así
      // que el BALANCE de la mezcla no se mueve — lo que cambia es que un golpe suave
      // suene a golpe suave de verdad y no a muestra sorda. Preserva el orden (es
      // monótono), así que un bombo a 0,88 sigue en la banda fuerte: 0,88^0,8 = 0,90.
      // Knob: window.DRUM_LAYER_LIFT — 1 lo desactiva (comportamiento viejo), 0,8 es esto,
      // 0,65 empuja aún más los golpes suaves hacia las capas con cuerpo.
      const realceDeCapa = Number.isFinite(Number(window.DRUM_LAYER_LIFT))
        ? Math.max(0.5, Math.min(1, Number(window.DRUM_LAYER_LIFT))) : 0.8;
      const velParaLaCapa = realceDeCapa === 1 ? velNorm : Math.pow(velNorm, realceDeCapa);
      bandIndex = velParaLaCapa < umbrales[0] ? 0 : (velParaLaCapa < umbrales[1] ? 1 : 2);
      bandIndex = capaDelGolpeDeCaja(piece, Math.min(bandIndex, bands.length - 1));
    }
    const variants = bands[bandIndex];
    if (!variants || !variants.length) return false;
    // Round-robin aleatorio dentro de la banda — un golpe real nunca es idéntico al
    // anterior aunque la fuerza sea la misma.
    const buffer = variants[Math.floor(AzarDeAudio.tirar() * variants.length)];
    if (!buffer) return false;
    const dest = (typeof drumsBus !== "undefined" && drumsBus)
      ? drumsBus
      : ((typeof masterBus !== "undefined" && masterBus) ? masterBus : audioCtx.destination);
    const src = audioCtx.createBufferSource();
    // El grano del sampler de 12 bits en boom-bap, lofi y jungle (src/audio/sampler-de-12-bits.js); en el resto, la misma muestra.
    src.buffer = window.SamplerDe12Bits ? window.SamplerDe12Bits.buffer(audioCtx, buffer) : buffer;
    // DRUM KIT DESIGNER: mixing por pieza que el usuario ajusta en el panel (volume/pan/
    // tune). El estado por defecto es NEUTRAL (volume 1, pan 0, tune 0) → no altera el
    // sonido hasta que se mueve un slider. La pieza real (kick/snare/hihat/crash/ride;
    // hihat-open→hihat) se mapea a la pieza del designer.
    const designerMix = (typeof window !== "undefined" && window.drumKitDesignerState && window.drumKitDesignerState.mixing)
      ? window.drumKitDesignerState.mixing[piece.startsWith("hihat") ? "hihat" : piece]
      : null;
    const userVolume = designerMix && Number.isFinite(designerMix.volume) ? designerMix.volume : 1;
    // COLOCACIÓN DEL KIT EN EL ESTÉREO (2026-09-08, oído del usuario: "sigue con la percusión
    // estéreo"). Todas las piezas reales salían al centro: un kit grabado tiene el charles y
    // el ride a un lado, el crash al otro y los toms repartidos —es la imagen de los overheads
    // y lo que hace que una batería suene "en una sala" y no "en un altavoz". Vista desde el
    // público (charles a la derecha). El pan del Drum Kit Designer, si el usuario lo mueve,
    // MANDA sobre esto. Knob: PAN_KIT_REAL = { hihat: 0.3, … } o false (todo al centro).
    const PAN_KIT_REAL_DEF = { kick: 0, snare: 0, hihat: 0.3, "hihat-open": 0.34, ride: 0.38, crash: -0.32, "tom-hi": -0.22, "tom-lo": 0.24, clap: -0.2, rim: -0.12 };
    const tablaPanKit = (window.PAN_KIT_REAL === false) ? {} : Object.assign({}, PAN_KIT_REAL_DEF, window.PAN_KIT_REAL || {});
    const panDePieza = Number.isFinite(Number(tablaPanKit[piece])) ? Number(tablaPanKit[piece]) : 0;
    const userPan = designerMix && Number.isFinite(designerMix.pan) && designerMix.pan !== 0
      ? Math.max(-1, Math.min(1, designerMix.pan)) : panDePieza;
    const userTune = designerMix && Number.isFinite(designerMix.tune) ? designerMix.tune : 0;
    // Variación leve de tono por golpe (humaniza, evita el efecto "máquina"): ±2.5%.
    // + afinación del designer (semitonos → ratio de playbackRate). CLAVE: los kits
    // acústico y rock tienen UN solo sample por pieza (sin round-robin como el
    // industrial) → sin esta variación, cada bombo/caja sonaría fotocopiado = "máquina".
    const pitchHumanize = 1 + (AzarDeAudio.tirar() * 0.05 - 0.025);
    // Afinación de CARÁCTER por género, solo la caja (rimshot/sidestick mapean a "snare").
    // Suma en semitonos al tune del designer → cada género pega una caja con personalidad
    // propia en vez del sample fotocopiado que comparten los ~15 géneros de banda acústica.
    const genreSnareTune = (piece === "snare") ? snareTuneForGenre() : 0;
    const genreKickTune = (piece === "kick") ? kickTuneForGenre() : 0;
    // En la familia del techno, el tono y la cola de cada pieza son de la canción (base-compuesta.js, 12-27).
    const piezaDeLaCancion = window.BaseCompuesta?.piezas?.(state.autoComposerGenre)?.[piece] || null;
    src.playbackRate.value = pitchHumanize * Math.pow(2, (userTune + genreSnareTune + genreKickTune + (piezaDeLaCancion ? piezaDeLaCancion.tono : 0)) / 12);
    const gain = audioCtx.createGain();
    // Suelo solo para golpes positivos: velocity 0 explícita = golpe apagado a propósito.
    const velCruda = Number(velocity);
    // Mismo techo que velNorm, con la fuerza de la cara: con 1,4 fijo la caja de metal perdía sus dinámicas.
    const vel = velCruda === 0 ? 0 : Math.max(0.05, Math.min(1.4 * fuerzaDeLaPieza, velCruda || 1));
    // Ganancia por pieza: el crash/hihat no deben tapar; kick/snare al frente.
    // LA MISMA INTENCIÓN, APLICADA DOS VECES (2026-08-28, medido con el panel de radio en
    // synthwave: kick 0,88·0,95 = 0,836 contra hihat 0,29·0,6 = 0,174, o sea −13,6 dB).
    // "El charles no debe tapar" ya está escrito en la VELOCITY del patrón —los idiomas a
    // mano le ponen 0,32-0,50— y este pieceGain volvía a restarlo por segunda vez. Dos
    // gobernadores apilados para lo mismo, sin que nadie mirara la suma: por eso el oído
    // dice "unas pistas se oyen mucho más que otras" y "suena apagado".
    // El charles sube a 0,88 (+3,3 dB sobre el 0,6 original; el 0,75 de la primera pasada
    // se quedó corto al oírlo) y los platos a 0,68: siguen por debajo de kick y
    // caja —deben estar detrás—, pero dejan de descontar dos veces. Knobs para que el
    // número lo fije el oído: window.DRUM_GAIN_HIHAT y window.DRUM_GAIN_PLATOS.
    const gananciaHihat = Number.isFinite(Number(window.DRUM_GAIN_HIHAT))
      ? Math.max(0.2, Math.min(1, Number(window.DRUM_GAIN_HIHAT))) : 0.88;
    const gananciaPlatos = Number.isFinite(Number(window.DRUM_GAIN_PLATOS))
      ? Math.max(0.2, Math.min(1, Number(window.DRUM_GAIN_PLATOS))) : 0.68;
    // EL BOMBO DE CLUB EN ASIANDUB, −5 dB (2026-11-08): con la máquina en las caras de baile, el bombo de muestra pegaba
    // 8,5 dB por encima del bajo (la referencia de dub los tiene a la par: −0,7) y el golpe en +0,6 dB (ref −5,3). Su
    // canal (channelVols.kick 0,48) se calibró para el ge de la tabla, que suena menos; aquí se iguala.
    const bomboDeClubEnAsiandub = piece === "kick" && kitDeClubActivo("asiandub")
      && String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase() === "asiandub";
    const pieceGain = (piece === "crash" || piece === "ride") ? gananciaPlatos
      : (piece.startsWith("hihat") ? gananciaHihat : (bomboDeClubEnAsiandub ? 0.95 * 0.56 : 0.95));
    // Humanización de DINÁMICA por golpe (±6%): un baterista real nunca pega dos veces
    // con la misma fuerza. Con un solo sample por pieza, esto es lo que da "groove
    // vivo" en vez de "secuenciado". Sutil para no desestabilizar el pulso.
    const velocityHumanize = 1 + (AzarDeAudio.tirar() * 0.12 - 0.06);
    const nivelDelGolpe = vel * pieceGain * userVolume * velocityHumanize;
    // FADE DE ENTRADA DE 1,5 ms (2026-09-06). Los wav del kit real llegan a su pico en UNA
    // muestra (ride-v2-1 salto 1,68; hihat-v3-2 1,23; kick-v2-1 0,94 en las 64 primeras):
    // recortados en el transitorio. En reggae, Chrome real: ~1 chasquido por compás en
    // peak/final, 331-389 ms después del último sample de instrumento (la percusión no pasa
    // por ese registro), y la señal tras el salto es MÁS fuerte y casi de Nyquist — una
    // ENTRADA en seco, no un corte. 1,5 ms (72 muestras) es inaudible como ataque y quita el
    // salto de una muestra. Knob: PERCUSION_REAL_FADE_MS (0 = como antes).
    const fadeMs = Number.isFinite(Number(window.PERCUSION_REAL_FADE_MS)) ? Math.max(0, Number(window.PERCUSION_REAL_FADE_MS)) : 1.5;
    gain.gain.value = nivelDelGolpe;   // se reprograma con el fade justo antes de start(t), cuando t ya existe
    src.connect(gain);
    // DOS BOMBOS, UN SOLO GRAVE (2026-10-12, mezcla de banda con electrónico): cuando la máquina del alma pone
    // su bombo 4x4 encima del kit (percusion-del-alma.js), los dos graves caen juntos en 1 y 3 con fases que no
    // se conocen —se suman o se restan golpe a golpe— y la pegada sale blanda. El de la máquina se queda el
    // grave; el acústico, sin su fundamental, aporta el parche y el ataque. Un paso-alto por golpe solo en ese
    // caso. Knob: window.BOMBO_ACUSTICO_CEDE_EL_GRAVE = false.
    let corteDelBombo = null;
    if (piece === "kick" && window.BOMBO_ACUSTICO_CEDE_EL_GRAVE !== false
        && window.PercusionDelAlma && window.PercusionDelAlma.laMaquinaPoneElBombo()) {
      corteDelBombo = audioCtx.createBiquadFilter();
      corteDelBombo.type = "highpass";
      corteDelBombo.frequency.value = 110;
      corteDelBombo.Q.value = 0.7;
      corteDelBombo.connect(dest);
    }
    const paredDelGolpe = corteDelBombo ? null : cajaQueDejaLaPared(piece, dest);
    const toqueDelGolpe = corteDelBombo ? null : toqueDeCaja(piece, paredDelGolpe?.entrada || dest, when);
    const salidaDelGolpe = corteDelBombo || toqueDelGolpe?.entrada || paredDelGolpe?.entrada || dest;
    // Pan por pieza (StereoPanner solo si el usuario lo movió, para no añadir nodos de más).
    let panner = null;
    if (userPan !== 0 && typeof audioCtx.createStereoPanner === "function") {
      panner = audioCtx.createStereoPanner();
      panner.pan.value = userPan;
      gain.connect(panner);
      panner.connect(salidaDelGolpe);
    } else {
      gain.connect(salidaDelGolpe);
    }
    // MONITOR (2026-10-11): la muestra va directa al bus, sin canal por pieza; la Bitácora cuelga
    // una derivación de este golpe para medir cada pieza. No toca lo que suena; se suelta con el golpe.
    if (window.Bitacora && window.Bitacora.activa) window.Bitacora.derivarGolpe(gain, piece);
    // ── GATED REVERB: LA CAJA DE LOS OCHENTA (2026-08-30) ────────────────────────────────
    // El sonido que DEFINE la década —la caja que estalla en una sala enorme y se corta en
    // seco antes de que la cola respire— no existía en el motor. Y no por descuido menor:
    // `band-composer` declara literalmente "synthwave: 80s mid-tempo con gated snare feel"
    // sin nada detrás que lo produjera. Una intención escrita sin lector, otra vez.
    //
    // Es un truco de PRODUCCIÓN, no de composición: hace la caja enorme SIN subir su
    // volumen, que es justo lo contrario de lo que veníamos haciendo con los faders.
    // Receta clásica: reverb densa y brillante + puerta que la corta a los ~180 ms. Aquí se
    // hace con un impulso sintético (ruido con caída) cacheado UNA vez, y una ganancia que
    // se mantiene PLANA y cae a plomo — la caída plana es lo que lo distingue de una reverb
    // normal: si decae suave, suena a sala; si se corta, suena a los 80.
    // Solo caja y clap (el bombo gated embarra) y solo en los géneros de esa estética.
    // Knobs: window.GATED_SNARE = false · GATED_SNARE_MS (largo de la puerta) ·
    //        GATED_SNARE_MIX (cuánta cola).
    let convGated = null; let puertaGated = null;   // se liberan con la voz, más abajo
    const piezaGated = (piece === "snare" || piece === "clap");
    const generoGated = /^(synthwave|retrowave|newwave|synthpop|italodisco)$/
      .test(String(state.autoComposerGenre || "").toLowerCase());
    if (piezaGated && generoGated) {
      try {
        if (!window.__impulsoGated || window.__impulsoGated.sampleRate !== audioCtx.sampleRate) {
          const dur = Math.floor(audioCtx.sampleRate * 0.28);
          const imp = audioCtx.createBuffer(2, dur, audioCtx.sampleRate);
          for (let canal = 0; canal < 2; canal += 1) {
            const datos = imp.getChannelData(canal);
            for (let i = 0; i < dur; i += 1) {
              // Ruido con caída suave: densidad de sala. La PUERTA la pone la ganancia.
              datos[i] = (AzarDeAudio.tirar() * 2 - 1) * Math.pow(1 - i / dur, 1.6);
            }
          }
          window.__impulsoGated = imp;
        }
        const puertaMs = Number.isFinite(Number(window.GATED_SNARE_MS))
          ? Math.max(60, Math.min(400, Number(window.GATED_SNARE_MS))) : 180;
        const mezcla = Number.isFinite(Number(window.GATED_SNARE_MIX))
          ? Math.max(0, Math.min(1, Number(window.GATED_SNARE_MIX))) : 0.42;
        // UNA SALA POR DESTINO (02-10, auditoría de sonido): antes cada golpe creaba su propio
        // ConvolverNode (y asignarle el impulso prepara sus FFT en el hilo principal). Ahora la
        // sala y su puerta se comparten, y cada golpe reprograma la puerta y trae su envío.
        const sala = salaGatedPara(audioCtx, dest);
        const envio = audioCtx.createGain();
        const tGate = (Number.isFinite(when) && when >= audioCtx.currentTime - 0.05) ? when : audioCtx.currentTime;
        const nivelCola = mezcla * vel * velocityHumanize;
        const puerta = sala.puerta.gain;
        puerta.cancelScheduledValues(tGate); // el cierre de un golpe anterior que aún no ha llegado
        puerta.setValueAtTime(Math.max(0.0001, nivelCola), tGate);
        puerta.setValueAtTime(Math.max(0.0001, nivelCola), tGate + puertaMs / 1000);
        // Cierre en 12 ms: lo justo para no chasquear y seguir siendo un CORTE, no un fade.
        puerta.exponentialRampToValueAtTime(0.0001, tGate + puertaMs / 1000 + 0.012);
        src.connect(envio);
        envio.connect(sala.convolver);
        convGated = null; puertaGated = envio; // se suelta con la voz: la sala se queda
      } catch (e) { window.RedDeFallos?.avisar(e, "si el convolver falla, la caja suena seca: nunca romper el golpe"); }
    }
    // El muelle del dub (src/audio/muelle-de-dub.js): la caja y el aro, solo en sus géneros y caras; si no, null.
    const envioAlMuelle = window.MuelleDeDub ? window.MuelleDeDub.enviar(audioCtx, src, dest, piece, vel * velocityHumanize) : null;
    // La placa de estudio (src/audio/placa-de-estudio.js): la caja del soul, el gospel, el blues y el rock setentero.
    const envioALaPlaca = window.PlacaDeEstudio ? window.PlacaDeEstudio.enviarGolpe(audioCtx, src, dest, piece, vel * velocityHumanize) : null;
    const t = (Number.isFinite(when) && when >= audioCtx.currentTime - 0.05)
      ? when
      : (audioCtx.currentTime + 0.001);
    // La mesa del técnico desde el móvil (golpes-reales-del-tecnico.js): estos golpes no pasan por los canales, y sin esto no había caja que lanzar al eco.
    window.TecnicoDeDub?.golpesReales?.golpe(gain, piece);
    // Liberación IDEMPOTENTE con onended + safety-timer (mismo par que trigger-kick/one-shot):
    // con onended a solas, si el ctx se suspende/ahoga (pantalla apagada en móvil) el callback
    // no salta y los nodos se acumulan colgados del bus — el churn de los microparones.
    let liberado = false;
    let safetyTimerId = 0;
    if (contarEnPool) activeDrumVoiceCount += 1;
    const liberarNodos = () => {
      if (liberado) return;
      liberado = true;
      if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
      if (contarEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      try { src.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { gain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { if (panner) panner.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { if (corteDelBombo) corteDelBombo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      // Dos filtros por golpe en una pista que suena mucho: sin esto se acumulaban colgados del canal.
      toqueDelGolpe?.nodos.forEach((filtro) => { try { filtro.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } });
      paredDelGolpe?.nodos.forEach((filtro) => { try { filtro.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } });
      // La cola gated cuelga de la misma voz: se desconecta con ella o quedaría colgando
      // un convolver por cada golpe de caja (fuga de nodos en una pista que suena mucho).
      try { if (puertaGated) puertaGated.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { if (convGated) convGated.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { if (envioAlMuelle) envioAlMuelle.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { if (envioALaPlaca) envioALaPlaca.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    src.onended = liberarNodos;
    const duracionMs = (buffer.duration / Math.max(0.25, src.playbackRate.value)) * 1000;
    const esperaMs = Math.max(0, (t - audioCtx.currentTime) * 1000);
    if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(liberarNodos, Math.max(300, esperaMs + duracionMs + 500));
    if (fadeMs > 0) {
      const arranque = Math.max(audioCtx.currentTime, Number(t) || audioCtx.currentTime);
      gain.gain.setValueAtTime(0, arranque);
      gain.gain.linearRampToValueAtTime(nivelDelGolpe, arranque + fadeMs / 1000);
      if (piezaDeLaCancion) window.BaseCompuesta.apagarElGolpe(gain.gain, nivelDelGolpe, arranque, piezaDeLaCancion.cola, fadeMs / 1000);
    }
    // EL GE QUE NO SE AMONTONA (2026-09-30, el usuario: "en asian se oye como denso, sucio, los medios
    // graves"). El bombo de asiandub es el ge del bayan del kit de tabla: cae solo 10 dB en 0,4 s y no
    // llega a −20 dB en sus 0,7 s. A 105 BPM con el bombo en cada negra (steppers) cada golpe sigue
    // sonando cuando llega el siguiente, y se suman en un zumbido continuo en 85 Hz: medido, el bombo a
    // solas a −14,7 dB (la mezcla entera, −13,4) y el 70 % de la energía de la canción en 60-120 Hz. En
    // indio el ge largo es idioma (glissando del bayan, con aire entre golpes) y no se toca. Aquí se
    // conserva el ataque y el cuerpo (110 ms) y se apaga antes de la siguiente negra.
    const geCorto = piece === "kick" && true
      && String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase() === "asiandub";
    const inicioGe = Math.max(audioCtx.currentTime, Number(t) || audioCtx.currentTime);
    if (geCorto) {
      gain.gain.setValueAtTime(nivelDelGolpe, inicioGe + Math.max(0.002, fadeMs / 1000));
      gain.gain.setValueAtTime(nivelDelGolpe, inicioGe + 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0001, inicioGe + 0.30);
    }
    try { src.start(t); } catch (e) { try { src.start(); } catch (e2) { liberarNodos(); return false; } }
    if (geCorto) { try { src.stop(inicioGe + 0.32); } catch (e) { window.RedDeFallos?.avisar(e, "ya parado"); } }
    return true;
  }

  window.loadRealDrumKit = loadRealDrumKit;
  // EL EXPORT ESPERA A SU BATERÍA (2026-09-24, paridad con el motor de Node). El kit híbrido de club
  // (palmada, charles, ride y crash de 909 reales sobre bombo sintético: house, techhouse…) llega en la
  // SEGUNDA fase de carga, y en móvil se difiere 15 s. El export no esperaba a nada: exportar al poco de
  // abrir la app —y todo render de scripts/oido— sacaba la batería SINTÉTICA de reserva (palmada −8 dB y
  // sin su chasquido de 2-6 kHz). Aquí se espera la carga en curso y, si el kit de club sigue vacío, se
  // carga su fase ya.
  // Solo lo que el género necesita, y con tope: esperar a TODOS los kits (cientos de samples en serie)
  // para tener la palmada de house dejaba el export colgado más de diez minutos en headless.
  // En PARALELO: en serie, con el tope de 20 s, la palmada (de las últimas de KIT_PIECES) no llegaba y
  // el export componía con el kit a medias (medido: clap → sample NO en la app, SÍ en Node).
  async function cargarSoloKitDeClub() {
    // + "clap": la palmada con cola del club no está en KIT_PIECES.
    await Promise.all([...KIT_PIECES, "clap"].filter((piece) => !KITS_SIN_TOM.has(piece) && !clubDrumBuffers[piece]).map(async (piece) => {
      const club = await loadVelocityLayers(CLUB_KIT_DIR, piece);
      if (club.length) clubDrumBuffers[piece] = club;
    }));
    // La 909 de house y deep, también para el export: sin ella los renders medirían el kit de club.
    if (window.KIT_909_HOUSE !== false) {
      await Promise.all(KIT_909_PIEZAS.filter((piece) => !kit909Buffers[piece]).map(async (piece) => {
        const capas = await loadVelocityLayers(KIT_909_DIR, piece);
        if (capas.length) kit909Buffers[piece] = capas;
      }));
    }
  }
  async function asegurarKitsParaExport(generoPedido) {
    if (typeof audioCtx === "undefined" || !audioCtx) return false;
    const genero = String(generoPedido || (typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
    const esperarComoMucho = (promesa, ms) => Promise.race([promesa, new Promise((ok) => setTimeout(ok, ms))]);
    try {
      if (CLUB_KIT_GENRES.has(genero)) {
        // "Falta alguna pieza", no "está vacío": la carga de fondo del arranque trae el kit a trozos y con
        // charles y caja ya dentro la palmada seguía sin llegar (el export componía sin ella).
        const faltaAlguna = [...KIT_PIECES, "clap"].some((piece) => !KITS_SIN_TOM.has(piece) && !clubDrumBuffers[piece])
          || (quiere909(genero) && KIT_909_PIEZAS.some((piece) => !kit909Buffers[piece]));
        // Y el de su cara: búnker lleva el industrial, y hasta el 24-12 llegaba (o no) con la carga de fondo.
        await esperarComoMucho(Promise.all([faltaAlguna ? cargarSoloKitDeClub() : null, cargarKitDelGenero(genero)]), 20000);
      } else {
        // El kit de ESTE género: que ya haya uno cargado no dice que sea el suyo.
        await esperarComoMucho(cargarKitDelGenero(genero, true), 20000);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'asegurarKitsParaExport'); }
    // Y SE ENCIENDE: el auto-activador del arranque pone realDrumsEnabled cuando acaba TODA la carga, y
    // un export que empieza antes componía con la batería real apagada aunque los samples ya estuvieran
    // (medido: realDrumsActiveNow() = false en cada palmada del export, true al terminar). Lo mismo que
    // hace Motor.preparar con enableRealDrums. Un `false` explícito del usuario se respeta.
    const hayKit = kitLoaded || hayAlgunaPieza();
    if (hayKit && typeof state !== "undefined" && state && state.realDrumsEnabled !== false) state.realDrumsEnabled = true;
    return hayKit;
  }
  window.asegurarKitsParaExport = asegurarKitsParaExport;
  // Al fijar un género (sync-genre-instruments) su kit se adelanta a los demás. Sin AudioContext no hace nada.
  // Y enciende la batería en cuanto su kit está (un `false` explícito del usuario se respeta).
  // `conTodasSusCaras`: para el estilo que va a entrar, cuya cara aún no se sabe.
  window.prepararKitDelGenero = function prepararKitDelGenero(genero, { conTodasSusCaras = false } = {}) {
    if (typeof audioCtx === "undefined" || !audioCtx) return Promise.resolve(false);
    return cargarKitDelGenero(genero, conTodasSusCaras).then((hayKit) => {
      if (hayKit && typeof state !== "undefined" && state && state.realDrumsEnabled !== false) state.realDrumsEnabled = true;
      return hayKit;
    });
  };
  window.triggerRealDrumSample = triggerRealDrumSample;
  window.realDrumPieceForSound = realDrumPieceForSound;
  window.realDrumsActiveNow = realDrumsActiveNow;
  // ¿Qué kit SUENA ahora? (2026-10-05): el preset de state.drumSounds no lo dice —en club la caja sale
  // de muestras sea cual sea el preset—, y eso hizo creer que el kit por cara de techno cambiaba entero.
  window.__kitRealQueSuena = function kitRealQueSuena() {
    if (!realDrumsActiveNow()) return "sintetico";
    const activo = activeKitBuffers();
    const nombre = activo === clubCon909 ? "club+909"
      : Object.keys(BUFFERS_POR_KIT).find((clave) => BUFFERS_POR_KIT[clave]() === activo);
    return (nombre || "otro") + (realDrumPieceForSound("kick") ? "" : " (bombo sintético)");
  };

  // Auto-cargar + activar cuando el audio esté listo (primer increment: batería real ON
  // por defecto en géneros acústicos). Para desactivar: state.realDrumsEnabled = false.
  (function autoEnableWhenReady() {
    let tries = 0;
    const iv = setInterval(() => {
      tries += 1;
      if (typeof audioCtx !== "undefined" && audioCtx) {
        clearInterval(iv);
        loadRealDrumKit().then((ok) => {
          if (ok && typeof state !== "undefined" && state) state.realDrumsEnabled = true;
        });
      } else if (tries > 120) {
        clearInterval(iv);
      }
    }, 500);
  })();
  window.enableRealDrums = async function() {
    const loaded = await loadRealDrumKit();
    if (typeof state !== "undefined" && state) state.realDrumsEnabled = loaded;
    return loaded;
  };
  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.log("[RealDrums] módulo cargado");
})();
