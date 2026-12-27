/**
 * Dron de tónica (qarar / tanbura) para arabic — el "cuerpo" que faltaba.
 *
 * El usuario: "arabic está bastante bien pero le falta cuerpo de ser canciones y no
 * trozos, consonancia entre instrumentos". En la música árabe clásica, bajo la melodía
 * SIEMPRE hay un dron sostenido en la tónica (qarar): la tanbura, un bajo pedal, o la
 * cuerda al aire. Eso da FUNDAMENTO armónico y hace que oud/ney/bajo "encajen" sobre un
 * centro tonal común → suena a CANCIÓN, no a melodía suelta sobre un beat.
 *
 * Implementación: una almohadilla sostenida de TÓNICA + QUINTA (+ octava), con leve
 * desafine entre osciladores (shimmer de tanbura), filtrada cálida (lowpass), a nivel
 * BAJO para que sostenga por debajo sin tapar. Se re-dispara cada pocos compases con
 * solape (crossfade) para no gestionar ciclo de vida del oscilador. Sigue la tónica del
 * tema (state.autoComposerPhraseRoot) y los microtonos del maqam.
 *
 * Se llama desde applyArabicVariationTick (run-bar, ungated). Opt-out / nivel:
 *   window.ARABIC_DRONE_ENABLED = false  ·  window.ARABIC_DRONE_GAIN = 0.10
 */
(function () {
  'use strict';

  let lastDroneBar = -999;
  let droneBus = null;

  let droneBusCtx = null;   // ctx-check cross-context (ver kick-rumble)
  function ensureDroneBus() {
    if (droneBus && droneBusCtx === audioCtx) return droneBus;
    droneBus = null;
    if (typeof audioCtx === 'undefined' || !audioCtx) return null;
    try {
      const g = audioCtx.createGain();
      g.gain.value = 1;
      const out = window.busDelContexto(audioCtx, window.musicBus, window.masterBus);
      g.connect(out);
      droneBus = g;
      droneBusCtx = audioCtx;
    } catch (e) { droneBus = null; }
    return droneBus;
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // Dispara una almohadilla de dron que cubre ~`bars` compases con fundido de entrada y
  // salida. Tónica + quinta + octava, con desafine para cuerpo.
  function triggerDroneVoice(rootMidi, seconds, centsOffset) {
    const ctx = (typeof audioCtx !== 'undefined') ? audioCtx : null;
    const bus = ensureDroneBus();
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    const baseGain = Number.isFinite(Number(window.ARABIC_DRONE_GAIN)) ? Number(window.ARABIC_DRONE_GAIN) : 0.055;
    // Voces: tónica grave + su octava + la quinta (pedal, muy consonante). Ondas
    // CÁLIDAS (seno/triángulo, NO sawtooth: el saw sonaba a synth chillón) y desafine
    // CASI NULO (el shimmer de antes se percibía como "desentona"). Es un colchón por
    // DEBAJO, no un sintetizador presente que tape la darbuka.
    const cents = Number(centsOffset) || 0;
    const voces = [
      { midi: rootMidi - 12, gain: 1.0,  detune: cents,        type: 'sine' },      // sub tónica
      { midi: rootMidi - 12, gain: 0.55, detune: 1.5 + cents,  type: 'triangle' },  // cuerpo (leve batido)
      { midi: rootMidi - 5,  gain: 0.4,  detune: cents,        type: 'triangle' },  // quinta (pedal, suave)
      { midi: rootMidi,      gain: 0.32, detune: cents,        type: 'triangle' },  // octava de la tónica
    ];
    try {
      const mix = ctx.createGain();
      mix.gain.setValueAtTime(0.0001, now);
      mix.gain.linearRampToValueAtTime(baseGain, now + Math.min(1.6, seconds * 0.2)); // fade in suave
      mix.gain.setValueAtTime(baseGain, now + seconds * 0.7);
      mix.gain.linearRampToValueAtTime(0.0001, now + seconds);                         // fade out
      // Filtro cálido y GRAVE: el dron va muy por debajo, sin agudos que compitan con
      // oud/ney/darbuka.
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.5;
      lp.connect(mix); mix.connect(bus);
      const oscs = [];
      for (const v of voces) {
        const osc = ctx.createOscillator();
        osc.type = v.type || 'triangle';
        osc.frequency.value = midiToFreq(v.midi);
        osc.detune.value = v.detune;
        const vg = ctx.createGain();
        vg.gain.value = v.gain;
        osc.connect(vg); vg.connect(lp);
        osc.start(now);
        osc.stop(now + seconds + 0.1);
        osc.onended = () => { try { osc.disconnect(); } catch (e) {} try { vg.disconnect(); } catch (e) {} };
        oscs.push(osc);
      }
      // Limpiar el mix/lp cuando acabe la voz más larga.
      setTimeoutSafe(() => { try { lp.disconnect(); } catch (e) {} try { mix.disconnect(); } catch (e) {} }, (seconds + 0.3) * 1000);
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  function setTimeoutSafe(fn, ms) {
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') window.setTimeout(fn, ms);
  }

  // Mantiene el dron sonando en arabic: cada DRONE_EVERY compases dispara una almohadilla
  // que cubre algo más de ese tramo (solape = sin huecos). Sigue la tónica del tema.
  function ensureArabicDrone(currentBar) {
    if (typeof state === 'undefined' || !state) return;
    // También cuando el ÁRABE es el ALMA de una mezcla (2026-10-06, techno + arabic): el qarar bajo el
    // pulso de la base es el color que lo hace árabe. Entra con la capa ('color').
    const esElAlma = !!(window.RepartoDePapeles && window.RepartoDePapeles.almaLlegaA('color')
      && window.RepartoDePapeles.generoDe('capa') === 'arabic');
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'arabic' && !esElAlma) return;
    if (!state.playing) return;
    const bar = Math.floor(Number(currentBar) || 0);
    const DRONE_EVERY = 4;
    // Si el compás retrocede (parar y volver a empezar), el apunte es de otra sesión y no frena.
    if (bar >= lastDroneBar && bar < lastDroneBar + DRONE_EVERY) return;
    lastDroneBar = bar;
    const rootMidi = Number(state.autoComposerPhraseRoot) || 48;
    const bpm = Number(state.bpm) || 110;
    const secondsPerBar = (60 / bpm) * 4;                 // 4 tiempos por compás
    const seconds = secondsPerBar * (DRONE_EVERY + 0.6);  // solapa con el siguiente
    // Microtono del maqam en la tónica (0 normalmente; la tónica suele ser estable).
    let cents = 0;
    if (typeof getMaqamCentsOffset === 'function') {
      try { cents = getMaqamCentsOffset(rootMidi, rootMidi, esElAlma ? 'arabic' : state.autoComposerGenre) || 0; } catch (e) { cents = 0; }
    }
    triggerDroneVoice(rootMidi, seconds, cents);
  }

  window.ensureArabicDrone = ensureArabicDrone;

  // ── TANPURA (India) ──────────────────────────────────────────────────────
  // El drone Sa–Pa (tónica+quinta+octava) que SIEMPRE suena bajo la melodía india
  // es el mismo concepto que el qarar árabe → reutiliza triggerDroneVoice. Como el
  // género 'indian' no pasa por la ruta de arabic-rhythms, lo movemos con un tick
  // PROPIO basado en tiempo (independiente de run-bar), igual que la capa de
  // atmósfera.
  let lastTanpuraAt = -1e9;
  function startTanpuraUpdater() {
    const tick = () => {
      let waitMs = 2500;
      try {
        const st = window.state;
        const playing = st && st.playing;
        // El mismo drone Sa–Pa sirve de "cielo abierto" para el nativo americano
        // (tónica grave sostenida bajo la flauta) — reutiliza la ruta del tanpura.
        const droneGenre = st && String(st.autoComposerGenre || '').toLowerCase();
        const isIndian = droneGenre === 'indian' || droneGenre === 'nativeamerican';
        if (playing && isIndian) {
          const nowMs = (typeof performance !== 'undefined' ? performance.now() : 0);
          const PERIOD = 5000; // re-dispara cada 5 s una almohadilla de ~6 s (solapa)
          if (nowMs - lastTanpuraAt >= PERIOD) {
            lastTanpuraAt = nowMs;
            const rootMidi = Number(st.autoComposerPhraseRoot) || 48;
            triggerDroneVoice(rootMidi, 6.2, 0); // Sa estable (sin microtono en la tónica)
          }
          waitMs = 1200;
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      if (typeof window !== 'undefined') window.setTimeout(tick, waitMs);
    };
    if (typeof window !== 'undefined') window.setTimeout(tick, 900);
  }
  startTanpuraUpdater();

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ArabicDrone] módulo cargado (dron de tónica/qarar + tanpura india)');
})();
