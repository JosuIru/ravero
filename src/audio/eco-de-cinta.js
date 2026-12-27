/**
 * ECO DE CINTA — la vuelta del eco pasa por una cinta en el dub (2026-11-23)
 * ===========================================================================
 * El usuario, explorando las Roland: «dale a tope». El eco de máquina de cinta de los setenta (el de los estudios de
 * dub) no es solo un retardo largo: cada repetición vuelve a pasar por las cabezas, así que sale MÁS OSCURA, MÁS FINA
 * y un poco SATURADA que la anterior, y la cinta nunca corre igual (el «wow» lento y el «flutter» rápido mueven el
 * tiempo unas décimas de milisegundo: el eco ondula). El eco del motor ya hacía la parte de COMPOSICIÓN del dub (cola
 * larga en el break —production-fx DUB_TAIL—, a tempo —eco-de-club—) pero su lazo era digital y limpio: la décima
 * repetición sonaba igual de brillante que la primera, que es justo lo que delata un eco de plugin.
 *
 * DUEÑO ÚNICO DE LA VUELTA. La vuelta del eco (fxDelayFeedback → fxDelayNode) la conectaban dos sitios: el grafo al
 * nacer y space-motion al montar su ping-pong. Los dos llaman ahora a `conectarVuelta`, que mete esta etapa en medio:
 *
 *   vuelta ─┬─ directo (1) ───────────────────────────────┬─▶ retardo
 *           └─ paso alto → saturación → paso bajo → cinta (0)┘
 *
 * Fuera de los géneros y caras de dub el directo está a 1 y la cinta a 0, y el wow a 0: el eco es EXACTAMENTE el de
 * antes. En el dub se cruzan en un compás. La saturación también acota: un eco que se realimenta fuerte se redondea
 * en vez de crecer, así que no se toca el techo de feedback de la cola dub. Por compás desde EcoDeClub.
 *
 * LAS CABEZAS (11-23, tercera tanda: «¿algo más?… genial dale»). La máquina de cinta no tenía UNA cabeza de lectura,
 * tenía tres a 1, 2 y 3 veces la distancia de la primera, y el selector de modo las combinaba: 1+3 da corchea y negra
 * con puntillo a la vez, 1+2+3 un galope. Es lo que hace que el eco del dub suene a RITMO y no a rebote. Aquí la
 * primera cabeza es el propio retardo (su tiempo lo ponen production-fx y space-motion) y la 2 y la 3 son dos
 * retardos más en cadena desde su salida, con el mismo tiempo, que se suman al retorno (fxDelayWet), abiertas a los
 * lados y un poco más oscuras. No vuelven al lazo: el techo de feedback de la cola dub no cambia. Solo se conectan
 * en las cintas que piden `cabezas`; fuera, ni existen para el hilo de audio.
 * Namespace: window.EcoDeCinta.
 */
(function () {
  'use strict';

  // Dónde suena la cinta, con su color: corte del paso bajo (Hz; más bajo = repeticiones más oscuras) y profundidad
  // del wow (s). El ragga digital es más brillante que el roots; el dub techno, el más oscuro y el que más ondula.
  const CINTA_POR_GENERO = {
    // `cabezas`: nivel de la cabeza 2 y de la 3 (0 = no está en el modo). Roots 1+3, dub de mesa 1+2+3, ragga 1+2.
    reggae: { corte: 2600, wow: 0.0011, cabezas: [0, 0.5] }, dub: { corte: 2300, wow: 0.0013, cabezas: [0.45, 0.4] },
    raggamuffin: { corte: 3200, wow: 0.0009, cabezas: [0.4, 0] }, asiandub: { corte: 2800, wow: 0.0011, cabezas: [0, 0.45] },
    // INGRAVIDEZ (11-23, el usuario: «¿el eco de cinta para sueño o ingravidez?»). Flotar es eso: un eco largo que
    // ondula despacio y se va oscureciendo. Más lento y menos hondo que el dub (wow de ~3 centésimas de semitono): que se
    // sienta la cinta, nunca un desafine sobre los colchones sostenidos.
    ingravidez: { corte: 3000, wow: 0.0008, hercios: 0.35 },
  };
  // SUEÑO (modo de ingravidez): aún más oscuro y más lento, el eco que se aleja «irse durmiendo».
  const CINTA_DE_SUENO = { corte: 2100, wow: 0.0009, hercios: 0.27 };
  const CINTA_POR_CARA = {
    'techno:deep-dub': { corte: 2000, wow: 0.0014, cabezas: [0.35, 0.35] }, 'deephouse:dubby': { corte: 2400, wow: 0.0012, cabezas: [0, 0.4] },
  };
  const FLUTTER_POR_WOW = 0.12;          // el flutter es mucho más pequeño que el wow
  const HERCIOS_DEL_WOW = 0.55;
  const HERCIOS_DEL_FLUTTER = 6.8;
  const PASO_ALTO_HZ = 150;              // cada vuelta pierde grave: el eco no embarra el bajo del dub
  const CRUCE_S = 0.6;                   // constante del cruce directo ↔ cinta
  const PANEO_DE_LAS_CABEZAS = [0.45, -0.45];
  const SUELTA_DE_LAS_CABEZAS_MS = 6000;  // la cola de la cabeza 3 ya ha muerto

  const porContexto = new WeakMap();

  function curvaDeSaturacion() {
    // tanh suave: casi recta para lo flojo, redondea lo fuerte, nunca da más de lo que entra.
    const muestras = 2048;
    const curva = new Float32Array(muestras);
    const empuje = 1.8;
    for (let indice = 0; indice < muestras; indice += 1) {
      const entrada = (indice / (muestras - 1)) * 2 - 1;
      curva[indice] = Math.tanh(entrada * empuje) / Math.tanh(empuje);
    }
    return curva;
  }

  function montar(contexto, retardo) {
    let etapa = porContexto.get(contexto);
    if (etapa && etapa.retardo === retardo) return etapa;
    const entrada = contexto.createGain();
    const directo = contexto.createGain();
    directo.gain.value = 1;
    const pasoAlto = contexto.createBiquadFilter();
    pasoAlto.type = 'highpass'; pasoAlto.frequency.value = PASO_ALTO_HZ; pasoAlto.Q.value = 0.6;
    const saturacion = contexto.createWaveShaper();
    saturacion.curve = curvaDeSaturacion();
    const pasoBajo = contexto.createBiquadFilter();
    pasoBajo.type = 'lowpass'; pasoBajo.frequency.value = 2800; pasoBajo.Q.value = 0.5;
    const cinta = contexto.createGain();
    cinta.gain.value = 0;
    entrada.connect(directo);
    directo.connect(retardo);
    entrada.connect(pasoAlto);
    pasoAlto.connect(saturacion);
    saturacion.connect(pasoBajo);
    pasoBajo.connect(cinta);
    cinta.connect(retardo);
    // Wow y flutter: dos osciladores que suman unas décimas de milisegundo al tiempo del retardo.
    const wow = contexto.createOscillator();
    wow.frequency.value = HERCIOS_DEL_WOW;
    const profundidadDelWow = contexto.createGain();
    profundidadDelWow.gain.value = 0;
    const flutter = contexto.createOscillator();
    flutter.frequency.value = HERCIOS_DEL_FLUTTER;
    const profundidadDelFlutter = contexto.createGain();
    profundidadDelFlutter.gain.value = 0;
    wow.connect(profundidadDelWow);
    flutter.connect(profundidadDelFlutter);
    profundidadDelWow.connect(retardo.delayTime);
    profundidadDelFlutter.connect(retardo.delayTime);
    wow.start();
    flutter.start();
    etapa = { retardo, entrada, directo, cinta, pasoBajo, wow, profundidadDelWow, profundidadDelFlutter, puesta: null, cabezas: null };
    porContexto.set(contexto, etapa);
    return etapa;
  }

  // Las cabezas 2 y 3: dos retardos en cadena desde la salida del primero, cada uno con su nivel y su lado.
  function montarCabezas(contexto, etapa) {
    const oscurecer = contexto.createBiquadFilter();
    oscurecer.type = 'lowpass'; oscurecer.frequency.value = 2600; oscurecer.Q.value = 0.5;
    const salida = contexto.createGain();
    const lecturas = [];
    let anterior = oscurecer;
    for (let cabeza = 0; cabeza < 2; cabeza += 1) {
      const retardo = contexto.createDelay(1);
      retardo.delayTime.value = etapa.retardo.delayTime.value;
      const nivel = contexto.createGain(); nivel.gain.value = 0;
      const paneo = contexto.createStereoPanner(); paneo.pan.value = PANEO_DE_LAS_CABEZAS[cabeza];
      anterior.connect(retardo);
      retardo.connect(nivel); nivel.connect(paneo); paneo.connect(salida);
      lecturas.push({ retardo, nivel });
      anterior = retardo;
    }
    return { entrada: oscurecer, salida, lecturas, enganchadas: false, temporizador: null };
  }

  function engancharCabezas(etapa) {
    const cabezas = etapa.cabezas;
    const retorno = window.fxDelayWet;
    if (!cabezas || !retorno || cabezas.enganchadas) return;
    // space-motion hace `fxDelayNode.disconnect()` al montar su ping-pong: por eso se reengancha en cada conectarVuelta.
    etapa.retardo.connect(cabezas.entrada);
    cabezas.salida.connect(retorno);
    cabezas.retorno = retorno;
    cabezas.enganchadas = true;
  }

  function soltarCabezas(etapa) {
    const cabezas = etapa.cabezas;
    if (!cabezas || !cabezas.enganchadas) return;
    try { etapa.retardo.disconnect(cabezas.entrada); } catch (error) { /* ya lo soltó space-motion */ void error; }
    try { cabezas.salida.disconnect(cabezas.retorno); } catch (error) { window.RedDeFallos?.avisar(error, 'eco de cinta: soltar las cabezas'); }
    cabezas.enganchadas = false;
  }

  /** Conecta la vuelta del eco (la ganancia de feedback) a su retardo, a través de la cinta. Devuelve true si montó. */
  function conectarVuelta(vuelta, retardo) {
    if (!vuelta || !retardo) return false;
    try {
      const etapa = montar(vuelta.context, retardo);
      vuelta.connect(etapa.entrada);
      if (etapa.cabezas && etapa.cabezas.enganchadas) { etapa.cabezas.enganchadas = false; engancharCabezas(etapa); }
      return true;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'eco de cinta: montar la vuelta (va directa)');
      try { vuelta.connect(retardo); } catch (otroError) { window.RedDeFallos?.avisar(otroError, 'eco de cinta: vuelta directa'); }
      return false;
    }
  }

  function cintaQueToca() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const cara = receta && receta.name ? genero + ':' + String(receta.name).toLowerCase() : '';
    if (genero === 'ingravidez' && window.state?.autoComposerSuenoMode === true) return CINTA_DE_SUENO;
    return CINTA_POR_CARA[cara] || CINTA_POR_GENERO[genero] || null;
  }

  /** Por compás (EcoDeClub): cruza a la cinta en los géneros y caras de dub y la quita en el resto. */
  function actualizarPorCompas() {
    const contexto = window.audioCtx;
    const etapa = contexto && porContexto.get(contexto);
    if (!etapa) return;
    const cinta = cintaQueToca();
    seguirElTiempo(contexto, etapa);
    const clave = cinta ? cinta.corte + '/' + cinta.wow + '/' + (cinta.hercios || HERCIOS_DEL_WOW) + '/' + (cinta.cabezas || []).join('+') : 'directo';
    if (clave === etapa.puesta) return;
    etapa.puesta = clave;
    const cuando = (window.RejillaDelCompas?.instante(contexto) ?? contexto.currentTime);
    try {
      etapa.directo.gain.setTargetAtTime(cinta ? 0 : 1, cuando, CRUCE_S);
      etapa.cinta.gain.setTargetAtTime(cinta ? 1 : 0, cuando, CRUCE_S);
      if (cinta) {
        etapa.pasoBajo.frequency.setTargetAtTime(cinta.corte, cuando, CRUCE_S);
        etapa.wow.frequency.setTargetAtTime(cinta.hercios || HERCIOS_DEL_WOW, cuando, CRUCE_S);
      }
      etapa.profundidadDelWow.gain.setTargetAtTime(cinta ? cinta.wow : 0, cuando, CRUCE_S);
      etapa.profundidadDelFlutter.gain.setTargetAtTime(cinta ? cinta.wow * FLUTTER_POR_WOW : 0, cuando, CRUCE_S);
      ponerCabezas(contexto, etapa, cinta, cuando);
    } catch (error) { window.RedDeFallos?.avisar(error, 'eco de cinta: cruzar'); }
  }

  function ponerCabezas(contexto, etapa, cinta, cuando) {
    const niveles = cinta && cinta.cabezas && cinta.cabezas.some((nivel) => nivel > 0) ? cinta.cabezas : null;
    if (niveles) {
      if (!etapa.cabezas) etapa.cabezas = montarCabezas(contexto, etapa);
      const cabezas = etapa.cabezas;
      if (cabezas.temporizador) { clearTimeout(cabezas.temporizador); cabezas.temporizador = null; }
      engancharCabezas(etapa);
      cabezas.entrada.frequency.setTargetAtTime(cinta.corte, cuando, CRUCE_S);
      cabezas.lecturas.forEach((lectura, indice) => lectura.nivel.gain.setTargetAtTime(niveles[indice] || 0, cuando, CRUCE_S));
      return;
    }
    const cabezas = etapa.cabezas;
    if (!cabezas || !cabezas.enganchadas) return;
    cabezas.lecturas.forEach((lectura) => lectura.nivel.gain.setTargetAtTime(0, cuando, CRUCE_S / 3));
    if (typeof contexto.startRendering === 'function' || cabezas.temporizador) return;
    cabezas.temporizador = setTimeout(() => { cabezas.temporizador = null; if (!etapa.puesta || etapa.puesta === 'directo') soltarCabezas(etapa); }, SUELTA_DE_LAS_CABEZAS_MS);
  }

  // Las cabezas leen la MISMA cinta: su tiempo sigue al de la primera (lo mueven production-fx y space-motion).
  function seguirElTiempo(contexto, etapa) {
    const cabezas = etapa.cabezas;
    if (!cabezas || !cabezas.enganchadas) return;
    const tiempo = etapa.retardo.delayTime.value;
    for (const lectura of cabezas.lecturas) {
      if (Math.abs(lectura.retardo.delayTime.value - tiempo) > 0.002) lectura.retardo.delayTime.setTargetAtTime(tiempo, contexto.currentTime, 0.15);
    }
  }

  // `puesta`: lo que está sonando en el contexto vivo ('directo' o 'corte/wow'), para las sondas.
  const puesta = () => { const etapa = window.audioCtx && porContexto.get(window.audioCtx); return etapa ? etapa.puesta || 'directo' : null; };
  // `cabezas`: qué cabezas suenan en el contexto vivo (para las sondas): [nivel 2, nivel 3] o null.
  const cabezas = () => {
    const etapa = window.audioCtx && porContexto.get(window.audioCtx);
    return etapa && etapa.cabezas && etapa.cabezas.enganchadas ? etapa.cabezas.lecturas.map((lectura) => Number(lectura.nivel.gain.value.toFixed(2))) : null;
  };
  window.EcoDeCinta = Object.freeze({ conectarVuelta, actualizarPorCompas, puesta, cabezas, enUso: () => Boolean(cintaQueToca()) });
})();
