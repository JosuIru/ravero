/**
 * MANDO MÓVIL — LA VOTACIÓN DE LOS INVITADOS (2026-09-29)
 * =========================================================
 * Desde la pestaña «Votar» del móvil, cada uno vota el siguiente estilo. La RONDA empieza con el
 * primer voto y dura RONDA_S; se cuenta un voto por apodo (el último manda: se puede cambiar).
 * Al acabar, gana el más votado (empate: el que llegó antes a ese número) y se elige como lo
 * haría el ratón —la tarjeta del catálogo, con mando-catalogo.js—, así que entra en la siguiente
 * frase, como siempre.
 *
 * Todos los móviles reciben el recuento en vivo (`votacion`: votos, segundos que quedan y, al
 * final, el ganador) y el escritorio lo enseña en la actividad.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; sin votos no hay temporizador.
 */
(function () {
  'use strict';

  const RONDA_S = 45;
  const APODO_MAXIMO = 24;

  // { votos: Map<apodo, genero>, termina (ms), temporizador, llegada: Map<genero, cuándo llegó a
  // su recuento actual (secuencia)>, secuencia }
  let ronda = null;

  function puente() {
    return window.MandoMovil;
  }

  /** Los estilos que se pueden votar y cómo se elige el ganador: los de mando-catalogo.js. */
  function existeElEstilo(genero) {
    const catalogo = puente() && puente().catalogo;
    return Boolean(catalogo && catalogo.generos().some((estilo) => estilo.id === genero));
  }

  function elegir(genero) {
    const catalogo = puente() && puente().catalogo;
    return Boolean(catalogo && catalogo.elegir(genero));
  }

  function recuento() {
    const votos = {};
    if (ronda) for (const genero of ronda.votos.values()) votos[genero] = (votos[genero] || 0) + 1;
    return votos;
  }

  /** El más votado; empate: el que llegó antes a ese número de votos. */
  function ganador() {
    const lista = Object.entries(recuento());
    lista.sort(([generoA, cuantosA], [generoB, cuantosB]) => cuantosB - cuantosA || ronda.llegada.get(generoA) - ronda.llegada.get(generoB));
    return lista.length ? lista[0][0] : null;
  }

  function anunciar(extra) {
    const p = puente();
    if (!p || typeof p.enviar !== 'function') return;
    const quedan = ronda ? Math.max(0, Math.round((ronda.termina - Date.now()) / 1000)) : 0;
    p.enviar(Object.assign({ v: 1, tipo: 'votacion', votos: recuento(), quedan: quedan }, extra || {}));
  }

  function cerrarRonda() {
    if (!ronda) return;
    const elegido = ganador();
    const votos = recuento();
    clearTimeout(ronda.temporizador);
    if (elegido) elegir(elegido);
    const p = puente();
    if (p && typeof p.enviar === 'function') p.enviar({ v: 1, tipo: 'votacion', votos: votos, quedan: 0, ganador: elegido });
    ronda = null;
  }

  function recibir(dato) {
    const genero = typeof dato.genero === 'string' ? dato.genero : null;
    const apodo = typeof dato.de === 'string' && dato.de.trim() ? dato.de.trim().slice(0, APODO_MAXIMO) : 'anónimo';
    if (!genero || !existeElEstilo(genero)) return;
    if (!ronda) {
      ronda = { votos: new Map(), llegada: new Map(), secuencia: 0, termina: Date.now() + RONDA_S * 1000, temporizador: 0 };
      ronda.temporizador = setTimeout(cerrarRonda, RONDA_S * 1000);
    }
    const antes = recuento();
    // Un voto por móvil (el id lo da el relé), no por apodo: cambiando de apodo un solo móvil llenaba la urna.
    const quienVota = (dato.origen && typeof dato.origen.id === 'string' && dato.origen.id) || apodo;
    ronda.votos.set(quienVota, genero);
    const despues = recuento();
    // Cada estilo cuyo recuento cambia «llega» ahora a su número nuevo: eso decide los empates.
    for (const cual of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
      if ((antes[cual] || 0) !== (despues[cual] || 0)) ronda.llegada.set(cual, (ronda.secuencia += 1));
    }
    anunciar();
  }

  // El puente suelta a todos cuando se va CUALQUIER móvil: la ronda solo se cancela si ya no queda nadie para votar
  // (antes, con alguien que bloqueaba el móvil, los demás veían la cuenta atrás y nunca se elegía estilo).
  function soltar() {
    const quedanMandos = Number(puente()?.mandos?.()) || 0;
    if (quedanMandos > 0) return;
    if (ronda) clearTimeout(ronda.temporizador);
    ronda = null;
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.voto = { recibir: recibir, soltar: soltar };
    p.votos = { recuento: recuento, cerrar: cerrarRonda, enRonda: () => Boolean(ronda) }; // sondas
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
