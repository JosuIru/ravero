/**
 * 💾 GUARDA ESTO — el momento, con su carátula y su enlace (2026-10-14, PLAN-LA-REHOSTIA F2).
 * ============================================================================================
 * «Esto que suena me gusta»: un botón de la portada deja en el ordenador UN archivo,
 * ravero-<estilo>-n<canción>-<fecha>.zip, con tres cosas dentro:
 *   - el WAV de los últimos 30 s de lo que ha sonado (el anillo de AnilloDelMomento);
 *   - una carátula PNG: el visualizador de la portada en ese instante, con el estilo y la fecha;
 *   - un .txt con el ENLACE de la canción (EnlaceDeCancion.actual): quien lo abre oye esa misma
 *     canción entera, desde el principio.
 * Un ZIP y no tres descargas: el navegador pide permiso a partir de la segunda («este sitio quiere
 * descargar varios archivos») y quien dice que no se queda solo con el audio.
 *
 * El anillo cuesta ~6 MB y un poco de hilo de audio, así que no se monta al cargar: se pide con el
 * primer play de la portada (no antes: sin sonido no hay nada que guardar) y solo en la portada de
 * escritorio. Hasta entonces el botón está apagado.
 *
 * Namespace: window.GuardaEsto = { guardar, paquete, crearZip }.
 */
(function () {
  'use strict';

  const QUIEN = 'portada';
  const LADO_DE_LA_CARATULA = 1000;
  const SEGUNDOS_MINIMOS = 1;

  // ---- ZIP sin comprimir (método 0): el WAV no se comprime apenas y así no hace falta librería ----
  const TABLA_CRC = (() => {
    const tabla = new Uint32Array(256);
    for (let byte = 0; byte < 256; byte += 1) {
      let resto = byte;
      for (let bit = 0; bit < 8; bit += 1) resto = (resto & 1) ? (0xEDB88320 ^ (resto >>> 1)) : (resto >>> 1);
      tabla[byte] = resto >>> 0;
    }
    return tabla;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i += 1) crc = TABLA_CRC[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  /** archivos: [{ nombre, bytes: Uint8Array }] → Blob application/zip. Nombres ASCII (los ponemos nosotros). */
  function crearZip(archivos, fecha = new Date()) {
    const horaDos = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | Math.floor(fecha.getSeconds() / 2);
    const diaDos = ((fecha.getFullYear() - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();
    const partes = [];
    const centrales = [];
    let desplazamiento = 0;
    for (const archivo of archivos) {
      const nombre = new TextEncoder().encode(archivo.nombre);
      const crc = crc32(archivo.bytes);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(8, 0, true);              // sin comprimir
      local.setUint16(10, horaDos, true);
      local.setUint16(12, diaDos, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, archivo.bytes.length, true);
      local.setUint32(22, archivo.bytes.length, true);
      local.setUint16(26, nombre.length, true);
      partes.push(local.buffer, nombre, archivo.bytes);
      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(12, horaDos, true);
      central.setUint16(14, diaDos, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, archivo.bytes.length, true);
      central.setUint32(24, archivo.bytes.length, true);
      central.setUint16(28, nombre.length, true);
      central.setUint32(42, desplazamiento, true);
      centrales.push(central.buffer, nombre);
      desplazamiento += 30 + nombre.length + archivo.bytes.length;
    }
    const largoCentral = centrales.reduce((suma, parte) => suma + parte.byteLength, 0);
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true);
    fin.setUint16(8, archivos.length, true);
    fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, largoCentral, true);
    fin.setUint32(16, desplazamiento, true);
    return new Blob([...partes, ...centrales, fin.buffer], { type: 'application/zip' });
  }

  // ---- Lo que se guarda ----
  function nombreDelEstilo(genero) {
    const select = document.getElementById('autoComposerGenre');
    const opcion = select ? Array.from(select.options).find((candidata) => candidata.value === genero) : null;
    return (opcion && opcion.textContent.trim()) || genero || 'Ravero';
  }

  function sello(fecha) {
    const dos = (numero) => String(numero).padStart(2, '0');
    return fecha.getFullYear() + dos(fecha.getMonth() + 1) + dos(fecha.getDate()) + '-' + dos(fecha.getHours()) + dos(fecha.getMinutes());
  }

  /** La carátula: el anillo del visualizador de la portada en este instante, cuadrado, con el estilo y la fecha. */
  function caratula(genero, numeroDeCancion, fecha) {
    const lienzo = document.createElement('canvas');
    lienzo.width = LADO_DE_LA_CARATULA;
    lienzo.height = LADO_DE_LA_CARATULA;
    const pincel = lienzo.getContext('2d');
    const degradado = pincel.createRadialGradient(500, 420, 40, 500, 500, 720);
    degradado.addColorStop(0, '#0e2a2a');
    degradado.addColorStop(1, '#050a0d');
    pincel.fillStyle = degradado;
    pincel.fillRect(0, 0, LADO_DE_LA_CARATULA, LADO_DE_LA_CARATULA);
    // El visualizador tal como está ahora (si la portada lo pinta): recortado al centro, en cuadrado.
    const visualizador = document.querySelector('#smViz canvas');
    if (visualizador && visualizador.width > 1 && visualizador.height > 1) {
      const lado = Math.min(visualizador.width, visualizador.height);
      try {
        pincel.drawImage(visualizador, (visualizador.width - lado) / 2, (visualizador.height - lado) / 2, lado, lado, 0, 0, LADO_DE_LA_CARATULA, LADO_DE_LA_CARATULA);
      } catch (error) { window.RedDeFallos?.avisar(error, 'carátula: copiar el visualizador'); }
    }
    pincel.fillStyle = 'rgba(5, 10, 13, 0.55)';
    pincel.fillRect(0, 820, LADO_DE_LA_CARATULA, 180);
    pincel.fillStyle = '#eafff8';
    pincel.font = '800 64px Syne, "Space Grotesk", system-ui, sans-serif';
    pincel.fillText(window.IdiomaRavero?.t(nombreDelEstilo(genero)) ?? nombreDelEstilo(genero), 56, 900);
    pincel.fillStyle = '#7eb8aa';
    pincel.font = '500 32px "Space Grotesk", system-ui, sans-serif';
    const dia = fecha.toLocaleDateString(window.IdiomaRavero?.region || 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    const rotulo = 'Ravero · canción ' + (numeroDeCancion || '—') + ' · ' + dia;
    pincel.fillText(window.IdiomaRavero?.t(rotulo) ?? rotulo, 56, 950);
    return new Promise((resolver) => lienzo.toBlob((blob) => resolver(blob), 'image/png'));
  }

  /** Lo que iría dentro del ZIP, sin descargar nada (lo usan guardar() y la vara). null si aún no hay nada grabado. */
  async function paquete() {
    const anillo = window.AnilloDelMomento;
    if (!anillo) return null;
    const grabacion = await anillo.grabar();
    if (!grabacion || grabacion.segundos < SEGUNDOS_MINIMOS) return null;
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || 'ravero');
    const numeroDeCancion = Number(estado.autoComposerSongCounter) || 0;
    const fecha = new Date();
    const enlace = window.EnlaceDeCancion && typeof window.EnlaceDeCancion.actual === 'function' ? window.EnlaceDeCancion.actual() : location.href;
    const base = ('ravero-' + genero + (numeroDeCancion ? '-n' + numeroDeCancion : '') + '-' + sello(fecha)).replace(/[^a-z0-9-]/gi, '');
    const imagen = await caratula(genero, numeroDeCancion, fecha);
    const nota = [
      nombreDelEstilo(genero) + (numeroDeCancion ? ' · canción ' + numeroDeCancion : ''),
      'Guardado el ' + fecha.toLocaleString(window.IdiomaRavero?.region ?? 'es-ES') + ': los últimos ' + Math.round(grabacion.segundos) + ' s.', '',
      'Para oír la canción entera, abre este enlace:', enlace, '',
    ].map((linea) => window.IdiomaRavero?.t(linea) ?? linea).join('\r\n');
    return {
      base,
      enlace,
      segundos: grabacion.segundos,
      archivos: [
        { nombre: base + '.wav', blob: anillo.wav(grabacion.canales, grabacion.frecuencia) },
        { nombre: base + '.png', blob: imagen },
        { nombre: base + '.txt', blob: new Blob([nota], { type: 'text/plain' }) },
      ].filter((archivo) => archivo.blob),
    };
  }

  function rotular(boton, texto, ms) {
    if (!boton) return;
    const original = boton.dataset.rotuloOriginal || boton.textContent;
    boton.dataset.rotuloOriginal = original;
    boton.textContent = texto;
    clearTimeout(boton.__temporizadorRotulo);
    if (ms) boton.__temporizadorRotulo = setTimeout(() => { boton.textContent = original; }, ms);
  }

  let guardando = false;
  async function guardar(boton) {
    if (guardando) return null;
    guardando = true;
    rotular(boton, '💾 Guardando…');
    try {
      const contenido = await paquete();
      if (!contenido) { rotular(boton, '💾 Aún no hay nada: dale al play', 2500); return null; }
      const archivos = await Promise.all(contenido.archivos.map(async (archivo) => ({ nombre: archivo.nombre, bytes: new Uint8Array(await archivo.blob.arrayBuffer()) })));
      window.downloadBlob(crearZip(archivos), contenido.base + '.zip');
      rotular(boton, '💾 Guardados ' + Math.round(contenido.segundos) + ' s ✓', 2500);
      return contenido.base + '.zip';
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'guarda esto');
      rotular(boton, '💾 No se pudo guardar', 2500);
      return null;
    } finally {
      guardando = false;
    }
  }

  // El anillo se pide con el primer play de la PORTADA de escritorio (el botón vive en ella).
  const vigilaElPrimerPlay = setInterval(() => {
    const boton = document.getElementById('smGuardaEsto');
    if (!boton || !window.AnilloDelMomento || !window.state || !window.state.playing) return;
    if (boton.offsetParent === null) return;   // portada oculta (móvil, Estudio): no se graba nada
    window.AnilloDelMomento.pedir(QUIEN);
    boton.disabled = false;
    clearInterval(vigilaElPrimerPlay);
  }, 1000);

  window.GuardaEsto = { guardar, paquete, crearZip };
})();
