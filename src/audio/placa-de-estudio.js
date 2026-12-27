/**
 * PLACA DE ESTUDIO — la reverb de placa del soul, el gospel y el rock de los setenta (2026-11-23)
 * =================================================================================================
 * El usuario: «¿en cuanto a sonidos para Ravero?… dales a todo». La reverb de los estudios de los sesenta y setenta
 * no era una sala: era una PLACA, una lámina de acero de dos metros colgada de muelles con un altavoz que la hace
 * vibrar y dos micrófonos de contacto. No tiene primeras reflexiones (no hay paredes): el golpe se convierte en una
 * cola densa al momento, brillante y lisa, que se oscurece al morir. Es la caja del soul que «brilla» detrás y el
 * piano, el órgano y el Rhodes que flotan sin alejarse. El motor tenía sala, la caja gated de los ochenta y el muelle
 * del dub, pero no esto.
 *
 * Aquí: una respuesta al impulso sintética (ruido estéreo descorrelado con caída de 2,3 s y un paso bajo que se va
 * cerrando), un envío desde la CAJA de la batería de muestras (como el muelle) y un envío desde las pistas de TECLAS
 * (piano, Rhodes, órgano, clavinet), solo en soul, gospel, blues y las caras setenteras del rock. Predelay corto
 * (15 ms), como se colgaba en el estudio, para que el ataque salga seco delante de la cola. Sin grave en el envío.
 *
 * Fuera de sus géneros no se monta un nodo: los envíos de las teclas nacen desconectados y se sueltan a los 4 s de
 * salir (como el coro de máquina). Namespace: window.PlacaDeEstudio.
 */
(function () {
  'use strict';

  const PLACA_POR_GENERO = { soul: 0.2, gospel: 0.24, blues: 0.16 };
  const PLACA_POR_CARA = { 'rock:classic-rock': 0.14, 'rock:hammond-setentas': 0.18, 'rock:blues-rock': 0.15, 'rock:balada': 0.18, 'rock:power-balada': 0.16 };
  const PIEZAS_CON_PLACA = /^(snare|clap)/;
  const CAJA_SOBRE_TECLAS = 1.15;    // la caja lleva algo más de placa que las teclas: es lo que se oye brillar
  const BANCOS_DE_TECLAS = /(piano|rhodes|epiano|organ|clavinet|wurli)/;
  const PISTAS_ANCLA = /(bass|sub|808|kick|snare|hat|clap|perc|drum)/;

  const SEGUNDOS = 2.6;
  const CAIDA_S = 2.3;              // RT60: lo que tarda la cola en caer 60 dB
  const PREDELAY_S = 0.015;
  const CORTE_DEL_ENVIO_HZ = 220;
  const BRILLO_ALTO_HZ = 11000;     // al empezar, la placa es brillante…
  const BRILLO_BAJO_HZ = 3500;      // …y al morir se queda oscura

  const CRUCE_S = 0.5;
  const SUELTA_MS = 4000;
  const respuestas = new WeakMap();          // contexto → AudioBuffer
  const placasPorContexto = new WeakMap();   // contexto → Map(destino → entrada de la placa)
  const envios = new WeakMap();              // contexto → Map(pista → entrada)

  const esOffline = (contexto) => typeof contexto.startRendering === 'function';

  function respuestaDeLaPlaca(contexto) {
    if (respuestas.has(contexto)) return respuestas.get(contexto);
    const frecuencia = contexto.sampleRate;
    const largo = Math.round(SEGUNDOS * frecuencia);
    const buffer = contexto.createBuffer(2, largo, frecuencia);
    // Azar con semilla fija: la placa suena igual en cada carga y el render es determinista. Una semilla por lado:
    // los dos micrófonos de contacto no oyen lo mismo (descorrelados = ancho).
    for (let canal = 0; canal < 2; canal += 1) {
      let semilla = 19570101 + canal * 7919;
      const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296 * 2 - 1; };
      const datos = buffer.getChannelData(canal);
      let suavizado = 0;
      for (let indice = 0; indice < largo; indice += 1) {
        const tiempo = indice / frecuencia;
        const brillo = BRILLO_ALTO_HZ * (BRILLO_BAJO_HZ / BRILLO_ALTO_HZ) ** Math.min(1, tiempo / CAIDA_S);
        const coeficiente = 1 - Math.exp((-2 * Math.PI * brillo) / frecuencia);
        suavizado += (azar() - suavizado) * coeficiente;
        // −60 dB en CAIDA_S; el arranque en 3 ms (la placa responde al instante, sin primeras reflexiones).
        const arranque = Math.min(1, tiempo / 0.003);
        datos[indice] = suavizado * arranque * Math.exp((-6.91 * tiempo) / CAIDA_S);
      }
    }
    respuestas.set(contexto, buffer);
    return buffer;
  }

  function placaPara(contexto, destino) {
    let porDestino = placasPorContexto.get(contexto);
    if (!porDestino) { porDestino = new Map(); placasPorContexto.set(contexto, porDestino); }
    let entrada = porDestino.get(destino);
    if (entrada) return entrada;
    entrada = contexto.createBiquadFilter();
    entrada.type = 'highpass'; entrada.frequency.value = CORTE_DEL_ENVIO_HZ; entrada.Q.value = 0.6;
    const predelay = contexto.createDelay(0.1);
    predelay.delayTime.value = PREDELAY_S;
    const convolucion = contexto.createConvolver();
    convolucion.normalize = true;
    convolucion.buffer = respuestaDeLaPlaca(contexto);
    entrada.connect(predelay); predelay.connect(convolucion); convolucion.connect(destino);
    porDestino.set(destino, entrada);
    return entrada;
  }

  function cuantaPlaca() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const cara = receta && receta.name ? genero + ':' + String(receta.name).toLowerCase() : '';
    return PLACA_POR_CARA[cara] ?? PLACA_POR_GENERO[genero] ?? 0;
  }

  /** Un golpe de caja a la placa (real-drum-samples). Devuelve el envío (se suelta con la voz) o null. */
  function enviarGolpe(contexto, fuente, destino, pieza, fuerza) {
    if (!contexto || !fuente || !destino || !PIEZAS_CON_PLACA.test(String(pieza || ''))) return null;
    const nivel = cuantaPlaca();
    if (!nivel) return null;
    try {
      const envio = contexto.createGain();
      envio.gain.value = nivel * CAJA_SOBRE_TECLAS * Math.max(0, Math.min(1.4, Number(fuerza) || 1));
      fuente.connect(envio);
      envio.connect(placaPara(contexto, destino));
      return envio;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'placa de estudio: enviar la caja (suena sin placa)');
      return null;
    }
  }

  const bancoDeLaPista = (pista) => String((window.state?.channels && window.state.channels[pista] && window.state.channels[pista].instrument) || '').toLowerCase();
  const esPistaDeTeclas = (pista) => !PISTAS_ANCLA.test(pista) && BANCOS_DE_TECLAS.test(bancoDeLaPista(pista));

  function aplicar(contexto, entrada, nivel, inmediato) {
    if (nivel === entrada.nivel) return;
    entrada.nivel = nivel;
    const cuando = inmediato ? contexto.currentTime : (window.RejillaDelCompas?.instante(contexto) ?? contexto.currentTime);
    try {
      if (!nivel) {
        if (!entrada.envio) return;
        entrada.envio.gain.setTargetAtTime(0, cuando, CRUCE_S / 3);
        if (esOffline(contexto) || entrada.temporizador) return;
        entrada.temporizador = setTimeout(() => {
          entrada.temporizador = null;
          if (entrada.nivel || !entrada.conectado) return;
          try { entrada.envio.disconnect(); entrada.conectado = false; } catch (error) { window.RedDeFallos?.avisar(error, 'placa de estudio: soltar las teclas'); }
        }, SUELTA_MS);
        return;
      }
      if (!entrada.envio) { entrada.envio = contexto.createGain(); entrada.envio.gain.value = 0; entrada.canal.fader.connect(entrada.envio); }
      if (entrada.temporizador) { clearTimeout(entrada.temporizador); entrada.temporizador = null; }
      if (!entrada.conectado) { entrada.envio.connect(placaPara(contexto, entrada.canal.destino)); entrada.conectado = true; }
      entrada.envio.gain.setTargetAtTime(nivel, cuando, CRUCE_S / 3);
    } catch (error) { window.RedDeFallos?.avisar(error, 'placa de estudio: las teclas'); }
  }

  /** trigger-one-shot, al crear el canal de una pista melódica. */
  function montar(contexto, pista, canal) {
    if (!contexto || !canal || !canal.fader || !canal.destino) return;
    let porPista = envios.get(contexto);
    if (!porPista) { porPista = new Map(); envios.set(contexto, porPista); }
    const entrada = { pista: String(pista || '').toLowerCase(), canal, nivel: 0, envio: null, conectado: false, temporizador: null };
    // LA ENTRADA SE GUARDA POR CANAL, NO POR PISTA (2026-12-09): una pista tiene un canal por ruta de salida
    // (trigger-one-shot, clave pista→destino) y los dos viven; por nombre, el segundo pisaba al primero y la etapa
    // del primero se quedaba con su último efecto para siempre, sin que el compás la volviera a mirar.
    porPista.set(canal, entrada);
    aplicar(contexto, entrada, esPistaDeTeclas(entrada.pista) ? cuantaPlaca() : 0, true);
  }

  function actualizarPorCompas() {
    const contexto = window.audioCtx;
    const porPista = contexto && envios.get(contexto);
    if (!porPista || !porPista.size) return;
    const nivel = cuantaPlaca();
    for (const entrada of porPista.values()) aplicar(contexto, entrada, !entrada.canal.dormido && esPistaDeTeclas(entrada.pista) ? nivel : 0, false);
  }

  function estado() {
    const porPista = window.audioCtx && envios.get(window.audioCtx);
    return { nivel: cuantaPlaca(), teclas: porPista ? Object.fromEntries([...porPista.values()].filter((entrada) => entrada.nivel).map((entrada) => [entrada.pista, entrada.nivel])) : {} };
  }

  window.PlacaDeEstudio = Object.freeze({ enviarGolpe, montar, actualizarPorCompas, estado, respuestaDeLaPlaca });
})();
