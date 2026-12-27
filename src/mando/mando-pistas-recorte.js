/**
 * MANDO MÓVIL — RECORTAR LAS GRABACIONES (2026-11-09)
 * ===================================================
 * Una grabación del móvil suele traer silencio delante («ya, ¿graba?») y detrás (el dedo buscando el botón). Desde el
 * móvil se elige de dónde a dónde suena, mirando su forma, y se queda guardado: cada vez que se lanza (entera, en bucle,
 * como pad, del revés, afinada, seguida por la banda) suena SOLO ese tramo.
 *
 * NO SE TOCA EL ARCHIVO: el recorte es una nota aparte (localStorage de Ravero, por nombre de archivo). Lo grabado
 * sigue entero en la carpeta y quitar el recorte lo devuelve; al renombrar, el recorte se va con el archivo.
 *
 *   {tipo:"pistas", accion:"mide", nombre}                 → {tipo:"pista-medida", nombre, segundos, picos:[0..1], recorte}
 *   {tipo:"pistas", accion:"recorta", nombre, desde, hasta}  (sin desde ni hasta: lo quita)
 *
 * Lo engancha mando-pistas.js (MandoMovil.recortes). Condición que manda (§0): hasta que el mando se enciende, nada.
 */
(function () {
  'use strict';

  const CLAVE = 'ravero-mando:recortes-de-pistas';
  const TRAMO_MINIMO_S = 0.05;
  const PICOS_DE_LA_FORMA = 160;
  const RECORTES_RECORDADOS = 400;

  let recortes = null;                       // archivo → { desde, hasta }
  const recortadas = new WeakMap();          // buffer entero → { clave, buffer recortado }

  function leer() {
    if (recortes) return recortes;
    recortes = new Map();
    try {
      const guardados = JSON.parse(localStorage.getItem(CLAVE) || '{}');
      for (const [archivo, recorte] of Object.entries(guardados)) {
        if (recorte && Number.isFinite(recorte.desde) && Number.isFinite(recorte.hasta)) recortes.set(archivo, { desde: recorte.desde, hasta: recorte.hasta });
      }
    } catch (e) {
      window.RedDeFallos?.anotar?.(e, 'leer los recortes de las pistas');
    }
    return recortes;
  }

  function guardar() {
    // Los más viejos se van: un nombre que ya no existe en la carpeta no estorba, pero tampoco crece sin fin.
    while (recortes.size > RECORTES_RECORDADOS) recortes.delete(recortes.keys().next().value);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(recortes)));
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'guardar los recortes de las pistas');
    }
  }

  const redondear = (segundos) => Math.round(segundos * 100) / 100;

  function de(archivo) {
    const recorte = leer().get(archivo);
    return recorte ? { desde: recorte.desde, hasta: recorte.hasta } : null;
  }

  /** Lo pone (o lo quita, sin números). Devuelve si cambió algo. */
  function poner(archivo, desde, hasta) {
    const mapa = leer();
    if (!Number.isFinite(desde) && !Number.isFinite(hasta)) {
      const habia = mapa.delete(archivo);
      if (habia) guardar();
      return habia;
    }
    const inicio = redondear(Math.max(0, Number(desde) || 0));
    const fin = redondear(Number(hasta));
    if (!Number.isFinite(fin) || fin - inicio < TRAMO_MINIMO_S) return false;
    mapa.delete(archivo);
    mapa.set(archivo, { desde: inicio, hasta: fin });
    guardar();
    return true;
  }

  function mover(viejo, nuevo) {
    const mapa = leer();
    const recorte = mapa.get(viejo);
    if (!recorte) return;
    mapa.delete(viejo);
    mapa.set(nuevo, recorte);
    guardar();
  }

  /** El tramo que suena de `buffer` (el mismo objeto mientras el recorte no cambie: así sirven las cachés del revés). */
  function recortar(ctx, archivo, buffer) {
    const recorte = de(archivo);
    if (!recorte) return buffer;
    const primera = Math.min(buffer.length - 1, Math.floor(recorte.desde * buffer.sampleRate));
    const ultima = Math.min(buffer.length, Math.ceil(recorte.hasta * buffer.sampleRate));
    if (ultima - primera < TRAMO_MINIMO_S * buffer.sampleRate) return buffer;   // un recorte de otra grabación con el mismo nombre
    const clave = primera + ':' + ultima;
    const guardada = recortadas.get(buffer);
    if (guardada && guardada.clave === clave) return guardada.buffer;
    const tramo = ctx.createBuffer(buffer.numberOfChannels, ultima - primera, buffer.sampleRate);
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) tramo.copyToChannel(buffer.getChannelData(canal).subarray(primera, ultima), canal);
    recortadas.set(buffer, { clave, buffer: tramo });
    return tramo;
  }

  /** La forma de la grabación ENTERA para dibujarla en el móvil: el pico de cada trozo, de 0 a 1. */
  function forma(buffer) {
    const picos = new Array(PICOS_DE_LA_FORMA).fill(0);
    const porTrozo = Math.max(1, Math.floor(buffer.length / PICOS_DE_LA_FORMA));
    const paso = Math.max(1, Math.floor(porTrozo / 200));   // no hace falta mirar cada muestra para ver la forma
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let trozo = 0; trozo < PICOS_DE_LA_FORMA; trozo += 1) {
        const fin = Math.min(datos.length, (trozo + 1) * porTrozo);
        for (let i = trozo * porTrozo; i < fin; i += paso) picos[trozo] = Math.max(picos[trozo], Math.abs(datos[i]));
      }
    }
    const tope = Math.max(...picos) || 1;
    return picos.map((pico) => Math.round((pico / tope) * 100) / 100);
  }

  function iniciar() {
    const p = window.MandoMovil;
    if (!p) return;
    p.recortes = { de, poner, mover, recortar, forma };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
