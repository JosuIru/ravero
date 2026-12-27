/**
 * VIGÍA DE LA SALIDA + CAJA NEGRA DEL AUDIO (2026-11-12)
 * ============================================================================
 * Queja del usuario (11-12, cascos Bluetooth, varios procesos a la vez): «Ravero sigue creando pero deja de sonar, y
 * no vuelve hasta que recargo». Es el zombi de siempre (memoria audiocontext-zombie-output): cuando el dispositivo
 * de salida falla —enlace Bluetooth caído, stream de PipeWire roto bajo carga—, Chrome pasa el contexto a una salida
 * MUDA de mentira: `state` sigue en 'running', `currentTime` sigue corriendo y el grafo tiene señal, así que ninguno
 * de los vigilantes de dentro (silencio digital, reloj congelado) lo ve. Lo único que tarda en curarlo es el re-armado
 * profiláctico cada 4 min (start-audio-health-check 1b): de ahí el «no vuelve».
 *
 * Pero Chrome SÍ avisa: el AudioContext lanza el evento 'error' cuando pierde el dispositivo. Nadie lo escuchaba.
 *  1. Al 'error' (y al aparecer o desaparecer un aparato de audio, mientras suena) se reabre la salida al momento con
 *     SalidasDeAudio.reabrir (la elegida o la de por defecto) y, si se quedó suspendido, se reanuda.
 *  2. CAJA NEGRA: lo que le pasa a la salida se guarda en localStorage y sobrevive a la recarga. Así, la próxima vez
 *     que enmudezca, se sabe si Chrome avisó, si el reloj se paró, qué toasts de audio salieron y a qué nivel iba el
 *     vigía de fluidez. Latido cada 20 s mientras suena (estado, reloj frente a reloj real, latencias, nivel de
 *     salida, vigía) y eventos sueltos. Consola: SalidasDeAudio.cajaNegra.informe() · .eventos() · .borrar().
 * No toca el sonido: solo escucha y, ante un fallo declarado por el navegador, reabre la salida.
 */
(function () {
  'use strict';

  const CLAVE_GUARDADO = 'ravero-caja-negra-audio-v1';
  const MAXIMO_EVENTOS = 160;           // ~50 min de latidos más los sueltos
  const SEGUNDOS_ENTRE_LATIDOS = 20;
  const ESPERA_ANTES_DE_REANUDAR_MS = 1500;

  let eventosGuardados = cargar();
  let contextoVigilado = null;
  let ultimoLatido = null;              // { relojDeAudio, relojReal } para medir si el reloj de audio avanza

  function cargar() {
    try {
      const texto = localStorage.getItem(CLAVE_GUARDADO);
      const lista = texto ? JSON.parse(texto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (_fallo) { return []; }
  }

  function guardar() {
    try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(eventosGuardados)); } catch (_fallo) { window.RedDeFallos?.anotar(_fallo, 'VigiaDeLaSalida: sin almacenamiento, se queda en memoria'); }
  }

  function anotar(tipo, detalle) {
    eventosGuardados.push(Object.assign({ hora: new Date().toISOString(), tipo }, detalle || {}));
    if (eventosGuardados.length > MAXIMO_EVENTOS) eventosGuardados.splice(0, eventosGuardados.length - MAXIMO_EVENTOS);
    guardar();
  }

  // El contexto que SALE por el altavoz. En la radio el global audioCtx va cambiando a un OfflineAudioContext por trozo
  // (vigilarlo retenía cada trozo en memoria): ahí manda RadioEstado.playbackCtx.
  function contextoActual() {
    const candidatos = [window.RadioEstado && window.RadioEstado.playbackCtx];
    try { if (typeof audioCtx !== 'undefined') candidatos.push(audioCtx); } catch (_fallo) { window.RedDeFallos?.anotar(_fallo, 'VigiaDeLaSalida: sin audioCtx global'); }
    candidatos.push(window.audioCtx);
    return candidatos.find((contexto) => contexto && !(typeof OfflineAudioContext !== 'undefined' && contexto instanceof OfflineAudioContext)) || null;
  }

  function estaSonando() {
    try { return !!(window.state && window.state.playing); } catch (_fallo) { return false; }
  }

  function reabrirLaSalida(motivo) {
    const contexto = contextoVigilado;
    if (!contexto || contexto.state === 'closed') return;
    anotar('reabrir-salida', { motivo, estado: contexto.state });
    try {
      if (window.SalidasDeAudio && typeof window.SalidasDeAudio.reabrir === 'function') window.SalidasDeAudio.reabrir(contexto);
      else if (typeof contexto.setSinkId === 'function') contexto.setSinkId('').catch(() => {});
    } catch (fallo) { anotar('reabrir-fallo', { mensaje: String(fallo && fallo.message || fallo) }); }
    // Si el navegador lo dejó suspendido al perder el aparato, reanudarlo cuando el nuevo stream esté abierto.
    setTimeout(() => {
      if (contexto.state === 'suspended' && estaSonando()) {
        contexto.resume().then(() => anotar('reanudado', { motivo })).catch((fallo) => anotar('reanudar-fallo', { mensaje: String(fallo && fallo.message || fallo) }));
      }
    }, ESPERA_ANTES_DE_REANUDAR_MS);
  }

  function vigilar(contexto) {
    if (!contexto || contexto === contextoVigilado) return;
    contextoVigilado = contexto;
    ultimoLatido = null;
    anotar('contexto', { frecuencia: contexto.sampleRate, latenciaBase: redondear(contexto.baseLatency) });
    contexto.addEventListener('error', (evento) => {
      const fallo = evento && (evento.error || evento.message);
      anotar('error-del-navegador', { mensaje: String(fallo && (fallo.message || fallo) || 'sin detalle'), estado: contexto.state });
      reabrirLaSalida('error del AudioContext');
    });
    contexto.addEventListener('statechange', () => anotar('estado', { estado: contexto.state, sonando: estaSonando() }));
  }

  function redondear(numero, decimales = 3) {
    return Number.isFinite(numero) ? Number(numero.toFixed(decimales)) : null;
  }

  function latir() {
    const contexto = contextoActual();
    if (contexto && contexto !== contextoVigilado) vigilar(contexto);
    if (!contexto || !estaSonando()) { ultimoLatido = null; return; }
    const relojReal = performance.now() / 1000;
    const relojDeAudio = contexto.currentTime;
    // Segundos de audio que avanzaron por cada segundo real: ~1 sano, 0 = reloj parado.
    const avance = ultimoLatido ? (relojDeAudio - ultimoLatido.relojDeAudio) / Math.max(0.001, relojReal - ultimoLatido.relojReal) : null;
    ultimoLatido = { relojDeAudio, relojReal };
    let vigia = null;
    try { vigia = window.VigiaDeFluidez ? window.VigiaDeFluidez.estado().nivel : null; } catch (_fallo) { window.RedDeFallos?.anotar(_fallo, 'VigiaDeLaSalida: sin vigía de fluidez'); }
    let nivelDeSalida = null;
    try { nivelDeSalida = typeof masterAudioRmsEma !== 'undefined' ? redondear(Number(masterAudioRmsEma), 4) : null; } catch (_fallo) { window.RedDeFallos?.anotar(_fallo, 'VigiaDeLaSalida: sin medidor del máster'); }
    anotar('latido', {
      estado: contexto.state,
      avance: redondear(avance, 3),
      latenciaSalida: redondear(contexto.outputLatency),
      nivelDeSalida,
      vigia,
      pestanaOculta: document.hidden
    });
  }

  // Los toasts de audio de los vigilantes de dentro (zombi, reloj congelado, recalibrado) son la otra mitad del rastro.
  document.addEventListener('ravero:toast', (evento) => {
    const detalle = (evento && evento.detail) || {};
    const clave = String(detalle.key || '');
    if (/audio/i.test(clave) || /audio/i.test(String(detalle.text || ''))) anotar('toast', { clave, mensaje: String(detalle.text || '').slice(0, 120) });
  });

  if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
    // Cascos Bluetooth que se caen y vuelven: al cambiar los aparatos, reabrir (inaudible si la salida estaba sana).
    navigator.mediaDevices.addEventListener('devicechange', () => {
      anotar('aparatos-cambian', { sonando: estaSonando() });
      if (estaSonando()) setTimeout(() => reabrirLaSalida('cambio de aparatos'), ESPERA_ANTES_DE_REANUDAR_MS);
    });
  }

  anotar('pagina-carga', {});
  setInterval(latir, SEGUNDOS_ENTRE_LATIDOS * 1000);

  // Sin global nuevo: cuelga del namespace de la salida, que ya existe (salidas-de-audio.js carga antes).
  const cajaNegra = {
    eventos: () => eventosGuardados.slice(),
    informe: () => { console.table(eventosGuardados.filter((evento) => evento.tipo !== 'latido' || evento.avance === null || evento.avance < 0.9 || evento.nivelDeSalida === 0)); return eventosGuardados.length; },
    borrar: () => { eventosGuardados = []; guardar(); },
    anotar
  };
  window.SalidasDeAudio = window.SalidasDeAudio || {};
  window.SalidasDeAudio.cajaNegra = cajaNegra;
})();
