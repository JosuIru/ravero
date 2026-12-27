/**
 * FORMA DEL MATERIAL — que las notas cuenten la canción, no solo los faders.
 * ============================================================================
 * (2026-09-16, lo aprendido innovando techno, llevado al resto de la electrónica). En techno el
 * proceso se construye por fases —esqueleto en la intro, todo en el peak, desmontaje al final— y
 * su reencuentro cae en el drop. Eso funcionó porque la FORMA estaba escrita en el material. En el
 * resto del catálogo la forma la hacen casi solo los faders y el plan de capas: el stab de house
 * toca el mismo acorde en el groove que en el clímax, el arp de trance la misma escalera, la 303
 * una frase nueva cada bloque.
 *
 * Tres ideas, cada una en el idioma de su género:
 *   · HOUSE — EL ACORDE QUE SE REVELA: el stab abre con la tríada y va sumando color por sección
 *     (séptima en el build, novena en el clímax). Cada voz con su sitio en el estéreo.
 *   · ACID — LA 303 QUE SE ESCRIBE SOLA: una frase por canción que muta UN paso por bloque (una
 *     altura, un slide o una octava), acumulando; en el DROP vuelve la frase original, y el
 *     reconocimiento es la sorpresa. La deriva vuelve a empezar desde ahí.
 *   · TRANCE — EL ARPEGIO QUE SE ENSANCHA: la escalera suma notas por encima de la octava a lo
 *     largo del build y llega abierta al clímax.
 *
 * Aquí vive lo común (fase y progreso de un compás, deterministas) y las decisiones de cada idea;
 * los generadores (electronica-que-pulsa.js) las consultan.
 * Knobs: HOUSE_ACORDE_SE_REVELA · ACID_303_MUTA · ARP_SE_ENSANCHA (= false devuelve lo de antes).
 */
(function () {
  'use strict';

  function hashEntero(primero, segundo) {
    let mezclado = ((Math.abs(Math.round(primero)) + 1) * 2654435761 + (Math.abs(Math.round(segundo)) + 3) * 40503) >>> 0;
    mezclado ^= mezclado >>> 13;
    mezclado = (mezclado * 1274126177) >>> 0;
    mezclado ^= mezclado >>> 16;
    return mezclado >>> 0;
  }

  /** Fase de un compás ABSOLUTO y cuánto lleva dentro de ella (0 al empezar, 1 en su último compás). */
  function faseDelCompas(compasAbsoluto) {
    const leerFase = window.getAutoComposerPhaseAtBar;
    const fase = typeof leerFase === 'function' ? leerFase(compasAbsoluto) : null;
    if (!fase) return { clave: 'groove', progresoEnFase: 0.5, compasesDesdeInicio: 8 };
    let compasesDesdeInicio = 0;
    while (compasesDesdeInicio < 64 && compasAbsoluto - compasesDesdeInicio - 1 >= 0) {
      const anterior = leerFase(compasAbsoluto - compasesDesdeInicio - 1);
      if (!anterior || anterior.key !== fase.key) break;
      compasesDesdeInicio += 1;
    }
    // Progreso contra la LONGITUD REAL de la fase (dividir entre 16 fijo dejaba un build de 8 compases
    // por debajo del 50 % para siempre: la idea nunca llegaba a su punto alto).
    let compasesHastaElFinal = 0;
    while (compasesHastaElFinal < 64) {
      const siguiente = leerFase(compasAbsoluto + compasesHastaElFinal + 1);
      if (!siguiente || siguiente.key !== fase.key) break;
      compasesHastaElFinal += 1;
    }
    const longitud = compasesDesdeInicio + compasesHastaElFinal + 1;
    return { clave: fase.key, progresoEnFase: longitud > 1 ? compasesDesdeInicio / (longitud - 1) : 1, compasesDesdeInicio };
  }
  const esClimax = (clave) => /^(peak|drop)$/.test(clave);

  // ── HOUSE ──────────────────────────────────────────────────────────────────────────────────
  /** Cuántas voces de color suma el stab sobre la tríada en este compás: 0 (tríada), 1 (+7ª), 2 (+9ª). */
  function vocesDeColorHouse(compasAbsoluto) {
    const { clave, progresoEnFase } = faseDelCompas(compasAbsoluto);
    if (esClimax(clave)) return 2;
    if (clave === 'build') return progresoEnFase < 0.5 ? 1 : 2;
    if (clave === 'break') return 2;   // en el break el color se queda suspendido, sin bombo
    if (clave === 'outro') return 1;
    return 0;                          // intro y groove: la tríada, lo que queda por revelar
  }
  /** Posición estéreo de una voz del stab: la raíz al centro, el color abriéndose a los lados. */
  function panDeVozHouse(indiceDeVoz, compasAbsoluto) {
    const { clave } = faseDelCompas(compasAbsoluto);
    const anchura = esClimax(clave) ? 1 : (clave === 'build' ? 0.7 : 0.45);
    const posiciones = [0, -0.22, 0.22, -0.45, 0.45];
    return (posiciones[indiceDeVoz] || 0) * anchura;
  }

  // ── ACID ───────────────────────────────────────────────────────────────────────────────────
  const ORDEN_DE_GRADOS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
  const memoria303 = { cancion: null, frase: null };

  /** Compás del último inicio de clímax a o antes de `compasAbsoluto` (−1 si todavía no hubo). */
  function inicioDelUltimoClimax(compasAbsoluto) {
    const leerFase = window.getAutoComposerPhaseAtBar;
    if (typeof leerFase !== 'function') return -1;
    for (let compas = compasAbsoluto; compas >= 0 && compas > compasAbsoluto - 256; compas -= 1) {
      const fase = leerFase(compas);
      const anterior = compas > 0 ? leerFase(compas - 1) : null;
      if (fase && esClimax(fase.key) && (!anterior || !esClimax(anterior.key))) return compas;
    }
    return -1;
  }

  function mutarGrado(grado, tipo, semilla) {
    const conSlide = /~$/.test(grado);
    let limpio = String(grado).replace(/~$/, '');
    const conOctava = /\^$/.test(limpio);
    limpio = limpio.replace(/\^$/, '');
    if (tipo === 0) return limpio + (conOctava ? '^' : '') + (conSlide ? '' : '~');   // slide que aparece o se va
    if (tipo === 1) return limpio + (conOctava ? '' : '^') + (conSlide ? '~' : '');   // salto de octava
    const posicion = ORDEN_DE_GRADOS.indexOf(limpio);
    const paso = (semilla % 2 === 0 ? 1 : -1) * (1 + (semilla % 3 === 0 ? 1 : 0));
    const nuevo = posicion < 0 ? limpio : ORDEN_DE_GRADOS[(posicion + paso + ORDEN_DE_GRADOS.length) % ORDEN_DE_GRADOS.length];
    return nuevo + (conOctava ? '^' : '') + (conSlide ? '~' : '');                     // la altura vecina
  }

  /**
   * La frase de 303 para el bloque que empieza en `compasAbsoluto`: la frase de la canción con las
   * mutaciones acumuladas desde el último drop (o desde el principio). `generarFraseBase` se llama
   * UNA vez por canción. Devuelve null si la idea está apagada.
   */
  function fraseDe303(compasAbsoluto, compasesPorBloque, generarFraseBase) {
    const cancion = Number(window.state && window.state.autoComposerSongCounter) || 0;
    if (memoria303.cancion !== cancion || !memoria303.frase) {
      const base = generarFraseBase();
      if (!base || !Array.isArray(base.degrees) || !base.degrees.length) return null;
      memoria303.cancion = cancion;
      memoria303.frase = { degrees: base.degrees.slice(), durations: base.durations.slice(), accents: Array.isArray(base.accents) ? base.accents.slice() : null };
    }
    const base = memoria303.frase;
    const climax = inicioDelUltimoClimax(compasAbsoluto);
    const origen = climax >= 0 ? climax : 0;
    const mutaciones = Math.max(0, Math.floor((compasAbsoluto - origen) / compasesPorBloque));
    const degrees = base.degrees.slice();
    for (let numero = 1; numero <= Math.min(mutaciones, degrees.length * 2); numero += 1) {
      const semilla = hashEntero(cancion * 131 + origen, numero);
      const indice = semilla % degrees.length;
      degrees[indice] = mutarGrado(degrees[indice], (semilla >>> 8) % 3, semilla >>> 11);
    }
    return { degrees, durations: base.durations, accents: base.accents, mutaciones, vueltaAlOriginal: mutaciones === 0 && climax >= 0 };
  }

  // ── TRANCE ─────────────────────────────────────────────────────────────────────────────────
  /** Notas que suma el arpegio por encima de su octava: 0 en groove, sube en el build, 2 en el clímax. */
  function notasDeEnsanche(compasAbsoluto) {
    const { clave, progresoEnFase } = faseDelCompas(compasAbsoluto);
    if (esClimax(clave)) return 2;
    if (clave === 'build') return progresoEnFase < 0.34 ? 0 : (progresoEnFase < 0.67 ? 1 : 2);
    return 0;
  }

  // ── LA CARA SIN TEMA ───────────────────────────────────────────────────────────────────────
  // (2026-12-26, juez de caras: darkpsy, BUCLE y 8 notas por compás donde su carta pide «casi sin tema: frases de 1-3 notas».) La
  // secuencia corría entera, igual en los 180 compases. En la cara que declara `leadDeEfecto` cada compás deja oír solo una rendija de
  // ella —un gesto de tres o cuatro notas que cambia de sitio— y uno de cada seis calla: aparece, araña y se va.
  const RENDIJAS = [[0, 6], [8, 14], [4, 10], [10, 16], [2, 7], null];
  const NOTAS_DEL_GESTO = 4;
  function dejarSoloElGesto(notas, clip, pasosPorCompas) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || receta.leadDeEfecto !== true || String(clip.trackId || '').toLowerCase() !== 'lead') return;
    const cancion = Math.abs(Number((window.state || {}).autoComposerSongCounter) || 0);
    const inicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const dichas = new Map();
    const quedan = notas.filter((nota) => {
      const compas = inicio + Math.floor(nota.startStep / pasosPorCompas);
      const rendija = RENDIJAS[hashEntero(cancion * 131 + 7, compas) % RENDIJAS.length];
      const paso = nota.startStep % pasosPorCompas;
      if (!rendija || paso < rendija[0] || paso >= rendija[1] || (dichas.get(compas) || 0) >= NOTAS_DEL_GESTO) return false;
      dichas.set(compas, (dichas.get(compas) || 0) + 1);
      return true;
    });
    notas.splice(0, notas.length, ...quedan);
  }

  window.FormaDelMaterial = { dejarSoloElGesto, faseDelCompas, vocesDeColorHouse, panDeVozHouse, fraseDe303, notasDeEnsanche };
})();
