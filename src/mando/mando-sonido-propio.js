/**
 * MANDO MÓVIL — «🎚 Sonido»: el volumen, el espacio y el eco de lo que toca CADA móvil con CADA instrumento (2026-12-24)
 * ==================================================================================================================
 * El usuario: «hay instrumentos que tienen volumen, otros no, están cada uno a su manera… un pequeño desplegable con
 * algún efecto para jugar: eco, espacio y volumen del instrumento». Hasta hoy el volumen lo llevaba cada instrumento por
 * su cuenta (o no lo llevaba) y la sala era una sola para todo lo del mando, y solo dentro de la radio.
 *
 * Aquí vive la ÚNICA pieza por la que pasa el sonido de un instrumento del móvil antes de ir a donde iba siempre: un
 * canal por móvil e instrumento, con su volumen y dos envíos (a una sala y a un eco al ritmo de lo que suena). La sala y
 * el eco son UNOS por contexto, compartidos: lo que es de cada uno es cuánto manda. Vale igual en directo que en la
 * radio (la reverb del motor es de otro contexto, por eso la sala es propia).
 *
 * SIN TOCAR NADA SUENA COMO SIEMPRE: el canal nace con ganancia 1 y sin envíos, y la sala y el eco no se montan hasta
 * que alguien los pide. La sala (un convolver, que cuesta CPU) se desconecta cuando nadie manda nada y la cola se apagó.
 *
 * El móvil manda {tipo:'sonido', instrumento, volumen?, espacio?, eco?}, de 0 a 1; lo que no viene se queda como estaba.
 * Volumen: 0,5 es «como hoy» y 1 son +6 dB (había instrumentos que se oían bajos: hace falta poder subir, no solo bajar).
 * Ravero no recuerda nada entre conexiones (el relé da un número nuevo a cada móvil al volver): el móvil lo vuelve a
 * mandar al conectar. El pánico seca a todos (espacio y eco a 0) y deja los volúmenes.
 *
 * Como todo el mando: hasta que se enciende (?mando= o el botón «Mando») no publica nada.
 * Sin global propio: window.MandoMovil.sonidoPropio = { canal, secar, estado, nodos }.
 */
(function () {
  'use strict';

  // Los instrumentos que pasan por su canal: con guitarra y pandero lo probó el usuario (24-12, «aplícalo a los demás»).
  // Faltan los que suenan con voces del motor: «Tu ritmo» y las bolas. La txalaparta, que en directo también es del
  // motor, pasa a su voz propia en cuanto su móvil toca algo del «Sonido» (mando-instrumento.js).
  const CON_CANAL = ['guitarra', 'pandero', 'txalaparta', 'teclado', 'bajo', 'violin', 'teremin', 'sierra', 'trikitixa', 'metales', 'taller', 'omnichord', 'txistu', 'alboka', 'ttunttun'];
  const VOLUMEN_DE_SIEMPRE = 0.5;       // la mitad del recorrido: ganancia 1
  const SUAVIZADO_S = 0.03;
  // Una sala más larga que la de la ruleta de Reverb de la radio (2,2 s, caída 2,4): aquella envuelve una canción
  // entera; esta tiene que oírse detrás de UN golpe. Con la corta, la cola de un pandero a tope ya se había ido al
  // medio segundo.
  const SALA_SEGUNDOS = 3.2;
  const SALA_CAIDA = 2;
  // 160 y no los 220 de la radio: allí se quita el bombo de una canción entera; aquí entra UN instrumento, y a 220 el
  // golpe de centro del pandero perdía su cuerpo en la sala.
  const SALA_SIN_GRAVES_HZ = 160;
  // Con 1,1 (lo que usa la radio para todo lo del mando) la sala casi no se notaba: medido en el máster con un golpe
  // de pandero, a media ruleta la cola era la misma que en seco y a tope solo 6 dB más. Un golpe seco llena la sala
  // mucho menos que una canción entera.
  // 2,6 llegó a medirse: con un teclado de varias notas a tope de todo, la sala sola picaba +6 dB. Con 2 el pandero la sigue oyendo.
  const SALA_A_TOPE = 2;
  const SALA_QUIETA_MS = 6000;          // lo que tarda en apagarse la cola antes de desconectar el convolver
  // El eco: corchea con puntillo (tres semicorcheas), el que no pisa el pulso. Cada repetición, más floja y más oscura.
  const ECO_PASOS = 3;
  const ECO_A_TOPE = 0.7;
  const ECO_REALIMENTACION = 0.45;      // siempre por debajo de 1: por encima el lazo crece solo
  const ECO_SIN_AGUDOS_HZ = 3200;
  const ECO_MAXIMO_S = 1.9;
  const CADA_VIGILANCIA_MS = 1000;
  const CANAL_OLVIDADO_MS = 10 * 60 * 1000;   // el canal de un móvil que ya no toca (su número cambió al volver)
  const AJUSTES_COMO_MUCHO = 200;

  const ajustes = new Map();            // «móvil|instrumento» → { volumen, espacio, eco }
  const canales = new Map();            // «móvil|instrumento» → { ctx, destino, entrada, aLaSala, alEco, usadoEn }
  let efectosPorContexto = new WeakMap();
  const contextosConEfectos = new Set();
  let vigilante = null;

  function puente() { return window.MandoMovil; }
  const entreCeroYUno = (valor) => Math.max(0, Math.min(1, valor));
  const claveDe = (idDelMovil, instrumento) => (idDelMovil || 'mando') + '|' + instrumento;

  function ajusteDe(clave) {
    return ajustes.get(clave) || { volumen: VOLUMEN_DE_SIEMPRE, espacio: 0, eco: 0 };
  }

  /** A dónde van la sala y el eco: a la entrada que la radio deja para el mando o, en directo, al máster. */
  function salidaComun(ctx) {
    const donde = puente() && typeof puente().dondeSuena === 'function' ? puente().dondeSuena() : null;
    if (donde && donde.enRadio && donde.ctx === ctx && donde.salida) return donde.salida;
    return typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.masterBus) : (window.masterBus || ctx.destination);
  }

  /** La semicorchea de lo que SUENA: en la radio la de su rejilla (la del motor es la del trozo que se renderiza). */
  function pasoQueSuena() {
    const donde = puente() && typeof puente().dondeSuena === 'function' ? puente().dondeSuena() : null;
    const pasoDeLaRadio = donde && donde.enRadio && donde.rejilla ? Number(donde.rejilla.paso) : NaN;
    if (Number.isFinite(pasoDeLaRadio) && pasoDeLaRadio > 0) return pasoDeLaRadio;
    const pasoDelMotor = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    return Number.isFinite(pasoDelMotor) && pasoDelMotor > 0 ? pasoDelMotor : 0.125;
  }

  /**
   * Lleva un parámetro a su valor en una rampa corta, sin chasquido. Rampa y no setTargetAtTime: Chrome solo avanza
   * un setTarget mientras el nodo procesa sonido, y estos nodos pasan callados casi todo el tiempo. Medido: tras el
   * pánico, el primer golpe aún se colaba en el eco (−65 dB) porque el envío seguía donde estaba.
   */
  function llevar(parametro, objetivo, ahora, segundos) {
    parametro.cancelScheduledValues(ahora);
    parametro.setValueAtTime(parametro.value, ahora);
    parametro.linearRampToValueAtTime(objetivo, ahora + (segundos || SUAVIZADO_S));
  }

  function ganancia(ctx, valor) {
    const nodo = ctx.createGain();
    nodo.gain.value = valor;
    return nodo;
  }

  /** La sala y el eco de un contexto, montados la primera vez que alguien manda algo a alguno de los dos. */
  function efectosDe(ctx) {
    let efectos = efectosPorContexto.get(ctx);
    if (efectos) return efectos;
    const retorno = ganancia(ctx, 1);
    const entradaDeLaSala = ganancia(ctx, 1);
    const sinGraves = ctx.createBiquadFilter();
    sinGraves.type = 'highpass';
    sinGraves.frequency.value = SALA_SIN_GRAVES_HZ;
    const convolucion = ctx.createConvolver();
    convolucion.buffer = window.createImpulseResponse(ctx, SALA_SEGUNDOS, SALA_CAIDA, { sinColaBajoDb: -50 });
    entradaDeLaSala.connect(sinGraves);

    const entradaDelEco = ganancia(ctx, 1);
    const retraso = ctx.createDelay(2);
    const retrasoDeEntrada = Math.min(ECO_MAXIMO_S, pasoQueSuena() * ECO_PASOS);
    retraso.delayTime.value = retrasoDeEntrada;
    const sinAgudos = ctx.createBiquadFilter();
    sinAgudos.type = 'lowpass';
    sinAgudos.frequency.value = ECO_SIN_AGUDOS_HZ;
    const realimentacion = ganancia(ctx, ECO_REALIMENTACION);
    entradaDelEco.connect(retraso);
    retraso.connect(sinAgudos);
    sinAgudos.connect(realimentacion);
    realimentacion.connect(retraso);
    sinAgudos.connect(retorno);

    const destino = salidaComun(ctx);
    retorno.connect(destino);
    efectos = { ctx, retorno, destino, entradaDeLaSala, sinGraves, convolucion, salaConectada: false, salaUsadaEn: 0, entradaDelEco, retraso, retrasoPedido: retrasoDeEntrada };
    efectosPorContexto.set(ctx, efectos);
    contextosConEfectos.add(ctx);
    return efectos;
  }

  /** Cuánto se manda ahora mismo, entre todos los canales de un contexto, a la sala y al eco. */
  function pedidoEn(ctx) {
    let aLaSala = 0;
    let alEco = 0;
    for (const [clave, canal] of canales) {
      if (canal.ctx !== ctx) continue;
      const ajuste = ajusteDe(clave);
      aLaSala += ajuste.espacio;
      alEco += ajuste.eco;
    }
    return { aLaSala, alEco };
  }

  /** El convolver solo trabaja mientras alguien manda algo o la cola sigue sonando; el eco sigue al tempo. */
  function cuidar(ctx) {
    const efectos = efectosPorContexto.get(ctx);
    if (!efectos) return false;
    const destino = salidaComun(ctx);
    if (destino && destino !== efectos.destino) {   // la radio cambió de salida: la sala y el eco se van con ella
      try { efectos.retorno.disconnect(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-sonido-propio: retorno ya suelto'); }
      efectos.retorno.connect(destino);
      efectos.destino = destino;
    }
    const pedido = pedidoEn(ctx);
    const ahoraMs = Date.now();
    if (pedido.aLaSala > 0) {
      efectos.salaUsadaEn = ahoraMs;
      if (!efectos.salaConectada) {
        efectos.sinGraves.connect(efectos.convolucion);
        efectos.convolucion.connect(efectos.retorno);
        efectos.salaConectada = true;
      }
    } else if (efectos.salaConectada && ahoraMs - efectos.salaUsadaEn > SALA_QUIETA_MS) {
      efectos.sinGraves.disconnect();
      efectos.convolucion.disconnect();
      efectos.salaConectada = false;
    }
    if (pedido.alEco > 0) {
      const retrasoPedido = Math.min(ECO_MAXIMO_S, pasoQueSuena() * ECO_PASOS);
      if (Math.abs(retrasoPedido - efectos.retrasoPedido) > 1e-4) {   // solo al cambiar el tempo: mover el retraso desafina lo que lleva dentro
        efectos.retrasoPedido = retrasoPedido;
        llevar(efectos.retraso.delayTime, retrasoPedido, ctx.currentTime, 0.05);
      }
    }
    return pedido.alEco > 0 || efectos.salaConectada;
  }

  function vigilar() {
    let hayAlgo = false;
    for (const ctx of contextosConEfectos) {
      try {
        if (cuidar(ctx)) hayAlgo = true;
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'la sala y el eco de los instrumentos del mando');
      }
    }
    if (hayAlgo && !vigilante) vigilante = setInterval(vigilar, CADA_VIGILANCIA_MS);
    if (!hayAlgo && vigilante) { clearInterval(vigilante); vigilante = null; }
  }

  /** Pone en el canal lo que su móvil tiene pedido. Los envíos nacen la primera vez que se piden. */
  function aplicar(clave) {
    const canal = canales.get(clave);
    if (!canal) return;
    const ajuste = ajusteDe(clave);
    const ctx = canal.ctx;
    const ahora = ctx.currentTime;
    llevar(canal.entrada.gain, ajuste.volumen / VOLUMEN_DE_SIEMPRE, ahora);
    if (ajuste.espacio > 0 && !canal.aLaSala) {
      canal.aLaSala = ganancia(ctx, 0);
      canal.entrada.connect(canal.aLaSala);
      canal.aLaSala.connect(efectosDe(ctx).entradaDeLaSala);
    }
    if (ajuste.eco > 0 && !canal.alEco) {
      canal.alEco = ganancia(ctx, 0);
      canal.entrada.connect(canal.alEco);
      canal.alEco.connect(efectosDe(ctx).entradaDelEco);
    }
    if (canal.aLaSala) llevar(canal.aLaSala.gain, ajuste.espacio * SALA_A_TOPE, ahora);
    if (canal.alEco) llevar(canal.alEco.gain, ajuste.eco * ECO_A_TOPE, ahora);
  }

  function soltarCanal(clave) {
    const canal = canales.get(clave);
    if (!canal) return;
    for (const nodo of [canal.entrada, canal.aLaSala, canal.alEco]) {
      try { if (nodo) nodo.disconnect(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-sonido-propio: canal ya suelto'); }
    }
    canales.delete(clave);
  }

  /**
   * A dónde conecta su sonido un instrumento del móvil: la entrada de su canal, que sigue hasta `destinoDeSiempre`.
   * Si el instrumento aún no lleva canal, devuelve `destinoDeSiempre` tal cual.
   */
  function canal(ctx, idDelMovil, instrumento, destinoDeSiempre) {
    // Una FÁBRICA en vez de un nodo: para los instrumentos que se hacían una salida nueva por voz. El canal se queda
    // con una sola, hecha la primera vez; si la radio cambia de salida, se rehace.
    const esFabrica = typeof destinoDeSiempre === 'function';
    if (!ctx || !destinoDeSiempre || CON_CANAL.indexOf(instrumento) < 0) return esFabrica ? destinoDeSiempre() : destinoDeSiempre;
    const clave = claveDe(idDelMovil, instrumento);
    const ahoraMs = Date.now();
    let suyo = canales.get(clave);
    const haCambiado = suyo && (suyo.ctx !== ctx || (esFabrica ? suyo.comun !== salidaComun(ctx) : suyo.destino !== destinoDeSiempre));
    if (haCambiado) {   // de la mesa a la radio, o al revés
      soltarCanal(clave);
      suyo = null;
    }
    if (!suyo) {
      for (const [otra, viejo] of [...canales]) {
        if (ahoraMs - viejo.usadoEn > CANAL_OLVIDADO_MS) soltarCanal(otra);
      }
      const destino = esFabrica ? destinoDeSiempre() : destinoDeSiempre;
      if (!destino) return destino;
      const entrada = ganancia(ctx, ajusteDe(clave).volumen / VOLUMEN_DE_SIEMPRE);
      entrada.connect(destino);
      suyo = { ctx, destino, comun: salidaComun(ctx), entrada, aLaSala: null, alEco: null, usadoEn: ahoraMs };
      canales.set(clave, suyo);
      aplicar(clave);
      vigilar();
    }
    suyo.usadoEn = ahoraMs;
    return suyo.entrada;
  }

  /**
   * Para quien se hacía una salida por voz y la suelta al acabar: un nodo propio que puede soltar cuando quiera,
   * enganchado al canal de su móvil. `fabricaDeLaSalida` hace la salida de siempre (una vez por canal).
   */
  function salidaPara(ctx, idDelMovil, instrumento, fabricaDeLaSalida) {
    const entrada = canal(ctx, idDelMovil, instrumento, fabricaDeLaSalida);
    if (!entrada || CON_CANAL.indexOf(instrumento) < 0) return entrada;
    const propia = ganancia(ctx, 1);
    propia.connect(entrada);
    return propia;
  }

  function recibir(dato) {
    if (CON_CANAL.indexOf(dato.instrumento) < 0) return;
    const clave = claveDe(dato.origen && dato.origen.id, dato.instrumento);
    const nuevo = Object.assign({}, ajusteDe(clave));
    for (const campo of ['volumen', 'espacio', 'eco']) {
      if (dato[campo] === undefined || dato[campo] === null) continue;
      const valor = Number(dato[campo]);
      if (Number.isFinite(valor)) nuevo[campo] = entreCeroYUno(valor);
    }
    ajustes.delete(clave);   // el más reciente, al final: el recorte se lleva los de quien ya no está
    ajustes.set(clave, nuevo);
    while (ajustes.size > AJUSTES_COMO_MUCHO) ajustes.delete(ajustes.keys().next().value);
    try {
      aplicar(clave);
      vigilar();
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el sonido propio de un instrumento del mando');
    }
  }

  /** ¿Ha movido este móvil algo del «Sonido» de este instrumento? Sin mover nada, quien pregunta suena por donde sonaba. */
  function cambiado(idDelMovil, instrumento) {
    const ajuste = ajustes.get(claveDe(idDelMovil, instrumento));
    return !!ajuste && (ajuste.volumen !== VOLUMEN_DE_SIEMPRE || ajuste.espacio > 0 || ajuste.eco > 0);
  }

  /** El pánico: todos secos. Los volúmenes se quedan: nadie pidió bajarlos. */
  function secar() {
    for (const [clave, ajuste] of ajustes) {
      ajuste.espacio = 0;
      ajuste.eco = 0;
      aplicar(clave);
    }
    vigilar();
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    // Que se vaya un móvil no seca a los demás (soltar salta en cuanto se va cualquiera).
    p.extensiones.sonido = { recibir, soltar: () => {} };
    // Solo para las capacidades: este Ravero lleva el canal en casi todos los instrumentos, no solo en guitarra y pandero.
    p.extensiones['sonido-todos'] = { recibir: () => {}, soltar: () => {} };
    p.sonidoPropio = {
      canal, salidaPara, secar, cambiado,
      ganancia: (idDelMovil, instrumento) => ajusteDe(claveDe(idDelMovil, instrumento)).volumen / VOLUMEN_DE_SIEMPRE,
      conCanal: () => CON_CANAL.slice(),
      canalesVivos: () => [...canales.keys()],
      // Para las pruebas y el monitor.
      estado: () => [...ajustes].map(([clave, ajuste]) => Object.assign({ clave, conCanal: canales.has(clave) }, ajuste)),
      nodos: (idDelMovil, instrumento) => {
        const suyo = canales.get(claveDe(idDelMovil, instrumento));
        const efectos = suyo ? efectosPorContexto.get(suyo.ctx) : null;
        return suyo ? { entrada: suyo.entrada, aLaSala: suyo.aLaSala, alEco: suyo.alEco, retorno: efectos ? efectos.retorno : null, salaConectada: !!(efectos && efectos.salaConectada), retrasoDelEco: efectos ? efectos.retrasoPedido : null } : null;
      },
      olvidarTodo: () => {   // solo para las pruebas: como recién encendido
        for (const clave of [...canales.keys()]) soltarCanal(clave);
        ajustes.clear();
        efectosPorContexto = new WeakMap();
        contextosConEfectos.clear();
        vigilar();
      },
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
