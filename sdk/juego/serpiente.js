/**
 * SERPIENTE AL PULSO.
 *
 * EL PORTAL AL ROMPELADRILLOS (2026-10-01, a petición: «pasar por un portal de un juego a otro»). Al
 * superar una prueba, o cuando entra el segundo instrumento, aparece una casilla 🧱 durante cuatro
 * compases: pasar por ella lleva al otro juego, el rompeladrillos, con la misma canción sonando
 * (JuegosRavero: dos juegos, una partida) y los puntos puestos. Al volver, la banda está como se
 * dejó. Y la primera fruta dorada de cada canción da un solo de batería.
 */
(function () {
  'use strict';
  const { color, notaDeMelodia, bajoQueSuena, composicionDe, dentroDeCompases, dibujarPlazos } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const CELDA = 30, COLUMNAS = 26, FILAS = 16, ARRIBA = 40;   // la rejilla empieza bajo el marcador
  // La rejilla mide 780×480 y debajo va la línea del modo y la prueba. En otro lienzo (el del
  // rompeladrillos o el del viaje, más anchos y más bajos) se encoge lo justo para que quepa todo y
  // va centrada. `aLienzo` pasa un punto de la rejilla a píxeles del lienzo (para las partículas).
  const ALTO_DE_LOS_PLAZOS = 20;
  const ESCALA = Math.min(1, (lienzo.height - ARRIBA - ALTO_DE_LOS_PLAZOS) / (FILAS * CELDA));
  const DESVIO_X = Math.max(0, Math.round((lienzo.width - COLUMNAS * CELDA * ESCALA) / 2));
  const aLienzo = (xEnLaRejilla, yEnLaRejilla) => [DESVIO_X + xEnLaRejilla * ESCALA, ARRIBA + yEnLaRejilla * ESCALA];
  const COMPASES_QUE_DURA_EL_PORTAL = 4, CAPAS_PARA_EL_PORTAL = 2, COLOR_DEL_PORTAL = '#ff9f7f';
  const PREMIO_DEL_SOLO = 60;              // un solo de batería perfecto, en los puntos de este juego
  const ORDEN_DE_CAPAS = ['bajo', 'bateria', 'melodia'];     // la armonía suena desde el principio
  const FRUTAS_POR_CAPA = 3, FRUTAS_POR_NIVEL = 12;
  const COLA_DE_GIROS = 3;
  // SIN FIN (2026-09-30): chocar no acaba la partida. La serpiente vuelve a su tamaño, se cae el último
  // instrumento que entró y, si ya no quedaba ninguno, vuelve la canción anterior. Los bordes no matan:
  // se sale por un lado y se entra por el otro (con el dedo, morir contra el borde era lo normal).
  const MOVIMIENTOS_DE_RESPIRO = 4;        // tras un choque la serpiente espera unos pasos antes de andar
  const FRUTAS_AL_BAJAR = 6;               // al volver a la canción anterior se llega con dos instrumentos
  const DIRECCIONES = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
  // Muros por nivel (columna, fila, largo, horizontal).
  const MUROS_POR_NIVEL = [
    [],
    [[6, 4, 5, true], [15, 4, 5, true], [6, 11, 5, true], [15, 11, 5, true]],
    [[3, 3, 8, true], [15, 3, 8, true], [3, 12, 8, true], [15, 12, 8, true], [12, 5, 2, false], [12, 10, 2, false]],   // la fila 8 (donde reaparece la serpiente) queda libre
    [[12, 1, 5, false], [12, 10, 5, false], [2, 7, 7, true], [17, 7, 7, true]],
  ];

  // MÁS COSAS EN LA REJILLA, Y LAS PONE LA CANCIÓN (2026-09-30, a petición; como en rompeladrillos y corredor):
  //   · AGUJEROS: dos casillas emparejadas; la cabeza entra por una y sale por la otra. Se abren en
  //     los compases más flojos de la canción.
  //   · TRAMPOLÍN: una casilla que hace saltar tres más allá (por encima de muros y de la cola). Se
  //     pone en la columna del ACORDE y cambia de sitio cuando cambia el acorde.
  //   · CÁPSULAS: cada ocho compases aparece una, en la columna del acorde, y dura dos. Si lo que
  //     viene es fuerte, 🥁 (solo batería: cada fruta cuenta doble); si es flojo, 🌊 (valle: vas a
  //     la mitad de velocidad y lo atraviesas todo).
  //   · PRUEBAS: una cada vez que la canción da la vuelta. Superarla mete un instrumento de golpe.
  // Fijo por canción: dónde caben los agujeros entre sus muros y en qué fila va el trampolín.
  const MOBILIARIO = [
    { agujeros: [[6, 3], [19, 12]], filaDeTrampolin: 5 },
    { agujeros: [[12, 2], [12, 13]], filaDeTrampolin: 8 },
    { agujeros: [[1, 1], [24, 14]], filaDeTrampolin: 8 },
    { agujeros: [[5, 3], [20, 12]], filaDeTrampolin: 9 },
  ];
  const SALTOS_DE_TRAMPOLIN = [3, 4, 2];   // casillas; si en la primera hay algo, prueba las otras
  const COMPASES_ENTRE_CAPSULAS = 8, COMPASES_QUE_DURA_UNA_CAPSULA = 2;
  const ENERGIA_FUERTE = 0.66, ENERGIA_FLOJA = 0.34;
  const MODOS = {
    rompe: { icono: '🥁', color: '#ff9f7f', nombre: 'SOLO BATERÍA', detalle: 'cada fruta cuenta doble', compases: 4, capasCalladas: ['armonia', 'bajo', 'melodia'], frutas: 2 },
    valle: { icono: '🌊', color: '#7fb8ff', nombre: 'VALLE', detalle: 'vas despacio y lo atraviesas todo', compases: 2, capasCalladas: ['bateria'], frutas: 1, lento: true, fantasma: true },
  };
  const PRUEBAS = {
    frutas: { texto: (objetivo) => `come ${objetivo} frutas`, objetivo: 4, compases: 6 },
    agujero: { texto: (objetivo) => `cruza ${objetivo} agujeros`, objetivo: 2, compases: 8 },
    trampolin: { texto: (objetivo) => `salta ${objetivo} veces en el trampolín`, objetivo: 2, compases: 8 },
  };
  const PUNTOS_POR_PRUEBA = 250;
  // LA CUEVA: un rectángulo de 5×3 casillas que sigue al acorde (como el trampolín, en otra franja).
  // Con la cabeza dentro la música suena con eco de cueva y cada fruta vale el doble.
  const ANCHO_DE_CUEVA = 5, ALTO_DE_CUEVA = 3;

  // INCLINAR EL MÓVIL (2026-09-30, a petición): la serpiente gira hacia donde rodaría una bola. Con el
  // móvil plano sigue recta. Para cambiar de eje la inclinación nueva tiene que ganar con claridad a
  // la del eje que lleva: en diagonal no baila entre dos rumbos.
  const inclinacion = MovilRavero.crearInclinacion();
  const INCLINACION_PARA_GIRAR = 0.3, VENTAJA_PARA_CAMBIAR_DE_EJE = 1.25;

  let serpiente = [], direccion = [1, 0], giros = [];
  let muros = new Set(), fruta = null, dorada = null;
  let frutasDelNivel = 0, indiceDeNota = 0, puntos = 0, ultimoMovimiento = -1, respiro = 0;
  const clave = (x, y) => `${x},${y}`;
  const misma = (celda, otra) => Boolean(celda && otra) && celda[0] === otra[0] && celda[1] === otra[1];
  let composicion = composicionDe(null), compasVisto = -1;
  let agujeros = [], agujerosAbiertos = false, presenciaDeAgujeros = 0;
  let trampolin = null, filaDeTrampolin = 8, brilloDeTrampolin = 0, raizDelTrampolin = -1;
  let capsula = null;                      // { celda, tipo, empezoEn, finEn }
  let cueva = null, ecoHasta = 0;          // cueva: [columna, fila] de su esquina; ecoHasta: hasta cuándo dura el eco pedido (tiempo de la música)
  let portal = null;                       // { celda, empezoEn, finEn }: la casilla que lleva al rompeladrillos
  let soloDado = false, nivelPreparado = -1;   // el solo, uno por canción; de qué canción es la rejilla que hay puesta
  let modo = null, prueba = null;          // { tipo, finEn } · { tipo, texto, objetivo, hecho, empezoEn, finEn }

  function capasAbiertas() { return Math.min(ORDEN_DE_CAPAS.length, Math.floor(frutasDelNivel / FRUTAS_POR_CAPA)); }
  // Lo que suena: los instrumentos ya ganados y, por encima, lo que calle el modo en curso.
  function aplicarCapas(musica) {
    ORDEN_DE_CAPAS.forEach((capa, indice) => musica.fijarCapa(capa, indice < capasAbiertas() ? null : 0));
    musica.fijarCapa('armonia', null);
    if (!modo) return;
    if (modo.tipo === 'rompe') musica.fijarCapa('bateria', null);     // «solo batería»: suena aunque aún no se hubiera ganado
    for (const capa of MODOS[modo.tipo].capasCalladas) musica.fijarCapa(capa, 0);
  }

  function abrirElPortal(partida) {
    const destino = partida.destinoDelPortal();
    if (portal || !destino) return;
    const musica = partida.musica;
    portal = { celda: celdaLibre(), destino, empezoEn: musica.contexto.currentTime, finEn: dentroDeCompases(musica, COMPASES_QUE_DURA_EL_PORTAL) };
  }

  function terminarModo(musica, conVuelta) {
    if (!modo) return;
    const eraValle = modo.tipo === 'valle';
    modo = null;
    aplicarCapas(musica);
    musica.estado('combate');
    if (conVuelta && eraValle) musica.efecto('impacto', { ya: true });   // del valle se sale de golpe
  }
  function empezarModo(tipo, partida) {
    const musica = partida.musica;
    modo = { tipo, finEn: dentroDeCompases(musica, MODOS[tipo].compases) };
    aplicarCapas(musica);
    if (tipo === 'valle') musica.estado('calma'); else { musica.estado('combate'); musica.efecto('corte'); }
    partida.rotulo(MODOS[tipo].nombre, MODOS[tipo].detalle, 1300);
  }

  function empezarPrueba(partida, tipoPedido) {
    const posibles = Object.keys(PRUEBAS).filter((tipo) => (tipo !== 'agujero' || (agujeros.length && composicion.hay)) && (tipo !== 'trampolin' || composicion.hay));
    const tipo = tipoPedido || posibles[Math.floor(Math.random() * posibles.length)];
    const musica = partida.musica;
    prueba = { tipo, texto: PRUEBAS[tipo].texto(PRUEBAS[tipo].objetivo), objetivo: PRUEBAS[tipo].objetivo, hecho: 0, empezoEn: musica.contexto.currentTime, finEn: dentroDeCompases(musica, PRUEBAS[tipo].compases) };
    partida.rotulo('¡Prueba!', prueba.texto, 1400);
    musica.efecto('eco');
  }
  // Algo que cuenta para la prueba en curso acaba de pasar. Superarla mete un instrumento de golpe.
  function apuntarEnLaPrueba(tipo, partida) {
    if (!prueba || prueba.tipo !== tipo) return;
    prueba.hecho += 1;
    if (prueba.hecho < prueba.objetivo) return;
    prueba = null;
    const premio = PUNTOS_POR_PRUEBA * (1 + partida.vuelta);
    puntos += premio;
    const abiertasAntes = capasAbiertas();
    frutasDelNivel = Math.min(FRUTAS_POR_NIVEL - 1, frutasDelNivel + FRUTAS_POR_CAPA);
    aplicarCapas(partida.musica);
    partida.musica.efecto('impacto', { ya: true });
    partida.sacudir(10);
    abrirElPortal(partida);
    partida.rotulo('¡Prueba superada!', `+${premio}${capasAbiertas() > abiertasAntes ? ` · entra ${ORDEN_DE_CAPAS[capasAbiertas() - 1]}` : ''}`, 1600);
  }

  const enLaCueva = (celda) => Boolean(cueva && celda) && celda[0] >= cueva[0] && celda[0] < cueva[0] + ANCHO_DE_CUEVA && celda[1] >= cueva[1] && celda[1] < cueva[1] + ALTO_DE_CUEVA;
  const enElCuerpo = (celda) => serpiente.some((segmento) => misma(segmento, celda));
  const enElMobiliario = (celda) => Boolean(portal && misma(portal.celda, celda)) || misma(celda, trampolin) || agujeros.some((agujero) => misma(agujero, celda)) || Boolean(capsula && misma(capsula.celda, celda));
  // La casilla libre de una fila más cercana a una columna (para lo que se coloca «donde cae el acorde»).
  function casillaCercaDe(columna, fila) {
    for (let desvio = 0; desvio < COLUMNAS; desvio += 1) {
      for (const lado of [1, -1]) {
        const celda = [((columna + desvio * lado) % COLUMNAS + COLUMNAS) % COLUMNAS, fila];
        if (!muros.has(clave(...celda)) && !enElCuerpo(celda) && !misma(celda, fruta) && !enElMobiliario(celda) && !(dorada && misma(dorada.celda, celda))) return celda;
      }
    }
    return null;
  }
  const columnaDelAcorde = (compas) => (composicion.hay ? 6 + Math.round(composicion.raiz[compas] * 17) : Math.floor(COLUMNAS / 2));

  // La canción entra en otro compás (o se acaba de montar el nivel: `alMontar`).
  function alCambiarDeCompas(compas, partida, alMontar) {
    agujerosAbiertos = !composicion.hay || composicion.flojos.has(compas);
    const raiz = composicion.hay ? composicion.raiz[compas] : 0;
    if (composicion.hay && (alMontar || raiz !== raizDelTrampolin || !trampolin)) {
      raizDelTrampolin = raiz;
      trampolin = null;
      trampolin = casillaCercaDe(columnaDelAcorde(compas), filaDeTrampolin);
    }
    if (composicion.hay) {
      const columna = Math.max(0, Math.min(COLUMNAS - ANCHO_DE_CUEVA, columnaDelAcorde(compas) - 2));
      cueva = [columna, (filaDeTrampolin + 4) % (FILAS - ALTO_DE_CUEVA)];
    } else cueva = null;
    if (alMontar || !composicion.hay || partida.cambiando) return;
    if (compas % COMPASES_ENTRE_CAPSULAS === 0 && !capsula && !modo) {
      const viene = composicion.viene(compas + 1, 2);
      const celda = casillaCercaDe(columnaDelAcorde(compas), (filaDeTrampolin + 4 + Math.floor(Math.random() * 6)) % FILAS);
      if (celda) capsula = { celda, tipo: viene >= ENERGIA_FUERTE ? 'rompe' : viene <= ENERGIA_FLOJA ? 'valle' : (compas ? 'valle' : 'rompe'), empezoEn: partida.musica.contexto.currentTime, finEn: dentroDeCompases(partida.musica, COMPASES_QUE_DURA_UNA_CAPSULA) };
    }
    if (compas === 0 && !prueba) empezarPrueba(partida);
  }

  function celdaLibre() {
    const ocupadas = new Set(serpiente.map(([x, y]) => clave(x, y)));
    let celda, intentos = 0;
    do { celda = [Math.floor(Math.random() * COLUMNAS), Math.floor(Math.random() * FILAS)]; intentos += 1; }
    while (intentos < 500 && (ocupadas.has(clave(...celda)) || muros.has(clave(...celda)) || (fruta && clave(...fruta) === clave(...celda)) || (dorada && clave(...dorada.celda) === clave(...celda)) || enElMobiliario(celda)));
    return celda;
  }

  function recolocarSerpiente() {
    serpiente = [[4, 8], [3, 8], [2, 8]];
    direccion = [1, 0]; giros = [];
    respiro = MOVIMIENTOS_DE_RESPIRO;
    if (fruta && serpiente.some(([x, y]) => x === fruta[0] && y === fruta[1])) { fruta = null; fruta = celdaLibre(); }
  }

  function prepararNivel(nivel) {
    nivelPreparado = nivel; portal = null;
    muros = new Set();
    for (const [columna, fila, largo, horizontal] of MUROS_POR_NIVEL[nivel % MUROS_POR_NIVEL.length]) {      // con más canciones que laberintos, dan la vuelta
      for (let i = 0; i < largo; i += 1) muros.add(horizontal ? clave(columna + i, fila) : clave(columna, fila + i));
    }
    frutasDelNivel = 0; dorada = null; fruta = null;
    recolocarSerpiente();
    const mobiliario = MOBILIARIO[nivel % MOBILIARIO.length];
    agujeros = mobiliario.agujeros.map(([x, y]) => [x, y]);
    filaDeTrampolin = mobiliario.filaDeTrampolin;
    trampolin = null; capsula = null; modo = null; prueba = null; raizDelTrampolin = -1; compasVisto = -1;
    composicion = composicionDe(partida.musica);
    alCambiarDeCompas(composicion.compasActual(), partida, true);
    presenciaDeAgujeros = agujerosAbiertos ? 1 : 0;
    fruta = celdaLibre();
    ultimoMovimiento = -1;
  }

  // Casillas por semicorchea: corcheas al principio, semicorcheas después; a tempos rápidos, corcheas.
  function pasosPorMovimiento(partida) {
    // La primera mitad de la escalera va a corcheas; la segunda, a semicorcheas (y en la segunda vuelta, todas).
    const porNivel = partida.vuelta > 0 || partida.cancion >= partida.niveles.niveles.length / 2 ? 1 : 2;
    const pasos = partida.musica.manifiesto.tempo > 150 ? Math.max(2, porNivel) : porNivel;
    return modo && MODOS[modo.tipo].lento ? pasos * 2 : pasos;      // en el valle, a la mitad
  }

  function girar(nueva) {
    const ultima = giros.length ? giros[giros.length - 1] : direccion;
    if ((nueva[0] === -ultima[0] && nueva[1] === -ultima[1]) || (nueva[0] === ultima[0] && nueva[1] === ultima[1])) return;
    if (giros.length < COLA_DE_GIROS) giros.push(nueva);
  }

  function girarSegunLaInclinacion() {
    if (!inclinacion.viva || giros.length) return;
    const { x, y } = inclinacion.vector();
    const vaEnHorizontal = direccion[0] !== 0;
    // Lo que tira del eje que ya lleva no cuenta para girar; lo del otro eje, sí, si gana con ventaja.
    const tiron = vaEnHorizontal ? y : x, delMismoEje = vaEnHorizontal ? x : y;
    if (Math.abs(tiron) < INCLINACION_PARA_GIRAR || Math.abs(tiron) < Math.abs(delMismoEje) * VENTAJA_PARA_CAMBIAR_DE_EJE) return;
    girar(vaEnHorizontal ? [0, Math.sign(tiron)] : [Math.sign(tiron), 0]);
  }

  function comer(partida, esDorada) {
    const musica = partida.musica;
    const nota = notaDeMelodia(musica, indiceDeNota);
    indiceDeNota += 1;
    if (esDorada) instrumentoDe(musica).tocar('campana', nota.midi + 12, { duracion: 0.8, velocidad: 0.95 });
    else partida.voz.nota(nota.midi, { duracion: 0.4 });
    partida.voz.acierto();
    if (esDorada) instrumentoDe(musica).arpegio('campana', acordeSeguro(musica, 72), { en: musica.contexto.currentTime + 0.1, paso: 0.08, velocidad: 0.6 });
    const [x, y] = serpiente[0];
    partida.particulas.emitir(...aLienzo(x * CELDA + CELDA / 2, y * CELDA + CELDA / 2), color(esDorada ? '--dorada' : '--fruta'), esDorada ? 22 : 10, esDorada ? 4 : 2.5); if (esDorada) partida.efectos.onda(...aLienzo(x * CELDA + CELDA / 2, y * CELDA + CELDA / 2), color('--dorada'), 120);
    if (esDorada) {
      puntos += 5 * (1 + partida.cancion + partida.vuelta);
      musica.efecto('barrido');
      partida.rotulo('¡dorada!', '', 900);
      if (!soloDado && partida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
      return;
    }
    const abiertasAntes = capasAbiertas();
    const cuenta = modo ? MODOS[modo.tipo].frutas : 1;          // en «solo batería» cada fruta cuenta doble
    frutasDelNivel += cuenta; puntos += (1 + partida.cancion + partida.vuelta) * cuenta * (enLaCueva(serpiente[0]) ? 2 : 1);
    apuntarEnLaPrueba('frutas', partida);
    if (capasAbiertas() > abiertasAntes) {
      aplicarCapas(musica);
      musica.efecto('subida');
      // El instrumento que entra se anuncia con el acorde que suena, sostenido.
      instrumentoDe(musica).acorde('colchon', acordeSeguro(musica, 48), { duracion: 1.6, velocidad: 0.85 });
      partida.rotulo(`+ ${ORDEN_DE_CAPAS[capasAbiertas() - 1]}`, 'entra otro instrumento', 1300);
      if (capasAbiertas() === CAPAS_PARA_EL_PORTAL) abrirElPortal(partida);
    }
    fruta = celdaLibre();
    // Una dorada cada cuatro frutas (a la 2ª, la 6ª, la 10ª…), también si se cuentan de dos en dos.
    const tocaDorada = Math.floor((frutasDelNivel + 2) / 4) > Math.floor((frutasDelNivel - cuenta + 2) / 4);
    if (tocaDorada && !dorada) dorada = { celda: celdaLibre(), hasta: partida.ahora() + 6000 };
    // La banda entera: la canción siguiente. Se sigue jugando mientras entra, en su compás.
    if (frutasDelNivel >= FRUTAS_POR_NIVEL && !partida.cambiando) {
      partida.avanzar('combate').then((cambio) => { if (!cambio) frutasDelNivel = FRUTAS_POR_NIVEL - FRUTAS_POR_CAPA; });
    }
  }

  function chocar(partida) {
    partida.voz.fallo();
    const musica = partida.musica;
    const abiertas = capasAbiertas();
    partida.sacudir(16);
    partida.particulas.emitir(...aLienzo(serpiente[0][0] * CELDA + CELDA / 2, serpiente[0][1] * CELDA + CELDA / 2), color('--fallo'), 24, 4);
    musica.efecto('corte');
    if (abiertas === 0 && partida.cancion > 0 && !partida.cambiando) partida.retroceder('combate');
    else partida.rotulo(abiertas ? `− ${ORDEN_DE_CAPAS[abiertas - 1]}` : 'otra vez', abiertas ? 'se cae un instrumento' : '', 1300);
    frutasDelNivel = Math.max(0, (abiertas - 1) * FRUTAS_POR_CAPA);
    aplicarCapas(musica);
    dorada = null;
    recolocarSerpiente();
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
  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'serpiente',
    icono: '🐍', nombreCorto: 'la serpiente',   // con lo que otro juego rotula el portal que trae aquí
    titulo: 'Serpiente al pulso',
    lema: 'Cada fruta suma música',
    instrucciones: [
      'Se mueve al ritmo. Cada fruta toca una nota y cada tres entra un instrumento. Los bordes se cruzan.',
      'Banda entera: canción siguiente. Si chocas se cae un instrumento; sin ninguno, la anterior.',
      'La cueva vale ×2 y las cápsulas (🥁, 🌊) cambian la música unos compases.',
      'Portal a otro juego: con el segundo instrumento o una prueba aparece su casilla, pasa por ella. La primera fruta dorada da un solo de batería.',
    ],
    estadoInicial: 'combate',
    controles: [{ texto: 'nivelar', tecla: 'n' }],
    empezar(estaPartida) {
      puntos = 0; indiceDeNota = 0; soloDado = false;
      prepararNivel(0);
      aplicarCapas(estaPartida.musica);
      // Dentro del toque que empieza la partida: el iPhone solo da el permiso de sensores así.
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.calibrar(); });
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Se llega de otro juego (el rompeladrillos, un solo, la llave): la misma canción y los puntos que
    // se traían. Si la rejilla que hay es de esta canción, la banda sigue como se dejó.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      if (nivelPreparado !== estaPartida.cancion) prepararNivel(estaPartida.cancion);
      else {
        modo = null; prueba = null; capsula = null; portal = null; dorada = null;
        composicion = composicionDe(estaPartida.musica); compasVisto = -1; ultimoMovimiento = -1;
        recolocarSerpiente();
      }
      aplicarCapas(estaPartida.musica);
      inclinacion.calibrar();
      // Si la llave del eco falló, el portal vuelve a abrirse: lo ganado no se pierde por una nota mal.
      if (equipaje.desde === 'eco') abrirElPortal(estaPartida);
    },
    // Se sale a otro juego: los instrumentos que este callaba vuelven a ser de la canción.
    alSalirDelMundo(estaPartida) {
      modo = null; prueba = null; capsula = null; portal = null;
      for (const capa of [...ORDEN_DE_CAPAS, 'armonia']) estaPartida.musica.fijarCapa(capa, null);
    },
    // La canción nueva ya suena: sus muros, y la banda por armar (o a medias, si se ha bajado).
    alCambiarDeCancion(estaPartida, direccion) {
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      soloDado = false;
      prepararNivel(estaPartida.cancion);
      if (direccion < 0) frutasDelNivel = FRUTAS_AL_BAJAR;
      aplicarCapas(estaPartida.musica);
    },
    puntos: () => puntos,
    marcador: () => `·   ${puntos} puntos   ·   suena: ${['armonía', ...ORDEN_DE_CAPAS.slice(0, capasAbiertas())].join(' + ')}`,
    progreso: () => frutasDelNivel / FRUTAS_POR_NIVEL,
    objetivo: () => {
      const destino = partida.destinoDelPortal();
      const textoDelPortal = !destino ? '' : portal ? `   ·   portal ${destino.icono} abierto: ve a la casilla` : `   ·   portal ${destino.icono}: con ${CAPAS_PARA_EL_PORTAL} instrumentos (${Math.min(capasAbiertas(), CAPAS_PARA_EL_PORTAL)}/${CAPAS_PARA_EL_PORTAL})`;
      return `canción siguiente: ${frutasDelNivel}/${FRUTAS_POR_NIVEL} frutas${textoDelPortal}`;
    },
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      if (dorada && estaPartida.ahora() > dorada.hasta) dorada = null;
      girarSegunLaInclinacion();
      // Lo que dura compases (modo, prueba, cápsula) y lo que cambia con el compás.
      const relojDeMusica = musica.contexto.currentTime;
      if (modo && relojDeMusica >= modo.finEn) terminarModo(musica, true);
      if (prueba && relojDeMusica >= prueba.finEn) { prueba = null; estaPartida.rotulo('Se acabó el tiempo', 'otra prueba será', 1000); }
      if (capsula && relojDeMusica >= capsula.finEn) capsula = null;
      if (portal && relojDeMusica >= portal.finEn) portal = null;
      const compas = composicion.compasActual();
      if (compas !== compasVisto) { const primera = compasVisto < 0; compasVisto = compas; alCambiarDeCompas(compas, estaPartida, primera); }
      presenciaDeAgujeros += ((agujerosAbiertos ? 1 : 0) - presenciaDeAgujeros) * 0.1;
      brilloDeTrampolin *= 0.9;
      const { paso, vuelta } = musica.tiempoEnBucle();
      const movimiento = Math.floor((vuelta * musica.manifiesto.compasesDelBucle * 16 + paso) / pasosPorMovimiento(estaPartida));
      if (movimiento === ultimoMovimiento) return;
      ultimoMovimiento = movimiento;
      if (respiro > 0) { respiro -= 1; return; }
      if (giros.length) direccion = giros.shift();
      // Los bordes se cruzan: se sale por un lado y se entra por el otro.
      const dentro = ([x, y]) => [((x % COLUMNAS) + COLUMNAS) % COLUMNAS, ((y % FILAS) + FILAS) % FILAS];
      const fantasma = Boolean(modo && MODOS[modo.tipo].fantasma);       // en el valle no choca con nada
      const ocupada = (celda) => muros.has(clave(...celda)) || serpiente.slice(0, -1).some((segmento) => misma(segmento, celda));
      let cabeza = dentro([serpiente[0][0] + direccion[0], serpiente[0][1] + direccion[1]]);
      if (misma(cabeza, trampolin)) {
        // Salta por encima de lo que haya y cae tres casillas más allá (o donde quepa).
        for (const casillas of SALTOS_DE_TRAMPOLIN) {
          const caida = dentro([trampolin[0] + direccion[0] * casillas, trampolin[1] + direccion[1] * casillas]);
          if (!fantasma && ocupada(caida)) continue;
          cabeza = caida; brilloDeTrampolin = 1;
          const notaDelBajo = bajoQueSuena(musica);
          if (notaDelBajo !== null) instrumentoDe(musica).tocar('campana', notaDelBajo + 31, { duracion: 0.6, velocidad: 0.95 });   // la quinta del acorde
          estaPartida.particulas.emitir(...aLienzo(trampolin[0] * CELDA + CELDA / 2, trampolin[1] * CELDA + CELDA / 2), color('--trampolin'), 12, 3);
          apuntarEnLaPrueba('trampolin', estaPartida);
          break;
        }
      } else if (agujerosAbiertos) {
        const entrada = agujeros.findIndex((agujero) => misma(agujero, cabeza));
        if (entrada >= 0) {
          estaPartida.particulas.emitir(...aLienzo(cabeza[0] * CELDA + CELDA / 2, cabeza[1] * CELDA + CELDA / 2), color('--agujero'), 10, 2.4);
          cabeza = [...agujeros[entrada ^ 1]];                  // sale por su pareja, con el mismo rumbo
          estaPartida.particulas.emitir(...aLienzo(cabeza[0] * CELDA + CELDA / 2, cabeza[1] * CELDA + CELDA / 2), color('--agujero'), 14, 3);
          musica.efecto('eco');
          apuntarEnLaPrueba('agujero', estaPartida);
        }
      }
      if (!fantasma && ocupada(cabeza)) { chocar(estaPartida); return; }
      if (portal && misma(cabeza, portal.celda) && !estaPartida.cambiando && estaPartida.cruzarA(portal.destino.clave)) return;
      serpiente.unshift(cabeza);
      // En la cueva, eco: se pide de compás en compás mientras la cabeza siga dentro.
      if (enLaCueva(cabeza) && relojDeMusica >= ecoHasta - 0.05) {
        const hastaElCompas = musica.proximoCompas() - relojDeMusica;
        musica.efecto('cueva', { ya: true, segundos: Math.max(0.3, hastaElCompas) });
        ecoHasta = relojDeMusica + Math.max(0.3, hastaElCompas);
      }
      if (capsula && misma(cabeza, capsula.celda)) {
        const tipo = capsula.tipo;
        capsula = null;
        estaPartida.particulas.emitir(...aLienzo(cabeza[0] * CELDA + CELDA / 2, cabeza[1] * CELDA + CELDA / 2), MODOS[tipo].color, 18, 3.2); estaPartida.efectos.destello(MODOS[tipo].color, 0.5);
        empezarModo(tipo, estaPartida);
      }
      if (dorada && clave(...cabeza) === clave(...dorada.celda)) { dorada = null; comer(estaPartida, true); serpiente.pop(); }
      else if (clave(...cabeza) === clave(...fruta)) comer(estaPartida, false);
      else serpiente.pop();
    },
    dibujar(pincel, latido) {
      const ancho = lienzo.width, alto = lienzo.height;
      pincel.fillStyle = color('--panel'); pincel.fillRect(0, 0, ancho, alto);
      pincel.save(); pincel.translate(DESVIO_X, ARRIBA); pincel.scale(ESCALA, ESCALA); pincel.translate(0, -ARRIBA);
      // La rejilla late con el pulso.
      pincel.strokeStyle = `rgba(143, 227, 161, ${0.05 + 0.1 * latido})`; pincel.lineWidth = 1;
      for (let x = 0; x <= COLUMNAS; x += 1) { pincel.beginPath(); pincel.moveTo(x * CELDA, ARRIBA); pincel.lineTo(x * CELDA, ARRIBA + FILAS * CELDA); pincel.stroke(); }
      for (let y = 0; y <= FILAS; y += 1) { pincel.beginPath(); pincel.moveTo(0, ARRIBA + y * CELDA); pincel.lineTo(COLUMNAS * CELDA, ARRIBA + y * CELDA); pincel.stroke(); }
      pincel.fillStyle = color('--muro');
      for (const celda of muros) { const [x, y] = celda.split(',').map(Number); pincel.fillRect(x * CELDA + 1, ARRIBA + y * CELDA + 1, CELDA - 2, CELDA - 2); }
      const centro = ([x, y]) => [x * CELDA + CELDA / 2, ARRIBA + y * CELDA + CELDA / 2];
      // Agujeros: cerrados queda su sombra (se ve dónde se abrirán); abiertos, dos anillos que giran.
      const giro = performance.now() / 500;
      for (const agujero of agujeros) {
        const [cx, cy] = centro(agujero);
        pincel.globalAlpha = 0.3 + 0.6 * presenciaDeAgujeros; pincel.fillStyle = '#05060a';
        pincel.beginPath(); pincel.arc(cx, cy, CELDA * (0.2 + 0.26 * presenciaDeAgujeros), 0, Math.PI * 2); pincel.fill();
        if (presenciaDeAgujeros < 0.05) continue;
        pincel.globalAlpha = presenciaDeAgujeros; pincel.strokeStyle = color('--agujero'); pincel.lineWidth = 2.5;
        pincel.beginPath(); pincel.arc(cx, cy, CELDA * 0.46, giro, giro + Math.PI * 1.3); pincel.stroke();
        pincel.beginPath(); pincel.arc(cx, cy, CELDA * 0.25, -giro * 1.6, -giro * 1.6 + Math.PI); pincel.stroke();
      }
      pincel.globalAlpha = 1;
      if (cueva) {
        // La cueva: un hueco oscuro con ondas de eco que salen del centro al pulso.
        const x = cueva[0] * CELDA, y = ARRIBA + cueva[1] * CELDA, ancho = ANCHO_DE_CUEVA * CELDA, alto = ALTO_DE_CUEVA * CELDA;
        const dentro = enLaCueva(serpiente[0]);
        pincel.globalAlpha = dentro ? 0.55 : 0.35; pincel.fillStyle = '#06070c';
        pincel.beginPath(); pincel.roundRect(x + 2, y + 2, ancho - 4, alto - 4, 14); pincel.fill();
        pincel.strokeStyle = color('--agujero'); pincel.lineWidth = 1.5;
        for (const onda of [0, 0.33, 0.66]) {
          const avance = ((1 - latido) + onda) % 1;
          pincel.globalAlpha = (1 - avance) * (dentro ? 0.6 : 0.3);
          pincel.beginPath(); pincel.ellipse(x + ancho / 2, y + alto / 2, 10 + avance * (ancho / 2 - 10), 6 + avance * (alto / 2 - 6), 0, 0, Math.PI * 2); pincel.stroke();
        }
        pincel.globalAlpha = dentro ? 0.9 : 0.45; pincel.font = '600 11px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.fillStyle = color('--agujero');
        pincel.fillText('cueva · ×2', x + ancho / 2, y + 9);
        pincel.globalAlpha = 1;
      }
      if (trampolin) {
        const [cx, cy] = centro(trampolin);
        pincel.globalAlpha = 0.25 + 0.6 * brilloDeTrampolin + 0.15 * latido; pincel.fillStyle = color('--trampolin');
        pincel.beginPath(); pincel.roundRect(cx - CELDA / 2 + 2, cy - CELDA / 2 + 2, CELDA - 4, CELDA - 4, 7); pincel.fill();
        pincel.globalAlpha = 1; pincel.strokeStyle = color('--trampolin'); pincel.lineWidth = 2.5; pincel.lineJoin = 'round';
        for (const desvio of [-4, 4]) { pincel.beginPath(); pincel.moveTo(cx - 7, cy + desvio + 3); pincel.lineTo(cx, cy + desvio - 4); pincel.lineTo(cx + 7, cy + desvio + 3); pincel.stroke(); }
      }
      if (capsula && partida.musica) {
        // La cápsula parpadea cuando se le acaba el tiempo.
        const queda = (capsula.finEn - partida.musica.contexto.currentTime) / (capsula.finEn - capsula.empezoEn);
        const [cx, cy] = centro(capsula.celda);
        pincel.globalAlpha = queda < 0.3 && Math.floor(performance.now() / 120) % 2 ? 0.35 : 1;
        pincel.fillStyle = MODOS[capsula.tipo].color;
        pincel.beginPath(); pincel.roundRect(cx - CELDA / 2 + 1, cy - 10, CELDA - 2, 20, 10); pincel.fill();
        pincel.font = '14px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.fillStyle = '#111';
        pincel.fillText(MODOS[capsula.tipo].icono, cx, cy + 1);
        pincel.globalAlpha = 1;
      }
      if (fruta) { const [cx, cy] = centro(fruta); pincel.fillStyle = color('--fruta'); pincel.beginPath(); pincel.arc(cx, cy, CELDA * (0.3 + 0.08 * latido), 0, Math.PI * 2); pincel.fill(); }
      if (dorada) {
        const [cx, cy] = centro(dorada.celda);
        const restante = Math.max(0, (dorada.hasta - partida.ahora()) / 6000);
        pincel.fillStyle = color('--dorada'); pincel.beginPath(); pincel.arc(cx, cy, CELDA * (0.32 + 0.1 * latido), 0, Math.PI * 2); pincel.fill();
        pincel.strokeStyle = color('--dorada'); pincel.lineWidth = 2;
        pincel.beginPath(); pincel.arc(cx, cy, CELDA * 0.55, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * restante); pincel.stroke();
      }
      if (portal && partida.musica) {
        // El portal al rompeladrillos: una casilla que late, con lo que le queda. Parpadea al final.
        const [cx, cy] = centro(portal.celda);
        const queda = (portal.finEn - partida.musica.contexto.currentTime) / (portal.finEn - portal.empezoEn);
        pincel.globalAlpha = queda < 0.25 && Math.floor(performance.now() / 120) % 2 ? 0.35 : 1;
        pincel.fillStyle = COLOR_DEL_PORTAL; pincel.beginPath(); pincel.roundRect(cx - CELDA / 2 + 1, cy - CELDA / 2 + 1, CELDA - 2, CELDA - 2, 6); pincel.fill();
        pincel.strokeStyle = COLOR_DEL_PORTAL; pincel.lineWidth = 2.5;
        pincel.beginPath(); pincel.arc(cx, cy, CELDA * (0.7 + 0.12 * latido), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, queda)); pincel.stroke();
        pincel.font = '16px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.fillStyle = '#111'; pincel.fillText(portal.destino.icono, cx, cy + 1);
        pincel.globalAlpha = 1;
      }
      serpiente.forEach((segmento, indice) => {
        const [x, y] = segmento;
        pincel.globalAlpha = (1 - Math.min(0.55, indice * 0.025)) * (respiro > 0 && Math.floor(performance.now() / 120) % 2 ? 0.35 : 1) * (modo && MODOS[modo.tipo].fantasma ? 0.55 : 1);
        pincel.fillStyle = color('--serpiente');
        // Ondula al pulso: el latido recorre el cuerpo de la cabeza a la cola, un segmento por vez.
        const onda = Math.max(0, Math.sin((latido * 1.2 - indice * 0.35) * Math.PI)) * latido;
        const margen = (indice === 0 ? 2 : 4) - 1.5 * onda;
        pincel.beginPath(); pincel.roundRect(x * CELDA + margen, ARRIBA + y * CELDA + margen, CELDA - margen * 2, CELDA - margen * 2, 6); pincel.fill();
      });
      pincel.globalAlpha = 1;
      // Ojos: hacia dónde mira la cabeza.
      if (serpiente.length) {
        const [cx, cy] = centro(serpiente[0]);
        const mirada = giros[0] || direccion;
        pincel.fillStyle = '#10261a';
        for (const lado of [-1, 1]) { pincel.beginPath(); pincel.arc(cx + mirada[0] * 6 + mirada[1] * lado * 5, cy + mirada[1] * 6 + mirada[0] * lado * 5, 2.5, 0, Math.PI * 2); pincel.fill(); }
      }
      pincel.restore();
      // Bajo la rejilla: el modo en curso y la prueba.
      const relojDeMusica = partida.musica ? partida.musica.contexto.currentTime : 0;
      dibujarPlazos(pincel, ancho, ARRIBA + FILAS * CELDA * ESCALA + 8,
        modo && { texto: `${MODOS[modo.tipo].nombre} · ${MODOS[modo.tipo].detalle}`, color: MODOS[modo.tipo].color, queda: (modo.finEn - relojDeMusica) / (MODOS[modo.tipo].compases * 240 / partida.musica.manifiesto.tempo) },
        prueba && { texto: `PRUEBA · ${prueba.texto} · ${prueba.hecho}/${prueba.objetivo}`, color: color('--dorada'), queda: (prueba.finEn - relojDeMusica) / (prueba.finEn - prueba.empezoEn) });
    },
  });

  addEventListener('keydown', (evento) => {
    if (evento.key === 'n' || evento.key === 'N') { inclinacion.calibrar(); if (partida.fase === 'jugando') partida.rotulo('Nivelada', 'así, como lo tienes, es plano', 1100); }
    const nueva = DIRECCIONES[evento.key];
    if (!nueva) return;
    evento.preventDefault();
    if (partida.fase === 'jugando') girar(nueva);
  });
  let inicioDelGesto = null;
  lienzo.addEventListener('pointerdown', (evento) => { inicioDelGesto = [evento.clientX, evento.clientY]; });
  lienzo.addEventListener('pointermove', (evento) => {
    if (!inicioDelGesto || partida.fase !== 'jugando') return;
    const dx = evento.clientX - inicioDelGesto[0], dy = evento.clientY - inicioDelGesto[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    girar(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    inicioDelGesto = [evento.clientX, evento.clientY];   // un deslizamiento largo puede encadenar giros
  });
  for (const suelta of ['pointerup', 'pointercancel']) addEventListener(suelta, () => { inicioDelGesto = null; });

  window.RaveroSerpiente = Object.freeze({
    darModo: (tipo) => empezarModo(tipo, partida),
    empezarPrueba: (tipo) => empezarPrueba(partida, tipo),
    ponerCabeza(x, y, rumbo) { serpiente = [[x, y], [x - rumbo[0], y - rumbo[1]], [x - 2 * rumbo[0], y - 2 * rumbo[1]]]; direccion = rumbo; giros = []; respiro = 0; },
    mobiliario: () => ({ compas: composicion.compasActual(), flojos: [...composicion.flojos].sort((a, b) => a - b), raiz: composicion.raiz.map((valor) => Math.round(valor * 100) / 100), agujeros, agujerosAbiertos, trampolin, cueva, capsula: capsula && `${capsula.tipo}@${capsula.celda}` }),
    abrirPortal: () => abrirElPortal(partida),
    portal: () => portal && portal.celda,
    estado: () => ({ mundo: partida.mundo, fase: partida.fase, modo: modo && modo.tipo, prueba: prueba && `${prueba.tipo} ${prueba.hecho}/${prueba.objetivo}`, sensorVivo: inclinacion.viva, direccion, puntos, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando, cabeza: serpiente[0], largo: serpiente.length, capasAbiertas: capasAbiertas(), frutasDelNivel, muros: muros.size, giros: giros.length }),
    comerYa() { if (partida.fase === 'jugando') { serpiente.push(serpiente[serpiente.length - 1]); comer(partida, false); } },
    girar: (nombre) => girar(DIRECCIONES[nombre]),
    chocarYa() { if (partida.fase === 'jugando') chocar(partida); },
  });
})();
