/**
 * MANDO MÓVIL — cuánto refuerzo pide la mezcla para que se oiga la txalaparta del mando (2026-09-30)
 * ==================================================================================
 * Sacado de mando-instrumento.js el 2026-11-18, sin cambiar una línea (aquel archivo pasaba de su tope de tamaño). Dos
 * medidas y se queda con la mayor: el HUECO entre el bus de batería y el de música, y lo LLENA que va la banda de la
 * madera en el máster (un analizador, leído en cada golpe). El refuerzo en sí —las muestras propias y su salida— sigue
 * en mando-instrumento.js, que pregunta aquí con `refuerzoDelEstilo(ctx)`.
 *
 * Como todo el mando: hasta que se enciende (?mando= o el botón «Mando») no publica nada.
 * Sin global propio: window.MandoMovil.refuerzoDeLaMezcla = { refuerzoDelEstilo, nivelDb } (el puente ya existe al encender).
 */
(function () {
  'use strict';

  const HUECO_SIN_REFUERZO_DB = 3;    // hasta aquí de música bajo la batería, la txalaparta se oye sola
  const HUECO_DE_REFUERZO_PLENO_DB = 12;
  // SIEMPRE ALGO DE REFUERZO CON LA CANCIÓN SONANDO (24-12, «se escucha un poco baja»). Los umbrales se calibraron con el
  // tambor grave que hacía de txalaparta; las tablas de verdad son más secas y, sin refuerzo, en reggae los golpes no
  // movían el nivel de la mezcla (0 dB). Sin música no hace falta: sola, la voz del motor ya sobra.
  const REFUERZO_MINIMO_CON_MUSICA = 0.4;   // con 0,6 en techno ya mandaba ella (+10 dB o más)
  // Calibrado midiendo (30-09): mediana por bandas de 100-3000 Hz, golpes contra sin golpes, en
  // el Ravero real. Ver refuerzoPorLaMezcla.
  const BANDA_DE_LA_MADERA_HZ = [200, 2000];
  const MEZCLA_SIN_REFUERZO_DB = -50;       // reggae (−50): la voz del motor sola se oye
  const MEZCLA_DE_REFUERZO_PLENO_DB = -42;  // techno (−41,5): hace falta todo

  /**
   * Cuánto refuerzo pide el HUECO entre buses (0..1): la preganancia de la batería sobre la de la
   * música, que es lo que entierra a la txalaparta del motor en hardtechno.
   */
  function refuerzoPorElHueco() {
    const bateria = (typeof drumsBusPreGainNode !== 'undefined' && drumsBusPreGainNode) ? Number(drumsBusPreGainNode.gain.value) : NaN;
    const musica = (typeof musicBusPreGainNode !== 'undefined' && musicBusPreGainNode) ? Number(musicBusPreGainNode.gain.value) : NaN;
    if (!(bateria > 0) || !(musica > 0)) return 0;
    const huecoDb = 20 * Math.log10(bateria / musica);
    return Math.max(0, Math.min(1, (huecoDb - HUECO_SIN_REFUERZO_DB) / (HUECO_DE_REFUERZO_PLENO_DB - HUECO_SIN_REFUERZO_DB)));
  }

  // LO LLENA QUE VA LA MEZCLA (30-09): el hueco entre buses no ve lo que TOCA la música. En techno
  // la capa media del bajo (77a98a6d) llena ahora la zona de la madera sin mover preganancias, y la
  // txalaparta quedó tapada; un refuerzo fijo, en cambio, la sacaba demasiado en reggae (mezcla
  // abierta). Así que se MIDE: un analizador en masterBus, leído en cada golpe, da el nivel medio
  // de la banda de la madera; cuanto más llena, más refuerzo. Solo existe con la txalaparta en uso.
  let analizadorDeLaMezcla = null;
  let nivelDeLaMezclaDb = null; // la última lectura, para las sondas y la calibración
  function nivelDeLaMezcla(ctx) {
    if (!window.masterBus || typeof ctx.createAnalyser !== 'function') return null;
    if (!analizadorDeLaMezcla || analizadorDeLaMezcla.context !== ctx) {
      analizadorDeLaMezcla = ctx.createAnalyser();
      analizadorDeLaMezcla.fftSize = 2048;
      analizadorDeLaMezcla.smoothingTimeConstant = 0.9;
      window.masterBus.connect(analizadorDeLaMezcla);
      analizadorDeLaMezcla.lectura = new Float32Array(analizadorDeLaMezcla.frequencyBinCount);
    }
    const lectura = analizadorDeLaMezcla.lectura;
    analizadorDeLaMezcla.getFloatFrequencyData(lectura);
    const anchoDeBanda = ctx.sampleRate / analizadorDeLaMezcla.fftSize;
    let potencia = 0;
    let bandas = 0;
    for (let i = Math.floor(BANDA_DE_LA_MADERA_HZ[0] / anchoDeBanda); i <= Math.ceil(BANDA_DE_LA_MADERA_HZ[1] / anchoDeBanda); i += 1) {
      potencia += Math.pow(10, lectura[i] / 10);
      bandas += 1;
    }
    nivelDeLaMezclaDb = bandas && potencia > 0 ? 10 * Math.log10(potencia / bandas) : null;
    return nivelDeLaMezclaDb;
  }

  function refuerzoPorLaMezcla(ctx) {
    const sonando = typeof state !== 'undefined' && state && state.playing === true;
    if (!sonando) return 0; // sin música, la voz del motor sola basta
    const nivel = nivelDeLaMezcla(ctx);
    if (nivel === null) return 0;
    const pedidoSin = Number(window.TXALAPARTA_MEZCLA_SIN_REFUERZO_DB);
    const pedidoPleno = Number(window.TXALAPARTA_MEZCLA_DE_REFUERZO_PLENO_DB);
    const sin = Number.isFinite(pedidoSin) ? pedidoSin : MEZCLA_SIN_REFUERZO_DB;
    const pleno = Number.isFinite(pedidoPleno) ? pedidoPleno : MEZCLA_DE_REFUERZO_PLENO_DB;
    return pleno > sin ? Math.max(0, Math.min(1, (nivel - sin) / (pleno - sin))) : 0;
  }

  /** Cuánto refuerzo necesita lo que suena (0..1): lo que pida el hueco o lo llena que va la mezcla. */
  function refuerzoDelEstilo(ctx) {
    const sonando = typeof state !== 'undefined' && state && state.playing === true;
    return Math.max(sonando ? REFUERZO_MINIMO_CON_MUSICA : 0, refuerzoPorElHueco(), ctx ? refuerzoPorLaMezcla(ctx) : 0);
  }

  function iniciar() {
    if (window.MandoMovil) window.MandoMovil.refuerzoDeLaMezcla = { refuerzoDelEstilo, nivelDb: () => nivelDeLaMezclaDb };
  }
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
