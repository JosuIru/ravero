/**
 * EL GANCHO DE LA CANCIÓN (club). Una célula por canción, y la canción entera alrededor: el solista la insinúa, la
 * presenta y la devuelve; el arpegio la anuncia y el bajo le contesta. Nació en trance (12-15) y cada género entra con
 * su CARTA (ritmos de célula, registro, qué hace en cada fase). Lo llama topline-de-trance.js (último paso de la cadena).
 * Cuelga de ElectronicaQuePulsa.ganchoDeClub (sin global nuevo).
 */
(function () {
  'use strict';


  // EL GANCHO DE LA CANCIÓN (2026-12-15, el usuario: «¿cómo le damos voz propia y melodías que se queden? ¡OBSESIÓN!»).
  // Desde el 11-03 el tema eran «los 8 primeros compases que el lead cantara en el break», devueltos en el pico. Medido
  // el 12-15 en dos canciones de 200 compases: (1) esos 8 compases salían de una frase del banco pasada por «una nota por
  // negra»: casi todo negras en 0-4-8-12 y notas repetidas (G G E G | G B B B), sin un ritmo que se reconozca; (2) el pico
  // solo devolvía los compases 1-4 del tema, doblados: la respuesta no volvía nunca; (3) el groove cantaba otra cosa (0 %
  // del tema) y, si la forma traía el pico antes del break, no había tema que devolver.
  // Lo que se queda en la cabeza no es una melodía larga: es una CÉLULA corta con un ritmo propio, dicha, repetida y
  // variada. Así que cada canción escribe la suya ANTES de sonar —un ritmo de dos compases, un contorno, un grado de
  // arranque y una secuencia, sorteados con la semilla de la canción: ninguna canción repite la de otra— y con ella un
  // período de ocho: célula · célula con el final abierto (pregunta) · célula un escalón arriba (cumbre) · cadencia a la
  // tónica. Y toda la canción gira alrededor:
  //   · groove: la INSINÚA —la cabeza de la célula sola, dos veces, y la célula entera una vez cada ocho compases—;
  //   · break:  la PRESENTA entera;
  //   · pico:   la DEVUELVE entera, y la última vuelta una octava arriba (11-12, «dale a lo de la octava en trance»).
  // Sigue mandando lo pedido el 11-02 («muy de tirapichón de fiestas»): como mucho cuatro notas por compás, por grados
  // salvo un salto, dentro del registro de la topline. Donde el lead calla (intro, subida) sigue callando: esto decide
  // QUÉ canta, no cuándo. La melodía se queda quieta y la armonía cambia debajo; solo una nota larga que roza el acorde
  // (segunda menor, tritono o cuarta sobre mayor) baja un grado.
  const COMPASES_DEL_TEMA = 8;
  // El gancho se escribe en SU notación: compases de dieciséis semicorcheas (los ritmos de abajo). Se pasa al compás del
  // clip al escribirlo, con pasosDelClip().
  const PASOS_DE_LA_CELULA = 16;
  const pasosDelClip = () => (Number(window.STEPS) > 0 ? Number(window.STEPS) : PASOS_DE_LA_CELULA);
  const RITMOS_DE_TRANCE = [   // dos compases: [paso, duración]
    [[0, 6], [6, 6], [12, 4], [16, 6], [22, 10]],
    [[0, 8], [8, 4], [12, 4], [16, 6], [22, 2], [24, 8]],
    [[0, 4], [4, 6], [10, 6], [16, 4], [20, 12]],
    [[0, 6], [6, 2], [8, 4], [12, 4], [16, 12], [28, 4]],
    [[0, 12], [12, 4], [16, 6], [22, 6], [28, 4]],
    [[0, 6], [6, 6], [12, 4], [16, 4], [20, 4], [24, 8]],
    // (2026-12-27) Con seis, el 95 % de los compases del solista llevaba un ritmo que ya sonaba en otra canción de trance.
    [[0, 4], [4, 4], [8, 8], [16, 6], [22, 4], [26, 6]],
    [[0, 10], [10, 6], [16, 4], [20, 6], [26, 6]],
    [[0, 3], [3, 3], [6, 10], [16, 8], [24, 8]],
    [[0, 8], [8, 8], [16, 4], [20, 4], [24, 4], [28, 4]],
    [[0, 6], [6, 4], [10, 6], [16, 12], [28, 4]],
    [[4, 4], [8, 8], [16, 4], [20, 4], [24, 8]],
    [[0, 14], [14, 2], [16, 6], [22, 4], [26, 6]],
    [[0, 3], [3, 5], [8, 4], [12, 4], [16, 10], [26, 6]],
    [[0, 4], [4, 12], [16, 4], [20, 12]],
    [[0, 6], [6, 10], [16, 3], [19, 5], [24, 8]],
    [[2, 6], [8, 4], [12, 4], [16, 8], [24, 4], [28, 4]],
    [[0, 8], [8, 2], [10, 6], [16, 6], [22, 6], [28, 4]],
  ];
  const CONTORNOS_DE_LA_CELULA = [   // grados de la escala desde el de arranque
    [0, 1, 2, 1, 0, -1, 0, 1], [0, 3, 2, 1, 0, 1, -1, 0], [0, 1, 2, 4, 3, 2, 1, 0],
    [0, -1, 0, 2, 1, 0, -1, -2], [0, 2, 1, 0, -2, -1, 0, 1], [0, -1, -2, 0, 2, 1, 0, -1], [0, 2, 0, 3, 2, 1, 0, 2],
  ];
  // LAS CARTAS POR GÉNERO (2026-12-15, «dales»: house y psytrance tras medir 22 géneros: en casi todos el solista citaba
  // el tema escrito lo mismo que el azar). Cada género dice el gancho a su manera:
  //   · house: célula corta y sincopada, con aire; el solista solo canta en el pico (medido), así que el primer pico la
  //     presenta y el segundo la devuelve; el bajo contesta. El arpegio y el stab no se tocan: son el motor del género.
  //   · psytrance: SOLO las caras de solista melódico (la 303 de las demás es una secuencia y se queda: 10-22, «el lead
  //     de goa es un riff, no una canción»). Y aun ahí es un RIFF, no un período que cadencia: célula y pregunta en bucle
  //     en el groove, la cabeza sola en la subida, y en el pico célula · pregunta · un escalón arriba · célula. Ni bajo
  //     (su rodillo es el género) ni arpegio.
  // UN RITMO POR CANCIÓN DE VERDAD (2026-12-16). Con cinco ritmos de célula por género, tres de cuatro canciones de
  // house salieron con el mismo (medido: 75 % de ritmos comunes entre canciones; antes del gancho, 13 %): un gesto que
  // sale en todas es justo lo que deja las canciones iguales (11-17). Ahora el primer compás y el segundo se sortean por
  // separado: 100 ritmos en house (360 desde el 12-27) y 36 en psytrance.
  const ritmosDeDosCompases = (primeros, segundos) => primeros.flatMap((primero) => segundos.map((segundo) => [...primero, ...segundo.map(([paso, dura]) => [paso + PASOS_DE_LA_CELULA, dura])]));
  const RITMOS_DE_HOUSE = ritmosDeDosCompases(
    [[[0, 3], [3, 3], [6, 6], [14, 2]], [[2, 2], [6, 2], [8, 6]], [[0, 6], [6, 4], [10, 6]], [[0, 2], [3, 3], [6, 8]], [[4, 4], [8, 4], [14, 2]], [[0, 4], [6, 2], [8, 4], [12, 4]],
      [[0, 8], [10, 2], [12, 4]], [[3, 3], [6, 4], [10, 6]], [[0, 2], [2, 4], [8, 2], [11, 5]], [[6, 2], [8, 2], [10, 6]],
      // (2026-12-27, seis canciones seguidas: tres abrían con el mismo compás) otros diez arranques, igual de sincopados
      [[0, 3], [3, 5], [10, 6]], [[2, 4], [6, 4], [11, 5]], [[0, 5], [5, 3], [8, 6]], [[3, 3], [8, 3], [11, 5]], [[0, 2], [6, 4], [12, 4]], [[2, 2], [4, 4], [10, 6]],
      [[0, 6], [8, 3], [11, 5]], [[4, 2], [6, 5], [11, 5]], [[0, 3], [6, 3], [9, 3], [12, 4]], [[2, 5], [7, 3], [10, 6]]],
    [[[0, 6], [6, 10]], [[2, 2], [6, 2], [8, 8]], [[0, 6], [6, 4], [10, 6]], [[0, 2], [3, 3], [6, 8]], [[4, 4], [8, 8]], [[0, 3], [3, 3], [6, 10]],
      [[0, 4], [4, 12]], [[2, 4], [6, 2], [8, 8]], [[0, 2], [2, 4], [8, 8]], [[0, 10], [10, 6]],
      [[0, 3], [3, 13]], [[2, 6], [8, 8]], [[0, 5], [5, 3], [8, 8]], [[3, 3], [6, 10]], [[0, 6], [8, 8]], [[0, 2], [4, 4], [8, 8]], [[2, 2], [4, 12]], [[0, 7], [7, 9]]]);
  const RITMOS_DE_PSYTRANCE = ritmosDeDosCompases(
    [[[0, 12], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 8]], [[0, 2], [2, 2], [4, 4], [8, 8]], [[0, 6], [6, 2], [8, 2], [10, 6]], [[2, 2], [4, 2], [6, 6], [12, 4]], [[0, 4], [4, 4], [8, 2], [10, 6]]],
    [[[0, 12], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 10]], [[0, 2], [2, 2], [4, 4], [8, 8]], [[0, 6], [6, 2], [8, 8]], [[0, 8], [10, 2], [12, 4]], [[0, 4], [4, 4], [8, 8]]]);
  const RITMOS_DE_EDM = ritmosDeDosCompases(
    [[[0, 3], [3, 3], [6, 6], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 8]], [[0, 4], [4, 2], [6, 2], [8, 8]], [[0, 6], [6, 2], [8, 4], [12, 4]], [[2, 2], [4, 4], [8, 4], [12, 4]], [[0, 3], [3, 3], [6, 4], [10, 6]]],
    [[[0, 6], [6, 10]], [[0, 3], [3, 3], [6, 10]], [[0, 4], [4, 4], [8, 8]], [[0, 2], [2, 2], [4, 12]], [[0, 8], [8, 4], [12, 4]], [[0, 6], [6, 2], [8, 8]]]);
  function elSolistaDeLaCaraEsMelodico() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const solistaDeLaCara = String((receta && receta.lead) || '').toLowerCase();
    // darkpsy se queda como está: medido el 12-15, era la única cara donde el tema YA volvía (58 % en el pico, control 15 %).
    if (String((receta && receta.name) || '').toLowerCase() === 'darkpsy') return false;
    return Boolean(solistaDeLaCara) && solistaDeLaCara !== 'acid';   // la misma verja que opcionesDeLaSecuenciaDelLead
  }
  const CARTAS_DEL_GANCHO = {
    // trance: registro del 11-02 («muy de tirapichón de fiestas»: por encima del techo suena a feria).
    trance: { ritmos: RITMOS_DE_TRANCE, apoyaLaCelula: true, suelo: 60, techo: 76, groove: 'insinua', cierre: 'cadencia', octavaFinal: true, arpegio: true, bajo: true, recuerdoLento: true },
    house: { ritmos: RITMOS_DE_HOUSE, suelo: 64, techo: 81, largaDesde: 6, acordesEnSuRegistro: true, groove: 'insinua', cierre: 'cadencia', octavaFinal: false, arpegio: false, bajo: true, recuerdoLento: true, porGrados: true },
    // 12-16, medidos diez géneros de club (5 canciones): cada canción ya tenía SU material (1-3 % de figuras comunes
    // entre canciones) pero en edm y deep house no volvía: 20-55 figuras distintas del solista por canción, y de las del
    // pico, entre el 0 y el 20 % se había oído antes. Dubstep, drum and bass, hardcore y goa ya repiten su riff: no entran.
    //   · edm: el estribillo de festival —la subida lo anuncia en el arpegio, el pico lo canta y la última vuelta sube.
    //   · deep house: como house, con su registro.
    //     Big-room, future y bounce NO entran (12-16, juez): su carta pide un lead de drop de pluck o stab, de una a tres
    //     notas cortas (≤ 2 pasos), y el gancho les metía una frase de notas largas: big-room bajó de carta 100 a 50 %.
    edm: { ritmos: RITMOS_DE_EDM, suelo: 64, techo: 84, groove: 'insinua', cierre: 'cadencia', octavaFinal: true, arpegio: true, bajo: false, recuerdoLento: true, porGrados: true,
      soloSi: () => !/^(big-room|future|bounce)$/.test(String((((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).name) || '').toLowerCase()) },
    deephouse: { ritmos: RITMOS_DE_HOUSE, suelo: 62, techo: 81, largaDesde: 6, acordesEnSuRegistro: true, groove: 'insinua', cierre: 'cadencia', octavaFinal: false, arpegio: false, bajo: true, recuerdoLento: true, porGrados: true },
    //   · tech house: en el groove cantaba una cosa y en el pico otra. Solo el solista: su bajo es el protagonista y no
    //     se toca; la cara cuya voz es la 303 (`linea303`) sigue con su línea. Synthwave NO entra: mirado nota a nota,
    //     su pico y su final ya comparten estribillo y el groove es la estrofa (es una canción, no un tema de club).
    //     12-22, juez: SALTARINA en rodante (39 % de paso). Era el único gancho de la familia de house sin `porGrados`.
    techhouse: { ritmos: RITMOS_DE_HOUSE, suelo: 65, techo: 84, largaDesde: 6, acordesEnSuRegistro: true, groove: 'insinua', cierre: 'cadencia', octavaFinal: false, arpegio: false, bajo: false, recuerdoLento: true, porGrados: true,
      soloSi: () => ((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).linea303 !== true },
    psytrance: { ritmos: RITMOS_DE_PSYTRANCE, suelo: 62, techo: 81, groove: 'riff', subida: 'cabeza', cierre: 'riff', octavaFinal: false, arpegio: false, bajo: false, recuerdoLento: false, soloSi: elSolistaDeLaCaraEsMelodico },
  };
  function generoQueSuena() { return String((window.state || {}).autoComposerGenre || '').toLowerCase(); }
  function cartaVigente() {
    const carta = Object.prototype.hasOwnProperty.call(CARTAS_DEL_GANCHO, generoQueSuena()) ? CARTAS_DEL_GANCHO[generoQueSuena()] : null;
    return carta && (!carta.soloSi || carta.soloSi()) ? carta : null;
  }
    // Solo desde una blanca se corrige un roce con el acorde. Por debajo la nota no se toca: probado el 12-15 a bajar
  // también el semitono sobre la raíz desde la negra, y la célula dejaba de ser la misma de una vuelta a otra (2 de 4
  // canciones); además ese semitono es el color de las escalas frigias del género.
  const LARGA_QUE_SE_OYE = 8;
  const ganchoDeLaCancion = { cancion: null, genero: '', notasDeLaEscala: 0, compases: null, cumbre: 0, valle: 0, rareza: 'ninguna' };
  function faseDelCompas(compas) {
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compas) : null;
    return fase && fase.key ? String(fase.key) : '';
  }
  // EL COMPÁS DE LA CANCIÓN, NO EL DEL ARREGLO (2026-12-17). En una canción larga el transporte rebobina el arreglo para no
  // crecer sin fin y el `startBar` de los clips cambia de número. Aquí se buscaba dónde empieza la sección contando hacia
  // atrás desde ese número, y al cruzar el salto la cuenta se iba: en house 1, desde el compás 112 el segundo pico cantaba
  // el período corrido un compás, sin su cadencia. El plan guarda las secciones en el reloj de la canción: se pregunta a él,
  // y solo lo que el plan no alcanza (la canción siguiente, escrita por adelantado) sigue leyéndose del reloj de fases.
  const compasDeLaCancion = (compasDelArreglo) => (typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(compasDelArreglo) : compasDelArreglo);
  function seccionesDelPlan() {
    const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    return plan && Array.isArray(plan.segmentos) ? plan.segmentos : [];
  }
  function faseEnLaCancion(compas) {
    const seccion = seccionesDelPlan().find((candidata) => compas >= candidata.desde && compas <= candidata.hasta);
    return seccion ? String(seccion.key || '') : faseDelCompas(compas);
  }
  // DE CUATRO CÉLULAS, LA QUE TIENE CON QUÉ QUEDARSE (2026-12-16, el usuario: «dale con la calidad de la célula en
  // club»). La célula salía de un solo sorteo —ritmo × contorno × retoque × arranque— y lo que saliera, eso cantaba la
  // canción entera. Para el club no hay un corpus real contra el que medir (el de pop no vale: en trance las notas
  // largas y el riff son idioma), así que el listón es de oficio y se dice aquí entero, para poder discutirlo:
  //   · ÁMBITO de una cuarta a una octava (5-12 semitonos): por debajo es un murmullo, por encima no se canta;
  //   · al menos TRES ALTURAS distintas: con dos es una alarma, no una melodía;
  //   · como mucho UN SALTO mayor que una tercera (lo pedido el 11-02: «por grados salvo un salto»), y ninguno mayor
  //     que una quinta;
  //   · no más de la mitad de sus pasos sobre la MISMA NOTA repetida.
  // Se sortean hasta cuatro y gana la que menos falta tiene; si la de siempre no tiene ninguna, es ella (las canciones
  // que ya salían bien no cambian). La rareza, la secuencia y lo demás vienen con la célula elegida.
  // POR GRADOS DE VERDAD (2026-12-16, juez de la noche): el listón de arriba contaba como «salto» lo que pasa de una
  // tercera, y una tercera también es un salto. Mismas caras que el 12-12, antes y después del gancho: los defectos del
  // solista en house, deep house y edm pasaron de 1 a 12 (SALTARINA: 29-40 % de pasos por grado donde lo cantado ronda
  // el 70-80 %). En edm:big-room el período iba −4 +4 +4 −3: terceras encadenadas, un arpegio y no una melodía. Con
  // `porGrados` en la carta cuenta como salto todo lo que no es un grado (más de 2 semitonos), y el PERÍODO entero
  // —célula, pregunta, cumbre y cierre, con sus costuras— tiene que ir por grados en al menos el 70 % de lo que se mueve.
  // Trance y psytrance no lo llevan: allí el arpegio y el riff que salta son idioma y el juez no los marca.
  const CANDIDATAS_DE_LA_CELULA = 4;
  const CANDIDATAS_POR_GRADOS = 12;
  const GRADOS_DEL_PERIODO = 0.7;
  const alturasDeLosGrados = (notas, intervalos) => notas.map((nota) => 12 * Math.floor(nota.grado / intervalos.length) + intervalos[((nota.grado % intervalos.length) + intervalos.length) % intervalos.length]);
  function loQueLeFaltaALaCelula(celula, intervalos, porGrados = false, ambitoMinimo = 5) {
    const alturas = alturasDeLosGrados(celula, intervalos);
    const ambito = Math.max(...alturas) - Math.min(...alturas);
    const saltos = alturas.slice(1).map((altura, indice) => Math.abs(altura - alturas[indice]));
    const grandes = saltos.filter((salto) => salto > (porGrados ? 2 : 4)).length;
    const repetidas = saltos.filter((salto) => salto === 0).length;
    return (ambito < ambitoMinimo ? ambitoMinimo - ambito : Math.max(0, ambito - 12))
      + 2 * Math.max(0, 3 - new Set(alturas).size)
      + Math.max(0, grandes - 1) + saltos.filter((salto) => salto > 7).length
      + (repetidas * 2 > saltos.length ? 1 : 0);
  }
  // «Completa» también: canta casi toda la canción sin su última nota, y lo que queda no puede ser un murmullo.
  const pideMasRecorrido = (caracter) => /^(hemiolia|completa)$/.test(caracter);
  // LO QUE LA CARTA DE LA CARA LE PIDE AL CANTO (2026-12-25, juez de caras: edm festival; 12-26, las demás). El listón de la
  // célula se conforma con una cuarta y los contornos de arriba no pasan de cuatro grados, así que TODOS los ganchos salían
  // estrechos, también donde el idioma pide lo contrario (anthem 7 semitonos por frase, melódico 8, hands-up un 4 % de saltos).
  //   · ambito/compases  semitonos que el período recorre en cada tramo de esos compases;
  //   · contornos        otros dibujos de célula: el himno de trance salta a la octava y la baja por grados; el hands-up salta más veces;
  //   · saltos/grados    parte de los movimientos que son de quinta o más, y parte que son de un grado;
  //   · arco             octava y media no la canta una célula por grados: la célula se dice abajo, la pregunta y la cumbre una
  //                      octava arriba, y la bajada vuelve a casa. Cada frase sigue yendo por grados; el recorrido es del período.
  // Esas caras no sacan «pedal» (una nota) ni «salto» de la baraja de caracteres: su propia apuesta ya es el recorrido. Las que
  // no traen contornos propios tampoco «completa»: lo que calla hasta el final es justo la vuelta a casa que les da el recorrido.
  // Un salto grande y lo demás por grados: el himno que solo arpegia la octava (primera versión) salía SALTARINA, 8 % de paso.
  const CONTORNOS_DE_HIMNO = [[0, 7, 6, 5, 4, 5, 4, 3], [0, 4, 5, 7, 6, 5, 4, 3], [7, 6, 5, 0, 1, 2, 1, 0], [4, 5, 7, 6, 0, 1, 2, 1], [0, 1, 2, 7, 6, 5, 4, 5], [0, -1, 0, 6, 5, 4, 3, 4]];
  const CONTORNOS_SALTARINES = [[0, 4, 3, -1, 0, 1, 2, 1], [4, 0, 1, 5, 4, 3, 2, 1], [0, 5, 4, 0, 1, 2, 1, 0], [0, -4, -3, 1, 0, -1, 0, 1], [0, 1, 5, 4, 0, 1, 2, 1], [0, 5, 4, 3, -1, 0, 1, 0]];
  const LO_QUE_PIDE_LA_CARA = {
    'edm:festival': { ambito: 12, compases: 8 },
    'edm:melodico': { ambito: 18, compases: 4, arco: true, suelo: 60 },
    'trance:anthem': { ambito: 12, compases: 4, grados: 0.55, contornos: CONTORNOS_DE_HIMNO },
    'trance:hands-up': { saltos: 0.25, grados: 0.55, contornos: CONTORNOS_SALTARINES },
  };
  const CUARTA = 5;
  const QUINTA = 7;
  const NOTA_QUE_POSA = 6;   // negra con puntillo
  const claveDeLaCara = () => `${generoQueSuena()}:${String(((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).name || '').toLowerCase()}`;
  const loQuePideLaCara = () => LO_QUE_PIDE_LA_CARA[claveDeLaCara()] || null;
  // EL PROGRESSIVE NO CANTA DESDE EL PRINCIPIO (2026-12-26, juez de caras: solista en el 56 % de los compases y su carta pide
  // «pluck y arpegio, sin gancho de lead», la mitad como mucho). El gancho entra como una capa más: solo en la segunda mitad
  // del groove, y cada ocho compases dice la célula una vez, sin la llamada repetida. Antes de eso llevan la pista el
  // arpegio y el bajo, que ya estaban ahí.
  const CARAS_DE_GANCHO_PACIENTE = new Set(['trance:progressive']);
  const elGanchoEspera = (sitio, enLaFase, largoDeLaFase) => CARAS_DE_GANCHO_PACIENTE.has(claveDeLaCara())
    && (sitio === 2 || enLaFase < COMPASES_DEL_TEMA * Math.ceil(largoDeLaFase / COMPASES_DEL_TEMA / 2));
  function parteQueVaPorGrados(compases, intervalos) {
    const alturas = alturasDeLosGrados(compases.flat(), intervalos);
    const queSeMueven = alturas.slice(1).map((altura, indice) => Math.abs(altura - alturas[indice])).filter((salto) => salto > 0);
    return queSeMueven.length ? queSeMueven.filter((salto) => salto <= 2).length / queSeMueven.length : 1;
  }
  function loQueFaltaParaLaCara({ compases: escritos, caracter }, intervalos) {
    const pide = loQuePideLaCara();
    if (!pide) return 0;
    // «Completa» calla su última nota hasta el último pico: el recorrido se cuenta con lo que se oye casi toda la canción.
    const compases = caracter === 'completa' ? escritos.map((notas) => notas.filter((nota) => (nota.falta || 0) < 2)) : escritos;
    const recorrido = (trozo) => { const alturas = alturasDeLosGrados(trozo.flat(), intervalos); return Math.max(...alturas) - Math.min(...alturas); };
    // Y se posa: la cabeza suena suelta en el groove y la célula cierra frase, así que mejor si las dos acaban en nota larga.
    const seCorta = (notas) => !notas.length || notas[notas.length - 1].dura < NOTA_QUE_POSA;
    let falta = (seCorta(compases[0]) ? 1 : 0) + (seCorta(compases[1]) ? 2 : 0);
    if (pide.arco) falta += 2 * Math.max(0, pide.ambito - recorrido([compases[0], compases[2]]));   // la llamada del groove y su octava
    for (let desde = 0; pide.ambito && desde < COMPASES_DEL_TEMA; desde += pide.compases) {
      falta += 2 * Math.max(0, pide.ambito - recorrido(compases.slice(desde, desde + pide.compases)));
    }
    if (pide.saltos) {
      const parteQueSalta = (trozo) => { const alturas = alturasDeLosGrados(trozo.flat(), intervalos); return alturas.slice(1).filter((altura, indice) => Math.abs(altura - alturas[indice]) >= QUINTA).length / Math.max(1, alturas.length - 1); };
      falta += Math.max(0, Math.ceil((pide.saltos - parteQueSalta(compases)) * 20)) + (parteQueSalta([compases[0]]) ? 0 : 3);   // el groove solo dice la cabeza: el salto va en ella
    }
    // Con contornos de salto, el salto se compensa: la nota siguiente vuelve hacia atrás (si no, la frase se queda colgada arriba).
    if (pide.contornos) {
      const pasosDeLaMelodia = alturasDeLosGrados(compases.flat(), intervalos).map((altura, indice, todas) => (indice ? altura - todas[indice - 1] : 0));
      falta += pasosDeLaMelodia.filter((paso, indice) => Math.abs(paso) >= CUARTA && indice + 1 < pasosDeLaMelodia.length && paso * pasosDeLaMelodia[indice + 1] >= 0).length;
    }
    if (pide.grados) falta += Math.max(0, Math.ceil((pide.grados - parteQueVaPorGrados(compases, intervalos)) * 20));
    return falta;
  }
  function loQueLeFaltaAlPeriodo(sorteo, intervalos, carta) {
    const porGrados = Boolean(carta.porGrados);
    // La hemiolia dice cinco notas iguales de largas: si además se mueve poco, es un murmullo (deep house, 12-16:
    // frases de 4,5 semitonos). Se le pide una quinta.
    // La que se completa al final se queda colgada de la penúltima nota: si la última la repite, al llegar no llega nada.
    const colgada = sorteo.celula.slice(-2);
    const falta = loQueLeFaltaALaCelula(sorteo.celula, intervalos, porGrados, pideMasRecorrido(sorteo.caracter) ? 7 : 5)
      + (sorteo.caracter === 'completa' && colgada[0].grado === colgada[1].grado ? 3 : 0)
      + loQueFaltaParaLaCara(sorteo, intervalos);
    if (!porGrados) return falta;
    const deGrado = parteQueVaPorGrados(sorteo.compases, intervalos);
    return falta + Math.max(0, Math.ceil((GRADOS_DEL_PERIODO - deGrado) * 10));
  }
  // LA CÉLULA SE APOYA EN SUS ACORDES (2026-12-22, «dale con el gancho de anthem y progressive»). La rueda ya se elige
  // mirando el gancho (gramatica-por-idioma.js), pero hay células que no sostiene ninguna: en progressive el segundo compás
  // era fa-si-lab, un acorde disminuido con su tritono encima de la tónica. Corregir la nota al cantarla ya se probó el
  // 12-15 y el gancho dejaba de ser el mismo de una vuelta a otra; aquí se retoca la CÉLULA, una o dos notas y uno o dos
  // grados, y como el período entero sale de ella todas las vueltas cambian igual. El ritmo y el contorno se quedan. Un
  // retoque nunca empeora lo que ya se le pedía a la célula y solo vale si lo que cuelga baja un cuarto. El pedal y el salto
  // de quinta son apuestas de la canción: el pedal no se toca y el salto conserva sus dos primeras notas.
  const MEJORA_MINIMA_DEL_RETOQUE = 0.75;
  const PESO_DEL_TRITONO = 6;
  const ALTURAS_MINIMAS = 3;   // las del listón de la célula: con dos es una alarma
  function loQueCuelgaElPeriodo(sorteo, intervalos) {
    const cuelga = window.GramaticaPorIdioma.cuantoCuelgaElGancho(sorteo.compases, intervalos);
    const alturas = alturasDeLosGrados(sorteo.celula, intervalos);
    return cuelga + PESO_DEL_TRITONO * alturas.slice(1).filter((altura, indice) => Math.abs(altura - alturas[indice]) === 6).length;
  }
  function apoyarLaCelula(elegido, falta, sortearCon, intervalos, carta) {
    if (intervalos.length !== 7 || elegido.caracter === 'pedal' || !window.GramaticaPorIdioma || typeof window.GramaticaPorIdioma.cuantoCuelgaElGancho !== 'function') return elegido;
    const primera = elegido.caracter === 'salto' ? 2 : 0;
    const sueltos = elegido.celula.flatMap((_nota, indice) => (indice < primera ? [] : [-1, 1, -2, 2].map((grados) => ({ indice, grados }))));
    sueltos.push({ indice: elegido.celula.length, grados: 0, cumbre: true });   // la cumbre es la célula subida: a veces lo que cuelga es ella
    const parejas = sueltos.flatMap((uno) => sueltos.filter((otro) => otro.indice > uno.indice).map((otro) => [uno, otro]));
    const distintas = (sorteo) => new Set(sorteo.celula.map((nota) => nota.grado)).size;
    const deSiempre = loQueCuelgaElPeriodo(elegido, intervalos);
    // Una nota si basta; dos solo si con una no llega. Buscar siempre lo que menos cuelga llevaba todos los ganchos a las
    // notas de la tónica (simulado en ocho canciones): apoyados, sosos y parecidos.
    for (const pruebas of [sueltos.map((suelto) => [suelto]), parejas]) {
      let mejor = null;
      let menosCuelga = deSiempre * MEJORA_MINIMA_DEL_RETOQUE;
      for (const retoques of pruebas) {
        const retocado = sortearCon(retoques);
        if (distintas(retocado) < Math.min(ALTURAS_MINIMAS, distintas(elegido)) || loQueLeFaltaAlPeriodo(retocado, intervalos, carta) > falta) continue;
        const cuelga = loQueCuelgaElPeriodo(retocado, intervalos);
        if (cuelga < menosCuelga) { mejor = retocado; menosCuelga = cuelga; }
      }
      if (mejor) return mejor;
    }
    return elegido;
  }
  // ¿Hay que escribirlo? Canción, género o número de notas de la escala distintos; y donde la célula se apoya en los
  // acordes, también si la canción fija su escala después de la primera pregunta (misma cuenta, otras notas).
  const faltaEscribirElGancho = (cancion, intervalos, carta) => ganchoDeLaCancion.cancion !== cancion || ganchoDeLaCancion.genero !== generoQueSuena()
    || ganchoDeLaCancion.notasDeLaEscala !== intervalos.length || Boolean(carta.apoyaLaCelula && ganchoDeLaCancion.escala !== intervalos.join('.'));
  function escribirElGancho(cancion, intervalos, carta) {
    let elegido = sortearElGancho(cancion, intervalos, carta, 0);
    let menorFalta = loQueLeFaltaAlPeriodo(elegido, intervalos, carta);
    let candidataElegida = 0;
    // El pedal y el salto son la apuesta de la canción: no compiten con candidatas «mejores» que los quitarían.
    const candidatas = /^(pedal|salto)$/.test(elegido.caracter) ? 1 : (loQuePideLaCara() ? 3 * CANDIDATAS_POR_GRADOS : (carta.porGrados ? CANDIDATAS_POR_GRADOS : CANDIDATAS_DE_LA_CELULA)) * (pideMasRecorrido(elegido.caracter) ? 2 : 1);   // la hemiolia pide más recorrido Y por grados: hay que buscar más
    for (let candidata = 1; candidata < candidatas && menorFalta > 0; candidata += 1) {
      const otro = sortearElGancho(cancion, intervalos, carta, candidata);
      const falta = loQueLeFaltaAlPeriodo(otro, intervalos, carta);
      if (falta < menorFalta) { elegido = otro; menorFalta = falta; candidataElegida = candidata; }
    }
    if (carta.apoyaLaCelula) elegido = apoyarLaCelula(elegido, menorFalta, (retoques) => sortearElGancho(cancion, intervalos, carta, candidataElegida, retoques), intervalos, carta);
    Object.assign(ganchoDeLaCancion, { cancion, genero: generoQueSuena(), notasDeLaEscala: intervalos.length, escala: intervalos.join('.'), compases: elegido.compases, rareza: elegido.rareza, caracter: elegido.caracter, cumbre: elegido.cumbre, valle: elegido.valle, temaEscrito: null });
  }
  // EL CARÁCTER DEL GANCHO: UNA APUESTA POR CANCIÓN, Y DE LA CANCIÓN ENTERA (2026-12-16, el usuario: «la música es
  // correcta, pero no disruptiva… dale caña»). El motor ya reparte una idea por canción (baraja-de-sorpresas.js: falso
  // drop, voz invitada, cruce, viaje…), pero cada una dura de uno a ocho compases sobre una canción de cien: un detalle
  // encima de un tema hecho con el molde de siempre. Y el molde del gancho era UNO —célula por grados, pregunta, cumbre,
  // bajada— y todo lo de hoy lo empujaba al centro: de varias candidatas, la más normal. Lo que distingue una canción no
  // es un adorno sino de qué está hecha, así que aquí la apuesta es el MATERIAL, y dura lo que dura el gancho:
  //   · hemiolia  el gancho canta en negras con puntillo, de tres en tres contra el cuatro del bombo, y cruza la barra;
  //   · pedal     una sola nota, dicha con el ritmo de la canción; solo se mueve la última, y el período la sube;
  //   · salto     un salto de quinta o de sexta nada más empezar, y la bajada por grados: lo contrario de «por grados».
  // Una de cada tres canciones va con el molde de siempre: si todas apuestan, apostar es la fórmula (11-17). El orden
  // se baraja por tandas (un mazo entero) con la sal de la sesión: en una tanda ninguna apuesta se repite. Las candidatas (más
  // abajo) no deshacen la apuesta: el pedal y el salto son justo lo que aquel listón descarta, y van sin pasar por él.
  // Solo los géneros cuyo gancho cadencia; en psytrance es un riff en bucle y ya es otra cosa.
  //   · completa  el gancho que se completa al final (2026-12-17). Medido: todas las canciones lo enseñaban ENTERO en el
  //     break, a mitad de canción, y el pico solo lo devolvía. Aquí cada nota lleva su etapa (`falta`): el groove dice las
  //     dos primeras, el break casi toda la célula —se queda colgada de la penúltima nota, sin la que cierra ni la
  //     tónica final— y solo el último pico la dice entera. Ver loQueYaSeSabe.
  //   · gira      el gancho da la vuelta cada TRES compases y la base cada cuatro (2026-12-17): célula y un compás de
  //     hueco donde contesta el bajo, así que cada vez cae en otro sitio de la rueda de acordes. Los dos últimos compases
  //     de la sección son el cierre de siempre: llega a casa a la vez que la base. Ver compasDelGanchoQueGira.
  // Solo house y tech house giran: techno, minimal, psytrance y goa ya lo hacen con su proceso (proceso-de-techno.js).
  const CARACTERES_DEL_GANCHO = ['de-siempre', 'de-siempre', 'hemiolia', 'pedal', 'salto', 'completa'];
  const CARACTERES_CON_GIRO = ['de-siempre', 'de-siempre', 'de-siempre', 'hemiolia', 'pedal', 'salto', 'completa', 'gira'];
  const caracteresDelGenero = () => (/^(house|techhouse)$/.test(generoQueSuena()) ? CARACTERES_CON_GIRO : CARACTERES_DEL_GANCHO);
  // Cuatro negras con puntillo y una blanca: la última descansa (con seis iguales las frases no reposaban: lector
  // melodia, FRASE-SIN-REPOSO en trance, 27 % de frases acabadas en nota larga).
  const RITMO_DE_LA_HEMIOLIA = [[0, 6], [6, 6], [12, 6], [18, 6], [24, 8]];
  function caracterDeLaCancion(cancion, carta) {
    if (!carta || carta.cierre !== 'cadencia') return 'de-siempre';
    const forzado = String(window.CARACTER_DEL_GANCHO_FORZAR || '').toLowerCase();
    const caracteres = caracteresDelGenero();
    if (caracteres.includes(forzado)) return forzado;
    const numero = Math.abs(Math.round(Number(cancion) || 0));
    const sal = window.Semillas && typeof window.Semillas.salDeLaSesion === 'function' ? window.Semillas.salDeLaSesion() : '';
    const azar = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar(generoQueSuena(), Math.floor(numero / caracteres.length), `caracter${sal}`) : Math.random;
    const mazo = caracteres.slice();
    for (let sitio = mazo.length - 1; sitio > 0; sitio -= 1) {
      const otro = Math.floor(azar() * (sitio + 1)) % (sitio + 1);
      [mazo[sitio], mazo[otro]] = [mazo[otro], mazo[sitio]];
    }
    const sacado = mazo[numero % mazo.length];
    const pide = loQuePideLaCara();
    return pide && (pide.contornos ? /^(pedal|salto)$/ : /^(pedal|salto|completa)$/).test(sacado) ? 'de-siempre' : sacado;
  }
  function sortearElGancho(cancion, intervalos, carta, candidata, retoquesDeLaCelula = []) {
    const genero = generoQueSuena();
    const cuantos = intervalos.length;
    // Tónica, tercera y quinta por su sitio en ESTA escala (no siempre tiene siete notas).
    const sitioDe = (semitonos) => intervalos.reduce((mejor, intervalo, indice) => (Math.abs(intervalo - semitonos) < Math.abs(intervalos[mejor] - semitonos) ? indice : mejor), 0);
    const tercera = sitioDe(3.4), quinta = sitioDe(7);
    const sal = window.Semillas && typeof window.Semillas.salDeLaSesion === 'function' ? window.Semillas.salDeLaSesion() : '';
    const azar = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar(genero, cancion, `gancho${sal}${candidata ? `#${candidata}` : ''}`) : Math.random;
    const elegir = (lista) => lista[Math.floor(azar() * lista.length) % lista.length];
    const caracter = caracterDeLaCancion(cancion, carta);
    const ritmoDeSiempre = elegir(carta.ritmos);
    const ritmo = caracter === 'hemiolia' ? RITMO_DE_LA_HEMIOLIA : ritmoDeSiempre;
    const espejo = azar() < 0.25 ? -1 : 1;
    const pide = loQuePideLaCara() || {};
    const contornoSorteado = elegir(pide.contornos || CONTORNOS_DE_LA_CELULA);
    let contorno = contornoSorteado.slice(0, ritmo.length).map((grado) => grado * espejo);
    const retoque = 1 + Math.floor(azar() * (ritmoDeSiempre.length - 1));   // una nota que no es la primera se mueve un grado: la huella de ESTA canción
    const haciaDonde = azar() < 0.5 ? 1 : -1;
    if (caracter === 'pedal') contorno = ritmo.map((_golpe, indice) => (indice === ritmo.length - 1 ? espejo : 0));
    else if (caracter === 'salto') { const salto = 4 + (retoque % 2); contorno = ritmo.map((_golpe, indice) => (indice === 0 ? 0 : salto + 1 - indice)); }
    else contorno[Math.min(retoque, contorno.length - 1)] += haciaDonde;
    const arranque = elegir([tercera, quinta, 0, quinta, tercera]);   // tercera y quinta cantan más que la tónica
    const secuencia = elegir([1, 2, 2]);
    const rareza = elegir(RAREZAS_DE_LA_CANCION);   // el último sorteo: los ganchos de antes del 12-15 tarde no cambian
    // `falta`: la etapa en la que se estrena cada nota (0 groove · 1 break · 2 último pico). Solo la mira «completa».
    const celula = ritmo.map(([paso, dura], indice) => ({ paso, dura, grado: arranque + contorno[indice], falta: indice < 2 ? 0 : (indice === ritmo.length - 1 ? 2 : 1) }));
    // Ver apoyarLaCelula: notas de la célula que se mueven, y la cumbre un grado arriba en vez de dos (o al revés).
    for (const { indice, grados } of retoquesDeLaCelula) if (celula[indice]) celula[indice].grado += grados;
    const escalonDeLaCumbre = retoquesDeLaCelula.some((retoque) => retoque.cumbre) ? 3 - secuencia : secuencia;
    const masCercano = (grado, restos, evitar) => {
      let mejor = null;
      for (let candidato = grado - 4; candidato <= grado + 4; candidato += 1) {
        if (!restos.includes(((candidato % cuantos) + cuantos) % cuantos) || candidato === evitar) continue;
        if (mejor === null || Math.abs(candidato - grado) < Math.abs(mejor - grado)) mejor = candidato;
      }
      return mejor === null ? grado : mejor;
    };
    const ultima = celula[celula.length - 1];
    const octavaDelArco = pide.arco ? cuantos : 0;
    // La pregunta queda abierta en la quinta o la tercera. No en la segunda: en las escalas frigias de trance es un
    // semitono sobre la tónica, la regla del roce la bajaba y la pregunta volvía a ser la célula (medido el 12-15).
    const pregunta = celula.map((nota, indice) => (indice === celula.length - 1 ? { ...nota, grado: masCercano(nota.grado, [quinta, tercera], ultima.grado) } : { ...nota })).map((nota) => ({ ...nota, grado: nota.grado + octavaDelArco }));
    const cumbre = celula.map((nota) => ({ ...nota, grado: nota.grado + escalonDeLaCumbre + octavaDelArco }));
    const techoDeLaCumbre = Math.max(...cumbre.map((nota) => nota.grado));
    const bajada = celula.filter((nota) => nota.paso < PASOS_DE_LA_CELULA).map((nota, indice) => ({ ...nota, falta: 1, grado: techoDeLaCumbre - 1 - indice }));
    const reposo = [{ paso: PASOS_DE_LA_CELULA, dura: 12, falta: 2, grado: masCercano(bajada[bajada.length - 1].grado - 1, [0], null) - octavaDelArco }];
    // El riff no cadencia: después del escalón vuelve la célula, y el bucle sigue.
    const cierre = carta.cierre === 'riff' ? celula : [...bajada, ...reposo];
    const periodo = [...celula, ...pregunta.map((nota) => ({ ...nota, paso: nota.paso + 32 })),
      ...cumbre.map((nota) => ({ ...nota, paso: nota.paso + 64 })), ...cierre.map((nota) => ({ ...nota, paso: nota.paso + 96 }))];
    const compases = Array.from({ length: COMPASES_DEL_TEMA }, (_vacio, compas) => periodo
      .filter((nota) => Math.floor(nota.paso / PASOS_DE_LA_CELULA) === compas).map((nota) => ({ ...nota, paso: nota.paso % PASOS_DE_LA_CELULA })));
    const grados = periodo.map((nota) => nota.grado);
    // La que se completa al final no lleva rareza: su último pico es la llegada, y hay que oírla limpia.
    return { celula, compases, rareza: caracter === 'completa' ? 'ninguna' : rareza, caracter, cumbre: Math.max(...grados), valle: Math.min(...grados) };
  }
  // El gancho de ESTA canción, ya en notas: su escala (una vez y en orden), su tónica y la octava donde cabe entero.
  // Lo piden el solista, el arpegio y el bajo; se escribe la primera vez que alguien lo pide (mismo sorteo para los tres).
  // EL GANCHO ES EL TEMA DE LA CANCIÓN, NO UN SEGUNDO TEMA (2026-12-16). El motor ya escribía un tema por canción
  // (PartituraDeCancion) y lo citan el bajo, la apoteosis, el gesto de final, la herencia del relevo y la voz del clímax.
  // Con el gancho cantado por el solista en un último paso había DOS: el escrito, que citaban los demás, y la célula.
  // Medido en trance (lector tema-citado, 4 canciones × 128 compases): el solista citaba el tema escrito un 0 % en el
  // groove, un 10 % en el break y un 17 % en el pico de dos canciones, lo mismo que el control. Dos identidades por
  // canción es justo lo que diluye el recuerdo (07-23, «identidad única»). OJO al medir deep house: su canción acaba
  // antes de los 128 compases y la grabación anota el tema de la SIGUIENTE; con 96 compases se lee bien. Ahora, en los géneros con carta, la partitura adopta el período del gancho como SU tema
  // (temaParaLaPartitura) y todo el motor trabaja el mismo material. Y al revés: si el tema de la canción viene de otro
  // sitio —lo fijó el autor, lo dejó el oyente o lo heredó un relevo de mezcla— el gancho se aparta y canta ese.
  const ORIGEN_DEL_GANCHO = 'gancho de club';
  function escalaDelGancho() {
    // La escala llega a veces en tres octavas seguidas (0…24): aquí, sus notas una sola vez y en orden.
    const crudos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const intervalos = Array.isArray(crudos) ? [...new Set(crudos.map((intervalo) => ((Math.round(intervalo) % 12) + 12) % 12))].sort((a, b) => a - b) : [];
    return intervalos.length >= 5 && intervalos[0] === 0 ? intervalos : null;
  }
  function temaParaLaPartitura(cancion, genero) {
    if (String(genero || '').toLowerCase() !== generoQueSuena()) return null;
    const carta = cartaVigente(), intervalos = escalaDelGancho();
    // LA PARTITURA CUENTA DE OTRA MANERA. Lee los grados sobre las SIETE primeras entradas de la escala viva
    // (gradoASemitonos), y una pentatónica llega en dos octavas seguidas (0 3 5 7 10 · 12 15…): ahí el grado 5 del
    // gancho (la octava) es el 7 de la partitura. Se traduce: octava × lo que la partitura cuenta por octava + sitio.
    // Medido el 12-16: 3 de 4 canciones de house, deep house y tech house salían en pentatónica. Solo si las primeras
    // entradas de la escala viva son las notas del gancho en orden; si no (ocho notas, escala girada), la partitura
    // compone su tema de siempre y el gancho canta igual, como antes.
    const crudos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!carta || !intervalos || !Array.isArray(crudos)) return null;
    const porOctavaEnLaPartitura = Math.min(crudos.length, 7), cuantos = intervalos.length;
    if (cuantos > porOctavaEnLaPartitura || intervalos.some((intervalo, sitio) => Math.round(crudos[sitio]) !== intervalo)) return null;
    // Las entradas que sobran hasta siete tienen que ser la octava siguiente, para que el grado «octava + sitio» exista.
    if (cuantos < porOctavaEnLaPartitura && crudos.slice(cuantos, porOctavaEnLaPartitura).some((intervalo, sitio) => Math.round(intervalo) !== 12 + intervalos[sitio])) return null;
    const gradoDeLaPartitura = (grado) => (cuantos === porOctavaEnLaPartitura ? grado : porOctavaEnLaPartitura * Math.floor(grado / cuantos) + (((grado % cuantos) + cuantos) % cuantos));
    if (faltaEscribirElGancho(cancion, intervalos, carta)) escribirElGancho(cancion, intervalos, carta);
    if (!ganchoDeLaCancion.temaEscrito) {   // el mismo objeto mientras el gancho no cambie: la partitura lo compara por identidad
      const grados = ganchoDeLaCancion.compases.flat().map((nota) => gradoDeLaPartitura(nota.grado));
      ganchoDeLaCancion.temaEscrito = { familia: 'club', forma: 'gancho', ritmo: 'gancho', motivoDe: 'dos compases', gradoInicial: grados[0], apice: Math.max(...grados), origen: ORIGEN_DEL_GANCHO,
        compases: ganchoDeLaCancion.compases.map((compas) => compas.map((nota) => ({ paso: nota.paso, grado: gradoDeLaPartitura(nota.grado), dur: nota.dura }))) };
    }
    return ganchoDeLaCancion.temaEscrito;
  }
  function afinarElGancho() {
    const carta = cartaVigente();
    if (!carta) return null;
    const escrito = window.PartituraDeCancion && typeof window.PartituraDeCancion.actual === 'function' ? window.PartituraDeCancion.actual() : null;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    if (escrito && (escrito.procedencia === 'autor' || escrito.procedencia === 'heredado' || (escrito.tema && escrito.tema.origen === 'del oyente'))) return null;
    const SUELO_DE_LA_TOPLINE = (loQuePideLaCara() || {}).suelo || carta.suelo, TECHO_DE_LA_TOPLINE = carta.techo;
    const intervalos = escalaDelGancho();
    if (!intervalos) return null;
    if (faltaEscribirElGancho(cancion, intervalos, carta)) escribirElGancho(cancion, intervalos, carta);
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const clase = (altura) => ((altura % 12) + 12) % 12;
    const cuantos = intervalos.length;
    const alturaDelGrado = (base, grado) => base + 12 * Math.floor(grado / cuantos) + intervalos[((grado % cuantos) + cuantos) % cuantos];
    // La octava en la que el gancho entero cabe mejor en el registro de la topline (centrado, sin doblar ninguna nota).
    const centro = (SUELO_DE_LA_TOPLINE + TECHO_DE_LA_TOPLINE) / 2;
    const base = [48, 60, 72].map((octava) => octava + clase(tonica)).reduce((mejor, candidata) => {
      // Lo que se sale por abajo pesa el triple: una topline grave se confunde con el bajo; por arriba solo brilla más.
      const desvio = (cual) => Math.abs((alturaDelGrado(cual, ganchoDeLaCancion.cumbre) + alturaDelGrado(cual, ganchoDeLaCancion.valle)) / 2 - centro)
        + 3 * Math.max(0, SUELO_DE_LA_TOPLINE - alturaDelGrado(cual, ganchoDeLaCancion.valle)) + Math.max(0, alturaDelGrado(cual, ganchoDeLaCancion.cumbre) - TECHO_DE_LA_TOPLINE);
      return desvio(candidata) < desvio(mejor) ? candidata : mejor;
    });
    return { carta, intervalos, tonica, clase, base, altura: (grado) => alturaDelGrado(base, grado) };
  }
  // EL GANCHO VUELVE TRANSFORMADO, Y CADA CANCIÓN SE PERMITE UNA RAREZA (2026-12-15, «sigue con lo que falta del plan»).
  // Repetir fija el gancho; lo que lo hace tuyo es oírlo cambiar una vez. Dos cosas, las dos sobre el MISMO material:
  //   · EL BREAK QUE LLEGA DESPUÉS: si la canción ya presentó el gancho (hubo antes un break o un pico), el break lo
  //     canta a la MITAD de velocidad —cada nota el doble de larga, la célula en cuatro compases—: el recuerdo, lento.
  //   · UNA RAREZA POR CANCIÓN, sorteada con el gancho y dicha UNA sola vez: en la penúltima vuelta del pico (la primera
  //     si solo hay dos; la última se guarda para la octava). `hueco`: el segundo compás de la pregunta se calla y lo
  //     termina el oyente; `tarde`: la célula entra una negra tarde; `espejo`: la pregunta se canta invertida;
  //     `tenida`: la cumbre se queda en su nota más alta el compás entero. Una de cada cinco canciones no tiene
  //     ninguna: lo que sale en todas deja de ser una sorpresa (11-17, «un gesto que sale en todas»).
  const RAREZAS_DE_LA_CANCION = ['hueco', 'tarde', 'espejo', 'tenida', 'ninguna'];
  const yaPresentadoAntesDe = new Map();   // «canción:compás donde empieza la fase» → ¿hubo antes un break o un pico?
  function elGanchoYaSePresento(inicioDeLaFase) {
    const clave = `${ganchoDeLaCancion.cancion}:${inicioDeLaFase}`;
    if (!yaPresentadoAntesDe.has(clave)) {
      let presentado = false;
      for (let compas = inicioDeLaFase - 1; compas >= 0 && !presentado; compas -= 1) presentado = /^(break|peak)$/.test(faseEnLaCancion(compas));
      if (yaPresentadoAntesDe.size > 64) yaPresentadoAntesDe.clear();
      yaPresentadoAntesDe.set(clave, presentado);
    }
    return yaPresentadoAntesDe.get(clave);
  }
  // LA SUBIDA TROCEA EL GANCHO (2026-12-16, «dale» al desarrollo: «el gancho vuelve igual o con una transformación
  // sencilla; un compositor de oficio lo fragmenta»). La subida repetía la célula entera, igual, hasta el pico: anunciaba
  // pero no apretaba. Ahora, en sus cuatro últimos compases, el gancho se queda sin sitio: dos compases con la cabeza
  // sola, uno con media cabeza dicha dos veces, y el último con su primer tiempo cuatro veces. El pico lo devuelve entero.
  // Solo en subidas de ocho compases o más (en una corta no hay de dónde quitar).
  function compasDeLaSubida(compas, deSiempre) {
    let finDeLaSubida = compas;
    for (let tope = 0; tope < 64 && faseEnLaCancion(finDeLaSubida) === 'build'; tope += 1) finDeLaSubida += 1;
    let inicioDeLaSubida = compas;
    for (let tope = 0; tope < 512 && inicioDeLaSubida > 0 && faseEnLaCancion(inicioDeLaSubida - 1) === 'build'; tope += 1) inicioDeLaSubida -= 1;
    const quedan = finDeLaSubida - compas;
    if (finDeLaSubida - inicioDeLaSubida < 8 || quedan > 4) return deSiempre;
    const cabeza = ganchoDeLaCancion.compases[0];
    if (quedan >= 3) return cabeza;
    const trozo = quedan === 2 ? 8 : 4;
    let delTrozo = cabeza.filter((nota) => nota.paso < trozo).map((nota) => ({ ...nota, dura: Math.min(nota.dura, trozo - nota.paso) }));
    if (!delTrozo.length && cabeza.length) delTrozo = [{ ...cabeza[0], paso: 0, dura: Math.min(cabeza[0].dura, trozo) }];   // la célula que entra tarde
    const repetido = [];
    for (let desde = 0; desde < PASOS_DE_LA_CELULA; desde += trozo) delTrozo.forEach((nota) => repetido.push({ ...nota, paso: nota.paso + desde }));
    return repetido;
  }
  function compasDelGanchoTransformado(fase, enLaFase, vueltas, inicioDeLaFase, carta) {
    const sitio = ((enLaFase % COMPASES_DEL_TEMA) + COMPASES_DEL_TEMA) % COMPASES_DEL_TEMA;
    if (fase === 'break' && carta.recuerdoLento && elGanchoYaSePresento(inicioDeLaFase)) {
      const mitad = 8;   // medio compás del gancho llena un compás entero
      const desde = (enLaFase * mitad) % (COMPASES_DEL_TEMA * PASOS_DE_LA_CELULA);
      return ganchoDeLaCancion.compases.flatMap((notas, compas) => notas.map((nota) => ({ ...nota, enElPeriodo: compas * PASOS_DE_LA_CELULA + nota.paso })))
        .filter((nota) => nota.enElPeriodo >= desde && nota.enElPeriodo < desde + mitad)
        .map((nota) => ({ grado: nota.grado, falta: nota.falta, paso: (nota.enElPeriodo - desde) * 2, dura: nota.dura * 2 }));
    }
    const delPeriodo = ganchoDeLaCancion.compases[sitio];
    const vueltaRara = fase === 'peak' && vueltas >= 2 ? (vueltas >= 3 ? vueltas - 2 : 0) : -1;
    if (Math.floor(enLaFase / COMPASES_DEL_TEMA) !== vueltaRara) return delPeriodo;
    const rareza = ganchoDeLaCancion.rareza;
    if (rareza === 'hueco' && sitio === 3) return [];
    if (rareza === 'tarde' && sitio === 0) {
      return delPeriodo.filter((nota) => nota.paso + 4 < PASOS_DE_LA_CELULA).map((nota) => ({ ...nota, paso: nota.paso + 4, dura: Math.min(nota.dura, PASOS_DE_LA_CELULA - nota.paso - 4) }));
    }
    if (rareza === 'espejo' && (sitio === 2 || sitio === 3)) {
      const eje = ganchoDeLaCancion.compases[2][0].grado;
      return delPeriodo.map((nota) => ({ ...nota, grado: 2 * eje - nota.grado }));
    }
    if (rareza === 'tenida' && sitio === 5) {
      return [{ paso: 0, dura: PASOS_DE_LA_CELULA, grado: Math.max(...ganchoDeLaCancion.compases[4].concat(ganchoDeLaCancion.compases[5]).map((nota) => nota.grado)) }];
    }
    return delPeriodo;
  }
  // «COMPLETA»: QUÉ SE SABE YA DEL GANCHO EN ESTE COMPÁS. Entero solo desde el último pico de la canción (lo dice el plan);
  // si nadie lo ha insinuado antes en un break o un pico, ese pico gasta la primera mitad de sus vueltas en la espera: sin
  // espera no hay llegada (una sola vuelta no basta: en tech house la carta de pico puede callar al solista justo ahí). La nota que se queda colgada suena hasta la barra: es una suspensión, no un agujero.
  function etapaDelGancho(fase, compas, inicioDeLaFase, vueltas) {
    const quedaOtroPico = seccionesDelPlan().some((seccion) => seccion.key === 'peak' && seccion.desde > compas);
    const presentado = elGanchoYaSePresento(inicioDeLaFase);
    if (fase === 'peak' && !quedaOtroPico) return !presentado && vueltas >= 2 && compas - inicioDeLaFase < COMPASES_DEL_TEMA * Math.ceil(vueltas / 2) ? 1 : 2;
    if (!quedaOtroPico && presentado) return 2;   // ya pasó el último pico: se sabe entero
    return fase === 'break' || fase === 'peak' || presentado ? 1 : 0;
  }
  function loQueYaSeSabe(notas, fase, compas, inicioDeLaFase, vueltas, pasos) {
    if (ganchoDeLaCancion.caracter !== 'completa' || !notas.length) return notas;
    const etapa = etapaDelGancho(fase, compas, inicioDeLaFase, vueltas);
    const sabidas = notas.filter((nota) => (nota.falta || 0) <= etapa);
    if (sabidas.length === notas.length || !sabidas.length) return sabidas;
    const colgada = sabidas[sabidas.length - 1];
    const laSiguiente = notas[notas.indexOf(colgada) + 1];
    return laSiguiente ? [...sabidas.slice(0, -1), { ...colgada, dura: Math.max(colgada.dura, pasos - colgada.paso) }] : sabidas;
  }
  // «GIRA»: célula (dos compases) y un compás de hueco, en bucle desde que empieza la sección; una vuelta de cada cuatro
  // sube el escalón de la cumbre. null = este compás no gira (recuerdo lento del break, otro carácter).
  const COMPASES_DEL_GIRO = 3;
  function sitioEnElGiro(fase, compas, inicioDeLaFase, finDeLaFase, carta) {
    if (ganchoDeLaCancion.caracter !== 'gira' || !/^(break|peak)$/.test(fase)) return null;
    if (fase === 'break' && carta.recuerdoLento && elGanchoYaSePresento(inicioDeLaFase)) return null;
    const quedan = finDeLaFase - compas;
    if (quedan <= 2) return { cierre: 2 - quedan };
    const enLaFase = compas - inicioDeLaFase;
    return { enElGiro: enLaFase % COMPASES_DEL_GIRO, giro: Math.floor(enLaFase / COMPASES_DEL_GIRO) };
  }
  function compasDelGanchoQueGira(sitio) {
    if (Number.isFinite(sitio.cierre)) return ganchoDeLaCancion.compases[6 + sitio.cierre];
    if (sitio.enElGiro === COMPASES_DEL_GIRO - 1) return [];   // aquí contesta el bajo
    return ganchoDeLaCancion.compases[(sitio.giro % 4 === 2 ? 4 : 0) + sitio.enElGiro];
  }
  function cantarElGancho(clip, midiClip, pasos) {
    const inicio = compasDeLaCancion(Math.round(Number(clip.startBar) || 0));
    const fase = faseEnLaCancion(inicio);
    const afinado = afinarElGancho();
    if (!afinado) return;
    const { carta, intervalos, tonica, clase, base } = afinado;
    if (!/^(groove|break|peak)$/.test(fase) && !(fase === 'build' && carta.subida)) return;
    const alturaDelGrado = (_base, grado) => afinado.altura(grado);
    const largo = Math.max(1, Math.round(Number(clip.durationBars) || 0) || Math.ceil(Math.max(0, ...midiClip.notes.map((nota) => nota.startStep + 1)) / pasos));
    let inicioDeLaFase = inicio;
    for (let tope = 0; tope < 512 && inicioDeLaFase > 0 && faseEnLaCancion(inicioDeLaFase - 1) === fase; tope += 1) inicioDeLaFase -= 1;
    let finDeLaFase = inicio;
    for (let tope = 0; tope < 512 && faseEnLaCancion(finDeLaFase) === fase; tope += 1) finDeLaFase += 1;
    const vueltas = Math.floor((finDeLaFase - inicioDeLaFase) / COMPASES_DEL_TEMA);
    const esLaUltimaVueltaDelPico = (compas) => carta.octavaFinal && fase === 'peak' && vueltas >= 2 && compas >= inicioDeLaFase + (vueltas - 1) * COMPASES_DEL_TEMA;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar.map(Number) : [];
    const escala = new Set(intervalos.map((intervalo) => clase(tonica + intervalo)));
    const plantilla = midiClip.notes[0];
    const cantadas = [];
    for (let compasLocal = 0; compasLocal < largo; compasLocal += 1) {
      const compas = inicio + compasLocal;
      const enLaFase = compas - inicioDeLaFase;
      const giro = sitioEnElGiro(fase, compas, inicioDeLaFase, finDeLaFase, carta);
      let delGancho;
      if (fase === 'build') {
        delGancho = compasDeLaSubida(compas, ganchoDeLaCancion.compases[0]);   // la cabeza, compás tras compás, y al final a trozos
      } else if (fase === 'groove' && carta.groove === 'riff') {
        delGancho = ganchoDeLaCancion.compases[((compas % 4) + 4) % 4];   // célula y pregunta, en bucle
      } else if (giro) {
        delGancho = compasDelGanchoQueGira(giro);
      } else if (fase === 'groove' && ganchoDeLaCancion.caracter === 'gira') {
        delGancho = enLaFase % COMPASES_DEL_GIRO === 0 ? ganchoDeLaCancion.compases[0] : [];   // la cabeza, ya girando
      } else if (fase === 'groove') {
        // Insinuar: la cabeza sola en el 1.º y el 3.º de cada ocho, la célula entera en el 5.º y 6.º, y aire.
        const sitio = ((compas % COMPASES_DEL_TEMA) + COMPASES_DEL_TEMA) % COMPASES_DEL_TEMA;
        if (elGanchoEspera(sitio, enLaFase, finDeLaFase - inicioDeLaFase)) delGancho = [];
        // Con arco, la segunda llamada ya contesta una octava arriba (es la cabeza de la pregunta): el groove insinúa el recorrido.
        else if (sitio === 2 && (loQuePideLaCara() || {}).arco) delGancho = ganchoDeLaCancion.compases[2];
        else delGancho = sitio === 0 || sitio === 2 || sitio === 4 ? ganchoDeLaCancion.compases[0] : (sitio === 5 ? ganchoDeLaCancion.compases[1] : []);
      } else {
        delGancho = compasDelGanchoTransformado(fase, enLaFase, vueltas, inicioDeLaFase, carta);
      }
      const arriba = esLaUltimaVueltaDelPico(compas) ? 12 : 0;
      const raiz = raices.length ? raices[Math.min(compasLocal, raices.length - 1)] : NaN;
      const cabezaSuelta = fase === 'groove' && carta.groove === 'insinua' && (delGancho === ganchoDeLaCancion.compases[0] || delGancho === ganchoDeLaCancion.compases[2]);
      delGancho = loQueYaSeSabe(delGancho, fase, compas, inicioDeLaFase, vueltas, pasos);
      for (const nota of delGancho) {
        let grado = nota.grado;
        // La cabeza insinuada deja sonar su última nota hasta la barra: una llamada que reposa, no que se corta.
        const esLaUltimaDelCompas = nota === delGancho[delGancho.length - 1];
        const dura = cabezaSuelta && esLaUltimaDelCompas && ((compas % COMPASES_DEL_TEMA) + COMPASES_DEL_TEMA) % COMPASES_DEL_TEMA !== 4 ? pasos - nota.paso : nota.dura;
        if (nota.dura >= (carta.largaDesde || LARGA_QUE_SE_OYE) && Number.isFinite(raiz)) {
          const sobreLaRaiz = clase(alturaDelGrado(base, grado) - raiz);
          if (sobreLaRaiz === 1 || sobreLaRaiz === 6 || (sobreLaRaiz === 5 && escala.has(clase(raiz + 4)))) grado -= 1;
          // Con los acordes a golpes en el mismo registro que el solista (house): el semitono bajo la raíz sube a ella y
          // la sexta menor baja a la quinta.
          else if (carta.acordesEnSuRegistro && sobreLaRaiz === 11) grado += 1;
          else if (carta.acordesEnSuRegistro && sobreLaRaiz === 8 && escala.has(clase(raiz + 7))) grado -= 1;
        }
        cantadas.push({ ...plantilla, pitch: alturaDelGrado(base, grado) + arriba, startStep: nota.paso + compasLocal * pasos,
          durationSteps: Math.max(1, Math.min(dura, largo * pasos - (nota.paso + compasLocal * pasos))) });   // la nota no se sale del clip
      }
    }
    // Quien esquiva la melodía (colchón, acordes tenidos) se escribe a veces ANTES y mira su sello: si el gancho cambia
    // lo que canta el clip y no lo dice, esquivan la línea que había antes y rozan con esta (12-16, deep house).
    const huella = (notas) => notas.map((nota) => `${nota.startStep}:${nota.pitch}:${nota.durationSteps}`).join(' ');
    if (huella(cantadas) !== huella(midiClip.notes || [])) midiClip.modifiedAt = Date.now();
    midiClip.notes = cantadas;
  }

  // EL ARPEGIO ANUNCIA EL GANCHO Y EL BAJO LE CONTESTA (2026-12-15, «sigue con el bajo y el arpegio en trance»). Con el
  // gancho solo en el solista, el resto de la canción no sabía que existía: el arpegio daba cuatro negras del acorde en
  // todas las fases (el mismo ritmo en el 85 % de sus compases) y el bajo, su bombeo. Ahora la célula pasa por ellos
  // DONDE EL SOLISTA CALLA, para no decir dos veces lo mismo a la vez:
  //   · intro: el arpegio toca SUS notas (las del acorde) con el RITMO de la célula: se oye el dibujo antes que la melodía;
  //   · subida: el arpegio toca la célula con sus notas de verdad, en bucle, y al final a trozos (compasDeLaSubida);
  //   · final (outro): lo mismo que en la subida: la canción se despide con su célula, ya sin el solista;
  //   · break que llega después de haberlo presentado: el gancho a la mitad de velocidad, con notas largas;
  //   · break y pico: en el último compás de cada vuelta de ocho, mientras el solista reposa en su nota larga, el bajo
  //     contesta con las tres primeras notas de la célula sobre su propio bombeo (no cambia dónde ataca, solo qué nota),
  //     y deja la última como venía, que es la que lleva al acorde siguiente.
  // En groove y pico el arpegio sigue con su ciclo desfasado: ahí el gancho ya lo canta el solista.
  const PUNTEO_DEL_ARPEGIO = 4;
  const NOTA_DE_BOMBEO = 3;
  function compasesDelClip(clip, midiClip, pasos) {
    return Math.max(1, Math.round(Number(clip.durationBars) || 0) || Math.ceil(Math.max(0, ...midiClip.notes.map((nota) => nota.startStep + 1)) / pasos));
  }
  function elArpegioAnunciaElGancho(clip) {
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const inicio = compasDeLaCancion(Math.round(Number(clip.startBar) || 0));
    const fase = faseEnLaCancion(inicio);
    if (fase !== 'intro' && fase !== 'build' && fase !== 'outro' && fase !== 'break') return;
    const afinado = afinarElGancho();
    if (!afinado || !afinado.carta.arpegio) return;
    let inicioDeLaFase = inicio;
    for (let tope = 0; tope < 512 && inicioDeLaFase > 0 && faseEnLaCancion(inicioDeLaFase - 1) === fase; tope += 1) inicioDeLaFase -= 1;
    // En el break solo si el gancho ya se presentó: es el recuerdo lento, y en esas formas el solista suele callar ahí
    // (medido el 12-15: en las canciones con el pico antes del break, en el break suenan arpegio, bajo y colchón).
    const recuerdoLento = fase === 'break';
    if (recuerdoLento && !elGanchoYaSePresento(inicioDeLaFase)) return;
    const pasos = pasosDelClip();
    const plantilla = midiClip.notes[0];
    const anunciadas = [];
    for (let compasLocal = 0; compasLocal < compasesDelClip(clip, midiClip, pasos); compasLocal += 1) {
      const celulaEntera = recuerdoLento ? compasDelGanchoTransformado('break', inicio + compasLocal - inicioDeLaFase, 0, inicioDeLaFase, afinado.carta)
        : (fase === 'build' ? compasDeLaSubida(inicio + compasLocal, ganchoDeLaCancion.compases[(((inicio + compasLocal) % 2) + 2) % 2])
          : ganchoDeLaCancion.compases[(((inicio + compasLocal) % 2) + 2) % 2]);
      const deLaCelula = loQueYaSeSabe(celulaEntera, fase, inicio + compasLocal, inicioDeLaFase, 0, pasos);   // el arpegio no se adelanta a contar lo que el solista se guarda
      const delAcorde = midiClip.notes.filter((nota) => Math.floor(nota.startStep / pasos) === compasLocal).sort((notaA, notaB) => notaA.startStep - notaB.startStep);
      if (!delAcorde.length) continue;   // donde el arpegio callaba, calla
      deLaCelula.forEach((nota, indice) => {
        const altura = fase === 'intro' ? delAcorde[indice % delAcorde.length].pitch : afinado.altura(nota.grado);
        anunciadas.push({ ...plantilla, pitch: altura, startStep: nota.paso + compasLocal * pasos, durationSteps: recuerdoLento ? Math.min(nota.dura, pasos - nota.paso) : Math.min(nota.dura, PUNTEO_DEL_ARPEGIO) });
      });
    }
    if (anunciadas.length) midiClip.notes = anunciadas;
  }
  function elBajoContestaAlGancho(clip) {
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const inicio = compasDeLaCancion(Math.round(Number(clip.startBar) || 0));
    const fase = faseEnLaCancion(inicio);
    if (fase !== 'break' && fase !== 'peak') return;
    const afinado = afinarElGancho();
    if (!afinado || !afinado.carta.bajo) return;
    const pasos = pasosDelClip();
    let inicioDeLaFase = inicio;
    for (let tope = 0; tope < 512 && inicioDeLaFase > 0 && faseEnLaCancion(inicioDeLaFase - 1) === fase; tope += 1) inicioDeLaFase -= 1;
    let finDeLaFase = inicio;
    for (let tope = 0; tope < 512 && faseEnLaCancion(finDeLaFase) === fase; tope += 1) finDeLaFase += 1;
    const cabeza = ganchoDeLaCancion.compases[0];
    for (let compasLocal = 0; compasLocal < compasesDelClip(clip, midiClip, pasos); compasLocal += 1) {
      const giro = sitioEnElGiro(fase, inicio + compasLocal, inicioDeLaFase, finDeLaFase, afinado.carta);
      const leToca = giro ? giro.enElGiro === COMPASES_DEL_GIRO - 1 : (inicio + compasLocal - inicioDeLaFase) % COMPASES_DEL_TEMA === COMPASES_DEL_TEMA - 1;
      if (!leToca) continue;
      const delCompas = midiClip.notes.filter((nota) => Math.floor(nota.startStep / pasos) === compasLocal).sort((notaA, notaB) => notaA.startStep - notaB.startStep);
      // Solo si el compás va de bombeo (notas cortas): una nota larga del bajo ES el acorde, y cambiarla cambia la armonía
      // (visto el 12-15: un Mi bemol tenido bajo un acorde de Sol).
      if (delCompas.length < 3 || delCompas.some((nota) => Number(nota.durationSteps) > NOTA_DE_BOMBEO)) continue;
      // Todas menos la última, y como mucho las que tiene la cabeza de la célula.
      delCompas.slice(0, Math.min(delCompas.length - 1, cabeza.length)).forEach((nota, indice) => {
        const delGancho = afinado.altura(cabeza[indice].grado);
        // La misma nota de la célula, en la octava del bajo más cercana a la que iba a tocar.
        const enSuOctava = [-48, -36, -24, -12].map((salto) => delGancho + salto)
          .reduce((mejor, altura) => (Math.abs(altura - nota.pitch) < Math.abs(mejor - nota.pitch) ? altura : mejor));
        nota.pitch = enSuOctava;
      });
    }
  }

  // Los géneros con carta que NO son trance entran por aquí (trance tiene además su topline: topline-de-trance.js).
  function pasarPorElClip(clip) {
    // Solo los géneros con carta de club. En la familia de banda la repetición YA tiene dueños: SeccionQueVuelve
    // (seccion-que-vuelve.js) devuelve la sección y VozQueCanta compone la forma de la voz, con el último estribillo
    // adornado. El 12-16 se probó aquí un tercer dueño que devolvía el primer estribillo entero y se retiró el mismo día:
    // el solista volvía a quedarse sin estrenar nada al final (COLA-RECICLADA en pop 4/4, rock y soul), lo que se había
    // quitado el 12-01. Lo que falte en banda se arregla en esos dos módulos, no aquí.
    if (generoQueSuena() === 'trance' || !cartaVigente()) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (pista === 'bass') { elBajoContestaAlGancho(clip); return; }
    if (pista === 'arp') { elArpegioAnunciaElGancho(clip); return; }
    if (pista !== 'lead') return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    cantarElGancho(clip, midiClip, pasosDelClip());
  }
  if (window.ElectronicaQuePulsa) {
    window.ElectronicaQuePulsa.ganchoDeClub = { cantarElGancho, elArpegioAnunciaElGancho, elBajoContestaAlGancho, pasarPorElClip, faseDelCompas, temaParaLaPartitura, caracter: () => (ganchoDeLaCancion.compases ? ganchoDeLaCancion.caracter || 'de-siempre' : null), hayCarta: () => cartaVigente() !== null,
      candidatasDeLaCelula: (cancion, intervalos, carta) => Array.from({ length: CANDIDATAS_DE_LA_CELULA }, (_vacio, candidata) => loQueLeFaltaAlPeriodo(sortearElGancho(cancion, intervalos, carta || cartaVigente(), candidata), intervalos, carta || cartaVigente())),   // diagnóstico
      registro: { suelo: CARTAS_DEL_GANCHO.trance.suelo, techo: CARTAS_DEL_GANCHO.trance.techo } };
  }
})();
