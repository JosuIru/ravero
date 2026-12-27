/**
 * CYBER FX LAYER — gestos sci-fi/computacionales procedurales (sin samples).
 * ============================================================================
 * El "royo computadora / nave espacial": bleeps de datos, pings de radar,
 * interferencia de comunicaciones, zaps de láser y bips de consola. Todo es
 * SÍNTESIS (osciladores + FM + ruido filtrado + sweeps), NO samples: así cada
 * gesto es distinto (variación infinita), se AFINA a la tónica del tema (no
 * choca con la armonía) y se cuantiza al tempo, y pesa 0 KB. Es el sonido
 * clásico BBC Radiophonic / sci-fi vintage, que es síntesis por naturaleza.
 *
 * NO es una capa continua: son GESTOS esporádicos y decorativos disparados por
 * compás con probabilidad modulada por energía/sección (en calma → radar/comms
 * espaciosos; en subidón → data-blips/zaps). Constantes cansarían y sonarían
 * kitsch. Van a un bus propio con delay sincronizado (eco = sensación de espacio)
 * → musicBus.
 *
 * Gate por género: espaciales (ingravidez/ambient/newage) + electrónicos rave
 * (goa/psytrance/trance/downtempo/edm/techno). NO en acústicos (rompería el idioma).
 * Gobierno por compás desde run-bar (ensureCyberFxLayer). Apagable en vivo:
 * window.CYBER_FX = false. Intensidad: window.CYBER_FX_INTENSITY (0..1, def 1).
 */
(function () {
  'use strict';

  // Géneros donde el sci-fi encaja. Intensidad: espaciales sutiles, rave más presentes.
  const CYBER_FX_GENRE_INTENSITY = {
    ingravidez: 0.7, ambient: 0.5, newage: 0.5,
    goa: 0.85, psytrance: 0.85, trance: 0.7, downtempo: 0.6, edm: 0.7, techno: 0.65,
  };

  const state = {
    built: false,
    ctx: null,
    master: null,       // gain de salida de la capa → musicBus
    delay: null,        // eco sincronizado (sensación de espacio)
    delayFeedback: null,
    noiseBuffer: null,  // ruido reutilizable para comms/interferencia
    lastFiredBar: -99,  // compás del último gesto (para espaciar)
    lastBarSeen: -1,    // anti-doble-disparo dentro del mismo compás
    fireCount: 0,
  };

  function getCtx() {
    const ctx = window.audioCtx || (window.state && window.state.audioContext) || null;
    return (ctx && ctx.state === 'running') ? ctx : null;
  }
  function outBus() { const c = getCtx(); return window.busDelContexto(c, window.musicBus, window.masterBus); }
  function midiToHz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function intensity() {
    const genre = String(window.state && window.state.autoComposerGenre || '').toLowerCase();
    let base = CYBER_FX_GENRE_INTENSITY[genre] || 0;
    // MODO ÓRBITA 🛰: la locura pedida — blips/radar/zaps a intensidad de goa.
    if (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) base = Math.max(base, 0.95);
    const user = Number(window.CYBER_FX_INTENSITY);
    return Math.max(0, Math.min(1, (Number.isFinite(user) ? user : 1) * base));
  }

  // Tónica de la canción (para afinar los blips a la escala y que no choquen).
  function rootMidi() {
    const r = Number(window.state && window.state.autoComposerPhraseRoot);
    return Number.isFinite(r) ? Math.round(r) : 48;
  }
  function bpm() { return Math.max(60, Math.min(200, Number(window.state && window.state.bpm) || 120)); }
  function stepDur() { return (60 / bpm()) / 4; } // una semicorchea

  function build(ctx) {
    // ctx-check cross-context (ver kick-rumble): reconstruir si el contexto cambió.
    if (state.built && state.ctx === ctx) return true;
    state.built = false;
    try {
      const out = outBus();
      if (!out) return false;

      state.master = ctx.createGain();
      state.master.gain.value = 0.13; // los gestos traen su propia envolvente; esto es el techo de la capa

      // Eco sincronizado a 3 semicorcheas con feedback filtrado → "espacio" sin embarrar.
      state.delay = ctx.createDelay(2.0);
      state.delay.delayTime.value = Math.min(1.9, stepDur() * 3);
      state.delayFeedback = ctx.createGain();
      state.delayFeedback.gain.value = 0.34;
      const fbLp = ctx.createBiquadFilter(); fbLp.type = 'lowpass'; fbLp.frequency.value = 3200;
      state.delay.connect(fbLp); fbLp.connect(state.delayFeedback); state.delayFeedback.connect(state.delay);
      state.delay.connect(state.master);
      state.master.connect(out);

      // Ruido blanco reutilizable (1 s) para comms/interferencia.
      const len = Math.floor(ctx.sampleRate * 1.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = AzarDeAudio.tirar() * 2 - 1;
      state.noiseBuffer = buf;

      state.built = true;
      state.ctx = ctx;
      return true;
    } catch (err) {
      state.built = false;
      return false;
    }
  }

  // Conecta un nodo de gesto a la capa: parte seca (master) + envío al eco (delay).
  // El gain de envío se REGISTRA en `made` para desconectarlo luego (si no, cada gesto
  // dejaba un GainNode colgando del delay → fuga de nodos que crece con el tiempo).
  function route(node, wetAmount, made) {
    node.connect(state.master);
    if (wetAmount > 0 && state.delay) {
      const send = state.ctx.createGain(); send.gain.value = wetAmount;
      node.connect(send); send.connect(state.delay);
      if (made) made.push(send);
    }
  }
  function panNode() {
    const ctx = state.ctx;
    return (typeof ctx.createStereoPanner === 'function') ? ctx.createStereoPanner() : null;
  }
  function cleanup(nodes, when) {
    const arr = nodes.filter(Boolean);
    window.setTimeout(() => { for (const n of arr) { try { n.disconnect(); } catch (_e) {} } }, when * 1000 + 200);
  }

  // ── PALETA DE GESTOS (one-shot) ─────────────────────────────────────────────

  // DATA-BLIPS: ráfaga de bleeps cortos cuantizados al tempo, afinados a la escala
  // en registro agudo y saltando → flujo de datos / "computer talk".
  function dataBlips(lvl) {
    const ctx = state.ctx, now = (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), sd = stepDur();
    const count = 4 + Math.floor(AzarDeAudio.tirar() * 9);          // 4..12 bleeps
    const scale = [0, 2, 3, 5, 7, 10, 12];                    // menor pentatónica-ish (no choca)
    const baseMidi = rootMidi() + 24 + (AzarDeAudio.tirar() < 0.5 ? 12 : 0); // 2-3 octavas arriba
    const pan = panNode(); if (pan) pan.pan.value = (AzarDeAudio.tirar() * 2 - 1) * 0.5;
    const made = [pan];
    if (pan) route(pan, 0.25, made);
    for (let i = 0; i < count; i++) {
      const t = now + i * sd * (AzarDeAudio.tirar() < 0.7 ? 1 : 0.5);
      const midi = baseMidi + scale[Math.floor(AzarDeAudio.tirar() * scale.length)] + (AzarDeAudio.tirar() < 0.3 ? 12 : 0);
      const osc = ctx.createOscillator(); osc.type = AzarDeAudio.tirar() < 0.5 ? 'square' : 'sawtooth';
      osc.frequency.value = midiToHz(midi);
      const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(lvl * (0.5 + AzarDeAudio.tirar() * 0.5), t + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.04 + AzarDeAudio.tirar() * 0.05);
      osc.connect(env);
      if (pan) env.connect(pan); else route(env, 0.25, made);
      osc.start(t); osc.stop(t + 0.12);
      made.push(osc, env);
    }
    cleanup(made, count * sd + 1);
  }

  // RADAR PING: tono agudo con decay corto y MUCHO eco → barrido de radar/sonar.
  function radarPing(lvl) {
    const ctx = state.ctx, now = (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime);
    const midi = rootMidi() + 36 + [0, 7, 12][Math.floor(AzarDeAudio.tirar() * 3)];
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = midiToHz(midi);
    const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(lvl, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    const pan = panNode(); if (pan) pan.pan.value = (AzarDeAudio.tirar() * 2 - 1) * 0.7;
    const made = [osc, env, pan];
    osc.connect(env);
    if (pan) { env.connect(pan); route(pan, 0.85, made); } else route(env, 0.85, made); // muy "wet" = lejano
    osc.start(now); osc.stop(now + 0.4);
    cleanup(made, 0.6);
  }

  // COMMS / INTERFERENCIA: ruido filtrado (bandpass que barre) con AM rápida →
  // transmisión de radio / voz robótica ininteligible. Ráfaga corta.
  function comms(lvl) {
    const ctx = state.ctx, now = (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime);
    const dur = 0.35 + AzarDeAudio.tirar() * 0.7;
    const src = ctx.createBufferSource(); src.buffer = state.noiseBuffer; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
    const f0 = 700 + AzarDeAudio.tirar() * 900;
    bp.frequency.setValueAtTime(f0, now);
    bp.frequency.linearRampToValueAtTime(f0 * (0.6 + AzarDeAudio.tirar()), now + dur); // barrido = "habla"
    const am = ctx.createGain(); am.gain.value = 0.5;                            // AM rápida = digital
    const amLfo = ctx.createOscillator(); amLfo.type = 'square';
    amLfo.frequency.value = 12 + AzarDeAudio.tirar() * 30;
    const amDepth = ctx.createGain(); amDepth.gain.value = 0.5;
    amLfo.connect(amDepth); amDepth.connect(am.gain);
    const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(lvl * 0.8, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const pan = panNode(); if (pan) pan.pan.value = (AzarDeAudio.tirar() * 2 - 1) * 0.6;
    const made = [src, bp, am, amLfo, amDepth, env, pan];
    src.connect(bp); bp.connect(am); am.connect(env);
    if (pan) { env.connect(pan); route(pan, 0.4, made); } else route(env, 0.4, made);
    src.start(now); src.stop(now + dur + 0.05); amLfo.start(now); amLfo.stop(now + dur + 0.05);
    cleanup(made, dur + 0.3);
  }

  // ZAP / LÁSER: barrido rápido de pitch (descendente o ascendente) con filtro → "pew".
  function zap(lvl) {
    const ctx = state.ctx, now = (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime);
    const dur = 0.12 + AzarDeAudio.tirar() * 0.18;
    const up = AzarDeAudio.tirar() < 0.4;
    const osc = ctx.createOscillator(); osc.type = AzarDeAudio.tirar() < 0.5 ? 'sawtooth' : 'square';
    const hi = midiToHz(rootMidi() + 48), lo = midiToHz(rootMidi() + 12);
    osc.frequency.setValueAtTime(up ? lo : hi, now);
    osc.frequency.exponentialRampToValueAtTime(up ? hi : lo, now + dur);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4000; lp.Q.value = 6;
    const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(lvl, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const pan = panNode(); if (pan) pan.pan.value = (AzarDeAudio.tirar() * 2 - 1) * 0.6;
    const made = [osc, lp, env, pan];
    osc.connect(lp); lp.connect(env);
    if (pan) { env.connect(pan); route(pan, 0.4, made); } else route(env, 0.4, made);
    osc.start(now); osc.stop(now + dur + 0.02);
    cleanup(made, dur + 0.3);
  }

  // CONSOLE IDLE: uno o dos bips suaves muy separados → ordenador "pensando" de fondo.
  function consoleIdle(lvl) {
    const ctx = state.ctx, now = (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime);
    const n = 1 + (AzarDeAudio.tirar() < 0.4 ? 1 : 0);
    const made = [];
    for (let i = 0; i < n; i++) {
      const t = now + i * (0.15 + AzarDeAudio.tirar() * 0.2);
      const osc = ctx.createOscillator(); osc.type = 'sine';
      osc.frequency.value = midiToHz(rootMidi() + 24 + [0, 5, 7, 12][Math.floor(AzarDeAudio.tirar() * 4)]);
      const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(lvl * 0.6, t + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(env); route(env, 0.3, made);
      osc.start(t); osc.stop(t + 0.15);
      made.push(osc, env);
    }
    cleanup(made, 1);
  }

  // ── GOBIERNO POR COMPÁS ─────────────────────────────────────────────────────
  function ensureCyberFxLayer(currentBar) {
    if (window.CYBER_FX === false) return;
    const st = window.state || {};
    const lvl0 = intensity();
    if (lvl0 <= 0) return;                         // género fuera de la lista → no-op
    if (!st.autoComposerEnabled || !st.playing) return;
    const ctx = getCtx();
    if (!ctx || !build(ctx)) return;

    const bar = Number(currentBar) || 0;
    if (bar === state.lastBarSeen) return;          // un solo intento por compás
    state.lastBarSeen = bar;

    // Probabilidad de disparo por compás, modulada por energía. Espaciado mínimo de
    // 1 compás para que respire (en alta energía se relaja a 0).
    const energyRaw = Number(st.autoComposerEnergy);
    const energy = Math.max(0, Math.min(1, Number.isFinite(energyRaw) ? energyRaw : 0.5));
    const phase = String(st.autoComposerMacroPhase || '');
    const calm = energy < 0.45 || /intro|break|outro|down/.test(phase);
    const chance = (calm ? 0.28 : 0.42) * lvl0;
    const gap = bar - state.lastFiredBar;
    if (gap < 1 || AzarDeAudio.tirar() > chance) return;
    // CEDER EL PASO al director de FX (07-30): estos gestos son DECORATIVOS y su dado
    // apuntaba a los mismos compases llamativos que los estructurales (el cambio de fase
    // hacia el drop), así que un zap podía caer encima del barrido que anuncia el build.
    // Cuatro gestos en el mismo compás no suenan a producción. Si el compás ya tiene dueño,
    // este bleep espera al siguiente — que es lo que hace un técnico de sala.
    if (typeof window.fxDirectorCompasOcupado === 'function' && window.fxDirectorCompasOcupado()) return;

    // Elegir gesto según el momento. En calma: señales espaciosas (radar/comms/idle).
    // En subidón: data-blips y zaps (acción). La energía también escala el volumen.
    const lvl = 0.18 + 0.22 * energy;
    const r = AzarDeAudio.tirar();
    if (calm) {
      if (r < 0.55) radarPing(lvl);
      else if (r < 0.85) comms(lvl);
      else consoleIdle(lvl);
    } else {
      if (r < 0.5) dataBlips(lvl);
      else if (r < 0.8) zap(lvl);
      else radarPing(lvl);
    }
    state.lastFiredBar = bar;
    state.fireCount++;
  }

  window.ensureCyberFxLayer = ensureCyberFxLayer;
  window.__cyberFxDiag = () => ({
    built: state.built,
    genre: String(window.state && window.state.autoComposerGenre || ''),
    intensity: +intensity().toFixed(2),
    fired: state.fireCount,
    lastFiredBar: state.lastFiredBar,
  });
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[CyberFxLayer] cargado');
})();
