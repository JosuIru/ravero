/**
 * MANDO MÓVIL — GRABAR LO QUE SUENA EN EL ORDENADOR (2026-10-02)
 * ================================================================
 * «¿Podría grabar directamente partes de lo que reproduce el ordenador, por ejemplo el audio de
 * un vídeo, aunque esté con los cascos?». Sí: es una copia digital, no pasa por el aire. Dos
 * caminos, desde el panel del ordenador:
 *
 *   · 🖥 UNA PESTAÑA: Chrome enseña su diálogo de compartir; se elige la pestaña del vídeo con
 *     «Compartir audio de la pestaña» marcado. Se graba hasta pulsar otra vez (o hasta que se deja
 *     de compartir desde la barra de Chrome). La pestaña se sigue oyendo como siempre.
 *   · 🎚 UNA ENTRADA: cualquier entrada de audio del sistema. En Linux, PipeWire/PulseAudio ofrece
 *     un «Monitor de…» de cada salida (los cascos, los altavoces): grabarlo es grabar TODO lo que
 *     suena por ahí, de cualquier programa. Se ofrece primero si existe.
 *
 * Lo grabado va a la carpeta de las grabaciones del mando (mando-pistas.js): desde el móvil se
 * lanza, se pone en un pad o en el plato, y con 🎤 se afina si es una voz. Sin tratamiento de
 * voz (ni cancelación de eco ni ruido ni ganancia automática): se quiere el sonido tal cual.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, no se pide nada al navegador hasta que alguien pulsa.
 */
(function () {
  'use strict';

  const BITS_POR_SEGUNDO = 192000;
  const TIPOS_PREFERIDOS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'];
  const SIN_TRATAR = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

  let captura = null; // { medio, flujo, trozos, desde, de: 'pestaña' | 'entrada' }
  let ultimaGuardada = null; // el nombre con el que se guardó la última
  const alCambiar = new Set();

  function puente() {
    return window.MandoMovil;
  }

  function avisar() {
    for (const pintar of alCambiar) pintar();
  }

  function nombreConFecha(prefijo) {
    const ahora = new Date();
    const dos = (numero) => String(numero).padStart(2, '0');
    return prefijo + ' ' + ahora.getFullYear() + '-' + dos(ahora.getMonth() + 1) + '-' + dos(ahora.getDate()) + ' ' + dos(ahora.getHours()) + 'h' + dos(ahora.getMinutes()) + 'm' + dos(ahora.getSeconds());
  }

  /** Graba `flujo` (solo su audio) hasta terminar(); al acabar, a la carpeta de grabaciones. */
  function grabarFlujo(flujo, de) {
    const audio = new MediaStream(flujo.getAudioTracks());
    const tipo = TIPOS_PREFERIDOS.find((candidato) => MediaRecorder.isTypeSupported(candidato)) || '';
    const medio = new MediaRecorder(audio, tipo ? { mimeType: tipo, audioBitsPerSecond: BITS_POR_SEGUNDO } : { audioBitsPerSecond: BITS_POR_SEGUNDO });
    const esta = { medio: medio, flujo: flujo, trozos: [], desde: Date.now(), de: de, guardando: false };
    medio.ondataavailable = (evento) => {
      if (evento.data && evento.data.size > 0) esta.trozos.push(evento.data);
    };
    medio.onstop = async () => {
      for (const pista of flujo.getTracks()) pista.stop(); // se deja de compartir / se cierra la entrada
      esta.guardando = true;
      avisar();
      const sonido = new Blob(esta.trozos, { type: medio.mimeType || 'audio/webm' });
      const pistas = puente() && puente().pistas;
      if (sonido.size > 0 && pistas && typeof pistas.guardarArchivo === 'function') {
        try {
          esta.guardada = await pistas.guardarArchivo(nombreConFecha(de === 'pestaña' ? 'Pestaña' : 'Ordenador'), /ogg/.test(sonido.type) ? 'ogg' : 'webm', new Uint8Array(await sonido.arrayBuffer()));
        } catch (e) {
          window.RedDeFallos?.avisar(e, 'guardar lo grabado del ordenador');
        }
      }
      if (captura === esta) captura = null;
      ultimaGuardada = esta.guardada || null;
      avisar();
    };
    // Dejar de compartir desde la barra de Chrome (o desenchufar la entrada) también termina.
    for (const pista of audio.getAudioTracks()) pista.addEventListener('ended', terminar);
    medio.start(5000);
    captura = esta;
    avisar();
  }

  function terminar() {
    if (!captura || captura.medio.state === 'inactive') return;
    try {
      captura.medio.stop();
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'terminar de grabar del ordenador');
    }
  }

  /** El diálogo de compartir de Chrome: una pestaña con su audio. Devuelve un aviso si no se pudo. */
  async function grabarPestana() {
    if (captura) return null;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function' || typeof MediaRecorder === 'undefined') return 'Este navegador no deja grabar otras pestañas.';
    let flujo;
    try {
      flujo = await navigator.mediaDevices.getDisplayMedia({
        video: true, // Chrome no ofrece el diálogo sin vídeo; se tira en el acto
        audio: Object.assign({ suppressLocalAudioPlayback: false }, SIN_TRATAR),
        preferCurrentTab: false,
        selfBrowserSurface: 'exclude', // Ravero no se graba a sí mismo (para eso está grabar la sesión)
        systemAudio: 'include',
      });
    } catch (e) {
      return null; // cancelado en el diálogo: nada que decir
    }
    for (const pista of flujo.getVideoTracks()) pista.stop();
    if (!flujo.getAudioTracks().length) {
      for (const pista of flujo.getTracks()) pista.stop();
      return 'Esa pestaña llegó sin audio: al elegirla, marca «Compartir audio de la pestaña».';
    }
    grabarFlujo(flujo, 'pestaña');
    return null;
  }

  /** Las entradas de audio del sistema, con el «Monitor de…» (lo que suena) primero. */
  async function entradas() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return [];
    let lista = (await navigator.mediaDevices.enumerateDevices()).filter((dispositivo) => dispositivo.kind === 'audioinput');
    // Sin permiso el navegador no da los nombres: se pide una vez (y se cierra en el acto).
    if (lista.length && lista.every((dispositivo) => !dispositivo.label)) {
      try {
        const prueba = await navigator.mediaDevices.getUserMedia({ audio: true });
        for (const pista of prueba.getTracks()) pista.stop();
        lista = (await navigator.mediaDevices.enumerateDevices()).filter((dispositivo) => dispositivo.kind === 'audioinput');
      } catch (e) {
        return [];
      }
    }
    const esMonitor = (dispositivo) => /monitor/i.test(dispositivo.label);
    return lista.filter((dispositivo) => dispositivo.deviceId !== 'communications').sort((a, b) => Number(esMonitor(b)) - Number(esMonitor(a)));
  }

  async function grabarEntrada(deviceId) {
    if (captura) return null;
    if (typeof MediaRecorder === 'undefined') return 'Este navegador no deja grabar.';
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 2 }, SIN_TRATAR) });
      grabarFlujo(flujo, 'entrada');
      return null;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'grabar una entrada del ordenador');
      return 'No se pudo abrir esa entrada.';
    }
  }

  function reloj(segundos) {
    return Math.floor(segundos / 60) + ':' + String(Math.floor(segundos % 60)).padStart(2, '0');
  }

  /** Para el panel del ordenador. */
  function controles() {
    const caja = document.createElement('div');
    caja.style.cssText = 'display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(255,255,255,.14);padding-top:8px;margin-top:4px;font:12px/1.4 system-ui,sans-serif';
    const texto = document.createElement('div');
    texto.style.cssText = 'opacity:.85;word-break:break-word';
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center';
    const estilo = 'background:rgba(255,255,255,.08);color:#eee;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:5px 8px;font:12px system-ui,sans-serif;cursor:pointer';
    const botonDePestana = document.createElement('button');
    botonDePestana.type = 'button';
    botonDePestana.style.cssText = estilo;
    const selectorDeEntrada = document.createElement('select');
    selectorDeEntrada.style.cssText = estilo + ';max-width:220px';
    selectorDeEntrada.setAttribute('aria-label', 'Entrada de audio que grabar');
    const botonDeEntrada = document.createElement('button');
    botonDeEntrada.type = 'button';
    botonDeEntrada.style.cssText = estilo;
    let aviso = '';
    let reloj1s = null;

    async function rellenarEntradas() {
      const lista = await entradas();
      selectorDeEntrada.replaceChildren();
      for (const dispositivo of lista) {
        const opcion = document.createElement('option');
        opcion.value = dispositivo.deviceId;
        opcion.textContent = (/monitor/i.test(dispositivo.label) ? '🔊 ' : '🎙 ') + (dispositivo.label || 'Entrada sin nombre');
        selectorDeEntrada.append(opcion);
      }
      if (!lista.length) {
        const opcion = document.createElement('option');
        opcion.textContent = 'Sin entradas (o sin permiso)';
        selectorDeEntrada.append(opcion);
      }
    }
    function pintar() {
      const grabandoPestana = captura && captura.de === 'pestaña';
      const grabandoEntrada = captura && captura.de === 'entrada';
      botonDePestana.textContent = grabandoPestana ? '⏹ Terminar' : '🖥 Grabar una pestaña';
      botonDeEntrada.textContent = grabandoEntrada ? '⏹ Terminar' : '🎚 Grabar esta entrada';
      botonDePestana.disabled = Boolean(grabandoEntrada);
      botonDeEntrada.disabled = Boolean(grabandoPestana);
      selectorDeEntrada.disabled = Boolean(captura);
      if (captura && captura.guardando) texto.textContent = '💻 Guardando en las grabaciones…';
      else if (captura) texto.textContent = '🔴 Grabando ' + (grabandoPestana ? 'la pestaña' : 'la entrada') + ': ' + reloj((Date.now() - captura.desde) / 1000);
      else if (aviso) texto.textContent = '💻 ' + aviso;
      else if (ultimaGuardada) texto.textContent = '💻 Guardado como «' + ultimaGuardada + '»: ya está en las grabaciones del móvil.';
      else texto.textContent = '💻 Grabar lo que suena en el ordenador (un vídeo, otro programa), aunque lo oigas por los cascos. 🔊 Monitor = todo lo que sale por ahí.';
      if (captura && !reloj1s) reloj1s = setInterval(pintar, 1000);
      if (!captura && reloj1s) { clearInterval(reloj1s); reloj1s = null; }
    }
    botonDePestana.addEventListener('click', async () => {
      if (captura) return terminar();
      aviso = (await grabarPestana()) || '';
      pintar();
    });
    botonDeEntrada.addEventListener('click', async () => {
      if (captura) return terminar();
      aviso = (await grabarEntrada(selectorDeEntrada.value)) || '';
      pintar();
    });
    // Los nombres de las entradas piden permiso de micro: se piden al ABRIR el selector, no antes.
    selectorDeEntrada.addEventListener('pointerdown', () => {
      if (!selectorDeEntrada.dataset.rellenado) {
        selectorDeEntrada.dataset.rellenado = '1';
        rellenarEntradas();
      }
    }, { once: true });
    const opcionInicial = document.createElement('option');
    opcionInicial.textContent = 'Elegir entrada…';
    opcionInicial.value = '';
    selectorDeEntrada.append(opcionInicial);
    alCambiar.add(pintar);
    fila.append(botonDePestana, selectorDeEntrada, botonDeEntrada);
    caja.append(texto, fila);
    pintar();
    return caja;
  }

  function iniciar() {
    const p = puente();
    if (!p) return;
    p.captura = { controles: controles, grabarPestana: grabarPestana, grabarEntrada: grabarEntrada, terminar: terminar, entradas: entradas, grabando: () => Boolean(captura) };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
