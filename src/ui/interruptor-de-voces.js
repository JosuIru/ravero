/**
 * INTERRUPTOR DE VOCES — la casilla «🎤 Voces» de la página (2026-12-07)
 * ============================================================================
 * Enciende y apaga el coro de voces (src/audio/coro-de-voces.js) y lo recuerda entre sesiones. Vive aparte del
 * coro porque el motor no toca la página ni el almacenamiento: aquí solo se pasa el clic a CoroDeVoces.encender
 * y se pinta la casilla cuando el coro cambia por otro camino (la consola, un render).
 */
(function () {
  'use strict';

  const CLAVE_GUARDADA = 'mesa.corodevoces.encendido';
  const CASILLAS = ['autoDjVocesUnified'];

  function recordado() {
    try { return window.localStorage.getItem(CLAVE_GUARDADA) === '1'; } catch (error) { window.RedDeFallos?.anotar(error, 'interruptor de voces: leer lo guardado'); return false; }
  }
  function recordar(encendido) {
    try { window.localStorage.setItem(CLAVE_GUARDADA, encendido ? '1' : '0'); } catch (error) { window.RedDeFallos?.anotar(error, 'interruptor de voces: guardar'); }
  }
  function pintar(encendido) {
    for (const identificador of CASILLAS) {
      const casilla = document.getElementById(identificador);
      if (casilla && casilla.checked !== encendido) casilla.checked = encendido;
    }
  }

  function enganchar() {
    const coro = window.CoroDeVoces;
    if (!coro) return;
    coro.alCambiar((encendido) => { recordar(encendido); pintar(encendido); });
    for (const identificador of CASILLAS) {
      const casilla = document.getElementById(identificador);
      if (casilla) casilla.addEventListener('change', () => coro.encender(casilla.checked));
    }
    if (recordado()) coro.encender(true);
    else pintar(false);
  }

  // ESPERA A QUE ESTÉ TODO CARGADO (2026-12-08, en el servidor: «loadedRealInstrumentBanks is not defined» y antes
  // «normalizeRealSamplerBankKey is not defined», con las voces recordadas como encendidas). El deploy carga los paquetes con
  // `defer`, y un script diferido corre con la página ya en 'interactive': el `else enganchar()` encendía el coro en el paquete
  // 012, antes de que llegara app.js con los bancos. DOMContentLoaded salta después del último script diferido; `load` es la red
  // por si el archivo entrara tarde, y la guarda evita engancharse dos veces.
  let enganchado = false;
  const engancharUnaVez = () => { if (enganchado) return; enganchado = true; enganchar(); };
  if (document.readyState === 'complete') engancharUnaVez();
  else {
    document.addEventListener('DOMContentLoaded', engancharUnaVez, { once: true });
    window.addEventListener('load', engancharUnaVez, { once: true });
  }
})();
