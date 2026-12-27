/**
 * EFECTOS DE PRODUCCIÓN — jugar con los efectos de las pistas, no solo con las notas.
 * ============================================================================
 * Un productor de electrónica dedica la mitad del trabajo a MOVER los efectos: el filtro
 * que barre en el build, el gate que trocea el pad, el eco que se lanza en la última nota
 * de la frase. El motor tenía 17 de los 22 efectos habituales implementados, pero faltaban
 * justo tres de los más reconocibles — y un efecto que existe pero que nadie automatiza no
 * se oye: suena igual que no tenerlo.
 *
 *  · TRANCE GATE — trocea una voz sostenida en corcheas o semicorcheas. Es LA seña del
 *    trance y del EDM: convierte un pad plano en un motor rítmico. Se hace sobre el
 *    sidechainGain del canal, que ya existe en el grafo y está pensado para justo esto
 *    (automatizar ganancia al ritmo), así que no hay que recablear nada.
 *  · DELAY THROW — el eco lanzado: se sube el envío a delay UNA nota y se vuelve a bajar,
 *    de modo que esa nota concreta se va en ecos mientras el resto sigue seco. Es el gesto
 *    de house/tech house/dub al cerrar una frase.
 *  · NOISE SWEEP — barrido de ruido con el filtro abriéndose, para builds. Los risers que
 *    ya había son tonales; esto es el siseo que crece, que es otra cosa y va con ellos.
 *
 * Todo se programa contra el reloj del CONTEXTO (no del de pared) y se restaura solo, así
 * que funciona igual en directo y en el render offline de la radio.
 *
 * Knobs: window.PRODUCTION_FX = false · PROD_FX_GATE / _THROW / _SWEEP = false ·
 *        PROD_FX_GAIN (0..2)
 */
(function () {
  'use strict';

  // SOLTAR UN NODO DEL GRAFO, que es lo que cerró las fugas del 2026-09-15.
  // `disconnect()` sobre un nodo ya suelto LANZA, y aquí pasa continuamente: `onended` corre
  // después de que la cadena se haya soltado por otra vía, o dos veces por el mismo nodo
  // compartido. Eso NO es un fallo, así que no va a la RedDeFallos — pintaría al usuario una
  // franja de error por una limpieza normal. Pero tampoco puede seguir siendo un `catch {}`
  // suelto repetido en media docena de sitios: aquí el error se cuenta, y el contador se lee
  // desde consola con window.__productionFxTablas.nodosYaSueltos() si algún día hay que averiguar
  // si el grafo se está soltando por donde creemos.
  let nodosYaSueltos = 0;
  function soltarNodos(...nodos) {
    for (const nodo of nodos) {
      if (!nodo) continue;
      try { nodo.disconnect(); } catch (e) { nodosYaSueltos += 1; }
    }
  }

  // Qué género usa qué gesto, y en qué fase. Nada de "todos los efectos en todos": el gate
  // es de trance/EDM, el throw es de house. Repartidos así se reconocen; puestos en todos
  // se convierten en un efecto de demo.
  const GATE = {
    trance: { pistas: ['pad', 'strings'], division: 4, fases: /(build|peak|drop)/ },
    edm: { pistas: ['pad', 'chords'], division: 4, fases: /(build|drop)/ },
    psytrance: { pistas: ['pad'], division: 2, fases: /(build|groove|peak)/ },
    goa: { pistas: ['pad'], division: 2, fases: /(build|peak)/ },
    techno: { pistas: ['pad'], division: 4, fases: /(build)/ },
    house: { pistas: ['chords'], division: 4, fases: /(build)/ },
  };
  const THROW = {
    house: ['chords', 'instrument'], deephouse: ['chords'], techhouse: ['instrument'],
    dubstep: ['instrument'], reggae: ['keys'], dub: ['keys'],
    // TECHNO A PALMADA Y CHARLES (2026-10-08): 'instrument' es canal melódico y no tiene postDelaySend, así que
    // su throw no sonaba nunca. Palmada y charles sí lo tienen, y el eco de la palmada al cerrar frase es el
    // throw de techno de toda la vida. + hardtechno e industrial, que no tenían fila. PENDIENTE OÍR.
    techno: ['clap', 'hihat'], hardtechno: ['clap'], industrial: ['clap', 'hihat'],
    // Cultura soundsystem (2026-08-14): el throw de canal les pertenece de nacimiento —
    // complementa a los ecos ESCRITOS del skank/toasting (refresh) con el lanzamiento
    // real de la cola del canal al delay.
    raggamuffin: ['chords', 'lead'], asiandub: ['chords'],
    // Fusión (electro-funk) y la electrónica que cierra frases con eco (2026-09-01,
    // dirección del usuario: estos gestos también "donde corresponda").
    fusion: ['chords', 'keys'], edm: ['chords'], breakbeat: ['instrument'],
  };
  const SWEEP = /^(trance|edm|house|techno|techhouse|deephouse|psytrance|goa|drumandbass|dubstep|breakbeat|fusion)$/;

  // MODULACIÓN POR GÉNERO (fase 2, 2026-09-01 — oído del usuario: "el ragga que yo he
  // escuchado te hace VOLAR con sus efectos"). Chorus/flanger/tremolo existían como nodos
  // sueltos pero el sistema que los repartía por género (garageband) escribe estado con 0
  // lectores desde siempre: un efecto que nadie automatiza suena igual que no tenerlo.
  // Esto es un ESTADO por fase (se engancha al entrar en la fase y se suelta al salir),
  // no un gesto de un compás — por eso no pasa por el director de FX. El inserto vive en
  // el canal melódico por pista (trigger-one-shot, `canal.mod`, wet 0 = transparente).
  // Mismo criterio que GATE/THROW: repartido se reconoce, en todos es efecto de demo.
  // Knob: PROD_FX_MOD (inlineado el 2026-10-16: siempre activo) = false · la ganancia global PROD_FX_GAIN también escala el wet.
  const MODULACION = {
    raggamuffin: { pistas: ['chords', 'keys'], tipo: 'flanger', fases: /(groove|build|peak)/ },
    reggae:      { pistas: ['keys'],           tipo: 'chorus',  fases: /(groove|peak)/ },
    asiandub:    { pistas: ['chords', 'keys'], tipo: 'chorus',  fases: /(groove|break|peak)/ },
    jungle:      { pistas: ['chords'],         tipo: 'flanger', fases: /(build|peak)/ },
    synthwave:   { pistas: ['pad', 'lead'],    tipo: 'chorus',  fases: /(groove|build|peak)/ },
    psytrance:   { pistas: ['pad'],            tipo: 'flanger', fases: /(build|peak)/ },
    // GOA: LAS SECUENCIAS GIRAN (2026-10-14). El flanger estaba en el pad, que desde la tanda 1 de goa calla en el
    // pico (GOA_PAD_SIN_GATE): el efecto psicodélico se quedaba sin nada que modular. Va a las secuencias (arp e
    // instrument), que son las que se retuercen en goa, desde el groove. Knob: window.GOA_SECUENCIAS_QUE_GIRAN = false.
    goa:         { pistas: ['arp', 'instrument'], tipo: 'flanger', fases: /(groove|build|peak)/ },
    dubstep:     { pistas: ['pad'],            tipo: 'flanger', fases: /(build)/ },
    lofi:        { pistas: ['keys'],           tipo: 'tremolo', fases: /(groove|break)/ },
    fusion:      { pistas: ['keys', 'chords'],  tipo: 'chorus',  fases: /(groove|peak)/ },
    deephouse:   { pistas: ['keys'],           tipo: 'chorus',  fases: /(groove|peak)/ },
    chillout:    { pistas: ['pad'],            tipo: 'chorus',  fases: /(groove|break|peak)/ },
    house:       { pistas: ['chords'],         tipo: 'flanger', fases: /(build)/ },
  };
  // El flanger aproxima también al phaser (delay corto + feedback); el chorus va sin
  // feedback y con vaivén más ancho. Los números son de partida: el oído los fija.
  const PARAMS_MOD = {
    chorus:  { delay: 0.022,  lfoHz: 0.8,  prof: 0.004,  feedback: 0,    wet: 0.5 },
    flanger: { delay: 0.0035, lfoHz: 0.25, prof: 0.002,  feedback: 0.35, wet: 0.45 },
    tremolo: { tremHz: 5.5, tremProf: 0.35 },
  };
  const modEnganchadas = new Map();   // pista → canal con la modulación activa

  // El inserto por pista vivía en trigger-one-shot (que monta el canal); se mudó aquí el
  // 2026-09-30 porque quien lo usa es este módulo — y porque desde ese día entra y sale del
  // grafo según se pida (enganchar/soltar), así que su vida la decide aplicarModulacion.
  function montarInsertoDeModulacion(ctx, ultimo, destino, nodo) {
    // INSERTO DE MODULACIÓN en PARALELO (fase 2 de production-fx, 2026-09-01): la vía
    // húmeda (delay corto modulado por LFO + feedback) nace con wet a CERO — la señal
    // seca sigue yendo filtro→destino sin tocar, así que mientras nadie lo automatice
    // el canal suena idéntico (misma condición que el resto de la cadena). Con wet
    // arriba y según los parámetros es CHORUS (delay 15-30 ms, sin feedback) o
    // FLANGER/phaser aproximado (1-5 ms con feedback) — el reparto por género vive en
    // production-fx (tabla MODULACION), no aquí. El tremolo va aparte: LFO de
    // profundidad cero sobre la ganancia del canal. Solo escritorio: en móvil cada
    // nodo cuesta y estos gestos son de escucha atenta.
    // También fuera en MÓVIL REAL bajo el disfraz de escritorio (2026-09-08, revisión de
    // CPU de la radio: IS_MOBILE_DEVICE es false en producción, así que cada pista
    // melódica montaba delay + 2 LFO + 3 ganancias que corrían siempre, wet a cero).
    const movilRealParaMod = (typeof isRealMobileAudioDevice === 'function') ? isRealMobileAudioDevice() : (window.__NGM_REAL_MOBILE === true);
    if (window.IS_MOBILE_DEVICE || movilRealParaMod) return null;
    // LOS NODOS SOLO EXISTEN MIENTRAS ALGUIEN PIDE EL EFECTO (2026-09-30, «el motor hace gasto innecesario»; 2026-12-26).
    // Un wet a cero es transparente para el oído pero no para el hilo de audio. Desde el 30-09 nacían hechos y sin conectar,
    // que con nodos nativos salía gratis; el eco pasó a worklet el 23-12, y un worklet trabaja aunque no lleve a la salida:
    // un eco y dos LFO por cada pista que hubiera sonado, para siempre. En el PC de 4 núcleos del usuario, tras un rato
    // cambiando de género, fusión acababa muda. La tabla MODULACION la piden 13 géneros, en una o dos pistas.
    const esOfflineParaMod = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    let temporizadorDeSueltaMod = null;
    // Las dos vías van por separado: un chorus no necesita el tremolo, y el tremolo enchufado vuelve muestra a muestra la
    // ganancia por la que pasan TODAS las voces.
    let viaHumedaEnElGrafo = false;
    let tremoloEnElGrafo = false;
    const insertoMod = { wet: null };
    insertoMod.enganchar = (tipo) => {
      if (temporizadorDeSueltaMod) { clearTimeout(temporizadorDeSueltaMod); temporizadorDeSueltaMod = null; }
      if (!insertoMod.wet) Object.assign(insertoMod, crearNodosDeModulacion(ctx));
      const quiereTremolo = tipo === 'tremolo' || tipo === 'todo';
      if (tipo !== 'tremolo' && !viaHumedaEnElGrafo) { ultimo.connect(insertoMod.delay.entrada); insertoMod.wet.connect(destino); viaHumedaEnElGrafo = true; }
      if (quiereTremolo && !tremoloEnElGrafo) { insertoMod.profundidadTremolo.connect(nodo.gain); tremoloEnElGrafo = true; }
    };
    insertoMod.soltar = () => {
      // En un render offline no se suelta nunca: el reloj de pared no tiene que ver con el de audio y no hay hilo que ahogar.
      if (esOfflineParaMod || !insertoMod.wet || temporizadorDeSueltaMod) return;
      // 4 s: la rampa a cero (τ 0,18 s) y la cola de la realimentación ya han muerto.
      temporizadorDeSueltaMod = setTimeout(() => {
        temporizadorDeSueltaMod = null;
        if (viaHumedaEnElGrafo) { ultimo.disconnect(insertoMod.delay.entrada); viaHumedaEnElGrafo = false; }
        tremoloEnElGrafo = false;
        insertoMod.lfo.stop(); insertoMod.lfoTremolo.stop();
        insertoMod.wet.disconnect(); insertoMod.profundidadTremolo.disconnect(); insertoMod.profundidadLfo.disconnect();
        insertoMod.delay.apagar();
        insertoMod.wet = null;
      }, 4000);
    };
    if (esOfflineParaMod) {
      try { insertoMod.enganchar('todo'); } catch (_sinModulacion) { return null; /* la modulación es un extra: nunca rompe la voz */ }
    }
    return insertoMod;
  }

  /** El eco corto con su vaivén y el trémolo de una pista, todos a cero: suben con las rampas de aplicarModulacion. */
  function crearNodosDeModulacion(ctx) {
    // El eco corto con su realimentación, en LazoCorto: el flanger (3,5 ms) no cambia de tono con el tamaño de bloque.
    const lazoMod = window.LazoCorto.crear(ctx, { segundos: 0.018, realimentacion: 0, toma: 'retardo' });
    const ganancia = () => { const nodoNuevo = ctx.createGain(); nodoNuevo.gain.value = 0; return nodoNuevo; };
    const vaiven = (hercios) => { const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = hercios; lfo.start(); return lfo; };
    const wet = ganancia();
    const lfo = vaiven(0.4);
    const profundidadLfo = ganancia();       // segundos de vaivén del delay
    lfo.connect(profundidadLfo);
    profundidadLfo.connect(lazoMod.delayTime);
    lazoMod.salida.connect(wet);
    const lfoTremolo = vaiven(4);
    const profundidadTremolo = ganancia();   // suma ±prof a la ganancia del canal
    lfoTremolo.connect(profundidadTremolo);
    return { wet, delay: lazoMod, feedback: { gain: lazoMod.realimentacion }, lfo, profundidadLfo, lfoTremolo, profundidadTremolo };
  }

  // COLA DUB (fase 3, 2026-09-01 — "el ragga te hace VOLAR": el eco que se come el
  // compás). Al ENTRAR en la fase de respiro de un género soundsystem, el feedback del
  // delay global sube 2 compases (los ecos se regeneran largos, cinta Space Echo) y
  // vuelve solo. Va con el THROW: el throw abre el envío de la nota, esto alarga la cola.
  // Knob: PROD_FX_DUBTAIL (inlineado el 2026-10-16: siempre activo) = false · el feedback alto se TECHA en 0.68 (nunca
  // autoocsilación: el limitador del máster ya tiene bastante trabajo).
  const DUB_TAIL = {
    raggamuffin: /(break|dub|outro)/, dub: /(break|dub|outro)/, reggae: /(dub|outro)/,
    asiandub: /(break|dub|outro)/, jungle: /(break|outro)/,
  };
  let colaDubActiva = false;
  function aplicarColaDub(genero, fase, ctx, duracionPaso, pasosPorCompas) {
    if (window.PRODUCTION_FX === false) return;
    const feedback = window.fxDelayFeedback && window.fxDelayFeedback.gain;
    if (!feedback) return;
    const patron = DUB_TAIL[genero];
    const debeSonar = Boolean(patron && patron.test(fase));
    if (debeSonar === colaDubActiva) return;
    colaDubActiva = debeSonar;
    const cuando = ctx.currentTime + 0.03;
    try {
      feedback.cancelScheduledValues(cuando);
      if (debeSonar) {
        feedback.setTargetAtTime(Math.min(0.68, 0.62 * ganancia()), cuando, 0.4);
        // Eco a corchea con puntillo, el reloj del dub (sincronizado al tempo real).
        const puntillo = Math.max(0.06, Math.min(0.78, duracionPaso * (pasosPorCompas / 8) * 1.5));
        if (window.fxDelayNode) window.fxDelayNode.delayTime.setTargetAtTime(puntillo, cuando, 0.4);
      } else {
        feedback.setTargetAtTime(0.32, cuando, 0.8);   // recogida lenta: la cola muere sola
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'el gesto de dub del delay'); }
  }

  function rampa(param, valor, cuando) {
    try { param.cancelScheduledValues(cuando); param.setTargetAtTime(valor, cuando, 0.18); } catch (e) { window.RedDeFallos?.avisar(e, 'rampar un parámetro de production-fx'); }
  }
  function soltarModulacion(ch, cuando) {
    if (!ch || !ch.mod || !ch.mod.wet) return;
    rampa(ch.mod.wet.gain, 0, cuando);
    rampa(ch.mod.feedback.gain, 0, cuando);
    rampa(ch.mod.profundidadLfo.gain, 0, cuando);
    rampa(ch.mod.profundidadTremolo.gain, 0, cuando);
    // Con todo a cero el inserto se desmonta: wet 0 no ahorra CPU.
    ch.mod.soltar();
  }
  function aplicarModulacion(genero, fase, cuando) {
    if (window.PRODUCTION_FX === false) {
      for (const ch of modEnganchadas.values()) soltarModulacion(ch, cuando);
      modEnganchadas.clear();
      return;
    }
    const cfg = (genero === 'goa' && window.GOA_SECUENCIAS_QUE_GIRAN === false)
      ? { pistas: ['pad'], tipo: 'flanger', fases: /(build|peak)/ }   // la de antes, para el A/B
      : MODULACION[genero];
    const debenSonar = new Set((cfg && cfg.fases.test(fase)) ? cfg.pistas : []);
    for (const [pista, ch] of modEnganchadas) {
      if (!debenSonar.has(pista)) { soltarModulacion(ch, cuando); modEnganchadas.delete(pista); }
    }
    if (!debenSonar.size) return;
    const p = PARAMS_MOD[cfg.tipo] || PARAMS_MOD.chorus;
    for (const pista of debenSonar) {
      const ch = canal(pista);
      if (!ch || !ch.mod) continue;
      // Enganchada es ESTE canal, no la pista: cada trozo de la radio trae un grafo nuevo, y con
      // «la pista ya está» el canal nuevo se quedaba sin modulación hasta el cambio de fase
      // (chorus y flanger solo en el primer trozo de cada fase).
      if (modEnganchadas.get(pista) === ch) continue;
      // El inserto vive fuera del grafo mientras nadie lo usa: entra ANTES de subir nada.
      try { ch.mod.enganchar(cfg.tipo); } catch (e) { window.RedDeFallos?.avisar(e, 'montar la modulación del canal'); continue; }
      if (cfg.tipo === 'tremolo') {
        try { ch.mod.lfoTremolo.frequency.setValueAtTime(p.tremHz, cuando); } catch (e) { window.RedDeFallos?.avisar(e, 'setValueAtTime'); }
        rampa(ch.mod.profundidadTremolo.gain, p.tremProf, cuando);
      } else {
        try {
          ch.mod.delay.delayTime.setValueAtTime(p.delay, cuando);
          ch.mod.lfo.frequency.setValueAtTime(p.lfoHz, cuando);
        } catch (e) { window.RedDeFallos?.avisar(e, 'ajustar el chorus/flanger del canal'); }
        rampa(ch.mod.profundidadLfo.gain, p.prof, cuando);
        rampa(ch.mod.feedback.gain, p.feedback, cuando);
        rampa(ch.mod.wet.gain, Math.min(1, p.wet * ganancia()), cuando);
      }
      modEnganchadas.set(pista, ch);
    }
  }

  function ganancia() {
    const g = Number(window.PROD_FX_GAIN);
    return Number.isFinite(g) ? Math.max(0, Math.min(2, g)) : 1;
  }
  function activo(knob) {
    return window.PRODUCTION_FX !== false && window[knob] !== false;
  }
  function canal(nombre) {
    // `window.channels` SOLO tiene cinco canales: kick, snare, hihat, bass y clap. Las
    // pistas melódicas —pad, strings, chords, instrument, lead, keys, que es a las que
    // apuntan las tablas GATE y THROW de este archivo— nunca han estado ahí, así que este
    // lookup devolvía undefined y el gate, el throw de canal y el stutter no sonaban NUNCA
    // en ningún género (comprobado 2026-08-15; mismo fallo que continuous-automation).
    // Desde hoy las voces melódicas pasan por un GainNode por pista
    // (trigger-one-shot → getCanalMelodicoDePista), que es el asa que faltaba. Se busca
    // primero en el mixer clásico para no cambiar el comportamiento de kick/snare/bass,
    // y solo si no está se cae a los canales melódicos.
    const delMixer = window.channels && window.channels[nombre];
    if (delMixer) return delMixer;
    if (typeof window.canalesMelodicosActivos !== 'function') return null;
    try { return window.canalesMelodicosActivos()[nombre] || null; } catch (e) { return null; }
  }

  /**
   * TRANCE GATE: corta el canal rítmicamente durante `compases`.
   * Se programa entero por adelantado (una rampa por corte) y se deja el valor restaurado
   * al final, así que aunque otro escritor toque el volumen del canal después, el gate ya
   * ha terminado y no queda nada colgado.
   */
  function aplicarGate(ctx, ch, desde, duracionPaso, pasosPorCompas, compases, division) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('gate', 'production-fx', String(ch && ch.id || "")); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const param = ch.sidechainGain && ch.sidechainGain.gain;
    if (!param) return false;
    const total = pasosPorCompas * compases;
    const abierto = 1;
    const cerrado = 0.08;
    try {
      param.cancelScheduledValues(desde);
      for (let paso = 0; paso < total; paso += 1) {
        const t = desde + paso * duracionPaso;
        const suena = (paso % division) === 0;
        // Ataque rápido y caída corta: el gate tiene que sonar a corte, no a fundido.
        param.setValueAtTime(suena ? abierto : cerrado, t);
        if (suena) param.linearRampToValueAtTime(cerrado, t + duracionPaso * 0.62);
      }
      param.setValueAtTime(abierto, desde + total * duracionPaso);   // devolver el canal
      return true;
    } catch (e) { return false; }
  }

  /** DELAY THROW: sube el envío a delay de un canal y lo devuelve. Un eco, no una cola. */
  function lanzarDelay(ctx, ch, cuando, duracionPaso) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('throw', 'production-fx'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const param = ch.postDelaySend && ch.postDelaySend.gain;
    if (!param) return false;
    try {
      const previo = param.value;
      param.cancelScheduledValues(cuando);
      param.setValueAtTime(Math.min(1, 0.75 * ganancia()), cuando);
      // Se cierra un paso después: solo esa nota se va en ecos, el resto sigue seco.
      param.setValueAtTime(previo, cuando + duracionPaso * 1.2);
      return true;
    } catch (e) { return false; }
  }

  /** NOISE SWEEP: siseo que crece con el filtro abriéndose. Acompaña al riser tonal. */
  function barridoDeRuido(ctx, destino, cuando, segundos) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('sweep', 'production-fx', segundos); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const muestras = Math.max(1, Math.floor(ctx.sampleRate * segundos));
    const buffer = ctx.createBuffer(1, muestras, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < muestras; i += 1) datos[i] = AzarDeAudio.tirar() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const paso = ctx.createBiquadFilter();
    paso.type = 'bandpass';
    paso.Q.value = 1.1;
    paso.frequency.setValueAtTime(500, cuando);
    paso.frequency.exponentialRampToValueAtTime(9000, cuando + segundos);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(0.15 * ganancia(), cuando + segundos * 0.92);
    gain.gain.linearRampToValueAtTime(0.0001, cuando + segundos + 0.05);
    source.connect(paso); paso.connect(gain); gain.connect(destino);
    // Soltar la cadena al terminar el barrido. Sin esto cada build dejaba tres nodos colgando
    // del bus para siempre (censo de nodos vivos, 2026-09-15). `onended` corre cuando el
    // siseo ya ha callado, así que no toca el sonido ni en directo ni en el render offline.
    source.onended = () => {
      soltarNodos(source, paso, gain);
    };
    source.start(cuando); source.stop(cuando + segundos + 0.1);
  }

  let ultimaFaseProd = null;
  let ultimoCompasProd = -1;
  let gateHastaCompas = -1;

  /** Tick por compás. Lo llama run-bar-maintenance. */
  /** ECO LANZADO a demanda sobre una pista (pieza del breakdown): la última nota se va en ecos. */
  function lanzarEcoDePista(nombre, dentroDeSeg, duracionSeg) {
    const ctx = window.audioCtx; const ch = canal(nombre);
    if (!ctx || !ch) return false;
    return lanzarDelay(ctx, ch, ctx.currentTime + Math.max(0, Number(dentroDeSeg) || 0), Math.max(0.05, Number(duracionSeg) || 0.25));
  }
  /** SWELL de una pista: entra desde casi nada hasta pleno en `segundos` (misma asa que el gate). */
  function swellDeCanal(nombre, dentroDeSeg, segundos) {
    const ctx = window.audioCtx; const ch = canal(nombre);
    const param = ch && ch.sidechainGain && ch.sidechainGain.gain;
    if (!ctx || !param) return false;
    try {
      const t0 = ctx.currentTime + Math.max(0, Number(dentroDeSeg) || 0);
      param.cancelScheduledValues(t0);
      param.setValueAtTime(0.12, t0);
      param.linearRampToValueAtTime(1, t0 + Math.max(0.3, Number(segundos) || 2));
      return true;
    } catch (e) { window.RedDeFallos?.avisar(e, 'swellDeCanal'); return false; }
  }
  window.lanzarEcoDePista = lanzarEcoDePista;
  // Namespace del módulo (plan antifrágil: lo nuevo, agrupado; los sueltos de arriba son de antes).
  window.ProductionFx = { montarInsertoDeModulacion };
  window.swellDeCanal = swellDeCanal;

  function ensureProductionFx(currentBar) {
    if (window.PRODUCTION_FX === false) return;
    const ctx = window.audioCtx;
    const estado = window.state;
    if (!ctx || !estado || !estado.autoComposerEnabled) return;
    const compas = Math.round(Number(currentBar) || 0);
    if (compas === ultimoCompasProd) return;
    // Parar y volver a empezar pone el reloj a 0: el tope del último gate es de otra sesión y no frena esta.
    if (compas < ultimoCompasProd) { gateHastaCompas = -1; window.__productionGateHasta = -1; }
    ultimoCompasProd = compas;

    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    // DELAY AL TEMPO (2026-09-02, dictamen: reggaetón pide el pluck con delay de corchea
    // con puntillo; acid, la 303 con eco sincronizado; el dub y el ragga, el throw a
    // tiempo). El delay de máster nacía fijo a 0,28 s (create-audio-graph) y no sabía el
    // BPM: a 95 BPM un eco de 0,28 s cae entre semicorcheas y ensucia. Aquí, en los
    // géneros donde el eco es idioma, el tiempo del delay se ancla a una fracción del
    // pulso: 0,75 = corchea con puntillo (el eco del reggaetón, del dub y del trap),
    // 0,5 = corchea (lofi, dubstep).
    const DELAY_AL_TEMPO = { reggaeton: 0.75, acid: 0.75, asiandub: 0.75, raggamuffin: 0.75, jungle: 0.75,
      trap: 0.75, drill: 0.75, dubstep: 0.5, lofi: 0.5, reggae: 0.75, trance: 0.75 };
    const fraccionDePulso = DELAY_AL_TEMPO[genero];
    if (fraccionDePulso && window.fxDelayNode && window.fxDelayNode.delayTime) {
      const pulsoSeg = 60 / Math.max(40, Number(estado.bpm) || 120);
      const tiempoDelay = Math.max(0.05, Math.min(0.95, pulsoSeg * fraccionDePulso));
      try {
        if (Math.abs(window.fxDelayNode.delayTime.value - tiempoDelay) > 0.002) {
          window.fxDelayNode.delayTime.setTargetAtTime(tiempoDelay, ctx.currentTime, 0.05);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'sincronizar el delay al tempo'); }
    }
    // GESTOS POR RECETA (07-29): el reparto de arriba es por GÉNERO, así que un trance
    // etéreo (`dream`) y un uplifting de pista recibían exactamente los mismos gestos —
    // y son justo lo contrario. Estos ajustes son por CARA de canción: veto o refuerzo.
    // `null` = este gesto no pega en esta cara; un número = multiplica su probabilidad.
    // Lo que no esté aquí se comporta como siempre.
    const cara = (typeof window.getActiveSongRecipe === 'function')
      ? (() => { try { return String((window.getActiveSongRecipe() || {}).subgenre || '').toLowerCase(); } catch (e) { return ''; } })()
      : '';
    const AJUSTE_POR_CARA = {
      // El trance atmosférico NO se trocea: el gate lo convertiría en un motor rítmico y
      // es justo lo que no es. Se le da eco de sobra.
      'tr-dream':       { gate: null, throw: 2.0, sweep: 1.2 },
      'tr-vocal':       { gate: null, throw: 1.6 },
      // El uplifting vive del gate y del barrido hacia el drop.
      'tr-uplifting':   { gate: 1.5, sweep: 1.4 },
      'tr-anthem':      { gate: 1.2, sweep: 1.2 },
      'tr-progressive': { gate: 0.6, throw: 1.4 },
      'tr-tech':        { gate: 0.8, throw: 0.6, sweep: 0.8 },
      // Hardtechno: sin gate (no es su lenguaje) salvo el mainstage, que mira al EDM.
      'ht-schranz':     { gate: null, throw: null, sweep: 1.2 },
      'ht-hipnotico':   { gate: null, throw: 1.8 },
      'ht-industrial':  { gate: null, throw: null },
      'ht-mainstage':   { gate: 1.3, sweep: 1.4 },
      // Neo-rave: el gate del rave (troceo de acordes) suave y el barrido hacia el pico.
      'ht-neorave':     { gate: 1.0, throw: 1.3, sweep: 1.4 },
      // Descontrol: sin gate (rejilla de más) y con eco lanzado de sobra — el throw que se escapa es parte del caos.
      'ht-descontrol':  { gate: null, throw: 1.6, sweep: 1.3 },
    };
    const ajuste = AJUSTE_POR_CARA[cara] || {};
    // null = vetado en esta cara; ausente = como siempre. Ojo: NO se llama `permite`
    // porque ese nombre ya es del DIRECTOR de FX (fx-director), que decide si a este
    // compás le toca gesto. Son dos filtros distintos y se aplican los DOS: el director
    // reparte en el tiempo, la cara decide si ese gesto pega en esta canción.
    const caraPermite = (gesto) => ajuste[gesto] !== null;
    const fase = String(estado.autoComposerMacroPhase || '').toLowerCase();
    const cambioDeFase = fase !== ultimaFaseProd;
    ultimaFaseProd = fase;
    // Modulación por género/fase: estado, no gesto — idempotente (el mapa recuerda qué
    // pistas están enganchadas), así que llamarla cada compás cubre también el cambio de
    // género sin coste.
    // En un trozo de radio el reloj del contexto vale 0 todo el bucle: manda el instante del paso
    // dentro del trozo (el mismo que usa el barrido de sección), o todo caía en t≈0.
    const tiempoDelPasoEnRadio = window.__RADIO_RENDER_OFFLINE === true ? Number((window.__radioEstadoDebug || {}).tiempoDelPasoEnRender) : NaN;
    aplicarModulacion(genero, fase, (Number.isFinite(tiempoDelPasoEnRadio) ? Math.max(0, tiempoDelPasoEnRadio) : ctx.currentTime) + 0.03);
    // duracionPaso/pasosPorCompas ANTES de la cola dub (2026-09-02): estaban declaradas
    // debajo de la llamada → ReferenceError (TDZ) en cada compás, tragado por el try/catch
    // del llamador. Desde 362ea63f ningún efecto de producción sonaba: era esto, no la premisa.
    const duracionPaso = (typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0)
      ? Number(window.stepDuration()) : 0.125;
    const pasosPorCompas = Number(window.STEPS) || 16;
    aplicarColaDub(genero, fase, ctx, duracionPaso, pasosPorCompas);
    const dado = ((compas * 2654435761) >>> 0) % 100;
    const ahora = ctx.currentTime + 0.03;

    // GATE — al entrar en su fase, y no siempre: dos compases troceados y a otra cosa.
    // El gate del pad de goa es la otra mitad del gate de trance que la tanda 1 quitó (GOA_PAD_SIN_GATE): fuera con él.
    const cfgGate = (ajuste.gate === null || (genero === 'goa' && window.GOA_PAD_SIN_GATE !== false)) ? null : GATE[genero];
    // El DIRECTOR decide si a este compás le toca gate (ver fx-director.js). Antes cada
    // módulo tiraba su propio dado y podían coincidir tres gestos en el mismo compás.
    const permite = (g) => (typeof window.fxDirectorPermite !== 'function' || window.fxDirectorPermite(g));
    // Los gestos DECORATIVOS de género (sirena, airhorn, zap… y los de soundsystem de
    // abajo) no son ninguno de los cinco que reparte el director, así que `permite` les
    // devolvería SIEMPRE false en cuanto hubiera plan — nacerían muertos. Lo suyo es
    // preguntar si el compás ya tiene dueño, que es la puerta pensada para ellos.
    const compasOcupado = () => (typeof window.fxDirectorCompasOcupado === 'function'
      ? window.fxDirectorCompasOcupado() : false);
    if (activo('PROD_FX_GATE') && cfgGate && permite('gate') && caraPermite('gate') && cfgGate.fases.test(fase)
        && compas > gateHastaCompas) {
      const compasesGate = 2;
      for (const nombre of cfgGate.pistas) {
        const ch = canal(nombre);
        if (ch) aplicarGate(ctx, ch, ahora, duracionPaso, pasosPorCompas, compasesGate, cfgGate.division);
      }
      gateHastaCompas = compas + compasesGate;
      // Publicado para dj-palancas.js: los dos automatizan el MISMO sidechainGain y,
      // si escriben a la vez, el último gana y ambos gestos salen a medias.
      window.__productionGateHasta = gateHastaCompas;
    }

    // DELAY THROW — al cerrar frase (cada 8 compases, el compás anterior al cambio).
    const pistasThrow = caraPermite('throw') ? THROW[genero] : null;
    if (activo('PROD_FX_THROW') && pistasThrow && permite('throw')) {
      const nombre = pistasThrow[dado % pistasThrow.length];
      const ch = canal(nombre);
      // En el último paso del compás: el eco se lleva la última nota de la frase.
      if (ch) lanzarDelay(ctx, ch, ahora + duracionPaso * (pasosPorCompas - 1), duracionPaso);
    }

    // (Aquí hubo una SIRENA de soundsystem 2026-08-14, RETIRADA el mismo día: el
    // género YA la tenía en genre-signature-fx.js (GENEROS_SIRENA cubre jungle/
    // raggamuffin/drumandbass/dubstep/asiandub) y mejor integrada — coordina con el
    // dueño del compás. Duplicarla daba dos aullidos por transición. Lección: antes de
    // dar a un género "lo típico que le falta", grep del gesto — la misma que el
    // ritardando doble.)
    // STUTTER (2026-08-14, el FX que faltaba del catálogo): gate a SEMICORCHEA (división
    // 1) de la voz melódica durante UN compás en pleno build — el glitch que anuncia el
    // drop. Reusa aplicarGate; distinto del trance-gate (división 2/4, varias fases):
    // esto es un corte de máquina, una vez y fuera. Solo electrónica dura, dosificado
    // por el dado (~1 de 8 compases de build) y nunca dos seguidos (gateHastaCompas).
    // NOTA tape-stop: NO factible limpio en síntesis viva (bajar el pitch de TODO exige
    // procesar el máster por buffer; el render offline de la radio sí podría algún día).
    // Knob: window.PROD_FX_STUTTER = false.
    const STUTTER_GENRES = /^(dubstep|drumandbass|breakbeat|edm|gabber|hardtechno)$/;
    const stutterAudio = () => {   // nombre = firma que audit:fx reconoce como FX de audio
      for (const nombre of ['instrument', 'lead']) {
        const ch = canal(nombre);
        if (ch) aplicarGate(ctx, ch, ahora, duracionPaso, pasosPorCompas, 1, 1);
      }
      gateHastaCompas = compas + 1;
      window.__productionGateHasta = gateHastaCompas;
    };
    if (activo('PROD_FX_STUTTER') && STUTTER_GENRES.test(genero) && /build/.test(fase)
        && (dado % 8) === 3 && compas > gateHastaCompas && caraPermite('gate')) {
      stutterAudio();
    }

    // ── GESTOS DE CONSOLA DE SOUNDSYSTEM (2026-08-15, "a ragga le faltan cosas") ────────
    // Antes de escribirlos, grep del gesto — la lección que dejó escrita la sirena
    // duplicada aquí arriba. Ni el pull up ni el corte de graves existían en el motor.
    //
    // Lo que un ragga tiene y el motor no tenía no son MÁS efectos de estudio, sino los dos
    // gestos que hace una persona en una consola delante de la gente: parar todo en seco un
    // instante antes de que vuelva el riddim, y quitarle el bajo a la mezcla para
    // devolverlo de golpe. Los dos son SUSTRACCIÓN — el género ya está lleno de eco,
    // sirena y throw; lo que le faltaba era el silencio.
    //
    // OJO CON LOS CANALES: se automatiza `bass` y los buses, y no las pistas melódicas, no
    // por gusto sino porque `canal()` solo encuentra kick/snare/hihat/bass/clap — las
    // melódicas no tienen nodo de audio persistente (ver la nota del gate). Da la
    // casualidad de que para estos dos gestos es justo lo que hace falta: el pull up se
    // oye en la percusión y el corte de graves es del bajo.
    const SOUNDSYSTEM = /^(raggamuffin|jungle|asiandub|reggae)$/;

    // PULL UP — el "wheel up" del selector: la música cae a cero durante media negra al
    // final del compás y vuelve entera con el downbeat.
    // Va en el CIERRE DE FRASE (último compás del grupo de ocho) y no en la frontera de
    // fase, que fue el primer intento: medido, 0 disparos en 200 compases. La frontera de
    // fase es el compás más disputado del motor —ahí colocan sus gestos el barrido y el
    // reverse del director— y `compasOcupado()` lo vetaba siempre. Además el cierre de
    // frase es donde el selector lo hace de verdad: el silencio muerde justo antes de que
    // el riddim vuelva a empezar. Dosificado (~1 de cada 3 cierres): funciona porque
    // sorprende; en todos los cierres sería un tic.
    if (activo('PROD_FX_PULLUP') && SOUNDSYSTEM.test(genero)
        && /(drop|peak|groove)/.test(fase) && !compasOcupado()
        && (window.__fxPlan?.enFrase8 ?? compas % 8) === 7 && (dado % 3) === 1) {
      const silencioSeg = Math.max(0.09, Math.min(0.42, duracionPaso * 2));
      // El corte entra en el ÚLTIMO pulso del compás y devuelve justo en el downbeat.
      const cuandoCorta = ahora + duracionPaso * (pasosPorCompas - 2);
      for (const bus of [window.musicBus, window.drumsBus]) {
        if (!bus || !bus.gain) continue;
        try {
          const previo = bus.gain.value;
          bus.gain.cancelScheduledValues(cuandoCorta);
          // Rampa cortísima en vez de salto seco: un corte instantáneo en un bus con
          // señal produce un chasquido (la lección de los clics del máster).
          bus.gain.setValueAtTime(previo, cuandoCorta);
          bus.gain.linearRampToValueAtTime(0.0001, cuandoCorta + 0.012);
          bus.gain.setValueAtTime(0.0001, cuandoCorta + silencioSeg);
          bus.gain.linearRampToValueAtTime(previo, cuandoCorta + silencioSeg + 0.02);
        } catch (e) { window.RedDeFallos?.avisar(e, 'el corte rítmico del bus (OJO: no puede dejarlo a cero)'); }
      }
    }

    // CORTE DE GRAVES DEL SELECTOR — el bajo desaparece un compás y vuelve entero. En el
    // dancehall el sub ES la canción, así que quitarlo es el gesto de tensión más barato y
    // más eficaz que existe. Se hace sobre el sidechainGain del canal `bass`, que está
    // pensado para automatizar ganancia y se restaura solo al final de lo programado.
    // En dub (12-14) la mesa es del técnico (tecnico-de-dub.js): este corte devolvía el bajo a 1 en mitad de su toma.
    if (activo('PROD_FX_BASSKILL') && SOUNDSYSTEM.test(genero) && /(groove|build)/.test(fase) && !window.TecnicoDeDub?.activo?.()
        && !compasOcupado() && (dado % 16) === 7) {
      const chBass = canal('bass');
      const paramBass = chBass && chBass.sidechainGain && chBass.sidechainGain.gain;
      if (paramBass) {
        try {
          const compasSeg = duracionPaso * pasosPorCompas;
          paramBass.cancelScheduledValues(ahora);
          paramBass.setValueAtTime(1, ahora);
          paramBass.linearRampToValueAtTime(0.0001, ahora + 0.05);   // se va rápido, no se funde
          paramBass.setValueAtTime(0.0001, ahora + compasSeg - 0.05);
          paramBass.linearRampToValueAtTime(1, ahora + compasSeg);    // y vuelve DE GOLPE
        } catch (e) { window.RedDeFallos?.avisar(e, 'sacar y devolver el bajo en el drop'); }
      }
    }

    // NOISE SWEEP — al entrar en build, acompañando al riser tonal que ya existe.
    if (activo('PROD_FX_SWEEP') && SWEEP.test(genero) && permite('sweep') && caraPermite('sweep')) {
      const destino = window.busDelContexto(ctx, window.musicBus, window.masterBus);
      const segundos = Math.max(0.8, duracionPaso * pasosPorCompas * 2);
      try { barridoDeRuido(ctx, destino, ahora, Math.min(6, segundos)); } catch (e) { window.RedDeFallos?.avisar(e, 'min'); }
    }
  }

  window.ensureProductionFx = ensureProductionFx;
  window.__productionFxTablas = { GATE, THROW, nodosYaSueltos: () => nodosYaSueltos };
})();
