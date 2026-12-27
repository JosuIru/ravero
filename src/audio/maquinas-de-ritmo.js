/**
 * LAS MÁQUINAS DE RITMO — 808, 909, 707, 727, CR-78 y 606 enteras, para elegirlas (2026-11-23)
 * ==========================================================================================
 * El usuario: «conoces las Roland?… ideas o sonidos que podamos explorar… el mando es nuestra Makina». Hasta hoy la
 * 808 y la 909 estaban repartidas por piezas (presets sintéticos, la 909 de house encima del kit de club) y no había
 * manera de decir «esta canción, con la CR-78» o «el móvil toca la 707». Aquí vive una máquina ENTERA por carpeta
 * (`assets/multisamples/ready-lite/maquina-<id>/`, fabricadas por scripts/build/generar-maquinas-de-ritmo.py con
 * modelos propios), con su manifiesto, y dos usos:
 *
 *   · el KIT DE LA CARA (real-drum-samples.js): una cara puede pedir 'cr78' o '707' como pide 'escobillas'; recibe
 *     `buffersDelKit(id)` con la misma forma que los demás kits (pieza → [banda][alternancia]).
 *   · el MANDO («la Makina»): `tocar({maquina, pieza, velocidad, cuando, afinacion, caida})` suena UNA pieza de una
 *     máquina concreta al bus de batería. Devuelve false si esa máquina aún no ha cargado o no tiene la pieza, y
 *     quien llama cae a su camino de siempre. La primera llamada pide la carga: nada se baja si nadie la usa.
 *
 * La 727 es percusión latina y no trae bombo, caja ni charles: los toma de la 707, su hermana (MAQUINA_DE_RESERVA).
 * Un namespace por módulo: window.MaquinasDeRitmo.
 */
(function () {
  'use strict';

  // Rutas ENTERAS, no «raíz + id»: la poda del despliegue (podar-carpetas-huerfanas.py) protege las carpetas que el
  // código cita literalmente, y con la ruta construida borró las cinco del paquete (11-23).
  const CARPETA_DE_LA_MAQUINA = {
    '808': 'assets/multisamples/ready-lite/maquina-808', '909': 'assets/multisamples/ready-lite/maquina-909',
    '707': 'assets/multisamples/ready-lite/maquina-707', '727': 'assets/multisamples/ready-lite/maquina-727',
    cr78: 'assets/multisamples/ready-lite/maquina-cr78',
    // La 606 (11-23, segunda tanda): la hermana pequeña de la 303, fina y seca.
    '606': 'assets/multisamples/ready-lite/maquina-606',
  };
  const MAQUINAS = Object.keys(CARPETA_DE_LA_MAQUINA);
  const MAQUINA_DE_RESERVA = { '727': '707' };
  // Nombres que llegan de otros sitios (el secuenciador, el composer, el mando) → pieza de la máquina.
  const ALIAS_DE_PIEZA = {
    bass: 'kick', sidestick: 'rimshot', rim: 'rimshot', 'hihat-closed': 'hihat', 'hihat-close': 'hihat',
    openhat: 'hihat-open', cymbal: 'crash', tom: 'tom-lo', 'tom-low': 'tom-lo', 'tom-mid': 'tom-lo',
    agogo: 'cowbell', cabasa: 'maracas', shaker: 'maracas', clave: 'claves', quijada: 'guiro', pandereta: 'tambourine',
  };
  // Las bandas de velocidad que fabrica el script: suave, media y fuerte.
  const UMBRALES_DE_BANDA = [0.45, 0.8];
  const RESERVA_EN_SALIDA_PROPIA = 0.45;

  const buffersPorMaquina = {};     // id → { pieza: [[AudioBuffer…] × 3 bandas] }
  const promesaPorMaquina = {};     // id → Promise<boolean>

  function normalizarMaquina(maquina) {
    // «TR-808» → 808, «CR-78» → cr78: se aceptan los nombres de la caja además del id de la carpeta.
    const id = String(maquina || '').toLowerCase().replace(/\s+/g, '').replace(/^tr-?/, '').replace(/^cr-?/, 'cr');
    return MAQUINAS.includes(id) ? id : null;
  }
  function normalizarPieza(pieza) {
    const nombre = String(pieza || '').toLowerCase();
    return ALIAS_DE_PIEZA[nombre] || nombre;
  }

  function contextoParaDecodificar() {
    // Mismo criterio que la batería real: durante la radio `audioCtx` puede ser un contexto offline ya terminado.
    if (window.__decodeAudioCtx && window.__decodeAudioCtx.state !== 'closed') return window.__decodeAudioCtx;
    return window.audioCtx || null;
  }

  async function bajarBuffer(url, contexto) {
    const respuesta = await fetch(url);
    if (!respuesta.ok) return null;
    return contexto.decodeAudioData(await respuesta.arrayBuffer());
  }

  const ultimoFalloPorMaquina = {};
  const ESPERA_TRAS_FALLO_S = 10;

  /** Baja y decodifica una máquina entera (una sola vez; si falla, se olvida y se puede reintentar). */
  function cargar(maquina) {
    const id = normalizarMaquina(maquina);
    if (!id) return Promise.resolve(false);
    if (promesaPorMaquina[id]) return promesaPorMaquina[id];
    // La 727 suena con el bombo, la caja y el charles de la 707: se baja la hermana a la vez.
    if (MAQUINA_DE_RESERVA[id]) cargar(MAQUINA_DE_RESERVA[id]);
    const contexto = contextoParaDecodificar();
    if (!contexto) return Promise.resolve(false);
    // tocar() pide la carga en cada golpe mientras no hay buffers: sin esta espera, un manifiesto que falta (kit podado
    // por el deploy, sin red) lanzaba un fetch nuevo por golpe. Medida con el reloj del contexto (archivo del motor).
    const fallo = ultimoFalloPorMaquina[id];
    if (fallo && fallo.contexto === contexto && contexto.currentTime - fallo.segundos < ESPERA_TRAS_FALLO_S) return Promise.resolve(false);
    const carpeta = CARPETA_DE_LA_MAQUINA[id];
    promesaPorMaquina[id] = (async () => {
      const respuesta = await fetch(carpeta + '/manifest.json');
      if (!respuesta.ok) throw new Error('sin manifiesto de la máquina ' + id);
      const manifiesto = await respuesta.json();
      const piezas = {};
      await Promise.all(Object.entries(manifiesto.piezas || {}).map(async ([pieza, bandas]) => {
        const decodificadas = await Promise.all(bandas.map((archivos) =>
          Promise.all(archivos.map((archivo) => bajarBuffer(carpeta + '/' + archivo, contexto).catch(() => null)))));
        const limpias = decodificadas.map((alternancias) => alternancias.filter(Boolean)).filter((alternancias) => alternancias.length);
        if (limpias.length) piezas[pieza] = limpias;
      }));
      buffersPorMaquina[id] = piezas;
      return Object.keys(piezas).length > 0;
    })().catch((error) => {
      delete promesaPorMaquina[id];
      ultimoFalloPorMaquina[id] = { contexto, segundos: contexto.currentTime };
      window.RedDeFallos?.avisar(error, 'cargar la máquina de ritmo ' + id);
      return false;
    });
    return promesaPorMaquina[id];
  }

  /** Los buffers de la máquina con la forma de un kit (pieza → bandas → alternancias), o null si no ha cargado. */
  function buffersDelKit(maquina) {
    const id = normalizarMaquina(maquina);
    const propios = id && buffersPorMaquina[id];
    if (!propios) return null;
    const reserva = MAQUINA_DE_RESERVA[id] && buffersPorMaquina[MAQUINA_DE_RESERVA[id]];
    return reserva ? Object.assign({}, reserva, propios) : propios;
  }

  function bandasDe(id, pieza) {
    const propios = buffersPorMaquina[id];
    if (propios && propios[pieza]) return propios[pieza];
    const reserva = MAQUINA_DE_RESERVA[id];
    if (reserva) {
      if (!buffersPorMaquina[reserva]) cargar(reserva);
      return buffersPorMaquina[reserva] && buffersPorMaquina[reserva][pieza];
    }
    return null;
  }

  /**
   * Un golpe de una máquina concreta. {maquina, pieza, velocidad 0..1, cuando (s del contexto; por defecto ya),
   * afinacion (semitonos), caida (multiplica la cola; ≥1 = entera), destino (nodo propio, opcional), ctx (contexto)}.
   * true si sonó; false si la máquina no ha cargado aún (pide la carga) o no tiene esa pieza.
   */
  function tocar(opciones) {
    const pedido = opciones || {};
    const id = normalizarMaquina(pedido.maquina);
    if (!id) return false;
    const pieza = normalizarPieza(pedido.pieza);
    if (!buffersPorMaquina[id]) { cargar(id); return false; }
    const bandas = bandasDe(id, pieza);
    if (!bandas || !bandas.length) return false;
    // El mando trae su contexto (`ctx`); si no, el vivo.
    const contexto = pedido.ctx || window.audioCtx;
    if (!contexto || contexto.state === 'closed') return false;
    const velocidad = Number.isFinite(Number(pedido.velocidad)) ? Math.max(0, Math.min(1, Number(pedido.velocidad))) : 0.8;
    if (velocidad <= 0) return false;
    const banda = velocidad < UMBRALES_DE_BANDA[0] ? 0 : (velocidad < UMBRALES_DE_BANDA[1] ? 1 : 2);
    const alternancias = bandas[Math.min(banda, bandas.length - 1)];
    const azar = window.AzarDeAudio ? window.AzarDeAudio.tirar() : 0.5;
    const buffer = alternancias[Math.floor(azar * alternancias.length) % alternancias.length];
    if (!buffer) return false;
    const cuando = Math.max(contexto.currentTime, Number(pedido.cuando) || 0);
    try {
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      const afinacion = Number(pedido.afinacion) || 0;
      if (afinacion) fuente.playbackRate.value = Math.pow(2, Math.max(-12, Math.min(12, afinacion)) / 12);
      const ganancia = contexto.createGain();
      // Dentro de una banda la velocidad aún matiza (la banda pone el timbre; esto, el último par de dB).
      // SALIDA PROPIA = SIN EL BUS DE BATERÍA (11-23, validate:mando:makina con las muestras reales: picos de 1,12 a 1,56
      // en la 909, la 707 y la CR-78). Los golpes vienen al nivel del kit de club, pensado para entrar por el bus de
      // batería con su canal y su compresión; el mando los saca directos al máster y bombo + palmada + charles a la vez
      // pasaban de 1. Con su salida propia, −6 dB (con −4,4 la 909 rozaba 0,97 y el patrón más cargado 0,997).
      // −7 dB desde el 11-23: la 909 con el bombo afinado abajo, cola 1,8, relleno y desorden a la vez llegó a 1,013.
      const margen = pedido.destino ? RESERVA_EN_SALIDA_PROPIA : 1;
      const nivel = margen * 0.95 * (0.7 + 0.3 * velocidad);
      ganancia.gain.value = nivel;
      fuente.connect(ganancia);
      const destino = pedido.destino && pedido.destino.context === contexto ? pedido.destino
        : (typeof window.busDelContexto === 'function' ? window.busDelContexto(contexto, window.drumsBus, window.musicBus, window.masterBus)
          : (window.drumsBus || contexto.destination));
      ganancia.connect(destino);
      // La CAÍDA corta la cola como el decay de la máquina: el golpe se queda, lo que sigue se apaga antes. Llega como
      // multiplicador (el mando manda 0,25..2): por encima de 1 la muestra ya suena entera, no se puede alargar.
      const duracionEntera = buffer.duration / fuente.playbackRate.value;
      const caida = Number.isFinite(Number(pedido.caida)) ? Math.max(0.05, Math.min(2, Number(pedido.caida))) : 1;
      let duracion = duracionEntera;
      if (caida < 1) {
        duracion = Math.max(0.03, duracionEntera * caida);
        ganancia.gain.setValueAtTime(nivel, cuando + duracion * 0.4);
        ganancia.gain.exponentialRampToValueAtTime(0.0005, cuando + duracion);
      }
      fuente.start(cuando);
      fuente.stop(cuando + duracion + 0.01);
      if (window.PercusionDeMuestras) window.PercusionDeMuestras.liberarAlAcabar(fuente, [fuente, ganancia], cuando, duracion);
      else fuente.onended = () => { try { fuente.disconnect(); ganancia.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'soltar un golpe de máquina de ritmo'); } };
      return true;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'tocar la máquina de ritmo ' + id);
      return false;
    }
  }

  /** Qué piezas tiene una máquina (con las que presta su hermana), para que el mando pinte sus filas. */
  function piezasDe(maquina) {
    const kit = buffersDelKit(maquina);
    return kit ? Object.keys(kit) : [];
  }

  window.MaquinasDeRitmo = Object.freeze({
    maquinas: MAQUINAS.slice(), cargar, buffersDelKit, tocar, piezasDe,
    cargada: (maquina) => Boolean(buffersPorMaquina[normalizarMaquina(maquina)]),
  });
})();
