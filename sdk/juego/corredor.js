/**
 * CORREDOR SOBRE LA CANCIÓN (rehecho el 2026-09-30: «ahora es super cutre»).
 *
 * Todo el mundo sale de la canción, y se mueve con SU reloj:
 *   · el TERRENO sube y baja con la raíz del acorde de cada compás (partitura.compases);
 *   · los cristales son los golpes de la caja; los arcos bajos, las palmadas; en los compases de
 *     menos energía el recorrido respira (la mitad de obstáculos);
 *   · las notas de la melodía flotan a la altura de su tono, unidas por una cinta: cogerlas es tocarla;
 *   · el género pone el paisaje (escenarios.js) y lo que suena lo anima: bombo, charles, acorde.
 * La canción se juega por FRASES de cuatro compases. Una frase sin golpes es una frase limpia; al
 * dar la vuelta, con tres frases limpias entra la canción siguiente (subidón y golpe de entrada) y
 * con tres sucias vuelve la anterior. No hay vidas ni final.
 *
 * EL PORTAL AL SURF (2026-10-01, a petición). El portal de la cuarta frase lleva al otro juego, el
 * surf del bajo, si se llega con la LLAVE: pasar todos los aros de un grupo o llevar dos frases
 * limpias en esa vuelta. La canción no se corta (JuegosRavero: dos juegos, una partida): sigue
 * sonando y se pasa de correr sobre sus acordes a surfear su bajo, con los puntos puestos. Sin
 * llave, el portal es el de siempre (el paisaje de la canción siguiente).
 */
(function () {
  'use strict';
  const { melodiaDe, golpesDe } = JuegosRavero;
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;
  const SUELO = ALTO - 104;                 // la cota más baja del terreno
  const RELIEVE = 58;                       // cuánto sube el terreno entre el acorde más grave y el más agudo
  const JUGADOR = { x: 176, ancho: 24, alto: 34, altoAgachado: 16 };
  const SEPARACION_MINIMA = 0.42;           // segundos entre obstáculos: menos no se puede reaccionar
  const SEPARACION_DE_NOTAS = 0.16;
  const ENERGIA_DE_RESPIRO = 0.3;           // por debajo, el compás lleva la mitad de obstáculos
  const GRAVEDAD = 2700, IMPULSO = 860, GRAVEDAD_SOSTENIDA = 1500, GRAVEDAD_EN_PICADO = 7000;
  const TIEMPO_COYOTE = 0.09, MEMORIA_DE_SALTO = 0.13;
  const FRASES = 4, FRASES_PARA_SUBIR_BASE = 3, FRASES_PARA_BAJAR = 3, TRAMO_MINIMO_PARA_JUZGAR = 0.6;
  const FRASES_PARA_SUBIR = () => Math.max(1, Math.min(FRASES, Math.round(FRASES_PARA_SUBIR_BASE * partida.dificultad.exigencia)));
  const RACHA_DE_TENSION = 4, RACHA_DE_COMBATE = 10, RACHA_POR_MULTIPLICADOR = 10, MULTIPLICADOR_MAXIMO = 4;
  const PUNTOS_POR_NOTA = 10, PUNTOS_POR_OBSTACULO = 5, PUNTOS_POR_FRASE = 50, PUNTOS_POR_VUELTA = 150;
  const INTENSIDAD_DE_ESTADO = { calma: 0.15, tension: 0.55, combate: 1 };
  const LARGO_DE_LA_ESTELA = 14;
  // MÁS COSAS EN EL CAMINO, Y LAS PONE LA CANCIÓN (2026-09-30, a petición; como en el rompeladrillos):
  //   · HUECOS: en los compases más flojos de la canción el suelo se abre donde iba el cristal.
  //   · TRAMPOLINES: uno por frase, al empezar su compás con más energía. Lanzan al corredor por un
  //     arco de estrellas que son el ARPEGIO del acorde de ese compás; mientras vuela no hay obstáculos.
  //   · CÁPSULAS, dos por vuelta, que cambian la música y el juego unos compases: si lo que viene
  //     es fuerte, 🥁 (solo batería: las notas vienen a ti y valen el doble); si es flojo, 🌊 (valle:
  //     la música se aleja, flotas y nada te golpea).
  //   · PRUEBAS: una por vuelta, al empezar la segunda frase. Superarla perdona la frase sucia.
  const COMPASES_CON_HUECOS = 4, MEDIO_HUECO = 0.09;      // segundos a cada lado del golpe
  const IMPULSO_DE_TRAMPOLIN = IMPULSO * 1.25, VUELO_DE_TRAMPOLIN = (2 * IMPULSO * 1.25) / GRAVEDAD;
  const ENERGIA_DE_TRAMPOLIN = 0.5, ESTRELLAS_POR_TRAMPOLIN = 5;
  const ENERGIA_FUERTE = 0.66, ENERGIA_FLOJA = 0.34, ALTURA_DE_CAPSULA = 64;
  const MODOS = {
    rompe: { icono: '🥁', color: '#ff9f7f', nombre: 'SOLO BATERÍA', detalle: 'las notas vienen a ti y valen ×2', compases: 4, capasCalladas: ['armonia', 'bajo', 'melodia'], puntos: 2, iman: 70 },
    valle: { icono: '🌊', color: '#7fb8ff', nombre: 'VALLE', detalle: 'flotas y nada te golpea', compases: 2, capasCalladas: ['bateria'], puntos: 1, escudo: true, gravedad: 0.6 },
  };
  const CAPAS_QUE_TOCAN_LOS_MODOS = ['armonia', 'bajo', 'melodia', 'bateria'];
  const PRUEBAS = {
    notas: { texto: (objetivo) => `coge ${objetivo} notas`, objetivo: 10, compases: 4 },
    limpio: { texto: (objetivo) => `pasa ${objetivo} obstáculos seguidos sin tocarlos`, objetivo: 6, compases: 6 },
    trampolin: { texto: (objetivo) => `salta en ${objetivo} trampolines`, objetivo: 2, compases: 8 },
    aros: { texto: (objetivo) => `pasa por ${objetivo} aros`, objetivo: 3, compases: 8 },
  };
  const PUNTOS_POR_PRUEBA = 250, COMPAS_DE_LA_PRUEBA = 4;
  // PIEZAS GRANDES, una por frase, en los compases que quedan libres (2026-09-30: «tubos, aros,
  // portales que hagan distintos sonidos»). Cada una ocupa un compás sin obstáculos y SUENA distinto:
  //   · AROS (frases 1ª y 3ª, en su compás libre con más energía): uno por pulso, a media altura.
  //     Hay que ir saltando AL PULSO; cada aro toca la nota siguiente del arpegio del acorde y, si
  //     pasas todos, la música sube entera.
  //   · TUBO (2ª frase, en su compás libre más flojo): dentro la música se oye SUMERGIDA y las notas
  //     de la melodía van en fila a ras de suelo. Si llegas saltando, corres por encima.
  //   · PORTAL (4ª frase, en su compás libre más flojo): hasta la puerta de salida estás AL OTRO
  //     LADO: el paisaje es el de la canción siguiente, la música suena como por una radio y las
  //     notas valen el doble.
  const ALTURA_DE_ARO = 92, RADIO_DE_ARO = 27, PULSO_MINIMO_PARA_UN_ARO = 0.45;   // si el pulso es más corto que un salto, un aro cada dos pulsos
  const PUNTOS_POR_ARO = 15, PUNTOS_POR_TODOS_LOS_AROS = 100;
  const ALTO_DE_TUBO = 54, ALTURA_DE_NOTA_EN_TUBO = 15;
  // EL TECHO (2026-09-30, a petición: «que el corredor pueda correr por el techo; con un movimiento del
  // móvil lo cambias de plano»): en la 3ª frase, en su compás libre más flojo, el suelo se abre en un
  // abismo y encima hay un techo. Se VOLTEA (giro seco de muñeca, ⇅ o V) y se corre boca abajo. El
  // suelo son los graves y el techo los agudos: arriba el bajo se aparta, la melodía manda y cada
  // nota que coges suena una octava más alta. Voltear en el pulso suena a golpe. Del techo cuelgan
  // estalactitas (los golpes de caja de ese compás) que se esquivan como los cristales. Quien no
  // voltea cae al abismo: pierde la frase y el techo lo recoge igual. Al acabarse el techo, se cae solo.
  const Y_DEL_TECHO = 72, MARGEN_PARA_VOLTEAR = 0.5, FRACCION_DE_PULSO_PARA_VOLTEO_A_TIEMPO = 0.2;
  const SEPARACION_DE_ESTALACTITAS = 0.4, LARGO_DE_ESTALACTITA = 30, NIVEL_DEL_BAJO_EN_EL_TECHO = 0.25;
  // LA VELOCIDAD SIGUE AL TEMPO (2026-09-30, a petición): cada pulso de la canción ocupa el mismo
  // trecho de camino, así que una canción más rápida corre más. Entre los topes el corredor ve
  // venir las cosas con algo más de un segundo de margen.
  const PIXELES_POR_PULSO = 165, VELOCIDAD_MINIMA = 250, VELOCIDAD_MAXIMA = 520;
  const ESCALAS_MENORES = ['minor', 'phrygian', 'dorian', 'harmonicMinor', 'aeolian', 'locrian'];

  const jugador = { altura: 0, vy: 0, enElSuelo: true, desdeElSuelo: 0, agachado: false, estiron: 0 };
  let saltoPedidoHasta = 0, saltoSostenido = false;
  // INCLINAR EL MÓVIL (2026-09-30, a petición): hacia arriba (por donde rodaría una bola hacia lo alto
  // de la pantalla) salta, y mantenerlo sostiene el salto; hacia abajo, desliza. El toque sigue
  // valiendo y es más fino: el sensor va suavizado y llega unas centésimas tarde.
  const inclinacion = MovilRavero.crearInclinacion();
  const INCLINACION_PARA_ACTUAR = 0.3, INCLINACION_PARA_SOLTAR = 0.16;
  let saltoPorInclinacion = false, agachadoPorInclinacion = false, agachadoPorTecla = false;
  // El mundo de la canción que suena.
  let obstaculos = [], notas = [], bombos = [], charles = [];
  let trampolines = [], capsulas = [];
  let aros = [], tubos = [], portales = [], techos = [];
  let escenarioDelOtroLado = null, enPortal = false;
  const PREMIO_DEL_SOLO = 400;          // un solo perfecto, en los puntos de este juego
  let soloDado = false;                     // el solo de batería: uno por canción, con la primera prueba superada
  // El solo dura ocho compases y la vuelta dieciséis: dado en cuanto se gana, se comía el portal de esa
  // vuelta. Se guarda y se da en el primer compás desde el que cabe entero antes del portal.
  let soloGanado = false;
  const COMPASES_QUE_OCUPA_EL_SOLO = 9;     // sus ocho y el de volver
  let llaveDelSurf = false;                 // ganada en esta vuelta: el portal lleva al surf
  // Si la llave del eco falla, el portal se cierra y se vuelve aquí pasado el portal de esta vuelta: la
  // llave ganada no se pierde, vale para el portal de la vuelta siguiente (2026-10-20: ganarla y
  // perderla por una nota mal era «un poco difícil»).
  let llaveParaLaVueltaSiguiente = false;
  const FRASES_LIMPIAS_PARA_LA_LLAVE_BASE = 2;
  const FRASES_LIMPIAS_PARA_LA_LLAVE = () => Math.max(1, Math.round(FRASES_LIMPIAS_PARA_LA_LLAVE_BASE * partida.dificultad.exigencia));
  const arosPasados = new Map();            // "vuelta:grupo" → cuántos aros de ese grupo se han pasado
  let modo = null;                          // { tipo, finEn } (finEn en tiempo de la música: no corre en pausa)
  let prueba = null;                        // { tipo, texto, objetivo, hecho, empezoEn, finEn }
  let compasVisto = -1;
  let alturaDeCompas = [], energiaDeCompas = [], raizDeCompas = [];
  let escenario = null, tema = EscenariosRavero.temaDe('');
  let segundosDelBucle = 32, segundosPorCompas = 2, pixelesPorSegundo = 320;
  // La partida.
  let puntos = 0, racha = 0, invulnerableHasta = 0;
  let frases = [], fraseVista = 0, golpesEnLaFrase = 0, fraseDesde = 0, vueltaVista = 0;
  const resueltos = new Set();              // "vuelta:o3" / "vuelta:n12": ya contados en esa vuelta
  const estela = [], avisos = [];
  let intensidad = 0.15, destello = 0;
  let ultimoGolpe = '';                     // para las pruebas: con qué y cómo fue el último choque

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
  const suave = (fraccion) => fraccion * fraccion * (3 - 2 * fraccion);
  const multiplicador = () => 1 + Math.min(MULTIPLICADOR_MAXIMO - 1, Math.floor(racha / RACHA_POR_MULTIPLICADOR));

  // La altura del terreno en un instante de la canción: cada compás tiene la suya (la raíz de su
  // acorde) y entre compases se pasa en loma, sin escalones. Da la vuelta con el bucle.
  function suelo(segundos) {
    const compases = alturaDeCompas.length;
    if (!compases) return 0;
    const posicion = (((segundos / segundosPorCompas) - 0.5) % compases + compases) % compases;
    const desde = Math.floor(posicion), hacia = (desde + 1) % compases;
    return alturaDeCompas[desde] + (alturaDeCompas[hacia] - alturaDeCompas[desde]) * suave(posicion - desde);
  }

  // Cuánto queda del último golpe de una pista (1 en el golpe, y se apaga): anima el fondo.
  function eco(golpes, segundos, caida) {
    let ultimo = -Infinity;
    for (const instante of golpes) { if (instante > segundos) break; ultimo = instante; }
    if (ultimo === -Infinity && golpes.length) ultimo = golpes[golpes.length - 1] - segundosDelBucle;
    return Math.exp(-(segundos - ultimo) * caida);
  }

  // EL MUNDO SALE DE LA PARTITURA.
  function componerMundo(partida) {
    const musica = partida.musica;
    const partitura = musica.partitura || { pistas: {}, compases: [] };
    const segundosPorPaso = partitura.segundosPorPaso || musica.tiempoEnBucle().segundosPorPaso;
    segundosDelBucle = musica.tiempoEnBucle().segundosDelBucle;
    segundosPorCompas = segundosPorPaso * 16;
    const cuantosCompases = Math.max(1, Math.round(segundosDelBucle / segundosPorCompas));
    const compases = Array.from({ length: cuantosCompases }, (_vacio, indice) => (partitura.compases && partitura.compases[indice]) || { raiz: 0, energia: 1 });
    pixelesPorSegundo = Math.max(VELOCIDAD_MINIMA, Math.min(VELOCIDAD_MAXIMA, PIXELES_POR_PULSO * musica.manifiesto.tempo / 60));

    // La composición ya a escala (composicionDe, en juegos-comun.js). El terreno es la raíz de cada
    // compás a escala del relieve; raizDeCompas guarda la nota (0-11) para el color y los arpegios.
    const composicion = JuegosRavero.composicionDe(musica, COMPASES_CON_HUECOS);
    const deCompas = (lista, compas, porDefecto) => (lista.length ? lista[compas % lista.length] : porDefecto);
    alturaDeCompas = compases.map((_compas, indice) => deCompas(composicion.raiz, indice, 0) * RELIEVE);
    raizDeCompas = compases.map((compas) => compas.raiz);
    energiaDeCompas = compases.map((_compas, indice) => deCompas(composicion.energia, indice, 1));

    // Caja → cristales que se saltan; palmada (desde la segunda canción) → arcos bajo los que hay que deslizarse.
    const separacionMinima = Math.max(0.34, SEPARACION_MINIMA - 0.03 * partida.vuelta);
    const candidatos = [
      ...golpesDe(partitura, ['snare']).map((golpe) => ({ tiempo: golpe.paso * segundosPorPaso, tipo: 'cristal' })),
      ...(partida.cancion >= 1 || partida.vuelta > 0 ? golpesDe(partitura, ['clap']).map((golpe) => ({ tiempo: golpe.paso * segundosPorPaso + 0.001, tipo: 'arco' })) : []),
    ].sort((a, b) => a.tiempo - b.tiempo);
    obstaculos = [];
    let anterior = -Infinity, tipoAnterior = null, vistosEnRespiro = 0;
    for (const candidato of candidatos) {
      if (candidato.tiempo < 1.2) continue;   // un respiro al empezar cada vuelta
      // Tras un arco hace falta un instante para levantarse y saltar; tras un cristal, tiempo de caer
      // del salto antes de pasar bajo un arco (si no, el arco pilla al corredor en el aire).
      const margen = separacionMinima + (tipoAnterior === 'arco' && candidato.tipo === 'cristal' ? 0.12 : 0) + (tipoAnterior === 'cristal' && candidato.tipo === 'arco' ? 0.24 : 0);
      if (candidato.tiempo - anterior < margen) continue;
      const compas = Math.min(cuantosCompases - 1, Math.floor(candidato.tiempo / segundosPorCompas));
      if (energiaDeCompas[compas] < ENERGIA_DE_RESPIRO) { vistosEnRespiro += 1; if (vistosEnRespiro % 2) continue; }
      obstaculos.push(candidato);
      anterior = candidato.tiempo; tipoAnterior = candidato.tipo;
    }

    const hayComposicion = composicion.hay;
    const compasDe = (tiempo) => Math.min(cuantosCompases - 1, Math.floor(tiempo / segundosPorCompas));
    // Huecos: en los compases más flojos, el cristal es un hueco en el suelo.
    for (const obstaculo of obstaculos) if (obstaculo.tipo === 'cristal' && composicion.flojos.has(compasDe(obstaculo.tiempo))) obstaculo.tipo = 'hueco';
    // Trampolines: en cada frase, al empezar su compás con más energía (el primero de la vuelta no: es el respiro).
    trampolines = [];
    const compasesPorFrase = cuantosCompases / FRASES;
    for (let frase = 0; hayComposicion && frase < FRASES; frase += 1) {
      let elegido = -1;
      for (let compas = Math.round(frase * compasesPorFrase); compas < Math.round((frase + 1) * compasesPorFrase); compas += 1) {
        if (compas > 0 && (elegido < 0 || energiaDeCompas[compas] > energiaDeCompas[elegido])) elegido = compas;
      }
      if (elegido > 0 && energiaDeCompas[elegido] >= ENERGIA_DE_TRAMPOLIN) trampolines.push({ tiempo: elegido * segundosPorCompas, compas: elegido });
    }
    // Antes del trampolín hay que llegar por el suelo, y durante el vuelo y al caer no hay nada que esquivar.
    const enVuelo = (tiempo, margen = 0) => trampolines.some((trampolin) => tiempo > trampolin.tiempo - margen && tiempo < trampolin.tiempo + VUELO_DE_TRAMPOLIN + margen * 0.6);
    obstaculos = obstaculos.filter((obstaculo) => !enVuelo(obstaculo.tiempo, 0.42));
    // Cápsulas: dos por vuelta, en el tercer pulso de su compás; cuál, según lo que viene.
    capsulas = [];
    for (const compasBase of hayComposicion ? [1, 9] : []) {
      if (compasBase >= cuantosCompases) continue;
      let compas = compasBase, tiempo = (compas + 0.5) * segundosPorCompas;
      while (enVuelo(tiempo, 0.3) && compas < compasBase + 3) { compas += 1; tiempo = (compas + 0.5) * segundosPorCompas; }
      const viene = (energiaDeCompas[(compas + 1) % cuantosCompases] + energiaDeCompas[(compas + 2) % cuantosCompases]) / 2;
      capsulas.push({ tiempo, altura: ALTURA_DE_CAPSULA, tipo: viene >= ENERGIA_FUERTE ? 'rompe' : viene <= ENERGIA_FLOJA ? 'valle' : (compasBase < 8 ? 'rompe' : 'valle') });
    }
    obstaculos = obstaculos.filter((obstaculo) => !capsulas.some((capsula) => Math.abs(obstaculo.tiempo - capsula.tiempo) < 0.32));

    // Las piezas grandes, en los compases libres de cada frase (ni el primero de la vuelta, ni el de un trampolín, ni el de una cápsula).
    const tercera = ESCALAS_MENORES.includes(partitura.escala) ? 3 : 4;
    const arpegio = [0, tercera, 7, 12, 12 + tercera];
    const fundamentalDe = (compas) => 60 + (((raizDeCompas[compas] || 0) % 12) + 12) % 12;
    const ocupados = new Set([0, ...trampolines.map((trampolin) => trampolin.compas), ...capsulas.map((capsula) => compasDe(capsula.tiempo))]);
    const compasLibre = (frase, elMasFuerte) => {
      const libres = [];
      for (let compas = Math.round(frase * compasesPorFrase); compas < Math.round((frase + 1) * compasesPorFrase); compas += 1) if (!ocupados.has(compas)) libres.push(compas);
      if (!libres.length) return -1;
      const elegido = libres.sort((a, b) => (elMasFuerte ? energiaDeCompas[b] - energiaDeCompas[a] : energiaDeCompas[a] - energiaDeCompas[b]))[0];
      ocupados.add(elegido);
      return elegido;
    };
    aros = []; tubos = []; portales = [];
    const segundosPorPulsoDeAqui = segundosPorCompas / 4;
    const pulsosEntreAros = segundosPorPulsoDeAqui >= PULSO_MINIMO_PARA_UN_ARO ? 1 : 2;
    for (const frase of hayComposicion ? [0, 2] : []) {
      const compas = compasLibre(frase, true);
      if (compas < 0) continue;
      const cuantos = 4 / pulsosEntreAros;
      for (let aro = 0; aro < cuantos; aro += 1) {
        aros.push({ tiempo: compas * segundosPorCompas + (aro * pulsosEntreAros + (pulsosEntreAros === 1 ? 0.5 : 1)) * segundosPorPulsoDeAqui, altura: ALTURA_DE_ARO, grupo: compas, indice: aro, cuantos, midi: fundamentalDe(compas) + arpegio[aro % arpegio.length] });
      }
    }
    if (hayComposicion) {
      const compasDelTubo = compasLibre(1, false);
      if (compasDelTubo >= 0) tubos.push({ compas: compasDelTubo, desde: (compasDelTubo + 0.14) * segundosPorCompas, hasta: (compasDelTubo + 0.92) * segundosPorCompas });
      const compasDelPortal = compasLibre(3, false);
      if (compasDelPortal >= 0) portales.push({ compas: compasDelPortal, desde: (compasDelPortal + 0.06) * segundosPorCompas, hasta: (compasDelPortal + 0.97) * segundosPorCompas });
    }
    techos = [];
    if (hayComposicion) {
      const compasDelTecho = compasLibre(2, false);
      if (compasDelTecho >= 0) {
        const desde = (compasDelTecho + 0.05) * segundosPorCompas, hasta = (compasDelTecho + 1) * segundosPorCompas;
        const techo = { compas: compasDelTecho, desde, hasta, abismoDesde: desde + 0.3, abismoHasta: hasta - 0.12, estalactitas: [] };
        let anteriorEstalactita = -Infinity;
        for (const golpe of golpesDe(partitura, ['snare', 'clap'])) {
          const tiempo = golpe.paso * segundosPorPaso;
          if (tiempo < techo.abismoDesde + 0.15 || tiempo > hasta - 0.25 || tiempo - anteriorEstalactita < SEPARACION_DE_ESTALACTITAS) continue;
          techo.estalactitas.push(tiempo);
          anteriorEstalactita = tiempo;
        }
        techos.push(techo);
      }
    }
    // En el compás de una pieza no hay obstáculos (y un poco antes tampoco: se llega por el suelo).
    const compasesDePieza = new Set([...aros.map((aro) => aro.grupo), ...tubos.map((tubo) => tubo.compas), ...portales.map((portal) => portal.compas), ...techos.map((techo) => techo.compas)]);
    obstaculos = obstaculos.filter((obstaculo) => !compasesDePieza.has(compasDe(obstaculo.tiempo)) && !compasesDePieza.has(compasDe(obstaculo.tiempo + 0.3)));
    // Al acabarse el techo se cae al suelo (medio segundo): justo detrás no puede haber nada.
    obstaculos = obstaculos.filter((obstaculo) => !techos.some((techo) => obstaculo.tiempo > techo.hasta - 0.05 && obstaculo.tiempo < techo.hasta + 0.75));
    const enUnTubo = (tiempo) => tubos.some((tubo) => tiempo > tubo.desde - 0.05 && tiempo < tubo.hasta + 0.05);

    // La melodía, a la altura de su tono. Nunca a ras de suelo encima de un cristal (sería una trampa).
    const melodia = melodiaDe(partitura);
    const tonos = melodia.map((nota) => nota.midi);
    const grave = Math.min(...tonos), agudo = Math.max(...tonos);
    notas = [];
    let anteriorNota = -Infinity;
    for (const nota of melodia) {
      const tiempo = nota.paso * segundosPorPaso;
      if (tiempo - anteriorNota < SEPARACION_DE_NOTAS) continue;
      if (trampolines.some((trampolin) => tiempo > trampolin.tiempo + 0.05 && tiempo < trampolin.tiempo + VUELO_DE_TRAMPOLIN)) continue;   // ahí van las estrellas
      const relativa = agudo > grave ? (nota.midi - grave) / (agudo - grave) : 0.5;
      const sobreCristal = obstaculos.some((obstaculo) => obstaculo.tipo !== 'arco' && Math.abs(obstaculo.tiempo - tiempo) < 0.12);
      const bajoArco = obstaculos.some((obstaculo) => obstaculo.tipo === 'arco' && Math.abs(obstaculo.tiempo - tiempo) < 0.2);
      // Bajo el techo, las notas cuelgan de él (su altura se mide desde el techo): solo se cogen boca abajo.
      const bajoElTecho = techos.some((techo) => tiempo > techo.desde + 0.2 && tiempo < techo.hasta - 0.05);
      if (bajoElTecho) { notas.push({ tiempo, midi: nota.midi, altura: 16 + relativa * 70, larga: 0, enTecho: true }); anteriorNota = tiempo; continue; }
      if (techos.some((techo) => tiempo > techo.hasta - 0.05 && tiempo < techo.hasta + 0.6)) continue;   // se va cayendo del techo
      notas.push({ tiempo, midi: nota.midi, altura: enUnTubo(tiempo) ? ALTURA_DE_NOTA_EN_TUBO : bajoArco ? 10 : Math.max(sobreCristal ? 62 : 18, 18 + relativa * 112), larga: (nota.duracion || 1) >= 6 ? (nota.duracion * segundosPorPaso) : 0 });
      anteriorNota = tiempo;
    }
    // Las estrellas de cada trampolín: el arpegio del acorde de su compás, puesto sobre el arco del vuelo.
    for (const trampolin of trampolines) {
      const fundamental = fundamentalDe(trampolin.compas);
      for (let estrella = 0; estrella < ESTRELLAS_POR_TRAMPOLIN; estrella += 1) {
        const enElVuelo = VUELO_DE_TRAMPOLIN * (estrella + 1) / (ESTRELLAS_POR_TRAMPOLIN + 1);
        notas.push({ tiempo: trampolin.tiempo + enElVuelo, midi: fundamental + arpegio[estrella % arpegio.length], altura: IMPULSO_DE_TRAMPOLIN * enElVuelo - GRAVEDAD * enElVuelo * enElVuelo / 2 + JUGADOR.alto / 2, larga: 0, estrella: true });
      }
    }
    notas.sort((a, b) => a.tiempo - b.tiempo);
    bombos = golpesDe(partitura, ['kick']).map((golpe) => golpe.paso * segundosPorPaso);
    charles = golpesDe(partitura, ['hihat']).map((golpe) => golpe.paso * segundosPorPaso);

    const genero = partitura.genero || (partida.niveles.nivel && partida.niveles.nivel.genero) || '';
    escenario = EscenariosRavero.crear({ genero, semilla: partitura.huella || genero, ancho: ANCHO, alto: ALTO, horizonte: SUELO, velocidad: pixelesPorSegundo });
    tema = escenario.tema;
    // Al otro lado del portal se ve el mundo de la canción SIGUIENTE.
    const canciones = partida.niveles.niveles;
    const generoSiguiente = canciones[(partida.cancion + 1) % canciones.length].genero;
    escenarioDelOtroLado = portales.length ? EscenariosRavero.crear({ genero: generoSiguiente, semilla: `${partitura.huella || genero}:portal`, ancho: ANCHO, alto: ALTO, horizonte: SUELO, velocidad: pixelesPorSegundo }) : null;
  }

  // Se empieza (o se vuelve a empezar) en este punto de la canción: lo que ya quedó atrás no cuenta.
  function empezarTramo(partida) {
    const { segundos, vuelta } = partida.musica.tiempoEnBucle();
    resueltos.clear();
    obstaculos.forEach((obstaculo, indice) => { if (obstaculo.tiempo < segundos + 0.6) resueltos.add(`${vuelta}:o${indice}`); });
    notas.forEach((nota, indice) => { if (nota.tiempo < segundos + 0.1) resueltos.add(`${vuelta}:n${indice}`); });
    trampolines.forEach((trampolin, indice) => { if (trampolin.tiempo < segundos + 0.3) resueltos.add(`${vuelta}:t${indice}`); });
    capsulas.forEach((capsula, indice) => { if (capsula.tiempo < segundos + 0.3) resueltos.add(`${vuelta}:c${indice}`); });
    aros.forEach((aro, indice) => { if (aro.tiempo < segundos + 0.3) resueltos.add(`${vuelta}:a${indice}`); });
    techos.forEach((techo, indice) => { if (techo.abismoDesde < segundos + 0.2) resueltos.add(`${vuelta}:abismo${indice}`); });
    arosPasados.clear(); enPortal = false; jugador.enTubo = null; llaveDelSurf = false; llaveParaLaVueltaSiguiente = false;
    compasVisto = -1;
    vueltaVista = vuelta;
    frases = Array(FRASES).fill(null);
    fraseVista = Math.min(FRASES - 1, Math.floor(segundos / (segundosDelBucle / FRASES)));
    fraseDesde = (segundos % (segundosDelBucle / FRASES)) / (segundosDelBucle / FRASES);
    golpesEnLaFrase = 0;
  }

  function darLaLlaveDelSurf(partida) {
    const destino = partida.destinoDelPortal();
    if (llaveDelSurf || !portales.length || !destino) return;
    llaveDelSurf = true;
    aviso(`${destino.icono} el portal lleva a ${destino.nombre}`, tema.moneda, 150);
  }

  function aviso(texto, tono, alturaSobreElJugador = 70) { avisos.push({ texto, tono, y: alturaSobreElJugador, hasta: performance.now() + 1100 }); }

  // Acaba una frase de cuatro compases: limpia o no. Una frase empezada a medias no se juzga.
  function cerrarFrase(partida) {
    if (1 - fraseDesde >= TRAMO_MINIMO_PARA_JUZGAR) {
      const limpia = golpesEnLaFrase === 0;
      frases[fraseVista] = limpia;
      if (limpia) {
        puntos += PUNTOS_POR_FRASE * (1 + partida.vuelta);
        aviso(`frase limpia +${PUNTOS_POR_FRASE * (1 + partida.vuelta)}`, tema.secundario, 96);
        destello = Math.max(destello, 0.35);
        partida.musica.efecto(fraseVista % 2 ? 'eco' : 'barrido');
        // La frase limpia se sostiene: un colchón con el acorde que suena, durante un compás.
        instrumentoDe(partida.musica).acorde('colchon', acordeSeguro(partida.musica, 48), { duracion: segundosPorCompas, velocidad: 0.8 });
        if (frases.filter((resultado) => resultado === true).length >= FRASES_LIMPIAS_PARA_LA_LLAVE()) darLaLlaveDelSurf(partida);
      }
    }
    golpesEnLaFrase = 0; fraseDesde = 0;
  }

  // La canción ha dado la vuelta: ¿arriba, abajo u otra?
  function juzgarVuelta(partida) {
    const juzgadas = frases.filter((resultado) => resultado !== null).length;
    const limpias = frases.filter((resultado) => resultado === true).length;
    frases = Array(FRASES).fill(null);
    if (juzgadas < FRASES - 1 || partida.cambiando) return;
    if (limpias >= FRASES_PARA_SUBIR()) {
      puntos += PUNTOS_POR_VUELTA * (1 + partida.vuelta);
      partida.rotulo(limpias === FRASES ? '¡vuelta perfecta!' : '¡buena vuelta!', 'entra la canción siguiente', 1500);
      partida.musica.efecto('subidon', { ya: true });     // un compás de subida: justo lo que tarda en entrar
      partida.avanzar(partida.musica.estadoActual);
    } else if (juzgadas - limpias >= FRASES_PARA_BAJAR && partida.cancion > 0) {
      partida.musica.efecto('barrido');
      partida.retroceder('calma');
    } else {
      partida.rotulo('Otra vuelta', `${limpias} de ${FRASES} frases limpias · con ${FRASES_PARA_SUBIR()}, canción siguiente`, 1800);
    }
  }

  // Un plazo en COMPASES de la canción, que acaba en barra de compás.
  const { dentroDeCompases } = JuegosRavero;

  function terminarModo(musica, conVuelta) {
    if (!modo) return;
    const eraValle = modo.tipo === 'valle';
    modo = null;
    for (const capa of CAPAS_QUE_TOCAN_LOS_MODOS) musica.fijarCapa(capa, null);
    if (conVuelta && eraValle) { musica.efecto('impacto', { ya: true }); destello = Math.max(destello, 0.5); }   // del valle se sale de golpe
  }

  function empezarModo(tipo, partida) {
    const musica = partida.musica;
    terminarModo(musica, false);
    modo = { tipo, finEn: dentroDeCompases(musica, MODOS[tipo].compases) };
    for (const capa of MODOS[tipo].capasCalladas) musica.fijarCapa(capa, 0);
    if (tipo === 'rompe') musica.efecto('corte');
    partida.rotulo(MODOS[tipo].nombre, MODOS[tipo].detalle, 1300);
    destello = Math.max(destello, 0.3);
  }

  function empezarPrueba(partida, tipoPedido) {
    const posibles = Object.keys(PRUEBAS).filter((tipo) => (tipo !== 'trampolin' || trampolines.length >= PRUEBAS.trampolin.objetivo) && (tipo !== 'aros' || aros.length >= PRUEBAS.aros.objetivo));
    const tipo = tipoPedido || posibles[Math.floor(Math.random() * posibles.length)];
    const musica = partida.musica;
    prueba = { tipo, texto: PRUEBAS[tipo].texto(PRUEBAS[tipo].objetivo), objetivo: PRUEBAS[tipo].objetivo, hecho: 0, empezoEn: musica.contexto.currentTime, finEn: dentroDeCompases(musica, PRUEBAS[tipo].compases) };
    aviso('¡prueba!', tema.moneda, 120);      // el enunciado va arriba, bajo el marcador
    musica.efecto('eco');
  }

  // Algo que cuenta para la prueba en curso acaba de pasar. Superarla perdona: los golpes de la
  // frase en curso o, si va limpia, la última frase sucia.
  function apuntarEnLaPrueba(tipo, partida) {
    if (!prueba || prueba.tipo !== tipo) return;
    prueba.hecho += 1;
    if (prueba.hecho < prueba.objetivo) return;
    prueba = null;
    const premio = PUNTOS_POR_PRUEBA * (1 + partida.vuelta);
    puntos += premio;
    let perdon = '';
    if (golpesEnLaFrase > 0) { golpesEnLaFrase = 0; perdon = ' · frase perdonada'; }
    else {
      const sucia = frases.lastIndexOf(false);
      if (sucia >= 0) { frases[sucia] = true; perdon = ' · una frase sucia queda limpia'; }
    }
    partida.musica.efecto('impacto', { ya: true });
    partida.sacudir(8); destello = Math.max(destello, 0.6);
    partida.rotulo('¡Prueba superada!', `+${premio}${perdon}`, 1600);
    if (!soloDado) soloGanado = true;
  }

  function leerInclinacion() {
    if (!inclinacion.viva) { agachadoPorInclinacion = false; return; }
    const { y } = inclinacion.vector();
    if (!saltoPorInclinacion && y < -INCLINACION_PARA_ACTUAR) { saltoPorInclinacion = true; pedirSalto(); }
    else if (saltoPorInclinacion && y > -INCLINACION_PARA_SOLTAR) { saltoPorInclinacion = false; soltarSalto(); }
    agachadoPorInclinacion = y > (agachadoPorInclinacion ? INCLINACION_PARA_SOLTAR : INCLINACION_PARA_ACTUAR);
  }

  const techoEn = (segundos, margenAntes = 0) => techos.find((techo) => segundos > techo.desde - margenAntes && segundos < techo.hasta) || null;

  // Las capas del techo: el bajo se aparta y la melodía manda. Si hay un modo (🥁, 🌊), manda el modo.
  function capasDelTecho(musica, arriba) {
    if (modo) return;
    musica.fijarCapa('bajo', arriba ? NIVEL_DEL_BAJO_EN_EL_TECHO : null);
    musica.fijarCapa('melodia', arriba ? 1 : null);
  }

  // Del suelo al techo: la distancia de la cabeza al techo pasa a ser la altura (medida desde el
  // techo), y la gravedad tira hacia arriba. Voltear en el pulso suena a golpe.
  function subirAlTecho(partida, rescate) {
    const musica = partida.musica, { segundos } = musica.tiempoEnBucle();
    const cabeza = SUELO - suelo(segundos) - jugador.altura - JUGADOR.alto;
    Object.assign(jugador, { enTecho: true, altura: Math.max(0, cabeza - Y_DEL_TECHO), vy: 0, enElSuelo: false, deTrampolin: false, desdeElSuelo: TIEMPO_COYOTE, estiron: 1.2 });
    capasDelTecho(musica, true);
    const { fase } = musica.pulso({ oido: true });   // lo que OYE el jugador, no el reloj
    if (!rescate && Math.min(fase, 1 - fase) < FRACCION_DE_PULSO_PARA_VOLTEO_A_TIEMPO) { musica.efecto('impacto', { ya: true }); partida.sacudir(8); aviso('¡volteo a tiempo!', tema.moneda, 90); puntos += 30 * multiplicador(); }
    else if (!rescate) musica.efecto('barrido');
    MovilRavero.vibrar(rescate ? [30, 40, 30] : 35);
    partida.particulas.emitir(JUGADOR.x, Y_DEL_TECHO + 20, tema.secundario, 16, 3);
  }

  // Del techo al suelo: el cuerpo se da la vuelta y cae desde donde está.
  function bajarDelTecho(partida) {
    const { segundos } = partida.musica.tiempoEnBucle();
    const pies = Y_DEL_TECHO + jugador.altura + JUGADOR.alto;
    Object.assign(jugador, { enTecho: false, altura: Math.max(0, SUELO - suelo(segundos) - pies), vy: 0, enElSuelo: false, desdeElSuelo: TIEMPO_COYOTE, estiron: -0.8 });
    capasDelTecho(partida.musica, false);
  }

  function voltear(partida) {
    if (partida.fase !== 'jugando') return;
    const { segundos } = partida.musica.tiempoEnBucle();
    if (jugador.enTecho) { bajarDelTecho(partida); return; }
    if (techoEn(segundos, MARGEN_PARA_VOLTEAR)) subirAlTecho(partida, false);
    else aviso('aquí no hay techo', tema.linea, 90);
  }

  function pedirSalto() { saltoPedidoHasta = performance.now() + MEMORIA_DE_SALTO * 1000; saltoSostenido = true; }
  function soltarSalto() { saltoSostenido = false; if (!jugador.deTrampolin && jugador.vy > 250) jugador.vy = 250; }   // soltar no corta el vuelo de un trampolín

  let mejorDeLaPartida = 0;            // para el resumen de la pausa
  const partida = JuegosRavero.crearPartida({
    lienzo,
    clave: 'corredor',
    icono: '🏃', nombreCorto: 'el corredor',   // con lo que otro juego rotula el portal que trae aquí
    titulo: 'Corredor sobre la canción',
    lema: 'El camino es la canción',
    instrucciones: [
      'Salta los cristales (golpes de la caja) y coge las notas de la melodía: cogerlas es tocarla.',
      'Cuando el suelo se abre, voltea el móvil (⇅ o V) y corre por el techo.',
      'Tres frases de cuatro sin golpes: canción siguiente. Tres con golpes: la anterior.',
      'Portal a otro juego: dos frases limpias o todos los aros de un grupo. La primera prueba superada da un solo de batería.',
    ],
    estadoInicial: 'calma',
    controles: [{ texto: '▼ deslizar', tecla: 'ArrowDown' }, { texto: 'nivelar', tecla: 'n' }, { texto: '⇅', tecla: 'v' }, { texto: '▲ saltar', tecla: 'ArrowUp' }],
    empezar(estaPartida) {
      mejorDeLaPartida = 0; soloDado = false; soloGanado = false;
      puntos = 0; racha = 0; invulnerableHasta = 0; destello = 0; avisos.length = 0; estela.length = 0;
      modo = null; prueba = null;
      for (const capa of CAPAS_QUE_TOCAN_LOS_MODOS) estaPartida.musica.fijarCapa(capa, null);
      Object.assign(jugador, { altura: 0, vy: 0, enElSuelo: true, desdeElSuelo: 0, agachado: false, estiron: 0, deTrampolin: false, enTecho: false });
      componerMundo(estaPartida);
      empezarTramo(estaPartida);
      saltoPorInclinacion = false; agachadoPorInclinacion = false;
      // Dentro del toque que empieza la partida: el iPhone solo da el permiso de sensores así.
      MovilRavero.pedirPermisoDeMovimiento().then((concedido) => { if (concedido) inclinacion.calibrar(); });
      MovilRavero.mantenerPantallaEncendida(true);
    },
    // Se llega del surf por su portal: la misma canción, por donde va, con los puntos que se traían.
    alEntrarAlMundo(estaPartida, equipaje) {
      puntos = equipaje.puntos; racha = 0; invulnerableHasta = 0; avisos.length = 0; estela.length = 0;
      modo = null; prueba = null;
      Object.assign(jugador, { altura: 0, vy: 0, enElSuelo: true, desdeElSuelo: 0, agachado: false, estiron: 0, deTrampolin: false, enTecho: false });
      saltoPedidoHasta = 0; saltoSostenido = false; saltoPorInclinacion = false; agachadoPorInclinacion = false; agachadoPorTecla = false;
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      componerMundo(estaPartida);
      empezarTramo(estaPartida);
      inclinacion.calibrar();
      destello = 1; estaPartida.musica.efecto('impacto', { ya: true });
      llaveParaLaVueltaSiguiente = equipaje.desde === 'eco';   // el portal se cerró: la llave se guarda
    },
    // Se sale por el portal: lo que este mundo le había hecho a la música se deshace.
    alSalirDelMundo(estaPartida) {
      terminarModo(estaPartida.musica, false);
      if (jugador.enTecho) { jugador.enTecho = false; capasDelTecho(estaPartida.musica, false); }
      prueba = null; enPortal = false; llaveDelSurf = false;
    },
    // La canción nueva ya suena, desde su primer compás: su mundo, con un golpe de entrada.
    alCambiarDeCancion(estaPartida, direccion) {
      if (instrumento) instrumento.ajustarTempo(estaPartida.musica.manifiesto.tempo);
      modo = null; prueba = null; soloDado = false; soloGanado = false;   // eran de la canción que se ha ido (y sus capas calladas, con ella)
      if (jugador.enTecho) { jugador.enTecho = false; jugador.altura = 0; jugador.vy = 0; }
      componerMundo(estaPartida);
      empezarTramo(estaPartida);
      destello = 1;
      if (direccion > 0) { estaPartida.musica.efecto('impacto', { ya: true }); estaPartida.sacudir(10); }
    },
    puntos: () => puntos,
    resumen: () => (mejorDeLaPartida ? `mejor racha: ${mejorDeLaPartida}` : ''),
    marcador: () => `·   ${puntos}${multiplicador() > 1 ? `   ·   ×${multiplicador()}` : ''}`,
    objetivo: () => {
      const limpias = frases.filter((resultado) => resultado === true).length;
      const destino = partida.destinoDelPortal();
      const portal = !destino ? '' : llaveDelSurf ? `   ·   portal ${destino.icono} abierto: en la 4.ª frase` : `   ·   portal ${destino.icono}: ${Math.min(limpias, FRASES_LIMPIAS_PARA_LA_LLAVE())}/${FRASES_LIMPIAS_PARA_LA_LLAVE()} limpias o todos los aros`;
      return `canción siguiente: ${limpias}/${FRASES_PARA_SUBIR()} frases sin golpes${portal}`;
    },
    progreso: () => {
      const musica = partida.musica;
      if (!musica || !musica.sonando) return 0;
      const { segundos } = musica.tiempoEnBucle();
      return segundos / segundosDelBucle;
    },
    actualizar(dt, estaPartida) {
      const musica = estaPartida.musica;
      leerInclinacion();
      jugador.agachado = agachadoPorTecla || agachadoPorInclinacion;
      // Salto: margen al borde (coyote), memoria de la pulsación, salto sostenido y picado con ↓.
      jugador.desdeElSuelo = jugador.enElSuelo ? 0 : jugador.desdeElSuelo + dt;
      const puedeSaltar = jugador.enElSuelo || jugador.desdeElSuelo < TIEMPO_COYOTE;
      if (performance.now() < saltoPedidoHasta && puedeSaltar && jugador.vy <= 0) {
        jugador.vy = IMPULSO; jugador.enElSuelo = false; jugador.desdeElSuelo = TIEMPO_COYOTE; saltoPedidoHasta = 0; jugador.estiron = 1;
        estaPartida.particulas.emitir(JUGADOR.x, SUELO - suelo(musica.tiempoEnBucle().segundos), tema.linea, 5, 1.6);
      }
      // El vuelo de un trampolín es siempre el mismo arco (las estrellas están puestas sobre él): ni
      // se sostiene ni flota. Fuera de él, mantener el salto lo alarga y en el valle todo pesa menos.
      const gravedad = jugador.agachado && !jugador.enElSuelo ? GRAVEDAD_EN_PICADO
        : jugador.deTrampolin ? GRAVEDAD
          : (saltoSostenido && jugador.vy > 0 ? GRAVEDAD_SOSTENIDA : GRAVEDAD) * (modo && MODOS[modo.tipo].gravedad ? MODOS[modo.tipo].gravedad : 1);
      jugador.vy -= gravedad * dt;
      jugador.altura += jugador.vy * dt;
      const { segundos, vuelta } = musica.tiempoEnBucle();
      // El techo: al acabarse, se cae al suelo; y quien no volteó y pisa el abismo, cae (le cuesta la
      // frase) y el techo lo recoge.
      const techo = techoEn(segundos);
      if (jugador.enTecho && !techo) { bajarDelTecho(estaPartida); aviso('¡abajo!', tema.linea, 90); }
      if (techo && !jugador.enTecho && segundos > techo.abismoDesde && segundos < techo.abismoHasta && jugador.altura < 3) {
        const clave = `${vuelta}:abismo${techos.indexOf(techo)}`;
        if (!resueltos.has(clave)) {
          resueltos.add(clave);
          golpesEnLaFrase += 1; racha = 0; estaPartida.voz.fallo();
          if (prueba && prueba.tipo === 'limpio') prueba.hecho = 0;
          ultimoGolpe = `abismo@${techo.abismoDesde.toFixed(2)}`;
          estaPartida.sacudir(14); musica.efecto('corte');
          aviso('¡voltea! (⇅)', tema.peligro, 90);
        }
        subirAlTecho(estaPartida, true);
      }
      // Tubos: quien llega por el suelo va por dentro (con techo); quien llega saltando, por encima.
      const tubo = jugador.enTecho ? null : tubos.find((candidato) => segundos >= candidato.desde && segundos <= candidato.hasta);
      if (!tubo) jugador.enTubo = null;
      else if (!jugador.enTubo) {
        jugador.enTubo = jugador.altura > ALTO_DE_TUBO - 12 ? 'encima' : 'dentro';
        if (jugador.enTubo === 'dentro') {
          musica.efecto('sumergido', { ya: true, segundos: tubo.hasta - segundos });
          estaPartida.particulas.emitir(JUGADOR.x, SUELO - suelo(segundos) - 20, tema.secundario, 14, 2.6);
        }
      }
      if (jugador.enTubo === 'dentro' && jugador.altura > ALTO_DE_TUBO - JUGADOR.alto - 3) { jugador.altura = ALTO_DE_TUBO - JUGADOR.alto - 3; if (jugador.vy > 0) jugador.vy = 0; }
      const piso = jugador.enTubo === 'encima' ? ALTO_DE_TUBO : 0;
      if (jugador.altura <= piso) {
        if (!jugador.enElSuelo) { jugador.estiron = -1; estaPartida.particulas.emitir(JUGADOR.x, SUELO - suelo(segundos) - piso, tema.linea, 7, 1.8); }
        jugador.altura = piso; jugador.vy = 0; jugador.enElSuelo = true; jugador.deTrampolin = false;
      } else jugador.enElSuelo = false;
      // Portales: entre sus dos puertas se está al otro lado.
      const portal = portales.find((candidato) => segundos >= candidato.desde && segundos <= candidato.hasta);
      if (portal && !enPortal && llaveDelSurf && !estaPartida.cambiando) {
        // Con la llave, el portal es de verdad: al surf, con la canción sonando.
        llaveDelSurf = false;
        const destino = estaPartida.destinoDelPortal();
        if (destino && estaPartida.cruzarA(destino.clave)) return;
      }
      if (portal && !enPortal) {
        enPortal = true;
        musica.efecto('radio', { ya: true, segundos: portal.hasta - segundos });
        destello = Math.max(destello, 0.8); estaPartida.sacudir(5);
        aviso('al otro lado · notas ×2', tema.secundario, 120);
      } else if (!portal && enPortal) { enPortal = false; destello = Math.max(destello, 0.6); }

      // Lo que dura compases: el modo y la prueba. Y, al entrar la segunda frase, la prueba de esta vuelta.
      const relojDeMusica = musica.contexto.currentTime;
      if (modo && relojDeMusica >= modo.finEn) terminarModo(musica, true);
      if (prueba && relojDeMusica >= prueba.finEn) { prueba = null; aviso('prueba: se acabó el tiempo', tema.linea, 120); }
      const compas = Math.floor(segundos / segundosPorCompas);
      if (compas !== compasVisto) {
        const primera = compasVisto < 0;
        compasVisto = compas;
        if (!primera && compas === COMPAS_DE_LA_PRUEBA && !prueba && !estaPartida.cambiando && trampolines.length + obstaculos.length > 0) empezarPrueba(estaPartida);
        const compasDelPortal = portales.length && estaPartida.destinoDelPortal() ? portales[0].compas : -1;
        const cabeAntesDelPortal = compasDelPortal < 0 || compas > compasDelPortal || compasDelPortal - compas >= COMPASES_QUE_OCUPA_EL_SOLO;
        if (soloGanado && !soloDado && cabeAntesDelPortal && estaPartida.pedirSolo(PREMIO_DEL_SOLO)) { soloDado = true; soloGanado = false; }
      }
      const escudo = Boolean(modo && MODOS[modo.tipo].escudo);
      jugador.estiron *= 0.86;
      const altoJugador = jugador.agachado && jugador.enElSuelo ? JUGADOR.altoAgachado : JUGADOR.alto;
      estela.push(jugador.enTecho ? SUELO - (Y_DEL_TECHO + jugador.altura + altoJugador / 2) : suelo(segundos) + jugador.altura + altoJugador / 2);
      if (estela.length > LARGO_DE_LA_ESTELA) estela.shift();

      // Frases y vueltas.
      if (vuelta !== vueltaVista) {
        cerrarFrase(estaPartida);
        vueltaVista = vuelta; fraseVista = 0;
        arosPasados.clear(); llaveDelSurf = false;
        if (llaveParaLaVueltaSiguiente) { llaveParaLaVueltaSiguiente = false; darLaLlaveDelSurf(estaPartida); }
        // Lo de la vuelta que acaba de terminar se conserva: aún se ve detrás del corredor y, borrado,
        // las notas ya cogidas reaparecían un instante.
        for (const clave of resueltos) if (!clave.startsWith(`${vuelta - 1}:`)) resueltos.delete(clave);
        juzgarVuelta(estaPartida);
      } else {
        const frase = Math.min(FRASES - 1, Math.floor(segundos / (segundosDelBucle / FRASES)));
        if (frase !== fraseVista) { cerrarFrase(estaPartida); fraseVista = frase; }
      }

      const alturaDePies = suelo(segundos);
      // Las estalactitas del techo: boca abajo, se saltan (hacia abajo) igual que los cristales.
      techos.forEach((techoDeLaVuelta, indiceDeTecho) => techoDeLaVuelta.estalactitas.forEach((instante, indice) => {
        const clave = `${vuelta}:e${indiceDeTecho}:${indice}`;
        if (resueltos.has(clave)) return;
        const distancia = (instante - segundos) * pixelesPorSegundo, medioAncho = JUGADOR.ancho / 2 + 10;
        if (jugador.enTecho && Math.abs(distancia) < medioAncho && jugador.altura < 24 && !escudo && estaPartida.ahora() > invulnerableHasta) {
          resueltos.add(clave);
          golpesEnLaFrase += 1; racha = 0; estaPartida.voz.fallo();
          ultimoGolpe = `estalactita@${instante.toFixed(2)}`;
          invulnerableHasta = estaPartida.ahora() + 1100;
          estaPartida.sacudir(14);
          estaPartida.particulas.emitir(JUGADOR.x, Y_DEL_TECHO + jugador.altura + 15, tema.peligro, 20, 3.8);
          musica.efecto('corte');
        } else if (distancia < -medioAncho) {
          resueltos.add(clave);
          if (jugador.enTecho) puntos += PUNTOS_POR_OBSTACULO * multiplicador();
        }
      }));
      obstaculos.forEach((obstaculo, indice) => {
        const clave = `${vuelta}:o${indice}`;
        if (resueltos.has(clave)) return;
        const distancia = (obstaculo.tiempo - segundos) * pixelesPorSegundo;
        const esHueco = obstaculo.tipo === 'hueco';
        const medioAncho = esHueco ? MEDIO_HUECO * pixelesPorSegundo : JUGADOR.ancho / 2 + 10;
        const encima = Math.abs(distancia) < (esHueco ? medioAncho - 8 : medioAncho);
        const choca = obstaculo.tipo === 'cristal' ? jugador.altura < 24 : esHueco ? jugador.altura < 3 : (altoJugador + jugador.altura > 24 && jugador.altura < 64);
        if (encima && choca && !jugador.enTecho && !escudo && estaPartida.ahora() > invulnerableHasta) {
          resueltos.add(clave);
          golpesEnLaFrase += 1; racha = 0; estaPartida.voz.fallo();
          if (prueba && prueba.tipo === 'limpio') prueba.hecho = 0;
          // Del hueco se sale de un bote: el corredor no se queda dentro.
          if (esHueco) { jugador.vy = IMPULSO * 0.8; jugador.altura = 1; jugador.enElSuelo = false; jugador.desdeElSuelo = TIEMPO_COYOTE; }
          ultimoGolpe = `${obstaculo.tipo}@${obstaculo.tiempo.toFixed(2)} altura ${Math.round(jugador.altura)}${jugador.agachado ? ' agachado' : ''}`;
          invulnerableHasta = estaPartida.ahora() + 1100;
          estaPartida.sacudir(14);
          estaPartida.particulas.emitir(JUGADOR.x, SUELO - alturaDePies - jugador.altura - 15, obstaculo.tipo === 'cristal' ? tema.peligro : tema.barra, 20, 3.8);
          musica.efecto('corte');
        } else if (distancia < -medioAncho) {
          resueltos.add(clave);
          puntos += PUNTOS_POR_OBSTACULO * multiplicador();
          apuntarEnLaPrueba('limpio', estaPartida);
        }
      });
      // Trampolines: pisarlo desde el suelo lanza al corredor por el arco de estrellas.
      trampolines.forEach((trampolin, indice) => {
        const clave = `${vuelta}:t${indice}`;
        if (resueltos.has(clave)) return;
        const distancia = (trampolin.tiempo - segundos) * pixelesPorSegundo;
        if (Math.abs(distancia) < 18 && jugador.altura < 8) {
          resueltos.add(clave);
          jugador.vy = IMPULSO_DE_TRAMPOLIN; jugador.altura = Math.max(jugador.altura, 1); jugador.enElSuelo = false;
          jugador.deTrampolin = true; jugador.desdeElSuelo = TIEMPO_COYOTE; jugador.estiron = 1.4; saltoPedidoHasta = 0;
          estaPartida.particulas.emitir(JUGADOR.x, SUELO - alturaDePies, tema.secundario, 16, 3.2); estaPartida.efectos.chispas(JUGADOR.x, SUELO - alturaDePies, tema.secundario, 12);
          estaPartida.sacudir(4);
          apuntarEnLaPrueba('trampolin', estaPartida);
        } else if (distancia < -24) resueltos.add(clave);
      });
      // Cápsulas: hay que saltar a por ellas.
      capsulas.forEach((capsula, indice) => {
        const clave = `${vuelta}:c${indice}`;
        if (resueltos.has(clave)) return;
        const distancia = (capsula.tiempo - segundos) * pixelesPorSegundo;
        if (Math.abs(distancia) < 22 && Math.abs(jugador.altura + altoJugador / 2 - capsula.altura) < altoJugador / 2 + 16) {
          resueltos.add(clave);
          estaPartida.particulas.emitir(JUGADOR.x, SUELO - alturaDePies - capsula.altura, MODOS[capsula.tipo].color, 18, 3.4); estaPartida.efectos.destello(MODOS[capsula.tipo].color, 0.5);
          empezarModo(capsula.tipo, estaPartida);
        } else if (distancia < -26) resueltos.add(clave);
      });
      // Aros: pasar por dentro toca la nota siguiente del arpegio; todos los del compás, y la música sube.
      aros.forEach((aro, indice) => {
        const clave = `${vuelta}:a${indice}`;
        if (resueltos.has(clave)) return;
        const distancia = (aro.tiempo - segundos) * pixelesPorSegundo;
        if (Math.abs(distancia) > 12) { if (distancia < -12) resueltos.add(clave); return; }
        if (Math.abs(jugador.altura + altoJugador / 2 - aro.altura) > RADIO_DE_ARO + 4) return;
        resueltos.add(clave);
        const grupo = `${vuelta}:${aro.grupo}`;
        arosPasados.set(grupo, (arosPasados.get(grupo) || 0) + 1);
        racha += 1;
        mejorDeLaPartida = Math.max(mejorDeLaPartida, racha);
        puntos += PUNTOS_POR_ARO * multiplicador();
        instrumentoDe(musica).tocar('campana', aro.midi + 12, { duracion: 0.6, velocidad: 0.95 });
        estaPartida.particulas.emitir(JUGADOR.x, SUELO - alturaDePies - aro.altura, tema.acento, 12, 3); estaPartida.efectos.onda(JUGADOR.x, SUELO - alturaDePies - aro.altura, tema.acento, 90, 400);
        apuntarEnLaPrueba('aros', estaPartida);
        if (arosPasados.get(grupo) === aro.cuantos) {
          puntos += PUNTOS_POR_TODOS_LOS_AROS * (1 + estaPartida.vuelta);
          aviso(`¡todos los aros! +${PUNTOS_POR_TODOS_LOS_AROS * (1 + estaPartida.vuelta)}`, tema.acento, 130);
          musica.efecto('subida'); destello = Math.max(destello, 0.45);
          darLaLlaveDelSurf(estaPartida);
          // Remate: el arpegio del acorde que suena, en campana, subiendo.
          instrumentoDe(musica).arpegio('campana', [...acordeSeguro(musica, 72), acordeSeguro(musica, 72)[0] + 19], { paso: 0.09, velocidad: 0.7 });
        }
      });
      const iman = modo && MODOS[modo.tipo].iman ? MODOS[modo.tipo].iman : 0;
      notas.forEach((nota, indice) => {
        const clave = `${vuelta}:n${indice}`;
        if (resueltos.has(clave)) return;
        const distancia = (nota.tiempo - segundos) * pixelesPorSegundo;
        const centroJugador = jugador.altura + altoJugador / 2;
        // En «solo batería» las notas vienen al corredor: basta con pasar cerca, a cualquier altura.
        if (Boolean(nota.enTecho) !== Boolean(jugador.enTecho)) { if (distancia < -20) resueltos.add(clave); return; }   // cada plano, sus notas
        const alAlcance = iman && !nota.estrella ? Math.abs(distancia) < 16 && Math.abs(centroJugador - nota.altura) < iman + 60 : Math.abs(distancia) < 16 && Math.abs(centroJugador - nota.altura) < altoJugador / 2 + (nota.estrella ? 18 : 11);
        if (alAlcance) {
          resueltos.add(clave);
          racha += 1;
        mejorDeLaPartida = Math.max(mejorDeLaPartida, racha);
          puntos += PUNTOS_POR_NOTA * multiplicador() * (nota.estrella ? 2 : 1) * (modo ? MODOS[modo.tipo].puntos : 1) * (enPortal ? 2 : 1);
          estaPartida.particulas.emitir(JUGADOR.x, nota.enTecho ? Y_DEL_TECHO + nota.altura : SUELO - alturaDePies - nota.altura, nota.estrella ? tema.secundario : tema.moneda, nota.estrella ? 10 : 7, 2.2); if (nota.estrella) estaPartida.efectos.chispas(JUGADOR.x, nota.enTecho ? Y_DEL_TECHO + nota.altura : SUELO - alturaDePies - nota.altura, tema.secundario, 10);
          apuntarEnLaPrueba('notas', estaPartida);
          // Mientras la capa de melodía calla, la nota SUENA al cogerla: es la suya y cae en su sitio.
          // Las estrellas suenan siempre: son el arpegio del acorde, y ese no está en la canción.
          // Las del suelo en madera; las estrellas y las del techo, arriba, en campana.
          // La nota es la VOZ del jugador (JuegosRavero: dentro de la mezcla, cuantizada, y vuelve en bucle).
          if (nota.estrella || nota.enTecho) instrumentoDe(musica).tocar('campana', nota.midi + (nota.enTecho ? 12 : 0), { duracion: 0.7, velocidad: 0.9 });
          else estaPartida.voz.nota(nota.midi, { duracion: nota.larga || 0.35 });
          estaPartida.voz.acierto();
          if (racha === RACHA_DE_COMBATE) { estaPartida.rotulo('¡entra la melodía!', '', 900); destello = Math.max(destello, 0.5); }
          if (racha % RACHA_POR_MULTIPLICADOR === 0 && racha / RACHA_POR_MULTIPLICADOR < MULTIPLICADOR_MAXIMO) { aviso(`×${multiplicador()}`, tema.moneda, 110); musica.efecto('subida'); }
        } else if (distancia < -20) {
          resueltos.add(clave);
        }
      });
      // En el valle la música se queda lejos, vaya como vaya la racha.
      musica.estado(modo && modo.tipo === 'valle' ? 'calma' : racha >= RACHA_DE_COMBATE ? 'combate' : racha >= RACHA_DE_TENSION ? 'tension' : 'calma');
      // La imagen sigue a la música, sin saltos: la intensidad va hacia la del estado.
      intensidad += ((INTENSIDAD_DE_ESTADO[musica.estadoActual] ?? 0.15) - intensidad) * 0.04;
      destello *= 0.93;
    },
    dibujar(pincel, latido, estaPartida) {
      const musica = estaPartida.musica;
      if (!escenario) {
        // Antes de empezar aún no hay mundo: se compone con la primera canción en cuanto está cargada.
        if (musica) componerMundo(estaPartida);
        else { pincel.fillStyle = '#0f1016'; pincel.fillRect(0, 0, ANCHO, ALTO); return; }
      }
      const sonando = musica && musica.sonando;
      const reloj = sonando ? musica.tiempoEnBucle() : { segundos: 0, vuelta: 0 };
      const segundos = reloj.segundos;
      // «Menos destellos y sacudidas»: el escenario sigue latiendo con el bombo y el charles, pero flojo.
      const suavidad = estaPartida.movimientoReducido ? 0.3 : 1;
      const bombo = sonando ? eco(bombos, segundos, 9) * suavidad : 0;
      const charlesAhora = sonando ? eco(charles, segundos, 14) * suavidad : 0;
      const compasActual = Math.floor(segundos / segundosPorCompas) % Math.max(1, raizDeCompas.length);
      (enPortal && escenarioDelOtroLado ? escenarioDelOtroLado : escenario).dibujar(pincel, reloj.vuelta * segundosDelBucle + segundos, { latido, bombo, charles: charlesAhora, intensidad: enPortal ? 1 : intensidad, matiz: raizDeCompas[compasActual] || 0 });

      const aPantalla = (instante) => JUGADOR.x + (instante - segundos) * pixelesPorSegundo;
      const desdeSegundos = segundos - JUGADOR.x / pixelesPorSegundo, hastaSegundos = segundos + (ANCHO - JUGADOR.x) / pixelesPorSegundo;
      const ySuelo = (instante) => SUELO - suelo(instante) + bombo * 1.5 * intensidad;

      // Puertas de frase: una columna de luz cada cuatro compases, del color de cómo fue la frase.
      const segundosPorFrase = segundosDelBucle / FRASES;
      for (let puerta = Math.floor(desdeSegundos / segundosPorFrase); puerta * segundosPorFrase <= hastaSegundos; puerta += 1) {
        const x = aPantalla(puerta * segundosPorFrase);
        const resultado = puerta * segundosPorFrase <= segundos ? frases[(((puerta - 1) % FRASES) + FRASES) % FRASES] : null;
        pincel.globalAlpha = 0.1 + 0.12 * latido;
        pincel.fillStyle = resultado === true ? tema.secundario : resultado === false ? tema.peligro : '#ffffff';
        pincel.fillRect(x - 1, 36, 2, ySuelo(puerta * segundosPorFrase) - 36);
      }
      pincel.globalAlpha = 1;

      // El terreno: el perfil de los acordes, con su línea encendida y las marcas del pulso.
      const degradadoDelSuelo = pincel.createLinearGradient(0, SUELO - RELIEVE, 0, ALTO);
      degradadoDelSuelo.addColorStop(0, tema.suelo[0]); degradadoDelSuelo.addColorStop(1, tema.suelo[1]);
      pincel.beginPath(); pincel.moveTo(0, ALTO);
      for (let x = 0; x <= ANCHO + 8; x += 8) pincel.lineTo(x, ySuelo(segundos + (x - JUGADOR.x) / pixelesPorSegundo));
      pincel.lineTo(ANCHO, ALTO);
      pincel.fillStyle = degradadoDelSuelo; pincel.fill();
      const segundosPorPulso = segundosPorCompas / 4;
      for (let pulso = Math.floor(desdeSegundos / segundosPorPulso); pulso * segundosPorPulso <= hastaSegundos; pulso += 1) {
        const x = aPantalla(pulso * segundosPorPulso), y = ySuelo(pulso * segundosPorPulso), enCompas = pulso % 4 === 0;
        pincel.globalAlpha = (enCompas ? 0.34 : 0.13) + 0.2 * bombo * intensidad;
        pincel.fillStyle = tema.linea;
        pincel.fillRect(x - 1, y, 2, ALTO - y);
      }
      pincel.globalAlpha = 0.28 + 0.3 * bombo; pincel.strokeStyle = tema.linea; pincel.lineWidth = 7; pincel.lineJoin = 'round';
      pincel.beginPath();
      for (let x = 0; x <= ANCHO + 8; x += 8) pincel.lineTo(x, ySuelo(segundos + (x - JUGADOR.x) / pixelesPorSegundo));
      pincel.stroke();
      pincel.globalAlpha = 1; pincel.lineWidth = 2; pincel.stroke();

      // Lo que viene: esta vuelta y el principio de la siguiente (y el final de la anterior, que aún se ve).
      for (const [desfase, vueltaDeLaCopia] of [[-segundosDelBucle, reloj.vuelta - 1], [0, reloj.vuelta], [segundosDelBucle, reloj.vuelta + 1]]) {
        // La cinta de la melodía une las notas cercanas: se ve la frase antes de tocarla.
        pincel.strokeStyle = tema.moneda; pincel.lineWidth = 1.5; pincel.globalAlpha = 0.22;
        pincel.beginPath();
        let anterior = null;
        for (const nota of notas) {
          const x = aPantalla(nota.tiempo + desfase);
          if (x < -40 || x > ANCHO + 40) { anterior = null; continue; }
          const y = nota.enTecho ? Y_DEL_TECHO + nota.altura : ySuelo(nota.tiempo) - nota.altura;
          // Melodía con melodía y estrellas con estrellas: la cinta no cruza de una a otras.
          if (anterior && Boolean(anterior.estrella) === Boolean(nota.estrella) && nota.tiempo - anterior.tiempo < 0.6) pincel.lineTo(x, y); else pincel.moveTo(x, y);
          anterior = nota;
        }
        pincel.stroke();
        // Huecos: el suelo se abre (se pinta encima del terreno) con los bordes encendidos.
        obstaculos.forEach((obstaculo, indice) => {
          if (obstaculo.tipo !== 'hueco') return;
          const centro = obstaculo.tiempo + desfase;
          const x0 = aPantalla(centro - MEDIO_HUECO), x1 = aPantalla(centro + MEDIO_HUECO);
          if (x1 < -10 || x0 > ANCHO + 10) return;
          const borde = Math.min(ySuelo(obstaculo.tiempo - MEDIO_HUECO), ySuelo(obstaculo.tiempo + MEDIO_HUECO)) - 5;
          pincel.globalAlpha = 1; pincel.fillStyle = '#04040a';
          pincel.fillRect(x0, borde, x1 - x0, ALTO - borde);
          pincel.globalAlpha = resueltos.has(`${vueltaDeLaCopia}:o${indice}`) ? 0.3 : 0.6 + 0.4 * latido; pincel.fillStyle = tema.peligro;
          pincel.fillRect(x0 - 2, borde, 3, 26); pincel.fillRect(x1 - 1, borde, 3, 26);
        });
        // El techo: una losa arriba con el filo encendido, el abismo abajo y las estalactitas colgando.
        techos.forEach((techo, indiceDeTecho) => {
          const x0 = aPantalla(techo.desde + desfase), x1 = aPantalla(techo.hasta + desfase);
          if (x1 < -10 || x0 > ANCHO + 10) return;
          const encendido = jugador.enTecho && desfase === 0 ? 0.35 : 0;
          pincel.globalAlpha = 1; pincel.fillStyle = tema.suelo[0];
          pincel.fillRect(x0, 36, x1 - x0, Y_DEL_TECHO - 36);
          pincel.globalAlpha = 0.28 + 0.3 * bombo + encendido; pincel.fillStyle = tema.linea;
          pincel.fillRect(x0, Y_DEL_TECHO - 3, x1 - x0, 6);
          pincel.globalAlpha = 1; pincel.fillRect(x0, Y_DEL_TECHO - 1, x1 - x0, 2);
          // El abismo: el suelo se abre (encima del terreno), con los bordes encendidos.
          const a0 = aPantalla(techo.abismoDesde + desfase), a1 = aPantalla(techo.abismoHasta + desfase);
          const borde = Math.min(ySuelo(techo.abismoDesde), ySuelo(techo.abismoHasta)) - 5;
          pincel.fillStyle = '#04040a'; pincel.fillRect(a0, borde, a1 - a0, ALTO - borde);
          pincel.globalAlpha = 0.6 + 0.4 * latido; pincel.fillStyle = tema.peligro;
          pincel.fillRect(a0 - 2, borde, 3, 26); pincel.fillRect(a1 - 1, borde, 3, 26);
          // Una flecha que invita a subir, antes de llegar.
          if (!jugador.enTecho && desfase === 0 && techo.desde - segundos > 0 && techo.desde - segundos < 1.6) {
            const xFlecha = aPantalla(techo.desde - 0.15);
            pincel.globalAlpha = 0.5 + 0.5 * latido; pincel.fillStyle = tema.moneda; pincel.font = '700 20px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
            pincel.fillText('⇅', xFlecha, Y_DEL_TECHO + 40);
          }
          techo.estalactitas.forEach((instante, indice) => {
            const x = aPantalla(instante + desfase);
            if (x < -30 || x > ANCHO + 30) return;
            const pasada = resueltos.has(`${vueltaDeLaCopia}:e${indiceDeTecho}:${indice}`);
            const cerca = Math.max(0, 1 - Math.abs(instante + desfase - segundos) * 3);
            pincel.globalAlpha = pasada ? 0.35 : 1; pincel.fillStyle = tema.peligro;
            pincel.beginPath(); pincel.moveTo(x - 13, Y_DEL_TECHO); pincel.lineTo(x - 1, Y_DEL_TECHO + LARGO_DE_ESTALACTITA + 4 * cerca); pincel.lineTo(x + 13, Y_DEL_TECHO); pincel.fill();
            pincel.globalAlpha = pasada ? 0.2 : 0.5 + 0.5 * cerca; pincel.fillStyle = '#ffffff';
            pincel.beginPath(); pincel.moveTo(x - 8, Y_DEL_TECHO + 3); pincel.lineTo(x - 2, Y_DEL_TECHO + 24); pincel.lineTo(x - 3, Y_DEL_TECHO + 3); pincel.fill();
          });
          pincel.globalAlpha = 1;
        });
        // Tubos: un túnel de cristal sobre el suelo, con anillas que pasan. Por dentro se corre; por encima, también.
        for (const tubo of tubos) {
          const x0 = aPantalla(tubo.desde + desfase), x1 = aPantalla(tubo.hasta + desfase);
          if (x1 < -10 || x0 > ANCHO + 10) continue;
          pincel.beginPath();
          for (let x = Math.max(x0, -10); x <= Math.min(x1, ANCHO + 10); x += 10) pincel.lineTo(x, ySuelo(segundos + (x - JUGADOR.x) / pixelesPorSegundo) - ALTO_DE_TUBO);
          pincel.lineTo(Math.min(x1, ANCHO + 10), ySuelo(segundos + (Math.min(x1, ANCHO + 10) - JUGADOR.x) / pixelesPorSegundo));
          for (let x = Math.min(x1, ANCHO + 10); x >= Math.max(x0, -10); x -= 10) pincel.lineTo(x, ySuelo(segundos + (x - JUGADOR.x) / pixelesPorSegundo));
          pincel.closePath();
          pincel.globalAlpha = 0.16 + 0.06 * latido; pincel.fillStyle = tema.secundario; pincel.fill();
          pincel.globalAlpha = 0.85; pincel.strokeStyle = tema.secundario; pincel.lineWidth = 2; pincel.stroke();
          const entreAnillas = 0.22;
          for (let anilla = Math.ceil(tubo.desde / entreAnillas) * entreAnillas; anilla <= tubo.hasta; anilla += entreAnillas) {
            const x = aPantalla(anilla + desfase);
            if (x < -10 || x > ANCHO + 10) continue;
            pincel.globalAlpha = 0.35; pincel.beginPath(); pincel.ellipse(x, ySuelo(anilla) - ALTO_DE_TUBO / 2, 5, ALTO_DE_TUBO / 2, 0, 0, Math.PI * 2); pincel.stroke();
          }
        }
        // Portales: dos puertas de luz. Entre ellas se está al otro lado.
        for (const portal of portales) {
          for (const [instante, esEntrada] of [[portal.desde, true], [portal.hasta, false]]) {
            const x = aPantalla(instante + desfase);
            if (x < -60 || x > ANCHO + 60) continue;
            const y = ySuelo(instante) - 78;
            // Con la llave, la puerta de entrada lleva al surf: se enciende y lo dice.
            const alSurf = esEntrada && llaveDelSurf;
            const colorDeLaPuerta = alSurf ? tema.moneda : esEntrada ? tema.acento : tema.secundario;
            if (alSurf) {
              pincel.globalAlpha = 0.95; pincel.fillStyle = tema.moneda; pincel.font = '700 15px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
              const destino = estaPartida.destinoDelPortal();
              if (destino) pincel.fillText(`${destino.icono} ${destino.nombre.toUpperCase()}`, x, y - 100);
            }
            pincel.globalAlpha = (alSurf ? 0.4 : 0.18) + 0.12 * latido; pincel.fillStyle = colorDeLaPuerta;
            pincel.beginPath(); pincel.ellipse(x, y, 34, 84, 0, 0, Math.PI * 2); pincel.fill();
            pincel.globalAlpha = 0.9; pincel.strokeStyle = colorDeLaPuerta; pincel.lineWidth = alSurf ? 5 : 3;
            pincel.beginPath(); pincel.ellipse(x, y, 30 + 3 * latido, 80 + 3 * latido, 0, 0, Math.PI * 2); pincel.stroke();
            pincel.globalAlpha = 0.5; pincel.lineWidth = 1.5;
            pincel.beginPath(); pincel.ellipse(x, y, 18, 62, 0, performance.now() / 300, performance.now() / 300 + Math.PI * 1.4); pincel.stroke();
          }
        }
        // Aros: uno por pulso. El que toca ahora se enciende.
        aros.forEach((aro, indice) => {
          const x = aPantalla(aro.tiempo + desfase);
          if (x < -40 || x > ANCHO + 40) return;
          const y = ySuelo(aro.tiempo) - aro.altura, pasado = resueltos.has(`${vueltaDeLaCopia}:a${indice}`);
          const cerca = Math.max(0, 1 - Math.abs(aro.tiempo + desfase - segundos) * 2.5);
          pincel.globalAlpha = pasado ? 0.25 : 0.6 + 0.4 * cerca; pincel.strokeStyle = tema.acento; pincel.lineWidth = 4 + 2 * cerca;
          pincel.beginPath(); pincel.ellipse(x, y, 11, RADIO_DE_ARO + 3 * cerca, 0, 0, Math.PI * 2); pincel.stroke();
          pincel.globalAlpha = pasado ? 0.1 : 0.12 + 0.2 * cerca; pincel.fillStyle = tema.acento; pincel.fill();
        });
        // Trampolines: una plataforma en el suelo con dos flechas hacia arriba.
        trampolines.forEach((trampolin, indice) => {
          const x = aPantalla(trampolin.tiempo + desfase);
          if (x < -30 || x > ANCHO + 30) return;
          const y = ySuelo(trampolin.tiempo), usado = resueltos.has(`${vueltaDeLaCopia}:t${indice}`);
          pincel.globalAlpha = usado ? 0.35 : 1; pincel.fillStyle = tema.secundario;
          pincel.beginPath(); pincel.roundRect(x - 20, y - (usado ? 4 : 8 + 3 * latido), 40, usado ? 4 : 8 + 3 * latido, 4); pincel.fill();
          if (!usado) for (const subida of [16, 27]) { pincel.globalAlpha = 0.5 + 0.4 * latido; pincel.beginPath(); pincel.moveTo(x - 8, y - subida); pincel.lineTo(x, y - subida - 8); pincel.lineTo(x + 8, y - subida); pincel.lineTo(x, y - subida - 3); pincel.fill(); }
        });
        // Cápsulas de modo.
        capsulas.forEach((capsula, indice) => {
          const x = aPantalla(capsula.tiempo + desfase);
          if (x < -30 || x > ANCHO + 30 || resueltos.has(`${vueltaDeLaCopia}:c${indice}`)) return;
          const y = ySuelo(capsula.tiempo) - capsula.altura;
          pincel.globalAlpha = 0.25 + 0.2 * latido; pincel.fillStyle = MODOS[capsula.tipo].color;
          pincel.beginPath(); pincel.arc(x, y, 22, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1;
          pincel.beginPath(); pincel.roundRect(x - 17, y - 12, 34, 24, 12); pincel.fill();
          pincel.font = '15px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.fillStyle = '#111';
          pincel.fillText(MODOS[capsula.tipo].icono, x, y + 1);
        });
        pincel.globalAlpha = 1;
        notas.forEach((nota, indice) => {
          const x = aPantalla(nota.tiempo + desfase);
          if (x < -20 || x > ANCHO + 20 || resueltos.has(`${vueltaDeLaCopia}:n${indice}`)) return;
          const y = nota.enTecho ? Y_DEL_TECHO + nota.altura : ySuelo(nota.tiempo) - nota.altura;
          if (nota.estrella) {
            // Una estrella de cuatro puntas: el arpegio del acorde.
            pincel.globalAlpha = 0.25 + 0.25 * latido; pincel.fillStyle = tema.secundario;
            pincel.beginPath(); pincel.arc(x, y, 13, 0, Math.PI * 2); pincel.fill();
            pincel.globalAlpha = 1;
            pincel.beginPath();
            for (let punta = 0; punta < 8; punta += 1) { const radio = punta % 2 ? 3.5 : 10, angulo = punta * Math.PI / 4; pincel.lineTo(x + Math.sin(angulo) * radio, y - Math.cos(angulo) * radio); }
            pincel.fill();
            return;
          }
          if (nota.larga) { pincel.globalAlpha = 0.3; pincel.fillStyle = tema.moneda; pincel.fillRect(x, y - 2, nota.larga * pixelesPorSegundo, 4); }
          pincel.globalAlpha = 0.22 + 0.2 * latido; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.arc(x, y, 11, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1;
          pincel.beginPath(); pincel.moveTo(x, y - 7); pincel.lineTo(x + 6, y); pincel.lineTo(x, y + 7); pincel.lineTo(x - 6, y); pincel.fill();
        });
        obstaculos.forEach((obstaculo, indice) => {
          const x = aPantalla(obstaculo.tiempo + desfase);
          if (x < -40 || x > ANCHO + 40) return;
          const y = ySuelo(obstaculo.tiempo);
          const pasado = resueltos.has(`${vueltaDeLaCopia}:o${indice}`);
          pincel.globalAlpha = pasado ? 0.35 : 1;
          if (obstaculo.tipo === 'hueco') return;     // ya está pintado, encima del terreno
          if (obstaculo.tipo === 'cristal') {
            // Un cristal de dos caras que se enciende cuando le toca sonar.
            const cerca = Math.max(0, 1 - Math.abs(obstaculo.tiempo + desfase - segundos) * 3);
            pincel.fillStyle = tema.peligro;
            pincel.beginPath(); pincel.moveTo(x - 14, y); pincel.lineTo(x - 2, y - 30 - 4 * cerca); pincel.lineTo(x + 3, y); pincel.fill();
            pincel.globalAlpha *= 0.62;
            pincel.beginPath(); pincel.moveTo(x + 3, y); pincel.lineTo(x - 2, y - 30 - 4 * cerca); pincel.lineTo(x + 14, y); pincel.fill();
            pincel.globalAlpha = pasado ? 0.2 : 0.5 + 0.5 * cerca; pincel.fillStyle = '#ffffff';
            pincel.beginPath(); pincel.moveTo(x - 9, y - 4); pincel.lineTo(x - 2, y - 26); pincel.lineTo(x - 3, y - 4); pincel.fill();
          } else {
            // Un arco bajo: el haz cuelga del cielo y solo queda hueco a ras de suelo.
            pincel.fillStyle = tema.barra;
            pincel.globalAlpha = (pasado ? 0.12 : 0.22) + 0.1 * latido;
            pincel.fillRect(x - 2, 36, 4, y - 64 - 36);
            pincel.globalAlpha = pasado ? 0.35 : 1;
            pincel.beginPath(); pincel.roundRect(x - 13, y - 64, 26, 40, 5); pincel.fill();
            pincel.globalAlpha = pasado ? 0.2 : 0.75; pincel.fillStyle = tema.suelo[1];
            pincel.beginPath(); pincel.moveTo(x - 6, y - 40); pincel.lineTo(x + 6, y - 40); pincel.lineTo(x, y - 31); pincel.fill();   // ▼ agáchate
          }
        });
        pincel.globalAlpha = 1;
      }

      // El corredor: estela, y un cuerpo que se estira al saltar y se aplasta al caer.
      const pies = ySuelo(segundos);
      const altoJugador = jugador.agachado && jugador.enElSuelo ? JUGADOR.altoAgachado : JUGADOR.alto;
      estela.forEach((alturaDelCentro, indice) => {
        const edad = estela.length - 1 - indice;
        pincel.globalAlpha = (1 - edad / LARGO_DE_LA_ESTELA) * (0.12 + 0.28 * intensidad);
        pincel.fillStyle = tema.acento;
        pincel.beginPath(); pincel.arc(JUGADOR.x - edad * 7, SUELO - alturaDelCentro, 9 * (1 - edad / LARGO_DE_LA_ESTELA) + 2, 0, Math.PI * 2); pincel.fill();
      });
      pincel.globalAlpha = 0.3; pincel.fillStyle = '#000000';
      if (jugador.enTecho) { pincel.beginPath(); pincel.ellipse(JUGADOR.x, Y_DEL_TECHO - 2, 15 - Math.min(9, jugador.altura / 18), 3, 0, 0, Math.PI * 2); pincel.fill(); }
      else { pincel.beginPath(); pincel.ellipse(JUGADOR.x, pies + 3, 15 - Math.min(9, jugador.altura / 18), 3, 0, 0, Math.PI * 2); pincel.fill(); }
      const parpadea = estaPartida.ahora() < invulnerableHasta && Math.floor(estaPartida.ahora() / 90) % 2;
      pincel.globalAlpha = parpadea ? 0.3 : 1;
      // Respira con el pulso cuando va por el suelo: un pelín más alto en cada bombo.
      const estira = 1 + 0.22 * jugador.estiron + Math.max(-0.12, Math.min(0.18, jugador.vy / 5000)) + (jugador.enElSuelo && !jugador.agachado ? 0.05 * latido : 0);
      const anchoDelCuerpo = (jugador.agachado && jugador.enElSuelo ? JUGADOR.ancho + 10 : JUGADOR.ancho) / Math.sqrt(estira), altoDelCuerpo = altoJugador * estira;
      pincel.fillStyle = tema.jugador;
      if (jugador.enTecho) {
        // Boca abajo: los pies en el techo, el cuerpo colgando y la visera abajo.
        const arriba = Y_DEL_TECHO + jugador.altura;
        pincel.beginPath(); pincel.roundRect(JUGADOR.x - anchoDelCuerpo / 2, arriba, anchoDelCuerpo, altoDelCuerpo, Math.min(10, altoDelCuerpo / 2)); pincel.fill();
        pincel.fillStyle = tema.acento;
        pincel.beginPath(); pincel.roundRect(JUGADOR.x + anchoDelCuerpo / 2 - 11, arriba + altoDelCuerpo - Math.min(8, altoDelCuerpo * 0.25) - 5, 9, 5, 2.5); pincel.fill();
      } else {
        pincel.beginPath(); pincel.roundRect(JUGADOR.x - anchoDelCuerpo / 2, pies - jugador.altura - altoDelCuerpo, anchoDelCuerpo, altoDelCuerpo, Math.min(10, altoDelCuerpo / 2)); pincel.fill();
        pincel.fillStyle = tema.acento;
        pincel.beginPath(); pincel.roundRect(JUGADOR.x + anchoDelCuerpo / 2 - 11, pies - jugador.altura - altoDelCuerpo + Math.min(8, altoDelCuerpo * 0.25), 9, 5, 2.5); pincel.fill();   // la visera mira hacia delante
        // El muñeco de quien juega (jugadores.js), en la barriga del corredor.
        const quienCorre = window.JugadoresRavero && JugadoresRavero.activo();
        if (quienCorre && altoDelCuerpo > 20) {
          pincel.font = `${Math.round(Math.min(anchoDelCuerpo, altoDelCuerpo) * 0.75)}px system-ui`; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
          pincel.fillText(quienCorre.emoji, JUGADOR.x, pies - jugador.altura - altoDelCuerpo * 0.42);
        }
      }
      pincel.globalAlpha = 1;

      // En el valle, un escudo alrededor del corredor; en «solo batería», el alcance del imán.
      if (modo) {
        pincel.globalAlpha = 0.35 + 0.3 * latido; pincel.strokeStyle = MODOS[modo.tipo].color; pincel.lineWidth = 2;
        pincel.beginPath(); pincel.arc(JUGADOR.x, pies - jugador.altura - altoJugador / 2, modo.tipo === 'valle' ? 30 : 46 + 8 * latido, 0, Math.PI * 2); pincel.stroke();
        pincel.globalAlpha = 1;
      }
      // Bajo el marcador: el modo en curso (con lo que le queda) y la prueba (con lo que lleva).
      const relojDeMusica = musica ? musica.contexto.currentTime : 0;
      pincel.textBaseline = 'middle'; pincel.font = '700 13px system-ui';
      if (modo) {
        const total = MODOS[modo.tipo].compases * segundosPorCompas;
        pincel.textAlign = 'left'; pincel.fillStyle = MODOS[modo.tipo].color;
        pincel.fillText(`${MODOS[modo.tipo].nombre} · ${MODOS[modo.tipo].detalle}`, 12, 48);
        pincel.fillRect(12, 57, 150 * Math.max(0, Math.min(1, (modo.finEn - relojDeMusica) / total)), 2);
      }
      if (prueba) {
        const queda = Math.max(0, Math.min(1, (prueba.finEn - relojDeMusica) / (prueba.finEn - prueba.empezoEn)));
        pincel.textAlign = 'right'; pincel.fillStyle = tema.moneda;
        pincel.fillText(`PRUEBA · ${prueba.texto} · ${prueba.hecho}/${prueba.objetivo}`, ANCHO - 12, 48);
        pincel.fillRect(ANCHO - 12 - 150 * queda, 57, 150 * queda, 2);
      }

      // Avisos que suben desde el corredor.
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = '700 17px system-ui';
      for (let i = avisos.length - 1; i >= 0; i -= 1) {
        const restante = avisos[i].hasta - performance.now();
        if (restante <= 0) { avisos.splice(i, 1); continue; }
        pincel.globalAlpha = Math.min(1, restante / 400); pincel.fillStyle = avisos[i].tono;
        pincel.fillText(avisos[i].texto, JUGADOR.x + 40, pies - avisos[i].y - (1100 - restante) * 0.03);
      }
      pincel.globalAlpha = 1;

      // La canción de un vistazo: sus compases con su energía, las frases y por dónde va.
      const mapaX = 18, mapaAncho = ANCHO - 36, mapaY = ALTO - 14, celda = mapaAncho / Math.max(1, energiaDeCompas.length);
      energiaDeCompas.forEach((energia, compas) => {
        const resultado = frases[Math.floor(compas / (energiaDeCompas.length / FRASES))];
        pincel.globalAlpha = compas === compasActual ? 0.95 : 0.4;
        pincel.fillStyle = resultado === true ? tema.secundario : resultado === false ? tema.peligro : tema.linea;
        const altoDeCelda = 3 + energia * 7;
        pincel.fillRect(mapaX + compas * celda + 1, mapaY - altoDeCelda, celda - (compas % 4 === 3 ? 7 : 2), altoDeCelda);
      });
      pincel.globalAlpha = 1; pincel.fillStyle = '#ffffff';
      pincel.fillRect(mapaX + (segundos / segundosDelBucle) * mapaAncho - 1, mapaY - 13, 2, 15);

      // Racha: una barra bajo el corredor que se llena hacia el siguiente multiplicador.
      if (racha > 0) {
        const lleno = multiplicador() >= MULTIPLICADOR_MAXIMO ? 1 : (racha % RACHA_POR_MULTIPLICADOR) / RACHA_POR_MULTIPLICADOR;
        pincel.globalAlpha = 0.25; pincel.fillStyle = '#ffffff'; pincel.fillRect(JUGADOR.x - 22, pies + 12, 44, 3);
        pincel.globalAlpha = 0.95; pincel.fillStyle = tema.moneda; pincel.fillRect(JUGADOR.x - 22, pies + 12, 44 * lleno, 3);
        pincel.globalAlpha = 1;
      }
      const destelloVisible = estaPartida.movimientoReducido ? Math.min(destello, 0.2) * 0.5 : destello;
      if (destelloVisible > 0.02) { pincel.globalAlpha = destelloVisible * 0.55; pincel.fillStyle = '#ffffff'; pincel.fillRect(0, 0, ANCHO, ALTO); pincel.globalAlpha = 1; }
    },
  });

  addEventListener('keydown', (evento) => {
    if ([' ', 'ArrowUp', 'w'].includes(evento.key)) { evento.preventDefault(); if (!evento.repeat && partida.fase === 'jugando') pedirSalto(); }
    if (['ArrowDown', 's'].includes(evento.key)) { evento.preventDefault(); agachadoPorTecla = true; }
    if ((evento.key === 'v' || evento.key === 'V' || evento.key === 'x') && !evento.repeat) voltear(partida);
    if (evento.key === 'n' || evento.key === 'N') { inclinacion.calibrar(); if (partida.fase === 'jugando') partida.rotulo('Nivelada', 'así, como lo tienes, es plano', 1100); }
  });
  addEventListener('keyup', (evento) => {
    if ([' ', 'ArrowUp', 'w'].includes(evento.key)) soltarSalto();
    if (['ArrowDown', 's'].includes(evento.key)) agachadoPorTecla = false;
  });
  lienzo.addEventListener('pointerdown', () => { if (partida.fase === 'jugando') pedirSalto(); });
  MovilRavero.alVoltear(() => voltear(partida));
  for (const suelta of ['pointerup', 'pointercancel']) addEventListener(suelta, soltarSalto);

  window.RaveroCorredor = Object.freeze({
    darModo: (tipo) => empezarModo(tipo, partida),
    voltear: () => voltear(partida),
    empezarPrueba: (tipo) => empezarPrueba(partida, tipo),
    ponerAltura(altura) { jugador.altura = altura; jugador.vy = 0; jugador.enElSuelo = false; },
    mundo: () => ({ velocidad: Math.round(pixelesPorSegundo), aros: aros.map((aro) => `${aro.grupo}:${Math.round(aro.tiempo * 100) / 100}`), tubos: tubos.map((tubo) => `${tubo.compas}:${Math.round(tubo.desde * 10) / 10}-${Math.round(tubo.hasta * 10) / 10}`), portales: portales.map((portal) => `${portal.compas}:${Math.round(portal.desde * 10) / 10}-${Math.round(portal.hasta * 10) / 10}`), huecos: obstaculos.filter((obstaculo) => obstaculo.tipo === 'hueco').map((obstaculo) => Math.round(obstaculo.tiempo * 100) / 100), trampolines: trampolines.map((trampolin) => trampolin.compas), capsulas: capsulas.map((capsula) => `${capsula.tipo}@${Math.round(capsula.tiempo * 10) / 10}`), estrellas: notas.filter((nota) => nota.estrella).length, techos: techos.map((techo) => `${techo.compas}:${Math.round(techo.desde * 10) / 10}-${Math.round(techo.hasta * 10) / 10} estalactitas ${techo.estalactitas.length} notas ${notas.filter((nota) => nota.enTecho && nota.tiempo > techo.desde && nota.tiempo < techo.hasta).length}`), energia: energiaDeCompas.map((energia) => Math.round(energia * 100) / 100) }),
    darLlave: () => darLaLlaveDelSurf(partida),
    estado: () => ({ mundo: partida.mundo, llaveDelSurf, fase: partida.fase, enTecho: Boolean(jugador.enTecho), enTubo: jugador.enTubo || null, enPortal, modo: modo && modo.tipo, prueba: prueba && `${prueba.tipo} ${prueba.hecho}/${prueba.objetivo}`, sensorVivo: inclinacion.viva, altura: Math.round(jugador.altura), agachado: jugador.agachado, puntos, golpes: golpesEnLaFrase, ultimoGolpe, frases: frases.map((resultado) => (resultado === null ? '·' : resultado ? '✓' : '✗')).join(''), racha, nivel: partida.niveles && partida.niveles.indice + 1, vuelta: partida.vuelta, cambiando: partida.cambiando, segundos: partida.musica ? Math.round(partida.musica.tiempoEnBucle().segundos * 10) / 10 : 0, obstaculos: obstaculos.length, arcos: obstaculos.filter((obstaculo) => obstaculo.tipo === 'arco').length, notas: notas.length }),
    // Para las pruebas.
    avanzar: () => partida.avanzar('combate'),
    darRacha(cantidad) { racha = Number(cantidad) || 0; },
    // Para las pruebas: salta o deslízate solo delante de cada obstáculo (torpe = se los come todos).
    piloto(activo, torpe) {
      clearInterval(window.__pilotoCorredor);
      if (!activo) return;
      window.__pilotoCorredor = setInterval(() => {
        const musica = partida.musica;
        if (!musica || partida.fase !== 'jugando' || torpe) return;
        const { segundos } = musica.tiempoEnBucle();
        // El arco hay que pasarlo ENTERO agachado: se mira también el que acaba de quedar encima.
        const proximo = obstaculos.find((obstaculo) => obstaculo.tiempo > segundos - 0.12 && obstaculo.tiempo - segundos < 0.5);
        agachadoPorTecla = Boolean(proximo && proximo.tipo === 'arco' && proximo.tiempo - segundos < 0.25);
        // El techo: voltear antes del abismo y, colgado, saltar las estalactitas.
        const techo = techoEn(segundos, 0.25);
        if (techo && !jugador.enTecho && segundos < techo.hasta - 0.2) voltear(partida);
        const estalactita = techo && techo.estalactitas.find((instante) => instante > segundos && instante - segundos < 0.2);
        if (jugador.enTecho && estalactita) { pedirSalto(); setTimeout(soltarSalto, 120); }
        if (proximo && proximo.tipo !== 'arco' && proximo.tiempo > segundos && proximo.tiempo - segundos < 0.2) { pedirSalto(); setTimeout(soltarSalto, 120); }
      }, 20);
    },
  });
})();
