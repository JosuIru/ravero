/**
 * SURF DEL BAJO (2026-09-30). La ola ES la línea de bajo de la canción: cada nota del bajo es una
 * cresta o un valle a la altura de su tono, y entre nota y nota la ola sube o baja suave. El surfista
 * va pegado a ella y SALTA cuando se toca; saltar mientras la ola sube lo lanza más alto (se suma la
 * pendiente), así se llega a las notas de la melodía, que flotan por encima. Mantener pulsado en el
 * aire planea; ↓ (o el móvil inclinado hacia abajo) baja en picado. Caer en una bajada, a favor, es
 * una «caída limpia».
 *
 * (Rehecho el 2026-09-30: antes el surfista despegaba SOLO en cada subida y pulsar le hacía pesar
 * para no despegar. «Es extraño, no sé cómo se maneja»: el mando iba al revés de lo que se espera.)
 *
 * Al acabar cada vuelta: con la mitad de las notas cogidas entra la canción siguiente; con menos
 * de un 15 %, vuelve la anterior. La ola corre con el tempo (el mismo trecho por pulso).
 *
 * EL PORTAL AL CORREDOR (2026-10-01, a petición). Sobre la cresta más alta de la segunda mitad de la
 * vuelta flota un aro. Con seis notas cogidas en esa vuelta se abre, y atravesarlo en un salto lleva
 * al corredor: la misma canción sin cortarse (JuegosRavero: dos juegos, una partida), con los puntos
 * puestos. Es optativo: quien no salta a por él sigue surfeando.
 */
(function () {
  'use strict';
  const { melodiaDe, color } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const BASE = ALTO - 70, AMPLITUD = 150, X_DEL_SURFISTA = 210;
  // Un salto en llano sube ~100 px; sobre una subida se le suma parte de la pendiente, con techo para
  // no salirse del lienzo (sin techo, una subida empinada lo lanzaba a 412 px).
  const GRAVEDAD = 1500, SALTO = 540, PARTE_DE_LA_PENDIENTE = 0.7, SALTO_MAXIMO = 860;
  const PLANEO = 0.4, PICADO = 2.6, MEMORIA_DE_SALTO = 0.15, BAJADA_DE_CAIDA_LIMPIA = -120;
  const SEGUNDOS_DE_AYUDA = 5;
  const PIXELES_POR_PULSO = 150, RADIO_DE_NOTA = 26;
  const PROPORCION_PARA_SUBIR_BASE = 0.5, PROPORCION_PARA_BAJAR = 0.15, TRAMO_MINIMO_PARA_JUZGAR = 0.6;
  const PROPORCION_PARA_SUBIR = () => PROPORCION_PARA_SUBIR_BASE * partida.dificultad.exigencia;
  const PUNTOS_POR_NOTA = 10, PUNTOS_POR_CAIDA_LIMPIA = 5;
  const NOTAS_PARA_EL_PORTAL_BASE = 6, RADIO_DEL_PORTAL = 38, ALTURA_DEL_PORTAL_SOBRE_LA_OLA = 76;
  const NOTAS_PARA_EL_PORTAL = () => Math.max(1, Math.round(NOTAS_PARA_EL_PORTAL_BASE * partida.dificultad.exigencia));
  const PISTAS_DE_BAJO = ['bass', 'bass_synth', 'reese', 'bass_mid', 'sub'];

  const inclinacion = MovilRavero.crearInclinacion();
  const surfista = { altura: 0, vy: 0, enLaOla: true, giro: 0 };
  let pulsando = false, picado = false, saltoPedidoHasta = 0, ayudaHasta = 0;
  let escenario = null, tema = EscenariosRavero.temaDe('');
  const CAIDAS_LIMPIAS_PARA_EL_SOLO = 5;
  const PREMIO_DEL_SOLO = 300;          // un solo perfecto, en los puntos de este juego
  let soloDado = false, caidasLimpiasEnLaCancion = 0;   // el solo de batería: uno por canción
  let portalAlCorredor = null;              // { tiempo, altura }: el aro que lleva al corredor
  let puntosDeOla = [], notas = [];         // puntos de la ola: { tiempo, altura }; notas: { tiempo, altura, midi }
  let segundosDelBucle = 30, pixelesPorSegundo = 300;
  let puntos = 0, racha = 0, caidasLimpias = 0;
  const cogidas = new Set(), cuentaDeVuelta = new Map();
  let vueltaVista = 0, tramoDesde = 0, sobreLaOlaMaximo = 0;   // (para las pruebas: lo más alto que ha volado)
  const estela = [];

  // La altura de la ola en un instante del bucle: interpolación suave entre los puntos (uno por nota del bajo).
  function ola(segundos) {
    if (!puntosDeOla.length) return AMPLITUD / 2;
    const t = ((segundos % segundosDelBucle) + segundosDelBucle) % segundosDelBucle;
    let indice = puntosDeOla.length - 1;
    for (let i = 0; i < puntosDeOla.length; i += 1) { if (puntosDeOla[i].tiempo > t) break; indice = i; }
    const desde = puntosDeOla[indice], hacia = puntosDeOla[(indice + 1) % puntosDeOla.length];
    const duracion = ((hacia.tiempo - desde.tiempo) + segundosDelBucle) % segundosDelBucle || segundosDelBucle;
    const fraccion = (((t - desde.tiempo) + segundosDelBucle) % segundosDelBucle) / duracion;
    return desde.altura + (hacia.altura - desde.altura) * (1 - Math.cos(Math.PI * Math.min(1, fraccion))) / 2;
  }
  const pendiente = (segundos) => (ola(segundos + 0.01) - ola(segundos - 0.01)) / 0.02;   // px/s hacia arriba

  function componer(partida) {
    const musica = partida.musica;
    const partitura = musica.partitura || { pistas: {} };
    const reloj = musica.tiempoEnBucle();
    segundosDelBucle = reloj.segundosDelBucle;
    const segundosPorPaso = partitura.segundosPorPaso || reloj.segundosPorPaso;
    pixelesPorSegundo = Math.max(240, Math.min(520, PIXELES_POR_PULSO * musica.manifiesto.tempo / 60));
    const bajo = PISTAS_DE_BAJO.map((pista) => (partitura.pistas || {})[pista]).find((lista) => lista && lista.length) || [];
    const tonos = bajo.map((nota) => nota.midi);
    const grave = Math.min(...tonos), agudo = Math.max(...tonos);
    puntosDeOla = [];
    for (const nota of bajo) {
      const tiempo = nota.paso * segundosPorPaso;
      if (puntosDeOla.length && tiempo - puntosDeOla[puntosDeOla.length - 1].tiempo < 0.12) continue;
      puntosDeOla.push({ tiempo, altura: agudo > grave ? 20 + ((nota.midi - grave) / (agudo - grave)) * AMPLITUD : AMPLITUD / 2 });
    }
    if (puntosDeOla.length < 4) {
      // Sin bajo en el bucle: una ola al pulso.
      puntosDeOla = Array.from({ length: Math.round(segundosDelBucle / (segundosPorPaso * 8)) }, (_vacio, indice) => ({ tiempo: indice * segundosPorPaso * 8, altura: indice % 2 ? AMPLITUD : 30 }));
    }
    // El aro del portal: sobre la cresta más alta de la segunda mitad (un salto en llano llega).
    const crestas = puntosDeOla.filter((punto) => punto.tiempo > segundosDelBucle * 0.5 && punto.tiempo < segundosDelBucle * 0.92).sort((una, otra) => otra.altura - una.altura);
    portalAlCorredor = crestas.length ? { tiempo: crestas[0].tiempo, altura: crestas[0].altura + ALTURA_DEL_PORTAL_SOBRE_LA_OLA } : null;
    const melodia = melodiaDe(partitura);
    const alturas = melodia.map((nota) => nota.midi);
    const bajaMelodia = Math.min(...alturas), altaMelodia = Math.max(...alturas);
    notas = [];
    let anterior = -Infinity;
    for (const nota of melodia) {
      const tiempo = nota.paso * segundosPorPaso;
      if (tiempo - anterior < 0.2) continue;
      const relativa = altaMelodia > bajaMelodia ? (nota.midi - bajaMelodia) / (altaMelodia - bajaMelodia) : 0.5;
      notas.push({ tiempo, midi: nota.midi, altura: ola(tiempo) + 34 + relativa * 120 });
      anterior = tiempo;
    }
    const genero = partitura.genero || (partida.niveles.nivel && partida.niveles.nivel.genero) || '';
    escenario = EscenariosRavero.crear({ genero, semilla: `${partitura.huella || genero}:surf`, ancho: ANCHO, alto: ALTO, horizonte: BASE - 40, velocidad: pixelesPorSegundo });
    tema = escenario.tema;
  }

  const cogidasEnLaVuelta = (vuelta) => (cuentaDeVuelta.get(vuelta) || { cogidas: 0 }).cogidas;
  const portalAbierto = (vuelta, partida) => Boolean(partida.destinoDelPortal()) && cogidasEnLaVuelta(vuelta) >= NOTAS_PARA_EL_PORTAL();

  function empezarTramo(partida) {
    const { segundos, vuelta } = partida.musica.tiempoEnBucle();
    vueltaVista = vuelta; tramoDesde = segundos;
    cogidas.clear(); cuentaDeVuelta.clear();
    notas.forEach((nota, indice) => { if (nota.tiempo < segundos + 0.3) cogidas.add(`${vuelta}:${indice}`); });
    Object.assign(surfista, { altura: ola(segundos), vy: 0, enLaOla: true });
  }

  function juzgarVuelta(vuelta, partida) {
    const cuenta = cuentaDeVuelta.get(vuelta) || { cogidas: 0 };
    cuentaDeVuelta.delete(vuelta);
    const jugado = 1 - tramoDesde / segundosDelBucle;
    tramoDesde = 0;
    const total = notas.length;
    if (!total || jugado < TRAMO_MINIMO_PARA_JUZGAR || partida.cambiando) return;
    const proporcion = cuenta.cogidas / (total * jugado);
    const porcentaje = Math.round(Math.min(1, proporcion) * 100);
    if (proporcion >= PROPORCION_PARA_SUBIR()) {
      partida.rotulo(`${porcentaje} % de las notas`, 'entra la canción siguiente', 1500);
      partida.musica.efecto('subidon', { ya: true });
      partida.avanzar('tension');
    } else if (proporcion < PROPORCION_PARA_BAJAR && partida.cancion > 0) {
      partida.rotulo(`${porcentaje} % de las notas`, 'vuelve la canción anterior', 1500);
      partida.retroceder('calma');
    } else partida.rotulo(`${porcentaje} % de las notas`, `con la mitad, canción siguiente`, 1400);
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
    clave: 'surf',
    icono: '🏄', nombreCorto: 'el surf',   // con lo que otro juego rotula el portal que trae aquí
    titulo: 'Surf del bajo',
    lema: 'La ola es el bajo',
    instrucciones: [
      'La ola es el bajo. Toca (o espacio) para saltar: en una subida vuelas más alto. Mantén para planear; ↓ en picado.',
      'Coge las notas de la melodía que flotan sobre la ola. Caer en una bajada es una caída limpia.',
      'La mitad de las notas de una vuelta: canción siguiente.',
      'Portal a otro juego: con seis notas se abre el aro, crúzalo saltando. Cinco caídas limpias dan un solo de batería.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: 'nivelar', tecla: 'n' }],
    empezar(estaPartida) {
      mejorDeLaPartida = 0; soloDado = false; caidasLimpiasEnLaCancion = 0;
      puntos = 0; racha = 0; caidasLimpias = 0;
      componer(estaPartida);
      empezarTramo(estaPartida);
      ayudaHasta = estaPartida.ahora() + SEGUNDOS_DE_AYUDA * 1000;
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.calibrar(); });
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Se llega del corredor por su portal: la misma canción, por donde va, con los puntos que se traían.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos; racha = 0; pulsando = false; picado = false; saltoPedidoHasta = 0; estela.length = 0;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      componer(estaPartida);
      empezarTramo(estaPartida);
      inclinacion.calibrar();
      ayudaHasta = estaPartida.ahora() + SEGUNDOS_DE_AYUDA * 1000;
      estaPartida.musica.efecto('impacto', { ya: true });
    },
    alCambiarDeCancion(estaPartida) { soloDado = false; caidasLimpiasEnLaCancion = 0; if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo); componer(estaPartida); empezarTramo(estaPartida); ayudaHasta = estaPartida.ahora() + 2500; },
    puntos: () => puntos,
    resumen: () => (mejorDeLaPartida ? `mejor racha: ${mejorDeLaPartida}` : ''),
    marcador: () => `·   ${puntos}   ·   racha ${racha}`,
    objetivo: () => {
      const cogidas = cogidasEnLaVuelta(vueltaVista), total = notas.length;
      const destino = partida.destinoDelPortal();
      const portal = !destino ? '' : cogidas >= NOTAS_PARA_EL_PORTAL() ? `   ·   portal ${destino.icono} abierto: cruza el aro saltando` : `   ·   portal ${destino.icono}: ${cogidas}/${NOTAS_PARA_EL_PORTAL()} notas`;
      return `canción siguiente: la mitad de las notas (${cogidas}/${Math.ceil(total * PROPORCION_PARA_SUBIR())})${portal}`;
    },
    progreso: () => { const musica = partida.musica; return musica && musica.sonando ? musica.tiempoEnBucle().segundos / segundosDelBucle : 0; },
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      const { segundos, vuelta } = musica.tiempoEnBucle();
      if (vuelta !== vueltaVista) {
        juzgarVuelta(vueltaVista, estaPartida);
        vueltaVista = vuelta;
        for (const clave of cogidas) if (!clave.startsWith(`${vuelta}:`) && !clave.startsWith(`${vuelta - 1}:`)) cogidas.delete(clave);
      }
      const enPicado = picado || (inclinacion.viva && inclinacion.vector().y > 0.3);
      const alturaDeLaOla = ola(segundos), subida = pendiente(segundos);
      if (surfista.enLaOla) {
        surfista.altura = alturaDeLaOla;
        surfista.vy = subida;
        if (estaPartida.ahora() < saltoPedidoHasta) {
          // El salto: fijo, más lo que empuje la ola si está subiendo.
          saltoPedidoHasta = 0;
          surfista.enLaOla = false;
          surfista.vy = Math.min(SALTO_MAXIMO, SALTO + Math.max(0, subida) * PARTE_DE_LA_PENDIENTE);
          estaPartida.particulas.emitir(X_DEL_SURFISTA, BASE - surfista.altura, tema.secundario, 8, 2.2);
        }
      } else {
        // Mantener pulsado al caer planea; en picado se baja deprisa.
        const factor = enPicado ? PICADO : (pulsando && surfista.vy < 0 ? PLANEO : 1);
        surfista.vy -= GRAVEDAD * factor * dt;
        surfista.altura += surfista.vy * dt;
        sobreLaOlaMaximo = Math.max(sobreLaOlaMaximo, surfista.altura - alturaDeLaOla);
        if (surfista.altura <= alturaDeLaOla) {
          surfista.enLaOla = true; surfista.altura = alturaDeLaOla;
          // Caer en una bajada, a favor de la ola: caída limpia. Caer en otro sitio no castiga.
          if (subida < BAJADA_DE_CAIDA_LIMPIA) { instrumentoDe(musica).tocar('bajo', acordeSeguro(musica, 36)[0], { duracion: 0.4, velocidad: 1 }); caidasLimpias += 1; caidasLimpiasEnLaCancion += 1; if (!soloDado && caidasLimpiasEnLaCancion >= CAIDAS_LIMPIAS_PARA_EL_SOLO && estaPartida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true; puntos += PUNTOS_POR_CAIDA_LIMPIA * (1 + estaPartida.vuelta); estaPartida.particulas.emitir(X_DEL_SURFISTA, BASE - alturaDeLaOla, tema.linea, 10, 2.4); }
        }
      }
      // La tabla se inclina con la ola (o con el vuelo), suave y con tope: antes daba bandazos.
      const inclinacionBuscada = Math.max(-0.5, Math.min(0.5, surfista.enLaOla ? Math.atan2(-subida, pixelesPorSegundo) : Math.atan2(-surfista.vy, pixelesPorSegundo * 1.6)));
      surfista.giro += (inclinacionBuscada - surfista.giro) * 0.12;
      estela.push(surfista.altura); if (estela.length > 16) estela.shift();
      // El portal al corredor: abierto con las notas de esta vuelta, se cruza atravesando el aro.
      if (portalAlCorredor && portalAbierto(vuelta, estaPartida) && !estaPartida.cambiando
        && Math.abs((portalAlCorredor.tiempo - segundos) * pixelesPorSegundo) < 22 && Math.abs(surfista.altura + 16 - portalAlCorredor.altura) < RADIO_DEL_PORTAL) {
        if (estaPartida.cruzarA(estaPartida.destinoDelPortal().clave)) return;
      }
      // Notas de la melodía.
      notas.forEach((nota, indice) => {
        const clave = `${vuelta}:${indice}`;
        if (cogidas.has(clave)) return;
        const distancia = (nota.tiempo - segundos) * pixelesPorSegundo;
        if (Math.abs(distancia) < 18 && Math.abs(surfista.altura + 16 - nota.altura) < RADIO_DE_NOTA) {
          cogidas.add(clave);
          racha += 1;
          mejorDeLaPartida = Math.max(mejorDeLaPartida, racha);
          puntos += PUNTOS_POR_NOTA * (1 + Math.min(3, Math.floor(racha / 8)));
          const cuenta = cuentaDeVuelta.get(vuelta) || { cogidas: 0 };
          cuenta.cogidas += 1; cuentaDeVuelta.set(vuelta, cuenta);
          estaPartida.voz.nota(nota.midi, { duracion: 0.5 }); estaPartida.voz.acierto();
          estaPartida.particulas.emitir(X_DEL_SURFISTA, BASE - nota.altura, tema.moneda, 9, 2.4); estaPartida.efectos.chispas(X_DEL_SURFISTA, BASE - nota.altura, tema.moneda, 8);
          if (racha % 8 === 0) musica.efecto('subida');
        } else if (distancia < -20) { cogidas.add(clave); racha = 0; estaPartida.voz.fallo(); }
      });
      musica.estado(racha >= 16 ? 'combate' : racha >= 5 ? 'tension' : 'calma');
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      if (!escenario) {
        if (musica) componer(estaPartida);
        else { pincel.fillStyle = '#0f1016'; pincel.fillRect(0, 0, ANCHO, ALTO); return; }
      }
      const reloj = musica && musica.sonando ? musica.tiempoEnBucle() : { vuelta: 0, segundos: 0 };
      const segundos = reloj.segundos;
      escenario.dibujar(pincel, reloj.vuelta * segundosDelBucle + segundos, { latido, bombo: latido, intensidad: racha >= 16 ? 1 : racha >= 5 ? 0.55 : 0.2 });
      const yDeLaOla = (x) => BASE - ola(segundos + (x - X_DEL_SURFISTA) / pixelesPorSegundo);
      // La ola: relleno con degradado y una cresta encendida.
      const degradado = pincel.createLinearGradient(0, BASE - AMPLITUD - 30, 0, ALTO);
      degradado.addColorStop(0, tema.secundario); degradado.addColorStop(0.35, tema.suelo[0]); degradado.addColorStop(1, tema.suelo[1]);
      pincel.beginPath(); pincel.moveTo(0, ALTO);
      for (let x = 0; x <= ANCHO + 6; x += 6) pincel.lineTo(x, yDeLaOla(x));
      pincel.lineTo(ANCHO, ALTO); pincel.globalAlpha = 0.85; pincel.fillStyle = degradado; pincel.fill();
      pincel.globalAlpha = 0.9; pincel.strokeStyle = tema.linea; pincel.lineWidth = 3; pincel.beginPath();
      for (let x = 0; x <= ANCHO + 6; x += 6) pincel.lineTo(x, yDeLaOla(x));
      pincel.stroke();
      // Espuma a cada pulso.
      const segundosPorPulso = 60 / (musica ? musica.manifiesto.tempo : 120);
      pincel.fillStyle = '#ffffff';
      for (let pulso = Math.floor((segundos - X_DEL_SURFISTA / pixelesPorSegundo) / segundosPorPulso); pulso * segundosPorPulso < segundos + (ANCHO - X_DEL_SURFISTA) / pixelesPorSegundo; pulso += 1) {
        const x = X_DEL_SURFISTA + (pulso * segundosPorPulso - segundos) * pixelesPorSegundo;
        pincel.globalAlpha = 0.25 + 0.3 * latido;
        pincel.beginPath(); pincel.arc(x, yDeLaOla(x) - 2, pulso % 4 === 0 ? 4 : 2.5, 0, Math.PI * 2); pincel.fill();
      }
      // Notas: esta vuelta y el principio de la siguiente.
      for (const [desfase, vueltaDeLaCopia] of [[0, reloj.vuelta], [segundosDelBucle, reloj.vuelta + 1]]) {
        notas.forEach((nota, indice) => {
          const x = X_DEL_SURFISTA + (nota.tiempo + desfase - segundos) * pixelesPorSegundo;
          if (x < -20 || x > ANCHO + 20 || cogidas.has(`${vueltaDeLaCopia}:${indice}`)) return;
          const y = BASE - nota.altura;
          pincel.globalAlpha = 0.25 + 0.2 * latido; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.arc(x, y, 13, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1;
          pincel.beginPath(); pincel.moveTo(x, y - 8); pincel.lineTo(x + 7, y); pincel.lineTo(x, y + 8); pincel.lineTo(x - 7, y); pincel.fill();
        });
      }
      // El aro del portal al corredor: apagado, cuenta las notas que faltan; abierto, se enciende.
      const destinoDelAro = estaPartida.destinoDelPortal();
      if (portalAlCorredor && destinoDelAro) {
        const x = X_DEL_SURFISTA + (portalAlCorredor.tiempo - segundos) * pixelesPorSegundo;
        if (x > -60 && x < ANCHO + 60) {
          const y = BASE - portalAlCorredor.altura, abierto = portalAbierto(reloj.vuelta, estaPartida);
          pincel.globalAlpha = abierto ? 0.3 + 0.15 * latido : 0.08; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.ellipse(x, y, 20, RADIO_DEL_PORTAL, 0, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = abierto ? 0.95 : 0.4; pincel.strokeStyle = abierto ? tema.moneda : tema.linea; pincel.lineWidth = abierto ? 5 : 2;
          pincel.beginPath(); pincel.ellipse(x, y, 20 + (abierto ? 2 * latido : 0), RADIO_DEL_PORTAL, 0, 0, Math.PI * 2); pincel.stroke();
          pincel.fillStyle = abierto ? tema.moneda : tema.linea; pincel.font = '700 14px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
          pincel.fillText(abierto ? `${destinoDelAro.icono} ${destinoDelAro.nombre.toUpperCase()}` : `${cogidasEnLaVuelta(reloj.vuelta)}/${NOTAS_PARA_EL_PORTAL()} notas`, x, y - RADIO_DEL_PORTAL - 14);
          pincel.globalAlpha = 1; pincel.textBaseline = 'alphabetic';
        }
      }
      // El surfista: estela, tabla inclinada con la ola y cuerpo.
      estela.forEach((altura, indice) => {
        const edad = estela.length - 1 - indice;
        pincel.globalAlpha = (1 - edad / 16) * 0.3; pincel.fillStyle = tema.acento;
        pincel.beginPath(); pincel.arc(X_DEL_SURFISTA - edad * 7, BASE - altura - 6, 6 * (1 - edad / 16) + 1, 0, Math.PI * 2); pincel.fill();
      });
      pincel.globalAlpha = 1;
      pincel.save();
      pincel.translate(X_DEL_SURFISTA, BASE - surfista.altura);
      pincel.rotate(surfista.giro);
      pincel.fillStyle = tema.acento; pincel.beginPath(); pincel.roundRect(-22, -5, 44, 7, 4); pincel.fill();
      pincel.fillStyle = tema.jugador; pincel.beginPath(); pincel.roundRect(-8, -30, 16, 25, 7); pincel.fill();
      pincel.restore();
      // Planeando, un ala de luz sobre el surfista.
      if (!surfista.enLaOla && pulsando && surfista.vy < 0) { pincel.globalAlpha = 0.6; pincel.strokeStyle = tema.secundario; pincel.lineWidth = 3; pincel.beginPath(); pincel.arc(X_DEL_SURFISTA, BASE - surfista.altura - 10, 30, Math.PI * 1.15, Math.PI * 1.85); pincel.stroke(); pincel.globalAlpha = 1; }
      // Al empezar, cómo se juega.
      if (estaPartida.fase === 'jugando' && estaPartida.ahora() < ayudaHasta) {
        pincel.globalAlpha = Math.min(1, (ayudaHasta - estaPartida.ahora()) / 600);
        pincel.fillStyle = color('--texto'); pincel.font = '700 20px system-ui'; pincel.textAlign = 'center';
        pincel.fillText(JuegosRavero.esTactil() ? 'toca para saltar · mantén para planear' : 'espacio para saltar · mantén para planear · ↓ picado', ANCHO / 2, 78);
        pincel.font = '15px system-ui'; pincel.fillStyle = color('--tenue');
        pincel.fillText('salta cuando la ola sube y volarás más alto', ANCHO / 2, 104);
        pincel.globalAlpha = 1;
      }
    },
  });

  function saltar() { saltoPedidoHasta = partida.ahora() + MEMORIA_DE_SALTO * 1000; pulsando = true; }   // pulsar un poco antes de tocar la ola también vale
  const esTeclaDeSalto = (tecla) => [' ', 'ArrowUp', 'w', 'W'].includes(tecla);
  const esTeclaDePicado = (tecla) => ['ArrowDown', 's', 'S'].includes(tecla);
  addEventListener('keydown', (evento) => {
    if (evento.key === 'n' || evento.key === 'N') { inclinacion.calibrar(); return; }
    if (partida.fase !== 'jugando') return;
    if (esTeclaDeSalto(evento.key)) { evento.preventDefault(); if (!evento.repeat) saltar(); }
    if (esTeclaDePicado(evento.key)) { evento.preventDefault(); picado = true; }
  });
  addEventListener('keyup', (evento) => { if (esTeclaDeSalto(evento.key)) pulsando = false; if (esTeclaDePicado(evento.key)) picado = false; });
  lienzo.addEventListener('pointerdown', () => { if (partida.fase === 'jugando') saltar(); });
  for (const suelta of ['pointerup', 'pointercancel']) addEventListener(suelta, () => { pulsando = false; });

  window.RaveroSurf = Object.freeze({
    darNotas(cuantas) { const cuenta = cuentaDeVuelta.get(vueltaVista) || { cogidas: 0 }; cuenta.cogidas += Number(cuantas) || 0; cuentaDeVuelta.set(vueltaVista, cuenta); },
    ponerAltura(altura) { surfista.altura = altura; surfista.vy = 0; surfista.enLaOla = false; },
    portal: () => portalAlCorredor && { tiempo: Math.round(portalAlCorredor.tiempo * 100) / 100, altura: Math.round(portalAlCorredor.altura) },
    estado: () => ({ mundo: partida.mundo, fase: partida.fase, sobreLaOla: Math.round(sobreLaOlaMaximo), cogidasEnEstaVuelta: (cuentaDeVuelta.get(vueltaVista) || { cogidas: 0 }).cogidas, puntos, racha, caidasLimpias, enLaOla: surfista.enLaOla, altura: Math.round(surfista.altura), notas: notas.length, puntosDeOla: puntosDeOla.length, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando }),
    saltar: () => saltar(),
    soltar() { pulsando = false; },
    // Para las pruebas: salta solo cuando viene una nota por encima de la ola.
    piloto(activo) {
      clearInterval(window.__pilotoSurf);
      if (!activo) return;
      window.__pilotoSurf = setInterval(() => {
        const musica = partida.musica;
        if (!musica || partida.fase !== 'jugando' || !surfista.enLaOla) return;
        const { segundos } = musica.tiempoEnBucle();
        const proxima = notas.find((nota) => nota.tiempo - segundos > 0.18 && nota.tiempo - segundos < 0.3);
        if (proxima && proxima.altura - ola(proxima.tiempo) > 20) { saltar(); setTimeout(() => { pulsando = false; }, 120); }
      }, 15);
    },
  });
})();
