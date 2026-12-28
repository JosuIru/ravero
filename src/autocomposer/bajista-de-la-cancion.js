/**
 * EL BAJISTA DE LA CANCIÓN — no todas las canciones de un género llevan el mismo bajo (2026-12-27).
 * ============================================================================
 * El usuario: «en alguna canción de vez en cuando quitar el bajo, cambiarlo o modificarlo por otro instrumento… es que eso
 * es lo que le da siempre el mismo sonido también». Contado en 6 canciones por género: el mismo timbre de bajo en las seis en
 * techno, trap, drill, hardcore, chillout, raggamuffin, jazz, world, orchestral, acustico…, y en 5 de 6 en house, asiandub,
 * country, gospel, metal y reggae. `aplicarBajoDeLaVuelta` (reroll-song-variation) ya cambia el grave, pero solo cuando el
 * género ha dado la vuelta entera a sus caras: quien oye seis canciones no llega nunca.
 *
 * Dos gestos, sembrados por el número de canción (el mismo enlace suena igual):
 *   · OTRA VOZ: dos de cada cinco canciones cogen un bajo de OTRAS_VOCES, que son los que ese estilo ha usado de verdad (el
 *     FM de los noventa y la monofónica en house, el eléctrico junto al contrabajo en salsa…). La línea es la misma.
 *   · SE CALLA UN RATO: una de cada cuatro se queda sin bajo en los últimos compases del groove y lo recupera al cambiar de
 *     sección. El hueco va pegado al cambio para que la vuelta del bajo SEA el cambio.
 *
 * Fuera a propósito: donde el bajo es el tema (acid, goa, trance, psytrance), donde ya rota por su cuenta (dubstep, dnb,
 * jungle, breakbeat, los duros con `bajosAfines`), el balcánico (el usuario quitó la tuba y el eléctrico el 09-03), el 808 del
 * drill y el log drum del amapiano, y los géneros con director propio.
 */
(function () {
  'use strict';

  // Por género o por `genero:cara` (la cara manda; una lista vacía la deja con lo suyo). Los nombres son bancos que existen.
  const FM = 'fm-bass-lately';         // el FM de fábrica de la caja de los noventa
  const MONO = 'bajo-sh101';           // la monofónica de bolsillo, con su suboctava
  const SIERRAS = 'bajo-outrun';       // dos sierras y filtro que abre
  const ORGANO = 'wt-bajo-garage';     // el bajo de órgano
  const DEDOS = 'bass-finger-kar';
  const PUA = 'bass-pick-kar';
  const ELECTRICO = 'bass-electric';
  const APAGADO = 'bass-electric-muted';
  const CONTRABAJO = 'upright-bass';
  const ARCO = 'double-bass';
  const OTRAS_VOCES = {
    techno: { bass_mid: [MONO, FM] }, 'techno:deep-dub': {}, 'techno:industrial-push': { bass_mid: ['reese', MONO] },
    minimal: { bass_mid: [MONO, FM] }, 'minimal:dub-techno': {}, 'minimal:dub-minimal': {},
    hardtechno: { bass_synth: ['reese', 'wt-growl', 'sub', 'infernalbass'] }, 'hardtechno:hipnotico': {}, 'hardtechno:acid-hard': {},
    hardcore: { bass_synth: [MONO, FM, 'reese'] }, 'hardcore:doom': { bass_synth: ['infernalbass', 'reese'] },
    edm: { bass_synth: [MONO, FM, 'reese'] }, 'edm:hardstyle': {}, 'edm:big-room': { bass_synth: ['reese', MONO] },
    house: { bass: [FM, MONO, ORGANO] }, 'house:soulful': { bass: [ELECTRICO, APAGADO] }, 'house:disco-house': { bass: [DEDOS, 'bass-electric-slap'] },
    'house:soulful-house': { bass: [DEDOS, APAGADO] }, 'house:dark': { bass: ['reese', MONO] }, 'house:uk-garage': {},
    deephouse: { bass: [FM, MONO] }, 'deephouse:soulful': { bass: [ELECTRICO, APAGADO] }, 'deephouse:lounge': {}, 'deephouse:jazzy-deep': { bass: [DEDOS] },
    'deephouse:organic': { bass: [DEDOS, CONTRABAJO] }, 'deephouse:dubby': {},
    techhouse: { bass: [FM, MONO] }, 'techhouse:rodante': { bass: [ELECTRICO, MONO] }, 'techhouse:tech-oscuro': { bass: ['infernalbass', MONO] },
    disco: { bass: [DEDOS, 'bass-electric-slap', APAGADO] }, 'disco:cosmica': { bass: [MONO, SIERRAS] }, 'disco:eurodisco': { bass: [SIERRAS, DEDOS] },
    synthwave: { bass: [SIERRAS, MONO] }, 'synthwave:vhs-ballad': { bass: [DEDOS] },   // sin FM: en synthwave la pista se queda muda (12-28)
    trap: { bass: ['reese'] }, 'trap:laidback': { bass: [DEDOS] }, 'trap:melodico': { bass: [FM] },
    reggaeton: { bass: [MONO, FM] }, 'reggaeton:cumbiaton': { bass: [DEDOS, APAGADO] }, 'reggaeton:trapeton': { bass: ['reese'] },
    afrobeats: { bass: [DEDOS, ELECTRICO, FM] }, 'afrobeats:amapiano': {}, 'afrobeats:afro-house': { bass: [MONO, FM] },
    'afrobeats:highlife': { bass: [DEDOS, PUA] }, 'afrobeats:azonto': { bass: [FM, DEDOS] },
    hiphop: { bass: [DEDOS, CONTRABAJO, APAGADO] }, 'hiphop:cloud': { bass: ['reese'] }, 'hiphop:bounce': { bass: [MONO] },
    lofi: { bass: [CONTRABAJO, DEDOS] },
    chillout: { bass: [DEDOS] }, 'chillout:lounge': { bass: [APAGADO] }, 'chillout:balearic': { bass: [ELECTRICO, FM] },
    asiandub: { bass: [DEDOS, 'reese'] }, 'asiandub:tabla-jungle': {},
    raggamuffin: { bass: [MONO, FM] }, 'raggamuffin:dubwise': { bass: [DEDOS, APAGADO] }, 'raggamuffin:consciente': { bass: [DEDOS, APAGADO] },
    'raggamuffin:singjay': { bass: [DEDOS, MONO] }, 'raggamuffin:soundsystem': {}, 'raggamuffin:dancehall-trap': {},
    reggae: { bass: [APAGADO, ELECTRICO] }, 'reggae:steppers': { bass: [APAGADO] }, 'reggae:rocksteady': { bass: [CONTRABAJO, APAGADO] }, 'reggae:nyabinghi': {},
    gospel: { bass: [DEDOS, ELECTRICO] }, soul: { bass: [DEDOS, ELECTRICO, APAGADO] },
    rnb: { bass: [APAGADO, FM] }, funk: { bass: [DEDOS, 'bass-electric-slap', APAGADO] },
    pop: { bass: [DEDOS, PUA, APAGADO] }, 'pop:synthpop': { bass: [MONO, SIERRAS] }, 'pop:nocturno': { bass: ['sub', FM] },
    rock: { bass: [DEDOS, PUA, ELECTRICO] }, 'rock:stoner': {}, hardrock: { bass: [DEDOS, PUA] }, grunge: { bass: [DEDOS, PUA, ELECTRICO] },
    punk: { bass: [ELECTRICO, PUA] }, metal: { bass: [PUA, DEDOS] },
    country: { bass: [DEDOS] }, 'country:bluegrass': {}, 'country:cajun': {},
    blues: { bass: [CONTRABAJO, ELECTRICO, DEDOS] }, 'blues:delta': {},
    jazz: { bass: [ARCO] }, 'jazz:blues-shuffle': { bass: [DEDOS] }, 'jazz:bossa': { bass: [DEDOS] },
    salsa: { bass: [DEDOS] }, 'salsa:son': {}, latin: { bass: [DEDOS, APAGADO] }, 'latin:rumba-guaguanco': {}, 'latin:son-cubano': {},
    world: { bass: [ARCO] }, 'world:afro-oeste': { bass: [DEDOS, ELECTRICO] }, 'world:andina': { bass: [DEDOS] },
    acustico: { bass: [DEDOS, ARCO] }, orchestral: { bass: [ARCO] }, cinematic: { bass: [ARCO, 'sub'] }, 'cinematic:orquesta-y-beat-lento': {},
  };

  // EL BAJO NUEVO, A LA ALTURA DEL DE SIEMPRE: dB por `genero:voz` (o `genero:cara:voz`, que manda), medidos con la misma
  // canción y la pista sola, con y sin cambio (12-28, 120 parejas). Sin esto el FM quedaba 8-16 dB por debajo —la canción «con
  // otro bajo» era una canción sin bajo— y el contrabajo de lofi, 15 por encima. Es la media de sonoridad y energía: si el de
  // siempre es un `sub`, la sonoridad sola lo da por flojo y pedía bajar el nuevo de más.
  const NIVEL_DE_LA_VOZ = {
    'techno:fm-bass-lately': 17, 'techno:reese': 6.5, 'techno:bajo-sh101': 3, 'minimal:fm-bass-lately': 15, 'minimal:bajo-sh101': 2,
    'hardtechno:infernalbass': -5, 'hardtechno:reese': -1.5, 'hardcore:fm-bass-lately': 10, 'edm:reese': -10,
    'house:fm-bass-lately': 10, 'house:bajo-sh101': -3.5, 'house:reese': -3.5, 'deephouse:fm-bass-lately': 11.5,
    'deephouse:bass-finger-kar': -5.5, 'deephouse:upright-bass': 7, 'techhouse:fm-bass-lately': 4, 'techhouse:bajo-sh101': -2,
    'techhouse:infernalbass': -3, 'disco:bass-electric-muted': 1.5, 'disco:bajo-outrun': 4, 'disco:cosmica:bajo-sh101': -13, 'disco:cosmica:bajo-outrun': -13,
    'synthwave:bajo-sh101': 2, 'trap:reese': 5, 'trap:bass-finger-kar': 5.5, 'trap:fm-bass-lately': 11,
    'reggaeton:bajo-sh101': -3, 'reggaeton:fm-bass-lately': 12.5, 'reggaeton:reese': -1.5,
    'reggaeton:cumbiaton:bass-finger-kar': 3, 'reggaeton:cumbiaton:bass-electric-muted': 4,
    'afrobeats:fm-bass-lately': 10, 'afrobeats:bass-finger-kar': 9, 'hiphop:reese': 1.5, 'hiphop:bass-finger-kar': -7,
    'hiphop:bass-electric-muted': -7, 'lofi:upright-bass': -15, 'chillout:bass-electric': 14, 'chillout:bass-finger-kar': 17,
    'chillout:bass-electric-muted': 3, 'asiandub:reese': -3, 'raggamuffin:fm-bass-lately': 9,
    'reggae:bass-electric': 14, 'reggae:upright-bass': 6, 'gospel:bass-finger-kar': 14, 'gospel:bass-electric': -3,
    'rnb:bass-electric-muted': 2.5, 'rnb:fm-bass-lately': 3.5, 'pop:synthpop:bajo-sh101': -22, 'pop:synthpop:bajo-outrun': -22,
    'pop:fm-bass-lately': -4, 'country:bass-finger-kar': -4.5, 'blues:bass-electric': -6, 'blues:bass-finger-kar': -6,
    'blues:upright-bass': 3, 'jazz:double-bass': -10.5, 'jazz:bass-finger-kar': -6.5, 'latin:bass-finger-kar': 7.5,
    'latin:bass-electric-muted': 3, 'world:bass-finger-kar': -11.5, 'world:bass-electric': -12, 'world:double-bass': -11,
    'acustico:bass-finger-kar': -9,
  };

  // Quién puede callarse un rato y cuánto: ocho compases sobre un bombo que sigue; cuatro donde la banda sostiene.
  const SE_CALLA = /^(techno|minimal|hardtechno|hardcore|edm|house|deephouse|techhouse|disco|synthwave|trap|reggaeton|afrobeats|hiphop|lofi|chillout|asiandub|raggamuffin|reggae|soul|rnb|funk|pop|rock|grunge|country|latin)$/;
  const HUECO_LARGO = /^(techno|minimal|hardtechno|hardcore|edm|house|deephouse|techhouse|trap)$/;
  const ES_BAJO = /^(bass($|_)|reese|sub$|808)/;
  const DE_CADA_CINCO = 2;
  const CADA_CUANTAS_CALLA = 4;

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const pasosDelCompas = () => Math.max(1, Number(window.STEPS) || 16);
  const indice = (clave, cuantos) => (window.Semillas ? window.Semillas.indiceEstable(clave, cuantos) : 0);
  const esReal = (banco) => Object.prototype.hasOwnProperty.call(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}, banco);

  function vocesDe(genero, cara) {
    return OTRAS_VOCES[`${genero}:${cara}`] || OTRAS_VOCES[genero] || {};
  }

  /** ¿Esta canción cambia de bajo? Bolsa de cinco: dos canciones, nunca al azar puro (no salen cuatro seguidas iguales). */
  function cambiaDeVoz(genero, cancion) {
    const salida = indice(`${genero}|bajista`, 5);
    const sitio = (cancion * 2 + salida) % 5;   // paso 2 sobre 5: las que cambian no van pegadas en cada tanda
    return sitio < DE_CADA_CINCO;
  }

  /** Pone en la receta de ESTA canción (ya es una copia) el bajo que le toca. Lo llama aplicarVueltaDeLaCara. */
  function elegirVoz(generoPedido, estado) {
    const receta = estado && estado.autoComposerSongRecipe;
    const genero = String(generoPedido || '').toLowerCase();
    if (!receta || receta.bajistaDeLaCancion || receta.sinBajo || receta.timbresFijos === true || window.BajistaDeLaCancion?.apagado === true) return null;
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    if (!cambiaDeVoz(genero, cancion)) return null;
    const pistas = Object.entries(vocesDe(genero, receta.name));
    if (!pistas.length) return null;
    const mapa = (window.GENRE_TRACK_INSTRUMENTS || {})[genero] || {};
    const cambio = {};
    for (const [pista, voces] of pistas) {
      const deSiempre = (receta.bancos || {})[pista] || (pista === 'bass_mid' ? null : receta.bassBank) || mapa[pista];
      // Ni la que ya lleva ni la que toca otra pista de la cara: dos voces iguales se suman o se anulan.
      const ocupadas = new Set([deSiempre, receta.lead, ...Object.entries(receta.bancos || {}).filter(([otra]) => otra !== pista).map(([, banco]) => banco)]);
      const libres = voces.filter((banco) => !ocupadas.has(banco));
      if (!libres.length) continue;
      // En rotación: dos canciones seguidas con cambio no estrenan el mismo bajo.
      cambio[pista] = libres[(Math.floor(cancion * DE_CADA_CINCO / 5) + indice(`${genero}|${pista}|voz`, libres.length)) % libres.length];
    }
    if (!Object.keys(cambio).length) return null;
    receta.bancos = { ...(receta.bancos || {}), ...cambio };
    // `bassBank` acompaña: de él cuelgan la precarga del banco y la asignación del canal en la frontera de canción.
    if (cambio.bass) receta.bassBank = cambio.bass;
    receta.bajistaDeLaCancion = cambio;   // traza para quienSono y las varas
    return cambio;
  }

  /** Lo que hay que subir o bajar esta voz en esta canción (lo suma la tabla de mezcla); 0 si el bajo es el de siempre. */
  function dbDeLaVoz(genero, pista, banco) {
    const cambio = ((window.state || {}).autoComposerSongRecipe || {}).bajistaDeLaCancion;
    if (!cambio || cambio[pista] !== banco) return 0;
    const generoPedido = String(genero || '').toLowerCase();
    const cara = window.state.autoComposerSongRecipe.name;
    return Number(NIVEL_DE_LA_VOZ[`${generoPedido}:${cara}:${banco}`] ?? NIVEL_DE_LA_VOZ[`${generoPedido}:${banco}`]) || 0;
  }

  // ───────────────────────────── El rato sin bajo ─────────────────────────────
  function seCallaEnEstaCancion(genero) {
    if (!SE_CALLA.test(genero) || window.BajistaDeLaCancion?.apagado === true) return false;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (receta && (receta.sinBajo || Array.isArray(receta.abrenSolas))) return false;
    return (numeroDeCancion() + indice(`${genero}|calla`, CADA_CUANTAS_CALLA)) % CADA_CUANTAS_CALLA === 0;
  }

  const huecos = new Map();   // el hueco de la canción: [primer compás, compás de la vuelta], o null si no cabe
  const faseEn = (compas) => String((window.getAutoComposerPhaseAtBar(compas) || {}).key || '');
  const VUELVE_CON = /^(build|peak)$/;

  /**
   * El hueco va al final del primer groove que dé para ello: el doble de largo, para que el bajo ya se haya hecho oír, y
   * seguido de una subida o un pico. Si detrás viene el break no vale: serían dieciséis compases sin suelo (minimal, medido).
   * Se busca desde el compás del transporte en que empieza la canción (`startBar` del reloj), que en la radio no es el cero.
   */
  function buscarElHueco(genero, principio, compases) {
    const largo = HUECO_LARGO.test(genero) ? 8 : 4;
    for (let inicio = principio; inicio < principio + compases; inicio += 1) {
      if (faseEn(inicio) !== 'groove') continue;
      let fin = inicio;
      while (fin < principio + compases && faseEn(fin) === 'groove') fin += 1;
      if (fin - inicio >= largo * 2 && VUELVE_CON.test(faseEn(fin))) return [fin - largo, fin];
      inicio = fin;
    }
    return null;
  }

  function esElHueco(genero, compasPedido) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return false;
    const compas = Math.max(0, Math.round(Number(compasPedido) || 0));
    const reloj = window.getAutoComposerPhaseAtBar(compas);
    if (!reloj || reloj.key !== 'groove') return false;
    const llave = `${genero}|${numeroDeCancion()}|${reloj.startBar}:${reloj.totalBars}`;   // la forma se reajusta al empezar
    if (!huecos.has(llave)) {
      if (huecos.size > 64) huecos.clear();
      huecos.set(llave, buscarElHueco(genero, Math.max(0, Math.round(Number(reloj.startBar) || 0)), Math.min(256, Number(reloj.totalBars) || 96)));
    }
    const hueco = huecos.get(llave);
    return Boolean(hueco) && compas >= hueco[0] && compas < hueco[1];
  }

  /** Al sonar (track-step-trigger): false si el bajo calla en este paso; null si no opina. */
  function capaSuena(generoPedido, pista, pasoAbsoluto) {
    const genero = String(generoPedido || '').toLowerCase();
    if (!ES_BAJO.test(String(pista || '').toLowerCase()) || !seCallaEnEstaCancion(genero)) return null;
    return esElHueco(genero, Math.floor(Math.max(0, Number(pasoAbsoluto) || 0) / pasosDelCompas())) ? false : null;
  }

  /** Al escribir el clip (escenas-ab): quita las notas del hueco. */
  function aplicarAlClip(clip, clipMidi, genero, pista) {
    if (!clip || !clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length) return;
    if (!ES_BAJO.test(pista) || !seCallaEnEstaCancion(genero)) return;
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const pasos = pasosDelCompas();
    clipMidi.notes = clipMidi.notes.filter((nota) => !esElHueco(genero, compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasos)));
  }

  /** Las muestras que este género puede estrenar en el bajo: las pide la precarga (genre-transition). */
  function bancosQuePuedeUsar(genero, cara) {
    return [...new Set(Object.values(vocesDe(genero, cara)).flat())].filter(esReal);
  }

  window.BajistaDeLaCancion = { apagado: false, OTRAS_VOCES, elegirVoz, cambiaDeVoz, dbDeLaVoz, seCallaEnEstaCancion, esElHueco, capaSuena, aplicarAlClip, bancosQuePuedeUsar };
})();
