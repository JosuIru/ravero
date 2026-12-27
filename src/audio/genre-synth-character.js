/**
 * CARÁCTER DE SÍNTESIS POR GÉNERO — el género MUEVE los parámetros, no solo elige el preset.
 * ============================================================================
 * EL PROBLEMA QUE RESUELVE. Hay ~8 sintetizadores gobernables (supersaw, acid, distorted,
 * reese, sub, infernalbass, pluck, darkpad) para 21 géneros electrónicos, y el mapa de
 * `genre-track-instrument-map` solo puede ELEGIR uno de esa lista. Con ese vocabulario,
 * separar géneros reasignando ids es suma cero: cada colisión que se cierra abre otra
 * (medido el 07-30: breakbeat pasó de clonar a edm → a clonar a dubstep → a acid).
 * Un productor no elige de una lista: coge un oscilador y MUEVE filtro, resonancia,
 * unísono y saturación hasta que el sonido es suyo. Esta capa hace eso: toma el preset ya
 * calibrado y lo empuja en la dirección del género.
 *
 * QUÉ NO ES. No es un preset nuevo ni un nodo nuevo: son multiplicadores sobre el cfg que
 * `getInstrumentConfig` ya devuelve, aplicados en la ruta de SÍNTESIS de trigger-one-shot.
 * Coste: unas multiplicaciones por voz. Cero nodos añadidos al grafo.
 *
 * DE DÓNDE SALEN LOS VALORES. De la característica sonora dominante de los referentes de
 * cada estilo — no de una preferencia. Cada entrada cita a quién describe. La regla al
 * elegir: qué haría que ese sonido fuera reconocible en dos segundos.
 *
 * SOLO ELECTRÓNICOS, mismo criterio que EDM_FILTER_MOVEMENT: en un cuarteto de cuerda o una
 * gaita esto no es carácter, es una avería.
 *
 * Knobs: window.GENRE_SYNTH_CHARACTER = false (apaga todo)
 *        window.GENRE_SYNTH_SONG_DRIFT = false | 0..1 (deriva por canción, def 0.06)
 * Diagnóstico: window.__caracterSynthDiag('psytrance', 'supersaw')
 */
(function () {
  'use strict';

  // Mismo conjunto que usa el movimiento de filtro en trigger-one-shot: la familia donde el
  // sonido ES sintetizador y moverlo es idiomático.
  // …Y LOS QUE FALTABAN (2026-08-05, oído: "suena parecido en muchos géneros distintos").
  // Los urbanos y el downtempo componen con estos mismos sintes (bell, rhodes, pluck,
  // darkpad) y NINGUNO pasaba por aquí: su timbre era literalmente el preset de fábrica,
  // idéntico entre géneros. Son justo los que el usuario nombra al lado de los electrónicos.
  const GENEROS_CON_CARACTER = /^(techno|hardtechno|house|deephouse|techhouse|trance|psytrance|goa|acid|minimal|dnb|drumandbass|dubstep|breakbeat|edm|gabber|hardcore|industrial|dark|synthwave|electro|jungle|drill|trap|hiphop|reggaeton|afrobeats|lofi|chillout|ambient|asiandub|raggamuffin|orbita|palimpsesto|fusion)$/;

  // ── CARÁCTER POR GÉNERO ────────────────────────────────────────────────────────────────
  // Multiplicadores sobre el preset. 1 = no tocar. Solo se aplican a campos que el preset YA
  // define (ver aplicar()): esta capa moldea, no inventa. En particular NO crea `drive` donde
  // no lo había — meter saturación nueva por la puerta de atrás es la vía rápida a que el bus
  // reviente, y eso ya costó caro en otros sitios del motor.
  const CARACTER = {
    // ── TECHNO DE DETROIT/BERLÍN — el de los 90, minimal funcional y dub techno ──
    // Austero y OSCURO (oído 2026-08-01: con filtro 0.92 el lead salía chillón, "revienta
    // los oídos"): filtro bien cerrado —el lead de Berlín es sordo, dub—, unísono corto,
    // cola algo más larga para que la nota se disuelva en el espacio en vez de cortarse
    // a lo organillo, y la saturación "de máquina" de siempre.
    techno: { filtro: 0.85, resonancia: 1.05, union: 0.85, suciedad: 1.05, ataque: 0.85, cola: 1.0, graves: 1.05, cuerpo: 0.75, sosten: 0.70, onda: 'square' },   // suciedad 1.12→1.05 (oído 2026-08-06 'instrumentos muy altos, batería baja') · filtro 0.72→0.85 (2026-10-05, presencia 10 dB bajo el techno real; la dirección seria sigue poniendo techo)
    // ── MINIMAL — el minimal de 303 y silencio de los 90 ──
    // Aún más despojado: sonidos cortos que dejan aire entre ellos y una resonancia que
    // respira. Es el género que ya sale mejor medido, así que se empuja poco y en su línea.
    minimal: { filtro: 0.84, resonancia: 1.18, union: 0.80, ataque: 0.85, cola: 0.70, graves: 1.10, envDecay: 0.85, cuerpo: 0.65, sosten: 0.55, onda: 'square' },
    // ── HARD TECHNO — schranz ──
    hardtechno: { filtro: 1.05, resonancia: 1.10, union: 0.90, suciedad: 1.15, ataque: 0.70, cola: 0.75, cuerpo: 0.70, sosten: 0.60, onda: 'square' },   // suciedad 1.30→1.15 (oído 2026-08-06 'se va saturando, borroso turbio'; el lazo recortaba a 0,60-0,74)
    // ── INDUSTRIAL — el techno industrial británico y berlinés ──
    // Metal y sala de máquinas: mucha suciedad, medios ásperos, colas de nave industrial.
    industrial: { filtro: 0.95, resonancia: 1.12, union: 0.95, suciedad: 1.35, ataque: 0.75, cola: 1.15, ruido: 1.30, cuerpo: 0.80, sosten: 0.70, onda: 'square' },
    // ── GABBER — Rotterdam ──
    // Distorsión por encima de todo lo demás; el timbre ES la saturación.
    gabber: { filtro: 1.10, resonancia: 1.05, union: 0.85, suciedad: 1.45, ataque: 0.60, cola: 0.70, cuerpo: 1.10, sosten: 0.90, onda: 'sawtooth' },
    // ── HAPPY HARDCORE — Scooter, Force & Styles, Dune ──
    // Al revés que su hermano: brillante y cantable (es trance acelerado). Unísono ancho y
    // colas más largas para que el riff suene a himno, no a martillo.
    hardcore: { filtro: 1.15, resonancia: 0.95, union: 1.20, suciedad: 1.10, ataque: 0.85, cola: 1.25, cuerpo: 1.00, sosten: 0.85, onda: 'sawtooth' },
    // ── HOUSE DE CHICAGO — el de los clubs de finales de los 80 y el deep de Nueva Jersey ──
    // Calidez antes que filo: ataque blando (los acordes ENTRAN, no golpean), poca resonancia
    // y cola larga. Menos suciedad que cualquier otro de la familia.
    house: { filtro: 1.05, resonancia: 0.85, union: 1.05, suciedad: 0.85, ataque: 1.30, cola: 1.35, cuerpo: 0.95, sosten: 0.90 },
    // ── DEEP HOUSE — el acorde largo de Chicago y el soul de Detroit ──
    // Lo mismo pero más oscuro y más lejos: filtro cerrado, aire/ruido de cinta, swell lento.
    deephouse: { filtro: 0.90, resonancia: 0.80, union: 1.10, suciedad: 0.70, ataque: 1.50, cola: 1.50, ruido: 1.25, cuerpo: 1.15, sosten: 1.05, onda: 'triangle' },
    // ── TECH HOUSE ──
    // El stab seco y percusivo: corto por los dos lados, con punta.
    techhouse: { filtro: 1.02, resonancia: 1.12, union: 0.95, suciedad: 1.05, ataque: 0.80, cola: 0.72, envDecay: 0.80, cuerpo: 0.80, sosten: 0.75, onda: 'square' },
    // ── TRANCE — el trance alemán y holandés de finales de los 90 ──
    // La sábana: unísono MUY ancho, brillo alto y colas largas. El supersaw pide justo esto.
    trance: { filtro: 1.20, resonancia: 0.90, union: 1.30, suciedad: 0.90, ataque: 1.10, cola: 1.40, cuerpo: 1.25, sosten: 1.15, onda: 'sawtooth' },
    // ── PSYTRANCE — el full-on israelí y el psy británico de los 90 ──
    // Lo contrario del trance pese al nombre: sonidos ESTRECHOS y ácidos, resonancia alta y
    // envolventes que barren rápido (el "blip" psicodélico). Ataque inmediato.
    psytrance: { filtro: 1.05, resonancia: 1.35, union: 0.78, suciedad: 1.15, ataque: 0.60, cola: 0.75, envAmt: 1.25, envDecay: 0.68, cuerpo: 0.60, sosten: 0.50, onda: 'square' },
    // ── GOA — el goa de los 90, de la playa a la orquesta ──
    // Como psytrance pero más melódico y con más cuerpo: barre igual, respira algo más.
    goa: { filtro: 1.08, resonancia: 1.28, union: 0.88, suciedad: 1.10, ataque: 0.65, cola: 0.90, envAmt: 1.20, envDecay: 0.75, cuerpo: 0.75, sosten: 0.65 },
    // ── ACID — el acid de Chicago de 1987 y el acid trance alemán ──
    // El 303: la resonancia ES el género. El preset ya lleva q 9.5; aquí se subraya el
    // squelch (barrido más profundo y más corto) sin pasarse de rosca.
    acid: { filtro: 0.95, resonancia: 1.22, union: 0.85, suciedad: 1.18, ataque: 0.70, cola: 0.80, envAmt: 1.20, envDecay: 0.80, cuerpo: 0.70, sosten: 0.60, onda: 'sawtooth' },
    // ── DRUM AND BASS — neurofunk, el dnb de estudio minucioso y el techstep ──
    // Reese ancho y agresivo, sub con peso, transitorios rápidos para que quepan a 174.
    drumandbass: { filtro: 1.05, resonancia: 1.08, union: 1.22, suciedad: 1.18, ataque: 0.70, cola: 0.85, graves: 1.20, cuerpo: 0.85, sosten: 0.75 },
    dnb: { filtro: 1.05, resonancia: 1.08, union: 1.22, suciedad: 1.18, ataque: 0.70, cola: 0.85, graves: 1.20, cuerpo: 0.85, sosten: 0.75 },
    // ── JUNGLE — ragga jungle ──
    // Más crudo y más grave que el dnb moderno: herencia de dub y sound-system.
    jungle: { filtro: 0.92, resonancia: 1.05, union: 1.10, suciedad: 1.25, ataque: 0.75, cola: 1.05, graves: 1.30, ruido: 1.20, cuerpo: 0.90, sosten: 0.80 },
    // ── DUBSTEP — el dubstep de Croydon de los 2000 ──
    // Todo el peso abajo y oscuridad arriba: el sub manda y el filtro tapa.
    dubstep: { filtro: 0.85, resonancia: 1.15, union: 1.10, suciedad: 1.22, ataque: 0.80, cola: 1.10, graves: 1.35, cuerpo: 1.05, sosten: 0.95, onda: 'square' },
    // ── BIG BEAT — el big beat británico de los 90, del rave al funk ──
    // La marca es la SUCIEDAD: samples viejos, saturación de cinta, nada limpio. Ruido alto y
    // filtro medio — el big beat no es brillante, es sucio.
    breakbeat: { filtro: 0.96, resonancia: 1.12, union: 1.05, suciedad: 1.42, ataque: 0.75, cola: 0.95, ruido: 1.40, cuerpo: 0.90, sosten: 0.80 },
    // ── EDM DE FESTIVAL — el progressive sueco de estadio ──
    // Grande, brillante y ancho: lo contrario del techno de Detroit.
    edm: { filtro: 1.18, resonancia: 0.92, union: 1.18, suciedad: 0.95, ataque: 1.05, cola: 1.15, cuerpo: 1.10, sosten: 1.05, onda: 'sawtooth' },
    // ── SYNTHWAVE — outrun, synthwave de cinta y darksynth ──
    // Analógico de los 80: unísono ancho y desafinado, ataque blando, colas MUY largas y
    // brillo suave (cinta, no digital). Poca resonancia: los Juno no chillan.
    synthwave: { filtro: 1.00, resonancia: 0.80, union: 1.35, suciedad: 0.90, ataque: 1.25, cola: 1.55, ruido: 1.15, cuerpo: 1.30, sosten: 1.20, onda: 'triangle' },
    // ── ÓRBITA — Goa/synthwave/EDM dentro de nave ──
    // Antes heredaba ingravidez/ambient en demasiadas rutas: bonito, pero sin diente. Esta
    // firma lo empuja al barrido ácido de goa, anchura de synthwave y cuerpo EDM, manteniendo
    // colas controladas para que los beeps/telemetría sigan separados del lead.
    orbita: { filtro: 1.12, resonancia: 1.18, union: 1.22, suciedad: 1.02, ataque: 0.72, cola: 1.05, graves: 1.25, ruido: 1.12, cuerpo: 0.82, sosten: 0.78, envAmt: 1.15, envDecay: 0.72, onda: 'sawtooth' },
    // ── ELECTRO — el electro alemán de los 70 y el de Detroit ──
    // Limpio, seco y robótico: poca suciedad, nada de anchura, todo corto.
    electro: { filtro: 1.05, resonancia: 1.05, union: 0.75, suciedad: 0.85, ataque: 0.70, cola: 0.78, cuerpo: 0.85, sosten: 0.75, onda: 'square' },
    // ── FUSIÓN — big beat, big beat psicodélico y breaks de cine ──
    // El filo del big beat: saturación de sample viejo (suciedad alta, como breakbeat) con
    // cuerpo y ataque rápido — pero menos ruido que breakbeat puro: la banda real de al
    // lado (metales, clavinet) pone la mugre orgánica que al synth no le hace falta.
    fusion: { filtro: 0.96, resonancia: 1.00, union: 1.20, suciedad: 1.10, ataque: 0.78, cola: 1.30, ruido: 1.05, cuerpo: 1.25, sosten: 1.10, onda: 'sawtooth' },   // 2026-09-02 'chirría': suciedad 1.40→1.10, resonancia 1.12→1.00, filtro 1.02→0.96 — el filo del big beat va en la base, no en el solista   // 08-27 'notas sueltas, más como synthwave': cola/sostén/cuerpo hacia synthwave (1.55/1.20/1.30) — las notas se FUNDEN en línea continua; el ataque rápido y la suciedad 1.40 conservan la caña
    // ── DARK — el techno oscuro berlinés y el de Birmingham ──
    // Cerrado y largo: la amenaza está en lo que no se oye.
    dark: { filtro: 0.78, resonancia: 1.08, union: 0.95, suciedad: 1.08, ataque: 0.90, cola: 1.15, cuerpo: 1.10, sosten: 1.00, onda: 'triangle' },   // suciedad 1.20→1.08, cola 1.30→1.15 (oído 2026-08-06)
    // palimpsesto: tinta sobre vitela — LIMPIO (suciedad 0.85: su única mugre legítima es
    // la de memoria, no la de circuito), ataque suave de pluma, cola larga de sala de
    // scriptorium, triángulo cálido. La erosión la pone el corpus, no el timbre.
    palimpsesto: { filtro: 0.88, resonancia: 0.90, union: 1.05, suciedad: 0.85, ataque: 1.25, cola: 1.35, cuerpo: 1.10, sosten: 1.00, onda: 'triangle' },   // suciedad 1.20→1.08, cola 1.30→1.15 (oído 2026-08-06 'dark muy saturado, ha perdido el norte' — la nota larga+sucia lo embarraba)
  };

  // Topes duros. No son gusto: fuera de aquí el sintetizador deja de sonar a instrumento
  // (filtros inaudibles, resonancia que se auto-oscila, ataques que hacen click).
  // ── LOS QUE FALTABAN ───────────────────────────────────────────────────────────────
  // Mismos ejes; valores desde el sonido de sus referentes. `onda` y `cuerpo`/`sosten`
  // se explican debajo (son los ejes nuevos de 2026-08-05).
  Object.assign(CARACTER, {
    // Urbano: el bell/pluck de trap y drill es CORTO y metálico, con mucho aire entre
    // notas; el rhodes de hiphop es cálido y romo (filtro cerrado, ataque blando).
    drill:     { filtro: 1.10, resonancia: 1.05, union: 0.80, ataque: 0.70, cola: 0.70, cuerpo: 0.70, sosten: 0.65, onda: 'square' },
    trap:      { filtro: 1.05, resonancia: 1.00, union: 0.85, ataque: 0.65, cola: 0.80, cuerpo: 0.75, sosten: 0.60, onda: 'triangle' },
    hiphop:    { filtro: 0.80, resonancia: 0.90, union: 1.05, ataque: 1.20, cola: 1.15, cuerpo: 1.15, sosten: 1.10 },
    reggaeton: { filtro: 1.00, resonancia: 1.05, union: 0.95, ataque: 0.80, cola: 0.85, cuerpo: 0.85, sosten: 0.85 },
    afrobeats: { filtro: 1.12, resonancia: 0.85, union: 1.10, ataque: 0.85, cola: 1.00, cuerpo: 0.95, sosten: 0.95, onda: 'triangle' },
    // Downtempo/atmósfera: filtro cerrado, ataques largos, colas generosas — lo contrario
    // del club. Sin esto, el rhodes de lofi sonaba idéntico al de house.
    lofi:      { filtro: 0.62, resonancia: 0.85, union: 1.15, ataque: 1.45, cola: 1.35, cuerpo: 1.25, sosten: 1.10, onda: 'triangle' },
    chillout:  { filtro: 0.75, resonancia: 0.80, union: 1.25, ataque: 1.55, cola: 1.45, cuerpo: 1.30, sosten: 1.15, onda: 'triangle' },
    ambient:   { filtro: 0.68, resonancia: 0.75, union: 1.40, ataque: 2.00, cola: 1.80, cuerpo: 1.45, sosten: 1.25, onda: 'sine' },
    asiandub:  { filtro: 0.72, resonancia: 1.10, union: 1.20, ataque: 1.30, cola: 1.50, cuerpo: 1.30, sosten: 1.15 },
    raggamuffin: { filtro: 0.95, resonancia: 1.00, union: 1.00, ataque: 0.85, cola: 0.95, cuerpo: 0.90, sosten: 0.95 },
  });

  // ── EJES NUEVOS (2026-08-05) ───────────────────────────────────────────────────────
  // `cuerpo` (decay) y `sosten` (sustain): la FORMA de la nota. Un stab de techno decae
  // rápido y sostiene poco; un pad de ambient hace lo contrario. Eran los dos parámetros
  // más audibles que esta capa no tocaba, y no cuestan un solo nodo.
  //
  // `onda` (wave2): la segunda forma de onda, que es la que pone el COLOR. Aquí estaba el
  // techo real de la capa: los presets más usados traen `noise: 0` y `subGain: 0`, así que
  // los ejes `ruido` y `graves` multiplicaban CERO — inertes justo donde más falta hacían
  // (supersaw, bell, pluck). Cambiar wave2 sí se oye y sigue siendo gratis: el motor solo
  // lee la cadena (`osc2.type = cfg.wave2`), no añade osciladores. wave1 NO se toca: es la
  // identidad del preset; esto es un color encima, no otro instrumento.
  const ONDAS_VALIDAS = new Set(['sine', 'triangle', 'sawtooth', 'square']);

  const TOPES = {
    filter: [120, 12000],
    q: [0.4, 14],          // mismo techo que aplica trigger-one-shot al construir la voz
    detune: [0, 40],
    drive: [0, 0.6],
    attack: [0.001, 1.5],
    release: [0.02, 3],
    subGain: [0, 0.8],
    noise: [0, 0.35],
    envAmt: [0.2, 8],
    envDecay: [0.03, 2.5],
  };
  const acotar = (valor, [minimo, maximo]) => Math.max(minimo, Math.min(maximo, valor));

  // UMBRAL DEL LADDER: trigger-one-shot añade una 2ª etapa de filtro (24 dB) cuando q >= 6.
  // Si el carácter empujara un preset de q 5 hasta 6, aparecería un nodo MÁS por voz sin que
  // nadie lo hubiera pedido — un cambio de topología (y de coste de CPU) invisible. Esta capa
  // moldea el timbre, no la estructura del grafo: si el preset venía por debajo del umbral,
  // se queda por debajo. Para dar ladder a un preset, se declara en get-config.js y se ve.
  const UMBRAL_LADDER = 6;

  // Deriva por canción: dos temas del mismo género no deben traer el patch idéntico. Es
  // pequeña a propósito (±6 % por defecto) — lo justo para que el oído note que "este tema
  // suena algo más cerrado", no para que el género deje de reconocerse.
  function derivaDeCancion(semillaCancion, nombrePreset, indiceParametro) {
    let mezcla = (Math.round(Number(semillaCancion) || 0) * 2654435761 + indiceParametro * 40503) >>> 0;
    for (let i = 0; i < nombrePreset.length; i += 1) mezcla = (mezcla * 31 + nombrePreset.charCodeAt(i)) >>> 0;
    mezcla ^= mezcla >>> 13;
    return ((mezcla >>> 0) % 1000) / 1000 * 2 - 1;   // −1..1 determinista
  }

  // LA FIRMA DE SONIDO: cada canción elige una postura en cada EJE (ver applyGenreSynthCharacter). "neutra" existe en
  // todos: una canción que va con el sonido del género hace que la siguiente se note.
  // Club: gemela de GENEROS_DE_CLUB (baraja-de-sorpresas.js) SIN gabber ni hardcore, a propósito: su timbre ES la
  // saturación del género y no se mueve por canción.
  // +órbita (12-18, «¿el género órbita?… dale»): llega aquí ya como 'orbita' (applyGenreSynthCharacter pregunta por el modo).
  const GENEROS_DE_CLUB_CON_FIRMA = /^(trance|psytrance|goa|acid|drumandbass|dnb|jungle|edm|house|deephouse|techhouse|dubstep|breakbeat|synthwave|orbita)$/;
  // LOS OSCUROS TAMBIÉN (2026-12-18, el usuario sobre los electrónicos: «son sonidos guapos, pero siempre son los mismos;
  // podían tener muchas más variaciones y más formas»; el juez los mide los más monótonos: dark 97 % sustractivo,
  // hardtechno 89, techno 82). Con su juego PROPIO de posturas: ninguna abre el brillo (en techno el filtro abierto y lo
  // brillante se vetaron de oído: «organillo» 08-01, «demasiado brillante» 08-25).
  const GENEROS_OSCUROS_CON_FIRMA = /^(techno|minimal|industrial|dark|hardtechno)$/;
  // GABBER Y HARDCORE, A MEDIAS (12-18, se levanta en parte la exclusión del 09-24): su timbre ES la saturación, así que
  // ni filtro, ni suciedad, ni graves; solo la forma de la nota (envolvente) y lo que hace el filtro dentro de ella
  // (movimiento, con el juego de los oscuros: el barrido no crece).
  const GENEROS_SOLO_FORMA_DE_NOTA = /^(gabber|hardcore)$/;
  const GENEROS_CON_FIRMA = { test: (genero) => GENEROS_DE_CLUB_CON_FIRMA.test(genero) || GENEROS_OSCUROS_CON_FIRMA.test(genero) || GENEROS_SOLO_FORMA_DE_NOTA.test(genero) };
  const SOLO_NEUTRA = { neutra: {} };
  const POSTURAS_DE_BRILLO = {
    cerrada: { filtro: 0.82, cola: 1.15 },
    neutra: {},
    abierta: { filtro: 1.10, ataque: 0.85 },
  };
  const POSTURAS_DE_FORMA = {
    ancha: { union: 1.25, cola: 1.12 },
    estrecha: { union: 0.80, cuerpo: 0.85 },
    resonante: { resonancia: 1.18, envAmt: 1.2, envDecay: 0.85 },
    redonda: { resonancia: 0.85, suciedad: 0.88, sosten: 1.1 },
    neutra: {},
  };
  // Los oscuros: más cerrado o más hondo, nunca más abierto (el filtro solo baja).
  const POSTURAS_DE_BRILLO_OSCURAS = {
    sorda: { filtro: 0.80, cola: 1.12 },
    neutra: {},
    honda: { filtro: 0.90, graves: 1.2, cuerpo: 1.1 },
  };
  const POSTURAS_DE_FORMA_OSCURAS = {
    estrecha: { union: 0.75, cuerpo: 0.85 },
    resonante: { resonancia: 1.15, envDecay: 0.8 },   // el umbral del ladder manda igual
    sucia: { suciedad: 1.15 },                         // solo escala el drive que el preset ya tiene
    redonda: { resonancia: 0.82, suciedad: 0.85, sosten: 1.1 },
    neutra: {},
  };
  // ENVOLVENTE: punteada ↔ ligada, la forma de la nota. Ejes que la firma no tocaba: la misma frase en staccato seco o
  // en legato que se funde. No se aplica al bajo (pista bass/sub): su cuerpo es el grave del tema, y una postura
  // «punteada» lo vaciaría (ver aplicarFirma).
  const POSTURAS_DE_ENVOLVENTE = {
    punteada: { ataque: 0.55, cola: 0.5, cuerpo: 0.6, sosten: 0.6 },
    ligada: { ataque: 1.8, cola: 1.6, cuerpo: 1.3, sosten: 1.25 },
    neutra: {},
  };
  // MOVIMIENTO: lo que hace el filtro DENTRO de la nota. «abre» barre lento hacia arriba, «chasquea» abre y cierra en un
  // golpe, «quieta» apenas se mueve. En los oscuros la cantidad de barrido no sube (subirla es abrir brillo en el
  // ataque): «respira» alarga el barrido con menos recorrido.
  const POSTURAS_DE_MOVIMIENTO = {
    abre: { envAmt: 1.35, envDecay: 1.6 },
    chasquea: { envAmt: 1.25, envDecay: 0.5 },
    quieta: { envAmt: 0.6, envDecay: 1.2 },
    neutra: {},
  };
  const POSTURAS_DE_MOVIMIENTO_OSCURAS = {
    respira: { envAmt: 0.85, envDecay: 1.6 },
    chasquea: { envAmt: 1.0, envDecay: 0.5 },
    quieta: { envAmt: 0.6, envDecay: 1.2 },
    neutra: {},
  };
  const multiplicarEjes = (destino, empuje) => {
    for (const [eje, factor] of Object.entries(empuje)) destino[eje] = (destino[eje] || 1) * factor;
    return destino;
  };
  // Para el banco de timbre (scripts/timbre): poner `__firmaDeSonidoForzada` (en window) a 'sorda·sucia·punteada·quieta' fija las
  // posturas nombradas (cada nombre va a su eje; «neutra» se pide con su eje: 'envolvente=neutra'). Los ejes sin nombrar
  // siguen la tirada de la canción. Diagnóstico de medida, no un mando de escucha.
  function posturaForzada(eje, posturas) {
    const forzada = window.__firmaDeSonidoForzada;
    if (typeof forzada !== 'string' || !forzada) return null;
    for (const palabra of forzada.split(/[·,\s]+/)) {
      const [ejeNombrado, postura] = palabra.includes('=') ? palabra.split('=') : [null, palabra];
      if (ejeNombrado ? ejeNombrado === eje && Object.prototype.hasOwnProperty.call(posturas, postura)
        : postura !== 'neutra' && Object.prototype.hasOwnProperty.call(posturas, postura)) return postura;
    }
    return null;
  }
  function firmaDeSonido(genero, semillaCancion) {
    if (!GENEROS_CON_FIRMA.test(genero)) return null;
    const soloFormaDeNota = GENEROS_SOLO_FORMA_DE_NOTA.test(genero);
    const oscuro = soloFormaDeNota || GENEROS_OSCUROS_CON_FIRMA.test(genero);
    const cancion = Math.abs(Math.round(Number(semillaCancion) || 0));
    // Tiradas independientes por (género, canción); el género entra para que acid y dnb de la misma canción de la radio
    // no compartan postura.
    let mezcla = (cancion + 1) * 2654435761 >>> 0;
    for (let i = 0; i < genero.length; i += 1) mezcla = (Math.imul(mezcla ^ genero.charCodeAt(i), 16777619)) >>> 0;
    mezcla ^= mezcla >>> 16; mezcla = Math.imul(mezcla, 0x45d9f3b) >>> 0; mezcla = (mezcla ^ (mezcla >>> 16)) >>> 0;   // avalancha: canciones vecinas, posturas distintas
    // Segunda tirada para los ejes nuevos (12-18): los dos de siempre conservan su elección canción a canción.
    let otra = Math.imul(mezcla ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
    otra ^= otra >>> 13; otra = Math.imul(otra, 0xc2b2ae35) >>> 0; otra = (otra ^ (otra >>> 15)) >>> 0;
    const ejes = soloFormaDeNota
      ? { brillo: SOLO_NEUTRA, forma: SOLO_NEUTRA, envolvente: POSTURAS_DE_ENVOLVENTE, movimiento: POSTURAS_DE_MOVIMIENTO_OSCURAS }
      : oscuro ? { brillo: POSTURAS_DE_BRILLO_OSCURAS, forma: POSTURAS_DE_FORMA_OSCURAS, envolvente: POSTURAS_DE_ENVOLVENTE, movimiento: POSTURAS_DE_MOVIMIENTO_OSCURAS }
      : { brillo: POSTURAS_DE_BRILLO, forma: POSTURAS_DE_FORMA, envolvente: POSTURAS_DE_ENVOLVENTE, movimiento: POSTURAS_DE_MOVIMIENTO };
    const tiradas = { brillo: mezcla, forma: Math.floor(mezcla / 7), envolvente: otra, movimiento: Math.floor(otra / 5) };
    const eleccion = {};
    for (const [eje, posturas] of Object.entries(ejes)) {
      const nombres = Object.keys(posturas);
      eleccion[eje] = posturaForzada(eje, posturas) || nombres[tiradas[eje] % nombres.length];
    }
    // Un eje que tocan dos posturas (la cola en "cerrada" y en "ancha") se multiplica. La envolvente va aparte: no se
    // aplica al bajo.
    const empuje = multiplicarEjes(multiplicarEjes(multiplicarEjes({}, ejes.brillo[eleccion.brillo]), ejes.forma[eleccion.forma]), ejes.movimiento[eleccion.movimiento]);
    // EL VETO DEL BRILLO MANDA SOBRE LA SUMA (08-25: abrir más de ×1,10 se oyó «demasiado brillante»). Dos posturas
    // que abren a la vez (abierta + abre + resonante) no pasan de ahí: el filtro, ×1,10; el barrido, ×1,35. DireccionSeria
    // mueve su techo con este mismo empuje, así que el tope vale también para él.
    if (empuje.filtro) empuje.filtro = Math.min(empuje.filtro, 1.10);
    if (empuje.envAmt) empuje.envAmt = Math.min(empuje.envAmt, 1.35);
    const empujeDeEnvolvente = Object.assign({}, ejes.envolvente[eleccion.envolvente]);
    const nombre = [eleccion.brillo, eleccion.forma, eleccion.envolvente, eleccion.movimiento].join('·');
    return { ...eleccion, nombre, empuje, empujeDeEnvolvente, oscuro };
  }

  const PISTAS_DE_BAJO = /^(bass|sub|sub_bass|bassline)$/i;

  function factorDeriva(intensidad, semillaCancion, nombrePreset, indiceParametro) {
    if (!(intensidad > 0)) return 1;
    return 1 + derivaDeCancion(semillaCancion, nombrePreset, indiceParametro) * intensidad;
  }

  /**
   * Devuelve una COPIA de cfg con el carácter del género aplicado.
   * Si el género no es electrónico, no hay tabla, o la capa está apagada → devuelve cfg tal cual.
   */
  function applyGenreSynthCharacter(cfg, opciones) {
    if (!cfg || window.GENRE_SYNTH_CHARACTER === false) return cfg;
    const ajustes = opciones || {};
    let genero = String(ajustes.genre || '').toLowerCase();
    // GÉNEROS VIRTUALES (2026-08-25): órbita y sueño NO son géneros reales — el setter
    // canónico los reescribe a `ingravidez` + bandera de modo, así que
    // `state.autoComposerGenre` JAMÁS vale 'orbita'. Esta capa recibía ese valor tal cual
    // desde trigger-one-shot y, como 'ingravidez' no está en la regex, la entrada `orbita`
    // de la tabla de abajo —curada a propósito para "empujarlo al barrido ácido de goa,
    // anchura de synthwave y cuerpo EDM"— NO SE APLICÓ NUNCA desde que se escribió.
    // El patrón correcto lo usan ya bus-playback-multiplier e industrial-rumble-bed:
    // preguntar por el modo. Aquí se hace lo mismo, en la capa y no en el llamador, para
    // que cualquier ruta que llegue se beneficie.
    if (genero === 'ingravidez') {
      try {
        if (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) {
          genero = 'orbita';
        }
      } catch (_e) { window.RedDeFallos?.avisar(_e, "el modo nunca debe impedir que suene la nota"); }
    }
    if (!GENEROS_CON_CARACTER.test(genero)) return cfg;
    let caracter = CARACTER[genero];
    if (!caracter) return cfg;
    // ── CARÁCTER POR CARA DE RECETA (2026-08-24, oído: "el supersaw/darkpad/pad emiten
    // siempre el mismo sonido, una ola que no cambia") ─────────────────────────────────
    // La deriva continua del ±6 % ya se midió inaudible; lo que se oye son movimientos
    // DISCRETOS y grandes. La cara de la receta empuja los EJES del género (no los
    // parámetros directamente): todo pasa por los mismos topes y salvaguardas de abajo
    // (umbral del ladder, nunca crear drive/sub/noise, solo electrónicos). El resultado:
    // la cara íntima cierra el filtro y alarga la cola, la de peak abre y aprieta, la
    // ácida resuena y barre — el MISMO preset suena a otra canción.
    let recetaViva = null;
      try {
        recetaViva = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      } catch (_e) { recetaViva = null; }
      if (recetaViva) {
        const etiquetaCara = (String(recetaViva.name || '') + ' ' + String(recetaViva.subgenre || '')).toLowerCase();
        const empuje = {};
        // Íntima/profunda: filtro cerrado, cola larga, menos filo — la ola se vuelve niebla.
        if (/deep|dub|hipnot|minimal|micro|liquid|noir|ballad|balada-que-crece|dream|night|lounge|abismo|nocturno|intim|halftime|click|ambient|dark|oscur/.test(etiquetaCara)) {   // +dark/oscur (09-09: la cara 'dark' de house no casaba con ningún cubo) // −vocal (¡estaba en el cubo OPUESTO a su escritura épica: el himno salía en niebla!) +halftime/click/ambient (paridad con sus gemelas, caza 08-28)
          empuje.filtro = 0.72; empuje.resonancia = 0.88; empuje.cola = 1.3; empuje.union = 0.88; empuje.sosten = 1.1;
        }
        // Peak/empujada: abierta, apretada y con ataque — el muro se vuelve puñetazo.
        if (/peak|martillo|rave|schranz|neuro|fullon|uptempo|push|warehouse|bounce|arcade|jump|electro|big-?room|festival|roller|rodante|driving|jackin|jack/.test(etiquetaCara)) {   // +jackin (09-09) // +roller/rodante/driving (paridad con escritura e interpretación, caza 08-28)
          // FILTRO 1.28 → 1.12 (2026-08-25, oído: "ahora suena demasiado brillante").
          // Abrir el filtro un 28 % en TODAS las voces synth de las caras empujadas
          // subía el centroide de la mezcla entera; el gesto de "cara de peak" se sostiene
          // con el ataque, la cola corta y la suciedad, que es donde de verdad se oye.
          empuje.filtro = (empuje.filtro || 1) * 1.12; empuje.ataque = 0.75; empuje.cola = (empuje.cola || 1) * 0.82;
          empuje.suciedad = 1.10; empuje.cuerpo = 0.85;
        }
        // Melódica/épica: ancha y cantante — unísono y cola, el supersaw de himno.
        if (/anthem|uplift|epic|melod|dream|festival|retro|future|soulful|twilight|outrun|vocal|progressiv|progresiv/.test(etiquetaCara)) {   // +progressive (09-09) // +vocal: el himno cantable timbra como himno (caza 08-28)
          empuje.union = (empuje.union || 1) * 1.3; empuje.cola = (empuje.cola || 1) * 1.25; empuje.sosten = (empuje.sosten || 1) * 1.1;
        }
        // Ácida: la resonancia y el barrido — el squelch (el ladder-guard de abajo manda).
        if (/acid|303|squelch|forest|oldschool/.test(etiquetaCara)) {
          empuje.resonancia = (empuje.resonancia || 1) * 1.35; empuje.envAmt = 1.3; empuje.envDecay = 0.8;
        }
        if (Object.keys(empuje).length) {
          const combinado = Object.assign({}, caracter);
          for (const eje of Object.keys(empuje)) {
            combinado[eje] = (Number(combinado[eje]) || 1) * empuje[eje];
          }
          caracter = combinado;
        }
      }

    // ── FIRMA DE SONIDO DE LA CANCIÓN (2026-09-24, "piezas únicas, no de todo a 100") ─────────
    // La cara empuja por CARA; dentro de ella, dos canciones sonaban igual (la deriva del ±6 % ya se
    // midió inaudible). Un productor decide el sonido de CADA tema: aquí la canción elige una postura
    // de brillo y una de forma —15 combinaciones— y se la aplica a todas sus voces de síntesis, como
    // una decisión de producción coherente. Mismo patrón que el empuje por cara (discreto y grande,
    // que es lo que se oye) y los mismos topes y salvaguardas de abajo; DireccionSeria sigue después
    // poniendo techo al brillo. Abrir se queda en ×1,10: el ×1,28 de 08-25 se oyó "demasiado brillante".
    // Club y, desde el 12-18, los oscuros con su juego propio, y gabber y hardcore solo en la forma de la nota.
    // 12-18: cuatro ejes (brillo, forma, envolvente y movimiento): 180 combinaciones en club, 180 en los oscuros, 12 en
    // gabber y hardcore (solo envolvente y movimiento).
    const firma = firmaDeSonido(genero, ajustes.songSeed);
    if (firma) {
      const combinado = Object.assign({}, caracter);
      for (const [eje, factor] of Object.entries(firma.empuje)) combinado[eje] = (Number(combinado[eje]) || 1) * factor;
      // La envolvente de la canción, salvo en el bajo: «punteada» le quitaría el cuerpo, que es el grave del tema.
      if (!PISTAS_DE_BAJO.test(String(ajustes.track || ''))) {
        for (const [eje, factor] of Object.entries(firma.empujeDeEnvolvente)) combinado[eje] = (Number(combinado[eje]) || 1) * factor;
      }
      caracter = combinado;
    }

    const nombrePreset = String(ajustes.preset || '');
    // EL ELECTRO-ARP DE GABBER Y HARDCORE, NÍTIDO (2026-09-11, usuario: "gabber me encanta la intención pero me
    // falta nitidez en electro arp"). El preset es un arp de FONDO pensado para hardtechno —filtro 520-1150 Hz,
    // resonancia hasta 9,5, sub 0,32 y cola de hasta 0,62 s— y gabber le suma su suciedad 1,45. Medido: el
    // synth_stab de gabber doom con agudos a −43 dB y centroide 295 Hz. Aquí se abre el filtro, se le quita
    // sub y cola y se modera la suciedad, solo en estos dos géneros.
    if (nombrePreset === 'electro-arp' && (genero === 'gabber' || genero === 'hardcore')) {
      caracter = Object.assign({}, caracter, {
        filtro: (Number(caracter.filtro) || 1) * 1.8,
        cola: (Number(caracter.cola) || 1) * 0.6,
        suciedad: (Number(caracter.suciedad) || 1) * 0.7,
        graves: (Number(caracter.graves) || 1) * 0.4,
      });
    }
    const intensidadDeriva = (window.GENRE_SYNTH_SONG_DRIFT === false) ? 0
      : (Number.isFinite(Number(window.GENRE_SYNTH_SONG_DRIFT)) ? Math.max(0, Math.min(0.25, Number(window.GENRE_SYNTH_SONG_DRIFT))) : 0.06);
    const semillaCancion = Number(ajustes.songSeed) || 0;

    const salida = Object.assign({}, cfg);

    // FILTRO — el parámetro que más define "de qué género es este sonido".
    if (Number.isFinite(Number(salida.filter)) && caracter.filtro) {
      const conDeriva = caracter.filtro * factorDeriva(intensidadDeriva, semillaCancion, nombrePreset, 1);
      salida.filter = acotar(Number(salida.filter) * conDeriva, TOPES.filter);
    }
    // RESONANCIA — sin cruzar el umbral del ladder (ver nota arriba).
    if (Number.isFinite(Number(salida.q)) && caracter.resonancia) {
      const qOriginal = Number(salida.q);
      let qNueva = acotar(qOriginal * caracter.resonancia, TOPES.q);
      if (qOriginal < UMBRAL_LADDER) qNueva = Math.min(qNueva, UMBRAL_LADDER - 0.1);
      salida.q = qNueva;
    }
    // UNÍSONO / ANCHURA — la diferencia entre una sábana de trance y un blip de psytrance.
    if (Number.isFinite(Number(salida.detune)) && caracter.union) {
      const conDeriva = caracter.union * factorDeriva(intensidadDeriva, semillaCancion, nombrePreset, 2);
      salida.detune = acotar(Number(salida.detune) * conDeriva, TOPES.detune);
    }
    // SUCIEDAD — solo se ESCALA la que el preset ya tenía; nunca se crea (ver cabecera).
    if (Number.isFinite(Number(salida.drive)) && Number(salida.drive) > 0 && caracter.suciedad) {
      salida.drive = acotar(Number(salida.drive) * caracter.suciedad, TOPES.drive);
    }
    // ATAQUE y COLA — "entra" vs "golpea", "se queda" vs "se corta".
    if (Number.isFinite(Number(salida.attack)) && caracter.ataque) {
      salida.attack = acotar(Number(salida.attack) * caracter.ataque, TOPES.attack);
    }
    if (Number.isFinite(Number(salida.release)) && caracter.cola) {
      salida.release = acotar(Number(salida.release) * caracter.cola, TOPES.release);
    }
    // PESO DE GRAVES y RUIDO/AIRE — solo si el preset los declara.
    if (Number.isFinite(Number(salida.subGain)) && Number(salida.subGain) > 0 && caracter.graves) {
      salida.subGain = acotar(Number(salida.subGain) * caracter.graves, TOPES.subGain);
    }
    if (Number.isFinite(Number(salida.noise)) && Number(salida.noise) > 0 && caracter.ruido) {
      salida.noise = acotar(Number(salida.noise) * caracter.ruido, TOPES.noise);
    }
    // CUERPO y SOSTÉN — la forma de la nota (stab que decae vs pad que se queda).
    if (Number.isFinite(Number(salida.decay)) && caracter.cuerpo) {
      salida.decay = Math.max(0.02, Math.min(3, Number(salida.decay) * caracter.cuerpo));
    }
    if (Number.isFinite(Number(salida.sustain)) && caracter.sosten) {
      salida.sustain = Math.max(0, Math.min(1, Number(salida.sustain) * caracter.sosten));
    }
    // COLOR — la 2ª onda. Solo se cambia si el género declara una válida Y el preset ya
    // tenía una: esto tiñe, no reconstruye. wave1 queda intacta (es la identidad del preset).
    // …salvo que el preset declare `ondaPropia` (2026-10-15): su segunda onda ES su identidad. Cazado en el bajo
    // outrun de synthwave, cuyo género tiñe a triángulo: dos sierras a 87 Hz perdían ~4 dB de medios y el bajo de
    // sinte acababa «ambiental» —el mismo veredicto que tuvo el sub el 08-11—.
    if (caracter.onda && ONDAS_VALIDAS.has(caracter.onda) && typeof salida.wave2 === 'string' && salida.ondaPropia !== true) {
      salida.wave2 = caracter.onda;
    }
    // ENVOLVENTE DE FILTRO — cuánto barre y cuánto tarda: el squelch del 303 vs el swell del pad.
    // EL ÁCIDO DE GOA RESPIRA (2026-10-25, el usuario: «lo que me raya es el lead acid… alargando más sus notas o jugando con
    // la modulación lo podíamos volver mucho más goa»). La 303 del goa clásico (el psy británico e israelí de los 90) no suena
    // con el filtro quieto: una mano lo abre y lo cierra a lo largo de la frase, y la resonancia sube con él. Aquí, en goa
    // y en la voz acid, el corte sigue un triángulo de 8 compases (×0,55 cerrado → ×1,55 abierto a mitad) y la resonancia
    // ×1 → ×1,25; la envolvente por nota tarda un 30 % más en cerrarse (cada nota larga «habla» más). Los topes de
    // DireccionSeria siguen después. Las notas largas y ligadas: acid-sequence.js y ElectronicaQuePulsa.ligarElAcidoDeGoa.
    if (genero === 'goa' && String(ajustes.preset || '') === 'acid') {
      const pasoVivo = Math.max(0, Number(window.state?.playbackStepCounter) || 0);
      const fase = ((pasoVivo / 16) % 8) / 8;
      const apertura = 1 - Math.abs(2 * fase - 1);
      if (Number.isFinite(Number(salida.filter))) salida.filter = acotar(Number(salida.filter) * (0.55 + apertura), TOPES.filter);
      if (Number.isFinite(Number(salida.q))) salida.q = acotar(Number(salida.q) * (1 + 0.25 * apertura), TOPES.q);
      if (salida.filterEnv && Number.isFinite(Number(salida.filterEnv.decay))) {
        salida.filterEnv = Object.assign({}, salida.filterEnv, { decay: acotar(Number(salida.filterEnv.decay) * 1.3, TOPES.envDecay) });
      }
    }
    if (salida.filterEnv && (caracter.envAmt || caracter.envDecay)) {
      const envolvente = Object.assign({}, salida.filterEnv);
      if (caracter.envAmt && Number.isFinite(Number(envolvente.amt))) {
        envolvente.amt = acotar(Number(envolvente.amt) * caracter.envAmt, TOPES.envAmt);
      }
      if (caracter.envDecay && Number.isFinite(Number(envolvente.decay))) {
        const conDeriva = caracter.envDecay * factorDeriva(intensidadDeriva, semillaCancion, nombrePreset, 3);
        envolvente.decay = acotar(Number(envolvente.decay) * conDeriva, TOPES.envDecay);
      }
      salida.filterEnv = envolvente;
    }
    return salida;
  }

  window.applyGenreSynthCharacter = applyGenreSynthCharacter;
  // La firma también la lee DireccionSeria para mover SU techo (si no, lo recortaría después).
  applyGenreSynthCharacter.firmaDeSonido = firmaDeSonido;
  window.GENRE_SYNTH_CHARACTER_TABLE = CARACTER;
  window.__caracterSynthDiag = function (genero, preset) {
    const base = typeof window.getInstrumentConfig === 'function' ? window.getInstrumentConfig(preset) : null;
    if (!base) return { error: 'preset desconocido: ' + preset };
    const semilla = Number(window.state && window.state.autoComposerSongCounter) || 0;
    const conCaracter = applyGenreSynthCharacter(base, { genre: genero, preset, songSeed: semilla });
    const cambios = {};
    for (const clave of ['filter', 'q', 'detune', 'drive', 'attack', 'release', 'subGain', 'noise']) {
      if (base[clave] !== conCaracter[clave]) {
        cambios[clave] = { antes: base[clave], ahora: Number(conCaracter[clave]).toFixed(3) };
      }
    }
    if (base.filterEnv && conCaracter.filterEnv) {
      if (base.filterEnv.amt !== conCaracter.filterEnv.amt || base.filterEnv.decay !== conCaracter.filterEnv.decay) {
        cambios.filterEnv = { antes: base.filterEnv, ahora: conCaracter.filterEnv };
      }
    }
    return { genero, preset, semillaCancion: semilla, firma: firmaDeSonido(genero, semilla), cambios };
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GenreSynthCharacter] cargado');
})();
