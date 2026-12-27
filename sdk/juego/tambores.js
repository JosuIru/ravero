/**
 * TAMBORES DE LA CANCIÓN (2026-09-30). La batería de la canción calla: la tocas tú. Sus golpes de
 * verdad (bombo, caja con palmada, charles; sacados de la partitura) bajan por tres carriles y se
 * tocan cuando llegan a la línea. Suena lo que tocas, cuando lo tocas: si fallas, se oye el hueco.
 *
 * Como en los demás juegos no hay vidas: al acabar cada vuelta de la canción se mira la precisión;
 * con un 80 % entra la canción siguiente y por debajo del 45 % vuelve la anterior. Cada canción va a
 * su tempo: las notas caen con el pulso (el mismo trecho por pulso), así que las rápidas caen más
 * deprisa. El juicio resta la latencia de salida del audio: con auriculares Bluetooth lo que se
 * oye llega tarde, y sin esa cuenta todo parecería «a destiempo».
 *
 * EL SOLO (2026-10-01). Cargado dentro de otro juego (JuegosRavero: dos juegos, una partida), este
 * es su «solo de batería»: el otro juego lo da como premio (partida.pedirSolo()), dura ocho compases
 * de la canción que suena y al acabar devuelve al juego del que se venía con un premio según el
 * acierto. Durante el solo no se juzga la vuelta ni se cambia de canción.
 */
(function () {
  'use strict';
  const { golpesDe, color } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const LINEA = ALTO - 86, ARRIBA = 40;
  const CARRILES = [
    { nombre: 'bombo', pistas: ['kick'], teclas: ['d', 'D', 'ArrowLeft', 's', 'S'], rotulo: 'D', variable: '--bombo' },   // la F es de la pantalla completa
    { nombre: 'caja', pistas: ['snare', 'clap'], teclas: ['j', 'J', 'ArrowDown', ' ', 'ArrowUp'], rotulo: 'J', variable: '--caja' },
    { nombre: 'charles', pistas: ['hihat'], teclas: ['k', 'K', 'ArrowRight', 'l', 'L'], rotulo: 'K', variable: '--charles' },
  ];
  // En un lienzo estrecho (el del salmón, vertical) los carriles se estrechan para caber los tres.
  const SEPARACION_ENTRE_CARRILES = 20, ANCHO_DE_CARRIL = Math.min(150, Math.floor((ANCHO - 4 * SEPARACION_ENTRE_CARRILES) / 3));
  const centroDeCarril = (indice) => ANCHO / 2 + (indice - 1) * (ANCHO_DE_CARRIL + SEPARACION_ENTRE_CARRILES);
  // DIFICULTAD POR TRAMOS (2026-09-30, «van muy rápido»): la partitura entera eran ~6,5 golpes por
  // segundo entre los tres carriles, cayendo a 270-415 px/s. Ahora se toca un subconjunto que crece
  // con la escalera: en las primeras canciones solo golpes en negra (en el pulso), luego en corchea
  // y al final en semicorchea; y cada carril deja un hueco mínimo entre golpes. En la segunda vuelta
  // a la escalera se sube un tramo.
  // La separación va por carril: con una sola para todos, el bombo (un golpe en cada pulso) se comía
  // el tope y apenas quedaban caja y charles (medido: 64 de bombo, 11 de caja, 6 de charles).
  const TRAMOS = [
    { rejilla: 4, separacion: { bombo: 0.9, caja: 0.45, charles: 0.9 }, golpesPorSegundo: 2.4 },     // canciones 1-3: en el pulso
    { rejilla: 2, separacion: { bombo: 0.45, caja: 0.3, charles: 0.45 }, golpesPorSegundo: 3.4 },    // canciones 4-7: en corchea
    { rejilla: 1, separacion: { bombo: 0.25, caja: 0.2, charles: 0.25 }, golpesPorSegundo: 4.5 },    // canciones 8-10: todo
  ];
  const tramoDe = (partida) => Math.min(TRAMOS.length - 1, (partida.cancion < 3 ? 0 : partida.cancion < 7 ? 1 : 2) + partida.vuelta);
  // (2026-10-20, «el de la batería es muy difícil»: con todos los golpes «bien» (0,8) se quedaba justo
  // en el 80 % que pedía subir, así que solo se subía a base de perfectos. Ahora la precisión mide sobre
  // todo si se toca o no: bien 0,9, justo 0,7; se sube con el 70 %; y las ventanas crecen un 20 % para
  // la latencia del toque en el móvil.)
  const VENTANA_PERFECTA_BASE = 0.06, VENTANA_BUENA_BASE = 0.12, VENTANA_MAXIMA_BASE = 0.18;
  const VENTANA_MAXIMA = () => VENTANA_MAXIMA_BASE * partida.dificultad.ventana;
  const VENTANA_BUENA = () => VENTANA_BUENA_BASE * partida.dificultad.ventana;
  const VENTANA_PERFECTA = () => VENTANA_PERFECTA_BASE * partida.dificultad.ventana;
  const PIXELES_POR_PULSO = 95;             // antes 140: con dos segundos de vista las notas se leen antes de tocarlas
  const PRECISION_PARA_SUBIR_BASE = 0.7, PRECISION_PARA_BAJAR_BASE = 0.4, TRAMO_MINIMO_PARA_JUZGAR = 0.6;
  const PRECISION_PARA_BAJAR = () => PRECISION_PARA_BAJAR_BASE * partida.dificultad.exigencia;
  const PRECISION_PARA_SUBIR = () => Math.min(0.95, PRECISION_PARA_SUBIR_BASE * partida.dificultad.exigencia);
  const COMBO_DE_TENSION = 8, COMBO_DE_COMBATE = 24;
  // Milisegundos. Muchos motores de vibración no arrancan por debajo de ~25 ms (prueba de campo del mando,
  // web/vibrar.ts): con 18 y 10 la caja y el charles no se sentían.
  const VIBRACION_POR_CARRIL = { bombo: 45, caja: 30, charles: 25 };
  const PUNTOS = { perfecto: 30, bien: 15 };
  const COMPASES_DEL_SOLO = 8, PRECISION_DE_UN_BUEN_SOLO = 0.8;

  let escenario = null, tema = EscenariosRavero.temaDe('');
  let notas = [[], [], []];                 // por carril: tiempos dentro del bucle
  let segundosDelBucle = 30, pixelesPorSegundo = 280, latencia = 0;
  let puntos = 0, combo = 0, mejorCombo = 0;
  const resueltas = new Set();             // "vuelta:carril:indice"
  const cuentaDeVuelta = new Map();        // vuelta → { notas, valor }
  let vueltaJuzgada = 0, desdeAbsoluto = 0, precisionUltima = null;
  const destellos = [0, 0, 0];
  let juicio = null;                       // { texto, color, hasta }
  let solo = null;                         // { vuelveA, empezoEn, finEn, notas, valor } (tiempos del audio)

  function componer(partida) {
    const musica = partida.musica;
    const partitura = musica.partitura || { pistas: {} };
    const reloj = musica.tiempoEnBucle();
    segundosDelBucle = reloj.segundosDelBucle;
    const segundosPorPaso = partitura.segundosPorPaso || reloj.segundosPorPaso;
    pixelesPorSegundo = Math.max(170, Math.min(340, PIXELES_POR_PULSO * musica.manifiesto.tempo / 60));
    latencia = musica.latencia || 0;
    const tramo = TRAMOS[tramoDe(partida)];
    notas = CARRILES.map((carril) => {
      const tiempos = [];
      for (const golpe of golpesDe(partitura, carril.pistas)) {
        if (golpe.paso % tramo.rejilla) continue;          // solo los que caen en la rejilla del tramo
        const tiempo = golpe.paso * segundosPorPaso;
        if (tiempos.length && tiempo - tiempos[tiempos.length - 1] < tramo.separacion[carril.nombre]) continue;
        tiempos.push(tiempo);
      }
      return tiempos;
    });
    // Tope de golpes por segundo entre los tres carriles: si pasa, cede primero el charles, luego la
    // caja y al final el bombo; ninguno se queda con menos de un tercio de lo suyo.
    const tope = Math.floor(tramo.golpesPorSegundo * segundosDelBucle);
    for (const carril of [2, 1, 0]) {
      const sobran = notas[0].length + notas[1].length + notas[2].length - tope;
      if (sobran <= 0) break;
      const quedan = Math.max(Math.ceil(notas[carril].length / 3), notas[carril].length - sobran);
      const paso = notas[carril].length / quedan;
      notas[carril] = Array.from({ length: quedan }, (_vacio, indice) => notas[carril][Math.floor(indice * paso)]);
    }
    const genero = partitura.genero || (partida.niveles.nivel && partida.niveles.nivel.genero) || '';
    escenario = EscenariosRavero.crear({ genero, semilla: `${partitura.huella || genero}:tambores`, ancho: ANCHO, alto: ALTO, horizonte: ALTO - 30, velocidad: 40 });
    tema = escenario.tema;
    musica.fijarCapa('bateria', 0);          // la batería eres tú
  }

  // El instante que se OYE, en segundos desde que empezó el bucle (sin volver a cero en cada vuelta).
  function ahoraAbsoluto(musica) {
    const reloj = musica.tiempoEnBucle();
    latencia = musica.latencia || 0;         // en vivo: la calibración puede cambiar a mitad de partida
    return reloj.vuelta * segundosDelBucle + reloj.segundos - latencia;
  }

  function empezarTramo(partida) {
    const ahora = ahoraAbsoluto(partida.musica);
    desdeAbsoluto = ahora + 0.8;              // lo que ya estaba cayendo al empezar no cuenta
    resueltas.clear(); cuentaDeVuelta.clear();
    vueltaJuzgada = Math.floor(ahora / segundosDelBucle);
  }

  function apuntar(vuelta, valor) {
    const cuenta = cuentaDeVuelta.get(vuelta) || { notas: 0, valor: 0 };
    cuenta.notas += 1; cuenta.valor += valor;
    if (solo) { solo.notas += 1; solo.valor += valor; }
    cuentaDeVuelta.set(vuelta, cuenta);
  }

  function mostrarJuicio(texto, tono) { juicio = { texto, tono, hasta: performance.now() + 500 }; }

  // Un golpe del jugador en un carril: suena SIEMPRE (es su batería) y se busca la nota más cercana.
  function golpear(indiceDeCarril, partida) {
    if (partida.fase !== 'jugando') return;
    const musica = partida.musica;
    musica.tocarGolpe(CARRILES[indiceDeCarril].nombre, { velocidad: 0.85 });
    destellos[indiceDeCarril] = 1;
    const ahora = ahoraAbsoluto(musica);
    const vueltaAhora = Math.floor(ahora / segundosDelBucle);
    let mejor = null;
    for (const vuelta of [vueltaAhora - 1, vueltaAhora, vueltaAhora + 1]) {
      notas[indiceDeCarril].forEach((tiempo, indice) => {
        const absoluto = vuelta * segundosDelBucle + tiempo;
        const clave = `${vuelta}:${indiceDeCarril}:${indice}`;
        if (absoluto < desdeAbsoluto || resueltas.has(clave)) return;
        const desvio = Math.abs(absoluto - ahora);
        if (desvio <= VENTANA_MAXIMA() && (!mejor || desvio < mejor.desvio)) mejor = { clave, desvio, vuelta };
      });
    }
    if (!mejor) {
      // Un golpe al aire rompe la racha: si no, aporrear los tres carriles lo acertaría todo.
      if (combo > 0) mostrarJuicio('al aire', color('--tenue'));
      combo = 0;
      return;
    }
    resueltas.add(mejor.clave);
    // El golpe acertado se nota en la mano: el bombo más largo que la caja y el charles. (La vibración
    // con el bombo de la canción no llega aquí: la batería de la canción calla, la tocas tú.)
    JuegosRavero.vibrar(VIBRACION_POR_CARRIL[CARRILES[indiceDeCarril].nombre]);
    const calidad = mejor.desvio <= VENTANA_PERFECTA() ? 'perfecto' : mejor.desvio <= VENTANA_BUENA() ? 'bien' : 'justo';
    const valor = calidad === 'perfecto' ? 1 : calidad === 'bien' ? 0.9 : 0.7;
    partida.voz.acierto();
    apuntar(mejor.vuelta, valor);
    combo += 1; mejorCombo = Math.max(mejorCombo, combo);
    const multiplicador = 1 + Math.min(3, Math.floor(combo / 16));
    // En un solo los golpes no puntúan uno a uno: el premio es del juego que lo dio, a su escala.
    if (!solo) puntos += Math.round((PUNTOS[calidad] || 8) * multiplicador);
    mostrarJuicio(calidad === 'perfecto' ? '¡perfecto!' : calidad, calidad === 'perfecto' ? color(CARRILES[indiceDeCarril].variable) : color('--texto'));
    partida.particulas.emitir(centroDeCarril(indiceDeCarril), LINEA, color(CARRILES[indiceDeCarril].variable), calidad === 'perfecto' ? 14 : 7, 2.6); if (calidad === 'perfecto') partida.efectos.onda(centroDeCarril(indiceDeCarril), LINEA, color(CARRILES[indiceDeCarril].variable), 70, 340);
    if (combo > 0 && combo % 16 === 0) { musica.efecto('subida'); partida.rotulo(`¡${combo} seguidos!`, `×${multiplicador}`, 900); }
  }

  // Acaba una vuelta de la canción: ¿cuánto se ha tocado bien?
  function juzgarVuelta(vuelta, partida) {
    const cuenta = cuentaDeVuelta.get(vuelta);
    cuentaDeVuelta.delete(vuelta);
    if (solo) return;                        // el solo no cambia de canción: se juzga entero al acabar
    const inicio = vuelta * segundosDelBucle;
    const jugado = 1 - Math.max(0, Math.min(1, (desdeAbsoluto - inicio) / segundosDelBucle));
    if (!cuenta || !cuenta.notas || jugado < TRAMO_MINIMO_PARA_JUZGAR || partida.cambiando) return;
    const precision = cuenta.valor / cuenta.notas;
    precisionUltima = precision;
    const porcentaje = Math.round(precision * 100);
    if (precision >= PRECISION_PARA_SUBIR()) {
      partida.rotulo(`${porcentaje} % · ¡a la siguiente!`, 'entra otra canción', 1500);
      partida.musica.efecto('subidon', { ya: true });
      partida.avanzar('tension');
    } else if (precision < PRECISION_PARA_BAJAR() && partida.cancion > 0) {
      partida.rotulo(`${porcentaje} %`, 'vuelve la canción anterior', 1500);
      partida.retroceder('calma');
    } else {
      partida.rotulo(`${porcentaje} %`, `con un ${Math.round(PRECISION_PARA_SUBIR() * 100)} %, canción siguiente`, 1400);
    }
  }

  // El solo ha durado sus compases: de vuelta al juego del que se venía, con el premio.
  function terminarElSolo(estaPartida) {
    const precision = solo.notas ? solo.valor / solo.notas : 0;
    const premio = Math.round(precision * solo.premioMaximo * (1 + estaPartida.vuelta));
    puntos += premio;
    if (precision >= PRECISION_DE_UN_BUEN_SOLO) estaPartida.musica.efecto('impacto', { ya: true });
    const vuelveA = solo.vuelveA;
    solo.finEn = Infinity;                   // por si el cruce no se puede hacer en este paso: no se repite el premio
    if (estaPartida.cruzarA(vuelveA, { rotulo: [`Solo de batería: ${Math.round(precision * 100)} %`, `+${premio}`] })) return;
    solo = null;                             // no hay adónde volver: se queda tocando como juego normal
  }

  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'tambores',
    titulo: 'Tambores de la canción',
    lema: 'La batería eres tú',
    // Como juego, la escalera; como solo dentro de otro juego, lo que dura y qué da.
    instrucciones: () => (solo ? [
      'Solo de batería: ocho compases en los que la batería de la canción calla y la tocas tú. Sus golpes bajan por tres carriles (bombo, caja, charles): tócalos al llegar a la línea.',
      'Teclado: D, J, K (o ←, ↓, →). Con el dedo, el carril.',
      'Al acabar vuelves solo al juego, con un premio según el acierto. No se sube ni se baja de canción.',
    ] : [
      'La batería la tocas tú: sus golpes bajan por tres carriles (bombo, caja, charles) y se tocan al llegar a la línea.',
      'Teclado: D, J, K (o ←, ↓, →). Con el dedo, el carril.',
      'Al acabar la vuelta: 70 % de acierto, canción siguiente; menos del 40 %, la anterior.',
    ]),
    estadoInicial: 'calma',
    empezar(estaPartida) {
      puntos = 0; combo = 0; mejorCombo = 0; precisionUltima = null;
      componer(estaPartida);
      empezarTramo(estaPartida);
    },
    alCambiarDeCancion(estaPartida) {
      componer(estaPartida);
      empezarTramo(estaPartida);
    },
    // Otro juego da un solo: ocho compases de la canción que suena, y de vuelta.
    alEntrarAlMundo(estaPartida, equipaje) {
      const musica = estaPartida.musica;
      puntos = equipaje.puntos; combo = 0; precisionUltima = null; juicio = null;
      componer(estaPartida);
      empezarTramo(estaPartida);
      solo = { vuelveA: equipaje.desde, empezoEn: musica.contexto.currentTime, finEn: JuegosRavero.dentroDeCompases(musica, COMPASES_DEL_SOLO), notas: 0, valor: 0, premioMaximo: Number(equipaje.premioMaximo) || 200 };
    },
    alSalirDelMundo(estaPartida) {
      estaPartida.musica.fijarCapa('bateria', null);   // la batería vuelve a ser de la canción
      solo = null;
    },
    puntos: () => puntos,
    resumen: () => (mejorCombo ? `mejor combo: ${mejorCombo}` : ''),
    marcador: () => `·   ${puntos}   ·   racha ${combo}${precisionUltima !== null ? `   ·   última vuelta ${Math.round(precisionUltima * 100)} %` : ''}`,
    progreso: () => {
      const musica = partida.musica;
      return musica && musica.sonando ? musica.tiempoEnBucle().segundos / segundosDelBucle : 0;
    },
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      if (solo && musica.contexto.currentTime >= solo.finEn) { terminarElSolo(estaPartida); return; }
      const ahora = ahoraAbsoluto(musica);
      // Las notas que pasan sin tocar son fallos.
      const vueltaAhora = Math.floor(ahora / segundosDelBucle);
      for (const vuelta of [vueltaAhora - 1, vueltaAhora]) {
        notas.forEach((tiempos, carril) => tiempos.forEach((tiempo, indice) => {
          const absoluto = vuelta * segundosDelBucle + tiempo;
          if (absoluto < desdeAbsoluto || absoluto > ahora - VENTANA_MAXIMA()) return;
          const clave = `${vuelta}:${carril}:${indice}`;
          if (resueltas.has(clave)) return;
          resueltas.add(clave);
          apuntar(vuelta, 0);
          if (combo >= 4) mostrarJuicio('fallo', color('--fallo'));
          combo = 0; partida.voz.fallo();
        }));
      }
      // Cada vuelta, en cuanto ya no le puede llegar ningún golpe, se juzga.
      while (Math.floor((ahora - VENTANA_MAXIMA()) / segundosDelBucle) > vueltaJuzgada) {
        juzgarVuelta(vueltaJuzgada, estaPartida);
        vueltaJuzgada += 1;
        for (const clave of resueltas) if (Number(clave.split(':')[0]) < vueltaJuzgada - 1) resueltas.delete(clave);
      }
      musica.estado(combo >= COMBO_DE_COMBATE ? 'combate' : combo >= COMBO_DE_TENSION ? 'tension' : 'calma');
      for (let carril = 0; carril < destellos.length; carril += 1) destellos[carril] *= 0.85;
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      if (!escenario) {
        if (musica) componer(estaPartida);
        else { pincel.fillStyle = '#0f1016'; pincel.fillRect(0, 0, ANCHO, ALTO); return; }
      }
      const sonando = musica && musica.sonando;
      const reloj = sonando ? musica.tiempoEnBucle() : { vuelta: 0, segundos: 0 };
      escenario.dibujar(pincel, reloj.vuelta * segundosDelBucle + reloj.segundos, { latido, bombo: latido, intensidad: combo >= COMBO_DE_COMBATE ? 1 : combo >= COMBO_DE_TENSION ? 0.55 : 0.2 });
      pincel.globalAlpha = 0.45; pincel.fillStyle = '#05060a'; pincel.fillRect(0, 0, ANCHO, ALTO); pincel.globalAlpha = 1;
      const ahora = sonando ? ahoraAbsoluto(musica) : 0;
      const vueltaAhora = Math.floor(ahora / segundosDelBucle);
      const tactil = JuegosRavero.esTactil();
      CARRILES.forEach((carril, indice) => {
        const centro = centroDeCarril(indice), tono = color(carril.variable);
        // El carril, con las marcas del pulso que bajan.
        pincel.globalAlpha = 0.12 + 0.25 * destellos[indice]; pincel.fillStyle = tono;
        pincel.fillRect(centro - ANCHO_DE_CARRIL / 2, ARRIBA, ANCHO_DE_CARRIL, LINEA + 40 - ARRIBA);
        const segundosPorPulso = 60 / (musica ? musica.manifiesto.tempo : 120);
        pincel.globalAlpha = 0.12; pincel.fillStyle = '#ffffff';
        for (let pulso = Math.ceil(ahora / segundosPorPulso); ; pulso += 1) {
          const y = LINEA - (pulso * segundosPorPulso - ahora) * pixelesPorSegundo;
          if (y < ARRIBA) break;
          pincel.fillRect(centro - ANCHO_DE_CARRIL / 2, y, ANCHO_DE_CARRIL, pulso % 4 === 0 ? 2 : 1);
        }
        // Las notas que bajan (esta vuelta y la siguiente).
        for (const vuelta of [vueltaAhora, vueltaAhora + 1]) {
          notas[indice].forEach((tiempo, indiceDeNota) => {
            const absoluto = vuelta * segundosDelBucle + tiempo;
            if (absoluto < desdeAbsoluto || resueltas.has(`${vuelta}:${indice}:${indiceDeNota}`)) return;
            const y = LINEA - (absoluto - ahora) * pixelesPorSegundo;
            if (y < ARRIBA - 20 || y > LINEA + 30) return;
            pincel.globalAlpha = 1; pincel.fillStyle = tono;
            pincel.beginPath(); pincel.roundRect(centro - ANCHO_DE_CARRIL / 2 + 12, y - 9, ANCHO_DE_CARRIL - 24, 18, 9); pincel.fill();
            pincel.globalAlpha = 0.5; pincel.fillStyle = '#ffffff';
            pincel.fillRect(centro - ANCHO_DE_CARRIL / 2 + 22, y - 5, ANCHO_DE_CARRIL - 44, 3);
          });
        }
        // La línea y el parche: se enciende al tocar.
        pincel.globalAlpha = 0.5 + 0.5 * destellos[indice]; pincel.strokeStyle = tono; pincel.lineWidth = 3 + 3 * destellos[indice];
        pincel.beginPath(); pincel.roundRect(centro - ANCHO_DE_CARRIL / 2 + 6, LINEA - 14, ANCHO_DE_CARRIL - 12, 28, 14); pincel.stroke();
        pincel.globalAlpha = 0.9; pincel.fillStyle = tono; pincel.font = '700 15px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
        pincel.fillText(tactil ? carril.nombre : `${carril.rotulo} · ${carril.nombre}`, centro, LINEA + 32);
      });
      pincel.globalAlpha = 1;
      if (solo && musica) {
        // El solo: lo que queda.
        const queda = Math.max(0, Math.min(1, (solo.finEn - musica.contexto.currentTime) / (solo.finEn - solo.empezoEn)));
        pincel.globalAlpha = 0.95; pincel.fillStyle = color('--charles'); pincel.font = '800 15px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
        pincel.fillText(`SOLO DE BATERÍA${solo.notas ? ` · ${Math.round(solo.valor / solo.notas * 100)} %` : ''}`, ANCHO / 2, ALTO - 20);   // abajo: arriba taparía las notas que entran
        pincel.fillRect(ANCHO / 2 - 110 * queda, ALTO - 9, 220 * queda, 3);
        pincel.globalAlpha = 1;
      }
      if (juicio && performance.now() < juicio.hasta) {
        pincel.globalAlpha = Math.min(1, (juicio.hasta - performance.now()) / 250);
        pincel.fillStyle = juicio.tono; pincel.font = '800 26px system-ui'; pincel.textAlign = 'center';
        pincel.fillText(juicio.texto, ANCHO / 2, ARRIBA + 50);
        pincel.globalAlpha = 1;
      }
      if (combo >= 4) {
        pincel.fillStyle = color('--texto'); pincel.globalAlpha = 0.85; pincel.font = '700 18px system-ui'; pincel.textAlign = 'center';
        pincel.fillText(`${combo}`, ANCHO / 2, ARRIBA + 82);
        pincel.globalAlpha = 1;
      }
    },
  });

  addEventListener('keydown', (evento) => {
    if (evento.repeat || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    const carril = CARRILES.findIndex((candidato) => candidato.teclas.includes(evento.key));
    if (carril < 0 || partida.fase !== 'jugando') return;
    evento.preventDefault();
    golpear(carril, partida);
  });
  // Con el dedo: el carril es el tercio del lienzo que se toca (varios dedos a la vez valen).
  lienzo.addEventListener('pointerdown', (evento) => {
    if (partida.fase !== 'jugando') return;
    const caja = lienzo.getBoundingClientRect();
    const x = (evento.clientX - caja.left) * (ANCHO / caja.width);
    const carril = CARRILES.reduce((elegido, _carril, indice) => (Math.abs(centroDeCarril(indice) - x) < Math.abs(centroDeCarril(elegido) - x) ? indice : elegido), 0);
    golpear(carril, partida);
  });

  window.RaveroTambores = Object.freeze({
    solo: () => solo && { vuelveA: solo.vuelveA, notas: solo.notas },
    estado: () => ({ fase: partida.fase, velocidad: Math.round(pixelesPorSegundo), golpesPorSegundo: Math.round((notas[0].length + notas[1].length + notas[2].length) / segundosDelBucle * 10) / 10, puntos, combo, mejorCombo, precision: precisionUltima, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando, notas: notas.map((carril) => carril.length), latencia: Math.round(latencia * 1000) }),
    // Para las pruebas: un batería que acierta (o no) solo.
    piloto(activo, desvioMs = 0, acierto = 1) {
      clearInterval(window.__pilotoTambores);
      if (!activo) return;
      const tocadas = new Set();
      window.__pilotoTambores = setInterval(() => {
        const musica = partida.musica;
        if (!musica || partida.fase !== 'jugando') return;
        const ahora = ahoraAbsoluto(musica) + desvioMs / 1000;
        const vuelta = Math.floor(ahora / segundosDelBucle);
        notas.forEach((tiempos, carril) => tiempos.forEach((tiempo, indice) => {
          const absoluto = vuelta * segundosDelBucle + tiempo;
          const clave = `${vuelta}:${carril}:${indice}`;
          if (absoluto >= desdeAbsoluto && Math.abs(absoluto - ahora) < 0.012 && !tocadas.has(clave)) {
            tocadas.add(clave);
            if (Math.random() < acierto) golpear(carril, partida);
          }
        }));
      }, 5);
    },
  });
})();
