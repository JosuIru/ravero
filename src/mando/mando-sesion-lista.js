/**
 * MANDO MÓVIL — LA LISTA DE LA SESIÓN (2026-10-03)
 * ==================================================
 * Mientras se graba la sesión (mando-sesion.js), aquí se apunta QUÉ SONÓ: cada estilo o canción
 * nueva es un tramo, con su hora en la grabación (segundos desde que empezó), el estilo con su
 * nombre del catálogo, las secciones por las que pasó y QUIÉN TOCÓ en ese tramo (los apodos de los
 * móviles que mandaron algo: lo avisa mando-registro.js). Al terminar, la lista va con la sesión:
 * se sube junto al audio al compartirla (el relé la guarda al lado y la enseña en /s/<id>).
 *
 *   { tramos: [{ t, genero, nombre, secciones: [{ t, seccion }], quien: [apodos] }] }
 *
 * Se mira el estado cada MIRAR_CADA_MS solo mientras se graba (lo mismo que lee el puente para el
 * estado de los móviles: el género, el contador de canciones y la sección). Topes: TRAMOS_MAXIMOS,
 * SECCIONES_POR_TRAMO y QUIEN_POR_TRAMO (una sesión de cuatro horas cabe de sobra).
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este archivo
 * no hace NADA; encendido, nada hasta que se empieza a grabar una sesión.
 */
(function () {
  'use strict';

  const MIRAR_CADA_MS = 2000;
  const TRAMOS_MAXIMOS = 300;
  const SECCIONES_POR_TRAMO = 60;
  const QUIEN_POR_TRAMO = 20;

  let lista = null; // { desde (ms), tramos }
  let vigilante = 0;

  function puente() {
    return window.MandoMovil;
  }

  function nombreDelEstilo(genero) {
    const catalogo = puente() && puente().catalogo;
    const estilo = catalogo ? catalogo.generos().find((uno) => uno.id === genero) : null;
    return estilo ? estilo.nombre : genero;
  }

  /** Mira qué suena: si cambió el estilo o empezó otra canción, tramo nuevo; si cambió la sección, se apunta. */
  function mirar() {
    if (!lista) return;
    const st = typeof state !== 'undefined' ? state : {};
    const genero = String(st.autoComposerGenre || 'mixed');
    const cancion = Number(st.autoComposerSongCounter) || 0;
    const seccion = st.arrangementSectionName || st.autoComposerBandSection || null;
    const segundo = Math.round((Date.now() - lista.desde) / 1000);
    let tramo = lista.tramos[lista.tramos.length - 1];
    if (!tramo || tramo.genero !== genero || tramo.cancion !== cancion) {
      if (lista.tramos.length >= TRAMOS_MAXIMOS) return;
      tramo = { t: segundo, genero: genero, nombre: nombreDelEstilo(genero), cancion: cancion, secciones: [], quien: [] };
      lista.tramos.push(tramo);
    }
    const ultima = tramo.secciones[tramo.secciones.length - 1];
    if (seccion && (!ultima || ultima.seccion !== String(seccion)) && tramo.secciones.length < SECCIONES_POR_TRAMO) {
      tramo.secciones.push({ t: segundo, seccion: String(seccion).slice(0, 30) });
    }
  }

  function empezar() {
    clearInterval(vigilante);
    lista = { desde: Date.now(), tramos: [] };
    mirar();
    vigilante = setInterval(mirar, MIRAR_CADA_MS);
  }

  /** Alguien ha tocado algo: se apunta en el tramo que suena. */
  function anotarQuien(apodo) {
    if (!lista || typeof apodo !== 'string' || !apodo) return;
    if (!lista.tramos.length) mirar();
    const tramo = lista.tramos[lista.tramos.length - 1];
    if (tramo && tramo.quien.indexOf(apodo) < 0 && tramo.quien.length < QUIEN_POR_TRAMO) tramo.quien.push(apodo);
  }

  /** Termina y devuelve la lista (sin lo interno), o null si no se estaba grabando. */
  function terminar() {
    clearInterval(vigilante);
    vigilante = 0;
    if (!lista) return null;
    mirar();
    const hecha = { tramos: lista.tramos.map((tramo) => ({ t: tramo.t, genero: tramo.genero, nombre: tramo.nombre, secciones: tramo.secciones, quien: tramo.quien })) };
    lista = null;
    return hecha;
  }

  // Cuelga del MandoMovil que crea el puente: sin global nuevo. No es una extensión (no llega
  // ningún mensaje para ella): la usan mando-sesion.js y mando-registro.js.
  function iniciar() {
    const p = puente();
    if (!p) return;
    p.listaDeSesion = { empezar: empezar, anotarQuien: anotarQuien, terminar: terminar, ahora: () => (lista ? lista.tramos.length : null) };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
