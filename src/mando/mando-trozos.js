/**
 * MANDO MÓVIL — TROCEAR LO QUE ACABA DE SONAR (2026-10-31)
 * ========================================================
 * La idea del SP-404 y la MPC: coger un trozo de música y tocarlo con los dedos. Aquí la música es la propia
 * canción. Un worklet guarda lo que sale de los buses de música y batería, justo antes del máster; al pedirlo, los dos últimos compases
 * ENTEROS se parten en 16 trozos iguales, cortados en la rejilla, y cada pad del móvil lanza uno.
 *
 *   {tipo:"trozos", accion:"preparar"}          abrir los pads: empieza a grabar, para que «coger» tenga qué coger
 *   {tipo:"trozos", accion:"coger"}             congela los dos últimos compases; contesta `trozos-listos` a quien los pidió
 *   {tipo:"trozos", accion:"golpe", pad, nivel} lanza un trozo en la semicorchea siguiente
 *
 * Se graba ANTES del máster, como `repetir`: los pads salen por el máster y no se graban a sí mismos. Un golpe corta
 * el anterior, como un sampler en mono. Cae en la rejilla porque la red llega tarde y, troceado, se nota mucho.
 * Solo se monta al abrir los pads en el móvil (§0); hasta entonces este archivo no hace nada.
 */
(function () {
  'use strict';

  const SEGUNDOS_GRABADOS = 12;    // dos compases a 80 BPM y margen
  const COMPASES_COGIDOS = 2;
  const PADS = 16;
  const FUNDIDO_S = 0.003;
  const NIVEL_MAXIMO = 0.9;
  const CORTE_DEL_ANTERIOR_S = 0.008;
  const MS_ENTRE_INTENTOS = 400;
  const INTENTOS_DE_COGER = 30;    // ~12 s: lo que tarda el grabador en tener dos compases lentos

  const FUENTE_DEL_WORKLET = `
    const SEGUNDOS_GRABADOS = ${SEGUNDOS_GRABADOS};
    class NgTrozos extends AudioWorkletProcessor {
      constructor() {
        super();
        this.largo = Math.round(SEGUNDOS_GRABADOS * sampleRate);
        this.anillo = [new Float32Array(this.largo), new Float32Array(this.largo)];
        this.escritas = 0;     // muestras grabadas desde que nació: su reloj es currentFrame
        this.origen = -1;      // currentFrame de la primera muestra
        this.port.onmessage = ({ data }) => {
          if (data.tipo === 'fin') this.terminado = true;
          if (data.tipo === 'foto') this.fotografiar(data);
        };
      }
      fotografiar({ desde, hasta, pedido }) {
        const primera = Math.round(desde * sampleRate) - this.origen;
        const muestras = Math.round((hasta - desde) * sampleRate);
        if (this.origen < 0 || primera < 0 || primera + muestras > this.escritas || this.escritas - primera > this.largo) {
          this.port.postMessage({ tipo: 'foto', pedido, canales: null });
          return;
        }
        const canales = this.anillo.map((anillo) => {
          const copia = new Float32Array(muestras);
          for (let indice = 0; indice < muestras; indice += 1) copia[indice] = anillo[(primera + indice) % this.largo];
          return copia;
        });
        this.port.postMessage({ tipo: 'foto', pedido, canales, tasa: sampleRate }, canales.map((canal) => canal.buffer));
      }
      process(entradas, salidas) {
        if (this.terminado) return false;
        const entrada = entradas[0];
        if (this.origen < 0) this.origen = currentFrame;
        const cuantas = salidas[0][0].length;   // el bloque del contexto: 128 o más
        for (let canal = 0; canal < 2; canal += 1) {
          const datos = entrada[canal] || entrada[0];
          for (let indice = 0; indice < cuantas; indice += 1) this.anillo[canal][(this.escritas + indice) % this.largo] = datos ? datos[indice] : 0;
        }
        this.escritas += cuantas;
        return true;
      }
    }
    registerProcessor('ng-trozos', NgTrozos);
  `;

  let toma = null;       // { ctx, nodo, salida }
  let montando = null;
  let cogido = null;     // { buffer, largoDelTrozo }
  let sonando = null;    // { fuente, ganancia }
  let pedidos = 0;
  let respuesta = null;

  function puente() { return window.MandoMovil; }
  function contexto() { return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null; }

  /** La rejilla de ahora: cuándo cae el próximo paso, cuánto dura y dónde va en el compás. Null si no suena nada. */
  function rejilla() {
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    if (!estado || estado.playing !== true) return null;
    const proximo = Number(estado.nextNoteTime);
    const paso = Number(estado.playbackStepCounter);
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!Number.isFinite(proximo) || !Number.isFinite(paso) || !(duracionPaso > 0)) return null;
    const pasosPorCompas = Number(window.timeSignatureSystem?.stepsPerBar) || 16;
    return { proximo, duracionPaso, pasosPorCompas, pasoEnCompas: ((paso % pasosPorCompas) + pasosPorCompas) % pasosPorCompas };
  }

  async function montar(ctx) {
    if (toma && toma.ctx === ctx) return true;
    // Las mismas tomas que `repetir`: tras el limitador de música y la presencia de batería, al nivel de la canción.
    const buses = [typeof musicBusLimiterNode !== 'undefined' ? musicBusLimiterNode : null, window.drumsBusPresenceNode].filter((bus) => bus && bus.context === ctx);
    if (!buses.length) return false;
    if (!montando) montando = puente().cargarModuloDeWorklet(ctx, FUENTE_DEL_WORKLET);
    await montando;
    montando = null;
    const nodo = new AudioWorkletNode(ctx, 'ng-trozos', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
    const salida = ctx.createGain();
    salida.gain.value = 0;   // sin salida conectada el navegador no lo haría trabajar
    for (const bus of buses) bus.connect(nodo);
    nodo.connect(salida);
    salida.connect(ctx.destination);
    nodo.port.onmessage = ({ data }) => { if (data.tipo === 'foto' && respuesta) respuesta(data); };
    toma = { ctx, nodo, salida };
    return true;
  }

  function fotografiar(desde, hasta) {
    return new Promise((resolver) => {
      pedidos += 1;
      const pedido = pedidos;
      respuesta = (datos) => { if (datos.pedido === pedido) resolver(datos); };
      toma.nodo.port.postMessage({ tipo: 'foto', desde, hasta, pedido });
    });
  }

  function contestar(para, listos) {
    if (para) puente().enviar({ v: 1, tipo: 'trozos-listos', para, listos });
  }

  async function coger(para, intentos = INTENTOS_DE_COGER) {
    const ctx = contexto();
    const reja = rejilla();
    if (!ctx || !reja || !(await montar(ctx))) { contestar(para, false); return; }
    const compas = reja.pasosPorCompas * reja.duracionPaso;
    // El último 1 que YA ha sonado; lo que el motor tiene programado por delante aún no está en la grabación.
    let hasta = reja.proximo - reja.pasoEnCompas * reja.duracionPaso;
    while (hasta > ctx.currentTime - 0.02) hasta -= compas;
    const datos = await fotografiar(hasta - COMPASES_COGIDOS * compas, hasta);
    if (!datos.canales) {   // el grabador acaba de nacer: aún no hay dos compases; el pad no debe quedarse mudo
      if (intentos > 0) setTimeout(() => coger(para, intentos - 1).catch((e) => window.RedDeFallos?.avisar(e, 'coger los trozos')), MS_ENTRE_INTENTOS);
      else contestar(para, false);
      return;
    }
    const buffer = ctx.createBuffer(2, datos.canales[0].length, datos.tasa);
    datos.canales.forEach((canal, indice) => buffer.copyToChannel(canal, indice));
    cogido = { buffer, largoDelTrozo: buffer.duration / PADS };
    contestar(para, true);
  }

  function cortarElAnterior(ctx, cuando) {
    if (!sonando) return;
    const { fuente, ganancia } = sonando;
    ganancia.gain.cancelScheduledValues(cuando);
    ganancia.gain.setTargetAtTime(0, cuando, CORTE_DEL_ANTERIOR_S / 3);
    fuente.stop(cuando + CORTE_DEL_ANTERIOR_S * 2);
    sonando = null;
  }

  function golpe(dato) {
    const ctx = contexto();
    const pad = Number(dato.pad);
    if (!ctx || !cogido || !Number.isInteger(pad) || pad < 0 || pad >= PADS) return;
    const reja = rejilla();
    let cuando = ctx.currentTime + 0.005;
    if (reja) {
      const pasos = Math.max(0, Math.ceil((cuando - reja.proximo) / reja.duracionPaso));
      cuando = reja.proximo + pasos * reja.duracionPaso;
    }
    cortarElAnterior(ctx, cuando);
    const nivel = Number.isFinite(Number(dato.nivel)) ? Math.max(0, Math.min(1, Number(dato.nivel))) : 0.8;
    const { buffer, largoDelTrozo } = cogido;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    const ganancia = ctx.createGain();
    ganancia.gain.setValueAtTime(0, cuando);
    ganancia.gain.linearRampToValueAtTime(NIVEL_MAXIMO * nivel, cuando + FUNDIDO_S);
    ganancia.gain.setValueAtTime(NIVEL_MAXIMO * nivel, cuando + largoDelTrozo - FUNDIDO_S);
    ganancia.gain.linearRampToValueAtTime(0, cuando + largoDelTrozo);
    fuente.connect(ganancia);
    ganancia.connect(window.busDelContexto(ctx, window.masterBus));
    fuente.start(cuando, pad * largoDelTrozo, largoDelTrozo + 0.01);
    const voz = { fuente, ganancia };
    sonando = voz;
    fuente.onended = () => {
      ganancia.disconnect();
      if (sonando === voz) sonando = null;
    };
  }

  // EL GRABADOR NO VIVE PARA SIEMPRE (2026-11-03, rendimiento del hilo de audio): tras el primer uso se quedaba
  // grabando música y batería en estéreo el resto de la sesión. Cinco minutos sin que nadie pida trozos y se
  // desmonta (el trozo ya cogido se conserva; el próximo «preparar» lo vuelve a montar). No se ata al soltar del
  // puente: ese corre cuando se va CUALQUIER móvil y dejaría sin grabación a los que siguen.
  const DESMONTAR_TRAS_MS = 5 * 60 * 1000;
  let temporizadorDeDesmontaje = null;
  function desmontarTrasInactividad() {
    if (temporizadorDeDesmontaje) clearTimeout(temporizadorDeDesmontaje);
    temporizadorDeDesmontaje = setTimeout(desmontar, DESMONTAR_TRAS_MS);
  }
  function desmontar() {
    temporizadorDeDesmontaje = null;
    if (!toma) return;
    const { nodo, salida } = toma;
    toma = null;
    try { nodo.port.postMessage({ tipo: 'fin' }); nodo.disconnect(); salida.disconnect(); }
    catch (e) { window.RedDeFallos?.avisar(e, 'desmontar el grabador de trozos'); }
    for (const bus of [typeof musicBusLimiterNode !== 'undefined' ? musicBusLimiterNode : null, window.drumsBusPresenceNode]) {
      try { if (bus) bus.disconnect(nodo); } catch (e) { window.RedDeFallos?.anotar?.(e, 'ese bus no estaba conectado al grabador'); }
    }
  }

  function recibir(dato) {
    desmontarTrasInactividad();
    if (dato.accion === 'preparar') {
      const ctx = contexto();
      if (ctx) montar(ctx).catch((e) => window.RedDeFallos?.avisar(e, 'preparar los trozos'));
    } else if (dato.accion === 'coger') coger(dato.origen && dato.origen.id).catch((e) => window.RedDeFallos?.avisar(e, 'coger los trozos'));
    else if (dato.accion === 'golpe') {
      try { golpe(dato); } catch (e) { window.RedDeFallos?.avisar(e, 'lanzar un trozo'); }
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.trozos = { recibir, soltar: () => {} };
    p.trozos = {
      callar: () => { const ctx = contexto(); if (ctx) cortarElAnterior(ctx, ctx.currentTime); },
      cogido: () => (cogido ? cogido.buffer : null),
      sonando: () => sonando !== null,
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
