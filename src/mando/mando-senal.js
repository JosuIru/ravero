/**
 * MANDO MÓVIL — la señal para el Escenario del móvil (2026-09-29)
 * ================================================================
 * El Monitor del mando web pinta la música: un espectro que late con lo que suena de verdad.
 * Para eso Ravero le manda, ~15 veces por segundo y SOLO mientras el móvil lo pide
 * (`pide-senal` con `activa: true`), un resumen del máster: 16 bandas en escala logarítmica y
 * el nivel general, en enteros 0..99 para que el mensaje quepa en ~120 bytes.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA. Y aun encendido, sin un móvil que mire el Escenario no hay analizador
 * ni temporizador: el puente llama a `pedir(false)` al soltar el mando o al perder la conexión.
 *
 * Temporizador y no requestAnimationFrame a propósito: la pestaña de Ravero suele estar detrás
 * de otra ventana, y ahí el navegador para los fotogramas (una pestaña que suena no pierde los
 * temporizadores).
 */
(function () {
  'use strict';

  const CADA_MS = 66; // ~15 por segundo: suficiente para el ojo y poco para el relé
  const BANDAS = 16;
  const FRECUENCIA_MINIMA_HZ = 40;
  const FRECUENCIA_MAXIMA_HZ = 16000;
  const SUELO_DB = -90; // por debajo, la banda cuenta como silencio
  const TECHO_DB = -20; // por encima, la banda va a tope

  let analizador = null; // { ctx, nodo, datos, desde: masterBus }
  let temporizador = 0;
  let enviarAlMovil = null;

  function montarAnalizador() {
    // Con la radio puesta, masterBus es de un contexto que ya no suena y conectarse lanzaba cada
    // 66 ms: el Escenario del móvil se quedaba plano. Se analiza la salida de su reproductor.
    const puente = window.MandoMovil;
    const deLaRadio = puente && typeof puente.salidaDeLaRadio === 'function' ? puente.salidaDeLaRadio() : null;
    const ctx = deLaRadio ? deLaRadio.ctx : window.audioCtx;
    const master = deLaRadio ? deLaRadio.nodo : window.masterBus;
    if (!ctx || !master || typeof ctx.createAnalyser !== 'function') return null;
    if (analizador && analizador.ctx === ctx && analizador.desde === master) return analizador;
    desmontarAnalizador();
    try {
      const nodo = ctx.createAnalyser();
      nodo.fftSize = 2048;
      nodo.smoothingTimeConstant = 0.55;
      master.connect(nodo); // una derivación: el analizador no va a ninguna salida
      analizador = { ctx, nodo, datos: new Float32Array(nodo.frequencyBinCount), desde: master };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'montar el analizador del Escenario del mando');
      analizador = null;
    }
    return analizador;
  }

  function desmontarAnalizador() {
    if (!analizador) return;
    try {
      analizador.desde.disconnect(analizador.nodo);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'desconectar el analizador del Escenario del mando');
    }
    analizador = null;
  }

  /** Bandas logarítmicas de 40 Hz a 16 kHz, cada una la media en dB de sus bins, a 0..99. */
  function medir(montado) {
    const { ctx, nodo, datos } = montado;
    nodo.getFloatFrequencyData(datos);
    const hzPorBin = ctx.sampleRate / nodo.fftSize;
    const bandas = [];
    let sumaNivel = 0;
    for (let banda = 0; banda < BANDAS; banda += 1) {
      const desdeHz = FRECUENCIA_MINIMA_HZ * Math.pow(FRECUENCIA_MAXIMA_HZ / FRECUENCIA_MINIMA_HZ, banda / BANDAS);
      const hastaHz = FRECUENCIA_MINIMA_HZ * Math.pow(FRECUENCIA_MAXIMA_HZ / FRECUENCIA_MINIMA_HZ, (banda + 1) / BANDAS);
      const primerBin = Math.max(1, Math.floor(desdeHz / hzPorBin));
      const ultimoBin = Math.min(datos.length - 1, Math.max(primerBin, Math.ceil(hastaHz / hzPorBin)));
      let suma = 0;
      for (let bin = primerBin; bin <= ultimoBin; bin += 1) suma += Number.isFinite(datos[bin]) ? datos[bin] : SUELO_DB;
      const mediaDb = suma / (ultimoBin - primerBin + 1);
      const valor = Math.max(0, Math.min(1, (mediaDb - SUELO_DB) / (TECHO_DB - SUELO_DB)));
      bandas.push(Math.round(valor * 99));
      sumaNivel += valor;
    }
    return { bandas, nivel: Math.round((sumaNivel / BANDAS) * 99) };
  }

  function latir() {
    const montado = montarAnalizador();
    if (!montado || !enviarAlMovil) return;
    const { bandas, nivel } = medir(montado);
    enviarAlMovil({ v: 1, tipo: 'senal', bandas, nivel });
  }

  /** El puente la llama: con `activa` empieza a mandar por `enviar`; sin ella, lo desmonta todo. */
  function pedir(activa, enviar) {
    if (activa && typeof enviar === 'function') {
      enviarAlMovil = enviar;
      if (!temporizador) temporizador = setInterval(latir, CADA_MS);
      return;
    }
    if (temporizador) clearInterval(temporizador);
    temporizador = 0;
    enviarAlMovil = null;
    desmontarAnalizador();
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    if (window.MandoMovil) window.MandoMovil.senal = { pedir: pedir, activa: () => temporizador !== 0 };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
