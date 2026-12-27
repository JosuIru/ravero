/**
 * EL DJ (2026-10-20, a petición: «un juego que aproveche el motor y falte en el repertorio»). El único
 * sin reflejos: una mesa con un fader por CAPA de la canción (armonía, bajo, batería, melodía) y tres
 * pads de efecto. Tú decides qué suena en cada compás; el PÚBLICO decide si has acertado.
 *
 * El público sigue la FORMA de la canción (la energía de cada compás, de la partitura, JuegosRavero
 * .composicionDe): en los compases flojos quiere pocas capas y en los fuertes, todas. En cada «1» se
 * compara lo que suena con lo que pide ese compás: clavado, +PUBLICO_POR_ACIERTO; a una capa de
 * distancia, un poco; lejos, el público se va. Mover un fader JUSTO en el 1 (a tiempo) vale doble.
 * Los pads tienen su momento: el BARRIDO (subida) en el compás antes de una subida grande es el
 * «build» y el CORTE en el primer compás fuerte tras uno flojo es el «drop»: los dos dan premio; a
 * destiempo, nada (y gastan su descanso). El ECO va libre, para adornar.
 *
 * Público lleno: entra la canción siguiente. Si se vacía, vuelve la anterior. No se acaba.
 * El primer drop clavado de cada canción da un solo de batería. Y en el viaje, con el público al
 * PUBLICO_PARA_EL_PORTAL se enciende el pad PORTAL: tocarlo lleva al juego siguiente.
 *
 * La línea del tiempo de arriba enseña los compases que vienen con las capas que pide cada uno: se
 * puede leer la canción antes de que llegue, que es lo que hace un DJ.
 */
(function () {
  'use strict';
  const { composicionDe, color } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const NOMBRE_DE_CAPA = { armonia: 'armonía', bajo: 'bajo', bateria: 'batería', melodia: 'melodía' };
  const ORDEN_PREFERIDO = ['armonia', 'bajo', 'bateria', 'melodia'];
  const COLOR_DE_CAPA = { armonia: '#b99bff', bajo: '#8fe3a1', bateria: '#ff7a59', melodia: '#f2e38a' };
  const PADS = [
    { clave: 'barrido', nombre: 'BARRIDO', detalle: 'antes de una subida', tecla: 'q', color: '#8fb4ff', descansoEnCompases: 2 },
    { clave: 'corte', nombre: 'CORTE', detalle: 'en el drop', tecla: 'w', color: '#e0566a', descansoEnCompases: 2 },
    { clave: 'eco', nombre: 'ECO', detalle: 'adorno libre', tecla: 'e', color: '#f2e38a', descansoEnCompases: 1 },
  ];
  const PUBLICO_INICIAL = 30, PUBLICO_LLENO = 100;
  const PUBLICO_POR_ACIERTO = 7, PUBLICO_POR_CASI = 2, PUBLICO_QUE_SE_VA = 6;
  const PUBLICO_POR_BUILD = 10, PUBLICO_POR_DROP = 12;
  const PUBLICO_PARA_EL_PORTAL = 70, VENTANA_A_TIEMPO = 0.2, SUBIDA_GRANDE = 2;
  const PUNTOS_POR_ACIERTO = 20, PUNTOS_POR_BUILD = 60, PUNTOS_POR_DROP = 80, PREMIO_DEL_SOLO = 150;
  const COMPASES_A_LA_VISTA = 8;
  const MESA = { arriba: 186, abajo: ALTO - 112 };     // los faders van entre estas cotas (la línea del tiempo y la de objetivo, encima)
  const LINEA = { x: 24, ancho: ANCHO - 240, y: 132, altoMaximo: 34 };   // los compases que vienen; a su derecha, «suenan / pide» y el portal
  const PAD = { y: ALTO - 86, alto: 54, ancho: 128, separacion: 16 };

  let capas = [];                                      // [{ nombre, encendida, x, ancho }]
  let pads = [];                                       // [{ ...PAD, x, descansoHasta, brillo, usadoEnCompas }]
  let energiaDeCompas = [], compasesDelBucle = 16, segundosPorCompas = 2;
  let publico = PUBLICO_INICIAL, puntos = 0, racha = 0, mejorRacha = 0, mejorPublico = 0;
  let compasVisto = -1, ultimoJuicio = null;           // { texto, tono, hasta }
  let soloDado = false, portalAbierto = false, portalBrillo = 0;
  let gente = [];                                      // el público: { x, y, fase, alto }
  let tema = EscenariosRavero.temaDe('');
  let escenario = null;
  let builds = 0, drops = 0, aciertos = 0;
  let toquesDeCapa = 0;                                   // para la pista de arranque: hasta el primer toque, se explica la mesa
  let aTiempoEnEsteCompas = false;                     // se movió un fader justo en el 1 de este compás: vale doble

  // Cuántas capas pide el compás: de una (la energía más baja) a todas (la más alta).
  const capasQuePide = (compas) => Math.max(1, Math.min(capas.length, Math.round(1 + energiaDeCompas[((compas % compasesDelBucle) + compasesDelBucle) % compasesDelBucle] * (capas.length - 1))));
  const encendidas = () => capas.filter((capa) => capa.encendida).length;
  const esSubidaGrande = (compas) => capasQuePide(compas + 1) - capasQuePide(compas) >= SUBIDA_GRANDE;
  const esDrop = (compas) => capasQuePide(compas) === capas.length && capasQuePide(compas - 1) <= capas.length - SUBIDA_GRANDE;

  function leerLaCancion(partida) {
    const musica = partida.musica;
    const nombres = Object.keys(musica.manifiesto.capas || {}).sort((una, otra) => ORDEN_PREFERIDO.indexOf(una) - ORDEN_PREFERIDO.indexOf(otra));
    const anchoDeMesa = Math.min(ANCHO - 80, 150 * nombres.length);
    const anchoDeFader = anchoDeMesa / nombres.length;
    capas = nombres.map((nombre, indice) => ({ nombre, encendida: capas.find((capa) => capa.nombre === nombre) ? capas.find((capa) => capa.nombre === nombre).encendida : indice === 0, x: ANCHO / 2 - anchoDeMesa / 2 + indice * anchoDeFader, ancho: anchoDeFader }));
    const composicion = composicionDe(musica);
    compasesDelBucle = Math.max(1, composicion.compases || musica.manifiesto.compasesDelBucle || 16);
    energiaDeCompas = Array.from({ length: compasesDelBucle }, (_nada, indice) => (composicion.hay ? composicion.energia[indice] : (indice % 8 < 4 ? 0.3 : 0.9)));
    segundosPorCompas = 240 / musica.manifiesto.tempo;
    const anchoDePads = PADS.length * PAD.ancho + (PADS.length - 1) * PAD.separacion;
    pads = PADS.map((pad, indice) => ({ ...pad, x: ANCHO / 2 - anchoDePads / 2 + indice * (PAD.ancho + PAD.separacion), descansoHasta: 0, brillo: 0, usadoEnCompas: -1 }));
    const genero = (musica.partitura && musica.partitura.genero) || (partida.niveles && partida.niveles.nivel && partida.niveles.nivel.genero) || '';
    tema = EscenariosRavero.temaDe(genero);
    escenario = EscenariosRavero.crear({ genero, semilla: `dj:${genero}`, ancho: ANCHO, alto: ALTO, horizonte: MESA.abajo + 20, velocidad: 0 });
    gente = Array.from({ length: 90 }, (_nada, indice) => ({ x: 20 + Math.random() * (ANCHO - 40), y: MESA.abajo - 30 - Math.random() * 60, fase: Math.random() * Math.PI * 2, alto: 10 + Math.random() * 10, indice }));
    aplicarCapas(musica);
  }

  function aplicarCapas(musica) {
    for (const capa of capas) musica.fijarCapa(capa.nombre, capa.encendida ? 1 : 0);
  }
  function soltarCapas(musica) {
    for (const nombre of Object.keys(musica.manifiesto.capas || {})) musica.fijarCapa(nombre, null);
  }

  const compasActual = (musica) => { const { vuelta, segundos } = musica.tiempoEnBucle(); return vuelta * compasesDelBucle + Math.floor(segundos / segundosPorCompas); };
  const faseDelCompas = (musica) => (musica.tiempoEnBucle().segundos % segundosPorCompas) / segundosPorCompas;
  // ¿Se está en el «1» (justo antes o justo después del cambio de compás)?
  const enElUno = (musica) => { const fase = faseDelCompas(musica); return Math.min(fase, 1 - fase) * 4 < VENTANA_A_TIEMPO * partida.dificultad.ventana; };

  function juzgar(texto, tono) { ultimoJuicio = { texto, tono, hasta: performance.now() + 900 }; }
  function sumarPublico(cuanto) {
    publico = Math.max(0, Math.min(PUBLICO_LLENO, publico + cuanto));
    mejorPublico = Math.max(mejorPublico, publico);
  }

  function alternarCapa(indice, estaPartida) {
    const capa = capas[indice];
    if (!capa || estaPartida.fase !== 'jugando') return;
    const musica = estaPartida.musica;
    capa.encendida = !capa.encendida;
    toquesDeCapa += 1;
    musica.fijarCapa(capa.nombre, capa.encendida ? 1 : 0);
    estaPartida.particulas.emitir(capa.x + capa.ancho / 2, capa.encendida ? MESA.arriba + 20 : MESA.abajo - 20, COLOR_DE_CAPA[capa.nombre] || tema.acento, 10, 2.4);
    JuegosRavero.vibrar(12);
    if (enElUno(musica)) { juzgar('a tiempo ×2', color('--a-tiempo')); racha += 1; aTiempoEnEsteCompas = true; }
  }

  function tocarPad(indice, estaPartida) {
    const pad = pads[indice];
    if (!pad || estaPartida.fase !== 'jugando') return;
    const musica = estaPartida.musica, ahora = musica.contexto.currentTime;
    if (ahora < pad.descansoHasta) { juzgar('descansa…', color('--tenue')); return; }
    pad.descansoHasta = ahora + pad.descansoEnCompases * segundosPorCompas;
    pad.brillo = 1;
    const compas = compasActual(musica);
    pad.usadoEnCompas = compas;
    if (pad.clave === 'barrido') musica.efecto('subida', { ya: true });
    else if (pad.clave === 'corte') musica.efecto('corte', { ya: true });
    else musica.efecto('eco', { ya: true });
    JuegosRavero.vibrar(20);
    // El build: barrido en el compás anterior a una subida grande. El drop: corte al empezar el compás fuerte.
    if (pad.clave === 'barrido' && esSubidaGrande(compas)) {
      builds += 1; sumarPublico(PUBLICO_POR_BUILD); puntos += PUNTOS_POR_BUILD * (1 + estaPartida.vuelta);
      juzgar(`¡build! +${PUBLICO_POR_BUILD}`, pad.color);
      estaPartida.particulas.emitir(pad.x + PAD.ancho / 2, PAD.y, pad.color, 24, 3.4); estaPartida.efectos.onda(pad.x + PAD.ancho / 2, PAD.y, pad.color, 160);
    } else if (pad.clave === 'corte' && esDrop(compas) && faseDelCompas(musica) < 0.35) {
      drops += 1; sumarPublico(PUBLICO_POR_DROP); puntos += PUNTOS_POR_DROP * (1 + estaPartida.vuelta);
      juzgar(`¡drop! +${PUBLICO_POR_DROP}`, pad.color);
      estaPartida.sacudir(10);
      estaPartida.particulas.emitir(pad.x + PAD.ancho / 2, PAD.y, pad.color, 36, 4); estaPartida.efectos.destello(pad.color, 1); estaPartida.efectos.onda(pad.x + PAD.ancho / 2, PAD.y, pad.color, 260);
      musica.efecto('impacto', { ya: true });
      if (!soloDado && estaPartida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
    } else if (pad.clave === 'eco') juzgar('eco', pad.color);
    else juzgar(pad.clave === 'barrido' ? 'sin subida a la vista' : 'eso no era el drop', color('--tenue'));
  }

  // El «1» de cada compás: ¿lo que suena es lo que pedía el compás que acaba?
  function cerrarCompas(compas, estaPartida) {
    const pedidas = capasQuePide(compas), suenan = encendidas();
    const distancia = Math.abs(pedidas - suenan);
    const doble = aTiempoEnEsteCompas ? 2 : 1;
    aTiempoEnEsteCompas = false;
    if (distancia === 0) {
      aciertos += 1; racha += 1; mejorRacha = Math.max(mejorRacha, racha); estaPartida.voz.acierto();
      sumarPublico(PUBLICO_POR_ACIERTO * doble); puntos += PUNTOS_POR_ACIERTO * doble * (1 + estaPartida.vuelta) * (1 + Math.min(3, Math.floor(racha / 4)));
      // El veredicto de cada «1» a la vista (10-21, «que se entienda jugando»): clavado, casi, o por qué no.
      juzgar(doble > 1 ? `¡clavado a tiempo! público +${PUBLICO_POR_ACIERTO * doble}` : `¡clavado! público +${PUBLICO_POR_ACIERTO}${racha >= 3 ? ` · racha ${racha}` : ''}`, color('--a-tiempo'));
    } else if (distancia === 1) { sumarPublico(PUBLICO_POR_CASI * doble); racha = 0; juzgar(`casi: ${suenan > pedidas ? 'una capa de más' : 'una capa de menos'} · +${PUBLICO_POR_CASI * doble}`, color('--texto')); }
    else { sumarPublico(-PUBLICO_QUE_SE_VA * distancia); racha = 0; estaPartida.voz.fallo(); juzgar(suenan > pedidas ? 'demasiado: el público se cansa' : 'poco: el público se aburre', color('--fallo')); }
    const musica = estaPartida.musica;
    musica.estado(publico >= 70 ? 'combate' : publico >= 35 ? 'tension' : 'calma');
    if (!portalAbierto && publico >= PUBLICO_PARA_EL_PORTAL * partida.dificultad.exigencia && estaPartida.destinoDelPortal()) abrirElPortal(estaPartida);
    if (publico >= PUBLICO_LLENO && !estaPartida.cambiando) {
      estaPartida.rotulo('¡Público entregado!', 'entra la canción siguiente', 1500);
      estaPartida.avanzar('combate').then((cambio) => { if (!cambio) publico = PUBLICO_LLENO * 0.7; });
    } else if (publico <= 0 && estaPartida.cancion > 0 && !estaPartida.cambiando) {
      estaPartida.rotulo('La pista se vacía', 'vuelve la canción anterior', 1500);
      estaPartida.retroceder('calma').then((cambio) => { if (!cambio) publico = PUBLICO_INICIAL; });
    } else if (publico <= 0) publico = PUBLICO_INICIAL * 0.5;
  }

  function abrirElPortal(estaPartida) {
    const destino = estaPartida.destinoDelPortal();
    if (portalAbierto || !destino) return;
    portalAbierto = true; portalBrillo = 1;
    estaPartida.rotulo(`${destino.icono} Portal abierto`, `toca PORTAL y sigues en ${destino.nombre}`, 1800);
  }
  const rectanguloDelPortal = () => ({ x: ANCHO - 24 - 110, y: 118, ancho: 110, alto: 34 });

  // ─── toques y teclas ───
  function xyDelLienzo(evento) {
    const caja = lienzo.getBoundingClientRect();
    return { x: (evento.clientX - caja.left) * (ANCHO / caja.width), y: (evento.clientY - caja.top) * (ALTO / caja.height) };
  }
  function tocar(x, y, estaPartida) {
    if (estaPartida.fase !== 'jugando') return;
    const portal = rectanguloDelPortal();
    if (portalAbierto && x >= portal.x && x <= portal.x + portal.ancho && y >= portal.y && y <= portal.y + portal.alto) { cruzar(estaPartida); return; }
    const pad = pads.findIndex((candidato) => x >= candidato.x && x <= candidato.x + PAD.ancho && y >= PAD.y - PAD.alto / 2 && y <= PAD.y + PAD.alto / 2);
    if (pad >= 0) { tocarPad(pad, estaPartida); return; }
    if (y >= MESA.arriba - 10 && y <= MESA.abajo + 10) {
      const indice = capas.findIndex((capa) => x >= capa.x && x < capa.x + capa.ancho);
      if (indice >= 0) alternarCapa(indice, estaPartida);
    }
  }
  function cruzar(estaPartida) {
    const destino = estaPartida.destinoDelPortal();
    if (!portalAbierto || !destino || estaPartida.cambiando) return false;
    return estaPartida.cruzarA(destino.clave);
  }

  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'dj',
    icono: '🎧', nombreCorto: 'el DJ',
    titulo: 'El DJ',
    lema: 'La canción la mezclas tú; el público decide',
    instrucciones: [
      'Cada columna es una capa de la canción (armonía, bajo, batería, melodía): tócala para encenderla o apagarla (teclas 1 a 4). Arriba, cada compás que viene lleva el número de capas que pide.',
      'Tu trabajo: que suenen tantas capas como pide el compás cuando llegue su «1» (la pista del centro te dice cuántas encender o apagar). Clavado, el público sube; justo en el 1, doble.',
      'Pads (Q, W, E): BARRIDO en el compás antes de una subida grande es el build; CORTE al empezar el compás fuerte es el drop. Los dos dan público. El ECO va libre.',
      'Público lleno: canción siguiente; pista vacía: la anterior. Portal a otro juego: con el público al 70 % se enciende PORTAL (Intro). El primer drop clavado da un solo de batería.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: '1', tecla: '1' }, { texto: '2', tecla: '2' }, { texto: '3', tecla: '3' }, { texto: '4', tecla: '4' }],
    alCargar(estaPartida) { leerLaCancion(estaPartida); },
    empezar(estaPartida) {
      publico = PUBLICO_INICIAL; puntos = 0; racha = 0; mejorRacha = 0; mejorPublico = 0; builds = 0; drops = 0; aciertos = 0;
      compasVisto = -1; ultimoJuicio = null; soloDado = false; toquesDeCapa = 0; portalAbierto = false; aTiempoEnEsteCompas = false;
      capas = [];
      leerLaCancion(estaPartida);
    },
    // Se llega de otro juego (el salmón en el viaje) o se vuelve del solo: la mesa con la canción que suena.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos;
      if (equipaje.desde !== 'tambores') { publico = PUBLICO_INICIAL; racha = 0; portalAbierto = false; soloDado = false; compasVisto = -1; }
      leerLaCancion(estaPartida);
    },
    alSalirDelMundo(estaPartida) { soltarCapas(estaPartida.musica); portalAbierto = false; },
    alCambiarDeCancion(estaPartida, direccion) {
      publico = direccion > 0 ? PUBLICO_INICIAL + 10 : PUBLICO_INICIAL; racha = 0; soloDado = false; portalAbierto = false; compasVisto = -1;
      leerLaCancion(estaPartida);
    },
    puntos: () => puntos,
    marcador: () => `·   ${puntos} puntos   ·   público ${Math.round(publico)} %${racha >= 3 ? `   ·   racha ${racha}` : ''}`,
    objetivo: () => {
      const destino = partida.destinoDelPortal();
      const portal = !destino ? '' : portalAbierto ? `   ·   portal ${destino.icono} abierto: toca PORTAL` : `   ·   portal ${destino.icono}: público al ${Math.round(PUBLICO_PARA_EL_PORTAL * partida.dificultad.exigencia)} %`;
      return `canción siguiente: público lleno (${Math.round(publico)}/${PUBLICO_LLENO})${portal}`;
    },
    progreso: () => publico / PUBLICO_LLENO,
    resumen: () => `público hasta el ${Math.round(mejorPublico)} % · ${aciertos} compases clavados · ${builds} builds · ${drops} drops · mejor racha ${mejorRacha}`,
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      if (!musica || !musica.sonando) return;
      const compas = compasActual(musica);
      if (compasVisto < 0) compasVisto = compas;
      while (compasVisto < compas) { cerrarCompas(compasVisto, estaPartida); compasVisto += 1; }
      for (const pad of pads) pad.brillo *= Math.exp(-dt * 4);
      portalBrillo *= Math.exp(-dt * 2);
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      pincel.fillStyle = '#0f1016'; pincel.fillRect(0, 0, ANCHO, ALTO);
      if (!musica || !capas.length) return;
      const sonando = musica.sonando;
      const reloj = sonando ? musica.tiempoEnBucle() : { vuelta: 0, segundos: 0, segundosDelBucle: 30 };
      if (escenario) escenario.dibujar(pincel, reloj.vuelta * reloj.segundosDelBucle + reloj.segundos, { latido, bombo: latido, intensidad: publico / PUBLICO_LLENO });
      pincel.fillStyle = 'rgba(10, 11, 16, 0.55)'; pincel.fillRect(0, 0, ANCHO, ALTO);
      const compas = sonando ? compasActual(musica) : 0;
      const fase = sonando ? faseDelCompas(musica) : 0;

      // LA LÍNEA DEL TIEMPO: los compases que vienen, con las capas que pide cada uno.
      const anchoDeCompas = LINEA.ancho / COMPASES_A_LA_VISTA, yLinea = LINEA.y, altoMaximo = LINEA.altoMaximo;
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = '600 11px system-ui';
      for (let paso = 0; paso < COMPASES_A_LA_VISTA; paso += 1) {
        const x = LINEA.x + (paso - fase) * anchoDeCompas, pide = capasQuePide(compas + paso);
        if (x + anchoDeCompas > LINEA.x + LINEA.ancho + 2) continue;
        const alto = altoMaximo * (pide / capas.length);
        pincel.globalAlpha = paso === 0 ? 0.95 : 0.55;
        pincel.fillStyle = paso === 0 ? tema.acento : 'rgba(255,255,255,0.45)';
        pincel.fillRect(x + 3, yLinea - alto, anchoDeCompas - 6, alto);
        pincel.fillStyle = color('--texto'); pincel.fillText(String(pide), x + anchoDeCompas / 2, yLinea - alto - 9);
        if (esSubidaGrande(compas + paso)) { pincel.fillStyle = PADS[0].color; pincel.fillText('build', x + anchoDeCompas / 2, yLinea + 10); }
        else if (esDrop(compas + paso)) { pincel.fillStyle = PADS[1].color; pincel.fillText('drop', x + anchoDeCompas / 2, yLinea + 10); }
      }
      pincel.globalAlpha = 1;
      // El «1»: la aguja.
      pincel.fillStyle = tema.acento; pincel.fillRect(LINEA.x - 1, yLinea - altoMaximo - 14, 2, altoMaximo + 14);

      // EL PÚBLICO: puntos que botan al latido; cuantos más, más lleno. Los que sobran se van apagando.
      const vivos = Math.round(gente.length * publico / PUBLICO_LLENO);
      gente.forEach((persona, indice) => {
        const viva = indice < vivos;
        pincel.globalAlpha = viva ? 0.75 : 0.12;
        pincel.fillStyle = viva ? tema.acento : '#ffffff';
        const bote = viva ? latido * persona.alto * 0.6 : 0;
        pincel.beginPath(); pincel.ellipse(persona.x, persona.y - bote, 4, persona.alto / 2, 0, 0, Math.PI * 2); pincel.fill();
      });
      pincel.globalAlpha = 1;

      // LOS FADERS: uno por capa; encendido, lleno y con su color; el número pedido, como marca.
      const pide = capasQuePide(compas);
      capas.forEach((capa, indice) => {
        const x = capa.x + 10, ancho = capa.ancho - 20, tono = COLOR_DE_CAPA[capa.nombre] || tema.acento;
        pincel.fillStyle = 'rgba(255,255,255,0.06)'; pincel.beginPath(); pincel.roundRect(x, MESA.arriba, ancho, MESA.abajo - MESA.arriba, 10); pincel.fill();
        if (capa.encendida) {
          pincel.globalAlpha = 0.85; pincel.fillStyle = tono;
          pincel.beginPath(); pincel.roundRect(x, MESA.arriba, ancho, MESA.abajo - MESA.arriba, 10); pincel.fill();
          pincel.globalAlpha = 1;
          // el nivel que de verdad suena, como brillo
          const nivel = musica.nivelDeCapaAhora ? musica.nivelDeCapaAhora(capa.nombre) : 1;
          pincel.fillStyle = 'rgba(255,255,255,0.35)'; pincel.fillRect(x, MESA.abajo - (MESA.abajo - MESA.arriba) * nivel, ancho, 3);
        }
        pincel.strokeStyle = tono; pincel.lineWidth = 2; pincel.beginPath(); pincel.roundRect(x, MESA.arriba, ancho, MESA.abajo - MESA.arriba, 10); pincel.stroke();
        pincel.fillStyle = capa.encendida ? '#0f1016' : color('--texto'); pincel.font = '700 14px system-ui';
        pincel.fillText(NOMBRE_DE_CAPA[capa.nombre] || capa.nombre, x + ancho / 2, MESA.abajo - 18);
        pincel.font = '600 12px system-ui'; pincel.fillStyle = capa.encendida ? 'rgba(15,16,22,0.7)' : color('--tenue');
        pincel.fillText(JuegosRavero.esTactil() ? (capa.encendida ? 'suena' : 'toca') : String(indice + 1), x + ancho / 2, MESA.arriba + 16);
      });
      // Lo que pide el compás frente a lo que suena, en grande, entre la línea y la mesa.
      pincel.font = '800 20px system-ui'; pincel.textAlign = 'right';
      const suenan = encendidas();
      pincel.fillStyle = suenan === pide ? color('--a-tiempo') : Math.abs(suenan - pide) === 1 ? color('--texto') : color('--fallo');
      pincel.fillText(`${suenan}/${pide}`, ANCHO - 24, yLinea - 30);
      pincel.font = '600 11px system-ui'; pincel.fillStyle = color('--tenue'); pincel.fillText('suenan / pide', ANCHO - 24, yLinea - 12);
      pincel.textAlign = 'center';
      // LA PISTA DE QUÉ HACER AHORA (2026-10-21, «no sé cómo se juega al DJ»): la diferencia, en palabras.
      const faltan = pide - suenan;
      const quedaDelCompas = Math.max(0, Math.round((1 - fase) * 4));
      let pista = '';
      if (toquesDeCapa === 0 && faltan !== 0) pista = `toca una columna (o 1 a ${capas.length}): ${faltan > 0 ? 'faltan' : 'sobran'} ${Math.abs(faltan)} para lo que pide el compás`;
      else if (faltan > 0) pista = `enciende ${faltan === 1 ? 'una capa más' : `${faltan} capas más`} antes del 1`;
      else if (faltan < 0) pista = `apaga ${-faltan === 1 ? 'una capa' : `${-faltan} capas`} antes del 1`;
      else if (esSubidaGrande(compas)) pista = 'clavado · ahora BARRIDO: viene una subida';
      else if (esDrop(compas) && fase < 0.35) pista = 'clavado · ¡CORTE ya, es el drop!';
      else pista = `clavado · el siguiente pide ${capasQuePide(compas + 1)}`;
      pincel.font = '700 15px system-ui'; pincel.fillStyle = faltan === 0 ? color('--a-tiempo') : color('--texto');
      pincel.fillText(pista, ANCHO / 2, MESA.arriba - 14);
      // Los cuatro pulsos del compás como puntos: el que suena, lleno; el «1» (el siguiente), más grande.
      // (A la derecha, bajo «suenan / pide»: entre la línea del tiempo y la mesa no cabe nada más.)
      const pulsoActual = Math.min(3, Math.floor(fase * 4));
      for (let pulso = 0; pulso < 4; pulso += 1) {
        const x = ANCHO - 24 - 54 + pulso * 18, esElUno = pulso === 0;
        pincel.globalAlpha = pulso === pulsoActual ? 1 : 0.35; pincel.fillStyle = esElUno ? tema.acento : color('--texto');
        pincel.beginPath(); pincel.arc(x, yLinea + 8, esElUno ? 5 : 3.5, 0, Math.PI * 2); pincel.fill();
      }
      pincel.globalAlpha = 1;
      pincel.font = '500 11px system-ui'; pincel.fillStyle = color('--tenue'); pincel.textAlign = 'right';
      pincel.fillText(`${quedaDelCompas} para el 1`, ANCHO - 24, yLinea + 24); pincel.textAlign = 'center';

      // LOS PADS.
      for (const pad of pads) {
        const descansando = sonando && musica.contexto.currentTime < pad.descansoHasta;
        const esSuMomento = !descansando && sonando && ((pad.clave === 'barrido' && esSubidaGrande(compas)) || (pad.clave === 'corte' && esDrop(compas) && fase < 0.35));
        if (esSuMomento) {
          pincel.globalAlpha = 0.5 + 0.5 * latido; pincel.strokeStyle = pad.color; pincel.lineWidth = 4;
          pincel.beginPath(); pincel.roundRect(pad.x - 5, PAD.y - PAD.alto / 2 - 5, PAD.ancho + 10, PAD.alto + 10, 15); pincel.stroke();
          pincel.fillStyle = pad.color; pincel.font = '800 12px system-ui'; pincel.fillText('¡AHORA!', pad.x + PAD.ancho / 2, PAD.y - PAD.alto / 2 - 12);
        }
        pincel.globalAlpha = descansando ? 0.35 : 1;
        pincel.fillStyle = `rgba(255,255,255,${0.08 + 0.5 * pad.brillo})`;
        pincel.beginPath(); pincel.roundRect(pad.x, PAD.y - PAD.alto / 2, PAD.ancho, PAD.alto, 12); pincel.fill();
        pincel.strokeStyle = pad.color; pincel.lineWidth = 2; pincel.beginPath(); pincel.roundRect(pad.x, PAD.y - PAD.alto / 2, PAD.ancho, PAD.alto, 12); pincel.stroke();
        pincel.fillStyle = pad.color; pincel.font = '800 14px system-ui'; pincel.fillText(`${pad.nombre}${JuegosRavero.esTactil() ? '' : ` · ${pad.tecla.toUpperCase()}`}`, pad.x + PAD.ancho / 2, PAD.y - 9);
        pincel.fillStyle = color('--tenue'); pincel.font = '500 11px system-ui'; pincel.fillText(descansando ? 'descansa…' : pad.detalle, pad.x + PAD.ancho / 2, PAD.y + 11);
        pincel.globalAlpha = 1;
      }

      // EL PORTAL (solo con otro juego en la página).
      const destino = estaPartida.destinoDelPortal();
      if (destino) {
        const portal = rectanguloDelPortal();
        pincel.globalAlpha = portalAbierto ? 0.9 + 0.1 * latido : 0.3;
        pincel.fillStyle = portalAbierto ? tema.moneda : 'rgba(255,255,255,0.08)';
        pincel.beginPath(); pincel.roundRect(portal.x, portal.y, portal.ancho, portal.alto, 10); pincel.fill();
        pincel.fillStyle = portalAbierto ? '#0f1016' : color('--tenue'); pincel.font = '800 13px system-ui';
        pincel.fillText(portalAbierto ? `${destino.icono} PORTAL` : `${destino.icono} ${Math.round(publico)}/${Math.round(PUBLICO_PARA_EL_PORTAL * partida.dificultad.exigencia)}`, portal.x + portal.ancho / 2, portal.y + portal.alto / 2);
        pincel.globalAlpha = 1;
      }

      // El juicio del último gesto.
      if (ultimoJuicio && performance.now() < ultimoJuicio.hasta) {
        pincel.globalAlpha = Math.min(1, (ultimoJuicio.hasta - performance.now()) / 300);
        pincel.fillStyle = ultimoJuicio.tono; pincel.font = '800 18px system-ui';
        pincel.fillText(ultimoJuicio.texto, ANCHO / 2, MESA.arriba - 40);
        pincel.globalAlpha = 1;
      }
    },
  });

  lienzo.addEventListener('pointerdown', (evento) => { const { x, y } = xyDelLienzo(evento); tocar(x, y, partida); });
  addEventListener('keydown', (evento) => {
    if (partida.fase !== 'jugando' || evento.repeat || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    const tecla = evento.key.length === 1 ? evento.key.toLowerCase() : evento.key;
    const numero = Number(tecla);
    if (numero >= 1 && numero <= capas.length) { alternarCapa(numero - 1, partida); return; }
    const pad = pads.findIndex((candidato) => candidato.tecla === tecla);
    if (pad >= 0) { tocarPad(pad, partida); return; }
    if (tecla === 'Enter') cruzar(partida);
  });

  window.RaveroDJ = Object.freeze({
    // Para las pruebas.
    alternar(indice) { alternarCapa(indice, partida); },
    pad(indice) { tocarPad(indice, partida); },
    darPublico(cuanto) { sumarPublico(cuanto); if (publico >= PUBLICO_PARA_EL_PORTAL * partida.dificultad.exigencia) abrirElPortal(partida); },
    abrirPortal() { abrirElPortal(partida); },
    cruzar() { return cruzar(partida); },
    estado: () => ({ fase: partida.fase, publico: Math.round(publico), puntos, capas: capas.map((capa) => `${capa.nombre}:${capa.encendida ? 1 : 0}`), pide: capas.length ? capasQuePide(partida.musica ? compasActual(partida.musica) : 0) : 0, portalAbierto, nivel: partida.niveles && partida.niveles.indice + 1, cambiando: partida.cambiando, builds, drops, aciertos }),
  });
})();
