(function () {
  'use strict';
  const { bajoQueSuena } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height, ARRIBA = 34;
  const GROSOR_DE_PARED = 14, RADIO_DE_POSTE = 36, RADIO_DE_BOLA = 13;
  const campo = { izquierda: GROSOR_DE_PARED, derecha: ANCHO - GROSOR_DE_PARED, arriba: ARRIBA + GROSOR_DE_PARED, abajo: ALTO - GROSOR_DE_PARED };
  const centroX = (campo.izquierda + campo.derecha) / 2, centroY = (campo.arriba + campo.abajo) / 2;
  const medioAncho = (campo.derecha - campo.izquierda) / 2, medioAlto = (campo.abajo - campo.arriba) / 2;

  // LA BOLA. En píxeles y segundos: con la tabla al tope tarda algo menos de un segundo en cruzarla.
  const ACELERACION_DE_TABLA = 1500, ROZAMIENTO = 0.7, REBOTE = 0.84, VELOCIDAD_MAXIMA = 950;
  // Por debajo de esto la bola no «golpea»: resbala por la pared y no toca nada. Sin este umbral,
  // una bola apoyada contra una pared la haría sonar en cada semicorchea.
  const VELOCIDAD_MINIMA_DE_GOLPE = 110, VELOCIDAD_DE_GOLPE_FUERTE = 700;

  // LA TABLA ES LA MESA DE MEZCLAS: cada esquina es de una capa de la canción. En el centro suenan
  // todas; en mitad de un lado, las dos de ese lado; en una esquina, solo la suya. Arriba lo que
  // canta (melodía, armonía), abajo lo que empuja (batería, bajo). El poste de cada esquina lanza un
  // efecto al rebotar en él.
  const ESQUINAS = [
    { capa: 'melodia', nombre: 'melodía', lado: [-1, -1], efecto: 'eco', icono: '🔁' },
    { capa: 'armonia', nombre: 'armonía', lado: [1, -1], efecto: 'barrido', icono: '🌀' },
    { capa: 'bateria', nombre: 'batería', lado: [-1, 1], efecto: 'corte', icono: '✂️' },
    { capa: 'bajo', nombre: 'bajo', lado: [1, 1], efecto: 'subida', icono: '🚀' },
  ];
  const ZONA_DE_TODO = 0.25;            // hasta esta fracción del camino al borde, siguen sonando todas
  const CAMBIO_DE_CAPA_QUE_SE_ENVIA = 0.04;   // por debajo no merece otra rampa de audio

  // LAS PAREDES SON UN TECLADO: cada tramo es una nota del acorde que suena AHORA (se construye sobre
  // la nota del bajo con la escala de la canción), así que ningún rebote desafina. La pared de abajo
  // suena una octava más grave; las de los lados suben de abajo arriba.
  const PAREDES = {
    arriba: { eje: 'y', signo: -1, tramos: 6, octava: 0, contraria: 'abajo' },
    abajo: { eje: 'y', signo: 1, tramos: 6, octava: -12, contraria: 'arriba' },
    izquierda: { eje: 'x', signo: -1, tramos: 4, octava: 0, contraria: 'derecha' },
    derecha: { eje: 'x', signo: 1, tramos: 4, octava: 0, contraria: 'izquierda' },
  };
  const ESCALAS = {
    minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    // Las pentatónicas (acid va en menor pentatónica): con cinco notas, «de dos en dos» da acordes por cuartas, que también empastan.
    minorPentatonic: [0, 3, 5, 7, 10], majorPentatonic: [0, 2, 4, 7, 9],
  };
  const FRACCION_DE_PULSO_A_TIEMPO = 0.16;
  // CADA PARED SUENA DISTINTO (2026-09-30: «la música que se produce es un poco sosa»): abajo un bajo
  // pulsado, arriba campanas, a la izquierda madera (marimba) y a la derecha el pulso de chiptune.
  // Suenan con el instrumento del jugador (instrumento.js): claros, con su eco a tempo y su sala.
  const TIMBRE_DE_PARED = { abajo: 'bajo', arriba: 'campana', izquierda: 'madera', derecha: 'pulso' };
  // LAS CADENAS: rebotes seguidos (cada uno a menos de pulso y medio del anterior) hacen frase.
  //   · tres en cadena → ACORDE: el acorde que suena, sostenido un compás;
  //   · las cuatro paredes en una misma cadena → VUELTA COMPLETA: un arpegio de campana que sube;
  //   · el mismo tramo dos veces seguidas → ECO: la nota rebota dos veces más, una octava arriba.
  const PULSOS_PARA_ENCADENAR = 1.5, PUNTOS_POR_ACORDE = 5, PUNTOS_POR_VUELTA_COMPLETA = 25;
  // LA RACHA: golpes seguidos a tiempo. SE VE (la estela se alarga y se vuelve dorada, la bola gana
  // un halo por cada cuatro golpes y lleva su cuenta encima), SE OYE (a cada nivel la nota trae una
  // voz más: la octava, luego las notas vecinas del acorde — quien lleva racha toca acordes) y SE
  // PIERDE: un golpe de verdad a destiempo la apaga con un golpe seco, y dos compases sin tocar la
  // enfrían (el aro que rodea la bola es lo que le queda). No la rompen ni el roce flojo ni el
  // rebote que sigue a un golpe bueno: con la inclinación nadie controla eso, y castigarlo sería azar.
  const GOLPES_POR_NIVEL_DE_RACHA = 4, NIVEL_MAXIMO_DE_RACHA = 3, RACHA_QUE_DUELE_PERDER = 3;
  const COMPASES_QUE_AGUANTA_LA_RACHA = 2, FUERZA_DE_UN_GOLPE_DE_VERDAD = 0.2, PULSOS_DE_REBOTE_PERDONADO = 0.6;
  const CARGA_DE_MAS_POR_NIVEL_DE_RACHA = 0.2;
  const ESTELA_SIN_RACHA = 16, ESTELA_POR_GOLPE_DE_RACHA = 3, ESTELA_MAXIMA = 64;

  // LAS PUERTAS: hay una por cada OTRA canción, del color de su género: la tabla no es un escalón de
  // una escalera sino una sala con salidas, y se elige adónde ir según qué pared se rompe. Cada golpe
  // agrieta la puerta; el que cae con el pulso, el doble. Abierta, la bola sale por ella y entra en
  // la tabla de esa canción. Cuantas más puertas se han cruzado, más aguantan.
  const AGUANTE_DE_PUERTA = 8, AGUANTE_MAS_POR_PUERTA_CRUZADA = 1, AGUANTE_MAXIMO = 16;
  // Con diez canciones no caben nueve puertas legibles: cada tabla abre cuatro, una por pared — la
  // de la canción siguiente, la de la anterior y dos más que elige la huella. Se recorre como un mapa.
  const PUERTAS_POR_TABLA = 4;
  // LA PUERTA DE LA SOMBRA (2026-10-01, a petición: «pasar por un portal de un juego a otro»). Una
  // quinta puerta que no lleva a otra canción sino al otro juego: se abre a golpes como las demás y,
  // al salir por ella, la misma canción sigue sonando y se juega a la sombra (JuegosRavero: dos
  // juegos, una partida), con los puntos puestos.
  const COLOR_DE_LA_PUERTA_A_OTRO_JUEGO = '#b99bff';
  // LA OTRA SALA: una puerta agrietada deja oír la canción del otro lado, como el club de al lado a
  // través de la pared — en su estado «calma» (armonía y bajo, filtro cerrado, SIN batería: dos
  // bombos a tempos distintos serían un choque de trenes). Se oye más cuanto más rota la puerta y
  // más cerca la bola.
  const VOLUMEN_DE_LA_OTRA_SALA = 0.55, ALCANCE_DE_LA_OTRA_SALA = 340;

  // EL HOYO: un cuenco en la tabla. Mientras la bola descansa dentro, el compás que suena se repite
  // (las capas y el reloj dan vueltas en él); al sacarla, la canción sigue desde ahí. Tira de la bola
  // hacia su centro lo justo para que se quede si no se inclina la tabla, y una bola que lo cruza
  // deprisa no lo dispara.
  const RADIO_DEL_HOYO = 44, TIRON_DEL_HOYO = 520, FRENO_DEL_HOYO = 2.5, VELOCIDAD_PARA_CAER_AL_HOYO = 420;
  // LA SEGUNDA BOLA: se suelta con un toque desde donde está la primera y rebota sola, sin rozamiento
  // ni inclinación, tocando flojo cada tramo que pisa: un arpegio del acorde mientras la primera
  // mezcla. Va a la velocidad de la canción (cruza la tabla en dos pulsos) y dura ocho compases. No
  // agrieta puertas ni dispara postes: si lo hiciera, la tabla se tocaría sola.
  const COMPASES_DE_LA_SEGUNDA_BOLA = 8, PULSOS_PARA_CRUZAR_LA_TABLA = 2, RADIO_DE_LA_SEGUNDA_BOLA = 8;
  // LA MEMORIA: lo que toca la bola vuelve cuatro compases después, tres veces y cada vez más flojo,
  // como un eco larguísimo. No se guarda la NOTA sino el TRAMO: al volver suena con el acorde de ese
  // momento, así que tampoco el eco desafina.
  const PASOS_DE_MEMORIA = 64, VUELTAS_QUE_RECUERDA = 3, NOTAS_QUE_RECUERDA = 40, ECOS_POR_PASO = 3;
  const VOLUMEN_DEL_ECO = [0.5, 0.34, 0.22];

  // EL DROP: la tensión que crece y se suelta. Los golpes cargan la tabla (a tiempo, mucho más) y
  // la carga se escapa despacio si no se toca. Llena, la música se CIERRA (filtro abajo, un subidón
  // de ruido por compás, el móvil vibra con el pulso) y hay cuatro compases para soltarla sacudiendo
  // el móvil: entonces entra todo de golpe y durante ocho compases cada golpe vale doble y las
  // puertas se agrietan el doble. Si no se suelta a tiempo, se escapa.
  const CARGA_POR_GOLPE_A_TIEMPO = 0.11, CARGA_POR_GOLPE = 0.05, CARGA_QUE_SE_ESCAPA_POR_SEGUNDO = 0.012;
  const COMPASES_PARA_SOLTARLA = 4, COMPASES_DE_DROP = 8, CARGA_QUE_QUEDA_SI_SE_ESCAPA = 0.4;
  // LAS PUERTAS SE CURAN: una puerta que se deja de golpear se va cerrando (y la otra sala, apagando).
  // Abrirla pide insistir; una ya abierta no se cierra.
  const SEGUNDOS_SIN_GOLPES_PARA_CURARSE = 4, SEGUNDOS_POR_PUNTO_DE_CURA = 2.5;

  // EL MOMENTO DORADO: los cuatro últimos compases de cada vuelta del bucle, donde la canción remata
  // y da la vuelta, las paredes se ponen doradas y cada nota vale el triple (y carga más el drop).
  // Vuelve cada dieciséis compases: se ve venir, y eso es lo que lo hace emocionante.
  const COMPASES_DORADOS = 4, PUNTOS_DORADOS = 3, CARGA_DORADA = 1.5;
  // EL INTRUSO: cada minuto y pico entra una bola oscura que va a CERRAR la puerta más agrietada y a
  // COMERSE los ecos de la pared por la que pasa. Se echa a golpes (tres, y con fuerza); si no, se
  // va sola a los dieciséis compases. Echarlo da puntos y carga. No entra con la tabla cargada ni
  // en el drop: son momentos del jugador.
  const RADIO_DEL_INTRUSO = 15, VELOCIDAD_DEL_INTRUSO = 110, VIDAS_DEL_INTRUSO = 3, COMPASES_DEL_INTRUSO = 16;
  const SEGUNDOS_HASTA_EL_PRIMER_INTRUSO = 45, SEGUNDOS_ENTRE_INTRUSOS = [50, 80];
  const CHOQUE_QUE_LE_DUELE = 260, CURA_DEL_INTRUSO_POR_SEGUNDO = 1.2, ALCANCE_DEL_INTRUSO = 70;
  const PUNTOS_POR_ECHARLO = 25, CARGA_POR_ECHARLO = 0.25;

  const ACTIVIDAD_DE_TENSION = 0.1, ACTIVIDAD_DE_COMBATE = 0.4;
  const NOMBRE_DE_ESTADO = { calma: 'quieta: la música se aleja', tension: 'rodando', combate: 'a toda velocidad' };

  const bola = { x: centroX, y: centroY, vx: 0, vy: 0, r: RADIO_DE_BOLA };
  const estela = [];
  const inclinacion = MovilRavero.crearInclinacion();
  let carga = 0;                       // de 0 a 1: lo cargada que está la tabla
  let cargadaHasta = null;             // llena: hasta cuándo (tiempo del audio) se puede soltar
  let dropDesde = 0, dropHasta = 0;    // el drop, en tiempo del audio
  let destello = 0, ultimoCompasDeTension = -1, ultimoPulsoDeTension = -1;
  const teclas = new Set();
  const inclinacionDeTeclado = { x: 0, y: 0 };
  let inclinacionActual = { x: 0, y: 0 };
  let pilotoDeInclinacion = null;      // para las pruebas: una inclinación mandada desde fuera
  let dedo = null;
  let tramos = [], postes = [], tema = EscenariosRavero.temaDe('');
  let superficieDeLaTabla = null;      // el suelo entero pintado UNA vez por tabla (degradado, fieltro, viñeta, cruz): un solo drawImage por fotograma
  let sombreadoDeBola = null, sombreadoDePoste = null;   // degradados de esfera, centrados en el origen: se pintan con translate
  let capasDeLaCancion = [], nivelEnviado = {};
  let transito = null;                 // la bola ha salido por una puerta: { tramo, aLoLargo }
  let estado = 'calma', actividad = 0;
  let puntos = 0, notas = 0, racha = 0, puertasCruzadas = 0;
  let instrumento = null;              // el instrumento del jugador (uno para toda la partida: el contexto de audio no cambia)
  let cadena = { golpes: [], hasta: 0, acordeHecho: false, vueltaHecha: false };
  const PREMIO_DEL_SOLO = 60;          // un solo perfecto, en los puntos de este juego
  let soloDado = false;                // el solo de batería: uno por canción, con la primera vuelta completa
  let mejorRacha = 0, vueltasCompletas = 0;   // para el resumen de la pausa
  let rachaCaducaEn = 0, ultimoGolpeATiempoEn = -Infinity;   // en tiempo del audio
  let apagon = 0;                      // la bola se queda a oscuras un instante al perder la racha
  let avisos = [];                     // rótulos pequeños que suben desde la bola: { x, y, texto, color, vida }
  let llegando = null;                 // tras cruzar una puerta, la bola espera a que la canción nueva SUENE: { pared, aLoLargo, hasta }
  let eraDorado = false;
  let intruso = null;                  // { x, y, vx, vy, vidas, seVaEn, comeEn, intocableHasta }
  let proximoIntrusoEn = SEGUNDOS_HASTA_EL_PRIMER_INTRUSO;
  let otraSala = null;                 // la canción que se oye por una grieta: { indice, musica, volumenEnviado }
  let segundosJugando = 0;
  let hoyo = { x: centroX, y: centroY };
  let segundaBola = null;              // { x, y, vx, vy, naceEn, caducaEn } en tiempo del audio
  let memoria = [];                    // { pasoEnCiclo, indiceDeTramo, fuerza, vueltasQueQuedan }
  let ultimoPasoOido = -1;

  const acotar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));
  const limiteDe = (nombreDePared) => campo[nombreDePared];
  const grietaDe = (puerta) => (puerta.abierta ? 1 : 1 - Math.max(0, puerta.aguante) / puerta.resistencia);

  // La tabla de esta canción: sus colores, sus tramos y dónde caen las puertas (siempre en el mismo
  // sitio para la misma canción: la huella siembra el azar).
  function montarTabla(partida) {
    const nivel = partida.niveles.nivel;
    const musica = partida.musica;
    tema = EscenariosRavero.temaDe(nivel.genero);
    superficieDeLaTabla = null;
    capasDeLaCancion = Object.keys(musica.manifiesto.capas);
    nivelEnviado = {};
    tramos = [];
    for (const [nombreDePared, pared] of Object.entries(PAREDES)) {
      const desde = (pared.eje === 'y' ? campo.izquierda : campo.arriba) + RADIO_DE_POSTE;
      const hasta = (pared.eje === 'y' ? campo.derecha : campo.abajo) - RADIO_DE_POSTE;
      const largo = (hasta - desde) / pared.tramos;
      for (let indice = 0; indice < pared.tramos; indice += 1) {
        // En las paredes de los lados la nota sube de abajo arriba (la y del lienzo crece hacia abajo).
        const grado = pared.eje === 'x' ? pared.tramos - 1 - indice : indice;
        tramos.push({ pared: nombreDePared, desde: desde + indice * largo, hasta: desde + (indice + 1) * largo, grado, brillo: 0, calladoHasta: 0, puerta: null });
      }
    }
    const azar = EscenariosRavero.azarSembrado((musica.partitura && musica.partitura.huella) || nivel.genero);
    const aguante = Math.min(AGUANTE_MAXIMO, AGUANTE_DE_PUERTA + AGUANTE_MAS_POR_PUERTA_CRUZADA * puertasCruzadas);
    // Cada puerta en una pared distinta mientras queden paredes: se ve de un vistazo adónde lleva cada lado.
    const paredesBarajadas = Object.keys(PAREDES);
    for (let posicion = paredesBarajadas.length - 1; posicion > 0; posicion -= 1) {
      const otraPosicion = Math.floor(azar() * (posicion + 1));
      [paredesBarajadas[posicion], paredesBarajadas[otraPosicion]] = [paredesBarajadas[otraPosicion], paredesBarajadas[posicion]];
    }
    const niveles = partida.niveles.niveles, actual = partida.cancion;
    const destinos = [];
    const anadirDestino = (indice) => { if (indice !== actual && !destinos.includes(indice) && destinos.length < PUERTAS_POR_TABLA) destinos.push(indice); };
    anadirDestino((actual + 1) % niveles.length);
    anadirDestino((actual + niveles.length - 1) % niveles.length);
    const otrasCanciones = niveles.map((_nivel, indice) => indice);
    for (let posicion = otrasCanciones.length - 1; posicion > 0; posicion -= 1) {
      const otraPosicion = Math.floor(azar() * (posicion + 1));
      [otrasCanciones[posicion], otrasCanciones[otraPosicion]] = [otrasCanciones[otraPosicion], otrasCanciones[posicion]];
    }
    otrasCanciones.forEach(anadirDestino);
    let puertasPuestas = 0;
    destinos.forEach((indice) => {
      const nivelDeAlla = niveles[indice];
      const paredDeLaPuerta = paredesBarajadas[puertasPuestas % paredesBarajadas.length];
      const candidatos = tramos.filter((tramo) => tramo.pared === paredDeLaPuerta && !tramo.puerta);
      const elegido = candidatos[Math.floor(azar() * candidatos.length)];
      elegido.puerta = { indice, nombre: nivelDeAlla.nombre, color: EscenariosRavero.temaDe(nivelDeAlla.genero).acento, aguante, resistencia: aguante, abierta: false, ultimoGolpe: -Infinity };
      puertasPuestas += 1;
    });
    const otroJuego = partida.destinoDelPortal();
    if (otroJuego) {
      const candidatos = tramos.filter((tramo) => tramo.pared === paredesBarajadas[puertasPuestas % paredesBarajadas.length] && !tramo.puerta);
      candidatos[Math.floor(azar() * candidatos.length)].puerta = { mundo: otroJuego.clave, indice: -1, nombre: `${otroJuego.icono} ${otroJuego.nombre}`, color: COLOR_DE_LA_PUERTA_A_OTRO_JUEGO, aguante, resistencia: aguante, abierta: false, ultimoGolpe: -Infinity };
    }
    // El hoyo, a medio camino entre el centro y las paredes (en el centro taparía la zona de todo).
    const rumboDelHoyo = azar() * Math.PI * 2;
    hoyo = { x: centroX + Math.cos(rumboDelHoyo) * medioAncho * 0.52, y: centroY + Math.sin(rumboDelHoyo) * medioAlto * 0.52 };
    segundaBola = null; memoria = []; ultimoPasoOido = -1;
    postes = ESQUINAS.map((esquina) => ({
      ...esquina,
      x: esquina.lado[0] < 0 ? campo.izquierda : campo.derecha,
      y: esquina.lado[1] < 0 ? campo.arriba : campo.abajo,
      haySuCapa: capasDeLaCancion.includes(esquina.capa),
      nivel: 1, brillo: 0, libreEn: 0,
    }));
  }

  // Cuánto suena la capa de una esquina con la bola en (u, v), las dos de −1 a 1 desde el centro.
  // Manda el eje en que la bola está MÁS lejos de esa esquina: por eso en mitad de un lado suenan
  // enteras las dos capas de ese lado y callan las de enfrente.
  function nivelDeEsquina(esquina, u, v) {
    const haciaSuEsquina = Math.min(u * esquina.lado[0], v * esquina.lado[1]);
    return acotar(1 + (haciaSuEsquina + ZONA_DE_TODO) / (1 - ZONA_DE_TODO), 0, 1);
  }

  function mezclarSegunLaBola(musica) {
    const u = (bola.x - centroX) / medioAncho, v = (bola.y - centroY) / medioAlto;
    for (const poste of postes) {
      poste.nivel = nivelDeEsquina(poste, u, v);
      if (!poste.haySuCapa) continue;
      const enviado = nivelEnviado[poste.capa];
      const esExtremo = poste.nivel === 0 || poste.nivel === 1;
      if (enviado !== undefined && Math.abs(poste.nivel - enviado) < CAMBIO_DE_CAPA_QUE_SE_ENVIA && !(esExtremo && enviado !== poste.nivel)) continue;
      musica.fijarCapa(poste.capa, poste.nivel);
      nivelEnviado[poste.capa] = poste.nivel;
    }
  }

  // La nota de un tramo: la fundamental es lo que toca el bajo ahora; encima, terceras de la escala.
  function notaDeTramo(musica, tramo) {
    const partitura = musica.partitura || {};
    const intervalos = ESCALAS[partitura.escala] || ESCALAS.minor;
    const tonica = Number.isFinite(partitura.raiz) ? partitura.raiz : 57;
    const notaDelBajo = bajoQueSuena(musica);
    const distanciaALaTonica = (((notaDelBajo === null ? tonica : notaDelBajo) - tonica) % 12 + 12) % 12;
    let gradoDeLaFundamental = 0;
    intervalos.forEach((intervalo, grado) => { if (Math.abs(intervalo - distanciaALaTonica) < Math.abs(intervalos[gradoDeLaFundamental] - distanciaALaTonica)) gradoDeLaFundamental = grado; });
    // Tramos 0, 1, 2 = fundamental, tercera y quinta; 3, 4, 5 = las mismas una octava arriba.
    const escalon = gradoDeLaFundamental + (tramo.grado % 3) * 2 + Math.floor(tramo.grado / 3) * intervalos.length;
    const semitonos = intervalos[escalon % intervalos.length] + 12 * Math.floor(escalon / intervalos.length) - intervalos[gradoDeLaFundamental];
    const fundamental = 55 + ((tonica + intervalos[gradoDeLaFundamental] - 55) % 12 + 12) % 12;
    return fundamental + semitonos + PAREDES[tramo.pared].octava;
  }

  const tramoEn = (nombreDePared, aLoLargo) => tramos.find((tramo) => tramo.pared === nombreDePared && aLoLargo >= tramo.desde && aLoLargo < tramo.hasta) || null;
  const puntoDeTramo = (tramo, aLoLargo) => (PAREDES[tramo.pared].eje === 'y' ? { x: aLoLargo, y: limiteDe(tramo.pared) } : { x: limiteDe(tramo.pared), y: aLoLargo });

  // El paso (semicorchea) en que va la canción, contando las vueltas del bucle.
  function pasoDeLaCancion(musica) {
    const reloj = musica.tiempoEnBucle();
    return reloj.vuelta * Math.round(reloj.segundosDelBucle / reloj.segundosPorPaso) + reloj.paso;
  }

  // Una nota por tramo y semicorchea, la toque quien la toque (bola, segunda bola o memoria): la nota
  // entra cuantizada y hasta entonces el tramo calla. Devuelve si ha sonado.
  function instrumentoDe(musica) {
    if (!instrumento) instrumento = InstrumentoRavero.crear(musica.contexto, { tempo: musica.manifiesto.tempo });
    return instrumento;
  }
  // El siguiente límite de la rejilla de la canción (semicorchea, pulso…) en tiempo del audio.
  function siguienteLimite(musica, unidad) {
    const { segundos } = musica.tiempoEnBucle();
    return musica.contexto.currentTime + (unidad - (segundos % unidad));
  }

  // Devuelve cuándo va a sonar (en tiempo del audio) o false si el tramo aún estaba callado.
  function sonarTramo(tramo, musica, fuerza, volumen) {
    if (musica.contexto.currentTime < tramo.calladoHasta) return false;
    const { segundosPorPaso } = musica.tiempoEnBucle();
    const momento = siguienteLimite(musica, segundosPorPaso);
    instrumentoDe(musica).tocar(TIMBRE_DE_PARED[tramo.pared], notaDeTramo(musica, tramo), { en: momento, velocidad: volumen, duracion: segundosPorPaso * (2 + 5 * fuerza) });
    tramo.calladoHasta = momento;
    return momento;
  }

  function encadenar(tramo, momento, partida) {
    const musica = partida.musica, ahora = musica.contexto.currentTime, pulso = segundosDeCompas(musica) / 4;
    if (ahora > cadena.hasta) cadena = { golpes: [], hasta: 0, acordeHecho: false, vueltaHecha: false };
    const anterior = cadena.golpes[cadena.golpes.length - 1];
    cadena.golpes.push(tramo);
    cadena.hasta = ahora + PULSOS_PARA_ENCADENAR * pulso;
    const elInstrumento = instrumentoDe(musica), nota = notaDeTramo(musica, tramo);
    if (anterior === tramo) {
      elInstrumento.tocar(TIMBRE_DE_PARED[tramo.pared], nota + 12, { en: momento + pulso / 2, velocidad: 0.35, duracion: 0.3 });
      elInstrumento.tocar(TIMBRE_DE_PARED[tramo.pared], nota + 12, { en: momento + pulso, velocidad: 0.2, duracion: 0.3 });
      avisar('eco', tema.secundario);
    }
    if (cadena.golpes.length === 3 && !cadena.acordeHecho) {
      cadena.acordeHecho = true;
      const acorde = [0, 1, 2].map((grado) => notaDeTramo(musica, { pared: 'izquierda', grado }));
      elInstrumento.acorde('colchon', [acorde[0] - 12, ...acorde], { en: siguienteLimite(musica, pulso), duracion: segundosDeCompas(musica), velocidad: 0.9 });
      puntos += PUNTOS_POR_ACORDE;
      avisar('¡acorde!', tema.moneda);
    }
    if (new Set(cadena.golpes.map((golpe) => golpe.pared)).size === 4 && !cadena.vueltaHecha) {
      cadena.vueltaHecha = true;
      vueltasCompletas += 1;
      if (!soloDado && partida.pedirSolo(PREMIO_DEL_SOLO)) soloDado = true;
      const subida = [0, 1, 2, 3, 4, 5].map((grado) => notaDeTramo(musica, { pared: 'arriba', grado }));
      elInstrumento.arpegio('campana', [...subida, subida[3] + 12], { en: siguienteLimite(musica, pulso / 4), paso: pulso / 4, velocidad: 0.8, duracion: 0.7 });
      puntos += PUNTOS_POR_VUELTA_COMPLETA * (enMomentoDorado(musica) ? PUNTOS_DORADOS : 1);
      destello = Math.max(destello, 0.35);
      MovilRavero.vibrar([20, 30, 20, 30, 60]);
      partida.particulas.emitir(bola.x, bola.y, tema.moneda, 30, 4);
      partida.rotulo('¡Vuelta completa!', 'las cuatro paredes en una cadena', 1100);
    }
  }

  function recordar(tramo, fuerza, musica) {
    const pasoEnCiclo = (pasoDeLaCancion(musica) + 1) % PASOS_DE_MEMORIA;   // la nota entra en la semicorchea siguiente
    const indiceDeTramo = tramos.indexOf(tramo);
    const yaEstaba = memoria.find((recuerdo) => recuerdo.pasoEnCiclo === pasoEnCiclo && recuerdo.indiceDeTramo === indiceDeTramo);
    if (yaEstaba) { yaEstaba.fuerza = fuerza; yaEstaba.vueltasQueQuedan = VUELTAS_QUE_RECUERDA; return; }
    memoria.push({ pasoEnCiclo, indiceDeTramo, fuerza, vueltasQueQuedan: VUELTAS_QUE_RECUERDA });
    if (memoria.length > NOTAS_QUE_RECUERDA) memoria.shift();
  }

  // Una vez por semicorchea: lo recordado para la semicorchea que ENTRA se manda ahora (entra cuantizado).
  function tocarLaMemoria(musica) {
    const paso = pasoDeLaCancion(musica);
    if (paso === ultimoPasoOido) return;
    ultimoPasoOido = paso;
    const pasoQueEntra = (paso + 1) % PASOS_DE_MEMORIA;
    let ecosEnEstePaso = 0;
    for (const recuerdo of memoria) {
      if (recuerdo.pasoEnCiclo !== pasoQueEntra) continue;
      const vuelta = VUELTAS_QUE_RECUERDA - recuerdo.vueltasQueQuedan;
      recuerdo.vueltasQueQuedan -= 1;
      const tramo = tramos[recuerdo.indiceDeTramo];
      if (!tramo || ecosEnEstePaso >= ECOS_POR_PASO) continue;
      if (!sonarTramo(tramo, musica, recuerdo.fuerza * 0.5, VOLUMEN_DEL_ECO[vuelta] * (0.6 + 0.4 * recuerdo.fuerza))) continue;
      tramo.brillo = Math.max(tramo.brillo, 0.4 - 0.1 * vuelta);   // la pared se enciende sola: se ve el eco
      ecosEnEstePaso += 1;
    }
    memoria = memoria.filter((recuerdo) => recuerdo.vueltasQueQuedan > 0);
  }

  function soltarSegundaBola(partida) {
    if (partida.fase !== 'jugando' || transito) return;
    const musica = partida.musica;
    const { segundosPorPaso } = musica.tiempoEnBucle();
    const rapidez = (medioAncho * 2) / (segundosPorPaso * 4 * PULSOS_PARA_CRUZAR_LA_TABLA);
    // Sale hacia donde va la primera; si está quieta, en diagonal. Nunca casi recta: una bola que va
    // y viene entre dos paredes repetiría siempre las mismas dos notas.
    const enMarcha = Math.hypot(bola.vx, bola.vy) > 60;
    let rumboX = enMarcha ? bola.vx : (Math.random() < 0.5 ? -1 : 1), rumboY = enMarcha ? bola.vy : (Math.random() < 0.5 ? -1 : 1);
    const largoDelRumbo = Math.hypot(rumboX, rumboY);
    rumboX /= largoDelRumbo; rumboY /= largoDelRumbo;
    if (Math.abs(rumboX) < 0.35) rumboX = rumboX < 0 ? -0.35 : 0.35;
    if (Math.abs(rumboY) < 0.35) rumboY = rumboY < 0 ? -0.35 : 0.35;
    const largoCorregido = Math.hypot(rumboX, rumboY);
    const ahora = musica.contexto.currentTime;
    segundaBola = { x: bola.x, y: bola.y, vx: (rumboX / largoCorregido) * rapidez, vy: (rumboY / largoCorregido) * rapidez, naceEn: ahora, caducaEn: ahora + COMPASES_DE_LA_SEGUNDA_BOLA * 16 * segundosPorPaso };
    MovilRavero.vibrar(20);
    partida.particulas.emitir(bola.x, bola.y, tema.moneda, 10, 2);
  }

  function moverSegundaBola(dt, partida) {
    if (!segundaBola) return;
    const musica = partida.musica, radio = RADIO_DE_LA_SEGUNDA_BOLA;
    if (musica.contexto.currentTime >= segundaBola.caducaEn) {
      partida.particulas.emitir(segundaBola.x, segundaBola.y, tema.moneda, 14, 2);
      segundaBola = null;
      return;
    }
    segundaBola.x += segundaBola.vx * dt; segundaBola.y += segundaBola.vy * dt;
    for (const poste of postes) {
      const dx = segundaBola.x - poste.x, dy = segundaBola.y - poste.y, distancia = Math.hypot(dx, dy) || 1, minimo = RADIO_DE_POSTE + radio;
      if (distancia >= minimo) continue;
      const nx = dx / distancia, ny = dy / distancia, haciaElPoste = -(segundaBola.vx * nx + segundaBola.vy * ny);
      segundaBola.x = poste.x + nx * minimo; segundaBola.y = poste.y + ny * minimo;
      if (haciaElPoste > 0) { segundaBola.vx += 2 * haciaElPoste * nx; segundaBola.vy += 2 * haciaElPoste * ny; }
    }
    for (const [nombreDePared, pared] of Object.entries(PAREDES)) {
      const tope = limiteDe(nombreDePared) - pared.signo * radio;
      if ((segundaBola[pared.eje] - tope) * pared.signo <= 0) continue;
      segundaBola[pared.eje] = tope;
      const velocidad = pared.eje === 'x' ? 'vx' : 'vy';
      if (segundaBola[velocidad] * pared.signo <= 0) continue;
      segundaBola[velocidad] = -segundaBola[velocidad];
      const aLoLargo = pared.eje === 'x' ? segundaBola.y : segundaBola.x;
      const tramo = tramoEn(nombreDePared, aLoLargo);
      if (!tramo || !sonarTramo(tramo, musica, 0.2, 0.42)) continue;
      notas += 1;
      tramo.brillo = Math.max(tramo.brillo, 0.45);
      const punto = puntoDeTramo(tramo, aLoLargo);
      partida.particulas.emitir(punto.x, punto.y, tema.moneda, 4, 1.5);
    }
  }

  // El hoyo tira de la bola y, si descansa dentro, repite el compás. Devuelve si la bola está dentro.
  function atenderAlHoyo(dt, partida) {
    const musica = partida.musica;
    const dx = hoyo.x - bola.x, dy = hoyo.y - bola.y, distancia = Math.hypot(dx, dy);
    const dentro = distancia < RADIO_DEL_HOYO;
    if (dentro) {
      const freno = Math.exp(-FRENO_DEL_HOYO * dt);
      bola.vx = (bola.vx + (dx / RADIO_DEL_HOYO) * TIRON_DEL_HOYO * dt) * freno;
      bola.vy = (bola.vy + (dy / RADIO_DEL_HOYO) * TIRON_DEL_HOYO * dt) * freno;
    }
    if (!dentro) { if (musica.repitiendo) musica.repetir(null); return false; }
    // repetir() puede decir que ahora no (pegado al final del bucle): se vuelve a pedir al fotograma siguiente.
    if (!musica.repitiendo && !partida.cambiando && Math.hypot(bola.vx, bola.vy) < VELOCIDAD_PARA_CAER_AL_HOYO && musica.repetir(1)) MovilRavero.vibrar([20, 60, 20]);
    return true;
  }

  const enDrop = (musica) => musica.contexto.currentTime < dropHasta;
  const segundosDeCompas = (musica) => musica.tiempoEnBucle().segundosPorPaso * 16;

  // La tabla está llena: la música se cierra y empieza la cuenta para soltarla.
  function cargarDelTodo(partida) {
    const musica = partida.musica;
    carga = 1;
    cargadaHasta = musica.contexto.currentTime + COMPASES_PARA_SOLTARLA * segundosDeCompas(musica);
    ultimoCompasDeTension = -1; ultimoPulsoDeTension = -1;
    MovilRavero.vibrar([30, 50, 30, 50, 30]);
    partida.rotulo('¡Cargada!', JuegosRavero.esTactil() ? 'sacude el móvil para soltarla' : 'espacio para soltarla', 1500);
  }

  // Mientras está llena: un subidón por compás, un toque de vibración por pulso y, si se acaba el plazo, se escapa.
  function mantenerLaTension(partida) {
    const musica = partida.musica;
    if (musica.contexto.currentTime > cargadaHasta) {
      cargadaHasta = null; carga = CARGA_QUE_QUEDA_SI_SE_ESCAPA;
      musica.efecto('corte');
      partida.rotulo('Se escapó', 'hay que soltarla antes', 1300);
      return;
    }
    const { compas, tiempo } = musica.pulso();
    if (compas !== ultimoCompasDeTension) { ultimoCompasDeTension = compas; musica.efecto('subidon', { ya: true }); }
    if (tiempo !== ultimoPulsoDeTension) { ultimoPulsoDeTension = tiempo; MovilRavero.vibrar(18); }
  }

  function soltarElDrop(partida) {
    if (partida.fase !== 'jugando' || cargadaHasta === null || transito) return;
    const musica = partida.musica, ahora = musica.contexto.currentTime;
    cargadaHasta = null; carga = 0;
    dropDesde = ahora; dropHasta = ahora + COMPASES_DE_DROP * segundosDeCompas(musica);
    // Todo de golpe: las cuatro capas enteras y el filtro abierto YA (el estado solo entraría en el
    // compás siguiente; la «subida» lo abre en este pulso y, como el estado ya es combate, no lo vuelve a cerrar).
    for (const poste of postes) { if (poste.haySuCapa) { musica.fijarCapa(poste.capa, 1); nivelEnviado[poste.capa] = 1; } poste.nivel = 1; }
    estado = 'combate';
    musica.estado('combate', { compases: 0 });
    musica.efecto('subida', { ya: true });
    musica.efecto('impacto', { ya: true });
    destello = 1;
    partida.sacudir(20);
    MovilRavero.vibrar([90, 40, 160]);
    partida.particulas.emitir(bola.x, bola.y, tema.moneda, 60, 6); partida.efectos.destello(tema.moneda, 0.8); partida.efectos.onda(bola.x, bola.y, tema.moneda, 220);
    partida.rotulo('¡DROP!', 'ocho compases: todo vale doble', 1500);
  }

  function curarPuertas(dt) {
    for (const tramo of tramos) {
      const puerta = tramo.puerta;
      if (!puerta || puerta.abierta || puerta.aguante >= puerta.resistencia || segundosJugando - puerta.ultimoGolpe < SEGUNDOS_SIN_GOLPES_PARA_CURARSE) continue;
      puerta.aguante = Math.min(puerta.resistencia, puerta.aguante + dt / SEGUNDOS_POR_PUNTO_DE_CURA);
    }
  }

  const nivelDeRacha = () => Math.min(NIVEL_MAXIMO_DE_RACHA, Math.floor(racha / GOLPES_POR_NIVEL_DE_RACHA));
  const avisar = (texto, tono) => { avisos.push({ x: bola.x, y: bola.y - bola.r - 14, texto, color: tono, vida: 1 }); if (avisos.length > 6) avisos.shift(); };

  // Un golpe sordo, sin nota: lo contrario de lo que suena cuando se acierta.
  function golpeSeco(musica) {
    const contexto = musica.contexto, ahora = contexto.currentTime;
    const tono = contexto.createOscillator(), nivel = contexto.createGain();
    tono.type = 'triangle';
    tono.frequency.setValueAtTime(190, ahora);
    tono.frequency.exponentialRampToValueAtTime(60, ahora + 0.09);
    nivel.gain.setValueAtTime(0.0001, ahora);
    nivel.gain.exponentialRampToValueAtTime(0.3, ahora + 0.004);
    nivel.gain.exponentialRampToValueAtTime(0.0001, ahora + 0.12);
    tono.connect(nivel); nivel.connect(RaveroAdaptativo.salidaDe(musica.contexto));   // no la de la canción, que entra fundiendo
    tono.start(ahora); tono.stop(ahora + 0.15);
  }

  function sumarARacha(tramo, fuerza, partida) {
    const musica = partida.musica, ahora = musica.contexto.currentTime;
    racha += 1;
    mejorRacha = Math.max(mejorRacha, racha);
    ultimoGolpeATiempoEn = ahora;
    rachaCaducaEn = ahora + COMPASES_QUE_AGUANTA_LA_RACHA * segundosDeCompas(musica);
    const nivel = nivelDeRacha();
    // Las voces que trae la racha entran en la misma semicorchea que la nota (todas van cuantizadas).
    const { segundosPorPaso } = musica.tiempoEnBucle();
    const momentoDeLaNota = siguienteLimite(musica, segundosPorPaso);
    const voz = (midi, volumen) => instrumentoDe(musica).tocar(TIMBRE_DE_PARED[tramo.pared], midi, { en: momentoDeLaNota, duracion: segundosPorPaso * (2 + 4 * fuerza), velocidad: volumen * (0.4 + 0.6 * fuerza) });
    if (nivel >= 1) voz(notaDeTramo(musica, tramo) + 12, 0.45);
    if (nivel >= 2) voz(notaDeTramo(musica, { pared: tramo.pared, grado: tramo.grado + 1 }), 0.45);
    if (nivel >= 3) voz(notaDeTramo(musica, { pared: tramo.pared, grado: tramo.grado + 2 }), 0.4);
    if (racha % GOLPES_POR_NIVEL_DE_RACHA === 0 && racha / GOLPES_POR_NIVEL_DE_RACHA <= NIVEL_MAXIMO_DE_RACHA) {
      avisar(['', 'racha: suena la octava', 'racha: suenan acordes', 'racha: acorde entero'][nivel], tema.moneda);
      MovilRavero.vibrar([25, 40, 25]);
      partida.particulas.emitir(bola.x, bola.y, tema.moneda, 18, 3);
    }
  }

  // Se pierde: por un golpe a destiempo o por enfriarse. Solo duele (golpe seco, estela rota, bola a
  // oscuras) si había algo que perder.
  function perderRacha(partida, motivo) {
    const perdida = racha;
    racha = 0;
    partida.voz.fallo();
    if (perdida < RACHA_QUE_DUELE_PERDER) return;
    golpeSeco(partida.musica);
    MovilRavero.vibrar([15, 50, 15]);
    for (const punto of estela) partida.particulas.emitir(punto.x, punto.y, tema.peligro, 1, 1.5);
    estela.length = 0;
    apagon = 1;
    avisar(`${motivo} · pierdes ×${perdida}`, tema.peligro);
  }

  function enMomentoDorado(musica) {
    const reloj = musica.tiempoEnBucle();
    return reloj.paso >= Math.round(reloj.segundosDelBucle / reloj.segundosPorPaso) - COMPASES_DORADOS * 16;
  }

  function sumarCarga(cuanto, partida) {
    if (cargadaHasta !== null || enDrop(partida.musica)) return;
    carga += cuanto;
    if (carga >= 1) cargarDelTodo(partida);
  }

  function llamarIntruso(partida) {
    const musica = partida.musica;
    // Entra por el centro de una pared cualquiera, hacia dentro.
    const pared = Object.keys(PAREDES)[Math.floor(Math.random() * 4)];
    const { eje, signo } = PAREDES[pared];
    const dentro = limiteDe(pared) - signo * (RADIO_DEL_INTRUSO + 4);
    intruso = {
      x: eje === 'x' ? dentro : centroX, y: eje === 'x' ? centroY : dentro,
      vx: eje === 'x' ? -signo * VELOCIDAD_DEL_INTRUSO : 0, vy: eje === 'y' ? -signo * VELOCIDAD_DEL_INTRUSO : 0,
      vidas: VIDAS_DEL_INTRUSO, seVaEn: musica.contexto.currentTime + COMPASES_DEL_INTRUSO * segundosDeCompas(musica), comeEn: segundosJugando + 1, intocableHasta: 0,
    };
    golpeSeco(musica);
    musica.efecto('barrido');
    MovilRavero.vibrar([60, 60, 60]);
    partida.rotulo('¡Un intruso!', 'cierra tus puertas y se come tus ecos: échalo a golpes', 1800);
  }

  function despedirIntruso(partida, expulsado) {
    const { x, y } = intruso;
    intruso = null;
    proximoIntrusoEn = segundosJugando + SEGUNDOS_ENTRE_INTRUSOS[0] + Math.random() * (SEGUNDOS_ENTRE_INTRUSOS[1] - SEGUNDOS_ENTRE_INTRUSOS[0]);
    if (!expulsado) { avisar('el intruso se fue', tema.linea); return; }
    puntos += PUNTOS_POR_ECHARLO;
    partida.musica.efecto('subida');
    partida.sacudir(14);
    MovilRavero.vibrar([40, 30, 120]);
    partida.particulas.emitir(x, y, tema.peligro, 40, 5); partida.efectos.destello(tema.peligro, 0.6); partida.efectos.onda(x, y, tema.peligro, 160);
    partida.rotulo('¡Fuera!', 'la tabla vuelve a ser tuya', 1300);
    sumarCarga(CARGA_POR_ECHARLO, partida);
  }

  function golpearIntruso(partida) {
    const musica = partida.musica;
    intruso.vidas -= 1;
    intruso.intocableHasta = segundosJugando + 0.4;
    // Un grave con la fundamental del acorde: el golpe suena a la canción, no a un error.
    instrumentoDe(musica).tocar('bajo', notaDeTramo(musica, { pared: 'abajo', grado: 0 }), { duracion: 0.35, velocidad: 0.9 });
    partida.sacudir(8);
    MovilRavero.vibrar(45);
    partida.particulas.emitir(intruso.x, intruso.y, tema.peligro, 14, 3);
    if (intruso.vidas <= 0) despedirIntruso(partida, true);
  }

  function moverIntruso(dt, partida) {
    const musica = partida.musica;
    if (!intruso) {
      if (segundosJugando >= proximoIntrusoEn && cargadaHasta === null && !enDrop(musica) && !partida.cambiando) llamarIntruso(partida);
      return;
    }
    if (musica.contexto.currentTime > intruso.seVaEn) { despedirIntruso(partida, false); return; }
    // Va a por la puerta más agrietada; si no hay, a por la pared con ecos; si tampoco, vaga.
    const medioDe = (tramo) => puntoDeTramo(tramo, (tramo.desde + tramo.hasta) / 2);
    const puertasRotas = tramos.filter((tramo) => tramo.puerta && !tramo.puerta.abierta && grietaDe(tramo.puerta) > 0.05);
    const puertaRota = puertasRotas.sort((una, otra) => grietaDe(otra.puerta) - grietaDe(una.puerta))[0];
    const tramoConEcos = memoria.length ? tramos[memoria[0].indiceDeTramo] : null;
    const destino = puertaRota ? medioDe(puertaRota) : tramoConEcos ? medioDe(tramoConEcos) : null;
    if (destino) {
      const dx = destino.x - intruso.x, dy = destino.y - intruso.y, distancia = Math.hypot(dx, dy) || 1;
      const giro = Math.min(1, dt * 2.5);
      intruso.vx += ((dx / distancia) * VELOCIDAD_DEL_INTRUSO - intruso.vx) * giro;
      intruso.vy += ((dy / distancia) * VELOCIDAD_DEL_INTRUSO - intruso.vy) * giro;
    }
    intruso.x += intruso.vx * dt; intruso.y += intruso.vy * dt;
    for (const [nombreDePared, pared] of Object.entries(PAREDES)) {
      const tope = limiteDe(nombreDePared) - pared.signo * RADIO_DEL_INTRUSO;
      if ((intruso[pared.eje] - tope) * pared.signo <= 0) continue;
      intruso[pared.eje] = tope;
      const velocidad = pared.eje === 'x' ? 'vx' : 'vy';
      if (intruso[velocidad] * pared.signo > 0 && !destino) intruso[velocidad] = -intruso[velocidad];   // vagando rebota; con destino se queda pegado
    }
    if (puertaRota && Math.hypot(intruso.x - medioDe(puertaRota).x, intruso.y - medioDe(puertaRota).y) < ALCANCE_DEL_INTRUSO * 0.7) {
      puertaRota.puerta.aguante = Math.min(puertaRota.puerta.resistencia, puertaRota.puerta.aguante + CURA_DEL_INTRUSO_POR_SEGUNDO * dt);
    }
    // Se come un eco cada medio segundo, de los tramos que tiene al lado.
    if (segundosJugando >= intruso.comeEn) {
      const cerca = memoria.findIndex((recuerdo) => { const tramo = tramos[recuerdo.indiceDeTramo]; if (!tramo) return false; const punto = medioDe(tramo); return Math.hypot(punto.x - intruso.x, punto.y - intruso.y) < ALCANCE_DEL_INTRUSO; });
      if (cerca >= 0) {
        const tramo = tramos[memoria[cerca].indiceDeTramo];
        memoria.splice(cerca, 1);
        tramo.brillo = 0;
        intruso.comeEn = segundosJugando + 0.5;
        partida.particulas.emitir(intruso.x, intruso.y, '#000000', 5, 1.5);
      }
    }
    // Contra la bola: choque de iguales (se cambian la velocidad a lo largo de la línea que los une).
    const dx = bola.x - intruso.x, dy = bola.y - intruso.y, distancia = Math.hypot(dx, dy) || 1, minimo = bola.r + RADIO_DEL_INTRUSO;
    if (distancia >= minimo || transito || llegando) return;
    const nx = dx / distancia, ny = dy / distancia;
    const solape = (minimo - distancia) / 2;
    bola.x += nx * solape; bola.y += ny * solape; intruso.x -= nx * solape; intruso.y -= ny * solape;
    const acercandose = (bola.vx - intruso.vx) * nx + (bola.vy - intruso.vy) * ny;
    if (acercandose >= 0) return;
    bola.vx -= acercandose * nx; bola.vy -= acercandose * ny;
    intruso.vx += acercandose * nx; intruso.vy += acercandose * ny;
    if (-acercandose > CHOQUE_QUE_LE_DUELE && segundosJugando >= intruso.intocableHasta) golpearIntruso(partida);
  }

  function golpear(tramo, velocidadNormal, aLoLargo, partida) {
    const musica = partida.musica;
    const fuerza = acotar((velocidadNormal - VELOCIDAD_MINIMA_DE_GOLPE) / (VELOCIDAD_DE_GOLPE_FUERTE - VELOCIDAD_MINIMA_DE_GOLPE), 0, 1);
    const punto = puntoDeTramo(tramo, aLoLargo);
    tramo.brillo = 0.5 + 0.5 * fuerza;
    MovilRavero.vibrar(12 + 30 * fuerza);
    if (fuerza > 0.75) partida.sacudir(5);
    // «A tiempo» se juzga con el pulso que se OYE (descontada la latencia calibrada del móvil).
    const { fase } = musica.pulso({ oido: true });
    const aTiempo = Math.min(fase, 1 - fase) < FRACCION_DE_PULSO_A_TIEMPO;
    const momento = sonarTramo(tramo, musica, fuerza, 0.4 + 0.6 * fuerza);
    if (!momento) return;
    recordar(tramo, fuerza, musica);
    encadenar(tramo, momento, partida);
    notas += 1;
    partida.voz.acierto();
    if (aTiempo) sumarARacha(tramo, fuerza, partida);
    else if (fuerza >= FUERZA_DE_UN_GOLPE_DE_VERDAD && musica.contexto.currentTime - ultimoGolpeATiempoEn > PULSOS_DE_REBOTE_PERDONADO * segundosDeCompas(musica) / 4) perderRacha(partida, 'a destiempo');
    const doble = enDrop(musica) ? 2 : 1;
    const dorado = enMomentoDorado(musica);
    puntos += (1 + (aTiempo ? 1 + Math.min(4, Math.floor(racha / 4)) : 0)) * doble * (dorado ? PUNTOS_DORADOS : 1);
    if (doble === 1 && cargadaHasta === null) {
      carga += (aTiempo ? CARGA_POR_GOLPE_A_TIEMPO * (1 + CARGA_DE_MAS_POR_NIVEL_DE_RACHA * nivelDeRacha()) : CARGA_POR_GOLPE) * (dorado ? CARGA_DORADA : 1);
      if (carga >= 1) cargarDelTodo(partida);
    }
    const puerta = tramo.puerta;
    if (puerta) asomarse(puerta, partida);
    partida.particulas.emitir(punto.x, punto.y, puerta ? puerta.color : aTiempo || dorado ? tema.moneda : tema.linea, 5 + Math.round(10 * fuerza) + (aTiempo ? 6 : 0), 2 + 2 * fuerza);
    if (!puerta || puerta.abierta) return;
    puerta.ultimoGolpe = segundosJugando;
    puerta.aguante -= (aTiempo ? 2 : 1) * doble;
    if (puerta.aguante > 0) return;
    puerta.abierta = true;
    musica.efecto('impacto', { ya: true });
    MovilRavero.vibrar([40, 40, 90]);
    partida.sacudir(12);
    partida.particulas.emitir(punto.x, punto.y, puerta.color, 40, 5); partida.efectos.onda(punto.x, punto.y, puerta.color, 180);
    partida.rotulo('Puerta abierta', `sal por ella: ${puerta.nombre}`, 1600);
  }

  // Golpear una puerta trae la canción del otro lado y la deja sonando en silencio: el volumen lo
  // pone mezclarLaOtraSala. Solo una a la vez (en memoria caben dos canciones): la última golpeada.
  function asomarse(puerta, partida) {
    if (puerta.mundo) return;            // al otro lado no hay otra canción: es esta misma, en otro juego
    if (partida.cambiando || (otraSala && otraSala.indice === puerta.indice)) return;
    if (otraSala && otraSala.musica) { otraSala.musica.volumen(0, 0.15); otraSala.musica.parar(0.2); }
    const pedida = { indice: puerta.indice, musica: null, volumenEnviado: 0 };
    otraSala = pedida;
    partida.preparar(puerta.indice).then((musicaDeAlla) => {
      // Mientras llegaba se ha golpeado otra puerta o ya se está cruzando: esta no se arranca.
      if (otraSala !== pedida || partida.cambiando || musicaDeAlla === partida.musica) return;
      musicaDeAlla.volumen(0, 0);
      musicaDeAlla.empezar('calma', { sinReanudar: true });
      pedida.musica = musicaDeAlla;
    }).catch(() => { if (otraSala === pedida) otraSala = null; });   // sin red: no se oye, y al golpear otra vez se reintenta
  }

  function mezclarLaOtraSala() {
    if (!otraSala || !otraSala.musica) return;
    const tramo = tramos.find((candidato) => candidato.puerta && candidato.puerta.indice === otraSala.indice);
    let volumen = 0;
    if (tramo) {
      const puntoDeLaPuerta = puntoDeTramo(tramo, (tramo.desde + tramo.hasta) / 2);
      const cercania = acotar(1 - Math.hypot(bola.x - puntoDeLaPuerta.x, bola.y - puntoDeLaPuerta.y) / ALCANCE_DE_LA_OTRA_SALA, 0, 1);
      volumen = VOLUMEN_DE_LA_OTRA_SALA * grietaDe(tramo.puerta) * cercania;
    }
    if (Math.abs(volumen - otraSala.volumenEnviado) < 0.02 && !(volumen === 0 && otraSala.volumenEnviado !== 0)) return;
    otraSala.musica.volumen(volumen, 0.12);
    otraSala.volumenEnviado = volumen;
  }

  // La bola ha salido por una puerta abierta: se cruza a esa canción y, cuando entra, otra tabla.
  function salirPor(tramo, aLoLargo, partida) {
    if (tramo.puerta.mundo) {
      // La puerta de la sombra: no cambia la canción, cambia el juego. Si no se puede (hay un cambio
      // de canción en marcha), la bola vuelve dentro.
      if (partida.cambiando || !partida.cruzarA(tramo.puerta.mundo)) volverADentro(tramo.pared, aLoLargo, false);
      return;
    }
    transito = { tramo, aLoLargo };
    partida.musica.repetir(null);
    segundaBola = null;
    // Desde aquí el volumen de la canción que entra lo lleva el cruce: no se le vuelve a tocar.
    if (otraSala && otraSala.musica && otraSala.indice !== tramo.puerta.indice) otraSala.musica.volumen(0, 0.2);
    partida.musica.efecto('barrido');
    const cruce = partida.saltarA(tramo.puerta.indice, estado);
    cruce.then((programado) => {
      if (programado || !transito) return;
      // La otra canción no ha llegado (sin red, o ya había un cambio en marcha): la bola vuelve.
      volverADentro(tramo.pared, aLoLargo, false);
      partida.rotulo('Aún no', 'esa canción no ha llegado: prueba otra vez', 1500);
    });
  }

  // Pone la bola justo dentro de una pared, moviéndose hacia el centro.
  function volverADentro(nombreDePared, aLoLargo, conservarRumbo) {
    const pared = PAREDES[nombreDePared];
    const dentro = limiteDe(nombreDePared) - pared.signo * (bola.r + 2);
    const rapidez = Math.max(260, Math.abs(pared.eje === 'x' ? bola.vx : bola.vy));
    if (pared.eje === 'x') { bola.x = dentro; bola.y = aLoLargo; bola.vx = -pared.signo * rapidez; if (!conservarRumbo) bola.vy = 0; }
    else { bola.y = dentro; bola.x = aLoLargo; bola.vy = -pared.signo * rapidez; if (!conservarRumbo) bola.vx = 0; }
    estela.length = 0;
    transito = null;
  }

  function leerInclinacion(dt) {
    const objetivoX = (teclas.has('ArrowRight') || teclas.has('d')) - (teclas.has('ArrowLeft') || teclas.has('a'));
    const objetivoY = (teclas.has('ArrowDown') || teclas.has('s')) - (teclas.has('ArrowUp') || teclas.has('w'));
    // Las teclas no inclinan de golpe: la tabla tarda un instante, como una mano.
    const avance = Math.min(1, dt * 7);
    inclinacionDeTeclado.x += (objetivoX - inclinacionDeTeclado.x) * avance;
    inclinacionDeTeclado.y += (objetivoY - inclinacionDeTeclado.y) * avance;
    let x = inclinacionDeTeclado.x, y = inclinacionDeTeclado.y;
    if (inclinacion.viva) { const delSensor = inclinacion.vector(); x += delSensor.x; y += delSensor.y; }
    // El dedo inclina la tabla hacia donde está: cuanto más lejos de la bola, más inclinada.
    if (dedo) { x += (dedo.x - bola.x) / 170; y += (dedo.y - bola.y) / 170; }
    if (pilotoDeInclinacion) { x = pilotoDeInclinacion.x; y = pilotoDeInclinacion.y; }
    const cuanto = Math.hypot(x, y);
    if (cuanto > 1) { x /= cuanto; y /= cuanto; }
    return { x, y };
  }

  // El suelo de la tabla, pintado una vez por canción: el degradado del género, un fieltro de motas
  // casi invisibles, la viñeta que oscurece los bordes y la cruz de los cuatro cuartos.
  function pintarLaSuperficie() {
    const lienzoDelSuelo = document.createElement('canvas');
    lienzoDelSuelo.width = ANCHO; lienzoDelSuelo.height = ALTO;
    const pincelDelSuelo = lienzoDelSuelo.getContext('2d');
    const degradado = pincelDelSuelo.createLinearGradient(0, ARRIBA, 0, ALTO);
    degradado.addColorStop(0, tema.suelo[0]); degradado.addColorStop(1, tema.suelo[1]);
    pincelDelSuelo.fillStyle = degradado; pincelDelSuelo.fillRect(0, 0, ANCHO, ALTO);
    const azar = EscenariosRavero.azarSembrado(`suelo:${tema.acento}`);
    for (let mota = 0; mota < 2600; mota += 1) {
      pincelDelSuelo.fillStyle = mota % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      pincelDelSuelo.fillRect(azar() * ANCHO, ARRIBA + azar() * (ALTO - ARRIBA), 1.5, 1.5);
    }
    const vineta = pincelDelSuelo.createRadialGradient(centroX, centroY, Math.min(medioAncho, medioAlto) * 0.5, centroX, centroY, Math.hypot(medioAncho, medioAlto) * 1.05);
    vineta.addColorStop(0, 'rgba(0,0,0,0)'); vineta.addColorStop(1, 'rgba(0,0,0,0.5)');
    pincelDelSuelo.fillStyle = vineta; pincelDelSuelo.fillRect(0, 0, ANCHO, ALTO);
    pincelDelSuelo.globalAlpha = 0.14; pincelDelSuelo.strokeStyle = tema.linea; pincelDelSuelo.lineWidth = 1;
    pincelDelSuelo.beginPath(); pincelDelSuelo.moveTo(centroX, campo.arriba); pincelDelSuelo.lineTo(centroX, campo.abajo); pincelDelSuelo.moveTo(campo.izquierda, centroY); pincelDelSuelo.lineTo(campo.derecha, centroY); pincelDelSuelo.stroke();
    return lienzoDelSuelo;
  }

  function nivelar(partida) {
    inclinacion.calibrar();
    if (partida.fase === 'jugando') partida.rotulo('Nivelada', 'así, como la tienes, es plana', 1100);
  }

  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'tabla',
    icono: '🎱', nombreCorto: 'la tabla',   // con lo que otro juego rotula el portal que trae aquí
    titulo: 'La tabla',
    lema: 'Donde esté la bola, eso suena',
    instrucciones: [
      'Inclina el móvil: donde está la bola suena ese instrumento y cada pared es una nota.',
      'Golpes a tiempo hacen racha y cargan la tabla: llena, sacude y cae el drop.',
      'Los tramos de color son puertas a otras canciones: rómpelas a golpes y sal por la que quieras.',
      'Portal a otro juego: la puerta morada. Una vuelta por las cuatro paredes seguidas da un solo de batería.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: 'nivelar', tecla: 'n' }, { texto: 'otra bola', tecla: 'b' }, { texto: 'soltar', tecla: ' ' }],
    alCargar(estaPartida) { montarTabla(estaPartida); },
    empezar(estaPartida) {
      soloDado = false;
      puntos = 0; notas = 0; racha = 0; mejorRacha = 0; vueltasCompletas = 0; apagon = 0; avisos = []; llegando = null; intruso = null; proximoIntrusoEn = SEGUNDOS_HASTA_EL_PRIMER_INTRUSO; eraDorado = false; puertasCruzadas = 0; actividad = 0; carga = 0; cargadaHasta = null; dropHasta = 0; estado = 'calma'; segundosJugando = 0; transito = null; estela.length = 0;
      Object.assign(bola, { x: centroX, y: centroY, vx: 0, vy: 0 });
      estaPartida.musica.repetir(null);
      montarTabla(estaPartida);
      // Dentro del toque que empieza la partida: el iPhone solo da el permiso de sensores así.
      // La postura no se toma ahora: la pantalla va a ponerse en horizontal y quien juega va a girar
      // el móvil. Se toma cuando se quede quieto en la postura de la pantalla.
      // Se pide ya (en Android las muestras llegan desde que carga la página y la bola no debe salir
      // rodando con un reposo viejo) y otra vez cuando el iPhone da el permiso.
      inclinacion.nivelarAlAsentarse();
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.nivelarAlAsentarse(); });
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Se llega de la sombra por su portal: la misma canción, su tabla, y los puntos que se traían.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos; racha = 0; apagon = 0; avisos = []; llegando = null; transito = null; intruso = null;
      proximoIntrusoEn = segundosJugando + SEGUNDOS_HASTA_EL_PRIMER_INTRUSO; eraDorado = false; carga = 0; cargadaHasta = null; dropHasta = 0; dropDesde = 0;
      cadena = { golpes: [], hasta: 0, acordeHecho: false, vueltaHecha: false };
      Object.assign(bola, { x: centroX, y: centroY, vx: 0, vy: 0 }); estela.length = 0; dedo = null;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      montarTabla(estaPartida);
      inclinacion.nivelarAlAsentarse();
      destello = 1; estaPartida.musica.efecto('impacto', { ya: true });
    },
    // Se sale por la puerta de la sombra: lo que la tabla le hacía a la música se deshace (la mezcla
    // por esquinas, el compás repetido del hoyo, la otra sala, la tensión del drop).
    alSalirDelMundo(estaPartida) {
      const musica = estaPartida.musica;
      for (const poste of postes) if (poste.haySuCapa) musica.fijarCapa(poste.capa, null);
      nivelEnviado = {};
      if (musica.repitiendo) musica.repetir(null);
      if (otraSala && otraSala.musica && otraSala.musica !== musica) otraSala.musica.parar(0.2);
      otraSala = null; segundaBola = null; memoria = []; transito = null; llegando = null; intruso = null;
      cargadaHasta = null; dropHasta = 0; dropDesde = 0; dedo = null;
    },
    // La otra canción ya suena: su tabla, y la bola entra por la pared de enfrente de la que salió.
    alCambiarDeCancion(estaPartida) {
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      cadena = { golpes: [], hasta: 0, acordeHecho: false, vueltaHecha: false };
      soloDado = false;
      const salida = transito;
      if (salida) puertasCruzadas += 1;
      cargadaHasta = null; dropHasta = 0;   // la tensión y el drop eran de la otra canción; la carga a medias se conserva
      if (carga >= 1) carga = CARGA_QUE_QUEDA_SI_SE_ESCAPA;
      // La otra sala ya es esta (se deja sonar) o era otra puerta (se para: solo caben dos canciones).
      if (otraSala && otraSala.musica && otraSala.musica !== estaPartida.musica) otraSala.musica.parar(0.2);
      otraSala = null;
      montarTabla(estaPartida);
      if (intruso) { intruso = null; proximoIntrusoEn = segundosJugando + SEGUNDOS_ENTRE_INTRUSOS[0]; }
      eraDorado = false;
      if (salida) {
        // La bola no entra hasta que la canción nueva se OYE: el cruce funde durante un compás y, si
        // la puerta ya sonaba por la grieta, la tabla cambiaba antes de que cambiara la música.
        const pared = PAREDES[salida.tramo.pared];
        const largoDePared = pared.eje === 'y' ? [campo.izquierda, campo.derecha] : [campo.arriba, campo.abajo];
        const musica = estaPartida.musica;
        llegando = { pared: pared.contraria, aLoLargo: acotar(salida.aLoLargo, largoDePared[0] + RADIO_DE_POSTE + bola.r, largoDePared[1] - RADIO_DE_POSTE - bola.r), hasta: musica.contexto.currentTime + 2 * segundosDeCompas(musica) };
        transito = null;
      }
    },
    puntos: () => puntos,
    resumen: () => `${notas} notas · mejor racha ×${mejorRacha} · ${vueltasCompletas} ${vueltasCompletas === 1 ? 'vuelta completa' : 'vueltas completas'} · ${puertasCruzadas} ${puertasCruzadas === 1 ? 'puerta cruzada' : 'puertas cruzadas'}`,
    marcador: () => `·   ${notas} notas${racha >= 3 ? `   ·   a tiempo ×${racha}` : ''}${memoria.length ? `   ·   eco ${memoria.length}` : ''}`,
    // La puerta más rota: lo cerca que está la salida más cercana.
    progreso: () => tramos.reduce((mayor, tramo) => (tramo.puerta ? Math.max(mayor, grietaDe(tramo.puerta)) : mayor), 0),
    objetivo: () => {
      const puertas = tramos.filter((tramo) => tramo.puerta);
      const aOtraCancion = puertas.filter((tramo) => !tramo.puerta.mundo), aOtroJuego = puertas.find((tramo) => tramo.puerta.mundo);
      const masRota = aOtraCancion.reduce((mayor, tramo) => Math.max(mayor, grietaDe(tramo.puerta)), 0);
      const portal = !aOtroJuego ? '' : aOtroJuego.puerta.abierta ? `   ·   portal ${aOtroJuego.puerta.nombre} abierto: sal por la puerta morada` : `   ·   portal ${aOtroJuego.puerta.nombre}: puerta morada ${Math.round(grietaDe(aOtroJuego.puerta) * 100)} %`;
      return `otra canción: rompe una puerta de color (${Math.round(masRota * 100)} %)${portal}`;
    },
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      segundosJugando += dt;
      inclinacionActual = leerInclinacion(dt);
      for (const tramo of tramos) tramo.brillo *= 0.9;
      for (const poste of postes) poste.brillo *= 0.92;
      destello *= 0.93;
      apagon *= 0.95;
      for (const aviso of avisos) { aviso.y -= 26 * dt; aviso.vida -= dt * 0.8; }
      avisos = avisos.filter((aviso) => aviso.vida > 0);
      if (transito) return;
      if (llegando) {
        if (musica.salida.gain.value < 0.6 && musica.contexto.currentTime < llegando.hasta) return;
        volverADentro(llegando.pared, llegando.aLoLargo, true);
        llegando = null;
        musica.efecto('impacto', { ya: true }); estaPartida.sacudir(10); MovilRavero.vibrar(70);
      }
      if (racha > 0 && musica.contexto.currentTime > rachaCaducaEn) perderRacha(estaPartida, 'se enfrió');
      const dorado = enMomentoDorado(musica);
      if (dorado && !eraDorado) { avisar('¡paredes doradas: todo vale ×3!', tema.moneda); MovilRavero.vibrar([20, 30, 20, 30, 20]); }
      eraDorado = dorado;
      moverIntruso(dt, estaPartida);
      curarPuertas(dt);
      if (cargadaHasta !== null) mantenerLaTension(estaPartida);
      else if (!enDrop(musica)) carga = Math.max(0, carga - CARGA_QUE_SE_ESCAPA_POR_SEGUNDO * dt);
      if (dropDesde && !enDrop(musica)) { dropDesde = 0; nivelEnviado = {}; }   // se acabó el drop: vuelve a mandar la posición
      tocarLaMemoria(musica);
      moverSegundaBola(dt, estaPartida);
      const enElHoyo = atenderAlHoyo(dt, estaPartida);

      const freno = Math.exp(-ROZAMIENTO * dt);
      bola.vx = (bola.vx + inclinacionActual.x * ACELERACION_DE_TABLA * dt) * freno;
      bola.vy = (bola.vy + inclinacionActual.y * ACELERACION_DE_TABLA * dt) * freno;
      const rapidez = Math.hypot(bola.vx, bola.vy);
      if (rapidez > VELOCIDAD_MAXIMA) { bola.vx *= VELOCIDAD_MAXIMA / rapidez; bola.vy *= VELOCIDAD_MAXIMA / rapidez; }
      bola.x += bola.vx * dt; bola.y += bola.vy * dt;

      // Los postes de las esquinas: rebote con un empujón y su efecto, uno por compás.
      for (const poste of postes) {
        const dx = bola.x - poste.x, dy = bola.y - poste.y, distancia = Math.hypot(dx, dy) || 1, minimo = RADIO_DE_POSTE + bola.r;
        if (distancia >= minimo) continue;
        const nx = dx / distancia, ny = dy / distancia;
        bola.x = poste.x + nx * minimo; bola.y = poste.y + ny * minimo;
        const haciaElPoste = -(bola.vx * nx + bola.vy * ny);
        if (haciaElPoste <= 0) continue;
        bola.vx += nx * haciaElPoste * (1 + REBOTE); bola.vy += ny * haciaElPoste * (1 + REBOTE);
        if (haciaElPoste < VELOCIDAD_MINIMA_DE_GOLPE) continue;
        bola.vx += nx * 140; bola.vy += ny * 140;
        poste.brillo = 1;
        MovilRavero.vibrar(30);
        if (musica.contexto.currentTime >= poste.libreEn) {
          const programado = musica.efecto(poste.efecto);
          if (programado) poste.libreEn = programado.acaba;
          puntos += 2;
          estaPartida.particulas.emitir(bola.x, bola.y, tema.secundario, 14, 3);
        }
      }

      for (const [nombreDePared, pared] of Object.entries(PAREDES)) {
        const posicion = bola[pared.eje], aLoLargo = pared.eje === 'x' ? bola.y : bola.x;
        const tope = limiteDe(nombreDePared) - pared.signo * bola.r;
        if ((posicion - tope) * pared.signo <= 0) continue;
        const tramo = tramoEn(nombreDePared, aLoLargo);
        if (tramo && tramo.puerta && tramo.puerta.abierta && aLoLargo > tramo.desde + bola.r * 0.6 && aLoLargo < tramo.hasta - bola.r * 0.6) {
          // Por el hueco: las jambas la guían y, cuando ha pasado entera, está fuera.
          if (pared.eje === 'x') bola.y = acotar(bola.y, tramo.desde + bola.r, tramo.hasta - bola.r); else bola.x = acotar(bola.x, tramo.desde + bola.r, tramo.hasta - bola.r);
          if ((posicion - limiteDe(nombreDePared)) * pared.signo > bola.r) { salirPor(tramo, aLoLargo, estaPartida); return; }
          continue;
        }
        bola[pared.eje] = tope;
        const velocidadNormal = (pared.eje === 'x' ? bola.vx : bola.vy) * pared.signo;
        if (velocidadNormal <= 0) continue;
        const trasElRebote = velocidadNormal < VELOCIDAD_MINIMA_DE_GOLPE ? 0 : -pared.signo * velocidadNormal * REBOTE;
        if (pared.eje === 'x') bola.vx = trasElRebote; else bola.vy = trasElRebote;
        if (tramo && velocidadNormal >= VELOCIDAD_MINIMA_DE_GOLPE) golpear(tramo, velocidadNormal, aLoLargo, estaPartida);
      }
      estela.push({ x: bola.x, y: bola.y });
      const largoDeEstela = Math.min(ESTELA_MAXIMA, ESTELA_SIN_RACHA + ESTELA_POR_GOLPE_DE_RACHA * racha);
      if (estela.length > largoDeEstela) estela.splice(0, estela.length - largoDeEstela);

      if (!enDrop(musica)) mezclarSegunLaBola(musica);
      mezclarLaOtraSala();
      // Quieta, la música se aleja (filtro cerrado); rodando se abre. Entra en medio compás.
      actividad += (Math.min(1, Math.hypot(bola.vx, bola.vy) / VELOCIDAD_DE_GOLPE_FUERTE) - actividad) * Math.min(1, dt * 1.2);
      // En el hoyo la bola está quieta pero el compás se repite a la vista: no es momento de alejar la música.
      estado = actividad > ACTIVIDAD_DE_COMBATE ? 'combate' : actividad > ACTIVIDAD_DE_TENSION || (enElHoyo && musica.repitiendo) ? 'tension' : 'calma';
      // Cargada, la música se cierra aunque la bola corra; en el drop, abierta del todo aunque se pare.
      if (cargadaHasta !== null) estado = 'calma'; else if (enDrop(musica)) estado = 'combate';
      if (!estaPartida.cambiando) musica.estado(estado, { compases: 0.5 });
    },
    dibujar(pincel, latido, estaPartida) {
      if (!superficieDeLaTabla) superficieDeLaTabla = pintarLaSuperficie();
      pincel.drawImage(superficieDeLaTabla, 0, 0);
      if (!tramos.length) return;
      if (!sombreadoDeBola) {
        // Luz de arriba a la izquierda: un brillo blanco que se apaga y un borde que oscurece.
        sombreadoDeBola = pincel.createRadialGradient(-bola.r * 0.4, -bola.r * 0.45, bola.r * 0.1, 0, 0, bola.r);
        sombreadoDeBola.addColorStop(0, 'rgba(255,255,255,0.75)'); sombreadoDeBola.addColorStop(0.45, 'rgba(255,255,255,0)'); sombreadoDeBola.addColorStop(1, 'rgba(0,0,0,0.45)');
        sombreadoDePoste = pincel.createRadialGradient(-RADIO_DE_POSTE * 0.35, -RADIO_DE_POSTE * 0.35, 2, 0, 0, RADIO_DE_POSTE);
        sombreadoDePoste.addColorStop(0, 'rgba(255,255,255,0.4)'); sombreadoDePoste.addColorStop(0.5, 'rgba(255,255,255,0)'); sombreadoDePoste.addColorStop(1, 'rgba(0,0,0,0.35)');
      }

      // Cada esquina se enciende lo que suena su capa.
      pincel.textBaseline = 'middle';
      // RENDIMIENTO (medido con la CPU ×4: la tabla iba a 30 fotogramas y la sombra a 60, y el 96 % era
      // pintar, no JavaScript): cada luz rellenaba la tabla ENTERA, cuatro veces por fotograma, con un
      // degradado nuevo. Ahora el degradado se hace una vez por tabla y solo se pinta el cuadrado que
      // de verdad alcanza (más allá es transparente).
      const alcance = medioAncho * 0.9;
      for (const poste of postes) {
        if (!poste.luz) {
          poste.luz = pincel.createRadialGradient(poste.x, poste.y, 0, poste.x, poste.y, alcance);
          poste.luz.addColorStop(0, poste.lado[1] < 0 ? tema.secundario : tema.acento); poste.luz.addColorStop(1, 'rgba(0,0,0,0)');
        }
        const nivelDeLuz = poste.haySuCapa ? poste.nivel * (0.16 + 0.14 * latido) : 0.03;
        if (nivelDeLuz < 0.01) continue;
        const desdeX = Math.max(campo.izquierda, poste.x - alcance), desdeY = Math.max(campo.arriba, poste.y - alcance);
        pincel.globalAlpha = nivelDeLuz; pincel.fillStyle = poste.luz;
        pincel.fillRect(desdeX, desdeY, Math.min(campo.derecha, poste.x + alcance) - desdeX, Math.min(campo.abajo, poste.y + alcance) - desdeY);
      }
      // El centro, donde suena todo (la cruz de los cuatro cuartos va pintada en la superficie).
      pincel.strokeStyle = tema.linea; pincel.lineWidth = 1;
      pincel.globalAlpha = 0.18 + 0.12 * latido;
      pincel.strokeRect(centroX - medioAncho * ZONA_DE_TODO, centroY - medioAlto * ZONA_DE_TODO, medioAncho * ZONA_DE_TODO * 2, medioAlto * ZONA_DE_TODO * 2);
      pincel.font = '600 16px system-ui';
      for (const poste of postes) {
        pincel.globalAlpha = poste.haySuCapa ? 0.3 + 0.7 * poste.nivel : 0.35;
        pincel.fillStyle = tema.jugador;
        pincel.textAlign = poste.lado[0] < 0 ? 'left' : 'right';
        pincel.fillText(poste.haySuCapa ? poste.nombre : 'solo tus notas', poste.x + poste.lado[0] * -(RADIO_DE_POSTE + 12), poste.y + poste.lado[1] * -46);
      }
      pincel.globalAlpha = 1;

      const musicaQueSuena = estaPartida.musica;
      const ahoraDelAudio = musicaQueSuena ? musicaQueSuena.contexto.currentTime : 0;
      const cargada = cargadaHasta !== null, soltada = ahoraDelAudio < dropHasta;
      // El drop tiñe la tabla con cada pulso, y el momento de soltarlo, con un fogonazo.
      if (soltada || destello > 0.02) {
        // Con «menos destellos y sacudidas», el fogonazo se queda en un 30 %.
        pincel.globalAlpha = Math.min(0.6, (soltada ? 0.1 + 0.16 * latido : 0) + 0.5 * destello) * (estaPartida.movimientoReducido ? 0.3 : 1); pincel.fillStyle = tema.moneda;
        pincel.fillRect(campo.izquierda, campo.arriba, campo.derecha - campo.izquierda, campo.abajo - campo.arriba);
      }
      // La carga: un anillo en el centro que se llena; llena, late; en el drop, se va gastando.
      const radioDeCarga = 58 + (cargada ? 5 * latido : 0);
      const llenado = soltada ? (dropHasta - ahoraDelAudio) / (dropHasta - dropDesde) : carga;
      pincel.lineWidth = 6; pincel.strokeStyle = tema.linea; pincel.globalAlpha = 0.15;
      pincel.beginPath(); pincel.arc(centroX, centroY, radioDeCarga, 0, Math.PI * 2); pincel.stroke();
      pincel.strokeStyle = cargada || soltada ? tema.moneda : tema.acento; pincel.globalAlpha = cargada ? 0.65 + 0.35 * latido : 0.85;
      pincel.beginPath(); pincel.arc(centroX, centroY, radioDeCarga, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * acotar(llenado, 0, 1)); pincel.stroke();
      if (cargada) {
        // Lo que queda para soltarla: el anillo de fuera se consume.
        const plazo = COMPASES_PARA_SOLTARLA * segundosDeCompas(musicaQueSuena);
        pincel.lineWidth = 3; pincel.globalAlpha = 0.8;
        pincel.beginPath(); pincel.arc(centroX, centroY, radioDeCarga + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * acotar((cargadaHasta - ahoraDelAudio) / plazo, 0, 1)); pincel.stroke();
      }
      pincel.globalAlpha = 1;

      // El hoyo: anillos hacia dentro y, mientras repite, una aguja que da la vuelta con el compás.
      const repitiendo = Boolean(musicaQueSuena && musicaQueSuena.sonando && musicaQueSuena.repitiendo);
      pincel.strokeStyle = repitiendo ? tema.moneda : tema.linea; pincel.lineWidth = 2;
      [1, 0.66, 0.33].forEach((fraccion, anillo) => {
        pincel.globalAlpha = (repitiendo ? 0.5 : 0.22) + 0.12 * anillo + (repitiendo ? 0.2 * latido : 0);
        pincel.beginPath(); pincel.arc(hoyo.x, hoyo.y, RADIO_DEL_HOYO * fraccion, 0, Math.PI * 2); pincel.stroke();
      });
      if (repitiendo) {
        const { tiempo, fase } = musicaQueSuena.pulso();
        const giro = -Math.PI / 2 + ((tiempo + fase) / 4) * Math.PI * 2;
        pincel.globalAlpha = 0.9; pincel.lineWidth = 3;
        pincel.beginPath(); pincel.moveTo(hoyo.x, hoyo.y); pincel.lineTo(hoyo.x + Math.cos(giro) * RADIO_DEL_HOYO, hoyo.y + Math.sin(giro) * RADIO_DEL_HOYO); pincel.stroke();
      }
      pincel.globalAlpha = 1;

      // Las paredes: cada tramo, una tecla. Las puertas, del color de la canción a la que llevan.
      const paredesDoradas = Boolean(musicaQueSuena && musicaQueSuena.sonando && estaPartida.fase === 'jugando' && enMomentoDorado(musicaQueSuena));
      const hueco = 3;
      for (const tramo of tramos) {
        const pared = PAREDES[tramo.pared], puerta = tramo.puerta;
        const borde = limiteDe(tramo.pared);
        const x = pared.eje === 'y' ? tramo.desde + hueco : (pared.signo < 0 ? borde - GROSOR_DE_PARED : borde);
        const y = pared.eje === 'y' ? (pared.signo < 0 ? borde - GROSOR_DE_PARED : borde) : tramo.desde + hueco;
        const ancho = pared.eje === 'y' ? tramo.hasta - tramo.desde - hueco * 2 : GROSOR_DE_PARED;
        const alto = pared.eje === 'y' ? GROSOR_DE_PARED : tramo.hasta - tramo.desde - hueco * 2;
        if (puerta && puerta.abierta) {
          // El hueco: la luz de la otra canción, latiendo.
          pincel.globalAlpha = 0.35 + 0.45 * latido; pincel.fillStyle = puerta.color; pincel.fillRect(x, y, ancho, alto);
        } else {
          // Relieve: una sombra debajo, la tecla, y un filo de luz en el lado que mira a la tabla.
          pincel.globalAlpha = 0.45; pincel.fillStyle = '#000000'; pincel.fillRect(x + 1, y + 2, ancho, alto);
          pincel.globalAlpha = (puerta ? 0.85 : (paredesDoradas ? 0.55 + 0.3 * latido : 0.3) + 0.12 * (tramo.grado % 3 === 0 ? 1 : 0)) + 0.6 * tramo.brillo;
          pincel.fillStyle = puerta ? puerta.color : paredesDoradas ? tema.moneda : tema.linea;
          pincel.fillRect(x, y, ancho, alto);
          pincel.globalAlpha = 0.2 + 0.5 * tramo.brillo; pincel.fillStyle = '#ffffff';
          if (pared.eje === 'y') pincel.fillRect(x, pared.signo < 0 ? y + alto - 2 : y, ancho, 2); else pincel.fillRect(pared.signo < 0 ? x + ancho - 2 : x, y, 2, alto);
          if (puerta) {
            // Lo agrietada que está: la parte ya rota se oscurece desde el centro.
            const rota = grietaDe(puerta);
            pincel.globalAlpha = 0.75; pincel.fillStyle = tema.suelo[1];
            if (pared.eje === 'y') pincel.fillRect(x + ancho / 2 - (ancho * rota) / 2, y, ancho * rota, alto);
            else pincel.fillRect(x, y + alto / 2 - (alto * rota) / 2, ancho, alto * rota);
          }
        }
        if (puerta) {
          const medio = (tramo.desde + tramo.hasta) / 2, haciaDentro = -pared.signo * (GROSOR_DE_PARED + 6);
          pincel.globalAlpha = 0.95; pincel.fillStyle = puerta.color; pincel.font = '600 15px system-ui';
          const flecha = '→';
          if (pared.eje === 'y') {
            // Una puerta pegada a la esquina centraba su nombre encima del poste: se mete hacia dentro.
            const mitadDelRotulo = pincel.measureText(`${flecha} ${puerta.nombre}`).width / 2 + 4;
            const x = acotar(medio, campo.izquierda + RADIO_DE_POSTE + mitadDelRotulo, campo.derecha - RADIO_DE_POSTE - mitadDelRotulo);
            pincel.textAlign = 'center'; pincel.fillText(`${flecha} ${puerta.nombre}`, x, borde + haciaDentro + (pared.signo < 0 ? -4 : 4));
          }
          else { pincel.textAlign = pared.signo < 0 ? 'left' : 'right'; pincel.fillText(`${flecha} ${puerta.nombre}`, borde + haciaDentro - pared.signo * -4, medio); }
        }
      }
      pincel.globalAlpha = 1;

      // Los postes de las esquinas, con su efecto.
      pincel.textAlign = 'center';
      for (const poste of postes) {
        const radio = RADIO_DE_POSTE * (1 + 0.05 * latido) + poste.brillo * 7;
        pincel.globalAlpha = 0.3 + 0.6 * poste.brillo; pincel.fillStyle = tema.secundario;
        pincel.beginPath(); pincel.arc(poste.x, poste.y, radio, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1;
        pincel.save(); pincel.translate(poste.x, poste.y); pincel.fillStyle = sombreadoDePoste;
        pincel.beginPath(); pincel.arc(0, 0, radio, 0, Math.PI * 2); pincel.fill(); pincel.restore();
        pincel.strokeStyle = tema.secundario; pincel.lineWidth = 2;
        pincel.beginPath(); pincel.arc(poste.x, poste.y, radio, 0, Math.PI * 2); pincel.stroke();
        pincel.font = '17px system-ui'; pincel.fillStyle = tema.jugador;
        pincel.fillText(poste.icono, poste.x - poste.lado[0] * 13, poste.y - poste.lado[1] * 13);
      }

      if (intruso) {
        // Una bola oscura con el borde del color del peligro, un aro que gira y una marca por vida.
        const giro = performance.now() / 400;
        pincel.globalAlpha = 0.4; pincel.fillStyle = '#000000';
        pincel.beginPath(); pincel.ellipse(intruso.x + 4, intruso.y + 6, RADIO_DEL_INTRUSO, RADIO_DEL_INTRUSO * 0.8, 0, 0, Math.PI * 2); pincel.fill();
        pincel.fillStyle = '#07060c'; pincel.globalAlpha = 0.95;
        pincel.beginPath(); pincel.arc(intruso.x, intruso.y, RADIO_DEL_INTRUSO, 0, Math.PI * 2); pincel.fill();
        pincel.save(); pincel.translate(intruso.x, intruso.y); pincel.scale(RADIO_DEL_INTRUSO / bola.r, RADIO_DEL_INTRUSO / bola.r); pincel.globalAlpha = 0.5; pincel.fillStyle = sombreadoDeBola;
        pincel.beginPath(); pincel.arc(0, 0, bola.r, 0, Math.PI * 2); pincel.fill(); pincel.restore();
        pincel.strokeStyle = tema.peligro; pincel.lineWidth = 2.5; pincel.globalAlpha = 0.6 + 0.4 * latido;
        pincel.beginPath(); pincel.arc(intruso.x, intruso.y, RADIO_DEL_INTRUSO, 0, Math.PI * 2); pincel.stroke();
        pincel.beginPath(); pincel.arc(intruso.x, intruso.y, RADIO_DEL_INTRUSO + 6, giro, giro + Math.PI * 1.2); pincel.stroke();
        pincel.fillStyle = tema.peligro; pincel.globalAlpha = 1;
        for (let vida = 0; vida < intruso.vidas; vida += 1) {
          const angulo = -Math.PI / 2 + (vida - (intruso.vidas - 1) / 2) * 0.5;
          pincel.beginPath(); pincel.arc(intruso.x + Math.cos(angulo) * (RADIO_DEL_INTRUSO + 12), intruso.y + Math.sin(angulo) * (RADIO_DEL_INTRUSO + 12), 3, 0, Math.PI * 2); pincel.fill();
        }
      }
      if (llegando) {
        // La bola está entrando: el hueco de llegada respira hasta que suena la canción nueva.
        const punto = PAREDES[llegando.pared].eje === 'y' ? { x: llegando.aLoLargo, y: limiteDe(llegando.pared) } : { x: limiteDe(llegando.pared), y: llegando.aLoLargo };
        pincel.globalAlpha = 0.25 + 0.35 * Math.sin(performance.now() / 140) ** 2; pincel.fillStyle = tema.acento;
        pincel.beginPath(); pincel.arc(punto.x, punto.y, 40, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1;
      } else if (transito) {
        // La bola está cruzando: la puerta respira hasta que entra la otra canción.
        const punto = puntoDeTramo(transito.tramo, transito.aLoLargo);
        pincel.globalAlpha = 0.25 + 0.35 * Math.sin(performance.now() / 140) ** 2; pincel.fillStyle = transito.tramo.puerta.color;
        pincel.beginPath(); pincel.arc(punto.x, punto.y, 46, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1;
      } else {
        const conRacha = racha >= RACHA_QUE_DUELE_PERDER, nivel = nivelDeRacha();
        estela.forEach((punto, indice) => {
          pincel.globalAlpha = (indice / estela.length) * (0.3 + 0.1 * nivel); pincel.fillStyle = conRacha ? tema.moneda : tema.acento;
          pincel.beginPath(); pincel.arc(punto.x, punto.y, bola.r * (indice / estela.length), 0, Math.PI * 2); pincel.fill();
        });
        if (racha >= 2 && musicaQueSuena) {
          // El halo crece con el nivel; el aro es lo que le queda a la racha antes de enfriarse.
          pincel.globalAlpha = 0.14 + 0.06 * nivel + 0.1 * latido; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.arc(bola.x, bola.y, bola.r + 7 + 5 * nivel, 0, Math.PI * 2); pincel.fill();
          const leQueda = acotar((rachaCaducaEn - ahoraDelAudio) / (COMPASES_QUE_AGUANTA_LA_RACHA * segundosDeCompas(musicaQueSuena)), 0, 1);
          pincel.globalAlpha = 0.9; pincel.strokeStyle = leQueda < 0.3 ? tema.peligro : tema.moneda; pincel.lineWidth = 2.5;
          pincel.beginPath(); pincel.arc(bola.x, bola.y, bola.r + 7 + 5 * nivel, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * leQueda); pincel.stroke();
          pincel.globalAlpha = 1; pincel.fillStyle = tema.moneda; pincel.font = '700 16px system-ui'; pincel.textAlign = 'center';
          pincel.fillText(`×${racha}`, bola.x, bola.y - bola.r - 16 - 5 * nivel);
        }
        // La sombra cae abajo a la derecha (la luz viene de arriba a la izquierda) y se estira hacia
        // donde está inclinada la tabla.
        pincel.globalAlpha = 0.4 * (1 - 0.65 * apagon); pincel.fillStyle = '#000000';
        pincel.beginPath(); pincel.ellipse(bola.x + 4 + inclinacionActual.x * 4, bola.y + 6 + inclinacionActual.y * 4, bola.r * 1.05, bola.r * 0.8, 0, 0, Math.PI * 2); pincel.fill();
        const radioDeLaBola = bola.r * (1 + 0.06 * latido);
        pincel.globalAlpha = 1 - 0.65 * apagon; pincel.fillStyle = tema.jugador;
        pincel.beginPath(); pincel.arc(bola.x, bola.y, radioDeLaBola, 0, Math.PI * 2); pincel.fill();
        // El color del género por dentro, hacia el lado alto de la tabla: se ve hacia dónde está inclinada.
        pincel.globalAlpha = 0.55 * (1 - 0.65 * apagon); pincel.fillStyle = tema.acento;
        pincel.beginPath(); pincel.arc(bola.x - inclinacionActual.x * 4, bola.y - inclinacionActual.y * 4, bola.r * 0.55, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1 - 0.65 * apagon;
        pincel.save(); pincel.translate(bola.x, bola.y); pincel.fillStyle = sombreadoDeBola;
        pincel.beginPath(); pincel.arc(0, 0, radioDeLaBola, 0, Math.PI * 2); pincel.fill(); pincel.restore();
        pincel.globalAlpha = 1;
        if (segundaBola && musicaQueSuena) {
          // La segunda bola, con un arco que se va consumiendo: lo que le queda de vida.
          const queda = acotar((segundaBola.caducaEn - musicaQueSuena.contexto.currentTime) / (segundaBola.caducaEn - segundaBola.naceEn), 0, 1);
          pincel.globalAlpha = 0.35; pincel.fillStyle = '#000000';
          pincel.beginPath(); pincel.ellipse(segundaBola.x + 3, segundaBola.y + 4, RADIO_DE_LA_SEGUNDA_BOLA, RADIO_DE_LA_SEGUNDA_BOLA * 0.8, 0, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.arc(segundaBola.x, segundaBola.y, RADIO_DE_LA_SEGUNDA_BOLA, 0, Math.PI * 2); pincel.fill();
          pincel.save(); pincel.translate(segundaBola.x, segundaBola.y); pincel.scale(RADIO_DE_LA_SEGUNDA_BOLA / bola.r, RADIO_DE_LA_SEGUNDA_BOLA / bola.r); pincel.fillStyle = sombreadoDeBola;
          pincel.beginPath(); pincel.arc(0, 0, bola.r, 0, Math.PI * 2); pincel.fill(); pincel.restore();
          pincel.strokeStyle = tema.moneda; pincel.lineWidth = 2; pincel.globalAlpha = 0.7;
          pincel.beginPath(); pincel.arc(segundaBola.x, segundaBola.y, RADIO_DE_LA_SEGUNDA_BOLA + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * queda); pincel.stroke();
          pincel.globalAlpha = 1;
        }
      }

      pincel.textAlign = 'center'; pincel.font = '700 15px system-ui';
      for (const aviso of avisos) { pincel.globalAlpha = Math.min(1, aviso.vida * 2); pincel.fillStyle = aviso.color; pincel.fillText(aviso.texto, acotar(aviso.x, 150, ANCHO - 150), Math.max(campo.arriba + 14, aviso.y)); }
      pincel.textAlign = 'center'; pincel.font = '600 14px system-ui'; pincel.fillStyle = tema.jugador; pincel.globalAlpha = 0.6;
      const sinSensor = estaPartida.fase === 'jugando' && JuegosRavero.esTactil() && segundosJugando > 2.5 && !inclinacion.viva;
      const aviso = sinSensor ? (MovilRavero.porQueNoHayMovimiento() || 'Este móvil no da la inclinación')
        : inclinacion.viva && inclinacion.nivelando ? 'sujeta el móvil como vayas a jugar: esa postura será la plana'
          : cargada ? (JuegosRavero.esTactil() ? '¡SACUDE EL MÓVIL!' : '¡ESPACIO!')
            : soltada ? 'todo vale doble' : intruso ? '¡échalo a golpes!' : paredesDoradas ? 'paredes doradas: ×3' : repitiendo ? 'el compás se repite' : NOMBRE_DE_ESTADO[estado];
      if (sinSensor || cargada || (inclinacion.viva && inclinacion.nivelando)) { pincel.globalAlpha = 1; pincel.font = '700 17px system-ui'; }
      // Fuera de la partida no se pinta: bajo la pantalla de inicio se leía encima de «toca para empezar».
      if (estaPartida.fase === 'jugando') pincel.fillText(aviso, centroX, centroY + 58 + 34, ANCHO - 60);
      if (sinSensor) { pincel.font = '600 14px system-ui'; pincel.globalAlpha = 0.75; pincel.fillText('mientras tanto, arrastra el dedo por la tabla', centroX, centroY + 58 + 58); }
      pincel.globalAlpha = 1;
    },
  });

  addEventListener('keydown', (evento) => {
    const tecla = evento.key.length === 1 ? evento.key.toLowerCase() : evento.key;
    teclas.add(tecla);
    if (evento.key.startsWith('Arrow')) evento.preventDefault();
    if (tecla === 'n') nivelar(partida);
    if (tecla === 'b' && !evento.repeat) soltarSegundaBola(partida);
    if (tecla === ' ' && partida.fase === 'jugando') { evento.preventDefault(); soltarElDrop(partida); }
  });
  addEventListener('keyup', (evento) => teclas.delete(evento.key.length === 1 ? evento.key.toLowerCase() : evento.key));
  const aPosicion = (evento) => { const caja = lienzo.getBoundingClientRect(); return { x: (evento.clientX - caja.left) * (ANCHO / caja.width), y: (evento.clientY - caja.top) * (ALTO / caja.height) }; };
  // Un toque corto y sin arrastrar suelta la segunda bola; mantener o arrastrar inclina la tabla.
  const MILISEGUNDOS_DE_UN_TOQUE = 230, PIXELES_DE_UN_TOQUE = 18;
  let toque = null;
  lienzo.addEventListener('pointerdown', (evento) => {
    if (partida.fase !== 'jugando') return;
    dedo = aPosicion(evento);
    toque = { x: dedo.x, y: dedo.y, desdeMs: performance.now() };
  });
  lienzo.addEventListener('pointermove', (evento) => { if (dedo) dedo = aPosicion(evento); });
  addEventListener('pointerup', () => {
    if (toque && dedo && performance.now() - toque.desdeMs < MILISEGUNDOS_DE_UN_TOQUE && Math.hypot(dedo.x - toque.x, dedo.y - toque.y) < PIXELES_DE_UN_TOQUE) soltarSegundaBola(partida);
    dedo = null; toque = null;
  });
  addEventListener('pointercancel', () => { dedo = null; toque = null; });

  MovilRavero.alSacudir(() => soltarElDrop(partida));

  window.RaveroTabla = Object.freeze({
    // Para las pruebas: inclinar la tabla desde fuera (null la suelta) y abrir las puertas sin golpearlas.
    inclinar(x, y) { pilotoDeInclinacion = x === null || x === undefined ? null : { x: Number(x) || 0, y: Number(y) || 0 }; },
    abrirPuertas() { for (const tramo of tramos) if (tramo.puerta) { tramo.puerta.aguante = 0; tramo.puerta.abierta = true; } },
    soltarBola() { soltarSegundaBola(partida); },
    // Para las pruebas: sacar la bola por la puerta que lleva a otro juego.
    salirAlMundo(mundo) { const tramo = tramos.find((candidato) => candidato.puerta && candidato.puerta.mundo === mundo); if (!tramo) return false; tramo.puerta.abierta = true; salirPor(tramo, (tramo.desde + tramo.hasta) / 2, partida); return true; },
    // Para las pruebas: golpes a tiempo o a destiempo sin tener que acertar el pulso con el piloto.
    golpeATiempo() { sumarARacha(tramos[0], 0.6, partida); },
    golpearPared(pared, indice = 1) { const tramo = tramos.filter((candidato) => candidato.pared === pared)[indice]; tramo.calladoHasta = 0; golpear(tramo, 500, (tramo.desde + tramo.hasta) / 2, partida); },
    golpeADestiempo() { perderRacha(partida, 'a destiempo'); },
    llamarIntruso() { if (!intruso) llamarIntruso(partida); },
    intruso: () => intruso && { x: Math.round(intruso.x), y: Math.round(intruso.y), vidas: intruso.vidas },
    cargar(cuanto) { carga = Number(cuanto) || 0; if (carga >= 1) cargarDelTodo(partida); },
    soltar() { soltarElDrop(partida); },
    hoyo: () => ({ ...hoyo }),
    puertas: () => tramos.filter((tramo) => tramo.puerta).map((tramo) => ({ pared: tramo.pared, medio: (tramo.desde + tramo.hasta) / 2, ...tramo.puerta })),
    notaDe: (nombreDePared, indiceDeTramo) => notaDeTramo(partida.musica, tramos.filter((tramo) => tramo.pared === nombreDePared)[indiceDeTramo]),
    estado: () => ({
      mundo: partida.mundo, fase: partida.fase, puntos, notas, racha, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando,
      enTransito: Boolean(transito), bola: { x: Math.round(bola.x), y: Math.round(bola.y), vx: Math.round(bola.vx), vy: Math.round(bola.vy) },
      capas: Object.fromEntries(postes.map((poste) => [poste.capa, Math.round(poste.nivel * 100) / 100])), capasEnviadas: { ...nivelEnviado },
      estadoMusical: partida.musica && partida.musica.estadoActual, sensorVivo: inclinacion.viva, puertasCruzadas,
      repitiendo: Boolean(partida.musica && partida.musica.repitiendo), compas: partida.musica && partida.musica.pulso().compas,
      segundaBola: Boolean(segundaBola), eco: memoria.length, dorado: Boolean(partida.musica && partida.musica.sonando && enMomentoDorado(partida.musica)), llegando: Boolean(llegando), hayIntruso: Boolean(intruso), nivelDeRacha: nivelDeRacha(), avisos: avisos.map((aviso) => aviso.texto), largoDeEstela: estela.length,
      carga: Math.round(carga * 100) / 100, cargada: cargadaHasta !== null, enDrop: Boolean(partida.musica && enDrop(partida.musica)),
      nivelando: inclinacion.nivelando, inclinacion: { x: Math.round(inclinacionActual.x * 100) / 100, y: Math.round(inclinacionActual.y * 100) / 100 },
      volumenDeLaCancion: partida.musica && Math.round(partida.musica.salida.gain.value * 100) / 100,
      otraSala: otraSala && { indice: otraSala.indice, sonando: Boolean(otraSala.musica && otraSala.musica.sonando), volumen: Math.round(otraSala.volumenEnviado * 100) / 100 },
    }),
  });
})();
