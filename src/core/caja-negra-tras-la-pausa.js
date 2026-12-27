/**
 * CAJA NEGRA — QUÉ SIGUE VIVO TRAS LA PAUSA (2026-12-11)
 * ================================================================================================
 * El usuario: «he guardado una caja negra; anoche di al pause y hay un sonido de fondo que sigue sonando». La caja no
 * decía nada: solo apunta mientras suena, y su último suceso era de segundos antes de la pausa. En el laboratorio la
 * pausa deja silencio (sola, y con el mando y la salida reabierta): lo que quedó sonando salió de SU sesión de horas.
 *
 * QUÉ HACE. Apunta la pausa («pausa») y, a los 30 s, 2 min y 10 min de seguir parado, una foto («tras-la-pausa»):
 *   · si el audio duerme o sigue despierto, y a cuánto está la salida del máster (la pausa la cierra a 0);
 *   · quién lo mantiene despierto (mandos conectados, grabación) y cuántos <audio>/<video> siguen sonando;
 *   · el nivel de CADA nodo que llega a la salida del contexto, con el archivo:línea que lo conectó. La pausa cierra
 *     el máster: lo que suene después, o lo reabrió alguien o entra a la salida por otra puerta, y aquí sale cuál.
 * Para saber qué llega a la salida no hay API: se apunta al conectar (una comparación por `connect`, sin tocar el
 * audio; los renders offline no cuentan). La medida cuelga un analizador de cada nodo durante un segundo y lo retira.
 * Sin global propio: escribe en CajaNegraDelMotor.
 */
(function () {
  'use strict';

  const SEGUNDOS_DE_LAS_FOTOS = [30, 120, 600];
  // Los avances de sonido (preescuchas, instrumentos sueltos) conectan un nodo nuevo a la salida cada vez: con los
  // últimos basta para dar con el que suena.
  const TOPE_DE_NODOS_APUNTADOS = 40;
  const MILISEGUNDOS_DE_MEDIDA = 900;
  const PICO_QUE_SE_OYE = 0.001;   // −60 dBFS

  const nodosHaciaLaSalida = [];   // { referencia: WeakRef del nodo, de: 'archivo.js:123' }
  let estabaSonando = false;
  let segundosParado = null;       // null = no hay pausa que vigilar

  if (typeof AudioNode === 'undefined' || typeof WeakRef === 'undefined') return;

  function quienLoConecta() {
    const lineas = String(new Error().stack || '').split('\n');
    for (const linea of lineas) {
      if (linea.indexOf('caja-negra-tras-la-pausa') >= 0) continue;
      const hallado = /([\w.-]+\.js)[^:]*:(\d+)/.exec(linea);
      if (hallado) return hallado[1] + ':' + hallado[2];
    }
    return '?';
  }

  function apuntarNodo(nodo) {
    if (nodo.__apuntadoHaciaLaSalida) return;
    if (typeof OfflineAudioContext !== 'undefined' && nodo.context instanceof OfflineAudioContext) return;
    nodo.__apuntadoHaciaLaSalida = true;
    for (let indice = nodosHaciaLaSalida.length - 1; indice >= 0; indice -= 1) {
      if (!nodosHaciaLaSalida[indice].referencia.deref()) nodosHaciaLaSalida.splice(indice, 1);
    }
    if (nodosHaciaLaSalida.length >= TOPE_DE_NODOS_APUNTADOS) nodosHaciaLaSalida.shift();
    nodosHaciaLaSalida.push({ referencia: new WeakRef(nodo), de: quienLoConecta() });
  }

  const conectarOriginal = window.AudioNode.prototype.connect;
  window.AudioNode.prototype.connect = function (destino) {
    if (typeof AudioDestinationNode !== 'undefined' && destino instanceof AudioDestinationNode) {
      try { apuntarNodo(this); } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: apuntar un nodo de salida'); }
    }
    return conectarOriginal.apply(this, arguments);
  };

  /** El pico de cada nodo que llega a una salida despierta, medido durante MILISEGUNDOS_DE_MEDIDA. */
  function medirLasSalidas() {
    const enMedida = [];
    const salidas = [];
    for (const apuntado of nodosHaciaLaSalida) {
      const nodo = apuntado.referencia.deref();
      if (!nodo) continue;
      const ficha = { de: apuntado.de, nodo: String(nodo.constructor && nodo.constructor.name), audio: nodo.context.state };
      salidas.push(ficha);
      if (nodo.context.state !== 'running') continue;
      try {
        const analizador = nodo.context.createAnalyser();
        analizador.fftSize = 32768;   // 0,7 s de señal en una sola lectura
        conectarOriginal.call(nodo, analizador);
        enMedida.push({ nodo, analizador, ficha });
      } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: medir un nodo de salida'); }
    }
    return new Promise((resolver) => {
      setTimeout(() => {
        for (const medida of enMedida) {
          try {
            const muestras = new Float32Array(medida.analizador.fftSize);
            medida.analizador.getFloatTimeDomainData(muestras);
            let pico = 0;
            for (let indice = 0; indice < muestras.length; indice += 1) pico = Math.max(pico, Math.abs(muestras[indice]));
            medida.ficha.pico = Math.round(pico * 10000) / 10000;
            medida.nodo.disconnect(medida.analizador);
          } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: leer un nodo de salida'); }
        }
        resolver(salidas);
      }, enMedida.length ? MILISEGUNDOS_DE_MEDIDA : 0);
    });
  }

  function fotoTrasLaPausa(segundos) {
    const contexto = window.audioCtx || null;
    const estado = window.state || {};
    const foto = { segundos, audio: contexto ? contexto.state : 'sin contexto' };
    try {
      if (window.masterOutputGain) foto.salidaDelMaestro = Math.round(Number(window.masterOutputGain.gain.value) * 1000) / 1000;
      if (window.MandoMovil && typeof window.MandoMovil.mandos === 'function') foto.mandos = window.MandoMovil.mandos();
      if (estado.isRecording) foto.grabando = true;
      foto.elementosSonando = Array.from(document.querySelectorAll('audio,video')).filter((elemento) => !elemento.paused && !elemento.muted).length;
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: foto tras la pausa'); }
    return medirLasSalidas().then((salidas) => {
      foto.salidas = salidas;
      foto.picoMaximo = salidas.reduce((maximo, salida) => Math.max(maximo, Number(salida.pico) || 0), 0);
      foto.seOye = foto.picoMaximo >= PICO_QUE_SE_OYE || foto.elementosSonando > 0;
      window.CajaNegraDelMotor?.anotar('tras-la-pausa', foto);
    });
  }

  function ticDeUnSegundo() {
    try {
      const estado = window.state || {};
      const sonando = estado.playing === true && window.__RADIO_RENDER_OFFLINE !== true;
      if (sonando) { estabaSonando = true; segundosParado = null; return; }
      if (estabaSonando) {
        estabaSonando = false;
        segundosParado = 0;
        window.CajaNegraDelMotor?.anotar('pausa', {});
      }
      if (segundosParado === null) return;
      segundosParado += 1;
      if (SEGUNDOS_DE_LAS_FOTOS.indexOf(segundosParado) >= 0) fotoTrasLaPausa(segundosParado);
      if (segundosParado >= SEGUNDOS_DE_LAS_FOTOS[SEGUNDOS_DE_LAS_FOTOS.length - 1]) segundosParado = null;
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: tic tras la pausa'); }
  }

  setInterval(ticDeUnSegundo, 1000);
})();
