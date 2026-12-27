/**
 * ESPACIO EN MOVIMIENTO: PING-PONG DELAY + AUTOPAN POR ROL
 * ============================================================================
 * Fase "espacio" de producción (continúa el paneo estático por rol y los sends
 * de reverb de la Fase 1). Dos mejoras, ambas por compás desde run-bar:
 *
 * 1) PING-PONG: el retorno de delay global (fxDelayInput→fxDelayNode→feedback)
 *    era MONO con tiempo FIJO (0.28 s, ajeno al BPM). Se re-cablea UNA vez a
 *    ping-pong estéreo (eco L → eco R → feedback filtrado → L) y el tiempo se
 *    sincroniza al tempo (corchea con puntillo). El feedback respira por familia
 *    de género (dub/psy alto, electrónica media, banda/acústico bajo). Los sends
 *    por canal ya existen (INSTRUMENT_SEND_PROFILES + applyChannelSendRouting) y
 *    el nivel de retorno sigue siendo del usuario (returnDelayLevel) — aquí solo
 *    cambia el CARÁCTER del eco.
 *
 * 2) AUTOPAN: las pistas melódicas de acompañamiento (arp/pluck/pads/keys/chords)
 *    ganan movimiento estéreo POR NOTA: track-step-trigger suma a su pan de rol el
 *    offset de una senoide lenta (getAutoDjAutopanOffset) al disparar cada nota
 *    (pan sequencing). Solo en familias electrónicas/atmosféricas; en banda, jazz,
 *    clásica y étnicos el paneo queda quieto (idioma). Las tasas se desincronizan
 *    por pista (hash del nombre) para que no respiren a la vez.
 *
 * Flags: window.PINGPONG_DELAY = false / window.AUTO_PAN = false.
 */
(function() {
  'use strict';

  // ---------- PING-PONG ----------
  let pingPongMontado = false;
  let delayRight = null;
  let lastSyncedDelaySeconds = 0;
  let lastFeedbackTarget = null;

  function ensurePingPongSplice() {
    if (pingPongMontado) return true;
    if (typeof audioCtx === 'undefined' || !audioCtx) return false;
    if (typeof fxDelayInput === 'undefined' || !fxDelayInput) return false;
    if (typeof fxDelayNode === 'undefined' || !fxDelayNode) return false;
    if (typeof fxDelayFeedback === 'undefined' || !fxDelayFeedback) return false;
    if (typeof fxDelayWet === 'undefined' || !fxDelayWet) return false;
    try {
      delayRight = audioCtx.createDelay(1);
      delayRight.delayTime.value = fxDelayNode.delayTime.value;
      const panLeft = audioCtx.createStereoPanner();
      const panRight = audioCtx.createStereoPanner();
      panLeft.pan.value = -0.7;
      panRight.pan.value = 0.7;
      // Filtros en el LAZO de feedback: cada repetición pierde graves (no embarra
      // el low-end) y agudos (eco que se oscurece, estilo cinta/analógico).
      const feedbackHighpass = audioCtx.createBiquadFilter();
      feedbackHighpass.type = 'highpass';
      feedbackHighpass.frequency.value = 220;
      const feedbackLowpass = audioCtx.createBiquadFilter();
      feedbackLowpass.type = 'lowpass';
      feedbackLowpass.frequency.value = 4500;

      // Deshacer el lazo mono: input→delay, delay→(feedback, wet), feedback→delay.
      fxDelayInput.disconnect();
      fxDelayNode.disconnect();
      fxDelayFeedback.disconnect();

      fxDelayInput.connect(fxDelayNode);                 // 1er eco (izquierda)
      fxDelayNode.connect(panLeft);
      panLeft.connect(fxDelayWet);
      fxDelayNode.connect(delayRight);                   // 2º eco (derecha)
      delayRight.connect(panRight);
      panRight.connect(fxDelayWet);
      delayRight.connect(feedbackHighpass);              // vuelta filtrada al lado L
      feedbackHighpass.connect(feedbackLowpass);
      feedbackLowpass.connect(fxDelayFeedback);
      // La vuelta, por la cinta (eco-de-cinta.js es su único dueño: el grafo la conecta igual).
      if (window.EcoDeCinta) window.EcoDeCinta.conectarVuelta(fxDelayFeedback, fxDelayNode); else fxDelayFeedback.connect(fxDelayNode);

      pingPongMontado = true;
      return true;
    } catch (err) {
      // Revertir al lazo mono original para no dejar el retorno roto.
      try { fxDelayInput.disconnect(); } catch (_e) { /* tolerar */ }
      try { fxDelayNode.disconnect(); } catch (_e) { /* tolerar */ }
      try { fxDelayFeedback.disconnect(); } catch (_e) { /* tolerar */ }
      try {
        fxDelayInput.connect(fxDelayNode);
        fxDelayNode.connect(fxDelayFeedback);
        fxDelayFeedback.connect(fxDelayNode);
        fxDelayNode.connect(fxDelayWet);
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'space-motion.js · ensurePingPongSplice'); /* tolerar */ }
      delayRight = null;
      return false;
    }
  }

  const DELAY_FEEDBACK_ALTO = new Set(['dub', 'reggae', 'psytrance', 'goa', 'ambient', 'chillout', 'trance', 'newage', 'ingravidez']);

  function feedbackPorGenero(genre) {
    if (DELAY_FEEDBACK_ALTO.has(genre)) return 0.46;
    const esBanda = (typeof isBandGenre === 'function') ? isBandGenre(genre)
      : /rock|metal|punk|ska|country|blues|jazz|soul|funk/.test(genre);
    if (esBanda || /classical|orchestral|latin|salsa|bossanova|flamenco|arabic/.test(genre)) return 0.24;
    return 0.36; // electrónica general
  }

  function syncPingPongToTempo(genre) {
    if (!ensurePingPongSplice()) return;
    const bpm = Math.max(50, Math.min(220, Number(window.state && window.state.bpm) || 120));
    // Corchea con puntillo: el clásico del eco rítmico (no cae sobre el propio beat).
    const delaySeconds = Math.max(0.12, Math.min(0.6, 0.75 * (60 / bpm)));
    const now = audioCtx.currentTime;
    if (Math.abs(delaySeconds - lastSyncedDelaySeconds) > 0.004) {
      // Rampa suave: el glide de delayTime da un pequeño bend de cinta, no un click.
      fxDelayNode.delayTime.setTargetAtTime(delaySeconds, now, 0.08);
      delayRight.delayTime.setTargetAtTime(delaySeconds, now, 0.08);
      lastSyncedDelaySeconds = delaySeconds;
    }
    const feedbackTarget = feedbackPorGenero(genre);
    if (feedbackTarget !== lastFeedbackTarget) {
      fxDelayFeedback.gain.setTargetAtTime(feedbackTarget, now, 0.1);
      lastFeedbackTarget = feedbackTarget;
    }
  }

  // ---------- AUTOPAN (pan sequencing por nota) ----------
  // Las voces melódicas del AutoDJ NO pasan por un StereoPanner de canal: su pan
  // por nota lo decide track-step-trigger (getAutoDjRolePan + trackPan por voz).
  // Por eso el autopan es una FUNCIÓN DE OFFSET que track-step-trigger suma al pan
  // de rol al disparar cada nota: cada nota cae en un punto de una senoide lenta
  // (pan sequencing clásico). Sin nodos extra, coste cero por compás.

  const AUTOPAN_ROLES = [
    [/arp/, { rate: 0.45, depth: 0.30 }],
    [/pluck|stab/, { rate: 0.30, depth: 0.20 }],
    [/pad|string|choir|atmos/, { rate: 0.07, depth: 0.22 }],
    [/key|rhodes|organ|wurli/, { rate: 0.09, depth: 0.14 }],
    [/chord/, { rate: 0.12, depth: 0.18 }],
  ];

  const AUTOPAN_GENRES = new Set([
    'techno', 'hardtechno', 'house', 'deephouse', 'edm', 'trance', 'psytrance', 'goa',
    'minimal', 'electro', 'dnb', 'drumandbass', 'dubstep', 'dub', 'industrial', 'dark',
    'ambient', 'chillout', 'lofi', 'newage', 'ingravidez', 'synthwave', 'idm', 'breakbeat',
    // fusion: electro-funk de club — el pan sequencing de sus stabs/clavinet es idioma
    // de sus vecinas (deephouse/breakbeat/techhouse) y le pertenece igual.
    'fusion',
  ]);

  let autopanActivo = false; // cacheado por compás (no decidir género por NOTA)
  const autopanRoleCache = Object.create(null);

  function rolAutopan(trackId) {
    if (trackId in autopanRoleCache) return autopanRoleCache[trackId];
    let encontrado = null;
    for (const [pattern, cfg] of AUTOPAN_ROLES) {
      if (pattern.test(trackId)) { encontrado = cfg; break; }
    }
    autopanRoleCache[trackId] = encontrado;
    return encontrado;
  }

  // Jitter determinista por nombre: que cada pista respire a su propia tasa.
  function jitterPorNombre(nombre) {
    let acc = 0;
    for (let i = 0; i < nombre.length; i += 1) acc = (acc * 31 + nombre.charCodeAt(i)) % 997;
    return 0.85 + (acc / 997) * 0.3; // 0.85-1.15
  }

  // Llamada POR NOTA desde track-step-trigger: devuelve el offset de pan actual.
  function getAutoDjAutopanOffset(trackId) {
    if (!autopanActivo || window.AUTO_PAN === false) return 0;
    if (typeof audioCtx === 'undefined' || !audioCtx) return 0;
    const roleCfg = rolAutopan(String(trackId || '').toLowerCase());
    if (!roleCfg) return 0;
    const fase = 2 * Math.PI * roleCfg.rate * jitterPorNombre(String(trackId)) * audioCtx.currentTime;
    // ANCHO EVOLUTIVO (SoundEvolution multi-dimensión, r183): el viaje por fase macro respira
    // también en anchura — intro estrecho, peak abierto, break recogido. 1 = neutro.
    const anchoEvo = Math.max(0.3, Math.min(1.6, Number(window.__spaceEvoWidthMul) || 1));
    return roleCfg.depth * anchoEvo * Math.sin(fase);
  }

  // ---------- ESPACIALIZACIÓN PSICOACÚSTICA POR NOTA (ingravidez) ----------
  // El lead de ingravidez salía con el pan casi clavado (2 posiciones) → "no juega
  // con las distancias". Aquí cada nota nace en un punto distinto del estéreo Y a una
  // PROFUNDIDAD distinta: la melodía orbita y respira en distancia. Dos LFOs muy
  // lentos con frecuencias INCONMENSURABLES (como el tono Shepard de la capa
  // psicoactiva) → el patrón espacial nunca se repite = deriva hipnótica, no mecánica.
  // Profundidad (0=cerca, 1=lejos): notas lejanas más a los lados, más oscuras y algo
  // más bajas (psicoacústica de distancia); cercanas vuelven al centro, presentes.
  // Devuelve { pan, brightnessMul, levelMul }. Flag: window.INGRAVIDEZ_SPACE = false.
  const ORBIT_RATE = 0.047;  // Hz — vuelta orbital del pan (~21 s)
  const DEPTH_RATE = 0.018;  // Hz — arco de NIEBLA muy lento (~55 s), inconmensurable con orbit
  function getIngravidezNoteSpace(trackId) {
    const NEUTRO = { pan: 0, brightnessMul: 1, levelMul: 1, reverbMul: 1 };
    if (window.INGRAVIDEZ_SPACE === false) return NEUTRO;
    if (typeof audioCtx === 'undefined' || !audioCtx) return NEUTRO;
    const t = audioCtx.currentTime;
    const jitter = jitterPorNombre(String(trackId || 'lead')); // desincroniza por pista
    // INGRÁVIDO: la fuente no PANEA L↔R como un metrónomo, DERIVA por una trayectoria
    // flotante (dos órbitas inconmensurables que se baten lentísimo) → vaga por el
    // espacio sin ancla, como flotando en gravedad cero.
    const orbita = Math.sin(2 * Math.PI * ORBIT_RATE * jitter * t);
    const deriva = Math.sin(2 * Math.PI * ORBIT_RATE * 0.37 * jitter * t + 1.1);
    // MODO ÓRBITA (oído 2026-07-09 "más espacial galáctico"): la deriva se ensancha
    // casi al estéreo completo — con el pulso anclado en el centro (kick/bajo mono),
    // la voz puede vagar por todo el campo sin marear. Ingravidez base queda igual.
    const anchoOrbital = (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) ? 1.25 : 1;
    const pan = Math.max(-1, Math.min(1, (0.6 * orbita + 0.34 * deriva) * anchoOrbital));
    // ARCO DE NIEBLA (0=cerca/presente, 1=lejos/en la niebla): un ciclo MUY lento (~55 s)
    // que trae la melodía desde la niebla y la devuelve. La curva se sesga hacia "lejos"
    // (^1.4) → pasa más tiempo en la distancia, asomándose, que cerca.
    const cruda = 0.5 + 0.5 * Math.sin(2 * Math.PI * DEPTH_RATE * t + 1.3);
    let profundidad = Math.pow(cruda, 1.4);
    // VIAJE: en la fase TIERRA la melodía vive A LO LEJOS de forma SOSTENIDA (no solo
    // en el vaivén de la niebla) — un recuerdo ancestral que llega desde la distancia,
    // siempre velado. En el cosmos se ACERCA (campanas claras en el vacío). El sesgo
    // sube el suelo de la niebla en la Tierra: incluso en su punto "cerca", se asoma
    // desde lejos. distTierra: 1=Tierra ancestral, 0=confines. Ver ingravidez-journey.js.
    const viaje = window.ingravidezJourney;
    const distTierra = (viaje && viaje.active) ? (1 - viaje.phase01) : 0;
    profundidad = Math.min(1, profundidad + (1 - profundidad) * 0.6 * distTierra);
    // LEJOS = OSCURO + reverberante, NO solo "bajo". El cue real de distancia es que el
    // aire/las paredes se COMEN los agudos (lowpass fuerte), no bajar el volumen: si se
    // baja mucho el nivel, suena "bajito", no "a lo lejos". Así que oscurecemos MUCHO
    // (hasta −92% de brillo, muy velada en la niebla) y bajamos el nivel solo un poco.
    const brightnessMul = 1 - profundidad * 0.92;
    const levelMul = 1 - profundidad * 0.2;
    const reverbMul = 1 + profundidad * 1.8;
    return { pan, brightnessMul, levelMul, reverbMul };
  }

  // Llamar por compás (idempotente y barata), junto a setTapeForGenre/setRumbleForGenre.
  function setSpaceMotionForBar() {
    const genre = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
    if (window.PINGPONG_DELAY !== false) syncPingPongToTempo(genre);
    autopanActivo = AUTOPAN_GENRES.has(genre);
  }

  window.setSpaceMotionForBar = setSpaceMotionForBar;
  window.getAutoDjAutopanOffset = getAutoDjAutopanOffset;
  window.getIngravidezNoteSpace = getIngravidezNoteSpace;
  // Diagnóstico runtime (los internos viven en el closure).
  window.__spaceMotionDiag = () => ({
    pingPongMontado,
    delaySeconds: lastSyncedDelaySeconds,
    feedback: lastFeedbackTarget,
    autopanActivo,
    offsetsAhora: ['arp', 'pad', 'chords', 'keys'].map((id) => ({ id, offset: +getAutoDjAutopanOffset(id).toFixed(3) })),
  });
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SpaceMotion] cargado');
})();
