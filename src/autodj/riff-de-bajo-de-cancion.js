/**
 * EL RIFF DE BAJO ES DE LA CANCIÓN — no del género (2026-09-24).
 * ============================================================================
 * El usuario, sobre trance/goa/acid/dnb: "son lo que prometen pero muy justicos, de usar y tirar;
 * buscamos piezas únicas". Medido con `npm run variedad` (4 canciones por género) antes de tocar
 * nada: las melodías NO se parecen entre canciones (1-6 % de celdas compartidas), los tempos y los
 * solistas rotan… y el BAJO comparte sus ritmos: acid 100 %, drum and bass 100 %, trance 94 %,
 * goa 82 %. En estos géneros el bajo ES la canción, y era el mismo en todas.
 *
 * La causa está a la vista en bass-line-generator: las tres familias electrónicas eligen figura con
 * `compasIndex % 4` y nada más — ni canción ni cara. Acid caía al offbeat genérico [2,6,10,14]; dnb,
 * a las mismas cuatro figuras de reese en el mismo orden. Era el hueco H3 del plan de referentes de
 * julio ("bajo por género, sin línea 303 propia"), el que se dejó para el final por caro.
 *
 * Aquí cada canción ESCRIBE su riff una vez, de un vocabulario idiomático de su género, y lo repite
 * como repite un riff un productor: la figura vuelve (identidad) y gira al final de la frase (el
 * acorde siguiente). Determinista por (género, nº de canción): la misma canción, el mismo bajo.
 *   · acid       — su línea 303 de 16 pasos: contratiempos, síncopas de semicorchea, octavas y
 *                  acentos sembrados por canción; figura de dos compases (A y su respuesta B).
 *   · drum&bass  — diez figuras half-time de reese (las cuatro de antes y seis más); la canción
 *                  elige tres y la forma del ciclo de cuatro compases (AABA, ABAC, ABAB, AAAB).
 *   · goa/psy    — el galope se queda (es el género), pero el DIBUJO de alturas es de la canción.
 *   · trance     — la canción elige su bajista: el offbeat con anacrusa de siempre (null → el
 *                  generador de antes), el offbeat de corcheas, el rodante o el que alterna octavas.
 *   · house, deephouse, techhouse, minimal (2026-10-03) — igual que trance: la canción elige su
 *                  bajista DENTRO del idioma (ver BAJISTAS_DE_CLUB). Rotan con el nº de canción.
 *   · hardtechno, gabber, industrial (2026-10-03, tarde) — lo mismo con bajistas DUROS (BAJISTAS_DUROS).
 * El valle (energía baja) sigue siendo valle: pocas notas largas, como sus hermanos.
 *
 * Solo notas: el registro, el pedal, los adornos y el acabado siguen en bass-line-generator.
 * Knob: window.RIFF_DE_BAJO_DE_CANCION = false vuelve a las figuras por compás.
 */
(function () {
  'use strict';

  const GENEROS = /^(acid|drumandbass|dnb|goa|psytrance|trance|house|deephouse|techhouse|minimal|hardtechno|gabber|industrial)$/;
  const UMBRAL_DE_VALLE = 0.45;

  // El azar determinista es el compartido (strudel-drum-variation.js): FNV para la semilla y mulberry32.
  const azar = () => window.StrudelPatterns;

  function elegirConPeso(aleatorio, opciones) {
    const total = opciones.reduce((suma, [, peso]) => suma + peso, 0);
    let tirada = aleatorio() * total;
    for (const [valor, peso] of opciones) { tirada -= peso; if (tirada <= 0) return valor; }
    return opciones[opciones.length - 1][0];
  }

  // ── ACID: la línea 303 de la canción ─────────────────────────────────────────────────────
  // Probabilidad de ataque por posición: el contratiempo de corchea es la casa de la 303; la
  // semicorchea que lo sigue, su síncopa; la cabeza del tiempo, poca (ahí está el bombo).
  const ATAQUE_ACID = { cabeza: 0.2, e: 0.25, contratiempo: 0.8, a: 0.4 };
  function escribirLinea303(aleatorio) {
    const pasos = [];
    for (let paso = 0; paso < 16; paso += 1) {
      const lugar = ['cabeza', 'e', 'contratiempo', 'a'][paso % 4];
      if (aleatorio() < ATAQUE_ACID[lugar]) pasos.push(paso);
    }
    for (const contratiempo of [2, 10]) if (!pasos.includes(contratiempo)) pasos.push(contratiempo);   // el ancla
    pasos.sort((a, b) => a - b);
    while (pasos.length > 10) pasos.splice(1 + Math.floor(aleatorio() * (pasos.length - 1)), 1);
    const intervalos = [[0, 6], [12, 3], [7, 1.2], [10, 0.8]];
    return pasos.map((paso, indice) => {
      const siguiente = indice + 1 < pasos.length ? pasos[indice + 1] : 16;
      const hueco = siguiente - paso;
      return {
        paso,
        intervalo: indice === 0 ? 0 : elegirConPeso(aleatorio, intervalos),
        // La 303 es corta (gate de medio paso); la que se liga a la siguiente, el slide.
        dur: hueco >= 2 && aleatorio() < 0.3 ? 2 : 1,
        acento: aleatorio() < 0.3,
      };
    });
  }
  function riffDeAcid(aleatorio) {
    const figuraA = escribirLinea303(aleatorio);
    // B = la respuesta: el mismo primer medio compás y el segundo reescrito (la figura se reconoce).
    const reescrita = escribirLinea303(aleatorio).filter((golpe) => golpe.paso >= 8);
    const figuraB = figuraA.filter((golpe) => golpe.paso < 8).concat(reescrita);
    return { figuras: [figuraA, figuraB] };
  }
  function compasDeAcid(riff, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente) {
    const { nota, saltoOctava, aproxAlCambio, QUINTA } = ayudantes;
    const posicion = ((compasIndex % 4) + 4) % 4;
    let figura = riff.figuras[posicion % 2];
    if (energia <= UMBRAL_DE_VALLE) figura = figura.filter((golpe) => golpe.paso % 4 === 2);   // valle: solo el contratiempo
    const oct = saltoOctava(raiz);
    const notas = figura.map((golpe) => {
      const altura = golpe.intervalo === 12 ? oct : raiz + golpe.intervalo;
      return nota(altura, base + golpe.paso, golpe.dur, vel - (golpe.acento ? 0 : 12));
    });
    // Giro de frase: el último golpe del cuarto compás anuncia el acorde siguiente.
    if (posicion === 3 && Number.isFinite(raizSiguiente) && notas.length) {
      const ultima = notas[notas.length - 1];
      notas[notas.length - 1] = nota(aproxAlCambio(raizSiguiente, raiz, raiz + QUINTA), ultima.startStep, ultima.durationSteps, vel - 4);
    }
    return notas;
  }

  // ── DRUM & BASS: el reese half-time de la canción ────────────────────────────────────────
  // [paso, papel, duración, desvío de velocity]: r raíz · o octava · q quinta · a aproximación.
  const FIGURAS_DE_REESE = [
    [[0, 'r', 12, 0], [12, 'o', 4, -16]],                          // las cuatro de siempre…
    [[0, 'r', 8, 0], [8, 'q', 4, -10], [12, 'o', 4, -18]],
    [[0, 'r', 6, 0], [6, 'r', 2, -20], [8, 'o', 8, -14]],
    [[0, 'r', 8, 0], [10, 'q', 4, -14], [14, 'a', 2, -10]],       // la aproximación solo pisa el borde del cambio (12-26)
    [[0, 'r', 3, 0], [3, 'r', 3, -12], [10, 'r', 6, -8]],          // …el empujón de dos golpes
    [[0, 'r', 10, 0], [14, 'o', 2, -14]],                          // la anticipación del compás
    [[0, 'r', 4, 0], [4, 'r', 2, -16], [8, 'q', 8, -10]],          // tartamudeo y quinta tenida
    [[0, 'r', 16, 0]],                                             // el pedal que ruge entero
    [[2, 'r', 4, -4], [8, 'r', 2, -14], [10, 'o', 6, -8]],         // neuro: entra a destiempo
    [[0, 'r', 6, 0], [7, 'q', 3, -12], [10, 'o', 2, -16], [12, 'r', 4, -10]],   // liquid que camina
  ];
  const PASOS_DE_LA_APROXIMACION = 2;
  const CICLOS = [[0, 0, 1, 0], [0, 1, 0, 2], [0, 1, 0, 1], [0, 0, 0, 1]];
  function riffDeReese(aleatorio) {
    const disponibles = FIGURAS_DE_REESE.map((_, indice) => indice);
    const elegidas = [];
    while (elegidas.length < 3) elegidas.push(disponibles.splice(Math.floor(aleatorio() * disponibles.length), 1)[0]);
    return { figuras: elegidas.map((indice) => FIGURAS_DE_REESE[indice]), ciclo: CICLOS[Math.floor(aleatorio() * CICLOS.length)] };
  }
  function compasDeReese(riff, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente) {
    const { nota, saltoOctava, aproxAlCambio, QUINTA } = ayudantes;
    const posicion = ((compasIndex % 4) + 4) % 4;
    const figura = energia <= 0.35 ? FIGURAS_DE_REESE[7] : riff.figuras[riff.ciclo[posicion]];
    const oct = saltoOctava(raiz);
    const quinta = raiz + QUINTA;
    const aprox = Number.isFinite(raizSiguiente) ? aproxAlCambio(raizSiguiente, raiz, quinta) : quinta;
    const alturaDe = { r: raiz, o: oct, q: quinta, a: aprox };
    const notas = figura.map(([paso, papel, dur, desvio]) => nota(alturaDe[papel], base + paso, dur, Math.max(48, vel + desvio)));
    if (posicion === 3 && Number.isFinite(raizSiguiente) && notas.length > 1) {
      // LA NOTA QUE LLEVA AL CAMBIO ES DE PASO (2026-12-26, juez de caras: liquid, 6-7 % del reese a medio tono del Rhodes). Suele ser
      // cromática y ocupaba el último golpe entero, hasta ocho semicorcheas tenidas contra el acorde: un reese largo ahí no lleva a
      // ningún sitio, desafina. El golpe dice su nota y la aproximación solo entra en la última corchea.
      const ultima = notas[notas.length - 1];
      const fin = ultima.startStep + ultima.durationSteps;
      const largo = Math.min(PASOS_DE_LA_APROXIMACION, ultima.durationSteps);
      if (ultima.durationSteps > largo) ultima.durationSteps -= largo;
      else notas.pop();
      notas.push(nota(aprox, fin - largo, largo, ultima.velocity));
    }
    return notas;
  }

  // ── GOA / PSYTRANCE: el galope es del género, el dibujo es de la canción ────────────────
  function riffDeGalope(aleatorio) {
    const intervalos = [[0, 7], [12, 2.2], [7, 1]];
    const dibujo = [];
    for (let golpe = 0; golpe < 12; golpe += 1) dibujo.push(golpe === 0 ? 0 : elegirConPeso(aleatorio, intervalos));
    const respuesta = dibujo.slice(0, 9).concat([0, 1, 2].map(() => elegirConPeso(aleatorio, intervalos)));
    return { dibujos: [dibujo, respuesta], mudo: Math.floor(aleatorio() * 12) };
  }
  function compasDeGalope(riff, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente) {
    const { nota, saltoOctava, aproxAlCambio, QUINTA } = ayudantes;
    const posicion = ((compasIndex % 4) + 4) % 4;
    const oct = saltoOctava(raiz);
    const notas = [];
    if (energia <= UMBRAL_DE_VALLE) {
      for (let tiempo = 0; tiempo < 4; tiempo += 1) notas.push(nota(tiempo === 3 ? oct : raiz, base + tiempo * 4 + 2, 2, vel - 8));
      return notas;
    }
    const dibujo = riff.dibujos[posicion % 2];
    // El rodillo sin tregua (2026-11-18, carta de darkpsy: «K-B-B-B, 12 notas/compás»; con el hueco daba 11 de mediana).
    const recetaDelBajo = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const sinTregua = Boolean(recetaDelBajo && recetaDelBajo.bajoSinTregua === true);
    for (let golpe = 0; golpe < 12; golpe += 1) {
      if (golpe === riff.mudo && posicion !== 3 && !sinTregua) continue;          // el hueco que respira, siempre el mismo
      const paso = Math.floor(golpe / 3) * 4 + (golpe % 3) + 1;
      const intervalo = dibujo[golpe];
      const altura = intervalo === 12 ? oct : raiz + intervalo;
      notas.push(nota(altura, base + paso, 1, vel - 14 + (golpe % 3) * 5));
    }
    if (posicion === 3 && Number.isFinite(raizSiguiente) && notas.length) {
      const ultima = notas[notas.length - 1];
      notas[notas.length - 1] = nota(aproxAlCambio(raizSiguiente, raiz, oct), ultima.startStep, 1, vel - 6);
    }
    return notas;
  }

  // ── TRANCE: la canción elige su bajista ──────────────────────────────────────────────────
  const BAJISTAS_DE_TRANCE = ['anacrusa', 'corcheas', 'rodante', 'octavas'];
  // El bajista ROTA con el nº de canción (2026-10-03): sorteado, dos canciones seguidas compartían bajista una
  // de cada cuatro veces (`npm run variedad`: trance con el bajo compartido al 64 %).
  // EL CONTRATIEMPO TIENE ESTADOS (2026-11-03, PLAN-DIEZ F8.4, lector bajo-entre-canciones). Los bajistas de
  // corcheas y de octavas eran UNA figura fija —[2,6,10,14] en raíz, o raíz-octava—, y era la célula que se repetía
  // entre canciones: trance 31 % de células de dos compases compartidas, con el contratiempo plano en todas las
  // parejas. Un bajista de trance no cambia de idioma de una canción a otra, cambia de DIBUJO dentro de él: dónde
  // pone la octava, dónde la quinta, si el segundo compás contesta, si liga, si empuja al bombo con la semicorchea
  // de antes, y cómo gira al final de la frase. La canción elige su dibujo (A) y su respuesta (B) de su vocabulario
  // y los mantiene: identidad, no dado por compás. El primer contratiempo es SIEMPRE la raíz —el bajo sigue atado a
  // la tónica y al bombo (el contratiempo es el hueco del bombo)—.
  // Papeles por contratiempo (pasos 2, 6, 10, 14): r raíz · o octava · q quinta.
  const DIBUJOS_DE_CONTRATIEMPO = {
    corcheas: [['r', 'r', 'r', 'r'], ['r', 'r', 'q', 'r'], ['r', 'r', 'r', 'o'], ['r', 'q', 'r', 'r'], ['r', 'r', 'o', 'q']],
    octavas: [['r', 'o', 'r', 'o'], ['r', 'o', 'o', 'r'], ['r', 'r', 'o', 'o'], ['r', 'o', 'q', 'o'], ['r', 'o', 'r', 'q']],
  };
  function riffDeTrance(aleatorio, contador) {
    const bajista = BAJISTAS_DE_TRANCE[contador % BAJISTAS_DE_TRANCE.length];
    const dibujos = DIBUJOS_DE_CONTRATIEMPO[bajista] || DIBUJOS_DE_CONTRATIEMPO.corcheas;
    const dibujoA = Math.floor(aleatorio() * dibujos.length);
    // La respuesta es OTRO dibujo del mismo bajista: el segundo compás contesta al primero.
    const dibujoB = (dibujoA + 1 + Math.floor(aleatorio() * (dibujos.length - 1))) % dibujos.length;
    return {
      bajista, galope: riffDeGalope(aleatorio),
      dibujoA: dibujos[dibujoA], dibujoB: dibujos[dibujoB],
      ligado: aleatorio() < 0.4,          // contratiempo de tres pasos: el bajo que canta en vez de picar
      empujon: aleatorio() < 0.5,         // la semicorchea que empuja al bombo del compás siguiente
      giro: ['aproximacion', 'quinta', 'octava'][Math.floor(aleatorio() * 3)],   // cómo anuncia el 4.º compás el acorde siguiente
    };
  }
  function compasDeTrance(riff, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente) {
    const { nota, saltoOctava, aproxAlCambio, QUINTA } = ayudantes;
    if (riff.bajista === 'anacrusa') return null;                    // el de siempre (bass-idiomas-club)
    if (riff.bajista === 'rodante') return compasDeGalope(riff.galope, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente);
    if (energia <= UMBRAL_DE_VALLE) return null;
    const oct = saltoOctava(raiz);
    const alturaDe = { r: raiz, o: oct, q: raiz + QUINTA };
    const enFrase = ((compasIndex % 4) + 4) % 4;
    const dibujo = enFrase % 2 === 0 ? riff.dibujoA : riff.dibujoB;
    const notas = [2, 6, 10, 14].map((paso, indice) => nota(alturaDe[dibujo[indice]], base + paso, riff.ligado ? 3 : 2, vel - (indice === 0 ? 0 : 6)));
    // El 4.º compás de la frase gira hacia el acorde que viene: el último contratiempo anuncia el cambio.
    const cambia = Number.isFinite(raizSiguiente) && raizSiguiente !== raiz;
    if (enFrase === 3) {
      const giro = riff.giro === 'aproximacion' && cambia ? aproxAlCambio(raizSiguiente, raiz, oct)
        : (riff.giro === 'quinta' ? raiz + QUINTA : oct);
      notas[3] = nota(giro, base + 14, 2, vel - 4);
    } else if (riff.empujon) {
      notas[3] = nota(alturaDe[dibujo[3]], base + 14, 1, vel - 6);   // corta para dejar sitio al empujón
      notas.push(nota(raiz, base + 15, 1, vel - 12));   // la semicorchea antes del bombo: empuja sin taparlo
    }
    return notas;
  }

  // ── HOUSE, DEEP, TECH HOUSE Y MINIMAL: la canción elige su bajista (2026-10-03) ─────────────
  // El usuario: "¿es posible que suenen todas las canciones parecidas?… en minimal por ejemplo". `npm run
  // variedad` (5 canciones): bajo compartido minimal 87 %, deephouse 87 %, house 73 %, techhouse 70 %. Cada
  // uno tenía UN bajista en bass-idiomas-club, variado solo por la posición en la frase. En club el bajo ES
  // el género (el eval lo da por informativo), así que aquí no entra el bajo de otro estilo: entran las
  // otras maneras de tocar ESE estilo. `null` = el bajista de siempre (bass-idiomas-club), que sigue en la
  // rueda. Rotan con el nº de canción: dos canciones seguidas del género nunca llevan el mismo.
  // [paso, papel, duración, desvío de velocity]: r raíz · o octava · q quinta · s séptima menor.
  const BAJISTAS_DE_CLUB = {
    house: [
      null,                                                                                   // el rebote raíz-octava
      [[2, 'r', 2, 0], [6, 'r', 2, -6], [10, 'r', 2, -4], [14, 'o', 2, -8]],                    // el contratiempo de garaje
      [[0, 'r', 1, 0], [2, 'o', 1, -10], [4, 'r', 1, -2], [6, 'o', 1, -10], [8, 'r', 1, -2], [10, 'o', 1, -10], [12, 'r', 1, -4], [14, 'o', 1, -10]],   // octavas de disco
      [[0, 'r', 2, 0], [3, 'o', 1, -10], [7, 'r', 2, -4], [10, 'r', 1, -8], [12, 'q', 2, -6], [14, 'r', 2, -6]],   // la síncopa de Chicago (jackin)
    ],
    deephouse: [
      null,                                                                                   // el sub largo con la séptima
      [[2, 'r', 3, 0], [6, 'r', 2, -8], [10, 's', 3, -4], [14, 'r', 2, -10]],                   // contratiempo largo
      [[0, 'r', 3, 0], [7, 'q', 3, -6], [10, 'r', 4, -4], [15, 'o', 1, -14]],                   // síncopa suave
    ],
    techhouse: [
      null,                                                                                   // la síncopa picada
      [[2, 'r', 1, 0], [3, 'r', 1, -12], [6, 'r', 1, -4], [10, 'r', 1, -2], [11, 'o', 1, -12], [14, 'r', 2, -4]],   // offbeat con semicorchea
      [[0, 'r', 1, 0], [2, 'r', 1, -6], [3, 'o', 1, -12], [8, 'r', 1, -2], [10, 'r', 1, -6], [11, 'o', 1, -12], [14, 'r', 2, -4]],   // el galope corto
    ],
    minimal: [
      null,                                                                                   // nave vacía: el 1 y el 3
      [[0, 'r', 1, 0], [7, 'r', 1, -10], [10, 'r', 2, -6]],                                      // puntillista
      [[3, 'r', 1, -4], [6, 'r', 2, 0], [11, 'o', 1, -12], [14, 'r', 1, -8]],                    // el loop a destiempo
    ],
  };
  // ── LOS DUROS: hardtechno, gabber, industrial (2026-10-03, tarde; el usuario: «dales») ─────────────────
  // Los tres caían al MISMO rodante de trance (tres semicorcheas tras cada bombo, con la b2 de picante):
  // bajo compartido 81 % hardtechno, 77 % gabber, 65 % industrial. Ahora la canción elige un bajista duro
  // de su estilo; `null` = el rodante de siempre, que sigue en la rueda. `b` = la b2 frigia (la amenaza).
  // (Su knob propio, BAJISTAS_DUROS, se inlineó el 2026-10-24.)
  const BAJISTAS_DUROS = {
    hardtechno: [
      null,                                                                                   // el rodante
      [[1, 'r', 1, -4], [2, 'r', 2, -14], [5, 'r', 1, -4], [6, 'r', 2, -14], [9, 'r', 1, -4], [10, 'r', 2, -14], [13, 'r', 1, -4], [14, 'o', 2, -12]],   // el rumble: la cola del bombo que retumba
      [[2, 'r', 1, 0], [3, 'r', 1, -10], [6, 'r', 1, -2], [7, 'b', 1, -10], [10, 'r', 1, 0], [11, 'r', 1, -10], [14, 'r', 1, -2], [15, 'o', 1, -8]],   // schranz: corchea a contratiempo con su eco
      [[2, 'r', 2, 0], [6, 'r', 2, -4], [10, 'b', 2, -6], [14, 'r', 2, -4]],                       // la marcha: seco, con la b2 en el tercero
    ],
    gabber: [
      null,                                                                                   // el rodante con picante
      [[0, 'r', 3, 0], [4, 'r', 3, -4], [8, 'r', 3, -2], [12, 'r', 3, -4]],                       // kick-bass: el grave ES el bombo saturado, con cola
      [[0, 'r', 2, 0], [3, 'r', 1, -8], [4, 'r', 2, -2], [7, 'r', 1, -8], [8, 'r', 2, 0], [11, 'b', 1, -8], [12, 'r', 2, -2], [15, 'o', 1, -8]],   // el galope de uptempo
      [[2, 'r', 1, 0], [3, 'o', 1, -14], [6, 'r', 1, -2], [10, 'r', 1, 0], [11, 'o', 1, -14], [14, 'r', 1, -2]],   // martillo a contratiempo
    ],
    industrial: [
      null,                                                                                   // el rodante con la b2
      [[0, 'r', 1, 0], [2, 'r', 1, -8], [3, 'r', 1, -4], [4, 'r', 1, -2], [6, 'r', 1, -8], [7, 'r', 1, -4], [8, 'r', 1, 0], [10, 'r', 1, -8], [11, 'b', 1, -4], [12, 'r', 1, -2], [14, 'r', 1, -8], [15, 'r', 1, -4]],   // el galope industrial (EBM alemana de los 80)
      [[0, 'r', 1, 0], [2, 'r', 1, -6], [4, 'r', 1, -2], [6, 'o', 1, -8], [8, 'r', 1, 0], [10, 'r', 1, -6], [12, 'r', 1, -2], [14, 'o', 1, -8]],   // EBM: corcheas que marchan, octava en el contratiempo
      [[0, 'r', 3, 0], [4, 'r', 1, -10], [6, 'b', 2, -6], [8, 'r', 3, -2], [12, 'r', 1, -10], [14, 'q', 2, -6]],   // marcial
    ],
  };
  // LA FIGURA DE LA CARA, TOCADA POR ESTA CANCIÓN (2026-10-30): la variación vive en variacion-de-la-figura.js, que se
  // carga después y se cuelga de este mismo namespace. Se pide al escribir el riff (en tiempo de canción, no de carga).
  const figurasDeLaCancion = (figura, aleatorio, permitidos) => ((window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.figurasDeLaCancion === 'function')
    ? window.RiffDeBajoDeCancion.figurasDeLaCancion(figura, aleatorio, permitidos) : null);
  function riffDeClub(genero) {
    const lista = BAJISTAS_DE_CLUB[genero] || BAJISTAS_DUROS[genero];
    return (aleatorio, contador) => {
      const figura = lista[contador % lista.length];
      return { figura, figuras: figurasDeLaCancion(figura, aleatorio), conVuelta: GENEROS_CON_VUELTA.has(genero) };
    };
  }
  // LA VUELTA DEL BAJO (2026-12-05): pasada la mitad de la canción, house y deep house tocan la pareja de figuras con
  // un gesto más (variacion-de-la-figura.js). Solo donde se midió el bajo sin estrenar nada en toda la segunda mitad.
  const GENEROS_CON_VUELTA = new Set(['house', 'deephouse']);
  function estaEnLaSegundaMitad(compasAbsoluto) {
    try {
      const pasosPorCompas = Number(window.STEPS);
      if (!(pasosPorCompas > 0)) return false;
      const contexto = window.getArrangementContextForStep?.(compasAbsoluto * pasosPorCompas);
      const compasesDeLaCancion = Number(contexto?.plan?.totalBars);
      return compasesDeLaCancion > 0 && Number(contexto.currentBar) >= compasesDeLaCancion / 2;
    } catch (e) { window.RedDeFallos?.avisar(e, 'estaEnLaSegundaMitad'); return false; }
  }
  function compasDeClub(riff, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente) {
    if (!riff.figura || (energia <= UMBRAL_DE_VALLE && !riff.tambienEnElValle)) return null;      // el de siempre, y su valle
    const { nota, saltoOctava, aproxAlCambio, QUINTA } = ayudantes;
    const posicion = ((compasIndex % 4) + 4) % 4;
    const quinta = raiz + QUINTA;
    // La «s» es la nota de color del sub, y sale de la escala de la cara (11-10: en deephouse/lounge, mayor, el
    // «contratiempo largo» ponía la ♭7 fija contra la 7.ª mayor del pad; misma regla que el sub largo de deep).
    const notaDeColor = window.BassIdiomasClub?.notaDeColorEnLaEscala ? window.BassIdiomasClub.notaDeColorEnLaEscala(raiz, quinta) : raiz + 10;
    const alturaDe = { r: raiz, o: saltoOctava(raiz), q: quinta, g: quinta - 12, s: notaDeColor, b: window.BassIdiomasClub?.punaladaDelBajoEnLaEscala?.(raiz) ?? (raiz + 1) /* 12-25: fuera de frigio, la subtónica (bajo-sobre-el-vamp.js) */ };   // g: la quinta POR DEBAJO de la raíz (el sub de dub no sube)
    const parejaDeFiguras = (riff.conVuelta && riff.figuras?.deLaVuelta && estaEnLaSegundaMitad(compasIndex)) ? riff.figuras.deLaVuelta : riff.figuras;
    const figuraDeLaPareja = (Array.isArray(parejaDeFiguras) && parejaDeFiguras.length) ? parejaDeFiguras[((compasIndex % 2) + 2) % 2] : riff.figura;
    const relleno = window.RiffDeBajoDeCancion?.rellenoDelCompas?.(riff, compasIndex) || null;   // variacion-de-la-figura.js
    // La figura llega como mucho al paso 8: con la carrera, 5 + 3 = 8 ataques, el techo de la carta (6-8).
    const desdeElRelleno = relleno ? Math.min(relleno[0][0], 10) : 16;
    const figuraDelCompas = relleno ? [...figuraDeLaPareja.filter(([paso]) => paso < desdeElRelleno), ...relleno] : figuraDeLaPareja;
    const notas = figuraDelCompas.map(([paso, papel, dur, desvio]) => nota(alturaDe[papel], base + paso, dur, Math.max(48, vel + desvio)));
    if (posicion === 3 && Number.isFinite(raizSiguiente) && notas.length > 1) {
      const ultima = notas[notas.length - 1];
      notas[notas.length - 1] = nota(aproxAlCambio(raizSiguiente, raiz, quinta), ultima.startStep, ultima.durationSteps, ultima.velocity);
    }
    return notas;
  }

  // ── PESADO: el riff que ES la canción (2026-09-25, la cara de riff pesado del art-pop) ────────
  // No lo pide un género sino una CARA (`riffDeBajo: 'pesado'`). Dos compases de notas largas y
  // saturadas que se mueven por semitono y tritono alrededor de la raíz, repetidos sin tregua de
  // principio a fin: la canción no desarrolla el bajo, lo IMPONE. Por eso no hay giro de frase ni
  // respuesta reescrita como en acid — cambiar el riff a mitad sería perder la canción.
  // [paso, intervalo, duración, desvío de velocity]. Vocabulario propio, no transcripción.
  const CELDAS_PESADAS = [
    [[0, 0, 6, 0], [6, 0, 2, -14], [8, 3, 4, -6], [12, 1, 4, -8]],        // raíz que insiste, sube a la b3 y cae a la b2
    [[0, 0, 8, 0], [10, -2, 2, -12], [12, 0, 4, -6]],                     // la raíz tenida y el tirón desde abajo
    [[0, 0, 3, 0], [3, 0, 3, -10], [6, 0, 2, -14], [8, 5, 4, -4], [12, 6, 4, -8]],   // martillo y subida al tritono
    [[0, 0, 12, 0], [12, -1, 4, -10]],                                    // el pedal que ruge y la sensible por debajo
    [[0, 7, 4, -2], [4, 6, 4, -6], [8, 5, 4, -8], [12, 3, 4, -10]],        // la bajada cromática desde la quinta
    [[0, 0, 4, 0], [6, 1, 2, -10], [8, 0, 6, -4], [14, -2, 2, -12]],       // raíz, roce de b2 y vuelta
  ];
  function riffPesado(aleatorio) {
    const disponibles = CELDAS_PESADAS.map((_, indice) => indice);
    const primera = disponibles.splice(Math.floor(aleatorio() * disponibles.length), 1)[0];
    const segunda = disponibles[Math.floor(aleatorio() * disponibles.length)];
    return { figuras: [CELDAS_PESADAS[primera], CELDAS_PESADAS[segunda]] };
  }
  function compasPesado(riff, ayudantes, raiz, base, vel, energia, compasIndex) {
    const { nota } = ayudantes;
    // En el valle el riff no desaparece: queda su primera nota, larga — la amenaza sigue ahí.
    if (energia <= UMBRAL_DE_VALLE) return [nota(raiz, base, 14, vel - 10)];
    const figura = riff.figuras[((compasIndex % 2) + 2) % 2];
    return figura.map(([paso, intervalo, dur, desvio]) => nota(raiz + intervalo, base + paso, dur, Math.max(50, vel + desvio)));
  }

  // ── CROSSOVER y TRIBAL: el riff que toca la BANDA entera (2026-10-29, el usuario: «me gusta mucho la caña de
  // [crossover y thrash]… ¿podemos tener en cuenta los estilos metaleros y punks sin romper lo que tenemos?»). En el
  // crossover el riff de guitarra ES la canción y el bajo lo dobla al unísono; aquí lo escribe la cara una vez y lo
  // toca el bajo (este módulo) y la guitarra (guitarra-del-riff.js, por encima del bajo, en quintas).
  // [paso, intervalo, duración, desvío de velocity]. Vocabulario propio, no transcripción.
  // TRIBAL (fusión raíz-tribal): la raíz que insiste, el roce de b2 y b5 y HUECOS para los tambores. Hasta el 2026-12-27 eran
  // tres celdas de verso y tres de estribillo escritas a mano; ahora cada canción compone las suyas con esas mismas reglas:
  //   · el compás se parte en grupos de 2, 3 y 4, y no todos llevan nota: ahí respira;
  //   · abre en la raíz y vuelve a ella más de la mitad de las veces; el color es b2, b3, 4.ª, b5 o b7 por debajo;
  //   · la última nota del compás tira hacia la raíz que viene: b2 o b7.
  const PASOS_DEL_TRIBAL = 16;
  const COLORES_TRIBALES = [1, 1, 3, 5, 6, -2];
  function celdaTribal(aleatorio, delEstribillo) {
    const largos = delEstribillo ? [2, 4, 4, 6] : [2, 2, 3, 3, 4];
    const golpes = [];
    let paso = 0;
    while (paso < PASOS_DEL_TRIBAL) {
      const quedan = PASOS_DEL_TRIBAL - paso;
      const posibles = largos.filter((largo) => largo === quedan || quedan - largo >= 2);
      const largo = posibles.length ? posibles[Math.floor(aleatorio() * posibles.length)] : quedan;
      const respira = paso > 0 && aleatorio() < (delEstribillo ? 0.12 : 0.22);
      if (!respira) {
        const intervalo = paso === 0 || aleatorio() < 0.58 ? 0 : COLORES_TRIBALES[Math.floor(aleatorio() * COLORES_TRIBALES.length)];
        golpes.push([paso, intervalo, largo, paso === 0 ? (delEstribillo ? 2 : 0) : (paso % 4 === 0 ? -4 : -8)]);
      }
      paso += largo;
    }
    const ultima = golpes[golpes.length - 1];
    if (golpes.length > 2 && ultima[0] >= 10) ultima[1] = aleatorio() < 0.6 ? 1 : -2;
    return golpes;
  }
  function tresCeldasTribales(aleatorio, delEstribillo) {
    const celdas = [];
    for (let intento = 0; celdas.length < 3 && intento < 24; intento += 1) {
      const celda = celdaTribal(aleatorio, delEstribillo);
      const conColor = celda.some(([, intervalo]) => intervalo !== 0);
      const esNueva = !celdas.some((otra) => JSON.stringify(otra) === JSON.stringify(celda));
      if (celda.length >= 3 && conColor && esNueva) celdas.push(celda);
    }
    while (celdas.length < 3) celdas.push([[0, 0, 4, 0], [6, 0, 2, -8], [8, 1, 4, -4]]);
    return celdas;
  }
  function dosCeldas(aleatorio, celdas) {
    const disponibles = celdas.map((_, indice) => indice);
    const primera = disponibles.splice(Math.floor(aleatorio() * disponibles.length), 1)[0];
    const segunda = disponibles[Math.floor(aleatorio() * disponibles.length)];
    return { figuras: [celdas[primera], celdas[segunda]] };
  }
  // El de crossover lo escribe un generador aparte (riffs-de-crossover.js), que se engancha después de este archivo.
  const riffCrossover = (aleatorio) => window.RiffDeBajoDeCancion.escribirRiffDeBanda(aleatorio);
  // EL PICO DE LA TRIBU (2026-12-04, juez de caras: «el pico no estrena ni una figura de sus 32»). El riff tiene frase de
  // ocho, pasadas que reparten las celdas de otra manera y un ESTRIBILLO propio, de notas más abiertas.
  function riffTribal(aleatorio) {
    const [primera, segunda, tercera] = tresCeldasTribales(aleatorio, false);
    const [firme, respuesta, salida] = tresCeldasTribales(aleatorio, true);
    const frase = [primera, primera, segunda, primera, primera, primera, segunda, tercera];
    const fraseDelEstribillo = [firme, firme, respuesta, firme, firme, firme, respuesta, salida];
    return {
      figuras: [primera, segunda], frase, fraseDelEstribillo,
      pasadasDelVerso: [frase, [primera, primera, segunda, tercera, primera, primera, segunda, tercera], [segunda, segunda, primera, segunda, segunda, segunda, primera, tercera]],
      pasadasDelEstribillo: [fraseDelEstribillo, [respuesta, respuesta, firme, respuesta, firme, firme, respuesta, salida]], frasesDelFinal: window.RiffDeBajoDeCancion.frasesDelFinal(firme, respuesta, salida, primera),   // variacion-de-la-figura.js
    };
  }
  // LA FRASE SE CUENTA DESDE LA CANCIÓN (10-29 noche): con el compás absoluto, una canción que arranca en el compás 3
  // (medido en el arnés) llevaba el AAAB y el stop desplazados de las secciones — el stop caía justo cuando entraba la
  // banda. El compás de la canción (currentBar del arreglo) alinea las frases con la forma, que va de ocho en ocho.
  function compasEnLaCancion(compasAbsoluto) {
    try {
      const deLaCancion = Number(window.getArrangementContextForStep?.(compasAbsoluto * (window.STEPS || 16))?.currentBar);
      return Number.isFinite(deLaCancion) ? deLaCancion : compasAbsoluto;
    } catch (e) { window.RedDeFallos?.avisar(e, 'compasEnLaCancion'); return compasAbsoluto; }
  }
  // `cuandoGira`: el compás de la frase de cuatro en que suena la figura B (crossover AAAB → 3; tribal AABA → 2).
  // `paradaAlFinal`: el último compás de cada frase de ocho corta en seco a mitad (el «stop» del crossover: toda la banda
  // calla dos tiempos y vuelve con el bombo). Medido 10-29: sin silencios el riff era un muro, crest 8 frente a 12.
  // LA PARED (2026-11-05, el usuario grabó la intro de una referencia de metal: «así tiene que sonar nuestro metal»).
  // Medida contra nuestra rítmica sola: la suya está plana, −4/−5 dB en cada semicorchea del compás; la nuestra sube y
  // baja 6 dB dentro de cada compás (crest 17 frente a 9,6) porque las notas del riff, de 1-2 pasos, mueren antes del
  // golpe siguiente. El muro no lo hace el máster (ya se intentó: «crest 8, aplastado»): lo hacen las notas que ligan
  // hasta el golpe siguiente. Con `pared`, cada nota del riff (no el pedal muteado, que es corto a propósito) dura hasta
  // el siguiente ataque, con tope de un tiempo; la rítmica y el bajo pasan por aquí, así que ligan los dos.
  const TOPE_DE_LA_PARED = 4;
  const DESVIO_DEL_PEDAL_MUTEADO = -20;
  // El tope lo puede pedir el riff (2026-11-12): el doom deja sonar cada nota hasta el golpe siguiente, sin tope de un
  // tiempo (carta de idioma: «notas de guitarra muy largas y graves»; con el de 4 pasos, 2 % de notas largas).
  function ligarHastaElSiguiente(golpes, tope = TOPE_DE_LA_PARED) {
    const orden = golpes.slice().sort((a, b) => a[0] - b[0]);
    return orden.map((golpe, indice) => {
      const [paso, intervalo, dur, desvio, gesto] = golpe;
      if (desvio <= DESVIO_DEL_PEDAL_MUTEADO || (gesto && gesto.muteada)) return golpe;
      const siguiente = indice + 1 < orden.length ? orden[indice + 1][0] : 16;
      const ligada = Math.min(tope, Math.max(dur, siguiente - paso));
      return gesto ? [paso, intervalo, ligada, desvio, gesto] : [paso, intervalo, ligada, desvio];
    });
  }
  function compasDeBanda(cuandoGira, paradaAlFinal = false, pared = false) {
    return function (riff, ayudantes, raiz, base, vel, energia, compasIndex) {
      const { nota } = ayudantes;
      // El golpe final de la banda (guitarra-del-riff.js, crossover): la raíz en el uno con todos. Mientras la guitarra
      // toca sola el bajo se escribe igual y calla AL SONAR (track-step-trigger), solo si la guitarra se oye de verdad.
      const forma = !ayudantes.esLaGuitarra && window.RiffDeBajoDeCancion && window.RiffDeBajoDeCancion.forma;
      if (forma && forma.golpeFinal(compasIndex)) return [nota(raiz, base, 8, vel + 4)];
      // En el valle queda el golpe de la raíz, largo: la banda aguanta y el riff vuelve.
      if (energia <= UMBRAL_DE_VALLE) return [nota(raiz, base, 8, vel - 8)];
      const enLaCancion = compasEnLaCancion(compasIndex);
      const cierre = riff.cierre && window.RiffDeBajoDeCancion?.forma?.cierre?.(compasIndex);
      if (cierre) {
        // De casi un susurro a la explosión: el riff no cambia de nota, crece.
        const fuerza = vel - CIERRE_EMPIEZA_BAJO + CIERRE_ACABA_ARRIBA * cierre.avance;
        return riff.cierre[cierre.compas % 2].map(([paso, intervalo, dur, desvio]) => nota(raiz + intervalo, base + paso, dur, Math.max(40, Math.min(127, Math.round(fuerza + desvio)))));
      }
      const empuja = riff.fraseDelEstribillo && window.RiffDeBajoDeCancion.forma?.bandaEmpuja?.(compasIndex * (window.STEPS || 16));
      const pasadas = empuja ? riff.pasadasDelEstribillo : riff.pasadasDelVerso;
      const pasada = Math.max(0, Math.floor(enLaCancion / 32));
      const frase = (empuja && riff.frasesDelFinal?.[(window.SeccionQueVuelve?.ultimaVuelta?.tramo?.(compasIndex, true) || 0) - 1]) || (pasadas ? pasadas[pasada % pasadas.length] : (empuja ? riff.fraseDelEstribillo : riff.frase));
      // A MEDIO TIEMPO (11-01, electro-rage, «muy acelerado»): el riff está escrito para 86-106; a 145 cada compás suyo ocupa dos.
      // …y en el breakdown de metal (guitarra-del-riff.js → breakPesado): toda la banda a medio tiempo, que es el peso.
      const medioTiempo = Boolean(window.getActiveSongRecipe?.()?.riffAMedioTiempo) || Boolean(window.RiffDeBajoDeCancion?.forma?.breakPesado?.(compasIndex));
      const compasDelRiff = medioTiempo ? Math.floor(enLaCancion / 2) : enLaCancion;
      const figura = frase ? frase[((compasDelRiff % frase.length) + frase.length) % frase.length]
        : riff.figuras[(((enLaCancion % 4) + 4) % 4) === cuandoGira ? 1 : 0];
      const cada = riff.paradaCada ?? 8;
      const parada = paradaAlFinal && cada > 0 && (((enLaCancion % cada) + cada) % cada) === cada - 1;
      // Conversación (solista-de-metal.js): mientras la solista habla, el bajo se queda en la raíz y le deja sitio; cuando calla, se suelta.
      const solistaHabla = riff.bajistaSinSolista !== undefined && !ayudantes.esLaGuitarra ? window.RiffDeBajoDeCancion.solistaHabla?.(compasIndex) : undefined;
      // EN EL COMPÁS DE PEDAL EL BAJO SE QUEDA EN SU NOTA (2026-12-28, censo de metal). El pedal armónico (pedal-armonico.js)
      // le cambia la raíz al bajo —tónica o dominante— y la guitarra sigue en la del acorde. Con el bajista de raíz eso es un
      // pedal; con el que dobla o contesta, el riff entero salía transportado a la nota del pedal y sonaba en paralelo al
      // de la guitarra, a un semitono, un tono o una tercera (power: 13 de 142 compases; groove: 5 de 88; `afinacion` no lo
      // ve, porque el riff transportado cae en la escala). Un pedal es UNA nota que aguanta: en ese compás, el ritmo del
      // riff sobre la nota del pedal, que es lo que ya hacía el bajista de raíz. Los bajistas que ya tocan una sola nota
      // (raíz, corcheas de raíz, octavas) siguen con su figura: medido en rock «hard-rock», cuyo bajista va a corcheas.
      const bajistaDeLaCancion = solistaHabla ? 'raiz' : (solistaHabla === false && riff.bajista === 'raiz' && riff.bajistaSinSolista) || riff.bajista;
      const bajistaQueMueveElRiff = Boolean(bajistaDeLaCancion) && !['raiz', 'corcheas', 'octavas'].includes(bajistaDeLaCancion);
      const bajistaDelCompas = ayudantes.enPedal && bajistaQueMueveElRiff ? 'raiz' : bajistaDeLaCancion;
      // El gesto de guitarra (riffs-de-rock.js: muteada, bend, doble cuerda) no es del bajo: la muteada ni la toca.
      const figuraDeLaPista = ayudantes.esLaGuitarra ? figura : figura.filter((golpe) => !(golpe[4] && golpe[4].muteada));
      const delBajo = bajistaDelCompas && !ayudantes.esLaGuitarra
        ? window.RiffDeBajoDeCancion.fraseoDelBajista(figuraDeLaPista, bajistaDelCompas, ((enLaCancion % 8) + 8) % 8, riff.vueltaDelBajo) : figuraDeLaPista;
      const mitadDelRiff = (((enLaCancion % 2) + 2) % 2) * 8;
      const delCompas = medioTiempo
        ? delBajo.filter(([paso]) => paso >= mitadDelRiff && paso < mitadDelRiff + 8).map(([paso, intervalo, dur, desvio]) => [(paso - mitadDelRiff) * 2, intervalo, Math.min(dur * 2, 16 - (paso - mitadDelRiff) * 2), desvio])
        : delBajo;
      const sinParada = parada ? delCompas.filter(([paso]) => paso < 8) : delCompas;
      const golpes = pared ? ligarHastaElSiguiente(sinParada, pared === true ? TOPE_DE_LA_PARED : Number(pared)) : sinParada;
      return golpes.map(([paso, intervalo, dur, desvio, gesto]) => {
        const golpe = nota(raiz + intervalo, base + paso, parada ? Math.min(dur, 8 - paso) : dur, Math.max(ayudantes.esLaGuitarra && gesto ? 30 : 50, vel + desvio));
        return ayudantes.esLaGuitarra && gesto ? { ...golpe, gestoDelRiff: gesto } : golpe;
      });
    };
  }

  const CIERRE_EMPIEZA_BAJO = 40;
  const CIERRE_ACABA_ARRIBA = 62;

  // Riffs que pide la CARA, no el género (receta.riffDeBajo).
  // LOS BAJISTAS DE LAS CARAS DE HOUSE (10-30, cartas de idioma). La rueda de BAJISTAS_DE_CLUB va por número de canción,
  // así que jackin podía sonar con las octavas de disco y disco-house con el contratiempo de garaje: medido, 0 % de
  // compases con octavas en disco-house y 0 % de ataques a contratiempo de semicorchea en jackin. Las caras con un bajo
  // de idioma propio lo piden con `riffDeBajo`; las demás (deep, classic, peak, melodic) siguen en la rueda.
  //   · disco-octavas: raíz en el bombo y octava en la corchea siguiente (disco-funk; necesita bajoEnElBombo).
  //   · chicago: la síncopa del jackin de Chicago, con semicorcheas a contratiempo y notas cortas.
  //   · bajo-tocado: el eléctrico del soulful de Nueva York, con quintas de paso en las semicorcheas antes del golpe.
  //   · rodante-oscuro / rodante-progresivo: el sub que rueda en semicorcheas entre bombos (dark; progresivo de los 90).
  // `tambienEnElValle`: la figura ya es de dos notas tenidas y la cara vive con la energía baja (dubby, 0,80): si en el
  // valle volviera el bajista del género, media canción sonaría con otro bajo.
  const FIGURAS_QUE_SIGUEN_EN_EL_VALLE = new Set(['sub-de-dub']);
  // Una lista de gestos VACÍA es «esta figura no se toca» (el sub de dub): para variarFigura sería «todos los gestos».
  const figuraFija = (figura, permitidos, nombre) => (aleatorio) => {
    const seVaria = !(Array.isArray(permitidos) && !permitidos.length);
    return { figura, figuras: seVaria ? figurasDeLaCancion(figura, aleatorio, permitidos) : null, conVuelta: seVaria, tambienEnElValle: FIGURAS_QUE_SIGUEN_EN_EL_VALLE.has(nombre),
      rellenos: window.RiffDeBajoDeCancion?.rellenosDeFrase?.(nombre, aleatorio) || null };
  };
  // El relleno al final de la frase (disco-octavas) vive en variacion-de-la-figura.js: rellenosDeFrase(nombre, aleatorio).
  // Qué gestos admite cada figura de cara: lo que la carta de su idioma mide no se toca (cartas de house, 10-30).
  //   disco: las octavas en corcheas, 6-8 ataques → una octava débil pasa a quinta, sin sumar notas; chicago: semicorcheas a contratiempo → fantasmas (las suman) y
  //   color; los rodantes: el dibujo rodante ES la cara → solo color (cambian las notas, no el ritmo).
  const GESTOS_DE_LA_FIGURA = {
    'disco-octavas': ['quintaDePaso'],
    chicago: ['fantasma', 'color'],
    'rodante-oscuro': ['color'],
    'rodante-progresivo': ['color'],
    'contratiempo-psy': ['color'],
    'sub-de-dub': [],
  };
  const FIGURAS_DE_CARA_DE_HOUSE = {
    'disco-octavas': BAJISTAS_DE_CLUB.house[2],
    chicago: BAJISTAS_DE_CLUB.house[3],
    'bajo-tocado': [[2, 'r', 2, 0], [5, 'q', 1, -10], [6, 'r', 2, -4], [9, 'o', 1, -10], [10, 'r', 2, -2], [13, 'q', 1, -10], [14, 'r', 2, -6]],
    'rodante-oscuro': [[2, 'r', 1, 0], [3, 'r', 1, -12], [6, 'r', 1, -2], [7, 'r', 1, -12], [10, 'r', 1, 0], [11, 'r', 1, -12], [14, 'r', 1, -2], [15, 'r', 1, -12]],
    'rodante-progresivo': [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].map((paso) => [paso, 'r', 1, paso % 4 === 2 ? 0 : -12]),
    // EL PSY PROGRESIVO VA A CONTRATIEMPO (2026-11-03, referencia medida: `..X...X...X...X.` a 130). Con el galope de full-on
    // la cara progressive de psytrance sonaba a full-on más lento; el contratiempo es lo que la hace respirar.
    'contratiempo-psy': [2, 6, 10, 14].map((paso) => [paso, 'r', 2, 0]),
    // EL SUB DEL DUB-HOUSE (2026-12-05, juez de caras: deephouse:dubby al 50 %, con el 67 % del bajo en su registro y un
    // 23 % de notas largas). Su carta pide un sub «muy grave y largo» y la rueda del género le daba el contratiempo
    // largo con la nota de color una octava arriba. Dos notas tenidas que dejan sitio al eco del órgano y la quinta
    // de cierre por DEBAJO de la raíz.
    'sub-de-dub': [[0, 'r', 7, 0], [8, 'r', 5, -4], [13, 'g', 3, -10]],
  };
  // La máquina se carga después que este archivo: se envuelve al primer compás.
  let compasEnvuelto = null;
  function compasDeLaRabia(...datos) {
    if (!compasEnvuelto) {
      const compasDelRiff = compasDeBanda(3, true);
      compasEnvuelto = window.MaquinaDeLaRabia ? window.MaquinaDeLaRabia.conPalabras(compasDelRiff) : compasDelRiff;
    }
    return compasEnvuelto(...datos);
  }
  const ESCRITORES_DE_CARA = {
    ...Object.fromEntries(Object.entries(FIGURAS_DE_CARA_DE_HOUSE).map(([nombre, figura]) => [nombre, { riff: figuraFija(figura, GESTOS_DE_LA_FIGURA[nombre], nombre), compas: compasDeClub }])),
    pesado: { riff: riffPesado, compas: compasPesado },
    crossover: { riff: riffCrossover, compas: compasDeBanda(3, true) },
    // Sobre la segunda menor, los colores del bajo se quedan en el modo de la canción (maquina-de-la-tribu.js).
    tribal: { riff: riffTribal, compas: (riff, ayudantes, raiz, ...resto) => compasDeBanda(2)(riff, ayudantes, raiz, ...resto).map((golpe) => ({ ...golpe, pitch: window.MaquinaDeLaTribu?.enElModoDeLaCancion?.(golpe.pitch, raiz) ?? golpe.pitch })) },
    // El riff de crossover en un bajo que gruñe (2026-12-28): maquina-de-la-rabia.js le quita la púa, lo liga y le pone palabras.
    rabia: { riff: riffCrossover, compas: (...datos) => compasDeLaRabia(...datos) },
  };

  const ESCRITORES = {
    acid: { riff: riffDeAcid, compas: compasDeAcid },
    drumandbass: { riff: riffDeReese, compas: compasDeReese },
    dnb: { riff: riffDeReese, compas: compasDeReese },
    goa: { riff: riffDeGalope, compas: compasDeGalope },
    psytrance: { riff: riffDeGalope, compas: compasDeGalope },
    trance: { riff: riffDeTrance, compas: compasDeTrance },
    house: { riff: riffDeClub('house'), compas: compasDeClub },
    deephouse: { riff: riffDeClub('deephouse'), compas: compasDeClub },
    techhouse: { riff: riffDeClub('techhouse'), compas: compasDeClub },
    minimal: { riff: riffDeClub('minimal'), compas: compasDeClub },
    hardtechno: { riff: riffDeClub('hardtechno'), compas: compasDeClub },
    gabber: { riff: riffDeClub('gabber'), compas: compasDeClub },
    industrial: { riff: riffDeClub('industrial'), compas: compasDeClub },
  };

  let cache = { clave: null, riff: null };
  function riffDeLaCancion(genero, escritor) {
    const contador = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const elEscritor = escritor || ESCRITORES[genero];
    const clave = genero + '|' + contador + '|' + (escritor ? 'cara' : 'genero');
    if (cache.clave !== clave) {
      const { mulberry32, hashSeed } = azar();
      cache = { clave, riff: elEscritor.riff(mulberry32(hashSeed(genero, contador, 'riff-de-bajo')), contador) };
    }
    return cache.riff;
  }

  function escritorDeLaCara(genero) {
    if (typeof window.getActiveSongRecipe !== 'function') return null;
    const receta = window.getActiveSongRecipe();
    if (!receta || !receta.riffDeBajo || String(receta.genre || '').toLowerCase() !== genero) return null;
    return ESCRITORES_DE_CARA[receta.riffDeBajo] || null;
  }

  /**
   * Las notas de este compás del riff de la canción, o null si ni este género ni su cara lo llevan (o el
   * escritor cede al generador de siempre). Mismo contrato que los generarCompas* del generador.
   */
  function compas(genero, ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente) {
    if (window.RIFF_DE_BAJO_DE_CANCION === false) return null;
    const clave = String(genero || '').toLowerCase();
    const cierre = window.RiffDeBajoDeCancion.cierreDeLaUltimaVuelta?.(clave, ayudantes, raiz, base, vel, compasIndex, raizSiguiente); if (cierre) return cierre;
    const deLaCara = escritorDeLaCara(clave);
    if ((!deLaCara && (!GENEROS.test(clave) || !ESCRITORES[clave])) || !azar() || typeof azar().mulberry32 !== 'function') return null;
    const escritor = deLaCara || ESCRITORES[clave];
    const notas = escritor.compas(riffDeLaCancion(clave, deLaCara), ayudantes, raiz, base, vel, energia, compasIndex, raizSiguiente);
    return Array.isArray(notas) && notas.length ? (window.RiffDeBajoDeCancion.enElSubDeSuCara?.(notas, raiz) || notas) : null;   // variacion-de-la-figura.js
  }

  // La guitarra que dobla el riff (guitarra-del-riff.js) pregunta lo mismo que el bajo: el riff de la cara de esta canción.
  function escritorDeCaraPara(genero) { return escritorDeLaCara(String(genero || '').toLowerCase()); }

  // Otra familia trae sus riffs de banda desde su archivo (riffs-de-metal.js): se tocan como el crossover, por frases.
  // `pared`: true liga cada nota hasta el golpe siguiente con tope de un tiempo; un número es el tope en pasos.
  function registrarRiffDeBanda(nombre, riff, cuandoGira, paradaAlFinal = false, pared = false) {
    ESCRITORES_DE_CARA[nombre] = { riff, compas: compasDeBanda(cuandoGira, paradaAlFinal, pared) };
  }

  // ── REGGAE: steppers, dancehall y dub también tienen bajo de la canción (2026-12-07) ───────────────────────
  // El usuario, tras un rato largo de reggae: «se hace repetitivo; siempre tiene la misma base». Medido con el lector
  // `ritmo-del-bajo` (18 canciones): en dub y steppers el ritmo del bajo era el MISMO en todas sus canciones (100 %
  // compartido) y dancehall solo tenía dos ritmos por canción. Las tres ramas escribían una figura fija en
  // bass-line-generator (`generarCompasReggae`); roots y one-drop ya elegían entre seis riffs.
  // Cada figura: [paso, intervalo (0 raíz, 7 quinta, 12 octava), duración, dVel]. La n.º 0 de cada estilo es la de antes.
  //   steppers  · la marcha en corcheas: siempre ≥6 ataques, peso en el 1 y el 3 (donde cae el bombo) y la MISMA figura
  //               toda la canción — su carta lo pide; lo que cambia de canción a canción es quién contesta y dónde.
  //   dancehall · el riddim sincopado de pocas notas: el tres-tres-dos, la octava que pica, el empuje de semicorchea.
  //   dub       · espacio y peso: `'peso'` es el paso donde cae el bombo y `'largo'` lo que quede de compás. Dos compases
  //               (par, impar): la nota larga manda y el otro compás contesta con una nota corta o se queda solo.
  //               Sin octavas: el dub vive abajo (su carta: MIDI 28-45) y la quinta que no cabe se toca por debajo.
  const FIGURAS_DE_REGGAE = {
    steppers: [
      [[0, 0, 2, 4], [2, 0, 2, -10], [4, 0, 2, -4], [6, 12, 2, -8], [8, 0, 2, 2], [10, 0, 2, -10], [12, 7, 2, -4], [14, 12, 2, -8]],
      [[0, 0, 2, 4], [2, 0, 2, -10], [4, 7, 2, -4], [6, 0, 2, -8], [8, 0, 2, 2], [10, 0, 2, -10], [12, 12, 2, -4], [14, 7, 2, -8]],
      [[0, 0, 2, 4], [2, 12, 2, -8], [4, 0, 2, -4], [6, 0, 2, -10], [8, 0, 2, 2], [10, 12, 2, -8], [12, 7, 2, -4], [14, 0, 2, -10]],
      [[0, 0, 3, 4], [3, 0, 1, -12], [4, 0, 2, -4], [6, 7, 2, -8], [8, 0, 3, 2], [11, 0, 1, -12], [12, 0, 2, -4], [14, 12, 2, -8]],
      [[0, 0, 2, 4], [2, 0, 2, -10], [6, 0, 2, -6], [8, 0, 2, 2], [10, 7, 2, -8], [12, 0, 2, -4], [14, 12, 2, -8]],
    ].map((figura) => [figura, figura]),
    dancehall: [
      [[0, 0, 3, 0], [6, 0, 2, -6], [8, 12, 3, -2], [14, 0, 2, -8]],
      [[0, 0, 3, 0], [6, 0, 2, -6], [12, 7, 2, -4], [14, 0, 2, -8]],
      [[0, 0, 2, 0], [3, 0, 2, -8], [8, 0, 3, 2], [11, 12, 2, -6], [14, 0, 2, -8]],
      [[0, 0, 3, 0], [4, 12, 2, -6], [8, 0, 3, 2], [14, 7, 2, -8]],
    ].map((figura) => [figura, figura]),
    dub: [
      [[['peso', 0, 'largo', 4]], [['peso', 0, 'largo', 4]]],
      [[[0, 0, 3, -2], ['peso', 0, 'largo', 4]], [['peso', 0, 'largo', 4]]],
      [[['peso', 0, 4, 4], [12, 7, 2, -6]], [['peso', 0, 'largo', 4]]],
      [[['peso', 0, 'largo', 4]], [['peso', 0, 4, 4], [14, 7, 2, -8]]],
      [[[2, 0, 2, -6], ['peso', 0, 'largo', 4]], [['peso', 0, 4, 4], [12, 7, 2, -6]]],
    ],
  };

  /**
   * La figura de bajo de ESTA canción para un subestilo de reggae, en el compás pedido, con el peso ya resuelto.
   * Se avanza por la lista con el número de canción, y un puesto más cada vez que la lista da la vuelta: dos canciones
   * seguidas no repiten y dos de la misma cara a diez canciones de distancia tampoco (pasaba con steppers, 8 y 18).
   * @param {'steppers'|'dancehall'|'dub'} subestilo
   * @param {number} compasAbsoluto
   * @param {number} [pasoDelPeso] dub: dónde cae el bombo
   * @returns {Array<[number, number, number, number]>|null} [paso, intervalo, duración, dVel]
   */
  function figuraDeReggae(subestilo, compasAbsoluto, pasoDelPeso) {
    const figuras = FIGURAS_DE_REGGAE[subestilo];
    if (!figuras) return null;
    const numeroDeCancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const figura = window.RIFF_DE_BAJO_DE_CANCION === false ? figuras[0] : figuras[(numeroDeCancion + Math.floor(numeroDeCancion / figuras.length)) % figuras.length];
    const peso = Number.isFinite(pasoDelPeso) ? pasoDelPeso : 8;
    const delCompas = figura[Math.abs(Math.round(Number(compasAbsoluto) || 0)) % 2];
    const llevaNotaDePeso = delCompas.some(([paso]) => paso === 'peso');
    return delCompas
      // En dub, una nota suelta no pisa la nota del peso: o acaba antes, o entra cuatro pasos después.
      .filter(([paso, , duracion]) => !llevaNotaDePeso || paso === 'peso' || paso + duracion <= peso || paso >= peso + 4)
      .map(([paso, intervalo, duracion, dVel]) => [paso === 'peso' ? peso : paso, intervalo, duracion === 'largo' ? Math.max(6, 14 - peso) : duracion, dVel]);
  }

  window.RiffDeBajoDeCancion = { compas, riffDeLaCancion, escritorDeCaraPara, compasEnLaCancion, registrarRiffDeBanda, figuraDeReggae };
})();
