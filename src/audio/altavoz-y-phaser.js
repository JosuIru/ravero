/**
 * ALTAVOZ GIRATORIO Y PHASER — dos efectos de época, por pista (2026-11-23)
 * ===========================================================================
 * El usuario: «¿en cuanto a sonidos para Ravero?… dales a todo». Dos movimientos que definen un instrumento y que el
 * motor no tenía:
 *
 *   · EL LESLIE. El órgano de verdad no sale por un altavoz quieto: sale por una bocina que gira arriba (los agudos) y
 *     un tambor que gira abajo (los graves), y eso es a la vez vibrato (Doppler), trémolo (la bocina apunta y deja de
 *     apuntar) y movimiento de lado a lado (dos micrófonos). Tiene DOS velocidades, coral (~0,8 Hz) y trémolo
 *     (~6,7 Hz), y el gesto que se reconoce es el CAMBIO: la bocina, ligera, acelera en un segundo y el tambor, pesado,
 *     en tres. Aquí: coral en estrofa e intro, trémolo en el estribillo, el pico y el solo. Va en toda pista con banco
 *     `organ` (el órgano eléctrico; los de tubos no llevaban Leslie). El temblor de tono por nota que ya tenía el
 *     órgano sintetizado (trigger-one-shot, ORGAN_LESLIE) se queda: son 9 cents, y el altavoz va encima.
 *   · EL PHASER DE LOS SETENTA. Cuatro etapas pasa-todo que un LFO lento barre, mezcladas con el seco: dos muescas
 *     que suben y bajan por el espectro, el «remolino» del piano eléctrico del funk y del soul y de las cuerdas de
 *     máquina del disco. En los Rhodes, pianos eléctricos, clavinet y cuerdas de máquina de funk, soul y disco, y en
 *     los sintes de pad y arpegio de synthwave:carpenter (el barrido lento de las bandas sonoras de terror).
 *
 * MEZCLA SIN SUBIR EL NIVEL. La vía seca del canal no se toca (fader → destino), y aun así el efecto tiene que
 * SUSTITUIRLA en parte (un Leslie sumado encima sería un coro). Por eso el húmedo es `k · (efecto(x) − x)`: sumado al
 * seco da `(1 − k)·x + k·efecto(x)`, una mezcla de verdad con una sola ganancia que mover (k). La resta es exacta
 * porque el seco llega al destino como x (el estéreo por fuente añade su lado S, que se cancela en mono y no se toca).
 * El phaser al 50 % no sube el nivel (las crestas suman 1, las muescas se hunden); el Leslie, trémolo alrededor de 1.
 *
 * Como el coro de máquina: en paralelo, nace DESCONECTADO (fuera de su sitio no existe para el hilo de audio), entra
 * con un cruce y se suelta a los 4 s de salir. trigger-one-shot llama a `montar`; run-bar, a `actualizarPorCompas`.
 * Namespace: window.AltavozYPhaser.
 */
(function () {
  'use strict';

  // ── EL LESLIE ──────────────────────────────────────────────────────────────────────────────────────────────────
  const BANCOS_CON_LESLIE = /^organ$/;
  // Hercios de cada rotor y cuánto tarda en llegar (la constante de tiempo: ~3τ para estar ahí).
  const BOCINA = { coral: 0.83, tremolo: 6.7, inercia: 0.33, corte: 800, retardo: 0.0012, doppler: 0.00025, tremoloDeAmplitud: 0.32 };
  const TAMBOR = { coral: 0.68, tremolo: 5.9, inercia: 1.05, corte: 800, retardo: 0.001, doppler: 0.0001, tremoloDeAmplitud: 0.2 };
  // Los dos micrófonos, a 90° alrededor del mueble: lo que en uno es la bocina de frente, en el otro es de lado.
  const FASE_DEL_MICRO = [0, Math.PI / 2];
  const MEZCLA_DEL_LESLIE = 0.85;
  // Fases en las que el organista pisa el pedal rápido.
  const FASES_RAPIDAS = /(peak|drop|chorus|estribillo|solo|climax|clímax|shout|final)/;

  // ── EL PHASER ──────────────────────────────────────────────────────────────────────────────────────────────────
  const ETAPAS_DEL_PHASER = 4;
  const CENTRO_DEL_PHASER_HZ = 900;
  const RECORRIDO_DEL_PHASER_HZ = 650;   // 250..1550 Hz: las muescas pasean por los medios, donde vive el piano eléctrico
  const MEZCLA_DEL_PHASER = 0.5;
  const BANCOS_CON_PHASER = /^(rhodes|rhodes-nocturno|epiano-pianet|epiano-cp80|fm-epiano|clavinet|cuerdas-de-maquina)$/;
  // Hercios del barrido por género: el funk lo mueve más deprisa, el disco lo deja flotar.
  const PHASER_POR_GENERO = { funk: 0.5, soul: 0.3, disco: 0.25 };
  // Caras donde el phaser va en los SINTES de pad y arpegio (no en sus pianos).
  const PHASER_DE_SINTE_POR_CARA = { 'synthwave:carpenter': 0.14 };
  const PISTAS_DE_SINTE = /(pad|arp|chord|stab)/;
  // NO EN TODAS LAS CANCIONES (memoria «gestos que salen en todas», 11-17): un remolino que suena en cada Rhodes de
  // cada funk deja de ser color y se vuelve muletilla. Se sortea por canción (la semilla del reroll).
  const CANCIONES_CON_PHASER = 0.55;
  const BANCOS_ACUSTICOS = /(piano|guitar|violin|cello|viola|strings-ensemble|harp|flute|brass|trumpet|horn|sax|marimba|kalimba|organ|voz-)/;

  const CRUCE_S = 0.5;
  const SUELTA_MS = 4000;
  const canalesPorContexto = new WeakMap();   // contexto → Map(pista → entrada)

  const esOffline = (contexto) => typeof contexto.startRendering === 'function';

  function caraActual() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return { genero, cara: receta && receta.name ? genero + ':' + String(receta.name).toLowerCase() : '' };
  }
  const bancoDeLaPista = (pista) => String((window.state?.channels && window.state.channels[pista] && window.state.channels[pista].instrument) || '').toLowerCase();

  /** Qué le toca a esta pista: {efecto:'leslie'} · {efecto:'phaser', hercios} · null. */
  /** ¿Esta canción lo lleva? La misma respuesta toda la canción (autoComposerSongCounter) y otra en la siguiente. */
  function salePorCancion(sal, probabilidad) {
    const cancion = Number(window.state?.autoComposerSongCounter) || 0;
    const mezcla = (Math.imul(cancion + 1, 2654435761) ^ Math.imul(sal, 40503)) >>> 0;
    return ((Math.imul(mezcla ^ (mezcla >>> 15), 2246822519) >>> 0) / 4294967296) < probabilidad;
  }

  // EL TRATAMIENTO DE LA CANCIÓN (2026-12-18). El usuario, sobre los electrónicos: «son sonidos guapos, pero siempre son
  // los mismos… con efectos se podía conseguir mucha más variación». Los efectos ya estaban (este phaser, el coro de
  // máquina, el eco a tempo), pero atados a una cara o a un género: el mismo supersaw salía igual en cada canción. Ahora
  // cada canción de un género electrónico saca UNA carta de producción para sus sintes, de la canción entera, como quien
  // decide en el estudio «este tema va con phaser»:
  //   seco · phaser (remolino en pads, acordes, stabs, arpegios y solista) · coro (los acompañamientos se abren de lado
  //   a lado) · eco (solista y secuencias dejan rastro a tempo) · phaser+eco
  // Sale de una BOLSA de cinco canciones por género (salen las cinco antes de repetir, y una de ellas es seca: sin la
  // canción limpia las otras no se notan). El dueño del sorteo es este módulo; el coro de máquina y el eco de club
  // preguntan aquí. No toca lo que una cara ya tiene decidido (el phaser de carpenter, las Juno, el eco del trance).
  // Para oír una carta sin esperar al sorteo: AltavozYPhaser.forzarTratamiento('phaser' | 'coro' | 'eco' | 'phaser+eco' | 'seco'); sin argumento vuelve al sorteo.
  // Los géneros donde el sonido ES sintetizador (la misma familia que el movimiento de filtro de trigger-one-shot), con
  // `dnb` y `electro`. Sin raggamuffin a propósito: allí el eco es del sound system y lo lleva el técnico de dub.
  const GENEROS_CON_TRATAMIENTO = /^(house|deephouse|techhouse|techno|minimal|acid|trance|psytrance|goa|edm|hardtechno|industrial|dark|gabber|hardcore|drumandbass|dnb|electro|jungle|dubstep|breakbeat|synthwave|orbita)$/;
  const TRATAMIENTOS = ['seco', 'phaser', 'coro', 'eco', 'phaser+eco'];
  // El remolino va despacio donde el género es hondo u oscuro (se oye como un filtro que respira) y más vivo en el resto.
  const GENEROS_DE_PHASER_LENTO = /^(deephouse|techno|minimal|industrial|dark|dubstep|hardtechno|orbita)$/;
  const PISTAS_CON_PHASER_DE_LA_CANCION = /(pad|arp|chord|stab|lead|instrument|keys)/;
  let tratamientoForzado = null;
  function forzarTratamiento(carta) { tratamientoForzado = TRATAMIENTOS.includes(carta) ? carta : null; return tratamientoForzado; }
  // ÓRBITA TAMBIÉN (12-18, «¿el género órbita?… dale»): no es un género real —el estado dice `ingravidez` con la
  // bandera del modo—, así que se pregunta por el modo, como hace el carácter de síntesis. Es la que más gasta del
  // hilo de audio: en un equipo modesto (donde ya arranca sin convolución) va siempre seca.
  function generoDelTratamiento(genero) {
    if (genero !== 'ingravidez' && genero !== 'orbita') return genero;
    const enOrbita = genero === 'orbita' || (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode());
    return enOrbita && window.OrbitaVacio?.enEquipoModesto?.() !== true ? 'orbita' : 'ingravidez';
  }
  function tratamientoDeLaCancion(generoDelEstado = String(window.state?.autoComposerGenre || '').toLowerCase()) {
    const genero = generoDelTratamiento(String(generoDelEstado || '').toLowerCase());
    if (!GENEROS_CON_TRATAMIENTO.test(genero)) return 'seco';
    if (tratamientoForzado) return tratamientoForzado;
    const cancion = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    const tanda = Math.floor(cancion / TRATAMIENTOS.length);
    // Baraja de la tanda (Fisher-Yates con un dado determinista por género y tanda): ?n= suena igual.
    let dado = (Math.imul(tanda + 1, 2654435761) ^ 0x9e3779b9) >>> 0;
    for (let indice = 0; indice < genero.length; indice += 1) dado = Math.imul(dado ^ genero.charCodeAt(indice), 16777619) >>> 0;
    const bolsa = TRATAMIENTOS.slice();
    for (let ultima = bolsa.length - 1; ultima > 0; ultima -= 1) {
      dado = (Math.imul(dado ^ (dado >>> 15), 2246822519) + 0x6d2b79f5) >>> 0;
      const elegida = dado % (ultima + 1);
      [bolsa[ultima], bolsa[elegida]] = [bolsa[elegida], bolsa[ultima]];
    }
    return bolsa[cancion % TRATAMIENTOS.length];
  }
  /** ¿La carta de esta canción lleva este efecto? Por piezas enteras: «seco» contiene las letras de «eco» y no lo lleva. */
  const laCancionLleva = (efecto, genero) => tratamientoDeLaCancion(genero).split('+').includes(efecto);
  const esBancoDeMuestras = (banco) => Object.prototype.hasOwnProperty.call(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}, banco);

  function modoParaLaPista(pista, cara, genero) {
    const banco = bancoDeLaPista(String(pista || '').toLowerCase());
    if (BANCOS_CON_LESLIE.test(banco)) return { efecto: 'leslie' };
    if (BANCOS_CON_PHASER.test(banco) && PHASER_POR_GENERO[genero] && salePorCancion(7, CANCIONES_CON_PHASER)) return { efecto: 'phaser', hercios: PHASER_POR_GENERO[genero] };
    if (PHASER_DE_SINTE_POR_CARA[cara] && salePorCancion(7, CANCIONES_CON_PHASER) && PISTAS_DE_SINTE.test(String(pista || '').toLowerCase()) && banco && !BANCOS_ACUSTICOS.test(banco)) {
      return { efecto: 'phaser', hercios: PHASER_DE_SINTE_POR_CARA[cara] };
    }
    // La carta de la canción: los sintes (y los pianos eléctricos, que es su efecto de siempre); nunca el bajo, ni una
    // guitarra, una cuerda o un viento grabados.
    if (laCancionLleva('phaser', genero) && PISTAS_CON_PHASER_DE_LA_CANCION.test(String(pista || '').toLowerCase())
      && !/bass|sub/.test(String(pista || '').toLowerCase()) && banco && !BANCOS_ACUSTICOS.test(banco) && (!esBancoDeMuestras(banco) || BANCOS_CON_PHASER.test(banco))) {
      return { efecto: 'phaser', hercios: GENEROS_DE_PHASER_LENTO.test(generoDelTratamiento(genero)) ? 0.11 : 0.3 };
    }
    return null;
  }

  function velocidadDelLeslie() {
    return FASES_RAPIDAS.test(String(window.state?.autoComposerMacroPhase || '').toLowerCase()) ? 'tremolo' : 'coral';
  }

  function senoConFase(contexto, fase) {
    return contexto.createPeriodicWave(new Float32Array([0, Math.sin(fase)]), new Float32Array([0, Math.cos(fase)]), { disableNormalization: true });
  }

  /** Un rotor: su banda, y por cada micrófono un retardo que se mece (Doppler) y una ganancia que late (trémolo). */
  function montarRotor(contexto, toma, rotor, tipoDeFiltro, juntador) {
    const banda = contexto.createBiquadFilter();
    banda.type = tipoDeFiltro; banda.frequency.value = rotor.corte; banda.Q.value = 0.6;
    toma.connect(banda);
    const osciladores = [];
    FASE_DEL_MICRO.forEach((fase, lado) => {
      const lfo = contexto.createOscillator();
      lfo.setPeriodicWave(senoConFase(contexto, fase));
      lfo.frequency.value = rotor.coral;
      const retardo = contexto.createDelay(0.01);
      retardo.delayTime.value = rotor.retardo;
      const doppler = contexto.createGain(); doppler.gain.value = rotor.doppler;
      const latido = contexto.createGain(); latido.gain.value = 1;
      const hondura = contexto.createGain(); hondura.gain.value = rotor.tremoloDeAmplitud;
      lfo.connect(doppler); doppler.connect(retardo.delayTime);
      lfo.connect(hondura); hondura.connect(latido.gain);
      banda.connect(retardo); retardo.connect(latido); latido.connect(juntador, 0, lado);
      lfo.start();
      osciladores.push(lfo);
    });
    return { osciladores, rotor };
  }

  function montarLeslie(contexto, toma, suma) {
    const juntador = contexto.createChannelMerger(2);
    const rotores = [montarRotor(contexto, toma, BOCINA, 'highpass', juntador), montarRotor(contexto, toma, TAMBOR, 'lowpass', juntador)];
    juntador.connect(suma);
    return { rotores, velocidad: 'coral' };
  }

  function montarPhaser(contexto, toma, suma) {
    const lfo = contexto.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.value = 0.3;
    const recorrido = contexto.createGain(); recorrido.gain.value = RECORRIDO_DEL_PHASER_HZ;
    lfo.connect(recorrido);
    let anterior = toma;
    for (let etapa = 0; etapa < ETAPAS_DEL_PHASER; etapa += 1) {
      const pasaTodo = contexto.createBiquadFilter();
      pasaTodo.type = 'allpass'; pasaTodo.frequency.value = CENTRO_DEL_PHASER_HZ; pasaTodo.Q.value = 0.6;
      recorrido.connect(pasaTodo.frequency);
      anterior.connect(pasaTodo);
      anterior = pasaTodo;
    }
    anterior.connect(suma);
    lfo.start();
    return { lfo };
  }

  /** La etapa de una pista: la toma del fader, su resta (−x) y la mezcla k, con el efecto que toque dentro. */
  function construirEtapa(contexto, entrada, efecto) {
    const toma = contexto.createGain();
    entrada.canal.fader.connect(toma);
    const suma = contexto.createGain();
    suma.channelCount = 2; suma.channelCountMode = 'explicit'; suma.channelInterpretation = 'speakers';
    const resta = contexto.createGain(); resta.gain.value = -1;
    toma.connect(resta); resta.connect(suma);
    const mezcla = contexto.createGain(); mezcla.gain.value = 0;
    suma.connect(mezcla);
    const etapa = { efecto, toma, mezcla, conectada: false, temporizador: null };
    if (efecto === 'leslie') etapa.leslie = montarLeslie(contexto, toma, suma);
    else etapa.phaser = montarPhaser(contexto, toma, suma);
    return etapa;
  }

  function soltarEtapa(contexto, entrada, cuando) {
    const etapa = entrada.etapa;
    if (!etapa) return;
    etapa.mezcla.gain.setTargetAtTime(0, cuando, CRUCE_S / 3);
    if (esOffline(contexto) || etapa.temporizador) return;
    etapa.temporizador = setTimeout(() => {
      etapa.temporizador = null;
      if (entrada.modo && entrada.modo.efecto === etapa.efecto) return;
      try { if (etapa.conectada) { etapa.mezcla.disconnect(entrada.canal.destino); etapa.conectada = false; } } catch (error) { window.RedDeFallos?.avisar(error, 'altavoz y phaser: soltar'); }
    }, SUELTA_MS);
  }

  // LA ETAPA QUE NO VA A VOLVER SE DESMONTA ENTERA (2026-12-09, revisión de fugas). Al cambiar de efecto en la misma
  // pista (Leslie ↔ phaser) o al montarse otra vez la pista con otro canal, la vieja solo soltaba la mezcla: sus LFO
  // (2 del Leslie, 1 del phaser) seguían arrancados y la toma colgada del fader, una más por cambio. Tras el fundido
  // de la mezcla (soltarEtapa), se paran y se sueltan; offline, en el acto.
  function desmontarEtapa(contexto, etapa, cuando) {
    if (!etapa) return;
    try { etapa.mezcla.gain.setTargetAtTime(0, cuando, CRUCE_S / 3); } catch (error) { window.RedDeFallos?.avisar(error, 'altavoz y phaser: fundir'); }
    if (etapa.temporizador) { clearTimeout(etapa.temporizador); etapa.temporizador = null; }
    const fuera = () => {
      const osciladores = etapa.leslie ? etapa.leslie.rotores.flatMap((rotor) => rotor.osciladores) : (etapa.phaser ? [etapa.phaser.lfo] : []);
      for (const oscilador of osciladores) { try { oscilador.stop(); } catch (error) { window.RedDeFallos?.avisar(error, 'altavoz y phaser: ya parado'); } }
      for (const nodo of [etapa.toma, etapa.mezcla]) { try { nodo.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'altavoz y phaser: noop'); } }
      etapa.conectada = false;
    };
    if (esOffline(contexto)) fuera(); else setTimeout(fuera, SUELTA_MS);
  }

  function ponerVelocidad(etapa, velocidad, cuando) {
    const leslie = etapa.leslie;
    if (!leslie || leslie.velocidad === velocidad) return;
    leslie.velocidad = velocidad;
    for (const { osciladores, rotor } of leslie.rotores) {
      for (const lfo of osciladores) lfo.frequency.setTargetAtTime(rotor[velocidad], cuando, rotor.inercia);
    }
  }

  function aplicar(contexto, entrada, modo, inmediato) {
    const cuando = inmediato ? contexto.currentTime : (window.RejillaDelCompas?.instante(contexto) ?? contexto.currentTime);
    const mismo = (modo && entrada.modo && modo.efecto === entrada.modo.efecto && modo.hercios === entrada.modo.hercios);
    try {
      if (!modo) {
        if (entrada.modo) soltarEtapa(contexto, entrada, cuando);
        entrada.modo = null;
        return;
      }
      if (!mismo) {
        // Otro efecto en la misma pista (un banco que cambia): fuera la etapa vieja y una nueva.
        if (entrada.etapa && entrada.etapa.efecto !== modo.efecto) { desmontarEtapa(contexto, entrada.etapa, cuando); entrada.etapa = null; }
        if (!entrada.etapa) entrada.etapa = construirEtapa(contexto, entrada, modo.efecto);
        const etapa = entrada.etapa;
        if (etapa.temporizador) { clearTimeout(etapa.temporizador); etapa.temporizador = null; }
        if (!etapa.conectada) { etapa.mezcla.connect(entrada.canal.destino); etapa.conectada = true; }
        if (etapa.phaser) etapa.phaser.lfo.frequency.setTargetAtTime(modo.hercios, cuando, CRUCE_S / 3);
        etapa.mezcla.gain.setTargetAtTime(modo.efecto === 'leslie' ? MEZCLA_DEL_LESLIE : MEZCLA_DEL_PHASER, cuando, CRUCE_S / 3);
        entrada.modo = modo;
      }
      if (modo.efecto === 'leslie') ponerVelocidad(entrada.etapa, velocidadDelLeslie(), cuando);
    } catch (error) { window.RedDeFallos?.avisar(error, 'altavoz y phaser: cruzar a ' + (modo ? modo.efecto : 'seco')); }
  }

  /**
   * trigger-one-shot, al crear el canal de una pista melódica (`canal.fader`, `canal.destino`). Mismo cuerpo que el
   * `montar` del coro de máquina a propósito (baseline de check:cuerposgemelos): cada módulo lleva su registro de canales
   * y ninguno depende del otro.
   */
  function montar(contexto, pista, canal) {
    if (!contexto || !canal || !canal.fader || !canal.destino) return;
    let canales = canalesPorContexto.get(contexto);
    if (!canales) { canales = new Map(); canalesPorContexto.set(contexto, canales); }
    const entrada = { pista: String(pista || '').toLowerCase(), canal, modo: null, etapa: null };
    // LA ENTRADA SE GUARDA POR CANAL, NO POR PISTA (2026-12-09): una pista tiene un canal por ruta de salida
    // (trigger-one-shot, clave pista→destino) y los dos viven; por nombre, el segundo pisaba al primero y la etapa
    // del primero se quedaba con su último efecto para siempre, sin que el compás la volviera a mirar.
    canales.set(canal, entrada);
    const { cara, genero } = caraActual();
    aplicar(contexto, entrada, modoParaLaPista(entrada.pista, cara, genero), true);
  }

  /** Por compás desde run-bar: cada canal cruza a lo que le toca, y el Leslie cambia de velocidad con la sección. */
  function actualizarPorCompas() {
    const contexto = window.audioCtx;
    const canales = contexto && canalesPorContexto.get(contexto);
    if (!canales || !canales.size) return;
    const { cara, genero } = caraActual();
    for (const entrada of canales.values()) aplicar(contexto, entrada, entrada.canal.dormido ? null : modoParaLaPista(entrada.pista, cara, genero), false);
  }

  /** Para las sondas: pista → 'leslie:coral' · 'leslie:tremolo' · 'phaser' · 'seco'. */
  function estado() {
    const canales = window.audioCtx && canalesPorContexto.get(window.audioCtx);
    if (!canales) return {};
    // Con dos canales en una pista, cuenta el que suena (el dormido va primero y el despierto lo pisa).
    const entradas = [...canales.values()].sort((una, otra) => Number(!!otra.canal.dormido) - Number(!!una.canal.dormido));
    return Object.fromEntries(entradas.map((entrada) => [entrada.pista, !entrada.modo ? 'seco'
      : entrada.modo.efecto === 'leslie' ? 'leslie:' + entrada.etapa.leslie.velocidad : 'phaser']));
  }

  window.AltavozYPhaser = Object.freeze({ montar, actualizarPorCompas, estado, modoParaLaPista, salePorCancion, tratamientoDeLaCancion, laCancionLleva, forzarTratamiento });
})();
