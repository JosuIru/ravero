/**
 * MANDO MÓVIL — LA GRAMOLA (2026-10-31)
 * =====================================
 * Votar deja que manden los más; la gramola, que le llegue a cada uno. Cada móvil tiene unas pocas monedas y paga por
 * pedir un estilo; las peticiones hacen cola y suena una cada MS_POR_TURNO, en la siguiente frase, con el nombre de
 * quien la pidió. Las monedas se recargan solas: la sala nunca se queda sin juego, pero nadie acapara la noche.
 *
 *   {tipo:"gramola", accion:"pedir", genero}   gasta una moneda
 *   {tipo:"gramola", accion:"saldo"}           el móvil pregunta sus monedas al abrir
 *
 * Las cuentas viven AQUÍ, por el id que pone el relé: desde un móvil no se pueden falsificar. A todos les llega
 * `gramola` (cola, la que suena, segundos al siguiente turno) y a cada uno, solo a él, `monedas`.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const MONEDAS = 3;
  const MS_POR_MONEDA = 120000;
  const MS_POR_TURNO = 90000;    // lo que necesita un estilo para oírse antes de que entre el siguiente
  const COLA_MAXIMA = 12;
  const APODO_MAXIMO = 24;

  const monederos = new Map();   // id → { monedas, desde (ms en que empezó a recargar la siguiente) }
  let cola = [];                 // { genero, quien }
  let sonando = null;
  let ultimoTurno = -Infinity;
  let temporizador = null;

  function puente() { return window.MandoMovil; }

  function monederoDe(clave) {
    const ahora = Date.now();
    const monedero = monederos.get(clave) || { monedas: MONEDAS, desde: ahora };
    const ganadas = Math.floor((ahora - monedero.desde) / MS_POR_MONEDA);
    if (monedero.monedas >= MONEDAS) monedero.desde = ahora;
    else if (ganadas > 0) {
      monedero.monedas = Math.min(MONEDAS, monedero.monedas + ganadas);
      monedero.desde += ganadas * MS_POR_MONEDA;
    }
    // Un monedero lleno es igual que uno nuevo: no se guarda (así el Map no crece con cada móvil que pasó).
    if (monedero.monedas >= MONEDAS) monederos.delete(clave);
    else monederos.set(clave, monedero);
    return monedero;
  }

  // El monedero va por APODO, que el móvil conserva al recargar; el id lo da el relé de nuevo en cada conexión, y
  // recargar la página devolvía las 3 monedas (adiós al «nadie acapara la noche»). Sin apodo, por id.
  function claveDelMonedero(dato, id) {
    const apodo = typeof dato.de === 'string' ? dato.de.trim().toLowerCase().slice(0, APODO_MAXIMO) : '';
    return apodo ? 'apodo:' + apodo : 'id:' + id;
  }

  function contestar(id, clave, rechazo) {
    const { monedas, desde } = monederoDe(clave);
    const proximaEn = monedas >= MONEDAS ? 0 : Math.ceil((desde + MS_POR_MONEDA - Date.now()) / 1000);
    puente().enviar({ v: 1, tipo: 'monedas', para: id, monedas, proximaEn, ...(rechazo ? { rechazo } : {}) });
  }

  function anunciar() {
    const quedan = cola.length ? Math.max(0, Math.ceil((ultimoTurno + MS_POR_TURNO - Date.now()) / 1000)) : 0;
    puente().enviar({ v: 1, tipo: 'gramola', cola, sonando, turnoEn: quedan });
  }

  function siguienteTurno() {
    clearTimeout(temporizador);
    temporizador = null;
    if (!cola.length) return;
    const espera = ultimoTurno + MS_POR_TURNO - Date.now();
    if (espera > 0) {
      temporizador = setTimeout(siguienteTurno, espera);
      return;
    }
    const pedida = cola.shift();
    if (puente().catalogo.elegir(pedida.genero)) {
      sonando = pedida;
      ultimoTurno = Date.now();
    }
    if (cola.length) temporizador = setTimeout(siguienteTurno, MS_POR_TURNO);
    anunciar();
  }

  function recibir(dato) {
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    const clave = claveDelMonedero(dato, id);
    if (dato.accion === 'saldo') {
      contestar(id, clave);
      anunciar();
      return;
    }
    if (dato.accion !== 'pedir') return;
    const genero = typeof dato.genero === 'string' ? dato.genero : '';
    if (!puente().catalogo.generos().some((estilo) => estilo.id === genero)) return;
    if (cola.length >= COLA_MAXIMA) { contestar(id, clave, 'La gramola está llena: espera un turno.'); return; }
    if (cola.some((pedida) => pedida.genero === genero)) { contestar(id, clave, 'Ese estilo ya está en la cola.'); return; }
    const monedero = monederoDe(clave);
    if (monedero.monedas <= 0) { contestar(id, clave, 'Sin monedas: se recargan solas.'); return; }
    monedero.monedas -= 1;
    monederos.set(clave, monedero);   // ya no está lleno: se recuerda
    cola.push({ genero, quien: typeof dato.de === 'string' && dato.de.trim() ? dato.de.trim().slice(0, APODO_MAXIMO) : 'Alguien' });
    contestar(id, clave);
    siguienteTurno();
    anunciar();
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.gramola = { recibir, soltar: () => {} };   // que se vaya alguien no le quita la canción que pagó
    p.gramola = {
      callar: () => { clearTimeout(temporizador); temporizador = null; cola = []; anunciar(); },
      cola: () => cola.slice(),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
