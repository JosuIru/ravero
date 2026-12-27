/**
 * ROMPELADRILLOS QUE TOCA LA CANCIÓN.
 *
 * LA CÁPSULA DE LA SERPIENTE (2026-10-01, a petición: «pasar por un portal de un juego a otro»). Al
 * superar una prueba cae una cápsula 🐍: cogerla con la pala lleva al otro juego, la serpiente, con
 * la misma canción sonando (JuegosRavero: dos juegos, una partida) y los puntos puestos. Al volver,
 * el muro está como se dejó. Y la primera racha de diez de cada canción da un solo de batería.
 */
(function () {
  'use strict';
  const { color, notaDeMelodia, bajoQueSuena, composicionDe, dentroDeCompases } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const PALA = { anchoBase: 120, alto: 14, y: ALTO - 40 };
  const RADIO_BOLA = 8;
  const COLUMNAS = 11, SEPARACION = 6, ALTO_LADRILLO = 22, MARGEN_SUPERIOR = 62;
  const VENTANA_A_TIEMPO = 0.16;          // fracción de pulso: golpear a menos de esto del pulso = a tiempo
  const PUNTOS_POR_LADRILLO = 10, PUNTOS_POR_MURO = 100;
  // SIN FIN (2026-09-30): no hay vidas. Limpiar el muro trae la canción siguiente; perder tres bolas
  // en una canción devuelve a la anterior. Y la chispa que faltaba: golpear A TIEMPO con el pulso
  // enciende la bola (atraviesa ladrillos), la pala toca el bajo y las rachas se celebran.
  const BOLAS_POR_CANCION_BASE = 3;
  const BOLAS_POR_CANCION = () => Math.max(1, Math.round(BOLAS_POR_CANCION_BASE * (2 - partida.dificultad.exigencia)));
  const SEGUNDOS_DE_FUEGO = 3.5;
  const SEGUNDOS_HASTA_EL_SAQUE = 2.2;     // la bola sale sola: el juego y la música no se paran a esperar
  const LARGO_DEL_RASTRO = 9;
  const NOMBRES_DE_NOTA = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
  // Un dibujo por nivel: '.' vacío, '1' ladrillo, '2' de dos golpes, '*' suelta una cápsula, '?' trae una prueba.
  const DIBUJOS = [
    ['11111111111', '11111111111', '111*1?1*111', '11111111111'],
    ['.....1.....', '....121....', '...12*21...', '..122?221..', '.111*1*111.'],
    ['1.1.1.1.1.1', '.2.2.2.2.2.', '1*1.1?1.1*1', '.2.2.2.2.2.', '1.1.1.1.1.1', '22222222222'],
    ['2222.2.2222', '1**1...1**1', '2112.2.2112', '1111...1?11', '.2.2.2.2.2.', '11111111111', '2.2.2.2.2.2'],
  ];
  // MÁS COSAS EN EL CAMPO (2026-09-30, a petición): trampolines, agujeros, cápsulas que cambian la
  // música y el juego a la vez, y pruebas.
  //   · TRAMPOLÍN: la bola sale despedida (más rápida un momento) y toca la quinta del acorde.
  //   · AGUJEROS: van por parejas; la bola entra por uno y sale por el otro con el mismo rumbo.
  // LO PONE LA CANCIÓN (partitura.compases: la raíz del acorde y la energía de cada compás):
  //   · los trampolines se colocan donde cae el ACORDE del compás (raíz grave a la izquierda, aguda
  //     a la derecha) y se deslizan al cambiar; el segundo solo está en los compases con energía;
  //   · los agujeros se ABREN en los compases más flojos de la canción (su respiro) y se cierran en los demás;
  //   · cada ocho compases la canción suelta una cápsula, y cuál depende de lo que viene: si viene
  //     fuerte, 🥁; si viene flojo, 🌊;
  //   · cada vez que la canción da la vuelta, trae una prueba.
  // Lo único fijo por canción es la altura de los trampolines y dónde caben los agujeros en su muro:
  const MOBILIARIO = [
    { trampolines: [310], agujeros: [] },
    { trampolines: [335, 365], agujeros: [[70, 290], [740, 100]] },      // el de arriba, en la esquina vacía de la pirámide
    { trampolines: [345, 375], agujeros: [[40, 300], [780, 300]] },      // de lado a lado
    { trampolines: [355, 385], agujeros: [[410, 300], [410, 101]] },     // el de arriba, en el hueco del centro del muro
  ];
  const TRAMPOLIN_DESDE_X = 120, TRAMPOLIN_HASTA_X = 700;
  const ENERGIA_DEL_SEGUNDO_TRAMPOLIN = 0.5, ENERGIA_FUERTE = 0.66, ENERGIA_FLOJA = 0.34;
  const COMPASES_CON_AGUJEROS = 5, COMPASES_ENTRE_REGALOS = 8;
  const RADIO_DE_TRAMPOLIN = 18, RADIO_DE_AGUJERO = 17;
  const IMPULSO_DE_TRAMPOLIN = 1.35, SEGUNDOS_DE_IMPULSO = 0.9, PUNTOS_POR_TRAMPOLIN = 2;
  const VELOCIDAD_MAXIMA_DE_BOLA = 13;     // por paso; con cuatro subpasos la bola nunca salta un ladrillo
  // CÁPSULAS. Las de modo cambian la MÚSICA y el juego juntos durante unos compases, y acaban en barra de compás:
  //   · rompe: solo queda la batería; la bola va más rápida y cada ladrillo vale el doble.
  //   · valle: la batería calla y la música se aleja; la bola va lenta. Al acabar, la música vuelve de golpe.
  const CAPSULAS = {
    ancha: { texto: '↔', color: '#8fe3a1', segundos: 12 },
    multi: { texto: '●●', color: '#b99bff' },
    rompe: { texto: '🥁', color: '#ff9f7f', modo: true },
    valle: { texto: '🌊', color: '#7fb8ff', modo: true },
    portal: { texto: '✦', color: '#8fe3a1', portal: true },   // lleva a otro juego: su icono lo pone el destino
  };
  const MODOS = {
    rompe: { nombre: 'SOLO BATERÍA', detalle: 'bola rápida · ladrillos ×2', compases: 4, capasCalladas: ['armonia', 'bajo'], velocidad: 1.25, puntos: 2 },
    valle: { nombre: 'VALLE', detalle: 'bola lenta', compases: 2, capasCalladas: ['bateria'], velocidad: 0.65, puntos: 1 },
  };
  const CAPAS_QUE_TOCAN_LOS_MODOS = ['armonia', 'bajo', 'bateria'];
  // PRUEBAS: las trae el ladrillo «?». Un reto de unos compases; superarlo da puntos, devuelve una
  // bola perdida y enciende la bola. Fallarlo no cuesta nada.
  const PRUEBAS = {
    racha: { texto: (objetivo) => `rompe ${objetivo} ladrillos`, objetivo: 6, compases: 4 },
    pulso: { texto: (objetivo) => `${objetivo} golpes de pala a tiempo`, objetivo: 2, compases: 6 },
    trampolin: { texto: (objetivo) => `toca ${objetivo} veces un trampolín`, objetivo: 3, compases: 6 },
  };
  const PUNTOS_POR_PRUEBA = 250;
  const PREMIO_DEL_SOLO = 300, RACHA_PARA_EL_SOLO = 10;   // un solo de batería perfecto, en los puntos de este juego
  let soloDado = false;                    // uno por canción
  let muroDelNivel = -1;                   // de qué canción es el muro que hay puesto (al volver de la serpiente se conserva)

  let palaX = ANCHO / 2, velocidadDePala = 0, anchoDePala = PALA.anchoBase;
  let empujeDelPuntero = 0;                // hacia dónde iba el ratón o el dedo: solo inclina el saque
  // LA PALA SE MUEVE INCLINANDO EL MÓVIL (2026-09-30, a petición). La inclinación es una POSICIÓN,
  // no una velocidad: móvil plano = pala en el centro, inclinado del todo (unos 30°) = pala en el
  // borde. Así la pala está siempre «donde tienes la mano» y no hay que frenarla. Un dedo sobre el
  // lienzo o una flecha mandan mientras estén puestos.
  const inclinacion = MovilRavero.crearInclinacion();
  const SEGUIMIENTO_DE_LA_INCLINACION = 0.35;   // por paso: cuánto del camino hacia donde apunta el móvil
  const ARRASTRE_MINIMO = 16;                   // un toque siempre tiembla unos píxeles: eso no es arrastrar
  let dedoPuesto = false, arrastrando = false, dedoDesdeX = 0;
  const teclas = new Set();
  let bolas = [], enLaPala = true, ladrillos = [], capsulas = [];
  let indiceDeNota = 0, puntos = 0, bolasPerdidas = 0, combo = 0;
  let aTiempoHasta = 0, anchaHasta = 0, fuegoHasta = 0, saqueEn = 0;
  let trampolines = [], agujeros = [];
  let composicion = composicionDe(null), compasVisto = -1;   // de la canción que suena
  let modo = null;                         // { tipo, finEn } (finEn en tiempo de la música: no corre en pausa)
  let prueba = null;                       // { tipo, texto, objetivo, hecho, empezoEn, finEn }
  let esperandoCancion = false, pasoDeLaUltimaNota = -1;
  const enFuego = () => partida.ahora() < fuegoHasta;
  const solapa = (bola, ladrillo) => bola.x + RADIO_BOLA > ladrillo.x && bola.x - RADIO_BOLA < ladrillo.x + ladrillo.ancho && bola.y + RADIO_BOLA > ladrillo.y && bola.y - RADIO_BOLA < ladrillo.y + ladrillo.alto;
  const avisos = [];                       // textos que suben y se desvanecen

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
  function colocarLadrillos(nivel) {
    muroDelNivel = nivel;
    const dibujo = DIBUJOS[nivel % DIBUJOS.length];        // con más canciones que dibujos, dan la vuelta
    const ancho = (ANCHO - SEPARACION * (COLUMNAS + 1)) / COLUMNAS;
    ladrillos = [];
    dibujo.forEach((fila, indiceFila) => [...fila].forEach((celda, columna) => {
      if (celda === '.') return;
      ladrillos.push({ x: SEPARACION + columna * (ancho + SEPARACION), y: MARGEN_SUPERIOR + indiceFila * (ALTO_LADRILLO + SEPARACION), ancho, alto: ALTO_LADRILLO, golpes: celda === '2' ? 2 : 1, capsula: celda === '*', prueba: celda === '?', tono: (columna * 31 + indiceFila * 47) % 360 });
    }));
    indiceDeNota = 0;
    const mobiliario = MOBILIARIO[nivel % MOBILIARIO.length];
    trampolines = mobiliario.trampolines.map((y, indice) => ({ x: ANCHO / 2, objetivoX: ANCHO / 2, y, activo: indice === 0, presencia: indice === 0 ? 1 : 0, brillo: 0 }));
    agujeros = mobiliario.agujeros.map(([x, y], indice) => ({ x: x * ANCHO / 820, y, pareja: indice ^ 1, brillo: 0 }));   // dibujados para 820 de ancho
    leerComposicion();
  }

  // Lo que la partitura dice de cada compás (composicionDe, en juegos-comun.js): dónde cae su acorde
  // y cuánta energía tiene; los agujeros, en los COMPASES_CON_AGUJEROS más flojos.
  function leerComposicion() {
    composicion = composicionDe(partida.musica, COMPASES_CON_AGUJEROS);
    compasVisto = -1;
    ponerSegunElCompas(composicion.compasActual(), true);
  }
  // La cápsula que toca en un compás: lo fuerte trae «solo batería», lo flojo «valle»; lo demás, las de siempre.
  function capsulaSegunLaCancion(compas) {
    if (!composicion.hay) return ['ancha', 'multi', 'rompe', 'valle'][Math.floor(Math.random() * 4)];
    const viene = composicion.viene(compas, 2);
    if (viene >= ENERGIA_FUERTE) return 'rompe';
    if (viene <= ENERGIA_FLOJA) return 'valle';
    return compas % 2 ? 'multi' : 'ancha';
  }

  // Trampolines y agujeros, como manda este compás. (`deGolpe`: sin deslizar, al montar el muro.)
  function ponerSegunElCompas(compas, deGolpe) {
    const hayComposicion = composicion.hay;
    const dondeElAcorde = hayComposicion ? TRAMPOLIN_DESDE_X + composicion.raiz[compas] * (TRAMPOLIN_HASTA_X - TRAMPOLIN_DESDE_X) : ANCHO / 2;
    trampolines.forEach((trampolin, indice) => {
      // El segundo va enfrente del primero (espejo), y si coinciden en el centro, a un lado.
      const espejo = ANCHO - dondeElAcorde;
      trampolin.objetivoX = indice === 0 ? dondeElAcorde : (Math.abs(espejo - dondeElAcorde) < 90 ? dondeElAcorde + (dondeElAcorde < ANCHO / 2 ? 170 : -170) : espejo);
      trampolin.activo = indice === 0 || !hayComposicion || composicion.energia[compas] >= ENERGIA_DEL_SEGUNDO_TRAMPOLIN;
      if (deGolpe) { trampolin.x = trampolin.objetivoX; trampolin.presencia = trampolin.activo ? 1 : 0; }
    });
    const abiertos = !hayComposicion || composicion.flojos.has(compas);
    for (const agujero of agujeros) { agujero.abierto = abiertos; if (deGolpe) agujero.presencia = abiertos ? 1 : 0; }
  }

  // La canción entra en otro compás: se recoloca el campo y, cuando toca, cae un regalo o llega una prueba.
  function alCambiarDeCompas(compas, partida) {
    ponerSegunElCompas(compas, false);
    if (!composicion.hay || esperandoCancion) return;
    if (compas % COMPASES_ENTRE_REGALOS === 0) {
      const tipo = capsulaSegunLaCancion(compas);
      capsulas.push({ x: TRAMPOLIN_DESDE_X + composicion.raiz[compas] * (TRAMPOLIN_HASTA_X - TRAMPOLIN_DESDE_X), y: 44, tipo });
    }
    if (compas === 0 && !prueba && !enLaPala) empezarPrueba(partida);
  }

  function terminarModo(musica, conVuelta) {
    if (!modo) return;
    const eraValle = modo.tipo === 'valle';
    modo = null;
    for (const capa of CAPAS_QUE_TOCAN_LOS_MODOS) musica.fijarCapa(capa, null);
    if (!conVuelta) return;
    musica.estado(combo >= 8 ? 'combate' : 'tension');
    if (eraValle) musica.efecto('impacto', { ya: true });   // del valle se sale de golpe
  }

  function empezarModo(tipo, partida) {
    const musica = partida.musica;
    terminarModo(musica, false);
    modo = { tipo, finEn: dentroDeCompases(musica, MODOS[tipo].compases) };
    for (const capa of MODOS[tipo].capasCalladas) musica.fijarCapa(capa, 0);
    if (tipo === 'valle') musica.estado('calma'); else musica.efecto('corte');
    partida.rotulo(MODOS[tipo].nombre, MODOS[tipo].detalle, 1300);
  }

  function empezarPrueba(partida, tipoPedido) {
    const posibles = Object.keys(PRUEBAS).filter((tipo) => (tipo !== 'trampolin' || trampolines.length) && (tipo !== 'racha' || quedan() >= 3));
    const tipo = tipoPedido || posibles[Math.floor(Math.random() * posibles.length)] || 'pulso';
    const objetivo = tipo === 'racha' ? Math.min(PRUEBAS.racha.objetivo, quedan()) : PRUEBAS[tipo].objetivo;
    const musica = partida.musica;
    prueba = { tipo, texto: PRUEBAS[tipo].texto(objetivo), objetivo, hecho: 0, empezoEn: musica.contexto.currentTime, finEn: dentroDeCompases(musica, PRUEBAS[tipo].compases) };
    partida.rotulo('¡Prueba!', prueba.texto, 1500);
    musica.efecto('eco');
  }

  // Algo que cuenta para la prueba en curso acaba de pasar.
  function apuntarEnLaPrueba(tipo, partida) {
    if (!prueba || prueba.tipo !== tipo) return;
    prueba.hecho += 1;
    if (prueba.hecho < prueba.objetivo) return;
    prueba = null;
    const premio = PUNTOS_POR_PRUEBA * (1 + partida.vuelta);
    puntos += premio;
    const recupera = bolasPerdidas > 0;
    if (recupera) bolasPerdidas -= 1;
    fuegoHasta = partida.ahora() + SEGUNDOS_DE_FUEGO * 1000;
    partida.musica.efecto('impacto', { ya: true });
    partida.sacudir(10);
    partida.rotulo('¡Prueba superada!', `+${premio}${recupera ? ' · recuperas una bola' : ''}`, 1600);
    const destino = partida.destinoDelPortal();
    if (destino) capsulas.push({ x: ANCHO / 2, y: 44, tipo: 'portal', texto: destino.icono, mundo: destino.clave });   // el portal: una cápsula que hay que coger
  }
  const quedan = () => ladrillos.filter((ladrillo) => ladrillo.golpes > 0).length;

  function velocidadDeBola(musica) {
    const base = Math.min(10, 5 + (musica.manifiesto.tempo - 110) / 35 + partida.vuelta * 0.6);
    return base * (modo ? MODOS[modo.tipo].velocidad : 1);
  }
  function bolaEnLaPala() {
    enLaPala = true;
    bolas = [{ x: palaX, y: PALA.y - RADIO_BOLA - 1, vx: 0, vy: 0, rastro: [] }];
    saqueEn = partida.ahora() + SEGUNDOS_HASTA_EL_SAQUE * 1000;
  }
  // Una nota del jugador por semicorchea como mucho: la bola de fuego rompe varios ladrillos en el
  // mismo instante y todas sus notas caerían juntas en la misma semicorchea, en racimo.
  // (`timbre`: el del instrumento; por defecto, madera.)
  function tocar(musica, midi, opciones, timbre = 'madera') {
    const { paso, vuelta } = musica.tiempoEnBucle();
    const pasoAbsoluto = vuelta * 100000 + paso;
    if (pasoAbsoluto === pasoDeLaUltimaNota) return;
    pasoDeLaUltimaNota = pasoAbsoluto;
    instrumentoDe(musica).tocar(timbre, midi, { velocidad: opciones.velocidad, duracion: Math.max(0.3, opciones.duracion || 0.3) });
  }
  // Cada fila del muro, su timbre: arriba campana, luego pulso, madera y, abajo, el bajo (una octava menos).
  const TIMBRES_POR_FILA = [['campana', 12], ['pulso', 0], ['madera', 0], ['bajo', -12]];
  const timbreDeFila = (ladrillo) => TIMBRES_POR_FILA[Math.round((ladrillo.y - MARGEN_SUPERIOR) / (ALTO_LADRILLO + SEPARACION)) % TIMBRES_POR_FILA.length];
  let ladrillosSinPala = 0;              // rotos seguidos sin que la bola toque la pala: a los 3, acorde; a los 5, arpegio
  function lanzar(partida) {
    if (!enLaPala || partida.fase !== 'jugando') return;
    enLaPala = false;
    const velocidad = velocidadDeBola(partida.musica);
    const inclinacion = Math.max(-0.6, Math.min(0.6, (velocidadDePala || empujeDelPuntero) / 20)) || 0.3;
    bolas[0].vx = velocidad * inclinacion; bolas[0].vy = -Math.sqrt(velocidad * velocidad - bolas[0].vx * bolas[0].vx);
  }

  function aviso(x, y, texto, tono) { avisos.push({ x, y, texto, tono, hasta: performance.now() + 800 }); }

  function romper(ladrillo, partida) {
    const musica = partida.musica;
    ladrillo.golpes -= 1;
    const centroX = ladrillo.x + ladrillo.ancho / 2, centroY = ladrillo.y + ladrillo.alto / 2;
    const nota = notaDeMelodia(musica, indiceDeNota);
    partida.voz.acierto();
    if (ladrillo.golpes > 0) {
      // El primer golpe de un ladrillo doble anuncia su nota una octava abajo; el segundo la toca.
      tocar(musica, nota.midi - 12, { velocidad: 0.7, duracion: 0.15 }, 'madera');
      partida.particulas.emitir(centroX, centroY, '#ffffff', 4, 1.5);
      return;
    }
    indiceDeNota += 1;
    const [timbre, octavas] = timbreDeFila(ladrillo);
    tocar(musica, nota.midi + octavas, { velocidad: 0.8 + 0.2 * ((nota.velocidad || 90) / 127), duracion: 0.45 }, timbre);
    combo += 1;
    mejorDeLaPartida = Math.max(mejorDeLaPartida, combo);
    ladrillosSinPala += 1;
    if (ladrillosSinPala === 3) instrumentoDe(musica).acorde('colchon', acordeSeguro(musica, 48), { duracion: 1.4, velocidad: 0.8 });
    if (ladrillosSinPala === 5) instrumentoDe(musica).arpegio('campana', acordeSeguro(musica, 72).concat(acordeSeguro(musica, 84)), { paso: 0.08, velocidad: 0.7 });
    partida.sacudir(2.5);
    const doble = partida.ahora() < aTiempoHasta;
    const ganados = Math.round(PUNTOS_POR_LADRILLO * (1 + Math.floor(combo / 5) * 0.5) * (doble ? 2 : 1) * (modo ? MODOS[modo.tipo].puntos : 1));
    puntos += ganados;
    partida.particulas.emitir(centroX, centroY, `hsl(${ladrillo.tono}, 70%, 60%)`, 14, 3); partida.efectos.chispas(centroX, centroY, `hsl(${ladrillo.tono}, 70%, 60%)`, 8);
    aviso(centroX, centroY, `${window.IdiomaRavero ? IdiomaRavero.t(NOMBRES_DE_NOTA[nota.midi % 12]) : NOMBRES_DE_NOTA[nota.midi % 12]} +${ganados}`, doble ? color('--a-tiempo') : color('--texto'));
    if (ladrillo.capsula) {
      capsulas.push({ x: centroX, y: centroY, tipo: capsulaSegunLaCancion(composicion.compasActual()) });
    }
    apuntarEnLaPrueba('racha', partida);
    if (ladrillo.prueba && !prueba) empezarPrueba(partida);
    // Las rachas se oyen y se ven: la música abre el filtro a las 5 y sube entera cada 10.
    if (combo === 5) { musica.efecto('barrido'); partida.rotulo('¡racha de 5!', 'la música se abre', 900); }
    if (combo === RACHA_PARA_EL_SOLO && !soloDado && !esperandoCancion && partida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
    if (combo >= 10 && combo % 10 === 0) { musica.efecto('subida'); partida.rotulo(`¡racha de ${combo}!`, `×${1 + Math.floor(combo / 5) * 0.5}`, 900); partida.sacudir(8); }
    if (!modo || modo.tipo !== 'valle') musica.estado(combo >= 8 ? 'combate' : 'tension');   // en el valle la música sigue lejos
  }

  // Perder la bola no acaba nada: la música se viene abajo y, a la tercera, vuelve la canción anterior.
  function perderBola(partida) {
    bolasPerdidas += 1; combo = 0; fuegoHasta = 0; partida.voz.fallo();
    partida.sacudir(12);
    partida.musica.efecto('corte');
    partida.musica.estado('calma');
    if (bolasPerdidas >= BOLAS_POR_CANCION()) {
      bolasPerdidas = 0;
      if (partida.cancion > 0 && !partida.cambiando) partida.retroceder('calma');
      else { colocarLadrillos(partida.cancion); partida.rotulo('El muro se rehace', '', 1200); }
    }
    bolaEnLaPala();
  }

  // Muro limpio: la canción siguiente. La bola sigue en juego mientras entra (en su compás).
  function muroLimpio(partida) {
    esperandoCancion = true;
    puntos += PUNTOS_POR_MURO * (1 + partida.vuelta);
    partida.musica.efecto('subida');
    partida.avanzar('tension').then((cambio) => {
      if (cambio) return;
      esperandoCancion = false;          // no se pudo descargar la siguiente: otro muro de esta
      colocarLadrillos(partida.cancion);
    });
  }

  let mejorDeLaPartida = 0;            // para el resumen de la pausa
  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'rompeladrillos',
    icono: '🧱', nombreCorto: 'los ladrillos',   // con lo que otro juego rotula el portal que trae aquí
    titulo: 'Rompeladrillos que toca la canción',
    lema: 'Rompe ladrillos para tocar la melodía',
    instrucciones: [
      'Cada ladrillo es la siguiente nota de la melodía y la pala toca el bajo. En el móvil, inclina.',
      'Golpea cuando el anillo está verde: bola de fuego y doble de puntos.',
      'Muro limpio: canción siguiente. Tres bolas perdidas: la anterior.',
      'Portal a otro juego: supera una prueba y coge la cápsula con su icono. Una racha de diez da un solo de batería.',
    ],
    estadoInicial: 'tension',
    controles: [{ texto: 'nivelar', tecla: 'n' }],
    empezar(estaPartida) {
      mejorDeLaPartida = 0; soloDado = false;
      puntos = 0; bolasPerdidas = 0; combo = 0; capsulas = []; anchaHasta = 0; fuegoHasta = 0; esperandoCancion = false;
      terminarModo(estaPartida.musica, false); prueba = null;
      for (const capa of CAPAS_QUE_TOCAN_LOS_MODOS) estaPartida.musica.fijarCapa(capa, null);
      estaPartida.musica.fijarCapa('melodia', 0);
      colocarLadrillos(0);
      bolaEnLaPala();
      // Dentro del toque que empieza la partida: el iPhone solo da el permiso de sensores así. La
      // postura de ese momento es el centro.
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.calibrar(); });
      MovilRavero.mantenerPantallaEncendida(true);   // inclinando no hay toques: sin esto la pantalla se apaga
    },
    // Se llega de otro juego (la serpiente, un solo, la llave): la misma canción y los puntos que se
    // traían. Si el muro que hay es de esta canción y le quedan ladrillos, se conserva.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos; combo = 0; capsulas = []; anchaHasta = 0; fuegoHasta = 0; esperandoCancion = false; modo = null; prueba = null;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      estaPartida.musica.fijarCapa('melodia', 0);
      if (muroDelNivel !== estaPartida.cancion || !quedan()) colocarLadrillos(estaPartida.cancion); else leerComposicion();
      bolaEnLaPala();
      inclinacion.calibrar();
    },
    // Se sale a otro juego: lo que este le hacía a la música se deshace.
    alSalirDelMundo(estaPartida) {
      terminarModo(estaPartida.musica, false);
      estaPartida.musica.fijarCapa('melodia', null);
      prueba = null; capsulas = [];
    },
    // La canción nueva ya suena (hacia arriba o hacia abajo): su muro y un saque.
    alCambiarDeCancion(estaPartida) {
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      esperandoCancion = false; bolasPerdidas = 0; capsulas = []; soloDado = false;
      modo = null; prueba = null;          // eran de la canción que se ha ido (y sus capas calladas, con ella)
      estaPartida.musica.fijarCapa('melodia', 0);
      colocarLadrillos(estaPartida.cancion);
      bolaEnLaPala();
    },
    puntos: () => puntos,
    resumen: () => (mejorDeLaPartida ? `mejor combo: ${mejorDeLaPartida}` : ''),
    marcador: () => `·   ${puntos} puntos   ·   ${'●'.repeat(BOLAS_POR_CANCION() - bolasPerdidas)}${'○'.repeat(bolasPerdidas)}${combo >= 5 ? `   ·   racha ${combo} ×${1 + Math.floor(combo / 5) * 0.5}` : ''}`,
    progreso: () => (ladrillos.length ? 1 - quedan() / ladrillos.length : 0),
    objetivo: () => {
      const destino = partida.destinoDelPortal();
      const portal = !destino ? '' : capsulas.some((capsula) => capsula.mundo) ? `   ·   portal ${destino.icono}: coge la cápsula` : prueba ? `   ·   portal ${destino.icono}: supera la prueba` : `   ·   portal ${destino.icono}: supera una prueba`;
      return `canción siguiente: ${quedan()} ladrillos${portal}`;
    },
    actualizar(dt, estaPartida) {
      // Pala: el teclado acelera y frena (se maneja mejor que un salto fijo por fotograma).
      const direccion = (teclas.has('ArrowRight') || teclas.has('d')) - (teclas.has('ArrowLeft') || teclas.has('a'));
      if (direccion) velocidadDePala = Math.max(-16, Math.min(16, velocidadDePala + direccion * 2.2));
      else if (inclinacion.viva && !arrastrando) {
        // La pala va hacia donde apunta el móvil; lo que avanza en el paso es su velocidad (inclina el saque y el desvío).
        const recorrido = (ANCHO - anchoDePala) / 2;
        velocidadDePala = (ANCHO / 2 + inclinacion.vector().x * recorrido - palaX) * SEGUIMIENTO_DE_LA_INCLINACION;
      } else velocidadDePala *= 0.7;
      palaX += velocidadDePala;
      empujeDelPuntero *= 0.7;
      anchoDePala = estaPartida.ahora() < anchaHasta ? PALA.anchoBase * 1.6 : PALA.anchoBase;
      palaX = Math.max(anchoDePala / 2, Math.min(ANCHO - anchoDePala / 2, palaX));
      // Cápsulas: caen; la pala las coge. (También con la bola en la pala: antes se quedaban colgadas en el aire.)
      for (const capsula of capsulas) capsula.y += 2.6;
      capsulas = capsulas.filter((capsula) => {
        if (capsula.y > ALTO) return false;
        if (capsula.y > PALA.y - 8 && capsula.y < PALA.y + PALA.alto && Math.abs(capsula.x - palaX) < anchoDePala / 2 + 10) {
          if (capsula.tipo === 'ancha') anchaHasta = estaPartida.ahora() + CAPSULAS.ancha.segundos * 1000;
          if (CAPSULAS[capsula.tipo].modo) empezarModo(capsula.tipo, estaPartida);
          if (capsula.mundo && !estaPartida.cambiando && !esperandoCancion) estaPartida.cruzarA(capsula.mundo);
          // La segunda bola sale de una bola EN JUEGO: copiada de la que espera en la pala se quedaría quieta para siempre.
          if (capsula.tipo === 'multi' && !enLaPala && bolas[0]) bolas.push({ x: bolas[0].x, y: bolas[0].y, vx: -bolas[0].vx || 1, vy: bolas[0].vy, rastro: [] });
          if (!CAPSULAS[capsula.tipo].modo) estaPartida.musica.efecto('eco');
          aviso(capsula.x, PALA.y - 24, capsula.texto || CAPSULAS[capsula.tipo].texto, CAPSULAS[capsula.tipo].color);
          return false;
        }
        return true;
      });
      const relojDeMusica = estaPartida.musica.contexto.currentTime;
      if (modo && relojDeMusica >= modo.finEn) terminarModo(estaPartida.musica, true);
      if (prueba && relojDeMusica >= prueba.finEn) { prueba = null; estaPartida.rotulo('Se acabó el tiempo', 'otra prueba será', 1100); }
      const compas = composicion.compasActual();
      if (compas !== compasVisto) { const primera = compasVisto < 0; compasVisto = compas; if (!primera) alCambiarDeCompas(compas, estaPartida); }
      for (const trampolin of trampolines) {
        trampolin.brillo *= 0.9;
        trampolin.x += (trampolin.objetivoX - trampolin.x) * 0.08;                       // se desliza al acorde nuevo
        trampolin.presencia += ((trampolin.activo ? 1 : 0) - trampolin.presencia) * 0.1;
      }
      for (const agujero of agujeros) { agujero.brillo *= 0.92; agujero.presencia += ((agujero.abierto ? 1 : 0) - agujero.presencia) * 0.1; }
      if (enLaPala) {
        bolas[0].x = palaX; bolas[0].y = PALA.y - RADIO_BOLA - 1;
        if (estaPartida.ahora() > saqueEn) lanzar(estaPartida);
        return;
      }
      const velocidadDeLaCancion = velocidadDeBola(estaPartida.musica);
      for (const bola of bolas) {
        bola.rastro.push({ x: bola.x, y: bola.y });
        if (bola.rastro.length > LARGO_DEL_RASTRO) bola.rastro.shift();
        // Mantener la velocidad de la canción (la del modo, el impulso del trampolín) sin cambiar la dirección.
        const velocidad = Math.min(VELOCIDAD_MAXIMA_DE_BOLA, velocidadDeLaCancion * (estaPartida.ahora() < (bola.impulsoHasta || 0) ? IMPULSO_DE_TRAMPOLIN : 1));
        const actual = Math.hypot(bola.vx, bola.vy) || 1;
        bola.vx *= velocidad / actual; bola.vy *= velocidad / actual;
        const subpasos = 4;
        for (let i = 0; i < subpasos; i += 1) {
          bola.x += bola.vx / subpasos; bola.y += bola.vy / subpasos;
          if (bola.x < RADIO_BOLA || bola.x > ANCHO - RADIO_BOLA) { bola.vx *= -1; bola.x = Math.max(RADIO_BOLA, Math.min(ANCHO - RADIO_BOLA, bola.x)); }
          if (bola.y < 36 + RADIO_BOLA) bola.vy = Math.abs(bola.vy);
          if (bola.vy > 0 && bola.y + RADIO_BOLA >= PALA.y && bola.y < PALA.y + PALA.alto && Math.abs(bola.x - palaX) < anchoDePala / 2 + RADIO_BOLA) {
            const desvio = Math.max(-1, Math.min(1, (bola.x - palaX) / (anchoDePala / 2)));
            // Nunca del todo vertical: en el centro exacto de la pala la bola subía y bajaba por la
            // misma columna, ya vacía, sin tocar nada más.
            const inclinacionMinima = 0.12;
            bola.vx = velocidad * 0.85 * (Math.abs(desvio) < inclinacionMinima ? (bola.vx < 0 ? -inclinacionMinima : inclinacionMinima) : desvio);
            bola.vy = -Math.sqrt(Math.max(1, velocidad * velocidad - bola.vx * bola.vx));
            // La pala toca la nota que lleva el bajo, dos octavas arriba: siempre encaja con el acorde.
            const notaDelBajo = bajoQueSuena(estaPartida.musica);
            if (notaDelBajo !== null) tocar(estaPartida.musica, notaDelBajo + 12, { velocidad: 1, duracion: 0.35 }, 'bajo');
            ladrillosSinPala = 0;
            const { fase } = estaPartida.musica.pulso({ oido: true });   // lo que OYE el jugador, no el reloj
            if (fase < VENTANA_A_TIEMPO || fase > 1 - VENTANA_A_TIEMPO) {
              apuntarEnLaPrueba('pulso', estaPartida);
              aTiempoHasta = estaPartida.ahora() + SEGUNDOS_DE_FUEGO * 1000;
              fuegoHasta = aTiempoHasta;
              aviso(palaX, PALA.y - 20, '¡a tiempo! bola de fuego ×2', color('--fuego'));
              estaPartida.particulas.emitir(palaX, PALA.y, color('--fuego'), 18, 3.5); estaPartida.efectos.onda(palaX, PALA.y, color('--fuego'), 140);
              estaPartida.sacudir(5);
            }
          }
          // Trampolines: la bola rebota en el círculo, sale con impulso y toca la quinta del acorde.
          for (const trampolin of trampolines) {
            if (trampolin.presencia < 0.6) continue;     // el que aún no ha entrado (o ya se va) no rebota
            const dx = bola.x - trampolin.x, dy = bola.y - trampolin.y, distancia = Math.hypot(dx, dy) || 1;
            if (distancia >= RADIO_DE_TRAMPOLIN + RADIO_BOLA) continue;
            const nx = dx / distancia, ny = dy / distancia, haciaElCentro = bola.vx * nx + bola.vy * ny;
            if (haciaElCentro >= 0) continue;     // ya se aleja: es el mismo rebote
            bola.vx -= 2 * haciaElCentro * nx; bola.vy -= 2 * haciaElCentro * ny;
            // Nunca sale casi horizontal: una bola que cruza de lado a lado sin bajar no se acaba nunca.
            if (Math.abs(bola.vy) < Math.abs(bola.vx) * 0.35) bola.vy = Math.abs(bola.vx) * 0.35 * (bola.vy < 0 || ny < 0 ? -1 : 1);
            bola.impulsoHasta = estaPartida.ahora() + SEGUNDOS_DE_IMPULSO * 1000;
            trampolin.brillo = 1;
            puntos += PUNTOS_POR_TRAMPOLIN;
            const notaDelBajo = bajoQueSuena(estaPartida.musica);
            if (notaDelBajo !== null) tocar(estaPartida.musica, notaDelBajo + 31, { velocidad: 0.95, duracion: 0.5 }, 'campana');
            estaPartida.particulas.emitir(bola.x, bola.y, color('--trampolin'), 9, 2.6);
            apuntarEnLaPrueba('trampolin', estaPartida);
          }
          // Agujeros: entra por uno, sale por su pareja con el mismo rumbo. No vuelve a entrar hasta haber salido del todo.
          if (bola.enAgujero !== undefined && Math.hypot(bola.x - agujeros[bola.enAgujero].x, bola.y - agujeros[bola.enAgujero].y) > RADIO_DE_AGUJERO + RADIO_BOLA) bola.enAgujero = undefined;
          if (bola.enAgujero === undefined) {
            const entrada = agujeros.findIndex((agujero) => agujero.presencia > 0.6 && Math.hypot(bola.x - agujero.x, bola.y - agujero.y) < RADIO_DE_AGUJERO);
            if (entrada >= 0) {
              const salida = agujeros[agujeros[entrada].pareja];
              estaPartida.particulas.emitir(bola.x, bola.y, color('--agujero'), 10, 2.4);
              bola.x = salida.x; bola.y = salida.y; bola.rastro.length = 0;
              bola.enAgujero = agujeros[entrada].pareja;
              agujeros[entrada].brillo = 1; salida.brillo = 1;
              estaPartida.particulas.emitir(salida.x, salida.y, color('--agujero'), 14, 3);
              estaPartida.musica.efecto('eco');
            }
          }
          // UN CONTACTO, UN LADRILLO. De los que toca la bola, el más cercano; rebota por el eje en
          // que menos ha entrado y siempre hacia fuera; y un ladrillo del que la bola YA se aleja no
          // cuenta (es el que acaba de golpear, o su vecino de al lado). Antes: un golpe desde abajo
          // junto al canto invertía solo la x y la bola subía atravesando la columna entera; y en la
          // junta entre dos ladrillos rompía los dos.
          let tocado = null, cercania = Infinity;
          for (const ladrillo of ladrillos) {
            if (ladrillo.golpes <= 0 || !solapa(bola, ladrillo)) continue;
            const distancia = Math.hypot(bola.x - (ladrillo.x + ladrillo.ancho / 2), (bola.y - (ladrillo.y + ladrillo.alto / 2)) * (ladrillo.ancho / ladrillo.alto));
            if (distancia < cercania) { cercania = distancia; tocado = ladrillo; }
          }
          if (tocado && enFuego()) {
            tocado.golpes = 1;                     // la bola de fuego atraviesa: rompe de un golpe y no rebota
            romper(tocado, estaPartida);
          } else if (tocado) {
            const entraX = Math.min(bola.x + RADIO_BOLA - tocado.x, tocado.x + tocado.ancho - (bola.x - RADIO_BOLA));
            const entraY = Math.min(bola.y + RADIO_BOLA - tocado.y, tocado.y + tocado.alto - (bola.y - RADIO_BOLA));
            const porLosLados = entraX < entraY;
            const haciaFuera = porLosLados ? (bola.x < tocado.x + tocado.ancho / 2 ? -1 : 1) : (bola.y < tocado.y + tocado.alto / 2 ? -1 : 1);
            const yaSeAleja = (porLosLados ? bola.vx : bola.vy) * haciaFuera > 0;
            if (!yaSeAleja) {
              if (porLosLados) bola.vx = Math.abs(bola.vx) * haciaFuera; else bola.vy = Math.abs(bola.vy) * haciaFuera;
              romper(tocado, estaPartida);
            }
          }
        }
      }
      bolas = bolas.filter((bola) => bola.y < ALTO + 20);
      if (!bolas.length) { perderBola(estaPartida); return; }
      if (!quedan() && !esperandoCancion) muroLimpio(estaPartida);
    },
    dibujar(pincel, latido) {
      pincel.fillStyle = color('--panel'); pincel.fillRect(0, 0, ANCHO, ALTO);
      pincel.globalAlpha = 0.06 * latido; pincel.fillStyle = color('--pala'); pincel.fillRect(0, 0, ANCHO, ALTO); pincel.globalAlpha = 1;
      for (const ladrillo of ladrillos) {
        if (ladrillo.golpes <= 0) continue;
        const luz = ladrillo.golpes > 1 ? 72 : 50 + 6 * latido;
        pincel.fillStyle = `hsl(${ladrillo.tono}, ${ladrillo.golpes > 1 ? 30 : 60}%, ${luz}%)`;
        pincel.fillRect(ladrillo.x, ladrillo.y, ladrillo.ancho, ladrillo.alto);
        if (ladrillo.capsula) { pincel.fillStyle = 'rgba(0,0,0,0.35)'; pincel.beginPath(); pincel.arc(ladrillo.x + ladrillo.ancho / 2, ladrillo.y + ladrillo.alto / 2, 4, 0, Math.PI * 2); pincel.fill(); }
        if (ladrillo.prueba) { pincel.fillStyle = 'rgba(0,0,0,0.6)'; pincel.font = '700 16px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.fillText('?', ladrillo.x + ladrillo.ancho / 2, ladrillo.y + ladrillo.alto / 2 + 1); }
      }
      // Agujeros: dos anillos que giran; cada pareja, los dos iguales.
      const giro = performance.now() / 500;
      for (const agujero of agujeros) {
        // Cerrado (la canción va fuerte) queda solo su sombra: se ve dónde se abrirá.
        const radio = RADIO_DE_AGUJERO * (0.35 + 0.65 * agujero.presencia);
        pincel.globalAlpha = 0.25 + 0.6 * agujero.presencia; pincel.fillStyle = '#05060a';
        pincel.beginPath(); pincel.arc(agujero.x, agujero.y, radio, 0, Math.PI * 2); pincel.fill();
        if (agujero.presencia < 0.05) continue;
        pincel.strokeStyle = color('--agujero'); pincel.lineWidth = 2.5 + 3 * agujero.brillo;
        pincel.globalAlpha = (0.55 + 0.45 * agujero.brillo) * agujero.presencia;
        pincel.beginPath(); pincel.arc(agujero.x, agujero.y, RADIO_DE_AGUJERO, giro, giro + Math.PI * 1.3); pincel.stroke();
        pincel.beginPath(); pincel.arc(agujero.x, agujero.y, RADIO_DE_AGUJERO * 0.55, -giro * 1.6, -giro * 1.6 + Math.PI); pincel.stroke();
      }
      // Trampolines: laten con el pulso y se encienden al rebotar.
      for (const trampolin of trampolines) {
        if (trampolin.presencia < 0.03) continue;
        const radio = (RADIO_DE_TRAMPOLIN * (1 + 0.07 * latido) + 6 * trampolin.brillo) * (0.4 + 0.6 * trampolin.presencia);
        pincel.globalAlpha = (0.22 + 0.6 * trampolin.brillo) * trampolin.presencia; pincel.fillStyle = color('--trampolin');
        pincel.beginPath(); pincel.arc(trampolin.x, trampolin.y, radio, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = trampolin.presencia; pincel.strokeStyle = color('--trampolin'); pincel.lineWidth = 2.5;
        pincel.beginPath(); pincel.arc(trampolin.x, trampolin.y, radio, 0, Math.PI * 2); pincel.stroke();
        pincel.beginPath(); pincel.arc(trampolin.x, trampolin.y, radio * 0.45, 0, Math.PI * 2); pincel.stroke();
      }
      pincel.globalAlpha = 1;
      // Bajo el marcador: el modo en curso (con lo que le queda) y la prueba (con lo que lleva).
      const relojDeMusica = partida.musica ? partida.musica.contexto.currentTime : 0;
      pincel.textBaseline = 'middle'; pincel.font = '700 13px system-ui';
      if (modo) {
        const datosDelModo = MODOS[modo.tipo], total = datosDelModo.compases * (240 / partida.musica.manifiesto.tempo);
        pincel.textAlign = 'left'; pincel.fillStyle = CAPSULAS[modo.tipo].color;
        pincel.fillText(`${datosDelModo.nombre} · ${datosDelModo.detalle}`, 12, 48);
        pincel.fillRect(12, 56, 150 * Math.max(0, Math.min(1, (modo.finEn - relojDeMusica) / total)), 2);
      }
      if (prueba) {
        const total = prueba.finEn - prueba.empezoEn;
        pincel.textAlign = 'right'; pincel.fillStyle = color('--capsula');
        pincel.fillText(`PRUEBA · ${prueba.texto} · ${prueba.hecho}/${prueba.objetivo}`, ANCHO - 12, 48);
        pincel.fillRect(ANCHO - 12 - 150 * Math.max(0, Math.min(1, (prueba.finEn - relojDeMusica) / total)), 56, 150 * Math.max(0, Math.min(1, (prueba.finEn - relojDeMusica) / total)), 2);
      }
      for (const capsula of capsulas) {
        pincel.fillStyle = CAPSULAS[capsula.tipo].color;
        pincel.beginPath(); pincel.roundRect(capsula.x - 16, capsula.y - 9, 32, 18, 9); pincel.fill();
        pincel.fillStyle = '#111'; pincel.font = '600 12px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
        pincel.fillText(capsula.texto || CAPSULAS[capsula.tipo].texto, capsula.x, capsula.y + 1);
      }
      // La pala y su anillo de pulso: se llena hacia el pulso y se pone verde en la ventana "a tiempo".
      const musica = partida.musica;
      const fase = musica && musica.sonando ? musica.pulso({ oido: true }).fase : 0.5;   // el mismo pulso con que se juzga el golpe
      const aTiempo = fase < VENTANA_A_TIEMPO || fase > 1 - VENTANA_A_TIEMPO;
      pincel.fillStyle = partida.ahora() < aTiempoHasta ? color('--a-tiempo') : color('--pala');
      pincel.beginPath(); pincel.roundRect(palaX - anchoDePala / 2, PALA.y, anchoDePala, PALA.alto, 7); pincel.fill();
      pincel.strokeStyle = aTiempo ? color('--a-tiempo') : 'rgba(255,255,255,0.25)';
      pincel.lineWidth = aTiempo ? 3 : 1.5;
      pincel.beginPath(); pincel.arc(palaX, PALA.y + PALA.alto / 2, 12 + 10 * fase, 0, Math.PI * 2); pincel.stroke();
      // La bola deja rastro, se calienta con la racha y arde cuando el golpe fue a tiempo.
      const ardiendo = enFuego();
      const tonoDeBola = ardiendo ? color('--fuego') : combo >= 10 ? color('--a-tiempo') : combo >= 5 ? color('--pala') : color('--texto');
      for (const bola of bolas) {
        bola.rastro.forEach((punto, indice) => {
          pincel.globalAlpha = (indice / LARGO_DEL_RASTRO) * (ardiendo ? 0.5 : 0.22);
          pincel.fillStyle = tonoDeBola;
          pincel.beginPath(); pincel.arc(punto.x, punto.y, RADIO_BOLA * (0.4 + 0.6 * indice / LARGO_DEL_RASTRO) * (ardiendo ? 1.3 : 1), 0, Math.PI * 2); pincel.fill();
        });
        if (ardiendo) { pincel.globalAlpha = 0.25; pincel.fillStyle = tonoDeBola; pincel.beginPath(); pincel.arc(bola.x, bola.y, RADIO_BOLA * 2.1, 0, Math.PI * 2); pincel.fill(); }
        pincel.globalAlpha = 1; pincel.fillStyle = tonoDeBola;
        pincel.beginPath(); pincel.arc(bola.x, bola.y, RADIO_BOLA, 0, Math.PI * 2); pincel.fill();
      }
      if (inclinacion.viva && partida.fase === 'jugando') {
        // Con el móvil inclinado, una marca en el borde de abajo dice dónde está el centro (la postura «plana»).
        pincel.globalAlpha = 0.35; pincel.fillStyle = color('--tenue');
        pincel.fillRect(ANCHO / 2 - 1, ALTO - 12, 2, 10);
        pincel.globalAlpha = 1;
      }
      if (enLaPala && partida.fase === 'jugando') {
        // El saque: un arco que se cierra; al completarse la bola sale sola.
        const falta = Math.max(0, Math.min(1, (saqueEn - partida.ahora()) / (SEGUNDOS_HASTA_EL_SAQUE * 1000)));
        pincel.strokeStyle = color('--tenue'); pincel.lineWidth = 2;
        pincel.beginPath(); pincel.arc(palaX, PALA.y - RADIO_BOLA - 1, RADIO_BOLA + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - falta)); pincel.stroke();
      }
      pincel.textAlign = 'center'; pincel.font = '600 14px system-ui';
      for (let i = avisos.length - 1; i >= 0; i -= 1) {
        const restante = avisos[i].hasta - performance.now();
        if (restante <= 0) { avisos.splice(i, 1); continue; }
        pincel.globalAlpha = Math.min(1, restante / 400); pincel.fillStyle = avisos[i].tono;
        pincel.fillText(avisos[i].texto, avisos[i].x, avisos[i].y - (800 - restante) * 0.03);
      }
      pincel.globalAlpha = 1;
    },
  });

  addEventListener('keydown', (evento) => {
    if (evento.key === 'n' || evento.key === 'N') { inclinacion.calibrar(); if (partida.fase === 'jugando') partida.rotulo('Nivelada', 'así, como lo tienes, es el centro', 1100); }
    teclas.add(evento.key);
    if (evento.key.startsWith('Arrow')) evento.preventDefault();
    if ((evento.key === ' ' || evento.key === 'ArrowUp' || evento.key === 'w') && partida.fase === 'jugando') lanzar(partida);
  });
  addEventListener('keyup', (evento) => teclas.delete(evento.key));
  let ultimoPunteroX = null;
  lienzo.addEventListener('pointermove', (evento) => {
    const caja = lienzo.getBoundingClientRect();
    const x = (evento.clientX - caja.left) * (ANCHO / caja.width);
    // Con la inclinación mandando, el dedo solo se lleva la pala si se queda puesto y ARRASTRA.
    if (inclinacion.viva) {
      if (!dedoPuesto) return;
      if (!arrastrando && Math.abs(x - dedoDesdeX) < ARRASTRE_MINIMO) return;
      arrastrando = true;
    }
    empujeDelPuntero = ultimoPunteroX === null ? 0 : x - ultimoPunteroX;
    velocidadDePala = 0;
    ultimoPunteroX = x;
    palaX = x;
  });
  // Tocar también lleva la pala ahí (con el dedo no hay «mover» antes del primer toque).
  lienzo.addEventListener('pointerdown', (evento) => {
    if (partida.fase !== 'jugando') return;
    // Inclinando, un toque CORTO solo saca: si además llevara la pala al dedo, cada saque la sacaría
    // de su sitio. El dedo solo manda si se queda puesto y se arrastra.
    const caja = lienzo.getBoundingClientRect();
    dedoDesdeX = (evento.clientX - caja.left) * (ANCHO / caja.width);
    if (!inclinacion.viva) palaX = dedoDesdeX;
    ultimoPunteroX = null;
    dedoPuesto = true; arrastrando = false;
    lanzar(partida);
  });
  for (const suelta of ['pointerup', 'pointercancel']) addEventListener(suelta, () => { dedoPuesto = false; arrastrando = false; });

  window.RaveroRompeladrillos = Object.freeze({
    darCapsula(tipo) { const destino = partida.destinoDelPortal(); capsulas.push(tipo === 'portal' && destino ? { x: palaX, y: PALA.y - 4, tipo, texto: destino.icono, mundo: destino.clave } : { x: palaX, y: PALA.y - 4, tipo }); },
    empezarPrueba: (tipo) => empezarPrueba(partida, tipo),
    mobiliario: () => ({ compas: composicion.compasActual(), trampolines: trampolines.map(({ x, y, activo }) => ({ x: Math.round(x), y, activo })), agujeros: agujeros.map(({ x, y, pareja, abierto }) => ({ x, y, pareja, abierto })), capsulas: capsulas.map(({ tipo }) => tipo) }),
    composicion: () => ({ raiz: composicion.raiz.map((valor) => Math.round(valor * 100) / 100), energia: composicion.energia.map((valor) => Math.round(valor * 100) / 100), conAgujeros: [...composicion.flojos].sort((a, b) => a - b) }),
    estado: () => ({ mundo: partida.mundo, quedan: quedan(), fase: partida.fase, modo: modo && modo.tipo, prueba: prueba && `${prueba.tipo} ${prueba.hecho}/${prueba.objetivo}`, palaX: Math.round(palaX), sensorVivo: inclinacion.viva, puntos, bolasPerdidas, combo, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando, ladrillos: quedan(), notasTocadas: indiceDeNota, enLaPala, bolas: bolas.length }),
    // Para las pruebas.
    romperTodos() { for (const ladrillo of ladrillos) while (ladrillo.golpes > 0) romper(ladrillo, partida); },
    perderBola: () => perderBola(partida),
    romperAlgunos(cuantos) { let faltan = cuantos; for (const ladrillo of ladrillos) { if (!faltan) break; if (ladrillo.golpes > 0) { ladrillo.golpes = 1; romper(ladrillo, partida); faltan -= 1; } } },
    // Para las pruebas de rebote: una bola sin fuego en un sitio y con un rumbo, el muro entero, y cuántos golpes le quedan al muro.
    ponerBola(x, y, vx, vy) { enLaPala = false; fuegoHasta = 0; aTiempoHasta = 0; bolas = [{ x, y, vx, vy, rastro: [] }]; },
    rehacerMuro(nivel) { colocarLadrillos(nivel); capsulas = []; esperandoCancion = false; prueba = null; },   // sin prueba a medias: superarla enciende la bola y falsearía el recuento
    golpesDelMuro: () => ladrillos.reduce((suma, ladrillo) => suma + Math.max(0, ladrillo.golpes), 0),
    bola: () => (bolas[0] ? { x: bolas[0].x, y: bolas[0].y, vx: bolas[0].vx, vy: bolas[0].vy } : null),
    lanzar: () => lanzar(partida),
  });
})();
