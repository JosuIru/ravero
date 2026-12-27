(function () {
  'use strict';
  const { color, notaDeMelodia, composicionDe, dentroDeCompases, dibujarPlazos } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height, ARRIBA = 36;
  const COLOR_DE_ESTADO = { calma: '--calma', tension: '--tension', combate: '--combate' };
  const NOMBRE_DE_ESTADO = { calma: 'calma', tension: 'tensión', combate: 'combate' };
  const DISTANCIA_DE_TENSION = 240, DISTANCIA_DE_COMBATE = 110;
  // LA ESCALERA (2026-09-30): los orbes llenan la energía de la canción; llena, entra la siguiente.
  // Que te cojan no quita vidas: quita energía, y sin energía vuelves a la canción anterior. Antes
  // bastaban 12 puntos (y los parachoques daban 2): se pasaba de nivel en segundos.
  const ORBES_POR_CANCION = 14, ORBES_MAS_POR_VUELTA = 4, ENERGIA_QUE_QUITA_UNA_SOMBRA = 5;
  const PUNTOS_POR_REBOTE = 2;
  const ACELERACION = 0.6, ROZAMIENTO = 0.9, VELOCIDAD_MAXIMA = 6.5;
  const ACELERON = 14, RECARGA_DEL_ACELERON = 2, INVULNERABLE_TRAS_ACELERON = 0.35;
  const EFECTOS = [
    { efecto: 'barrido', icono: '🌀', nombre: 'barrido', color: '#7fb8ff' },
    { efecto: 'eco', icono: '🔁', nombre: 'eco', color: '#b99bff' },
    { efecto: 'corte', icono: '✂️', nombre: 'corte', color: '#ff9f7f' },
    { efecto: 'subida', icono: '🚀', nombre: 'subida', color: '#8fe3a1' },
  ];
  // Dónde van los parachoques en cada nivel (proporciones del campo).
  const DISPOSICIONES = [
    [[0.25, 0.3], [0.75, 0.3], [0.25, 0.75], [0.75, 0.75]],
    [[0.5, 0.25], [0.2, 0.55], [0.8, 0.55], [0.5, 0.82]],
    [[0.15, 0.25], [0.38, 0.62], [0.62, 0.38], [0.85, 0.78]],
    [[0.5, 0.5], [0.18, 0.2], [0.82, 0.2], [0.5, 0.86]],
  ];

  // MÁS COSAS EN EL CAMPO, Y LAS PONE LA CANCIÓN (2026-09-30, a petición; como en los otros juegos).
  // Los trampolines ya estaban: son los parachoques. Lo nuevo:
  //   · LOS ORBES SIGUEN AL ACORDE: los nuevos salen en la franja del campo donde cae el acorde del
  //     compás (grave a la izquierda, agudo a la derecha): la melodía se pasea con la armonía.
  //   · AGUJEROS: una pareja por la que escapa el jugador (las sombras no caben). Se abren en los
  //     compases más flojos de la canción.
  //   · CÁPSULAS: cada ocho compases aparece una donde cae el acorde y dura dos. Si lo que viene es
  //     fuerte, 🥁 (solo batería: las sombras huyen de ti y, si las tocas, vuelven a su esquina);
  //     si es flojo, 🌊 (valle: las sombras casi se paran).
  //   · PRUEBAS: una cada vez que la canción da la vuelta. Superarla da energía.
  const AGUJEROS_POR_NIVEL = [
    [[0.5, 0.12], [0.5, 0.9]],
    [[0.08, 0.2], [0.92, 0.85]],
    [[0.5, 0.12], [0.5, 0.9]],
    [[0.08, 0.5], [0.92, 0.5]],
  ];
  const RADIO_DE_AGUJERO = 20, ANCHO_DE_LA_FRANJA_DEL_ACORDE = 110;
  const COMPASES_ENTRE_CAPSULAS = 8, COMPASES_QUE_DURA_UNA_CAPSULA = 2, RADIO_DE_CAPSULA = 15;
  const ENERGIA_FUERTE = 0.66, ENERGIA_FLOJA = 0.34;
  const MODOS = {
    rompe: { icono: '🥁', color: '#ff9f7f', nombre: 'SOLO BATERÍA', detalle: 'las sombras huyen de ti: tócalas', compases: 4, capasCalladas: ['armonia', 'bajo', 'melodia'], sombras: -0.8, cazas: true },
    valle: { icono: '🌊', color: '#7fb8ff', nombre: 'VALLE', detalle: 'las sombras casi se paran', compases: 2, capasCalladas: ['bateria'], sombras: 0.3 },
  };
  const CAPAS_QUE_TOCAN_LOS_MODOS = ['armonia', 'bajo', 'melodia', 'bateria'];
  const PUNTOS_POR_SOMBRA_CAZADA = 5;
  const PRUEBAS = {
    orbes: { texto: (objetivo) => `coge ${objetivo} orbes`, objetivo: 5, compases: 4 },
    parachoques: { texto: (objetivo) => `rebota en ${objetivo} parachoques`, objetivo: 3, compases: 6 },
    agujero: { texto: (objetivo) => `cruza ${objetivo} agujeros`, objetivo: 2, compases: 8 },
  };
  const PUNTOS_POR_PRUEBA = 250, ENERGIA_POR_PRUEBA = 4;
  // LA CUEVA: un círculo que sigue al acorde por el campo. Dentro, la música suena con eco de cueva y
  // cada orbe vale el doble. Las sombras entran igual: no es un refugio.
  const RADIO_DE_CUEVA = 72;
  // EL PORTAL A LA TABLA (2026-10-01, a petición: «pasar por un portal de un juego a otro»). Se gana:
  // al superar una prueba o al encadenar diez orbes sin que te cojan aparece un portal durante cuatro
  // compases. Entrar en él lleva al otro juego, la tabla, con la misma canción sonando (JuegosRavero:
  // dos juegos, una partida) y los puntos puestos. Es optativo: si se deja pasar, se cierra.
  const RADIO_DEL_PORTAL = 24, COMPASES_QUE_DURA_EL_PORTAL = 4, ORBES_SEGUIDOS_PARA_EL_PORTAL_BASE = 10, COLOR_DEL_PORTAL = '#ffd27f';
  const ORBES_SEGUIDOS_PARA_EL_PORTAL = () => Math.max(2, Math.round(ORBES_SEGUIDOS_PARA_EL_PORTAL_BASE * partida.dificultad.exigencia));

  const jugador = { x: ANCHO / 2, y: ALTO / 2, vx: 0, vy: 0, r: 12 };
  let composicion = composicionDe(null), compasVisto = -1;
  let agujeros = [], agujerosAbiertos = false, presenciaDeAgujeros = 0, agujeroDelQueSale = -1;
  let capsula = null;                      // { x, y, tipo, empezoEn, finEn }
  const PREMIO_DEL_SOLO = 60;          // un solo perfecto, en los puntos de este juego
  let soloDado = false;                    // el solo de batería: uno por canción, con la primera sombra cazada
  let portalALaTabla = null;               // { x, y, empezoEn, finEn }
  const cueva = { x: 0, y: 0, objetivoX: 0 };
  let ecoHasta = 0;
  const enLaCueva = () => composicion.hay && Math.hypot(jugador.x - cueva.x, jugador.y - cueva.y) < RADIO_DE_CUEVA;
  let modo = null, prueba = null;
  let cadenaDeParachoques = 0, ultimoParachoquesEn = -Infinity;
  let sombras = [], parachoques = [], orbes = [];
  const teclas = new Set();
  let destinoDelDedo = null;
  // INCLINAR EL MÓVIL (2026-10-01, a petición: «que la bola se mueva igual que en la tabla»): el
  // jugador rueda hacia donde cae el móvil, como la bola de la tabla. Móvil plano, quieto; inclinado
  // del todo, lo mismo que una flecha apretada. Se suma a las flechas y al dedo, que siguen valiendo.
  const inclinacion = MovilRavero.crearInclinacion();
  let pilotoDeInclinacion = null;          // para las pruebas: una inclinación mandada desde fuera
  let puntos = 0, energia = 0, racha = 0, indiceDeNota = 0, invulnerableHasta = 0, aceleronListoEn = 0;
  const objetivoDeEnergia = (partida) => Math.round((ORBES_POR_CANCION + ORBES_MAS_POR_VUELTA * partida.vuelta) * partida.dificultad.exigencia);
  let estado = 'calma', distanciaMinima = Infinity;
  const estela = [];

  function colocarNivel(nivel, vuelta) {
    const disposicion = DISPOSICIONES[nivel % DISPOSICIONES.length];      // con más canciones que disposiciones, dan la vuelta
    parachoques = disposicion.map(([fx, fy], indice) => ({ ...EFECTOS[indice], x: fx * ANCHO, y: ARRIBA + fy * (ALTO - ARRIBA), r: 30, brillo: 0, libreEn: 0 }));
    // Las sombras salen de las esquinas MÁS LEJANAS al jugador: cambiar de canción no es una emboscada.
    const esquinas = [[40, ARRIBA + 40], [ANCHO - 40, ALTO - 40], [ANCHO - 40, ARRIBA + 40], [40, ALTO - 40]]
      .sort((a, b) => Math.hypot(b[0] - jugador.x, b[1] - jugador.y) - Math.hypot(a[0] - jugador.x, a[1] - jugador.y));
    // Una sombra más cada dos canciones (hasta cuatro) y algo más rápidas en cada una, con tope: con
    // ocho canciones la cuenta de antes (una por canción, +0,28 cada vez) las hacía inalcanzables.
    const cuantas = Math.min(esquinas.length, 1 + Math.floor(nivel / 2));
    sombras = esquinas.slice(0, cuantas).map(([x, y], indice) => ({ x, y, r: 17, velocidad: Math.min(3.2, 1.05 + nivel * 0.16 + indice * 0.12 + vuelta * 0.15) }));
    agujeros = AGUJEROS_POR_NIVEL[nivel % AGUJEROS_POR_NIVEL.length].map(([fx, fy]) => ({ x: fx * ANCHO, y: ARRIBA + fy * (ALTO - ARRIBA), brillo: 0 }));
    composicion = composicionDe(partida.musica);
    compasVisto = -1; capsula = null; agujeroDelQueSale = -1;
    agujerosAbiertos = !composicion.hay || composicion.flojos.has(composicion.compasActual());
    cueva.y = ARRIBA + (ALTO - ARRIBA) * (nivel % 2 ? 0.3 : 0.7);
    cueva.x = cueva.objetivoX = xDelAcorde();
    presenciaDeAgujeros = agujerosAbiertos ? 1 : 0;
    orbes = [];
    reponerOrbes();
  }
  // Dónde cae el acorde de este compás, de lado a lado del campo.
  const xDelAcorde = () => (composicion.hay ? 70 + composicion.raiz[composicion.compasActual()] * (ANCHO - 140) : ANCHO / 2);
  // Un sitio libre; con `enElAcorde`, dentro de la franja del acorde que suena.
  function posicionLibre(enElAcorde) {
    const centro = xDelAcorde();
    for (let intento = 0; intento < 60; intento += 1) {
      const x = enElAcorde && composicion.hay ? centro + (Math.random() * 2 - 1) * ANCHO_DE_LA_FRANJA_DEL_ACORDE : 40 + Math.random() * (ANCHO - 80);
      const punto = { x: Math.max(40, Math.min(ANCHO - 40, x)), y: ARRIBA + 30 + Math.random() * (ALTO - ARRIBA - 70) };
      if (parachoques.every((p) => Math.hypot(p.x - punto.x, p.y - punto.y) > p.r + 30) && agujeros.every((agujero) => Math.hypot(agujero.x - punto.x, agujero.y - punto.y) > RADIO_DE_AGUJERO + 24) && Math.hypot(jugador.x - punto.x, jugador.y - punto.y) > 60) return punto;
    }
    return { x: ANCHO / 2, y: ALTO / 2 };
  }

  function abrirElPortal(partida) {
    const destino = partida.destinoDelPortal();
    if (portalALaTabla || !destino) return;
    const musica = partida.musica;
    portalALaTabla = { ...posicionLibre(false), destino, empezoEn: musica.contexto.currentTime, finEn: dentroDeCompases(musica, COMPASES_QUE_DURA_EL_PORTAL) };
    partida.particulas.emitir(portalALaTabla.x, portalALaTabla.y, COLOR_DEL_PORTAL, 24, 3.4); partida.efectos.onda(portalALaTabla.x, portalALaTabla.y, COLOR_DEL_PORTAL, 180);
    musica.efecto('subida');
  }

  function terminarModo(musica, conVuelta) {
    if (!modo) return;
    const eraValle = modo.tipo === 'valle';
    modo = null;
    for (const capa of CAPAS_QUE_TOCAN_LOS_MODOS) musica.fijarCapa(capa, null);
    if (conVuelta && eraValle) musica.efecto('impacto', { ya: true });   // del valle se sale de golpe
  }
  function empezarModo(tipo, partida) {
    const musica = partida.musica;
    terminarModo(musica, false);
    modo = { tipo, finEn: dentroDeCompases(musica, MODOS[tipo].compases) };
    for (const capa of MODOS[tipo].capasCalladas) musica.fijarCapa(capa, 0);
    if (tipo === 'rompe') musica.efecto('corte');
    partida.rotulo(MODOS[tipo].nombre, MODOS[tipo].detalle, 1300);
  }
  function empezarPrueba(partida, tipoPedido) {
    const posibles = Object.keys(PRUEBAS).filter((tipo) => tipo !== 'agujero' || composicion.hay);
    const tipo = tipoPedido || posibles[Math.floor(Math.random() * posibles.length)];
    const musica = partida.musica;
    prueba = { tipo, texto: PRUEBAS[tipo].texto(PRUEBAS[tipo].objetivo), objetivo: PRUEBAS[tipo].objetivo, hecho: 0, empezoEn: musica.contexto.currentTime, finEn: dentroDeCompases(musica, PRUEBAS[tipo].compases) };
    partida.rotulo('¡Prueba!', prueba.texto, 1400);
    musica.efecto('eco');
  }
  // Algo que cuenta para la prueba en curso acaba de pasar. Superarla da energía.
  function apuntarEnLaPrueba(tipo, partida) {
    if (!prueba || prueba.tipo !== tipo) return;
    prueba.hecho += 1;
    if (prueba.hecho < prueba.objetivo) return;
    prueba = null;
    const premio = PUNTOS_POR_PRUEBA * (1 + partida.vuelta);
    puntos += premio;
    energia = Math.min(objetivoDeEnergia(partida), energia + ENERGIA_POR_PRUEBA);
    partida.musica.efecto('impacto', { ya: true });
    partida.sacudir(10);
    abrirElPortal(partida);
    partida.rotulo('¡Prueba superada!', `+${premio} · +${ENERGIA_POR_PRUEBA} de energía${portalALaTabla ? ` · portal a ${portalALaTabla.destino.nombre}` : ''}`, 1600);
  }
  // La canción entra en otro compás: los agujeros, y cuando toca una cápsula o una prueba.
  function alCambiarDeCompas(compas, partida) {
    agujerosAbiertos = !composicion.hay || composicion.flojos.has(compas);
    cueva.objetivoX = xDelAcorde();
    if (!composicion.hay || partida.cambiando) return;
    if (compas % COMPASES_ENTRE_CAPSULAS === 0 && !capsula && !modo) {
      const viene = composicion.viene(compas + 1, 2);
      capsula = { ...posicionLibre(true), tipo: viene >= ENERGIA_FUERTE ? 'rompe' : viene <= ENERGIA_FLOJA ? 'valle' : (compas ? 'valle' : 'rompe'), empezoEn: partida.musica.contexto.currentTime, finEn: dentroDeCompases(partida.musica, COMPASES_QUE_DURA_UNA_CAPSULA) };
    }
    if (compas === 0 && !prueba) empezarPrueba(partida);
  }
  function reponerOrbes() { while (orbes.length < 3) orbes.push({ ...posicionLibre(true), r: 8 }); }

  function acelerar(partida) {
    const ahora = partida.musica.contexto.currentTime;
    if (ahora < aceleronListoEn) return;
    let dx = jugador.vx, dy = jugador.vy;
    if (Math.hypot(dx, dy) < 0.5) { const sombra = sombras[0]; dx = jugador.x - sombra.x; dy = jugador.y - sombra.y; }
    const largo = Math.hypot(dx, dy) || 1;
    jugador.vx = (dx / largo) * ACELERON; jugador.vy = (dy / largo) * ACELERON;
    aceleronListoEn = ahora + RECARGA_DEL_ACELERON;
    invulnerableHasta = partida.ahora() + INVULNERABLE_TRAS_ACELERON * 1000;
    partida.particulas.emitir(jugador.x, jugador.y, color('--jugador'), 10, 2);
  }

  // EL INSTRUMENTO DEL JUGADOR (instrumento.js, 2026-09-30: «la música que produce el jugador es sosa»):
  // lo que toca el jugador suena con timbre propio, eco y sala, y va directo a la salida, así que se
  // oye claro aunque la canción esté en calma. Uno por juego, sobre el contexto de audio de la música.
  let instrumento = null;
  const instrumentoDe = (musica) => {
    if (!instrumento) instrumento = InstrumentoRavero.crear(musica.contexto, { tempo: musica.manifiesto.tempo });
    return instrumento;
  };
  // El acorde que suena, sin tercera (fundamental, quinta y octava sobre la nota del bajo): encaja
  // siempre, sea el acorde mayor o menor.
  const acordeSeguro = (musica, octava = 60) => {
    const bajo = JuegosRavero.bajoQueSuena(musica);
    const partitura = musica.partitura || {};
    const raiz = octava + ((((bajo === null ? partitura.raiz : bajo) || 60) % 12) + 12) % 12;
    return [raiz, raiz + 7, raiz + 12];
  };
  let mejorDeLaPartida = 0;            // para el resumen de la pausa
  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'sombra',
    icono: '🌑', nombreCorto: 'la sombra',   // con lo que otro juego rotula el portal que trae aquí
    titulo: 'La sombra',
    lema: 'Cuanto más cerca, más sube la música',
    instrucciones: [
      'Huye de las sombras: inclina el móvil, arrastra el dedo o usa las flechas. Cuanto más cerca, más sube la música.',
      'Cada orbe toca una nota y llena la energía: llena, canción siguiente. Si te cogen la pierdes; sin energía, la anterior.',
      'Los parachoques lanzan efectos; los agujeros son tu escape; la cueva vale ×2.',
      'Portal a otro juego: diez orbes seguidos o una prueba superada. La primera sombra cazada (cápsula 🥁) da un solo de batería.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: 'nivelar', tecla: 'n' }, { texto: 'acelerón', tecla: 'Shift' }],
    empezar(estaPartida) {
      mejorDeLaPartida = 0; soloDado = false;
      puntos = 0; energia = 0; racha = 0; indiceDeNota = 0; invulnerableHasta = 0; aceleronListoEn = 0;
      modo = null; prueba = null;
      for (const capa of CAPAS_QUE_TOCAN_LOS_MODOS) estaPartida.musica.fijarCapa(capa, null);
      Object.assign(jugador, { x: ANCHO / 2, y: ALTO / 2, vx: 0, vy: 0 });
      colocarNivel(0, 0);
      // Como en la tabla: dentro del toque que empieza (el iPhone solo da el permiso de sensores así),
      // y la postura «plana» es la del móvil cuando se queda quieto, no la de este instante.
      inclinacion.nivelarAlAsentarse();
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.nivelarAlAsentarse(); });
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Se llega de la tabla por su puerta: la misma canción, sus sombras, y los puntos que se traían.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos; energia = 0; racha = 0; aceleronListoEn = 0;
      modo = null; prueba = null; portalALaTabla = null; destinoDelDedo = null; estela.length = 0;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      Object.assign(jugador, { x: ANCHO / 2, y: ALTO / 2, vx: 0, vy: 0 });
      colocarNivel(estaPartida.cancion, estaPartida.vuelta);
      inclinacion.nivelarAlAsentarse();     // se llega con el móvil como se tenía en el otro juego: plano es donde se asiente
      invulnerableHasta = estaPartida.ahora() + 2000;
      estaPartida.musica.efecto('impacto', { ya: true });
      // Si la llave del eco falló, el portal vuelve a abrirse: lo ganado no se pierde por una nota mal.
      if (equipaje.desde === 'eco') abrirElPortal(estaPartida);
    },
    // Se sale por el portal: lo que este juego le había hecho a la música se deshace.
    alSalirDelMundo(estaPartida) {
      terminarModo(estaPartida.musica, false);
      prueba = null; capsula = null; portalALaTabla = null; destinoDelDedo = null;
    },
    // La canción nueva ya suena: sus sombras, sus parachoques y un respiro.
    alCambiarDeCancion(estaPartida, direccion) {
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      modo = null; prueba = null; portalALaTabla = null; soloDado = false;   // eran de la canción que se ha ido (y sus capas calladas, con ella)
      if (direccion > 0) energia = 0;
      else if (direccion < 0) energia = objetivoDeEnergia(estaPartida) * 0.5;
      colocarNivel(estaPartida.cancion, estaPartida.vuelta);
      invulnerableHasta = partida.ahora() + 1500;
    },
    puntos: () => puntos,
    resumen: () => (mejorDeLaPartida ? `mejor racha: ${mejorDeLaPartida}` : ''),
    marcador: () => `·   ${puntos} puntos${racha >= 5 ? `   ·   racha ${racha}` : ''}`,
    objetivo: () => {
      const destino = partida.destinoDelPortal();
      const portal = !destino ? '' : portalALaTabla ? `   ·   portal ${destino.icono} abierto: entra` : `   ·   portal ${destino.icono}: ${racha % ORBES_SEGUIDOS_PARA_EL_PORTAL()}/${ORBES_SEGUIDOS_PARA_EL_PORTAL()} orbes seguidos o una prueba`;
      return `canción siguiente: ${Math.floor(energia)}/${objetivoDeEnergia(partida)} de energía (orbes)${portal}`;
    },
    progreso: () => energia / objetivoDeEnergia(partida),
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      // Lo que dura compases (modo, prueba, cápsula) y lo que cambia con el compás.
      const relojDeMusica = musica.contexto.currentTime;
      if (modo && relojDeMusica >= modo.finEn) terminarModo(musica, true);
      if (prueba && relojDeMusica >= prueba.finEn) { prueba = null; estaPartida.rotulo('Se acabó el tiempo', 'otra prueba será', 1000); }
      if (capsula && relojDeMusica >= capsula.finEn) capsula = null;
      if (portalALaTabla && relojDeMusica >= portalALaTabla.finEn) portalALaTabla = null;
      const compas = composicion.compasActual();
      if (compas !== compasVisto) { const primera = compasVisto < 0; compasVisto = compas; if (!primera) alCambiarDeCompas(compas, estaPartida); }
      presenciaDeAgujeros += ((agujerosAbiertos ? 1 : 0) - presenciaDeAgujeros) * 0.1;
      for (const agujero of agujeros) agujero.brillo *= 0.92;
      cueva.x += (cueva.objetivoX - cueva.x) * 0.03;          // se desliza hacia el acorde nuevo
      // Dentro de la cueva, eco: se pide de compás en compás mientras se siga dentro.
      if (enLaCueva() && relojDeMusica >= ecoHasta - 0.05) {
        const hastaElCompas = Math.max(0.3, musica.proximoCompas() - relojDeMusica);
        musica.efecto('cueva', { ya: true, segundos: hastaElCompas });
        ecoHasta = relojDeMusica + hastaElCompas;
      }
      let ax = ((teclas.has('ArrowRight') || teclas.has('d')) - (teclas.has('ArrowLeft') || teclas.has('a'))) * ACELERACION;
      let ay = ((teclas.has('ArrowDown') || teclas.has('s')) - (teclas.has('ArrowUp') || teclas.has('w'))) * ACELERACION;
      if (destinoDelDedo) {
        const dx = destinoDelDedo.x - jugador.x, dy = destinoDelDedo.y - jugador.y, d = Math.hypot(dx, dy) || 1;
        ax += (dx / d) * ACELERACION * Math.min(1, d / 60); ay += (dy / d) * ACELERACION * Math.min(1, d / 60);
      }
      const delSensor = pilotoDeInclinacion || (inclinacion.viva ? inclinacion.vector() : null);
      if (delSensor) { ax += delSensor.x * ACELERACION; ay += delSensor.y * ACELERACION; }
      // Flechas, dedo y móvil a la vez no suman más empuje que una diagonal de flechas.
      const empuje = Math.hypot(ax, ay), empujeMaximo = ACELERACION * Math.SQRT2;
      if (empuje > empujeMaximo) { ax *= empujeMaximo / empuje; ay *= empujeMaximo / empuje; }
      jugador.vx = (jugador.vx + ax) * ROZAMIENTO; jugador.vy = (jugador.vy + ay) * ROZAMIENTO;
      const velocidad = Math.hypot(jugador.vx, jugador.vy);
      const tope = partida.ahora() < invulnerableHasta ? ACELERON : VELOCIDAD_MAXIMA;
      if (velocidad > tope) { jugador.vx *= tope / velocidad; jugador.vy *= tope / velocidad; }
      jugador.x += jugador.vx; jugador.y += jugador.vy;
      if (jugador.x < jugador.r || jugador.x > ANCHO - jugador.r) { jugador.vx *= -0.8; jugador.x = Math.min(ANCHO - jugador.r, Math.max(jugador.r, jugador.x)); }
      if (jugador.y < ARRIBA + jugador.r || jugador.y > ALTO - jugador.r) { jugador.vy *= -0.8; jugador.y = Math.min(ALTO - jugador.r, Math.max(ARRIBA + jugador.r, jugador.y)); }
      estela.push({ x: jugador.x, y: jugador.y }); if (estela.length > 14) estela.shift();
      for (const bumper of parachoques) {
        const dx = jugador.x - bumper.x, dy = jugador.y - bumper.y, d = Math.hypot(dx, dy) || 1, minimo = bumper.r + jugador.r;
        if (d >= minimo) continue;
        const nx = dx / d, ny = dy / d;
        jugador.x = bumper.x + nx * minimo; jugador.y = bumper.y + ny * minimo;
        const hacia = jugador.vx * nx + jugador.vy * ny;
        jugador.vx = (jugador.vx - 2 * hacia * nx) + nx * 4; jugador.vy = (jugador.vy - 2 * hacia * ny) + ny * 4;
        bumper.brillo = 1;
        // Parachoques encadenados (menos de un segundo y medio entre uno y otro): un arpegio que crece.
        cadenaDeParachoques = partida.ahora() - ultimoParachoquesEn < 1500 ? cadenaDeParachoques + 1 : 1;
        ultimoParachoquesEn = partida.ahora();
        if (cadenaDeParachoques >= 2) instrumentoDe(musica).arpegio('pulso', acordeSeguro(musica, 60).concat(acordeSeguro(musica, 72)).slice(0, Math.min(6, cadenaDeParachoques + 1)), { paso: 0.07, velocidad: 0.95 });
        if (musica.contexto.currentTime >= bumper.libreEn) {
          const programado = musica.efecto(bumper.efecto);
          if (programado) bumper.libreEn = programado.acaba;
          puntos += PUNTOS_POR_REBOTE;
          estaPartida.particulas.emitir(bumper.x + nx * bumper.r, bumper.y + ny * bumper.r, bumper.color, 12, 3);
          apuntarEnLaPrueba('parachoques', estaPartida);
        }
      }
      // Agujeros: el jugador entra por uno y sale por el otro con el mismo rumbo. No vuelve a entrar hasta haber salido del todo.
      if (agujeroDelQueSale >= 0 && Math.hypot(jugador.x - agujeros[agujeroDelQueSale].x, jugador.y - agujeros[agujeroDelQueSale].y) > RADIO_DE_AGUJERO + jugador.r) agujeroDelQueSale = -1;
      if (agujeroDelQueSale < 0 && presenciaDeAgujeros > 0.6) {
        const entrada = agujeros.findIndex((agujero) => Math.hypot(jugador.x - agujero.x, jugador.y - agujero.y) < RADIO_DE_AGUJERO);
        if (entrada >= 0) {
          const salida = agujeros[entrada ^ 1];
          estaPartida.particulas.emitir(jugador.x, jugador.y, color('--agujero'), 10, 2.4);
          jugador.x = salida.x; jugador.y = salida.y; estela.length = 0;
          agujeroDelQueSale = entrada ^ 1;
          agujeros[entrada].brillo = 1; salida.brillo = 1;
          invulnerableHasta = Math.max(invulnerableHasta, partida.ahora() + 350);
          estaPartida.particulas.emitir(salida.x, salida.y, color('--agujero'), 14, 3);
          musica.efecto('eco');
          apuntarEnLaPrueba('agujero', estaPartida);
        }
      }
      if (portalALaTabla && !estaPartida.cambiando && Math.hypot(portalALaTabla.x - jugador.x, portalALaTabla.y - jugador.y) < RADIO_DEL_PORTAL) {
        if (estaPartida.cruzarA(portalALaTabla.destino.clave)) return;
      }
      if (capsula && Math.hypot(capsula.x - jugador.x, capsula.y - jugador.y) < RADIO_DE_CAPSULA + jugador.r) {
        const tipo = capsula.tipo;
        estaPartida.particulas.emitir(capsula.x, capsula.y, MODOS[tipo].color, 18, 3.2); estaPartida.efectos.destello(MODOS[tipo].color, 0.5);
        capsula = null;
        empezarModo(tipo, estaPartida);
      }
      orbes = orbes.filter((orbe) => {
        if (Math.hypot(orbe.x - jugador.x, orbe.y - jugador.y) > orbe.r + jugador.r) return true;
        // Cada orbe es la siguiente nota de la melodía de la canción: recogerlos es tocarla.
        racha += 1;
        mejorDeLaPartida = Math.max(mejorDeLaPartida, racha);
        if (racha % ORBES_SEGUIDOS_PARA_EL_PORTAL() === 0) abrirElPortal(estaPartida);
        puntos += (1 + Math.floor(racha / 5)) * (enLaCueva() ? 2 : 1);
        energia = Math.min(objetivoDeEnergia(estaPartida), energia + 1);
        estaPartida.voz.nota(notaDeMelodia(musica, indiceDeNota).midi, { duracion: 0.6 }); estaPartida.voz.acierto();
        indiceDeNota += 1;
        estaPartida.particulas.emitir(orbe.x, orbe.y, color('--orbe'), 8 + Math.min(12, racha), 2);
        apuntarEnLaPrueba('orbes', estaPartida);
        return false;
      });
      reponerOrbes();
      distanciaMinima = Infinity;
      for (const sombra of sombras) {
        const dx = jugador.x - sombra.x, dy = jugador.y - sombra.y, distancia = Math.hypot(dx, dy) || 1;
        // En «solo batería» huyen (velocidad negativa) y en el valle casi se paran.
        const paso = sombra.velocidad * (modo ? MODOS[modo.tipo].sombras : 1);
        sombra.x = Math.max(sombra.r, Math.min(ANCHO - sombra.r, sombra.x + (dx / distancia) * paso));
        sombra.y = Math.max(ARRIBA + sombra.r, Math.min(ALTO - sombra.r, sombra.y + (dy / distancia) * paso));
        distanciaMinima = Math.min(distanciaMinima, distancia);
        if (distancia < sombra.r + jugador.r && modo && MODOS[modo.tipo].cazas) {
          // Cazada: vuelve a la esquina más lejana y da puntos.
          puntos += PUNTOS_POR_SOMBRA_CAZADA * (1 + estaPartida.vuelta);
          if (!soloDado && estaPartida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
          instrumentoDe(musica).tocar('bajo', acordeSeguro(musica, 36)[0], { duracion: 0.5, velocidad: 1 });
          estaPartida.particulas.emitir(sombra.x, sombra.y, MODOS[modo.tipo].color, 22, 4);
          estaPartida.sacudir(6);
          musica.efecto('eco');
          sombra.x = jugador.x < ANCHO / 2 ? ANCHO - 40 : 40; sombra.y = jugador.y < ALTO / 2 ? ALTO - 40 : ARRIBA + 40;
        } else if (distancia < sombra.r + jugador.r && partida.ahora() > invulnerableHasta) {
          racha = 0; partida.voz.fallo();
          energia -= ENERGIA_QUE_QUITA_UNA_SOMBRA;
          if (energia < 0) {
            energia = 0;
            if (!estaPartida.cambiando) estaPartida.retroceder('calma');
          }
          invulnerableHasta = partida.ahora() + 1500;
          estaPartida.sacudir(16);
          estaPartida.particulas.emitir(jugador.x, jugador.y, color('--combate'), 20, 4); estaPartida.efectos.destello(color('--combate'), 0.7); estaPartida.efectos.onda(jugador.x, jugador.y, color('--combate'), 200);
          musica.efecto('corte');
          sombra.x = jugador.x < ANCHO / 2 ? ANCHO - 40 : 40; sombra.y = jugador.y < ALTO / 2 ? ALTO - 40 : ARRIBA + 40;
        }
      }
      estado = distanciaMinima < DISTANCIA_DE_COMBATE ? 'combate' : distanciaMinima < DISTANCIA_DE_TENSION ? 'tension' : 'calma';
      musica.estado(modo && modo.tipo === 'valle' ? 'calma' : estado);     // en el valle la música se queda lejos
      if (energia >= objetivoDeEnergia(estaPartida) && !estaPartida.cambiando) {
        // Si la canción siguiente no se pudo descargar, se sigue en esta y se vuelve a intentar más tarde.
        estaPartida.avanzar(estado).then((cambio) => { if (!cambio) energia = objetivoDeEnergia(estaPartida) * 0.6; });
      }
    },
    dibujar(pincel, latido, estaPartida) {
      const tono = color(COLOR_DE_ESTADO[estado]);
      pincel.fillStyle = color('--panel'); pincel.fillRect(0, 0, ANCHO, ALTO);
      const pulso = estaPartida.musica && estaPartida.musica.sonando ? estaPartida.musica.pulso() : { tiempo: 1 };
      pincel.globalAlpha = (pulso.tiempo === 0 ? 0.16 : 0.08) * latido; pincel.fillStyle = tono; pincel.fillRect(0, 0, ANCHO, ALTO); pincel.globalAlpha = 1;
      for (const sombra of sombras) {
        pincel.globalAlpha = 0.07; pincel.fillStyle = tono;
        pincel.beginPath(); pincel.arc(sombra.x, sombra.y, DISTANCIA_DE_TENSION, 0, Math.PI * 2); pincel.fill();
        pincel.beginPath(); pincel.arc(sombra.x, sombra.y, DISTANCIA_DE_COMBATE, 0, Math.PI * 2); pincel.fill();
      }
      pincel.globalAlpha = 1;
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
      for (const bumper of parachoques) {
        const radio = bumper.r * (1 + 0.06 * latido) + bumper.brillo * 8;
        pincel.globalAlpha = 0.22 + 0.6 * bumper.brillo; pincel.fillStyle = bumper.color;
        pincel.beginPath(); pincel.arc(bumper.x, bumper.y, radio, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1; pincel.strokeStyle = bumper.color; pincel.lineWidth = 2;
        pincel.beginPath(); pincel.arc(bumper.x, bumper.y, radio, 0, Math.PI * 2); pincel.stroke();
        pincel.font = '22px system-ui'; pincel.fillText(bumper.icono, bumper.x, bumper.y + 1);
        pincel.font = '12px system-ui'; pincel.fillStyle = color('--tenue'); pincel.fillText(bumper.nombre, bumper.x, bumper.y + bumper.r + 14);
        bumper.brillo *= 0.92;
      }
      if (composicion.hay) {
        // La cueva: un círculo oscuro con ondas de eco que salen al pulso.
        const dentro = enLaCueva();
        pincel.globalAlpha = dentro ? 0.5 : 0.3; pincel.fillStyle = '#06070c';
        pincel.beginPath(); pincel.arc(cueva.x, cueva.y, RADIO_DE_CUEVA, 0, Math.PI * 2); pincel.fill();
        pincel.strokeStyle = color('--agujero'); pincel.lineWidth = 1.5;
        for (const onda of [0, 0.33, 0.66]) {
          const avance = ((1 - latido) + onda) % 1;
          pincel.globalAlpha = (1 - avance) * (dentro ? 0.6 : 0.3);
          pincel.beginPath(); pincel.arc(cueva.x, cueva.y, 12 + avance * (RADIO_DE_CUEVA - 12), 0, Math.PI * 2); pincel.stroke();
        }
        pincel.globalAlpha = dentro ? 0.9 : 0.45; pincel.font = '600 11px system-ui'; pincel.fillStyle = color('--agujero');
        pincel.fillText('cueva · ×2', cueva.x, cueva.y - RADIO_DE_CUEVA + 12);
        pincel.globalAlpha = 1;
      }
      // Agujeros: cerrados queda su sombra (se ve dónde se abrirán); abiertos, dos anillos que giran.
      const giro = performance.now() / 500;
      for (const agujero of agujeros) {
        pincel.globalAlpha = 0.3 + 0.6 * presenciaDeAgujeros; pincel.fillStyle = '#05060a';
        pincel.beginPath(); pincel.arc(agujero.x, agujero.y, RADIO_DE_AGUJERO * (0.4 + 0.6 * presenciaDeAgujeros), 0, Math.PI * 2); pincel.fill();
        if (presenciaDeAgujeros < 0.05) continue;
        pincel.globalAlpha = presenciaDeAgujeros * (0.6 + 0.4 * agujero.brillo); pincel.strokeStyle = color('--agujero'); pincel.lineWidth = 2.5 + 3 * agujero.brillo;
        pincel.beginPath(); pincel.arc(agujero.x, agujero.y, RADIO_DE_AGUJERO, giro, giro + Math.PI * 1.3); pincel.stroke();
        pincel.beginPath(); pincel.arc(agujero.x, agujero.y, RADIO_DE_AGUJERO * 0.55, -giro * 1.6, -giro * 1.6 + Math.PI); pincel.stroke();
      }
      pincel.globalAlpha = 1;
      if (capsula && estaPartida.musica) {
        const queda = (capsula.finEn - estaPartida.musica.contexto.currentTime) / (capsula.finEn - capsula.empezoEn);
        pincel.globalAlpha = queda < 0.3 && Math.floor(performance.now() / 120) % 2 ? 0.35 : 1;
        pincel.fillStyle = MODOS[capsula.tipo].color;
        pincel.beginPath(); pincel.roundRect(capsula.x - 18, capsula.y - 12, 36, 24, 12); pincel.fill();
        pincel.font = '15px system-ui'; pincel.fillStyle = '#111'; pincel.fillText(MODOS[capsula.tipo].icono, capsula.x, capsula.y + 1);
        pincel.globalAlpha = 1;
      }
      if (portalALaTabla && estaPartida.musica) {
        // El portal: un aro que gira, con lo que le queda. Parpadea al final.
        const queda = (portalALaTabla.finEn - estaPartida.musica.contexto.currentTime) / (portalALaTabla.finEn - portalALaTabla.empezoEn);
        const giroDelPortal = performance.now() / 260;
        pincel.globalAlpha = queda < 0.25 && Math.floor(performance.now() / 120) % 2 ? 0.3 : 0.28 + 0.2 * latido; pincel.fillStyle = COLOR_DEL_PORTAL;
        pincel.beginPath(); pincel.arc(portalALaTabla.x, portalALaTabla.y, RADIO_DEL_PORTAL, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 0.95; pincel.strokeStyle = COLOR_DEL_PORTAL; pincel.lineWidth = 4;
        pincel.beginPath(); pincel.arc(portalALaTabla.x, portalALaTabla.y, RADIO_DEL_PORTAL + 3 * latido, giroDelPortal, giroDelPortal + Math.PI * 2 * Math.max(0.05, queda)); pincel.stroke();
        pincel.font = '18px system-ui'; pincel.fillText(portalALaTabla.destino.icono, portalALaTabla.x, portalALaTabla.y + 1);
        pincel.font = '600 12px system-ui'; pincel.fillStyle = COLOR_DEL_PORTAL; pincel.fillText(`a ${portalALaTabla.destino.nombre}`, portalALaTabla.x, portalALaTabla.y + RADIO_DEL_PORTAL + 14);
        pincel.globalAlpha = 1;
      }
      pincel.fillStyle = color('--orbe');
      for (const orbe of orbes) { pincel.beginPath(); pincel.arc(orbe.x, orbe.y, orbe.r * (1 + 0.15 * latido), 0, Math.PI * 2); pincel.fill(); }
      // En «solo batería» las sombras se ven asustadas (del color del modo y parpadeando): se pueden tocar.
      const cazables = Boolean(modo && MODOS[modo.tipo].cazas);
      for (const sombra of sombras) {
        pincel.globalAlpha = cazables && Math.floor(performance.now() / 140) % 2 ? 0.55 : 1;
        pincel.fillStyle = cazables ? MODOS[modo.tipo].color : tono;
        pincel.beginPath(); pincel.arc(sombra.x, sombra.y, sombra.r, 0, Math.PI * 2); pincel.fill();
      }
      pincel.globalAlpha = 1;
      estela.forEach((punto, indice) => { pincel.globalAlpha = indice / estela.length * 0.35; pincel.fillStyle = color('--jugador'); pincel.beginPath(); pincel.arc(punto.x, punto.y, jugador.r * indice / estela.length, 0, Math.PI * 2); pincel.fill(); });
      pincel.globalAlpha = partida.ahora() < invulnerableHasta && Math.floor(partida.ahora() / 90) % 2 ? 0.4 : 1;
      pincel.fillStyle = color('--jugador'); pincel.beginPath(); pincel.arc(jugador.x, jugador.y, jugador.r, 0, Math.PI * 2); pincel.fill();
      pincel.globalAlpha = 1;
      // Recarga del acelerón: un arco alrededor del jugador.
      const musica = estaPartida.musica;
      if (musica && musica.sonando) {
        const falta = Math.max(0, aceleronListoEn - musica.contexto.currentTime) / RECARGA_DEL_ACELERON;
        pincel.strokeStyle = falta > 0 ? 'rgba(255,255,255,0.3)' : color('--jugador'); pincel.lineWidth = 2;
        pincel.beginPath(); pincel.arc(jugador.x, jugador.y, jugador.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - falta)); pincel.stroke();
      }
      pincel.textAlign = 'left'; pincel.textBaseline = 'alphabetic'; pincel.font = '600 13px system-ui'; pincel.fillStyle = tono;
      pincel.fillText(`${NOMBRE_DE_ESTADO[estado]}${Number.isFinite(distanciaMinima) ? ` · ${Math.round(distanciaMinima)} px` : ''}`, 12, ALTO - 12);
      // Bajo el marcador: el modo en curso (con lo que le queda) y la prueba (con lo que lleva).
      const relojDeMusica = musica ? musica.contexto.currentTime : 0;
      dibujarPlazos(pincel, ANCHO, 50,
        modo && { texto: `${MODOS[modo.tipo].nombre} · ${MODOS[modo.tipo].detalle}`, color: MODOS[modo.tipo].color, queda: (modo.finEn - relojDeMusica) / (MODOS[modo.tipo].compases * 240 / musica.manifiesto.tempo) },
        prueba && { texto: `PRUEBA · ${prueba.texto} · ${prueba.hecho}/${prueba.objetivo}`, color: color('--orbe'), queda: (prueba.finEn - relojDeMusica) / (prueba.finEn - prueba.empezoEn) });
    },
  });

  addEventListener('keydown', (evento) => {
    teclas.add(evento.key.length === 1 ? evento.key.toLowerCase() : evento.key);
    if (evento.key.startsWith('Arrow')) evento.preventDefault();
    if (evento.key === 'Shift' && partida.fase === 'jugando') acelerar(partida);
    if ((evento.key === 'n' || evento.key === 'N') && partida.fase === 'jugando') { inclinacion.calibrar(); partida.rotulo('Nivelada', 'así, como lo tienes, es plano', 1100); }
  });
  addEventListener('keyup', (evento) => teclas.delete(evento.key.length === 1 ? evento.key.toLowerCase() : evento.key));
  const aPosicion = (evento) => { const caja = lienzo.getBoundingClientRect(); return { x: (evento.clientX - caja.left) * (ANCHO / caja.width), y: (evento.clientY - caja.top) * (ALTO / caja.height) }; };
  lienzo.addEventListener('pointerdown', (evento) => { if (partida.fase === 'jugando') destinoDelDedo = aPosicion(evento); });
  lienzo.addEventListener('pointermove', (evento) => { if (destinoDelDedo || evento.buttons) destinoDelDedo = aPosicion(evento); });
  for (const suelta of ['pointerup', 'pointercancel']) addEventListener(suelta, () => { destinoDelDedo = null; });

  window.RaveroDemo = Object.freeze({
    // Para las pruebas: llenar o vaciar la energía de la canción.
    sumarEnergia(cantidad) { energia += Number(cantidad) || 0; },
    darModo: (tipo) => empezarModo(tipo, partida),
    empezarPrueba: (tipo) => empezarPrueba(partida, tipo),
    ponerJugador(x, y, vx, vy) { Object.assign(jugador, { x, y, vx, vy }); invulnerableHasta = partida.ahora() + 3000; },
    jugador: () => ({ x: Math.round(jugador.x), y: Math.round(jugador.y) }),
    campo: () => ({ cueva: { x: Math.round(cueva.x), y: Math.round(cueva.y) }, compas: composicion.compasActual(), flojos: [...composicion.flojos].sort((a, b) => a - b), xDelAcorde: Math.round(xDelAcorde()), agujeros: agujeros.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })), agujerosAbiertos, orbes: orbes.map((orbe) => Math.round(orbe.x)), capsula: capsula && capsula.tipo, sombras: sombras.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })) }),
    inclinar(x, y) { pilotoDeInclinacion = x === null || x === undefined ? null : { x: Number(x) || 0, y: Number(y) || 0 }; },
    sensorVivo: () => inclinacion.viva,
    abrirPortal: () => abrirElPortal(partida),
    portal: () => portalALaTabla && { x: Math.round(portalALaTabla.x), y: Math.round(portalALaTabla.y) },
    estado: () => ({ mundo: partida.mundo, fase: partida.fase, modo: modo && modo.tipo, prueba: prueba && `${prueba.tipo} ${prueba.hecho}/${prueba.objetivo}`, puntos, energia: Math.round(energia * 10) / 10, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando, sombras: sombras.length, estadoMusical: partida.musica && partida.musica.estadoActual }),
  });
})();
