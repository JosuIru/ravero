/**
 * FRASES ROBADAS (2026-10-21, a petición: «que sea realmente divertido y casi adictivo»). Pregunta y
 * respuesta de IMPROVISACIÓN, no de memoria: la canción toca una pregunta, tú contestas lo que quieras
 * en un teclado que solo tiene las notas de su melodía, y contesta el rival (el motor, o una segunda
 * persona con el mismo aparato). El motor juzga el ENCAJE de cada frase: cuánto cae en el acorde que
 * suena en ese compás, cuánto cae al pulso, si tiene la medida justa, y si de verdad contesta a la
 * pregunta (comparte notas con ella, acaba en la tónica o la quinta).
 *
 * Lo que la hace distinta de un juego de memoria:
 *   · EL ROBO: cada tres rondas, la canción se queda con la mejor frase (de quien sea) y la convierte en
 *     su melodía: es la pregunta siguiente, suena con el sinte del reproductor dentro de la mezcla, y
 *     la melodía de verdad calla desde el principio. Oyes TU frase tocada por la canción.
 *   · EL CAMBIO DE ROPA: cada dos robos, la canción siguiente entra (con el remate del último compás) y
 *     la frase robada viaja con ella, transportada a la tonalidad nueva: lo que era pop vuelve en goa.
 *   · LAS TRAMPAS: a partir de la tercera ronda, a veces la ronda viene A OSCURAS (el teclado no dice
 *     qué nota es cada tecla: de oído) o EN ESPEJO (contestar la pregunta del revés vale un extra).
 *   · EL MOTOR CONTESTA DE VERDAD: varía la pregunta (la transporta por la escala, la invierte, la
 *     adorna) y, según la dificultad, se equivoca más o menos. Se le puede ganar.
 *
 * EN RED (frases-red.js): dos aparatos, cada uno con su canción, que se pasan las frases por el relé del
 * mando. Aquí la conversación es de verdad: tu frase es la pregunta del otro y la suya, la tuya. Cada
 * ronda en red es pregunta (la frase del rival), tu turno y juicio; si la del rival no ha llegado, se
 * espera al compás siguiente a que llegue. El anfitrión decide los robos y los cambios de ropa y se los
 * manda al otro. I invita (abre sala y copia el enlace); el invitado abre el enlace y ya.
 * Probado el 10-21 con dos navegadores contra el relé de casa (`npm run casa` en mando-ravero/rele-nube,
 * `?rele=ws://localhost:8787`): conversación alterna, robo repartido. OJO al probar con pestañas: la de
 * atrás no pinta fotogramas y su juego no avanza; y al cambiar de pestaña o de app el juego se pausa.
 * Una ronda son siete compases: pregunta (2), tu turno (2), el turno del rival (2) y el juicio (1). No
 * se acaba: las frases robadas se encadenan canción tras canción (el «motivo de la noche»). La ⏺ graba
 * lo que suena, que es la canción con vuestras frases.
 */
(function () {
  'use strict';
  const { melodiaDe, color } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const TECLAS_MAXIMAS = 8, TECLAS_DEL_TECLADO = ['1', '2', '3', '4', '5', '6', '7', '8'];
  const NOMBRES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
  const ESCALAS = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };
  // Ronda corta (10-21): pregunta 1, tu turno 2, el motor 1 (te devuelve tu frase al doble si no cabe) y el juicio
  // sale encima del turno del motor. A dos y en red el juicio tiene su compás, porque no hay turno del motor que lo tape.
  const COMPASES = { pregunta: 1, turno: 2, motor: 1, juicio: 1 };
  const RONDAS_POR_ROBO = 3, ROBOS_POR_CAMBIO_DE_ROPA = 2, RONDA_DESDE_LA_QUE_HAY_TRAMPAS = 3, PROBABILIDAD_DE_TRAMPA = 0.4;
  const NOTAS_MAXIMAS_POR_FRASE = 12, PUNTOS_POR_ENCAJE = 1, PUNTOS_POR_GANAR_LA_RONDA = 40, PUNTOS_POR_ROBO = 150, EXTRA_DEL_ESPEJO = 25;
  const ERRORES_DEL_MOTOR = { facil: 0.4, normal: 0.22, dificil: 0.08 };   // probabilidad de cambiar cada nota por una cualquiera

  let teclas = [];                           // [{ midi, x, y, radio, tono }]
  let melodia = [], escala = [], raiz = 60, compasesDelBucle = 16, segundosPorCompas = 2, segundosPorPaso = 0.125, compasesDePartitura = [];
  let jugadores = [{ nombre: 'Tú', puntos: 0, robos: 0 }, { nombre: 'El motor', puntos: 0, robos: 0 }];
  let aDos = false;
  // EN RED: el rival está en otro aparato. `pendiente` es su última frase aún no usada como pregunta.
  let enRed = false;
  const red = { soyAnfitrion: false, rival: 'Rival', pendiente: null, esperando: false, enlace: null, estado: '', ultimaRondaEnviada: 0 };
  let ronda = null;                          // { numero, compasInicio, segmentos: [{ tipo, jugador, desde, hasta }], trampa, pregunta: [notas], frases: [[], []], juicio }
  let rondasJugadas = 0, robos = 0, motivo = null, motivoDe = '';   // motivo: [{ desfase (en pasos), midi }]
  let frasesRecientes = [];                  // las últimas tres rondas: { notas, encaje, jugador }
  let compasVisto = -1, segmentoVisto = -1;
  const brillos = Array(TECLAS_MAXIMAS).fill(0);
  const sostenidas = Array(TECLAS_MAXIMAS).fill(null);   // la nota que sigue sonando mientras el dedo o la tecla siguen
  let mensaje = null;                        // { texto, tono, hasta }
  let avisosDeNota = [];                     // veredicto de cada nota al tocarla: { x, y, texto, tono, hasta }
  let escenario = null, tema = EscenariosRavero.temaDe('');
  let escuchaProgramada = [];                // [{ tecla, momento }] para encender las teclas al sonar

  // ─── la canción: teclas, escala, raíces de compás ───
  function prepararCancion(partida) {
    const musica = partida.musica;
    const partitura = musica.partitura || { pistas: {} };
    const notas = melodiaDe(partitura).map((nota) => nota.midi);
    const cuenta = new Map();
    for (const midi of notas) cuenta.set(midi, (cuenta.get(midi) || 0) + 1);
    let alturas = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, TECLAS_MAXIMAS).map(([midi]) => midi).sort((a, b) => a - b);
    raiz = Number.isFinite(partitura.raiz) ? partitura.raiz : 60;
    escala = ESCALAS[partitura.escala] || ESCALAS.minor;
    if (alturas.length < 4) alturas = [0, 1, 2, 3, 4, 5, 6, 7].map((grado) => raiz + escala[grado % escala.length] + 12 * Math.floor(grado / escala.length));
    melodia = notas.filter((midi) => alturas.includes(midi));
    if (melodia.length < 6) melodia = alturas.concat(alturas.slice().reverse());
    teclas = alturas.map((midi, indice) => {
      const fraccion = alturas.length > 1 ? indice / (alturas.length - 1) : 0.5;
      const angulo = Math.PI * (0.92 - 0.84 * fraccion);
      return { midi, x: ANCHO / 2 + Math.cos(angulo) * 300, y: ALTO - 66 - Math.sin(angulo) * 165, radio: 38, tono: `hsl(${Math.round(200 + fraccion * 160) % 360}, 75%, 62%)` };
    });
    compasesDePartitura = partitura.compases || [];
    compasesDelBucle = Math.max(1, compasesDePartitura.length || musica.manifiesto.compasesDelBucle || 16);
    segundosPorCompas = 240 / musica.manifiesto.tempo;
    segundosPorPaso = segundosPorCompas / 16;
    const genero = partitura.genero || (partida.niveles.nivel && partida.niveles.nivel.genero) || '';
    escenario = EscenariosRavero.crear({ genero, semilla: `${partitura.huella || genero}:frases`, ancho: ANCHO, alto: ALTO, horizonte: ALTO - 30, velocidad: 25 });
    tema = escenario.tema;
    musica.fijarCapa('melodia', 0);          // la melodía son vuestras frases
  }
  const raizDelCompas = (compas) => { const dato = compasesDePartitura[((compas % compasesDelBucle) + compasesDelBucle) % compasesDelBucle]; return dato && Number.isFinite(dato.raiz) ? dato.raiz : raiz % 12; };
  const enLaEscala = (midi) => escala.includes((((midi - raiz) % 12) + 12) % 12);
  function acordeDelCompas(compas) {
    const fundamental = raizDelCompas(compas);
    const tercera = enLaEscala(fundamental + 4) && !enLaEscala(fundamental + 3) ? 4 : enLaEscala(fundamental + 3) ? 3 : 4;
    return [fundamental % 12, (fundamental + tercera) % 12, (fundamental + 7) % 12];
  }
  const teclaMasCercana = (midi) => teclas.reduce((mejor, tecla, indice) => (Math.abs(tecla.midi - midi) < Math.abs(teclas[mejor].midi - midi) ? indice : mejor), 0);

  // ─── el reloj: compás absoluto ───
  const compasActual = (musica) => { const { vuelta, segundos } = musica.tiempoEnBucle(); return vuelta * compasesDelBucle + Math.floor(segundos / segundosPorCompas); };
  const inicioDelCompas = (musica, compas) => musica.inicio + compas * segundosPorCompas;

  // ─── la ronda ───
  function nuevaRonda(partida, compasInicio) {
    const numero = rondasJugadas + 1;
    const segmentos = [];
    let compas = compasInicio;
    const plan = enRed ? [['pregunta', -1, COMPASES.pregunta], ['turno', 0, COMPASES.turno], ['juicio', -1, COMPASES.juicio]]
      : aDos ? [['pregunta', -1, COMPASES.pregunta], ['turno', 0, COMPASES.turno], ['turno', 1, COMPASES.turno], ['juicio', -1, COMPASES.juicio]]
        : [['pregunta', -1, COMPASES.pregunta], ['turno', 0, COMPASES.turno], ['turno', 1, COMPASES.motor]];
    for (const [tipo, jugador, compases] of plan) {
      segmentos.push({ tipo, jugador, desde: compas, hasta: compas + compases });
      compas += compases;
    }
    const trampa = numero >= RONDA_DESDE_LA_QUE_HAY_TRAMPAS && Math.random() < PROBABILIDAD_DE_TRAMPA ? (Math.random() < 0.5 ? 'oscuras' : 'espejo') : null;
    const fraseDelRival = enRed && red.pendiente ? red.pendiente : null;
    red.pendiente = null; red.esperando = false;
    ronda = { numero, compasInicio, segmentos, trampa, pregunta: enElCompas(fraseDelRival ? fraseDelRival.notas.map((nota) => ({ ...nota })) : preguntaDeLaRonda(), COMPASES.pregunta), frases: [[], fraseDelRival ? fraseDelRival.notas : []], fraseDelRival, juicio: null, motorProgramado: false };
    segmentoVisto = -1;
    if (trampa === 'oscuras') partida.rotulo('A OSCURAS', 'esta ronda el teclado no dice sus notas: de oído', 1800);
    else if (trampa === 'espejo') partida.rotulo('EN ESPEJO', `contesta la pregunta del revés: +${EXTRA_DEL_ESPEJO}`, 1800);
  }
  // La pregunta: el motivo robado si lo hay; si no, un trozo de la melodía de la canción (3 a 5 notas, a corcheas).
  function preguntaDeLaRonda() {
    if (motivo) return motivo.map((nota) => ({ ...nota }));   // (si no cabe en el compás de la pregunta, enElCompas la dobla)
    // La primera pregunta de la partida es TU tema (jugadores.js), si lo tienes: la canción te habla con tu frase.
    const temaPropio = rondasJugadas === 0 && !aDos && !enRed && window.JugadoresRavero ? JugadoresRavero.notasDelTema(raiz, escala) : [];
    if (temaPropio.length >= 3) {
      mensaje = { texto: `la canción te pregunta con tu tema`, tono: tema.moneda, hasta: performance.now() + 2200 };
      return temaPropio.map((nota) => ({ desfase: nota.paso, midi: teclas[teclaMasCercana(nota.midi)].midi, largo: nota.largo }));
    }
    const largo = 3 + Math.floor(Math.random() * 3);
    const inicio = Math.floor(Math.random() * Math.max(1, melodia.length - largo));
    return melodia.slice(inicio, inicio + largo).map((midi, indice) => ({ desfase: indice * 2 + (indice >= 2 ? 1 : 0), midi }));
  }
  // Una frase que no cabe en `compases` se toca AL DOBLE (los desfases a la mitad): la idea es la misma, más rápida.
  function enElCompas(notas, compases) {
    const pasos = compases * 16;
    if (!notas.some((nota) => nota.desfase >= pasos)) return notas;
    return notas.map((nota) => ({ ...nota, desfase: Math.round(nota.desfase / 2), largo: nota.largo ? Math.max(1, Math.round(nota.largo / 2)) : nota.largo })).filter((nota) => nota.desfase < pasos);
  }
  function programarFrase(musica, notas, compasDesde, velocidad) {
    escuchaProgramada = [];
    const inicio = inicioDelCompas(musica, compasDesde);
    for (const nota of notas) {
      const momento = inicio + nota.desfase * segundosPorPaso;
      if (momento < musica.contexto.currentTime) continue;
      musica.tocarNota(nota.midi, { en: momento, velocidad, duracion: segundosPorPaso * Math.max(1.5, nota.largo || 3) });
      escuchaProgramada.push({ tecla: teclaMasCercana(nota.midi), momento });
    }
  }
  // Lo que suena solo en un segmento: la pregunta, o la respuesta del motor. Una vez por segmento.
  function programarSegmento(partida, segmento) {
    if (segmento.programado) return;
    segmento.programado = true;
    const musica = partida.musica;
    if (segmento.tipo === 'pregunta') programarFrase(musica, ronda.pregunta, segmento.desde, 0.9);
    else if (segmento.tipo === 'turno' && segmento.jugador === 1 && !aDos) {
      // Contesta a TU frase si la hay (es un diálogo); si te quedaste callado, a la pregunta.
      const aQueContesta = ronda.frases[0].length >= 2 ? ronda.frases[0] : ronda.pregunta;
      ronda.frases[1] = enElCompas(respuestaDelMotor(partida, aQueContesta, segmento.desde), segmento.hasta - segmento.desde);
      ronda.motorContestaATuFrase = aQueContesta === ronda.frases[0];
      programarFrase(musica, ronda.frases[1], segmento.desde, 0.8);
    }
  }
  // La respuesta del motor: una variación de la pregunta, con sus errores según la dificultad.
  function respuestaDelMotor(partida, pregunta, compasDelTurno) {
    const variacion = ['transporte', 'espejo', 'adorno'][Math.floor(Math.random() * 3)];
    let notas = pregunta.map((nota) => ({ ...nota, midi: teclas[teclaMasCercana(nota.midi)].midi }));
    ronda.variacionDelMotor = variacion;
    if (variacion === 'transporte') {
      const salto = [-2, -1, 1, 2][Math.floor(Math.random() * 4)];
      notas = notas.map((nota) => ({ ...nota, midi: teclas[Math.max(0, Math.min(teclas.length - 1, teclaMasCercana(nota.midi) + salto))].midi }));
    } else if (variacion === 'espejo') {
      const alturas = notas.map((nota) => nota.midi).reverse();
      notas = notas.map((nota, indice) => ({ ...nota, midi: alturas[indice] }));
    } else if (notas.length < NOTAS_MAXIMAS_POR_FRASE - 1) {
      const ultima = notas[notas.length - 1];
      notas.push({ desfase: ultima.desfase + 2, midi: teclas[Math.max(0, teclaMasCercana(ultima.midi) - 1)].midi });
      notas.push({ desfase: ultima.desfase + 4, midi: teclas[teclaMasCercana(ultima.midi)].midi });
    }
    // Acabar en la tónica o la quinta del compás: el motor sabe lo que juzga.
    const acorde = acordeDelCompas(compasDelTurno + 1);
    const final = teclas.find((tecla) => tecla.midi % 12 === acorde[0]) || teclas.find((tecla) => tecla.midi % 12 === acorde[2]);
    if (final && Math.random() < 0.7) notas[notas.length - 1].midi = final.midi;
    const errores = ERRORES_DEL_MOTOR[partida.dificultad.clave] ?? 0.22;
    notas = notas.map((nota) => (Math.random() < errores ? { ...nota, midi: teclas[Math.floor(Math.random() * teclas.length)].midi } : nota));
    return notas;
  }

  // ─── el juez ───
  function evaluar(notas, compasDelTurno, pregunta, trampa) {
    if (!notas.length) return { encaje: 0, acorde: 0, ritmo: 0, medida: 0, respuesta: 0, texto: 'silencio' };
    let acorde = 0, ritmo = 0;
    for (const nota of notas) {
      const tonos = acordeDelCompas(compasDelTurno + Math.floor(nota.desfase / 16));
      const clase = ((nota.midi % 12) + 12) % 12;
      // (Calibrado el 10-21 con un piloto que aporrea al azar: sacaba 95. Ahora el azar ronda 60 y una
      // frase pensada —acorde en los pulsos, cierre en la tónica— pasa de 90.)
      acorde += tonos.includes(clase) ? 1 : enLaEscala(nota.midi) ? 0.45 : 0.1;
      const paso = Math.round(nota.desfase);
      ritmo += paso % 4 === 0 ? 1 : paso % 2 === 0 ? 0.7 : 0.35;
    }
    acorde /= notas.length; ritmo /= notas.length;
    const medida = notas.length >= 3 && notas.length <= 8 ? 1 : notas.length < 3 ? 0.6 : 0.75;
    const clasesDeLaPregunta = new Set(pregunta.map((nota) => nota.midi % 12));
    const comparte = notas.some((nota) => clasesDeLaPregunta.has(nota.midi % 12)) ? 0.5 : 0;
    const tonosFinales = acordeDelCompas(compasDelTurno + 1);
    const ultima = notas[notas.length - 1].midi % 12;
    const cierra = ultima === tonosFinales[0] || ultima === tonosFinales[2] ? 0.5 : 0;
    const respuesta = comparte + cierra;
    let encaje = 100 * (0.45 * acorde + 0.3 * ritmo + 0.1 * medida + 0.15 * respuesta);
    let texto = acorde >= 0.85 ? 'en el acorde' : acorde >= 0.6 ? 'en la escala' : 'fuera del acorde';
    if (trampa === 'espejo') {
      const alReves = pregunta.map((nota) => nota.midi).reverse();
      const esEspejo = notas.length >= alReves.length && alReves.every((midi, indice) => notas[indice].midi === midi);
      if (esEspejo) { encaje += EXTRA_DEL_ESPEJO; texto = '¡espejo!'; }
    }
    if (trampa === 'oscuras') encaje *= 1.2;
    // El consejo: lo que más le faltó a la frase, dicho en una línea (para que el número se entienda).
    const flojos = [[acorde, `pisa las teclas con anillo: son las del acorde`], [ritmo, 'cae en los pulsos (sigue el bombo)'], [respuesta - cierra, `repite alguna nota de la pregunta`], [cierra, `acaba en ${NOMBRES[tonosFinales[0]]} o ${NOMBRES[tonosFinales[2]]}`], [medida, notas.length < 3 ? 'toca al menos 3 notas' : 'con 8 notas sobra']];
    const consejo = flojos.reduce((peor, candidato) => (candidato[0] < peor[0] ? candidato : peor))[1];
    return { encaje: Math.round(Math.max(0, Math.min(130, encaje))), acorde, ritmo, medida, respuesta, texto, consejo: acorde >= 0.85 && ritmo >= 0.85 && respuesta >= 1 ? '¡redonda!' : consejo };
  }

  function juzgarLaRonda(partida) {
    const musica = partida.musica;
    if (enRed) { juzgarLaRondaEnRed(partida); return; }
    const turnos = ronda.segmentos.filter((segmento) => segmento.tipo === 'turno');
    const juicios = turnos.map((segmento, indice) => evaluar(ronda.frases[indice], segmento.desde, ronda.pregunta, ronda.trampa));
    ronda.juicio = juicios;
    juicios.forEach((juicio, indice) => { jugadores[indice].puntos += juicio.encaje * PUNTOS_POR_ENCAJE; frasesRecientes.push({ notas: ronda.frases[indice], encaje: juicio.encaje, jugador: indice }); });
    const ganador = juicios[0].encaje === juicios[1].encaje ? -1 : juicios[0].encaje > juicios[1].encaje ? 0 : 1;
    if (ganador >= 0) jugadores[ganador].puntos += PUNTOS_POR_GANAR_LA_RONDA;
    if (juicios[0].encaje >= 60) partida.voz.acierto(); else if (juicios[0].encaje < 30) partida.voz.fallo();
    ronda.ganador = ganador;   // el veredicto se pinta en el lienzo (título + desglose), no como rótulo encima
    rondasJugadas += 1;
    frasesRecientes = frasesRecientes.slice(-2 * RONDAS_POR_ROBO);
    if (rondasJugadas % RONDAS_POR_ROBO === 0) robar(partida);
    musica.estado(robos === 0 ? 'tension' : 'combate');
  }
  // En red: se juzga la propia frase, se manda, y la del rival cuenta con el encaje que trajo.
  function juzgarLaRondaEnRed(partida) {
    const turno = ronda.segmentos.find((segmento) => segmento.tipo === 'turno');
    const mio = evaluar(ronda.frases[0], turno.desde, ronda.pregunta, ronda.trampa);
    const delRival = ronda.fraseDelRival ? { encaje: ronda.fraseDelRival.encaje, texto: 'su pregunta' } : { encaje: 0, texto: '' };
    ronda.juicio = [mio, delRival];
    jugadores[0].puntos += mio.encaje * PUNTOS_POR_ENCAJE;
    if (ronda.fraseDelRival) jugadores[1].puntos += delRival.encaje * PUNTOS_POR_ENCAJE;
    frasesRecientes.push({ notas: ronda.frases[0], encaje: mio.encaje, jugador: 0 });
    if (ronda.fraseDelRival) frasesRecientes.push({ notas: ronda.fraseDelRival.notas, encaje: delRival.encaje, jugador: 1 });
    if (mio.encaje >= 60) partida.voz.acierto(); else if (mio.encaje < 30) partida.voz.fallo();
    partida.rotulo(`Tu frase: ${mio.encaje}`, `${mio.texto}${ronda.fraseDelRival ? ` · la de ${red.rival}: ${delRival.encaje}` : ''} · va para ${red.rival}`, 2000);
    FrasesRed.enviar({ tipo: 'frases-frase', notas: ronda.frases[0].map((nota) => ({ desfase: Math.round(nota.desfase * 100) / 100, midi: nota.midi, largo: nota.largo || 2 })), encaje: mio.encaje, ronda: ronda.numero, nombre: nombreEnLaRed() });
    rondasJugadas += 1;
    frasesRecientes = frasesRecientes.slice(-2 * RONDAS_POR_ROBO);
    // Los robos y los cambios de ropa los decide el anfitrión y los reparte.
    if (red.soyAnfitrion && rondasJugadas % RONDAS_POR_ROBO === 0) robar(partida);
    partida.musica.estado(robos === 0 ? 'tension' : 'combate');
  }
  function recibirDeLaRed(dato, partida) {
    if (dato.tipo === 'red') {
      red.estado = dato.estado;
      if (dato.estado === 'rival') { partida.rotulo('¡Rival conectado!', 'empieza la conversación', 1800); if (red.soyAnfitrion) FrasesRed.enviar({ tipo: 'frases-inicio', cancion: partida.cancion, nombre: nombreEnLaRed() }); }
      else if (dato.estado === 'rechazado') partida.rotulo('El relé no admite la invitación', dato.motivo || 'enlace caducado o sala cerrada', 2600);
      return;
    }
    if (dato.tipo === 'frases-hola' || dato.tipo === 'frases-inicio') {
      if (dato.nombre) { red.rival = String(dato.nombre).slice(0, 16); jugadores[1].nombre = red.rival; }
      if (dato.tipo === 'frases-inicio') {
        red.estado = 'rival';   // la pantalla no recibe «presencia»: el saludo del anfitrión es su señal de que está
        if (!red.soyAnfitrion && Number.isInteger(dato.cancion) && dato.cancion !== partida.cancion && !partida.cambiando) partida.saltarA(dato.cancion, 'tension');
        if (!red.soyAnfitrion) FrasesRed.enviar({ tipo: 'frases-hola', nombre: nombreEnLaRed() });
      }
      return;
    }
    if (dato.tipo === 'frases-frase' && Array.isArray(dato.notas)) {
      red.pendiente = { notas: dato.notas.filter((nota) => Number.isFinite(nota.midi) && Number.isFinite(nota.desfase)).slice(0, NOTAS_MAXIMAS_POR_FRASE).map((nota) => ({ desfase: nota.desfase, midi: teclas[teclaMasCercana(nota.midi)].midi, largo: Math.max(1, Math.min(16, Number(nota.largo) || 2)) })), encaje: Math.max(0, Math.min(130, Number(dato.encaje) || 0)) };
      if (dato.nombre) { red.rival = String(dato.nombre).slice(0, 16); jugadores[1].nombre = red.rival; }
      if (red.esperando) mensaje = { texto: `llegó la frase de ${red.rival}`, tono: tema.moneda, hasta: performance.now() + 1500 };
      return;
    }
    if (dato.tipo === 'frases-robo' && !red.soyAnfitrion && Array.isArray(dato.notas)) {
      motivo = dato.notas.slice(0, NOTAS_MAXIMAS_POR_FRASE).map((nota) => ({ desfase: Math.round(nota.desfase), midi: teclas[teclaMasCercana(nota.midi)].midi }));
      motivoDe = String(dato.de || red.rival).slice(0, 16);
      robos += 1;
      if (motivoDe === nombreEnLaRed()) { motivoDe = 'Tú'; jugadores[0].robos += 1; jugadores[0].puntos += PUNTOS_POR_ROBO; }
      else { jugadores[1].robos += 1; jugadores[1].puntos += PUNTOS_POR_ROBO; }
      partida.musica.efecto('subidon', { ya: true }); partida.sacudir(8);
      partida.particulas.emitir(ANCHO / 2, ALTO / 2 - 40, tema.moneda, 50, 4); partida.efectos.confeti(ANCHO / 2, ALTO / 2 - 40, 60); partida.efectos.destello(tema.moneda, 1);
      partida.rotulo('¡ROBO!', `la canción se queda con la frase de ${motivoDe}`, 2600);
      return;
    }
    if (dato.tipo === 'frases-cancion' && !red.soyAnfitrion && !partida.cambiando) {
      partida.rotulo('¡Cambio de ropa!', 'la frase robada se va a la canción siguiente', 2000);
      partida.avanzar('combate');
    }
  }
  const nombreEnLaRed = () => (red.soyAnfitrion ? 'Anfitrión' : 'Invitado');
  function invitar(partida) {
    if (!window.FrasesRed) return;
    const { enlace } = FrasesRed.invitar({ nombre: jugadores[0].nombre });
    enRed = true; aDos = false; red.soyAnfitrion = true; red.enlace = enlace; red.esperando = false; red.pendiente = null;
    jugadores[0].nombre = 'Tú'; jugadores[1].nombre = red.rival;
    ronda = null;
    const compartir = () => (navigator.share ? navigator.share({ title: 'Frases robadas', text: 'Contéstame una frase', url: enlace }).catch(() => {}) : Promise.resolve());
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(enlace).catch(() => {});
    compartir();
    partida.rotulo('Sala abierta', 'enlace copiado: mándaselo a quien quieras y espera', 2600);
  }
  // EL ROBO: la mejor frase de las últimas rondas pasa a ser el motivo de la canción.
  function robar(partida) {
    const candidatas = frasesRecientes.filter((frase) => frase.notas.length >= 2);
    if (!candidatas.length) return;
    const mejor = candidatas.reduce((mayor, frase) => (frase.encaje > mayor.encaje ? frase : mayor));
    motivo = mejor.notas.map((nota) => ({ desfase: Math.round(nota.desfase), midi: nota.midi, largo: nota.largo || 2 })).slice(0, NOTAS_MAXIMAS_POR_FRASE);
    motivoDe = jugadores[mejor.jugador].nombre;
    // Tu frase robada es tu tema: vuelve en los demás juegos y en Ravero.
    if (mejor.jugador === 0 && !aDos) partida.guardarTema(motivo.map((nota) => ({ paso: nota.desfase, midi: nota.midi, largo: nota.largo })), 'frase robada');
    jugadores[mejor.jugador].robos += 1; jugadores[mejor.jugador].puntos += PUNTOS_POR_ROBO;
    robos += 1;
    partida.musica.efecto('subidon', { ya: true });
    partida.sacudir(8);
    partida.particulas.emitir(ANCHO / 2, ALTO / 2 - 40, tema.moneda, 50, 4); partida.efectos.confeti(ANCHO / 2, ALTO / 2 - 40, 60); partida.efectos.destello(tema.moneda, 1);
    partida.rotulo('¡ROBO!', `la canción se queda con la frase de ${motivoDe}`, 2600);
    if (enRed) FrasesRed.enviar({ tipo: 'frases-robo', notas: motivo, de: motivoDe === 'Tú' ? nombreEnLaRed() : motivoDe });
    // EL CAMBIO DE ROPA: cada dos robos, la canción siguiente (y la frase viaja con ella).
    if (robos % ROBOS_POR_CAMBIO_DE_ROPA === 0 && !partida.cambiando) {
      partida.rotulo('¡Cambio de ropa!', 'la frase robada se va a la canción siguiente', 2000);
      if (enRed) FrasesRed.enviar({ tipo: 'frases-cancion' });
      partida.avanzar('combate');
    }
  }

  // ─── tocar ───
  function tocar(indice, partida) {
    if (partida.fase !== 'jugando' || indice < 0 || indice >= teclas.length) return;
    const musica = partida.musica;
    brillos[indice] = 1;
    if (sostenidas[indice]) soltar(indice, partida);
    const sostenida = musica.tocarNota(teclas[indice].midi, { velocidad: 0.85, sostenida: true });
    const momento = sostenida.momento;
    sostenidas[indice] = { sostenida, nota: null };
    partida.particulas.emitir(teclas[indice].x, teclas[indice].y, teclas[indice].tono, 8, 2.2);
    JuegosRavero.vibrar(10);
    if (!ronda) return;
    // Si es el turno de una persona, la nota entra en su frase (con su sitio exacto en el turno).
    const compas = Math.floor((momento - musica.inicio) / segundosPorCompas);
    const segmento = ronda.segmentos.find((candidato) => candidato.tipo === 'turno' && compas >= candidato.desde && compas < candidato.hasta);
    if (!segmento) return;
    if (segmento.jugador === 1 && !aDos) return;      // el turno del motor: solo suena
    const frase = ronda.frases[segmento.jugador];
    if (frase.length >= NOTAS_MAXIMAS_POR_FRASE) return;
    const desfase = (momento - inicioDelCompas(musica, segmento.desde)) / segundosPorPaso;
    const nota = { desfase, midi: teclas[indice].midi, largo: 2 };
    frase.push(nota);
    sostenidas[indice].nota = nota;
    // El veredicto de ESA nota, al momento: así se aprende qué juzga el juez sin leerlo.
    const enElAcorde = acordeDelCompas(compas).includes(teclas[indice].midi % 12), alPulso = Math.round(desfase) % 4 === 0;
    const texto = enElAcorde && alPulso ? '¡acorde y al pulso!' : enElAcorde ? 'acorde' : enLaEscala(teclas[indice].midi) ? (alPulso ? 'al pulso' : 'escala') : 'fuera';
    const tono = enElAcorde ? color('--a-tiempo') : enLaEscala(teclas[indice].midi) ? tema.moneda : color('--fallo');
    avisosDeNota.push({ x: teclas[indice].x, y: teclas[indice].y + teclas[indice].radio + 26, texto, tono, hasta: performance.now() + 900 });
    if (avisosDeNota.length > 6) avisosDeNota.shift();
  }

  // Al soltar la tecla la nota se apaga y su largo (en pasos, 1 a 16) se queda en la frase: así hay notas largas y cortas.
  function soltar(indice, partida) {
    const sostenida = sostenidas[indice];
    if (!sostenida) return;
    sostenidas[indice] = null;
    sostenida.sostenida.soltar();
    if (sostenida.nota && partida.musica) sostenida.nota.largo = Math.max(1, Math.min(16, Math.round((partida.musica.contexto.currentTime - sostenida.sostenida.momento) / segundosPorPaso)));
  }
  function soltarTodas(partida) { for (let indice = 0; indice < sostenidas.length; indice += 1) soltar(indice, partida); }

  function cambiarModo(partida) {
    if (enRed) { partida.rotulo('En red', `estás jugando con ${red.rival}`, 1200); return; }
    aDos = !aDos;
    jugadores[0].nombre = aDos ? 'Jugador 1' : 'Tú';
    jugadores[1].nombre = aDos ? 'Jugador 2' : 'El motor';
    partida.rotulo(aDos ? 'A dos' : 'Contra el motor', aDos ? 'el mismo teclado, por turnos: pásale el aparato' : 'el motor contesta a tu frase', 1500);
  }

  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'frases',
    icono: '🎤', nombreCorto: 'frases robadas',
    titulo: 'Frases robadas',
    lema: 'Pregunta, respuesta y robo',
    instrucciones: [
      'Es una conversación: la canción toca una PREGUNTA (se encienden sus teclas), y en TU TURNO contestas con 3 a 8 notas. Luego contesta el rival y el juez puntúa las dos.',
      'Lo que puntúa, y lo que ves al tocar: las teclas con ANILLO son las del acorde de ahora (pisa ahí), tocar en los pulsos, y acabar en la nota con anillo más grave. Cada nota te dice al momento si entra.',
      'Cada tres rondas, ROBO: la mejor frase se queda en la canción y es la pregunta siguiente. Cada dos robos la canción cambia y se lleva tu frase. Desde la tercera ronda hay trampas (a oscuras, en espejo).',
      'M: contra el motor o a dos con el mismo aparato. I o 🔗: invita a otro aparato (se copia un enlace); allí contestan a tus frases con su propia canción.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: 'a dos / motor', tecla: 'm' }, { texto: '🔗 invitar', tecla: 'i' }],
    alCargar(estaPartida) { prepararCancion(estaPartida); },
    empezar(estaPartida) {
      jugadores = [{ nombre: aDos ? 'Jugador 1' : 'Tú', puntos: 0, robos: 0 }, { nombre: aDos ? 'Jugador 2' : 'El motor', puntos: 0, robos: 0 }];
      rondasJugadas = 0; robos = 0; motivo = null; motivoDe = ''; frasesRecientes = []; ronda = null; compasVisto = -1; mensaje = null; avisosDeNota = [];
      prepararCancion(estaPartida);
      // Se llega por un enlace de invitación: se entra en la sala y se espera la primera frase del anfitrión.
      const invitacion = window.FrasesRed && FrasesRed.invitacionDeLaDireccion();
      if (invitacion && !enRed) {
        enRed = true; aDos = false; red.soyAnfitrion = false; red.esperando = true; red.pendiente = null;
        jugadores[1].nombre = red.rival;
        FrasesRed.unirse(invitacion.codigo, invitacion.llave, { nombre: jugadores[0].nombre });
        estaPartida.rotulo('Invitación', 'conectando con la sala…', 2000);
      }
    },
    // La canción nueva: teclas nuevas y la frase robada transportada a su tonalidad.
    alCambiarDeCancion(estaPartida) {
      const raizVieja = raiz;
      prepararCancion(estaPartida);
      if (motivo) {
        const salto = ((raiz - raizVieja) % 12 + 18) % 12 - 6;
        motivo = motivo.map((nota) => ({ ...nota, midi: teclas[teclaMasCercana(nota.midi + salto)].midi }));
        estaPartida.rotulo(`La frase de ${motivoDe}, en ${estaPartida.niveles.nivel.nombre}`, 'escúchala con ropa nueva', 2200);
      }
      ronda = null; compasVisto = -1;
    },
    puntos: () => jugadores[0].puntos,
    marcador: () => `·   ${jugadores[0].nombre} ${jugadores[0].puntos}   ·   ${jugadores[1].nombre} ${jugadores[1].puntos}   ·   ronda ${rondasJugadas + 1}`,
    objetivo: () => {
      if (enRed && red.esperando) return `en red con ${red.rival}: tu frase es su pregunta y la suya, la tuya · esperando su frase`;
      const faltan = RONDAS_POR_ROBO - (rondasJugadas % RONDAS_POR_ROBO);
      return `contesta a la canción con las teclas del anillo, al pulso   ·   robo en ${faltan} ${faltan === 1 ? 'ronda' : 'rondas'}   ·   cambio de ropa en ${ROBOS_POR_CAMBIO_DE_ROPA - (robos % ROBOS_POR_CAMBIO_DE_ROPA)} robos`;
    },
    progreso: () => (rondasJugadas % RONDAS_POR_ROBO) / RONDAS_POR_ROBO,
    resumen: () => `${rondasJugadas} rondas · ${robos} robos (${jugadores[0].robos} tuyos) · motivo de la noche: ${motivo ? `${motivo.length} notas de ${motivoDe}` : 'aún ninguno'}`,
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      if (!musica || !musica.sonando || estaPartida.cambiando) return;
      const compas = compasActual(musica);
      if (compasVisto < 0) compasVisto = compas;
      // En red, la ronda siguiente espera a la frase del rival (salvo la primera del anfitrión, que abre la conversación).
      const puedeEmpezarRonda = !enRed || red.pendiente || (red.soyAnfitrion && rondasJugadas === 0);
      if (!ronda) { if (!puedeEmpezarRonda) { red.esperando = true; compasVisto = compas; return; } nuevaRonda(estaPartida, compas + 1); }
      const segmentoActivo = ronda.segmentos.findIndex((segmento) => compas >= segmento.desde && compas < segmento.hasta);
      if (compas >= ronda.segmentos[ronda.segmentos.length - 1].hasta) { if (puedeEmpezarRonda) nuevaRonda(estaPartida, compas); else { red.esperando = true; ronda = null; compasVisto = compas; return; } }
      else if (segmentoActivo >= 0 && segmentoActivo !== segmentoVisto) {
        segmentoVisto = segmentoActivo;
        const segmento = ronda.segmentos[segmentoActivo];
        programarSegmento(estaPartida, segmento);
        if (segmento.tipo === 'pregunta' && motivo) mensaje = { texto: `la canción toca la frase de ${motivoDe}`, tono: tema.moneda, hasta: performance.now() + 1600 };
        else if (segmento.tipo === 'turno' && segmento.jugador === 0 && rondasJugadas < 2) mensaje = { texto: rondasJugadas === 0 ? 'las teclas con anillo son las del acorde: pisa ahí, al pulso' : 'acaba en la tecla del anillo grueso: es la tónica', tono: tema.moneda, hasta: performance.now() + 2600 };
        else if (segmento.tipo === 'juicio') juzgarLaRonda(estaPartida);
        else if (segmento.tipo === 'turno' && segmento.jugador === 1 && !aDos && !enRed) { programarSegmento(estaPartida, segmento); juzgarLaRonda(estaPartida); }
      }
      // Lo que suena en el segmento siguiente (la pregunta, la respuesta del motor) se programa un poco
      // antes de que empiece: si se esperara a su compás, las primeras notas llegarían tarde.
      const siguiente = ronda.segmentos[Math.max(0, segmentoActivo) + 1];
      if (siguiente && inicioDelCompas(musica, siguiente.desde) - musica.contexto.currentTime < 0.35) programarSegmento(estaPartida, siguiente);
      const oido = musica.contexto.currentTime - (musica.latencia || 0);
      for (const nota of escuchaProgramada) if (!nota.encendida && oido >= nota.momento) { nota.encendida = true; brillos[nota.tecla] = 1; }
      for (let indice = 0; indice < brillos.length; indice += 1) brillos[indice] *= 0.9;
      compasVisto = compas;
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      if (!escenario) { pincel.fillStyle = '#0f1016'; pincel.fillRect(0, 0, ANCHO, ALTO); if (musica) prepararCancion(estaPartida); return; }
      const reloj = musica && musica.sonando ? musica.tiempoEnBucle() : { vuelta: 0, segundos: 0, segundosDelBucle: 30 };
      escenario.dibujar(pincel, reloj.vuelta * reloj.segundosDelBucle + reloj.segundos, { latido, bombo: latido, intensidad: 0.4 + 0.4 * Math.min(1, robos / 4) });
      const compas = musica && musica.sonando ? compasActual(musica) : 0;
      const segmentoActivo = ronda ? ronda.segmentos.findIndex((segmento) => compas >= segmento.desde && compas < segmento.hasta) : -1;
      const segmento = segmentoActivo >= 0 ? ronda.segmentos[segmentoActivo] : null;
      const faseDelCompas = musica && musica.sonando ? (reloj.segundos % segundosPorCompas) / segundosPorCompas : 0;

      // LA RONDA: cuatro tramos con la aguja.
      const xRonda = 60, anchoRonda = ANCHO - 120, yRonda = 102, total = ronda ? ronda.segmentos[ronda.segmentos.length - 1].hasta - ronda.compasInicio : 7;
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = '600 11px system-ui';
      if (ronda) {
        ronda.segmentos.forEach((tramo, indice) => {
          const x = xRonda + anchoRonda * (tramo.desde - ronda.compasInicio) / total, ancho = anchoRonda * (tramo.hasta - tramo.desde) / total;
          const tono = tramo.tipo === 'pregunta' ? tema.moneda : tramo.tipo === 'juicio' ? color('--tenue') : tramo.jugador === 0 ? color('--acento') : '#e0566a';
          pincel.globalAlpha = indice === segmentoActivo ? 0.9 : 0.35; pincel.fillStyle = tono;
          pincel.fillRect(x + 2, yRonda - 10, ancho - 4, 20);
          pincel.globalAlpha = 1; pincel.fillStyle = indice === segmentoActivo ? '#0f1016' : color('--texto');
          pincel.fillText(tramo.tipo === 'pregunta' ? 'pregunta' : tramo.tipo === 'juicio' ? 'juicio' : jugadores[tramo.jugador].nombre, x + ancho / 2, yRonda);
        });
        const aguja = xRonda + anchoRonda * Math.max(0, Math.min(total, compas - ronda.compasInicio + faseDelCompas)) / total;
        pincel.fillStyle = '#ffffff'; pincel.fillRect(aguja - 1, yRonda - 16, 2, 32);
      }

      // EL MOTIVO DE LA NOCHE: la frase robada, como cinta de puntos.
      if (motivo) {
        pincel.font = '600 12px system-ui'; pincel.fillStyle = tema.moneda; pincel.textAlign = 'left';
        pincel.fillText(`motivo de la noche · ${motivoDe}`, 24, 130);
        const alturas = motivo.map((nota) => nota.midi), minimo = Math.min(...alturas), maximo = Math.max(...alturas);
        motivo.forEach((nota) => { const x = 24 + nota.desfase * 7, y = 158 - (maximo > minimo ? (nota.midi - minimo) / (maximo - minimo) : 0.5) * 18; pincel.beginPath(); pincel.arc(x, y, 3.5, 0, Math.PI * 2); pincel.fill(); });
        pincel.textAlign = 'center';
      }

      // QUÉ TOCA AHORA, en grande.
      pincel.fillStyle = color('--texto'); pincel.font = '700 26px system-ui';
      let titulo = 'Escucha…', sub = '';
      let encajeEnVivo = null;
      if (segmento) {
        const quedan = Math.max(0, Math.ceil((segmento.hasta - compas - faseDelCompas) * 4));
        const siguiente = ronda.segmentos[segmentoActivo + 1];
        const vieneTuTurno = siguiente && siguiente.tipo === 'turno' && (siguiente.jugador === 0 || aDos);
        if (segmento.tipo === 'pregunta' && vieneTuTurno && quedan <= 2) { titulo = `Tu turno en ${quedan}…`; sub = 'prepara los dedos: contesta con las teclas del anillo'; }
        else if (segmento.tipo === 'pregunta') { titulo = motivo ? 'La canción pregunta con la frase robada' : 'La canción pregunta'; sub = 'escucha: ahora vas a contestar'; }
        else if (segmento.tipo === 'turno' && (segmento.jugador === 0 || aDos)) {
          const frase = ronda.frases[segmento.jugador];
          const enVivo = frase.length ? evaluar(frase, segmento.desde, ronda.pregunta, null) : null;
          encajeEnVivo = enVivo ? enVivo.encaje : 0;
          titulo = aDos ? `¡Turno de ${jugadores[segmento.jugador].nombre}!` : '¡Tu turno!';
          sub = frase.length ? `encaje ${encajeEnVivo} · ${frase.length} notas · ${quedan} pulsos` : `toca ya: ${quedan} pulsos`;
        }
        else if (segmento.tipo === 'turno' && !ronda.juicio) { titulo = 'Contesta el motor'; sub = 'escucha lo que te hace'; }
        else if (ronda.juicio) {
          const [mio, suyo] = ronda.juicio;
          titulo = enRed ? `Tu frase ${mio.encaje}` : ronda.ganador === 0 ? `¡Ganas! ${mio.encaje} a ${suyo.encaje}` : ronda.ganador === 1 ? `Gana ${jugadores[1].nombre.toLowerCase()} ${suyo.encaje} a ${mio.encaje}` : `Empate a ${mio.encaje}`;
          sub = mio.consejo ? `tu frase: ${mio.texto} · ${mio.consejo}` : mio.texto;
          if (segmento.tipo === 'turno' && ronda.motorContestaATuFrase) sub = `el motor te devuelve tu frase ${{ transporte: 'transportada', espejo: 'del revés', adorno: 'adornada' }[ronda.variacionDelMotor] || ''} · ${mio.consejo || mio.texto}`;
        }
      }
      if (enRed && red.esperando) { titulo = `Esperando a ${red.rival}…`; sub = red.estado === 'rival' || red.estado === 'conectado' ? 'su frase será tu pregunta' : red.estado === 'reconectando' ? 'reconectando con la sala' : 'aún no ha entrado en la sala'; }
      else if (enRed && segmento && segmento.tipo === 'pregunta' && ronda.fraseDelRival) { titulo = `${red.rival} pregunta`; sub = `su frase (${ronda.fraseDelRival.encaje}): escucha y contesta`; }
      pincel.fillText(titulo, ANCHO / 2, 184);
      pincel.font = '500 14px system-ui'; pincel.fillStyle = color('--tenue'); pincel.fillText(sub, ANCHO / 2, 208);
      if (ronda && ronda.trampa) { pincel.font = '800 13px system-ui'; pincel.fillStyle = color('--fallo'); pincel.fillText(ronda.trampa === 'oscuras' ? 'A OSCURAS' : 'EN ESPEJO', ANCHO / 2, 228); }
      // El ENCAJE EN VIVO mientras tocas: la barra crece o se encoge con cada nota (el juez, a la vista).
      if (encajeEnVivo !== null) {
        const anchoBarra = 260, xBarra = ANCHO / 2 - anchoBarra / 2, yBarra = 236;
        pincel.fillStyle = 'rgba(255,255,255,0.1)'; pincel.fillRect(xBarra, yBarra, anchoBarra, 8);
        pincel.fillStyle = encajeEnVivo >= 75 ? color('--a-tiempo') : encajeEnVivo >= 50 ? tema.moneda : color('--fallo');
        pincel.fillRect(xBarra, yBarra, anchoBarra * Math.min(1, encajeEnVivo / 100), 8);
        pincel.fillStyle = 'rgba(255,255,255,0.5)'; for (let marca = 1; marca < 4; marca += 1) pincel.fillRect(xBarra + anchoBarra * marca / 4 - 1, yBarra - 2, 2, 12);
      }
      // EL DESGLOSE del juicio: cuatro barritas por jugador (acorde · pulso · medida · respuesta).
      if (segmento && ronda.juicio && (segmento.tipo === 'juicio' || (segmento.tipo === 'turno' && segmento.jugador === 1))) {
        const partes = [['acorde', 'acorde'], ['ritmo', 'pulso'], ['medida', 'medida'], ['respuesta', 'respuesta']];
        const anchoParte = 62, hueco = 10, anchoTotal = partes.length * (anchoParte + hueco) - hueco, xInicio = ANCHO / 2 - anchoTotal / 2;
        pincel.font = '600 10px system-ui';
        partes.forEach(([clave, etiqueta], indice) => {
          const x = xInicio + indice * (anchoParte + hueco);
          ronda.juicio.forEach((juicio, jugador) => {
            const valor = Math.max(0, Math.min(1, juicio[clave] || 0)), y = 236 + jugador * 7;
            pincel.fillStyle = 'rgba(255,255,255,0.1)'; pincel.fillRect(x, y, anchoParte, 5);
            pincel.fillStyle = jugador === 0 ? color('--acento') : '#e0566a'; pincel.fillRect(x, y, anchoParte * valor, 5);
          });
          pincel.fillStyle = color('--tenue'); pincel.fillText(etiqueta, x + anchoParte / 2, 229);
        });
      }
      if (enRed) { pincel.font = '600 12px system-ui'; pincel.textAlign = 'right'; pincel.fillStyle = red.estado === 'rival' ? color('--a-tiempo') : color('--tenue'); pincel.fillText(red.estado === 'rival' ? `🔗 ${red.rival} en la sala` : red.estado === 'reconectando' ? '🔗 reconectando…' : red.soyAnfitrion ? '🔗 sala abierta · esperando' : '🔗 conectando…', ANCHO - 24, 112); pincel.textAlign = 'center'; }

      // LA FRASE QUE SE ESTÁ TOCANDO (o la última): puntos por tiempo y altura.
      const fraseVista = segmento && segmento.tipo === 'turno' ? ronda.frases[segmento.jugador] : segmento && segmento.tipo === 'pregunta' ? ronda.pregunta : ronda && ronda.juicio ? ronda.frases[0] : null;
      if (fraseVista && fraseVista.length) {
        const alturas = teclas.map((tecla) => tecla.midi);
        pincel.font = '600 12px system-ui'; pincel.fillStyle = color('--tenue'); pincel.textAlign = 'right'; pincel.fillText(segmento && segmento.tipo === 'turno' ? `frase de ${jugadores[segmento.jugador].nombre}` : segmento && segmento.tipo === 'pregunta' ? 'la pregunta' : 'tu frase', ANCHO - 24, 130); pincel.textAlign = 'center';
        fraseVista.forEach((nota) => {
          const x = ANCHO - 24 - (COMPASES.turno * 16 - nota.desfase) * 7, y = 158 - (alturas.indexOf(nota.midi) / Math.max(1, alturas.length - 1)) * 18;
          pincel.fillStyle = teclas[teclaMasCercana(nota.midi)].tono; pincel.beginPath(); pincel.arc(x, y, 4, 0, Math.PI * 2); pincel.fill();
          if (nota.largo > 2) pincel.fillRect(x, y - 1.5, Math.min(7 * (nota.largo - 1), ANCHO - 24 - x), 3);
        });
      }

      // EL TECLADO (a oscuras, sin nombres).
      const aOscuras = ronda && ronda.trampa === 'oscuras' && segmento && segmento.tipo === 'turno';
      // Las teclas del ACORDE de este compás llevan anillo (y la fundamental, doble): ahí es donde encaja.
      const acordeAhora = musica && musica.sonando ? acordeDelCompas(compas) : [];
      teclas.forEach((tecla, indice) => {
        const brillo = brillos[indice];
        const clase = tecla.midi % 12;
        if (acordeAhora.includes(clase)) {
          pincel.globalAlpha = 0.55 + 0.35 * latido; pincel.strokeStyle = '#ffffff'; pincel.lineWidth = clase === acordeAhora[0] ? 4 : 2;
          pincel.beginPath(); pincel.arc(tecla.x, tecla.y, tecla.radio + 9 + 3 * latido, 0, Math.PI * 2); pincel.stroke();
          pincel.globalAlpha = 1;
        }
        pincel.globalAlpha = (aOscuras ? 0.15 : 0.25) + 0.6 * brillo; pincel.fillStyle = tecla.tono;
        pincel.beginPath(); pincel.arc(tecla.x, tecla.y, tecla.radio * (1 + 0.15 * brillo), 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1; pincel.strokeStyle = tecla.tono; pincel.lineWidth = 3;
        pincel.beginPath(); pincel.arc(tecla.x, tecla.y, tecla.radio * (1 + 0.15 * brillo), 0, Math.PI * 2); pincel.stroke();
        pincel.fillStyle = '#ffffff'; pincel.font = '700 15px system-ui';
        pincel.fillText(aOscuras ? '?' : NOMBRES[tecla.midi % 12], tecla.x, tecla.y - 6);
        pincel.globalAlpha = 0.6; pincel.font = '12px system-ui'; pincel.fillText(JuegosRavero.esTactil() ? '' : String(indice + 1), tecla.x, tecla.y + 14);
        pincel.globalAlpha = 1;
      });

      avisosDeNota = avisosDeNota.filter((aviso) => performance.now() < aviso.hasta);
      for (const aviso of avisosDeNota) {
        const vida = (aviso.hasta - performance.now()) / 900;
        pincel.globalAlpha = Math.min(1, vida * 2); pincel.fillStyle = aviso.tono; pincel.font = '800 14px system-ui';
        pincel.fillText(aviso.texto, aviso.x, aviso.y + (1 - vida) * 16);
        pincel.globalAlpha = 1;
      }
      if (mensaje && performance.now() < mensaje.hasta) {
        // Abajo del todo, en la franja del suelo: no pisa ni la frase ni el teclado.
        pincel.globalAlpha = Math.min(1, (mensaje.hasta - performance.now()) / 300); pincel.font = '700 15px system-ui';
        const anchoDelMensaje = Math.min(ANCHO - 40, pincel.measureText(mensaje.texto).width + 24);
        pincel.fillStyle = 'rgba(10, 11, 16, 0.6)'; pincel.fillRect(ANCHO / 2 - anchoDelMensaje / 2, ALTO - 28, anchoDelMensaje, 24);
        pincel.fillStyle = mensaje.tono; pincel.fillText(mensaje.texto, ANCHO / 2, ALTO - 16, ANCHO - 60);
        pincel.globalAlpha = 1;
      }
    },
  });

  addEventListener('keydown', (evento) => {
    if (evento.repeat || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (evento.key === 'm' || evento.key === 'M') { if (partida.fase === 'jugando' || partida.fase === 'inicio') cambiarModo(partida); return; }
    if (evento.key === 'i' || evento.key === 'I') { if (partida.fase === 'jugando' && !enRed) invitar(partida); return; }
    const indice = TECLAS_DEL_TECLADO.indexOf(evento.key);
    if (indice < 0) return;
    evento.preventDefault();
    tocar(indice, partida);
  });
  addEventListener('keyup', (evento) => { const indice = TECLAS_DEL_TECLADO.indexOf(evento.key); if (indice >= 0) soltar(indice, partida); });
  const dedos = new Map();   // pointerId → tecla, para soltar la que era
  lienzo.addEventListener('pointerdown', (evento) => {
    const caja = lienzo.getBoundingClientRect();
    const x = (evento.clientX - caja.left) * (ANCHO / caja.width), y = (evento.clientY - caja.top) * (ALTO / caja.height);
    const indice = teclas.findIndex((tecla) => Math.hypot(tecla.x - x, tecla.y - y) < tecla.radio + 12);
    if (indice < 0) return;
    dedos.set(evento.pointerId, indice);
    tocar(indice, partida);
  });
  for (const tipo of ['pointerup', 'pointercancel']) lienzo.addEventListener(tipo, (evento) => { if (dedos.has(evento.pointerId)) { soltar(dedos.get(evento.pointerId), partida); dedos.delete(evento.pointerId); } });
  addEventListener('blur', () => soltarTodas(partida));

  if (window.FrasesRed) FrasesRed.alMensaje((dato) => recibirDeLaRed(dato, partida));

  window.RaveroFrases = Object.freeze({
    invitar() { if (!enRed) invitar(partida); return red.enlace; },
    red: () => ({ enRed, ...red, pendiente: Boolean(red.pendiente) }),
    // Para las pruebas.
    tocar(indice, largoEnPasos = 2) { tocar(indice, partida); setTimeout(() => soltar(indice, partida), largoEnPasos * segundosPorPaso * 1000); },
    modo(dos) { if (Boolean(dos) !== aDos) cambiarModo(partida); },
    estado: () => ({ fase: partida.fase, ronda: ronda && { numero: ronda.numero, trampa: ronda.trampa, segmento: ronda.segmentos.map((segmento) => segmento.tipo) }, rondasJugadas, robos, motivo: motivo && motivo.length, motivoDe, puntos: jugadores.map((jugador) => jugador.puntos), teclas: teclas.map((tecla) => tecla.midi), juicio: ronda && ronda.juicio && ronda.juicio.map((juicio) => juicio.encaje), aDos, nivel: partida.niveles && partida.niveles.indice + 1, cambiando: partida.cambiando }),
  });
})();
