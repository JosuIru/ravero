/**
 * MANDO MÓVIL — GUARDAR EL MOMENTO (2026-09-29)
 * ===============================================
 * «Ese drop ha salido bien»: un botón del móvil guarda en el ORDENADOR los últimos SEGUNDOS
 * de lo que ha sonado, en un WAV que se descarga solo (ravero-momento-HHMM.wav) y que además
 * queda en la carpeta de pistas del mando (mando-pistas.js), para lanzarlo luego desde el móvil.
 *
 * El anillo que guarda los últimos 30 s de la salida final es de AnilloDelMomento
 * (src/export/anillo-del-momento.js), compartido con la portada; aquí se PIDE con el `prepara`
 * del móvil, se le piden los segundos al `guarda` y se envuelven en un WAV.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; se monta con el `prepara` del móvil al conectar y se desmonta al
 * perderlo: sin móvil, no se graba nada.
 */
(function () {
  'use strict';

  // El anillo (worklet, montaje, WAV) vive en src/export/anillo-del-momento.js desde el 2026-10-14:
  // la portada también lo quiere (💾 Guarda esto) y dos anillos serían el doble de trabajo en el hilo de audio.
  const QUIEN = 'mando';

  function anillo() {
    return window.AnilloDelMomento;
  }

  function puente() {
    return window.MandoMovil;
  }

  function contestar(aceptada, motivo) {
    const p = puente();
    if (p && typeof p.enviar === 'function') {
      p.enviar({ v: 1, tipo: 'acuse', accion: 'momento', aceptada: aceptada, motivo: aceptada ? null : motivo });
    }
  }

  function nombreDelArchivo() {
    const ahora = new Date();
    const dos = (numero) => String(numero).padStart(2, '0');
    return 'ravero-momento-' + ahora.getFullYear() + dos(ahora.getMonth() + 1) + dos(ahora.getDate()) + '-' + dos(ahora.getHours()) + dos(ahora.getMinutes()) + dos(ahora.getSeconds()) + '.wav';
  }

  function alRecibirGrabacion(grabacion) {
    if (!grabacion) {
      contestar(false, 'espera');
      return;
    }
    if (grabacion.segundos < 0.5) {
      contestar(false, 'sin-boton');
      return;
    }
    try {
      const archivoWav = anillo().wav(grabacion.canales, grabacion.frecuencia);
      const nombre = nombreDelArchivo();
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(archivoWav);
      enlace.download = nombre;
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
      contestar(true, null);
      const p = puente();
      // Además de descargarse, el momento queda en la carpeta de pistas del mando (01-10): se puede lanzar desde el móvil.
      if (p && p.pistas) p.pistas.guardarArchivo(nombre.replace(/\.wav$/, ''), 'wav', archivoWav);
      // Con el enlace de la canción (F2, 10-14): el móvil puede ofrecerlo para volver a oírla entera.
      const enlaceDeCancion = window.EnlaceDeCancion && typeof window.EnlaceDeCancion.actual === 'function' ? window.EnlaceDeCancion.actual() : null;
      if (p && typeof p.enviar === 'function') p.enviar({ v: 1, tipo: 'momento-guardado', segundos: Math.round(grabacion.segundos), archivo: nombre, enlace: enlaceDeCancion });
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'guardar el momento del mando');
      contestar(false, 'sin-boton');
    }
  }

  function guardar() {
    if (!anillo()) { contestar(false, 'sin-boton'); return; }
    anillo().pedir(QUIEN);
    anillo().grabar().then(alRecibirGrabacion);
  }

  function recibir(dato) {
    if (!anillo()) return;
    if (dato.accion === 'prepara') {
      anillo().pedir(QUIEN);
    } else if (dato.accion === 'guarda') {
      guardar();
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones || !anillo()) return;
    // Al irse un móvil se suelta solo si no queda ninguno (02-10): antes cada bajada de presencia
    // lo tiraba y cada conexión lo volvía a montar, 6 MB reservados en el hilo de audio cada vez.
    p.extensiones.momento = { recibir: recibir, soltar: () => { if (!(typeof p.mandos === 'function' && p.mandos() > 0)) anillo().soltar(QUIEN); } };
    p.momento = { montado: anillo().montado, fuenteDelWorklet: anillo().fuenteDelWorklet, wav: anillo().wav }; // sondas
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
