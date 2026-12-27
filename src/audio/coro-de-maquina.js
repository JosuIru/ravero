/**
 * CORO DE MÁQUINA — el coro de la Juno y el ensemble de las cuerdas de máquina, por pista (2026-11-23)
 * ======================================================================================================
 * El usuario, explorando las Roland: «¿algo más?… dales». Dos sonidos de los setenta y ochenta que el motor no tenía:
 *
 *   · EL CORO DE LA JUNO. Media synthwave, el italo y el house de los ochenta suenan a un pad o un acorde PELADO pasado
 *     por un retardo analógico (BBD) de pocos milisegundos que un LFO triangular mece despacio. Lo que lo hace ancho
 *     no es el retardo, es que va SUMADO en un lado y RESTADO en el otro: L = seco + húmedo, R = seco − húmedo. Cada
 *     lado tiene su peine (complementarios), la imagen se abre de altavoz a altavoz y la suma mono es el seco EXACTO
 *     (el húmedo se cancela). Tres modos, como los botones de la máquina: I (0,5 Hz), II (0,83 Hz, más hondo de
 *     movimiento) y I+II (9,75 Hz y poco recorrido: el temblor rápido, casi vibrato). El BBD también oscurece:
 *     paso bajo a ~9 kHz en el húmedo.
 *   · EL ENSEMBLE DE LAS CUERDAS DE MÁQUINA. El «colchón de cuerdas» del disco y la space disco no es un sampler: es
 *     un divisor de órgano (una sierra por nota, SIN desafinar) y tres retardos modulados por dos LFO a la vez (uno
 *     lento ~0,6 Hz y otro rápido ~6 Hz) con las fases a 120°. Esas tres copias que nunca coinciden son «la sección».
 *     Aquí suena en la pista que lleve el banco `cuerdas-de-maquina` (el preset de abajo: una sierra seca que solo
 *     tiene sentido con su ensemble).
 *
 *   · EL DIMENSION (11-23, cuarta tanda). El otro coro de la casa, el de estudio: dos retardos que casi no se mueven
 *     (dos décimas de milisegundo, un cuarto de hercio), así que no hay vaivén ni desafinado que se oiga — solo
 *     anchura. Es el que se ponía a los pianos eléctricos y a los pads del soul, el R&B y el deep house. Misma
 *     topología que la Juno (L = seco + h, R = seco − h: mono exacto). También va siempre con el pad de campana
 *     (`wt-pad-campana`), como la máquina de finales de los ochenta que traía su coro dentro.
 *
 *   · EL CORO DEL AMPLI DE TRANSISTORES (11-23, «¿algo más de las Roland?… dales»). El ampli de guitarra de los ochenta
 *     que traía su coro dentro: un altavoz con la guitarra seca y el otro con la copia mecida. Es la guitarra limpia y
 *     ancha del post-punk, del power pop y del funk de rasgueo. Aquí, en la RÍTMICA limpia (la solista ya tiene su
 *     chorus de pedalera en grunge, rock y country) y sorteado por canción: en todas sería muletilla. Misma topología
 *     que la Juno (mono exacto) y sin grave en el húmedo: el cuerpo de la guitarra no se mece, el brillo sí.
 *
 * POR PISTA, TRAS EL FADER (trigger-one-shot monta el canal y llama a `montar`). El coro va EN PARALELO: la vía seca
 * no se toca, el húmedo sale al mismo destino y nace DESCONECTADO: fuera de sus caras no existe para el hilo de audio
 * (la lección del inserto de modulación, 09-30: un húmedo a cero se calcula igual). Por compás (`actualizarPorCompas`,
 * desde run-bar) cada canal mira qué le toca: entra con un cruce de medio segundo y, al salir, se desconecta a los 4 s.
 * Namespace: window.CoroDeMaquina.
 */
(function () {
  'use strict';

  // Los botones de la Juno. Retardo central y recorrido (s), hercios del LFO triangular.
  const MODOS_DE_JUNO = {
    'juno-i': { centro: 0.0035, recorrido: 0.00185, hercios: 0.513 },
    'juno-ii': { centro: 0.0035, recorrido: 0.00185, hercios: 0.863 },
    'juno-i+ii': { centro: 0.0035, recorrido: 0.0002, hercios: 9.75 },
    // Recorrido de 0,6 ms a un cuarto de hercio: ~1,6 cents de vaivén, inaudible como desafinado. Con 0,2 ms el retardo
    // era casi fijo y una nota cuyo periodo coincidía con él sumaba en un lado y se restaba en el otro (medido 11-23:
    // L −13,4 / R −20,9 dB con una sierra a 220 Hz). Además su húmedo no lleva fundamentales (`pasoAlto`).
    dimension: { centro: 0.0045, recorrido: 0.0006, hercios: 0.25, pasoAlto: 600 },
    // EL BAJO CON CORO (11-23, «¿y electrónicos club?… dales a todo»): el bajo cuadrado de la Juno del deep house con
    // su coro I. El húmedo no lleva nada por debajo de 150 Hz: el grave sigue mono y entero (el que empuja en el club),
    // y lo que se abre y se mece son los armónicos. La suma mono es el seco exacto, como en todos los modos.
    'juno-bajo': { centro: 0.0035, recorrido: 0.00185, hercios: 0.513, pasoAlto: 150 },
    // El del ampli: un retardo algo más largo que el de la Juno y un vaivén de casi un hercio, el botón a medio recorrido.
    'coro-de-ampli': { centro: 0.0048, recorrido: 0.0016, hercios: 0.9, pasoAlto: 250 },
  };
  // Cuánto húmedo suma cada modo. Con L = seco + h y R = seco − h, el nivel de cada lado sube ~10·log(1 + h²): con 0,6,
  // +1,3 dB por lado y 0 en mono.
  const HUMEDO_DE_JUNO = 0.6;
  const HUMEDO_DEL_DIMENSION = 0.5;
  const HUMEDO_DEL_AMPLI = 0.55;
  const PASO_BAJO_DEL_BBD_HZ = 9000;

  // Dónde suena la Juno. Por género (todas sus caras) y por cara, con su botón.
  const JUNO_POR_GENERO = { synthwave: 'juno-i', retrowave: 'juno-i', synthpop: 'juno-i', italodisco: 'juno-ii' };
  const JUNO_POR_CARA = {
    'synthwave:vhs-ballad': 'juno-i+ii',      // la balada de cinta: el temblor rápido, como un VHS gastado
    'synthwave:italo-disco': 'juno-ii', 'synthwave:outrun': 'juno-ii',
    'house:classic': 'juno-ii',               // el acorde de house de los ochenta: el II, que se mueve más
    'disco:cosmica': 'juno-i',
    'chillout:balearic': 'juno-i', 'trance:balearic': 'juno-i',
  };
  // Dónde suena el Dimension: los teclados del soul, el R&B y el deep house (la Juno manda si las dos tocasen).
  const DIMENSION_POR_GENERO = { rnb: 'dimension', neosoul: 'dimension' };
  const DIMENSION_POR_CARA = {
    'soul:classic-soul': 'dimension', 'soul:philly': 'dimension', 'soul:neo-soul': 'dimension',
    'deephouse:deep': 'dimension', 'deephouse:soulful': 'dimension', 'deephouse:lounge': 'dimension', 'deephouse:jazzy-deep': 'dimension',
    'house:soulful': 'dimension', 'house:soulful-house': 'dimension', 'chillout:lounge': 'dimension',
  };
  const BANCOS_CON_DIMENSION_PROPIO = new Set(['wt-pad-campana']);
  // Dónde lleva coro la guitarra RÍTMICA limpia: por nombre de cara (son caras de la familia de banda, que comparten
  // varios géneros) y qué parte de las canciones. En el post-punk y el dirge es casi su sonido; en el resto, un color.
  const GUITARRA_CON_CORO_POR_CARA = { 'post-punk': 0.75, dirge: 0.75, powerpop: 0.5, 'groove-uno': 0.5, 'slow-burn': 0.5, 'fiesta-funk': 0.5 };
  const PISTAS_DE_GUITARRA_RITMICA = /^(guitar_rhythm|guitar)$/;
  const BANCOS_DE_GUITARRA_LIMPIA = /^guitar-electric-(clean|jazz)/;
  const SAL_DEL_CORO_DE_GUITARRA = 13;
  // Dónde lleva coro el BAJO: las caras de sinte del deep house, y solo con un bajo de sinte (el de dedo o el contrabajo
  // no pasaban por una Juno).
  const BAJO_CON_CORO_POR_CARA = new Set(['deephouse:deep', 'deephouse:lofi-deep', 'deephouse:dubby', 'deephouse:sotano', 'house:deep']);
  const PISTAS_DE_BAJO = /^(bass|bass_synth)$/;
  const BANCOS_DE_BAJO_DE_SINTE = /^(sub|bass-mid|bajo-outrun)$/;
  // Qué pistas: los colchones, los acordes, los stabs, los arpegios y las teclas. Nunca bajo, lead ni batería.
  const PISTAS_CON_CORO = /(pad|chord|stab|arp|keys)/;
  const PISTAS_ANCLA = /(bass|sub|lead|melody|vocal|kick|snare|hat|clap|perc)/;
  // Bancos que no son de sinte: un piano, una guitarra o una sección de cuerdas grabada no pasaban por una Juno.
  // El órgano tampoco: su movimiento es el altavoz giratorio, no un coro.
  const BANCOS_ACUSTICOS = /(piano-acoustic|piano-grand|guitar|violin|cello|viola|strings-ensemble|harp|flute|brass|trumpet|horn|sax|marimba|kalimba|organ|hammond)/;

  // El ensemble: tres retardos centrados en 5 ms, el lento con ~1,4 ms de recorrido y el rápido con ~0,15 ms.
  const ENSEMBLE = { centro: 0.005, recorridoLento: 0.0014, herciosLento: 0.62, recorridoRapido: 0.00016, herciosRapido: 6.1, humedo: 0.8 };
  const BANCO_DE_CUERDAS_DE_MAQUINA = 'cuerdas-de-maquina';

  const CRUCE_S = 0.5;
  const SUELTA_MS = 4000;

  // El preset de las cuerdas de máquina (lo consulta get-config): UNA sierra por nota y sin desafinar, como el divisor
  // de órgano. Ataque y caída lentos de sección; filtro medio-alto, que el brillo lo pone el ensemble. Sin el ensemble
  // es una sierra pelada: por eso el banco y el coro van juntos.
  const PRESETS = {
    [BANCO_DE_CUERDAS_DE_MAQUINA]: {
      wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, voices: 1,
      attack: 0.42, decay: 0.8, sustain: 0.88, release: 1.15,
      filter: 4600, q: 0.4, noise: 0, subGain: 0, drift: 2,
    },
  };

  const canalesPorContexto = new WeakMap();   // contexto → Map(pista → entrada)

  function esOffline(contexto) { return typeof contexto.startRendering === 'function'; }

  function caraActual() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const nombreDeLaCara = receta && receta.name ? String(receta.name).toLowerCase() : '';
    return { genero, cara: nombreDeLaCara ? genero + ':' + nombreDeLaCara : '', nombreDeLaCara };
  }

  function guitarraConCoro(nombreDeLaCara) {
    const probabilidad = GUITARRA_CON_CORO_POR_CARA[nombreDeLaCara];
    if (!probabilidad || !window.AltavozYPhaser || typeof window.AltavozYPhaser.salePorCancion !== 'function') return false;
    return window.AltavozYPhaser.salePorCancion(SAL_DEL_CORO_DE_GUITARRA, probabilidad);
  }

  function bancoDeLaPista(pista) {
    return String((window.state?.channels && window.state.channels[pista] && window.state.channels[pista].instrument) || '').toLowerCase();
  }

  /** Qué le toca a esta pista ahora: 'ensemble', un modo de Juno o null. */
  function modoParaLaPista(pista, cara, genero, nombreDeLaCara = String(cara || '').split(':')[1] || '') {
    const nombre = String(pista || '').toLowerCase();
    const banco = bancoDeLaPista(nombre);
    if (PISTAS_DE_GUITARRA_RITMICA.test(nombre) && BANCOS_DE_GUITARRA_LIMPIA.test(banco)) return guitarraConCoro(nombreDeLaCara) ? 'coro-de-ampli' : null;
    if (banco === BANCO_DE_CUERDAS_DE_MAQUINA) return 'ensemble';
    if (BANCOS_CON_DIMENSION_PROPIO.has(banco)) return 'dimension';
    if (BAJO_CON_CORO_POR_CARA.has(cara) && PISTAS_DE_BAJO.test(nombre) && BANCOS_DE_BAJO_DE_SINTE.test(banco)) return 'juno-bajo';
    if (!PISTAS_CON_CORO.test(nombre) || PISTAS_ANCLA.test(nombre)) return null;
    if (banco && BANCOS_ACUSTICOS.test(banco)) return null;
    // LA CARTA DE LA CANCIÓN (altavoz-y-phaser.js, tratamientoDeLaCancion): donde ni la cara ni el género tienen su coro,
    // la canción que saca «coro» abre sus acompañamientos de sinte con el botón II, el más hondo (un banco grabado, no).
    const delGeneroODeLaCara = JUNO_POR_CARA[cara] || JUNO_POR_GENERO[genero] || DIMENSION_POR_CARA[cara] || DIMENSION_POR_GENERO[genero] || null;
    if (delGeneroODeLaCara) return delGeneroODeLaCara;
    const esDeMuestras = Object.prototype.hasOwnProperty.call(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}, banco);
    return banco && !esDeMuestras && window.AltavozYPhaser?.laCancionLleva?.('coro', genero) ? 'juno-ii' : null;
  }

  // Un seno con la fase desplazada (las tres líneas del ensemble van a 0°, 120° y 240°).
  function senoConFase(contexto, fase) {
    const real = new Float32Array([0, Math.sin(fase)]);
    const imaginaria = new Float32Array([0, Math.cos(fase)]);
    return contexto.createPeriodicWave(real, imaginaria, { disableNormalization: true });
  }

  function montarJuno(contexto, entradaSeca) {
    const retardo = contexto.createDelay(0.02);
    retardo.delayTime.value = MODOS_DE_JUNO['juno-i'].centro;
    const lfo = contexto.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.value = MODOS_DE_JUNO['juno-i'].hercios;
    const recorrido = contexto.createGain();
    recorrido.gain.value = MODOS_DE_JUNO['juno-i'].recorrido;
    lfo.connect(recorrido);
    recorrido.connect(retardo.delayTime);
    lfo.start();
    const oscurecer = contexto.createBiquadFilter();
    oscurecer.type = 'lowpass'; oscurecer.frequency.value = PASO_BAJO_DEL_BBD_HZ; oscurecer.Q.value = 0.5;
    // En la Juno abierto (20 Hz); en el Dimension, fuera las fundamentales del húmedo (ver MODOS_DE_JUNO).
    const pasoAlto = contexto.createBiquadFilter();
    pasoAlto.type = 'highpass'; pasoAlto.frequency.value = 20; pasoAlto.Q.value = 0.6;
    const ladoIzquierdo = contexto.createGain(); ladoIzquierdo.gain.value = 1;
    const ladoDerecho = contexto.createGain(); ladoDerecho.gain.value = -1;   // restado: la suma mono es el seco
    const juntador = contexto.createChannelMerger(2);
    entradaSeca.connect(retardo);
    retardo.connect(oscurecer);
    oscurecer.connect(pasoAlto);
    pasoAlto.connect(ladoIzquierdo); pasoAlto.connect(ladoDerecho);
    ladoIzquierdo.connect(juntador, 0, 0); ladoDerecho.connect(juntador, 0, 1);
    return { salida: juntador, retardo, lfo, recorrido, pasoAlto, osciladores: [lfo] };
  }

  function montarEnsemble(contexto, entradaSeca) {
    const juntador = contexto.createChannelMerger(2);
    const osciladores = [];
    // Línea 0 a la izquierda, 2 a la derecha y la 1 al centro a media fuerza: la sección se abre sin vaciar el centro.
    const reparto = [[1, 0], [0.5, 0.5], [0, 1]];
    for (let linea = 0; linea < 3; linea += 1) {
      const fase = (2 * Math.PI * linea) / 3;
      const retardo = contexto.createDelay(0.03);
      retardo.delayTime.value = ENSEMBLE.centro;
      for (const [hercios, hondura] of [[ENSEMBLE.herciosLento, ENSEMBLE.recorridoLento], [ENSEMBLE.herciosRapido, ENSEMBLE.recorridoRapido]]) {
        const lfo = contexto.createOscillator();
        lfo.setPeriodicWave(senoConFase(contexto, fase));
        lfo.frequency.value = hercios;
        const recorrido = contexto.createGain();
        recorrido.gain.value = hondura;
        lfo.connect(recorrido);
        recorrido.connect(retardo.delayTime);
        lfo.start();
        osciladores.push(lfo);
      }
      entradaSeca.connect(retardo);
      const [aLaIzquierda, aLaDerecha] = reparto[linea];
      if (aLaIzquierda) { const nivel = contexto.createGain(); nivel.gain.value = aLaIzquierda; retardo.connect(nivel); nivel.connect(juntador, 0, 0); }
      if (aLaDerecha) { const nivel = contexto.createGain(); nivel.gain.value = aLaDerecha; retardo.connect(nivel); nivel.connect(juntador, 0, 1); }
    }
    const oscurecer = contexto.createBiquadFilter();
    oscurecer.type = 'lowpass'; oscurecer.frequency.value = PASO_BAJO_DEL_BBD_HZ; oscurecer.Q.value = 0.5;
    juntador.connect(oscurecer);
    return { salida: oscurecer, osciladores };
  }

  function construirEtapa(contexto, entrada) {
    const humedo = contexto.createGain();
    humedo.gain.value = 0;
    // Un nodo de entrada propio: al soltar se desconecta ESTE del fader y no se toca nada del canal.
    const toma = contexto.createGain();
    entrada.canal.fader.connect(toma);
    const juno = montarJuno(contexto, toma);
    const ensemble = montarEnsemble(contexto, toma);
    const nivelDeJuno = contexto.createGain(); nivelDeJuno.gain.value = 0;
    const nivelDeEnsemble = contexto.createGain(); nivelDeEnsemble.gain.value = 0;
    juno.salida.connect(nivelDeJuno); ensemble.salida.connect(nivelDeEnsemble);
    nivelDeJuno.connect(humedo); nivelDeEnsemble.connect(humedo);
    return { toma, humedo, juno, ensemble, nivelDeJuno, nivelDeEnsemble, conectada: false, temporizador: null };
  }

  // LA ETAPA DE UN CANAL QUE YA NO EXISTE SE DESMONTA ENTERA (2026-12-09, revisión de fugas): soltar solo el húmedo
  // dejaba sus siete LFO (Juno y ensemble) arrancados para siempre y la toma colgada del fader viejo; con cada
  // reconstrucción del ampli de la rítmica (cambio de género) quedaba otra. Ese canal ya no suena: se para en el acto.
  function desmontarEtapa(entrada) {
    const etapa = entrada && entrada.etapa;
    if (!etapa) return;
    entrada.etapa = null;
    if (etapa.temporizador) { clearTimeout(etapa.temporizador); etapa.temporizador = null; }
    for (const oscilador of [...(etapa.juno.osciladores || []), ...(etapa.ensemble.osciladores || [])]) {
      try { oscilador.stop(); } catch (error) { window.RedDeFallos?.avisar(error, 'coro de máquina: ya parado'); }
    }
    for (const nodo of [etapa.toma, etapa.humedo]) {
      try { nodo.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'coro de máquina: noop'); }
    }
  }

  function aplicar(contexto, entrada, modo, inmediato) {
    if (modo === entrada.modo) return;
    entrada.modo = modo;
    const cuando = inmediato ? contexto.currentTime : (window.RejillaDelCompas?.instante(contexto) ?? contexto.currentTime);
    try {
      if (!modo) {
        if (!entrada.etapa) return;
        const etapa = entrada.etapa;
        etapa.humedo.gain.setTargetAtTime(0, cuando, CRUCE_S / 3);
        if (esOffline(contexto) || etapa.temporizador) return;
        etapa.temporizador = setTimeout(() => {
          etapa.temporizador = null;
          if (entrada.modo || !etapa.conectada) return;
          try { etapa.humedo.disconnect(entrada.canal.destino); etapa.conectada = false; } catch (error) { window.RedDeFallos?.avisar(error, 'coro de máquina: soltar'); }
        }, SUELTA_MS);
        return;
      }
      if (!entrada.etapa) entrada.etapa = construirEtapa(contexto, entrada);
      const etapa = entrada.etapa;
      if (etapa.temporizador) { clearTimeout(etapa.temporizador); etapa.temporizador = null; }
      if (!etapa.conectada) { etapa.humedo.connect(entrada.canal.destino); etapa.conectada = true; }
      const esEnsemble = modo === 'ensemble';
      etapa.nivelDeJuno.gain.setTargetAtTime(esEnsemble ? 0 : (modo === 'dimension' ? HUMEDO_DEL_DIMENSION : modo === 'coro-de-ampli' ? HUMEDO_DEL_AMPLI : HUMEDO_DE_JUNO), cuando, CRUCE_S / 3);
      etapa.nivelDeEnsemble.gain.setTargetAtTime(esEnsemble ? ENSEMBLE.humedo : 0, cuando, CRUCE_S / 3);
      if (!esEnsemble) {
        const boton = MODOS_DE_JUNO[modo];
        etapa.juno.lfo.frequency.setTargetAtTime(boton.hercios, cuando, CRUCE_S / 3);
        etapa.juno.recorrido.gain.setTargetAtTime(boton.recorrido, cuando, CRUCE_S / 3);
        etapa.juno.retardo.delayTime.setTargetAtTime(boton.centro, cuando, CRUCE_S / 3);
        etapa.juno.pasoAlto.frequency.setTargetAtTime(boton.pasoAlto || 20, cuando, CRUCE_S / 3);
      }
      etapa.humedo.gain.setTargetAtTime(1, cuando, CRUCE_S / 3);
    } catch (error) { window.RedDeFallos?.avisar(error, 'coro de máquina: cruzar a ' + (modo || 'seco')); }
  }

  /** trigger-one-shot, al crear el canal de una pista melódica (`canal.fader`, `canal.destino`). */
  function montar(contexto, pista, canal, claveDelAmpli) {
    if (!contexto || !canal || !canal.fader || !canal.destino) return;
    let canales = canalesPorContexto.get(contexto);
    if (!canales) { canales = new Map(); canalesPorContexto.set(contexto, canales); }
    const entrada = { pista: String(pista || '').toLowerCase(), canal, modo: null, etapa: null };
    // LA ENTRADA SE GUARDA POR CANAL (2026-12-09): una pista tiene un canal por ruta de salida y los dos viven
    // (trigger-one-shot los reutiliza); por nombre, el segundo pisaba al primero. Solo el ampli va por nombre: al
    // reconstruirse (cambio de pantalla) el viejo no vuelve, y su etapa se suelta.
    const clave = claveDelAmpli || canal;
    const anterior = canales.get(clave);
    if (anterior && anterior.canal.fader !== canal.fader) {
      aplicar(contexto, anterior, null, true);
      // Tras el fundido del húmedo (aplicar a seco); offline, en el acto.
      if (esOffline(contexto)) desmontarEtapa(anterior); else setTimeout(() => desmontarEtapa(anterior), SUELTA_MS + 100);
    }
    canales.set(clave, entrada);
    // Ya, sin esperar al compás: un render por trozos crea los canales a mitad de canción.
    const { cara, genero, nombreDeLaCara } = caraActual();
    aplicar(contexto, entrada, modoParaLaPista(entrada.pista, cara, genero, nombreDeLaCara), true);
  }

  /**
   * La guitarra no tiene canal de pista: sus voces van al ampli compartido y el ampli sale directo a la suma
   * (trigger-one-shot, getSharedGuitarVoiceAmp). El coro se cuelga de la SALIDA del ampli, como el del ampli de verdad.
   */
  function montarTrasElAmpli(contexto, pista, ampli, destino) {
    if (!contexto || !ampli || !destino || !PISTAS_DE_GUITARRA_RITMICA.test(String(pista || '').toLowerCase())) return;
    const salidaDelAmpli = (ampli.nodes || []).find((nodo) => nodo && nodo.__ngmRolAmp === 'post');
    if (salidaDelAmpli) montar(contexto, pista, { fader: salidaDelAmpli, destino, dormido: false }, 'ampli:' + String(pista || '').toLowerCase());
  }

  /** Por compás desde run-bar: cada canal del contexto vivo cruza a lo que le toca. */
  function actualizarPorCompas() {
    const contexto = window.audioCtx;
    const canales = contexto && canalesPorContexto.get(contexto);
    if (!canales || !canales.size) return;
    const { cara, genero, nombreDeLaCara } = caraActual();
    for (const entrada of canales.values()) {
      // Canal dormido = sin notas: el coro también descansa.
      const modo = entrada.canal.dormido ? null : modoParaLaPista(entrada.pista, cara, genero, nombreDeLaCara);
      aplicar(contexto, entrada, modo, false);
    }
  }

  /** Para las sondas: pista → modo en el contexto vivo. */
  function estado() {
    const canales = window.audioCtx && canalesPorContexto.get(window.audioCtx);
    if (!canales) return {};
    // Con dos canales en una pista, cuenta el que suena (el dormido va primero y el despierto lo pisa).
    const entradas = [...canales.values()].sort((una, otra) => Number(!!otra.canal.dormido) - Number(!!una.canal.dormido));
    return Object.fromEntries(entradas.map((entrada) => [entrada.pista, entrada.modo || 'seco']));
  }

  window.CoroDeMaquina = Object.freeze({ montar, montarTrasElAmpli, actualizarPorCompas, estado, modoParaLaPista, PRESETS });
})();
