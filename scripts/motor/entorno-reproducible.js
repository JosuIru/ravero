/**
 * ENTORNO REPRODUCIBLE DEL MOTOR — lo que hay que fijar en la página ANTES de que cargue la app
 * para que `Motor.componer` con la misma semilla dé la misma canción en dos navegadores.
 * Lo usan la vara (scripts/eval/check-motor.js) y la CLI (scripts/motor/componer.js); un plugin
 * en WebView tendrá que hacer lo mismo. Se pasa a `page.evaluateOnNewDocument(congelarEntorno, reproducible)`.
 *
 * Todo lo que la función usa vive DENTRO de ella: puppeteer la serializa sola.
 */
'use strict';

// Dos entornos, dos preguntas:
//  - HARNESS (modo parrilla): exactamente el del harness de la huella, sin sembrar el azar de
//    carga ni los ids y SIN Motor.preparar. Pregunta: ¿Motor.componer es el MISMO motor que la
//    web? Cualquier diferencia con el harness es un cambio de la fachada, no del entorno.
//  - REPRODUCIBLE (modo --completa): además siembra el azar de carga, fija los ids y espera a
//    bancos y batería real. Pregunta: ¿la misma semilla da la misma canción en dos navegadores?
function congelarEntorno(reproducible) {
  // OJO: puppeteer serializa SOLO esta función para ejecutarla en la página. Todo lo que use
  // tiene que estar DENTRO. La primera versión tenía los relojes en una función hermana del
  // archivo: en la página no existía, lanzaba ReferenceError tras sembrar el azar y los relojes
  // seguían REALES. El slew de faders (set-channel-volume, Date.now) hacía el resto: techno
  // divergía "a veces" y el espía, que sí concatenaba las dos funciones, nunca lo reproducía.
  function congelarRelojesYMedidores() {
    // Todo lo congelado se guarda para poder DESCONGELARLO: quien renderice audio después de
    // componer (la CLI) necesita relojes y currentTime vivos —con currentTime clavado el
    // secuenciador apila las notas en un instante y la batería no llega (celtic: máster 0,02 y
    // batería 0,000 frente a 0,18 y 0,03 con el entorno vivo). El azar de carga NO se devuelve:
    // ya se consumió, y el render offline es determinista por sí mismo.
    const originales = { currentTime: null, state: null, analyser: null };
    const INSTANTE_FIJO = 1750000000000;
    Date.now = () => INSTANTE_FIJO;
    const DateReal = Date;
    // eslint-disable-next-line no-global-assign
    Date = new Proxy(DateReal, {
      construct(target, args) { return args.length ? new target(...args) : new target(INSTANTE_FIJO); },
    });
    Date.now = () => INSTANTE_FIJO;
    if (window.performance) window.performance.now = () => 123456.789;
    const proto = (window.BaseAudioContext || window.AudioContext || {}).prototype;
    if (proto) {
      try {
        originales.currentTime = Object.getOwnPropertyDescriptor(proto, 'currentTime');
        originales.state = Object.getOwnPropertyDescriptor(proto, 'state');
        Object.defineProperty(proto, 'currentTime', { get() { return 42.0; }, configurable: true });
        Object.defineProperty(proto, 'state', { get() { return 'running'; }, configurable: true });
      } catch (_e) { /* la huella lo delatará */ }
    }
    const analyserProto = window.AnalyserNode && window.AnalyserNode.prototype;
    if (analyserProto) {
      // Los originales se guardan: quien RENDERICE después de componer (la CLI) los repone con
      // window.__descongelarMedidores(); con los analizadores a cero los gobernadores del máster
      // miden silencio durante el render y celtic salía a −34 dBFS (rms 0,019 frente a 0,18).
      window.__medidoresOriginales = { getByteFrequencyData: analyserProto.getByteFrequencyData, getByteTimeDomainData: analyserProto.getByteTimeDomainData, getFloatFrequencyData: analyserProto.getFloatFrequencyData, getFloatTimeDomainData: analyserProto.getFloatTimeDomainData };
      window.__descongelarMedidores = function () { Object.assign(analyserProto, window.__medidoresOriginales); };
      originales.analyser = analyserProto;
      analyserProto.getByteFrequencyData = function (arr) { arr.fill(0); };
      analyserProto.getByteTimeDomainData = function (arr) { arr.fill(128); };
      analyserProto.getFloatFrequencyData = function (arr) { arr.fill(-100); };
      analyserProto.getFloatTimeDomainData = function (arr) { arr.fill(0); };
    }
    // Se devuelven currentTime, el estado del contexto y los medidores. Los relojes de pared
    // (Date.now, performance.now) se QUEDAN congelados: con ellos vivos dos renders del mismo
    // seed diferían (pico 0,68 / 0,65; algún gobernador del render tira de tiempo real), y
    // congelados el render offline es determinista de por sí.
    window.__descongelarEntorno = function () {
      if (proto) {
        try {
          if (originales.currentTime) Object.defineProperty(proto, 'currentTime', originales.currentTime); else delete proto.currentTime;
          if (originales.state) Object.defineProperty(proto, 'state', originales.state); else delete proto.state;
        } catch (_e) { /* el render lo delatará */ }
      }
      if (typeof window.__descongelarMedidores === 'function') window.__descongelarMedidores();
    };
  }
  window.LEARNED_GROOVE_ENABLED = false;
  if (!reproducible) {
    congelarRelojesYMedidores();
    return;
  }
  // El pool de progresiones aprendidas lo muestrea chord-ngram-sampler al cargar; con su propio
  // azar sembrado por este knob, el pool es (casi) el mismo en la app y en la página del motor.
  // Sin el knob usa Math.random y varía con el orden de carga. SOLO en modo reproducible: el
  // harness no lo tiene y el modo parrilla debe imitarlo al pie de la letra.
  window.LEARNED_PROGRESSIONS_SEED = 20260916;
  // IDS DETERMINISTAS (2026-09-16): crypto.randomUUID no pasa por Math.random, así
  // que los ids creados al cargar (banco de patrones) difieren entre dos páginas aunque todo lo
  // demás sea idéntico. Si algún lector decide por id (orden, hash), la canción cambia sin
  // consumir una tirada. Contador en vez de UUID: mismo id en la misma posición de creación.
  // AZAR DE CARGA SEMBRADO. Varios módulos capturan Math.random al construirse (las semillas
  // privadas de PatternVariationManager y otros): dos páginas frescas arrancan con valores
  // distintos y la canción diverge sin consumir una tirada dentro de componer. Sembrar desde
  // el primer byte hace que la misma posición de carga reciba el mismo número. Es parte del
  // ENTORNO REPRODUCIBLE del motor (la CLI hace lo mismo); Motor.componer siembra lo suyo aparte.
  {
    let estadoAzar = 0x9E3779B9;
    Math.random = function azarDeCargaSembrado() {
      estadoAzar |= 0; estadoAzar = (estadoAzar + 0x6D2B79F5) | 0;
      let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  if (window.crypto) {
    let contadorDeIds = 0;
    const uuidDeterminista = () => { contadorDeIds += 1; const h = contadorDeIds.toString(16).padStart(12, '0'); return `00000000-0000-4000-8000-${h}`; };
    try { window.crypto.randomUUID = uuidDeterminista; } catch (_e) { try { Object.defineProperty(window.crypto, 'randomUUID', { value: uuidDeterminista, configurable: true }); } catch (_e2) { /* la huella lo dirá */ } }
  }
  congelarRelojesYMedidores();
}



module.exports = { congelarEntorno };
