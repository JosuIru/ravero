/**
 * ============================================================================
 * AUTO DJ MASTERING CHAIN
 * Cadena de mastering automática adaptada a género y fase macro.
 * ============================================================================
 *
 * Aprovecha los nodos master existentes (MasterChain) sin recrearlos:
 *  - EQ de 3 bandas (setMasterEqBands / applyMasterEqPreset)
 *  - Compresor master (setMasterCompression)
 *  - Ceiling limiter (setMasterCeiling)
 *  - Soft clipper (applySoftClipSettings)
 *
 * Política:
 *  - Cada género tiene un perfil tonal (preset EQ) + compresión base
 *  - Cada fase (intro/groove/build/peak/break/outro) modifica compresión
 *    y ceiling para crear arcos de loudness coherentes con la estructura
 */

(function() {
  'use strict';

  const safeCall = window.safeCall || ((fn, ...args) => typeof fn === "function" ? fn(...args) : undefined);
  const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

  // ============================================
  // PERFILES DE MASTERING POR GÉNERO
  // eqBands: [low, mid, high] en dB
  // compBase: 0..1
  // softClipBase: 0..1
  // ============================================

  // La media por banda de todos los perfiles (se calcula una vez): lo que el máster plano descuenta.
  let centroCalculado = null;
  function centroDelCatalogo() {
    if (centroCalculado) return centroCalculado;
    const perfiles = Object.entries(GENRE_MASTERING).filter(([nombre]) => nombre !== 'default' && nombre !== 'mixed').map(([, perfil]) => perfil.eqBands);
    centroCalculado = [0, 1, 2].map((banda) => Math.round(10 * perfiles.reduce((suma, bandas) => suma + bandas[banda], 0) / perfiles.length) / 10);
    return centroCalculado;
  }

  const GENRE_MASTERING = {
    // EQ del master MENOS agresivo: con los buses ya altos (1.5/1.7) los boosts de
    // +3.5/+4/+4.5 dB saturaban rápido. Recortados los ≥3.5 a ~2.8-3.2 (más recorte
    // que realce); los medios y el balance relativo entre géneros se mantienen.
    rock:     { eqBands: [3.0, -1.2, 2.5], compBase: 0.55, softClipBase: 0.34, ceiling: 0.93 }, // softClip bajado 0.45→0.34: saturación audible de más
    punk:     { eqBands: [2.8, 0.8, 3.0],  compBase: 0.70, softClipBase: 0.55, ceiling: 0.90 },
    metal:    { eqBands: [3.4, -2.2, 2.4], compBase: 0.68, softClipBase: 0.52, ceiling: 0.91 }, // softClip 0.65→0.52: crest medido 8 (aplastado); el muro es de las guitarras, no del máster
    hardrock: { eqBands: [3.2, -0.8, 2.6], compBase: 0.58, softClipBase: 0.48, ceiling: 0.92 },
    grunge:   { eqBands: [2.8, -0.8, 1.8], compBase: 0.55, softClipBase: 0.50, ceiling: 0.92 },
    funkrock: { eqBands: [2.5, 0.8, 2.2],  compBase: 0.55, softClipBase: 0.40, ceiling: 0.93 },
    blues:    { eqBands: [1.8, 1.4, 0.8],  compBase: 0.42, softClipBase: 0.22, ceiling: 0.94 },
    reggae:   { eqBands: [3.2, 0.8, 1.0],  compBase: 0.40, softClipBase: 0.20, ceiling: 0.95 },
    ska:      { eqBands: [2.0, 2.2, 2.0],  compBase: 0.45, softClipBase: 0.30, ceiling: 0.95 },
    jazz:     { eqBands: [1.8, 1.5, 2.0],  compBase: 0.30, softClipBase: 0.15, ceiling: 0.94 },
    soul:     { eqBands: [2.0, 1.6, 1.9],  compBase: 0.30, softClipBase: 0.16, ceiling: 0.95 },
    // Gospel: como el soul pero con MÁS aire arriba (el coro vive ahí) y menos compresión:
    // su gracia es que el final suene mucho más fuerte que el principio.
    gospel:   { eqBands: [2.1, 1.6, 2.2],  compBase: 0.26, softClipBase: 0.12, ceiling: 0.95 },
    // Country: cuerdas reales, casi sin proceso. Es el género más limpio de la tabla.
    country:  { eqBands: [1.7, 1.5, 2.0],  compBase: 0.24, softClipBase: 0.08, ceiling: 0.95 },
    // R&B: grave redondo y agudo dulce; algo más de compresión, que es su sonido de radio.
    rnb:      { eqBands: [2.3, 1.5, 1.8],  compBase: 0.34, softClipBase: 0.18, ceiling: 0.95 },
    funk:     { eqBands: [2.2, 1.8, 1.6],  compBase: 0.38, softClipBase: 0.28, ceiling: 0.94 },
    latin:    { eqBands: [2.0, 1.6, 2.4],  compBase: 0.44, softClipBase: 0.26, ceiling: 0.93 }, // +brillo (metales/cáscara)
    salsa:    { eqBands: [2.0, 1.8, 2.6],  compBase: 0.42, softClipBase: 0.26, ceiling: 0.92 }, // +brillo: trompetas y campana chispeantes
    pop:      { eqBands: [2.8, 0.6, 2.2],  compBase: 0.50, softClipBase: 0.38, ceiling: 0.93 },
    house:    { eqBands: [3.0, -0.5, 3.0], compBase: 0.60, softClipBase: 0.45, ceiling: 0.93 },
    techno:   { eqBands: [2.8, -1.0, 2.8], compBase: 0.70, softClipBase: 0.42, ceiling: 0.92 },
    trance:   { eqBands: [3.2, -0.8, 3.0], compBase: 0.60, softClipBase: 0.50, ceiling: 0.92 },
    dubstep:  { eqBands: [3.4, -2.0, 2.8], compBase: 0.70, softClipBase: 0.65, ceiling: 0.91 },
    trap:     { eqBands: [3.2, -0.8, 2.8], compBase: 0.60, softClipBase: 0.50, ceiling: 0.92 },
    hiphop:   { eqBands: [2.2, 1.0, 1.4],  compBase: 0.48, softClipBase: 0.28, ceiling: 0.93 },
    hardtechno:{eqBands: [3.2, 1.0, 1.3], compBase: 0.62, softClipBase: 0.34, ceiling: 0.93 }, // softClip bajado 0.55→0.42: saturación audible de más · medios −1,2 → 1 (11-10: el perfil de tono ya los recortaba; ver su comentario)
    hardcore: { eqBands: [3.0, -0.8, 2.8], compBase: 0.58, softClipBase: 0.50, ceiling: 0.92 },
    gabber:   { eqBands: [3.4, -1.0, 3.2], compBase: 0.58, softClipBase: 0.55, ceiling: 0.92 },
    goa:      { eqBands: [2.2, -0.5, 2.3], compBase: 0.60, softClipBase: 0.36, ceiling: 0.90 },
    // industrial: softClip 0.65→0.45 — con el softClip más alto de la tabla el MÁSTER
    // emborronaba todo junto ("se satura, suena mal") y encima diluía la pegada del kick
    // ("no suena salvaje"). La brutalidad viene de la FUENTE (kick-character dist 0.94 +
    // rumble + waveshaper por voz); el máster debe dejar pasar el transiente, no cocerlo.
    industrial:{eqBands: [3.0, -1.0, 2.8], compBase: 0.70, softClipBase: 0.45, ceiling: 0.91 },   // medios −2,2 → −1 (2026-10-08: medios y presencia comidos por el grave; DUROS_CON_PRESENCIA=false → −2,2)
    // Electrónicos que caían a 'default' → perfil propio (clonado de vecinos idiomáticos).
    deephouse:  { eqBands: [2.8, -0.3, 2.6], compBase: 0.55, softClipBase: 0.40, ceiling: 0.93 },
    techhouse:  { eqBands: [2.8, -0.6, 2.8], compBase: 0.62, softClipBase: 0.48, ceiling: 0.92 },
    psytrance:  { eqBands: [2.6, -0.6, 3.0], compBase: 0.62, softClipBase: 0.48, ceiling: 0.92 },
    acid:       { eqBands: [2.8, -0.8, 2.9], compBase: 0.65, softClipBase: 0.52, ceiling: 0.92 },
    minimal:    { eqBands: [2.4, -0.8, 2.4], compBase: 0.55, softClipBase: 0.42, ceiling: 0.93 },
    edm:        { eqBands: [3.2, -0.6, 3.2], compBase: 0.60, softClipBase: 0.50, ceiling: 0.92 },
    synthwave:  { eqBands: [2.6, 0.2, 2.8],  compBase: 0.50, softClipBase: 0.40, ceiling: 0.93 },
    drumandbass:{ eqBands: [3.0, -1.5, 2.8], compBase: 0.70, softClipBase: 0.55, ceiling: 0.92 },
    dnb:        { eqBands: [3.0, -1.5, 2.8], compBase: 0.70, softClipBase: 0.55, ceiling: 0.92 },
    breakbeat:  { eqBands: [2.8, -1.0, 2.6], compBase: 0.60, softClipBase: 0.48, ceiling: 0.92 },
    // fusion: pegada de big beat pero con banda REAL encima — menos hueco de medios que
    // breakbeat (los metales y el clavinet viven ahí) y clip más contenido (la trompeta
    // saturada de máster suena a radio rota, no a big beat).
    fusion:     { eqBands: [3.0, -0.6, 1.2], compBase: 0.58, softClipBase: 0.32, ceiling: 0.93 },   // 2026-09-02 'explosiva': entre synthwave y hardtechno; agudos 2.0→1.2 (chirrido)
    dark:       { eqBands: [2.6, -1.8, 2.6], compBase: 0.65, softClipBase: 0.55, ceiling: 0.91 },
    ambient:  { eqBands: [1.5, 0.5, 2.2],  compBase: 0.20, softClipBase: 0.10, ceiling: 0.95 },
    // palimpsesto: MUY dinámico a propósito — la compresión aplastaría la diferencia de
    // velocity entre un motivo sano y uno decayendo, que es media identidad del género.
    palimpsesto: { eqBands: [1.2, 0.4, 1.8], compBase: 0.16, softClipBase: 0.08, ceiling: 0.95 },
    // palimpsesto-hard (virtual; getGenreProfile resuelve vía claveGeneroVirtual): aquí la
    // dinámica NO es sagrada — la variante dura comprime y ensucia como sus vecinos
    // industriales, ese es el contraste con el tronco.
    // softClip 0.42→0.5 (2026-09-01, "más hard"): más pared en el máster, techo intacto.
    'palimpsesto-hard': { eqBands: [2.8, -0.8, 2.0], compBase: 0.58, softClipBase: 0.5, ceiling: 0.92 },
    lofi:     { eqBands: [2.8, 0.8, -1.5], compBase: 0.32, softClipBase: 0.20, ceiling: 0.94 },
    // Árabe: medios realzados (resonancia vocal/oud en 1-4 kHz), graves
    // controlados (darbuka tight, no subgraves), agudos aireados (qanun/ney),
    // compresión ligera para preservar dinámica de ornamentación. NOTA medida:
    // subir compBase NO sube el loudness — este compresor NO tiene makeup gain, así
    // que más compresión = MENOS nivel de salida (verificado con analyser). El
    // loudness por género se controla por el bus, no aquí.
    // Realce de medios mantenido (carácter oud/vocal) pero MODERADO: +2.5 en mid
    // era el más alto de toda la tabla y, al reactivarse la variación (más capas
    // simultáneas) con compresión baja, los transientes picaban a ~0.97 y saturaban
    // en el soft-clip. Bajamos los tres boosts (menos nivel + menos filo en agudos),
    // subimos algo la compresión para domar transientes y bajamos el ceiling → headroom.
    arabic:   { eqBands: [1.4, 1.6, 1.3],  compBase: 0.40, softClipBase: 0.15, ceiling: 0.90 },
    bossanova:{ eqBands: [1.6, 1.4, 1.2],  compBase: 0.35, softClipBase: 0.18, ceiling: 0.94 },
    classical:{ eqBands: [1.2, 1.0, 1.5],  compBase: 0.28, softClipBase: 0.12, ceiling: 0.94 },
    world:    { eqBands: [1.8, 0.8, 1.2],  compBase: 0.45, softClipBase: 0.32, ceiling: 0.93 },
    // Perfiles propios para géneros que antes caían a 'default' (EQ plano 2/0/2) → sonaban
    // genéricos/sin carácter. Cada uno con su firma tonal.
    reggaeton:{ eqBands: [3.0, -0.4, 2.6], compBase: 0.55, softClipBase: 0.44, ceiling: 0.92 }, // grave fuerte + presencia
    afrobeats:{ eqBands: [2.4, 0.6, 2.0],  compBase: 0.45, softClipBase: 0.30, ceiling: 0.93 }, // cálido, percusivo
    drill:    { eqBands: [3.0, -1.0, 2.6], compBase: 0.62, softClipBase: 0.50, ceiling: 0.92 }, // oscuro tipo trap
    chillout: { eqBands: [1.8, 0.5, 2.0],  compBase: 0.28, softClipBase: 0.14, ceiling: 0.95 }, // suave, aireado
    newage:   { eqBands: [1.5, 0.8, 2.2],  compBase: 0.24, softClipBase: 0.12, ceiling: 0.95 }, // etéreo, brillante suave
    celtic:   { eqBands: [1.35, 1.0, 1.3], compBase: 0.30, softClipBase: 0.11, ceiling: 0.94 }, // folk acústico (oído 2026-07-10 'sucio y saturado'): agudos +1.8→1.3 (menos fizz) y graves +1.7→1.35 (menos mud); soft-clip 0.14→0.11. La reverb de iglesia (GENRE_WET 0.62) se mantiene (identidad)
    // medieval FALTABA (auditoría 08-03): único género sin perfil, caía a 'default'
    // (EQ 2/0/2, comp 0.45, softClip 0.30) — el mismo trato que un tema de club para laúd,
    // flauta y organetto. Modelo celtic/classical: acústico antiguo, sin muro de sintes,
    // graves contenidos (el bordón no debe enlodar), medios con cuerpo para la viela y el
    // salterio, compresión y soft-clip bajos para que la dinámica de cuerda pulsada respire.
    medieval: { eqBands: [1.25, 1.1, 1.3], compBase: 0.28, softClipBase: 0.11, ceiling: 0.94 },
    balkan:   { eqBands: [1.5, 1.2, 1.6],  compBase: 0.34, softClipBase: 0.16, ceiling: 0.94 }, // brass band: medios con cuerpo (metales), pegada controlada
    // flamenco FALTABA (eval:quality WARN 07-20): caía al perfil 'default'. Guitarra
    // nylon brillante + cajón/palmas percusivos, dinámica acústica: medios y agudos con
    // presencia (chasquido del rasgueo y cuerpo del nylon), graves controlados (cajón sin
    // enlodar), compresión y soft-clip bajos (respira, no se cuece). Modelo blues/latin.
    flamenco: { eqBands: [1.8, 1.5, 2.2],  compBase: 0.36, softClipBase: 0.20, ceiling: 0.94 },
    // acustico FALTABA (2026-08-24): caía al perfil default. Modelo celtic/bossanova:
    // acústico limpio — realce suave de cuerpo y aire, compresión mínima, casi sin clip.
    acustico: { eqBands: [1.4, 1.2, 1.4],  compBase: 0.30, softClipBase: 0.12, ceiling: 0.94 },
    balkanbeats: { eqBands: [2.0, 0.8, 1.8], compBase: 0.46, softClipBase: 0.26, ceiling: 0.93 }, // metales cálidos + pegada breakbeat
    asiandub:    { eqBands: [2.6, -0.5, 2.0], compBase: 0.55, softClipBase: 0.42, ceiling: 0.92 }, // dnb: graves/altos brillantes, medios con hueco
    jungle:      { eqBands: [2.6, -0.4, 1.8], compBase: 0.55, softClipBase: 0.42, ceiling: 0.92 }, // sub profundo + break crujiente
    raggamuffin: { eqBands: [2.2, -0.3, 1.2], compBase: 0.50, softClipBase: 0.24, ceiling: 0.93 }, // riddim digital: grave firme sin hype de agudos
    gypsyswing:  { eqBands: [1.8, 1.2, 1.8], compBase: 0.36, softClipBase: 0.18, ceiling: 0.94 }, // banda acústica cálida, dinámica de swing
    ingravidez:{eqBands: [1.0, 0.3, 2.4],  compBase: 0.18, softClipBase: 0.08, ceiling: 0.95 }, // muy dinámico, grave contenido, aire arriba
    sueno:    {eqBands: [0.4, 0.0, 0.8],  compBase: 0.42, softClipBase: 0.04, ceiling: 0.90 }, // sueño: sin picos ni brillo que despierte
    orbita:   {eqBands: [0.8, 0.6, 1.8], compBase: 0.58, softClipBase: 0.28, ceiling: 0.92 }, // órbita (10-28 «sin contundencia ni espacial»): medido grave a tope y medios 8 dB hundidos frente a techno → el grave NO se realza (0.8), los medios suben un pelo y el aire más; pegamento de club (0.46→0.58) para que pulso y bajo lleguen como un cuerpo
    orchestral:{eqBands: [1.4, 1.0, 1.6],  compBase: 0.24, softClipBase: 0.10, ceiling: 0.94 }, // dinámico, natural
    cinematic:{ eqBands: [2.0, 0.7, 1.9],  compBase: 0.30, softClipBase: 0.15, ceiling: 0.93 }, // dramático, amplio
    indian:   { eqBands: [1.6, 1.4, 1.5],  compBase: 0.38, softClipBase: 0.18, ceiling: 0.92 }, // medios cálidos (sitar/voz)
    nativeamerican: { eqBands: [1.8, 1.2, 1.6], compBase: 0.32, softClipBase: 0.13, ceiling: 0.93 }, // flauta + tambor, dinámico
    mixed:    { eqBands: [2.0, 0.0, 2.0],  compBase: 0.45, softClipBase: 0.30, ceiling: 0.93 },
    default:  { eqBands: [2.0, 0.0, 2.0],  compBase: 0.45, softClipBase: 0.30, ceiling: 0.93 },
  };

  // ============================================
  // MODIFICADORES DE FASE MACRO
  // Cada fase ajusta compBase y ceiling
  // compDelta: sumado al compBase del género
  // ceilingDelta: sumado al ceiling del género
  // ============================================

  const PHASE_MODIFIERS = {
    intro:  { compDelta: -0.15, ceilingDelta: 0.01, softDelta: -0.10 },
    groove: { compDelta: -0.05, ceilingDelta: 0.00, softDelta: -0.05 },
    build:  { compDelta:  0.05, ceilingDelta: -0.01, softDelta: 0.00 },
    peak:   { compDelta:  0.15, ceilingDelta: -0.02, softDelta: 0.10 },
    break:  { compDelta: -0.20, ceilingDelta: 0.02, softDelta: -0.15 },
    final:  { compDelta:  0.18, ceilingDelta: -0.02, softDelta: 0.12 },
    outro:  { compDelta: -0.20, ceilingDelta: 0.02, softDelta: -0.15 },
  };

  // ============================================
  // ESTADO
  // ============================================

  const masteringState = {
    lastGenre: null,
    lastPhase: null,
    lastAppliedAt: 0,
    appliedCount: 0,
    suspended: false,
  };

  // Throttle: no aplicar mastering más de una vez cada N ms para evitar zipper noise
  const MIN_INTERVAL_MS = 450;

  // ============================================
  // APLICACIÓN
  // ============================================

  function getGenreProfile(genre) {
    const key = String(genre || 'default').toLowerCase();
    const perfil = GENRE_MASTERING[key] || GENRE_MASTERING.default;
    // EL DUB VA LIMPIO (2026-10-22, el usuario: «asiandub lo oigo un poco como saturado»). Asiandub heredó el
    // máster de dnb (soft-clip 0,42, compresión 0,55) y el perfil `electronic` (drive 14/30, fuzz 0,14): cuatro
    // saturadores en cadena sobre un sub que ES el género. Un dub de verdad es profundo y limpio —el dub jamaicano de mesa
    // saturaba la cinta, no el máster—; el modelo es reggae (0,20 / 0,40). El tono (eqBands) se queda: graves y
    // aire con hueco en los medios siguen siendo su firma. Knob: ASIANDUB_MASTER_LIMPIO = false → el de dnb.
    if (key === 'asiandub' && window.ASIANDUB_MASTER_LIMPIO !== false) {
      return { ...perfil, compBase: 0.42, softClipBase: 0.20, ceiling: 0.95 };
    }
    return perfil;
  }

  // FUSIÓN CON EL COLOR DE SU BASE (2026-10-19, el usuario: fusión tiene que ser «épica, cañera, innovadora,
  // bella, alucinante»). Las nueve caras pasaban por el mismo máster de fusión, así que dark-synthpop y
  // electro-funk salían con el mismo tono. Ahora el tono (eqBands) es el de la base de la cara, y la dinámica
  // la MÁS dura de las dos: el color cambia con la cara, la pegada nunca baja de la de fusión.
  // Knob: window.FUSION_MASTER_DE_LA_BASE = false → el máster de fusión para todas.
  function perfilDeFusionConSuBase(perfilDeFusion) {
    if (window.FUSION_MASTER_DE_LA_BASE === false) return perfilDeFusion;
    let base = '';
    try { base = typeof window.fusionBaseActiva === 'function' ? String(window.fusionBaseActiva() || '') : ''; } catch (e) { base = ''; }
    const perfilDeLaBase = GENRE_MASTERING[base.toLowerCase()];
    if (!perfilDeLaBase || perfilDeLaBase === perfilDeFusion) return perfilDeFusion;
    return {
      ...perfilDeFusion,
      eqBands: perfilDeLaBase.eqBands,
      compBase: Math.max(perfilDeFusion.compBase, perfilDeLaBase.compBase),
      softClipBase: Math.max(perfilDeFusion.softClipBase, perfilDeLaBase.softClipBase),
      ceiling: Math.min(perfilDeFusion.ceiling, perfilDeLaBase.ceiling),
    };
  }

  function getPhaseModifier(phase) {
    const key = String(phase || 'groove').toLowerCase();
    return PHASE_MODIFIERS[key] || PHASE_MODIFIERS.groove;
  }

  // EL SUBSÓNICO ANTES DE SATURAR (2026-10-04, el usuario: "¿se oye un poco sucia, distorsionada, los
  // graves?… gabber, techno, hard-techno, industrial", con cascos, altavoz y a veces en el ordenador).
  // Medido con oido:tanda (semilla 7, 25 s, control de ruido en la misma tanda): la banda de 20-40 Hz,
  // que no reproduce ningún casco ni altavoz pequeño, era el 52 % de la energía de hardtechno e
  // industrial, el 30 % de gabber y el 13 % de techno, y entraba ENTERA en el drive y el fuzz del máster
  // (el filtro de cabeza estaba a 20 Hz en escritorio: solo quitaba la continua). Subirlo a 35 Hz quita
  // 4,5-6 dB de esa banda y el grave que SÍ se oye (40-80 Hz) gana 0,9-1,8 dB, porque deja de competir
  // con ella en los saturadores y el limitador. La cama de rumble no era (apagarla: Δ dentro del ruido),
  // ni el soft-clip ni el realce de graves del EQ (ídem). Solo los cuatro géneros medidos; en móvil
  // detectado el filtro sigue en sus 90 Hz.
  // antes) · window.SUBSONICO_HZ (número: manda sobre la tabla, en cualquier género).
  // dubstep y drumandbass (misma tarde, "suena saturado" en dubstep con cascos): 20-40 Hz −2,9 y −4,2 dB,
  // grave audible +1,6 y +1,2 dB. trap NO: su 808 vive ahí (79 % de la energía) y a 35 Hz el nivel cae 3 dB.
  // house y deephouse (2026-10-13, «mucho más rústicos que lo que se escucha por ahí»): la banda de 20-40 Hz era
  // la MÁS FUERTE de la mezcla de house (−16,6 dB frente a −22,9 en 40-60) y el sub sobre los medios +12 dB, por
  // encima de las seis referencias reales (−0,2 … +8,5). Lo ponen el bombo y el bajo a la vez.
  // industrial 35 → 45 y dark (sin fila: 20) → 45 (2026-11-10, repaso de los duros contra sus referencias): la octava de
  // 31 Hz salía a −5,1 y −4,3 dB del total (referencias −25 y −20) y se comía el margen del máster. Con 45 Hz: dark 31 Hz
  // −10,2, 63 Hz −5,9 → −4,7, medios +3,6 dB y crest 6,7 → 8,5; industrial 31 Hz −7,2, 63 Hz −4,3 → −3,0, crest 9,7 →
  // 11,6. Bajar la dosis del sub limpio NO vale aquí: adelgaza los 63 Hz. Lo que queda de sótano lo ponen el bombo del
  // worklet y el rumble (hard techno lo curó pasando su bombo a la ruta nativa el 10-24).
  const SUBSONICO_HZ_POR_GENERO = { hardtechno: 35, industrial: 45, dark: 45, gabber: 35, techno: 35, dubstep: 35, drumandbass: 35, house: 35, deephouse: 35, orbita: 35 /* 10-28: club, mismo suelo que techno */ };
  function aplicarSubsonicoDelGenero(genre) {
    const filtro = window.masterHighpassNode;
    const ctx = window.audioCtx;
    if (!filtro || !ctx || !filtro.frequency) return;
    if (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) return;   // el móvil ya filtra a 90 Hz
    // La mano del DJ tiene el filtro (dj-palancas.js, barrido de graves en la subida de los duros): no se le quita.
    if (window.__djPalancasTablas?.barridoDeGravesActivo?.()) return;
    const pedido = Number(window.SUBSONICO_HZ);
    const delGenero = SUBSONICO_HZ_POR_GENERO[genre] || 20;
    const hz = Number.isFinite(pedido) ? Math.max(20, Math.min(60, pedido)) : delGenero;
    if (Math.abs(Number(filtro.frequency.value) - hz) < 0.5) return;
    filtro.frequency.setTargetAtTime(hz, ctx.currentTime, 0.3);
  }

  /**
   * Aplica cadena de mastering coherente con género + fase.
   * Seguro de llamar cada bar; internamente throttlea.
   */
  // TABLAS DE LA DOSIS DEL SUB LIMPIO POR GÉNERO (sacadas de applyMasteringForGenreAndPhase el 2026-10-28 por tamaño).
  // A LA MEDIDA DE LAS REFERENCIAS (2026-10-22, «revisa a fondo, hay mucha diferencia»). oido:ficha contra 42 pistas
  // reales bajadas de YouTube (scripts/oido/referencias-youtube.txt), offline, semilla 7: la energía bajo 110 Hz frente
  // a la de 400-4000 sobraba 3-25 dB en casi toda la electrónica (goa 15,6 · trance 24,5 · house 16,9 · edm 14,5) y
  // lo que canta quedaba 10-20 dB por debajo de la música real del género. Dosis por dos pasadas de medida (dosis ×
  // 10^(−sobra/20)); deephouse y techhouse ya estaban en rango y no tienen fila. OJO: el 10-05 se midió EN DIRECTO
  // que house «con 0,25 adelgazaba» — esto es offline, y el veredicto es del oído. Knob: SUB_LIMPIO_DE_LAS_REFERENCIAS.
  const DOSIS_DE_LAS_REFERENCIAS = {
    goa: 0.085, house: 0.05, edm: 0.065, drumandbass: 0.075, dubstep: 0.095, acid: 0.12, trance: 0.04,
    techno: 0.08, hardtechno: 0.12, psytrance: 0.19, minimal: 0.2, synthwave: 0.18,
    // LOS GÉNEROS QUE ESTRENAN REFERENCIA (2026-10-27, punto 3 de la auditoría: 103 pistas más, 33 géneros). Misma
    // vara y misma fórmula, offline semilla 7 contra la mediana de sus 3-4 referencias: el grave bajo 110 Hz frente a
    // los medios sobraba 17 dB en country, 20 en gospel, 9 en rnb, 10 en disco, 7 en cinematic, 23 en orchestral,
    // 14 en classical y 25 en nativeamerican (la octava de 63 Hz hasta 15 dB sobre la mediana; la de 125, en rango).
    // Los acústicos apenas tienen sub propio: lo que sobraba era casi todo esta rama. Primera pasada; el oído decide.
    country: 0.05, gospel: 0.035, rnb: 0.2, disco: 0.11, cinematic: 0.155, orchestral: 0.025, classical: 0.07, nativeamerican: 0.02,
    // LA TANDA DE LOS 25 (2026-10-28, los géneros con referencia nueva que faltaban por la ficha; offline semilla 7,
    // 60 s desde el compás 24, dosis = 0,35 × 10^(−exceso/20) con exceso = (graves−medios nuestro) − (graves−medios
    // de la mediana de sus referencias)). Sobraba 26 dB en medieval, 23 en balkan, 19 en arabic, 17 en world, 15 en
    // reggaeton y salsa, 12 en latin, 11 en drill, 9 en blues, 7 en ska/afrobeats/breakbeat, 5-6 en asiandub/bossanova/
    // indian/trap, 4 en lofi/chillout. Sin fila (en rango, ±2,5 dB): acustico, newage, raggamuffin, gypsyswing, jungle,
    // reggae; hardcore y gabber tampoco: ahí lo que falta son los medios, no sobra el sub. OJO: en los diez géneros con
    // los agudos apagados (blues, latin, salsa, reggaeton, drill, jungle, balkan, afrobeats, raggamuffin, reggae) la
    // banda de medios sale baja por otra causa y el exceso va algo inflado: segunda pasada cuando se arregle aquello.
    medieval: 0.017, balkan: 0.026, arabic: 0.038, world: 0.048, reggaeton: 0.064, salsa: 0.065, latin: 0.085,
    drill: 0.094, blues: 0.13, ska: 0.15, afrobeats: 0.16, breakbeat: 0.16, asiandub: 0.17, bossanova: 0.19,
    indian: 0.2, trap: 0.2, lofi: 0.22, chillout: 0.23,
    // HARDCORE Y GABBER (misma tanda, segunda mirada): sin fila llevaban el 0,35 por defecto, el más alto, y su
    // octava de 31 Hz salía 18-22 dB sobre la mediana (−6/−9 frente a −28/−27) con los medios 13 dB hundidos por el
    // total normalizado. Exceso graves−medios 16 (hardcore) y 7 (gabber) → 0,06 y 0,16; la pegada del bombo nativo
    // no pasa por esta rama. El oído decide.
    hardcore: 0.06, gabber: 0.16,
    // DEEPHOUSE (2026-12-13, primera ficha de sus ocho caras): sin fila llevaba el 0,35 por defecto («ya estaba en rango»
    // el 10-22; ya no). Las ocho caras salían con la octava de 63 Hz a −0,3 dB del total (referencias −3,4) y los medios
    // en −22 (−8,5): esta rama metía el sub 16 dB sobre todo lo demás. Misma fórmula: exceso graves−medios 16,3 dB →
    // 0,35 × 10^(−16,3/20). Con el tope de compensación de house, para que no salga más alto que él.
    deephouse: 0.054,
    // órbita (2026-10-28, «sin contundencia ni espacial»): sin fila llevaba el 0,35 por defecto, 4×
    // el de techno. Medido en el render base: graves −0,4 dB con los medios en −17,5 (techno de
    // referencia: −2,6 / −9,6) — el sub lo tapaba todo y lo que quedaba era mono y sin filo. No
    // tiene referencias propias: toma la de techno con un pelo más, su parentesco de club.
    orbita: 0.1,
    // fusión (2026-10-29, «todavía no suena a mis referentes», parafraseado): sin fila, 0,35. Medido frente a sus 36
    // referencias: graves −0,3/−0,7 con los medios a −15/−18 (refs −3,6/−6,3) y crest 6-8,5 (refs 12,3) en
    // breaks-psicodelicos, cine-breaks y dark-synthpop; con 0,08, dark-synthpop pasa a −4,8/−9,5/crest 14,8 (la referencia de synthpop frío
    // −2,5/−8,6/12,2). Un pelo por encima de techno porque −4,8 quedaba corto. Una cara puede pedir la suya
    // con `dosisSub` en su receta (crossover-rage: su bajo eléctrico VIVE en esta rama).
    fusion: 0.1,
  };
  // hardtechno 0,06 → 0,12 (2026-10-23, ficha POR OCTAVAS, que esta tabla no miraba: medía todo lo de bajo 110 Hz junto).
  // A 0,06 la octava del bombo (63 Hz) caía 4 dB bajo las referencias y la caja (125 Hz) sobraba 4,5: a 0,12 el bombo
  // entra en su rango y la caja baja 2 dB sin tocar los medios; a 0,20 ya se los come. A/B: MASTER_SUB_LIMPIO_GAIN=0.06.
  // Quitar sub quita sonoridad (goa −7 LU, house −5,6): casi toda la que medía el máster de club era grave. La suma
  // del máster va ANTES del compresor, el makeup, el soft-clip y el limitador, así que subirla empuja contra ellos
  // sin pasar del techo. +0,45 dB por cada dB de sub que se quita (medido en goa, house, edm, dnb y acid), tope +8.
  // Knob: SUB_LIMPIO_COMPENSA = false.
  // EL HOUSE NO SE COMPENSA ENTERO (2026-10-26, usuario: «¿por qué el house se oye mucho más alto que hardtechno?»).
  // Con su dosis 0,05 la fórmula le daba ×2,40 (+7,6 dB) frente al ×1,62 del hardtechno: medido en 3 s, el house
  // lleno a −9,4/−12,8 LUFS contra −15 plano del hardtechno, +0,3 dBTP y 8 dB más de presencia. Lo que empuja
  // en el house son medios y agudos, que suenan más que el sub que sustituyen. Tope ×1,7 (como hardtechno).
  const TOPE_COMPENSACION_POR_GENERO = { house: 1.7, deephouse: 1.7 };

  // EL MÁSTER DE METAL RECORTABA EN SECO (2026-10-30, usuario: «mira los chasquidos agudos de las guitarras»). Los
  // acordes de quinta de la rítmica llevaban un chisporroteo por encima de 8 kHz que el ampli no pone (en el bus de
  // música, −111 dB a 8 kHz). Lo ponía el máster, y no por su saturación: la mezcla entra al drive por encima de 1 y un
  // WaveShaper recorta en seco todo lo que pasa de ±1, sea cual sea su curva (con drive, fuzz y soft-clip a cero el
  // agudo solo bajaba 3 dB y el pico se quedaba en 0,34, un tercio: el techo de la curva lineal). Distorsión dura
  // sobre una guitarra ya distorsionada = intermodulación. Se baja la entrada antes del drive y se devuelve el nivel
  // en la suma, después del fuzz: drive y fuzz saturan como se diseñaron y el compresor ve lo mismo que antes.
  // Medido (thrash s7, 30 s): guitarra separada 8-16 kHz −26,9 → −42,9 dB, −10,0 → −9,8 LUFS, pico −1,6 → −1,4 dBFS.
  // [dB menos a la entrada, dB devueltos en la suma]: devolver los 12 enteros sube 1,5 dB (el drive comprimía).
  // + los otros muros de guitarra (mismo día, s7, 30 s, guitarra separada 8-16 kHz): hardrock −33,0 → −47,8 (el mismo
  // mal que metal; con 11 subía 0,7 LU, por eso 10), punk −42,8 → −49,5 y grunge −42,6 → −48,4, volumen igual (±0,3 LU).
  // hardrock 10 → 11 (2026-12-16): con el drive a la mitad (7ae9f7153) perdía 1,5-2 dB. Devolver 12 lo recuperaba entero
  // (−0,1 / +0,5 dB, mismo espectro) pero bajaba la cresta 1,5 dB (13,4 → 11,9: menos golpe); 11 reparte: la mitad del
  // volumen sin aplastar el golpe.
  // metal 11 → 9,5 (2026-12-16, el usuario: «falta chispa»; eligió «a medias»): metal era de lo más alto de Ravero
  // (−11 dBFS rms; rock −12,6, hardrock −13,8) y el limitador se comía el golpe: la batería entra 9,5 dB bajo el muro y
  // subirla no movía la cresta (9,7). Con 8 (thrash s7): cresta 9,8 → 12,4, golpe −6,8 → −5,9 y ataque 4,5 → 5,1, como
  // las referencias, pero −2,8 dB de volumen y más oscuro. 9,5 es la mitad del camino: medido seguido contra 11 (thrash
  // s7, lazo de sonoridad apagado) cresta 11,2 → 12,5, −0,9 dB. OJO al comparar renders de thrash de horas distintas:
  // el mismo código sale a veces con medios/agudos 4-5 dB más bajos (estado de la canción, no el máster).
  const ENTRADA_DEL_MASTER_DB = { metal: [-12, 9.5], hardrock: [-12, 11], punk: [-12, 11], grunge: [-12, 11] };
  function entradaDelMaster(claveDosis, compensacion) {
    const [entradaDb, devueltoDb] = ENTRADA_DEL_MASTER_DB[claveDosis] || [0, 0];
    const trimDeSerieDb = Number.isFinite(Number(window.MASTER_SUB_LIMPIO_TRIM_DB)) ? Number(window.MASTER_SUB_LIMPIO_TRIM_DB) : -3;
    return {
      trimDeEntrada: Math.pow(10, (Math.max(-12, Math.min(6, trimDeSerieDb)) + entradaDb) / 20),
      sumaPedida: compensacion * Math.pow(10, devueltoDb / 20),
    };
  }

  function applyMasteringForGenreAndPhase(options = {}) {
    const state = window.state || {};
    if (!state.autoComposerEnabled) return null;
    if (state.autoComposerMasteringEnabled === false) return null;
    // MODO MÓVIL HONESTO: REVERTIDO el bypass del trío (F2). Medido a oído: sin el trío,
    // los electrónicos de bajo/breaks pesados (dubstep, breakbeat) se disparaban de volumen
    // y "se volvían locos" = dinámica SIN CONTROL golpeando el brick-wall. Y el bypass no
    // ahorraba CPU real: los nodos (compresor/ceiling/soft-clip) están SIEMPRE cableados y
    // procesan cada muestra igual; el trío solo AJUSTA sus parámetros (coste per-bar mínimo).
    // Mejor tenerlos bien seteados (compresión/limitación por género) que en valores neutros.
    if (masteringState.suspended) return null;

    const generoCrudo = String(options.genre || state.autoComposerGenre || 'default').toLowerCase();
    // GÉNEROS VIRTUALES (2026-08-25): sueño y órbita se reescriben a 'ingravidez' en el
    // setter, así que ni state.autoComposerGenre ni el `genre` que pasa band-composer
    // valen nunca 'sueno'/'orbita' — las filas dedicadas de GENRE_MASTERING (sueño con
    // ceiling 0.90 y compresión 0.42 "sin picos ni brillo que despierte"; órbita con su
    // pulso controlado) eran INALCANZABLES desde que se escribieron. Se resuelve aquí
    // arriba y no en getGenreProfile a propósito: el trinquete de abajo compara contra
    // masteringState.lastGenre, y si la clave virtual no llegase hasta él, encender el
    // modo sin cambiar de género no re-aplicaría nada durante MIN_INTERVAL_MS.
    const genre = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(GENRE_MASTERING, generoCrudo) : generoCrudo;
    const phase = String(options.phase || state.autoComposerMacroPhase || 'groove').toLowerCase();
    const rawIntensity = Number(options.intensity ?? state.autoComposerIntensity ?? 0.6);
    const intensity = Number.isFinite(rawIntensity) ? clamp(rawIntensity, 0, 1) : 0.6;
    const force = Boolean(options.force);

    const now = Date.now();
    const same = (genre === masteringState.lastGenre && phase === masteringState.lastPhase);
    if (same && !force && now - masteringState.lastAppliedAt < MIN_INTERVAL_MS) {
      return null;
    }

    const profile = genre === 'fusion' ? perfilDeFusionConSuBase(getGenreProfile(genre)) : getGenreProfile(genre);
    const mod = getPhaseModifier(phase);
    aplicarSubsonicoDelGenero(genre);

    // EL FACTOR DE NYQUIST, EN UN SOLO SITIO (2026-09-01). Vivía inline aquí y solo escalaba
  // el soft-clip; el drive del máster —que también es un waveshaper, y en los géneros duros
  // el más caliente de los dos— se quedaba fuera de la única red anti-alias que no cuesta
  // CPU. Publicado para que setDrive lo use sin copiarlo (una copia más que divergir, no).
  function factorSaturacionPorNyquist() {
    const srRadio = Number(window.RadioEstado && window.RadioEstado.sampleRate);
    const ctx = window.audioCtx;
    const srEfectivo = (Number.isFinite(srRadio) && srRadio > 0)
      ? srRadio
      : ((ctx && Number(ctx.sampleRate)) || 48000);
    if (srEfectivo >= 44100) return 1;
    const lineal = Math.max(0.35, Math.min(1, srEfectivo / 44100));
    // MÁS FUERTE EN LA FAMILIA DURA (2026-09-03, oído en móvil por Bluetooth: hard techno e
    // industrial "sucio" a 32 kHz con CPU de sobra, y "fatal" con esta red apagada → la red
    // es la palanca y a 32 kHz (factor 0,73) se queda corta para los que más saturan). Se
    // eleva a una potencia: 32 kHz → 0,62, 24 kHz → 0,40, sin tocar al resto de géneros.
    // Knob: window.SATURACION_NYQUIST_POTENCIA_DUROS (def 1.5; 1 = como los demás).
    const generoNyq = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
    if (/^(hardtechno|industrial|gabber|hardcore|dark|techno|minimal|acid|dubstep|drumandbass|dnb|jungle|psytrance)$/.test(generoNyq)
        || window.PalimpsestoCorpus?.modoDuro?.() === true) {   // (11-19) el palimpsesto hard satura su máster (clip 0,5) igual
      const potencia = Number.isFinite(Number(window.SATURACION_NYQUIST_POTENCIA_DUROS))
        ? Math.max(1, Number(window.SATURACION_NYQUIST_POTENCIA_DUROS)) : 1.5;
      return Math.max(0.3, Math.pow(lineal, potencia));
    }
    return lineal;
  }
  window.factorSaturacionPorNyquist = factorSaturacionPorNyquist;

  // Calcular valores finales
    let comp = clamp(profile.compBase + mod.compDelta + intensity * 0.05, 0, 0.82);
    let ceiling = clamp(profile.ceiling + mod.ceilingDelta, 0.85, 0.96);
    // MENOS SATURACIÓN CUANDO HAY MENOS NYQUIST (2026-08-29, oído: "en radio los géneros
    // hard no aguantan, se oyen sucios"). Un waveshaper genera armónicos MUY por encima de
    // la señal; lo que pasa de Nyquist no se pierde: se REFLEJA hacia abajo como alias, y
    // ese alias no es armónico de nada — se oye como suciedad metálica. En directo (48 kHz)
    // queda arriba y molesta poco; el render de radio corre a 32 kHz y baja a 22 e incluso
    // a 16 kHz en los niveles de calidad bajos, o sea Nyquist en 8 kHz.
    //
    // Y NADIE lo estaba mirando: la cadena aplicaba los mismos valores a 48 que a 16 kHz.
    // A los hard les toca más fuerte porque son los que más saturan (softClip 0,42-0,55 y
    // realce de agudos de +2,6 a +3,4 dB, los más altos de la tabla). Además cuatro
    // saturadores del grafo (driveNode, masterFuzzNode, instrumentSaturator,
    // instrumentWavefolder) NO tienen oversample, así que su alias entra entero.
    //
    // Se atenúa en proporción al Nyquist disponible en vez de gastar CPU en oversample:
    // en radio la CPU es el recurso crítico (a menos de 1,6× de velocidad el propio motor
    // baja el sample rate, que empeoraría el alias — un lazo que se realimenta).
    const factorNyquist = window.factorSaturacionPorNyquist();
    // Escalas para el A/B de oído de la suciedad (2026-10-04): window.SOFTCLIP_ESCALA y window.GRAVE_MASTER_ESCALA
    // (números; sin ellas, 1). La primera multiplica el soft-clip del perfil; la segunda, su realce de graves.
    const escalaSoftClip = Number.isFinite(Number(window.SOFTCLIP_ESCALA)) ? Math.max(0, Number(window.SOFTCLIP_ESCALA)) : 1;
    // Con el limitador con anticipación intercalado (limitador-de-master.js), el soft-clip deja de ser el techo:
    // baja a la mitad y se queda como color, no como freno (PLAN-DIEZ F2.3; apagarlo apaga también esto).
    const limitadorActivo = Boolean(window.LimitadorDeMaster && window.LimitadorDeMaster.estado().activo);
    const softClip = clamp((profile.softClipBase + mod.softDelta + intensity * 0.04) * factorNyquist * escalaSoftClip * (limitadorActivo ? 0.5 : 1), 0, 0.85);
    // MODO SUEÑO: el perfil de ingravidez es "muy dinámico" (poca compresión, techo
    // alto) → deja pasar picos que sobresaltan al dormir. Lo domamos: más compresión
    // y techo algo más bajo, sin añadir saturación. Ver ingravidez-sleep-mode.js.
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
      comp = clamp(comp + 0.24, 0, 0.82);
      ceiling = clamp(ceiling - 0.05, 0.85, 0.96);
    }
    // MODO ÓRBITA ("suena sucio"): mismo problema, signo contrario — el perfil "muy
    // dinámico" de ingravidez (compBase 0.18, softClip 0.08) casi no limita, y órbita
    // es un género de BAILE caliente (medido: pico +3.56 dB, ~3000 ppm al borde del
    // clip = la suciedad era CLIPPING digital, no el bus de mugre). Pegamento de
    // electrónica: más compresión y techo de club; el soft-clip sube vía knob para
    // domar el pico sin re-perfilar. Knob: window.ORBITA_MASTER_GLUE (0..1, def 1).
    if (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) {
      const glueOrbita = Number.isFinite(Number(window.ORBITA_MASTER_GLUE))
        ? Math.max(0, Math.min(1, Number(window.ORBITA_MASTER_GLUE))) : 1;
      // Glue moderado: comprimir mucho aquí ERA contraproducente (el makeup del
      // compresor re-calentaba la señal hacia el clip de seguridad, medido A/B).
      comp = clamp(comp + 0.18 * glueOrbita, 0, 0.82);
      ceiling = clamp(ceiling - 0.04 * glueOrbita, 0.85, 0.96);
    }

    // ELECTRÓNICOS SUENAN FLOJOS EN GLOBAL: el compresor máster tiene un makeup que
    // INFRA-compensa al subir la compresión (core/master-chain.js:160-176 — el makeupDb
    // encoge al subir el threshold), así que la familia electrónica —con el compBase más
    // alto de la tabla (techno/dubstep/industrial/dnb 0.70 vs jazz/soul 0.30)— sale ~2-3 dB
    // por debajo de los acústicos pese a ser MÁS densa. El código ya documenta que empujar
    // el BUS lo ensucia (el limiter machaca los picos del kick → "sucio", no más fuerte),
    // así que la palanca correcta es comprimir MENOS aquí: menos reducción de ganancia sin
    // makeup que la recupere = más nivel de salida. Alivio conservador, acotado a la familia
    // electrónica, y con el soft-clip+ceiling protegiendo el pico. A/B en vivo con
    // window.ELECTRONIC_COMP_RELIEF (0 = desactiva, valor por defecto 0.12 ≈ un paso de comp).
    const esClubFusion = String(genre || '').toLowerCase() === 'fusion'; // máster de club sin el resto del set
    if (esClubFusion || (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genre))) {
      const electronicCompRelief = Number.isFinite(Number(window.ELECTRONIC_COMP_RELIEF))
        ? Number(window.ELECTRONIC_COMP_RELIEF) : 0.12;
      comp = clamp(comp - electronicCompRelief, 0, 0.82);
    }
    // LOUDNESS DRIVE por familia (electrónicos a "nivel club"): se fija AQUÍ, con el género
    // que se está PROCESANDO (`genre` = options.genre), y lo lee setMasterCompression justo
    // después (empuja el makeup→soft-clip→limiter). Se fija en cada llamada, así que el
    // género actual manda y no arrastra del anterior; NO derivarlo de state en
    // setMasterCompression (en transiciones va desfasado y el drive se filtra al género
    // equivocado — medido). Dinámicos → 1.0 (viven de la dinámica, no aplastar). Default 1.8
    // CALIBRADO con el render audit LUFS (techno/dubstep -17→-12, 0% clip, crest ~11). A/B
    // en vivo: window.HARD_LOUDNESS_DRIVE (1 = desactiva el drive de electrónicos).
    const hardLoudnessDrive = Number.isFinite(Number(window.HARD_LOUDNESS_DRIVE))
      ? Number(window.HARD_LOUDNESS_DRIVE) : 1.8;
    // LOUDNESS DRIVE POR FAMILIA — el makeup pre-limiter es la palanca LIMPIA de loudness
    // (subir el bus ensucia: el limiter machaca los picos; medido). Antes solo los
    // electrónicos recibían drive (1.8) y TODO lo demás quedaba a 1.0 → los géneros de banda
    // (salsa/rock/latin/funk…) salían -17..-20 LUFS, muy por debajo del estándar, pese a NO
    // ser dinámicos por diseño (render audit LUFS). Ahora tres niveles:
    //  · electrónicos → drive de club (1.8): kick denso, aguantan el empuje.
    //  · dinámicos/atmosféricos (jazz/árabe/clásica/ambient…) → drive PEQUEÑO (1.18): suben
    //    un punto pero conservan el aire/ornamentación que los define (empujarlos a nivel
    //    comercial los saturaba — decisión previa validada a oído).
    //  · resto (banda/rítmicos) → drive MODERADO (1.45): compiten en loudness sin machacar.
    // El brick-wall (0.985) + ceiling-comp garantizan 0 clipping; el tope del makeup (2.6)
    // acota el pico. A/B en vivo: window.ACOUSTIC_LOUDNESS_DRIVE / window.DYNAMIC_LOUDNESS_DRIVE.
    const DYNAMIC_LOUDNESS_GENRES = new Set([
      'arabic', 'indian', 'nativeamerican', 'jazz', 'blues', 'bossanova',
      'soul', 'ambient', 'lofi', 'chillout', 'newage', 'classical', 'orchestral', 'cinematic',
      'world', 'celtic', 'gypsyswing', 'ingravidez', 'sueno',
      // Los tres géneros rescatados (2026-09-05): en los tres la DINÁMICA es el género.
      // El gospel entero es un crescendo; el country es madera sonando en una sala; el R&B
      // deja sitio a una voz. El drive de banda (1.45) les aplastaría eso.
      'gospel', 'country', 'rnb',
      // acustico (2026-08-24): canción de autor = dinámica y aire; el drive de banda
      // (1.45) le aplastaba la respiración que lo define.
      'acustico',
    ]);
    const dynamicDrive = Number.isFinite(Number(window.DYNAMIC_LOUDNESS_DRIVE))
      ? Number(window.DYNAMIC_LOUDNESS_DRIVE) : 1.18;
    // 1,45 → 1,3 (2026-10-17, PLAN-DIEZ F2.4): medido en directo con el lazo en reposo (trim 1,00), el makeup
    // de banda/urbanos llegaba al tope (2,5 = +8 dB) y dejaba reggaeton a −11,3 LUFS con cresta 4,6 y rock a −11,6
    // con 5,7: por encima del objetivo (−12) y aplastados por el propio máster. Un decibelio menos de empuje antes del
    // soft-clip es la palanca limpia. Knob: LOUDNESS_OBJETIVO_DOCE = false → 1,45.
    const bandDrive = Number.isFinite(Number(window.ACOUSTIC_LOUDNESS_DRIVE))
      ? Number(window.ACOUSTIC_LOUDNESS_DRIVE) : (window.LOUDNESS_OBJETIVO_DOCE === false ? 1.45 : 1.3);
    // LOS DUROS DE BOMBO, SIN EL EMPUJE DE CLUB (2026-09-11, usuario en hardtechno: "demasiado densos,
    // les falta nitidez, kick y snare sucios"). Medido con --stems (semilla 7, compás 44): los buses llegan
    // al máster con 14-16 dB de crest y el máster se come 8,1 dB en hardtechno (techno 3,5, house 1,8). Su
    // makeup ya iba al tope 2,6 y el compresor de techo + limitador trabajaban sin soltar sobre un bombo
    // distorsionado a 160 BPM. Drive 1,0 → el máster se come 5,6 dB (crest 6,0 → 8,2), unos 2 dB menos de
    // nivel. El lazo del medidor tiene su objetivo rebajado para estos mismos géneros.
    // Knob: window.HARD_KICK_LOUDNESS_DRIVE (def 1.0; 1.8 = como antes).
    // + dubstep y drumandbass (2026-10-04, "suena saturado… aún suena roto un poco", con cascos): medido
    // con eval:volumen al 100 %, el 24 y el 27 % de sus muestras dentro de la rodilla del soft-clip (house 6 %),
    // entrando al máster a −4,6 y −3,5 dB RMS con el makeup al tope. Mismo mal que aquí arriba: el reese y el
    // sub, como el bombo distorsionado, no aguantan el empuje de club. Siempre activo (knob inlineado el 2026-10-17).
    // + techno (2026-10-05, usuario comparando con temas reales: "las muestras tienen más vida, más cadencia y
    // un sonido infinitamente más claro, definido"). Medido: crest 5,8 dB contra 10,6-15,2 de siete referencias
    // de techno, y en directo el 12 % de sus muestras en la rodilla del soft-clip (eval:volumen, 09-30): el pulso
    // aplastado es la "cadencia" que falta. Siempre activo (knob inlineado el 2026-10-17: oído y aceptado).
    const GENEROS_DUROS_DE_BOMBO = generosSinEmpujeDeClub();
    const hardKickLoudnessDrive = Number.isFinite(Number(window.HARD_KICK_LOUDNESS_DRIVE))
      ? Number(window.HARD_KICK_LOUDNESS_DRIVE) : 1.0;
    let familyDrive;
    if (GENEROS_DUROS_DE_BOMBO.has(String(genre || '').toLowerCase())) {
      familyDrive = hardKickLoudnessDrive;
    } else if (esClubFusion || (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genre))) {
      familyDrive = hardLoudnessDrive;
    } else if (DYNAMIC_LOUDNESS_GENRES.has(genre)) {
      familyDrive = dynamicDrive;
    } else {
      familyDrive = bandDrive;
    }
    // DRIVE DEL DROP (oído 08-26 "dale al drive del drop en las caras duras"): en
    // fusión, cuando la fase es peak/final y la cara es del subconjunto duro, el
    // makeup pre-limiter muerde más — la suciedad del drop de big beat, SOLO en el
    // drop (en el cuerpo se retira, que la dinámica respire). Knob:
    // window.FUSION_DROP_DRIVE (multiplicador, def 1.18; 1 lo apaga).
    // RELIEVE DE LOUDNESS (oído 08-26 "es como muy plano en general"): el drive de
    // club (1.8) empujaba IGUAL toda la canción — mismo loudness en verso y en drop
    // = plano por definición. En fusión el cuerpo se retira (×0.88 ≈ −1 dB de makeup)
    // y el drop de las caras duras muerde por encima: el loudness también dramatiza.
    // Knob: window.FUSION_BODY_DRIVE_RELIEF (def 0.88; 1 lo apaga).
    if (genre === 'fusion' && phase !== 'peak' && phase !== 'final') {
      const bodyRelief = Number.isFinite(Number(window.FUSION_BODY_DRIVE_RELIEF))
        ? Math.max(0.7, Math.min(1, Number(window.FUSION_BODY_DRIVE_RELIEF))) : 0.88;
      familyDrive *= bodyRelief;
    }
    if (genre === 'fusion' && (phase === 'peak' || phase === 'final')) {
      let caraDrive = '';
      try {
        caraDrive = String((typeof window.getActiveSongRecipe === 'function'
          ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
      } catch (e) { caraDrive = ''; }
      // rabia y riffsaturado (2026-10-19): las dos caras más duras de las nueve de ahora se quedaron fuera de esta lista,
      // escrita cuando fusión tenía dieciocho caras. Knob: window.FUSION_DURAS_AL_DIA = false → la lista de antes.
      const durasDeAhora = window.FUSION_DURAS_AL_DIA !== false && /^(rabia|riffsaturado|raiztribal)$/.test(caraDrive);
      if (durasDeAhora || /^(bigbeat|indusjungle|hardtek|digitalduro|ebm|fundamental|electrofrances|psicobeat|ragga)$/.test(caraDrive)) { // −balcan (caza gemelas 08-28: recibía el drive del bando duro con el clang dosificado de blanda — máster pegando sin percusión que lo justifique)
        const dropDrive = Number.isFinite(Number(window.FUSION_DROP_DRIVE))
          ? Math.max(1, Math.min(1.4, Number(window.FUSION_DROP_DRIVE))) : 1.18;
        familyDrive *= dropDrive;
      }
    }
    // HOUSE CON RELIEVE (2026-10-11, el usuario escuchando: «suena muy alto… plana, no mucha diferencia entre
    // los tramos… no llega a romper como se espera de un progresivo»). Medido (render progressive s7, RMS cada
    // 2 compases): groove, build, primer drop y groove de vuelta TODOS a −8,2 dB con crest 7 dB, y la apoteosis
    // final a −9,0 — más baja que el groove. El drive de club (1,8) empujaba igual toda la canción: el groove
    // ya vivía contra el limitador y el drop no tenía adónde crecer. Como en fusión (arriba), pero más hondo:
    // el cuerpo se retira y el drop queda por encima, sin aplastarlo. Knob: window.HOUSE_CON_RELIEVE = false.
    // 2026-10-11 (revisión de electrónicos, «dale a todas»): los que viven del DROP llevaban el mismo 1,8 plano —
    // trance/psy/goa/edm sobre todo— y los de groove (minimal, techhouse, deephouse, acid, breakbeat, synthwave) también.
    // [cuerpo, drop]. OJO: no se mide offline (el export programa la automatización del máster de una vez; un render
    // solo ve el valor del cuerpo, −1 dB uniforme); se juzga en directo. Knob: HOUSE_CON_RELIEVE = false apaga la tabla.
    const relieveDelGenero = window.HOUSE_CON_RELIEVE !== false && RELIEVE_DE_MASTER[String(genre || '').toLowerCase()];
    if (relieveDelGenero) {
      familyDrive = (phase === 'peak' || phase === 'final') ? relieveDelGenero[1] : relieveDelGenero[0];
    }
    window.MASTER_LOUDNESS_DRIVE = clamp(familyDrive, 1, 2.2);

    // DOSIS DEL SUB LIMPIO POR GÉNERO (2026-10-05, usuario: "creo que hay algo que baja los medios en exceso
    // y eso produce densidad"). Medido en directo etapa a etapa (techno): la mezcla entra al máster con
    // medios −8,6 dB y sale con −12,9, y la presencia de −33 a −41,7, justo al sumarse la rama del sub
    // limpio (create-audio-graph, dosis 0,35 calibrada el 09-08 cuando el máster aún aplastaba el grave
    // con su distorsión). A/B en vivo con control: techno a 0,25 deja graves −1,2 y medios −6,4, dentro
    // de siete temas reales (−0,6/−1,7 y −5/−10); house (−2,0) y rock (−3,8) ya estaban en su sitio y
    // con 0,25 adelgazaban, así que es POR GÉNERO. Knob global: MASTER_SUB_LIMPIO_GAIN manda sobre todo.
    if (window.masterSubLimpioGain
        && !Number.isFinite(Number(window.MASTER_SUB_LIMPIO_GAIN))) {
      // 2026-10-08 (oído: «los agudos o los medios quedan comidos por los graves»): hardtechno e industrial no
      // tenían fila y llevaban el 0,35 por defecto, el más alto; medido en directo, a 0,12 los medios de
      // hardtechno suben ~2 dB y la presencia ~2,4. Knob DUROS_CON_PRESENCIA = false → la tabla de antes.
      const DOSIS_SUB_POR_GENERO_TABLA = window.DUROS_CON_PRESENCIA === false ? { techno: 0.25 } : { techno: 0.2, hardtechno: 0.15, industrial: 0.15 };
      const claveDosis = String(genre || '').toLowerCase();
      const dosisDeAntes = DOSIS_SUB_POR_GENERO_TABLA[claveDosis] ?? 0.35;
      const dosisDeLaCara = Number((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) ? window.getActiveSongRecipe().dosisSub : NaN);
      const dosisDelGenero = Number.isFinite(dosisDeLaCara) ? dosisDeLaCara
        : ((window.SUB_LIMPIO_DE_LAS_REFERENCIAS !== false && DOSIS_DE_LAS_REFERENCIAS[claveDosis]) || dosisDeAntes);
      const topeCompensacion = TOPE_COMPENSACION_POR_GENERO[claveDosis] ?? 2.5;
      // HARDTECHNO SONABA 5,6 dB MÁS BAJO QUE HARDCORE (2026-10-29, usuario: «hard techno suena más bajo»; render s7:
      // −15,0 LUFS con el pico en 0,60 —ni tocaba el limitador— contra −9,4 de hardcore y −9,6 de hardrock). La
      // compensación se calculaba contra `dosisDeAntes`, y la de hardtechno e industrial se rebajó a 0,15 el 10-08 para
      // darles medios: su sub bajaba de 0,35 a 0,12 pero la suma solo subía ×1,10, mientras hardcore (0,35 → 0,06) se
      // llevaba ×2,21. La rebaja del 10-08 era de color, no de nivel: estos dos se compensan contra la dosis calibrada
      // (0,35), ×1,62, lo que el comentario del 10-26 de aquí arriba ya daba por hecho.
      const BASE_DE_COMPENSACION = { hardtechno: 0.35, industrial: 0.35 };
      const dosisDeReferencia = BASE_DE_COMPENSACION[claveDosis] ?? dosisDeAntes;
      const compensacion = window.SUB_LIMPIO_COMPENSA === false ? 1
        : Math.min(topeCompensacion, Math.pow(dosisDeReferencia / Math.max(0.01, dosisDelGenero), 0.45));
      const { trimDeEntrada, sumaPedida } = entradaDelMaster(claveDosis, compensacion);
      try {
        const nodoEntrada = window.masterSubLimpioTrim;
        if (nodoEntrada && Math.abs(nodoEntrada.gain.value - trimDeEntrada) > 0.005) {
          nodoEntrada.gain.setTargetAtTime(trimDeEntrada, nodoEntrada.context.currentTime, 0.5);
        }
        const nodoDosis = window.masterSubLimpioGain;
        if (Math.abs(nodoDosis.gain.value - dosisDelGenero) > 0.005) {
          nodoDosis.gain.setTargetAtTime(dosisDelGenero, nodoDosis.context.currentTime, 0.5);
        }
        const sumaDelMaster = typeof outputBus !== 'undefined' ? outputBus : null;
        if (sumaDelMaster && Math.abs(sumaDelMaster.gain.value - sumaPedida) > 0.01) {
          sumaDelMaster.gain.setTargetAtTime(sumaPedida, sumaDelMaster.context.currentTime, 0.5);
        }
      } catch (error) { window.RedDeFallos?.avisar(error, 'dosis del sub por género'); }
    }

    // 1. EQ: aplicar bandas del género (atenuadas en intro/break, realzadas en peak/final)
    const eqIntensity = (phase === 'intro' || phase === 'outro' || phase === 'break')
      ? 0.55
      : (phase === 'peak' || phase === 'final' ? 1.05 : 0.85);
    const escalaGraveMaster = Number.isFinite(Number(window.GRAVE_MASTER_ESCALA)) ? Math.max(0, Number(window.GRAVE_MASTER_ESCALA)) : 1;
    // MÁSTER PLANO DE BASE (2026-10-16, PLAN-DIEZ F2.2). La tabla realza graves en los ~70 géneros
    // (+1,2…+3,4) y agudos en casi todos (+0,8…+3,2) con los medios en 0 o negativos: una «sonrisa»
    // común que la auditoría midió (medios 4-5 dB por debajo de los extremos antes de comprimir;
    // disco −14, newage −13 frente a referencias). Aquí se le quita a cada banda la MEDIA del catálogo
    // (lo que todos los géneros comparten no es carácter, es la curva del sistema) y queda el relieve
    // RELATIVO entre géneros, que sí es intención. Knob: MASTER_PLANO = false → la tabla tal cual.
    const centro = window.MASTER_PLANO === false ? [0, 0, 0] : centroDelCatalogo();
    const eqLow = (profile.eqBands[0] - centro[0]) * eqIntensity * escalaGraveMaster;
    const eqMid = ((window.DUROS_CON_PRESENCIA === false && String(genre || '').toLowerCase() === 'industrial' ? -2.2 : profile.eqBands[1]) - centro[1]) * eqIntensity;
    // Los agudos empujan justo la banda que aliasa: se atenúan con el mismo factor. No se
    // toca low/mid (no generan reflejo) para no dejar la mezcla sin cuerpo ni brillo base.
    const eqHigh = (profile.eqBands[2] - centro[2]) * eqIntensity * factorNyquist;

    const MC = window.MasterChain || null;

    try {
      if (MC?.setMasterEqBands) {
        MC.setMasterEqBands(eqLow, eqMid, eqHigh);
        if (MC.setMasterEqEnabled) MC.setMasterEqEnabled(true);
      }

      if (MC?.setMasterCompression) {
        MC.setMasterCompression(comp);
      }

      if (MC?.setMasterCeiling) {
        MC.setMasterCeiling(ceiling);
      }

      // Soft clip sigue camino propio: sólo si Auto DJ lo tiene habilitado
      state.autoComposerSoftClipEnabled = true;
      state.autoComposerSoftClipAmount = softClip;
      if (MC?.applySoftClipSettings) {
        MC.applySoftClipSettings();
      }

      // Sincronizar state para UI / persistencia
      state.masterComp = comp;
      state.masterCeiling = ceiling;
      state.masterEqLow = eqLow;
      state.masterEqMid = eqMid;
      state.masterEqHigh = eqHigh;

      // Reflejar en inputs UI si existen (sin disparar eventos en cascada)
      const compInput = document.getElementById('masterComp');
      if (compInput && Math.abs(parseFloat(compInput.value) - comp) > 0.01) {
        compInput.value = String(comp.toFixed(3));
      }
      const ceilingInput = document.getElementById('masterCeiling');
      if (ceilingInput && Math.abs(parseFloat(ceilingInput.value) - ceiling) > 0.005) {
        ceilingInput.value = String(ceiling.toFixed(3));
      }
    } catch (err) {
      console.warn('[AutoDjMastering] Error aplicando cadena:', err);
      return null;
    }

    masteringState.lastGenre = genre;
    masteringState.lastPhase = phase;
    masteringState.lastAppliedAt = now;
    masteringState.appliedCount++;

    return {
      genre,
      phase,
      comp,
      ceiling,
      softClip,
      eqLow,
      eqMid,
      eqHigh,
    };
  }

  function getMasteringStatus() {
    return {
      enabled: !masteringState.suspended,
      lastGenre: masteringState.lastGenre,
      lastPhase: masteringState.lastPhase,
      lastAppliedAt: masteringState.lastAppliedAt,
      appliedCount: masteringState.appliedCount,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const RELIEVE_DE_MASTER = {
    house: [1.25, 1.6],
    trance: [1.3, 1.7], goa: [1.3, 1.7], edm: [1.3, 1.7],
    // PSYTRANCE AL NIVEL DEL CLUB (2026-12-15, «céntrate en las mezclas, que no hagan saltos»). Medido en vivo sin vigía,
    // cuerpo groove/peak: techno −17,5…−19,9 LUFS, trance −17,9…−19,4, house −17,3…−19,7 y psytrance −13,1 (fullon) /
    // −15,1 (progressive) con el lazo ya en su suelo (trim 0,75): el mismo empuje sobre un bajo rodante y un arpegio que
    // no paran salía 4-5 dB más fuerte, y pasar de techno a psytrance era un escalón. 1,3/1,7 → 1,0/1,3 (el drop sigue
    // por encima del cuerpo; 1,0 es el suelo del drive).
    psytrance: [1.0, 1.3],
    minimal: [1.3, 1.55], techhouse: [1.3, 1.6], deephouse: [1.25, 1.5], acid: [1.3, 1.6],
    breakbeat: [1.3, 1.65], synthwave: [1.3, 1.6],
  };
  // ¿Lleva relieve de máster este género? (lo lee también meter-loudness-control: un solo dueño).
  function tieneRelieveDeMaster(genero) {
    return window.HOUSE_CON_RELIEVE !== false && Object.prototype.hasOwnProperty.call(RELIEVE_DE_MASTER, String(genero || '').toLowerCase());
  }

  // LA LISTA DE LOS QUE NO LLEVAN EMPUJE DE CLUB, EN UN SOLO SITIO (2026-10-11, revisión de electrónicos): vivía
  // aquí dentro y meter-loudness-control tenía su COPIA en un regex que no miraba la lista de graves continuos — dos
  // dueños de la misma decisión. El lazo la lee ahora de aquí (esGeneroSinEmpujeDeClub).
  // jungle (10-11): al pasar a electrónico se habría llevado el 1,8 de club que su hermano dnb
  // ya no lleva; va con los graves continuos. dark: arco duro y patrón de techno.
  // fusion (2026-12-28, el usuario: «que no suene sucio, que suene claro y limpio»): sus caras se montan sobre las bases que
  // ya salieron de aquí (industrial, drum and bass, hard techno) y seguían con el 1,8. Medido en cinco caras (90 s): el
  // crest a corto plazo sube de 6,4-8,2 a 8,3-9,6 dB (acid y asian dub: 9,5-11) y el nivel baja 1,4-2,9 LU, a −8…−10 LUFS.
  // El drive del pico de las caras duras (FUSION_DROP_DRIVE) se conserva: muerde sobre 1,0 y no sobre 1,58.
  function generosSinEmpujeDeClub() {
    return new Set(['hardtechno', 'industrial', 'gabber', 'hardcore',
      'dubstep', 'drumandbass', 'jungle',
      'techno', 'dark', 'fusion']);
  }
  function esGeneroSinEmpujeDeClub(genero) {
    return generosSinEmpujeDeClub().has(String(genero || '').toLowerCase());
  }

  const MasteringChainModule = {
    applyMasteringForGenreAndPhase,
    getMasteringStatus,
    getGenreProfile,
    getPhaseModifier,
    GENRE_MASTERING,
    PHASE_MODIFIERS,
    esGeneroSinEmpujeDeClub,
    tieneRelieveDeMaster,
  };

  window._autoDjMasteringChain = MasteringChainModule;

  window.applyAutoDjMastering = applyMasteringForGenreAndPhase;

  console.log('[AutoDjMasteringChain] Modulo cargado');

})();
