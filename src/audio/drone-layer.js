/**
 * DRONE LAYER — el SUELO grave de ingravidez (afinado a la tónica de la canción)
 * ============================================================================
 * Lo que faltaba para "trasladar a otra dimensión": un fundamento grave sostenido,
 * sin ritmo, casi infrasónico, que da profundidad FÍSICA y ancla la armonía. La capa
 * cósmica de atmosphere ya tenía un sub, pero a frecuencia FIJA (38/57 Hz) → no sigue
 * la tónica y puede chocar. Este drone se AFINA a la tónica de la canción
 * (state.autoComposerphraseRoot) y la sigue con glide lento al rerollar.
 *
 * Estructura: fundamental (octava grave) + sub (otra octava abajo, peso corporal) +
 * quinta justa (refuerzo armónico tenue). Filtro lowpass que RESPIRA muy lento y un
 * swell de nivel → el suelo no es estático, "respira" como el resto de ingravidez.
 *
 * Gobierno por compás desde run-bar (setDroneForBar): solo ingravidez a plena, ambient/
 * newage a media. Bus = musicBus (como atmosphere). Flag: window.DRONE_LAYER = false.
 */
(function () {
  'use strict';

  // celtic: suelo SUB que respira bajo la música atlántica (la "producción contemporánea abajo"
  // estilo gaita de escenario) + bordón-pedal FIJO en la tónica (gaita). Presente pero no protagonista.
  // CELTA A LA MITAD (2026-09-13). Medido por atribución: esta capa ES la dueña de los
  // 40-80 Hz de celta (quitarla entera: -2,3 dB en esa banda y +5-7 puntos de presencia; el
  // bordón de la gaita, el sospechoso de siempre, no mueve esa banda ni medio dB). Con 0,6
  // el colchón se comía la mitad de la energía del tema en graves y dejaba al conjunto sin
  // aire: 50-53 % en 40-80 contra un 22 % de presencia.
  // La curva tiene un codo en la mitad: 0,6→0,3 da +3,8 puntos de presencia y -1,4 dB en
  // 40-80; seguir bajando a 0,15 solo añade +1,3 más. Se elige el codo, no el extremo: el
  // drone da el SUELO TONAL de celta (bass-line-generator cuenta con él para no doblar el
  // contrabajo) y quitarlo del todo cambiaría el carácter. Los demás géneros no se tocan:
  // ahí el colchón ES el género y están validados de oído.
  const DRONE_GENRE_INTENSITY = { ingravidez: 1.0, ambient: 0.45, newage: 0.4, celtic: 0.3 };

  // CAPA DE DIDGERIDOO (samples CC0 de VCSL, drones sostenidos): le da al suelo grave
  // un TIMBRE orgánico (el "buzz" armónico del aerófono) que la síntesis pura no tiene.
  // Los 3 archivos son round-robin de la MISMA nota (afinados a C#2 = MIDI 37) → variación
  // tímbrica entre canciones sin desafinar. No pasa por el lowpass de 110 Hz del sub (que
  // lo aplanaría): tiene su propia cadena con un lowpass más alto que conserva el carácter.
  // Opt-out: window.DRONE_DIDGERIDOO = false.
  const DIDGE_FILES = [
    'assets/multisamples/ready-lite/didgeridoo/didgeridoo-Csharp2-rr1.wav',
    'assets/multisamples/ready-lite/didgeridoo/didgeridoo-Csharp2-rr2.wav',
    'assets/multisamples/ready-lite/didgeridoo/didgeridoo-Csharp2-rr3.wav',
  ];
  const DIDGE_ROOT_MIDI = 37; // C#2 (~69.3 Hz), fundamental real medida de los samples

  const state = {
    built: false,
    ctx: null,
    oscFund: null, oscSub: null, oscFifth: null, gSub: null,
    masterGain: null, lowpass: null,
    swellDepth: null,     // profundidad del swell de respiración (modulada por la fase del viaje)
    rootMidi: null,       // pitch class de la tónica en octava grave (MIDI ~24-35)
    lastIntensity: 0,
    breathe: null,        // nodo con el swell de respiración (entrada de la capa de didge)
    didgeBuffers: [],     // buffers decodificados de los 3 samples (round-robin)
    didgeFilter: null,    // lowpass propio del didge (~2.5 kHz, conserva el buzz)
    didgeVoice: null, didgeVoiceGain: null, // fuente viva + su ganancia (para crossfade al rerollar)
    didgeRrIndex: 0,      // round-robin: qué muestra suena
    didgeLoading: false,
    ultimoSoploCompas: null, // compás del último soplo de didge (apariciones en sueño)
  };

  function getCtx() {
    return window.audioCtx || (window.state && window.state.audioContext) || null;
  }

  // MIDI → Hz.
  function midiToHz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  // EL SUB QUE NADIE OYE Y TODOS PAGAN (2026-09-13). El sub del drone es una sinusoide a
  // root-12, y root vive en MIDI 24-35 → el sub cae en MIDI 12-23 = 16-31 Hz: INFRASÓNICO.
  // No se oye en un móvil, ni en un portátil, ni en unos auriculares normales, pero es la
  // segunda voz más fuerte de la capa (ganancia 0,42), el lowpass de 110 Hz la deja pasar
  // entera y se come el headroom del máster empujando el limitador — que es lo que APLASTA
  // todo lo demás. Encaja con lo medido en celta el 09-12: 46 % de la energía entre 20 y
  // 40 Hz y solo un 4 % por encima de 800 Hz ("sin brillo"), con una capa CONTINUA de
  // 21-26 Hz que no se había podido atribuir a nadie. Es esta.
  // TRES MODOS, y el plegado NO era la respuesta (2026-09-13, segunda vuelta). Plegar el sub
  // a la octava audible lo deja en MIDI 24-35… que es EXACTAMENTE donde está la fundamental:
  // dos sinusoides al unísono. Eso no quita energía, la MUEVE — medido: 20-40 Hz 10,8 % →
  // 1,9 %, pero 40-80 Hz 48 % → 56 % y el brillo igual (800-4k 21,2 % → 21,1 %). O sea,
  // subirle el volumen a la fundamental con pasos extra. Lo que hace falta es lo contrario:
  // que esa energía DESAPAREZCA y el resto de la mezcla respire bajo el limitador.
  //   'apagado'  — sin sub cuando cae en infrasónico (queda fundamental + quinta)
  //   'plegado'  — al unísono con la fundamental (equivale a subir gFund)
  //   'suena'    — como estaba: sine de 16-31 Hz que nadie oye
  // Knob: window.DRONE_SUB_GRAVE_MODO.
  const SUB_MIDI_MINIMO = 24;          // C1 ≈ 32,7 Hz: el suelo de lo que un altavoz real da
  function modoDelSubGrave() {
    const modo = String(window.DRONE_SUB_GRAVE_MODO || '').toLowerCase();
    return (modo === 'plegado' || modo === 'suena') ? modo : 'apagado';
  }
  // MIDI del sub, o null si en este modo no debe sonar.
  function subMidiDelDrone(root) {
    const sub = root - 12;
    if (sub >= SUB_MIDI_MINIMO) return sub;      // ya es audible: nadie discute
    const modo = modoDelSubGrave();
    if (modo === 'suena') return sub;
    if (modo === 'apagado') return null;
    let plegado = sub;
    while (plegado < SUB_MIDI_MINIMO) plegado += 12;
    return plegado;
  }

  // Tónica de la canción (phraseRoot, ~48=C3) bajada a la octava 1 (MIDI 24-35, 32-62 Hz)
  // = el registro del "suelo" físico. Solo importa la pitch class.
  function droneRootFromSong() {
    const st = window.state || {};
    // CELTA: bordón de GAITA = pedal FIJO en la tónica de la canción. Un bagpipe real NO sigue el
    // acorde: drona la tónica mientras la melodía se mueve ENCIMA (de ahí la tensión modal). Si el
    // drone siguiera autoComposerPhraseRoot (que se mueve con i-bVII-IV), dejaría de ser un bordón.
    // Lo fijamos una vez por canción (autoComposerSongCounter) y lo mantenemos hasta el reroll.
    if (String(st.autoComposerGenre || '').toLowerCase() === 'celtic') {
      const songId = Number(st.autoComposerSongCounter) || 0;
      if (state.celtaDroneSong !== songId || !Number.isFinite(state.celtaDronePc)) {
        const pr = Number(st.autoComposerPhraseRoot);
        state.celtaDronePc = Number.isFinite(pr) ? (((Math.round(pr) % 12) + 12) % 12) : 0;
        state.celtaDroneSong = songId;
      }
      return 24 + state.celtaDronePc;
    }
    // + keyShift (medley celta / modulación de banda): sin esto el bordón se quedaba en
    // la tónica VIEJA mientras toda la banda subía el tono — el glide lento del drone
    // hace la subida musical (el bordón "se desliza" al tono nuevo).
    const phraseRoot = Number(st.autoComposerPhraseRoot) + (Number(st.autoComposerKeyShift) || 0);
    const pc = Number.isFinite(phraseRoot) ? (((Math.round(phraseRoot) % 12) + 12) % 12) : 0;
    return 24 + pc; // C1..B1
  }

  // Octava del didge más cercana a su nota natural (C#2=37) para la pitch-class de la
  // tónica → pitch-shift acotado a ±6 semitonos (el buzz conserva su carácter; bajar/subir
  // más lo vuelve fangoso o "ardilla"). rootLow viene de droneRootFromSong() (MIDI 24-35).
  function didgeDestMidi(rootLow) {
    const pc = (((rootLow % 12) + 12) % 12);
    return pc + 12 * Math.round((DIDGE_ROOT_MIDI - pc) / 12); // ∈ [31, 43]
  }

  // Decodifica los 3 samples una sola vez; al terminar arranca la voz a la tónica actual.
  function loadDidgeBuffers(ctx) {
    if (window.DRONE_DIDGERIDOO === false) return;
    if (state.didgeBuffers.length || state.didgeLoading) return;
    state.didgeLoading = true;
    Promise.all(DIDGE_FILES.map((url) =>
      fetch(url).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab))
    )).then((buffers) => {
      state.didgeBuffers = buffers;
      state.didgeLoading = false;
      if (state.rootMidi != null) startDidgeVoice(state.rootMidi, 1.5);
    }).catch(() => { state.didgeLoading = false; }); // degradación elegante: queda el drone sintético
  }

  // Arranca (o cruza a) una voz de didge: nueva muestra del round-robin, pitcheada a la
  // tónica, en loop por su zona estable, con crossfade lento desde la voz anterior.
  function startDidgeVoice(rootLow, fadeSec) {
    if (window.DRONE_DIDGERIDOO === false) return;
    // El didge es timbre étnico/ambient (ingravidez/ambient/newage). En CELTA el suelo es un
    // drone de osciladores limpio (bordón de gaita) — sin buzz de didgeridoo, que sonaría ajeno.
    if (String(window.state && window.state.autoComposerGenre || '').toLowerCase() === 'celtic') return;
    if (!state.built || !state.ctx || !state.didgeBuffers.length || !state.didgeFilter) return;
    const ctx = state.ctx;
    const buffer = state.didgeBuffers[state.didgeRrIndex % state.didgeBuffers.length];
    state.didgeRrIndex++;
    const t = ctx.currentTime;

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 0;
    voiceGain.connect(state.didgeFilter);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = 0.6;
    src.loopEnd = Math.max(1.2, buffer.duration - 0.4); // evita ataque y cola
    src.playbackRate.value = Math.pow(2, (didgeDestMidi(rootLow) - DIDGE_ROOT_MIDI) / 12);
    src.connect(voiceGain);
    src.start(t, src.loopStart);

    const sleepMode = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    // Crossfade: la nueva voz entra, la vieja se va y se detiene.
    // sueño 0.24→0.42 (oído 2026-07-10 "le falta profundidad"): el colchón grave
    // ES la cama del sueño — casi al nivel del modo viaje. Knob: SUENO_DRONE_LEVEL.
    const nivelSueno = Number.isFinite(Number(window.SUENO_DRONE_LEVEL)) ? Number(window.SUENO_DRONE_LEVEL) : 0.5;   // 0.42→0.5 (r248, "el didjeridú está muy bajo"): más presencia del bordón grave sin tapar
    voiceGain.gain.setTargetAtTime(sleepMode ? nivelSueno : 0.45, t, fadeSec || 1.5);
    const prevVoice = state.didgeVoice, prevGain = state.didgeVoiceGain;
    if (prevVoice && prevGain) {
      prevGain.gain.setTargetAtTime(0, t, fadeSec || 1.5);
      try { prevVoice.stop(t + (fadeSec || 1.5) * 4 + 1); } catch (e) { window.RedDeFallos?.avisar(e, "ya detenida"); }
      // FUGA (auditoría 07-15): la voz vieja se paraba pero NUNCA se desconectaba →
      // cada reroll de canción dejaba un par BufferSource+Gain colgado de didgeFilter
      // (decenas/hora en órbita) esperando a un GC perezoso. Barrer al terminar, con
      // safety-timer por si onended no llega (ctx suspendido).
      let didgeVozBarrida = false;
      const barreVozDidgeVieja = () => {
        if (didgeVozBarrida) return;
        didgeVozBarrida = true;
        try { prevVoice.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { prevGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      };
      prevVoice.onended = barreVozDidgeVieja;
      setTimeout(barreVozDidgeVieja, ((fadeSec || 1.5) * 4 + 4) * 1000);
    }
    state.didgeVoice = src;
    state.didgeVoiceGain = voiceGain;
  }

  // ---------- SOPLOS DE DIDGERIDOO (modo sueño) ----------
  // Oído 2026-07-30: "el didgeridoo podía estar presente de vez en cuando". Y la capa ya
  // estaba sonando — el problema es que sonaba SIEMPRE. Un drone en bucle, sin ataque y
  // sin modulación, se funde con el suelo grave y deja de identificarse como instrumento:
  // pasa a ser "el zumbido". Lo que hace reconocible a un didgeridoo es el SOPLO (la
  // respiración circular que empuja) y el wobble de boca y lengua sobre el armónico.
  //
  // Así que sobre el colchón se añaden APARICIONES: cada 16 compases como mínimo, con
  // probabilidad por compás, entra un soplo desde el ataque real del sample, con su
  // propio filtro moviéndose a 0,7-1,3 Hz, un poco por encima del colchón, y se va.
  // Se cuenta en COMPASES y no en segundos a propósito: un temporizador de pared no
  // existe cuando el modo radio pre-renderiza, y el gesto desaparecería del render.
  // Knobs: window.SUENO_DIDGE_GESTOS = false, window.SUENO_DIDGE_GESTO_LEVEL (def 0.8).
  const SOPLO_SEPARACION_COMPASES = 16;   // ~60-90 s a los tempos de sueño
  const SOPLO_PROBABILIDAD_COMPAS = 0.12; // → media de ~24 compases entre soplos

  function soplarDidge() {
    if (!state.built || !state.ctx || !state.didgeBuffers.length || !state.breathe) return;
    const ctx = state.ctx;
    const ahora = ctx.currentTime;
    // Muestra distinta de la que sostiene el colchón, para que el soplo no sea el mismo
    // bucle un poco más alto: tiene que sonar a otra embocadura.
    const indiceSoplo = (state.didgeRrIndex + 1) % state.didgeBuffers.length;
    const buffer = state.didgeBuffers[indiceSoplo];

    const filtroSoplo = ctx.createBiquadFilter();
    filtroSoplo.type = 'lowpass';
    filtroSoplo.frequency.value = 3200;   // más abierto que el colchón (2500): el buzz asoma
    filtroSoplo.Q.value = 1.2;
    // Wobble de boca: el barrido de formante que distingue un didgeridoo tocado de un
    // tubo soplado. Lento en sueño (0,7-1,3 Hz) — insinúa el gesto, no lo agita.
    const wobble = ctx.createOscillator();
    wobble.type = 'sine';
    wobble.frequency.value = 0.7 + AzarDeAudio.tirar() * 0.6;
    const profundidadWobble = ctx.createGain();
    profundidadWobble.gain.value = 1100;
    wobble.connect(profundidadWobble);
    profundidadWobble.connect(filtroSoplo.frequency);

    const ganciaSoplo = ctx.createGain();
    ganciaSoplo.gain.value = 0.0001;
    filtroSoplo.connect(ganciaSoplo);
    ganciaSoplo.connect(state.breathe);

    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.loop = true;                    // el sample dura 10-15 s; el gesto puede pasarse
    fuente.loopStart = 0.6;
    fuente.loopEnd = Math.max(1.2, buffer.duration - 0.4);
    const raizActual = state.rootMidi != null ? state.rootMidi : droneRootFromSong();
    fuente.playbackRate.value = Math.pow(2, (didgeDestMidi(raizActual) - DIDGE_ROOT_MIDI) / 12);
    fuente.connect(filtroSoplo);

    // Envolvente del soplo: entra en 3,5 s (nadie se despierta con una rampa así, pero
    // sí se percibe como algo que LLEGA), se sostiene 10-18 s y se retira en 7 s.
    const nivelBase = Number.isFinite(Number(window.SUENO_DIDGE_GESTO_LEVEL))
      ? Number(window.SUENO_DIDGE_GESTO_LEVEL) : 0.8;
    const entrada = 3.5;
    const sostenido = 10 + AzarDeAudio.tirar() * 8;
    const salida = 7;
    ganciaSoplo.gain.setValueAtTime(0.0001, ahora);
    ganciaSoplo.gain.linearRampToValueAtTime(nivelBase, ahora + entrada);
    ganciaSoplo.gain.setValueAtTime(nivelBase, ahora + entrada + sostenido);
    ganciaSoplo.gain.linearRampToValueAtTime(0.0001, ahora + entrada + sostenido + salida);

    const finSoplo = ahora + entrada + sostenido + salida;
    fuente.start(ahora, fuente.loopStart);
    wobble.start(ahora);
    try { fuente.stop(finSoplo + 0.2); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    try { wobble.stop(finSoplo + 0.2); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    // Barrido explícito (misma lección que la voz vieja del colchón: onended puede no
    // llegar con el contexto suspendido y el subgrafo se queda colgando de breathe).
    let soploBarrido = false;
    const barrerSoplo = () => {
      if (soploBarrido) return;
      soploBarrido = true;
      try { fuente.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { wobble.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { profundidadWobble.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { filtroSoplo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { ganciaSoplo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    fuente.onended = barrerSoplo;
    setTimeout(barrerSoplo, (finSoplo - ahora + 4) * 1000);
  }

  // ¿Toca soplo en este compás? Solo en sueño, con separación mínima y algo de azar.
  function quizaSoplarDidge() {
    if (window.DRONE_DIDGERIDOO === false) return;
    if (!state.didgeBuffers.length) return;
    const compas = getRuntimeBar();
    // El contador de compases vuelve a cero al parar y arrancar: sin esto, el soplo se
    // quedaba esperando a un compás futuro que ya no iba a llegar nunca.
    if (state.ultimoSoploCompas != null && compas < state.ultimoSoploCompas) state.ultimoSoploCompas = null;
    if (state.ultimoSoploCompas != null && compas - state.ultimoSoploCompas < SOPLO_SEPARACION_COMPASES) return;
    // Primer soplo: no nada más arrancar — que la cama se asiente antes.
    if (state.ultimoSoploCompas == null) { state.ultimoSoploCompas = compas + 8; return; }
    if (AzarDeAudio.tirar() > SOPLO_PROBABILIDAD_COMPAS) return;
    state.ultimoSoploCompas = compas;
    soplarDidge();
  }

  function build(ctx) {
    // ctx-check cross-context (ver kick-rumble): reconstruir si el contexto cambió.
    if (state.built && state.ctx === ctx) return true;
    state.built = false;
    try {
      const out = window.busDelContexto(ctx, window.musicBus, window.masterBus);

      state.masterGain = ctx.createGain();
      state.masterGain.gain.value = 0; // entra por fade

      // Lowpass que respira (suelo cálido, sin agudos): cutoff 70-150 Hz vía LFO ~0.02 Hz.
      state.lowpass = ctx.createBiquadFilter();
      state.lowpass.type = 'lowpass';
      state.lowpass.frequency.value = 110;
      state.lowpass.Q.value = 0.5;
      const cutLfo = ctx.createOscillator(); cutLfo.type = 'sine'; cutLfo.frequency.value = 0.02;
      const cutDepth = ctx.createGain(); cutDepth.gain.value = 40; // ±40 Hz alrededor de 110
      cutLfo.connect(cutDepth); cutDepth.connect(state.lowpass.frequency);

      // Swell de nivel muy lento (~0.03 Hz) → el suelo "respira".
      const swell = ctx.createOscillator(); swell.type = 'sine'; swell.frequency.value = 0.03;
      const swellDepth = ctx.createGain(); swellDepth.gain.value = 0.22;
      const breathe = ctx.createGain(); breathe.gain.value = 0.78;
      swell.connect(swellDepth); swellDepth.connect(breathe.gain);
      state.swellDepth = swellDepth; // se modula por la fase del viaje en setDroneForBar
      state.breathe = breathe;       // entrada compartida por la capa de didgeridoo

      const root = droneRootFromSong();
      state.rootMidi = root;

      // Fundamental (sine, octava grave) + sub (-12, peso corporal) + quinta (+7, tenue).
      state.oscFund = ctx.createOscillator(); state.oscFund.type = 'sine';
      state.oscFund.frequency.value = midiToHz(root);
      state.oscSub = ctx.createOscillator(); state.oscSub.type = 'sine';
      const subMidiInicial = subMidiDelDrone(root);
      // Sin sub audible: el oscilador se queda en la fundamental y su ganancia va a 0 (más
      // simple y seguro que no crearlo: setDroneForBar y el stop siguen encontrándolo).
      state.oscSub.frequency.value = midiToHz(subMidiInicial != null ? subMidiInicial : root);
      state.oscFifth = ctx.createOscillator(); state.oscFifth.type = 'triangle';
      state.oscFifth.frequency.value = midiToHz(root + 7);

      const gFund = ctx.createGain(); gFund.gain.value = 0.55;
      const gSub = ctx.createGain(); gSub.gain.value = subMidiInicial != null ? 0.42 : 0;
      state.gSub = gSub;
      const gFifth = ctx.createGain(); gFifth.gain.value = 0.13;
      state.oscFund.connect(gFund); state.oscSub.connect(gSub); state.oscFifth.connect(gFifth);
      gFund.connect(state.lowpass); gSub.connect(state.lowpass); gFifth.connect(state.lowpass);

      state.lowpass.connect(breathe); breathe.connect(state.masterGain);
      state.masterGain.connect(out);
      // Refs para la PODA por desconexión (auditoría 07-15): los 7 osciladores del
      // drone seguían corriendo a gain 0 en todos los géneros tras pisar ingravidez.
      state.salidaBus = out;
      state.salidaConectada = true;

      // INGRÁVIDO: deriva microtonal lentísima e independiente por voz (±6-7 cents) en
      // rates inconmensurables → el suelo no es un pitch rígido: "flota" y respira sin
      // sonar desafinado (el "untethered" del espacio profundo).
      const derivaFund = ctx.createOscillator(); derivaFund.type = 'sine'; derivaFund.frequency.value = 0.021;
      const derivaFundDepth = ctx.createGain(); derivaFundDepth.gain.value = 6;
      derivaFund.connect(derivaFundDepth); derivaFundDepth.connect(state.oscFund.detune);
      const derivaFifth = ctx.createOscillator(); derivaFifth.type = 'sine'; derivaFifth.frequency.value = 0.013;
      const derivaFifthDepth = ctx.createGain(); derivaFifthDepth.gain.value = 7;
      derivaFifth.connect(derivaFifthDepth); derivaFifthDepth.connect(state.oscFifth.detune);
      [state.oscFund, state.oscSub, state.oscFifth, cutLfo, swell, derivaFund, derivaFifth].forEach((o) => o.start());

      // Capa orgánica de didgeridoo: filtro propio (conserva el buzz, doma agudos) → breathe.
      state.didgeFilter = ctx.createBiquadFilter();
      state.didgeFilter.type = 'lowpass';
      state.didgeFilter.frequency.value = 2500;
      state.didgeFilter.Q.value = 0.5;
      state.didgeFilter.connect(breathe);
      loadDidgeBuffers(ctx); // async; cuando termine arranca la voz a la tónica actual

      state.built = true;
      state.ctx = ctx;
      return true;
    } catch (err) {
      state.built = false;
      return false;
    }
  }

  // Reafina los osciladores a una tónica nueva con glide LENTO (3 s) — el suelo se
  // desliza a la nueva tonalidad sin saltos al rerollar de canción.
  function reafinar(root) {
    if (!state.built || !state.ctx) return;
    const t = state.ctx.currentTime;
    state.oscFund.frequency.setTargetAtTime(midiToHz(root), t, 3);
    const subMidi = subMidiDelDrone(root);
    state.oscSub.frequency.setTargetAtTime(midiToHz(subMidi != null ? subMidi : root), t, 3);
    // La tónica cambia de canción: un root nuevo puede sacar al sub del infrasónico o meterlo.
    if (state.gSub) state.gSub.gain.setTargetAtTime(subMidi != null ? 0.42 : 0, t, 3);
    state.oscFifth.frequency.setTargetAtTime(midiToHz(root + 7), t, 3);
    state.rootMidi = root;
    // El didge sigue la tónica cruzando a otra muestra (variación por canción) ya pitcheada.
    if (state.didgeBuffers.length) startDidgeVoice(root, 2.5);
  }

  function getRuntimeBar() {
    const st = window.state || {};
    if (Number.isFinite(Number(st.currentBar))) return Math.max(0, Math.floor(Number(st.currentBar)));
    if (Number.isFinite(Number(st.autoComposerBarCounter))) return Math.max(0, Math.floor(Number(st.autoComposerBarCounter)));
    const steps = Math.max(1, Number(window.STEPS) || 16);
    return Math.max(0, Math.floor((Number(st.playbackStepCounter) || Number(st.currentStep) || 0) / steps));
  }

  // Llamada por compás desde run-bar. Activa/desactiva por género, sigue la tónica.
  function setDroneForBar() {
    // Parado, el suelo se va (2026-11-03): sus osciladores no paran nunca y sonaban en pausa en cuanto el teclado o el mando
    // reabrían la salida. El stop llama aquí; el primer compás del Play siguiente lo vuelve a subir.
    if (window.DRONE_LAYER === false || !(window.state && window.state.playing)) {
      if (state.built && state.lastIntensity > 0) {
        state.masterGain.gain.setTargetAtTime(0, state.ctx.currentTime, 1.2);
        state.lastIntensity = 0;
      }
      return;
    }
    const genre = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
    const sleepMode = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    // Duck en órbita (07-12 "bajo tapado"): el dron era el residuo GRAVE (414 Hz,
    // −33 dB) que sobrevivía con todo muteado — en órbita cede como el resto del
    // colchón para que el sub del bajo tenga sitio. Ver orbita-mode.js.
    const duckOrbita = (typeof window.orbitaAmbientDuck === 'function') ? window.orbitaAmbientDuck() : 1;
    // DRONE_NIVEL: multiplicador global (def 1) para poder medir la curva del colchón en
    // A/B sin tocar la tabla. Es LA palanca del peso de graves en celta — medido el
    // 2026-09-13: quitar esta capa entera se lleva 2,3 dB de la banda 40-80 y sube la
    // presencia 5-7 puntos; el bordón de gaita, en cambio, no mueve esa banda.
    const nivelGlobal = Number.isFinite(Number(window.DRONE_NIVEL)) ? Math.max(0, Number(window.DRONE_NIVEL)) : 1;
    const intensidad = (DRONE_GENRE_INTENSITY[genre] || 0) * (sleepMode ? 0.72 : 1) * duckOrbita * nivelGlobal;
    // No construir hasta que un género de drone lo pida (coste cero fuera de ingravidez).
    if (intensidad <= 0 && !state.built) return;
    // PODA POR DESCONEXIÓN (auditoría 07-15): con el género sin drone, los 7 osciladores
    // seguían procesando a gain 0 para siempre. Tras la cola del fade se desconecta el
    // master del bus (Chrome no procesa subgrafos sin camino a destination); al volver
    // a un género con drone se reconecta ANTES de subir el nivel.
    if (intensidad <= 0 && state.built) {
      if (state.lastIntensity > 0) {
        state.masterGain.gain.setTargetAtTime(0, state.ctx.currentTime, 1.2);
        state.lastIntensity = 0;
      }
      if (state.salidaConectada && !state.podaTimer) {
        state.podaTimer = setTimeout(() => {
          state.podaTimer = null;
          const generoAhora = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
          if ((DRONE_GENRE_INTENSITY[generoAhora] || 0) > 0) return;
          try { state.masterGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          state.salidaConectada = false;
        }, 6000);
      }
      return;
    }
    if (state.built && !state.salidaConectada) {
      try { state.masterGain.connect(state.salidaBus); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
      state.salidaConectada = true;
    }
    if (state.podaTimer) { clearTimeout(state.podaTimer); state.podaTimer = null; }
    const ctx = getCtx();
    if (!ctx) return;
    if (!build(ctx)) return;

    // Seguir la tónica de la canción.
    let rootObjetivo = droneRootFromSong();
    if (sleepMode && typeof window.getIngravidezSleepMotion === 'function') {
      const motion = window.getIngravidezSleepMotion(getRuntimeBar());
      const drift = Number(motion && motion.droneDegree) || 0;
      rootObjetivo += Math.max(-7, Math.min(7, drift));
    }
    if (rootObjetivo !== state.rootMidi) reafinar(rootObjetivo);

    // Nivel objetivo por género (fade lento). El drone es SUELO: presente pero no
    // protagonista (no debe tapar la melodía ni el sub de la atmósfera).
    // VIAJE: al ascender hacia el cosmos, el suelo grave se DESVANECE — pierdes la
    // gravedad, "despegas". Tierra (fase 0) = drone pleno; confines (fase 1) = un
    // susurro. Fuera del viaje, comportamiento normal.
    const viaje = window.ingravidezJourney;
    const gravedad = sleepMode ? 0.78 : ((viaje && viaje.active) ? (1 - 0.92 * viaje.phase01) : 1);
    const objetivo = 0.16 * intensidad * gravedad;
    if (Math.abs(objetivo - state.lastIntensity) > 0.001) {
      state.masterGain.gain.setTargetAtTime(objetivo, ctx.currentTime, 1.5);
      state.lastIntensity = objetivo;
    }

    // DINÁMICA QUE RESPIRA CON EL VIAJE: el hueco "la dinámica no respira" del informe pedía
    // compresión fuerte en tierra y suelta en el vacío. NO se toca el compresor MAESTRO (lo
    // escriben el lazo de loudness del AutoDJ, gain-staging y mastering-chain → modularlo por
    // fase se pelearía y desestabilizaría el loudness). En su lugar, la respiración de gravedad
    // se expresa AQUÍ, en el swell del propio drone (sub-grave de ingravidez, sin tocar el
    // máster): en tierra el suelo respira FIRME y contenido (gravedad = anclaje, swell 0.22);
    // al entrar en disolución/órbita la respiración se ENSANCHA (el suelo se mece, "untethered").
    // Como el drone aún suena en esa zona media (gravedad 0.83→0.26), el contraste se percibe.
    if (state.swellDepth) {
      const fase = (viaje && viaje.active) ? viaje.phase01 : 0;
      const swellObjetivo = sleepMode
        ? 0.16
        : 0.22 + 0.30 * fase;   // 0.22 (tierra, firme) → 0.52 (órbita, mecido)
      state.swellDepth.gain.setTargetAtTime(swellObjetivo, ctx.currentTime, 2.0);
    }

    // Apariciones de didgeridoo (solo sueño): ver soplarDidge().
    if (sleepMode) quizaSoplarDidge();
  }

  window.setDroneForBar = setDroneForBar;
  window.__droneDiag = () => ({
    built: state.built,
    rootMidi: state.rootMidi,
    rootHz: state.rootMidi != null ? +midiToHz(state.rootMidi).toFixed(1) : null,
    nivel: state.masterGain ? +state.masterGain.gain.value.toFixed(3) : null,
    intensidad: state.lastIntensity,
    didge: {
      buffers: state.didgeBuffers.length,
      sonando: !!state.didgeVoice,
      rrIndex: state.didgeRrIndex,
      voiceGain: state.didgeVoiceGain ? +state.didgeVoiceGain.gain.value.toFixed(3) : null,
      destMidi: state.rootMidi != null ? didgeDestMidi(state.rootMidi) : null,
      ultimoSoploCompas: state.ultimoSoploCompas,
      compasActual: getRuntimeBar(),
    },
  });
  // Forzar un soplo AHORA para poder juzgarlo a oído sin esperar los ~24 compases.
  window.__droneSoplo = () => { soplarDidge(); return 'soplo lanzado'; };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[DroneLayer] cargado');
})();
