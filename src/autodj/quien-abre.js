/**
 * QUIÉN ABRE — la intro no la tocan siempre los mismos (2026-11-19).
 * ============================================================================
 * Detector de fórmulas (npm run formulas, mapa de 16 géneros): «las mismas capas en la intro» era el gesto más
 * repetido —8 géneros con las mismas pistas abriendo en 4 de 4 canciones— y en varios las pistas entraban además en el
 * mismo orden y en el mismo compás. Los primeros segundos de cada canción eran los mismos.
 *
 * Aquí la forma no se toca (la intro dura lo que dura): cambia QUIÉN toca en ella. Cada canción saca una carta (por su
 * número, ?n= suena igual; las cuatro salen en cada tanda de cuatro canciones):
 *   todos          · la intro de siempre.
 *   sin-bajo       · el bajo espera a la segunda mitad: abre la armonía sobre la batería.
 *   sin-teclas     · la primera mitad sin teclas ni acordes: abren la guitarra rítmica y el colchón con el bajo.
 *   teclas-y-bajo  · la primera mitad solo con teclas o acordes y el bajo: guitarra, colchón, cuerdas y metales entran a
 *                    mitad.
 *   escalera       · teclas o acordes desde el principio, la guitarra rítmica a los dos compases, colchón y cuerdas
 *                    después, y el bajo y los metales a mitad.
 * Las cartas QUITAN familias con nombre, no eligen «una capa»: así no hace falta saber qué pistas tiene la canción, y si
 * la familia que se queda no existe la intro abre con bajo y batería, que también es una intro. (Primera versión, medida
 * con el detector: «solo la armonía» sonaba igual que «sin bajo», porque el color ya entraba tarde.)
 * La batería no se toca: su arranque ya tiene sus propias reglas. Géneros: todos desde el 12-14 salvo GENEROS_SIN_CARTA.
 *
 * Dos enganches, los mismos que la vuelta que baja: las notas se quitan al escribir el clip (escenas-ab.js) y la capa se
 * veta también al sonar (track-step-trigger.js; la guarda de audibilidad le pone un patrón de reserva al clip que queda
 * sin notas). Para apagarlo: window.QuienAbre.apagado = true (el interruptor vive en el namespace: el censo de globals
 * pide no sumar uno por módulo).
 */
(function () {
  'use strict';

  // + blues, salsa y rock (11-19: en las cuatro canciones abrían los mismos: bajo, teclas y colchón en blues; bajo, tres,
  // piano y metales en salsa —la clave la sigue llevando la percusión, que aquí no se toca—; bajo y riff en rock).
  // + TODOS (2026-12-14, detector sobre los 65 géneros: «las mismas capas en la intro» en 4 de 4 canciones de 33 de ellos, y
  // el mismo orden y compás de entrada en 13). Fuera: trance (su intro de DJ es el género y ya varía de largo), dark (su
  // forma la lleva su propio director) e ingravidez (la órbita tiene su despegue). Las caras con `abrenSolas` siguen mandando.
  const GENEROS_SIN_CARTA = /^(trance|dark|ingravidez)$/;
  const tieneCarta = (genero) => Boolean(genero) && !GENEROS_SIN_CARTA.test(genero);
  const CARTAS = ['todos', 'sin-bajo', 'sin-teclas', 'teclas-y-bajo', 'escalera'];
  // EL CLUB TIENE SUS CARTAS (2026-11-19, detector de fórmulas: la intro de hard techno la abrían el bajo sinte y el sinte
  // principal en las cuatro canciones). En el club no hay teclas ni guitarra: lo que cambia es cuánto tarda en entrar lo
  // que no es batería. todos · sin-bajo (el sinte sobre el bombo, el bajo a mitad) · solo-ritmo (la primera mitad, bombo
  // y percusión solos: la intro del DJ) · sin-sinte (bombo y bajo, el sinte a mitad).
  const GENEROS_DE_CLUB = /^(hardtechno|drumandbass|dnb|techno|acid|gabber|hardcore|industrial|edm|techhouse|deephouse|minimal|dubstep|psytrance|goa|house|jungle|breakbeat)$/;
  const CARTAS_DE_CLUB = ['todos', 'sin-bajo', 'solo-ritmo', 'sin-sinte'];
  const INTRO_MINIMA = 4;
  const INTRO_MAXIMA = 32;
  const ESPERA_MAXIMA = 8;
  const ES_AMBIENTE = /^(texture|atmos|pad|synth_pad)/;
  const ES_BAJO = /^(bass|bass_synth|bass_mid|sub|reese|808)/;
  const ES_TECLAS = /^(keys|chords|organ)/;
  const ES_GUITARRA_RITMICA = /^guitar_rhythm/;
  const ES_COLCHON = /^(pad|strings)/;
  const ES_BATERIA = /(kick|snare|hihat|hat|clap|tom|perc|drum|ride|crash|cymbal|shaker|rim)/;
  // Los metales (11-19, para salsa): esperan cuando abren «solo teclas y bajo» y entran a mitad en la escalera, como el
  // mambo que llega cuando el montuno ya está asentado.
  const ES_METALES = /^(brass|horns|trumpet|trombone|sax)/;

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const pasosDelCompas = () => Math.max(1, Number(window.STEPS) || 16);
  const tirada = (cancion, sal, cuantos) => (((Math.imul(cancion + sal, 2654435761) >>> 0) >>> 9) % Math.max(1, cuantos));

  function activa(genero) {
    return !(window.QuienAbre && window.QuienAbre.apagado === true) && tieneCarta(String(genero || '').toLowerCase());
  }

  /** La carta de la canción: bolsa sin reemplazo, barajada distinta en cada tanda de cuatro canciones. */
  function cartaDe(genero) {
    const cancion = numeroDeCancion();
    // En el club, paso 3 sobre cuatro cartas: cuatro canciones seguidas, cuatro aperturas.
    if (GENEROS_DE_CLUB.test(String(genero || '').toLowerCase())) return CARTAS_DE_CLUB[(cancion * 3) % CARTAS_DE_CLUB.length];
    const tanda = Math.floor(cancion / CARTAS.length);
    const bolsa = CARTAS.slice();
    for (let hueco = bolsa.length - 1; hueco > 0; hueco -= 1) {
      const otro = tirada(tanda, 71 + hueco, hueco + 1);
      [bolsa[hueco], bolsa[otro]] = [bolsa[otro], bolsa[hueco]];
    }
    // Cada tanda empieza por una carta distinta (medido: la 1.ª y la 6.ª canción abrían igual, las dos en escalera).
    return bolsa[(cancion + tanda * 2) % bolsa.length];
  }

  // Dónde cae el compás dentro de la intro: { dentro, largo } o null si no es intro. Una consulta por compás (caché con
  // el reloj de la forma en la llave: la forma nace provisional y se reajusta al empezar la canción).
  const cacheDeIntros = new Map();
  function lugarEnLaIntro(compasAbsoluto) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    const compas = Math.max(0, Math.round(Number(compasAbsoluto) || 0));
    const reloj = window.getAutoComposerPhaseAtBar(compas);
    if (!reloj || reloj.key !== 'intro') return null;
    const llave = `${numeroDeCancion()}|${compas}|${reloj.startBar}:${reloj.totalBars}`;
    if (cacheDeIntros.has(llave)) return cacheDeIntros.get(llave);
    if (cacheDeIntros.size > 256) cacheDeIntros.clear();
    const inicio = Math.max(0, Math.round(Number(reloj.startBar) || 0));
    let largo = 0;
    while (largo < INTRO_MAXIMA && (window.getAutoComposerPhaseAtBar(inicio + largo) || {}).key === 'intro') largo += 1;
    // Solo la intro que abre la canción: si la fase «intro» reaparece más adelante, no es esta.
    const lugar = (compas >= inicio && compas < inicio + largo && largo >= INTRO_MINIMA) ? { dentro: compas - inicio, largo } : null;
    cacheDeIntros.set(llave, lugar);
    return lugar;
  }

  // LA CARA QUE DICE QUIÉN ABRE (2026-12-04, balada-que-crece, el usuario: «que la balada empiece solo con cuerda»). Medido
  // en el render: la intro era el tramo más fuerte de la canción —el sub a −11 dB desde el primer compás— y el pico no
  // subía sobre ella. El plan de capas de la cara no gobierna ni el bajo ni la batería, así que su arco («cuerda sola →
  // la voz → entra la máquina») empezaba ya con máquina. La receta lo declara con `abrenSolas: ['pad', 'strings']`
  // (prefijos de pista): en TODA la intro callan las demás capas y la batería; es de la cara, no una carta que se sortea.
  function lasQueAbrenSolas(genero) {
    if (window.QuienAbre && window.QuienAbre.apagado === true) return null;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || !Array.isArray(receta.abrenSolas) || !receta.abrenSolas.length) return null;
    return String(receta.genre || '').toLowerCase() === String(genero || '').toLowerCase() ? receta.abrenSolas : null;
  }
  const caraConSolas = (genero) => Boolean(lasQueAbrenSolas(genero) || lasQueCierranSolas(genero));
  // …Y QUIÉN CIERRA (2026-12-05, misma cara: su arco acaba «la cuerda se queda sola otra vez»). `cierranSolas` hace en el
  // outro lo que `abrenSolas` en la intro.
  function lasQueCierranSolas(genero) {
    if (window.QuienAbre && window.QuienAbre.apagado === true) return null;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || !Array.isArray(receta.cierranSolas) || !receta.cierranSolas.length) return null;
    return String(receta.genre || '').toLowerCase() === String(genero || '').toLowerCase() ? receta.cierranSolas : null;
  }
  function estaEnElOutro(compasAbsoluto) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return false;
    const reloj = window.getAutoComposerPhaseAtBar(Math.max(0, Math.round(Number(compasAbsoluto) || 0)));
    return Boolean(reloj && reloj.key === 'outro');
  }
  /** Las pistas que suenan solas en este compás por decisión de la cara (intro u outro), o null si aquí suena todo. */
  function solasEnEsteCompas(genero, compasAbsoluto) {
    const abren = lasQueAbrenSolas(genero);
    if (abren && lugarEnLaIntro(compasAbsoluto)) return abren;
    const cierran = lasQueCierranSolas(genero);
    return (cierran && estaEnElOutro(compasAbsoluto)) ? cierran : null;
  }

  /**
   * ¿Calla esta pieza de batería en este paso porque la cara abre sin ella? (la consulta drumPhaseGate). Solo las piezas
   * de batería: por esa puerta pasan también el colchón y el bajo de patrón (medido: sin este filtro la cuerda perdía
   * media intro).
   */
  function bateriaCalla(pista, pasoAbsoluto) {
    const estado = window.state || {};
    if (!ES_BATERIA.test(String(pista || '').toLowerCase()) || !caraConSolas(estado.autoComposerGenre)) return false;
    const paso = Number.isFinite(pasoAbsoluto) ? pasoAbsoluto : Number(estado.playbackStepCounter) || 0;
    return Boolean(solasEnEsteCompas(estado.autoComposerGenre, Math.floor(Math.max(0, paso) / pasosDelCompas())));
  }

  /** ¿La pista calla en este compás de la intro? true = calla; false = suena como siempre. */
  function callaEnLaIntro(genero, pista, compasAbsoluto) {
    if (caraConSolas(genero)) {
      const capaDeLaCara = String(pista || '').toLowerCase();
      const solas = solasEnEsteCompas(genero, compasAbsoluto);
      if (ES_BATERIA.test(capaDeLaCara) || !solas) return false;
      return !solas.some((prefijo) => capaDeLaCara.startsWith(String(prefijo).toLowerCase()));
    }
    if (!activa(genero)) return false;
    const carta = cartaDe(genero);
    if (carta === 'todos') return false;
    const lugar = lugarEnLaIntro(compasAbsoluto);
    if (!lugar) return false;
    const capa = String(pista || '').toLowerCase();
    if (ES_BATERIA.test(capa)) return false;   // la batería no se toca: su arranque tiene sus reglas
    // LA ESPERA TIENE TOPE (2026-12-28, el usuario: «las intros a veces se quedan un poco pobres»). Medido con el lector
    // intros-y-breaks: con la intro de 32 compases, «mitad» eran 16 compases de bombo y charles solos (acid, techno), medio
    // minuto sin una nota. Quien espera entra como tarde a los ocho compases, dure lo que dure la intro.
    const mitad = Math.min(ESPERA_MAXIMA, Math.max(2, Math.floor(lugar.largo / 2)));
    const antesDeLaMitad = lugar.dentro < mitad;
    const esBajo = ES_BAJO.test(capa);
    const esTeclas = ES_TECLAS.test(capa);
    const esGuitarra = ES_GUITARRA_RITMICA.test(capa);
    const esColchon = ES_COLCHON.test(capa);
    const esMetales = ES_METALES.test(capa);
    if (carta === 'sin-bajo') return esBajo && antesDeLaMitad;
    // «Solo ritmo» deja pasar el ambiente a media espera: la textura o el colchón asoman bajo el bombo antes de que entren
    // el bajo y el sinte. Con el ritmo desnudo hasta el final, la intro eran dos escalones y nada entre ellos.
    if (carta === 'solo-ritmo') return ES_AMBIENTE.test(capa) ? lugar.dentro < Math.floor(mitad / 2) : antesDeLaMitad;
    if (carta === 'sin-sinte') return !esBajo && antesDeLaMitad;
    if (carta === 'sin-teclas') return esTeclas && antesDeLaMitad;
    if (carta === 'teclas-y-bajo') return (esGuitarra || esColchon || esMetales) && antesDeLaMitad;
    // Escalera: teclas desde el 0, guitarra a los dos compases, colchón a los cuatro (o a mitad, lo que llegue antes) y
    // el bajo a mitad. Lo demás (metales, arpegio, solista) entra cuando lo decida su arreglo.
    if (esBajo || esMetales) return antesDeLaMitad;
    if (esGuitarra) return lugar.dentro < Math.min(mitad, 2);
    if (esColchon) return lugar.dentro < Math.min(mitad, 4);
    return false;
  }

  /** Al sonar (track-step-trigger): false si la capa calla en este paso; null si no opina. */
  function capaSuena(genero, pista, pasoAbsoluto) {
    if (!activa(genero) && !caraConSolas(genero)) return null;
    return callaEnLaIntro(genero, pista, Math.floor(Math.max(0, Math.round(Number(pasoAbsoluto) || 0)) / pasosDelCompas())) ? false : null;
  }

  /** Al escribir el clip (escenas-ab): quita, en su sitio, las notas de quien todavía no ha entrado. */
  function aplicarAlClip(clip, clipMidi, genero, pista) {
    if (!clip || !clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length || (!activa(genero) && !caraConSolas(genero))) return;
    const pasos = pasosDelCompas();
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    for (let indice = clipMidi.notes.length - 1; indice >= 0; indice -= 1) {
      const inicio = Math.max(0, Math.round(Number(clipMidi.notes[indice].startStep) || 0));
      if (callaEnLaIntro(genero, pista, compasDeInicio + Math.floor(inicio / pasos))) clipMidi.notes.splice(indice, 1);
    }
  }

  window.QuienAbre = { apagado: false, cartaDe, lugarEnLaIntro, callaEnLaIntro, capaSuena, aplicarAlClip, bateriaCalla, caraAbreSola: (genero) => Boolean(lasQueAbrenSolas(genero)) };
})();
