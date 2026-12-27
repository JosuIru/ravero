/**
 * LA VUELTA QUE BAJA — en el blues la banda no toca todas las vueltas igual (2026-11-18).
 * ============================================================================
 * Juez de caras: las seis caras de blues daban SIN-RESPIRO. Medido en jump-blues (canción entera): siete vueltas de doce
 * seguidas —84 compases de verso— con las mismas seis pistas y la misma densidad, luego el solo y la vuelta final; el
 * tramo más vacío de la canción seguía al 88 % del más lleno. La forma del blues no tiene puente ni break (el «Bridge»
 * rompía la cuadrícula de doce, ver arrangement-sections.js), y las rupturas de la forma van de 4, 8 o 16 compases: aquí
 * no caben.
 *
 * Lo que hace una banda de blues: en alguna vuelta del medio «la baja». La forma no se toca —la vuelta sigue siendo un
 * verso de doce con su armonía y su turnaround—; cambia QUIÉN toca en ella. Cada canción saca una carta (por su número,
 * ?n= suena igual; las cuatro salen en cada tanda de cuatro canciones):
 *   baja       · se quedan el bajo, el solista y UNO de los que acompañan (piano o guitarra rítmica, según la canción),
 *                tocando más suave; la batería, bombo en el 1 y el 3 bajo el plato, sin caja. Once compases: en el
 *                duodécimo la batería vuelve a lo suyo y prepara la entrada de todos.
 *   stop-time  · ocho compases en los que la banda da solo el golpe del 1 y el solista canta en el aire; los cuatro
 *                últimos (del V al turnaround) entra todo el mundo.
 *   sin        · esta canción no baja: tampoco puede convertirse en la fórmula de todas.
 * Con muchas vueltas seguidas (cinco candidatas o más) hay dos, una en cada mitad y una de cada clase.
 * Nunca la primera vuelta (presenta el tema) ni la que desemboca en el solo o en el final (se llega de lleno).
 *
 * Tres enganches: las notas se quitan al escribir el clip (escenas-ab.js, el punto único de salida), la capa se veta
 * también al sonar (track-step-trigger.js) y el baterista pide aquí su patrón (band-composer.js).
 * En band-composer la pregunta va DESPUÉS de la frase de cuatro (que guarda en caché el patrón del verso y no lo soltaría
 * hasta la frase siguiente) y del relleno, que en esa vuelta no toca: el bombo en el 1 y el 3 bajo el ride, sin caja, o
 * el golpe del stop-time.
 * Knob: window.VUELTA_QUE_BAJA = false.
 */
(function () {
  'use strict';

  const GENEROS_CON_VUELTA = /^blues$/;
  const CARTAS = ['baja', 'stop-time', 'baja', 'sin'];
  const COMPASES_DE_LA_VUELTA = 12;
  const COMPASES_DEL_STOP_TIME = 8;
  const VUELTAS_PARA_DOS = 5;                 // candidatas a partir de las cuales la canción baja dos veces
  const SUAVE = 0.7;                          // lo que acompaña en la vuelta que baja toca al 70 % de su fuerza
  const SIEMPRE_SUENAN = /^(bass|guitar_lead|lead|melody|voz|vocal)/;
  const ACOMPANANTES_QUE_SE_QUEDAN = ['keys', 'guitar_rhythm'];
  // La batería de cada carta, en 16 pasos. En la que baja no hay `ride`: sigue el del baterista (el shuffle del plato,
  // flojo) sobre el bombo en el 1 y el 3, sin caja ni charles. En el stop-time el plato también calla: solo el golpe del 1.
  const SILENCIO = new Array(16).fill(0);
  const golpesEn = (...pasos) => SILENCIO.map((nada, paso) => (pasos.includes(paso) ? 1 : 0));
  const BATERIA_POR_CARTA = {
    baja: { kick: golpesEn(0, 8), snare: SILENCIO, hihat: SILENCIO, clap: SILENCIO },
    'stop-time': { kick: golpesEn(0), snare: golpesEn(0), hihat: SILENCIO, clap: SILENCIO, ride: SILENCIO },
  };

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const pasosDelCompas = () => Math.max(1, Number(window.STEPS) || 16);
  const indiceEstable = (clave, cuantos) => (window.Semillas && typeof window.Semillas.indiceEstable === 'function'
    ? window.Semillas.indiceEstable(clave, cuantos) : 0);

  // Para elegir QUÉ vuelta: indiceEstable repartía mal entre canciones vecinas (medido: la 2.ª y la 5.ª vuelta en tres
  // canciones seguidas). La misma mezcla multiplicativa que usan las otras barajas por canción.
  const tirada = (cancion, sal, cuantos) => (((Math.imul(cancion + sal, 2654435761) >>> 0) >>> 9) % Math.max(1, cuantos));

  function activa(genero) {
    return window.VUELTA_QUE_BAJA !== false && GENEROS_CON_VUELTA.test(String(genero || '').toLowerCase());
  }

  /** La carta de la canción: bolsa sin reemplazo, barajada distinta en cada tanda de cuatro canciones. */
  function cartaDe(genero) {
    const cancion = numeroDeCancion();
    const tanda = Math.floor(cancion / CARTAS.length);
    const bolsa = CARTAS.slice();
    for (let hueco = bolsa.length - 1; hueco > 0; hueco -= 1) {
      const otro = indiceEstable(`${genero}|vuelta-que-baja|${tanda}|${hueco}`, hueco + 1);
      [bolsa[hueco], bolsa[otro]] = [bolsa[otro], bolsa[hueco]];
    }
    return bolsa[cancion % bolsa.length];
  }

  /** Qué vueltas bajan en esta canción: { ordinal del verso → carta }. Las candidatas son los versos 2.º … antepenúltimo. */
  function vueltasDeLaCancion(genero, apariciones) {
    const carta = cartaDe(genero);
    const candidatas = [];
    for (let ordinal = 2; ordinal <= apariciones - 2; ordinal += 1) candidatas.push(ordinal);
    const elegidas = new Map();
    if (carta === 'sin' || !candidatas.length) return elegidas;
    const cancion = numeroDeCancion();
    if (candidatas.length < VUELTAS_PARA_DOS) {
      elegidas.set(candidatas[tirada(cancion, 17, candidatas.length)], carta);
      return elegidas;
    }
    // Dos, una en cada mitad y con una vuelta entera de por medio como poco; la segunda, de la otra clase.
    const mitad = Math.floor(candidatas.length / 2);
    const primeraMitad = candidatas.slice(0, mitad);
    const segundaMitad = candidatas.slice(mitad + 1);
    elegidas.set(primeraMitad[tirada(cancion, 17, primeraMitad.length)], carta);
    elegidas.set(segundaMitad[tirada(cancion, 53, segundaMitad.length)], carta === 'baja' ? 'stop-time' : 'baja');
    return elegidas;
  }

  /** ¿La sección (lo que devuelve BandComposer.getCurrentSection) es una vuelta que baja? → { carta, compas } o null. */
  function vueltaDeLaSeccion(genero, seccion) {
    if (!activa(genero) || !seccion || seccion.section !== 'verse') return null;
    if (Number(seccion.bars) !== COMPASES_DE_LA_VUELTA) return null;
    // Se llega de lleno al solo y al final: la vuelta que desemboca en otra cosa que un verso no baja.
    if (!seccion.nextSection || seccion.nextSection.section !== 'verse') return null;
    const carta = vueltasDeLaCancion(String(genero).toLowerCase(), Number(seccion.apariciones) || 0).get(Number(seccion.ordinal));
    return carta ? { carta, compas: Math.max(0, Number(seccion.barInSection) || 0) } : null;
  }

  // Una consulta de la forma por compás, no por nota. La llave lleva la canción y el reloj de la forma: la forma se
  // reajusta al empezar la canción (nace provisional), y una respuesta guardada de antes vetaría compases que ya no tocan.
  const cacheDeVueltas = new Map();
  function vueltaEn(genero, compasAbsoluto) {
    if (!activa(genero) || !window.BandComposer || typeof window.BandComposer.getCurrentSection !== 'function') return null;
    const compas = Math.max(0, Math.round(Number(compasAbsoluto) || 0));
    const reloj = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compas) : null;
    const llave = `${genero}|${numeroDeCancion()}|${compas}|${reloj ? `${reloj.startBar}:${reloj.totalBars}` : ''}`;
    if (cacheDeVueltas.has(llave)) return cacheDeVueltas.get(llave);
    if (cacheDeVueltas.size > 512) cacheDeVueltas.clear();
    let vuelta = null;
    try { vuelta = vueltaDeLaSeccion(genero, window.BandComposer.getCurrentSection(genero, compas)); } catch (error) { window.RedDeFallos?.avisar(error, 'VueltaQueBaja.vueltaEn'); }
    cacheDeVueltas.set(llave, vuelta);
    return vuelta;
  }

  const acompananteQueSeQueda = () => ACOMPANANTES_QUE_SE_QUEDAN[tirada(numeroDeCancion(), 29, ACOMPANANTES_QUE_SE_QUEDAN.length)];

  /**
   * Qué hace una pista en un paso de la vuelta: 'calla', 'suave' (suena más flojo), 'golpe' (solo el 1 del compás) o
   * null (lo suyo de siempre). `pasoEnElCompas` solo importa en el stop-time.
   */
  function papelEn(genero, pista, compasAbsoluto, pasoEnElCompas) {
    const vuelta = vueltaEn(genero, compasAbsoluto);
    if (!vuelta) return null;
    const capa = String(pista || '').toLowerCase();
    if (vuelta.carta === 'baja') {
      if (SIEMPRE_SUENAN.test(capa)) return null;
      return capa === acompananteQueSeQueda() ? 'suave' : 'calla';
    }
    // Stop-time: el solista canta entero; los demás, bajo incluido, dan el golpe del 1 durante ocho compases.
    if (vuelta.compas >= COMPASES_DEL_STOP_TIME || /^(guitar_lead|lead|melody|voz|vocal)/.test(capa)) return null;
    return (Number(pasoEnElCompas) || 0) < 2 ? 'golpe' : 'calla';
  }

  /** Al sonar (track-step-trigger): false si la capa calla en este paso; null si no opina. */
  function capaSuena(genero, pista, pasoAbsoluto) {
    if (!activa(genero)) return null;
    const pasos = pasosDelCompas();
    const paso = Math.max(0, Math.round(Number(pasoAbsoluto) || 0));
    return papelEn(genero, pista, Math.floor(paso / pasos), paso % pasos) === 'calla' ? false : null;
  }

  /** Al escribir el clip (escenas-ab): quita las notas de quien calla, suaviza al que se queda y acorta el golpe. */
  function aplicarAlClip(clip, clipMidi, genero, pista) {
    if (!clip || !clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length || !activa(genero)) return;
    const pasos = pasosDelCompas();
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    // EN SU SITIO, SIN CAMBIAR DE LISTA (medido el mismo día): con `notes = notes.filter(…)` cada clip de blues estrenaba
    // lista aunque no se quitara nada, y quien guardaba la original dejaba de verla — el solista cambiaba sus cierres de
    // frase en 34 compases FUERA de la vuelta (y antes de ella). Se recorre hacia atrás y se quita con splice.
    for (let indice = clipMidi.notes.length - 1; indice >= 0; indice -= 1) {
      const nota = clipMidi.notes[indice];
      const inicio = Math.max(0, Math.round(Number(nota.startStep) || 0));
      const papel = papelEn(genero, pista, compasDeInicio + Math.floor(inicio / pasos), inicio % pasos);
      if (papel === 'calla') { clipMidi.notes.splice(indice, 1); continue; }
      // Marcada para que refrescar el mismo clip no la suavice dos veces.
      if (papel === 'suave' && !nota.__vueltaQueBaja) {
        nota.velocity = Math.max(1, Math.round((Number(nota.velocity) || 80) * SUAVE));
        nota.__vueltaQueBaja = true;
      }
      if (papel === 'golpe') nota.durationSteps = Math.min(Math.max(1, Number(nota.durationSteps) || 1), 2);
    }
  }

  /** Para el baterista (band-composer): el patrón del compás (copia, en 16 pasos), o null si toca lo suyo. */
  function bateria(genero, seccion) {
    const vuelta = vueltaDeLaSeccion(genero, seccion);
    if (!vuelta) return null;
    // El último compás de la vuelta que baja y los cuatro últimos del stop-time son de la batería de siempre (y su relleno).
    const compasesDeLaCarta = vuelta.carta === 'baja' ? COMPASES_DE_LA_VUELTA - 1 : COMPASES_DEL_STOP_TIME;
    if (vuelta.compas >= compasesDeLaCarta) return null;
    const patron = BATERIA_POR_CARTA[vuelta.carta];
    return Object.fromEntries(Object.entries(patron).map(([pieza, golpes]) => [pieza, golpes.slice()]));
  }

  window.VueltaQueBaja = { cartaDe, vueltasDeLaCancion, vueltaEn, papelEn, capaSuena, aplicarAlClip, bateria };
})();
