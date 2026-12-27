/**
 * VIGÍA DE FLUIDEZ — que el motor se ajuste solo a lo que da cada PC, mirando los CORTES DE AUDIO de verdad.
 * ================================================================================================
 * EL HUECO (2026-11-03, el usuario: «que siempre componga de la forma más óptima, sin cortes ni ralentizaciones,
 * en cualquier PC»). El guardián de rendimiento (autodj-performance-guard + AlivioDeCarga) solo mira el retraso
 * del HILO PRINCIPAL. Si el que no llega es el HILO DE AUDIO —medido el 11-01: RealtimeAudio al 99 % en
 * industrial— nadie se entera: se oyen cortes y el motor sigue gastando igual.
 *
 * LA SEÑAL (2026-12-23): `audioCtx.playbackStats`, los huecos que Chrome ha contado a la salida. Hasta hoy se deducían
 * del reloj, y no se veían: hardtechno + metal, segundos con 235, 533 y 555 ms de hueco y el reloj daba 8, 21 y 1. Con
 * un margen de salida amplio pasa lo contrario: el reloj baila ±300 ms sin un solo hueco. Donde no exista, el reloj:
 * SIN playbackStats. Cuando el hilo de audio no llega a
 * tiempo, el reloj del audio (`audioCtx.currentTime`, que cuenta muestras CALCULADAS) avanza más despacio que el
 * reloj real. Medido en un Chrome vacío con un worklet que quema CPU: en reposo la diferencia es de ±3 ms por
 * segundo; saturado, el audio pierde ~330 ms por segundo. Cada segundo con más de DEFICIT_DE_CORTE_MS de déficit
 * es un segundo con cortes.
 *
 * LA ESCALERA (lo más caro y menos audible primero; la composición no se toca):
 *   1  sobremuestreo de los saturadores con techo 2x (el 4x cuesta +393 % por nodo)
 *   2  el pico verdadero ×4 del medidor LUFS fuera (solo mide; el volumen no lo usa)
 *   3  AlivioDeCarga: voz económica, LFO de tempo, movimiento de filtro y atmósfera (sostenido por el vigía)
 *   4  sobremuestreo fuera del todo (desde el 11-03 también el de los saturadores POR NOTA: oversampleDeVoz)
 *   5  tope de voces más bajo (instrumento 10, batería 12): el pool suelta antes pads y adornos
 *   6  motor ligero en vivo, como el gobernador en móvil: fuera atmósfera, dron, psicoacústica, cyber-fx y la
 *      reverb de convolución (se apaga y se desconecta ella sola al ver AUDIO_ENGINE_LITE)
 * Los peldaños 5 y 6 (11-03): en el PC viejo del usuario el vigía llegaba a 4/4 «y aun así va fatal,
 * ralentizado»; el hilo de audio de Ravero llega al 64 % de un núcleo moderno en psytrance, y los cuatro
 * primeros recortan poco de eso.
 * Sube un peldaño si en los últimos VENTANA_S segundos hay CORTES_PARA_SUBIR segundos con cortes, y espera
 * ESPERA_ENTRE_NIVELES_S antes de subir otro (que el anterior tenga tiempo de notarse). Baja un peldaño tras
 * CALMA_PARA_BAJAR_S seguidos sin cortes: es un préstamo, no una degradación permanente.
 * APRENDE DE LA RECAÍDA (2026-12-23): en las cajas negras de diciembre, soltar el peldaño 6 recaía en menos de un minuto
 * 17 de 31 veces: cada 90 s el propio vigía provocaba unos cortes. Si un peldaño recién soltado hace falta otra vez, la
 * calma que se le pide se dobla (hasta CALMA_MAXIMA_S). Al cambiar de género o de mezcla la carga es otra: se olvida.
 *
 * NO MIDE cuando no hay nada que medir o la medida miente: transporte parado, contexto suspendido, pestaña
 * oculta (Chrome estrangula los temporizadores) y los ARRANQUE_S primeros segundos tras empezar a sonar
 * (montar el grafo y cargar bancos dan picos que no son de régimen).
 *
 * LA MEDIDA, PRECISA (2026-11-03, «en el mío también estaba en rojo»): `currentTime` no avanza muestra a muestra
 * sino a SALTOS de un búfer del dispositivo (con latencyHint 'playback', el perfil eco de los PCs modestos, o
 * PipeWire/Pulse con búfer grande, hasta ~85 ms). Leído una vez por segundo, ese salto bastaba para pasar de los
 * 15 ms de umbral sin un solo corte: rojo falso. Ahora el par sale de `getOutputTimestamp()` (hora del audio y
 * hora real de la MISMA muestra a la salida), que no tiene ese escalón; sin él, se mide en tramos de 4 s y se
 * descuenta lo que puede medir de más un búfer (baseLatency).
 *
 * Sin knob (decisión del usuario, 10-25: nada de knobs de A/B). Diagnóstico: window.VigiaDeFluidez.estado().
 * Prueba sin hardware lento: VigiaDeFluidez.simularDeficit(ms) suma ese déficit a cada segundo medido.
 */
(function () {
  'use strict';

  const DEFICIT_DE_CORTE_MS = 15;
  const VENTANA_S = 6;
  const CORTES_PARA_SUBIR = 2;
  const ESPERA_ENTRE_NIVELES_S = 6;
  const CALMA_PARA_BAJAR_S = 90;
  const CALMA_MAXIMA_S = 900;
  const RECAIDA_S = 60;
  const ARRANQUE_S = 4;
  const NIVEL_MAXIMO = 6;
  const TECHO_DE_VOCES = { instrumento: 10, bateria: 12 };
  const CAPAS_DEL_MOTOR_LIGERO = ['AUDIO_ENGINE_LITE', 'ATMOSPHERE_ENABLED', 'DRONE_LAYER', 'DRONE_DIDGERIDOO', 'PSYCHOACTIVE_LAYER', 'CYBER_FX'];
  let capasAntesDelLigero = null;
  let calmaPorNivel = {};             // peldaño → calma que se le pide tras haber recaído
  let nivelRecienSoltado = 0;
  let loQueSonaba = '';

  let nivel = 0;
  let ultimaMedida = null;            // { reloj del audio, reloj real, precisa }
  let relojAnterior = null;           // para saber si el reloj del audio va a su paso
  let segundosSonando = 0;
  let segundosEnCalma = 0;
  let segundosDesdeElUltimoCambio = Infinity;
  const ultimosSegundos = [];         // true = segundo con cortes
  let deficitSimuladoMs = 0;
  let medidorLufs = null;
  let picoApagadoPorElVigia = false;
  let sostieneElAlivio = false;
  const contadores = { segundosMedidos: 0, segundosConCortes: 0, subidas: 0, bajadas: 0, deficitMaximoMs: 0, deficitDelUltimoCorteMs: 0 };

  function contexto() {
    return window.audioCtx || (typeof audioCtx !== 'undefined' ? audioCtx : null);
  }

  function avisar(texto) {
    try { if (typeof window.refreshAutoComposerStatus === 'function') window.refreshAutoComposerStatus(texto); }
    catch (e) { window.RedDeFallos?.avisar(e, 'vigía: aviso de estado'); }
  }

  function refrescarSobremuestreo() {
    try { if (typeof window.refrescarOversampleSaturadores === 'function') window.refrescarOversampleSaturadores(); }
    catch (e) { window.RedDeFallos?.avisar(e, 'vigía: refrescar sobremuestreo'); }
  }

  function picoVerdadero(activo) {
    if (!medidorLufs || !medidorLufs.port) return;
    try { medidorLufs.port.postMessage({ tipo: 'picoVerdadero', activo }); }
    catch (e) { window.RedDeFallos?.avisar(e, 'vigía: pico verdadero'); }
  }

  // Lo que cada peldaño pone al SUBIR a él y quita al BAJAR de él.
  function ponerNivel(numero) {
    if (numero === 1 || numero === 4) refrescarSobremuestreo();   // el techo lo lee la política central
    if (numero === 2) {
      // Solo si estaba encendido (escritorio): en móvil nace apagado y no se le enciende al devolverlo.
      const estabaEncendido = !(window.__NGM_REAL_MOBILE === true || window.IS_MOBILE_DEVICE === true);
      if (estabaEncendido && medidorLufs) { picoVerdadero(false); picoApagadoPorElVigia = true; }
    }
    if (numero === 3) {
      sostieneElAlivio = true;
      try { window.AlivioDeCarga?.intentar?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'vigía: alivio de carga'); }
    }
    if (numero === 6) {
      capasAntesDelLigero = {};
      for (const nombre of CAPAS_DEL_MOTOR_LIGERO) capasAntesDelLigero[nombre] = window[nombre];
      window.AUDIO_ENGINE_LITE = true;
      for (const nombre of CAPAS_DEL_MOTOR_LIGERO.slice(1)) window[nombre] = false;
    }
  }
  // Hasta el 12-23 aquí se reaplicaba el género ENTERO «para quitar la reverb y el delay del máster». Sonando, esa vía no
  // los quita, y sí borraba platillos y retocaba patrones, tempo e instrumentos en plena sobrecarga. Las capas miran su
  // bandera solas; al volver, solo la atmósfera necesita saber si el género que suena AHORA la lleva.
  function atmosferaDelGeneroQueSuena() {
    try {
      const genero = window.state?.autoComposerGenre;
      if (!genero || !window.AtmosphereLayer) return;
      if (window.AtmosphereLayer.isActiveForGenre(genero)) { window.AtmosphereLayer.enable(); window.AtmosphereLayer.setGenre(genero); }
      else window.AtmosphereLayer.disable();
    } catch (e) { window.RedDeFallos?.avisar(e, 'vigía: devolver la atmósfera'); }
  }
  function quitarNivel(numero) {
    if (numero === 1 || numero === 4) refrescarSobremuestreo();
    if (numero === 2 && picoApagadoPorElVigia) { picoVerdadero(true); picoApagadoPorElVigia = false; }
    // El alivio lo devuelve AlivioDeCarga a su ritmo (ocho ciclos tranquilos) en cuanto el vigía deja de sostenerlo.
    if (numero === 3) sostieneElAlivio = false;
    if (numero === 6 && capasAntesDelLigero) {
      for (const nombre of CAPAS_DEL_MOTOR_LIGERO) window[nombre] = capasAntesDelLigero[nombre];
      capasAntesDelLigero = null;
      atmosferaDelGeneroQueSuena();
    }
  }

  const calmaPedida = () => calmaPorNivel[nivel] || CALMA_PARA_BAJAR_S;
  function olvidarSiSuenaOtraCosa(estado) {
    const suena = `${estado.autoComposerGenre}|${estado.autoComposerSecondaryGenre}`;
    if (suena !== loQueSonaba) { loQueSonaba = suena; calmaPorNivel = {}; }
  }
  function subir() {
    if (nivel >= NIVEL_MAXIMO) return;
    nivel += 1;
    if (nivel === nivelRecienSoltado && segundosDesdeElUltimoCambio <= RECAIDA_S) {
      calmaPorNivel[nivel] = Math.min(CALMA_MAXIMA_S, calmaPedida() * 2);
    }
    nivelRecienSoltado = 0;
    ponerNivel(nivel);
    segundosDesdeElUltimoCambio = 0;
    segundosEnCalma = 0;
    contadores.subidas += 1;
    avisar(`Auto DJ: el audio no llega, aligerando (${nivel}/${NIVEL_MAXIMO}) sin tocar la composición`);
  }
  function bajar() {
    if (nivel <= 0) return;
    const quitado = nivel;
    nivel -= 1;
    nivelRecienSoltado = quitado;
    quitarNivel(quitado);
    segundosDesdeElUltimoCambio = 0;
    segundosEnCalma = 0;
    contadores.bajadas += 1;
    if (nivel === 0) avisar('Auto DJ: el audio vuelve a ir holgado, calidad completa');
  }

  // Sin marca de salida, el tramo mínimo entre dos lecturas: el escalón de un búfer repartido en 4 s ya no
  // llega al umbral.
  const TRAMO_SIN_MARCA_S = 4;
  function marcaDelAudio(ctx) {
    if (typeof ctx.getOutputTimestamp === 'function') {
      try {
        const marca = ctx.getOutputTimestamp();
        if (marca && Number(marca.performanceTime) > 0 && Number.isFinite(Number(marca.contextTime))) {
          return { audio: Number(marca.contextTime), real: Number(marca.performanceTime) / 1000, precisa: true };
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'vigía: marca de salida'); }
    }
    return { audio: ctx.currentTime, real: performance.now() / 1000, precisa: false };
  }

  /** Los ms de hueco que Chrome lleva contados a la salida, o null si no los cuenta. */
  function huecosContadosMs(ctx) {
    const segundos = ctx.playbackStats?.underrunDuration;
    return Number.isFinite(segundos) ? segundos * 1000 : null;
  }

  function medirUnSegundo() {
    const ctx = contexto();
    const estado = window.state || {};
    const midiendo = ctx && ctx.state === 'running' && estado.playing === true
      && !(typeof document !== 'undefined' && document.hidden) && window.__RADIO_RENDER_OFFLINE !== true;
    if (!midiendo) { ultimaMedida = null; relojAnterior = null; segundosSonando = 0; return; }
    const huecosMs = huecosContadosMs(ctx);
    const ahora = huecosMs === null ? marcaDelAudio(ctx) : { audio: ctx.currentTime, real: performance.now() / 1000, precisa: true, huecosMs };
    segundosSonando += 1;
    if (!ultimaMedida || ultimaMedida.precisa !== ahora.precisa) { ultimaMedida = ahora; return; }
    const anterior = ultimaMedida;
    const transcurridoReal = ahora.real - anterior.real;
    // Sin marca de salida se espera a juntar un tramo largo (el escalón del búfer se diluye en él).
    if (!ahora.precisa && transcurridoReal < TRAMO_SIN_MARCA_S) return;
    ultimaMedida = ahora;
    if (segundosSonando <= ARRANQUE_S) return;
    // Un temporizador muy tardío (el hilo principal se atascó) estira la ventana: se normaliza a un segundo.
    if (!(transcurridoReal > 0.2)) return;
    const escalonDelBuferMs = ahora.precisa ? 0 : ((Number(ctx.baseLatency) || 0) * 1000) / transcurridoReal;
    const perdidoMs = huecosMs === null
      ? ((transcurridoReal - (ahora.audio - anterior.audio)) / transcurridoReal) * 1000 - escalonDelBuferMs
      : (huecosMs - anterior.huecosMs) / transcurridoReal;
    // Vacía del todo y con el reloj a su paso: no es falta de fuerza, es la salida atascada (salida-atascada.js).
    const reloj = { audio: ctx.currentTime, real: performance.now() / 1000 };
    if (relojAnterior) window.SalidasDeAudio?.atasco?.anotarSegundo(ctx, perdidoMs, (reloj.audio - relojAnterior.audio) / Math.max(0.001, reloj.real - relojAnterior.real));
    relojAnterior = reloj;
    const deficitMs = Math.max(0, perdidoMs) + deficitSimuladoMs;
    const conCortes = deficitMs > DEFICIT_DE_CORTE_MS;
    if (conCortes) contadores.deficitDelUltimoCorteMs = Math.round(deficitMs);   // el máximo es de toda la sesión: no dice lo grave que fue CADA corte
    olvidarSiSuenaOtraCosa(estado);
    contadores.segundosMedidos += 1;
    if (conCortes) { contadores.segundosConCortes += 1; window.MargenDeSalida?.anotarCorte(); }
    if (deficitMs > contadores.deficitMaximoMs) contadores.deficitMaximoMs = Math.round(deficitMs);
    ultimosSegundos.push(conCortes);
    if (ultimosSegundos.length > VENTANA_S) ultimosSegundos.shift();
    segundosDesdeElUltimoCambio += 1;
    segundosEnCalma = conCortes ? 0 : segundosEnCalma + 1;
    const cortesEnLaVentana = ultimosSegundos.filter(Boolean).length;
    if (cortesEnLaVentana >= CORTES_PARA_SUBIR && segundosDesdeElUltimoCambio >= ESPERA_ENTRE_NIVELES_S) {
      subir();
      ultimosSegundos.length = 0;   // el nivel nuevo se juzga con segundos nuevos
    } else if (segundosEnCalma >= calmaPedida()) {
      bajar();
    }
  }

  function estado() {
    return Object.assign({ nivel, segundosEnCalma, calmaPedida: calmaPedida(), sostieneElAlivio,
      techo: techoDeSobremuestreo(), medidorRegistrado: !!medidorLufs, deficitSimuladoMs,
      medidaPrecisa: ultimaMedida ? ultimaMedida.precisa : null, nivelMaximo: NIVEL_MAXIMO }, contadores);
  }

  /** Techo que la política central de sobremuestreo respeta (create-audio-graph.js). */
  /** Techo de voces del peldaño 5 (lo aplica tune-runtime-caps), o null. */
  function techoDeVoces() {
    return nivel >= 5 ? TECHO_DE_VOCES : null;
  }

  function techoDeSobremuestreo() {
    if (nivel >= 4) return 'none';
    if (nivel >= 1) return '2x';
    return null;
  }

  setInterval(medirUnSegundo, 1000);

  window.VigiaDeFluidez = {
    estado,
    techoDeSobremuestreo,
    techoDeVoces,
    atmosferaDelGeneroQueSuena,
    sostieneElAlivio: () => sostieneElAlivio,
    registrarMedidorLufs: (nodo) => { medidorLufs = nodo || null; },
    simularDeficit: (ms) => { deficitSimuladoMs = Math.max(0, Number(ms) || 0); },
    // Para sondas y para el botón de diagnóstico: un segundo de medida a mano.
    medirUnSegundo,
  };
})();
