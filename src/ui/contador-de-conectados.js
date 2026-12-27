/**
 * CONTADOR DE CONECTADOS — «3 conectados ahora» en el pie de Ravero Simple, junto a «Apoyar Ravero» (2026-12-25).
 * ================================================================
 * El usuario lo pidió pequeño, sin aviso de cookies y sin que consuma. Por eso:
 *   · La señal es un número al azar que vive SOLO en la memoria de esta pestaña: nada de cookies ni localStorage, y
 *     no vale para reconocer a nadie al volver. Quien lo guarde en el dispositivo obliga a poner el aviso.
 *   · Una petición diminuta por minuto a conectados.php, que apunta la hora y devuelve cuántas señales siguen vivas.
 *     No se pausa con la pestaña en segundo plano: quien escucha Ravero con la pestaña tapada sigue conectado.
 *   · Si el servidor no contesta (copia local, app sin red, hosting caído) el contador no se enseña y tras tres fallos
 *     seguidos deja de preguntar: nunca molesta al audio ni llena la consola.
 * El número es aproximado: quien cierra de golpe cuenta hasta dos minutos y medio, y dos pestañas son dos.
 * Sin globals: nadie más necesita llamarlo. Para apagarlo, quitar su <script> de index.html.
 */
(function () {
  'use strict';

  const SEGUNDOS_ENTRE_SENALES = 60;
  const FALLOS_SEGUIDOS_PARA_RENDIRSE = 3;
  const DIRECCION_DEL_CONTADOR = 'conectados.php';

  let senalDeEstaPestana = null;
  let fallosSeguidos = 0;
  let temporizadorDeLaSenal = null;

  function hayServidorDeRavero() {
    const sitio = window.location;
    return sitio.protocol === 'https:' && sitio.hostname !== 'localhost' && sitio.hostname !== '127.0.0.1';
  }

  function numeroAlAzarDeLaPestana() {
    const letras = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const azar = new Uint8Array(16);
    window.crypto.getRandomValues(azar);
    return Array.from(azar, (valor) => letras[valor % letras.length]).join('');
  }

  // El hueco lo deja simple-mode.js en su pie; si Ravero Simple aún no se ha pintado, se pinta en la señal siguiente.
  function pintar(conectados) {
    const hueco = document.getElementById('smConectados');
    if (!hueco) return;
    const hayRecuento = Number.isFinite(conectados) && conectados >= 1;
    hueco.hidden = !hayRecuento;
    if (hayRecuento) hueco.textContent = ` · ${conectados} ${conectados === 1 ? 'conectado' : 'conectados'} ahora`;
  }

  function alContestar(respuesta) {
    if (!respuesta || !Number.isFinite(respuesta.conectados)) return alFallar();
    fallosSeguidos = 0;
    pintar(respuesta.conectados);
    return null;
  }

  function alFallar() {
    fallosSeguidos += 1;
    if (fallosSeguidos >= FALLOS_SEGUIDOS_PARA_RENDIRSE) parar();
    return null;
  }

  function darSenal() {
    fetch(DIRECCION_DEL_CONTADOR, {
      method: 'POST', body: JSON.stringify({ senal: senalDeEstaPestana }),
      headers: { 'Content-Type': 'text/plain' }, cache: 'no-store', credentials: 'omit',
    }).then((contestacion) => (contestacion.ok ? contestacion.json() : null)).then(alContestar, alFallar);
  }

  function despedirse() {
    if (!senalDeEstaPestana || !navigator.sendBeacon) return;
    navigator.sendBeacon(DIRECCION_DEL_CONTADOR, JSON.stringify({ senal: senalDeEstaPestana, adios: true }));
  }

  function parar() {
    if (temporizadorDeLaSenal) clearInterval(temporizadorDeLaSenal);
    temporizadorDeLaSenal = null;
    pintar(null);
  }

  function arrancar() {
    if (temporizadorDeLaSenal || !hayServidorDeRavero()) return;
    if (!window.crypto || !window.fetch) return;
    senalDeEstaPestana = senalDeEstaPestana || numeroAlAzarDeLaPestana();
    fallosSeguidos = 0;
    darSenal();
    temporizadorDeLaSenal = setInterval(darSenal, SEGUNDOS_ENTRE_SENALES * 1000);
  }

  // `pagehide` y no `beforeunload`: es el que llega también en móvil y al guardar la página en la caché de atrás.
  window.addEventListener('pagehide', despedirse);
  // Con la página ya quieta: la primera señal no compite con la carga del motor de audio.
  if (document.readyState === 'complete') setTimeout(arrancar, 4000);
  else window.addEventListener('load', () => setTimeout(arrancar, 4000));
})();
