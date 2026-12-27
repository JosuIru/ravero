/**
 * LAS MANOS DEL SKANK — la guitarra de reggae no toca el mismo dibujo en todas las canciones (2026-12-07).
 * ============================================================================
 * El usuario, tras un rato largo de reggae: «al final se hace muy repetitivo, monótono; siempre tiene la misma base».
 * Medido con el lector `ritmo-de-la-base` (18 canciones, las ocho caras): la guitarra rítmica tocaba el contratiempo de
 * corcheas (pasos 2, 6, 10 y 14) en el 83-86 % de CADA canción y era el ritmo dominante en las 18 de 18 — lovers, dub,
 * steppers o dancehall, el mismo dibujo, y de la estrofa al estribillo tampoco cambiaba.
 *
 * El contratiempo es el género y se queda; lo que cambia es la MANO DERECHA, como cambia de un guitarrista a otro:
 *   contratiempo  · el chop seco en cada «y» (el de siempre). En el estribillo dobla.
 *   doble         · chop y rebote: tras el golpe abajo, la púa sube rozando las cuerdas agudas una semicorchea después.
 *                   En la estrofa solo rebota la segunda «y» de cada mitad; en el estribillo, todas.
 *   dos-y-cuatro  · el chop largo solo en el 2 y el 4 (pasos 4 y 12), a cada lado de la caída del paso 8: el skank de
 *                   las cartas de roots, one-drop y rocksteady. En el estribillo galopa.
 *   galope        · golpe en el 2 y el 4 y rebote en la «y» siguiente. En el estribillo, el doble entero.
 *   respira       · contratiempo que en los compases impares deja el último golpe en silencio y alarga el anterior. En
 *                   el estribillo, el contratiempo entero.
 * Cada cara tiene su baraja (lo que tocaría un guitarrista de ese estilo) y cada canción saca una mano de ella por su
 * número: la misma canción, la misma mano. Así el dibujo cambia de una canción a otra y, dentro de la canción, de la
 * estrofa al estribillo.
 *
 * EL HAMMOND Y EL ÓRGANO NO DOBLAN A LA GUITARRA (mismo día, misma medida): el colchón de Hammond y el burbujeo del
 * órgano tocaban ESE MISMO contratiempo en las 18 canciones — tres instrumentos dando el mismo golpe a la vez, un solo
 * bloque. Ahora cada canción reparte papeles según la mano de su guitarra:
 *   Hammond · repica (los cuatro contratiempos, el de siempre) · mitades (dos acordes largos por compás, en la «y» del
 *             1 y la del 3) · contesta (solo la segunda «y» de cada mitad: responde a la guitarra). En el estribillo
 *             repica siempre: es donde la banda se junta.
 *   órgano  · contratiempo (el de siempre) · burbuja (una semicorchea suave ANTES de cada golpe: el shuffle del
 *             órgano de reggae) · a-medias (burbuja solo en la segunda «y» de cada mitad).
 * La tabla evita que los tres coincidan: si la guitarra lleva el contratiempo entero, el Hammond se va a mitades o
 * contesta; si la guitarra se queda en el 2 y el 4, alguien sostiene el contratiempo.
 *
 * EL SKA (2026-12-08): su guitarra tenía el mismo problema (el contratiempo en el 79 % de cada canción y compartido al
 * 99 %). Sus cartas piden los cuatro contratiempos en casi todos los compases, picados y con los tiempos fuertes
 * vacíos, así que sus manos nunca quitan un golpe: lo que cambia es el rebote de la púa (ninguno, tras la segunda «y»
 * de cada mitad, tras la primera, o alternando), y en el estribillo rebota más. El rocksteady-ska se queda con su chop
 * en el 2 y el 4 y el estribillo de quintas del ska-punk no se toca. Hammond y órgano: solo en reggae.
 *
 * Reggae y ska: ska, raggamuffin, jungle y asiandub comparten generador (SkankPattern, guitarras-de-clip.js)
 * pero tienen sus propias reglas (el rocksteady-ska, las quintas del ska-punk, el eco lanzado en el paso 14).
 * Para apagarlo: window.GuitarrasDeClip.manosDelSkank.apagado = true (vuelve el contratiempo en todas).
 */
(function () {
  'use strict';

  // Un golpe: [paso, duración en pasos, fuerza relativa, rebote]. El rebote es la púa subiendo: solo las cuerdas agudas.
  const CONTRATIEMPO = [[2, 2, 1], [6, 2, 1], [10, 2, 1.06], [14, 2, 1]];
  const REBOTE_TRAS = (paso) => [paso + 1, 1, 0.55, true];
  const DOBLE = CONTRATIEMPO.flatMap((golpe) => [golpe, REBOTE_TRAS(golpe[0])]);
  const DOBLE_A_MEDIAS = CONTRATIEMPO.flatMap((golpe) => (golpe[0] === 6 || golpe[0] === 14 ? [golpe, REBOTE_TRAS(golpe[0])] : [golpe]));
  const DOS_Y_CUATRO = [[4, 3, 1.04], [12, 3, 1.08]];
  const GALOPE = [[4, 2, 1.04], [6, 1, 0.6, true], [12, 2, 1.08], [14, 1, 0.6, true]];
  const CONTRATIEMPO_CON_HUECO = [[2, 2, 1], [6, 2, 1], [10, 4, 1.06]];

  // Por mano: lo que toca en la estrofa (compás par, compás impar) y en el estribillo.
  const MANOS = {
    contratiempo: { estrofa: [CONTRATIEMPO, CONTRATIEMPO], estribillo: DOBLE_A_MEDIAS },
    doble: { estrofa: [DOBLE_A_MEDIAS, DOBLE_A_MEDIAS], estribillo: DOBLE },
    'dos-y-cuatro': { estrofa: [DOS_Y_CUATRO, DOS_Y_CUATRO], estribillo: GALOPE },
    galope: { estrofa: [GALOPE, GALOPE], estribillo: DOBLE },
    respira: { estrofa: [CONTRATIEMPO, CONTRATIEMPO_CON_HUECO], estribillo: CONTRATIEMPO },
  };

  // La baraja de cada cara. Roots y one-drop llevan todas; rockers y steppers empujan (rebotes); el rocksteady y el
  // lovers son los del chop en el 2 y el 4; el dub y el nyabinghi dejan aire (la carta del nyabinghi ni pide skank).
  const BARAJA_POR_CARA = {
    roots: ['contratiempo', 'dos-y-cuatro', 'doble', 'respira', 'galope'],
    'one-drop': ['dos-y-cuatro', 'contratiempo', 'respira', 'doble', 'galope'],
    rockers: ['doble', 'contratiempo', 'galope'],
    steppers: ['doble', 'galope', 'contratiempo'],
    rocksteady: ['dos-y-cuatro', 'galope', 'contratiempo'],
    lovers: ['contratiempo', 'dos-y-cuatro', 'respira'],
    dub: ['respira', 'dos-y-cuatro', 'contratiempo'],
    dancehall: ['contratiempo', 'galope', 'doble'],
    nyabinghi: ['dos-y-cuatro', 'respira'],
  };
  const BARAJA_SIN_CARA = ['contratiempo', 'dos-y-cuatro', 'doble', 'respira'];

  // SKA: siempre los cuatro contratiempos; la mano es dónde rebota la púa.
  const REBOTE_DELANTE = CONTRATIEMPO.flatMap((golpe) => (golpe[0] === 2 || golpe[0] === 10 ? [golpe, REBOTE_TRAS(golpe[0])] : [golpe]));
  const MANOS_DE_SKA = {
    contratiempo: { estrofa: [CONTRATIEMPO, CONTRATIEMPO], estribillo: DOBLE_A_MEDIAS },
    'rebote-atras': { estrofa: [DOBLE_A_MEDIAS, DOBLE_A_MEDIAS], estribillo: DOBLE },
    'rebote-delante': { estrofa: [REBOTE_DELANTE, REBOTE_DELANTE], estribillo: DOBLE },
    'ida-y-vuelta': { estrofa: [REBOTE_DELANTE, DOBLE_A_MEDIAS], estribillo: DOBLE },
  };
  const BARAJA_DE_SKA_POR_CARA = {
    'two-tone': ['contratiempo', 'rebote-atras', 'ida-y-vuelta', 'rebote-delante'],
    'ska-punk': ['contratiempo', 'rebote-atras', 'ida-y-vuelta'],
    'ska-jamaican': ['contratiempo', 'rebote-atras', 'rebote-delante'],
    skatalites: ['contratiempo', 'rebote-delante', 'rebote-atras'],
    'ska-jazz': ['contratiempo', 'rebote-atras', 'rebote-delante'],
  };

  // Con cada mano de guitarra, los repartos posibles [Hammond, órgano]; la canción saca uno.
  const REPARTOS_POR_MANO = {
    contratiempo: [['mitades', 'burbuja'], ['contesta', 'a-medias'], ['mitades', 'a-medias']],
    doble: [['mitades', 'a-medias'], ['contesta', 'contratiempo'], ['mitades', 'contratiempo']],
    'dos-y-cuatro': [['repica', 'burbuja'], ['contesta', 'contratiempo'], ['repica', 'a-medias']],
    galope: [['repica', 'burbuja'], ['mitades', 'contratiempo'], ['repica', 'a-medias']],
    respira: [['contesta', 'burbuja'], ['mitades', 'contratiempo'], ['repica', 'a-medias']],
  };
  // Hammond: [paso, duración, velocity]. El primero y el tercero pesan más (sin jerarquía es una máquina, 09-18).
  const HAMMOND = {
    repica: [[2, 3, 66], [6, 3, 56], [10, 3, 62], [14, 3, 54]],
    mitades: [[2, 6, 64], [10, 6, 60]],
    contesta: [[6, 3, 62], [14, 3, 58]],
  };
  // Órgano: [paso, es la semicorchea suave de antes del golpe].
  const ORGANO = {
    contratiempo: [[2], [6], [10], [14]],
    burbuja: [[1, true], [2], [5, true], [6], [9, true], [10], [13, true], [14]],
    'a-medias': [[2], [5, true], [6], [10], [13, true], [14]],
  };

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));

  // La carta que toca: se avanza por la baraja con el número de canción (con un paso que no divide al largo, así dos
  // canciones seguidas nunca repiten y en `largo` canciones salen todas) y cada cara empieza en un sitio distinto. Un
  // sorteo por canción daba rachas: one-drop sacaba la misma mano tres canciones seguidas.
  function cartaDeLaCancion(baraja, cara, vuelta) {
    const largo = baraja.length;
    const paso = largo % 2 === 0 ? largo - 1 : 2;
    const arranqueDeLaCara = typeof window.Semillas?.indiceEstable === 'function' ? window.Semillas.indiceEstable(`skank:${cara}`, largo) : 0;
    return baraja[(numeroDeCancion() * paso + arranqueDeLaCara + vuelta) % largo];
  }

  function manoDeLaCancion(cara) {
    return cartaDeLaCancion(BARAJA_POR_CARA[String(cara || '').toLowerCase()] || BARAJA_SIN_CARA, cara, 0);
  }

  /**
   * Los golpes de la guitarra en un compás, o null si aquí no mandan las manos (otro género, o apagado).
   * @param {{genero: string, cara: string, compasAbsoluto: number, esEstribillo: boolean}} dondeEstamos
   * @returns {{mano: string, golpes: Array<{paso: number, duracion: number, fuerza: number, rebote: boolean}>}|null}
   */
  function golpesDelCompas({ genero, cara, compasAbsoluto, esEstribillo }) {
    if (window.GuitarrasDeClip.manosDelSkank.apagado === true) return null;
    const barajaDeSka = genero === 'ska' ? BARAJA_DE_SKA_POR_CARA[String(cara || '').toLowerCase()] : null;
    if (genero !== 'reggae' && !barajaDeSka) return null;
    const mano = barajaDeSka ? cartaDeLaCancion(barajaDeSka, cara, 0) : manoDeLaCancion(cara);
    const manoEscrita = barajaDeSka ? MANOS_DE_SKA[mano] : MANOS[mano];
    const dibujo = esEstribillo ? manoEscrita.estribillo : manoEscrita.estrofa[Math.abs(Math.round(Number(compasAbsoluto) || 0)) % 2];
    // El ska va picado: todos los golpes duran un paso (su carta: «duración ≤1 paso»).
    return { mano, golpes: dibujo.map(([paso, duracion, fuerza, rebote]) => ({ paso, duracion: barajaDeSka ? 1 : duracion, fuerza, rebote: rebote === true })) };
  }

  function repartoDeLaCancion(cara) {
    // La vuelta corre el reparto un puesto cada vez que la baraja de manos da la vuelta: la misma mano no vuelve
    // siempre con el mismo Hammond y el mismo órgano.
    const [hammond, organo] = cartaDeLaCancion(REPARTOS_POR_MANO[manoDeLaCancion(cara)], cara, Math.floor(numeroDeCancion() / 5));
    return { hammond, organo };
  }
  const caraActiva = () => String(((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).name || '').toLowerCase();
  const mandanLasManos = () => window.GuitarrasDeClip.manosDelSkank.apagado !== true
    && String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'reggae';

  /** Los ataques del Hammond en un compás ({paso, dur, vel}), o null si aquí no mandan las manos. */
  function ataquesDelHammond(compasAbsoluto) {
    if (!mandanLasManos()) return null;
    const esEstribillo = window.GuitarrasDeClip.elCompasEsDeEstribillo(compasAbsoluto, Number(window.STEPS) || 16);
    const papel = esEstribillo ? 'repica' : repartoDeLaCancion(caraActiva()).hammond;
    return HAMMOND[papel].map(([paso, dur, vel]) => ({ paso, dur, vel }));
  }

  /** Los golpes del órgano en un compás ({paso, suave}), o null si aquí no mandan las manos. */
  function golpesDelOrgano() {
    if (!mandanLasManos()) return null;
    return ORGANO[repartoDeLaCancion(caraActiva()).organo].map(([paso, suave]) => ({ paso, suave: suave === true }));
  }

  // DELAY-THROW DE DUB (2026-08-13, solo asiandub): el gesto del dub de mesa de mezclas — al cerrar cada frase de 8
  // compases, el ÚLTIMO chop se LANZA al eco: réplicas dotted (+3 pasos, nunca en el pulso) decrecientes que cruzan al
  // compás siguiente mientras la banda sigue. Se ESCRIBEN como notas (el mismo truco de los ecos fantasma de
  // ingravidez) y el eco real del canal (delayMix 0,38, el más alto de la casa) las difumina encima — el throw suena a
  // consola, no a secuenciador. Determinista por clip.
  // + jungle (2026-09-02, dictamen: "sin throw ni stab es dnb lento"): ragga-jungle es sound system con break — 2 ecos,
  // como raggamuffin.
  // + raggamuffin (2026-08-14, "cosas típicas de ragga"): el throw es cultura soundsystem tanto como dub — pero su
  // riddim es SECO (delayMix 0,26), así que lleva 2 ecos en vez de 3: el pull del selector, no la niebla del dub clásico.
  // (Vivía dentro de generarSkank, guitarras-de-clip.js; salió aquí el 2026-12-07 sin cambiar una nota.)
  function lanzarElChopAlEco({ genero, notasDelSkank, compases, pasosPorCompas, compasBase, escribirNota }) {
    if (!/^(asiandub|raggamuffin|jungle)$/.test(genero)) return;
    const ecosDelThrow = /^(raggamuffin|jungle)$/.test(genero) ? 2 : 3;
    const topeDelClip = compases * pasosPorCompas;
    for (let compas = 0; compas < compases; compas += 1) {
      // El throw se lanza ENTRANDO al cierre (compás 6 de la frase de 8): los ecos cruzan al compás 7 mientras la banda
      // cierra. En el 7 no puede ser: los clips van alineados a compás PAR y el 7 siempre es el último del clip — los
      // ecos excedían el clip y se recortaban todos (medido: 0 throws en el snapshot).
      if ((compasBase + compas) % 8 !== 6) continue;
      const pasoDeOrigen = 14 + compas * pasosPorCompas;
      const notasDeOrigen = notasDelSkank.filter((nota) => Number(nota.startStep) === pasoDeOrigen);
      if (!notasDeOrigen.length) continue;
      let fuerzaDelEco = 1;
      for (let eco = 1; eco <= ecosDelThrow; eco += 1) {
        const pasoDelEco = pasoDeOrigen + eco * 3;             // dotted: nunca cae en el beat
        if (pasoDelEco >= topeDelClip) break;
        fuerzaDelEco *= 0.55;
        for (const nota of notasDeOrigen) {
          escribirNota(Number(nota.pitch), pasoDelEco, 1, Math.max(8, Math.round(Number(nota.velocity) * fuerzaDelEco)));
        }
      }
    }
  }

  // Colgado del namespace de las guitarras (se carga después de guitarras-de-clip.js): el censo de globals no sube.
  window.GuitarrasDeClip.manosDelSkank = { apagado: false, manoDeLaCancion, repartoDeLaCancion, golpesDelCompas, ataquesDelHammond, golpesDelOrgano, lanzarElChopAlEco, MANOS: Object.keys(MANOS) };
})();
