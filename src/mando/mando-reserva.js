/**
 * RAVERO DE RESERVA — el relevo si el máster se cae (2026-10-06)
 * ==============================================================
 * Se abre con el enlace «🛟 Ordenador de reserva» del panel del mando del máster:
 *   index.html?seguir=<sala>#t=<llave de invitados>&m=reserva
 * La conexión, el reloj y el panel los pone mando-seguidor.js (window.RaveroConjunto); la alineación
 * (tempo, compás, tonalidad, acordes, secciones) la pone mando-companero.js, como a un compañero. Esto
 * añade lo de la reserva:
 *
 *   · el MISMO ESTILO que el máster (si no, el relevo sonaría a otra cosa);
 *   · CALLADA mientras espera: compone y suena por dentro, pero el último nodo antes de los altavoces
 *     (directMonitorGain) está a 0. No masterOutputGain: el arranque y el vigilante de salud lo vuelven
 *     a poner a 1. directMonitorGain solo lo usa la reproducción en segundo plano del móvil;
 *   · RELEVO: si el relé contesta (la red de aquí vive) pero del máster no llega nada en más de dos
 *     compases (y 3 s), y estaba sonando, este ordenador sube su volumen en su siguiente 1. No es la
 *     misma canción nota a nota, pero sigue el tempo, el tono y el estilo: no hay silencio;
 *   · si el máster VUELVE y suena, la reserva se calla otra vez (un segundo de fundido).
 *
 * Por qué preguntar al relé: si se cae la red de ESTE ordenador, del máster tampoco llega nada, y sonar
 * entonces sería tener dos ordenadores a la vez en la misma sala. Sin respuesta del relé, no hay relevo.
 *
 * Sin `&m=reserva` no hace nada. Sin global nuevo: cuelga de RaveroConjunto.reserva.
 */
(function () {
  'use strict';

  const conjunto = window.RaveroConjunto;
  if (!conjunto || conjunto.modo !== 'reserva') return;

  // Sin la ruta <audio> del segundo plano (background-playback.js): el modo sencillo la engancha al dar
  // al play, y entonces el sonido sale por el elemento y directMonitorGain queda a 0 — callar la reserva
  // no callaría nada, y subirla sonaría DOBLE. Una reserva es un ordenador enchufado a los altavoces.
  window.BACKGROUND_PLAYBACK = false;

  const CADA_MS = 250;
  const MINIMO_SIN_MASTER_MS = 3000;
  const RELE_VIVO_MS = 3000; // el relé contesta el ping cada segundo: 3 s sin pong = la red de aquí falla
  const FUNDIDO_ENTRADA_S = 0.3;
  const FUNDIDO_SALIDA_S = 1;

  let estado = 'esperando'; // 'esperando' (callada) · 'relevo' (suena aquí)
  let masterSonaba = false;
  let generoDelMaster = null;
  let ultimoCambioDeGenero = 0;
  let mensajesDesdeQueVolvio = 0;
  const cuentas = { relevos: 0, vueltas: 0, ultimoRelevoMs: null };

  /** La ganancia del último nodo antes de los altavoces, con rampa (sin chasquido). */
  function salida(valor, segundos) {
    const ganancia = window.directMonitorGain;
    const ctx = window.audioCtx;
    if (!ganancia || !ctx) return;
    try {
      const ahora = ctx.currentTime;
      ganancia.gain.cancelScheduledValues(ahora);
      ganancia.gain.setValueAtTime(ganancia.gain.value, ahora);
      ganancia.gain.linearRampToValueAtTime(valor, ahora + segundos);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'mover la salida de la reserva');
    }
  }

  /** El mismo estilo que el máster: la tarjeta de la portada (como el clic) o, si no está, el selector. */
  function ponerElEstiloDelMaster(genero) {
    const st = window.state;
    if (!genero || !st || st.autoComposerGenre === genero || (window.generoALaVista || window.DirectorDeFusion?.generoALaVista)?.(st.autoComposerGenre) === genero || Date.now() - ultimoCambioDeGenero < 5000) return;
    ultimoCambioDeGenero = Date.now();
    const tarjeta = document.querySelector('.sm-tarjeta[data-genero="' + CSS.escape(genero) + '"]');
    if (tarjeta) {
      tarjeta.click();
      return;
    }
    const selector = document.getElementById('autoDjGenreUnified');
    const existe = selector && Array.from(selector.options || []).some((opcion) => opcion.value === genero);
    if (!existe) return;
    selector.value = genero;
    selector.dispatchEvent(new Event('change', { bubbles: true }));
  }

  conjunto.alMensaje((dato) => {
    if (!dato) return;
    if (dato.tipo === 'estado') {
      if (typeof dato.sonando === 'boolean') masterSonaba = dato.sonando;
      if (typeof dato.genero === 'string') generoDelMaster = dato.genero;
    }
    if (dato.tipo === 'conjunto' && typeof dato.genero === 'string') generoDelMaster = dato.genero;
    if (estado === 'relevo' && (dato.tipo === 'conjunto' || (dato.tipo === 'estado' && dato.sonando))) mensajesDesdeQueVolvio += 1;
  });

  /** El tiempo de audio del siguiente 1 de aquí (para entrar en el compás, no a mitad). */
  function siguienteUno() {
    const st = window.state;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!st || !(duracionPaso > 0) || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const pasos = Number(window.STEPS) || 16;
    const enCompas = ((Number(st.playbackStepCounter) % pasos) + pasos) % pasos;
    return Number(st.nextNoteTime) + ((pasos - enCompas) % pasos) * duracionPaso;
  }

  function vigilar() {
    const st = window.state;
    const ctx = window.audioCtx;
    if (!st || !ctx || ctx.state !== 'running') return;
    if (window.BackgroundPlayback?.isActive?.()) window.BackgroundPlayback.disable();
    const ahora = Date.now();
    if (estado === 'esperando') {
      ponerElEstiloDelMaster(generoDelMaster);
      // Callada mientras espera (se reafirma: algo podría haber movido la ganancia).
      if (window.directMonitorGain && window.directMonitorGain.gain.value > 0.001) salida(0, 0.05);
      const duracionCompasMs = (typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0.125) * (Number(window.STEPS) || 16) * 1000;
      const sinMasterMs = ahora - conjunto.ultimoDelMaster();
      const releVivo = conjunto.conectada() && ahora - conjunto.ultimoPong() < RELE_VIVO_MS;
      if (masterSonaba && st.playing === true && releVivo && conjunto.ultimoDelMaster() > 0 && sinMasterMs > Math.max(MINIMO_SIN_MASTER_MS, duracionCompasMs * 2)) {
        // ¡Relevo! En el siguiente 1 de aquí.
        estado = 'relevo';
        cuentas.relevos += 1;
        cuentas.ultimoRelevoMs = sinMasterMs;
        mensajesDesdeQueVolvio = 0;
        const uno = siguienteUno();
        const espera = uno === null ? 0 : Math.max(0, uno - ctx.currentTime);
        setTimeout(() => salida(1, FUNDIDO_ENTRADA_S), Math.max(0, espera * 1000 - FUNDIDO_ENTRADA_S * 500));
      }
      return;
    }
    // Relevo: si el máster vuelve y suena (dos noticias seguidas), la reserva vuelve a callarse.
    if (mensajesDesdeQueVolvio >= 2 && masterSonaba) {
      estado = 'esperando';
      cuentas.vueltas += 1;
      salida(0, FUNDIDO_SALIDA_S);
    }
  }

  setInterval(vigilar, CADA_MS);

  conjunto.reserva = {
    estado: () => estado,
    cuentas: () => Object.assign({}, cuentas),
    salida: () => (window.directMonitorGain ? Number(window.directMonitorGain.gain.value) : null),
  };
  conjunto.estadoDeReserva = () => (estado === 'relevo'
    ? '🛟 ¡RELEVO! El máster no responde: suena este ordenador' + (cuentas.ultimoRelevoMs ? ' (tras ' + Math.round(cuentas.ultimoRelevoMs / 1000) + ' s sin él)' : '')
    : '🛟 En reserva, callada' + (generoDelMaster ? ' · siguiendo ' + generoDelMaster : '') + (cuentas.relevos ? ' · relevos: ' + cuentas.relevos : ''));
  conjunto.resumenDeReserva = () => (estado === 'relevo' ? '¡relevo! suena aquí' : 'en reserva');
})();
