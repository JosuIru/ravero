/**
 * LA BARAJA DE BUILDS DE LOS DUROS — cada canción saca un tipo de subida, y la subida se mueve por dentro (2026-11-14).
 * ============================================================================
 * El usuario: «en los builds de hard techno, industrial y otros salvajes suena todo el rato lo mismo; deberían ser
 * aleatorios y además dinámicos». Medido con el arnés (lector `que-suena-en-el-build`, 2 canciones × 4 géneros): el build
 * de los duros dura 24-56 compases y suenan LAS MISMAS capas de principio a fin (industrial: bajo, stab, bajo de medios y
 * cama en 56 de 56 compases; gabber: bajo y stab en 56 de 56). La receta de la subida era fija por género
 * (edm-transitions.js) y la rampa de percusión (rampa-de-build.js) sube igual en todas las canciones.
 *
 * Dos cosas, para hardtechno, industrial, gabber, hardcore y dark:
 *   · LAS CAPAS ENTRAN Y SALEN POR FRASES (todas las canciones, builds de 16 compases o más): en cada frase de 8 antes de
 *     la última descansa UNA capa melódica de las que hay (rotando, empezando por una distinta en cada canción); en la
 *     última frase suena todo. El bajo no descansa nunca: es el suelo de la subida.
 *   · LA CARTA DE LA SUBIDA (una por canción): lo que pasa en el tramo final (los últimos 16 compases, o el build entero
 *     si es más corto). Sin repetir hasta que salen todas, y nunca la misma dos canciones seguidas (determinista por nº
 *     de canción: ?n= suena igual).
 *       de-siempre            la rampa de siempre, sin nada encima.
 *       redoble               la caja se densifica: negras, corcheas y semicorcheas, cada vez más fuerte.
 *       bombo-que-se-aprieta  medio tiempo (bombo en el 1 y el 3) hasta la última frase; vuelve el cuatro al suelo y los
 *                             dos últimos compases el bombo a corcheas, y semicorcheas en la última media.
 *       vaciado               en la última frase las capas se van una a una y el charles, la caja y la palmada callan en los
 *                             cuatro últimos compases: quedan bombo y bajo, y el drop entra con todo.
 *       ruido                 un barrido de ruido largo (paso banda de 250 Hz a 6 kHz) que crece hasta el drop.
 *       filtro                las capas melódicas se cierran a ~350 Hz y se abren hasta el drop (el filtro de fase de
 *                             run-bar cede: un dueño por compás).
 *
 * EL PICO tiene su propia carta (TIPOS_DE_PICO, más abajo): turnos, escalera, corte de frase, galope, medio pico, dúo,
 * relevo, desmontaje, apagón y pregunta-respuesta. Desde el 11-17 la carta de pico vale también para el resto del club
 * (GENEROS_DE_CLUB_CON_PICO); la de la subida sigue siendo solo de los duros.
 *
 * Quién pregunta aquí: escenas-ab.js (las notas de los clips: aplicarAlClip), track-step-trigger.js (el disparo:
 * capaSuena), schedule-note.js (cada golpe de batería: golpe), run-bar.js (el ruido y el filtro de nodo del compás:
 * aplicarCompas; el filtro de las capas: corteDelBuild), apply-genre-drum-fill.js (el relleno cede: cierraElBuild).
 * Knob: DUROS_BUILD_FORZAR = 'ruido'… (para medir o oír una carta). Diagnóstico: BarajaDeBuilds.estado.
 */
(function () {
  'use strict';

  const GENEROS = /^(hardtechno|industrial|gabber|hardcore|dark)$/;
  // EL PICO DEL RESTO DEL CLUB (2026-11-17, el usuario: «necesitamos más peaks, más originales, que rompan, que sorprendan…
  // general de todos los géneros de club… que no suene a lo mismo»). Medido con el arnés (2 canciones × house, techno,
  // trance y psytrance): en 7 de 8 picos las MISMAS seis capas melódicas de la primera frase a la última, 32-56 compases
  // de todo a la vez. Las notas cambian, la forma del pico no: todas las canciones llegan arriba igual. Estos géneros
  // sacan también su carta de pico (sin el galope, que es de los duros).
  const GENEROS_DE_CLUB_CON_PICO = /^(techno|minimal|house|deephouse|techhouse|acid|psytrance|goa|trance|edm|drumandbass|jungle|dubstep|breakbeat)$/;
  // EL GANCHO URBANO TAMBIÉN SACA CARTA DE PICO (2026-12-16, «correcta, pero no disruptiva»). Medido en las canciones
  // enteras de anoche: hip hop, trap, drill y reggaetón son la única familia sin premisa de canción ni carta de pico, y
  // su idea del cuerpo es el golpe —dos compases sin bombo— o ninguna en 3 de cada 4 canciones; en sus picos, las cinco
  // capas suenan en TODOS los compases. Sacan carta del mazo corto de más abajo (TIPOS_DE_PICO_URBANO): solo las formas
  // que son de su idioma —el corte al final de la frase, el apagón, quitar y devolver capas— y sin turnos, relevo ni
  // medio pico, que callan la melodía frases enteras o parten un compás que ya va a medio tiempo: aquí la melodía ES el gancho. Su voz (`melody`) cuenta como capa solo en ellos.
  const GENEROS_URBANOS_CON_PICO = /^(hiphop|trap|drill|reggaeton)$/;
  const esUrbano = (genero) => GENEROS_URBANOS_CON_PICO.test(String(genero || '').toLowerCase());
  const TIPOS_DE_BUILD = ['de-siempre', 'redoble', 'bombo-que-se-aprieta', 'vaciado', 'ruido', 'filtro'];
  const TIPOS_DE_BUILD_DEL_CLUB = TIPOS_DE_BUILD.filter((tipo) => tipo !== 'ruido');
  // Las capas que pueden descansar, en el orden en que se van en el vaciado (lo más agudo primero).
  const CAPAS_QUE_RESPIRAN = ['lead', 'arp', 'instrument', 'synth_stab', 'chords', 'pad', 'texture'];
  const CAPAS_QUE_RESPIRAN_EN_URBANO = ['melody'].concat(CAPAS_QUE_RESPIRAN);
  const capasQueRespiranEn = (genero) => (esUrbano(genero) ? CAPAS_QUE_RESPIRAN_EN_URBANO : CAPAS_QUE_RESPIRAN);
  const FRASE = 8;
  const pasosDelCompas = () => Number(window.STEPS) || 16;   // la rejilla viva; el 16 solo si aún no existe
  const TRAMO_DE_LA_CARTA = 16;
  const BUILD_MINIMO_POR_FRASES = 16;
  // Medido en un render de gabber (11-14): con paso banda estrecho y 0,45 el barrido subía los medios 0,5-1 dB — no se
  // oía bajo una mezcla a −8 dBFS. Ruido ancho tras un paso alto que sube, como el barrido de las subidas de los duros.
  const NIVEL_DEL_RUIDO = 0.8;
  const CORTE_CERRADO = 350;
  const CORTE_ABIERTO = 14000;

  const estado = { cancion: null, tipo: null, ruidoDelBuild: null };

  const generoActual = () => String(((window.state || {}).autoComposerGenre) || '').toLowerCase();
  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const activa = (genero) => GENEROS.test(String(genero || '').toLowerCase());
  // LA SUBIDA DEL CLUB TAMBIÉN SACA CARTA (2026-11-17, «que Ravero siempre suene original, fresco y sorprendente»). Medido
  // en las mismas 8 canciones: un solo dibujo de batería en el 85-95 % de la subida y, encima, la rampa de siempre
  // (charles que crece y se subdivide, redoble en el último compás) en TODAS las canciones: la subida era una fórmula.
  // Los géneros de cuatro al suelo sacan la carta de subida de los duros menos el ruido (ya llevan su riser), y sus
  // capas descansan por frases igual que en los duros.
  const GENEROS_DE_CUATRO_AL_SUELO = /^(techno|minimal|house|deephouse|techhouse|acid|psytrance|goa|trance|edm)$/;
  const activaEnLaSubida = (genero) => activa(genero) || GENEROS_DE_CUATRO_AL_SUELO.test(String(genero || '').toLowerCase());
  const activaEnElPico = (genero) => activa(genero) || GENEROS_DE_CLUB_CON_PICO.test(String(genero || '').toLowerCase()) || esUrbano(genero);
  const faseEn = (compas) => (typeof window.getAutoComposerPhaseAtBar === 'function'
    ? String(window.getAutoComposerPhaseAtBar(compas)?.key || '').toLowerCase() : '');

  function hashEntero(a, b) {
    return (((Math.abs(a) + 1) * 2654435761) ^ ((Math.abs(b) + 17) * 2246822519)) >>> 0;
  }

  // El orden de las cartas en un mazo (una vuelta = una carta de cada tipo), barajado por el número del mazo.
  function mazo(numero) { return mazoDe(TIPOS_DE_BUILD, numero, 7); }
  function mazoDe(tipos, numero, sal) {
    const cartas = tipos.slice();
    for (let indice = cartas.length - 1; indice > 0; indice -= 1) {
      const otro = hashEntero(hashEntero(numero * 31 + indice, sal) % 1000003, sal * 13 + indice) % (indice + 1);
      [cartas[indice], cartas[otro]] = [cartas[otro], cartas[indice]];
    }
    return cartas;
  }

  /** La carta de la subida de ESTA canción, o null fuera de los duros. */
  function tipoDeBuild(genero = generoActual()) {
    if (!activaEnLaSubida(genero)) return null;
    const forzado = String(window.DUROS_BUILD_FORZAR || '');
    if (TIPOS_DE_BUILD.includes(forzado)) return forzado;
    const cancion = numeroDeCancion();
    if (!activa(genero)) {
      const vueltaDelClub = Math.floor(cancion / TIPOS_DE_BUILD_DEL_CLUB.length);
      const cartasDelClub = mazoDe(TIPOS_DE_BUILD_DEL_CLUB, vueltaDelClub, 307);
      if (vueltaDelClub > 0 && cartasDelClub[0] === mazoDe(TIPOS_DE_BUILD_DEL_CLUB, vueltaDelClub - 1, 307)[TIPOS_DE_BUILD_DEL_CLUB.length - 1]) [cartasDelClub[0], cartasDelClub[1]] = [cartasDelClub[1], cartasDelClub[0]];
      return cartasDelClub[cancion % TIPOS_DE_BUILD_DEL_CLUB.length];
    }
    const vuelta = Math.floor(cancion / TIPOS_DE_BUILD.length);
    const posicion = cancion % TIPOS_DE_BUILD.length;
    const cartas = mazo(vuelta);
    // Al cruzar de un mazo al siguiente, la primera carta no puede ser la última del anterior (el cambio solo toca las
    // dos primeras, así que la última del anterior es la de su mazo sin tocar).
    if (vuelta > 0 && cartas[0] === mazo(vuelta - 1)[TIPOS_DE_BUILD.length - 1]) [cartas[0], cartas[1]] = [cartas[1], cartas[0]];
    return cartas[posicion];
  }

  /** Dónde empieza y acaba la sección (de las fases que casan con `fases`) que contiene a `compas`; fin exclusivo. */
  // Caché por compás y tipo de sección: lo pregunta cada golpe de batería (schedule-note) y la forma no cambia dentro
  // del compás. La llave lleva el reloj de la canción: si la forma se reajusta, se recalcula.
  const cacheDeLimites = new Map();
  function limitesDeLaSeccion(compas, fases) {
    // EL COMPÁS DE LA CANCIÓN, NO EL DE LA VENTANA (2026-12-25). Los clips y la batería preguntan con el compás local del
    // arreglo, que vuelve a 0 en cada ventana: la llave de la caché era la misma que en la primera vuelta y devolvía lo de
    // entonces, y el paseo hasta el inicio de la sección se paraba en el 0 local, a mitad de pico.
    const redondo = window.normalizarCompasAlRelojMusical?.(compas) ?? Math.round(Number(compas) || 0);
    const reloj = window.getAutoComposerPhaseAtBar?.(redondo);
    const llave = `${fases.source}|${redondo}|${reloj ? `${reloj.startBar}:${reloj.totalBars}` : ''}`;
    if (cacheDeLimites.has(llave)) return cacheDeLimites.get(llave);
    if (cacheDeLimites.size > 512) cacheDeLimites.clear();
    const limites = calcularLimites(redondo, fases);
    cacheDeLimites.set(llave, limites);
    return limites;
  }
  function calcularLimites(redondo, fases) {
    if (!fases.test(faseEn(redondo))) return null;
    let inicio = redondo;
    while (inicio > 0 && redondo - inicio < 160 && fases.test(faseEn(inicio - 1))) inicio -= 1;
    let fin = redondo + 1;
    while (fin - redondo < 160 && fases.test(faseEn(fin))) fin += 1;
    return { inicio, fin, largo: fin - inicio, dentro: redondo - inicio, quedan: fin - redondo, frase: Math.floor((redondo - inicio) / FRASE), frases: Math.ceil((fin - inicio) / FRASE) };
  }
  const FASES_DEL_BUILD = /^build$/;
  const FASES_DEL_PICO = /^(peak|drop|final)$/;
  const limitesDelBuild = (compas) => limitesDeLaSeccion(compas, FASES_DEL_BUILD);
  const limitesDelPico = (compas) => limitesDeLaSeccion(compas, FASES_DEL_PICO);

  // Las capas que existen en el arreglo, en el orden de CAPAS_QUE_RESPIRAN.
  function capasPresentes() {
    const existentes = new Set(((window.arrangementState || {}).tracks || []).map((pista) => String((pista && pista.id) || '').toLowerCase()));
    return CAPAS_QUE_RESPIRAN.filter((capa) => existentes.has(capa));
  }

  /**
   * ¿Suena `pista` en el compás `compas`? false = calla en esta subida o en este pico; null = no es asunto de la baraja.
   */
  function capaSuena(genero, pista, compas) {
    // Desde que la máquina vuelve a arrancar, la canción partida lo quiere todo sonando (cancion-partida.js, 12-23).
    if (!activaEnElPico(genero) || window.CancionPartida?.enElDesenlace(compas)) return null;
    const capa = String(pista || '').toLowerCase();
    if (!capasQueRespiranEn(genero).includes(capa)) return null;
    const pico = limitesDelPico(compas);
    if (pico) return capaSuenaEnElPico(genero, capa, pico);
    if (!activaEnLaSubida(genero)) return null;
    const build = limitesDelBuild(compas);
    if (!build) return null;
    const presentes = capasPresentes();
    if (!presentes.includes(capa)) return null;
    // EL VACIADO: en la última frase se van una a una (de la más aguda a la más grave) hasta que no queda ninguna.
    if (tipoDeBuild(genero) === 'vaciado' && build.quedan <= FRASE) {
      const idas = Math.ceil(presentes.length * (FRASE - build.quedan + 1) / FRASE);
      return presentes.indexOf(capa) < idas ? false : null;
    }
    // LAS CAPAS POR FRASES: antes de la última frase, una descansa en cada frase de 8 (rotando, empezando por una
    // distinta en cada canción). También en el club desde el 11-17: medido en trance y psytrance, las capas entraban en
    // la subida en el mismo orden y en los mismos compases en todas las canciones.
    if (build.largo < BUILD_MINIMO_POR_FRASES || presentes.length < 2) return null;
    if (build.quedan <= FRASE) return null;
    const frase = Math.floor(build.dentro / FRASE);
    const queDescansa = presentes[(frase + hashEntero(numeroDeCancion(), 3)) % presentes.length];
    return capa === queDescansa ? false : null;
  }

  // ── EL PICO (2026-11-14, el usuario: «mira los peak») ───────────────────────────────────────────────────────────────
  // Medido con el arnés (3 canciones × 5 géneros): en 11 de 15 picos las mismas capas de principio a fin y la batería con
  // 3-5 rejillas en 32-40 compases. El pico de un set duro no es un bucle: cada frase de 8 trae algo. Una carta por
  // canción, del mismo mazo sin repetir (barajado aparte del de la subida):
  //   de-siempre     el pico de siempre (sigue habiendo gritos, suciedad y gestos hipnóticos donde los haya).
  //   turnos         las dos capas de arriba se turnan por frases; en la primera y la última, todas.
  //   escalera       el drop cae con bombo, bajo y una capa, y cada frase entra otra hasta tenerlas todas.
  //   corte-de-frase el último compás de cada frase se queda en un golpe de bombo en el 1 y nada más: la frase se para.
  //   galope         la segunda mitad del pico, el bombo mete la semicorchea antes de cada tiempo.
  //   medio-pico     la frase central cae a medio tiempo (bombo en el 1 y el 3, sin charles) y la siguiente vuelve entera.
  // MÁS FORMAS DE LLEGAR ARRIBA (2026-11-17): cinco cartas que cambian QUIÉN suena en el pico, no qué notas toca.
  //   duo                 la primera mitad suenan solo dos capas (una de arriba y una de abajo, distintas en cada
  //                       canción) sobre bombo y bajo; la segunda mitad, todas.
  //   relevo              cada frase la lleva una capa distinta, sola sobre la más grave; en la última, todas.
  //   desmontaje          el drop cae con todo y frase a frase se van las capas más graves hasta quedar las dos de
  //                       arriba: el pico se queda en el hueso; en la última frase vuelve todo.
  //   apagon              a mitad del pico, dos compases solo de bombo y bajo; luego vuelve todo de golpe.
  //   pregunta-respuesta  en la frase del medio las capas de arriba y las de abajo se turnan compás a compás.
  const TIPOS_DE_PICO = ['de-siempre', 'turnos', 'escalera', 'corte-de-frase', 'galope', 'medio-pico',
    'duo', 'relevo', 'desmontaje', 'apagon', 'pregunta-respuesta'];
  const TIPOS_DE_PICO_DEL_CLUB = TIPOS_DE_PICO.filter((tipo) => tipo !== 'galope');
  // Dos de cada ocho van como siempre: si todos los ganchos llevan forma, la forma es la fórmula.
  const TIPOS_DE_PICO_URBANO = ['de-siempre', 'de-siempre', 'corte-de-frase', 'escalera', 'duo', 'desmontaje', 'apagon', 'pregunta-respuesta'];

  function tipoDePico(genero = generoActual()) {
    if (!activaEnElPico(genero)) return null;
    const forzado = String(window.DUROS_BUILD_FORZAR || '');
    if (TIPOS_DE_PICO.includes(forzado)) return forzado;
    const tipos = esUrbano(genero) ? TIPOS_DE_PICO_URBANO : (activa(genero) ? TIPOS_DE_PICO : TIPOS_DE_PICO_DEL_CLUB);
    const cancion = numeroDeCancion();
    const vuelta = Math.floor(cancion / tipos.length);
    const cartas = mazoDe(tipos, vuelta, 101);
    if (vuelta > 0 && cartas[0] === mazoDe(tipos, vuelta - 1, 101)[tipos.length - 1]) [cartas[0], cartas[1]] = [cartas[1], cartas[0]];
    return cartas[cancion % tipos.length];
  }

  // QUIÉN TOCA DE VERDAD EN ESTE PICO (2026-11-17). Las cartas elegían entre las pistas que EXISTEN en el arreglo, y una
  // pista puede existir y callar en el pico (medido en house: `instrument` tiene clips y en el pico no toca; el dúo
  // la elegía y el pico se quedaba con una sola capa). Se apunta, al pasar cada clip por aquí y antes de filtrarlo, qué
  // capas traen notas dentro de cada pico; el apunte solo crece y se borra al cambiar de canción.
  const capasVistas = { cancion: null, porPico: new Map() };
  function apuntarCapaEnElPico(capa, pico) {
    const cancion = numeroDeCancion();
    if (capasVistas.cancion !== cancion) { capasVistas.cancion = cancion; capasVistas.porPico.clear(); }
    if (!capasVistas.porPico.has(pico.inicio)) capasVistas.porPico.set(pico.inicio, new Set());
    capasVistas.porPico.get(pico.inicio).add(capa);
  }
  function capasQueTocanEnElPico(pico) {
    const vistas = capasVistas.cancion === numeroDeCancion() ? capasVistas.porPico.get(pico.inicio) : null;
    return vistas ? capasQueRespiranEn(generoActual()).filter((capa) => vistas.has(capa)) : [];
  }

  // EL PICO LLEGA LLENO (2026-12-19, el usuario: «techno sigue teniendo siempre la misma forma… algo nos sobreescribe»).
  // Medido con el lector forma-de-la-cancion (techno ×6): diez de las once cartas QUITAN capas y lo hacían desde el primer
  // compás y casi hasta el último (bunker, relevo: 52 compases de pico con una sola capa melódica sobre bombo y bajo; la
  // subida sonaba más llena que el pico). La forma variaba en el plan y no se oía: toda canción se llenaba y, donde debía
  // romper, se quedaba en poco. Ahora la carta es un episodio DENTRO del pico: la primera frase cae con todo, la carta
  // actúa en las frases siguientes y como mucho hasta la mitad, y el resto vuelve a ser tutti. Urbano queda como estaba:
  // su pico es el gancho de 8-16 compases y sus cartas ya van medidas a ese largo.
  function laCartaActuaEnEstaFrase(genero, pico) {
    if (esUrbano(genero)) return true;
    return pico.frase >= 1 && pico.frase <= Math.floor(pico.frases / 2);
  }

  function capaSuenaEnElPico(genero, capa, pico) {
    if (!laCartaActuaEnEstaFrase(genero, pico)) return null;
    return loQueDiceLaCartaDelPico(genero, capa, pico);
  }

  function loQueDiceLaCartaDelPico(genero, capa, pico) {
    const presentes = capasQueTocanEnElPico(pico);
    if (!presentes.includes(capa) || presentes.length < 2 || pico.frases < 2) return null;
    const tipo = tipoDePico(genero);
    const ultima = pico.frase >= pico.frases - 1;
    if (tipo === 'turnos') {
      if (pico.frase === 0 || ultima) return null;
      return capa === presentes[pico.frase % 2 === 1 ? 0 : 1] ? false : null;
    }
    if (tipo === 'escalera') {
      // De la más grave a la más aguda: entra primero el colchón y lo último el lead.
      // …SALVO EN HARD TECHNO, donde el stab (`instrument`) ES la voz del género: el drop cae con bombo, bajo y stab, y
      // lo demás entra después. Si no, cada pico abría sin protagonista (2026-11-22).
      const desdeAbajo = presentes.slice().reverse();
      if (genero === 'hardtechno' && desdeAbajo.includes('instrument')) desdeAbajo.unshift(...desdeAbajo.splice(desdeAbajo.indexOf('instrument'), 1));
      // …y en urbano, donde la melodía es el gancho: el pico cae con bombo, bajo y gancho, y lo demás entra después.
      if (esUrbano(genero) && desdeAbajo.includes('melody')) desdeAbajo.unshift(...desdeAbajo.splice(desdeAbajo.indexOf('melody'), 1));
      // UNA CAPA MÁS POR FRASE, como dice la carta (2026-11-22, «los peak se parecen todos mucho»). La cuenta repartía la
      // entrada por el pico ENTERO: en hard techno, con tres capas y un pico de siete frases, el stab —su voz— no entraba
      // hasta la sexta (medido en schranz: callado desde el drop hasta 40 compases después). Media escalera sin
      // protagonista sonaba a groove, no a pico.
      const suenan = Math.min(desdeAbajo.length, pico.frase + 1);
      return desdeAbajo.indexOf(capa) < suenan ? null : false;
    }
    if (tipo === 'corte-de-frase') return !ultima && pico.dentro % FRASE === FRASE - 1 ? false : null;
    const cancion = numeroDeCancion();
    const deArriba = presentes.slice(0, Math.ceil(presentes.length / 2));
    const deAbajo = presentes.slice(Math.ceil(presentes.length / 2));
    if (tipo === 'duo') {
      const frasesDeTodos = Math.max(1, Math.ceil(pico.frases / 2));   // como mucho, medio pico a dos capas
      if (pico.frase >= pico.frases - frasesDeTodos) return null;
      const laDeArriba = esUrbano(genero) && deArriba.includes('melody') ? 'melody' : deArriba[hashEntero(cancion, 41) % deArriba.length];   // en urbano el dúo lleva el gancho
      const laDeAbajo = deAbajo[hashEntero(cancion, 43) % deAbajo.length];
      return capa === laDeArriba || capa === laDeAbajo ? null : false;
    }
    if (tipo === 'relevo') {
      if (ultima) return null;
      const suelo = presentes[presentes.length - 1];
      const solistas = presentes.slice(0, -1);
      const solista = solistas[(pico.frase + hashEntero(cancion, 47)) % solistas.length];
      return capa === suelo || capa === solista ? null : false;
    }
    if (tipo === 'desmontaje') {
      if (ultima) return null;
      // De todas en la primera frase a dos en la penúltima, dure lo que dure el pico (con «una menos por frase» un pico
      // de tres frases solo perdía el colchón: no se notaba).
      const quedan = Math.max(2, Math.round(presentes.length - (presentes.length - 2) * pico.frase / Math.max(1, pico.frases - 2)));
      return presentes.indexOf(capa) < quedan ? null : false;
    }
    if (tipo === 'apagon') {
      const enElMedio = pico.frases >= 3 && pico.frase === Math.floor(pico.frases / 2);
      return enElMedio && pico.dentro % FRASE < 2 ? false : null;
    }
    if (tipo === 'pregunta-respuesta') {
      // Una sola frase, la del medio (medido en trance: con todas las frases del medio el pico de 56 compases llevaba 40
      // con la melodía troceada compás sí, compás no; el gesto es un momento, no la forma entera).
      if (pico.frases < 3 || pico.frase !== Math.floor(pico.frases / 2)) return null;
      const tocanLasDeArriba = pico.dentro % 2 === 0;
      return deArriba.includes(capa) === tocanLasDeArriba ? null : false;
    }
    return null;
  }

  /** Filtra en sitio las notas del clip que caen en compases donde su capa calla (lo llama escenas-ab.js). */
  function aplicarAlClip(clip, clipMidi, genero, pista) {
    if (!clip || !clipMidi || !Array.isArray(clipMidi.notes) || !activaEnElPico(genero) || !capasQueRespiranEn(genero).includes(pista)) return;
    const pasosPorCompas = pasosDelCompas();
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const suenaPorCompas = new Map();
    const compasesApuntados = new Set();
    for (const nota of clipMidi.notes) {
      const compas = compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (compasesApuntados.has(compas)) continue;
      compasesApuntados.add(compas);
      const pico = limitesDelPico(compas);
      if (pico) apuntarCapaEnElPico(pista, pico);
    }
    clipMidi.notes = clipMidi.notes.filter((nota) => {
      const compas = compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (!suenaPorCompas.has(compas)) suenaPorCompas.set(compas, capaSuena(genero, pista, compas) !== false);
      return suenaPorCompas.get(compas);
    });
  }

  // El tramo de la carta: los últimos 16 compases del build (o el build entero si es más corto). Progreso 0 → 1.
  function tramoDeLaCarta(build) {
    const largo = Math.min(TRAMO_DE_LA_CARTA, build.largo);
    const dentro = build.dentro - (build.largo - largo);
    if (dentro < 0) return null;
    return { largo, dentro, progreso: largo > 1 ? dentro / (largo - 1) : 1 };
  }

  /** El corte del filtro de `pista` en este compás si la carta es «filtro», o null (manda el filtro de fase de run-bar). */
  function corteDelBuild(pista, compas) {
    if (tipoDeBuild() !== 'filtro' || !CAPAS_QUE_RESPIRAN.includes(String(pista || '').toLowerCase())) return null;
    const build = limitesDelBuild(compas);
    const tramo = build && tramoDeLaCarta(build);
    if (!tramo) return null;
    return Math.round(CORTE_CERRADO * Math.pow(CORTE_ABIERTO / CORTE_CERRADO, Math.pow(tramo.progreso, 1.6)));
  }

  // El ruido de la carta «ruido»: un tramo por compás, cada uno donde lo dejó el anterior (nivel y paso banda siguen la
  // misma curva). Uno solo de 16 compases se cortaba en el borde de cada trozo del render, que tiene su propio contexto.
  function sonarRuido(tramo) {
    const ctx = window.audioCtx;
    const duros = window.DurosQueRespiran;
    const salida = ctx && typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : null;
    estado.ruido = estado.ruido || { pedidos: 0, sonados: 0, sinSalida: 0 };
    estado.ruido.pedidos += 1;
    if (!ctx || !salida || !duros) { estado.ruido.sinSalida += 1; return; }
    if (window.state?.channels?.kick?.muted) return;   // como el riser: con el bombo muteado no hay drop que anunciar
    const inicio = duros.instanteDelCompas(ctx);   // el 1 del compás que se compone (rejilla-del-compas)
    const fin = inicio + duros.duracionDelCompas();
    const desde = tramo.dentro / tramo.largo; const hasta = (tramo.dentro + 1) / tramo.largo;
    const nivelEn = (progreso) => Math.max(0.0001, NIVEL_DEL_RUIDO * (0.15 + 0.85 * Math.pow(progreso, 1.5)));
    const frecuenciaEn = (progreso) => 200 * Math.pow(6000 / 200, progreso);
    const ruido = ctx.createBufferSource(); ruido.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const muestras = ruido.buffer.getChannelData(0); let semilla = 40503 + tramo.dentro;   // ruido determinista (check:azar)
    for (let indice = 0; indice < muestras.length; indice += 1) { semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0; muestras[indice] = semilla / 2147483648 - 1; }
    ruido.loop = true;
    const banda = ctx.createBiquadFilter(); banda.type = 'highpass'; banda.Q.value = 0.9;
    banda.frequency.setValueAtTime(frecuenciaEn(desde), inicio); banda.frequency.exponentialRampToValueAtTime(frecuenciaEn(hasta), fin);
    const nivel = ctx.createGain(); nivel.gain.setValueAtTime(nivelEn(desde), inicio);
    const ultimo = tramo.dentro >= tramo.largo - 1;
    if (ultimo) { nivel.gain.exponentialRampToValueAtTime(NIVEL_DEL_RUIDO, fin - 0.02); nivel.gain.linearRampToValueAtTime(0, fin); }
    else nivel.gain.linearRampToValueAtTime(nivelEn(hasta), fin);
    ruido.connect(banda); banda.connect(nivel); nivel.connect(salida);
    ruido.start(inicio); ruido.stop(fin + 0.005);
    estado.ruido.sonados += 1; estado.ruido.ultimo = { inicio: Number(inicio.toFixed(3)), ahora: Number(ctx.currentTime.toFixed(3)), nivel: nivelEn(hasta) };
    estado.ruidoDelBuild = { compas: tramo.dentro, de: tramo.largo };
  }

  // EL FILTRO TAMBIÉN CIERRA LA CAMA Y EL BAJO DE MEDIOS (2026-11-14, medido en un render de gabber: con solo las capas
  // melódicas tras el filtro, los agudos del build bajaban 1-4 dB — la cama, el reese y la batería los seguían poniendo).
  // Sus filtros de nodo (los de DurosQueRespiran); al salir del tramo vuelven abiertos.
  const PISTAS_DEL_FILTRO_DE_NODO = ['texture', 'bass_mid'];
  function filtroDeNodo(compasAbsoluto) {
    const duros = window.DurosQueRespiran;
    if (!duros || typeof duros.llevarFiltro !== 'function') return;
    const corte = corteDelBuild('texture', compasAbsoluto);
    if (Number.isFinite(corte)) {
      for (const pista of PISTAS_DEL_FILTRO_DE_NODO) duros.llevarFiltro(pista, Math.max(250, corte), duros.duracionDelCompas() * 0.3);
      estado.filtroDeNodo = true;
    } else if (estado.filtroDeNodo) {
      for (const pista of PISTAS_DEL_FILTRO_DE_NODO) duros.llevarFiltro(pista, 20000, 0.05);
      estado.filtroDeNodo = false;
    }
  }

  /** Una vez por compás, desde run-bar (después de la rampa del build): la batería y el ruido de la carta. */
  function aplicarCompas(compasAbsoluto) {
    const genero = generoActual();
    // El audio que programa la carta (ruido, filtro de nodo) es del compás que se COMPONE: run-bar corre en el paso 15
    // del compás `compasAbsoluto` y la rejilla da la hora del siguiente (medido: el último tramo del ruido caía en el drop).
    const compasQueSuena = compasAbsoluto + 1;
    try { filtroDeNodo(compasQueSuena); } catch (error) { window.RedDeFallos?.avisar(error, 'baraja de builds: filtro de nodo'); }
    const buildQueSuena = activa(genero) ? limitesDelBuild(compasQueSuena) : null;
    if (buildQueSuena && tipoDeBuild(genero) === 'ruido' && estado.ultimoCompasDeRuido !== compasQueSuena) {
      const tramoQueSuena = tramoDeLaCarta(buildQueSuena);
      if (tramoQueSuena) {
        estado.ultimoCompasDeRuido = compasQueSuena;
        try { sonarRuido(tramoQueSuena); } catch (error) { window.RedDeFallos?.avisar(error, 'baraja de builds: ruido'); }
      }
    }
    const pico = activaEnElPico(genero) ? limitesDelPico(compasAbsoluto) : null;
    if (pico) return { tipo: tipoDePico(genero), seccion: 'pico', frase: pico.frase, frases: pico.frases };
    const tipo = tipoDeBuild(genero);
    const build = tipo ? limitesDelBuild(compasAbsoluto) : null;
    if (!build) { estado.ruidoDelBuild = null; return null; }
    estado.cancion = numeroDeCancion(); estado.tipo = tipo;
    return { tipo, dentro: build.dentro, largo: build.largo };
  }

  /** ¿El último compás de esta subida lo escribe la carta? (run-bar no le pone su relleno de frontera). */
  function cierraElBuild(compas) {
    const tipo = tipoDeBuild();
    if (!tipo || tipo === 'de-siempre') return false;
    const build = limitesDelBuild(compas);
    return Boolean(build && build.quedan === 1);
  }

  // ── LA BATERÍA DE LAS CARTAS, AL SONAR (2026-11-14) ─────────────────────────────────────────────────────────────────
  // Primera versión: escribía en la rejilla viva (state.patterns) en el paso 15, como la rampa. Medido en un render de
  // gabber: no llegaba al WAV. La batería de los duros va en clips del arreglo (25 por pieza) y en el paso 0
  // syncMixerPatternsFromArrangement pisa la rejilla con el clip (golpes-del-compas.js lo documenta); el arnés la leía
  // antes de esa sincronización y lo daba por bueno. Aquí se decide como los gestos hipnóticos: schedule-note pregunta
  // por cada golpe. false = calla; { fuerza } = suena aunque el patrón no lo pida; null = el patrón de siempre.
  const PIEZA = (pista) => {
    const nombre = String(pista || '').toLowerCase();
    if (/^kick/.test(nombre)) return 'bombo';
    if (/^snare/.test(nombre)) return 'caja';
    if (/^(hihat|hat)/.test(nombre)) return 'charles';
    if (/^clap/.test(nombre)) return 'palmada';
    return null;
  };
  const suena = (fuerza) => ({ fuerza: Math.max(0.2, Math.min(1.2, fuerza)) });

  function golpeDelBuild(tipo, pieza, paso, build, compas) {
    const tramo = tramoDeLaCarta(build);
    const ultimo = build.quedan === 1;
    const pasos = pasosDelCompas();
    if (tipo === 'redoble') {
      if (ultimo && pieza === 'bombo') return paso === 0 ? null : false;
      if (tramo && pieza === 'caja') {
        const cada = tramo.progreso >= 0.75 ? 1 : (tramo.progreso >= 0.45 ? 2 : 4);
        return paso % cada === 0 ? suena(0.45 + 0.55 * tramo.progreso + 0.12 * (paso / pasos)) : null;
      }
      if (tramo && !ultimo && pieza === 'charles') return paso % 2 === 0 ? null : false;   // corcheas: manda la caja
    }
    if (tipo === 'bombo-que-se-aprieta' && pieza === 'bombo') {
      if (ultimo) return (paso < pasos / 2 ? paso % 2 === 0 : true) ? suena(0.85 + 0.25 * (paso / pasos)) : false;
      if (build.quedan === 2) return paso % 2 === 0 ? suena(0.9) : false;
      if (build.dentro < build.largo / 2 && build.quedan > FRASE) return paso % (pasos / 2) === 0 ? null : false;   // medio tiempo
    }
    if ((tipo === 'bombo-que-se-aprieta' || tipo === 'ruido') && tramo && !ultimo && pieza === 'charles') {
      return paso % 4 === 2 ? suena(0.6) : false;   // a contratiempo: deja sitio al bombo y al barrido
    }
    if (tipo === 'ruido' && ultimo) return false;   // el último compás es del ruido solo
    if (tipo === 'vaciado') {
      if (ultimo && pieza === 'bombo') return paso === 0 ? null : false;
      if (build.quedan <= 4 && pieza !== 'bombo') return false;
    }
    if (tipo === 'filtro') {
      if (ultimo) return pieza === 'bombo' ? (paso % 4 === 0 ? suena(1) : false) : false;
      if ((pieza === 'charles' || pieza === 'palmada') && (corteDelBuild('texture', compas) || 20000) < 2500) return false;
    }
    return null;
  }

  // ── LA BATERÍA DEL PICO DE CLUB (2026-11-17, el usuario: «míralos, ya sabes lo que buscamos») ──────────────────────
  // Medido en las mismas 8 canciones: timbres y armonía ya cambian de una canción a otra; la batería no se mueve DENTRO
  // del pico. Un solo dibujo de charles y palmada ocupa el 85-100 % de sus compases (en 5 de 8 canciones, el mismo del
  // groove) durante 32-56 compases. Segunda carta por canción, barajada aparte de la de las capas: cómo ENTRA la batería
  // en el pico. Todas quitan o esperan, ninguna inventa un ritmo que no sea del género (la única que añade es el charles
  // a semicorcheas de la última frase). Solo en el club de cuatro al suelo: en los rotos la caja es el esqueleto, y los
  // duros ya llevan su batería en la carta de pico.
  //   recta            la de siempre.
  //   charles-tarde    la primera frase sin charles: entra en la segunda.
  //   palmada-tarde    la primera frase sin palmada ni caja: bombo y charles, y la palmada cae en la segunda.
  //   respira          el primer compás de cada frase (menos la primera) se queda en el bombo: la frase vuelve a arrancar.
  //   solo-de-bombo    cuatro compases en mitad del pico sin charles ni palmada.
  //   charles-a-semis  en la última frase el charles rellena las semicorcheas que faltan, flojo.
  const TIPOS_DE_BATERIA_DEL_PICO = ['recta', 'charles-tarde', 'palmada-tarde', 'respira', 'solo-de-bombo', 'charles-a-semis'];
  // LOS RITMOS ROTOS TAMBIÉN (2026-11-18): drum and bass, jungle, dubstep y breakbeat se quedaron sin carta porque su caja
  // es el esqueleto y no se puede callar. Sacan las cartas que solo tocan el CHARLES (la caja y la palmada no se tocan).
  const GENEROS_DE_RITMO_ROTO = /^(drumandbass|jungle|dubstep|breakbeat)$/;
  const TIPOS_DE_BATERIA_DEL_PICO_ROTO = ['recta', 'charles-tarde', 'respira', 'solo-de-bombo'];
  function tipoDeBateriaDelPico(genero = generoActual()) {
    const esRoto = GENEROS_DE_RITMO_ROTO.test(String(genero || '').toLowerCase());
    if (!esRoto && !GENEROS_DE_CUATRO_AL_SUELO.test(String(genero || '').toLowerCase())) return null;
    const forzado = String(window.DUROS_BUILD_FORZAR || '');
    if ((esRoto ? TIPOS_DE_BATERIA_DEL_PICO_ROTO : TIPOS_DE_BATERIA_DEL_PICO).includes(forzado)) return forzado;
    if (esRoto) {
      if (/^(corte-de-frase|medio-pico)$/.test(String(tipoDePico(genero)))) return 'recta';
      const cancionRota = numeroDeCancion();
      return mazoDe(TIPOS_DE_BATERIA_DEL_PICO_ROTO, Math.floor(cancionRota / TIPOS_DE_BATERIA_DEL_PICO_ROTO.length), 223)[cancionRota % TIPOS_DE_BATERIA_DEL_PICO_ROTO.length];
    }
    // Las cartas de capas que ya tocan la batería no llevan otra encima.
    if (/^(corte-de-frase|medio-pico)$/.test(String(tipoDePico(genero)))) return 'recta';
    const cancion = numeroDeCancion();
    const vuelta = Math.floor(cancion / TIPOS_DE_BATERIA_DEL_PICO.length);
    const cartas = mazoDe(TIPOS_DE_BATERIA_DEL_PICO, vuelta, 211);
    if (vuelta > 0 && cartas[0] === mazoDe(TIPOS_DE_BATERIA_DEL_PICO, vuelta - 1, 211)[TIPOS_DE_BATERIA_DEL_PICO.length - 1]) [cartas[0], cartas[1]] = [cartas[1], cartas[0]];
    return cartas[cancion % TIPOS_DE_BATERIA_DEL_PICO.length];
  }
  function golpeDeLaBateriaDelPico(tipo, pieza, paso, pico) {
    if (!tipo || tipo === 'recta' || pieza === 'bombo' || pico.frases < 2) return null;
    const ultima = pico.frase >= pico.frases - 1;
    const esPalmada = pieza === 'palmada' || pieza === 'caja';
    if (tipo === 'charles-tarde') return pieza === 'charles' && pico.frase === 0 ? false : null;
    if (tipo === 'palmada-tarde') return esPalmada && pico.frase === 0 ? false : null;
    if (tipo === 'respira') return pico.frase > 0 && pico.dentro % FRASE === 0 ? false : null;
    if (tipo === 'solo-de-bombo') return pico.frases >= 3 && pico.frase === Math.floor(pico.frases / 2) && pico.dentro % FRASE < 4 ? false : null;
    if (tipo === 'charles-a-semis') return pieza === 'charles' && ultima && paso % 2 === 1 ? suena(0.45) : null;
    return null;
  }

  // EL GROOVE LIGERO (2026-11-17). En 5 de 8 canciones medidas el charles del groove es EL MISMO del pico: al llegar
  // arriba la batería no trae nada nuevo. En una de cada dos canciones (por nº de canción) el charles del groove se queda
  // en corcheas —callan las semicorcheas de en medio— y el dibujo entero se estrena en el pico. Solo quita; fuera techno,
  // minimal y acid, donde el groove es el cuerpo de la canción y el charles a semicorcheas es su empuje.
  const GENEROS_CON_GROOVE_LIGERO = /^(house|deephouse|techhouse|psytrance|goa|trance|edm)$/;
  function golpeDelGrooveLigero(genero, pieza, paso, compas) {
    if (pieza !== 'charles' || paso % 2 === 0 || !GENEROS_CON_GROOVE_LIGERO.test(String(genero || '').toLowerCase())) return null;
    if (hashEntero(numeroDeCancion(), 59) % 2 !== 0 || faseEn(compas) !== 'groove') return null;
    return false;
  }

  // EL CUERPO DE TECHNO SE ARMA POR SECCIONES (2026-12-19, el usuario: «techno sigue teniendo siempre la misma forma»).
  // Medido con forma-de-la-cancion (techno ×6): la batería daba los MISMOS golpes por compás en groove, subida, pico y
  // salida (bombo 4, caja 2-3, charles 4-16, palmada 2), así que las secciones solo se distinguían por una capa melódica
  // de más o de menos. El charles a semicorcheas del groove no se toca (es su empuje, ver el groove ligero): lo que se
  // guarda es el contratiempo. Por canción: el groove va entero, sin palmada, o sin palmada ni caja; lo que falta entra
  // en la subida y el pico lo trae todo. La salida se desmonta siempre (bombo y charles): es la mezcla de salida.
  const GENEROS_CON_CUERPO_POR_SECCIONES = /^(techno|minimal)$/;
  const GROOVES_DE_TECHNO = ['entero', 'sin-palmada', 'sin-palmada-ni-caja'];
  function golpeDelCuerpoPorSecciones(genero, pieza, compas) {
    if ((pieza !== 'palmada' && pieza !== 'caja') || !GENEROS_CON_CUERPO_POR_SECCIONES.test(String(genero || '').toLowerCase())) return null;
    const fase = faseEn(compas);
    if (fase === 'outro') return false;
    if (fase !== 'groove') return null;
    const grooveDeLaCancion = GROOVES_DE_TECHNO[hashEntero(numeroDeCancion(), 61) % GROOVES_DE_TECHNO.length];
    if (grooveDeLaCancion === 'entero') return null;
    return pieza === 'palmada' || grooveDeLaCancion === 'sin-palmada-ni-caja' ? false : null;
  }

  // ── GESTOS QUE SONABAN EN TODAS (2026-11-17, «¿ves más fórmulas que se repitan en todas las canciones?») ───────────
  // Dos decisiones por canción que run-bar pregunta aquí (el mazo y el número de canción ya viven en este módulo):
  //   · EL BARRIDO ANTES DEL DROP: todas las llegadas de todas las canciones electrónicas llevaban el mismo barrido de
  //     ruido de dos compases. Ahora la canción saca corto (2), largo (4) o ninguno: el drop que cae sin avisar.
  //   · EL RELLENO DE CIERRE DE FRASE: en el pico caía en TODAS las frases de ocho, con tres variantes en ciclo fijo.
  //     Ahora cada canción decide en qué frases cae (todas, una sí y una no, o dos de cada tres) y por qué variante
  //     empieza y en qué sentido gira.
  const BARRIDOS = [2, 4, 2, 0];
  function compasesDelBarrido() {
    const cancion = numeroDeCancion();
    return mazoDe(BARRIDOS, Math.floor(cancion / BARRIDOS.length), 401)[cancion % BARRIDOS.length];
  }
  /** Variante (0-2) del relleno que cierra la frase `numeroDeFrase` del pico, o null si esa frase cierra sin relleno. */
  function rellenoDeCierreDeFrase(numeroDeFrase) {
    const semilla = hashEntero(numeroDeCancion(), 503);
    const reparto = semilla % 3;
    if (reparto === 1 && numeroDeFrase % 2 === 0) return null;
    if (reparto === 2 && numeroDeFrase % 3 === (semilla >>> 4) % 3) return null;
    const sentido = (semilla >>> 8) % 2 === 0 ? 1 : 2;
    return (((numeroDeFrase * sentido + (semilla >>> 12)) % 3) + 3) % 3;
  }

  function golpeDelPico(tipo, pieza, paso, pico) {
    const ultima = pico.frase >= pico.frases - 1;
    const pasos = pasosDelCompas();
    if (tipo === 'corte-de-frase' && !ultima && pico.dentro % FRASE === FRASE - 1) return pieza === 'bombo' && paso === 0 ? suena(1.05) : false;
    if (tipo === 'galope' && pieza === 'bombo' && pico.dentro >= pico.largo / 2 && paso % 4 === 3) return suena(0.62);
    if (tipo === 'medio-pico' && pico.frases >= 3 && pico.frase === Math.floor(pico.frases / 2)) {
      if (pieza === 'bombo') return paso % (pasos / 2) === 0 ? null : false;
      if (pieza === 'charles') return false;
    }
    return null;
  }

  // EL BOMBO CON UNA FALTA FIJA (2026-12-17, «original y sorprendente»). En los duros el bombo a negras es el idioma, pero
  // es EL MISMO en todas las canciones: no hay nada suyo que reconocer. En una de cada cuatro le falta un golpe, siempre el
  // mismo cada cuatro compases y toda la canción (groove y pico): una cojera que se aprende y se espera. Nunca el 1: el
  // suelo no se mueve. En la mitad de ellas la caja contesta en el hueco con dos semicorcheas; en la otra, se queda vacío y
  // lo que se oye es el bajo. La carta de pico manda si ya decía algo de ese golpe. Para oírla: DUROS_BUILD_FORZAR='falta'.
  const CANCIONES_POR_FALTA = 4;
  const PULSOS_QUE_PUEDEN_FALTAR = [1, 2, 3];
  function faltaDelBombo(genero = generoActual()) {
    // Dark no: es techno oscuro de nave con el bombo a negras de suelo (la definición del usuario, 12-12); una cojera fija
    // en una de cada cuatro canciones le quita justo eso. Comparte la lista de los duros por las cartas de subida y pico.
    if (!activa(genero) || String(genero).toLowerCase() === 'dark') return null;
    const cancion = numeroDeCancion();
    const tanda = Math.floor(cancion / CANCIONES_POR_FALTA);
    if (String(window.DUROS_BUILD_FORZAR || '') !== 'falta' && cancion % CANCIONES_POR_FALTA !== hashEntero(tanda, 607) % CANCIONES_POR_FALTA) return null;
    const semilla = hashEntero(cancion, 613);
    return { compas: semilla % 2 === 0 ? 1 : 3, pulso: PULSOS_QUE_PUEDEN_FALTAR[(semilla >>> 5) % PULSOS_QUE_PUEDEN_FALTAR.length], contestaLaCaja: (semilla >>> 11) % 2 === 0 };
  }
  function golpeDeLaFalta(genero, pieza, paso, compas) {
    if (pieza !== 'bombo' && pieza !== 'caja') return null;
    const falta = faltaDelBombo(genero);
    if (!falta || ((compas % 4) + 4) % 4 !== falta.compas || !/^(groove|peak)$/.test(faseEn(compas))) return null;
    const negra = pasosDelCompas() / 4;
    const dentroDelHueco = paso - falta.pulso * negra;
    if (dentroDelHueco < 0 || dentroDelHueco >= negra) return null;
    if (pieza === 'bombo') return false;
    return falta.contestaLaCaja && dentroDelHueco >= negra / 2 ? suena(dentroDelHueco === negra / 2 ? 0.85 : 1) : null;
  }

  /** Lo que la carta dice de este golpe de batería (lo pregunta schedule-note al sonar). */
  function golpe(pista, paso, pasoAbsoluto) {
    const genero = generoActual();
    if (!activaEnElPico(genero) || !Number.isFinite(Number(pasoAbsoluto))) return null;
    const pieza = PIEZA(pista);
    if (!pieza) return null;
    const compas = Math.floor(Number(pasoAbsoluto) / pasosDelCompas());
    const pico = limitesDelPico(compas);
    if (pico) {
      const deLaCarta = golpeDelPico(tipoDePico(genero), pieza, Math.round(Number(paso) || 0), pico);
      if (deLaCarta != null) return deLaCarta;
      const deLaFalta = golpeDeLaFalta(genero, pieza, Math.round(Number(paso) || 0), compas);
      if (deLaFalta != null) return deLaFalta;
      if (pieza !== 'charles' && GENEROS_DE_RITMO_ROTO.test(genero)) return null;   // en los rotos, solo el charles
      return golpeDeLaBateriaDelPico(tipoDeBateriaDelPico(genero), pieza, Math.round(Number(paso) || 0), pico);
    }
    const build = activaEnLaSubida(genero) ? limitesDelBuild(compas) : null;
    if (!build) return golpeDeLaFalta(genero, pieza, Math.round(Number(paso) || 0), compas) ?? golpeDelGrooveLigero(genero, pieza, Math.round(Number(paso) || 0), compas) ?? golpeDelCuerpoPorSecciones(genero, pieza, compas);
    return build ? golpeDelBuild(tipoDeBuild(genero), pieza, Math.round(Number(paso) || 0), build, compas) : null;
  }

  window.BarajaDeBuilds = { TIPOS_DE_BUILD, TIPOS_DE_PICO, TIPOS_DE_BATERIA_DEL_PICO, tipoDeBuild, tipoDePico, tipoDeBateriaDelPico, faltaDelBombo, compasesDelBarrido, rellenoDeCierreDeFrase, limitesDelBuild, limitesDelPico, capaSuena, aplicarAlClip, cierraElBuild, golpe, corteDelBuild, aplicarCompas, estado };
})();
