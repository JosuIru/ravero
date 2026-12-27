/**
 * LOS DUROS QUE RESPIRAN — el bajo y la percusión cambian con la sección (2026-10-08).
 * ============================================================================
 * Usuario, en techno: «con estos géneros que el bass es tan potente, ¿podíamos variar las percusiones y
 * el bass, hacerles efectos, darles variedad?». Inventario de ese día: en techno, hardtechno e industrial
 * casi nada movía el bajo ni la percusión por sección. El barrido de filtro por fase (run-bar,
 * BUILD_FILTER_SWEEP) recorre solo las pistas melódicas; las firmas de filtro excluyen el bajo a
 * propósito; el charles abierto lo escribe solo la banda. El bajo sonaba igual en la intro que en el pico.
 *
 * Lo que hace el techno de verdad con el mismo material:
 *   · EL BAJO RESPIRA — el filtro del rumble (bass_synth, bass_mid y la cama) sigue la forma: recogido
 *     en la intro, casi abierto en el groove, abriéndose en el build, ABIERTO en el pico (como hoy) y
 *     cerrado a un rumble sordo en el break, para que el drop vuelva con todo el peso y los armónicos.
 *   · EL CHARLES ABIERTO EN EL PICO — el «tss» a contratiempo: aire y presencia justo donde la mezcla de
 *     los duros iba más corta (medido 2026-10-08, presencia 2-6 kHz 6-12 dB bajo techno real).
 *   · LA PALMADA SE VA A REVERB EN EL BREAK — el espacio que se abre cuando el bombo se va.
 *
 * Una vez por compás (run-bar), con rampas: nada chasquea y nada se queda pegado al salir de la fase
 * (lo que se cambia se guarda y se devuelve). Solo escribe en los nodos de canal; las notas no se tocan.
 * Knob: window.DUROS_QUE_RESPIRAN = false. Diagnóstico: window.DurosQueRespiran.estado.
 */
(function () {
  'use strict';

  const GENEROS = /^(techno|hardtechno|industrial)$/;
  const PISTAS_DEL_BAJO = ['bass_synth', 'bass_mid', 'texture'];
  // Corte del paso bajo del canal por fase, en Hz. 20000 = abierto, lo de siempre.
  const CORTE_POR_FASE = { intro: 1400, groove: 7000, build: 20000, peak: 20000, drop: 20000, final: 20000, break: 380, outro: 1800 };
  // Cuánto tarda en llegar (constante de tiempo, en compases): el build sube despacio, el resto llega ya.
  const LLEGADA_EN_COMPASES = { build: 2.5, break: 0.25 };
  const PASOS_DEL_CHARLES_ABIERTO = [2, 6, 10, 14];
  const APERTURA_DEL_CHARLES = 0.85;
  const REVERB_DE_LA_PALMADA_EN_EL_BREAK = 0.38;

  const estado = { fase: null, charlesGuardado: undefined, charlesAbierto: false, reverbGuardada: null };

  function activo(genero) {
    return window.DUROS_QUE_RESPIRAN !== false && GENEROS.test(genero);
  }

  function duracionDelCompas() {
    const bpm = Number((window.state || {}).bpm || (window.state || {}).tempo) || 130;
    return (60 / bpm) * 4;
  }

  function canalMelodico(pista) {
    try {
      const canales = typeof window.canalesMelodicosActivos === 'function' ? window.canalesMelodicosActivos() : null;
      return (canales && canales[pista]) || null;
    } catch (_e) { return null; }
  }

  function llevarFiltro(pista, hercios, segundos) {
    const canal = canalMelodico(pista);
    const frecuencia = canal && canal.filter && canal.filter.frequency;
    if (!frecuencia || !window.audioCtx) return;
    try {
      const ahora = window.audioCtx.currentTime;
      frecuencia.cancelScheduledValues(ahora);
      frecuencia.setValueAtTime(Math.max(20, frecuencia.value), ahora);
      frecuencia.setTargetAtTime(hercios, ahora, Math.max(0.02, segundos));
    } catch (error) { window.RedDeFallos?.avisar(error, 'duros-que-respiran: filtro del bajo'); }
  }

  function abrirCharles(abrir) {
    const state = window.state || {};
    if (abrir && !estado.charlesAbierto) {
      estado.charlesGuardado = Array.isArray(state.hihatOpenness) ? state.hihatOpenness.slice() : undefined;
      const apertura = Array.isArray(state.hihatOpenness) ? state.hihatOpenness.slice() : new Array(64).fill(undefined);
      for (let paso = 0; paso < apertura.length; paso += 1) {
        if (PASOS_DEL_CHARLES_ABIERTO.includes(paso % 16)) apertura[paso] = APERTURA_DEL_CHARLES;
      }
      state.hihatOpenness = apertura;
      estado.charlesAbierto = true;
    } else if (!abrir && estado.charlesAbierto) {
      if (estado.charlesGuardado === undefined) delete state.hihatOpenness;
      else state.hihatOpenness = estado.charlesGuardado;
      estado.charlesAbierto = false;
      estado.charlesGuardado = undefined;
    }
  }

  function reverbDeLaPalmada(enElBreak) {
    const envio = window.channels && window.channels.clap && window.channels.clap.postReverbSend;
    const ganancia = envio && envio.gain;
    if (!ganancia || !window.audioCtx) return;
    try {
      const ahora = window.audioCtx.currentTime;
      if (enElBreak && estado.reverbGuardada === null) {
        estado.reverbGuardada = ganancia.value;
        ganancia.setTargetAtTime(Math.max(ganancia.value, REVERB_DE_LA_PALMADA_EN_EL_BREAK), ahora, 0.15);
      } else if (!enElBreak && estado.reverbGuardada !== null) {
        ganancia.setTargetAtTime(estado.reverbGuardada, ahora, 0.05);
        estado.reverbGuardada = null;
      }
    } catch (error) { window.RedDeFallos?.avisar(error, 'duros-que-respiran: reverb de la palmada'); }
  }

  // LOS GRITOS DEL PICO (2026-10-23, el usuario: «está guapo pero le falta romper, que te estalle la cabeza en los peak:
  // sonidos más infernales, oscuros, estridentes a veces» — y «nuestra identidad»). Medido con el arnés: el pico del hard
  // techno componía las MISMAS tres pistas que el groove y el build (textura, bajo infernal, stab), con la misma batería;
  // nada cambiaba de marcha. La regla del género sigue (nada de melodía protagonista: blueprints, 08-16); lo que entra es
  // un GRITO de un compás, sintetizado con el carácter industrial de la casa, en el penúltimo compás de cada frase de 16
  // del pico (el que anuncia la vuelta). Tres, ordenados por canción (determinista: ?n= suena igual):
  //   · grito     — dos sierras desafinadas a dos octavas sobre la tónica que se tensan una quinta, saturadas y DESPUÉS
  //                 barridas por un paso banda muy resonante de 500 Hz a 5 kHz: la garganta de la máquina.
  //   · sirena    — sierra que cae de cuatro a tres octavas sobre la tónica con vibrato rápido: la alarma que se hunde.
  //   · chirrido  — dos tonos inarmónicos multiplicados (modulación en anillo), a corcheas: metal contra metal.
  // Van al bus de música (el bombeo del bombo los muerde) y callan con el bombo muteado. Knob: HARDTECHNO_GRITOS = false.
  const GENEROS_CON_GRITOS = /^hardtechno$/;
  const GRITOS = ['grito', 'sirena', 'chirrido'];
  const FRASE_DEL_PICO = 16; const COMPAS_DEL_GRITO = FRASE_DEL_PICO - 2; const NIVEL_DEL_GRITO = 0.8;
  // Peso medido A − B en el render (hipnótico s7; objetivo 6-9 dB bajo la mezcla): el grito barrido iba a 10-16, la sirena a 1-2.
  const PESO_DEL_GRITO = { grito: 2.2, sirena: 0.3, chirrido: 1 };
  const gritos = { inicioDelPico: null, ultimoCompas: null, sonados: 0 };

  function curvaDeSaturacion() {
    if (!gritos.curva) gritos.curva = Float32Array.from({ length: 1024 }, (unused, indice) => Math.tanh(((indice / 1023) * 2 - 1) * 3.5) * 0.9);
    return gritos.curva;
  }

  // El primer tiempo del compás que se compone (rejilla-del-compas.js): vale en vivo y en el render por trozos.
  // (2026-11-14) Antes: en vivo «ya» (0,15-0,45 s antes del compás) y en el render el compás absoluto × duración, que
  // en el render por trozos —un contexto nuevo por trozo, con su reloj desde 0— caía fuera del trozo: medido, el ruido
  // de la carta de la subida no llegaba al WAV; el dron del abismo y los gritos del pico usan este mismo reloj.
  const instanteDelCompas = (ctx, compasAbsoluto) => {
    if (window.RejillaDelCompas && typeof window.RejillaDelCompas.instante === 'function') return window.RejillaDelCompas.instante(ctx);
    return typeof ctx.startRendering !== 'function' ? ctx.currentTime + 0.01 : Math.max(0, Number(compasAbsoluto) || 0) * duracionDelCompas();
  };

  function sonarGrito(tipo, compasAbsoluto) {
    const ctx = window.audioCtx;
    const salida = ctx && typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : null;
    if (!ctx || !salida) return false;
    const state = window.state || {};
    if (state.channels && state.channels.kick && state.channels.kick.muted) return false;
    const nivel = NIVEL_DEL_GRITO * (PESO_DEL_GRITO[tipo] || 1);
    const inicio = instanteDelCompas(ctx, compasAbsoluto);
    const compas = duracionDelCompas(); const fin = inicio + compas;
    const tonica = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const hercios = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
    const nodos = [];
    const crear = (nodo) => { nodos.push(nodo); return nodo; };
    const filtroDe = (tipoDeFiltro, frecuencia, resonancia) => {
      const nodo = crear(ctx.createBiquadFilter()); nodo.type = tipoDeFiltro; nodo.frequency.value = frecuencia; nodo.Q.value = resonancia; return nodo;
    };
    const saturacion = crear(ctx.createWaveShaper());
    saturacion.curve = curvaDeSaturacion();
    // CALIDAD: sin sobremuestreo la sierra saturada se dobla en aliasing (la fritura que suena a chatarra). ×4 y paso bajo.
    saturacion.oversample = '4x';
    const domado = filtroDe('lowpass', tipo === 'chirrido' ? 9500 : 7500, 0.5);
    // SUCIEDAD QUE NO EMBARRA: saturar fabrica intermodulación GRAVE, donde viven bombo y bajo. Paso alto después.
    const sinBarro = filtroDe('highpass', 280, 0.7);
    const envolvente = crear(ctx.createGain()); envolvente.gain.setValueAtTime(0.0001, inicio);
    saturacion.connect(domado); domado.connect(sinBarro); sinBarro.connect(envolvente); envolvente.connect(salida);
    const fuentes = [];
    if (tipo === 'grito') {
      const filtro = filtroDe('bandpass', 500, 13);
      filtro.frequency.setValueAtTime(500, inicio);
      filtro.frequency.exponentialRampToValueAtTime(5000, fin - 0.02);
      for (const desafine of [-14, 14]) {
        const sierra = crear(ctx.createOscillator());
        // Se tensa: sube una quinta durante el compás, como una garganta que aprieta.
        sierra.type = 'sawtooth'; sierra.detune.value = desafine;
        sierra.frequency.setValueAtTime(hercios(tonica + 24), inicio);
        sierra.frequency.exponentialRampToValueAtTime(hercios(tonica + 31), fin - 0.05);
        sierra.connect(saturacion); fuentes.push(sierra);
      }
      // PRIMERO SE SATURA, DESPUÉS SE BARRE: delante, la saturación rehacía los armónicos y el barrido desaparecía
      // (espectrograma: una pila fija de 450 Hz a 8 kHz). Detrás, la banda resonante sube por un espectro ya rico.
      saturacion.disconnect(); saturacion.connect(filtro); filtro.connect(domado);
      // Crece todo el compás y se oye desde el 1 (la rampa exponencial desde casi cero dejaba medio segundo al final).
      envolvente.gain.linearRampToValueAtTime(nivel * 0.45, inicio + compas * 0.15);
      envolvente.gain.linearRampToValueAtTime(nivel, inicio + compas * 0.85);
    } else if (tipo === 'sirena') {
      const sierra = crear(ctx.createOscillator()); sierra.type = 'sawtooth';
      sierra.frequency.setValueAtTime(hercios(tonica + 48), inicio);
      sierra.frequency.exponentialRampToValueAtTime(hercios(tonica + 36), fin);   // una octava, de ~1,3 kHz a ~660 Hz: fuera de los medios del stab (medido: a +36→+24 el 86 % caía en 250-1000 Hz)
      const vibrato = crear(ctx.createOscillator()); vibrato.frequency.value = 7.5;
      const hondo = crear(ctx.createGain()); hondo.gain.value = 45; vibrato.connect(hondo); hondo.connect(sierra.detune);
      const pasoAlto = filtroDe('highpass', 400, 0.7);
      sierra.connect(pasoAlto); pasoAlto.connect(saturacion);
      fuentes.push(sierra, vibrato);
      envolvente.gain.linearRampToValueAtTime(nivel * 0.9, inicio + 0.04);
    } else {
      const [portadora, moduladora] = [1870, 2730].map((frecuencia) => { const tono = crear(ctx.createOscillator()); tono.frequency.value = frecuencia; return tono; });
      const anillo = crear(ctx.createGain()); anillo.gain.value = 0; moduladora.connect(anillo.gain); portadora.connect(anillo);
      const pasoAlto = filtroDe('highpass', 1500, 0.7);
      anillo.connect(pasoAlto); pasoAlto.connect(saturacion);
      fuentes.push(portadora, moduladora);
      const corchea = compas / 8;   // a corcheas: cada golpe se apaga antes del siguiente
      for (let golpe = 0; golpe < 8; golpe += 1) {
        const ataque = inicio + golpe * corchea;
        envolvente.gain.setValueAtTime(0.0001, ataque);
        envolvente.gain.exponentialRampToValueAtTime(nivel * (0.6 + 0.05 * golpe), ataque + 0.005);
        envolvente.gain.exponentialRampToValueAtTime(0.0001, ataque + corchea * 0.7);
      }
    }
    // Cierre de 40 ms (leer gain.value AHORA saltaba a cero en seco: chasquido). Al chirrido lo apagan sus golpes.
    if (tipo !== 'chirrido') {
      envolvente.gain.setValueAtTime(tipo === 'grito' ? nivel : nivel * 0.9, fin - 0.04);
      envolvente.gain.linearRampToValueAtTime(0.0001, fin);
    }
    for (const fuente of fuentes) { fuente.start(inicio); fuente.stop(fin + 0.05); }
    fuentes[0].onended = () => { for (const nodo of nodos) { try { nodo.disconnect(); } catch (error) { void error; /* ya suelto */ } } };
    gritos.sonados += 1;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('grito:' + tipo, 'duros-que-respiran', compasAbsoluto); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    return true;
  }

  function gritoDelPico(compasAbsoluto, clave, genero) {
    if (window.HARDTECHNO_GRITOS === false || !GENEROS_CON_GRITOS.test(genero)) return;
    if (!/^(peak|drop|final)$/.test(clave)) { gritos.inicioDelPico = null; return; }
    if (gritos.inicioDelPico === null) gritos.inicioDelPico = compasAbsoluto;
    if (gritos.ultimoCompas === compasAbsoluto) return;
    const enLaFrase = (compasAbsoluto - gritos.inicioDelPico) % FRASE_DEL_PICO;
    if (enLaFrase !== COMPAS_DEL_GRITO) return;
    gritos.ultimoCompas = compasAbsoluto;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0; const frase = Math.floor((compasAbsoluto - gritos.inicioDelPico) / FRASE_DEL_PICO);
    try { sonarGrito(gritos.forzar || GRITOS[(cancion + frase) % GRITOS.length], compasAbsoluto); } catch (error) { window.RedDeFallos?.avisar(error, 'duros-que-respiran: grito del pico'); }   // forzar: solo diagnóstico
  }

  // ── LA SUCIEDAD DEL PICO, EN PARALELO Y POR BANDAS (2026-10-24, punto 1 del plan del hard techno) ──────────────
  // Con el bombo en su sitio (HARDTECHNO_BOMBO_NATIVO), la música del hard techno quedaba 11-15 dB bajo sus referencias
  // por encima de 500 Hz (1 kHz −30 frente a −19…−15, directo y ficha.py): en el pico no rompía. La suciedad va en
  // PARALELO desde el bus de música (la batería no pasa, va por el suyo): paso alto a 400 Hz para que el sub siga limpio,
  // saturación tanh con sobremuestreo (sin ruido gris), paso bajo a 6,5 kHz para que no chille (con 8 kHz el 4 kHz se pasaba de las refs), y un nivel que solo se abre
  // en el pico. «Suciedad controlada, buscada y con precisión para que no se embarre lo que no debe» (el usuario, 10-23).
  // Knob: HARDTECHNO_SUCIEDAD_DEL_PICO = false. Nivel: NIVEL_DE_LA_SUCIEDAD.
  const NIVEL_DE_LA_SUCIEDAD = 0.5;
  // NO SOLO EN EL PICO (2026-11-22, el usuario: «la intro, el groove y el peak son muy flojos… los instrumentos deberían
  // sonar más estridentes, oscuros, salvajes, aunque sea a veces»). La intro y el groove sonaban LIMPIOS (suciedad 0): el
  // machaque se oía educado justo donde la pista se presenta. Ahora muerde por sección, menos que en el pico para que el
  // drop siga subiendo, y el break sigue limpio (el vacío es su gracia). Y A VECES SALVAJE: una canción de cada tres lleva
  // el pico mucho más sucio — si lo fuera siempre, sería la nueva normalidad y no se oiría.
  const SUCIEDAD_POR_FASE = { intro: 0.15, groove: 0.3, build: 0.35, peak: NIVEL_DE_LA_SUCIEDAD, drop: NIVEL_DE_LA_SUCIEDAD, final: NIVEL_DE_LA_SUCIEDAD, outro: 0.15 };
  const PICO_SALVAJE = 0.8;
  const PICO_SALVAJE_UNA_CANCION_DE = 3;
  function picoSalvaje() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // REPARTIDO, NO AMONTONADO (2026-12-26, «a veces parece sucio en exceso»): sortear cada canción por su cuenta daba
    // una de cada tres a la larga, pero 8 de las 12 primeras de una sesión (la 3, 4, 5, 6 y 7 seguidas): el pico salvaje
    // era la normalidad justo al empezar y dejaba de oírse como excepción. Ahora las canciones van en tandas de tres y
    // en cada tanda hay UNA salvaje, que cae en la primera o en la segunda: la tercera siempre es normal, así que nunca
    // suenan dos salvajes seguidas ni al cambiar de tanda.
    const tanda = Math.floor(cancion / PICO_SALVAJE_UNA_CANCION_DE);
    const puestoEnLaTanda = cancion % PICO_SALVAJE_UNA_CANCION_DE;
    const puestoSalvaje = window.Semillas ? window.Semillas.indiceEstable(`hardtechno|pico-salvaje|tanda|${tanda}`, PICO_SALVAJE_UNA_CANCION_DE - 1) : tanda % (PICO_SALVAJE_UNA_CANCION_DE - 1);
    return puestoEnLaTanda === puestoSalvaje;
  }
  const suciedad = { ctx: null, salida: null, nivel: 0, musica: null, pasoAlto: null, conectada: false };
  // LA RAMA NO SE QUEDA ENGANCHADA (2026-11-03, rendimiento del hilo de audio): tras el primer pico de hard techno la
  // rama (paso alto, ×8, tanh 2x, paso bajo) seguía procesando el bus de música entero el resto de la sesión, en
  // todos los géneros, con la salida a 0. Callada del todo, se desengancha del bus; vuelve antes de abrirse.
  const SILENCIO_DE_LA_SUCIEDAD = 1e-4;

  function ramaDeSuciedad(ctx) {
    if (suciedad.ctx === ctx && suciedad.salida) return suciedad.salida;
    // Otro contexto (el render offline cambia window.audioCtx): la rama vieja se cierra, que no se quede abierta.
    if (suciedad.salida) { try { suciedad.salida.gain.value = 0; } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'contexto ya cerrado'); } suciedad.salida = null; suciedad.nivel = 0; }
    const musica = window.musicBus; const master = window.masterBus;
    if (!musica || !master || musica.context !== ctx || master.context !== ctx) return null;
    const pasoAlto = ctx.createBiquadFilter(); pasoAlto.type = 'highpass'; pasoAlto.frequency.value = 400; pasoAlto.Q.value = 0.7;
    // 4x (12-10): es el ÚNICO saturador donde el 4x se nota — con la mezcla real de hard techno, a 2x dejaba alias a
    // −43 dB de la rama (el resto de saturadores quedan a −84 o menos y van con tope de 2x). Un nodo: coste pequeño.
    const saturacion = ctx.createWaveShaper(); saturacion.oversample = '4x';
    saturacion.curve = Float32Array.from({ length: 1024 }, (unused, indice) => Math.tanh(((indice / 1023) * 2 - 1) * 6) * 0.8);
    const pasoBajo = ctx.createBiquadFilter(); pasoBajo.type = 'lowpass'; pasoBajo.frequency.value = 6500; pasoBajo.Q.value = 0.7;
    const salida = ctx.createGain(); salida.gain.value = 0;
    // El bus de música del hard techno va bajo (0,25): sin empuje la tanh trabaja en lineal y solo copia. ×8 para que muerda.
    const empuje = ctx.createGain(); empuje.gain.value = 8;
    musica.connect(pasoAlto); pasoAlto.connect(empuje); empuje.connect(saturacion); saturacion.connect(pasoBajo); pasoBajo.connect(salida); salida.connect(master);
    suciedad.ctx = ctx; suciedad.salida = salida;
    suciedad.musica = musica; suciedad.pasoAlto = pasoAlto; suciedad.conectada = true;
    return salida;
  }

  function suciedadDelPico(compasAbsoluto, clave, genero) {
    const enElPico = /^(peak|drop|final)$/.test(String(clave || ''));
    const deLaFase = enElPico && picoSalvaje() ? PICO_SALVAJE : (SUCIEDAD_POR_FASE[clave] || 0);
    const objetivo = genero === 'hardtechno' && window.HARDTECHNO_SUCIEDAD_DEL_PICO !== false ? deLaFase : 0;
    const ctx = window.audioCtx;
    if (!ctx || (objetivo === 0 && !suciedad.salida)) return;
    try {
      const salida = ramaDeSuciedad(ctx);
      if (!salida) return;
      if (objetivo > 0 && !suciedad.conectada) { suciedad.musica.connect(suciedad.pasoAlto); suciedad.conectada = true; }
      if (objetivo === 0 && suciedad.nivel === 0 && suciedad.conectada && salida.gain.value < SILENCIO_DE_LA_SUCIEDAD) {
        suciedad.musica.disconnect(suciedad.pasoAlto); suciedad.conectada = false;
      }
      if (objetivo === suciedad.nivel) return;
      // Entra en medio compás: el drop no espera, pero sin chasquido.
      salida.gain.setTargetAtTime(objetivo, instanteDelCompas(ctx, compasAbsoluto), duracionDelCompas() * 0.15);
      suciedad.nivel = objetivo;
    } catch (error) { window.RedDeFallos?.avisar(error, 'duros-que-respiran: suciedad del pico'); }
  }

  /** Devuelve todo a como estaba (al salir de estos géneros o con el knob apagado). */
  function soltar() {
    if (suciedad.salida) suciedadDelPico(0, '', '');
    window.BarajaDeBreaks?.breakDelCompas?.(0, null);
    if (estado.fase === null) return;
    for (const pista of PISTAS_DEL_BAJO) llevarFiltro(pista, 20000, 0.05);
    abrirCharles(false);
    reverbDeLaPalmada(false);
    estado.fase = null;
  }

  /** Una vez por compás, desde run-bar. */
  function aplicarCompas(compasAbsoluto) {
    const state = window.state || {};
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (!activo(genero) || !state.autoComposerEnabled) { soltar(); return; }
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compasAbsoluto) : null;
    const clave = fase && fase.key ? String(fase.key).toLowerCase() : 'groove';
    gritoDelPico(compasAbsoluto, clave, genero);
    suciedadDelPico(compasAbsoluto, clave, genero);
    window.BarajaDeBreaks?.breakDelCompas?.(compasAbsoluto, clave);
    if (clave === estado.fase) return;   // la fase no ha cambiado: lo de la fase ya está puesto
    estado.fase = clave;
    // El break «filtro al rumble» del techno (baraja de breaks del club, escenas-ab.js) cierra el bajo más hondo.
    const corte = clave === 'break' && window.BarajaDeBreaks?.tipoDeBreakDeClub?.(genero) === 'filtro-al-rumble' ? 160 : (CORTE_POR_FASE[clave] ?? 20000);
    const segundos = (LLEGADA_EN_COMPASES[clave] ?? 0.5) * duracionDelCompas();
    for (const pista of PISTAS_DEL_BAJO) llevarFiltro(pista, pista === 'texture' && clave === 'break' ? 600 : corte, segundos);
    abrirCharles(/^(peak|drop|final)$/.test(clave));
    reverbDeLaPalmada(clave === 'break');
  }

  // Los ayudantes de filtro, tiempo y gritos los usa también la baraja de breaks (src/autodj/baraja-de-breaks.js).
  window.DurosQueRespiran = { aplicarCompas, soltar, estado, gritos, sonarGrito, CORTE_POR_FASE, suciedad, GRITOS, llevarFiltro, canalMelodico, instanteDelCompas, duracionDelCompas };
})();
