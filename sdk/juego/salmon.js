(function () {
  'use strict';
  const { golpesDe, notaDeMelodia } = JuegosRavero;
  const acotar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));
  const lienzo = document.getElementById('lienzo');
  // TODA LA PANTALLA: el lienzo tiene el alto que pide la pantalla del móvil en vertical (a pantalla
  // completa la llena entera, sin franjas). Se fija ANTES de crear la partida, que lo lee una vez.
  // Si otro juego ya montó la partida (el viaje), el lienzo es el suyo, apaisado: el río se ve más corto.
  const proporcionDePantalla = matchMedia('(pointer: coarse)').matches ? Math.max(screen.width, screen.height) / Math.min(screen.width, screen.height) : 1.75;
  if (!JuegosRavero.partidaDe(lienzo)) lienzo.height = Math.round(lienzo.width * acotar(proporcionDePantalla, 1.5, 2.3));
  const ANCHO = lienzo.width, ALTO = lienzo.height, ARRIBA = 34;
  const Y_DEL_SALMON = Math.round(ALTO * 0.72);

  // EL RÍO SALE DE LA CANCIÓN. Cada compás es un tramo de río: su ENERGÍA lo estrecha (rápidos) y
  // aprieta la corriente; las rocas caen donde golpea la caja; cada ocho compases, una cascada.
  const LARGO_DE_COMPAS = 560;
  // (2026-10-20, «sigue costando nadar»: los rápidos apretaban hasta 130; ahora hasta 110.)
  const CORRIENTE_BASE_BASE = 50, CORRIENTE_POR_ENERGIA_BASE = 60, CORRIENTE_AL_PIE_DE_LA_CASCADA = 12;   // 30→12 (2026-10-20): al pie se debe poder esperar al 1 sin que te arrastre
  const CORRIENTE_POR_ENERGIA = () => CORRIENTE_POR_ENERGIA_BASE * partida.dificultad.corriente;
  const CORRIENTE_BASE = () => CORRIENTE_BASE_BASE * partida.dificultad.corriente;
  const ANCHO_DEL_RIO_EN_CALMA = 390, ESTRECHAMIENTO_POR_ENERGIA = 160, MARGEN_MINIMO_DE_ORILLA = 18;
  const COMPASES_ENTRE_CASCADAS = 8, CASCADAS_POR_CANCION = 3, ROCAS_POR_COMPAS = 3;

  // NADAR ES TOCAR EL RITMO. Cada coletazo es la siguiente nota de la melodía de la canción; el que
  // cae en el pulso empuja de verdad, el de fuera apenas. Aporrear no sirve: tras un coletazo el
  // salmón necesita algo más de medio pulso para el siguiente (y ese no suena ni empuja).
  // («Es complicado mover el salmón», 2026-09-30: a destiempo con 70 la corriente te ganaba siempre y
  // se iba para atrás aun tocando; ahora a destiempo aguantas, y a tiempo sigues subiendo el triple.
  // La ventana de «a tiempo» pasa de ±0,18 a ±0,22 pulsos.)
  // (2026-10-20, «el salmón es difícil de avanzar»: a destiempo 120 contra los 130 de corriente de un
  // rápido no subía nada; ahora 160, sube despacio aun sin pulso, y el descanso entre coletazos baja a
  // medio pulso para que nadar un poco deprisa no se trague coletazos. Segunda pasada el mismo día,
  // «sigue costando nadar»: a tempos lentos el nado se apagaba entre coletazo y coletazo (freno 1,6)
  // y a destiempo apenas igualaba la corriente; ahora el freno es 1,2, a destiempo empuja 200 y a tiempo
  // 260, la ventana de «a tiempo» es ±0,28 y el descanso 0,4 pulsos. Nadar a tiempo sigue siendo lo
  // que más sube; nadar sin más, ya sube.)
  const IMPULSO_A_TIEMPO = 260, IMPULSO_A_DESTIEMPO = 200, FRENO_DEL_NADO = 1.2, NADO_MAXIMO = 600;
  const FRACCION_DE_PULSO_A_TIEMPO_BASE = 0.28, PULSOS_DE_DESCANSO_ENTRE_COLETAZOS = 0.4;
  const FRACCION_DE_PULSO_A_TIEMPO = () => Math.min(0.45, FRACCION_DE_PULSO_A_TIEMPO_BASE * partida.dificultad.ventana);
  // DE LADO, DIRECTO: la inclinación (o el dedo) dice a qué VELOCIDAD va el salmón, no cuánto
  // acelera — antes se deslizaba y costaba pararlo donde querías. Con unos 17° ya va al máximo.
  const VELOCIDAD_LATERAL_MAXIMA = 380, RESPUESTA_LATERAL = 9, GANANCIA_DE_INCLINACION = 1.7, RADIO_DEL_SALMON = 12;

  // (Medido con un piloto que nada a tiempo: con 130 px de alcance y 60 de corriente al pie, la
  // corriente sacaba al salmón de la zona de salto antes de que llegara el 1 — ni acertando se saltaba.)
  // LA CASCADA: no se pasa nadando. Se salta SACUDIENDO el móvil (o espacio) en el 1 del compás,
  // con el salmón al pie. Acertar suelta el drop; fallar te devuelve abajo con la música entrecortada.
  // (2026-10-20: la ventana del 1 pasa de ±0,24 a ±0,3 pulsos y el fallo empuja menos: 220 devolvía al
  // salmón casi un compás río abajo.)
  const ALCANCE_DEL_SALTO = 200, SEGUNDOS_DE_SALTO = 0.6, FRACCION_DEL_UNO_BASE = 0.3, EMPUJON_DEL_FALLO = 150;
  const FRACCION_DEL_UNO = () => Math.min(0.45, FRACCION_DEL_UNO_BASE * partida.dificultad.ventana);
  // EL REMANSO: detrás de algunas rocas el agua está quieta. Descansando dentro, el compás se repite.
  const RADIO_DEL_REMANSO = 44;
  const COMPASES_DE_DROP_TRAS_EL_SALTO = 4;   // tras saltar, la música se queda abierta aunque el ritmo flojee
  const ESTADO_POR_RITMO = [[0.55, 'combate'], [0.25, 'tension'], [0, 'calma']];
  // EL BANCO: por el río hay salmones sueltos y cada uno que alcanzas se une y trae un instrumento.
  // Solo, el salmón nada con la armonía y sus propias notas; luego entran el bajo, la batería y la
  // melodía, y con el banco entero suena la canción completa. Una roca o un zarpazo espantan al último.
  const ORDEN_DE_LAS_CAPAS = ['armonia', 'bajo', 'bateria', 'melodia'];
  const COMPASES_ENTRE_SUELTOS = 3, RADIO_PARA_UNIRSE = 28;
  const SITIOS_EN_EL_BANCO = [[-28, -44], [28, -44], [0, -82], [-40, -104], [40, -104]];   // la V detrás del salmón
  const NOMBRE_DE_CAPA = { armonia: 'armonía', bajo: 'bajo', bateria: 'batería', melodia: 'melodía' };
  // EL OSO: de vez en cuando uno se asoma a una orilla y da un zarpazo en el 3 de cada compás (en el
  // 2 avisa: la zona se enciende). Hay que pasar entre zarpazo y zarpazo o por el otro lado; si te
  // alcanza, se lleva un pez del banco (y si vas solo, te echa río abajo). Pasarlo limpio da puntos.
  const RADIO_DEL_OSO = 24, ALCANCE_DEL_ZARPAZO = 0.55, LARGO_DEL_ZARPAZO = 46;
  const SEGUNDOS_HASTA_EL_PRIMER_OSO = 40, SEGUNDOS_ENTRE_OSOS = [45, 75], COMPASES_DEL_OSO = 16;
  // LA BIFURCACIÓN: tras la tercera cascada de una canción, una isla parte el río en dos brazos, cada
  // uno del color de otra canción. El brazo por el que pasas es la canción siguiente.
  const LARGO_DE_LA_ISLA = 1.4 * LARGO_DE_COMPAS, ANCHO_DE_LA_ISLA = 76;

  const salmon = { x: ANCHO / 2, vx: 0, nado: 0, fase: 0, coletazo: 0 };
  let recorrido = 0, recorridoMaximo = 0;      // metros de río remontados, en píxeles de mundo (y crece río arriba)
  let aguaQueBaja = 0;                         // lo que ha bajado el agua: mueve las rayas de corriente
  let puntos = 0, racha = 0, ritmo = 0, indiceDeNota = 0, cascadasSaltadas = 0;
  // EL SOLO DE BATERÍA (2026-10-01): al completar el banco por primera vez en cada canción, los tambores
  // irrumpen ocho compases (JuegosRavero: dos juegos, una partida) y se vuelve al río con premio. El
  // salmón no tiene portal a otro juego: es el único vertical, y cruzar pediría girar el móvil.
  const PREMIO_DEL_SOLO = 80;
  let soloDado = false;
  let mejorRacha = 0, mayorBanco = 0;           // para el resumen de la pausa
  let ultimoColetazoEn = -Infinity, choqueHasta = 0;
  let salto = null;                            // { desde, de, a } en tiempo del audio
  let portalAlCaer = null;                     // en el viaje: la clave del juego al que lleva la cascada que se está saltando
  let dropHasta = 0;
  let cascadaAnunciada = -1;
  const cascadasPasadas = new Set();
  let tramos = new Map();                      // compás → { rocas, remanso }
  let golpesPorCompas = [], energiaPorCompas = [], semillaDelRio = 0, compasesDelBucle = 16;
  let tema = EscenariosRavero.temaDe('');
  let aguaDegradada = null;
  let estado = 'calma';
  let dedoX = null, dedoApretado = false;   // con el dedo apretado, el salmón va hacia él (y lo sigue si lo arrastras)
  const teclas = new Set();
  const rayas = Array.from({ length: 46 }, (_, indice) => ({ x: Math.random(), y: Math.random(), largo: 10 + Math.random() * 26, indice }));
  const burbujas = [];
  const salpicaduras = [];                     // aros en el agua: { x, y (mundo), vida, grande }
  let vinetaDeArriba = null, vinetaDeAbajo = null;
  const inclinacion = MovilRavero.crearInclinacion();
  let pilotoDeInclinacion = null;
  let segundosJugando = 0;
  let banco = [];                              // { x, y (mundo), fase, capa }
  let huidos = [];                             // peces que se van del banco: { x, y, vida, comido }
  const sueltosCogidos = new Set();
  let capasAplicadas = '';
  let oso = null;                              // { lado, y, zarpazoHasta, avisando, ultimoTiempo, alcanzo, seVaEn }
  let proximoOsoEn = SEGUNDOS_HASTA_EL_PRIMER_OSO;
  let bifurcacion = null;                      // { desde, hasta, izquierda, derecha, lado, elegida }

  const compasDe = (yMundo) => Math.floor(yMundo / LARGO_DE_COMPAS);
  const deMundoAPantalla = (yMundo) => Y_DEL_SALMON - (yMundo - recorrido);
  const energiaDe = (compas) => energiaPorCompas.length ? energiaPorCompas[((Math.max(0, compas) % energiaPorCompas.length) + energiaPorCompas.length) % energiaPorCompas.length] : 0.5;
  const esCompasDeCascada = (compas) => compas >= COMPASES_ENTRE_CASCADAS && compas % COMPASES_ENTRE_CASCADAS === 0;

  // Lo que la canción pone en el río: los golpes de caja de cada compás del bucle y su energía.
  function leerLaCancion(musica) {
    const partitura = musica.partitura || {};
    compasesDelBucle = partitura.compasesDelBucle || musica.manifiesto.compasesDelBucle || 16;
    energiaPorCompas = Array.isArray(partitura.compases) ? partitura.compases.map((compas) => (Number.isFinite(compas.energia) ? compas.energia : 0.5)) : [];
    golpesPorCompas = Array.from({ length: compasesDelBucle }, () => []);
    for (const golpe of golpesDe(partitura, ['snare', 'clap'])) {
      const compas = Math.floor(golpe.paso / 16) % compasesDelBucle;
      const paso = golpe.paso % 16;
      if (!golpesPorCompas[compas].includes(paso)) golpesPorCompas[compas].push(paso);
    }
    semillaDelRio = [...String(partitura.huella || musica.manifiesto.tempo)].reduce((suma, letra) => suma + letra.charCodeAt(0), 0);
    tema = EscenariosRavero.temaDe((partitura.genero) || '');
    aguaDegradada = null;
  }

  // El cauce en una altura del río: dónde están las dos orillas. Cada compás tiene su anchura y su
  // centro; entre compás y compás se funden suave para que el río serpentee.
  function cauceDelCompas(compas) {
    const ancho = ANCHO_DEL_RIO_EN_CALMA - ESTRECHAMIENTO_POR_ENERGIA * energiaDe(compas);
    // Serpentea lo que le deja su anchura: un río estrecho puede irse más a un lado que uno ancho.
    const holgura = Math.max(0, (ANCHO - ancho) / 2 - MARGEN_MINIMO_DE_ORILLA);
    const centro = ANCHO / 2 + holgura * 0.85 * Math.sin(compas * 0.83 + semillaDelRio);
    return { izquierda: Math.max(MARGEN_MINIMO_DE_ORILLA, centro - ancho / 2), derecha: Math.min(ANCHO - MARGEN_MINIMO_DE_ORILLA, centro + ancho / 2) };
  }
  function cauceEn(yMundo) {
    const posicion = yMundo / LARGO_DE_COMPAS - 0.5;
    const compas = Math.floor(posicion), mezcla = posicion - compas;
    const suave = mezcla * mezcla * (3 - 2 * mezcla);
    const este = cauceDelCompas(compas), siguiente = cauceDelCompas(compas + 1);
    return { izquierda: este.izquierda + (siguiente.izquierda - este.izquierda) * suave, derecha: este.derecha + (siguiente.derecha - este.derecha) * suave };
  }

  // Las rocas de un compás (y su remanso), hechas una vez y guardadas: siempre en el mismo sitio.
  function tramoDelCompas(compas) {
    if (tramos.has(compas)) return tramos.get(compas);
    const tramo = { rocas: [], remanso: null, suelto: null, adornos: [] };
    if (compas >= 1) {
      const azar = EscenariosRavero.azarSembrado(`${semillaDelRio}:${compas}`);
      const pasos = golpesPorCompas.length ? golpesPorCompas[((compas % compasesDelBucle) + compasesDelBucle) % compasesDelBucle] : [4, 12];
      for (const paso of pasos.slice(0, ROCAS_POR_COMPAS)) {
        const y = compas * LARGO_DE_COMPAS + (paso / 16) * LARGO_DE_COMPAS;
        // Ni en la cascada ni justo antes o después: ahí manda el salto.
        if (esCompasDeCascada(compas) && paso < 5) continue;
        if (esCompasDeCascada(compas + 1) && paso > 12) continue;
        if (enLaIsla(y, 60)) continue;
        const cauce = cauceEn(y), radio = 15 + azar() * 12;
        tramo.rocas.push({ x: cauce.izquierda + radio + 10 + azar() * Math.max(1, cauce.derecha - cauce.izquierda - 2 * radio - 20), y, radio });
      }
      if (compas % 4 === 2 && tramo.rocas.length) {
        const roca = tramo.rocas[0];
        tramo.remanso = { x: roca.x, y: roca.y - roca.radio - RADIO_DEL_REMANSO + 6 };
      }
      // Un salmón suelto cada tres compases, lejos de las rocas y de las cascadas.
      const ySuelto = compas * LARGO_DE_COMPAS + LARGO_DE_COMPAS * 0.5;
      if (compas % COMPASES_ENTRE_SUELTOS === 1 && !esCompasDeCascada(compas) && !sueltosCogidos.has(compas) && !enLaIsla(ySuelto, 80)) {
        const cauce = cauceEn(ySuelto);
        let x = cauce.izquierda + 30 + azar() * Math.max(1, cauce.derecha - cauce.izquierda - 60);
        for (const roca of tramo.rocas) if (Math.abs(roca.x - x) < roca.radio + 30 && Math.abs(roca.y - ySuelto) < roca.radio + 30) x = roca.x < (cauce.izquierda + cauce.derecha) / 2 ? cauce.derecha - 34 : cauce.izquierda + 34;
        tramo.suelto = { x, y: ySuelto, compas };
      }
      // Las orillas: árboles (vistos desde arriba) y piedras, donde la orilla deja sitio.
      tramo.adornos = [];
      for (let adorno = 0; adorno < 4; adorno += 1) {
        const y = compas * LARGO_DE_COMPAS + azar() * LARGO_DE_COMPAS;
        const cauce = cauceEn(y), lado = azar() < 0.5 ? 'izquierda' : 'derecha';
        const sitio = lado === 'izquierda' ? cauce.izquierda : ANCHO - cauce.derecha;
        const esArbol = azar() < 0.65, radio = esArbol ? 12 + azar() * 12 : 4 + azar() * 4;
        if (sitio < radio * 2 + 14) continue;
        const x = lado === 'izquierda' ? radio + 4 + azar() * (sitio - radio * 2 - 14) : cauce.derecha + radio + 10 + azar() * (sitio - radio * 2 - 14);
        tramo.adornos.push({ x, y, radio, esArbol });
      }
    }
    tramos.set(compas, tramo);
    return tramo;
  }

  // La cascada más cercana río arriba que aún no se ha saltado.
  function siguienteCascada() {
    let compas = Math.max(COMPASES_ENTRE_CASCADAS, Math.ceil((recorrido - 40) / LARGO_DE_COMPAS / COMPASES_ENTRE_CASCADAS) * COMPASES_ENTRE_CASCADAS);
    while (cascadasPasadas.has(compas)) compas += COMPASES_ENTRE_CASCADAS;
    return { compas, y: compas * LARGO_DE_COMPAS };
  }

  // ¿Esta altura del río está en la isla de la bifurcación (con margen)?
  const enLaIsla = (yMundo, margen = 0) => Boolean(bifurcacion && yMundo > bifurcacion.desde - margen && yMundo < bifurcacion.hasta + margen);
  // La isla en una altura: su centro y su media anchura (puntiaguda en los extremos).
  function islaEn(yMundo) {
    const avance = acotar((yMundo - bifurcacion.desde) / (bifurcacion.hasta - bifurcacion.desde), 0, 1);
    const cauce = cauceEn(yMundo);
    return { centro: (cauce.izquierda + cauce.derecha) / 2, mitad: (ANCHO_DE_LA_ISLA / 2) * Math.sqrt(Math.sin(avance * Math.PI)) };
  }

  // Las capas que suenan: una por cada pez del banco (más la del salmón). En el drop, todas.
  function aplicarElBanco(musica) {
    const presentes = ORDEN_DE_LAS_CAPAS.filter((capa) => capa in musica.manifiesto.capas);
    const enDrop = musica.contexto.currentTime < dropHasta;
    const clave = `${presentes.join()}:${banco.length}:${enDrop}`;
    if (clave === capasAplicadas) return;
    capasAplicadas = clave;
    presentes.forEach((capa, indice) => musica.fijarCapa(capa, enDrop || indice <= banco.length ? 1 : 0));
    // Las capas del motor que no están en el orden (si una canción trae otra) suenan como diga el estado.
  }
  const capasQueSuenan = (musica) => ORDEN_DE_LAS_CAPAS.filter((capa) => capa in musica.manifiesto.capas).slice(0, banco.length + 1);

  function perderUnPez(partida, comido) {
    if (!banco.length) return false;
    const perdido = banco.pop();
    huidos.push({ x: perdido.x, y: perdido.y, vida: 1, comido });
    partida.particulas.emitir(perdido.x, deMundoAPantalla(perdido.y), comido ? tema.peligro : '#ffffff', 12, 2.5);
    aplicarElBanco(partida.musica);
    return true;
  }

  function unirAlBanco(tramo, partida) {
    const musica = partida.musica;
    const presentes = ORDEN_DE_LAS_CAPAS.filter((capa) => capa in musica.manifiesto.capas);
    sueltosCogidos.add(tramo.suelto.compas);
    const { x, y } = tramo.suelto;
    tramo.suelto = null;
    MovilRavero.vibrar([20, 30, 20]);
    partida.particulas.emitir(x, deMundoAPantalla(y), tema.moneda, 18, 3); partida.efectos.chispas(x, deMundoAPantalla(y), tema.moneda, 10);
    if (banco.length + 1 >= presentes.length) { puntos += 15; return; }   // banco completo: puntos
    banco.push({ x, y, fase: Math.random() * 6 });
    mayorBanco = Math.max(mayorBanco, banco.length + 1);
    if (banco.length + 1 >= presentes.length && !soloDado && partida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
    aplicarElBanco(musica);
    instrumentoDe(musica).acorde('campana', notasQueVienen(musica, 1).map((midi) => midi + 12), { en: siguienteLimite(musica, segundosDePulso(musica) / 4), velocidad: 0.8, duracion: 1.2 });
    const capa = presentes[banco.length];
    partida.rotulo(`+ ${NOMBRE_DE_CAPA[capa] || capa}`, `banco de ${banco.length + 1}`, 900);
  }

  // Un gruñido grave: el zarpazo del oso (va por la salida de la canción, como las notas del jugador).
  function grunido(musica) {
    const contexto = musica.contexto, ahora = contexto.currentTime;
    const tono = contexto.createOscillator(), filtro = contexto.createBiquadFilter(), nivel = contexto.createGain();
    tono.type = 'sawtooth';
    tono.frequency.setValueAtTime(82, ahora); tono.frequency.exponentialRampToValueAtTime(48, ahora + 0.3);
    filtro.type = 'lowpass'; filtro.frequency.value = 420;
    nivel.gain.setValueAtTime(0.0001, ahora); nivel.gain.exponentialRampToValueAtTime(0.35, ahora + 0.02); nivel.gain.exponentialRampToValueAtTime(0.0001, ahora + 0.34);
    tono.connect(filtro); filtro.connect(nivel); nivel.connect(RaveroAdaptativo.salidaDe(musica.contexto));   // no la de la canción, que entra fundiendo
    tono.start(ahora); tono.stop(ahora + 0.36);
  }

  function llamarOso(partida) {
    const y = recorrido + 420;
    const cascada = siguienteCascada();
    if (Math.abs(cascada.y - y) < 200 || enLaIsla(y, 200)) return false;
    oso = { lado: Math.random() < 0.5 ? 'izquierda' : 'derecha', y, zarpazoHasta: 0, avisando: false, ultimoTiempo: -1, alcanzo: false, seVaEn: partida.musica.contexto.currentTime + COMPASES_DEL_OSO * 4 * segundosDePulso(partida.musica) };
    partida.rotulo('¡Un oso!', 'da el zarpazo en el 3: pasa entre zarpazos o por el otro lado', 1700);
    return true;
  }

  function zonaDelZarpazo() {
    const cauce = cauceEn(oso.y), ancho = (cauce.derecha - cauce.izquierda) * ALCANCE_DEL_ZARPAZO;
    return oso.lado === 'izquierda' ? { desde: cauce.izquierda, hasta: cauce.izquierda + ancho } : { desde: cauce.derecha - ancho, hasta: cauce.derecha };
  }

  function atenderAlOso(partida) {
    const musica = partida.musica, ahora = musica.contexto.currentTime;
    if (!oso) {
      if (segundosJugando >= proximoOsoEn && !salto && !partida.cambiando && !llamarOso(partida)) proximoOsoEn = segundosJugando + 4;
      return;
    }
    const pasado = recorrido > oso.y + 180;
    if (pasado || ahora > oso.seVaEn) {
      if (pasado && !oso.alcanzo) { puntos += 20; partida.rotulo('¡Esquivado!', '+20', 800); }
      oso = null;
      proximoOsoEn = segundosJugando + SEGUNDOS_ENTRE_OSOS[0] + Math.random() * (SEGUNDOS_ENTRE_OSOS[1] - SEGUNDOS_ENTRE_OSOS[0]);
      return;
    }
    const { tiempo } = musica.pulso();
    if (tiempo !== oso.ultimoTiempo) {
      oso.ultimoTiempo = tiempo;
      oso.avisando = tiempo === 1;
      if (tiempo === 2) { oso.zarpazoHasta = ahora + segundosDePulso(musica) * 0.7; oso.golpeoEsteZarpazo = false; grunido(musica); }
    }
    if (ahora < oso.zarpazoHasta && !oso.golpeoEsteZarpazo && !salto) {
      const zona = zonaDelZarpazo();
      if (salmon.x > zona.desde - RADIO_DEL_SALMON && salmon.x < zona.hasta + RADIO_DEL_SALMON && Math.abs(recorrido - oso.y) < LARGO_DEL_ZARPAZO) {
        oso.golpeoEsteZarpazo = true;
        oso.alcanzo = true;
        racha = 0;
        musica.efecto('corte');
        MovilRavero.vibrar([50, 30, 50]);
        partida.sacudir(12);
        if (!perderUnPez(partida, true)) salmon.nado = -180;
        partida.rotulo('¡Zarpazo!', banco.length ? 'se ha llevado un pez' : 'río abajo', 900);
      }
    }
  }

  // La isla: el salmón no la cruza (se queda en su brazo) y, al salir por arriba, elige canción.
  function atenderALaIsla(partida) {
    if (!bifurcacion) return;
    if (bifurcacion.elegida === null && recorrido > bifurcacion.desde && recorrido < bifurcacion.hasta) {
      const { centro, mitad } = islaEn(recorrido);
      bifurcacion.lado = salmon.x < centro ? 'izquierda' : 'derecha';
      if (Math.abs(salmon.x - centro) < mitad + RADIO_DEL_SALMON) {
        salmon.x = bifurcacion.lado === 'izquierda' ? centro - mitad - RADIO_DEL_SALMON : centro + mitad + RADIO_DEL_SALMON;
        salmon.vx = 0;
      }
    }
    if (bifurcacion.elegida === null && recorrido >= bifurcacion.hasta) {
      bifurcacion.elegida = bifurcacion.lado || (salmon.x < islaEn(bifurcacion.hasta).centro ? 'izquierda' : 'derecha');
      const indice = bifurcacion[bifurcacion.elegida];
      const nivel = partida.niveles.niveles[indice];
      partida.rotulo(`→ ${nivel.nombre}`, 'entra en su compás', 1400);
      partida.saltarA(indice, 'combate').then((cambio) => { if (!cambio) partida.rotulo('Aún no', 'esa canción no ha llegado; sigues en esta', 1300); });
    }
    if (recorrido > bifurcacion.hasta + ALTO) bifurcacion = null;
  }

  function bifurcarElRio(partida, desde) {
    const niveles = partida.niveles.niveles, actual = partida.cancion;
    const izquierda = (actual + 1) % niveles.length;
    const otras = niveles.map((_nivel, indice) => indice).filter((indice) => indice !== actual && indice !== izquierda);
    const derecha = otras.length ? otras[Math.floor(Math.random() * otras.length)] : izquierda;
    // Lo que adorna la isla, sembrado una vez: piedras y matas en la arena (en proporción a su largo y su anchura).
    const azar = EscenariosRavero.azarSembrado(`isla:${Math.round(desde)}`);
    const piedras = Array.from({ length: 5 }, () => ({ avance: 0.25 + azar() * 0.5, desvio: (azar() - 0.5) * 0.9, radio: 3 + azar() * 5 }));
    const matas = Array.from({ length: 3 }, () => ({ avance: 0.3 + azar() * 0.4, desvio: (azar() - 0.5) * 0.6 }));
    bifurcacion = { desde, hasta: desde + LARGO_DE_LA_ISLA, izquierda, derecha, lado: null, elegida: null, piedras, matas };
    // Lo que ya estaba hecho en ese tramo de río (rocas, remanso, sueltos) se quita: ahí manda la isla.
    for (const tramo of tramos.values()) {
      tramo.rocas = tramo.rocas.filter((roca) => !enLaIsla(roca.y, 60));
      if (tramo.remanso && enLaIsla(tramo.remanso.y, 60)) tramo.remanso = null;
      if (tramo.suelto && enLaIsla(tramo.suelto.y, 80)) tramo.suelto = null;
    }
  }

  // El pulso que se OYE (descontada la latencia calibrada): el que juzga los coletazos, el 1 del salto
  // y el aro que se cierra, para que lo que se ve, se oye y se juzga coincida.
  const aTiempoEn = (musica) => { const { fase } = musica.pulso({ oido: true }); return Math.min(fase, 1 - fase) < FRACCION_DE_PULSO_A_TIEMPO(); };
  const segundosDePulso = (musica) => musica.tiempoEnBucle().segundosPorPaso * 4;

  // LO QUE SUENA AL NADAR (2026-09-30, «un poco sosa»): el coletazo a tiempo es madera (marimba) y el
  // de destiempo un pulso apagado; cada cuatro a tiempo seguidos, un remate de campanas con las cuatro
  // notas de melodía que vienen; al unirse un pez, una campanada; al caer de una cascada, un arpegio
  // que sube. Todo con el instrumento del jugador (instrumento.js), cuantizado a la semicorchea.
  const COLETAZOS_PARA_REMATE = 4;
  let instrumento = null;
  function instrumentoDe(musica) {
    if (!instrumento) instrumento = InstrumentoRavero.crear(musica.contexto, { tempo: musica.manifiesto.tempo });
    return instrumento;
  }
  function siguienteLimite(musica, unidad) {
    const { segundos } = musica.tiempoEnBucle();
    return musica.contexto.currentTime + (unidad - (segundos % unidad));
  }
  const notasQueVienen = (musica, cuantas) => Array.from({ length: cuantas }, (_nada, indice) => notaDeMelodia(musica, indiceDeNota + indice).midi);

  function coletazo(partida) {
    if (partida.fase !== 'jugando' || salto) return;
    const musica = partida.musica, ahora = musica.contexto.currentTime;
    if (ahora - ultimoColetazoEn < PULSOS_DE_DESCANSO_ENTRE_COLETAZOS * segundosDePulso(musica)) return;
    ultimoColetazoEn = ahora;
    const aTiempo = aTiempoEn(musica);
    salmon.nado = Math.min(NADO_MAXIMO, salmon.nado + (aTiempo ? IMPULSO_A_TIEMPO : IMPULSO_A_DESTIEMPO));
    salmon.coletazo = 1;
    const semicorchea = segundosDePulso(musica) / 4, momento = siguienteLimite(musica, semicorchea);
    instrumentoDe(musica).tocar(aTiempo ? 'madera' : 'pulso', notaDeMelodia(musica, indiceDeNota).midi, { en: momento, duracion: segundosDePulso(musica) * 0.6, velocidad: aTiempo ? 0.75 : 0.35 });
    indiceDeNota += 1;
    ritmo += ((aTiempo ? 1 : 0) - ritmo) * 0.25;
    if (aTiempo) { racha += 1; mejorRacha = Math.max(mejorRacha, racha); puntos += 1 + Math.min(4, Math.floor(racha / 8)); partida.voz.acierto(); } else racha = 0;
    if (aTiempo && racha % COLETAZOS_PARA_REMATE === 0) {
      // El remate: las cuatro notas que vienen, en campanas, una octava arriba, en semicorcheas tras el golpe.
      instrumentoDe(musica).arpegio('campana', notasQueVienen(musica, 4).map((midi) => midi + 12), { en: momento + semicorchea, paso: semicorchea, velocidad: 0.6, duracion: 0.6 });
      salpicaduras.push({ x: salmon.x, y: recorrido - 26, vida: 1, grande: true });
    }
    MovilRavero.vibrar(aTiempo ? 14 : 8);
    if (aTiempo) salpicaduras.push({ x: salmon.x, y: recorrido - 26, vida: 1, grande: false });
    for (let burbuja = 0; burbuja < (aTiempo ? 6 : 2); burbuja += 1) burbujas.push({ x: salmon.x + (Math.random() - 0.5) * 16, yMundo: recorrido - 30, vida: 1, radio: 1.5 + Math.random() * 2.5 });
  }

  function saltar(partida) {
    if (partida.fase !== 'jugando' || salto) return;
    const musica = partida.musica;
    const cascada = siguienteCascada();
    if (cascada.y - recorrido > ALCANCE_DEL_SALTO) return;   // lejos de una cascada, sacudir no hace nada
    const { tiempo, fase } = musica.pulso({ oido: true });
    const enElUno = (tiempo === 0 && fase < FRACCION_DEL_UNO()) || (tiempo === 3 && fase > 1 - FRACCION_DEL_UNO());
    if (!enElUno) {
      salmon.nado = -EMPUJON_DEL_FALLO;
      racha = 0;
      musica.efecto('corte');
      MovilRavero.vibrar([20, 40, 20]);
      partida.sacudir(8);
      partida.rotulo('¡En el 1!', 'la cascada se salta justo en el primer tiempo', 1300);
      return;
    }
    salto = { desde: musica.contexto.currentTime, de: recorrido, a: cascada.y + 80, compas: cascada.compas };
    dropHasta = musica.contexto.currentTime + COMPASES_DE_DROP_TRAS_EL_SALTO * 4 * segundosDePulso(musica);
    cascadasPasadas.add(cascada.compas);
    cascadasSaltadas += 1;
    puntos += 50;
    // En el viaje la cascada ES el portal: al caer arriba se cruza al juego siguiente.
    if (partida.destinoDelPortal()) portalAlCaer = partida.destinoDelPortal().clave;
    // El drop: todo abierto YA (estado primero y luego la subida, que así no vuelve a cerrarlo).
    estado = 'combate';
    musica.estado('combate', { compases: 0 });
    musica.efecto('subida', { ya: true });
    musica.efecto('impacto', { ya: true });
    MovilRavero.vibrar([60, 30, 140]);
    partida.sacudir(16);
    partida.particulas.emitir(salmon.x, Y_DEL_SALMON - 30, '#ffffff', 40, 5); partida.efectos.destello('#ffffff', 0.9); partida.efectos.onda(salmon.x, Y_DEL_SALMON - 30, '#ffffff', 260);
    aplicarElBanco(musica);
    if (portalAlCaer) partida.rotulo('¡Salto!', 'la cascada es el portal', 1100);
    else if (cascadasSaltadas % CASCADAS_POR_CANCION === 0 && !partida.cambiando) {
      bifurcarElRio(partida, cascada.y + 180);
      partida.rotulo('¡El río se bifurca!', 'el brazo por el que subas es la canción siguiente', 1600);
    } else partida.rotulo('¡Salto!', `${cascadasSaltadas % CASCADAS_POR_CANCION} de ${CASCADAS_POR_CANCION} cascadas`, 1100);
  }

  function remansoDondeEsta() {
    const compas = compasDe(recorrido);
    for (const candidato of [compas - 1, compas, compas + 1]) {
      const { remanso } = tramoDelCompas(candidato);
      if (remanso && Math.hypot(salmon.x - remanso.x, recorrido - remanso.y) < RADIO_DEL_REMANSO) return remanso;
    }
    return null;
  }

  // Un pez visto desde arriba: una espina que ondula, un cuerpo que se afila hacia la cola y la aleta.
  function dibujarPez(pincel, { x, y, fase, amplitud, escala, deriva = 0, cuerpo = '#e0674f', vientre = '#ff9a7a' }) {
    const segmentos = 9, largo = 46 * escala, puntosDelCuerpo = [];
    for (let segmento = 0; segmento <= segmentos; segmento += 1) {
      const avance = segmento / segmentos;
      puntosDelCuerpo.push({ x: x + Math.sin(fase - avance * 3) * amplitud * avance + deriva * avance, y: y - largo / 2 + avance * largo, grosor: (1 - avance * 0.75) * 9 * escala * (avance < 0.2 ? 0.7 + avance * 1.5 : 1) });
    }
    const cola = puntosDelCuerpo[segmentos], antesDeLaCola = puntosDelCuerpo[segmentos - 1];
    const anguloDeLaCola = Math.atan2(cola.y - antesDeLaCola.y, cola.x - antesDeLaCola.x);
    pincel.fillStyle = cuerpo;
    pincel.beginPath();
    pincel.moveTo(cola.x, cola.y);
    pincel.lineTo(cola.x + Math.cos(anguloDeLaCola + 0.6) * 14 * escala, cola.y + Math.sin(anguloDeLaCola + 0.6) * 14 * escala);
    pincel.lineTo(cola.x + Math.cos(anguloDeLaCola - 0.6) * 14 * escala, cola.y + Math.sin(anguloDeLaCola - 0.6) * 14 * escala);
    pincel.fill();
    for (const [color, estrechez] of [[cuerpo, 1], [vientre, 0.55]]) {
      pincel.fillStyle = color;
      for (const punto of puntosDelCuerpo) { pincel.beginPath(); pincel.arc(punto.x, punto.y, punto.grosor * estrechez, 0, Math.PI * 2); pincel.fill(); }
    }
    // La raya plateada del lomo y unas motas oscuras: lo que hace que parezca un salmón y no una gamba.
    pincel.strokeStyle = '#ffd9c9'; pincel.globalAlpha = 0.75; pincel.lineWidth = 1.6 * escala;
    pincel.beginPath();
    for (let segmento = 1; segmento < segmentos - 1; segmento += 1) pincel.lineTo(puntosDelCuerpo[segmento].x, puntosDelCuerpo[segmento].y);
    pincel.stroke();
    pincel.globalAlpha = 0.5; pincel.fillStyle = '#7a2f25';
    for (const [segmento, lado] of [[3, -1], [4, 1], [5, -1], [6, 1]]) { pincel.beginPath(); pincel.arc(puntosDelCuerpo[segmento].x + lado * puntosDelCuerpo[segmento].grosor * 0.45, puntosDelCuerpo[segmento].y, 1.3 * escala, 0, Math.PI * 2); pincel.fill(); }
    pincel.globalAlpha = 1;
    pincel.fillStyle = '#1b1b24';
    for (const lado of [-1, 1]) { pincel.beginPath(); pincel.arc(puntosDelCuerpo[1].x + lado * 4 * escala, puntosDelCuerpo[1].y - 2, 1.8 * escala, 0, Math.PI * 2); pincel.fill(); }
    return largo;
  }

  function reiniciarElRio(estaPartida) {
    Object.assign(salmon, { x: ANCHO / 2, vx: 0, nado: 0, fase: 0, coletazo: 0 });
    soloDado = false; portalAlCaer = null;
    recorrido = 0; recorridoMaximo = 0; aguaQueBaja = 0; puntos = 0; racha = 0; mejorRacha = 0; mayorBanco = 0; ritmo = 0; indiceDeNota = 0; cascadasSaltadas = 0;
    ultimoColetazoEn = -Infinity; choqueHasta = 0; salto = null; dropHasta = 0; cascadaAnunciada = -1; cascadasPasadas.clear(); tramos = new Map(); burbujas.length = 0;
    segundosJugando = 0; banco = []; huidos = []; sueltosCogidos.clear(); capasAplicadas = ''; oso = null; proximoOsoEn = SEGUNDOS_HASTA_EL_PRIMER_OSO; bifurcacion = null;
    estaPartida.musica.repetir(null);
    leerLaCancion(estaPartida.musica);
    aplicarElBanco(estaPartida.musica);
  }

  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'salmon',
    titulo: 'El salmón',
    lema: 'Remonta el río a golpe de pulso',
    icono: '🐟', nombreCorto: 'el salmón',   // con lo que otro juego rotula el portal que trae aquí
    orientacion: 'vertical',
    instrucciones: () => [
      'Toca (o ↑) para dar un coletazo cuando el aro se cierra sobre el salmón: ese cae en el pulso y empuja más.',
      'Inclina (o arrastra el dedo, o ← →) para esquivar rocas y el oso. Cada salmón suelto trae un instrumento.',
      partida.destinoDelPortal()
        ? 'La cascada se salta sacudiendo el móvil (o espacio) justo en el 1, y en el viaje es el portal: arriba te espera el juego siguiente.'
        : 'La cascada se salta sacudiendo el móvil (o espacio) justo en el 1. Tras tres, el río se bifurca: elige canción.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: 'saltar', tecla: ' ' }],
    alCargar(estaPartida) { leerLaCancion(estaPartida.musica); },
    empezar(estaPartida) {
      reiniciarElRio(estaPartida);
      inclinacion.nivelarAlAsentarse();
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.nivelarAlAsentarse(); });
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Se llega de otro juego por su portal (el viaje): el río empieza de nuevo con los puntos que se traen.
    // Se vuelve del solo de batería: el río sigue donde estaba.
    alEntrarAlMundo(estaPartida, equipaje) {
      if (equipaje.desde !== 'tambores') { reiniciarElRio(estaPartida); if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo); inclinacion.nivelarAlAsentarse(); }
      puntos = equipaje.puntos; ultimoColetazoEn = -Infinity; salto = null; dedoApretado = false; portalAlCaer = null;
      capasAplicadas = '';
      aplicarElBanco(estaPartida.musica);
    },
    // Se va al solo: las capas que callaba el banco vuelven a ser de la canción.
    alSalirDelMundo(estaPartida) {
      const musica = estaPartida.musica;
      for (const capa of ORDEN_DE_LAS_CAPAS) if (capa in musica.manifiesto.capas) musica.fijarCapa(capa, null);
      capasAplicadas = '';
      if (musica.repitiendo) musica.repetir(null);
    },
    alCambiarDeCancion(estaPartida) {
      soloDado = false;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      leerLaCancion(estaPartida.musica);
      const compasActual = compasDe(recorrido);
      for (const compas of [...tramos.keys()]) if (compas > compasActual + 1) tramos.delete(compas);
      cascadaAnunciada = -1;
      capasAplicadas = '';
      aplicarElBanco(estaPartida.musica);   // el banco viaja contigo: la canción nueva suena con los mismos instrumentos
    },
    puntos: () => puntos + Math.floor(recorridoMaximo / 40),
    resumen: () => `${Math.floor(recorridoMaximo / 40)} m remontados · ${cascadasSaltadas} cascadas · mejor racha ×${mejorRacha} · banco de hasta ${Math.max(1, mayorBanco)}`,
    marcador: () => `·   ${Math.floor(recorrido / 40)} m   ·   banco ${banco.length + 1}${racha >= 4 ? `   ·   ×${racha}` : ''}`,
    progreso: () => (cascadasSaltadas % CASCADAS_POR_CANCION) / CASCADAS_POR_CANCION,
    objetivo: () => {
      const destino = partida.destinoDelPortal();
      return destino ? `portal ${destino.icono}: salta la cascada en el 1   ·   nada al pulso: el aro que se cierra` : `canción siguiente: ${cascadasSaltadas % CASCADAS_POR_CANCION}/${CASCADAS_POR_CANCION} cascadas (salta en el 1)   ·   nada al pulso: el aro que se cierra`;
    },
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica, ahora = musica.contexto.currentTime;
      segundosJugando += dt;
      salmon.coletazo *= Math.exp(-dt * 5);
      // Lo lateral: la inclinación (o las flechas, o el sitio del último toque si no hay sensor).
      // (En el PC se iba solo a la izquierda: el clic del ratón para dar coletazos contaba como «dedo»
      // y el salmón iba hacia donde estaba el ratón, por encima de las flechas. Ahora el ratón solo da
      // coletazos, las flechas mandan sobre todo lo demás, y el sensor solo cuenta en pantallas táctiles:
      // un portátil con acelerómetro no puede empujarlo.)
      const conTeclas = (teclas.has('ArrowRight') || teclas.has('d')) - (teclas.has('ArrowLeft') || teclas.has('a'));
      let haciaLosLados = conTeclas;
      const sensorDeMovil = inclinacion.viva && JuegosRavero.esTactil();
      if (sensorDeMovil) haciaLosLados += inclinacion.vector().x * GANANCIA_DE_INCLINACION;
      let velocidadQueQuiere = acotar(haciaLosLados, -1, 1) * VELOCIDAD_LATERAL_MAXIMA;
      // El dedo manda mientras está apretado; sin sensor, el salmón va además hacia el último toque.
      if (!conTeclas && dedoX !== null && (dedoApretado || !sensorDeMovil)) velocidadQueQuiere = acotar((dedoX - salmon.x) * 6, -VELOCIDAD_LATERAL_MAXIMA * 1.2, VELOCIDAD_LATERAL_MAXIMA * 1.2);
      if (pilotoDeInclinacion !== null) velocidadQueQuiere = pilotoDeInclinacion * VELOCIDAD_LATERAL_MAXIMA;
      salmon.vx += (velocidadQueQuiere - salmon.vx) * Math.min(1, dt * RESPUESTA_LATERAL);
      salmon.x += salmon.vx * dt;

      if (salto) {
        // En el aire: sube la cascada en un arco, sin corriente ni rocas.
        const avance = acotar((ahora - salto.desde) / SEGUNDOS_DE_SALTO, 0, 1);
        recorrido = salto.de + (salto.a - salto.de) * avance;
        if (avance >= 1) {
          salto = null; salmon.nado = 120; salpicaduras.push({ x: salmon.x, y: recorrido, vida: 1, grande: true });
          if (portalAlCaer && !estaPartida.cambiando && estaPartida.cruzarA(portalAlCaer)) { portalAlCaer = null; return; }
          portalAlCaer = null;
          const semicorchea = segundosDePulso(musica) / 4;
          instrumentoDe(musica).arpegio('campana', [...notasQueVienen(musica, 4), ...notasQueVienen(musica, 2).map((midi) => midi + 12)].sort((a, b) => a - b), { en: siguienteLimite(musica, semicorchea), paso: semicorchea, velocidad: 0.7, duracion: 0.7 });
        }
      } else {
        const remanso = remansoDondeEsta();
        const cascada = siguienteCascada();
        const alPie = cascada.y - recorrido < 150;
        let corriente = remanso ? 0 : CORRIENTE_BASE() + CORRIENTE_POR_ENERGIA() * energiaDe(compasDe(recorrido));
        if (alPie) corriente += CORRIENTE_AL_PIE_DE_LA_CASCADA;
        salmon.nado *= Math.exp(-FRENO_DEL_NADO * dt);
        recorrido += (salmon.nado - corriente) * dt;
        aguaQueBaja += corriente * dt;
        // La cascada no se pasa nadando.
        if (recorrido > cascada.y - 26) { recorrido = cascada.y - 26; salmon.nado = Math.min(salmon.nado, corriente); }
        // Lo remontado no se pierde: una cascada saltada es un suelo (la corriente no te la vuelve a
        // bajar mientras recuperas el aliento). Probado: sin esto, cuatro segundos sin nadar tras el
        // salto te devolvían al pie de la misma cascada.
        const suelo = Math.max(0, ...[...cascadasPasadas].map((compas) => compas * LARGO_DE_COMPAS + 12));
        if (recorrido < suelo) { recorrido = suelo; salmon.nado = Math.max(0, salmon.nado); }
        if (alPie && cascada.compas !== cascadaAnunciada) {
          cascadaAnunciada = cascada.compas;
          musica.efecto('subidon');
          estaPartida.rotulo('¡Cascada!', MovilRavero.hayMovimiento() && JuegosRavero.esTactil() ? 'sacude el móvil justo en el 1' : 'espacio justo en el 1', 1500);
        }
        // Las rocas: rebote de lado, frenazo, racha perdida.
        const compas = compasDe(recorrido);
        for (const vecino of [compas - 1, compas, compas + 1]) {
          for (const roca of tramoDelCompas(vecino).rocas) {
            const dx = salmon.x - roca.x, dy = recorrido - roca.y, distancia = Math.hypot(dx, dy) || 1, minimo = roca.radio + RADIO_DEL_SALMON;
            if (distancia >= minimo) continue;
            salmon.x = roca.x + (dx / distancia) * minimo;
            recorrido = roca.y + (dy / distancia) * minimo;
            salmon.vx += (dx / distancia) * 260;
            if (ahora > choqueHasta) {
              choqueHasta = ahora + 0.5;
              salmon.nado = Math.min(salmon.nado, 0) - 60;
              racha = 0; estaPartida.voz.fallo();
              perderUnPez(estaPartida, false);
              MovilRavero.vibrar(40);
              estaPartida.sacudir(6);
              estaPartida.particulas.emitir(salmon.x, Y_DEL_SALMON - 14, '#ffffff', 10, 2.5);
            }
          }
        }
        // Los sueltos: al alcanzarlos se unen al banco.
        for (const vecino of [compas, compas + 1]) {
          const tramo = tramoDelCompas(vecino);
          if (tramo.suelto && Math.hypot(salmon.x - tramo.suelto.x, recorrido - tramo.suelto.y) < RADIO_PARA_UNIRSE) unirAlBanco(tramo, estaPartida);
        }
        atenderAlOso(estaPartida);
        atenderALaIsla(estaPartida);
        // El remanso repite el compás mientras el salmón descansa dentro.
        if (remanso && Math.abs(salmon.nado) < 140 && !musica.repitiendo && !estaPartida.cambiando) musica.repetir(1);
        else if (!remanso && musica.repitiendo) musica.repetir(null);
      }
      // Las orillas.
      const cauce = cauceEn(recorrido);
      if (salmon.x < cauce.izquierda + RADIO_DEL_SALMON) { salmon.x = cauce.izquierda + RADIO_DEL_SALMON; salmon.vx = Math.abs(salmon.vx) * 0.3; }
      if (salmon.x > cauce.derecha - RADIO_DEL_SALMON) { salmon.x = cauce.derecha - RADIO_DEL_SALMON; salmon.vx = -Math.abs(salmon.vx) * 0.3; }
      recorridoMaximo = Math.max(recorridoMaximo, recorrido);
      // El banco sigue al salmón en V; los que se van, se van río abajo.
      banco.forEach((pez, indice) => {
        const [desvioX, desvioY] = SITIOS_EN_EL_BANCO[indice % SITIOS_EN_EL_BANCO.length];
        const seguir = Math.min(1, dt * 3.5);
        pez.x += (salmon.x + desvioX - pez.x) * seguir;
        pez.y += (recorrido + desvioY - pez.y) * seguir;
        pez.fase += dt * (5 + Math.max(0, salmon.nado) / 50);
      });
      for (const pez of huidos) { pez.vida -= dt * 0.8; pez.y -= 160 * dt; pez.x += (pez.comido ? 0 : 40) * dt; }
      huidos = huidos.filter((pez) => pez.vida > 0);
      aplicarElBanco(musica);
      salmon.fase += dt * (4 + Math.max(0, salmon.nado) / 40 + 10 * salmon.coletazo);
      for (const burbuja of burbujas) { burbuja.vida -= dt * 1.2; burbuja.yMundo -= 40 * dt; }
      for (const aro of salpicaduras) aro.vida -= dt * (aro.grande ? 1.1 : 1.8);
      for (let indice = salpicaduras.length - 1; indice >= 0; indice -= 1) if (salpicaduras[indice].vida <= 0) salpicaduras.splice(indice, 1);
      for (let indice = burbujas.length - 1; indice >= 0; indice -= 1) if (burbujas[indice].vida <= 0) burbujas.splice(indice, 1);
      for (const compas of [...tramos.keys()]) if (compas < compasDe(recorrido) - 3) tramos.delete(compas);

      // La música sigue al ritmo con que se nada: sin ritmo, lejana; a tiempo, abierta del todo.
      ritmo *= Math.exp(-dt * 0.35);
      if (!salto) {
        estado = ahora < dropHasta ? 'combate' : ESTADO_POR_RITMO.find(([umbral]) => ritmo >= umbral)[1];
        if (musica.repitiendo && estado === 'calma') estado = 'tension';
        if (!estaPartida.cambiando) musica.estado(estado, { compases: 0.5 });
      }
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      // El agua (el degradado, uno por canción) y las rayas de la corriente, que bajan más deprisa que el río.
      if (!aguaDegradada) {
        aguaDegradada = pincel.createLinearGradient(0, 0, 0, ALTO);
        // El agua con los colores CLAROS del cielo del género (con los oscuros no se distinguía de la orilla).
        aguaDegradada.addColorStop(0, tema.cielo[2]); aguaDegradada.addColorStop(0.55, tema.cielo[1]); aguaDegradada.addColorStop(1, tema.cielo[2]);
      }
      pincel.fillStyle = aguaDegradada; pincel.fillRect(0, 0, ANCHO, ALTO);
      pincel.strokeStyle = tema.secundario; pincel.lineWidth = 1.5;
      for (const raya of rayas) {
        const y = ((raya.y * ALTO + recorrido * 0.9 + aguaQueBaja * 1.6) % ALTO + ALTO) % ALTO;
        const cauce = cauceEn(recorrido + (Y_DEL_SALMON - y));
        const x = cauce.izquierda + raya.x * (cauce.derecha - cauce.izquierda);
        // Un galón que apunta río abajo: se lee la dirección de la corriente.
        const abertura = 4 + raya.largo * 0.18;
        pincel.globalAlpha = 0.16 + 0.12 * (raya.indice % 3 === 0 ? latido : 0);
        pincel.beginPath(); pincel.moveTo(x - abertura, y); pincel.quadraticCurveTo(x, y + abertura * 1.2, x + abertura, y); pincel.stroke();
      }
      pincel.globalAlpha = 1;

      // Las orillas: dos franjas que siguen el cauce, con su borde.
      const paso = 12;
      for (const lado of ['izquierda', 'derecha']) {
        pincel.fillStyle = tema.suelo[1];
        pincel.beginPath();
        pincel.moveTo(lado === 'izquierda' ? 0 : ANCHO, ARRIBA);
        for (let y = ARRIBA; y <= ALTO + paso; y += paso) pincel.lineTo(cauceEn(recorrido + (Y_DEL_SALMON - y))[lado], y);
        pincel.lineTo(lado === 'izquierda' ? 0 : ANCHO, ALTO + paso);
        pincel.fill();
        // La playa: una franja de arena ancha bajo el filo brillante de la orilla.
        pincel.beginPath();
        for (let y = ARRIBA; y <= ALTO + paso; y += paso) pincel.lineTo(cauceEn(recorrido + (Y_DEL_SALMON - y))[lado], y);
        pincel.strokeStyle = '#c9b27a'; pincel.globalAlpha = 0.3; pincel.lineWidth = 14; pincel.stroke();
        pincel.strokeStyle = tema.linea; pincel.globalAlpha = 0.8; pincel.lineWidth = 3; pincel.stroke();
        pincel.globalAlpha = 1;
      }

      const compasDeArriba = compasDe(recorrido + Y_DEL_SALMON - ARRIBA), compasDeAbajo = compasDe(recorrido - (ALTO - Y_DEL_SALMON));
      // Los árboles y piedras de las orillas (con su sombra, la luz viene de arriba a la izquierda).
      for (let compas = compasDeAbajo; compas <= compasDeArriba; compas += 1) {
        for (const adorno of tramoDelCompas(compas).adornos) {
          const y = deMundoAPantalla(adorno.y);
          pincel.globalAlpha = 0.3; pincel.fillStyle = '#000000';
          pincel.beginPath(); pincel.arc(adorno.x + adorno.radio * 0.35, y + adorno.radio * 0.45, adorno.radio, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1;
          if (adorno.esArbol) {
            // Una copa de lóbulos (no una bola): seis alrededor y uno en medio, más clara hacia la luz.
            pincel.fillStyle = '#1d4f3a';
            for (let lobulo = 0; lobulo < 6; lobulo += 1) {
              const angulo = lobulo * (Math.PI / 3) + adorno.radio;
              pincel.beginPath(); pincel.arc(adorno.x + Math.cos(angulo) * adorno.radio * 0.55, y + Math.sin(angulo) * adorno.radio * 0.55, adorno.radio * 0.55, 0, Math.PI * 2); pincel.fill();
            }
            for (const [color, desvio, tamano] of [['#2a6f50', -0.18, 0.62], ['#46996c', -0.38, 0.3]]) {
              pincel.fillStyle = color; pincel.beginPath(); pincel.arc(adorno.x + desvio * adorno.radio, y + desvio * adorno.radio, adorno.radio * tamano, 0, Math.PI * 2); pincel.fill();
            }
          } else {
            pincel.fillStyle = '#6f6c66'; pincel.beginPath(); pincel.ellipse(adorno.x, y, adorno.radio * 1.3, adorno.radio, 0.4, 0, Math.PI * 2); pincel.fill();
            pincel.fillStyle = '#9c988f'; pincel.beginPath(); pincel.arc(adorno.x - adorno.radio * 0.3, y - adorno.radio * 0.3, adorno.radio * 0.45, 0, Math.PI * 2); pincel.fill();
          }
        }
      }

      // Remansos, rocas y cascadas de lo que se ve.
      const repitiendo = Boolean(musica && musica.sonando && musica.repitiendo);
      for (let compas = compasDeAbajo; compas <= compasDeArriba; compas += 1) {
        const tramo = tramoDelCompas(compas);
        if (tramo.remanso) {
          const y = deMundoAPantalla(tramo.remanso.y);
          pincel.globalAlpha = 0.35; pincel.fillStyle = tema.suelo[1];
          pincel.beginPath(); pincel.ellipse(tramo.remanso.x, y, RADIO_DEL_REMANSO, RADIO_DEL_REMANSO * 0.8, 0, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = repitiendo ? 0.7 + 0.3 * latido : 0.3; pincel.strokeStyle = repitiendo ? tema.moneda : tema.secundario; pincel.lineWidth = 2;
          const giro = performance.now() / 900;
          pincel.beginPath(); pincel.arc(tramo.remanso.x, y, RADIO_DEL_REMANSO * 0.6, giro, giro + Math.PI * 1.3); pincel.stroke();
          pincel.beginPath(); pincel.arc(tramo.remanso.x, y, RADIO_DEL_REMANSO * 0.3, -giro, -giro + Math.PI * 1.1); pincel.stroke();
          pincel.globalAlpha = 1;
        }
        for (const roca of tramo.rocas) {
          const y = deMundoAPantalla(roca.y);
          // La espuma, del lado de río arriba (donde rompe el agua), y gotas que la rodean y caen.
          pincel.globalAlpha = 0.35 + 0.2 * latido; pincel.fillStyle = '#ffffff';
          pincel.beginPath(); pincel.ellipse(roca.x, y - roca.radio * 0.35, roca.radio * 1.25, roca.radio * 0.9, 0, Math.PI, Math.PI * 2); pincel.fill();
          const giroDeLaEspuma = performance.now() / 700 + roca.x;
          pincel.globalAlpha = 0.55;
          for (let gota = 0; gota < 5; gota += 1) {
            const angulo = Math.PI + ((giroDeLaEspuma + gota * 0.63) % Math.PI);
            pincel.beginPath(); pincel.arc(roca.x + Math.cos(angulo) * (roca.radio + 5), y + Math.sin(angulo) * (roca.radio + 3), 1.8, 0, Math.PI * 2); pincel.fill();
          }
          pincel.globalAlpha = 0.3; pincel.fillStyle = '#000000';
          pincel.beginPath(); pincel.ellipse(roca.x + 3, y + 5, roca.radio, roca.radio * 0.85, 0, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1; pincel.fillStyle = '#3b3d4a';
          pincel.beginPath(); pincel.arc(roca.x, y, roca.radio, 0, Math.PI * 2); pincel.fill();
          pincel.fillStyle = '#5a5d6e';
          pincel.beginPath(); pincel.arc(roca.x - roca.radio * 0.3, y - roca.radio * 0.3, roca.radio * 0.45, 0, Math.PI * 2); pincel.fill();
        }
        if (esCompasDeCascada(compas)) {
          const y = deMundoAPantalla(compas * LARGO_DE_COMPAS), cauce = cauceEn(compas * LARGO_DE_COMPAS);
          const pasada = cascadasPasadas.has(compas);
          pincel.globalAlpha = 0.9; pincel.fillStyle = '#e8f6ff';
          pincel.fillRect(cauce.izquierda, y - 10, cauce.derecha - cauce.izquierda, 22);
          pincel.globalAlpha = 0.5 + 0.4 * latido; pincel.fillStyle = pasada ? tema.moneda : '#ffffff';
          for (let x = cauce.izquierda + 6; x < cauce.derecha - 6; x += 14) {
            const gota = (performance.now() / 180 + x) % 18;
            pincel.beginPath(); pincel.arc(x, y + 12 + gota, 2.2, 0, Math.PI * 2); pincel.fill();
          }
          pincel.globalAlpha = 1;
        }
      }

      // Los sueltos: un pez que brilla, con el instrumento que traería.
      const presentes = musica ? ORDEN_DE_LAS_CAPAS.filter((capa) => capa in musica.manifiesto.capas) : [];
      const siguienteCapa = presentes[banco.length + 1];
      for (let compas = compasDeAbajo; compas <= compasDeArriba; compas += 1) {
        const { suelto } = tramoDelCompas(compas);
        if (!suelto) continue;
        const y = deMundoAPantalla(suelto.y);
        pincel.globalAlpha = 0.25 + 0.25 * latido; pincel.fillStyle = tema.moneda;
        pincel.beginPath(); pincel.arc(suelto.x, y, 30, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1;
        dibujarPez(pincel, { x: suelto.x, y, fase: performance.now() / 160, amplitud: 4, escala: 0.72, cuerpo: '#c9705f', vientre: '#f2b39f' });
        pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = '700 13px system-ui'; pincel.fillStyle = tema.moneda;
        pincel.fillText(siguienteCapa ? `+ ${NOMBRE_DE_CAPA[siguienteCapa] || siguienteCapa}` : '+15', suelto.x, y - 34);
      }

      // La isla de la bifurcación: arena en medio y cada brazo teñido del color de su canción.
      if (bifurcacion && musica) {
        const niveles = estaPartida.niveles.niveles;
        const colorDe = (lado) => EscenariosRavero.temaDe(niveles[bifurcacion[lado]].genero).acento;
        const yArriba = deMundoAPantalla(bifurcacion.hasta), yAbajo = deMundoAPantalla(bifurcacion.desde);
        for (const lado of ['izquierda', 'derecha']) {
          pincel.globalAlpha = bifurcacion.elegida && bifurcacion.elegida !== lado ? 0.08 : 0.28; pincel.fillStyle = colorDe(lado);
          pincel.beginPath();
          for (let y = yArriba; y <= yAbajo; y += 10) { const yMundo = recorrido + (Y_DEL_SALMON - y); const cauce = cauceEn(yMundo); pincel.lineTo(lado === 'izquierda' ? cauce.izquierda : cauce.derecha, y); }
          for (let y = yAbajo; y >= yArriba; y -= 10) { const yMundo = recorrido + (Y_DEL_SALMON - y); pincel.lineTo(islaEn(yMundo).centro, y); }
          pincel.fill();
        }
        // La isla: un banco de arena con su orilla mojada, la espuma alrededor, piedras y matas, y
        // en la punta de río arriba el agua que rompe y se abre en dos.
        const contornoDeLaIsla = (ensanche) => {
          pincel.beginPath();
          for (let y = yArriba; y <= yAbajo; y += 6) { const { centro, mitad } = islaEn(recorrido + (Y_DEL_SALMON - y)); pincel.lineTo(centro - mitad - (mitad > 1 ? ensanche : 0), y); }
          for (let y = yAbajo; y >= yArriba; y -= 6) { const { centro, mitad } = islaEn(recorrido + (Y_DEL_SALMON - y)); pincel.lineTo(centro + mitad + (mitad > 1 ? ensanche : 0), y); }
          pincel.closePath();
        };
        pincel.globalAlpha = 0.45 + 0.3 * latido; pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 3;
        contornoDeLaIsla(7); pincel.stroke();
        pincel.globalAlpha = 1; pincel.fillStyle = '#a88a58';
        contornoDeLaIsla(4); pincel.fill();
        pincel.fillStyle = '#e6d2a0';
        contornoDeLaIsla(0); pincel.fill();
        const enLaArena = (adorno) => {
          const yMundo = bifurcacion.desde + adorno.avance * (bifurcacion.hasta - bifurcacion.desde);
          const { centro, mitad } = islaEn(yMundo);
          return { x: centro + adorno.desvio * mitad, y: deMundoAPantalla(yMundo), mitad };
        };
        for (const piedra of bifurcacion.piedras) {
          const { x, y, mitad } = enLaArena(piedra);
          if (mitad < piedra.radio * 2) continue;
          pincel.fillStyle = '#7d7a73'; pincel.beginPath(); pincel.ellipse(x, y, piedra.radio * 1.3, piedra.radio, 0, 0, Math.PI * 2); pincel.fill();
          pincel.fillStyle = '#a9a59c'; pincel.beginPath(); pincel.arc(x - piedra.radio * 0.35, y - piedra.radio * 0.3, piedra.radio * 0.45, 0, Math.PI * 2); pincel.fill();
        }
        pincel.strokeStyle = '#5c8a3a'; pincel.lineWidth = 2;
        for (const mata of bifurcacion.matas) {
          const { x, y, mitad } = enLaArena(mata);
          if (mitad < 12) continue;
          const vaiven = Math.sin(performance.now() / 500 + mata.avance * 9) * 1.5;
          for (const brizna of [-5, -2, 1, 4]) { pincel.beginPath(); pincel.moveTo(x + brizna, y + 5); pincel.lineTo(x + brizna * 1.6 + vaiven, y - 7); pincel.stroke(); }
        }
        // La punta de río arriba: el agua choca y se abre.
        const puntaX = islaEn(bifurcacion.hasta).centro;
        pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 2;
        for (let onda = 0; onda < 3; onda += 1) {
          const radio = 8 + ((performance.now() / 90 + onda * 6) % 18);
          pincel.globalAlpha = 0.6 * (1 - (radio - 8) / 18);
          pincel.beginPath(); pincel.arc(puntaX, yArriba + 6, radio, Math.PI * 1.1, Math.PI * 1.9); pincel.stroke();
        }
        pincel.globalAlpha = 1;
        const yRotulo = deMundoAPantalla(bifurcacion.desde + LARGO_DE_LA_ISLA * 0.35);
        pincel.textBaseline = 'middle'; pincel.font = '700 16px system-ui';
        for (const lado of ['izquierda', 'derecha']) {
          const yMundo = recorrido + (Y_DEL_SALMON - yRotulo), cauce = cauceEn(yMundo), { centro } = islaEn(yMundo);
          pincel.textAlign = 'center'; pincel.fillStyle = colorDe(lado);
          pincel.fillText(niveles[bifurcacion[lado]].nombre, lado === 'izquierda' ? (cauce.izquierda + centro - ANCHO_DE_LA_ISLA / 2) / 2 : (cauce.derecha + centro + ANCHO_DE_LA_ISLA / 2) / 2, yRotulo, (cauce.derecha - cauce.izquierda) / 2 - ANCHO_DE_LA_ISLA / 2);
        }
      }

      // El oso: la zona del zarpazo (se enciende en el 2, golpea en el 3) y el oso en su orilla.
      if (oso && musica) {
        const zona = zonaDelZarpazo(), y = deMundoAPantalla(oso.y), cauce = cauceEn(oso.y);
        const golpeando = musica.contexto.currentTime < oso.zarpazoHasta;
        pincel.globalAlpha = golpeando ? 0.55 : oso.avisando ? 0.3 + 0.2 * latido : 0.1; pincel.fillStyle = tema.peligro;
        pincel.fillRect(zona.desde, y - LARGO_DEL_ZARPAZO, zona.hasta - zona.desde, LARGO_DEL_ZARPAZO * 2);
        pincel.globalAlpha = 1;
        const orilla = oso.lado === 'izquierda' ? cauce.izquierda - 8 : cauce.derecha + 8, haciaElRio = oso.lado === 'izquierda' ? 1 : -1;
        pincel.fillStyle = '#5b3a24';
        pincel.beginPath(); pincel.arc(orilla - haciaElRio * 10, y, RADIO_DEL_OSO + 6, 0, Math.PI * 2); pincel.fill();   // el lomo, en la orilla
        pincel.fillStyle = '#7a4e30';
        pincel.beginPath(); pincel.arc(orilla + haciaElRio * 8, y, RADIO_DEL_OSO * 0.72, 0, Math.PI * 2); pincel.fill();   // la cabeza
        for (const oreja of [-1, 1]) { pincel.beginPath(); pincel.arc(orilla + haciaElRio * 2, y + oreja * 14, 6, 0, Math.PI * 2); pincel.fill(); }
        pincel.fillStyle = '#1b1b24';
        pincel.beginPath(); pincel.arc(orilla + haciaElRio * 20, y, 3.5, 0, Math.PI * 2); pincel.fill();
        if (golpeando) {
          // La zarpa barre la zona: tres arañazos.
          pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 3; pincel.globalAlpha = 0.85;
          for (const garra of [-12, 0, 12]) { pincel.beginPath(); pincel.moveTo(zona.desde + 6, y + garra - 8); pincel.lineTo(zona.hasta - 6, y + garra + 8); pincel.stroke(); }
          pincel.globalAlpha = 1;
        }
      }

      // Los aros en el agua: pequeños a cada coletazo a tiempo, grandes al caer de una cascada.
      pincel.strokeStyle = '#ffffff';
      for (const aro of salpicaduras) {
        pincel.globalAlpha = aro.vida * (aro.grande ? 0.8 : 0.45); pincel.lineWidth = aro.grande ? 3 : 1.5;
        const radio = (aro.grande ? 14 : 6) + (1 - aro.vida) * (aro.grande ? 60 : 22);
        pincel.beginPath(); pincel.ellipse(aro.x, deMundoAPantalla(aro.y), radio, radio * 0.8, 0, 0, Math.PI * 2); pincel.stroke();
      }
      pincel.globalAlpha = 1;

      // Las burbujas de los coletazos.
      pincel.fillStyle = '#ffffff';
      for (const burbuja of burbujas) {
        pincel.globalAlpha = burbuja.vida * 0.6;
        pincel.beginPath(); pincel.arc(burbuja.x, deMundoAPantalla(burbuja.yMundo), burbuja.radio, 0, Math.PI * 2); pincel.fill();
      }
      pincel.globalAlpha = 1;

      // EL SALMÓN, visto desde arriba: una espina que ondula (más al dar el coletazo), cuerpo que se
      // afila hacia la cola y la aleta al final. En el aire se hace grande (está más cerca de ti).
      const enElAire = salto && musica ? Math.sin(acotar((musica.contexto.currentTime - salto.desde) / SEGUNDOS_DE_SALTO, 0, 1) * Math.PI) : 0;
      const escala = 1 + 0.45 * enElAire;
      const amplitud = 3 + 9 * salmon.coletazo + Math.min(4, Math.max(0, salmon.nado) / 80);
      // El banco y los que se van, debajo del salmón.
      for (const pez of banco) dibujarPez(pincel, { x: pez.x, y: deMundoAPantalla(pez.y), fase: pez.fase, amplitud: amplitud * 0.8, escala: 0.72, cuerpo: '#c9705f', vientre: '#f2b39f' });
      for (const pez of huidos) { pincel.globalAlpha = pez.vida; dibujarPez(pincel, { x: pez.x, y: deMundoAPantalla(pez.y), fase: pez.vida * 20, amplitud: 6, escala: 0.72, cuerpo: pez.comido ? tema.peligro : '#c9705f', vientre: '#f2b39f' }); pincel.globalAlpha = 1; }
      if (enElAire > 0) { pincel.globalAlpha = 0.25; pincel.fillStyle = '#000000'; pincel.beginPath(); pincel.ellipse(salmon.x + 10, Y_DEL_SALMON + 14, 10, 24, 0, 0, Math.PI * 2); pincel.fill(); pincel.globalAlpha = 1; }
      // EL PULSO EN EL SALMÓN: un aro que se cierra sobre él y lo toca justo en el pulso (dorado en el 1).
      // Es donde se mira jugando; las marcas de abajo quedaban fuera de la vista.
      if (musica && musica.sonando && estaPartida.fase === 'jugando' && !salto) {
        const { tiempo, fase } = musica.pulso({ oido: true });
        const cerrandose = 1 - fase;   // de 1 (recién pasado el pulso) a 0 (el pulso siguiente)
        const radioDelAro = 20 + 46 * cerrandose;
        const esElUno = (tiempo + 1) % 4 === 0;   // el aro que se está cerrando llega al pulso SIGUIENTE
        pincel.strokeStyle = esElUno ? tema.moneda : '#ffffff'; pincel.lineWidth = esElUno ? 3 : 2;
        pincel.globalAlpha = 0.15 + 0.5 * (1 - cerrandose);
        pincel.beginPath(); pincel.arc(salmon.x, Y_DEL_SALMON, radioDelAro, 0, Math.PI * 2); pincel.stroke();
        pincel.globalAlpha = 1;
      }
      const largo = dibujarPez(pincel, { x: salmon.x, y: Y_DEL_SALMON, fase: salmon.fase, amplitud, escala, deriva: salmon.vx * 0.02 });

      // La viñeta: arriba y abajo el río se oscurece (de dónde viene y adónde va), pintada con dos degradados guardados.
      if (!vinetaDeArriba) {
        vinetaDeArriba = pincel.createLinearGradient(0, ARRIBA, 0, ARRIBA + 110);
        vinetaDeArriba.addColorStop(0, 'rgba(0,0,0,0.45)'); vinetaDeArriba.addColorStop(1, 'rgba(0,0,0,0)');
        vinetaDeAbajo = pincel.createLinearGradient(0, ALTO - 120, 0, ALTO);
        vinetaDeAbajo.addColorStop(0, 'rgba(0,0,0,0)'); vinetaDeAbajo.addColorStop(1, 'rgba(0,0,0,0.45)');
      }
      pincel.fillStyle = vinetaDeArriba; pincel.fillRect(0, ARRIBA, ANCHO, 110);
      pincel.fillStyle = vinetaDeAbajo; pincel.fillRect(0, ALTO - 120, ANCHO, 120);

      // EL PULSO, abajo: cuatro marcas por compás, la del 1 más grande y dorada. Es lo que hay que mirar.
      if (musica && musica.sonando) {
        const { tiempo, fase } = musica.pulso({ oido: true });
        const yDelPulso = ALTO - 30;
        for (let marca = 0; marca < 4; marca += 1) {
          const esAhora = marca === tiempo, esElUno = marca === 0;
          const radio = (esElUno ? 9 : 6) + (esAhora ? 6 * (1 - fase) : 0);
          pincel.globalAlpha = esAhora ? 1 : 0.4; pincel.fillStyle = esElUno ? tema.moneda : tema.jugador;
          pincel.beginPath(); pincel.arc(ANCHO / 2 + (marca - 1.5) * 34, yDelPulso, radio, 0, Math.PI * 2); pincel.fill();
        }
        pincel.globalAlpha = 1;
        const cascada = siguienteCascada();
        if (!salto && cascada.y - recorrido < ALCANCE_DEL_SALTO) {
          pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = '700 18px system-ui'; pincel.fillStyle = tema.moneda; pincel.globalAlpha = 0.6 + 0.4 * latido;
          pincel.fillText(JuegosRavero.esTactil() ? '¡SACUDE EN EL 1!' : '¡ESPACIO EN EL 1!', ANCHO / 2, yDelPulso - 30);
          pincel.globalAlpha = 1;
        }
        if (racha >= 4) {
          pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = '700 15px system-ui'; pincel.fillStyle = tema.moneda;
          pincel.fillText(`×${racha}`, salmon.x, Y_DEL_SALMON - largo / 2 - 16);
        }
        if (estaPartida.fase === 'jugando' && JuegosRavero.esTactil() && !inclinacion.viva && MovilRavero.porQueNoHayMovimiento()) {
          pincel.textAlign = 'center'; pincel.font = '600 13px system-ui'; pincel.fillStyle = tema.jugador; pincel.globalAlpha = 0.8;
          pincel.fillText(MovilRavero.porQueNoHayMovimiento(), ANCHO / 2, ARRIBA + 22, ANCHO - 20);
          pincel.fillText('mientras tanto, el salmón va hacia donde tocas', ANCHO / 2, ARRIBA + 40, ANCHO - 20);
          pincel.globalAlpha = 1;
        }
      }
    },
  });

  // Un toque en cualquier sitio (menos en los botones) es un coletazo, y dice hacia dónde si no hay sensor.
  const xDelDedo = (evento) => { const caja = lienzo.getBoundingClientRect(); return acotar((evento.clientX - caja.left) * (ANCHO / caja.width), 0, ANCHO); };
  document.addEventListener('pointerdown', (evento) => {
    if (partida.fase !== 'jugando' || evento.target.closest('button, a')) return;
    // Con el dedo, tocar también dirige; con el ratón, solo es un coletazo (se dirige con las flechas).
    if (evento.pointerType !== 'mouse') { dedoX = xDelDedo(evento); dedoApretado = true; }
    coletazo(partida);
  });
  document.addEventListener('pointermove', (evento) => { if (dedoApretado) dedoX = xDelDedo(evento); });
  for (const suelta of ['pointerup', 'pointercancel']) document.addEventListener(suelta, () => { dedoApretado = false; });
  addEventListener('keydown', (evento) => {
    const tecla = evento.key.length === 1 ? evento.key.toLowerCase() : evento.key;
    teclas.add(tecla);
    if (evento.key.startsWith('Arrow')) evento.preventDefault();
    if (partida.fase !== 'jugando' || evento.repeat) return;
    if (tecla === 'ArrowUp' || tecla === 'w') coletazo(partida);
    if (tecla === ' ') { evento.preventDefault(); saltar(partida); }
  });
  addEventListener('keyup', (evento) => teclas.delete(evento.key.length === 1 ? evento.key.toLowerCase() : evento.key));
  MovilRavero.alSacudir(() => saltar(partida));

  window.RaveroSalmon = Object.freeze({
    // Para las pruebas.
    coletazo() { coletazo(partida); },
    // Un coletazo justo en el pulso siguiente, con el reloj de la música (para probar el nado a tiempo).
    coletazoEnElPulso(desfaseEnPulsos = 0) {
      const { fase } = partida.musica.pulso({ oido: true });
      setTimeout(() => coletazo(partida), (((1 - fase + desfaseEnPulsos) % 1)) * segundosDePulso(partida.musica) * 1000);
    },
    // Salto justo en el 1 siguiente.
    saltarEnElUno() {
      const { tiempo, fase } = partida.musica.pulso({ oido: true });
      setTimeout(() => saltar(partida), ((4 - tiempo) - fase) * segundosDePulso(partida.musica) * 1000 + 5);
    },
    saltar() { saltar(partida); },
    ponerSuelto() { const compas = compasDe(recorrido) + 1; const tramo = tramoDelCompas(compas); tramo.suelto = { x: salmon.x, y: recorrido + 90, compas }; },
    llamarOso() { if (!oso) llamarOso(partida); },
    colocar(x, enElRio) { salmon.x = x; recorrido = enElRio; salmon.nado = 0; salmon.vx = 0; },
    oso: () => oso && { lado: oso.lado, y: Math.round(oso.y), zona: zonaDelZarpazo() },
    isla: (enElRio) => bifurcacion && islaEn(enElRio),
    bifurcarYa() { bifurcarElRio(partida, recorrido + 200); },
    inclinar(valor) { pilotoDeInclinacion = valor === null || valor === undefined ? null : Number(valor) || 0; },
    alPieDeLaCascada() { const cascada = siguienteCascada(); recorrido = cascada.y - 60; salmon.nado = 0; },
    rocasCerca: () => [compasDe(recorrido), compasDe(recorrido) + 1].flatMap((compas) => tramoDelCompas(compas).rocas.map((roca) => ({ x: Math.round(roca.x), y: Math.round(roca.y) }))),
    estado: () => ({
      fase: partida.fase, recorrido: Math.round(recorrido), metros: Math.floor(recorrido / 40), nado: Math.round(salmon.nado), x: Math.round(salmon.x), racha, ritmo: Math.round(ritmo * 100) / 100,
      cascadas: cascadasSaltadas, enElAire: Boolean(salto), cancion: partida.niveles && partida.niveles.indice + 1, estadoMusical: partida.musica && partida.musica.estadoActual,
      repitiendo: Boolean(partida.musica && partida.musica.repitiendo), siguienteCascada: siguienteCascada().y,
      banco: banco.length, capas: partida.musica ? capasQueSuenan(partida.musica) : [], hayOso: Boolean(oso), osoAlcanzo: Boolean(oso && oso.alcanzo),
      bifurcacion: bifurcacion && { desde: Math.round(bifurcacion.desde), hasta: Math.round(bifurcacion.hasta), izquierda: bifurcacion.izquierda + 1, derecha: bifurcacion.derecha + 1, lado: bifurcacion.lado, elegida: bifurcacion.elegida }, puntos: puntos + Math.floor(recorridoMaximo / 40), alto: ALTO,
    }),
  });
})();
