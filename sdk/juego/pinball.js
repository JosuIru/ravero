/**
 * EL PINBALL DE LA TORRE (2026-11-10, a petición: «un pinball multipantallas, que puedas ir de pantalla
 * a pantalla a través de agujeros y rampas, y que genere música con los distintos elementos»).
 *
 * LA TORRE: cuatro mesas, una encima de otra, y cada una ES una capa de la canción:
 *   planta 0 🥁 batería · planta 1 🎸 bajo · planta 2 🎹 armonía · planta 3 🎺 melodía.
 * La canción empieza desnuda: solo suena (a medias) la capa de la mesa en la que está la bola. Encender
 * las dianas de una mesa deja SU capa sonando entera para el resto de la canción, estés donde estés:
 * subir la torre es montar la canción instrumento a instrumento.
 *
 * DE MESA A MESA:
 *   · RAMPA — el embudo del techo, siempre abierto: un tiro fuerte por él sube a la mesa de arriba
 *     (la bola entra desde abajo, entre las palas). Por la torre se viaja libre; lo que se gana
 *     encendiendo mesas es la música y la azotea.
 *   · DESAGÜE — entre las palas se cae a la mesa de abajo (la bola entra por el techo). En la planta
 *     baja no hay abajo: la bola se pierde y con ella la capa de la mesa más alta encendida. No hay
 *     vidas: fallar cuesta música, no la partida. Al llegar a una mesa desde arriba (y tras el
 *     saque) un SALVABOLAS cierra el desagüe unos segundos: un mal rebote no baja la torre entera.
 *   · AGUJERO — un atajo que salta dos plantas (0↔2, 1↔3) y escupe la bola por el agujero de la otra.
 *   · AZOTEA — con las cuatro mesas encendidas se abre la rampa de la melodía: subir por ella es la
 *     canción siguiente (partida.avanzar: con su remate).
 *
 * QUÉ SUENA: cada elemento toca el instrumento de su mesa, cuantizado a la semicorchea y con las
 * notas del acorde que suena AHORA (se construye sobre la nota del bajo con la escala de la canción),
 * así que ningún rebote desafina ni cae fuera de sitio:
 *   · batería: los tres parachoques son bombo, caja y charles; las hondas, charles;
 *   · bajo: fundamental, quinta y octava con el bajo pulsado;
 *   · armonía: las notas del acorde en marimba, el molinete lo arpegia y las dianas lo sostienen;
 *   · melodía: cada golpe toca LA NOTA SIGUIENTE de la melodía de la canción (el ritmo lo pone la
 *     bola, las notas la canción) con la voz del jugador, que vuelve en los compases siguientes.
 *
 * CADA MESA SE JUEGA DISTINTO (2026-11-10, 2.ª pasada: «las cuatro mesas eran la misma»). Además de
 * sus tres dianas, cada mesa tiene una jugada propia que enciende una diana:
 *   · batería — AL PULSO: un parachoques golpeado en el pulso vale doble; tres seguidos, una diana;
 *   · bajo — EL CARRIL de la derecha: sus cuatro luces tocan la línea de bajo de la canción, nota a
 *     nota; recorrerlo entero de una pasada, una diana;
 *   · armonía — LAS TECLAS: las dianas son tres teclas que caen, cada una una nota del acorde que se
 *     queda sonando; con las tres abajo suena el acorde entero;
 *   · melodía — LA FRASE: los tres pasillos van numerados; cruzados en su orden tocan las tres notas
 *     siguientes de la melodía y, completa, la frase vuelve entera y enciende una diana.
 * Y para que un parachoques no sea una ametralladora, en cada semicorchea suenan como mucho dos golpes.
 *
 * EL PALAZO AL PULSO (3.ª pasada): lo único que el jugador decide del todo es CUÁNDO da el palazo.
 * Dado en el pulso, la mesa pone un acento con su instrumento y la bola sale encendida: lo que toque
 * en los dos segundos siguientes vale doble. Vale en las cuatro mesas.
 * LA MULTIBOLA: al encender la segunda mesa (y cada mesa siguiente, si solo queda una bola) sale otra
 * bola. La que sale de la mesa por donde sea se va sin más: no cuesta nada, y la mesa solo cambia
 * con la última.
 *
 * LAS VÍAS ELEVADAS (4.ª pasada, a petición: «pantallas más completas, rampas más espectaculares, palas
 * arriba para subir por ciertas rampas, laberintos de rampas»). Una vía es un raíl que pasa POR ENCIMA
 * de la mesa: se entra con fuerza por su arco y la bola lo recorre sola, tocando una escalera de notas
 * del acorde a semicorcheas (en la batería, un redoble). Hay vías con lazo, vías que acaban en la boca
 * de la rampa (suben de mesa), en el agujero o sobre una PALA ALTA: una tercera pala en la pared, que
 * se mueve con la de su lado y es la única que alcanza ciertas vías. EL CRUCE: donde una vía se
 * parte en dos, la pala que se tenga pulsada elige el ramal (sin pulsar, alterna): ese es el laberinto.
 *
 * LAS CARAS DE CADA MESA (5.ª pasada, a petición: «que al activar ciertas cosas, dar a ciertas dianas o
 * hacer ciertos recorridos cambie la pantalla al completo, cambien los obstáculos, emerja un decorado»).
 * Cada mesa tiene tres caras, con los parachoques y postes en otro sitio y otro decorado de fondo:
 *   · la de salida;
 *   · la que DESPIERTA al acabar un recorrido (cualquier vía) o al lograr la jugada propia de la mesa;
 *   · la ENCENDIDA, al completar sus dianas. Si la mesa se apaga (bola perdida), vuelve a la de salida.
 * El cambio no es un corte: la cara nueva emerge en un círculo que crece desde la bola.
 * PANTALLA COMPLETA EN VERTICAL (`orientacion: 'vertical'`): es un pinball, se juega con el móvil de pie.
 *
 * LOS TRUCOS (6.ª pasada):
 *   · BOLA PRESA — el agujero de una mesa, la primera vez, se queda la bola y sale otra. Con dos presas
 *     (en mesas distintas) quedan libres: tres bolas a la vez. Un agujero con su bola dentro vuelve a
 *     ser el atajo de dos plantas.
 *   · DROP — cruzar el rótulo DROP de la mesa calla toda la música hasta el final del compás siguiente;
 *     en el silencio solo suena lo que toca la bola y todo vale triple. Vuelve con subidón. Se recarga.
 *   · IMÁN — las dos palas a la vez: el parachoques más grande de la mesa atrae las bolas un momento.
 *     Sirve para apuntar, para sacar un golpe seguro y para salvar una bola que se va. Se recarga.
 *   · ASCENSOR — en la batería, el rincón de la pared izquierda sube sin parar hasta la melodía, con
 *     las mesas de en medio pasando por delante.
 *
 * 7.ª pasada (2026-11-12, «va bastante bien, continúa»):
 *   · SOLO DE BATERÍA — encender la mesa de la batería (una vez por canción) lleva a los tambores ocho
 *     compases (tambores.js, como en los demás juegos) y se vuelve con la bola donde estaba.
 *   · LLUVIA DE LA TORRE — al encender la cuarta mesa caen bolas hasta ser cuatro: ocho compases con el
 *     desagüe cerrado y todo a doble. Luego, a la azotea.
 *   · SACUDIR EL MÓVIL es el empujón; la bola perdida y la mesa encendida vibran.
 *
 * TRES ARCHIVOS (2026-11-10): pinball-mesas.js (medidas, mesas, caras y geometría), pinball-dibujo.js (todo lo
 * que se pinta) y este, que lleva el juego: estado, sonido, física, reglas, mando y ganchos de prueba.
 *
 * La física va en subpasos (8 por fotograma) para que la bola no atraviese las palas; todo en píxeles
 * y segundos. Ganchos de prueba en window.RaveroPinball.
 */
(function () {
  'use strict';
  const { notaDeMelodia, bajoQueSuena } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const {
    ANCHO, ALTO, IZQUIERDA, DERECHA, TECHO, CHAFLAN, MEDIA_BOCA, FONDO_DE_BOCA, RADIO_DE_BOLA, RADIO_DE_HOYO, RADIO_DE_DIANA, GRAVEDAD,
    VELOCIDAD_MAXIMA, SUBPASOS, REBOTE_DE_PARED, REBOTE_DE_PALA, REBOTE_DE_POSTE, EMPUJE_DE_PARACHOQUES, EMPUJE_DE_HONDA, GOLPE_MINIMO_PARA_SONAR,
    VELOCIDAD_DE_LLEGADA_POR_ABAJO, LARGO_DE_PALA, GROSOR_DE_PALA, ANGULO_DE_REPOSO, ANGULO_ARRIBA, GIRO_AL_SUBIR, GIRO_AL_BAJAR, EJES_DE_PALA,
    MS_DE_SAQUE, MS_DE_HOYO, MS_DE_DESLIZAMIENTO, MS_DE_HOYO_DORMIDO, MS_ENTRE_GOLPES_DEL_MISMO_ELEMENTO, MS_ENTRE_EMPUJONES,
    SEGUNDOS_QUIETA_ANTES_DE_SOLTARLA, PUNTOS, FRACCION_DE_PULSO_A_TIEMPO_BASE, GOLPES_AL_PULSO_PARA_UNA_DIANA, MS_PARA_RECORRER_EL_CARRIL,
    NOTAS_DE_LA_FRASE, SONIDOS_POR_SEMICORCHEA, VELOCIDAD_PARA_ENTRAR_EN_LA_VIA, RADIO_DE_ENTRADA_A_LA_VIA, VELOCIDAD_MINIMA_EN_LA_VIA,
    VELOCIDAD_MAXIMA_EN_LA_VIA, MS_SIN_VIA_TRAS_SALIR, GIRO_DE_PALAZO, MS_ENTRE_PALAZOS, MS_DE_BOLA_ENCENDIDA, MS_DE_SALVABOLAS, EMPUJE_DEL_SALVABOLAS,
    Y_DEL_SALVABOLAS, MEDIO_ANCHO_DEL_SALVABOLAS, DIANAS_POR_MESA, BOLAS_PERDIDAS_PARA_BAJAR_DE_CANCION, DESTINO_DEL_HOYO, MESAS, ULTIMA_MESA,
    
  } = PinballMesas;
  // Dependen de la dificultad de la partida. En fácil bastan dos dianas para encender la mesa.
  const FRACCION_DE_PULSO_A_TIEMPO = () => FRACCION_DE_PULSO_A_TIEMPO_BASE * partida.dificultad.ventana;
  const DIANAS_PARA_ENCENDER = () => Math.max(2, Math.min(DIANAS_POR_MESA, Math.round(DIANAS_POR_MESA * partida.dificultad.exigencia)));

  // LOS TRUCOS: imán, drop, bolas presas y ascensor (ver la cabecera).
  const MS_DE_IMAN = 600, MS_DE_RECARGA_DEL_IMAN = 5000, FUERZA_DEL_IMAN = 2800;
  const MS_DE_RECARGA_DEL_DROP = 20000, VECES_QUE_VALE_EN_EL_DROP = 3;
  const PRESAS_PARA_SOLTARLAS = 2, PUNTOS_DEL_ASCENSOR = 300;
  const PREMIO_DEL_SOLO = 600, COMPASES_DE_LLUVIA = 8, BOLAS_DE_LA_LLUVIA = 4;

  // EL ESTADO DE LA PARTIDA
  // Las bolas en juego: casi siempre una; dos en la multibola. `bola` es la que se está moviendo.
  const nuevaBola = () => ({ x: 240, y: 120, vx: 0, vy: 0, estela: [], quietaDesdeMs: 0, encendidaHastaMs: 0, via: null, recorrido: 0, tramoEnVia: 0, velocidadEnVia: 0, pasoEnVia: -1, notaEnVia: 0, sinViaHastaMs: 0 });
  const bolas = [nuevaBola()];
  let bola = bolas[0];
  // Las dos palas de abajo son de todas las mesas; las altas, de la suya, y se mueven con la de su lado.
  const palas = EJES_DE_PALA.map((eje, lado) => ({ ...eje, lado, largo: LARGO_DE_PALA, angulo: ANGULO_DE_REPOSO, giro: 0, pulsada: false, brillo: 0, ultimoPalazoMs: -1e9 }));
  for (const mesa of MESAS) mesa.todasLasPalas = palas.concat(mesa.palasAltas);
  const estaPulsada = (pala) => palas[pala.lado].pulsada;
  let planta = 0;
  let modo = 'saque';                 // saque | jugando | deslizando | en-hoyo | azotea
  let modoHastaMs = 0;
  let transformacion = null;          // { desde, inicioMs, x, y }: la cara nueva emerge desde ese punto
  let deslizamiento = null;           // { desde, direccion, inicioMs }: la mesa vieja se va y entra la nueva
  let hoyoDormidoHastaMs = 0, ultimoEmpujonMs = -1e9, multibolas = 0, palazosAlPulso = 0;
  let puntos = 0, bolasPerdidas = 0, perdidasSinNadaEncendido = 0, mesasEncendidasEnLaPartida = 0, azoteas = 0;
  let indiceDeMelodia = 0, indiceDeBajo = 0;
  let salvabolasHastaMs = 0, golpesAlPulso = 0;
  let frase = null;                   // la frase de los pasillos: { orden, notas, hechas }
  let pasoContado = -1, sonidosEnElPaso = 0;
  let dropHastaAudio = 0, dropListoMs = 0, drops = 0;      // el drop acaba en un instante del reloj de audio (0: no hay)
  let imanHastaMs = 0, imanListoMs = 0, lasDosPalasPulsadas = false;
  let ascensorPendiente = 0, ascensores = 0;
  let soloDado = false, lluviaHastaMs = 0, lluvias = 0;   // el solo: uno por canción                // plantas que le quedan por subir al ascensor
  const enDrop = () => dropHastaAudio > 0;
  // El imán es el parachoques más grande de la cara que tenga la mesa.
  const elIman = () => MESAS[planta].parachoques.reduce((mayor, parachoques) => (parachoques.radio > mayor.radio ? parachoques : mayor));
  const contacto = { nx: 0, ny: 0, fuerza: 0 };   // el último choque (sin crear objetos en cada subpaso)

  const mesasCompletas = () => MESAS.filter((mesa) => mesa.completa).length;
  const torreCompleta = () => mesasCompletas() === MESAS.length;
  // Por la torre se viaja libre: las rampas están siempre abiertas. Solo la de la melodía (la azotea) pide toda la torre.
  const rampaAbierta = (indice) => indice !== ULTIMA_MESA || torreCompleta();

  // ── LO QUE SUENA ────────────────────────────────────────────────────────────────────────────────
  let instrumento = null;
  const instrumentoDe = (musica) => {
    if (!instrumento) instrumento = InstrumentoRavero.crear(musica.contexto, { tempo: musica.manifiesto.tempo });
    return instrumento;
  };
  const segundosPorPasoDe = (musica) => 15 / musica.manifiesto.tempo;
  // La semicorchea que viene: todo lo que toca la bola cae en la rejilla de la canción.
  function siguienteSemicorchea(musica) {
    const segundosPorPaso = segundosPorPasoDe(musica), ahora = musica.contexto.currentTime;
    const pasos = Math.ceil((ahora + 0.012 - musica.inicio) / segundosPorPaso);
    return Math.max(ahora + 0.005, musica.inicio + pasos * segundosPorPaso);
  }
  // El acorde que suena, apilando terceras de la escala sobre la nota del bajo: [fundamental, tercera,
  // quinta, octava] con la fundamental en la octava pedida. Si el bajo no está en la escala (o no hay
  // partitura), fundamental, quinta y octava: encaja con cualquier acorde.
  function acordeQueSuena(musica, octava) {
    const partitura = musica.partitura || {};
    const intervalos = (window.JugadoresRavero && JugadoresRavero.escalaDe(partitura.escala)) || null;
    const tonica = ((Number(partitura.raiz) || 0) % 12 + 12) % 12;
    const notaDelBajo = bajoQueSuena(musica);
    const claseDelBajo = notaDelBajo === null ? tonica : ((notaDelBajo % 12) + 12) % 12;
    const fundamental = octava + claseDelBajo;
    const grado = intervalos ? intervalos.indexOf(((claseDelBajo - tonica) % 12 + 12) % 12) : -1;
    if (grado < 0) return [fundamental, fundamental + 7, fundamental + 7, fundamental + 12];
    const sobreElGrado = (salto) => {
      const puesto = grado + salto;
      return fundamental + intervalos[puesto % intervalos.length] + 12 * Math.floor(puesto / intervalos.length) - intervalos[grado];
    };
    return [fundamental, sobreElGrado(2), sobreElGrado(4), fundamental + 12];
  }

  // La línea de bajo de la canción, nota a nota (da vueltas), traída al registro del bajo pulsado.
  const PISTAS_DE_BAJO = ['bass', 'bass_synth', 'bass_mid', 'reese', 'sub'];
  function notaDeLaLineaDeBajo(musica) {
    const pistas = (musica.partitura && musica.partitura.pistas) || {};
    const linea = PISTAS_DE_BAJO.map((pista) => pistas[pista]).find((notas) => notas && notas.length);
    if (!linea) return acordeQueSuena(musica, 36)[indiceDeBajo++ % 4];
    let midi = linea[indiceDeBajo++ % linea.length].midi;
    while (midi < 31) midi += 12;
    while (midi > 55) midi -= 12;
    return midi;
  }
  // La frase de los pasillos: las tres notas siguientes de la melodía, en un orden sorteado.
  function nuevaFrase(musica) {
    const orden = [0, 1, 2].sort(() => Math.random() - 0.5);
    frase = { orden, hechas: 0, notas: Array.from({ length: NOTAS_DE_LA_FRASE }, (_vacio, puesto) => notaDeMelodia(musica, indiceDeMelodia + puesto).midi) };
    indiceDeMelodia += NOTAS_DE_LA_FRASE;
  }

  // Un elemento de la mesa suena con el instrumento de SU mesa. `tipo`: parachoques | honda | diana | pasillo | molinete | carril.
  function sonar(tipo, elemento, fuerza) {
    const musica = partida.musica;
    if (!musica || !musica.sonando) return;
    const mesa = MESAS[planta], en = siguienteSemicorchea(musica);
    // Como mucho dos golpes de parachoques y hondas por semicorchea: rebotando entre dos no hacen ametralladora.
    const pasoDeLaNota = Math.round((en - musica.inicio) / segundosPorPasoDe(musica));
    if (pasoDeLaNota !== pasoContado) { pasoContado = pasoDeLaNota; sonidosEnElPaso = 0; }
    if (tipo === 'parachoques' || tipo === 'honda') { if (sonidosEnElPaso >= SONIDOS_POR_SEMICORCHEA) return; sonidosEnElPaso += 1; }
    const velocidad = Math.max(0.45, Math.min(1, 0.45 + fuerza / 1400));
    const segundosPorCompas = 240 / musica.manifiesto.tempo;
    if (mesa.capa === 'bateria') {
      if (tipo === 'palazo') { musica.tocarGolpe('bombo', { en, velocidad: 1 }); return; }
      if (tipo === 'diana') { musica.tocarGolpe('caja', { en, velocidad: 1 }); musica.tocarGolpe('bombo', { en, velocidad: 0.9 }); return; }
      musica.tocarGolpe(tipo === 'parachoques' ? elemento.voz : 'charles', { en, velocidad });
      return;
    }
    if (mesa.capa === 'bajo') {
      const acorde = acordeQueSuena(musica, 36);
      const nota = tipo === 'carril' ? notaDeLaLineaDeBajo(musica) : tipo === 'parachoques' ? acorde[elemento.voz] : acorde[0];
      instrumentoDe(musica).tocar('bajo', nota, { en, velocidad, duracion: tipo === 'diana' ? segundosPorCompas / 2 : 0.35 });
      return;
    }
    if (mesa.capa === 'armonia') {
      const acorde = acordeQueSuena(musica, 60);
      if (tipo === 'palazo') { instrumentoDe(musica).acorde('madera', acorde.slice(0, 3), { en, velocidad: 0.9, duracion: 0.5 }); return; }
      // Cada tecla, su nota del acorde, sostenida: las tres juntas son el acorde.
      if (tipo === 'diana') { instrumentoDe(musica).tocar('colchon', acorde[elemento.voz], { en, duracion: segundosPorCompas, velocidad: 0.75 }); return; }
      if (tipo === 'molinete') { instrumentoDe(musica).arpegio('pulso', acorde, { en, paso: segundosPorPasoDe(musica), velocidad: 0.6, duracion: 0.25 }); return; }
      instrumentoDe(musica).tocar('madera', tipo === 'parachoques' ? acorde[elemento.voz] : acorde[2], { en, velocidad, duracion: 0.5 });
      return;
    }
    // La melodía: el pasillo que toca en la frase da su nota; fuera de orden, una del acorde, bajito.
    // Todo lo demás, la nota siguiente de la canción.
    if (tipo === 'pasillo') {
      if (!frase) nuevaFrase(musica);
      const indiceDePasillo = mesa.pasillos.indexOf(elemento);
      if (frase.orden[frase.hechas] !== indiceDePasillo) { instrumentoDe(musica).tocar('campana', acordeQueSuena(musica, 72)[elemento.voz], { en, velocidad: 0.3, duracion: 0.3 }); return; }
      partida.voz.nota(frase.notas[frase.hechas], { duracion: 0.45, velocidad: 0.9 }); partida.voz.acierto();
      frase.hechas += 1;
      if (frase.hechas < NOTAS_DE_LA_FRASE) return;
      // La frase entera vuelve, una octava arriba, y enciende una diana.
      instrumentoDe(musica).arpegio('campana', frase.notas.map((midi) => midi + 12), { en: en + segundosPorPasoDe(musica) * 2, paso: segundosPorPasoDe(musica) * 2, velocidad: 0.6, duracion: 0.5 });
      nuevaFrase(musica);
      jugadaHecha('¡Frase!');
      return;
    }
    if (tipo === 'diana') { instrumentoDe(musica).arpegio('campana', acordeQueSuena(musica, 72), { en, paso: segundosPorPasoDe(musica), velocidad: 0.6, duracion: 0.6 }); return; }
    const nota = notaDeMelodia(musica, indiceDeMelodia);
    indiceDeMelodia += 1;
    partida.voz.nota(nota.midi, { duracion: 0.4, velocidad });
  }

  // LAS CAPAS: la mesa encendida suena entera; la mesa en la que está la bola, a medias (más con cada
  // diana); las demás, lo que lleven encendido. Solo se manda lo que cambia.
  let nivelEnviado = {}, musicaDeLosNiveles = null;
  function nivelDeCapaDe(indice) {
    const mesa = MESAS[indice];
    if (enDrop()) return 0;          // el drop: todo calla
    if (mesa.completa) return 1;
    const fraccion = mesa.encendidas.size / DIANAS_PARA_ENCENDER();
    return indice === planta ? 0.72 + 0.2 * fraccion : 0.3 * fraccion;
  }
  function ajustarCapas(musica) {
    if (musica !== musicaDeLosNiveles) { musicaDeLosNiveles = musica; nivelEnviado = {}; }
    MESAS.forEach((mesa, indice) => {
      if (!(mesa.capa in (musica.manifiesto.capas || {}))) return;
      const nivel = nivelDeCapaDe(indice);
      if (nivelEnviado[mesa.capa] !== undefined && Math.abs(nivelEnviado[mesa.capa] - nivel) < 0.04) return;
      musica.fijarCapa(mesa.capa, nivel);
      nivelEnviado[mesa.capa] = nivel;
    });
  }

  // ── LA FÍSICA ───────────────────────────────────────────────────────────────────────────────────
  // Saca la bola de un segmento y la hace rebotar. Deja el choque en `contacto` y dice si lo hubo.
  function chocarConSegmento(pared, rebote, radio = RADIO_DE_BOLA) {
    const dx = pared.bx - pared.ax, dy = pared.by - pared.ay;
    const fraccion = Math.max(0, Math.min(1, ((bola.x - pared.ax) * dx + (bola.y - pared.ay) * dy) / (dx * dx + dy * dy)));
    const cercanoX = pared.ax + fraccion * dx, cercanoY = pared.ay + fraccion * dy;
    let normalX = bola.x - cercanoX, normalY = bola.y - cercanoY;
    const distancia = Math.hypot(normalX, normalY);
    if (distancia >= radio || distancia === 0) return false;
    normalX /= distancia; normalY /= distancia;
    bola.x = cercanoX + normalX * radio; bola.y = cercanoY + normalY * radio;
    const haciaLaPared = bola.vx * normalX + bola.vy * normalY;
    contacto.nx = normalX; contacto.ny = normalY; contacto.fuerza = Math.max(0, -haciaLaPared);
    if (haciaLaPared >= 0) return true;
    bola.vx -= (1 + rebote) * haciaLaPared * normalX; bola.vy -= (1 + rebote) * haciaLaPared * normalY;
    return true;
  }
  function chocarConCirculo(circulo, radioDelCirculo, rebote) {
    let normalX = bola.x - circulo.x, normalY = bola.y - circulo.y;
    const distancia = Math.hypot(normalX, normalY), separacion = radioDelCirculo + RADIO_DE_BOLA;
    if (distancia >= separacion || distancia === 0) return false;
    normalX /= distancia; normalY /= distancia;
    bola.x = circulo.x + normalX * separacion; bola.y = circulo.y + normalY * separacion;
    const haciaElCirculo = bola.vx * normalX + bola.vy * normalY;
    contacto.nx = normalX; contacto.ny = normalY; contacto.fuerza = Math.max(0, -haciaElCirculo);
    if (haciaElCirculo < 0) { bola.vx -= (1 + rebote) * haciaElCirculo * normalX; bola.vy -= (1 + rebote) * haciaElCirculo * normalY; }
    return true;
  }
  // Que la bola salga del elemento al menos a esta velocidad (el parachoques y la honda patean).
  function patear(velocidadMinima) {
    const saliendo = bola.vx * contacto.nx + bola.vy * contacto.ny;
    if (saliendo < velocidadMinima) { bola.vx += (velocidadMinima - saliendo) * contacto.nx; bola.vy += (velocidadMinima - saliendo) * contacto.ny; }
  }
  const puntaDe = (pala) => ({ x: pala.x + pala.signo * Math.cos(pala.angulo) * pala.largo, y: pala.y + Math.sin(pala.angulo) * pala.largo });
  function moverPalas(dt) {
    for (const pala of MESAS[planta].todasLasPalas) {
      const destino = estaPulsada(pala) ? ANGULO_ARRIBA : ANGULO_DE_REPOSO;
      const paso = (estaPulsada(pala) ? GIRO_AL_SUBIR : GIRO_AL_BAJAR) * dt;
      const anterior = pala.angulo;
      pala.angulo = destino < pala.angulo ? Math.max(destino, pala.angulo - paso) : Math.min(destino, pala.angulo + paso);
      pala.giro = (pala.angulo - anterior) / dt;   // 0 cuando ya está en su tope: una pala quieta no empuja
    }
  }
  function chocarConPala(pala) {
    const punta = puntaDe(pala);
    const dx = punta.x - pala.x, dy = punta.y - pala.y;
    const fraccion = Math.max(0, Math.min(1, ((bola.x - pala.x) * dx + (bola.y - pala.y) * dy) / (dx * dx + dy * dy)));
    const cercanoX = pala.x + fraccion * dx, cercanoY = pala.y + fraccion * dy;
    let normalX = bola.x - cercanoX, normalY = bola.y - cercanoY;
    const distancia = Math.hypot(normalX, normalY), separacion = RADIO_DE_BOLA + GROSOR_DE_PALA;
    if (distancia >= separacion || distancia === 0) return;
    normalX /= distancia; normalY /= distancia;
    bola.x = cercanoX + normalX * separacion; bola.y = cercanoY + normalY * separacion;
    // La velocidad del punto de la pala que toca la bola: es lo que hace el palazo.
    const brazoX = cercanoX - pala.x, brazoY = cercanoY - pala.y;
    const superficieX = pala.giro * pala.signo * -brazoY, superficieY = pala.giro * pala.signo * brazoX;
    const relativa = (bola.vx - superficieX) * normalX + (bola.vy - superficieY) * normalY;
    if (relativa < 0) { bola.vx -= (1 + REBOTE_DE_PALA) * relativa * normalX; bola.vy -= (1 + REBOTE_DE_PALA) * relativa * normalY; }
    if (relativa < 0 && pala.giro < -GIRO_DE_PALAZO) palazo(pala);
  }
  // EL PALAZO AL PULSO: acento de la mesa y bola encendida (ver la cabecera). A destiempo no pasa nada.
  function palazo(pala) {
    const ahoraMs = partida.ahora(), musica = partida.musica;
    if (ahoraMs - pala.ultimoPalazoMs < MS_ENTRE_PALAZOS) return;
    pala.ultimoPalazoMs = ahoraMs;
    if (!musica || !musica.sonando) return;
    const fase = musica.pulso({ oido: true }).fase;
    if (Math.min(fase, 1 - fase) >= FRACCION_DE_PULSO_A_TIEMPO()) return;
    palazosAlPulso += 1;
    bola.encendidaHastaMs = ahoraMs + MS_DE_BOLA_ENCENDIDA;
    pala.brillo = 1;
    puntos += PUNTOS.palazo * (1 + mesasCompletas());
    partida.voz.acierto();
    partida.efectos.onda(bola.x, bola.y, MESAS[planta].tono, 70, 320);
    sonar('palazo', null, 1400);
  }
  // ── LAS VÍAS ───────────────────────────────────────────────────────────────────────────────────
  function entrarEnVia(via) {
    Object.assign(bola, { via, recorrido: 0, tramoEnVia: 0, pasoEnVia: -1, notaEnVia: 0 });
    bola.velocidadEnVia = Math.max(VELOCIDAD_MINIMA_EN_LA_VIA, Math.min(VELOCIDAD_MAXIMA_EN_LA_VIA, Math.hypot(bola.vx, bola.vy)));
    via.brillo = 1;
    puntos += PUNTOS.via * (1 + mesasCompletas());
    partida.voz.acierto();
  }
  // La escalera de la vía: una nota en cada semicorchea, subiendo por el acorde con el instrumento de la mesa.
  function sonarEnLaVia(musica) {
    const mesa = MESAS[planta], escalon = bola.notaEnVia;
    bola.notaEnVia += 1;
    const velocidad = Math.min(1, 0.5 + escalon * 0.05);
    if (mesa.capa === 'bateria') { musica.tocarGolpe(escalon % 2 ? 'caja' : 'charles', { velocidad }); return; }
    const octava = { bajo: 36, armonia: 60, melodia: 72 }[mesa.capa];
    const acorde = acordeQueSuena(musica, octava);
    const nota = acorde[escalon % 3] + 12 * (Math.floor(escalon / 3) % 3);
    instrumentoDe(musica).tocar({ bajo: 'bajo', armonia: 'pulso', melodia: 'campana' }[mesa.capa], nota, { velocidad, duracion: 0.3 });
  }
  // Devuelve false si la bola ha salido de la mesa por la vía.
  function avanzarPorLaVia(dt, ahoraMs) {
    const mesa = MESAS[planta], musica = partida.musica;
    let via = bola.via;
    via.brillo = Math.max(via.brillo, 0.6);
    bola.recorrido += bola.velocidadEnVia * dt;
    if (musica && musica.sonando) {
      const paso = Math.floor((musica.contexto.currentTime - musica.inicio) / segundosPorPasoDe(musica));
      if (paso !== bola.pasoEnVia) { bola.pasoEnVia = paso; sonarEnLaVia(musica); }
    }
    if (bola.recorrido >= via.largo) {
      const fin = via.puntos[via.puntos.length - 1];
      if (via.fin === 'cruce') {
        // EL CRUCE: la pala pulsada elige el ramal; sin pulsar (o con las dos), alterna.
        const izquierda = palas[0].pulsada, derecha = palas[1].pulsada;
        if (izquierda === derecha) via.alterna = 1 - via.alterna;
        const ramal = mesa.vias[via.ramas[izquierda && !derecha ? 0 : derecha && !izquierda ? 1 : via.alterna]];
        Object.assign(bola, { via: ramal, recorrido: 0, tramoEnVia: 0 });
        ramal.brillo = 1;
        via = ramal;
      } else {
        bola.via = null; bola.sinViaHastaMs = ahoraMs + MS_SIN_VIA_TRAS_SALIR; bola.quietaDesdeMs = ahoraMs;
        despertarMesa(fin.x, fin.y);
        if (via.fin === 'ascensor') { tomarElAscensor(ahoraMs); return false; }
        if (via.fin === 'sube' && rampaAbierta(planta)) { subirPorLaRampa(ahoraMs); return false; }
        // La azotea cerrada devuelve la bola por su boca; las demás la sueltan donde acaban.
        if (via.fin === 'sube') Object.assign(bola, { x: mesa.boca, y: TECHO + 24, vx: (Math.random() - 0.5) * 120, vy: 160 });
        else Object.assign(bola, { x: fin.x, y: fin.y, vx: via.salida.vx, vy: via.salida.vy });
        return true;
      }
    }
    while (bola.tramoEnVia < via.puntos.length - 2 && via.largos[bola.tramoEnVia + 1] < bola.recorrido) bola.tramoEnVia += 1;
    const desde = via.puntos[bola.tramoEnVia], hasta = via.puntos[bola.tramoEnVia + 1];
    const largoDelTramo = via.largos[bola.tramoEnVia + 1] - via.largos[bola.tramoEnVia] || 1;
    const fraccion = Math.max(0, Math.min(1, (bola.recorrido - via.largos[bola.tramoEnVia]) / largoDelTramo));
    bola.x = desde.x + (hasta.x - desde.x) * fraccion; bola.y = desde.y + (hasta.y - desde.y) * fraccion;
    bola.vx = (hasta.x - desde.x) / largoDelTramo * bola.velocidadEnVia; bola.vy = (hasta.y - desde.y) / largoDelTramo * bola.velocidadEnVia;
    return true;
  }

  // En la multibola, la bola que sale de la mesa se va sin más: la mesa solo cambia con la última.
  function seVaLaQueSobra() {
    if (bolas.length < 2) return false;
    bolas.splice(bolas.indexOf(bola), 1);
    return true;
  }
  // LA MULTIBOLA: sale otra bola por arriba, con el desagüe cerrado un buen rato.
  function lanzarMultibola() {
    const ahoraMs = partida.ahora(), otra = nuevaBola();
    Object.assign(otra, { x: ANCHO / 2 + (Math.random() - 0.5) * 80, y: TECHO + 24, vx: (Math.random() - 0.5) * 300, vy: 60, quietaDesdeMs: ahoraMs });
    bolas.push(otra);
    multibolas += 1;
    salvabolasHastaMs = Math.max(salvabolasHastaMs, ahoraMs + MS_DE_SALVABOLAS * 2);
    if (!torreCompleta()) partida.rotulo('¡Multibola!', 'dos bolas: la que se pierde no cuesta nada', 2000);
    const musica = partida.musica;
    if (musica && musica.sonando) partida.fill();
  }

  // LA LLUVIA DE LA TORRE: bolas desde el techo hasta ser cuatro, ocho compases con el desagüe cerrado.
  function lanzarLluvia() {
    const ahoraMs = partida.ahora(), musica = partida.musica;
    const segundosPorCompas = musica ? 240 / musica.manifiesto.tempo : 2;
    const duracionMs = COMPASES_DE_LLUVIA * segundosPorCompas * 1000;
    let numero = 0;
    while (bolas.length < BOLAS_DE_LA_LLUVIA) {
      const otra = nuevaBola();
      Object.assign(otra, { x: 120 + numero * 120 + (Math.random() - 0.5) * 30, y: TECHO + 20, vx: (Math.random() - 0.5) * 200, vy: 40 + numero * 60, quietaDesdeMs: ahoraMs });
      bolas.push(otra); numero += 1;
    }
    lluviaHastaMs = ahoraMs + duracionMs; lluvias += 1;
    salvabolasHastaMs = Math.max(salvabolasHastaMs, lluviaHastaMs);
    partida.rotulo('🌧 ¡Lluvia de la torre!', `${COMPASES_DE_LLUVIA} compases, el desagüe cerrado y todo a doble`, 2600);
    partida.efectos.confeti(ANCHO / 2, TECHO + 40, 70);
    JuegosRavero.vibrar(90);
    if (musica && musica.sonando) musica.efecto('subidon', { ya: true });
  }

  function golpear(tipo, elemento, ahoraMs) {
    if (ahoraMs - elemento.ultimoGolpeMs < MS_ENTRE_GOLPES_DEL_MISMO_ELEMENTO) return false;
    elemento.ultimoGolpeMs = ahoraMs; elemento.brillo = 1;
    let valor = PUNTOS[tipo] * (1 + mesasCompletas());
    if (ahoraMs < bola.encendidaHastaMs) valor *= 2;   // la bola encendida por un palazo al pulso
    if (enDrop()) valor *= VECES_QUE_VALE_EN_EL_DROP;
    if (ahoraMs < lluviaHastaMs) valor *= 2;
    // LA BATERÍA, AL PULSO: el parachoques golpeado en el pulso vale doble; tres seguidos, una diana.
    const musica = partida.musica;
    if (tipo === 'parachoques' && MESAS[planta].capa === 'bateria' && musica && musica.sonando) {
      const fase = musica.pulso({ oido: true }).fase;
      if (Math.min(fase, 1 - fase) < FRACCION_DE_PULSO_A_TIEMPO()) {
        valor *= 2; golpesAlPulso += 1; elemento.brillo = 1.6;
        partida.voz.acierto();
        partida.efectos.onda(elemento.x, elemento.y, MESAS[planta].tono, 90, 380);
        if (golpesAlPulso >= GOLPES_AL_PULSO_PARA_UNA_DIANA) { golpesAlPulso = 0; jugadaHecha('¡Al pulso!'); }
      } else golpesAlPulso = 0;
    }
    puntos += valor;
    sonar(tipo, elemento, contacto.fuerza);
    return true;
  }
  // ── LAS CARAS ──────────────────────────────────────────────────────────────────────────────────
  function ponerCara(indice, cara) {
    const mesa = MESAS[indice];
    mesa.cara = cara; mesa.parachoques = mesa.caras[cara].parachoques; mesa.postes = mesa.caras[cara].postes;
  }
  // La mesa cambia de cara. Si es la que se ve, la nueva emerge desde (x, y).
  function transformarMesa(indice, cara, x, y) {
    const mesa = MESAS[indice], anterior = mesa.cara;
    if (anterior === cara) return;
    ponerCara(indice, cara);
    if (indice !== planta) return;
    transformacion = partida.movimientoReducido ? null : { desde: anterior, inicioMs: partida.ahora(), x, y };
    partida.sacudir(5); partida.efectos.destello(mesa.tono, 0.6, 300);
  }
  // Un recorrido o una jugada despiertan la mesa (solo desde la cara de salida).
  function despertarMesa(x, y) {
    const mesa = MESAS[planta], musica = partida.musica;
    if (mesa.cara !== 0) return;
    transformarMesa(planta, 1, x, y);
    partida.rotulo(`${mesa.icono} ${mesa.caras[1].nombre}`, 'la mesa despierta: todo cambia de sitio', 1800);
    if (musica && musica.sonando) musica.efecto('barrido');
  }

  // La jugada propia de la mesa, conseguida: puntos y la siguiente diana apagada.
  function jugadaHecha(texto) {
    const mesa = MESAS[planta];
    despertarMesa(bola.x, bola.y);
    puntos += PUNTOS.jugada * (1 + mesasCompletas());
    const apagada = mesa.dianas.findIndex((_diana, indice) => !mesa.encendidas.has(indice));
    if (mesa.completa || apagada < 0) { partida.rotulo(texto, '', 900); return; }
    partida.rotulo(texto, 'una diana encendida', 1100);
    marcarDiana(apagada);
  }

  function encenderDiana(indiceDeDiana, ahoraMs) {
    const mesa = MESAS[planta], diana = mesa.dianas[indiceDeDiana];
    if (!golpear('diana', diana, ahoraMs)) return;
    if (mesa.completa || mesa.encendidas.has(indiceDeDiana)) return;
    marcarDiana(indiceDeDiana);
  }
  function marcarDiana(indiceDeDiana) {
    const mesa = MESAS[planta], diana = mesa.dianas[indiceDeDiana];
    mesa.encendidas.add(indiceDeDiana);
    diana.brillo = 1;
    partida.voz.acierto();
    partida.efectos.chispas(diana.x, diana.y, mesa.tono, 10);
    if (mesa.encendidas.size >= DIANAS_PARA_ENCENDER()) encenderMesa(planta);
  }
  function encenderMesa(indice) {
    const mesa = MESAS[indice];
    if (mesa.completa) return;
    mesa.completa = true;
    transformarMesa(indice, 2, bola.x, bola.y);
    for (let diana = 0; diana < mesa.dianas.length; diana += 1) mesa.encendidas.add(diana);
    mesasEncendidasEnLaPartida += 1; perdidasSinNadaEncendido = 0;
    puntos += PUNTOS.mesa;
    const musica = partida.musica;
    if (musica && musica.sonando) {
      musica.efecto('subida');
      // Las tres teclas abajo: el acorde entero, dos compases.
      if (mesa.capa === 'armonia') instrumentoDe(musica).acorde('colchon', acordeQueSuena(musica, 60), { en: musica.proximoCompas(), duracion: 480 / musica.manifiesto.tempo, velocidad: 0.7 });
    }
    partida.efectos.destello(mesa.tono, 0.7); partida.efectos.onda(ANCHO / 2, 380, mesa.tono, 260);
    if (torreCompleta()) partida.rotulo('¡La torre entera suena!', `sube a la azotea por la rampa de la ${MESAS[ULTIMA_MESA].nombre}`, 2600);
    else if (indice === ULTIMA_MESA) partida.rotulo(`${mesa.icono} ¡${mesa.nombre} encendida!`, 'la azotea se abre con las cuatro mesas', 2200);
    else partida.rotulo(`${mesa.icono} ¡${mesa.nombre} encendida!`, 'se queda sonando toda la canción', 2200);
    JuegosRavero.vibrar(30);
    if (torreCompleta() && modo === 'jugando') lanzarLluvia();
    else if (mesasCompletas() >= 2 && bolas.length < 2 && modo === 'jugando') lanzarMultibola();
    // La batería encendida da el solo (una vez por canción). Con la torre entera manda la lluvia.
    if (MESAS[indice].capa === 'bateria' && !soloDado && !torreCompleta() && partida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
  }
  function apagarMesa(indice) {
    const mesa = MESAS[indice];
    mesa.completa = false; mesa.encendidas.clear();
    ponerCara(indice, 0);
  }

  function sacar(ahoraMs) {
    bolas.length = 1; bola = bolas[0]; bola.via = null;
    Object.assign(bola, { x: ANCHO / 2 + (Math.random() - 0.5) * 60, y: TECHO + 30, vx: (Math.random() - 0.5) * 240, vy: 0 });
    modo = 'saque'; modoHastaMs = ahoraMs + MS_DE_SAQUE; bola.estela.length = 0;
    salvabolasHastaMs = ahoraMs + MS_DE_SAQUE + MS_DE_SALVABOLAS; golpesAlPulso = 0;
  }
  // Cambiar de mesa: la vieja se desliza fuera y la bola espera a que la nueva esté puesta.
  function cambiarDeMesa(nueva, direccion, llegada, ahoraMs) {
    transformacion = null;
    deslizamiento = partida.movimientoReducido ? null : { desde: planta, direccion, inicioMs: ahoraMs };
    planta = nueva;
    Object.assign(bola, llegada, { via: null });
    bola.estela.length = 0;
    modo = 'deslizando'; modoHastaMs = ahoraMs + (deslizamiento ? MS_DE_DESLIZAMIENTO : 0);
    bola.quietaDesdeMs = ahoraMs; golpesAlPulso = 0;
    // Llegando desde arriba, el desagüe se cierra un rato: un mal rebote no baja la torre entera.
    salvabolasHastaMs = direccion < 0 ? modoHastaMs + MS_DE_SALVABOLAS : 0;
  }
  function subirPorLaRampa(ahoraMs) {
    const musica = partida.musica;
    puntos += PUNTOS.rampa * (1 + mesasCompletas());
    partida.voz.acierto();
    if (planta !== ULTIMA_MESA && seVaLaQueSobra()) return;
    if (planta === ULTIMA_MESA) {
      bolas.splice(0, bolas.length, bola);   // a la azotea se sube con una sola
      // LA AZOTEA: la canción siguiente. La bola espera arriba a que entre (o a que no pueda entrar).
      azoteas += 1; puntos += PUNTOS.azotea * (1 + partida.vuelta);
      partida.efectos.confeti(ANCHO / 2, 200, 60);
      modo = 'azotea'; modoHastaMs = ahoraMs + 600;
      partida.avanzar('combate');
      return;
    }
    if (musica && musica.sonando) instrumentoDe(musica).arpegio('campana', acordeQueSuena(musica, 72), { en: siguienteSemicorchea(musica), paso: segundosPorPasoDe(musica), velocidad: 0.55, duracion: 0.5 });
    cambiarDeMesa(planta + 1, 1, { x: ANCHO / 2, y: ALTO - 28, vx: (Math.random() - 0.5) * 160, vy: -VELOCIDAD_DE_LLEGADA_POR_ABAJO }, ahoraMs);
  }
  function caerPorElDesague(ahoraMs) {
    if (seVaLaQueSobra()) return;
    const musica = partida.musica;
    if (planta > 0) {
      if (musica && musica.sonando) instrumentoDe(musica).tocar('bajo', acordeQueSuena(musica, 36)[0], { en: siguienteSemicorchea(musica), duracion: 0.5, velocidad: 0.8 });
      const llegadaX = Math.max(IZQUIERDA + CHAFLAN + 20, Math.min(DERECHA - CHAFLAN - 20, bola.x + (Math.random() - 0.5) * 120));
      cambiarDeMesa(planta - 1, -1, { x: llegadaX, y: TECHO + 18, vx: bola.vx * 0.3, vy: 140 }, ahoraMs);
      return;
    }
    // Planta baja: la bola se pierde y se lleva la capa de la mesa más alta encendida.
    bolasPerdidas += 1;
    JuegosRavero.vibrar(60);
    partida.voz.fallo();
    partida.sacudir(6);
    if (musica && musica.sonando) musica.efecto('corte');
    let masAlta = -1;
    MESAS.forEach((mesa, indice) => { if (mesa.completa) masAlta = indice; });
    if (masAlta >= 0) {
      apagarMesa(masAlta);
      partida.rotulo('Bola perdida', `se apaga ${MESAS[masAlta].icono} ${MESAS[masAlta].nombre}`, 1600);
    } else {
      perdidasSinNadaEncendido += 1;
      if (perdidasSinNadaEncendido >= BOLAS_PERDIDAS_PARA_BAJAR_DE_CANCION && partida.cancion > 0 && !partida.cambiando) {
        perdidasSinNadaEncendido = 0;
        partida.rotulo('Tres bolas perdidas', 'vuelve la canción anterior', 1600);
        partida.retroceder('tension');
      } else partida.rotulo('Bola perdida', 'no hay vidas: sale otra', 1200);
    }
    sacar(ahoraMs);
  }
  // EL DROP: calla la música hasta el final del compás (del siguiente, si a este le queda menos de la mitad).
  function empezarDrop(ahoraMs) {
    const musica = partida.musica;
    if (!musica || !musica.sonando || enDrop() || ahoraMs < dropListoMs || partida.cambiando) return;
    const segundosPorCompas = 240 / musica.manifiesto.tempo;
    let fin = musica.proximoCompas();
    if (fin - musica.contexto.currentTime < segundosPorCompas / 2) fin += segundosPorCompas;
    dropHastaAudio = fin; dropListoMs = ahoraMs + MS_DE_RECARGA_DEL_DROP; drops += 1;
    MESAS[planta].drop.brillo = 1;
    partida.voz.acierto();
    partida.rotulo('DROP', `silencio: todo vale ×${VECES_QUE_VALE_EN_EL_DROP}`, 1200);
  }
  function atenderDrop(musica) {
    if (!enDrop() || musica.contexto.currentTime < dropHastaAudio) return;
    dropHastaAudio = 0;
    musica.efecto('subidon', { ya: true });
    partida.efectos.destello(null, 1, 360); partida.efectos.confeti(ANCHO / 2, 300, 50);
  }
  // LAS PRESAS: con dos bolas encerradas salen las tres por el agujero de esta mesa.
  function soltarPresas(ahoraMs) {
    const hoyo = MESAS[planta].hoyo, sentido = hoyo.x < ANCHO / 2 ? 1 : -1, musica = partida.musica;
    for (const mesa of MESAS) mesa.presa = false;
    bolas.length = 1; bola = bolas[0];
    for (let numero = 0; numero < 3; numero += 1) {
      const unaBola = numero === 0 ? bola : nuevaBola();
      Object.assign(unaBola, { x: hoyo.x, y: hoyo.y, vx: sentido * (120 + numero * 110), vy: 120 + numero * 90, via: null, quietaDesdeMs: ahoraMs });
      unaBola.estela.length = 0;
      if (numero) bolas.push(unaBola);
    }
    hoyoDormidoHastaMs = ahoraMs + MS_DE_HOYO_DORMIDO * 2; modo = 'jugando'; multibolas += 1;
    salvabolasHastaMs = ahoraMs + MS_DE_SALVABOLAS * 3;
    partida.rotulo('¡Tres bolas!', 'las presas quedan libres', 2200);
    partida.efectos.destello(null, 0.8, 320); partida.efectos.onda(hoyo.x, hoyo.y, null, 300);
    if (musica && musica.sonando) partida.fill();
  }
  // EL ASCENSOR: de la batería a la melodía sin parar; las mesas de en medio se ven pasar.
  const llegadaPorAbajo = () => ({ x: ANCHO / 2, y: ALTO - 28, vx: (Math.random() - 0.5) * 160, vy: -VELOCIDAD_DE_LLEGADA_POR_ABAJO });
  function tomarElAscensor(ahoraMs) {
    if (seVaLaQueSobra()) return;
    const musica = partida.musica;
    puntos += PUNTOS_DEL_ASCENSOR * (1 + mesasCompletas()); ascensores += 1;
    partida.voz.acierto();
    ascensorPendiente = ULTIMA_MESA - planta - 1;
    partida.rotulo('🛗 ¡Ascensor!', `directo a ${MESAS[ULTIMA_MESA].icono} ${MESAS[ULTIMA_MESA].nombre}`, 1600);
    if (musica && musica.sonando) {
      const acorde = acordeQueSuena(musica, 48), escalera = [0, 12, 24].flatMap((octava) => acorde.slice(0, 3).map((nota) => nota + octava));
      instrumentoDe(musica).arpegio('campana', escalera, { en: siguienteSemicorchea(musica), paso: segundosPorPasoDe(musica), velocidad: 0.6, duracion: 0.4 });
    }
    cambiarDeMesa(planta + 1, 1, llegadaPorAbajo(), ahoraMs);
  }
  function caerAlHoyo(ahoraMs) {
    if (seVaLaQueSobra()) { puntos += PUNTOS.hoyo; return; }
    const hoyo = MESAS[planta].hoyo, musica = partida.musica;
    if (!MESAS[planta].presa) {
      // BOLA PRESA: el agujero se la queda y sale otra. Con la segunda presa, salen las tres.
      MESAS[planta].presa = true;
      puntos += PUNTOS.hoyo * 2;
      partida.voz.acierto();
      if (musica && musica.sonando) musica.efecto('eco');
      if (MESAS.filter((mesa) => mesa.presa).length >= PRESAS_PARA_SOLTARLAS) { soltarPresas(ahoraMs); return; }
      partida.rotulo('🔒 Bola presa', 'encierra otra en otra mesa y salen las tres', 1800);
      sacar(ahoraMs);
      return;
    }
    Object.assign(bola, { x: hoyo.x, y: hoyo.y, vx: 0, vy: 0 });
    puntos += PUNTOS.hoyo;
    if (musica && musica.sonando) musica.efecto('sumergido', { ya: true, segundos: 0.9 });
    modo = 'en-hoyo'; modoHastaMs = ahoraMs + MS_DE_HOYO;
  }
  function salirDelHoyo(ahoraMs) {
    const destino = DESTINO_DEL_HOYO[planta], hoyo = MESAS[destino].hoyo;
    transformacion = null;
    partida.efectos.transicion('tunel', destino > planta ? 1 : -1, 420);
    planta = destino;
    // Sale escupida hacia el centro de la mesa.
    Object.assign(bola, { x: hoyo.x, y: hoyo.y, vx: (hoyo.x < ANCHO / 2 ? 1 : -1) * (160 + Math.random() * 120), vy: 220 });
    bola.estela.length = 0;
    hoyoDormidoHastaMs = ahoraMs + MS_DE_HOYO_DORMIDO;
    modo = 'jugando'; bola.quietaDesdeMs = ahoraMs;
    partida.rotulo(`${MESAS[destino].icono} ${MESAS[destino].nombre}`, '', 1000);
  }

  // Un subpaso de la bola en juego. Devuelve false si la bola ha salido de la mesa (cambio de modo).
  function subpaso(dt, ahoraMs) {
    const mesa = MESAS[planta];
    if (bola.via) return avanzarPorLaVia(dt, ahoraMs);
    bola.vy += GRAVEDAD * dt;
    if (ahoraMs < imanHastaMs) {
      // El imán tira de la bola más que la gravedad: la saca del desagüe y la lleva al parachoques.
      const iman = elIman(), haciaElImanX = iman.x - bola.x, haciaElImanY = iman.y - bola.y, distancia = Math.hypot(haciaElImanX, haciaElImanY) || 1;
      bola.vx += haciaElImanX / distancia * FUERZA_DEL_IMAN * dt; bola.vy += haciaElImanY / distancia * FUERZA_DEL_IMAN * dt;
    }
    const velocidad = Math.hypot(bola.vx, bola.vy);
    if (velocidad > VELOCIDAD_MAXIMA) { bola.vx *= VELOCIDAD_MAXIMA / velocidad; bola.vy *= VELOCIDAD_MAXIMA / velocidad; }
    bola.x += bola.vx * dt; bola.y += bola.vy * dt;

    // La entrada a una vía: por su arco y con fuerza a favor. Desde ahí la bola va por encima de todo.
    if (ahoraMs > bola.sinViaHastaMs) {
      for (const via of mesa.vias) {
        if (!via.entrada || Math.hypot(bola.x - via.puntos[0].x, bola.y - via.puntos[0].y) > RADIO_DE_ENTRADA_A_LA_VIA) continue;
        if (bola.vx * via.direccion.x + bola.vy * via.direccion.y < VELOCIDAD_PARA_ENTRAR_EN_LA_VIA) continue;
        entrarEnVia(via);
        return true;
      }
    }
    for (const pared of mesa.paredes) chocarConSegmento(pared, REBOTE_DE_PARED);
    if (!rampaAbierta(planta)) chocarConSegmento(mesa.puerta, REBOTE_DE_PARED);
    for (const honda of mesa.hondas) {
      if (chocarConSegmento(honda, REBOTE_DE_PARED) && contacto.fuerza > GOLPE_MINIMO_PARA_SONAR) { patear(EMPUJE_DE_HONDA); golpear('honda', honda, ahoraMs); }
    }
    for (const parachoques of mesa.parachoques) {
      if (chocarConCirculo(parachoques, parachoques.radio, REBOTE_DE_POSTE)) { patear(EMPUJE_DE_PARACHOQUES); golpear('parachoques', parachoques, ahoraMs); }
    }
    for (let indice = 0; indice < mesa.dianas.length; indice += 1) {
      if (mesa.caen && mesa.encendidas.has(indice)) continue;   // la tecla caída ya no estorba
      if (chocarConCirculo(mesa.dianas[indice], RADIO_DE_DIANA, REBOTE_DE_PARED) && contacto.fuerza > GOLPE_MINIMO_PARA_SONAR) encenderDiana(indice, ahoraMs);
    }
    for (const poste of mesa.postes) chocarConCirculo(poste, poste.radio, REBOTE_DE_POSTE);
    for (const pala of mesa.todasLasPalas) chocarConPala(pala);

    // Lo que no choca: pasillos y molinete suenan al pasar la bola por encima.
    for (const pasillo of mesa.pasillos) {
      if (Math.abs(bola.x - pasillo.x) < 24 && Math.abs(bola.y - pasillo.y) < 8 && ahoraMs - pasillo.ultimoGolpeMs > 400) { contacto.fuerza = Math.abs(bola.vy); golpear('pasillo', pasillo, ahoraMs); }
    }
    // El carril del bajo: cada luz, la nota siguiente de la línea; las cuatro de una pasada, la jugada.
    for (const luz of mesa.luces) {
      if (Math.abs(bola.x - luz.x) < 23 && Math.abs(bola.y - luz.y) < 8 && ahoraMs - luz.ultimoGolpeMs > 400) {
        contacto.fuerza = Math.abs(bola.vy);
        if (!golpear('carril', luz, ahoraMs)) continue;
        luz.pasadaMs = ahoraMs;
        if (mesa.luces.every((otra) => ahoraMs - otra.pasadaMs < MS_PARA_RECORRER_EL_CARRIL)) { for (const otra of mesa.luces) otra.pasadaMs = -1e9; jugadaHecha('¡Línea de bajo!'); }
      }
    }
    const molinete = mesa.molinete;
    if (molinete && Math.abs(bola.x - molinete.x) < molinete.medioAncho && Math.abs(bola.y - molinete.y) < 8 && ahoraMs - molinete.ultimoGolpeMs > 300) {
      contacto.fuerza = Math.abs(bola.vy); molinete.velocidadDeGiro = bola.vy / 14;
      golpear('molinete', molinete, ahoraMs);
    }

    if (Math.abs(bola.x - mesa.drop.x) < 26 && Math.abs(bola.y - mesa.drop.y) < 9) empezarDrop(ahoraMs);
    if (ahoraMs > hoyoDormidoHastaMs && Math.hypot(bola.x - mesa.hoyo.x, bola.y - mesa.hoyo.y) < RADIO_DE_HOYO - 3) { caerAlHoyo(ahoraMs); return false; }
    if (bola.y < TECHO - FONDO_DE_BOCA + 14 && Math.abs(bola.x - mesa.boca) < MEDIA_BOCA) { subirPorLaRampa(ahoraMs); return false; }
    if (ahoraMs < salvabolasHastaMs && bola.vy > 0 && bola.y > Y_DEL_SALVABOLAS - RADIO_DE_BOLA && Math.abs(bola.x - ANCHO / 2) < MEDIO_ANCHO_DEL_SALVABOLAS) {
      bola.vy = -EMPUJE_DEL_SALVABOLAS; bola.vx += (Math.random() - 0.5) * 120;
      const musica = partida.musica;
      if (musica && musica.sonando) musica.tocarGolpe('caja', { en: siguienteSemicorchea(musica), velocidad: 0.7 });
    }
    if (bola.y > ALTO + RADIO_DE_BOLA * 2) { caerPorElDesague(ahoraMs); return false; }
    return true;
  }

  function empujon() {
    const ahoraMs = partida.ahora();
    if (partida.fase !== 'jugando' || modo !== 'jugando' || ahoraMs - ultimoEmpujonMs < MS_ENTRE_EMPUJONES) return;
    ultimoEmpujonMs = ahoraMs;
    for (const unaBola of bolas) if (!unaBola.via) { unaBola.vy -= 190; unaBola.vx += (Math.random() - 0.5) * 160; }
    partida.sacudir(4);
  }

  function reiniciarTorre() {
    MESAS.forEach((_mesa, indice) => apagarMesa(indice));
    planta = 0; deslizamiento = null; transformacion = null; indiceDeMelodia = 0; perdidasSinNadaEncendido = 0;
    hoyoDormidoHastaMs = 0; indiceDeBajo = 0; frase = null; golpesAlPulso = 0;
    dropHastaAudio = 0; dropListoMs = 0; imanHastaMs = 0; imanListoMs = 0; ascensorPendiente = 0; lluviaHastaMs = 0;
    for (const mesa of MESAS) mesa.presa = false;
    for (const mesa of MESAS) for (const luz of mesa.luces) luz.pasadaMs = -1e9;
  }

  // Lo que el dibujo (pinball-dibujo.js) necesita ver del juego. Solo lee; lo único que escribe es dar por
  // acabada una transformación de cara.
  const vista = {
    get partida() { return partida; }, get planta() { return planta; }, get modo() { return modo; }, get modoHastaMs() { return modoHastaMs; },
    get deslizamiento() { return deslizamiento; }, get transformacion() { return transformacion; }, set transformacion(valor) { transformacion = valor; },
    get hoyoDormidoHastaMs() { return hoyoDormidoHastaMs; }, get salvabolasHastaMs() { return salvabolasHastaMs; }, get frase() { return frase; },
    get drop() { return { activo: enDrop(), listo: !enDrop() && partida.ahora() >= dropListoMs }; },
    get iman() { const ahoraMs = partida.ahora(); return { parachoques: elIman(), activo: ahoraMs < imanHastaMs, carga: Math.max(0, Math.min(1, 1 - (imanListoMs - ahoraMs) / MS_DE_RECARGA_DEL_IMAN)) }; },
    bolas, palas, rampaAbierta, mesasCompletas, puntaDe, ponerCara, DIANAS_PARA_ENCENDER,
  };
  const dibujo = PinballDibujo.crear(vista);

  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'pinball',
    orientacion: 'vertical',
    icono: '🪩', nombreCorto: 'el pinball',
    titulo: 'El pinball de la torre',
    lema: 'Cuatro mesas, cuatro instrumentos',
    instrucciones: [
      'Palas: ← → (o Z y M, o toca cada mitad de la pantalla). Espacio o sacudir el móvil: un empujón a la mesa.',
      'Cada mesa es un instrumento de la canción. Enciende sus tres dianas y se queda sonando.',
      'La rampa del techo sube a la mesa de arriba; entre las palas se cae a la de abajo; el agujero salta dos plantas.',
      'Cada mesa tiene su jugada, que enciende una diana: batería, tres parachoques al pulso; bajo, el carril entero; armonía, las tres teclas; melodía, los pasillos en su orden.',
      'Las vías elevadas: entra con fuerza por su arco y la bola recorre el raíl tocando una escalera de notas. En un cruce, la pala que tengas pulsada elige el camino. Algunas mesas tienen una pala alta en la pared: solo ella alcanza ciertas vías.',
      'Las mesas cambian: acabar una vía o lograr la jugada de la mesa la despierta, y encenderla la transforma del todo. Los parachoques se mueven y sale otro decorado.',
      'La batería encendida da un solo de batería. La cuarta mesa encendida trae la lluvia: cuatro bolas, ocho compases. Sacudir el móvil es un empujón.',
      'Trucos: las dos palas a la vez encienden el imán del parachoques grande. El agujero se queda la bola: con dos presas en mesas distintas, salen tres. Cruzar DROP calla la música y todo vale triple. En la batería, el rincón de la pared izquierda es un ascensor hasta la melodía.',
      'Un palazo dado en el pulso pone un acento y enciende la bola: dos segundos de puntos dobles. Con dos mesas encendidas sale una segunda bola.',
      'Con las cuatro mesas encendidas, la rampa de la melodía lleva a la azotea: canción siguiente.',
    ],
    estadoInicial: 'tension',
    controles: [{ texto: '◀ pala', tecla: 'ArrowLeft' }, { texto: 'empujón', tecla: ' ' }, { texto: 'pala ▶', tecla: 'ArrowRight' }],
    empezar(estaPartida) {
      puntos = 0; bolasPerdidas = 0; mesasEncendidasEnLaPartida = 0; azoteas = 0; multibolas = 0; palazosAlPulso = 0; drops = 0; ascensores = 0; lluvias = 0;
      soloDado = false;
      reiniciarTorre();
      sacar(estaPartida.ahora());
      // El empujón también sacudiendo el móvil (el permiso del iPhone se pide dentro de este toque).
      MovilRavero.pedirPermisoDeMovimiento();
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Al solo de batería: las capas vuelven a ser de la canción (los tambores callan la batería).
    alSalirDelMundo(estaPartida) {
      const musica = estaPartida.musica;
      for (const mesa of MESAS) if (musica && mesa.capa in (musica.manifiesto.capas || {})) musica.fijarCapa(mesa.capa, null);
      nivelEnviado = {}; dropHastaAudio = 0;
      for (const pala of palas) pala.pulsada = false;
    },
    // De vuelta del solo: la bola sigue donde estaba, con el desagüe cerrado un momento para cogerla.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos;
      nivelEnviado = {};
      salvabolasHastaMs = Math.max(salvabolasHastaMs, estaPartida.ahora() + MS_DE_SALVABOLAS);
      for (const unaBola of bolas) unaBola.quietaDesdeMs = estaPartida.ahora();
    },
    alCambiarDeCancion(estaPartida) {
      soloDado = false;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      reiniciarTorre();
      sacar(estaPartida.ahora());
    },
    puntos: () => puntos,
    resumen: () => `lluvias: ${lluvias} · mesas encendidas: ${mesasEncendidasEnLaPartida} · azoteas: ${azoteas} · palazos al pulso: ${palazosAlPulso} · multibolas: ${multibolas} · bolas perdidas: ${bolasPerdidas}`,
    marcador: () => `·   ${puntos}   ·   ${MESAS.map((mesa) => (mesa.completa ? mesa.icono : '·')).join(' ')}`,
    objetivo: () => {
      if (partida.ahora() < lluviaHastaMs) return '🌧 lluvia de la torre: el desagüe está cerrado y todo vale doble';
      if (torreCompleta()) return `¡todo encendido! sube a la azotea por la rampa de la ${MESAS[ULTIMA_MESA].nombre}`;
      const mesa = MESAS[planta];
      if (mesa.completa) return `${mesa.icono} ya suena: enciende las demás mesas   ·   torre ${mesasCompletas()}/${MESAS.length}`;
      return `${mesa.icono} ${mesa.nombre}: dianas ${mesa.encendidas.size}/${DIANAS_PARA_ENCENDER()}   ·   torre ${mesasCompletas()}/${MESAS.length}`;
    },
    progreso: () => mesasCompletas() / MESAS.length,
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica, ahoraMs = estaPartida.ahora();
      // Las palas giran dentro de los subpasos de la física (más abajo). Solo si no hay bola en juego se mueven aquí.
      if (modo !== 'jugando') moverPalas(dt);
      // EL IMÁN: las dos palas a la vez (si está cargado).
      const lasDos = palas[0].pulsada && palas[1].pulsada;
      if (lasDos && !lasDosPalasPulsadas && modo === 'jugando' && ahoraMs >= imanListoMs) {
        imanHastaMs = ahoraMs + MS_DE_IMAN; imanListoMs = ahoraMs + MS_DE_RECARGA_DEL_IMAN;
        const iman = elIman();
        estaPartida.efectos.onda(iman.x, iman.y, MESAS[planta].tono, 220, 500);
      }
      lasDosPalasPulsadas = lasDos;
      for (const mesa of MESAS) mesa.drop.brillo *= 0.9;
      for (const mesa of MESAS) { for (const pala of mesa.palasAltas) pala.brillo *= 0.9; for (const via of mesa.vias) via.brillo *= 0.94; }
      for (const pala of palas) pala.brillo *= 0.9;
      for (const mesa of MESAS) {
        for (const lista of [mesa.parachoques, mesa.dianas, mesa.pasillos, mesa.hondas, mesa.luces]) for (const elemento of lista) elemento.brillo *= 0.9;
        if (mesa.molinete) { mesa.molinete.brillo *= 0.9; mesa.molinete.giro += mesa.molinete.velocidadDeGiro * dt; mesa.molinete.velocidadDeGiro *= 0.97; }
      }
      if (modo === 'saque' && ahoraMs >= modoHastaMs) { modo = 'jugando'; bola.quietaDesdeMs = ahoraMs; }
      else if (modo === 'deslizando' && ahoraMs >= modoHastaMs) {
        // El ascensor no se baja en las mesas de en medio: encadena la subida siguiente.
        if (ascensorPendiente > 0) { ascensorPendiente -= 1; cambiarDeMesa(planta + 1, 1, llegadaPorAbajo(), ahoraMs); }
        else { modo = 'jugando'; deslizamiento = null; bola.quietaDesdeMs = ahoraMs; }
      }
      else if (modo === 'en-hoyo' && ahoraMs >= modoHastaMs) salirDelHoyo(ahoraMs);
      else if (modo === 'azotea' && ahoraMs >= modoHastaMs && !estaPartida.cambiando) {
        // La canción siguiente no ha podido entrar (o solo hay una): la torre se apaga y se vuelve a subir.
        reiniciarTorre(); sacar(ahoraMs);
      }
      if (modo === 'jugando') {
        // LAS PALAS GIRAN EN CADA SUBPASO (2026-11-12, «las palas le dan como sin fuerza»). Antes giraban
        // una vez por fotograma: 0,4 rad de golpe, unos 30 px en la punta, más que la bola. La pala saltaba
        // por encima de la bola en vez de empujarla, y una bola cerca de la punta se iba por el desagüe.
        for (let paso = 0; paso < SUBPASOS && modo === 'jugando'; paso += 1) {
          moverPalas(dt / SUBPASOS);
          for (const unaBola of bolas.slice()) {
            bola = unaBola;
            if (!subpaso(dt / SUBPASOS, ahoraMs) && modo !== 'jugando') break;   // la última bola ha salido: la mesa cambia
          }
        }
        for (const unaBola of modo === 'jugando' ? bolas : []) {
          bola = unaBola;
          bola.estela.push({ x: bola.x, y: bola.y }); if (bola.estela.length > 12) bola.estela.shift();
          // Una bola parada donde las palas no llegan se suelta sola: aquí nada se atasca.
          if (Math.hypot(bola.vx, bola.vy) > 30 || bola.y > 690) bola.quietaDesdeMs = ahoraMs;
          else if (ahoraMs - bola.quietaDesdeMs > SEGUNDOS_QUIETA_ANTES_DE_SOLTARLA * 1000) { bola.vy = -320; bola.vx = (Math.random() - 0.5) * 300; bola.quietaDesdeMs = ahoraMs; }
        }
        bola = bolas[0];
      }
      if (musica && musica.sonando && !estaPartida.cambiando) {
        atenderDrop(musica);
        ajustarCapas(musica);
        musica.estado(mesasCompletas() >= 2 ? 'combate' : 'tension');
      } else { nivelEnviado = {}; dropHastaAudio = 0; }   // el remate suelta las capas: al volver se mandan todas otra vez
    },
    dibujar(pincel, latido, estaPartida) { dibujo.dibujar(pincel, latido, estaPartida); },
  });

  // ── EL MANDO ────────────────────────────────────────────────────────────────────────────────────
  const TECLAS_DE_PALA = [['ArrowLeft', 'z', 'Z', 'a', 'A'], ['ArrowRight', 'm', 'M', 'l', 'L']];
  const palaDeLaTecla = (evento) => {
    if (evento.code === 'ShiftLeft') return 0;
    if (evento.code === 'ShiftRight') return 1;
    return TECLAS_DE_PALA.findIndex((teclas) => teclas.includes(evento.key));
  };
  addEventListener('keydown', (evento) => {
    if (partida.fase !== 'jugando') return;
    const indice = palaDeLaTecla(evento);
    if (indice >= 0) { evento.preventDefault(); palas[indice].pulsada = true; return; }
    if (evento.key === ' ' || evento.key === 'ArrowUp') { evento.preventDefault(); if (!evento.repeat) empujon(); }
  });
  addEventListener('keyup', (evento) => { const indice = palaDeLaTecla(evento); if (indice >= 0) palas[indice].pulsada = false; });
  addEventListener('blur', () => { for (const pala of palas) pala.pulsada = false; });
  // Con el dedo: cada mitad del lienzo es una pala (y valen las dos a la vez).
  const dedos = new Map();            // pointerId → índice de pala
  const soltarLasPalasSinDedo = () => palas.forEach((pala, indice) => { if (![...dedos.values()].includes(indice)) pala.pulsada = false; });
  addEventListener('pointerdown', (evento) => {
    const fueraDelJuego = evento.target !== lienzo && !document.body.classList.contains('inmersivo');
    if (partida.fase !== 'jugando' || fueraDelJuego || (evento.target.closest && evento.target.closest('button, a, input, .panel-de-ayuda'))) return;
    const marco = lienzo.getBoundingClientRect();
    const indice = evento.clientX < marco.left + marco.width / 2 ? 0 : 1;
    dedos.set(evento.pointerId, indice);
    palas[indice].pulsada = true;
  });
  for (const suelta of ['pointerup', 'pointercancel']) addEventListener(suelta, (evento) => { if (dedos.delete(evento.pointerId)) soltarLasPalasSinDedo(); });

  // Sacudir el móvil: el empujón (solo si el navegador da movimiento).
  MovilRavero.alSacudir(() => empujon());

  // ── PARA LAS PRUEBAS ────────────────────────────────────────────────────────────────────────────
  window.RaveroPinball = Object.freeze({
    estado: () => ({
      mundo: partida.mundo, fase: partida.fase, modo, planta, puntos, bolasPerdidas, azoteas,
      completas: MESAS.map((mesa) => mesa.completa), dianas: MESAS.map((mesa) => mesa.encendidas.size),
      bola: { x: Math.round(bola.x), y: Math.round(bola.y), vx: Math.round(bola.vx), vy: Math.round(bola.vy) },
      lluvia: partida.ahora() < lluviaHastaMs, soloDado,
      presas: MESAS.map((mesa) => mesa.presa), enDrop: enDrop(), drops, ascensores, iman: partida.ahora() < imanHastaMs,
      caras: MESAS.map((mesa) => mesa.cara), transformando: Boolean(transformacion),
      bolas: bolas.length, palazosAlPulso, multibolas, via: bola.via ? bola.via.nombre : null,
      capas: { ...nivelEnviado }, rampaAbierta: rampaAbierta(planta), golpesAlPulso, salvabolas: partida.ahora() < salvabolasHastaMs,
      frase: frase && { orden: frase.orden.slice(), hechas: frase.hechas }, carril: MESAS[planta].luces.filter((luz) => partida.ahora() - luz.pasadaMs < MS_PARA_RECORRER_EL_CARRIL).length,
    }),
    vias: () => MESAS[planta].vias.map((via) => ({ nombre: via.nombre, largo: Math.round(via.largo), entrada: Boolean(via.entrada), fin: via.fin })),
    entrarEnVia(indice) { const via = MESAS[planta].vias[indice]; if (via && modo === 'jugando') { bola.vx = via.direccion.x * 700; bola.vy = via.direccion.y * 700; entrarEnVia(via); } },
    despertar() { despertarMesa(bola.x, bola.y); },
    multibola() { if (bolas.length < 2 && modo === 'jugando') lanzarMultibola(); },
    ponerBola(x, y, vx = 0, vy = 0) { bolas.length = 1; bola = bolas[0]; bola.via = null; bola.sinViaHastaMs = 0; Object.assign(bola, { x, y, vx, vy }); modo = 'jugando'; deslizamiento = null; bola.quietaDesdeMs = partida.ahora(); },
    irA(indice) { planta = Math.max(0, Math.min(ULTIMA_MESA, Number(indice) || 0)); deslizamiento = null; sacar(partida.ahora()); },
    encender(indice) { encenderMesa(Math.max(0, Math.min(ULTIMA_MESA, Number(indice) || 0))); },
    pala(indice, pulsada) { palas[indice].pulsada = Boolean(pulsada); },
    acorde: (octava = 60) => (partida.musica ? acordeQueSuena(partida.musica, octava) : null),
    // Un piloto tonto: da el palazo cuando la bola baja sobre una pala.
    piloto(activo) {
      clearInterval(window.__pilotoPinball);
      if (!activo) { for (const pala of palas) pala.pulsada = false; return; }
      window.__pilotoPinball = setInterval(() => {
        if (partida.fase !== 'jugando' || modo !== 'jugando') return;
        MESAS[planta].todasLasPalas.forEach((pala) => {
          const indice = pala.lado;
          const punta = puntaDe(pala), medioX = (pala.x + punta.x) / 2;
          const encima = bolas.some((unaBola) => Math.abs(unaBola.x - medioX) < 44 && !unaBola.via && unaBola.y > pala.y - 50 && unaBola.y < pala.y + 30 && unaBola.vy > -50);
          if (encima && !palas[indice].pulsada) { palas[indice].pulsada = true; setTimeout(() => { palas[indice].pulsada = false; }, 140); }
        });
      }, 12);
    },
  });
})();
