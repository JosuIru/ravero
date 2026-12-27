/**
 * MANDO MÓVIL — el monitor del motor en OTRO aparato (2026-10-11)
 * ===============================================================
 * El monitor (monitor.html) habla con Ravero por BroadcastChannel cuando está en el mismo
 * navegador. Para verlo en un móvil, una tele o el ordenador de la sala, este archivo hace de
 * cartero por el relé del mando, igual que con Ravero Imagen:
 *
 *   monitor remoto (pantalla) ──`monitor-pide` cada 5 s──▶ relé ──▶ aquí: la Bitácora se enciende
 *   Bitácora ──pulso + lote──▶ aquí: se juntan medio segundo ──`monitor` {carga}, para:"pantallas"──▶ relé
 *
 * Por qué medio segundo y no cada pulso: el relé de la nube cobra por mensaje y tira los de más de
 * 16 KB. Se manda el ÚLTIMO pulso (lo viejo ya no importa) y los eventos acumulados en trozos de
 * menos de 14.000 caracteres. Si nadie pide en 15 s, la salida se quita y la Bitácora vuelve a dormir.
 *
 * §0: inerte hasta que el mando se enciende. Sin global nuevo: MandoMovil.monitor.
 */
(function () {
  'use strict';

  const PIDE_DURA_MS = 15000;
  const PERIODO_DEL_ENVIO_MS = 500;
  const TOPE_DE_CARACTERES = 14000;

  let pedidoHasta = 0;
  let quitarSalida = null;
  let temporizador = null;
  let pulsoPendiente = null;
  let eventosPendientes = [];

  function alMensajeDeLaBitacora(mensaje) {
    if (!mensaje) return;
    if (mensaje.tipo === 'pulso') pulsoPendiente = mensaje;
    else if (mensaje.tipo === 'lote' && Array.isArray(mensaje.eventos)) eventosPendientes.push(...mensaje.eventos);
  }

  // Los eventos en trozos que quepan en un mensaje del relé, con margen para el sobre.
  function trocear(eventos) {
    const trozos = [];
    let actual = []; let tamano = 0;
    for (const evento of eventos) {
      const largo = JSON.stringify(evento).length + 1;
      if (largo > TOPE_DE_CARACTERES) continue;   // un evento monstruo no tumba a los demás
      if (tamano + largo > TOPE_DE_CARACTERES && actual.length) { trozos.push(actual); actual = []; tamano = 0; }
      actual.push(evento); tamano += largo;
    }
    if (actual.length) trozos.push(actual);
    return trozos;
  }

  function repartir() {
    const puente = window.MandoMovil;
    if (Date.now() > pedidoHasta || !puente || typeof puente.enviar !== 'function') { parar(); return; }
    if (pulsoPendiente) {
      const sobre = { v: 1, tipo: 'monitor', para: 'pantallas', carga: pulsoPendiente };
      if (JSON.stringify(sobre).length <= TOPE_DE_CARACTERES) puente.enviar(sobre);
      pulsoPendiente = null;
    }
    if (eventosPendientes.length) {
      for (const trozo of trocear(eventosPendientes)) puente.enviar({ v: 1, tipo: 'monitor', para: 'pantallas', carga: { tipo: 'lote', eventos: trozo } });
      eventosPendientes = [];
    }
  }

  function parar() {
    if (quitarSalida) { quitarSalida(); quitarSalida = null; }
    clearInterval(temporizador);
    temporizador = null;
    pulsoPendiente = null;
    eventosPendientes = [];
  }

  /** Una pantalla con el monitor abierto pide (y vuelve a pedir cada pocos segundos). */
  function pide() {
    const bitacora = window.Bitacora;
    if (!bitacora) return;
    pedidoHasta = Date.now() + PIDE_DURA_MS;
    bitacora.saludoRemoto();
    if (!quitarSalida) quitarSalida = bitacora.anadirSalida(alMensajeDeLaBitacora);
    if (!temporizador) temporizador = setInterval(repartir, PERIODO_DEL_ENVIO_MS);
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente) return;
    puente.monitor = { pide };
  }

  // §0: con ?mando= se publica al cargar; sin él, cuando alguien pulsa «Mando».
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
