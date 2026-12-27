/**
 * PSYCHOACTIVE LAYER — mecanismos psicoacústicos para géneros de estado alterado.
 *
 * Lo que diferencia "ambient bonito" de "música que altera la percepción":
 *   1) BINAURAL THETA: dos senos casi iguales (portadora ~136 Hz) con 6 Hz de
 *      diferencia entre L y R → el cerebro fabrica el batido (no existe en el
 *      aire) y tiende a arrastrar sus ondas hacia theta (4-7 Hz) = estado
 *      hipnagógico, el de "volar desde la cama". Máximo con auriculares; con
 *      altavoces queda un batido físico lento igualmente hipnótico.
 *   2) RESPIRACIÓN 0.1 Hz: la capa entera respira a 6 ciclos/minuto (coherencia
 *      cardíaca) → el oyente sincroniza su respiración sin darse cuenta.
 *   3) SHEPARD DRONE: 5 octavas de senos bajo una campana espectral, subiendo
 *      todos exponencialmente y re-entrando por abajo → ascenso INFINITO
 *      (nunca llega, nunca cae) = la ilusión de volar.
 *   4) PANEO ORBITAL: cada dron orbita lentísimo y desfasado alrededor de la
 *      cabeza → desancla la localización espacial.
 *
 * Sutil por diseño: vive MUY por debajo del colchón (≈ -28 dB del bus). No es
 * un instrumento, es una corriente subterránea.
 *
 * Gate por género (GENRES). Apagable en vivo: window.PSYCHOACTIVE_LAYER = false.
 * Intensidad ajustable: window.PSYCHOACTIVE_INTENSITY (0..1, def 1).
 */
(function() {
  'use strict';

  const GENRES = new Set(['ingravidez', 'newage', 'ambient']);
  // ambient/newage a media intensidad; ingravidez a plena (es SU género).
  // ingravidez 1.0→0.55: a plena tapaba al arpa ("el ambiente sobreamplificado")
  const PSYCHO_GENRE_INTENSITY = { ingravidez: 0.55, newage: 0.6, ambient: 0.45 };
  // ÓRBITA pide MÁS cosmos que ingravidez base (oído 2026-07-09 "algo más
  // cósmico… bailar en mitad del universo"): con el pulso bailable debajo, el
  // Shepard/binaural/paneo orbital pueden subir sin tapar a nadie. Knob:
  // window.ORBITA_PSYCHO (0..1; def 0.8).

  const THETA_HZ = 6.0;          // diferencia binaural (theta media)
  const CARRIER_HZ = 136.1;      // portadora grave y cálida (C#3 ~"om")
  const BREATH_HZ = 0.1;         // 6 respiraciones/minuto
  const ISO_HZ = 5.5;            // PULSO ISÓCRONO theta: latido de amplitud audible
  const SHEPARD_CYCLE_SEC = 96;  // una octava de ascenso por ~1.5 min
  const SHEPARD_BASE_HZ = 55;    // A1; 5 octavas: 55..880
  const SHEPARD_VOICES = 5;

  let nodes = null;              // grafo activo o null
  let activeGenre = null;
  let shepardTimer = null;
  let presenceTimer = null;      // scheduler de las "presencias" (voces lejanas en el vacío)
  let lastTakeoffSeen = 0;       // último takeoffTime procesado (para el "click" de separación, una vez por despegue)
  let lastSongVariant = -1;      // última canción aplicada (para rotar la paleta de trance por canción)

  // EN RADIO, EN EL CONTEXTO QUE SUENA (2026-10-08, auditoría de sueño: "la capa psicoactiva no
  // suena en radio, ni en escritorio"). La radio compone cada trozo en un OfflineAudioContext que
  // nunca está 'running', así que ctxOk() daba null durante el render y ensure la desmontaba en el
  // primer trozo. Meterla DENTRO de los trozos no sirve: vive de temporizadores de pared (shepard
  // cada 250 ms, presencias cada 7 s) y de fundidos de entrada largos, y renacer cada 16 s
  // fabricaría el bajón por trozo que costó quitarle a la cama de sueño. Así que en radio suena
  // en el contexto de REPRODUCCIÓN, colgada de su masterGain: sigue el volumen de la radio y su
  // duck, igual que la música. No va sincronizada a nota, ni lo necesita: es una corriente de
  // fondo (binaural, respiración, Shepard), no un instrumento.
  function contextoDeRadio() {
    if (window.__RADIO_RENDER_OFFLINE !== true) return null;
    const contextoDeReproduccion = window.RadioEstado && window.RadioEstado.playbackCtx;
    return (contextoDeReproduccion && contextoDeReproduccion.state === 'running') ? contextoDeReproduccion : null;
  }

  function ctxOk() {
    const radio = contextoDeRadio();
    if (radio) return radio;
    return (typeof window.audioCtx !== 'undefined' && window.audioCtx
      && window.audioCtx.state === 'running') ? window.audioCtx : null;
  }

  function salidaDeLaCapa(ctx) {
    // busDelContexto se queda con el primer candidato de ESTE contexto: en radio, la salida de la
    // radio; fuera de ella no es del contexto y se cae al bus de música de siempre.
    const salidaDeRadio = window.RadioEstado && window.RadioEstado.masterGain;
    return window.busDelContexto(ctx, salidaDeRadio, window.musicBus, window.masterBus);
  }

  function outBus() {
    return salidaDeLaCapa(ctxOk());
  }

  function intensity() {
    const user = Number(window.PSYCHOACTIVE_INTENSITY);
    let base = PSYCHO_GENRE_INTENSITY[activeGenre] ?? 0.5;
    if (activeGenre === 'ingravidez'
        && typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) {
      base = Number.isFinite(Number(window.ORBITA_PSYCHO))
        ? Math.max(0, Math.min(1, Number(window.ORBITA_PSYCHO))) : 0.9;   // 0.8→0.9 (oído 07-09 'más espacial galáctico')
      // Duck del colchón en órbita (07-12 "bajo/percusión tapados"): ver orbita-mode.js.
      if (typeof window.orbitaAmbientDuck === 'function') base *= window.orbitaAmbientDuck();
    }
    if (activeGenre === 'ingravidez'
        && typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
      base = Number.isFinite(Number(window.SUENO_PSYCHO))
        ? Math.max(0, Math.min(1, Number(window.SUENO_PSYCHO))) : 0.72;
    }
    return Math.max(0, Math.min(1, (Number.isFinite(user) ? user : 1) * base));
  }

  function buildGraph(ctx) {
    const realOut = outBus();
    if (!realOut) return null;
    const g = {};
    const now = ctx.currentTime;

    // FILTRO DE SUEÑO: en modo sueño la capa entera pasa por un lowpass (~420 Hz)
    // que conserva lo CORPORAL (binaural, vibración 46 Hz, pulso chamánico 58 Hz —
    // se sienten más que se oyen) y mata el contenido agudo que DESVELA: el jivari
    // de la tambura (peaking +9 dB en 2.6 kHz), las voces altas del Shepard y las
    // presencias brillantes ("tonos muy agudos que no dejan dormir" — medido: pico
    // de ~2.1 kHz en el máster que desaparece al apagar esta capa). Fuera del modo
    // sueño el filtro queda abierto (20 kHz = transparente); shepardTick lo ajusta
    // en vivo si el modo cambia a mitad de sesión. Knob: SUENO_PSY_LOWPASS_HZ.
    // Todo lo que conecta a `out` (master, presencias, buses de eco) pasa por él.
    g.sleepLp = ctx.createBiquadFilter();
    g.sleepLp.type = 'lowpass';
    g.sleepLp.Q.value = 0.5;
    g.sleepLp.frequency.value = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode())
      ? (Number(window.SUENO_PSY_LOWPASS_HZ) || 420)
      : 20000;
    g.sleepLp.connect(realOut);
    const out = g.sleepLp;

    // Gain maestro de la capa, con fade-in largo (nada de clicks).
    g.master = ctx.createGain();
    g.master.gain.setValueAtTime(0.0001, now);
    const sleepMode = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    const _baseLvl = (sleepMode ? 0.068 : 0.05) * intensity();
    // AMBIENTE LEJANO "de vez en cuando": en vez de un nivel constante, la capa
    // binaural EBB-AND-FLOW muy lenta — la mayor parte del tiempo DISTANTE y cada
    // tanto se acerca. Punto medio bajo (0.62×) + LFO lentísimo (~70s) que la mueve
    // entre ~0.24× y 1× del base. NUNCA por encima del base (no re-tapa el arpa).
    g.master.gain.exponentialRampToValueAtTime(_baseLvl * 0.62 + 0.0001, now + 12);
    g.ambLfo = ctx.createOscillator();
    g.ambLfo.type = 'sine';
    g.ambLfo.frequency.value = 0.014; // ~70 s por ciclo
    g.ambDepth = ctx.createGain();
    g.ambDepth.gain.value = _baseLvl * 0.38;
    g.ambLfo.connect(g.ambDepth);
    g.ambDepth.connect(g.master.gain);
    g.ambLfo.start();

    // RESPIRACIÓN: LFO 0.1 Hz modulando ±35% el gain de la capa.
    g.breathGain = ctx.createGain();
    g.breathGain.gain.value = 1.0;
    g.breathLfo = ctx.createOscillator();
    g.breathLfo.frequency.value = BREATH_HZ;
    g.breathDepth = ctx.createGain();
    g.breathDepth.gain.value = 0.35;
    g.breathLfo.connect(g.breathDepth);
    g.breathDepth.connect(g.breathGain.gain);
    g.breathLfo.start();

    g.breathGain.connect(g.master);
    g.master.connect(out);

    // BINAURAL THETA: portadora L, portadora+6 Hz R.
    g.binMerger = ctx.createChannelMerger(2);
    const mkSide = (freq, channel) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      osc.connect(gain);
      gain.connect(g.binMerger, 0, channel);
      osc.start();
      return osc;
    };
    g.binL = mkSide(CARRIER_HZ, 0);
    g.binR = mkSide(CARRIER_HZ + THETA_HZ, 1);
    g.binGain = ctx.createGain();
    g.binGain.gain.value = 0.55;
    g.binMerger.connect(g.binGain);
    g.binGain.connect(g.breathGain);

    // PULSO ISÓCRONO theta (~5.5 Hz): lo que faltaba para ser REALMENTE psicoactiva.
    // El binaural de arriba solo arrastra con AURICULARES y es sutil; el isócrono es un
    // LATIDO de amplitud REAL (se oye en altavoces) que sincroniza las ondas cerebrales
    // mucho más fuerte = el mecanismo del tambor chamánico / trance ritual, pero SIN
    // percusión. Dos tonos graves (portadora + quinta, suaves/filtrados) cuya amplitud
    // pulsa entre ~18% y ~62% (latido claro pero nunca a silencio → hipnótico, no
    // "tremolo"). Nivel bajo: induce el estado sin protagonizar.
    g.isoCarrier = ctx.createOscillator(); g.isoCarrier.type = 'sine';
      g.isoCarrier.frequency.value = CARRIER_HZ;
      g.isoFifth = ctx.createOscillator(); g.isoFifth.type = 'sine';
      g.isoFifth.frequency.value = CARRIER_HZ * 1.5; // quinta justa (refuerzo "om")
      const isoLp = ctx.createBiquadFilter(); isoLp.type = 'lowpass';
      isoLp.frequency.value = 400; isoLp.Q.value = 0.5; // grave, sin agudos ásperos
      const fifthG = ctx.createGain(); fifthG.gain.value = 0.4;
      g.isoCarrier.connect(isoLp); g.isoFifth.connect(fifthG); fifthG.connect(isoLp);
      // El latido: gain base 0.4 modulado ±0.22 por un LFO a ISO_HZ → pulsa 0.18–0.62.
      g.isoGate = ctx.createGain(); g.isoGate.gain.value = 0.4;
      g.isoLfo = ctx.createOscillator(); g.isoLfo.type = 'sine';
      g.isoLfo.frequency.value = ISO_HZ;
      g.isoLfoDepth = ctx.createGain(); g.isoLfoDepth.gain.value = 0.22;
      g.isoLfo.connect(g.isoLfoDepth); g.isoLfoDepth.connect(g.isoGate.gain);
      isoLp.connect(g.isoGate);
      g.isoLevel = ctx.createGain(); g.isoLevel.gain.value = sleepMode ? 0.68 : 0.5; // nivel sutil de la capa
      g.isoGate.connect(g.isoLevel); g.isoLevel.connect(g.breathGain);
      g.isoCarrier.start(); g.isoFifth.start(); g.isoLfo.start();

    // VIBRACIÓN PRE-SEPARACIÓN (viaje astral): el zumbido corporal que casi todos reportan justo
    // antes de salir del cuerpo. Un grave (~46 Hz) con tremolo medio-rápido (~18 Hz = la "vibración")
    // cuyo NIVEL lo abre shepardTick SOLO en la ventana del despegue (el umbral theta) → te vibra el
    // cuerpo al despegar y CESA al separarte. Sutil (grave: se siente más que se oye). Va a breathGain
    // (respira con la capa). Flag: window.ASTRAL_VIBRATION = false.
    g.vibOsc = ctx.createOscillator(); g.vibOsc.type = 'sine'; g.vibOsc.frequency.value = 46;
    g.vibAM = ctx.createGain(); g.vibAM.gain.value = 0.5;
    g.vibLfo = ctx.createOscillator(); g.vibLfo.type = 'sine'; g.vibLfo.frequency.value = 18;
    g.vibLfoDepth = ctx.createGain(); g.vibLfoDepth.gain.value = 0.5;
    g.vibLfo.connect(g.vibLfoDepth); g.vibLfoDepth.connect(g.vibAM.gain);
    g.vibLevel = ctx.createGain(); g.vibLevel.gain.value = 0; // 0 = cerrado; lo abre shepardTick en el umbral
    g.vibOsc.connect(g.vibAM); g.vibAM.connect(g.vibLevel); g.vibLevel.connect(g.breathGain);
    g.vibOsc.start(); g.vibLfo.start();

    // PULSO CHAMÁNICO (arrastre a theta): el tambor de trance late a ~4 golpes/seg y arrastra las
    // ondas cerebrales a theta. Aquí NO es un golpe (eso sería percusión, prohibida en ingravidez)
    // sino una ONDA DE PRESIÓN sub-grave (~58 Hz) con AM profunda = un latido suave que SIENTES en el
    // cuerpo. shepardTick ata su frecuencia al MISMO batido binaural/isócrono → todo late al unísono
    // en theta = arrastre coherente y fuerte. Flag: window.SHAMANIC_PULSE = false.
    g.shamOsc = ctx.createOscillator(); g.shamOsc.type = 'sine'; g.shamOsc.frequency.value = 58;
    g.shamAM = ctx.createGain(); g.shamAM.gain.value = 0.5;
    g.shamLfo = ctx.createOscillator(); g.shamLfo.type = 'sine'; g.shamLfo.frequency.value = 4.0;
    g.shamLfoDepth = ctx.createGain(); g.shamLfoDepth.gain.value = 0.5; // AM 0..1 = latido pleno
    g.shamLfo.connect(g.shamLfoDepth); g.shamLfoDepth.connect(g.shamAM.gain);
    g.shamLevel = ctx.createGain(); g.shamLevel.gain.value = 0; // lo abre shepardTick en el viaje
    g.shamOsc.connect(g.shamAM); g.shamAM.connect(g.shamLevel); g.shamLevel.connect(g.breathGain);
    g.shamOsc.start(); g.shamLfo.start();

    // ── PALETA DE TRANCE POR CANCIÓN ────────────────────────────────────────────────
    // Estos inductores se construyen SIEMPRE (gain 0) y la paleta de cada canción (applyTranceProfile,
    // por autoComposerSongVariant) abre un subconjunto → unas canciones con tambura, otras con
    // didgeridoo, gamma como complemento → ALTERNAN y se COMPLEMENTAN sin apilarse todos a la vez
    // (eso embarraría). Flag global: window.TRANCE_DRONES = false.
    const mtofB = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const pcRoot = (() => { const r = Number(window.state && window.state.autoComposerPhraseRoot); return Number.isFinite(r) ? (((Math.round(r) % 12) + 12) % 12) : 0; })();

    // TAMBURA (drone índico con "jivari"): bordón rico en armónicos (sawtooth: tónica/5ª/octava en
    // registro medio-grave) por un realce agudo resonante = el BUZZ zumbante que hipnotiza en la
    // música índica. Sigue la tónica del tema (se reafina en applyTranceProfile).
    g.tamMix = ctx.createGain(); g.tamMix.gain.value = 0;
    g.tamPeak = ctx.createBiquadFilter(); g.tamPeak.type = 'peaking'; g.tamPeak.frequency.value = 2600; g.tamPeak.Q.value = 1.3; g.tamPeak.gain.value = 9; // jivari
    const tamLp = ctx.createBiquadFilter(); tamLp.type = 'lowpass'; tamLp.frequency.value = 3400; tamLp.Q.value = 0.6;
    g.tamPeak.connect(tamLp); tamLp.connect(g.tamMix); g.tamMix.connect(g.breathGain);
    g.tamOscs = [];
    [[0, 0.5], [7, 0.30], [12, 0.18]].forEach(([semis, amp]) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtofB(36 + pcRoot + semis);
      const og = ctx.createGain(); og.gain.value = amp;
      o.connect(og); og.connect(g.tamPeak); o.start();
      g.tamOscs.push({ osc: o, semis });
    });

    // DIDGERIDOO (drone de overtones con wah): un grave sostenido cuyo filtro formántico BARRE lento
    // (~0.6 Hz, la respiración circular del didge) → el "wah-wah" de armónicos que es trance puro.
    g.didgeMix = ctx.createGain(); g.didgeMix.gain.value = 0;
    g.didgeOsc = ctx.createOscillator(); g.didgeOsc.type = 'sawtooth'; g.didgeOsc.frequency.value = mtofB(24 + pcRoot);
    g.didgeBp = ctx.createBiquadFilter(); g.didgeBp.type = 'bandpass'; g.didgeBp.frequency.value = 900; g.didgeBp.Q.value = 4;
    g.didgeWahLfo = ctx.createOscillator(); g.didgeWahLfo.type = 'triangle'; g.didgeWahLfo.frequency.value = 0.6;
    g.didgeWahDepth = ctx.createGain(); g.didgeWahDepth.gain.value = 650; // el wah barre 250..1550 Hz
    g.didgeWahLfo.connect(g.didgeWahDepth); g.didgeWahDepth.connect(g.didgeBp.frequency);
    g.didgeOsc.connect(g.didgeBp); g.didgeBp.connect(g.didgeMix); g.didgeMix.connect(g.breathGain);
    g.didgeOsc.start(); g.didgeWahLfo.start();
    // GRUÑIDOS GUTURALES del didgeridoo: lo característico no es solo el drone — el intérprete VOCALIZA
    // encima (gruñidos, "wobble", voces de animales). Aquí: un formante de voz grave (~160 Hz, Q alto)
    // alimentado por la MISMA fundamental, con AM cuadrada rápida (~11 Hz = el "gggrrr" áspero). growlBurst
    // lo abre en RÁFAGAS esporádicas solo cuando el didge suena.
    g.didgeGrowlBp = ctx.createBiquadFilter(); g.didgeGrowlBp.type = 'bandpass'; g.didgeGrowlBp.frequency.value = 160; g.didgeGrowlBp.Q.value = 7;
    g.didgeGrowlAM = ctx.createGain(); g.didgeGrowlAM.gain.value = 0.55;
    g.didgeGrowlLfo = ctx.createOscillator(); g.didgeGrowlLfo.type = 'square'; g.didgeGrowlLfo.frequency.value = 11; // square = más áspero/gutural
    g.didgeGrowlLfoDepth = ctx.createGain(); g.didgeGrowlLfoDepth.gain.value = 0.45;
    g.didgeGrowlLfo.connect(g.didgeGrowlLfoDepth); g.didgeGrowlLfoDepth.connect(g.didgeGrowlAM.gain);
    g.didgeGrowlLevel = ctx.createGain(); g.didgeGrowlLevel.gain.value = 0; // lo abre growlBurst en ráfagas
    g.didgeOsc.connect(g.didgeGrowlBp); g.didgeGrowlBp.connect(g.didgeGrowlAM); g.didgeGrowlAM.connect(g.didgeGrowlLevel); g.didgeGrowlLevel.connect(g.didgeMix);
    g.didgeGrowlLfo.start();

    // GAMMA (sólo en los confines, complemento): un 2º batido binaural a 40 Hz — la banda gamma se
    // asocia a estados de unidad/místicos. shepardTick lo abre en el clímax si la canción lo trae.
    g.gammaMerger = ctx.createChannelMerger(2);
    const mkGamma = (freq, ch) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq; const gg = ctx.createGain(); gg.gain.value = 0.5; o.connect(gg); gg.connect(g.gammaMerger, 0, ch); o.start(); return o; };
    g.gammaL = mkGamma(CARRIER_HZ * 2, 0); g.gammaR = mkGamma(CARRIER_HZ * 2 + 40, 1);
    g.gammaLevel = ctx.createGain(); g.gammaLevel.gain.value = 0;
    g.gammaMerger.connect(g.gammaLevel); g.gammaLevel.connect(g.breathGain);

    // SHEPARD DRONE: 5 senos en octavas + campana espectral + paneo orbital.
    g.shepard = [];
    for (let i = 0; i < SHEPARD_VOICES; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const vGain = ctx.createGain();
      const pan = (typeof ctx.createStereoPanner === 'function') ? ctx.createStereoPanner() : null;
      const panLfo = ctx.createOscillator();
      const panDepth = ctx.createGain();
      // Órbitas lentísimas, cada voz a su ritmo y fase (desfase por frecuencia).
      panLfo.frequency.value = 0.02 + i * 0.008;
      panDepth.gain.value = 0.92; // órbita casi completa L↔R → más envolvente (igual energía, más ancho)
      if (pan) {
        panLfo.connect(panDepth);
        panDepth.connect(pan.pan);
        osc.connect(vGain);
        vGain.connect(pan);
        pan.connect(g.breathGain);
      } else {
        osc.connect(vGain);
        vGain.connect(g.breathGain);
      }
      panLfo.start();
      osc.start();
      g.shepard.push({ osc, vGain, panLfo, phase: i / SHEPARD_VOICES });
    }

    // SHIMMER CLOUD: halo de "aire" agudo que ORBITA ancho y lento alrededor de la
    // cabeza → el "wrap-around" 3D que el dron grave no puede dar. Registro alto
    // (parciales inarmónicos del portador = cristalino) y nivel bajo: envuelve por
    // arriba SIN competir con el arpa (otro registro). Cada partícula gira a su
    // ritmo, centellea con su propio LFO, y respira con la capa (va a breathGain).
    // EJE VERTICAL / ELEVACIÓN (flotar de verdad): el paneo solo da izquierda↔derecha (campo plano).
    // Para que el sonido "suba" y te envuelva por arriba, el aire agudo (shimmer) pasa por un highpass
    // común cuya frecuencia SUBE con el viaje (en los confines el campo está alto/ligero, sin suelo) y
    // se mece con un LFO lentísimo (subir/bajar suspendido). Combinado con el paneo orbital por
    // partícula → trayectorias 3D, no estéreo plano. shepardTick mueve elevFilter.frequency por fase.
    // Es un cue psicoacústico de elevación (más brillo/aire arriba = percibido "alto"). Opt-out:
    // window.ASTRAL_ELEVATION = false (entonces el shimmer va directo a breathGain).
    const elevOn = true;
    if (elevOn) {
      g.elevFilter = ctx.createBiquadFilter(); g.elevFilter.type = 'highpass';
      g.elevFilter.frequency.value = 300; g.elevFilter.Q.value = 0.7;
      g.elevFilter.connect(g.breathGain);
      g.elevLfo = ctx.createOscillator(); g.elevLfo.type = 'sine'; g.elevLfo.frequency.value = 0.045;
      g.elevLfoDepth = ctx.createGain(); g.elevLfoDepth.gain.value = 220; // ±220 Hz de mecido vertical
      g.elevLfo.connect(g.elevLfoDepth); g.elevLfoDepth.connect(g.elevFilter.frequency);
      g.elevLfo.start();
    }
    const shimmerDest = (elevOn && g.elevFilter) ? g.elevFilter : g.breathGain;

    g.shimmer = [];
    // En sueño el shimmer (1,1-2,6 kHz) no se construye: el filtro de sueño de 420 Hz lo deja
    // 47 dB por debajo de su propia capa (medido 10-08) — doce osciladores pagando CPU sin sonar.
    const SHIMMER_PARTIALS = sleepMode ? [] : [8.03, 11.01, 14.04, 18.97]; // ~1.1k–2.6k Hz, inarmónicos
    for (let i = 0; i < SHIMMER_PARTIALS.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = CARRIER_HZ * SHIMMER_PARTIALS[i];
      const vGain = ctx.createGain();
      vGain.gain.value = 0.02; // aire, no instrumento (× master 0.05×intensity = muy bajo)
      const twinkleLfo = ctx.createOscillator();
      twinkleLfo.type = 'sine';
      twinkleLfo.frequency.value = 0.05 + i * 0.017; // centelleo lento, cada uno distinto
      const twinkleDepth = ctx.createGain();
      twinkleDepth.gain.value = 0.014;
      twinkleLfo.connect(twinkleDepth);
      twinkleDepth.connect(vGain.gain);
      twinkleLfo.start();
      const pan = (typeof ctx.createStereoPanner === 'function') ? ctx.createStereoPanner() : null;
      const panLfo = ctx.createOscillator();
      panLfo.type = i % 2 ? 'triangle' : 'sine';
      panLfo.frequency.value = 0.013 + i * 0.011; // órbitas muy lentas y desfasadas
      const panDepth = ctx.createGain();
      panDepth.gain.value = 0.98; // órbita completa L↔R
      if (pan) {
        panLfo.connect(panDepth);
        panDepth.connect(pan.pan);
        osc.connect(vGain); vGain.connect(pan); pan.connect(shimmerDest);
      } else {
        osc.connect(vGain); vGain.connect(shimmerDest);
      }
      panLfo.start();
      osc.start();
      g.shimmer.push({ osc, twinkleLfo, panLfo });
    }

    return g;
  }

  // Campana espectral del Shepard: gain máximo en el registro medio del ciclo,
  // cae a 0 en los extremos → la voz que re-entra por abajo nace inaudible.
  function shepardTick() {
    const ctx = ctxOk();
    if (!ctx || !nodes || !nodes.shepard) return;

    // Ajuste EN VIVO del filtro de sueño (ver buildGraph): el modo puede
    // encenderse/apagarse a mitad de sesión sin reconstruir la capa.
    if (nodes.sleepLp) {
      const cutoffObjetivo = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode())
        ? (Number(window.SUENO_PSY_LOWPASS_HZ) || 420)
        : 20000;
      if (Math.abs(nodes.sleepLp.frequency.value - cutoffObjetivo) > 1) {
        nodes.sleepLp.frequency.setTargetAtTime(cutoffObjetivo, ctx.currentTime, 0.6);
      }
    }
    // LA RESPIRACIÓN SE CALMA con la noche (2026-10-08): de 6 a 5 respiraciones por minuto en
    // ~40 min de sueño (RelojDeSueno.calma), la misma bajada que el latido de la atmósfera. La
    // capa entera respira con este LFO, así que el oyente la sigue sin saber que la sigue.
    if (nodes.breathLfo) {
      const enSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
      const calma = (enSueno && window.RelojDeSueno) ? window.RelojDeSueno.calma() : 0;
      const respiracionObjetivo = BREATH_HZ * (1 - (1 / 6) * calma);
      if (Math.abs(nodes.breathLfo.frequency.value - respiracionObjetivo) > 0.0005) {
        nodes.breathLfo.frequency.setTargetAtTime(respiracionObjetivo, ctx.currentTime, 15);
      }
    }

    // VIAJE (solo ingravidez): el binaural DESCIENDE alpha→theta→delta (soltar el
    // cuerpo, hundirse hacia el sueño) y el Shepard EMERGE de la nada hasta dominar
    // al llegar al cosmos (ascenso infinito = el "despegue"). Fuera del viaje, todo
    // se queda en sus valores fijos de fábrica.
    const viaje = window.ingravidezJourney;
    const enViaje = activeGenre === 'ingravidez' && viaje && viaje.active;
    const phase = enViaje ? viaje.phase01 : 0;
    const ascending = enViaje ? viaje.ascending !== false : true;
    if (enViaje) {
      // PALETA DE TRANCE POR CANCIÓN: al cambiar de canción (songVariant) rota qué inductores suenan
      // (tambura / didgeridoo / gamma) → cada tema con su sabor, alternando y complementando.
      const sv = (((Number(window.state && window.state.autoComposerSongVariant) || 0) % 1000) + 1000) % 1000;
      if (sv !== lastSongVariant) { lastSongVariant = sv; applyTranceProfile(); }
      // VIAJE ASTRAL — entrainment con MESETA en theta profundo: la salida del cuerpo ocurre en el
      // FILO theta-delta (~4-5 Hz), no de paso. Antes el batido bajaba lineal 10→2.5 y CRUZABA ese
      // umbral sin detenerse. Ahora: alpha (10 Hz, vigilia relajada) en la Tierra → desciende a theta
      // y se QUEDA en theta profundo (~5→4 Hz) durante disolución/órbita (donde se proyecta) → delta
      // (2.5 Hz, el vacío) en los confines. smoothstep por tramo = transiciones suaves.
      const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
      let beatHz;
      if (phase < 0.30) beatHz = 10 - 5 * smooth(phase / 0.30);              // alpha→theta: 10→5
      else if (phase < 0.70) beatHz = 5 - 1 * smooth((phase - 0.30) / 0.40); // MESETA theta: 5→4 (el umbral)
      else beatHz = 4 - 1.5 * smooth((phase - 0.70) / 0.30);                 // theta→delta: 4→2.5 (el vacío)
      if (nodes.binR) nodes.binR.frequency.setTargetAtTime(CARRIER_HZ + beatHz, ctx.currentTime, 1.0);
      // El pulso isócrono audible sigue el MISMO batido (refuerza el arrastre en altavoces).
      if (nodes.isoLfo) nodes.isoLfo.frequency.setTargetAtTime(Math.max(2.0, beatHz), ctx.currentTime, 1.0);
      // PULSO CHAMÁNICO al unísono con el batido (theta), más presente en la zona MEDIA del viaje
      // (disolución/órbita, donde el trance se profundiza) y tenue en los extremos.
      if (nodes.shamLfo) nodes.shamLfo.frequency.setTargetAtTime(Math.max(2.0, beatHz), ctx.currentTime, 1.0);
      if (nodes.shamLevel) {
        const trance = Math.sin(Math.max(0, Math.min(1, phase)) * Math.PI); // 0 en extremos, 1 a mitad
        const shamLvl = 0.05 * (0.4 + 0.6 * trance);
        nodes.shamLevel.gain.setTargetAtTime(shamLvl, ctx.currentTime, 1.5);
      }
      // GAMMA (40 Hz) en los confines si la canción la trae en su paleta (estado de unidad/místico).
      if (nodes.gammaLevel) {
        const gammaOn = nodes._gammaOn && phase > 0.82;
        const gLvl = gammaOn ? 0.04 * smooth((phase - 0.82) / 0.18) : 0;
        nodes.gammaLevel.gain.setTargetAtTime(gLvl, ctx.currentTime, 1.5);
      }

      // VIBRACIÓN PRE-SEPARACIÓN: campana centrada en el umbral del despegue (~phase 0.25). Crece al
      // ASCENDER hacia la salida y cae al separarte (el "click" de salir del cuerpo). Solo subiendo.
      if (nodes.vibLevel) {
        const x = (phase - 0.25) / 0.15;
        const bell = Math.exp(-x * x) * (ascending ? 1 : 0.25);
        const vibLvl = 0.06 * bell;
        nodes.vibLevel.gain.setTargetAtTime(vibLvl, ctx.currentTime, 0.5);
      }

      // ELEVACIÓN: el corte del aire SUBE con el viaje (tierra 300 Hz, campo bajo/anclado → confines
      // 1200 Hz, campo alto/ligero). El LFO conectado lo mece encima (flotar). setTarget mueve la base.
      if (nodes.elevFilter) {
        nodes.elevFilter.frequency.setTargetAtTime(300 + 900 * phase, ctx.currentTime, 1.5);
      }

      // EL CLICK DE LA SEPARACIÓN: en el instante del despegue la capa (el "cuerpo/mente") enmudece
      // un momento — el umbral de silencio del que sales "fuera" — y reaparece flotando. Una vez por
      // despegue (compara takeoffTime).
      if (nodes.master && viaje.takeoffTime && viaje.takeoffTime !== lastTakeoffSeen) {
        lastTakeoffSeen = viaje.takeoffTime;
        const tNow = ctx.currentTime;
          const lvl = 0.05 * intensity();
          nodes.master.gain.cancelScheduledValues(tNow);
          nodes.master.gain.setTargetAtTime(0.0001, tNow, 0.16);          // succión al vacío
          nodes.master.gain.setTargetAtTime(lvl * 0.62, tNow + 1.1, 1.3);
      }
    } else {
      // Fuera del viaje (newage/ambient, o ingravidez sin journey): todos los inductores del viaje
      // se cierran (la capa base binaural/Shepard sigue, pero sin pulso/drones/vibración/gamma).
      const tt = ctx.currentTime;
      if (nodes.vibLevel) nodes.vibLevel.gain.setTargetAtTime(0, tt, 0.5);
      if (nodes.shamLevel) nodes.shamLevel.gain.setTargetAtTime(0, tt, 0.8);
      if (nodes.tamMix) nodes.tamMix.gain.setTargetAtTime(0, tt, 0.8);
      if (nodes.didgeMix) nodes.didgeMix.gain.setTargetAtTime(0, tt, 0.8);
      if (nodes.gammaLevel) nodes.gammaLevel.gain.setTargetAtTime(0, tt, 0.8);
      lastSongVariant = -1; // al volver al viaje, re-aplica la paleta de la canción
    }
    // Shepard tenue en la Tierra (0.35×) y dominante en los confines (~1.55×).
    const shepardFactor = enViaje ? (0.35 + 1.2 * phase) : 1;

    const t = (ctx.currentTime % SHEPARD_CYCLE_SEC) / SHEPARD_CYCLE_SEC; // 0..1
    for (const voice of nodes.shepard) {
      // posición de esta voz en el ciclo total (0..1 sobre SHEPARD_VOICES octavas)
      const pos = (voice.phase + t / SHEPARD_VOICES) % 1;
      const freq = SHEPARD_BASE_HZ * Math.pow(2, pos * SHEPARD_VOICES);
      // campana gaussiana centrada en el medio del rango
      const x = (pos - 0.5) / 0.24;
      const bell = Math.exp(-x * x);
      try {
        voice.osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.4);
        voice.vGain.gain.setTargetAtTime(0.16 * bell * shepardFactor, ctx.currentTime, 0.4);
      } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
    }
  }

  // PRESENCIAS: el "no estás solo" del vacío. Voces formánticas (una vocal sostenida, ininteligible,
  // sin consonantes) muy lejanas que EMERGEN y se van, a posición espacial aleatoria, afinadas a la
  // tónica del tema y enrutadas a musicBus (resuenan en el reverb infinito). No son un coro continuo:
  // son APARICIONES, más frecuentes cuanto más adentro del cosmos.
  // window.ASTRAL_PRESENCES_GAIN.
  function synthPresence() {
    const ctx = ctxOk();
    if (!ctx || !nodes) return;
    const out = salidaDeLaCapa(ctx); // → reverb de convolución
    const now = ctx.currentTime;
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const phraseRoot = Number(window.state && window.state.autoComposerPhraseRoot);
    const baseMidi = Number.isFinite(phraseRoot) ? phraseRoot : 48;
    const grados = [0, 7, 12, 3, 5];                    // grados consonantes sobre la tónica
    const deg = grados[Math.floor(AzarDeAudio.tirar() * grados.length)];
    const f0 = mtof(baseMidi + deg) / 2;                // una octava abajo = registro de voz/coro
    const lvl = Number.isFinite(Number(window.ASTRAL_PRESENCES_GAIN))
      ? Number(window.ASTRAL_PRESENCES_GAIN) : 0.05;
    try {
      const src = ctx.createOscillator(); src.type = 'sawtooth'; // rico en armónicos → los formantes esculpen
      src.frequency.setValueAtTime(f0 * 0.992, now);
      src.frequency.linearRampToValueAtTime(f0 * 1.008, now + 5); // glissando microtonal (vivo, no rígido)
      const vocales = [[700, 1220], [400, 900], [320, 870], [500, 1500]]; // ah / oh / oo / eh
      const v = vocales[Math.floor(AzarDeAudio.tirar() * vocales.length)];
      const bp1 = ctx.createBiquadFilter(); bp1.type = 'bandpass'; bp1.frequency.value = v[0]; bp1.Q.value = 6;
      const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = v[1]; bp2.Q.value = 9;
      const mix = ctx.createGain();
      src.connect(bp1); src.connect(bp2); bp1.connect(mix); bp2.connect(mix);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, lvl), now + 1.6); // emerge de la nada
      env.gain.exponentialRampToValueAtTime(0.0001, now + 5.5);                // y se disuelve
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      mix.connect(env);
      if (pan) { pan.pan.setValueAtTime((AzarDeAudio.tirar() * 2 - 1) * 0.85, now); env.connect(pan); pan.connect(out); }
      else env.connect(out);
      src.start(now); src.stop(now + 6);
      src.onended = () => { try { [src, bp1, bp2, mix, env, pan].forEach((n) => n && n.disconnect()); } catch (_e) { window.RedDeFallos?.anotar(_e, 'psychoactive-layer.js · onended'); } };
    } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
  }

  // CUENCOS TIBETANOS / CAMPANAS: la textura de trance meditativa por excelencia. Parciales
  // INARMÓNICOS (no una serie de campana tubular, sino los de un cuenco) que baten entre sí → el
  // batido lento es lo hipnótico. Afinados a una nota de la tónica del tema, decay largo, a musicBus
  // (resuenan en el reverb infinito). Apariciones esporádicas. Flags: window.SINGING_BOWLS, window.SINGING_BOWLS_GAIN.
  function synthSingingBowl() {
    const ctx = ctxOk();
    if (!ctx || !nodes) return;
    const out = salidaDeLaCapa(ctx);
    const now = ctx.currentTime;
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const phraseRoot = Number(window.state && window.state.autoComposerPhraseRoot);
    const grados = [0, 5, 7, 12];                       // tónica/4ª/5ª/octava (consonante, abierto)
    const baseMidi = (Number.isFinite(phraseRoot) ? phraseRoot : 48) + grados[Math.floor(AzarDeAudio.tirar() * grados.length)];
    const f0 = mtof(baseMidi);
    const parciales = [1, 2.0, 2.76, 3.66, 5.4];        // inarmónicos de cuenco → batido hipnótico
    const lvl = Number.isFinite(Number(window.SINGING_BOWLS_GAIN)) ? Number(window.SINGING_BOWLS_GAIN) : 0.06;
    try {
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const busIn = ctx.createGain();
      if (pan) { pan.pan.value = (AzarDeAudio.tirar() * 2 - 1) * 0.6; busIn.connect(pan); pan.connect(out); } else busIn.connect(out);
      let maxDur = 0;
      parciales.forEach((r, i) => {
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.value = f0 * r * (1 + (AzarDeAudio.tirar() * 2 - 1) * 0.002); // micro-desafinación = vivo
        const g2 = ctx.createGain();
        const peak = lvl * Math.pow(0.6, i);            // parciales altos más tenues
        const dur = Math.max(2.2, 7 - i * 0.8);         // los altos decaen antes (brillo del golpe de mazo)
        g2.gain.setValueAtTime(0.0001, now);
        g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.02 + i * 0.012); // ataque casi inmediato
        g2.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g2); g2.connect(busIn);
        osc.start(now); osc.stop(now + dur + 0.2);
        osc.onended = () => { try { osc.disconnect(); g2.disconnect(); } catch (_e) {} };
        if (dur > maxDur) maxDur = dur;
      });
      window.setTimeout(() => { try { busIn.disconnect(); if (pan) pan.disconnect(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'psychoactive-layer.js · synthSingingBowl'); } }, (maxDur + 1) * 1000);
    } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
  }

  // Una RÁFAGA de gruñido gutural del didge (0.8–2.6s) con frecuencia de pulso aleatoria por ráfaga.
  function growlBurst() {
    const ctx = ctxOk();
    if (!ctx || !nodes || !nodes.didgeGrowlLevel) return;
    const now = ctx.currentTime;
    const lvl = Number.isFinite(Number(window.DIDGERIDOO_GROWL_GAIN)) ? Number(window.DIDGERIDOO_GROWL_GAIN) : 0.8;
    const dur = 0.8 + AzarDeAudio.tirar() * 1.8;
    try { nodes.didgeGrowlLfo.frequency.setTargetAtTime(8 + AzarDeAudio.tirar() * 8, now, 0.1); } catch (_e) { window.RedDeFallos?.avisar(_e, 'random'); }
    const gl = nodes.didgeGrowlLevel.gain;
    gl.cancelScheduledValues(now);
    gl.setValueAtTime(Math.max(0.0001, gl.value), now);
    gl.linearRampToValueAtTime(lvl, now + 0.15);          // entra el gruñido
    gl.setTargetAtTime(0.0001, now + dur, 0.4);           // y se apaga
  }

  function presenceTick() {
    const viaje = window.ingravidezJourney;
    const enViaje = activeGenre === 'ingravidez' && viaje && viaje.active;
    // Parado no hay presencias: el reloj sobrevive si algo se salta el desmontaje del stop.
    if (!enViaje || !(window.state && window.state.playing)) return;
    const phase = viaje.phase01;
    // GRUÑIDOS del didge: ráfagas esporádicas solo si el didgeridoo está en la paleta de esta canción.
    if (nodes && nodes.didgeMix && nodes.didgeMix.gain.value > 0.005 && AzarDeAudio.tirar() < 0.35) {
      growlBurst();
    }
    // PRESENCIAS: voces en órbita/confines, probabilidad creciente hacia el vacío.
    if ((phase > 0.45) && AzarDeAudio.tirar() < (phase - 0.45) * 0.9) {
      synthPresence();
      if (phase > 0.8 && AzarDeAudio.tirar() < 0.4) {
        window.setTimeout(synthPresence, 1500 + AzarDeAudio.tirar() * 2500); // a veces dos voces que se cruzan
      }
    }
    // CUENCOS: en TODO el viaje (textura de trance), probabilidad moderada → un cuenco cada ~17s.
    if (AzarDeAudio.tirar() < 0.4) synthSingingBowl();
  }

  // Aplica la paleta de trance de la canción actual: elige (alternando) un drone — tambura o
  // didgeridoo, nunca los dos a la vez — más gamma como complemento en ~la mitad de los temas, y
  // reafina los drones a la tónica. Fundidos lentos (sin clicks). Llamada al cambiar de canción.
  function applyTranceProfile() {
    if (!nodes) return;
    const ctx = ctxOk(); if (!ctx) return;
    const t = ctx.currentTime;
    const v = (((Number(window.state && window.state.autoComposerSongVariant) || 0) % 1000) + 1000) % 1000;
    const dronesOn = true;
    // 0=ninguno · 1=tambura. El didgeridoo SINTÉTICO (osc+wah) se RETIRÓ de la rotación:
    // ahora hay un didgeridoo de SAMPLE real CC0 en drone-layer.js (siempre activo en
    // ingravidez) y sonaban DOS didges a la vez (sample + synth en octavas distintas) →
    // embarre. droneSel ya nunca vale 2, así que didgeLvl queda en 0 y apaga el synth.
    const droneSel = dronesOn ? (v % 2) : 0;
    nodes._gammaOn = dronesOn && (Math.floor(v / 3) % 2) === 1; // gamma en ~la mitad de los temas
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const pc = (() => { const r = Number(window.state && window.state.autoComposerPhraseRoot); return Number.isFinite(r) ? (((Math.round(r) % 12) + 12) % 12) : 0; })();
    if (nodes.tamOscs) nodes.tamOscs.forEach(({ osc, semis }) => osc.frequency.setTargetAtTime(mtof(36 + pc + semis), t, 2));
    if (nodes.didgeOsc) nodes.didgeOsc.frequency.setTargetAtTime(mtof(24 + pc), t, 2);
    const tamLvl = (droneSel === 1) ? (Number.isFinite(Number(window.TAMBURA_GAIN)) ? Number(window.TAMBURA_GAIN) : 0.05) : 0;
    const didgeLvl = (droneSel === 2) ? (Number.isFinite(Number(window.DIDGERIDOO_GAIN)) ? Number(window.DIDGERIDOO_GAIN) : 0.05) : 0;
    if (nodes.tamMix) nodes.tamMix.gain.setTargetAtTime(tamLvl, t, 3);
    if (nodes.didgeMix) nodes.didgeMix.gain.setTargetAtTime(didgeLvl, t, 3);
  }

  function teardown() {
    if (shepardTimer) { clearInterval(shepardTimer); shepardTimer = null; }
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
    if (!nodes) return;
    const ctx = ctxOk();
    try {
      if (ctx && nodes.master) {
        // fade-out suave y desconexión diferida
        nodes.master.gain.setTargetAtTime(0.0001, ctx.currentTime, 1.2);
      }
      const toStop = [nodes.binL, nodes.binR, nodes.breathLfo, nodes.ambLfo,
        nodes.isoCarrier, nodes.isoFifth, nodes.isoLfo, nodes.vibOsc, nodes.vibLfo, nodes.elevLfo,
        nodes.shamOsc, nodes.shamLfo, nodes.didgeOsc, nodes.didgeWahLfo, nodes.didgeGrowlLfo, nodes.gammaL, nodes.gammaR,
        ...(nodes.tamOscs || []).map((v) => v.osc),
        ...(nodes.shepard || []).flatMap((v) => [v.osc, v.panLfo]),
        ...(nodes.shimmer || []).flatMap((v) => [v.osc, v.twinkleLfo, v.panLfo])].filter(Boolean);
      const captured = nodes;
      setTimeout(() => {
        for (const osc of toStop) { try { osc.stop(); } catch (_e) {} }
        try { captured.master.disconnect(); } catch (_e) {}
      }, 6000);
    } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
    nodes = null;
    activeGenre = null;
    lastTakeoffSeen = 0; // un nuevo viaje vuelve a poder disparar el click de separación
  }

  let nodesCtxRef = null;   // ctx del grafo vivo (ctx-check cross-context)
  function ensurePsychoactiveLayer(currentBar) {
    // SUEÑO SOBREVIVE AL MODO LIGERO (2026-10-08). El ligero del móvil (audio-engine-lite) apaga
    // esta capa al arrancar en cualquier teléfono, así que el binaural, el pulso isócrono y la
    // respiración de sueño no habían sonado NUNCA en móvil (medido: PSYCHOACTIVE_LAYER=false).
    // En sueño esta capa no es ambiente: es medio género, y la música encima son cuatro notas.
    // Solo la apaga en sueño el ULTRALIGERO (el teléfono que se ahoga de verdad). No basta con
    // mirar AUDIO_ENGINE_LITE: la radio quita el ligero pero deja PSYCHOACTIVE_LAYER=false puesto
    // (medido en radio como móvil: lite false, capa false), y el gobernador la apaga junto al
    // tier 1. En sueño ese false casi siempre es herencia del ligero, no una decisión.
    const suenoSobreviveAlLigero = window.AUDIO_ENGINE_ULTRALITE !== true
      && typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    if (window.PSYCHOACTIVE_LAYER === false && !suenoSobreviveAlLigero) { teardown(); return; }
    // ÓRBITA EN EQUIPO MODESTO (2026-12-04): fuera desde el arranque; ver enEquipoModesto en orbita-paisajes.js.
    if (window.OrbitaVacio?.enEquipoModesto?.() === true) { teardown(); return; }
    const ctx = ctxOk();
    const state = window.state || {};
    const genre = String(state.autoComposerGenre || '').toLowerCase();
    const shouldRun = ctx && state.autoComposerEnabled && state.playing && GENRES.has(genre);

    if (!shouldRun) {
      if (nodes) teardown();
      return;
    }
    // ctx-check cross-context (ver kick-rumble): en el render por trozos el grafo
    // se reconstruye por contexto → nodos del ctx viejo = capa muda/rota.
    if (nodes && activeGenre === genre && nodesCtxRef === ctx) return; // ya sonando
    if (nodes) teardown();
    // Órbita no la monta en sus primeros compases (enArranque, orbita-paisajes.js): el arranque se ahogaba.
    if (window.OrbitaVacio?.enArranque?.() === true) return;

    activeGenre = genre;
    nodes = buildGraph(ctx);
    nodesCtxRef = ctx;
    if (nodes && !shepardTimer) {
      shepardTimer = setInterval(shepardTick, 250);
    }
    if (nodes && !presenceTimer) {
      presenceTimer = setInterval(presenceTick, 7000); // cada ~7s evalúa si aparece una presencia
    }
  }

  window.ensurePsychoactiveLayer = ensurePsychoactiveLayer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[PsychoactiveLayer] cargado');
})();
