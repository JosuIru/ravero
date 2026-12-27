/**
 * ECO (2026-09-30): memoria melódica. La canción toca un trozo de SU melodía (notas de verdad, en
 * orden, sacadas de la partitura) y hay que repetirlo en un teclado que solo tiene las notas que esa
 * melodía usa: nunca desafina. Cada frase acertada alarga la siguiente; con la frase más larga
 * superada entra la canción siguiente. Tres fallos en una canción devuelven a la anterior. No se acaba.
 *
 * La capa de melodía calla: la melodía la pones tú. La frase se escucha a tempo, empezando en el
 * compás siguiente; al repetirla no se juzga el ritmo, solo las notas.
 *
 * LA LLAVE (2026-10-01). Cargado dentro de otro juego (JuegosRavero: dos juegos, una partida), este es
 * la llave de sus portales: al ir a cruzar, la canción toca tres notas de su melodía. Repetidas, el
 * portal se abre y se sigue al juego de destino. Un fallo NO lo cierra: la frase vuelve a sonar y hay
 * otra oportunidad (2026-10-20: «las pruebas del viaje para cambiar de juego» eran demasiado duras —
 * una nota mal a la primera escucha y el portal se perdía, y con él la llave ganada en el otro juego).
 * Al segundo fallo, o si pasan tres compases sin tocar, se cierra y se vuelve al juego del que se venía.
 * Aquí no se puntúa ni se cambia de canción.
 */
(function () {
  'use strict';
  const { melodiaDe, color } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const TECLAS_MAXIMAS = 8, LARGO_INICIAL = 3, LARGO_PARA_SUBIR = 7, FALLOS_PARA_BAJAR = 3;
  const PUNTOS_POR_NOTA = 10, PUNTOS_POR_FRASE = 40;
  const LARGO_DE_LA_LLAVE = 3, COMPASES_PARA_TOCAR_LA_LLAVE = 3, INTENTOS_DE_LA_LLAVE_BASE = 2;
  const INTENTOS_DE_LA_LLAVE = () => partida.dificultad.exigencia < 1 ? 3 : partida.dificultad.exigencia > 1 ? 1 : INTENTOS_DE_LA_LLAVE_BASE;
  const TECLAS_DEL_TECLADO = ['1', '2', '3', '4', '5', '6', '7', '8'];
  const NOMBRES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
  // VER LAS NOTAS (2026-10-22, «que se vean mejor las notas que se tocan»): cada nota tiene SU color, el
  // mismo en todas las canciones (do rojo, re naranja, mi amarillo, fa verde, sol turquesa, la morado,
  // si rosa, como los tubos de colores de clase de música). Así una tecla se reconoce por el color y la
  // misma nota a la octava se ve hermana.
  const TONO_POR_NOTA = [0, 18, 32, 44, 54, 100, 140, 175, 200, 262, 290, 322];
  const tonoDe = (midi) => `hsl(${TONO_POR_NOTA[((midi % 12) + 12) % 12]}, 85%, 60%)`;
  const MS_DE_LA_MARCA = 520;               // lo que dura el ✓ / ✕ sobre la tecla tocada

  let escenario = null, tema = EscenariosRavero.temaDe('');
  let melodia = [], teclas = [];            // teclas: [{ midi, x, y, radio, tono }]
  let frase = [], largo = LARGO_INICIAL, fase = 'escucha';   // escucha | turno | pausa-corta
  let escucha = [];                         // [{ tecla, momento }] lo programado para oír
  let tocadas = 0, fallos = 0, puntos = 0, frasesSeguidas = 0;
  let turnoDesde = 0;
  const brillos = Array(TECLAS_MAXIMAS).fill(0);
  const marcas = Array(TECLAS_MAXIMAS).fill(null);   // { acierto, desde }: lo que le pasó a la última pulsación
  let mensaje = null;
  let llave = null;                         // { para, nombreDelDestino, vuelveA }: se está abriendo un portal
  let fallosDeLaLlave = 0;                  // en esta llave: al segundo se cierra el portal

  // Las teclas: las notas distintas de la melodía (las más usadas, hasta ocho), de grave a agudo,
  // en un arco. La melodía se queda con las notas que caben en ellas.
  function prepararCancion(partida) {
    const musica = partida.musica;
    const partitura = musica.partitura || { pistas: {} };
    const notas = melodiaDe(partitura).map((nota) => nota.midi);
    const cuenta = new Map();
    for (const midi of notas) cuenta.set(midi, (cuenta.get(midi) || 0) + 1);
    let alturas = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, TECLAS_MAXIMAS).map(([midi]) => midi).sort((a, b) => a - b);
    if (alturas.length < 4) {
      // Sin melodía (o casi): la escala de la canción desde su tónica.
      const tonica = Number.isFinite(partitura.raiz) ? partitura.raiz : 60;
      alturas = [0, 2, 3, 5, 7, 8, 10, 12].map((intervalo) => tonica + intervalo);
    }
    const tonos = [...alturas];
    melodia = notas.filter((midi) => tonos.includes(midi));
    if (melodia.length < LARGO_PARA_SUBIR + 2) melodia = tonos.concat(tonos.slice().reverse());
    teclas = tonos.map((midi, indice) => {
      const fraccion = tonos.length > 1 ? indice / (tonos.length - 1) : 0.5;
      const angulo = Math.PI * (0.92 - 0.84 * fraccion);
      const octavaDeArriba = tonos.some((otra) => otra < midi && (midi - otra) % 12 === 0);
      return { midi, x: ANCHO / 2 + Math.cos(angulo) * 300, y: ALTO - 70 - Math.sin(angulo) * 190, radio: 38, tono: tonoDe(midi), octavaDeArriba };
    });
    marcas.fill(null);
    const genero = partitura.genero || (partida.niveles.nivel && partida.niveles.nivel.genero) || '';
    escenario = EscenariosRavero.crear({ genero, semilla: `${partitura.huella || genero}:eco`, ancho: ANCHO, alto: ALTO, horizonte: ALTO - 30, velocidad: 25 });
    tema = escenario.tema;
    musica.fijarCapa('melodia', 0);          // la melodía la pones tú
    fallos = 0;
  }

  function avisar(texto, tono, ms = 900) { mensaje = { texto, tono, hasta: performance.now() + ms }; }

  // Las notas programadas en el instrumento no se pueden cancelar: lo que se evita es programar dos veces.
  let fraseProgramada = null;          // { musica, empieza }: la última frase que se mandó sonar
  let pausaCortaHasta = 0;             // reloj de audio (se para con la pausa): cuándo acaba la pausa corta
  let fraseARepetir = null;            // tras un fallo, la misma frase otra vez; tras un acierto, null

  // Manda sonar `notasDeLaFrase` a tempo desde el compás siguiente y abre la escucha.
  function programarFrase(partida, notasDeLaFrase) {
    const musica = partida.musica;
    frase = notasDeLaFrase;
    // A tempos rápidos, una nota por pulso; a tempos lentos, dos por pulso sería atropellado igual: una por pulso.
    const segundosPorPulso = 60 / musica.manifiesto.tempo;
    const separacion = segundosPorPulso < 0.42 ? segundosPorPulso * 2 : segundosPorPulso;
    const empieza = musica.proximoCompas();
    escucha = frase.map((tecla, indice) => {
      const momento = empieza + indice * separacion;
      instrumentoDe(musica).tocar('madera', teclas[tecla].midi, { en: momento, duracion: Math.min(0.6, separacion * 0.9), velocidad: 0.85 });
      return { tecla, momento };
    });
    turnoDesde = empieza + frase.length * separacion;
    tocadas = 0;
    fase = 'escucha';
    fraseARepetir = null;
    fraseProgramada = { musica, empieza };
  }

  // Una frase nueva: `largo` notas SEGUIDAS de la melodía, desde un punto al azar. Suena a tempo, desde el compás siguiente.
  function nuevaFrase(partida) {
    const musica = partida.musica;
    // Al empezar en una canción que no es la primera llegan dos avisos seguidos (empezar y
    // alCambiarDeCancion): si la frase de esta canción aún no ha empezado a sonar, vale esa.
    if (fase === 'escucha' && fraseProgramada && fraseProgramada.musica === musica && musica.contexto.currentTime < fraseProgramada.empieza) return;
    const inicio = Math.floor(Math.random() * Math.max(1, melodia.length - largo));
    programarFrase(partida, melodia.slice(inicio, inicio + largo).map((midi) => teclas.findIndex((tecla) => tecla.midi === midi)));
    musica.estado(largo >= 5 ? 'tension' : 'calma');
  }

  function cerrarElPortal(partida, motivo) {
    partida.musica.efecto('corte');
    fase = 'pausa-corta'; pausaCortaHasta = Infinity;
    partida.cruzarA(llave.vuelveA, { rotulo: ['El portal se cierra', motivo] });
  }

  function tocar(indice, partida) {
    if (partida.fase !== 'jugando' || indice < 0 || indice >= teclas.length) return;
    const musica = partida.musica;
    brillos[indice] = 1;
    partida.efectos.onda(teclas[indice].x, teclas[indice].y, teclas[indice].tono, 70, 380);
    instrumentoDe(musica).tocar('madera', teclas[indice].midi, { duracion: 0.45, velocidad: 0.85 });
    if (fase !== 'turno') return;                 // durante la escucha, tocar solo suena
    marcas[indice] = { acierto: frase[tocadas] === indice, desde: performance.now() };
    if (llave) {
      // La llave de un portal: la frase entera abre. El primer fallo repite la frase; el segundo cierra.
      if (frase[tocadas] !== indice) {
        fallosDeLaLlave += 1;
        if (fallosDeLaLlave >= INTENTOS_DE_LA_LLAVE()) { cerrarElPortal(partida, 'esa no era la frase'); return; }
        partida.sacudir(10);
        musica.efecto('corte');
        avisar('otra vez: escucha', color('--fallo'), 900);
        fase = 'pausa-corta'; fraseARepetir = frase.slice();
        pausaCortaHasta = musica.contexto.currentTime + 0.6;
        return;
      }
      tocadas += 1;
      partida.particulas.emitir(teclas[indice].x, teclas[indice].y, teclas[indice].tono, 10, 2.6);
      if (tocadas < frase.length) return;
      musica.efecto('subida');
      fase = 'pausa-corta'; pausaCortaHasta = Infinity;        // ya no se programa nada: se está cruzando
      partida.cruzarA(llave.para, { rotulo: ['¡Portal abierto!', llave.nombreDelDestino] });
      return;
    }
    if (frase[tocadas] === indice) {
      tocadas += 1; partida.voz.acierto();
      puntos += PUNTOS_POR_NOTA * (1 + partida.vuelta);
      partida.particulas.emitir(teclas[indice].x, teclas[indice].y, teclas[indice].tono, 10, 2.6);
      if (tocadas < frase.length) return;
      // Frase completa.
      frasesSeguidas += 1;
      puntos += PUNTOS_POR_FRASE * largo * (1 + partida.vuelta);
      avisar(`¡${largo} notas!`, tema.secundario);
      musica.efecto('subida');
      mejorDeLaPartida = Math.max(mejorDeLaPartida, largo);   // la frase que se acaba de acertar
      if (largo >= LARGO_PARA_SUBIR) {
        partida.rotulo('¡Frase más larga!', 'entra la canción siguiente', 1500);
        musica.efecto('subidon', { ya: true });
        partida.avanzar('tension');
        largo = LARGO_INICIAL;
      } else largo += 1;
      fase = 'pausa-corta'; fraseARepetir = null;
      pausaCortaHasta = musica.contexto.currentTime + 0.5;   // la cierra `actualizar`
    } else {
      // Fallo: se repite la misma frase; al tercero en esta canción, vuelve la anterior.
      fallos += 1; frasesSeguidas = 0; partida.voz.fallo();
      partida.sacudir(10);
      musica.efecto('corte');
      avisar('otra vez', color('--fallo'));
      if (fallos >= FALLOS_PARA_BAJAR && partida.cancion > 0 && !partida.cambiando) {
        partida.retroceder('calma');
        largo = LARGO_INICIAL;
        return;
      }
      if (fallos >= FALLOS_PARA_BAJAR) { fallos = 0; largo = Math.max(LARGO_INICIAL, largo - 1); }
      // La misma frase otra vez, a tempo: la lanza `actualizar` al acabar la pausa corta.
      fase = 'pausa-corta'; fraseARepetir = frase.slice();
      pausaCortaHasta = musica.contexto.currentTime + 0.6;
    }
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
    clave: 'eco',
    titulo: 'Eco',
    lema: 'Escucha y repite',
    // Como juego, la escalera; como llave de un portal, solo lo que hay que hacer para cruzar.
    instrucciones: () => (llave ? [
      `La llave del portal a ${llave.nombreDelDestino || 'otro juego'}: la canción toca tres notas de su melodía, escúchalas y repítelas en el teclado (1 a 3…, o los botones).`,
      'Si fallas una, la vuelves a oír y tienes otra oportunidad. Al segundo fallo, o sin tocar en tres compases, el portal se cierra y vuelves al juego.',
    ] : [
      'La canción toca un trozo de su melodía: repítelo en el teclado (1 a 8, o los botones).',
      'Cada acierto alarga la frase; con la más larga, canción siguiente. Tres fallos: la anterior.',
    ]),
    estadoInicial: 'calma',
    empezar(estaPartida) {
      mejorDeLaPartida = 0;
      puntos = 0; largo = LARGO_INICIAL; frasesSeguidas = 0;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      prepararCancion(estaPartida);
      fraseProgramada = null;          // partida nueva: su frase, con el largo inicial
      nuevaFrase(estaPartida);
    },
    alCambiarDeCancion(estaPartida) {
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      prepararCancion(estaPartida);
      nuevaFrase(estaPartida);
    },
    // Otro juego va a cruzar un portal: tres notas de la melodía de la canción que suena.
    alEntrarAlMundo(estaPartida, equipaje) {
      llave = { para: equipaje.llavePara, nombreDelDestino: equipaje.nombreDelDestino || '', vuelveA: equipaje.desde };
      puntos = equipaje.puntos; largo = LARGO_DE_LA_LLAVE; frasesSeguidas = 0; mensaje = null; fallosDeLaLlave = 0;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      prepararCancion(estaPartida);
      fraseProgramada = null;
      nuevaFrase(estaPartida);
    },
    alSalirDelMundo(estaPartida) {
      estaPartida.musica.fijarCapa('melodia', null);   // la melodía vuelve a ser de la canción
      llave = null; largo = LARGO_INICIAL;
    },
    puntos: () => puntos,
    resumen: () => (mejorDeLaPartida ? `frase más larga: ${mejorDeLaPartida} notas` : ''),
    marcador: () => `·   ${puntos}   ·   frase de ${largo}   ·   ${'✕'.repeat(fallos)}${'·'.repeat(Math.max(0, FALLOS_PARA_BAJAR - fallos))}`,
    progreso: () => (largo - LARGO_INICIAL) / (LARGO_PARA_SUBIR - LARGO_INICIAL + 1),
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      const oido = musica.contexto.currentTime - (musica.latencia || 0);
      // La pausa corta se cierra aquí y no con un setTimeout: si caía una pausa en medio, el
      // temporizador se perdía y el juego se quedaba colgado. Y mientras entra otra canción se
      // espera: su frase la lanza alCambiarDeCancion (antes sonaba una de la canción que se iba).
      if (fase === 'pausa-corta' && !estaPartida.cambiando && musica.contexto.currentTime >= pausaCortaHasta) {
        if (fraseARepetir) programarFrase(estaPartida, fraseARepetir);
        else nuevaFrase(estaPartida);
      }
      // La llave tiene plazo: tres compases desde que toca repetirla (se renueva si la frase se repite).
      if (llave && fase === 'turno' && musica.contexto.currentTime > turnoDesde + COMPASES_PARA_TOCAR_LA_LLAVE * 240 / musica.manifiesto.tempo) { cerrarElPortal(estaPartida, 'se pasó el tiempo'); return; }
      for (const nota of escucha) {
        if (nota.encendida || oido < nota.momento) continue;
        nota.encendida = true; brillos[nota.tecla] = 1;
        const tecla = teclas[nota.tecla];
        if (tecla) estaPartida.efectos.onda(tecla.x, tecla.y, tecla.tono, 110, 520);
      }
      if (fase === 'escucha' && oido >= turnoDesde) { fase = 'turno'; avisar('tu turno', tema.moneda, 700); musica.estado(largo >= 6 ? 'combate' : largo >= 4 ? 'tension' : 'calma'); }
      // Medio segundo de luz por nota (antes ×0,9 por fotograma: se apagaba en una décima y no se veía cuál sonó).
      const apagado = Math.pow(0.012, dt);
      for (let indice = 0; indice < brillos.length; indice += 1) brillos[indice] *= apagado;
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      if (!escenario) {
        if (musica) prepararCancion(estaPartida);
        else { pincel.fillStyle = '#0f1016'; pincel.fillRect(0, 0, ANCHO, ALTO); return; }
      }
      const reloj = musica && musica.sonando ? musica.tiempoEnBucle() : { vuelta: 0, segundos: 0, segundosDelBucle: 30 };
      escenario.dibujar(pincel, reloj.vuelta * reloj.segundosDelBucle + reloj.segundos, { latido, bombo: latido, intensidad: fase === 'turno' ? 0.8 : 0.3 });
      pincel.globalAlpha = 0.4; pincel.fillStyle = '#05060a'; pincel.fillRect(0, 0, ANCHO, ALTO); pincel.globalAlpha = 1;
      // Las teclas: se encienden al sonar; en tu turno, la que toca aún no se dice. Mientras la canción
      // toca la frase, las que no suenan se apagan un poco más para que la que suena salte a la vista.
      const ahora = performance.now();
      teclas.forEach((tecla, indice) => {
        const brillo = brillos[indice];
        const radio = tecla.radio * (1 + 0.28 * brillo);
        if (brillo > 0.05) {
          // Halo: dos anillos que se abren desde la tecla encendida.
          pincel.strokeStyle = tecla.tono; pincel.lineWidth = 6;
          pincel.globalAlpha = 0.55 * brillo; pincel.beginPath(); pincel.arc(tecla.x, tecla.y, radio + 10 + 16 * (1 - brillo), 0, Math.PI * 2); pincel.stroke();
          pincel.globalAlpha = 0.25 * brillo; pincel.beginPath(); pincel.arc(tecla.x, tecla.y, radio + 26 + 26 * (1 - brillo), 0, Math.PI * 2); pincel.stroke();
        }
        pincel.globalAlpha = (fase === 'escucha' ? 0.14 : 0.24) + 0.76 * brillo; pincel.fillStyle = tecla.tono;
        pincel.beginPath(); pincel.arc(tecla.x, tecla.y, radio, 0, Math.PI * 2); pincel.fill();
        if (brillo > 0.05) { pincel.globalAlpha = 0.55 * brillo; pincel.fillStyle = '#ffffff'; pincel.beginPath(); pincel.arc(tecla.x, tecla.y, radio * 0.45, 0, Math.PI * 2); pincel.fill(); }
        pincel.globalAlpha = fase === 'escucha' ? 0.55 + 0.45 * brillo : 0.9; pincel.strokeStyle = tecla.tono; pincel.lineWidth = 3;
        pincel.beginPath(); pincel.arc(tecla.x, tecla.y, radio, 0, Math.PI * 2); pincel.stroke();
        // El nombre, con contorno oscuro (sobre el amarillo encendido el blanco solo no se lee).
        pincel.globalAlpha = 1; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
        pincel.font = `800 ${Math.round(17 + 7 * brillo)}px system-ui`; pincel.lineWidth = 4; pincel.strokeStyle = 'rgba(5, 6, 10, 0.75)'; pincel.lineJoin = 'round';
        pincel.strokeText(NOMBRES[tecla.midi % 12], tecla.x, tecla.y - 6); pincel.fillStyle = '#ffffff'; pincel.fillText(NOMBRES[tecla.midi % 12], tecla.x, tecla.y - 6);
        if (tecla.octavaDeArriba) { pincel.beginPath(); pincel.arc(tecla.x, tecla.y - 24 - 4 * brillo, 3, 0, Math.PI * 2); pincel.fill(); }   // la misma nota, más aguda
        pincel.globalAlpha = 0.6; pincel.font = '12px system-ui'; pincel.fillText(JuegosRavero.esTactil() ? '' : String(indice + 1), tecla.x, tecla.y + 15);
        // Lo que le pasó a tu pulsación: ✓ verde o ✕ roja encima de la tecla, que sube y se va.
        const marca = marcas[indice];
        if (marca && ahora - marca.desde < MS_DE_LA_MARCA) {
          const avance = (ahora - marca.desde) / MS_DE_LA_MARCA;
          pincel.globalAlpha = 1 - avance; pincel.font = '900 30px system-ui';
          pincel.strokeText(marca.acierto ? '✓' : '✕', tecla.x, tecla.y - tecla.radio - 18 - 22 * avance);
          pincel.fillStyle = marca.acierto ? color('--a-tiempo') : color('--fallo');
          pincel.fillText(marca.acierto ? '✓' : '✕', tecla.x, tecla.y - tecla.radio - 18 - 22 * avance);
          if (!marca.acierto) { pincel.globalAlpha = 0.8 * (1 - avance); pincel.strokeStyle = color('--fallo'); pincel.lineWidth = 5; pincel.beginPath(); pincel.arc(tecla.x, tecla.y, tecla.radio + 4, 0, Math.PI * 2); pincel.stroke(); }
        }
        pincel.globalAlpha = 1;
      });
      // La frase: una bola por nota, más alta cuanto más aguda (se ve la forma de la melodía). Al
      // escucharla, cada bola se enciende con el color de su nota cuando suena; en tu turno vuelven a
      // vacías y se llenan con las que repites. En difícil la forma no se enseña en tu turno.
      const separacionDePuntos = 34, empieza = ANCHO / 2 - (frase.length - 1) * separacionDePuntos / 2;
      const alturasDeLaFrase = frase.map((tecla) => (teclas[tecla] ? teclas[tecla].midi : 60));
      const masGrave = Math.min(...alturasDeLaFrase), masAguda = Math.max(...alturasDeLaFrase);
      const conForma = fase !== 'turno' || llave || estaPartida.dificultad.exigencia <= 1;
      const puntoDe = (indice) => ({ x: empieza + indice * separacionDePuntos, y: conForma && masAguda > masGrave ? 142 - 38 * (alturasDeLaFrase[indice] - masGrave) / (masAguda - masGrave) : 122 });
      const sonada = (indice) => (fase === 'escucha' ? !!(escucha[indice] && escucha[indice].encendida) : indice < tocadas);
      pincel.strokeStyle = 'rgba(255, 255, 255, 0.35)'; pincel.lineWidth = 2; pincel.beginPath();
      for (let indice = 1; indice < frase.length && sonada(indice); indice += 1) { const antes = puntoDe(indice - 1), punto = puntoDe(indice); pincel.moveTo(antes.x, antes.y); pincel.lineTo(punto.x, punto.y); }
      pincel.stroke();
      frase.forEach((teclaDeLaNota, indice) => {
        const punto = puntoDe(indice), tecla = teclas[teclaDeLaNota];
        if (!tecla) return;
        if (sonada(indice)) {
          const latidoDeLaBola = fase === 'escucha' ? brillos[teclaDeLaNota] : (indice === tocadas - 1 ? brillos[teclaDeLaNota] : 0);
          pincel.globalAlpha = 1; pincel.fillStyle = tecla.tono;
          pincel.beginPath(); pincel.arc(punto.x, punto.y, 10 + 5 * latidoDeLaBola, 0, Math.PI * 2); pincel.fill();
          pincel.font = '700 11px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.fillStyle = '#ffffff';
          pincel.fillText(NOMBRES[tecla.midi % 12], punto.x, punto.y + 22);
        } else {
          pincel.globalAlpha = 0.5; pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 2;
          pincel.beginPath(); pincel.arc(punto.x, punto.y, 9, 0, Math.PI * 2); pincel.stroke();
        }
      });
      pincel.globalAlpha = 1;
      pincel.fillStyle = color('--texto'); pincel.font = '700 22px system-ui'; pincel.textAlign = 'center';
      pincel.fillText(fase === 'turno' ? 'Tu turno' : fase === 'escucha' ? 'Escucha…' : '', ANCHO / 2, 70);
      if (llave) { pincel.font = '600 14px system-ui'; pincel.fillStyle = tema.moneda; pincel.fillText(`la llave del portal · ${llave.nombreDelDestino}`, ANCHO / 2, 46); }
      if (mensaje && performance.now() < mensaje.hasta) {
        pincel.globalAlpha = Math.min(1, (mensaje.hasta - performance.now()) / 300); pincel.fillStyle = mensaje.tono; pincel.font = '800 30px system-ui';
        pincel.fillText(mensaje.texto, ANCHO / 2, 196);   // entre la frase y las teclas: no tapa ninguna
        pincel.globalAlpha = 1;
      }
    },
  });

  addEventListener('keydown', (evento) => {
    const indice = TECLAS_DEL_TECLADO.indexOf(evento.key);
    if (indice < 0 || evento.repeat) return;
    evento.preventDefault();
    tocar(indice, partida);
  });
  lienzo.addEventListener('pointerdown', (evento) => {
    if (partida.fase !== 'jugando') return;
    const caja = lienzo.getBoundingClientRect();
    const x = (evento.clientX - caja.left) * (ANCHO / caja.width), y = (evento.clientY - caja.top) * (ALTO / caja.height);
    const indice = teclas.findIndex((tecla) => Math.hypot(tecla.x - x, tecla.y - y) < tecla.radio + 12);
    if (indice >= 0) tocar(indice, partida);
  });

  window.RaveroEco = Object.freeze({
    estado: () => ({ fase: partida.fase, turno: fase, frase: frase.slice(), tocadas, largo, fallos, puntos, teclas: teclas.map((tecla) => tecla.midi), nivel: partida.niveles && partida.niveles.indice + 1, cambiando: partida.cambiando }),
    tocar: (indice) => tocar(indice, partida),
  });
})();
