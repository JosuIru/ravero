/**
 * TABLA OBJETIVO DE MEZCLA — fuente ÚNICA de niveles por rol y género (2026-07-31).
 *
 * El problema que resuelve: los faders de las pistas melódicas se diferencian 2,5 dB
 * de media pero lo que llega al oído se diferencia 19,3 dB — porque media docena de
 * sistemas (channelVols del género, seed, respiración de fase, makeups por banco,
 * trims…) deciden niveles cada uno a su criterio y nadie declara el OBJETIVO común.
 * Esta tabla lo declara: para cada género, dónde deben quedar percusión / bajo /
 * protagonista / colchón en dB RELATIVOS a la percusión (la referencia estable de
 * eval:balance, la única que no cambia entre pasadas).
 *
 * Qué ES: la vara de medir compartida. La consumen:
 *   1. scripts/eval/track-balance.js — imprime la desviación de cada pista contra su
 *      objetivo (medición honesta, en el espacio en que la tabla está definida).
 *   2. trigger-one-shot.js — aplica la corrección MIX_CONVERGE_DB como UN factor con
 *      nombre ("objetivo.género"), visible en trazarGanancia().
 *
 * Qué NO es: otro gobernador más escribiendo channel.volume. Los lazos vivos
 * (apply-volume-balance, respiración de fase) siguen siendo los músculos; esta tabla
 * es el norte que comparten y contra el que se calibra.
 *
 * FLUJO DE CALIBRACIÓN (el lazo de convergencia):
 *   1. npm run eval:balance --genres=... → columna desv. contra objetivo.
 *   2. Corregir la CAUSA si es de gobierno (fader 0, sin instrumento declarado…).
 *   3. Si es de ganancia del timbre: apuntar la corrección en MIX_CONVERGE_DB
 *      (género → rol → dB, tope ±6) y re-medir. La corrección sale por nota y la
 *      sonda trazarGanancia la enseña — nada de multiplicadores fantasma.
 *   4. Validar A OÍDO antes de commitear (los números de la tabla son de criterio
 *      de mezcla; el oído del usuario es el juez último).
 *
 * Los objetivos viven dentro de la banda sana de los veredictos de eval:balance
 * (ATRONA > +3 dB, ENTERRADA < −12 dB): un objetivo fuera de esa banda sería
 * declarar sano lo que el validador condena.
 */
(function () {
  'use strict';

  // ── Rol de mezcla por pista ────────────────────────────────────────────────
  // Cuatro roles, los del criterio clásico de mezcla: la percusión ancla, el bajo
  // empuja, el protagonista canta, el colchón envuelve. El reparto sigue la
  // jerarquía ya validada en apply-volume-balance (defaultVols y el bloque
  // CANALES_MELODICOS_PROTAGONISTAS): synth_stab/arp/guitar_rhythm son fondo.
  const ROL_POR_PATRON = [
    { patron: /^(kick|snare|hihat|hat|clap|tom|perc|ride|crash|cymbal|fx|shaker|conga|bongo|timbale|darbuka|tabla)/, rol: "percusion" },
    { patron: /^(bass|sub|808|reese|bass_synth|upright|tuba)/, rol: "bajo" },
    { patron: /(lead|melody|solo|vocal|hook)/, rol: "protagonista" },
    { patron: /^(instrument|keys|chords|brass|piano|organ|guitar(?!_rhythm))/, rol: "protagonista" },
    { patron: /(pad|string|choir|atmo|texture|drone|arp|synth_stab|stab|rhythm|comp|skank)/, rol: "colchon" },
  ];

  // EL ROL DEPENDE DEL GÉNERO, NO SOLO DEL NOMBRE (2026-08-08). `arp` cae en "colchon"
  // por su nombre, y en la mayoría de los géneros está bien. Pero en acid/goa/psytrance
  // el arpegio del 303 ES la voz principal — el género se llama así por él. Con objetivo
  // de colchón (−10,5 dB bajo la percusión) sale acusado de atronar cuando simplemente
  // está haciendo de solista: medido en acid con dos semillas, +12,9 y +10,8 de
  // desviación. Contra el objetivo que le toca (protagonista) la desviación real es ~6 dB,
  // que ya es una lectura honesta sobre la que decidir.
  const ROL_POR_GENERO_Y_PISTA = {
    // EN METAL LA RÍTMICA NO ACOMPAÑA, ES EL GÉNERO (2026-08-10, oído: "las guitarras de
    // metal se oyen muy bajas"). `guitar_rhythm` cae en el patrón /rhythm/ → colchón, y con
    // ese objetivo (−9,5 dB bajo la percusión) el validador la daba por buena a −6,5… que en
    // metal es media banda de menos. Medido: batería −20,6 · bajo −21,2 · guitar_rhythm −27,1.
    // El riff ES la canción, así que se le pide objetivo de protagonista como al arp de acid.
    // Solo metal por ahora: en blues, funk, jazz, grunge y ska la rítmica sale ALTA (por eso
    // tienen recorte por pista más abajo), o sea que ahí el rol de colchón es correcto.
    metal: { guitar_rhythm: "protagonista" },
    acid: { arp: "protagonista" },
    goa: { arp: "protagonista" },
    psytrance: { arp: "protagonista" },
  };

  function getMixRoleForTrack(trackId, generoOpcional) {
    const id = String(trackId || "").toLowerCase();
    // el género sale del estado: esta función recibe solo el trackId y los llamadores
    // son varios; leerlo aquí evita tocarlos a todos para un caso de tres géneros.
    // El género puede venir por parámetro (así lo llaman las evals, que corren en Node
    // sin `window.state`) o del estado vivo (así lo llama el motor).
    const generoParaRol = String(generoOpcional
      || (typeof window !== "undefined" && window.state && window.state.autoComposerGenre)
      || "").toLowerCase();
    const porGeneroYPista = (ROL_POR_GENERO_Y_PISTA[generoParaRol] || {})[id];
    if (porGeneroYPista) return porGeneroYPista;
    for (const { patron, rol } of ROL_POR_PATRON) {
      if (patron.test(id)) return rol;
    }
    // Lo no reconocido se trata de colchón: es el rol menos dañino si nos
    // equivocamos (un colchón alto molesta menos que un protagonista hundido).
    return "colchon";
  }

  // ── Objetivos por familia (dB relativos a percusión = 0) ───────────────────
  // Números de CRITERIO DE MEZCLA, pendientes de afinar a oído género a género.
  // La intención musical de cada familia:
  //   electronic: el beat manda y el bajo va con él; el lead es un gesto, no un cantante.
  //   urban: el 808 ES el género — puede asomar sobre el beat; lo demás detrás.
  //   band: el solista canta por encima; bajo y batería sostienen.
  //   world: el solista acústico manda claramente; la percusión acompaña.
  // RECALIBRADO A OÍDO (2026-08-01): tras aplicar la primera calibración completa, el
  // usuario oye la percusión "un poco más baja" que los instrumentos — la intención
  // declarada era ~1,5 dB demasiado melódica. Protagonista y colchón bajan 1,5 en las
  // cuatro familias (el bajo no: la queja es percusión↔instrumentos). El mismo 1,5 se
  // aplica EN VIVO como MIX_MELODICOS_DB (abajo) para que las correcciones ya
  // calibradas no haya que reescribirlas una a una.
  const OBJETIVO_DB_POR_FAMILIA = {
    electronic: { bajo: 0, protagonista: -4.5, colchon: -10.5 },
    urban:      { bajo: 1, protagonista: -4.5, colchon: -11.5 },
    band:       { bajo: -4, protagonista: -3.5, colchon: -9.5 },
    world:      { bajo: -6, protagonista: -2.5, colchon: -8.5 },
  };

  // Overrides por género: SOLO cuando el género contradice a su familia y está
  // razonado. Vacío al nacer — se puebla desde la medición, no desde la intuición.
  const OBJETIVO_DB_POR_GENERO = {};

  function getMixTargetDb(genre, rol) {
    if (rol === "percusion") return 0;   // la percusión ES la referencia
    const generoNormalizado = String(genre || "").toLowerCase();
    const porGenero = OBJETIVO_DB_POR_GENERO[generoNormalizado];
    if (porGenero && Number.isFinite(Number(porGenero[rol]))) return Number(porGenero[rol]);
    const familia = (typeof window.getGenreFamily === "function")
      ? window.getGenreFamily(generoNormalizado) : "electronic";
    const porFamilia = OBJETIVO_DB_POR_FAMILIA[familia] || OBJETIVO_DB_POR_FAMILIA.electronic;
    const objetivo = Number(porFamilia[rol]);
    return Number.isFinite(objetivo) ? objetivo : -6;
  }

  // ── Correcciones de convergencia (género → rol → dB) ───────────────────────
  // Se puebla desde el flujo de calibración de arriba, nunca a ojo. Tope ±6 dB:
  // una desviación mayor no se tapa con ganancia — es un bug de gobierno o de
  // banco y hay que arreglar la causa (la lección de los faders a cero).
  //
  // CALIBRACIÓN 2026-07-31 (npm run calibrar:mezcla, 2 pasadas × 8 géneros de las
  // 4 familias): el patrón que sobrevive al criterio (mediana ≥6 dB, misma
  // dirección en ambas pasadas, ≥2 medidas) es UNO y consistente — el PROTAGONISTA
  // va enterrado respecto a su objetivo (arabic −7,2 · rock −8,7 · trap −7,3; y
  // house/techno/celtic en la misma dirección por debajo del umbral). Los
  // colchones clavados (±1 dB) y el bajo alto pero dentro de lo sano. La
  // corrección es la MITAD del déficit. PENDIENTE VALIDAR A OÍDO.
  // TANDA 2 (mismo flujo, 8 géneros más): blues/funk con el COLCHÓN alto — en ambos
  // es la guitarra de comping (+12 blues, la pista del RHYTHM_COMP_TRIM recién subido
  // a 0,6: el péndulo se pasó; +13..+22 funk con guitar-electric-clean, que ese trim
  // ni cubre). edm/minimal con el protagonista SYNTH hundido ~−10 (la brecha de rutas
  // medida en rock con probe:traza). psytrance DESCARTADO pese a desviar: su arp
  // oscila +18,8→−25,2 entre pasadas (entra/sale por canción) y engaña al criterio —
  // pendiente mirada por pista (el pad industrial-drone sí es candidato).
  // LA MEZCLA DE LAS REFERENCIAS (2026-10-24, motor de club; la queja de fondo «las electrónicas cantan mucho y pegan
  // poco»). Separando con demucs el directo del motor y 3-4 referencias por género, nivel de bajo y de «resto» (sintes,
  // pads, acordes, lead) FRENTE A LA BATERÍA, mediana de las referencias contra el motor:
  //   house       bajo −6,1 → −2,1 · resto +1,9 → −5      (la fila de abajo le SUMABA +6 al lead y al colchón: al revés)
  //   techhouse   bajo −15  → −7   · resto −5,5 → −15
  //   trance      bajo −12  → −4   · resto ≈
  //   psytrance   bajo −11  → −4   · resto −12  → −13
  //   goa         resto (sobre el total) −4,8 → −7,5     (VARA ENGAÑADA: grabando SOLO la batería, demucs mete el
  //   techno      resto (sobre el total) −22  → −15       bombo de goa y techno —tonal, a la tónica— en «bajo»: la
  //                                                       «batería hundida» era de la medida. Su bajo no se toca.)
  //   edm         bajo −9   → +3   · resto −1   → −3
  //   deephouse   bajo ≈           · resto −7   → −10,5
  //   acid        referencias muy dispares (el minimal de 303 sin bajo): ajuste moderado
  // Delta en dB por rol, con el tope del lazo (±6). Se suma a la corrección del género; el colchón y el protagonista
  // reciben el del «resto». Una sola canción del motor por género (house, dos): A/B y nueva medida antes de afinar más.
  // Knob: window.MEZCLA_DE_LAS_REFERENCIAS = false.
  const MEZCLA_DE_LAS_REFERENCIAS = {
    house: { bajo: 4, resto: -6 },
    techhouse: { bajo: 6, resto: -6 },
    trance: { bajo: 6, resto: 0 },
    psytrance: { bajo: 6, resto: -1.5 },
    goa: { bajo: 0, resto: -3 },      // corregido 10-24: con solo la batería, demucs mete el bombo de goa en «bajo»
    techno: { bajo: 0, resto: 4 },    // ídem en techno: su fila se mide contra el TOTAL, no contra la batería
    edm: { bajo: 6, resto: -2 },
    deephouse: { bajo: 0, resto: -3 },
    acid: { bajo: -4, resto: -6 },
    // FUSIÓN (2026-10-25): con demucs, dos canciones contra ocho de sus referencias (big beat, big beat psicodélico, French electro, digital hardcore, synthpop
    // frío, dnb con guitarras, electro italiano, dub asiático): la batería es casi todo el total; el resto 7-11 dB y el bajo ~17 dB bajo lo
    // que llevan (refs: resto −4, bajo −3 frente a la batería). Medio camino, con el techo del club.
    fusion: { bajo: 6, resto: 6 },
    // METAL (2026-10-30, el usuario: «mis guitarras no suenan como las de [mis tres referencias de thrash y groove metal]… flojas»). Con
    // demucs, resto frente a la batería: referencia A −4,7 · B +0,4 · C +2,5; el nuestro, thrash −4,9 y doom
    // −2,1. La rítmica SOLA tiene mordida (2-4 kHz −5,9) y anchura (lado/medio 0,68): en la mezcla se la come el bombo
    // (2-4 kHz −13 frente a −8 de las refs, lado/medio 0,08 frente a 0,3-0,4). Con protagonista +4,5 ya puesto, el tope
    // del lazo (+6) deja ~+3 efectivos; el auto-mix sube además su proporción música/batería con esta fila.
    // BAJO +3 (2026-11-03, «falta consistencia», con dos referencias de metal de los 90): con demucs, bajo frente a la batería en
    // thrash −5,6; referencias +4,4, −2,7 y −2,8. El bajo de thrash dobla el riff: es media pared.
    // BAJO +3 MÁS (11-05, la intro grabada de la referencia, separada con demucs): su bajo lleva casi toda la energía
    // en 125 Hz y es lo que atruena; el nuestro quedaba 2 dB bajo la rítmica. Con el tono de bajo de metal (bajo-de-metal.js).
    metal: { bajo: 6, resto: 4 },
  };
  // El lazo del auto-mix (auto-mix-meter.js) defiende una proporción música/batería fija: sin esto, bajar el «resto» aquí
  // lo veía como «música enterrada» y la volvía a subir (medido: el resto no se movía en ningún género). Escala su objetivo.
  // Y el suelo de sostenido de las voces de sinte (trigger-one-shot): sin bajar con la mezcla, el cuerpo de pads y
  // acordes se quedaba en 0,14 aunque la voz bajara 6 dB (medido: el resto no se movía). deltaDeLaPista lo escala.
  window.MezclaDeLasReferencias = {
    deltaDelResto: (genero) => deltaDeLasReferencias(genero, 'colchon'),
    deltaDeLaPista: (genero, pista) => deltaDeLasReferencias(genero, getMixRoleForTrack(pista, genero)),
  };
  function deltaDeLasReferencias(genero, rol) {
    if (window.MEZCLA_DE_LAS_REFERENCIAS === false) return 0;
    const fila = MEZCLA_DE_LAS_REFERENCIAS[String(genero || '').toLowerCase()];
    if (!fila) return 0;
    if (rol === 'bajo') return fila.bajo || 0;
    if (rol === 'protagonista' || rol === 'colchon') return fila.resto || 0;
    return 0;
  }

  window.MIX_CONVERGE_DB = window.MIX_CONVERGE_DB || {
    // PALIMPSESTO (2026-08-12, F5 — informe "mezcla 20"): medido con --semilla=7, sus
    // tres voces ENTERRADAS contra el objetivo — lead −20,2 · instrument −26,0 · pad
    // −13,5 dB (el género sonaba a batería+bajo con la cita susurrando). La traza da
    // el porqué: la ley 3 del corpus pone la velocity como salud (~0,31 de entrada,
    // −10 dB, y eso ES el género — no se toca), el pad usa un preset de base baja, y
    // sin fila aquí `objetivo.género` encima RESTABA (0,84 heredado). Tope del lazo
    // (+6/+5): que el susurro se OIGA como susurro, no como silencio; el resto del
    // déficit es carácter. PENDIENTE DE OÍDO (como todo en este género).
    // El «Peso» (bass_synth con `sub`), al tocar su clip (11-19, track-step-trigger) subió de −25,8 a −19,7 dB en el render
    // con --solo, 3,3 sobre el bombo: −5,5 lo devuelve a ~2 dB bajo el bombo, donde estaba. Solo con `sub`: el modo duro
    // toca infernalbass y queda igual.
    palimpsesto: { protagonista: 6, colchon: 5, instrumentos: { "bass_synth:sub": -5.5 } },
    // NEWAGE e INGRAVIDEZ (11-19, auditoría del grave): al tocar su clip el sub subió 6,1 y 6,5 dB (render --solo); −6 lo
    // deja donde estaba. Ingravidez comparte la fila con sueño, que tiene el mismo grave.
    newage: { instrumentos: { "bass:sub": -6 } },
    ingravidez: { instrumentos: { "bass:sub": -6 } },
    // qanun y ney (12-19, lote 4 del suelo a la nota): con el suelo fuera del banco bajaban qanun saba −2,2 (taqsim 0) y ney taqsim
    // −1,6 / saba −3,0; fila a medio camino de sus caras: instrument:qanun = rol 3,5 + 1,1; ney:ney +2,3 (pista sin rol: colchón).
    arabic: { protagonista: 3.5, instrumentos: { "instrument:qanun": 4.6, "ney:ney": 2.3 } },
    // SYNTHWAVE (2026-08-29, medido con eval:balance): el `pad` sale a +11,0 dB sobre su
    // objetivo de colchón — la desviación más alta de las tres mediciones de la tanda, y
    // encaja con el oído del usuario ("hay pistas muy altas y otras muy bajas"). La causa
    // es conocida: su pad es `supersaw`, el preset más caliente del catálogo (saws
    // apiladas), el mismo que ya obligó a bajar el lead de fusión a 0,80.
    //   Va por PISTA y no por rol a propósito: en la misma medición el `arp` está a +3,1 y
    // el `synth_stab` a −1,5, así que bajar el colchón entero enterraría al stab. Esta es
    // exactamente la lección que dejó escrita la corrección por pista ("el rol es grueso").
    //   −6 es el tope del lazo, no el déficit medido (11): el sistema no corrige de una vez
    // más de eso, y bajar 11 dB de golpe una capa que sostiene el género sería pasarse al
    // otro lado. Si tras oírlo sigue alto, el resto se ajusta con el fader del perfil.
    // (La corrección de synthwave vive en su ÚNICA entrada, más abajo junto a
    // `protagonista: 5` — estaba escrita aquí como una segunda clave `synthwave` en el
    // mismo objeto literal, así que la de abajo ganaba y ESTO NO SE APLICABA NUNCA.
    // Cazado 2026-08-30 por el `Duplicate key` de ESLint, que llevaba días en rojo.)
    // ROCK SE QUEDÓ FUERA DEL HALLAZGO DE SU PROPIA FAMILIA (2026-08-16, oído del usuario:
    // "en rock no se escuchan las guitarras y el bajo de cuerda lo tapa todo"). Abajo está
    // el hallazgo "EL BAJO DE LA FAMILIA ROCK SE COME LA MEZCLA", que corrigió grunge −6,
    // hardrock −6, funkrock −3,5 y punk −3,5… y se dejó sin fila justo al género que da
    // nombre a la familia. Medido ahora en dos pasadas independientes: bass +8,6 y +8,4 dB
    // sobre su objetivo, ATRONA en las dos, con guitar_rhythm 14-25 dB por debajo de él.
    // Se aplica −6 como a grunge y hardrock (es el tope del lazo, y el déficit medido lo
    // pide entero). Comprobado antes de tocar nada que NO era una regresión de la histéresis
    // de capas de hoy: con el ancla anterior el bajo medía +8,6, o sea lo mismo.
    // TANDA 11-03 (el usuario: «en cada género hay instrumentos descompensados que quedan casi silenciados»; eval:balance,
    // dos pasadas): con el bajo ya en el tope del rol seguía +6,6/+9,6 y el piano +3,4/+7,4, con la guitarra solista −6,6/−8,2
    // aun con el director dándole protagonista. Por pista: el bajo baja hasta el tope de pista, el piano deja el empujón del rol
    // y la solista sube al tope (+6). La solista sigue frenada por un fader de 0,56 que no pone esta tabla.
    // Medido tras el primer ajuste: la otra guitarra (instrument, guitar-electric) pasó a ATRONA (+6,8), 12 dB sobre la solista: sin
    // el empujón del rol.
    // instrumentos (2026-11-04): la rítmica limpia de powerpop −10/−7/−8 sobre el objetivo (la distorsionada de classic-rock, +7).
    rock: { protagonista: 4.5, bajo: -6, pistas: { bass: -10.5, keys: 0, guitar_lead: 6, instrument: 0 }, instrumentos: { "guitar_rhythm:guitar-electric-clean": 4 } },
    // COUNTRY: EL CONTRABAJO ES EL SUELO (2026-10-28, el usuario: «aún en country no me acaba de sonar bien»). Sin fila
    // propia heredaba la de banda (bajo −4) y el contrabajo real lleva además el recorte de −7 dB que se puso para
    // el jazz (nivel-del-banco, UPRIGHT_BASS_TRIM; country queda exento allí). Medido con demucs sobre la referencia
    // de outlaw (una referencia clásica) frente a nuestro render: batería/bajo/resto −11/−7/−7 dB en la
    // referencia, −5/−19/−2 en el nuestro — el bajo 12 dB por debajo y la batería 6 por encima. El boom-chick de
    // country ES el bajo alternando raíz y quinta: sin él la guitarra y la caja se quedan solas.
    country: { bajo: 6 },
    // METAL (2026-08-10): sus tres protagonistas medidos ENTERRADOS contra el objetivo —
    // guitar_lead −11,1 · keys −11,8 · instrument −16,1 dB. Y no es el fader ni la velocity
    // (guitar_lead va a 0,82 de volumen y velocity media 99, lo más alto de la sesión) ni el
    // instrumento (el preset `guitar-electric` medido aislado es el MÁS alto de todos, +2,4 dB
    // sobre `lead`): es que nadie corregía el déficit. +4,5 como en rock, que es su familia y
    // su vecino de carácter. Deliberadamente por debajo del déficit medido: primero que se
    // oiga, y de oído se ajusta.
    // KEYS DE METAL SIGUE ENTERRADA (2026-08-16, con eval:balance ya arreglado — antes aislaba
    // con un flag que no cortaba el audio y su suelo salía 16 dB inflado). Medido en tres
    // pasadas, descartando las que caen en sección con la pista en pausa: keys −12,9 y −12,1
    // dB bajo objetivo, ENTERRADA las dos veces, con el suelo a −64 (así que es déficit real,
    // no artefacto de suelo). El resto de metal está en su sitio: guitar_rhythm +2,8 de media,
    // instrument −0,8, bass +5,0, guitar_lead −4,1.
    //   Va por PISTA y no por rol: el rol `protagonista` ya está en +4,5 y subirlo más
    // descuadraría a guitar_rhythm e instrument, que miden bien. Ojo al mecanismo — la
    // corrección por pista SUSTITUYE a la de rol (no se suma) y luego se le añade el offset
    // de melódicos (−1,5), con tope en +6: por eso se declara 7,5, que es lo que deja la
    // corrección efectiva en el máximo del lazo.
    //   Aun así +6 solo cubre la mitad del déficit medido (−12,5). Es a propósito, como en el
    // resto de la tabla: primero que se OIGA, y de oído se ajusta. Si sigue sin aparecer, el
    // problema ya no es la tabla sino el fader o el propio preset de órgano.
    // synth_pad NO se toca: salió EN-PAUSA en las tres pasadas (midiendo el suelo), así que
    // su "−33 dB" no es un déficit, es que no suena en esa sección. Sin medida, sin cambio.
    // LA SOLISTA DE METAL, 3 dB ABAJO (2026-10-30, el usuario: «baja la solista 3 dB»). Medido en thrash, solas: guitar_lead
    // rms 0,174 frente a 0,100 de la rítmica (+4,8 dB), en el centro y sonando el 85 % del tiempo: con las tomas de la
    // rítmica ya a los extremos, la solista seguía tapando el muro. Total que le llegaba: 4,5 − 1,5 + 4 (referencias) =
    // 7 → tope +6. Con 0,5 por pista (sustituye al rol): 0,5 − 1,5 + 4 = +3, o sea 3 dB menos; la rítmica sigue en +6.
    metal: { protagonista: 4.5, pistas: { keys: 7.5, guitar_lead: 0.5 } },
    // TRAP — `chords` ENTERRADA a −9,5 dB de su objetivo (2026-08-30, eval:balance en la
    // auditoría nocturna: chords −30,7 dB con 177 notas, mientras melody, que es su hermana
    // de rol, mide bien a −4,7). El rol `protagonista` ya está en +3,5 y subirlo más
    // descuadraría a melody, que no lo necesita: es exactamente el caso que la tabla tiene
    // documentado tres veces (blues, metal, hiphop) — el rol es demasiado grueso, el ajuste
    // fino es del canal.
    //   Va MODERADO a propósito. La pista se llama `chords` y por eso el patrón la clasifica
    // como protagonista, pero su instrumento en trap es un `darkpad`: no es una voz, es
    // acompañamiento armónico. Subirla los +6 del tope la pondría por encima del pad y
    // convertiría un colchón en solista. Con 5,5 declarado la corrección efectiva es +4
    // (5,5 − 1,5 del offset de melódicos), que la saca de ENTERRADA sin invertir la
    // jerarquía. Si de oído sigue sin aparecer, el siguiente paso no es más dB: es revisar
    // si `chords` con un darkpad debería contar como colchón y no como protagonista.
    trap: { protagonista: 3.5, pistas: { chords: 5.5 } },
    // blues SIN corrección de protagonista: se probó +3 y el rhodes (que ya iba
    // +6,5 alto) saltó a ATRONA — el déficit era de keys/sax, no del rol entero.
    // El rol es demasiado grueso ahí; el ajuste fino es del canal, no de la tabla.
    // ARREGLO DE CAUSA 2026-08-01 (era `colchon: -6` en blues/funk/jazz, -4.5 grunge,
    // -5.5 ska): en los 5 la pista caliente era LA GUITARRA de comping (medida por
    // nombre en cada tanda), y el parche de rol castigaba también a keys/pads
    // inocentes. Recorte por pista: solo guitar_rhythm paga. funk/grunge llevan más
    // (+13..+22 y +21/+18 medidos; mitad del déficit).
    // Verificación 2026-08-01 (1 pasada tras el cambio): blues +1,1 · ska +4,2 ·
    // jazz +5,7 = ok. funk +12,8 y grunge +10,3 seguían calientes con la misma
    // dirección que sus 2 pasadas previas (≥3 medidas) → profundizados a -9.
    // instrumentos (2026-11-04, barrido por caras, 3 canciones por cara): el bajo eléctrico apagado de soul-blues
    // +15/+14/+15 sobre el objetivo; el contrabajo de slow-blues, en él (0). Algo más de la mitad del exceso.
    blues: { pistas: { guitar_rhythm: -6 }, instrumentos: { "bass:bass-electric-muted": -8 } },
    // BAJO (2026-08-10): medido +9,2 dB sobre su objetivo, veredicto ATRONA — el slap se come
    // la mezcla. funk no tenía corrección de bajo, solo el recorte de la rítmica. Se le da el
    // recorte máximo, igual que a ska y jazz.
    // funk guitar_rhythm −9 → −4 (2026-08-14): el recorte por pista se pasó de frenada —
    // la 2ª pasada mide ese comping a −13,3 bajo objetivo (ENTERRADO) y sus keys a −11,9.
    // El péndulo del comping otra vez, ahora del otro lado. El bajo conserva su −6 (sigue
    // midiendo +8,4 pese al recorte: el slap es así).
    // TANDA 11-03 (eval:balance): el rhodes solista (lead) +9,7 y el bajo +9,5 sobre su objetivo, ATRONA los dos, con las guitarras y
    // el pianet en el suyo. El bajo, del tope del rol al de pista.
    funk: { bajo: -6, colchon: 3, pistas: { guitar_rhythm: -4, lead: -6, bass: -10.5 } },
    // TANDA 11-03 (--por-bus): `instrument` (pluck) −15 con el fader en 0,3, como el de trance: al tope por pista.
    edm: { protagonista: 5, pistas: { instrument: 6 }, brechaDeTimbre: { "lead:wt-lead": 9 } },
    // FUSIÓN (2026-09-01, trazado nota a nota): nació el 08-25 SIN parche de la brecha de
    // rutas y su mitad máquina picaba a −24/−26 dB contra el clavinet sample a −5 — el
    // usuario lo oía como "instrumentación incompleta". El A/B con la paridad global
    // (+4/+6) sonó "desordenado" (todo sube plano y se pierde la jerarquía), así que el
    // parche es POR ROL como los demás: el comping/colchón máquina sube sin disputarle el
    // sitio al protagonista. keys +4 extra: el pluck de las caras máquina era el más
    // hundido de la traza (−24,4). Si algún día se calibra SYNTH_ROUTE_PARITY_DB, esta
    // fila se retira con las demás (ver NOTA DE CAUSA de abajo).
    // instrumentos (2026-11-12): el clavinet solista y el rhodes de electro-funk, +11 y +10 sobre su objetivo (con su batería
    // también subida 3 dB en la cara; con −4 seguían a +8). Solo esos timbres en esas pistas: el rhodes de keys no suena en
    // las otras caras. La voz de formantes (voz-ah) de cuerda-volcanica
    // (−12/−15 bajo su objetivo): +3 aquí NO la movió — fusión ya va en el tope de +6 (objetivo.género ×2,0 en todas las
    // pistas, traza por nota), así que solo se puede bajar lo que la tapa: el colchón de cuerda (+5/+7 sobre su objetivo), −4.
    // 11-12 tarde, renders de 40 s por pista: voz −26/−29 dB, colchón −19/−28 y acordes de cuerda −23/−28 → la cuerda −3 más
    // (colchón −7, acordes −3). Subir la voz por su preset (synthPresetAmpByName) NO es lineal: 0,95 → +1 dB, 1,2 → +15 dB.
    // Los bajos cambiados el 12-28 (cada cara con el suyo), igualados al reese que sustituyen: pista sola, 70 s, semilla 7.
    // El que gruñe en industrial-rock medía −13,1 donde el reese daba −20,7; el de hard techno en digital-hardcore, −14,1 contra −16,5.
    fusion: { colchon: 4, protagonista: 2, pistas: { keys: 4 }, brechaDeTimbre: { "industrial-rock/bass:wt-growl": -3, "digital-hardcore/bass:infernalbass": -4 }, instrumentos: { "lead:clavinet": -5, "keys:rhodes": -3, "pad:strings-ensemble": -1, "chords:strings-ensemble": 3 } },
    // minimal protagonista 5→2 (oído 2026-08-01: mismo carácter hipnótico que techno —
    // su +5 calibrado se modera; el colchón conserva su corrección).
    // + texture -14 (2026-08-16): la cama nueva salía ATRONA aquí, con desviación +16,5.
    // Minimal es el género de la escasez —su referencia entera vive 7 dB más abajo que la
    // de techno— así que la misma cama que allí acompaña, aquí manda. El mismo colchón
    // necesita niveles distintos según lo lleno que esté el género: por eso se calibra por
    // género y no con un volumen global.
    minimal: { protagonista: 2, colchon: 3, pistas: { texture: -14 } },
    // NOTA DE CAUSA (2026-08-01): los `protagonista: +X` de voces SYNTH (edm,
    // deephouse, techhouse, industrial, synthwave…) compensan a trozos la brecha de
    // rutas sample↔synth (base 0.26 pre-normalización de bancos; ver
    // SYNTH_ROUTE_PARITY_DB en trigger-one-shot). Si algún día se calibra esa
    // paridad, estos parches se retiran EN LA MISMA pasada o se duplica el empuje.
    // TANDA 3 (2 pasadas × 8 electrónicos de club/duros): otra vez voces SYNTH —
    // deephouse (lead −9,5 y darkpad −9) y techhouse/industrial hundidos, y gabber
    // al revés: su lead synth +6 POR ENCIMA del muro de kicks, que es quien manda.
    deephouse: { protagonista: 3.5, colchon: 3 },
    // HOUSE y TRANCE (2026-08-16, oído: "la percusión suena demasiado baja comparada con
    // el resto… en otros electrónicos también pasa y te lo he dicho"). Medido con
    // eval:balance, y es exactamente al revés de lo que parece: no es que la percusión
    // esté baja, es que EL BAJO ESTÁ POR ENCIMA DE ELLA.
    //     house   bass −17,7  vs  (drums) −21,1   → +3,4 dB
    //     trance  bass −22,0  vs  (drums) −27,1   → +5,1 dB
    // Y en esta tabla la percusión ES la referencia (getMixTargetDb devuelve 0 para su
    // rol), así que un bajo en +3,4 está muy por encima del 0 que la familia `electronic`
    // le pone. Con objetivo explícito negativo el gobernador tiene a dónde llevarlo.
    // En los dos géneros el four-on-the-floor y los hats SON la identidad: si el bajo los
    // tapa, se pierde lo que hace bailar. Precedente en esta misma tabla: funk lleva
    // `bajo: -6` por el mismo motivo.
    // Calibrado en dos pasadas, midiendo: con −4/−5 house quedó CLAVADO (bajo y percusión
    // empatados a −21, que en house es lo correcto: el bombo y el bajo comparten el peso)
    // pero trance se pasó al otro lado — el bajo cayó a −7,4 respecto a la percusión, o
    // sea de taparla a desaparecer. El reese de trance dispara 468 notas por ventana, así
    // que responde mucho más a un cambio de objetivo que un sub de house con 130. Menos
    // corrección, mismo efecto.
    // HOUSE: TODO LO MELÓDICO ENTERRADO (2026-09-21, el usuario pide lo mismo que en techno —
    // "también para house"). Medido con eval:balance, dos pasadas (semillas 11 y 29), groove:
    //
    //     pista        p1       p2      desviación del objetivo   notas
    //     chords      -36,7    -35,2      -17,5 / -14,9            345-418
    //     instrument  -39,6    -35,7      -20,4 / -15,4             79-94
    //     lead        -40,9    -35,9      -21,7 / -15,6            110-111
    //     synth_stab  -38,0    -38,6      -12,8 / -12,3            147-186
    //     pad         -42,3    -42,3      -17,1 / -16,0             77-78
    //
    // Las SIETE medidas del veredicto dicen ENTERRADA y las dos pasadas coinciden en
    // dirección: no es ruido de sorteo. calibrar-mezcla propone el tope, +6 y +6.
    // Aquí SÍ va por rol y no por pista, al revés que en techno: allí el recorte del lead
    // era un dictamen de oído que había que respetar y solo subían dos pistas; aquí no hay
    // ningún dictamen que proteger y el déficit es de TODAS las voces a la vez — corregir
    // pista por pista sería escribir cinco veces el mismo número.
    // +6 es el tope del lazo, no el déficit (16,6): con el offset global de melódicos (−1,5)
    // quedan +4,5 efectivos y el género sigue por debajo de su objetivo. Primero que se
    // oigan. Revertir: dejar solo `bajo: -4`.
    // LA MELODÍA DE HOUSE, POR ENCIMA DE SUS ACORDES (2026-12-28, el usuario: «en House pasa algo parecido»): en el pico iba entre
    // 6 y 16 dB por debajo en cinco de seis canciones. Suben los tres timbres hundidos y bajan los dos acordes que más tapaban
    // (acid-stab y darkpad); el pluck ya iba a la par.
    house: { bajo: -4, protagonista: 6, colchon: 6, brechaDeTimbre: { "lead:wt-lead": 9, "lead:lead": 8, "lead:fm-brass-80s": 5 }, instrumentos: { "chords:acid-stab": -2, "chords:darkpad": 0 } },
    // trance NO va aquí: ya tiene entrada propia más abajo (`protagonista: 4`) y declarar
    // otra la habría PISADO en silencio. Lo cazó el guardián de claves duplicadas del
    // pre-commit; su `bajo: -2` está fusionado allí.
    techhouse: { protagonista: 3 },
    // + synth_stab -6 (2026-08-16, oído: "el industrial stab queda mal y TAN PROTAGONISTA").
    // Medido tras quitarle el doblaje: seguía a −16,9 dB con desviación +7,8 sobre su
    // objetivo de colchón, por encima del bajo y a dos decibelios de la batería. Un stab es
    // un ACENTO: tiene que morder y desaparecer, no sostener la canción.
    // El `protagonista: 4.5` se conserva — es de otra corrección y sigue haciendo falta.
    industrial: { protagonista: 4.5, pistas: { synth_stab: -6 } },
    // hardtechno (2026-08-16): al revés que los otros dos — su cama entró ENTERRADA (-3,9).
    // Es el único de los cuatro sin ninguna capa armónica, así que su referencia la marcan
    // el kick y el rumble, que son enormes: una cama discreta ahí no se oye. +5 la deja
    // audible sin convertirla en voz.
    // (2026-11-04) instrument enterrado en las tres caras medidas —metales FM de mainstage −34, stab de industrial-hard
    // −18, hoover de schranz −29 sobre el objetivo—. Probado `instrument: 6` aquí: subió 1-3 dB, no 6. Otro dueño se
    // come la corrección (la traza no ve ganancia que lo hunda: pico −16 dB). Retirado hasta saber quién; no apilar.
    // protagonista +6 (2026-11-11, el usuario: «en hard techno aún quedan muy tapados algunos instrumentos»; su informe del
    // monitor en industrial-hard: el instrument «tapado por el bombo, 23 dB por encima en medios» y por el bajo medio 24).
    // Balance por pista: instrument de −19,4 → −15,9 dB bajo su objetivo en industrial-hard y de −28,9 → −26,2 en schranz.
    // Llega la mitad (el tope del lazo es +6 con los −1,5 de los melódicos): el resto es ganancia del timbre — la traza
    // por nota da fader 0,40, velocidad 0,49 y preset 0,55 —, no de esta tabla.
    hardtechno: { protagonista: 6, pistas: { texture: 5 } },
    // DARK: LA SUMA ERA REAL, EL REMEDIO NO (2026-08-11). Sus 6 capas melódicas sumadas
    // empatan con la percusión (−14,2 frente a −14,0), así que el diagnóstico se sostiene.
    // Pero corregirlo por rol con −3/−3 (que la voz aplica como −4,5 dB) le quitó a dark la
    // NARRATIVA: el usuario lo oyó al momento —"parece haber perdido la narrativa, antes
    // estaba más guay"— y su quienSono lo confirma, con solo chords y bass sonando donde
    // antes había seis capas. Bajar TODO lo melódico a la vez no reequilibra: vacía.
    // Si se retoma: bajar solo el colchón, o quitar capas en vez de atenuarlas todas.
    // LOS HERMANOS DEL STAB (2026-11-18, balance por pista, misma canción con uno y otro timbre): en dark todo lo melódico
    // va 5-11 dB sobre el objetivo de familia y así se queda (lo de arriba). Pero los dos timbres que relevan al stab
    // industrial por canción salían 8-9 dB por debajo de él (fm-metal −8,4/−7,6; wt-metal −8,8/−8,6), con el resto de
    // capas arriba: en esas canciones la voz se quedaba atrás. Suben a medias; no se igualan, son timbres más finos.
    // La tabla entrega la mitad de lo que se le pide (misma canción y pasaje, ventana de 40 s: 0 → −11,1 dB, +2 → −10,3,
    // +4 → −9,2; el stab, −4,1), así que va al tope, +6: unos 3 dB reales. OJO al medir: con ventana de 10 s el nivel de
    // estos timbres baila 8 dB según el pasaje que caiga; comparar solo medidas con las mismas notas en la ventana.
    // EL SOLISTA DISTORSIONADO (2026-12-14, barrido: dark espectral «lead enterrada −9,5 dB, es voz principal»; balance
    // del groove: lead −10,0 con pico −25,7 frente a −19,5 del segundo sinte). Ahora canta el tema del pico y se turna con
    // el segundo sinte: no puede ir 6 dB por debajo de él. Al tope, como los hermanos del stab (la tabla entrega la mitad).
    dark: { pistas: { strings: 6, bass: -4 }, instrumentos: { "instrument:fm-metal": 6, "instrument:wt-metal": 6, "lead:distorted": 6 } },
    // ACUSTICO (2026-08-11, auditoría + medición --semilla=7): el conjunto está sano
    // (lead −1,7, comping +1,4) pero la SEGUNDA VOZ se pierde — la flauta a −9,5 de su
    // objetivo (ENTERRADA: 77 notas que no se oyen) y las cuerdas a −4,1. En una canción
    // de autor la flauta responde en los huecos: discreta sí, inaudible no. Corrección
    // por pista (no por rol: el resto del género está en su sitio).
    // BOSSANOVA (2026-08-11, "algo raro" del usuario): el violão de comping ATRONA a
    // +13,6 de su objetivo de colchón — 4 dB por encima de la batería ENTERA, cuando en
    // una bossa el comping es íntimo, bajo la voz. Es el péndulo de guitar-spanish: la
    // nylon estaba enterrada (−50, barrido 07-09), se le subió el gainMul a 1,9… y en
    // bossanova, donde lleva 326 notas de comping continuo, se pasó de frenada. El resto
    // del género está clavado (bajo −1,2, keys −1,8, sax −1,9): corrección quirúrgica.
    // guitar_rhythm −11 (2026-08-12): al cambiar el acompañamiento de `guitar-classical` a
    // `guitar-flamenca` —porque classical era un ALIAS byte a byte de la del lead y las dos
    // guitarras eran el mismo archivo— cambia también el gainMul del banco, y ahí hay casi
    // 10 dB. Medido sobre las muestras: los dos bancos tienen el MISMO nivel grabado (RMS
    // −14,5 spanish vs −15,6 flamenca, y picos −2,3 / −1,9), pero sus gainMul son 0.55 y
    // 1.72. Nivel efectivo: −19,7 dB el lead contra −10,9 el acompañamiento, o sea la
    // guitarra que acompaña +8,8 dB SOBRE la que canta — tapándola por completo.
    // El −11 devuelve el equilibrio que la medición del 08-11 dio por sano con la classical
    // (lead −1,7, comping +1,4): classical efectivo era −21,9 y flamenca es −10,9.
    // No se toca el gainMul del banco: flamenca lo tiene calibrado para FLAMENCO, donde
    // suena sola. Es el mismo péndulo que describe el comentario de bossanova aquí abajo.
    // instrumentos de la nailon (2026-12-19, lote 2 del suelo a la nota, nivel-del-banco.js): con el suelo fuera del banco
    // (gainMul 0,43), su guitar_rhythm de romance (f 0,30) y su lead (f 0,46) dejaban de sonar a 0,28 y bajaban ≈6,8 y ≈3,1 dB.
    // Se devuelve aquí; la de instrumento SUSTITUYE a la de pista (guitar_rhythm −11 → −4,2).
    acustico: { pistas: { instrument: 5, strings: 3, guitar_rhythm: -11 }, instrumentos: { "guitar_rhythm:guitar-classical": -4.2, "lead:guitar-classical": 3.1 } },
    // + texture -8 (2026-08-16): la cama entró a +9,0 sobre su objetivo. Gabber es denso y
    // ruidoso de por sí; el colchón tiene que estar bajo la maquinaria, no encima.
    gabber: { protagonista: -3, pistas: { texture: -8 } },
    // TANDA 4: jazz confirma lo de blues con propina — el comping de la guitarra
    // +11/+15 (mismo péndulo del RHYTHM_COMP_TRIM) y el BAJO +7/+18 sobre su
    // objetivo (invierte la jerarquía del combo: el contrabajo por encima del sax).
    // drill/jungle con el colchón alto; hiphop/synthwave protagonista synth hundido.
    // TANDA 11-03: el saxo tenor de guitar_lead +12,3/+12,6 sobre su objetivo con el trombón, el órgano y la guitarra en el suyo
    // (mismo fader que el órgano: es la voz). Le tapaba 12-19 dB al resto del combo. Y el contrabajo, +5,6, al tope del rol.
    jazz: { bajo: -7.5, pistas: { guitar_rhythm: -6, guitar_lead: -9 } },
    drill: { colchon: -5 },
    jungle: { colchon: -3.5 },
    // hiphop protagonista +5 RETIRADO en verificación: su rhodes (chords) saltó a
    // ATRONA — el déficit del rol venía de melody EN-PAUSA (plan), no de ganancia.
    // synthwave: protagonista +5 y el PAD −6. El pad es `supersaw` (el preset más caliente
    // del catálogo, saws apiladas) y salió a +11,0 dB sobre su objetivo de colchón en
    // eval:balance — la desviación más alta de la tanda del 08-29, y encaja con el oído del
    // usuario ("hay pistas muy altas y otras muy bajas"). Va por PISTA y no por rol porque
    // en la misma medición el `arp` estaba a +3,1 y el `synth_stab` a −1,5: bajar el colchón
    // entero enterraría al stab. −6 es el tope del lazo, no el déficit medido (11).
    // + ARP −4 (2026-09-09, oído "los sintes se oyen enterrados"). Dos corridas de
    // eval:balance: el arp a −17,0/−19,2 dB con 413-423 notas y el LEAD a −18,0/−24,3 con
    // 69-123 — o sea el protagonista por debajo del acompañamiento, hasta 5 dB en la segunda.
    // El arp sale +10,2/+11,3 sobre su objetivo de colchón.
    //   NO se le cambia el ROL a protagonista como en acid/goa/psytrance: allí el arpegio
    // salía POR DEBAJO y el tag lo corregía; aquí el problema es el contrario. Y NO se sube
    // más el protagonista (ya va +5): en la primera corrida el lead estaba a la par de la
    // batería, así que subirlo lo pondría a atronar donde ya está bien. La palanca correcta
    // es la RELATIVA y por pista, como se hizo con el pad en agosto.
    //   −4 y no el tope −6 a propósito: el arp ES el motor de synthwave (el ostinato que no
    // para desde el compás 1, arreglo de referencia del 09-08) y vaciarlo sería cambiar el
    // género por arreglar la mezcla. Si tras oírlo el lead sigue enterrado, el siguiente paso
    // es −6; si el motor pierde frenesí, volver a 0 y subir el protagonista.
    // + LEAD +3 y TEXTURE −3 (2026-09-09, quinta corrida). Con el solista ya en un preset con
    // cuerpo, el reparto sigue invertido: lead −29,2 dB frente a texture −21,3 y arp −22,0.
    // MATIZ IMPORTANTE para quien lea esto: por RMS el lead siempre sale bajo porque toca 130
    // notas donde el arpegio toca 413 — una melodía tiene huecos y un ostinato no, así que el
    // RMS de una ventana castiga al solista por definición. Por PICO están a 2 dB (−18,3 vs
    // −16,3). O sea: el lead no está mal grabado ni mal enrutado; está EMPATADO con una capa
    // continua, y para cantar por encima de un ostinato hace falta ir por delante, no a la par.
    // De ahí un empujón corto (+3, la mitad del déficit de −6,4) y un recorte al colchón más
    // alto. Reversible: quitar estas dos claves deja el reparto de antes.
    // ARP −4 → −2 (2026-09-09, segunda vuelta: "intro, groove y build suenan sosos"). El −4
    // se puso para desenterrar al lead, pero el arp es quien CARGA la intro, el build y el
    // outro —en esas tres el lead está fuera por el plan de capas— y bajarlo 4 dB las dejaba
    // sin motor. El déficit del solista ya lo cubren su preset nuevo y el +3 de abajo.
    synthwave: { protagonista: 5, pistas: { pad: -6, arp: -2, texture: -3, lead: 3 }, brechaDeTimbre: { "lead:wt-lead": 6 } },
    // TANDA 5: pop con el bajo fuera (+9,7) y el pad alto; afrobeats al revés en el
    // bajo (−10) y con el colchón alto; grunge = TERCERA aparición del comping alto
    // (guitar_rhythm +21/+18); punk protagonista hundido. pop protagonista NO se
    // toca pese a la propuesta: chords ya iba +11/+5 dentro del rol (caso blues).
    // POP RECALIBRADO (2026-08-14, 2 pasadas): el `colchon: -3` de su día iba en
    // dirección CONTRARIA a lo medido hoy — sus colchones salen −15,3 dB bajo objetivo y
    // sus protagonistas −9,9 (el piano con 855 notas a −9,1; el instrument a −27,9). El
    // bajo se queda con su −5, que sí está haciendo su trabajo (mide −0,4). Movimiento
    // moderado: el calibrador propone +6/+5 y se aplica +3/+4 — la mitad larga del
    // déficit, que es como se ha corregido todo lo demás. PENDIENTE DE OÍDO.
    pop: { bajo: -5, colchon: 3, protagonista: 4 },
    afrobeats: { bajo: 5, colchon: -4 },
    // EL BAJO DE LA FAMILIA ROCK SE COME LA MEZCLA (2026-08-14, hallazgo de familia con
    // 2 pasadas): grunge +13,3/+11,9 · hardrock +11,8/+12,8 · punk +6,2/+8,5 · funkrock
    // +7,3 — todos ATRONA, todos en la misma dirección, y con las voces que cantan la
    // canción enterradas debajo. Es la misma clase que ya se corrigió en ska (bajo −6) y
    // funk. Recorte máximo donde el déficit es de dos dígitos.
    grunge: { bajo: -6, pistas: { guitar_rhythm: -9 } },
    hardrock: { bajo: -6, colchon: 4 },
    funkrock: { bajo: -3.5, colchon: 5, protagonista: 5 },
    // instrumentos (2026-11-04): la rítmica limpia de post-punk −7/−4/−6 sobre el objetivo; la distorsionada de hardcore, +5.
    punk: { bajo: -3.5, protagonista: 3.5, instrumentos: { "guitar_rhythm:guitar-electric-clean": 4 } },
    // TANDA 6: los bajos de reggae/soul/medieval altos (+7/+9/+6 consistentes) y el
    // skank de ska alto (+10,6, cuadra con 'skank sin hueco'); raggamuffin con el
    // protagonista MÁS hundido del proyecto (−11,6). ska bajo NO se toca pese a la
    // propuesta: medianas −1,3/−26,8 = un bajo en pausa en una ventana, no déficit.
    // TANDA 11-03: el skank (guitar_rhythm) +14,1/+14,4 y los acordes +12,5/+13,4 sobre su objetivo, el clavinet +7,3/+7,4; el
    // órgano (+3,5) y el bajo (+1,6) cerca del suyo. El colchón +4 del rol se quedaba para esas dos pistas y las subía más. El
    // skank ya baja 4,4 dB en el recorte de comping (nivel-del-banco, guitar-electric-clean): aquí solo el resto.
    // Medido tras el primer ajuste: el skank con −2 aquí cayó 17,6 dB (a −43, la pista más baja): sin corrección por pista, solo el
    // recorte de comping del banco. El clavinet bajó 2,5 de los 4,5 previstos y quedó el más alto: −4.
    // instrumentos (2026-11-04): con `chords: −6` el rhodes de roots seguía +14/+9/+9 y el armonio de nyabinghi
    // caía a −14/−15/−14. El rhodes baja 4 más; el armonio sube 8 (tanda 2).
    // chords:harmonium 2 → 6,3 (12-19, lote 3 del suelo a la nota): el armonio de reggae (f 0,22-0,25) bajaba ≈4,3 dB.
    reggae: { bajo: -3.5, colchon: 4, protagonista: 3.5, pistas: { chords: -6, keys: -4 }, instrumentos: { "chords:rhodes": -10, "chords:harmonium": 6.3 } },
    // TANDA 7 (2026-08-06, oído del usuario "pistas que tapan otras" + eval:balance
    // con el suelo LIMPIO y centroide coherente — los MUDA de salsa y los 16-54 Hz de
    // soul eran artefactos del método, documentados en la cabecera de la sonda):
    // trance con el portador melódico real hundido (instrument −8,8; el lead va
    // EN-PAUSA por plan) y el trombón de soul −11,2 con centroide sano (1,2 kHz).
    // soul por PISTA (lección blues: el rol entero empujaría al rhodes, que va +0,7).
    // TANDA 11-03: el skank de la limpia +11 sobre su objetivo (el órgano −3,8, la solista −1,8). −4,4 del recorte de comping y −4 aquí.
    // instrumentos strings:strings-ensemble (2026-12-19, lote 2 del suelo a la nota): las cuerdas suben su gainMul 0,35 → 0,73
    // (sampler-banks, por qué allí) para que su nota típica (f ≈ 0,385) quede donde estaba. Soul las toca más fuerte (f 0,56 en
    // classic-soul, traza): sin esto subirían ≈3,3 dB (traza: +4,1 en 4 notas).
    soul: { bajo: -4.5, pistas: { brass: 4, guitar_rhythm: -4 }, instrumentos: { "strings:strings-ensemble": -3.5 } },
    // Salsa, igual que soul pero más fuerte: f 0,77 en son y 0,78 en timba (trazas) → subirían ≈6,1 dB (traza de timba: +7,2).
    salsa: { instrumentos: { "strings:strings-ensemble": -6.1 } },
    // + bajo: -2 (2026-08-16, oído "la percusión suena baja en los electrónicos"): medido,
    // el bajo de trance estaba +5,1 dB POR ENCIMA de la percusión, y en esta tabla la
    // percusión ES la referencia. Con -5 se pasaba al otro lado (-7,4: de taparla a
    // desaparecer) porque su reese dispara 468 notas por ventana y responde mucho más que
    // un sub. -2 lo deja debajo sin hundirlo. El `protagonista: 4` de la línea de abajo se
    // conserva: son dos correcciones distintas y ambas siguen haciendo falta.
    // CON LA PARED, EL ARPEGIO RUEDA DEBAJO (2026-10-20, «las electrónicas cantan mucho y pegan poco»). Contra la psy
    // grabada, lo que más se veía en nuestro trance eran las escaleras de armónicos del arpegio repitiéndose entre 1 y
    // 6 kHz. Con la pared de percusión (electronic-percussion.js) se le bajan 3 dB para que ruede debajo en vez de
    // cantar encima. Va con el mismo knob que la pared: window.PARED_DE_CLUB = false.
    // TANDA 11-03 (eval:balance --por-bus, la batería ya no se cuela en el solo): el arpegio —protagonista del groove según el
    // director— y el stab, −8,5 dB bajo su objetivo; toda la música de trance quedaba 19-26 dB bajo la batería. Al tope por pista.
    // + segunda pasada (ventana de 20 s, otra canción): `instrument` −20,6 (antes −21,2; su fader se queda en 0,32) y el pad −21,6.
    // EL LÍDER, A LA ALTURA DEL COLCHÓN (2026-12-28, oído del usuario: «apenas se escucha, está súper ahogado»): wt-lead iba 11 dB
    // bajo el pad en el break de uplifting y el pluck 5,5 en progressive. Se sube ese timbre, no la pista: el supersaw y los
    // solistas duros ya iban a su altura; en dream, con un pad más suave, basta con 3. El sostenido le sigue (getSostenidoDelSolistaMul).
    trance: { protagonista: 4, bajo: -2, conPared: { arp: -3 }, pistas: { arp: 6, synth_stab: 5, instrument: 6, pad: 6 }, brechaDeTimbre: { "lead:wt-lead": 9, "dream/lead:wt-lead": 3, "lead:pluck": 5 } },
    // SKA RECALIBRADO (2026-08-10, oído: "reggae y ska van por buen camino pero están muy
    // pobres" + "en ska el bajo no está correcto"). Medido, y el oído acertaba de pleno:
    //   bass −21,0 dB → ATRONA +8,9   ·   keys (trumpet) −33,7 ok
    //   guitar_rhythm −39,4 → MUDA    ·   brass (trombone) −52,7 → MUDA, −23,3
    // O sea: sonaba el bajo, y el skank y los metales —que SON el ska— estaban debajo de la
    // mesa. El recorte de −5,5 al skank se puso en su día porque salía alto; hoy lo hunde, así
    // que se retira (subir 5,5 lo deja en +1,5 de desviación, dentro de la banda sana).
    // Al bajo se le da el máximo recorte y al trombón el máximo refuerzo; ni uno ni otro
    // cubren todo el déficit medido, pero el tope de ±6 está para no arreglar de un salto lo
    // que hay que validar de oído.
    // + LA TROMPETA (2026-10-07, oído del usuario: ska "el que peor me suena, en conjunto"). Con la ventana de la
    // vara colocada en un ESTRIBILLO (settle 10 · measure 4: medida por defecto caía en el puente, donde la trompeta
    // descansa por diseño), keys (trumpet) −32,3 dB = ENTERRADA, −11,6 bajo su objetivo; el trombón −6,0 pese a su +6.
    // No viene de los cambios del 10-06/07 (con LEAD_REESCRITO apagado, −31,7). Refuerzo máximo a la trompeta; lo que
    // falte por encima del tope ±6 es causa de ganancia del timbre, a mirar con trazarGanancia.
    ska: { bajo: -6, pistas: { guitar_rhythm: 0, brass: 6, keys: 6 } },
    // instrumentos (2026-11-04): la flauta de carole +23/+24/+19 sobre el objetivo (el ney de canto-llano, 0). Corto
    // a propósito: en carole la flauta lleva la danza y debe ir delante, no a la par del colchón.
    // lead:bagpipe 7,6 = rol 3,5 + 4,1 (2026-12-19, lote 5 del suelo a la nota, nivel-del-banco.js): con el suelo fuera del banco
    // (gainMul 0,3) el lead de estampie (f 0,58) bajaba 4,1 dB. Va aquí y NO subiendo el gainMul: el 0,3 está curado para que
    // en ingravidez la gaita suene apagada y lejana (sampler-banks), y allí sus notas suaves pueden bajar, no subir.
    medieval: { bajo: -3, protagonista: 3.5, pistas: { chords: 5, strings: 4 }, instrumentos: { "flute:flute": -9, "lead:bagpipe": 7.6 },
      // CANTO LLANO (2026-12-28, barrido): la flauta y el arpa iban 16 y 12 dB por encima del órgano y las cuerdas (semillas 7 y
      // 11). Ahí no hay solista delante de nadie: es una voz dentro de la sala.
      brechaDeTimbre: { "canto-llano/lead:flute": -7, "canto-llano/chords:harp": -12 } },
    // CHILLOUT (2026-11-04, barrido por caras): el darkpad de triphop +18/+19/+16 sobre su objetivo de colchón; el pad de
    // wavetable de horizonte-chill, −5. Solo el darkpad, algo menos de la mitad del exceso.
    chillout: { instrumentos: { "pad:darkpad": -8, "bass:sub": -3 } },   // bass:sub −3: el grave en su clip subió 3,4 dB (11-19, auditoría del grave)   // salterio −23,0/−23,0/−11,3 con 205-230 notas; viola −10,6
    // (protagonista +3 ya calibrado; el comping −10 es del 2026-08-11 — ver nota arriba.
    //  OJO: estuvo DUPLICADA en dos entradas y la segunda pisaba a la primera en silencio.)
    // EL PÉNDULO, OTRA VEZ (2026-12-18, el usuario: «bossanova tiene mucho mucho que mejorar»). Medido con eval:balance y
    // con solos del render: el teclado (piano o rhodes) +11,2 sobre su objetivo y ATRONA, el violão −6,3 y ENTERRADO
    // —23 dB bajo el teclado—, el contrabajo 13 dB bajo el teclado. Se oía un piano con algo detrás. Desde el 08-11 el
    // banco de la nylon bajó su gainMul a 0,55 y el piano ganó un trim de ×1,58: el −10 del violão quedó de sobra y al
    // teclado nadie lo frenaba. En una bossa el violão ES el género y el piano comenta: violão −10 → −3, y el recorte
    // del teclado solo al RHODES, al tope (sus muestras apenas bajan con la fuerza de la nota: comentando piano sigue
    // 12 dB sobre la nylon). El piano acústico, con el mismo −9, se hundía a −13,7 de su objetivo: tocado suave ya baja solo.
    // instrumentos guitar_rhythm:guitar-spanish y instrument:vibraphone (2026-12-19, lote 1 del suelo a la nota, nivel-del-banco.js):
    // con el suelo ya fuera del banco, el violão (fuerza típica 0,385, gainMul 0,55) y el vibráfono (0,363, gainMul 0,44)
    // dejan de tocar todas sus notas a 0,28 y su nota típica baja ≈2,5 y ≈4,9 dB. Se devuelve aquí, en bossa, y no
    // subiendo su gainMul, que movería sus leads fuertes en otros géneros. La de instrumento SUSTITUYE a la de pista
    // (violão: −3 → −1,5; medido: con −0,5 y −1 su RMS quedaba +1,8/+1,9 sobre hoy, porque con la dinámica de vuelta sus notas fuertes suben; su nota típica, −0,6) y a la del rol (vibráfono: protagonista 3 → 7,9; el total lo acota el tope de +6 y su nota típica queda ≈−1,4 dB, sin más recorrido aquí).
    // Los mismos bancos de SOLISTA en bossa (vibráfono en lead/guitar_lead de moderna y samba-jazz, la española en lead de
    // violao-voz) tocan a ≈0,42 (la flauta de la traza): bajarían ≈3,6 y ≈1,7 dB. Razonado desde la fuerza típica, sin medir.
    bossanova: { protagonista: 3, pistas: { guitar_rhythm: -3 }, instrumentos: { "keys:rhodes": -9, "guitar_rhythm:guitar-spanish": -1.5, "instrument:vibraphone": 7.9,
      "lead:vibraphone": 6.6, "guitar_lead:vibraphone": 6.6, "lead:guitar-spanish": 4.7 } },
    // DISCO PHILADELPHIA (2026-11-19, barrido): su lead es el ensemble de cuerdas, el banco más flojo de la paleta (trim
    // parcial a propósito, ver nivel-del-banco) y con arranque lento: −17,4 dB bajo su objetivo, 11 bajo los metales con el
    // mismo fader y el mismo pico por nota (traza). Solo ese timbre en esa pista; 7,5 para que, con los −1,5 de los melódicos,
    // llegue al tope de +6 (como metal).
    disco: { instrumentos: { "lead:strings-ensemble": 7.5 } },
    // LOS SINTES ENTRE MUESTRAS (2026-11-19, barrido: gunman la voz más enterrada del catálogo, −19 dB bajo la mezcla y −10 en
    // su banda). Traza por nota: la melodía es el órgano ADITIVO (por sinte siempre, el de muestras desafina) y pica a −14,7 dB
    // frente al rhodes de muestras a +0,5 — la brecha de rutas (SYNTH_ROUTE_PARITY_DB). Melodía, keys y pad, los tres de sinte,
    // −13…−17 bajo su objetivo con el protagonista ya en el tope. `paridadDeSintes`: dB solo para la ruta de sinte de este
    // género, fuera del tope (no es calibración de rol, es la brecha de rutas, como la fila de fusión pero sin pasar por ±6).
    // EL RASGUEO NO SE COME AL ÓRGANO (2026-11-27, barrido: gunman la tercera voz más enterrada; el usuario: «arréglalas»).
    // Con la brecha de rutas ya cerrada, la melodía (órgano) seguía 10 dB bajo la guitarra rítmica, que es colchón: el skank
    // a contratiempo es del idioma, pero no por encima del que canta. Solo ese timbre en esa pista.
    // `brechaDeTimbre` (2026-12-22, caras con instrumentos nuevos): dB de UN timbre en UNA pista, fuera del tope de ±6 como la
    // brecha de rutas; el protagonista ya gasta ese tope. Medido (eval:balance, dos canciones): el clavinet de gunman −15/−16,
    // tapado en su banda; el armonio −19 cantando en dubwise y −14 en digitalroots.
    raggamuffin: { protagonista: 6, paridadDeSintes: 6, brechaDeTimbre: { "chords:clavinet": 8, "melody:harmonium": 8, "keys:harmonium": 5 }, instrumentos: { "guitar_rhythm:guitar-electric": -6 } },
    // El bajo FM de breakbeat (2026-12-26): en la pista que lleva el riff medía −24,8 dB en electro y −24,6 en oldskool, donde
    // el reese da −14; quedaba 8 dB por debajo de su propio sub y el riff no se distinguía.
    // Los demás, de la misma medida (batería a −19): el bajo distorsionado tocando el riff daba −9, y los stabs y la guitarra −13,
    // por encima del solista. Quedan a la altura del pluck que sustituyen.
    breakbeat: { brechaDeTimbre: {
      "reese:fm-bass-lately": 8, "reese:infernalbass": -9, "instrument:acid-stab": -5, "instrument:hard-electro-stab": -5,
      "instrument:electro-arp": -5, "instrument:guitar-electric": -4, "instrument:wt-pluck": 4,
    } },
    // ASIANDUB (2026-08-14, auditoría de mezcla, 2 pasadas consistentes): bajo −10,3/−12,5
    // y protagonistas −8..−11 contra una percusión muy caliente (drums −17,8, busDrums
    // 0,98). Propuesta del calibrador +5,5/+4; el bajo se modera a +4 — su "sub" midió
    // centroide de 4,5 kHz en solo (fugas del careo) y empujar un sub a ciegas es ganas
    // de barro. PENDIENTE DE OÍDO, como manda el flujo.
    // (protagonista 5.5 viene de la TANDA 8 — la fila estuvo DUPLICADA abajo y la
    //  segunda pisaba a esta en silencio, la MISMA trampa documentada en bossanova.)
    // bass:sub −2 (11-19, auditoría del grave): con su clip el sub subió 14,6 dB, 7 sobre el bombo; la entrada por timbre
    // sustituye al +4 del rol (que era para el sub flojo de triggerBass): queda ~1 dB sobre el bombo.
    // pad:harmonium 1,5 (12-19, lote 3 del suelo a la nota): el armonio de templo (f 0,39) bajó 1,6 dB (traza −10,1 → −11,7).
    asiandub: { bajo: 4, protagonista: 5.5, instrumentos: { "bass:sub": -2, "pad:harmonium": 1.5 } },
    // REGGAE colchón/protagonista (2026-08-14, 2 pasadas: colchón −12,4/−14,0,
    // protagonista −8,9/−10,3): el skank de guitarra y los keys por debajo de la mesa.
    // Moderado bajo la propuesta (+6/+5) por la lección del duty cycle: el RMS en solo
    // de una pista de chops cortos SIEMPRE mide bajo. PENDIENTE DE OÍDO.
    // TANDA 7 (clásica/étnicos con percusión): indian con el protagonista étnico más
    // hundido tras raggamuffin (−14,2 consistente); orchestral/cinematic moderados;
    // world entero por debajo (bajo −6,3 · colchón −11,3 · protagonista −10,2, todo
    // consistente). classical/balkan sin calibrar (1 sola pasada válida cada uno —
    // la otra midió contra mediana; el bajo de classical marcó +26 en la válida:
    // pendiente mirada por pista). nativeamerican sano.
    indian: { protagonista: 6, pistas: { strings: 4 } },   // −12,5/−10,4/−12,3: de lo más consistente del barrido
    // CLASSICAL, EL CONTRABAJO POR FIN (2026-09-29, "pendiente mirada por pista" de arriba). Sin bombo
    // no hay techo del bajo (apply-volume-balance: el techo es relativo al kick y classical lo tiene a 0),
    // así que el contrabajo se quedaba a 0,79, igual que el violín solista. Medido en el export: el 71 %
    // de la energía de un minueto en 60-120 Hz (jazz, que suena a jazz: 23 %), el contrabajo a solas a
    // −14 dB, y el oído artificial lo oía como dubstep/reggae, 22º de 34 contra la clásica real. −9 dB
    // lleva esa banda hacia el 25 % sin tocar cello ni órgano.
    classical: { pistas: { bass: -9 } },
    orchestral: { protagonista: 3 },
    cinematic: { protagonista: 3 },
    world: { bajo: 3, colchon: 5.5, protagonista: 5, pistas: { strings: 5 } },   // el harmonio a −20,3/−25,3
    // TANDA 8: los tres géneros revividos (petaban al arrancar, b0dfa6f8) miden y
    // calibran a la primera — protagonista hundido en los tres. mixed descartado
    // (medianas −10,2/−2,5: una dentro de lo sano, mismo criterio que funkrock).
    // ambient/newage/ingravidez miden contra mediana: solo lectura, sin corrección.
    // PSYTRANCE, POR PISTA Y POR FIN (2026-08-14): la nota de arriba lo descartó en su día
    // porque su ARP oscila +18,8→−25,2 entre pasadas (entra y sale por canción) y engañaba
    // al criterio por rol, y dejó dicho "pendiente mirada POR PISTA". Aquí está: dos
    // pasadas nuevas, y las dos coinciden en las MISMAS dos pistas — pad +14,6/+13,9 y
    // lead +9,3/+8,6, ambas ATRONA, o sea por encima de su propia batería. Es la misma
    // enfermedad que el usuario oyó en techno ("la percusión suena baja comparada con el
    // resto"), aquí más marcada: un colchón de 78 notas es la pista más alta de la mezcla
    // (lo sostenido domina lo pulsado). Corrección por pista, la mitad del déficit del pad
    // y menos aún en el lead; el arp NO se toca (su varianza sigue siendo la de antes).
    // TANDA 11-03 (--por-bus, ventana de 20 s): el stab industrial +17,4 (ATRONA) y el pad +11,3 aun con su −5,5.
    psytrance: { pistas: { pad: -10.5, lead: -4, synth_stab: -10.5 } },
    // GOA: su pluck (`instrument`) ENTERRADO en las dos pasadas (−11,2 / −9,5) mientras el
    // resto del género está en su sitio — por pista, que el rol entero incluye al arp.
    // TANDA 11-03 (--por-bus): el acid-stab +9 sobre su objetivo.
    goa: { pistas: { instrument: 4, synth_stab: -6 } },
    // MUNDO Y ÉTNICOS — LOS BANCOS ACÚSTICOS, POR PISTA (2026-08-14, 3 pasadas).
    // Primero se corrigió la CAUSA de gobierno (el `brass` de balkan no lo gobernaba
    // nadie: fader 0,26→0,73) y se enseñó a la sonda a respetar el sello de la
    // dramaturgia (el arco étnico y las texturas de sección bajan capas A PROPÓSITO).
    // Lo que queda tras eso es de TIMBRE, no de fader: faders sanos (0,38-0,80) con el
    // sonido 11-29 dB bajo objetivo, y siempre en bancos acústicos — trompeta, cuerdas,
    // violín, ney, salterio. Corrección POR PISTA (el rol barrería a las vecinas que sí
    // están en su sitio) y con el tope de ±6, que no cubre todo el déficit a propósito:
    // primero que se oigan, y de oído se afina.
    balkan: { pistas: { brass: 6, instrument: 4 } },
    // (2026-11-04) el solista enterrado en las dos caras medidas (trompeta staccato de disko-partizani −28, violín de
    // gogol −13). Probado `lead: 6`: subió 2-3 dB. Igual que hardtechno: retirado hasta encontrar al otro dueño.
    // …EL OTRO DUEÑO ERA EL ACORDEÓN (2026-11-27, barrido, «arréglalas»): en disko-partizani el acordeón de acordes (protagonista,
    // +3) sonaba −12 dB bajo la batería y la trompeta staccato que contesta, −21. Baja el acordeón (de +3 a −3), solo ese timbre.
    // …Y NO HABÍA OTRO DUEÑO (2026-12-20, barrido: la segunda peor): la corrección de pista o instrumento SUSTITUYE a la del
    // rol (`protagonista: 3`), no se suma — por eso `lead: 6` solo subía 3 dB. La trompeta staccato contesta a la trompeta
    // de `brass` en la misma banda (2 kHz) y quedaba 8 dB por debajo y tapada (−3 dB en su banda): la respuesta no se oía.
    // `lead:trumpet-stac: 8` (= +5 sobre el rol): −23 → −18,7 bajo objetivo, 3 dB bajo la trompeta a la que contesta y
    // +1,5 dB en su banda (track-balance --cara, semillas 7 y 11, measure 8). Solo ese timbre: el clarinete afín no cambia.
    balkanbeats: { protagonista: 3, pistas: { brass: 6, strings: 5 }, instrumentos: { "chords:accordion-real": -3, "lead:trumpet-stac": 8 },
      // …Y EL +8 NUNCA LLEGÓ: la suma está topada en +6 (2026-12-28, barrido: la peor de todas). El metal de disko-partizani es
      // el tema y sonaba 18-23 dB bajo la batería. Lo que falta va por la vía sin tope, solo en esa cara.
      brechaDeTimbre: { "disko-partizani/lead:trumpet-stac": 9, "disko-partizani/brass:trumpet": 7, "disko-partizani/chords:accordion-real": 4 } },
    // DEMBOW CRUDO (2026-12-28, barrido): su carta es «solo ritmo y voz», y la voz (el pluck de melody y la trompeta que contesta)
    // iba 14-20 dB bajo la batería. El órgano en golpes cortos se queda: acompaña.
    reggaeton: { brechaDeTimbre: { "dembow-crudo/melody:pluck": 5, "dembow-crudo/lead:trumpet": 7 } },
    gypsyswing: { protagonista: 5, pistas: { instrument: 5 } },
    // OÍDO 2026-08-01 (tras la presencia del kit): "el lead revienta los oídos y los
    // otros murmuran". La física del porqué: el lead SOSTIENE sus notas a pleno nivel
    // mientras la percusión son PULSOS — a igual pico, lo sostenido domina la
    // percepción (y las medias espectrales lo subestiman). En los hipnóticos el lead
    // es un gesto sobre el beat, no un cantante: recorte serio, sumado al offset
    // global MIX_MELODICOS_DB (−1,5) ≈ −6 dB efectivos.
    // + colchón −2 (2026-08-14, oído: "la percusión suena muy baja comparada con el
    // resto"): el pad medía +4,8 sobre su objetivo ("dentro de lo sano" para el
    // calibrador, pero el oído manda) — lo sostenido domina la percepción y en techno
    // el beat es el protagonista. Moderado: la mitad de la desviación medida.
    // LO PERCUSIVO-TONAL SUBE, EL LEAD NO (2026-09-21, oído: "hay un fm-metal que suena a
    // percusión, ese mola mazo pero se oye muy por detrás"; y "endurecer más melodías y
    // sonidos"). Medido con eval:balance en dos pasadas (semillas 11 y 29), sección groove,
    // contra la referencia de batería:
    //
    //     pista        p1       p2      desviación del objetivo   notas
    //     instrument  -33,1    -34,0      -14,4 / -13,8            149
    //     chords      -33,8    -34,5      -15,1 / -14,3            170-189
    //     pad         -35,3    -35,5      -10,6 /  -9,3             83-97
    //     texture     -32,4    -25,8       -7,7 /  +0,4             30   ← NO consistente
    //
    // calibrar-mezcla propone +6 de protagonista y +4,5 de colchón. NO se aplica al ROL: el
    // -4,5 de aquí abajo es un dictamen de oído del 08-01 ("el lead revienta los oídos y los
    // otros murmuran") sobre un lead SOSTENIDO, y sigue siendo verdad — lo sostenido domina
    // la percepción. Lo que el usuario echa de menos ahora es lo contrario: un golpe METÁLICO
    // y CORTO (fm-metal: razones inarmónicas 1·1,41·2·3,02, ataque de 2 ms), que es percusión
    // tonal y no compite con el beat, compite CON la percusión.
    // Por eso va por PISTA, que pisa la corrección de rol y deja `lead` con su recorte
    // intacto: `instrument` y `chords` son las dos que llevan los golpes (fm-metal en
    // warehouse, fm-golpe-oscuro en hipnótico y bunker). `pad` y `texture` NO suben: uno es
    // colchón sostenido —justo lo que el 08-14 mandó bajar— y el otro no desvía consistente.
    // Se queda corto del déficit a propósito (+5 de 14): "primero que se oigan, y de oído se
    // afina", como el resto de esta tabla. Revertir: quitar `pistas`.
    // TANDA 11-03 (--por-bus): los acordes −14,5 contra el objetivo de protagonista (unos −8,5 contra el de colchón, que es su
    // papel en el director): al tope por pista.
    // EL GOLPE CON CLIPS (11-04): desde bd30fd9a7 `instrument` toca de verdad (80 de 96 compases, antes 0-2), y medido
    // contra antes en bunker la mezcla ganó +1,7 dB en 1-5 kHz y perdió casi 1 dB de rango entre golpe y hueco (el
    // usuario: «más aplastado… brilla demasiado»). −2 dB aquí; el hueco lo devuelven el golpe seco fuera del pico (trigger-one-shot) y el relleno más suave (proceso-de-techno).
    techno: { protagonista: -4.5, colchon: -2, pistas: { instrument: 3, chords: 6, pad: -8 } },   // pad: el darkpad +9,5 (11-03, segunda pasada)
  };

  // ── CARAS DE MEZCLA POR CANCIÓN (2026-09-05) ───────────────────────────────
  // Los presets de síntesis ya dan una cara distinta por canción al TIMBRE. La MEZCLA no
  // tenía nada equivalente: el reparto entre roles era idéntico en las 68 rotaciones y en
  // todas las canciones de cada una. Un disco real no suena así — la misma banda tiene un
  // corte con la voz delante y otro donde manda la sección rítmica.
  //
  // Tres caras además de la neutra, en dB sobre el objetivo del rol. Reglas que las hacen
  // seguras: (1) van DENTRO de getMixConvergeMul, que es la palanca verificada que llega a
  // la voz —no un gobernador nuevo apilado encima, que es como se rompió esto otras veces;
  // (2) la PERCUSIÓN nunca se toca: es la referencia contra la que mide eval:balance, y
  // moverla invalidaría la vara; (3) tope ±1,2 dB y nunca dos roles arriba a la vez, para
  // no acercar ninguna pista al veredicto ATRONA (> +3 dB) desde un objetivo ya calibrado.
  // Es un gesto de mezcla, no una reforma: si se nota como "otro disco" está bien, si se
  // nota como "otro volumen" está mal.
  const CARAS_DE_MEZCLA = {
    neutra: {},
    adelante: { protagonista: 1.2, colchon: -1.2 },          // la voz al frente, el fondo atrás
    cuerpo: { bajo: 1.2, protagonista: -0.8, colchon: -0.6 }, // manda la sección rítmica
    envolvente: { colchon: 1.2, protagonista: -0.6 },         // la sala se come el primer plano
  };
  const REPARTO_DE_CARAS = ["neutra", "adelante", "neutra", "cuerpo", "neutra", "envolvente"];
  let caraCacheClave = null;
  let caraCacheNombre = "neutra";

  /**
   * Qué cara de mezcla le toca a la canción que suena. Determinista por número de canción
   * (mismo material → misma cara, verificable en headless) y cacheada porque esto se
   * pregunta una vez por NOTA.
   */
  function getCaraDeMezcla() {
    const genero = String((window.state && window.state.autoComposerGenre) || "").toLowerCase();
    const cancion = Math.abs(Number(window.state && window.state.autoComposerSongCounter) || 0);
    const clave = genero + "#" + cancion;
    if (clave === caraCacheClave) return caraCacheNombre;
    caraCacheClave = clave;
    caraCacheNombre = REPARTO_DE_CARAS[(cancion * 5 + genero.length) % REPARTO_DE_CARAS.length];
    return caraCacheNombre;
  }

  // ¿LA VOZ PRINCIPAL ESTÁ ENTERRADA DE VERDAD? (2026-10-18, PLAN-DIEZ F2.6 2/2). El barrido nocturno
  // da la voz principal enterrada −12/−16 dB en casi todos los géneros, y el 10-07 esa misma vara se dio
  // por sospechosa de estar mal calibrada. Antes de calibrar nada contra esta tabla decide el oído: con
  // window.VOZ_PRINCIPAL_DB = 4 sube la pista que la vara llama voz principal — la que el Director tiene
  // de `protagonista` en la fase que suena o, si no la nombra, la de rol protagonista aquí — y nada más.
  // APAGADO por defecto (es una pregunta, no un cambio): la tarjeta lo enciende en A y lo apaga en B.
  // Va fuera del tope de la corrección: es un experimento explícito, no una calibración.
  function dbDeLaVozPrincipal(genre, trackId, rol) {
    const db = Number(window.VOZ_PRINCIPAL_DB);
    if (!Number.isFinite(db) || db === 0) return 0;
    const director = window.DirectorMusical;
    const papel = director && typeof director.papelDe === "function"
      ? director.papelDe(genre, window.state && window.state.autoComposerMacroPhase, trackId) : null;
    const esLaVozPrincipal = papel ? papel === "protagonista" : rol === "protagonista";
    return esLaVozPrincipal ? Math.max(-12, Math.min(12, db)) : 0;
  }

  // EL BAJO MEDIO NO TAPA LA MEZCLA (11-04, el usuario: «en la mezcla muchos instrumentos apenas se oyen»). Medido con
  // track-balance --alma (tres canciones por mezcla): en techno + andino, asiático, celta y metal el bass_mid quedaba de
  // +0,5 a +7,6 dB sobre la batería, +3,5 de media, la pista más alta de la mezcla, y el lazo del máster bajaba lo demás.
  // Con mezcla activa baja hasta la par de la batería. Knob MEZCLA_BAJO_MEDIO_DB (−4; 0 lo apaga).
  // (Sale de getMixConvergeMul el 11-19, sin cambiar nada, al pasar la función de su tope de tamaño.)
  function dbDelBajoMedioEnMezcla(trackId) {
    const enMezcla = String(trackId || "") === "bass_mid" && !!(window.RepartoDePapeles?.actual?.()?.activo);
    return enMezcla
      ? (Number.isFinite(Number(window.MEZCLA_BAJO_MEDIO_DB)) ? Math.max(-12, Math.min(0, Number(window.MEZCLA_BAJO_MEDIO_DB))) : -4) : 0;
  }

  // LA VOZ DEL INVITADO, A LA PAR DE LA MÁQUINA (2026-12-25, el usuario con techno + clásica al 50 %: «los violines se
  // escuchan muy bajos», y «creo que pasa también con las trompetas si mezclo techno + dub»). El invitado canta en la
  // pista de voz de la base con la corrección del ROL de la base, y en techno el protagonista va a −4,5: es un sinte que
  // acompaña al bombo, no un solista. Medido con track-balance --alma=classical (semilla 7, con música sonando al lado:
  // orientativo): el violín, 7 dB bajo la batería y 6 bajo el bass_mid. En una mezcla a medias el solista del invitado
  // lleva su mitad de la canción. Solo las almas medidas u oídas; la del dub va por el oído del usuario, sin medir (el
  // arnés de balance no llegó a cargar la trompeta).
  const VOZ_DEL_INVITADO_DB = Object.freeze({ classical: 4, orchestral: 4, cinematic: 4, dub: 3 });
  function dbDeLaVozDelInvitado(genre, trackId) {
    const reparto = window.RepartoDePapeles;
    const papeles = reparto && typeof reparto.actual === "function" ? reparto.actual() : null;
    if (!papeles || !papeles.activo || papeles.jam || papeles.base !== String(genre || "").toLowerCase().replace(/\s+/g, "")) return 0;
    const pista = String(trackId || "").toLowerCase();
    if (pista !== "segunda_voz" && pista !== reparto.pistaDeVozDe(papeles.base)) return 0;
    return reparto.generoDe("lead") === papeles.alma ? (Number(VOZ_DEL_INVITADO_DB[papeles.alma]) || 0) : 0;
  }

  function getMixConvergeMul(genre, trackId, opciones) {
    // LA MÁQUINA DEL ALMA (maquina-del-alma.js): su sinte no es del género vivo (la banda), así que la corrección
    // por género no le vale; trae la suya, calibrada por sinte.
    if (trackId === "maquina" && window.MaquinaDelAlma) return Math.pow(10, Math.max(-12, Math.min(12, window.MaquinaDelAlma.compensacionDb())) / 20);
    // LA BANDA DEL ALMA (banda-del-alma.js): su instrumento no es del género vivo; trae su ajuste, medido por familia.
    // Sin el tope de ±12: el órgano necesita +20,5 (12-10); banda-del-alma.js acota el suyo.
    if (trackId === "banda_del_alma" && window.MaquinaDelAlma && window.MaquinaDelAlma.banda) return Math.pow(10, window.MaquinaDelAlma.banda.compensacionDb() / 20);
    const rol = getMixRoleForTrack(trackId);
    if (rol === "percusion") return 1;   // la referencia no se corrige a sí misma
    // CORRECCIÓN POR PISTA (2026-08-01): "el rol es grueso" mordió tres veces —
    // compensar el rol entero por una pista caliente castiga a las inocentes (el
    // rhodes de blues/hiphop saltó a ATRONA por eso). `pistas: { guitar_rhythm: -6 }`
    // corrige exactamente la pista que la calibración señaló, y el resto de su rol
    // queda en paz. Tiene prioridad sobre la corrección de rol (no se suman).
    // EL OÍDO RECALIBRA (2026-08-01, "la percusión está un poco más baja que los
    // instrumentos"): offset GLOBAL sobre protagonista y colchón, en TODOS los géneros
    // (con o sin corrección calibrada). Es el lado honesto del reequilibrio — con la
    // mezcla pegada al limitador del bus, subir drums no funciona (lección documentada:
    // algo se oye más solo si otra cosa se oye menos); se baja lo melódico. El bajo no
    // entra (la queja es percusión↔instrumentos, y el bajo es sección rítmica).
    // A/B en vivo: window.MIX_MELODICOS_DB (def −1,5; 0 lo apaga; −3 más percusión).
    const offsetMelodicos = (rol === "bajo") ? 0
      : (Number.isFinite(Number(window.MIX_MELODICOS_DB)) ? Number(window.MIX_MELODICOS_DB) : -1.5);
    const porGenero = window.MIX_CONVERGE_DB[String(genre || "").toLowerCase()];
    const porPista = porGenero && porGenero.pistas
      && Number.isFinite(Number(porGenero.pistas[String(trackId || "")]))
      ? Number(porGenero.pistas[String(trackId || "")]) : null;
    const porRol = porGenero && Number.isFinite(Number(porGenero[rol])) ? Number(porGenero[rol]) : 0;
    // CORRECCIÓN POR PISTA E INSTRUMENTO (2026-11-04, barrido por caras): la de pista se calibró con el
    // timbre de UNA cara, y las caras hermanas cambian de instrumento en esa pista. Medido con tres canciones
    // por cara: en reggae `chords: −6` era justo para el rhodes de roots y hundía el armonio de nyabinghi
    // (+9 / −14 sobre el objetivo); en medieval la flauta de carole +23 y el ney de canto-llano 0, sin
    // corrección ninguno. `instrumentos: { "chords:rhodes": −10 }` corrige solo ese timbre en esa pista
    // (el que state.channels declara, el mismo que lee eval:balance) y tiene prioridad sobre la de pista.
    const instrumentoDeLaPista = String((window.state && window.state.channels && window.state.channels[String(trackId || "")]
      && window.state.channels[String(trackId || "")].instrument) || "");
    const porInstrumento = porGenero && porGenero.instrumentos && instrumentoDeLaPista
      && Number.isFinite(Number(porGenero.instrumentos[String(trackId || "") + ":" + instrumentoDeLaPista]))
      ? Number(porGenero.instrumentos[String(trackId || "") + ":" + instrumentoDeLaPista]) : null;
    // LA VOZ DEL ALMA EN UNA PISTA AJENA (mezcla de géneros, 10-30): la corrección por pista se calibró
    // para el timbre del género (techno `instrument: +5` = su sinte de proceso, que medía bajo); si quien
    // canta ahí es el violín u oud del alma, heredaba ese empujón (~7,5 dB sobre su nivel en celta).
    // A medio camino (decisión del usuario: −5 dB): la del rol de la base ±3 dB como mucho. Medido en techno
    // + celta: el violín pasa de +6 (tope) a +1 dB; con la del rol entera serían −2.
    const interprete = (porPista !== null || porInstrumento !== null) ? window.RepartoDePapeles?.generoDelInterpreteEn?.(trackId, genre) : "";
    const cantaOtroGenero = !!interprete && interprete !== String(genre || "").toLowerCase().replace(/\s+/g, "");
    const correccionDeLaPista = porPista === null ? porRol
      : (cantaOtroGenero ? Math.max(porRol - 3, Math.min(porRol + 3, porPista)) : porPista);
    // La del instrumento se midió con el timbre del propio género: si canta el alma de otro, no se aplica.
    const correccion = (porInstrumento !== null && !cantaOtroGenero) ? porInstrumento : correccionDeLaPista;
    const cara = CARAS_DE_MEZCLA[getCaraDeMezcla()] || CARAS_DE_MEZCLA.neutra;
    const dbCara = Number.isFinite(Number(cara[rol])) ? Number(cara[rol]) : 0;
    // Lo que cede ante la pared de percusión de club (`conPared`, ver trance arriba).
    const dbConPared = window.PARED_DE_CLUB !== false && porGenero && porGenero.conPared
      && Number.isFinite(Number(porGenero.conPared[String(trackId || "")]))
      ? Number(porGenero.conPared[String(trackId || "")]) : 0;
    const dbTotal = correccion + offsetMelodicos + dbCara + dbConPared + deltaDeLasReferencias(genre, rol) + dbDelBajoMedioEnMezcla(trackId) + dbDeLaVozDelInvitado(genre, trackId);
    const dbDeLaVoz = dbDeLaVozPrincipal(genre, trackId, rol);
    // La brecha de rutas del género (`paridadDeSintes`, ver raggamuffin): solo si quien pregunta es la ruta de sinte.
    const dbParidadDeSintes = (opciones && opciones.ruta === "synth" && porGenero && Number.isFinite(Number(porGenero.paridadDeSintes)))
      ? Math.max(-9, Math.min(9, Number(porGenero.paridadDeSintes))) : 0;
    const dbDelTimbre = (cantaOtroGenero ? 0 : dbDeLaBrechaDeTimbre(genre, trackId)) + (window.BajistaDeLaCancion?.dbDeLaVoz?.(genre, trackId, instrumentoDeLaPista) || 0);
    if (dbTotal === 0 && dbDeLaVoz === 0 && dbParidadDeSintes === 0 && dbDelTimbre === 0) return 1;
    // La corrección quirúrgica por pista puede necesitar más recorrido hacia abajo
    // que la de rol (una sola pista +20 sobre objetivo): tope inferior más ancho.
    const dbAcotado = Math.max((porPista !== null || porInstrumento !== null) ? -10.5 : -7.5, Math.min(6, dbTotal));
    return Math.pow(10, (dbAcotado + dbDeLaVoz + dbParidadDeSintes + dbDelTimbre) / 20);
  }

  // LO QUE LA CORRECCIÓN POR INSTRUMENTO BAJA SOBRE LA DE SU PISTA (≤ 1), para el suelo del sostenido de los sintes
  // (trigger-one-shot): en un pad largo el sostenido ES el nivel y ese suelo es fijo, así que sin esto la corrección
  // solo bajaba el ataque — medido 11-04, el darkpad de chillout triphop con −7,8 dB pedidos bajó 2,3. Solo baja y solo
  // en los timbres con fila propia: el suelo fijo de los demás pads se queda (decisión de oído del 09-14).
  function getMixInstrumentoMul(genre, trackId) {
    const porGenero = window.MIX_CONVERGE_DB[String(genre || "").toLowerCase()];
    if (!porGenero || !porGenero.instrumentos) return 1;
    const canal = window.state && window.state.channels && window.state.channels[String(trackId || "")];
    const clave = String(trackId || "") + ":" + String((canal && canal.instrument) || "");
    const porInstrumento = Number(porGenero.instrumentos[clave]);
    if (!Number.isFinite(porInstrumento)) return 1;
    const rol = getMixRoleForTrack(trackId);
    const porPista = porGenero.pistas && Number.isFinite(Number(porGenero.pistas[String(trackId || "")]))
      ? Number(porGenero.pistas[String(trackId || "")]) : (Number.isFinite(Number(porGenero[rol])) ? Number(porGenero[rol]) : 0);
    return Math.pow(10, Math.max(-10.5, Math.min(0, porInstrumento - porPista)) / 20);
  }

  // EL SOLISTA SOSTIENE A SU NIVEL (2026-12-28, oído del usuario: en trance el líder «apenas se escucha, está súper ahogado» y
  // «en house pasa algo parecido»). Toda nota larga de sinte se sostiene en el mismo suelo fijo (0,14), así que un acorde de
  // cuatro notas saca unos 6 dB a la melodía de una y subir al solista solo le subía el ataque: +6 dB pedidos, +2,4 oídos. Lo que
  // `brechaDeTimbre` sube o baja al solista vale también para su sostenido, y lo mismo el nivel de la voz de bajo cambiada
  // (BajistaDeLaCancion). El suelo de los colchones no se toca.
  function getSostenidoDelSolistaMul(genre, trackId) {
    const pista = String(trackId || "");
    const instrumento = String(window.state?.channels?.[pista]?.instrument || "");
    const db = (pista === "lead" ? dbDeLaBrechaDeTimbre(genre, trackId) : 0)
      + (window.BajistaDeLaCancion?.dbDeLaVoz?.(genre, pista, instrumento) || 0);
    return Math.pow(10, Math.max(-24, Math.min(18, db)) / 20);
  }
  // La fila de `brechaDeTimbre` que toca: la de la cara («dream/lead:wt-lead») manda sobre la del género.
  function dbDeLaBrechaDeTimbre(genre, trackId) {
    const brechas = window.MIX_CONVERGE_DB[String(genre || "").toLowerCase()]?.brechaDeTimbre;
    if (!brechas) return 0;
    const clave = `${trackId}:${String(window.state?.channels?.[String(trackId || "")]?.instrument || "")}`;
    const cara = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe()?.name : "";
    return Number(brechas[`${cara}/${clave}`] ?? brechas[clave]) || 0;
  }

  // Tablas declarativas CONGELADAS (piloto anti-pisotón, 2026-09-01): quien
  // quiera otra mezcla la declara aquí (fuente) o reemplaza el objeto entero
  // para un A/B (window.MIX_CONVERGE_DB = {…}); mutarlas por dentro en caliente
  // era un cambio sin autor y ahora falla ruidosamente en modo estricto.
  if (typeof window.congelarTablaConfig === "function") {
    window.congelarTablaConfig(ROL_POR_PATRON);
    window.congelarTablaConfig(ROL_POR_GENERO_Y_PISTA);
    window.congelarTablaConfig(OBJETIVO_DB_POR_FAMILIA);
    window.congelarTablaConfig(OBJETIVO_DB_POR_GENERO);
    window.congelarTablaConfig(window.MIX_CONVERGE_DB);
  }

  window.congelarTablaConfig && window.congelarTablaConfig(CARAS_DE_MEZCLA);
  window.getCaraDeMezcla = getCaraDeMezcla;
  window.getMixRoleForTrack = getMixRoleForTrack;
  window.getMixTargetDb = getMixTargetDb;
  // EL COLOR DEL INVITADO A LA PAR DE LA FLAMENCA (2026-12-10, capas-del-alma.js COMPENSACION_DEL_COLOR_DB): la pista de
  // armonía de la base que toca con el instrumento del alma lleva el ajuste de ese alma, encima de la corrección del género.
  // Medido sobre techno (render --solo de 40 s, semilla 7, sin el lazo de sonoridad; nivel mientras suena y golpes p90
  // de 50 ms, contra el bass_mid): el grupo queda entre −5,5 y −7,5 dB bajo el bass_mid mientras suena.
  // Diferencias medidas (mientras suena / golpes): acústico −10,2/−10,2 · balcánica −10,1/−9,7 · bossa −10,4/−9,6 · country
  // −11,4/−9,9 · funk y funk rock −10,7/−11,9 · gypsy −11,4/−11,2 · jazz −11,8/−12,7 · reggae −10,5/−10,0 · ska −10,7/−10,0 ·
  // celta −4,3/−3,2 · salsa y latin −2,3/−1,8 · balcánica electrónica −5,7/−3,8 (ya a la par). Tope +6: el comping no es solista.
  const COMPENSACION_DEL_COLOR_DB = Object.freeze({
    flamenco: 3, acustico: 5, balkan: 4.5, bossanova: 4.5, country: 5.5, funk: 3.5, funkrock: 3.5, gypsyswing: 6, jazz: 6, reggae: 3.5, ska: 3.5,
    // La cuerda de la orquesta (12-25): con track-balance salía ~9 dB bajo el bass_mid (medida fuera de su sección, orientativa).
    classical: 3, orchestral: 3, cinematic: 3,
    // El piano de hardcore sobre house (12-27, track-balance --por-bus): sin ajuste quedaba 2,6 dB bajo la batería; los otros
    // invitados de club, entre 6,6 y 10,7.
    hardcore: -5,
  });
  // Comprobado con el ajuste puesto: reggae −10,5 → −3,7 con +5 (se pasaba: queda en +3,5), jazz −11,8 → −8,2 con +6 (el
  // compresor del máster se come parte). Bajar salsa −3 no movió nada medible (también el compresor): sin bajadas. Segunda
  // pasada: reggae −5,6, balcánica −6,2, country −7,1, funk −3,1 con +6 (queda en +3,5). OJO: la flamenca de referencia
  // sonaba en el STAB (el unísono le quitaba el acero, ver timbreSinUnisonoSinMemoria): con su guitarra, −9,0 → +3.
  function compensacionDelColorDb(genre, trackId) {
    const capas = window.CapasDelAlma;
    const reparto = window.RepartoDePapeles && window.RepartoDePapeles.actual();
    if (!capas || !reparto || !reparto.activo || typeof capas.instrumentoDelColorDe !== "function") return 0;
    const instrumento = capas.instrumentoDelColorDe(genre, String(trackId || "").toLowerCase());
    if (!instrumento || typeof window.getGenreTrackInstrument !== "function" || window.getGenreTrackInstrument(genre, trackId) !== instrumento) return 0;
    return Number(COMPENSACION_DEL_COLOR_DB[String(reparto.alma || "").toLowerCase()]) || 0;
  }
  function getMixConvergeMulConColor(genre, trackId, opciones) {
    const base = getMixConvergeMul(genre, trackId, opciones);
    const colorDb = compensacionDelColorDb(genre, trackId);
    return colorDb ? base * Math.pow(10, colorDb / 20) : base;
  }
  window.getMixConvergeMul = getMixConvergeMulConColor;
  window.getMixConvergeMul.delInstrumento = getMixInstrumentoMul;   // sin global nuevo: cuelga de su dueño
  window.getMixConvergeMul.sostenidoDelSolista = getSostenidoDelSolistaMul;
})();
