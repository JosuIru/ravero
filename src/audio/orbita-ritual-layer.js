/**
 * CORO RITUAL DE ÓRBITA 🛰🕯 — el misticismo, la épica y el ESCALOFRÍO.
 * ============================================================================
 * Petición 07-07: "misticismo/épica… casi lisérgico emocional… notas que erizan
 * la piel". El escalofrío musical (frisson) tiene mecánica conocida y esta capa
 * la implementa entera, sincronizada en una OLEADA de 16 compases:
 *
 *   1) CRESCENDO → APERTURA: los últimos 3 compases del ciclo un riser de ruido
 *      filtrado asciende (la expectativa); al cerrarse el ciclo, corte y BLOOM
 *      del coro (la liberación). Es la "subida" del trance.
 *   2) LA VOZ QUE ENTRA: en cada bloom emerge la voz "lágrima" — una 9ª sobre la
 *      tónica que RESUELVE deslizándose a la octava (apoyatura, el gesto que más
 *      frisson dispara según la literatura). En la llegada a los confines del
 *      viaje (ingravidez-journey.arrivalTime) el bloom es PROFUNDO: más voz, más
 *      glide — el momento de pelos de punta del trayecto.
 *   3) CORO ESPECTRAL CONTINUO: tónica+quinta+octava (sierra desafinada por
 *      pares) a través de dos FORMANTES que derivan lentísimo entre "oh"↔"ah" —
 *      un coro lejano no-humano, el ritual. Su presencia respira con la fase del
 *      viaje (apenas en la Tierra, pleno en el vacío) y con la oleada.
 *
 * Publica window.orbitaWave = { cycleBar, cycleLen, wave01, bloom } cada compás:
 * applyOrbitaDrums (orbita-mode.js) lo lee para densificar los hats en la cresta.
 *
 * Espejo de gaita-drone: update por compás (run-bar, idempotente, no-op fuera del
 * modo órbita) + parada en playback-stop (sin coro zombi). Nodos en AudioNodeRegistry.
 * Knobs: ORBITA_RITUAL_GAIN (def 0.15; 0 = coro y riser callados), ORBITA_WAVE_BARS (def 16, el
 * largo del ciclo épico). No hay interruptor ORBITA_RITUAL: la cabecera lo prometió desde julio y
 * nadie lo leyó ni lo echó de menos (cazado el 10-29 por el tope de knobs); la capa es identidad. El gap pre-drop de la
 * percusión vive en orbita-mode.js (ORBITA_PREDROP).
 */
(function () {
  'use strict';

  const REG_CATEGORY = 'orbita-ritual';

  // Coro: tónica (registro C3), quinta y octava — el intervalo del ritual, sin
  // tercera: la modalidad la pone la melodía fantasmal, el coro es el PORTAL.
  const CHANT_VOICES = [
    { semiOffset: 0, level: 0.9 },   // tónica — el cuerpo del coro
    { semiOffset: 7, level: 0.6 },   // quinta — la "ronqueta" cósmica
    { semiOffset: 12, level: 0.38 }, // octava — el aire
  ];
  const CHANT_BASE_MIDI = 48;        // tónica del coro en C3+pc (pecho, no barro)
  const RISER_ASCENT_BARS = 3;       // compases de subida del riser antes del bloom
  const DETUNE_CENTS = 4;            // desafinación del par de sierras (anchura del coro)

  let nodes = null;           // grafo vivo (null = coro parado)
  let nodesCtxOrb = null;      // ctx del grafo vivo (ctx-check cross-context)
  let noiseBuffer = null;     // ruido del riser (se crea una vez)
  let barCount = -1;          // compases vividos en modo órbita (solo diagnóstico)
  let lastCycleBar = -1;      // posición previa en el ciclo (detecta el giro = bloom)
  let lastPc = -1;
  let lastArrivalSeen = 0;    // último arrivalTime del viaje ya procesado

  // RELOJ DEL RITUAL (2026-10-21): en el render OFFLINE (radio, export, vara de oído) se compone
  // toda la canción ANTES de startRendering, con currentTime = 0 — así que el riser, el bloom, la
  // lágrima, el cometa, la computadora y el sónar se programaban TODOS en el segundo 0 y la radio
  // oía un coro plano sin oleada. En offline, la hora válida es el ancla del último paso programado
  // (+ un paso = inicio del compás que se compone). En vivo se sigue con currentTime, que es lo
  // que se calibró de oído.
  function relojRitual() {
    const esOffline = typeof audioCtx.startRendering === 'function';
    const ancla = Number(window.__ultimoPasoProgramadoEn);
    if (!esOffline || !(ancla > 0)) return audioCtx.currentTime;
    const bpm = Math.max(40, Math.min(220, Number((window.state || {}).bpm) || 120));
    return ancla + 60 / bpm / 4;
  }
  function ritualDest() {
    return (typeof musicBus !== 'undefined' && musicBus)
      || (typeof masterBus !== 'undefined' && masterBus)
      || audioCtx.destination;
  }
  function reg(node, kind) {
    const registry = window.AudioNodeRegistry;
    if (!registry) return null;
    return kind === 'osc' ? registry.registerOscillator(node, REG_CATEGORY) : registry.registerNode(node, REG_CATEGORY);
  }
  function markStarted(id) {
    const registry = window.AudioNodeRegistry;
    if (registry && id) { try { registry.markStarted(id); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
  }
  function releaseId(id) {
    const registry = window.AudioNodeRegistry;
    if (registry && id) { try { registry.release(id); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
  }

  function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  // Tónica de la canción → pitch-class (mismo criterio que gaita-drone).
  function tonicPc() {
    const root = Number((window.state && window.state.autoComposerPhraseRoot)) || 48;
    return ((Math.round(root) % 12) + 12) % 12;
  }

  function ritualActive() {
    const st = window.state;
    if (!st || !st.playing || !st.autoComposerEnabled) return false;
    return typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
  }

  function ensureNoiseBuffer() {
    if (noiseBuffer) return noiseBuffer;
    const sampleCount = Math.floor(audioCtx.sampleRate * 2);
    const buffer = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) data[i] = AzarDeAudio.tirar() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  }

  // Par de sierras desafinadas ±4 cents → gain de voz → entrada de formantes.
  // El par bate lentísimo = la anchura "de coro" sin chorus artificial.
  function buildVoicePair(freq, level, formantIn, now, ids) {
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.value = level;
    voiceGain.connect(formantIn);
    ids.push(reg(voiceGain));
    const oscillators = [];
    [-DETUNE_CENTS, DETUNE_CENTS].forEach((cents) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      try { osc.detune.value = cents; } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      osc.connect(voiceGain);
      osc.start(now);
      const oscId = reg(osc, 'osc');
      markStarted(oscId);
      ids.push(oscId);
      oscillators.push(osc);
    });
    return { oscillators, gain: voiceGain };
  }

  function buildGraph() {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    const now = relojRitual();
    const ids = [];

    // master (presencia del viaje) ← panner ← chantEnv (oleada) ← lowpass ← mix de formantes
    const master = audioCtx.createGain();
    master.gain.value = 0.0001;
    master.connect(ritualDest());
    ids.push(reg(master));

    let panner = null;
    try { panner = audioCtx.createStereoPanner(); } catch (e) { panner = null; }
    const chantEnv = audioCtx.createGain();
    chantEnv.gain.value = 0.0001;
    if (panner) { chantEnv.connect(panner); panner.connect(master); ids.push(reg(panner)); }
    else chantEnv.connect(master);
    ids.push(reg(chantEnv));

    // FORMANTES compartidos: dos bandas vocálicas + un paso-bajo de "pecho".
    // Las frecuencias derivan lentísimo entre "oh" (480/920) y "ah" — la boca
    // del coro moviéndose: espectral, vivo, nunca un acorde congelado.
    const formantIn = audioCtx.createGain(); formantIn.gain.value = 1;
    const formantMix = audioCtx.createGain(); formantMix.gain.value = 1;
    const formantLow = audioCtx.createBiquadFilter();
    formantLow.type = 'bandpass'; formantLow.frequency.value = 480; formantLow.Q.value = 8;
    const formantHigh = audioCtx.createBiquadFilter();
    formantHigh.type = 'bandpass'; formantHigh.frequency.value = 920; formantHigh.Q.value = 9;
    const chestLowpass = audioCtx.createBiquadFilter();
    chestLowpass.type = 'lowpass'; chestLowpass.frequency.value = 300;
    const formantLowGain = audioCtx.createGain(); formantLowGain.gain.value = 1.0;
    const formantHighGain = audioCtx.createGain(); formantHighGain.gain.value = 0.8;
    const chestGain = audioCtx.createGain(); chestGain.gain.value = 0.5;
    formantIn.connect(formantLow); formantLow.connect(formantLowGain); formantLowGain.connect(formantMix);
    formantIn.connect(formantHigh); formantHigh.connect(formantHighGain); formantHighGain.connect(formantMix);
    formantIn.connect(chestLowpass); chestLowpass.connect(chestGain); chestGain.connect(formantMix);
    const airLowpass = audioCtx.createBiquadFilter();
    airLowpass.type = 'lowpass'; airLowpass.frequency.value = 2400;
    formantMix.connect(airLowpass); airLowpass.connect(chantEnv);
    [formantIn, formantMix, formantLow, formantHigh, chestLowpass,
      formantLowGain, formantHighGain, chestGain, airLowpass].forEach((n) => ids.push(reg(n)));

    // LFOs: deriva vocálica (dos velocidades desfasadas) + órbita de paneo lenta.
    const vowelLfos = [];
    [[0.045, 130, formantLow.frequency], [0.06, 170, formantHigh.frequency]].forEach(([rateHz, depthHz, target]) => {
      try {
        const lfo = audioCtx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = rateHz;
        const depth = audioCtx.createGain(); depth.gain.value = depthHz;
        lfo.connect(depth); depth.connect(target);
        lfo.start(now);
        const lfoId = reg(lfo, 'osc'); markStarted(lfoId);
        ids.push(lfoId, reg(depth));
        vowelLfos.push(lfo);
      } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    });
    if (panner) {
      try {
        const panLfo = audioCtx.createOscillator(); panLfo.type = 'sine'; panLfo.frequency.value = 0.03;
        const panDepth = audioCtx.createGain(); panDepth.gain.value = 0.45;
        panLfo.connect(panDepth); panDepth.connect(panner.pan);
        panLfo.start(now);
        const panLfoId = reg(panLfo, 'osc'); markStarted(panLfoId);
        ids.push(panLfoId, reg(panDepth));
      } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    }

    // Voces del coro afinadas a la tónica viva.
    const pc = tonicPc();
    lastPc = pc;
    const chantVoices = CHANT_VOICES.map((voice) =>
      buildVoicePair(midiToFreq(CHANT_BASE_MIDI + pc + voice.semiOffset), voice.level, formantIn, now, ids));

    // Voz LÁGRIMA (muda hasta el bloom): la 9ª que resuelve a la octava.
    const lagrima = buildVoicePair(midiToFreq(CHANT_BASE_MIDI + pc + 14), 0.0001, formantIn, now, ids);

    // RISER: ruido en bucle → bandpass que asciende → gain propio (bajo master,
    // así la presencia del viaje también lo escala).
    const riserSource = audioCtx.createBufferSource();
    riserSource.buffer = ensureNoiseBuffer(); riserSource.loop = true;
    const riserBandpass = audioCtx.createBiquadFilter();
    riserBandpass.type = 'bandpass'; riserBandpass.frequency.value = 350; riserBandpass.Q.value = 1.4;
    const riserGain = audioCtx.createGain(); riserGain.gain.value = 0.0001;
    riserSource.connect(riserBandpass); riserBandpass.connect(riserGain); riserGain.connect(master);
    riserSource.start(now);
    ids.push(reg(riserSource), reg(riserBandpass), reg(riserGain));

    // riserSource viaja en nodes para poder pararlo en stopRitual: el registro lo
    // clasifica como "generic" (solo disconnect) y un BufferSource en loop sin
    // stop() sigue rindiendo hasta que el GC lo recoja.
    nodes = { master, chantEnv, formantIn, chantVoices, lagrima, riserSource, riserBandpass, riserGain, ids };
  }

  // Reafina el coro a una tónica nueva sin cortarlo (glide suave, como la gaita).
  function retune(pc) {
    if (!nodes) return;
    const now = relojRitual();
    nodes.chantVoices.forEach((voice, i) => {
      const freq = midiToFreq(CHANT_BASE_MIDI + pc + CHANT_VOICES[i].semiOffset);
      voice.oscillators.forEach((osc) => {
        try { osc.frequency.setTargetAtTime(freq, now, 0.4); } catch (e) { window.RedDeFallos?.avisar(e, 'setTargetAtTime'); }
      });
    });
    lastPc = pc;
  }

  // EL COMETA (oído 2026-07-09 "algún instrumento que emule el viaje espacial"):
  // en el bloom algo PASA VOLANDO — glide Doppler descendente (~5ª), barrido de
  // paneo de lado a lado y brillo cerrándose al alejarse. Corto y discreto: es
  // un objeto que cruza, no un lead.
  function triggerCometa(barSeconds, profundo) {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    const now = relojRitual();
    const dur = Math.min(3.2, Math.max(1.6, barSeconds * 1.4));
    const pc = lastPc >= 0 ? lastPc : tonicPc();
    const f0 = midiToFreq(CHANT_BASE_MIDI + pc + 43);            // agudo, llega
    const f1 = f0 * 0.62;                                         // Doppler al alejarse
    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth';
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 3.5;
    const pan = audioCtx.createStereoPanner();
    const g = audioCtx.createGain();
    const ladoEntrada = AzarDeAudio.tirar() < 0.5 ? -0.9 : 0.9;
    try {
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
      lp.frequency.setValueAtTime(5200, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + dur);  // el vacío se come el brillo
      pan.pan.setValueAtTime(ladoEntrada, now);
      pan.pan.linearRampToValueAtTime(-ladoEntrada, now + dur);   // cruza el cielo
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(profundo ? 0.085 : 0.055, now + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    osc.connect(lp); lp.connect(pan); pan.connect(g); g.connect(ritualDest());
    const idCometa = reg(osc, 'osc');
    try { osc.start(now); osc.stop(now + dur + 0.15); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    markStarted(idCometa);
    osc.onended = () => {
      try { osc.disconnect(); lp.disconnect(); pan.disconnect(); g.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      releaseId(idCometa);
    };
  }

  // LA COMPUTADORA DE LA NAVE (oído 2026-07-09): ráfagas de blips de telemetría.
  // Ahora es sideral audible: no solo "pitidos bonitos", sino una consola que
  // habla sola desde una nave pequeña dentro de un vacío enorme, con pregunta/
  // respuesta y confirmación grave.
  // Knobs: ORBITA_NAVE=false, ORBITA_NAVE_GAIN.
  function triggerComputadoraNave(barSeconds) {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    const now = relojRitual();
    // Rediseño 07-15 ("no tiene los sonidos de ordenador de nave, suena cutre"):
    // secuencias MÁS largas (3-8 bips, el tecleo de la MU/TH/UR del Nostromo), registro
    // una octava abajo (86-101: pitido con cuerpo, no chillido), nivel de PRESENCIA
    // (0.038→0.072 — antes era un susurro enterrado) y bip de CONFIRMACIÓN final más
    // largo y grave (el "acknowledge" del terminal). Knob: ORBITA_NAVE_GAIN.
    const gainNave = Number.isFinite(Number(window.ORBITA_NAVE_GAIN))
      ? Math.max(0, Math.min(0.26, Number(window.ORBITA_NAVE_GAIN))) : 0.14;
    const nBlips = 7 + Math.floor(AzarDeAudio.tirar() * 7);             // 7-13 bips: frase de terminal clara
    const panPanel = (AzarDeAudio.tirar() * 1.6 - 0.8);                 // posición del panel
    const pan = audioCtx.createStereoPanner();
    const g = audioCtx.createGain();
    try { pan.pan.setValueAtTime(panPanel, now); g.gain.setValueAtTime(1, now); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    pan.connect(g); g.connect(ritualDest());
    let ultimoStop = now;
    const oscs = [];
    const envs = [];
    const TELEMETRIA_HZ = [713, 947, 1261, 1579, 1997, 2333, 2861, 3187];
    const pickHz = () => TELEMETRIA_HZ[Math.floor(AzarDeAudio.tirar() * TELEMETRIA_HZ.length)] * (0.985 + AzarDeAudio.tirar() * 0.03);
    let t = now + AzarDeAudio.tirar() * barSeconds * 0.4;
    for (let i = 0; i < nBlips; i += 1) {
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = AzarDeAudio.tirar() < 0.35 ? 'square' : 'sine';
      // datos, no melodía: frecuencias no temperadas y duraciones de paquete.
      const freqBlip = pickHz();
      const durBlip = 0.026 + AzarDeAudio.tirar() * 0.04;
      try {
        osc.frequency.setValueAtTime(freqBlip, t);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(gainNave, t + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t + durBlip);
        osc.connect(env); env.connect(pan);
        osc.start(t); osc.stop(t + durBlip + 0.05);
      } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      oscs.push(osc); envs.push(env);
      ultimoStop = t + durBlip + 0.05;
      t += durBlip + 0.035 + AzarDeAudio.tirar() * 0.18;                // ritmo de tecleo irregular
    }
    // Confirmación de sistema: grave y corta, no intervalo musical.
    if (AzarDeAudio.tirar() < 0.72) {
      const oscOk = audioCtx.createOscillator();
      const envOk = audioCtx.createGain();
      oscOk.type = 'sine';
      try {
        oscOk.frequency.setValueAtTime([413, 521, 677][Math.floor(AzarDeAudio.tirar() * 3)], t + 0.1);
        envOk.gain.setValueAtTime(0.0001, t + 0.1);
        envOk.gain.exponentialRampToValueAtTime(gainNave * 0.9, t + 0.13);
        envOk.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        oscOk.connect(envOk); envOk.connect(pan);
        oscOk.start(t + 0.1); oscOk.stop(t + 0.4);
      } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      oscs.push(oscOk); envs.push(envOk);
      ultimoStop = t + 0.4;
    }
    // Respuesta de sistema: paquetes atonales, sin glides ni escala.
    if (AzarDeAudio.tirar() < 0.82) {
      const nTalk = 3 + Math.floor(AzarDeAudio.tirar() * 5);
      const talkStart = ultimoStop + 0.08;
      for (let j = 0; j < nTalk; j += 1) {
        const oscTalk = audioCtx.createOscillator();
        const envTalk = audioCtx.createGain();
        const tt = talkStart + j * (0.075 + AzarDeAudio.tirar() * 0.055);
        const durTalk = 0.022 + AzarDeAudio.tirar() * 0.035;
        oscTalk.type = AzarDeAudio.tirar() < 0.65 ? 'square' : 'sawtooth';
        try {
          oscTalk.frequency.setValueAtTime(pickHz(), tt);
          envTalk.gain.setValueAtTime(0.0001, tt);
          envTalk.gain.exponentialRampToValueAtTime(gainNave * 0.82, tt + 0.01);
          envTalk.gain.exponentialRampToValueAtTime(0.0001, tt + durTalk);
          oscTalk.connect(envTalk); envTalk.connect(pan);
          oscTalk.start(tt); oscTalk.stop(tt + durTalk + 0.04);
        } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        oscs.push(oscTalk); envs.push(envTalk);
        ultimoStop = Math.max(ultimoStop, tt + durTalk + 0.04);
      }
    }
    const idNave = reg(oscs[oscs.length - 1], 'osc');
    markStarted(idNave);
    // Limpieza idempotente por onended + safety-timer (auditoría 07-15: si el start del
    // último bip lanzaba, TODO el subgrafo quedaba colgado de ritualDest para siempre).
    let naveBarrida = false;
    const barreNave = () => {
      if (naveBarrida) return;
      naveBarrida = true;
      try { oscs.forEach((o) => o.disconnect()); envs.forEach((e2) => e2.disconnect()); pan.disconnect(); g.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      releaseId(idNave);
    };
    oscs[oscs.length - 1].onended = barreNave;
    setTimeout(barreNave, Math.max(500, (ultimoStop - now) * 1000 + 2500));
  }

  // SONAR NOSTROMO (oído 07-15 "secuencias de pitidos sonar nostromo por el espacio"):
  // el PING icónico de sonar — chirp de seno descendente con ecos que vuelven cada vez
  // más lejos y más oscuros (delay con feedback + lowpass en el lazo). Suena cada 8
  // compases: un faro previsible en el viaje, como el barrido del radar en la Nostromo.
  // Knobs: ORBITA_SONAR=false (off), ORBITA_SONAR_GAIN (def 0.16).
  function triggerSonarNostromo(barSeconds) {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    const now = relojRitual();
    const nivelSonar = Number.isFinite(Number(window.ORBITA_SONAR_GAIN))
      ? Math.max(0, Math.min(0.28, Number(window.ORBITA_SONAR_GAIN))) : 0.16;
    const osc = audioCtx.createOscillator();
    const env = audioCtx.createGain();
    const eco = audioCtx.createDelay(3.0);
    const ecoRealim = audioCtx.createGain();
    const ecoOscurece = audioCtx.createBiquadFilter();
    const ecoWet = audioCtx.createGain();
    const pan = audioCtx.createStereoPanner();
    const tiempoEco = Math.min(2.8, Math.max(0.35, barSeconds * 0.75)); // eco a la negra con puntillo
    try {
      osc.type = 'sine';
      // AFINADO A LA TÓNICA (08-24, motivo de familia): el ping ya no es un LA fijo —
      // cae una QUINTA hasta la tónica de la canción (quinta→tónica = la llamada de la
      // familia ingravidez, ver INGRAVIDEZ_MOTIVO_FAMILIA). El sonar canta la casa.
      const claseTonica = ((Number((window.state || {}).autoComposerPhraseRoot) || 69) % 12 + 12) % 12;
      const midiSonar = 69 + ((claseTonica - 9 + 18) % 12) - 6;      // la tónica más cercana a A5
      const hzLlegada = Math.max(600, Math.min(1400, 440 * Math.pow(2, (midiSonar + 12 - 69) / 12)));
      osc.frequency.setValueAtTime(hzLlegada * 1.5, now);            // la quinta, arriba
      osc.frequency.exponentialRampToValueAtTime(hzLlegada, now + 0.42);  // cae a la tónica
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(nivelSonar, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      eco.delayTime.setValueAtTime(tiempoEco, now);
      ecoRealim.gain.setValueAtTime(0.42, now);                     // ~5 retornos audibles
      ecoOscurece.type = 'lowpass';
      ecoOscurece.frequency.setValueAtTime(2100, now);              // cada eco vuelve más oscuro
      ecoWet.gain.setValueAtTime(0.85, now);
      pan.pan.setValueAtTime(AzarDeAudio.tirar() * 1.4 - 0.7, now);
    } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    osc.connect(env);
    env.connect(pan);                                               // ping directo
    env.connect(eco);
    eco.connect(ecoOscurece);
    ecoOscurece.connect(ecoRealim);
    ecoRealim.connect(eco);                                         // lazo de eco
    ecoOscurece.connect(ecoWet);
    ecoWet.connect(pan);
    pan.connect(ritualDest());
    const idSonar = reg(osc, 'osc');
    try { osc.start(now); osc.stop(now + 0.6); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    markStarted(idSonar);
    // La limpieza espera a que la cola de ecos muera (~6 retornos), NO al onended del
    // ping — cortar el lazo con el osc mataría los ecos. Idempotente + garantizada.
    let sonarBarrido = false;
    const barreSonar = () => {
      if (sonarBarrido) return;
      sonarBarrido = true;
      try {
        osc.disconnect(); env.disconnect(); eco.disconnect();
        ecoRealim.disconnect(); ecoOscurece.disconnect(); ecoWet.disconnect(); pan.disconnect();
      } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      releaseId(idSonar);
    };
    setTimeout(barreSonar, (0.6 + tiempoEco * 6) * 1000);
  }

  function stopRitual(fadeSeconds) {
    barCount = -1;
    lastCycleBar = -1;
    lastPc = -1;
    window.orbitaWave = null;
    if (!nodes) return;
    const { master, chantVoices, lagrima, riserSource, ids } = nodes;
    nodes = null;
    const fade = Number.isFinite(fadeSeconds) ? fadeSeconds : 0.8;
    const now = relojRitual();
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, Number(master.gain.value) || 0.0001), now);
      master.gain.linearRampToValueAtTime(0.0001, now + fade);
    } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    if (window.setTimeout) {
      window.setTimeout(() => {
        chantVoices.concat([lagrima]).forEach((voice) => {
          (voice.oscillators || []).forEach((osc) => { try { osc.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } });
        });
        try { riserSource.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        ids.forEach(releaseId);
      }, fade * 1000 + 160);
    }
  }

  // Llamar por compás (run-bar): idempotente. Arranca/para el coro, avanza la
  // OLEADA, dispara bloom/lágrima/riser y reafina a la tónica viva.
  function updateOrbitaRitualForBar() {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    if (!ritualActive()) { if (nodes) stopRitual(1.2); else { barCount = -1; window.orbitaWave = null; } return; }

    const st = window.state;
    const now = relojRitual();
    const bpm = Math.max(40, Math.min(220, Number(st.bpm) || 120));
    const barSeconds = (60 / bpm) * 4;
    // RELOJ MAESTRO por POSICIÓN ABSOLUTA de compás ("le falta ir en conjunto"):
    // mismo cálculo que applyOrbitaDrums y que los escritores de pads/bajo
    // (orbitaWave01AtBar en orbita-mode.js) — todas las capas EN FASE, y además
    // determinista (los clips se escriben por adelantado y aterrizan alineados).
    const cycleLen = typeof window.orbitaWaveCycleLen === 'function' ? window.orbitaWaveCycleLen() : 16;
    const compasGlobal = Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / (window.STEPS || 16));
    const cycleBar = ((compasGlobal % cycleLen) + cycleLen) % cycleLen;
    const wave01 = cycleLen > 1 ? cycleBar / (cycleLen - 1) : 1;
    barCount += 1;
    const esBloom = cycleBar === 0 && lastCycleBar === cycleLen - 1; // solo el giro real del ciclo
    lastCycleBar = cycleBar;
    window.orbitaWave = { cycleBar, cycleLen, wave01, bloom: esBloom };

    // ctx-check cross-context (ver kick-rumble): si el grafo vivo pertenece a un
    // contexto anterior (render por trozos), invalidarlo y reconstruir en el actual.
    if (nodes && nodesCtxOrb !== audioCtx) { nodes = null; }
    if (!nodes) { buildGraph(); nodesCtxOrb = audioCtx; }
    if (!nodes) return;

    // PRESENCIA por fase del viaje: apenas en la Tierra, pleno en el vacío. Con el
    // viaje congelado/inactivo, media presencia constante.
    const journey = window.ingravidezJourney;
    const journeyPhase = journey && journey.active ? (Number(journey.phase01) || 0) : 0.55;
    const presencia = 0.30 + 0.70 * journeyPhase;

    // LLEGADA A LOS CONFINES = bloom PROFUNDO fuera de ciclo (el clímax del viaje).
    let bloomProfundo = false;
    if (journey && journey.arrivalTime && journey.arrivalTime !== lastArrivalSeen) {
      lastArrivalSeen = journey.arrivalTime;
      bloomProfundo = true;
    }

    // Envolvente del coro: bloom pleno 2 compases, luego recede a un valle HONDO y
    // asciende con la oleada — el contraste valle↔bloom ES el escalofrío (calibrado
    // 07-07 "no lo oigo tan impresionante": valle 0.35→0.18, la apertura ahora se nota).
    let chantTarget = (esBloom || cycleBar === 1) ? 1.0 : 0.18 + 0.62 * wave01;
    if (bloomProfundo) chantTarget = 1.4;
    // FRÍO Y VACÍO (2026-11-02): el coro baja a un tercio y la «lágrima» (la voz que entraba y resolvía) se retira: en el vacío no canta nadie.
    chantTarget *= 0.3;
    nodes.chantEnv.gain.setTargetAtTime(chantTarget, now, 1.1);

    const gainKnob = Number(window.ORBITA_RITUAL_GAIN);
    const baseGain = Number.isFinite(gainKnob) ? Math.max(0, Math.min(0.3, gainKnob)) : 0.15;
    nodes.master.gain.setTargetAtTime(baseGain * presencia, now, 1.4);

    // Voces del VIAJE: el cometa cruza en el bloom (~la mitad de los ciclos, que
    // no sea previsible); la computadora teclea en los valles, con hueco.
    if ((esBloom || bloomProfundo) && AzarDeAudio.tirar() < 0.55) triggerCometa(barSeconds, bloomProfundo);
    // Computadora con PRESENCIA (07-15 "no tiene los sonidos de ordenador de nave"):
    // teclea a menudo en los valles (0.28→0.5) y de vez en cuando sobre el groove.
    const paisaje = window.OrbitaVacio?.paisajeDeLaCara?.();
    // La computadora no teclea encima de una conversación (12-26, orbita-dialogo.js).
    const tecleo = window.OrbitaVacio?.hayDialogo?.() ? 0 : (paisaje ? paisaje.computadora : 1);
    if (wave01 < 0.5 && !esBloom && AzarDeAudio.tirar() < 0.68 * tecleo) triggerComputadoraNave(barSeconds);
    else if (!esBloom && AzarDeAudio.tirar() < 0.22 * tecleo) triggerComputadoraNave(barSeconds);
    // SONAR NOSTROMO: el ping barre cada 8 compases (faro previsible del viaje),
    // fuera del bloom para no pisar la apertura del coro.
    // En la ANOMALÍA el sonar se ACELERA (cada 4 compases): la alarma del viaje.
    const misionSonar = (typeof window.getOrbitaMision === 'function') ? window.getOrbitaMision() : null;
    const cadenciaSonar = paisaje ? paisaje.sonarCada : ((misionSonar && misionSonar.fase === 'anomalia') ? 4 : 8);
    if (cadenciaSonar > 0 && barCount % cadenciaSonar === cadenciaSonar / 2 && !esBloom) triggerSonarNostromo(barSeconds);

    // RISER: los últimos compases del ciclo suben (expectativa); el bloom lo corta.
    // En el último compás la percusión abre el hueco pre-drop (orbita-mode) y el
    // riser queda SOLO en el silencio — la tensión máxima antes de la apertura.
    const barsToWrap = cycleLen - cycleBar;
    if (barsToWrap <= RISER_ASCENT_BARS) {
      const ascent = (RISER_ASCENT_BARS + 1 - barsToWrap) / RISER_ASCENT_BARS; // 1/3, 2/3, 1
      nodes.riserGain.gain.setTargetAtTime(0.85 * ascent * ascent, now, barSeconds * 0.5);
      nodes.riserBandpass.frequency.setTargetAtTime(350 + 2850 * ascent, now, barSeconds * 0.6);
    } else if (cycleBar <= 1) {
      nodes.riserGain.gain.setTargetAtTime(0.0001, now, 0.3);
      nodes.riserBandpass.frequency.setTargetAtTime(350, now, 1.0);
    }

    const pc = tonicPc();
    if (pc !== lastPc) retune(pc);
  }

  window.updateOrbitaRitualForBar = updateOrbitaRitualForBar;
  window.stopOrbitaRitual = function () { stopRitual(0.5); };
  window.__orbitaRitualDiag = () => ({
    activo: Boolean(nodes),
    compas: barCount,
    oleada: window.orbitaWave,
    pc: lastPc,
  });
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[OrbitaRitual] coro espectral + oleada épica cargado');
})();
