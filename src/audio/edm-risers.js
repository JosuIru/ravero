/**
 * Risers / builds / impactos sintetizados para la electrónica — la "sensación EDM".
 *
 * El AutoDJ tenía la CONFIG de transiciones (edm-transitions.js) pero NO sintetizaba
 * el sonido: risers, barridos de ruido y el impacto del drop estaban solo descritos.
 * Eso es lo que da la tensión build → DROP que define el EDM. Aquí se sintetiza:
 *
 *  - RISER (uplifter): ruido blanco por un highpass que BARRE hacia arriba + un tono
 *    saw que SUBE de tono, con swell de volumen → tensión creciente durante el build.
 *  - IMPACT (drop): un "boom" grave en caída + golpe de ruido → la descarga del drop.
 *
 * Se engancha por compás desde run-bar-maintenance: al entrar en 'build' dispara un
 * riser; al pasar de build a 'peak'/'drop'/'chorus' dispara el impacto. Solo en
 * géneros electrónicos. Opt-out: window.EDM_RISERS_ENABLED = false.
 */
(function () {
  'use strict';

  const ELECTRONIC = new Set([
    'techno', 'house', 'deephouse', 'techhouse', 'minimal', 'trance', 'psytrance',
    'goa', 'drumandbass', 'dubstep', 'trap', 'acid', 'hardtechno', 'industrial',
    'gabber', 'hardcore', 'breakbeat', 'edm', 'synthwave', 'hardstyle',
    // fusión y jungle (2026-08-26, revisión "que sean temazos"): la lista era de la era
    // pre-fusión — el género con 11 caras máquina no tenía riser ni impacto de drop, y
    // jungle (familia electronic) tampoco: sus llegadas sonaban planas.
    'fusion', 'jungle',
  ]);
  const DROP_PHASES = new Set(['peak', 'drop', 'chorus', 'groove']);

  let lastPhase = null;
  let lastRiserBar = -999;

  function getCtx() { return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null; }
  function getOut() { return window.busDelContexto(getCtx(), window.musicBus, window.masterBus); }
  // GOBIERNO DEL MIXER: estos FX conectan DIRECTO a musicBus (sin canal) → eran
  // una fuente fuera del mixer que ningún mute callaba (cazada por
  // validate:audibility: "suelo contaminado" en techno a −13.6 dB cuando la
  // medición coincidía con un build — el riser dura el build entero y se
  // re-dispara en cada fase). Canal de control: KICK, el mismo criterio que ya
  // usa triggerDrumSound para 'riser'/'impact' — el build anuncia la vuelta del
  // kick; si el kick está muteado no hay nada que anunciar.
  function fxControlMuted() {
    return Boolean(typeof state !== 'undefined' && state && state.channels
      && state.channels.kick && state.channels.kick.muted);
  }
  function noiseBuffer() {
    const ctx = getCtx();
    return (typeof getCachedNoiseBuffer === 'function' && ctx) ? getCachedNoiseBuffer(ctx, 'white') : null;
  }

  // RISER: barrido de ruido hacia arriba + tono ascendente, con swell. `seconds` = lo
  // que dura el build; el clímax cae justo al final (el drop).
  // `inicio` (2026-10-20): el instante en que arranca, para quien lo ancla a un compás (pieza del
  // drop). En un render offline `currentTime` vale 0 mientras se compone y el riser caía al
  // principio de la canción en vez de en el build.
  function triggerRiser(seconds, inicio) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('riser', 'edm-risers', seconds); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    if (window.EDM_RISERS_ENABLED === false) return;
    if (fxControlMuted()) return;
    const ctx = getCtx(); const out = getOut(); const nb = noiseBuffer();
    if (!ctx || !out) return;
    const now = Number.isFinite(Number(inicio)) ? Math.max(ctx.currentTime, Number(inicio)) : ctx.currentTime;
    const dur = Math.max(0.8, Math.min(12, Number(seconds) || 3));
    const lvl = Number.isFinite(Number(window.EDM_RISERS_GAIN)) ? Number(window.EDM_RISERS_GAIN) : 0.16;
    const nodes = [];
    try {
      // Ruido barriendo hacia arriba.
      if (nb) {
        const noise = ctx.createBufferSource();
        noise.buffer = nb; noise.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.Q.value = 0.8;
        hp.frequency.setValueAtTime(280, now);
        hp.frequency.exponentialRampToValueAtTime(9000, now + dur);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(lvl, now + dur * 0.92);
        ng.gain.linearRampToValueAtTime(0.0001, now + dur + 0.04);  // corta seco en el drop
        noise.connect(hp); hp.connect(ng); ng.connect(out);
        noise.start(now); noise.stop(now + dur + 0.08);
        noise.onended = () => { [noise, hp, ng].forEach(n => { try { n.disconnect(); } catch (e) {} }); };
        nodes.push(noise, hp, ng);
      }
      // Tono uplifter (saw que sube una octava).
      const tone = ctx.createOscillator();
      tone.type = 'sawtooth';
      tone.frequency.setValueAtTime(220, now);
      tone.frequency.exponentialRampToValueAtTime(880, now + dur);
      const tlp = ctx.createBiquadFilter();
      tlp.type = 'lowpass'; tlp.frequency.value = 3200;
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.exponentialRampToValueAtTime(lvl * 0.45, now + dur * 0.85);
      tg.gain.linearRampToValueAtTime(0.0001, now + dur + 0.02);
      tone.connect(tlp); tlp.connect(tg); tg.connect(out);
      tone.start(now); tone.stop(now + dur + 0.08);
      tone.onended = () => { [tone, tlp, tg].forEach(n => { try { n.disconnect(); } catch (e) {} }); };
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // DOWNLIFTER (2026-09-09, frente 6 "sonido actual"): la caída que sigue al impacto en cualquier
  // disco actual — ruido con paso bajo que BAJA de 9 kHz a 300 Hz y un tono que cae una octava,
  // apagándose en 1-2 compases. Existía como tipo 'down' en trigger-riser y nadie lo llamaba: el
  // drop entraba con el golpe y el aire se quedaba vacío.
  function desconectarNodo(nodo) { try { nodo.disconnect(); } catch (e) { void e; /* ya desconectado */ } }

  function triggerDownlifter(seconds) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('downlifter', 'edm-risers', seconds); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    if (window.EDM_RISERS_ENABLED === false) return;
    if (fxControlMuted()) return;
    const ctx = getCtx(); const out = getOut(); const nb = noiseBuffer();
    if (!ctx || !out) return;
    const now = ctx.currentTime + 0.02;
    const dur = Math.max(0.5, Math.min(6, Number(seconds) || 2));
    const lvl = (Number.isFinite(Number(window.EDM_RISERS_GAIN)) ? Number(window.EDM_RISERS_GAIN) : 0.16) * 0.7;
    try {
      if (nb) {
        const noise = ctx.createBufferSource(); noise.buffer = nb; noise.loop = true;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.9;
        lp.frequency.setValueAtTime(9000, now);
        lp.frequency.exponentialRampToValueAtTime(300, now + dur);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(lvl, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        noise.connect(lp); lp.connect(ng); ng.connect(out);
        noise.start(now); noise.stop(now + dur + 0.05);
        noise.onended = () => { [noise, lp, ng].forEach(desconectarNodo); };
      }
      const tone = ctx.createOscillator(); tone.type = 'sine';
      tone.frequency.setValueAtTime(660, now);
      tone.frequency.exponentialRampToValueAtTime(110, now + dur * 0.8);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(lvl * 0.35, now);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.8);
      tone.connect(tg); tg.connect(out);
      tone.start(now); tone.stop(now + dur);
      tone.onended = () => { [tone, tg].forEach(desconectarNodo); };
    } catch (e) { window.RedDeFallos?.avisar(e, 'triggerDownlifter'); }
  }

  // IMPACT del drop: boom grave en caída + golpe de ruido.
  // `inicio` (opcional): tiempo de contexto en que debe caer, p. ej. el primer tiempo del compás
  // siguiente. Sin él cae en currentTime, que con el planificador por delante llega antes del tiempo.
  function triggerImpact(inicio) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('impacto', 'edm-risers'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    if (window.EDM_RISERS_ENABLED === false) return;
    if (fxControlMuted()) return;
    const ctx = getCtx(); const out = getOut(); const nb = noiseBuffer();
    if (!ctx || !out) return;
    const now = Number.isFinite(Number(inicio)) ? Math.max(ctx.currentTime, Number(inicio)) : ctx.currentTime;
    const lvl = Number.isFinite(Number(window.EDM_IMPACT_GAIN)) ? Number(window.EDM_IMPACT_GAIN) : 0.5;
    try {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, now);
      o.frequency.exponentialRampToValueAtTime(42, now + 0.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(lvl, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      o.connect(g); g.connect(out);
      o.start(now); o.stop(now + 0.66);
      o.onended = () => { try { o.disconnect(); } catch (e) {} try { g.disconnect(); } catch (e) {} };
      if (nb) {
        const n = ctx.createBufferSource(); n.buffer = nb;
        const nh = ctx.createBiquadFilter(); nh.type = 'highpass'; nh.frequency.value = 1400;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(lvl * 0.5, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        n.connect(nh); nh.connect(ng); ng.connect(out);
        n.start(now); n.stop(now + 0.5);
        n.onended = () => { [n, nh, ng].forEach(x => { try { x.disconnect(); } catch (e) {} }); };
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // Tick por compás: detecta cambios de macro-fase y dispara riser/impacto.
  function ensureEdmTransitionFx(currentBar) {
    if (window.EDM_RISERS_ENABLED === false) return;
    if (typeof state === 'undefined' || !state || !state.playing) return;
    const genre = String(state.autoComposerGenre || '').toLowerCase();
    if (!ELECTRONIC.has(genre)) { lastPhase = null; return; }
    const phase = String(state.autoComposerMacroPhase || '').toLowerCase();
    if (phase === lastPhase) return;
    const prev = lastPhase;
    lastPhase = phase;
    const bar = Math.floor(Number(currentBar) || 0);
    if (bar < lastRiserBar) lastRiserBar = -999;   // parar y volver a empezar: el apunte es de otra sesión
    const bpm = Number(state.bpm) || 128;
    const secondsPerBar = (60 / bpm) * 4;
    // Entrar en BUILD → riser que cubre ~4 compases (cae en el drop).
    // RISER ANCLADO AL PLAN (2026-09-09): si el plan de canción conoce el compás del clímax,
    // el riser lo dispara PiezaDelDrop ocho compases antes, dimensionado para reventar en D.
    // Este de 4 compases fijos al entrar en build se queda para los géneros/canciones sin plan.
    const planRiser = (window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function')
      ? window.PlanDeCancion.actual() : null;
    const planTieneClimax = !!(planRiser && Number.isFinite(Number(planRiser.climaxEnBar)));
    if (phase === 'build' && bar > lastRiserBar + 2 && !planTieneClimax) {
      lastRiserBar = bar;
      triggerRiser(secondsPerBar * 4);
    }
    // Entrar en BREAK (el BREAKDOWN de los géneros duros: kick fuera, cae a atmósfera) →
    // riser de TENSIÓN que barre durante toda la caída y revienta justo en el DROP. Antes el
    // breakdown caía a silencio y volvía PLANO ("entrada plana, no subidón"): el riser cubre el
    // hueco con tensión creciente. El break dura ~2-3 compases (0.66→0.74 del arco duro), así que
    // el riser se dimensiona a esa ventana para climaxar en el peak. Solo aplica si la fase break
    // existe (arco duro); en géneros sin break esta rama no se activa.
    if (phase === 'break' && bar > lastRiserBar + 1) {
      lastRiserBar = bar;
      triggerRiser(secondsPerBar * 2.5);
    }
    // DROP = entrar en peak/drop/chorus/groove desde una fase de MENOR energía. Antes solo se
    // disparaba desde 'build' → con el arco breakdown (build→BREAK→peak) el drop de VERDAD
    // (break→peak, cuando el kick SLAM vuelve tras el breakdown) NO disparaba impacto: la entrada
    // sonaba plana. Ahora el impacto cubre build→drop Y break→drop (el momento clave del hardtechno).
    if ((prev === 'build' || prev === 'break') && DROP_PHASES.has(phase)) {
      triggerImpact();
      triggerDownlifter(secondsPerBar * 1.5);   // la caída que sigue al golpe (sonido actual)
    }
  }

  window.ensureEdmTransitionFx = ensureEdmTransitionFx;
  window.triggerEdmRiser = triggerRiser;
  window.triggerEdmImpact = triggerImpact;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[EdmRisers] módulo cargado (risers + impactos)');
})();
