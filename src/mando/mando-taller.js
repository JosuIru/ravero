/**
 * MANDO MÓVIL — EL TALLER (2026-11-15)
 * ====================================
 * El usuario: «crear en el mando un instrumento taller o cacharrería, con los cacharros que suenan en industrial».
 * Suena con las GRABACIONES que ya usa el industrial (banco `taller`, Freesound CC0, niveladas en taller-de-industrial.js)
 * y las chapas y golpes de `metal-perc`. Nada sintetizado: las máquinas sintetizadas «no sonaban a máquina» (11-04).
 *
 *   {tipo:"percusion", instrumento:"taller", golpe, velocidad, t?, retraso?}
 *
 *   · DE GOLPE: `bidon`, `yunque`, `chapa`, `prensa`, `mazo`, `remache`, `cadena`, `pico`, `llave`, `cristales`,
 *     `silbato`, `explosion` (el martillo pilón es el móvil mandando golpes seguidos, cada uno con su hora). Cada uno tiene varias grabaciones y cada golpe
 *     elige una al azar, un pelo desafinada: dos golpes iguales seguidos suenan a máquina de ritmos. Caen en su
 *     semicorchea, descontando la red, como la txalaparta (MandoInstrumento.momentoDelToque); la cadena, que se agita,
 *     en fusas, como las sonajas del pandero, y cortada (una sacudida es un traqueteo, no la cadena entera cayendo).
 *   · `preparar`: no suena; el móvil lo manda al abrir el taller y cada poco mientras está abierto, para que los bancos
 *     estén cargados antes del primer golpe y la caché no los expulse mientras se toca.
 *   · SOSTENIDOS: `radial` (la amoladora), `taladro` y `vapor` (las fugas de gas). Una voz por móvil y por cacharro, en bucle,
 *     que sigue la fuerza de cada mensaje (la radial, además, sube de tono al apretar; el vapor abre el filtro) y calla
 *     con velocidad 0. Suenan YA, sin rejilla: un chirrido no se cuadra. Si el móvil deja de recordarlo
 *     (MS_SIN_NOTICIAS), se calla solo: un móvil que se cae no deja la radial encendida.
 *
 * Va por la extensión `percusion` (la envuelve: lo que no es del taller sigue a mando-percusion.js) y se apunta además
 * como `taller` para que el móvil sepa que este Ravero lo tiene (capacidades) y para callar los sostenidos al soltar.
 * Los bancos se piden con cualquier mensaje del taller, y otra vez si la caché los expulsa; hasta que llegan, calla.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const NIVEL = 0.8;
  const TALLER = 'taller';
  const METAL = 'metal-perc';
  const VARIACION_DE_TONO_CENTS = 40;
  // Las notas del banco `taller` son las de TallerDeIndustrial.NOTA_DE_MUESTRA (assets/multisamples/taller-manifest.json);
  // `metal-perc`: ihit-7…12 (66–92, golpes industriales largos) y chapa-1…14 (102–115).
  const DE_CADA_GOLPE = {
    bidon: [{ banco: METAL, midi: 66 }, { banco: METAL, midi: 71 }, { banco: METAL, midi: 76 }, { banco: TALLER, midi: 43, muestra: 'astillero-1' }, { banco: TALLER, midi: 45, muestra: 'astillero-3' }],
    yunque: [{ banco: TALLER, midi: 40, muestra: 'yunque-1' }, { banco: TALLER, midi: 41, muestra: 'yunque-2' }, { banco: TALLER, midi: 42, muestra: 'forja' }],
    chapa: [102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115].map((midi) => ({ banco: METAL, midi })).concat([{ banco: TALLER, midi: 46, muestra: 'plancha' }]),
    prensa: [{ banco: TALLER, midi: 36, muestra: 'prensa-1' }, { banco: TALLER, midi: 37, muestra: 'prensa-2' }, { banco: TALLER, midi: 80, muestra: 'martinete-pilotes-2' }, { banco: TALLER, midi: 72, muestra: 'mina-mazo-1' }],
    remache: [{ banco: TALLER, midi: 83, muestra: 'remache-1' }, { banco: TALLER, midi: 84, muestra: 'remache-2' }, { banco: TALLER, midi: 47, muestra: 'clavadora' }, { banco: TALLER, midi: 85, muestra: 'cuadrilla-clavo-1' }],
    cadena: [{ banco: TALLER, midi: 97, muestra: 'cadena-gorda' }, { banco: TALLER, midi: 92, muestra: 'chatarra-1' }, { banco: TALLER, midi: 93, muestra: 'chatarra-2' }],
    // Segunda tanda (15-11, «dale al martillo y otros cacharros»), elegidas por su envolvente: derrumbe-roca empieza con
    // 0,7 s de silencio y no entra.
    mazo: [{ banco: TALLER, midi: 87, muestra: 'cuadrilla-mazo' }, { banco: TALLER, midi: 73, muestra: 'mina-mazo-2' }],
    pico: [{ banco: TALLER, midi: 69, muestra: 'mina-pico-1' }, { banco: TALLER, midi: 70, muestra: 'mina-pico-2' }, { banco: TALLER, midi: 71, muestra: 'mina-pico-3' }, { banco: TALLER, midi: 74, muestra: 'mina-piedra' }],
    llave: [{ banco: TALLER, midi: 48, muestra: 'llave-de-impacto' }, { banco: TALLER, midi: 49, muestra: 'llave-carraca' }],
    cristales: [{ banco: TALLER, midi: 64, muestra: 'cristales-1' }, { banco: TALLER, midi: 65, muestra: 'cristales-2' }, { banco: TALLER, midi: 66, muestra: 'cristales-3' }],
    silbato: [{ banco: TALLER, midi: 60, muestra: 'silbato-de-vapor' }],
    explosion: [{ banco: TALLER, midi: 96, muestra: 'explosion' }, { banco: TALLER, midi: 94, muestra: 'derrumbe-rocas' }],
  };
  // Cortados: la cadena y la prensa, para que martilleadas no se monten; la llave de carraca, al medio segundo.
  const CORTE_S = { cadena: 0.45, prensa: 0.7, mazo: 0.6, pico: 0.5, llave: 0.45, silbato: 2.2 };
  // `bucle`: el tramo (s) en que la grabación suena PAREJA, medido con su envolvente (15-11): fuera de él arrancan o se
  // apagan, y un bucle que pisaba la cola de gas-3 dejaba el vapor casi mudo. gas-2 no sisea más que 0,4 s: fuera.
  const DE_CADA_SOSTENIDO = {
    radial: [{ banco: TALLER, midi: 54, muestra: 'amoladora-1', bucle: [0.1, 2.1] }, { banco: TALLER, midi: 55, muestra: 'amoladora-2', bucle: [0.3, 1.3] }],
    taladro: [{ banco: TALLER, midi: 52, muestra: 'taladro-1', bucle: [0.1, 1.5] }, { banco: TALLER, midi: 53, muestra: 'taladro-2', bucle: [0.2, 1.5] }],
    vapor: [{ banco: TALLER, midi: 61, muestra: 'gas-1', bucle: [0.1, 2.1] }, { banco: TALLER, midi: 63, muestra: 'gas-3', bucle: [0.35, 0.9] }],
  };
  const PASOS_DE_LA_CADENA = 0.5;
  const MISMO_PUNTO_S = 0.012;
  const MS_SIN_NOTICIAS = 1200;
  const CAIDA_S = 0.08;      // ni se para en seco

  const salidaPorContexto = new WeakMap();
  const ultimaCadenaPorMovil = new Map();
  /** clave «móvil|cacharro» → { ctx, fuente, ganancia, filtro, base, vigilancia } */
  const sostenidos = new Map();
  let golpesTocados = 0;
  let cadenasRepetidas = 0;
  let sostenidosAbiertos = 0;

  function puente() { return window.MandoMovil; }
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }

  /** La salida de la percusión del mando (mando-percusion.js): al máster y un poco a la sala; sin ella, al máster. */
  function salida(ctx) {
    const p = puente();
    if (p && p.percusion && typeof p.percusion.salida === 'function') return p.percusion.salida(ctx);
    let nodo = salidaPorContexto.get(ctx);
    if (!nodo) {
      nodo = ctx.createGain();
      nodo.connect(window.masterBus || ctx.destination);
      salidaPorContexto.set(ctx, nodo);
    }
    return nodo;
  }

  // LOS BANCOS, SIEMPRE A MANO (15-11, «no suena cuando hay música»). Antes se pedían UNA vez: con la canción en marcha
  // la caché expulsa los bancos que llevan un rato sin sonar (politicas-de-banco-de-sampler.js, 90 s de gracia) para
  // meter los del género, y el taller ya no los volvía a pedir: callado para siempre. Ahora, mientras falte, se vuelve a
  // pedir (sin amontonar: uno en vuelo por banco y no más de uno cada 3 s) y se marca como banco que suena para que
  // pase delante en la cola; y el que está, se toca (getCachedBankSampleMap renueva su último uso), que el
  // móvil manda `preparar` al abrir el taller y cada poco mientras sigue abierto.
  // Se piden con MandoTecladoSonido.pedirBanco (mando-teclado-sonido.js), el mismo que usan el teclado y el omnichord.
  let pedidos = 0;
  let silencio = null;          // el silencio del pánico (mando-puente.js, 19-11): que el recuerdo no lo vuelva a encender
  function pedirBanco(banco) {
    const teclado = window.MandoTecladoSonido;
    if (!teclado || typeof teclado.pedirBanco !== 'function') return;
    pedidos += 1;
    teclado.pedirBanco(banco);
  }
  function bancoListo(banco) {
    if (typeof isBankCached === 'function' && isBankCached(banco)) {
      if (typeof window.getCachedBankSampleMap === 'function') window.getCachedBankSampleMap(banco);   // «se está usando»
      return true;
    }
    pedirBanco(banco);
    return false;
  }
  /** Los dos bancos, pedidos (o renovados) juntos con cualquier mensaje del taller. Devuelve cuáles están. */
  function bancosListos() {
    return { [TALLER]: bancoListo(TALLER), [METAL]: bancoListo(METAL) };
  }

  /** El nivel que deja cada grabación del taller con la energía de un bombo (el mismo del industrial). */
  function nivelDe(eleccion) {
    const niveles = window.TallerDeIndustrial && window.TallerDeIndustrial.NIVEL_DE_MUESTRA;
    const nivel = eleccion.muestra && niveles ? Number(niveles[eleccion.muestra]) : NaN;
    return Number.isFinite(nivel) ? nivel : 1;
  }

  function alAzar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

  function bufferDe(banco, midi) {
    if (typeof window.getCachedBankSampleMap !== 'function' || !window.PercusionDeMuestras) return null;
    const zonas = window.getCachedBankSampleMap(banco);
    if (!zonas || !zonas.length) return null;
    const zona = window.PercusionDeMuestras.zonaParaMidi(zonas, midi);
    return zona && (zona.buffer || (Array.isArray(zona.layers) && zona.layers[0] && zona.layers[0].buffer)) || null;
  }

  function momento(ctx, dato) {
    const instrumento = window.MandoInstrumento;
    const toque = { t: dato.t, retraso: dato.retraso, llegada: ctx.currentTime };
    const pasosPorPunto = dato.golpe === 'cadena' ? PASOS_DE_LA_CADENA : undefined;
    const cuando = instrumento && typeof instrumento.momentoDelToque === 'function' ? instrumento.momentoDelToque(toque, pasosPorPunto) : null;
    return Number.isFinite(cuando) ? cuando : ctx.currentTime + 0.005;
  }

  // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
  function salidaDelMovil(ctx, id) {
    const p = puente();
    return p && p.sonidoPropio ? p.sonidoPropio.canal(ctx, id, 'taller', salida(ctx)) : salida(ctx);
  }
  function movilDe(dato) { return (dato.origen && dato.origen.id) || dato.de || 'mando'; }

  // --- GOLPES ---------------------------------------------------------------------------------------
  function golpear(ctx, dato, fuerza, listos) {
    const cuando = momento(ctx, dato);
    if (dato.golpe === 'cadena' && window.state && window.state.playing === true) {
      const movil = movilDe(dato);
      const anterior = ultimaCadenaPorMovil.has(movil) ? ultimaCadenaPorMovil.get(movil) : -Infinity;
      if (Math.abs(cuando - anterior) < MISMO_PUNTO_S) { cadenasRepetidas += 1; return; }
      ultimaCadenaPorMovil.set(movil, cuando);
    }
    // Cada golpe suena en cuanto SU banco está: el bidón no espera a la chapa.
    const posibles = DE_CADA_GOLPE[dato.golpe].filter((cada) => listos[cada.banco]);
    if (!posibles.length) return;
    const eleccion = alAzar(posibles);
    // Más fuerte, más nivel; algo más que lineal: un golpe flojo de verdad casi no despierta la chapa.
    const nivel = NIVEL * nivelDe(eleccion) * Math.pow(fuerza, 1.3);   // a tope, el yunque pasaba de 1 en el máster
    const desafinado = (Math.random() * 2 - 1) * VARIACION_DE_TONO_CENTS - (1 - fuerza) * 60;   // flojo, un poco más grave
    window.PercusionDeMuestras.tocarBuffer(eleccion.banco, eleccion.midi, cuando, nivel, desafinado, ctx, salidaDelMovil(ctx, movilDe(dato)), { duracion: CORTE_S[dato.golpe] });
    golpesTocados += 1;
  }

  // --- SOSTENIDOS -----------------------------------------------------------------------------------
  function callar(clave) {
    const voz = sostenidos.get(clave);
    if (!voz) return;
    sostenidos.delete(clave);
    clearTimeout(voz.vigilancia);
    const ahora = voz.ctx.currentTime;
    try {
      voz.ganancia.gain.cancelScheduledValues(ahora);
      voz.ganancia.gain.setValueAtTime(voz.ganancia.gain.value, ahora);
      voz.ganancia.gain.setTargetAtTime(0, ahora, CAIDA_S / 3);
      voz.fuente.stop(ahora + CAIDA_S * 3);
    } catch (e) { window.RedDeFallos?.anotar?.(e, 'la voz del taller ya estaba parada'); }
    setTimeout(() => {
      for (const nodo of [voz.fuente, voz.filtro, voz.ganancia]) {
        try { nodo.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelto'); }
      }
    }, CAIDA_S * 3000 + 200);
  }

  function vigilar(clave, voz) {
    clearTimeout(voz.vigilancia);
    voz.vigilancia = setTimeout(() => callar(clave), MS_SIN_NOTICIAS);
  }

  /** Lleva la voz a esta fuerza: la radial aprieta (más alto y más agudo); el vapor abre la válvula (el filtro). */
  function ajustar(voz, cacharro, fuerza) {
    const ahora = voz.ctx.currentTime;
    const tau = 0.04;
    voz.ganancia.gain.setTargetAtTime(voz.base * (0.35 + 0.65 * fuerza), ahora, tau);
    if (cacharro !== 'vapor') voz.fuente.playbackRate.setTargetAtTime(0.85 + 0.4 * fuerza, ahora, tau);   // la radial y el taladro aprietan
    else voz.filtro.frequency.setTargetAtTime(900 + 9000 * fuerza * fuerza, ahora, tau);
  }

  function abrir(ctx, cacharro, movil) {
    const eleccion = alAzar(DE_CADA_SOSTENIDO[cacharro]);
    const buffer = bufferDe(eleccion.banco, eleccion.midi);
    const [desde, hasta] = eleccion.bucle;
    if (!buffer || !(buffer.duration >= hasta)) return null;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.loop = true;
    fuente.loopStart = desde;
    fuente.loopEnd = hasta;
    const filtro = ctx.createBiquadFilter();
    // La radial: el chirrido arriba; quitar el retumbe de la mesa. El vapor: un paso bajo que la fuerza abre.
    filtro.type = cacharro === 'vapor' ? 'lowpass' : 'highpass';
    filtro.frequency.value = cacharro === 'vapor' ? 900 : 180;
    const ganancia = ctx.createGain();
    ganancia.gain.value = 0;   // ajustar() la sube con su constante de tiempo: la radial arranca, no entra de golpe
    fuente.connect(filtro);
    filtro.connect(ganancia);
    ganancia.connect(salidaDelMovil(ctx, movil));
    fuente.start(ctx.currentTime, desde + Math.random() * (hasta - desde) * 0.5);
    sostenidosAbiertos += 1;
    return { ctx, fuente, filtro, ganancia, base: Math.min(1.2, nivelDe(eleccion)) * NIVEL, vigilancia: 0 };
  }

  function sostener(ctx, dato, velocidad, listos) {
    const clave = movilDe(dato) + '|' + dato.golpe;
    if (silencio && silencio.tapa(clave, velocidad > 0)) return;
    if (!(velocidad > 0)) { callar(clave); return; }
    let voz = sostenidos.get(clave);
    if (voz && voz.ctx !== ctx) { callar(clave); voz = null; }   // la radio se encendió o se apagó entre medias
    if (!voz) {
      if (!listos[TALLER]) return;
      voz = abrir(ctx, dato.golpe, movilDe(dato));
      if (!voz) return;
      sostenidos.set(clave, voz);
    }
    ajustar(voz, dato.golpe, velocidad);
    vigilar(clave, voz);
  }

  function soltarTodo() {
    for (const clave of Array.from(sostenidos.keys())) callar(clave);
  }

  function recibir(dato) {
    const listos = bancosListos();
    if (dato.golpe === 'preparar') return;   // el móvil abrió el taller (o lo sigue teniendo abierto): solo los bancos
    const ctx = contexto();
    if (!ctx) return;
    const velocidad = Number(dato.velocidad);
    const fuerza = Number.isFinite(velocidad) ? Math.max(0, Math.min(1, velocidad)) : 0.8;
    try {
      if (Object.prototype.hasOwnProperty.call(DE_CADA_SOSTENIDO, dato.golpe)) sostener(ctx, dato, fuerza, listos);
      // Velocidad 0 es «soltar» (pasa sin permiso, mando-permisos.js): en un golpe no hay nada que soltar.
      else if (Object.prototype.hasOwnProperty.call(DE_CADA_GOLPE, dato.golpe) && !(Number.isFinite(velocidad) && velocidad === 0)) golpear(ctx, dato, Math.max(0.05, fuerza), listos);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el taller del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    const percusion = p.extensiones.percusion;
    p.extensiones.percusion = {
      recibir: (dato) => {
        if (dato && dato.instrumento === 'taller') { recibir(dato); return; }
        if (percusion) percusion.recibir(dato);
      },
      soltar: () => { if (percusion) percusion.soltar(); },
    };
    // Para las capacidades («este Ravero tiene taller») y para callar la radial si se van los móviles.
    p.extensiones.taller = { recibir, soltar: soltarTodo };
    if (typeof p.crearSilencio === 'function') silencio = p.crearSilencio(MS_SIN_NOTICIAS);
    p.taller = {
      // El pánico (mando-permisos.js): como soltarTodo, y además que el recuerdo del móvil no la vuelva a abrir.
      callar: () => { for (const clave of Array.from(sostenidos.keys())) { if (silencio) silencio.callar(clave); callar(clave); } },
      golpes: () => golpesTocados,
      sonando: () => sostenidos.size,
      abiertos: () => sostenidosAbiertos,
      cadenasRepetidas: () => cadenasRepetidas,
      pedidos: () => pedidos,
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
