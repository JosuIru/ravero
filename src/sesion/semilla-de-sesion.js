/**
 * SEMILLA DE SESIÓN — que una sesión se pueda volver a oír (plan de sesiones, S1, 2026-10-13).
 * ============================================================================
 * El enlace de canción reproducía la identidad de UNA canción (receta, forma, tonalidad por hash de
 * género y nº), pero nota a nota solo «casi»: muchos generadores tiran de Math.random sin semilla, y en
 * directo cada aparato los llama en otro orden. Para guardar una sesión, retomarla o llevarla a otro
 * sitio hace falta que las DECISIONES salgan de un número.
 *
 * CÓMO, Y POR QUÉ ASÍ:
 *  - Math.random se RESIEMBRA AL EMPEZAR CADA COMPÁS con hash(semilla, género, nº de canción, compás
 *    DENTRO de la canción). Dentro de la canción, no de la sesión: retomar una sesión o saltar a otra
 *    canción en otro momento no cambia cómo suena cada canción.
 *    Componer un compás (runAutoComposerBar) es síncrono: entre dos compases la interfaz, el
 *    visualizador o un temporizador pueden gastar números al azar, pero el compás siguiente vuelve a
 *    empezar desde su propia semilla. Con un único azar corrido, una animación de más en el móvil
 *    desviaría todo lo que viene después; así, como mucho, lo que pasa entre compases.
 *  - Al empezar cada CANCIÓN se resiembra también el gestor de variación de batería y melodía
 *    (Motor.sembrar): captura su semilla al cargar la página, y dos navegadores la tendrían distinta.
 *    Una desviación dentro de una canción no se arrastra a la siguiente.
 *  - La semilla entra por `?s=` o por una sesión guardada (`fijar`). Sin ninguna de las dos se sortea
 *    una al cargar: TODA sesión queda sembrada y se puede guardar después de oírla («esa salió redonda»).
 *  - Con semilla de enlace, el contador de canción arranca de la semilla (si no hay `n=`): el mismo `s`
 *    estrena la misma canción en cualquier navegador.
 *
 * LO QUE NO ARREGLA (a propósito): en un aparato con estrés de audio el secuenciador compone un compás
 * de cada dos (run-sequencer-step.js); ese aparato se desvía de los demás. La semilla por compás y por
 * canción acota el daño a esa canción.
 *
 * Las sondas (navigator.webdriver) NO se siembran salvo con `?s=`: el arnés siembra a su manera y la
 * huella MIDI y los golden files tienen que dar lo de siempre.
 *
 * Knob: window.SEMILLA_DE_SESION = false lo apaga entero (Math.random de siempre).
 * Namespace único: window.SemillaDeSesion = { activa, semilla, fijar, semillaDeCancion, alEmpezarCancion,
 * antesDelCompas, antesDelPaso, pasoSiguiente, vieneDelEnlace, compasEnLaCancion, sembrarPara, puntoDePartida }.
 */
(function () {
  'use strict';

  const azarDelNavegador = Math.random;

  function semillaDeLaURL() {
    try {
      const texto = new URLSearchParams(window.location.search).get('s');
      if (texto === null || texto === '') return null;
      const numero = Number(texto);
      if (Number.isFinite(numero)) return Math.abs(Math.round(numero)) >>> 0;
      return hashDeTexto(texto);   // `?s=nave-industrial` también vale: el nombre ES la semilla
    } catch (_e) { return null; }
  }

  // FNV-1a de 32 bits sobre las piezas unidas: barato, estable entre navegadores.
  function hashDeTexto(...piezas) {
    const texto = piezas.join('|');
    let acumulado = 0x811c9dc5;
    for (let posicion = 0; posicion < texto.length; posicion += 1) {
      acumulado ^= texto.charCodeAt(posicion);
      acumulado = Math.imul(acumulado, 0x01000193);
    }
    return acumulado >>> 0;
  }

  // mulberry32: el mismo generador que usan StrudelPatterns y el motor.
  function azarDesde(semillaInicial) {
    let estadoDelAzar = semillaInicial >>> 0;
    return function azarDeSesion() {
      estadoDelAzar = (estadoDelAzar + 0x6D2B79F5) | 0;
      let mezcla = Math.imul(estadoDelAzar ^ (estadoDelAzar >>> 15), 1 | estadoDelAzar);
      mezcla = (mezcla + Math.imul(mezcla ^ (mezcla >>> 7), 61 | mezcla)) ^ mezcla;
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
  }

  const esUnaSonda = typeof navigator !== 'undefined' && navigator.webdriver === true;
  const semillaPedida = semillaDeLaURL();
  const apagada = window.SEMILLA_DE_SESION === false;
  let semillaActual = apagada ? null
    : (semillaPedida !== null ? semillaPedida : (esUnaSonda ? null : Math.floor(azarDelNavegador() * 4294967296) >>> 0));
  let ultimoCompasSembrado = null;
  let compasDeInicioDeCancion = 0;

  function activa() { return semillaActual !== null && window.SEMILLA_DE_SESION !== false; }
  function semilla() { return activa() ? semillaActual : null; }
  function vieneDelEnlace() { return semillaPedida !== null; }

  function generoYCancion() {
    const estado = window.state || {};
    return { genero: String(estado.autoComposerGenre || ''), cancion: Number(estado.autoComposerSongCounter) || 0 };
  }

  function semillaDeCancion(genero, cancion) {
    return hashDeTexto(semillaActual, String(genero || '').toLowerCase(), Number(cancion) || 0, 'cancion');
  }

  /** Antes de componer el compás `compas` (absoluto de la sesión). Lo llama run-sequencer-step. */
  function antesDelCompas(compas) {
    // Los relojes del oyente corren con o sin semilla: con la semilla apagada (o en una sonda) el empuje del
    // público no se apagaba nunca y el acuse del timón no caducaba (2026-10-19).
    try { window.Timon?.alCompas?.(); } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion: timón'); }
    try { window.TemaDelOyente?.alCompas?.(); } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion: tema del oyente'); }
    if (!activa()) return;
    // Primero lo que el oyente hizo en este compás (al repetir una sesión) y el tramo del guion: el motor
    // compone el compás viéndolo ya, igual que la primera vez. Cada uno siembra su propio azar.
    try { window.GuionDeSesion?.antesDelCompas?.(Number(compas) || 0); } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion: guion'); }
    const { genero, cancion } = generoYCancion();
    if (generoDelPrimerCompas === null) generoDelPrimerCompas = { genero, cancion };
    ultimoCompasSembrado = Number(compas) || 0;
    Math.random = azarDesde(hashDeTexto(semillaActual, genero.toLowerCase(), cancion, compasEnLaCancion(ultimoCompasSembrado), 'compas'));
  }

  function compasEnLaCancion(compasDeLaSesion) {
    return Math.max(0, (Number(compasDeLaSesion) || 0) - compasDeInicioDeCancion);
  }

  /** Antes de cada paso del secuenciador: repite los gestos de ese paso (al volver a oír una sesión) y
   *  siembra los dados del paso (notas por probabilidad, tiempo de cada golpe, humanización). */
  let ultimoPaso = null;   // { cancion, compas (dentro de la canción), paso }
  function antesDelPaso(pasoAbsoluto, pasoDelCompas, pasosPorCompas) {
    // Las órdenes a la banda (dirigir-la-banda.js) caen en el paso 0, con semilla o sin ella; y DESPUÉS de repetir los
    // gestos del paso: una orden repetida en el paso 0 se aplica en ese mismo 1, como la primera vez.
    const ordenesALaBanda = () => { try { window.DirigirLaBanda?.antesDelPaso?.(pasoAbsoluto, pasoDelCompas, pasosPorCompas); } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion: órdenes a la banda'); } };
    if (!activa()) { ordenesALaBanda(); return; }
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const compas = compasEnLaCancion(Math.floor((Number(pasoAbsoluto) || 0) / (Number(pasosPorCompas) || 16)));
    try { window.CuadernoDeSesion?.antesDelPaso?.(cancion, compas, pasoDelCompas); } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion: gestos del paso'); }
    ordenesALaBanda();
    // El gesto pudo empezar otra canción: el paso se siembra y se anota con lo que hay ahora.
    const cancionAhora = Number((window.state || {}).autoComposerSongCounter) || 0;
    const compasAhora = compasEnLaCancion(Math.floor((Number(pasoAbsoluto) || 0) / (Number(pasosPorCompas) || 16)));
    ultimoPaso = { cancion: cancionAhora, compas: compasAhora, paso: pasoDelCompas, pasosPorCompas: Number(pasosPorCompas) || 16 };
    Math.random = azarDesde(hashDeTexto(semillaActual, 'paso', cancionAhora, compasAhora, pasoDelCompas));
  }
  /** Dónde cae un gesto hecho AHORA: el paso siguiente al último que pasó por el secuenciador. */
  function pasoSiguiente() {
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    if (!ultimoPaso) return { cancion, compas: 0, paso: 0 };
    const compasDelUltimo = ultimoPaso.cancion === cancion ? ultimoPaso.compas : 0;
    return ultimoPaso.paso + 1 >= ultimoPaso.pasosPorCompas
      ? { cancion, compas: compasDelUltimo + 1, paso: 0 }
      : { cancion, compas: compasDelUltimo, paso: ultimoPaso.paso + 1 };
  }

  /** Al empezar una canción, ANTES de sortear nada (emoción, receta, escala). Lo llama el reroll. */
  function alEmpezarCancion(genero, cancionAnterior) {
    // La canción empieza en el compás que se está componiendo (el reroll corre dentro de él).
    compasDeInicioDeCancion = ultimoCompasSembrado === null ? 0 : ultimoCompasSembrado;
    if (!activa()) return;
    const semillaCancion = semillaDeCancion(genero, (Number(cancionAnterior) || 0) + 1);
    if (window.Motor && typeof window.Motor.sembrar === 'function') {
      try { window.Motor.sembrar(semillaCancion); return; } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion.alEmpezarCancion'); }
    }
    Math.random = azarDesde(semillaCancion);
  }

  /** Siembra Math.random para algo que no es un compás (un gesto, un tramo del guion): mismo algo, mismo azar. */
  function sembrarPara(...piezas) {
    if (!activa()) return false;
    Math.random = azarDesde(hashDeTexto(semillaActual, ...piezas));
    return true;
  }

  /** Fija la semilla de la sesión (una sesión guardada que se abre). Devuelve la que queda. */
  function fijar(nuevaSemilla) {
    const numero = Number(nuevaSemilla);
    if (!Number.isFinite(numero)) return semilla();
    semillaActual = Math.abs(Math.round(numero)) >>> 0;
    ultimoCompasSembrado = null;
    Math.random = azarDesde(hashDeTexto(semillaActual, 'arranque'));
    return semillaActual;
  }

  // Lo que se sortee en la carga (el primer género, la primera receta) sale ya de la semilla.
  if (activa()) Math.random = azarDesde(hashDeTexto(semillaActual, 'arranque'));

  // EL PUNTO DE PARTIDA, FIJADO ANTES DEL PRIMER SORTEO. Para que una sesión se repita, la página nueva tiene
  // que arrancar por el MISMO camino que la original: mismo contador de canción antes del primer reroll y mismo
  // género de partida. Por eso el contador lo pone aquí la semilla, una vez, en cuanto existe el estado:
  //   · `?c0=` (lo trae una sesión que se vuelve a oír): ese;
  //   · `?s=` sin `n=` (un enlace con semilla): uno sacado de la semilla — la misma `s` estrena la misma canción;
  //   · una sesión normal: el guardado en el navegador, como hacía restaurarContadorDeCancion (que solo pisa el
  //     cero, así que ya no lo toca), o uno al azar si es la primera vez (cada oyente, su universo).
  // `?g0=` pone el género de partida SIN fijarlo a mano (el `g=` del enlace lo fija y la rotación no correría).
  // Lo que queda, `contadorInicial` y el género del primer compás, lo apunta el cuaderno como inicio.
  const CLAVE_CONTADOR_CANCION = 'ngm.autoComposerSongCounter';   // la de reroll-song-variation.js
  let contadorInicial = null;
  let generoDelPrimerCompas = null;
  function contadorGuardado() {
    try {
      const guardado = Number(window.localStorage && window.localStorage.getItem(CLAVE_CONTADOR_CANCION));
      return Number.isFinite(guardado) && guardado > 0 ? Math.round(guardado) % 100000 : null;
    } catch (_e) { return null; }
  }
  if (activa()) {
    const parametros = new URLSearchParams(window.location.search);
    const contadorPedido = Number(parametros.get('c0'));
    const generoPedido = String(parametros.get('g0') || '').toLowerCase();
    const conNumeroDeCancion = parametros.has('n');
    let intentos = 0;
    const ponerPuntoDePartida = () => {
      intentos += 1;
      const estado = window.state;
      if (!estado || typeof estado !== 'object') { if (intentos < 80) setTimeout(ponerPuntoDePartida, 250); return; }
      if ((estado.autoComposerSongCounter | 0) === 0 && !conNumeroDeCancion) {
        if (Number.isFinite(contadorPedido) && contadorPedido > 0) estado.autoComposerSongCounter = Math.round(contadorPedido);
        else if (vieneDelEnlace()) estado.autoComposerSongCounter = 1 + (semillaActual % 99998);
        else estado.autoComposerSongCounter = contadorGuardado() || (1 + Math.floor(Math.random() * 99998));
      }
      contadorInicial = estado.autoComposerSongCounter | 0;
      if (generoPedido) {
        const ponerGenero = (intentosDeGenero = 0) => {
          if (typeof window.setAutoComposerGenre !== 'function') { if (intentosDeGenero < 80) setTimeout(() => ponerGenero(intentosDeGenero + 1), 250); return; }
          try { window.setAutoComposerGenre(generoPedido, { apply: 'immediate' }); } catch (error) { window.RedDeFallos?.avisar(error, 'SemillaDeSesion: género de partida'); }
        };
        ponerGenero();
      }
    };
    setTimeout(ponerPuntoDePartida, 0);
  }

  window.SemillaDeSesion = {
    activa, semilla, fijar, semillaDeCancion, alEmpezarCancion, antesDelCompas, vieneDelEnlace,
    compasEnLaCancion, sembrarPara, antesDelPaso, pasoSiguiente,
    get ultimoCompasSembrado() { return ultimoCompasSembrado; },
    get compasDeInicioDeCancion() { return compasDeInicioDeCancion; },
    /** De dónde partió esta página: contador antes del primer sorteo y género/canción del primer compás. */
    puntoDePartida: () => ({ contadorInicial, genero: generoDelPrimerCompas ? generoDelPrimerCompas.genero : null, cancion: generoDelPrimerCompas ? generoDelPrimerCompas.cancion : null }),
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SemillaDeSesion] cargado', semillaActual);
})();
