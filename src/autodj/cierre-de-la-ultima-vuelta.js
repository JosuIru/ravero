/**
 * EL BAJO ACÚSTICO CIERRA LA ÚLTIMA VUELTA DE OTRA MANERA (2026-12-25)
 * ============================================================================
 * Juez de caras, COLA-RECICLADA del bajo en slip-jig (56 compases, 5 figuras en toda la canción), banjo-reel, zortziko,
 * polca, kopanica, dub-cocek, shaabi y la balada manouche. Su generador escribe UNA figura por metro y lo único que la
 * mueve es la altura del acorde: cuando la canción ya ha pasado por todos sus cambios (hacia la mitad), el bajo no tiene
 * nada más que decir. En música de baile repetir es el oficio y la figura NO se toca; lo que hace el bajista en la última
 * vuelta es entrar andando en la frase siguiente, y no dos veces igual.
 *
 * Aquí: en el ÚLTIMO TERCIO de la canción, el último compás de cada frase de ocho cambia la segunda mitad de la figura por
 * un cierre que camina por la escala hasta la raíz del acorde que viene (o que contesta con la octava y la quinta). El 1
 * es siempre la raíz y los golpes caen en los pulsos y corcheas del metro de la cara. Los cierres salen de una bolsa
 * barajada por canción: no vuelve ninguno hasta agotarlos. Los otros siete compases de la frase siguen como estaban.
 *
 * Lo pide la CARA en su receta: `cierreDelBajo: '<bolsa>'`. Es gemelo de los rellenos de frase de disco-house
 * (variacion-de-la-figura.js, RELLENOS_DE_FRASE), que suenan toda la canción y solo sobre un riff de club.
 *
 *   window.RiffDeBajoDeCancion.cierreDeLaUltimaVuelta(genero, ayudantes, raiz, base, vel, compas, raizSiguiente) → notas | null
 *   window.RiffDeBajoDeCancion.vueltaDelRomance(compasDelClip) → patrón de la guitarra | null   (guitarras-de-clip.js)
 *   window.RiffDeBajoDeCancion.bordonDePasoHacia(raizSiguiente, raizQueSuena) → altura | null
 * Sin global nuevo; lo llama RiffDeBajoDeCancion.compas. Se apaga con window.RIFF_DE_BAJO_DE_CANCION = false.
 */
(function () {
  'use strict';

  const COMPASES_DE_LA_FRASE = 8;

  // [paso, papel, duración, desvío]. Papeles: 'r' raíz, 'q' quinta, 'o' octava; 3, 2, 1 = a cuántos grados de la escala
  // queda la raíz siguiente (el 1 es la nota de al lado). El último golpe es corto: la llegada no se tiene contra el acorde.
  const CIERRES = {
    // 4/4 de reel, polca y brass band: negras y corcheas (0, 2, 4…).
    'cuatro-por-cuatro': [
      [[0, 'r', 4, 6], [4, 3, 4, -4], [8, 2, 4, -2], [12, 1, 3, -4]],                    // sube andando a negras
      [[0, 'r', 4, 6], [4, 'o', 4, -4], [8, 'q', 4, -2], [12, 2, 2, -6], [14, 1, 2, -6]],   // octava, quinta y entra
      [[0, 'r', 8, 6], [8, 3, 4, -4], [12, 2, 2, -6], [14, 1, 2, -6]],                   // espera y corre al final
      [[0, 'r', 4, 6], [4, 'q', 4, -6], [8, 4, 2, -4], [10, 3, 2, -8], [12, 2, 2, -4], [14, 1, 2, -8]],   // la carrera entera
      [[0, 'r', 6, 6], [6, 'q', 2, -8], [8, 'o', 4, -2], [12, 1, 3, -6]],                // a contrapié
      [[0, 'r', 4, 6], [4, 'r', 2, -6], [6, 'o', 2, -8], [8, 'q', 4, -2], [12, 2, 2, -6], [14, 1, 2, -6]],   // pica la octava
    ],
    // 9/8: los tres pulsos (0, 5, 11) y las corcheas de su tresillo (2, 4, 7, 9, 12, 14); nunca los cuatro del jazz.
    'nueve-por-ocho': [
      [[0, 'r', 5, 6], [5, 'q', 6, -6], [11, 1, 4, -6]],                                 // una nota por pulso
      [[0, 'r', 10, 6], [11, 2, 3, -6], [14, 1, 2, -8]],                                 // dos corcheas para entrar
      [[0, 'r', 5, 6], [5, 2, 6, -6], [11, 1, 4, -6]],                                   // sube por pulsos
      [[0, 'r', 5, 6], [5, 'o', 6, -6], [11, 'q', 3, -6], [14, 1, 2, -8]],               // baja de la octava
      [[0, 'r', 9, 6], [9, 3, 2, -8], [11, 2, 3, -6], [14, 1, 2, -8]],                   // la carrera
    ],
    // 5/8 del zortziko (2+3): apoyos 0, 6, 10 y corcheas 3 y 13.
    'cinco-por-ocho': [
      [[0, 'r', 6, 6], [6, 'q', 4, -4], [10, 2, 3, -6], [13, 1, 3, -8]],
      [[0, 'r', 6, 6], [6, 2, 4, -4], [10, 1, 5, -6]],
      [[0, 'r', 3, 6], [3, 'q', 3, -8], [6, 'o', 4, -4], [10, 1, 5, -6]],
      [[0, 'r', 6, 6], [6, 3, 4, -4], [10, 2, 3, -6], [13, 1, 3, -8]],
      [[0, 'r', 3, 6], [3, 'r', 3, -8], [6, 'q', 4, -4], [10, 2, 3, -6], [13, 1, 3, -8]],
    ],
    // 11/8 de kopanica: los cinco apoyos (0, 3, 6, 10, 13); el LARGO del centro (6) se tiene entero, que es el que se baila.
    'once-por-ocho': [
      [[0, 'r', 3, 6], [3, 'q', 3, -3], [6, 'r', 4, 4], [10, 2, 3, -3], [13, 1, 3, 0]],
      [[0, 'r', 3, 6], [3, 4, 3, -3], [6, 3, 4, 4], [10, 2, 3, -3], [13, 1, 3, 0]],
      [[0, 'r', 3, 6], [3, 'r', 3, -3], [6, 'q', 4, 4], [10, 2, 3, -3], [13, 1, 3, 0]],
      [[0, 'r', 6, 6], [6, 3, 4, 4], [10, 2, 3, -3], [13, 1, 3, 0]],
      [[0, 'r', 3, 6], [3, 'q', 3, -3], [6, 3, 4, 4], [10, 2, 3, -3], [13, 1, 3, 0]],
    ],
    // Shaabi (maqsum): los dum del 0 y del 8 siguen en su sitio y la qafla —la bajada que cierra la frase— va en corcheas.
    maqsum: [
      [[0, 'r', 6, 4], [8, 'r', 4, -2], [12, 2, 2, -6], [14, 1, 2, -6]],
      [[0, 'r', 6, 4], [8, 4, 2, -2], [10, 3, 2, -6], [12, 2, 2, -4], [14, 1, 2, -6]],
      [[0, 'r', 6, 4], [6, 'r', 2, -8], [8, 'q', 4, -2], [12, 2, 2, -6], [14, 1, 2, -6]],
      [[0, 'r', 6, 4], [8, 3, 4, -2], [12, 2, 2, -6], [14, 1, 2, -6]],
      [[0, 'r', 6, 4], [6, 'q', 2, -8], [8, 'o', 4, -2], [12, 1, 3, -6]],
    ],
    // La balada manouche va «a dos» (0 y 8): su cierre pasa a cuatro solo en ese compás.
    'balada-a-dos': [
      [[0, 'r', 7, 4], [8, 2, 4, -4], [12, 1, 3, -6]],
      [[0, 'r', 4, 4], [4, 3, 4, -6], [8, 2, 4, -4], [12, 1, 3, -6]],
      [[0, 'r', 7, 4], [8, 'q', 4, -4], [12, 1, 3, -6]],
      [[0, 'r', 7, 4], [8, 'q', 4, -4], [12, 2, 2, -8], [14, 1, 2, -8]],
      [[0, 'r', 4, 4], [4, 'q', 4, -6], [8, 2, 4, -4], [12, 1, 3, -6]],
    ],
  };
  // A la fuerza con que cada generador toca su figura (bass-line-generator: `v` de celta, balkan y árabe); el jazz, entero.
  const FUERZA_POR_GENERO = { celtic: -28, balkan: -10, balkanbeats: -10, arabic: -14 };
  // La tuba vive en 28-43; el resto, donde el generador pliega el bajo.
  const REGISTRO_POR_GENERO = { balkan: [28, 43], balkanbeats: [28, 43] };
  const REGISTRO_DEL_CONTRABAJO = [28, 50];

  /** El compás de la canción en el reloj musical (el del clip vuelve a 0 con la ventana del arreglo) y su largo, o null. */
  function sitioEnLaCancion(compasDelClip) {
    const plan = window.PlanDeCancion?.actual?.();
    const total = Number(plan?.total);
    const compasMusical = window.UtilesDeClipMidi?.compasMusicalDelClip?.({ startBar: compasDelClip });
    const compas = Number(compasMusical) - Math.round(Number(plan?.inicio) || 0);
    return total > 0 && compas >= 0 && compas < total ? { compas, total } : null;
  }

  function cierreDeLaCancion(bolsa, genero, cara, numeroDeFrase) {
    const contador = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const { mulberry32, hashSeed } = window.StrudelPatterns;
    const aleatorio = mulberry32(hashSeed(genero, contador, cara, 'cierre-del-bajo'));
    const orden = bolsa.map((cierre) => ({ cierre, suerte: aleatorio() })).sort((uno, otro) => uno.suerte - otro.suerte);
    return orden[numeroDeFrase % orden.length].cierre;
  }

  function cierreDeLaUltimaVuelta(genero, ayudantes, raiz, base, vel, compasDelClip, raizSiguiente) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || null;
    const bolsa = receta && CIERRES[receta.cierreDelBajo];
    if (!bolsa || String(receta.genre || '').toLowerCase() !== genero || !window.StrudelPatterns) return null;
    const sitio = sitioEnLaCancion(compasDelClip);
    if (!sitio || sitio.compas % COMPASES_DE_LA_FRASE !== COMPASES_DE_LA_FRASE - 1 || sitio.compas < Math.floor((sitio.total * 2) / 3)) return null;
    // El último compás de todos no entra en ninguna frase: ahí se acaba.
    if (sitio.compas >= sitio.total - 1) return null;
    const [suelo, techo] = REGISTRO_POR_GENERO[genero] || REGISTRO_DEL_CONTRABAJO;
    const enRegistro = (altura) => { let plegada = altura; while (plegada > techo) plegada -= 12; while (plegada < suelo) plegada += 12; return plegada; };
    const raizDelCompas = enRegistro(raiz);
    const destino = enRegistro(Number.isFinite(raizSiguiente) ? raizSiguiente : raiz);
    const cierre = cierreDeLaCancion(bolsa, genero, String(receta.name || ''), Math.floor(sitio.compas / COMPASES_DE_LA_FRASE));
    // Se llega desde el lado de donde se viene: subiendo si el acorde nuevo está más arriba, bajando si está más abajo.
    // Sin sitio para los grados por debajo (la tuba en su suelo), por arriba.
    const grados = cierre.reduce((maximo, [, papel]) => Math.max(maximo, Number(papel) || 0), 0) || 1;
    const porDebajo = ayudantes.escaleraDiatonicaHacia(destino, grados, true);
    const porArriba = ayudantes.escaleraDiatonicaDesde(destino, grados, true);
    const cabePorDebajo = porDebajo.every((altura) => altura >= suelo && altura < destino);
    const cabePorArriba = porArriba.every((altura) => altura <= techo);
    const camino = cabePorDebajo && (destino >= raizDelCompas || !cabePorArriba) ? porDebajo : porArriba;
    const quinta = raizDelCompas + ayudantes.QUINTA <= techo ? raizDelCompas + ayudantes.QUINTA : raizDelCompas + ayudantes.QUINTA - 12;
    const octava = raizDelCompas + 12 <= techo ? raizDelCompas + 12 : raizDelCompas;
    const alturas = { r: raizDelCompas, q: quinta >= suelo ? quinta : raizDelCompas, o: octava };
    const fuerza = vel + (FUERZA_POR_GENERO[genero] || 0);
    // __delRemate: la marca de remate-de-frase.js, «el cierre ya está escrito»; con ella ceden la coma del periodo y variarPorFrase.
    // __delCierre es solo de aquí: la mira seccion-que-vuelve.js.
    return cierre.map(([paso, papel, duracion, desvio]) => {
      const altura = typeof papel === 'number' ? camino[camino.length - papel] : alturas[papel];
      return { ...ayudantes.nota(altura, base + paso, duracion, fuerza + desvio), __delCierre: true, __delRemate: true };
    });
  }

  // LA GUITARRA DEL ROMANCE (acústico romance: 6 figuras en toda la canción y los últimos 32 compases sin una nueva). La
  // pieza no abandona nunca el tres en tres, pero en la vuelta no se toca calcada: desde el último tercio la respuesta de
  // cada frase (sus cuatro últimos compases) baja de la prima a la tercera cuerda en vez de subir, y en el último sexto el
  // pulgar, que solo apoyaba el uno, camina por los bordones hacia el acorde siguiente al cerrar cada media frase. Mismo
  // ritmo, mismo acorde, mismo registro. Papeles de guitarras-de-clip.js, y 'P', el bordón de paso.
  const ROMANCE_DE_VUELTA = ['R', 'o', 't', 'q', 'o', 't', 'q', 'o', 't', 'q', 'o', 't', 'q', 'o', 't', 'q'];
  const ROMANCE_CON_EL_PULGAR_ANDANDO = ['R', 'q', 't', 'o', 'q', 't', 'B', 'q', 't', 'o', 'q', 't', 'P', 'q', 't', 'o'];
  function vueltaDelRomance(compasDelClip) {
    const sitio = sitioEnLaCancion(compasDelClip);
    if (!sitio || sitio.compas < (sitio.total * 2) / 3) return null;
    if (sitio.compas >= (sitio.total * 5) / 6 && sitio.compas % 4 === 3) return ROMANCE_CON_EL_PULGAR_ANDANDO;
    return sitio.compas % COMPASES_DE_LA_FRASE >= COMPASES_DE_LA_FRASE / 2 ? ROMANCE_DE_VUELTA : null;
  }

  /** El pulgar de la guitarra: el grado de la escala justo debajo de la raíz que viene (o encima, si por debajo no hay cuerda), o null. */
  function bordonDePasoHacia(raizSiguiente, raizQueSuena) {
    const estado = window.state || {};
    const escala = window.getAutoComposerScaleIntervals?.(null);
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (raizSiguiente === null || !Number.isFinite(Number(raizSiguiente)) || !Array.isArray(escala) || !Number.isFinite(tonica)) return null;
    // La raíz que viene, en la octava más cercana a la que el pulgar está tocando: se llega andando, no de un salto.
    const destino = raizQueSuena + ((Math.round(Number(raizSiguiente) - raizQueSuena) % 12) + 18) % 12 - 6;
    const enLaEscala = (altura) => escala.some((intervalo) => (altura - tonica - intervalo) % 12 === 0);
    return [destino - 1, destino - 2, destino + 2, destino + 1].find((altura) => altura >= 40 && enLaEscala(altura)) ?? null;
  }

  if (window.RiffDeBajoDeCancion) Object.assign(window.RiffDeBajoDeCancion, { cierreDeLaUltimaVuelta, vueltaDelRomance, bordonDePasoHacia });
})();
