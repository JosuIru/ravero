/**
 * EL ANILLO DEL MOMENTO — los últimos 30 s de lo que suena, siempre a mano (2026-10-14).
 * ============================================================================================
 * Un AudioWorklet SIN salida escucha la salida final (masterOutputGain: lo que va a los altavoces;
 * con la radio sonando, la salida de su reproductor) y la guarda en un anillo de 16 bits (30 s en
 * estéreo a 48 kHz son ~6 MB). Al pedirlo, el worklet devuelve el anillo en orden.
 *
 * Nació dentro del mando (mando-momento.js, 2026-09-29: el botón del móvil «guardar el momento»).
 * Sale de ahí porque ahora hay DOS que lo quieren —el móvil y el botón «💾 Guarda esto» de la
 * portada (PLAN-LA-REHOSTIA F2, guarda-esto.js)— y dos anillos a la vez serían 12 MB y el doble de
 * trabajo en el hilo de audio. Uno solo, con dueños: cada uno lo PIDE y lo SUELTA, y vive mientras
 * alguien lo quiera. Sin nadie que lo pida no se monta nada.
 *
 * Namespace: window.AnilloDelMomento = { pedir, soltar, montado, grabar, wav, fuenteDelWorklet, SEGUNDOS }.
 */
(function () {
  'use strict';

  const SEGUNDOS = 30;
  // Lo que se espera la respuesta del worklet antes de darlo por perdido (un contexto suspendido no contesta).
  const ESPERA_DE_LA_GRABACION_MS = 3000;
  let pedidosHechos = 0;

  const FUENTE_DEL_WORKLET = `
    const SEGUNDOS = ${SEGUNDOS};
    class NgMomento extends AudioWorkletProcessor {
      constructor() {
        super();
        this.largo = Math.round(SEGUNDOS * sampleRate);
        this.anillo = [new Int16Array(this.largo), new Int16Array(this.largo)];
        this.escritas = 0;
        this.port.onmessage = (evento) => {
          if (evento.data && evento.data.tipo === 'fin') this.terminado = true;
          else if (evento.data && evento.data.tipo === 'dame') this.entregar(evento.data.id);
        };
      }
      entregar(id) {
        const cuantas = Math.min(this.escritas, this.largo);
        const inicio = this.escritas - cuantas;
        const canales = this.anillo.map((anillo) => {
          const copia = new Int16Array(cuantas);
          for (let i = 0; i < cuantas; i += 1) copia[i] = anillo[(inicio + i) % this.largo];
          return copia;
        });
        this.port.postMessage({ tipo: 'grabacion', id, frecuencia: sampleRate, canales }, canales.map((canal) => canal.buffer));
      }
      process(entradas) {
        if (this.terminado) return false; // desmontado: sin esto el procesador (y su anillo) vive para siempre
        const entrada = entradas[0] || [];
        const izquierda = entrada[0];
        if (!izquierda) return true;
        const derecha = entrada[1] || izquierda;
        for (let i = 0; i < izquierda.length; i += 1) {
          const hueco = this.escritas % this.largo;
          this.anillo[0][hueco] = Math.max(-32768, Math.min(32767, Math.round(izquierda[i] * 32767)));
          this.anillo[1][hueco] = Math.max(-32768, Math.min(32767, Math.round(derecha[i] * 32767)));
          this.escritas += 1;
        }
        return true;
      }
    }
    registerProcessor('ng-momento', NgMomento);
  `;

  const quienesLoQuieren = new Set();
  let montaje = null; // { ctx, salida, nodo, listo }
  const pedidosPendientes = new Map(); // id → resolver de grabar()
  const modulosCargados = new WeakMap(); // ctx → promesa de addModule

  /** La salida que se oye: la del reproductor de la radio si está puesta (la sabe el puente del mando); si no, la del directo. */
  function salidaQueSeOye() {
    const puente = window.MandoMovil;
    const deLaRadio = puente && typeof puente.salidaDeLaRadio === 'function' ? puente.salidaDeLaRadio() : null;
    return deLaRadio || { ctx: window.audioCtx || null, nodo: window.masterOutputGain || null };
  }

  function cargarModulo(ctx) {
    let carga = modulosCargados.get(ctx);
    if (!carga) {
      const url = URL.createObjectURL(new Blob([FUENTE_DEL_WORKLET], { type: 'application/javascript' }));
      carga = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
      carga.catch(() => modulosCargados.delete(ctx)); // si falla, el siguiente intento vuelve a cargar
      modulosCargados.set(ctx, carga);
    }
    return carga;
  }

  function montar() {
    const { ctx, nodo: salida } = salidaQueSeOye();
    if (!ctx) return;
    if (montaje && montaje.ctx === ctx && montaje.salida === salida) return;
    desmontar();
    if (!ctx.audioWorklet || typeof AudioWorkletNode !== 'function' || !salida) return;
    const esteMontaje = { ctx, salida, nodo: null, listo: false };
    montaje = esteMontaje;
    cargarModulo(ctx)
      .then(() => {
        if (montaje !== esteMontaje) return;
        const nodo = new AudioWorkletNode(ctx, 'ng-momento', { numberOfInputs: 1, numberOfOutputs: 0 });
        salida.connect(nodo);
        nodo.port.onmessage = (evento) => alRecibirGrabacion(evento.data);
        Object.assign(esteMontaje, { nodo, listo: true });
      })
      .catch((error) => {
        window.RedDeFallos?.avisar(error, 'montar el anillo del momento');
        if (montaje === esteMontaje) desmontar(); // sin esto el montaje a medias impedía todo reintento
      });
  }

  function desmontar() {
    for (const resolver of pedidosPendientes.values()) resolver(null);
    pedidosPendientes.clear();
    if (!montaje) return;
    const { nodo, salida } = montaje;
    montaje = null;
    if (!nodo) return;
    nodo.port.postMessage({ tipo: 'fin' });
    try {
      salida.disconnect(nodo);
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'soltar el anillo del momento');
    }
  }

  function alRecibirGrabacion(mensaje) {
    if (!mensaje || mensaje.tipo !== 'grabacion' || !pedidosPendientes.has(mensaje.id)) return;
    const resolver = pedidosPendientes.get(mensaje.id);
    pedidosPendientes.delete(mensaje.id);
    resolver({ canales: mensaje.canales, frecuencia: mensaje.frecuencia, segundos: mensaje.canales[0].length / mensaje.frecuencia });
  }

  /** `quien` quiere el anillo grabando (idempotente). */
  function pedir(quien) {
    quienesLoQuieren.add(String(quien));
    montar();
  }

  /** `quien` ya no lo quiere; sin nadie, se desmonta y suelta sus 6 MB. */
  function soltar(quien) {
    quienesLoQuieren.delete(String(quien));
    if (!quienesLoQuieren.size) desmontar();
  }

  function montado() {
    return Boolean(montaje && montaje.listo);
  }

  /** Lo grabado hasta ahora: Promise<{ canales:[Int16Array,Int16Array], frecuencia, segundos } | null>.
   *  null = no hay anillo escuchando lo que suena ahora (sin montar, o la salida cambió —la radio se
   *  encendió— y se acaba de remontar: lo de antes era de la otra salida). */
  function grabar() {
    const { ctx: ctxQueSuena, nodo: salidaQueSuena } = salidaQueSeOye();
    if (!montaje || !montaje.listo || montaje.ctx !== ctxQueSuena || montaje.salida !== salidaQueSuena) {
      if (quienesLoQuieren.size) montar();
      return Promise.resolve(null);
    }
    // Un contador basta para casar pregunta y respuesta en esta página (sin reloj de pared: check:motorpuro).
    pedidosHechos += 1;
    const id = 'm' + pedidosHechos.toString(36) + Math.random().toString(36).slice(2, 6);
    return new Promise((resolver) => {
      pedidosPendientes.set(id, resolver);
      montaje.nodo.port.postMessage({ tipo: 'dame', id });
      setTimeout(() => {
        if (pedidosPendientes.has(id)) { pedidosPendientes.delete(id); resolver(null); }
      }, ESPERA_DE_LA_GRABACION_MS);
    });
  }

  /** Un WAV de 16 bits en estéreo a partir de los dos canales. */
  function wav(canales, frecuencia) {
    const muestras = canales[0].length;
    const datos = muestras * 2 * 2;
    const buffer = new ArrayBuffer(44 + datos);
    const vista = new DataView(buffer);
    const texto = (desde, cadena) => { for (let i = 0; i < cadena.length; i += 1) vista.setUint8(desde + i, cadena.charCodeAt(i)); };
    texto(0, 'RIFF');
    vista.setUint32(4, 36 + datos, true);
    texto(8, 'WAVE');
    texto(12, 'fmt ');
    vista.setUint32(16, 16, true);
    vista.setUint16(20, 1, true);          // PCM
    vista.setUint16(22, 2, true);          // estéreo
    vista.setUint32(24, frecuencia, true);
    vista.setUint32(28, frecuencia * 4, true);
    vista.setUint16(32, 4, true);
    vista.setUint16(34, 16, true);
    texto(36, 'data');
    vista.setUint32(40, datos, true);
    let posicion = 44;
    for (let i = 0; i < muestras; i += 1) {
      vista.setInt16(posicion, canales[0][i], true);
      vista.setInt16(posicion + 2, canales[1][i], true);
      posicion += 4;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  window.AnilloDelMomento = { pedir, soltar, montado, grabar, wav, fuenteDelWorklet: FUENTE_DEL_WORKLET, SEGUNDOS };
})();
