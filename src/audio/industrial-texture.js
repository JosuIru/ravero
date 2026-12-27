/**
 * Atmósfera INDUSTRIAL — drones de maquinaria + ruido/found sounds.
 *
 * El usuario describió el ADN del industrial: "zumbidos de maquinaria, motores,
 * transformadores, hum de 50/60 Hz, ruido de fábrica; capas largas sostenidas que
 * crean atmósfera opresiva; ruido blanco/rosa filtrado, estática, interferencias".
 *
 * Este módulo sintetiza esa capa de fondo (NO la música, el COLCHÓN opresivo):
 *  - DRONE de máquina: hum grave (50 Hz + octava) + motor desafinado (beating) por un
 *    lowpass con LFO LENTO ("respiración" de la máquina) → zumbido sostenido y oscuro.
 *  - WASH de ruido de fábrica: ruido filtrado (bandpass) barriendo MUY lento, bajo nivel.
 *  - RÁFAGAS de ruido/estática: cada pocos compases, una ráfaga de ruido con barrido de
 *    filtro (interferencia/found sound, herencia de la música concreta).
 *
 * Se re-dispara por compás (crossfade, sin gestionar ciclo de vida). Solo industrial
 * (+ hardtechno/gabber). Opt-out: window.INDUSTRIAL_TEXTURE_ENABLED = false.
 *   niveles: window.INDUSTRIAL_DRONE_GAIN  ·  window.INDUSTRIAL_NOISE_GAIN
 */
(function () {
  'use strict';

  // hardcore AÑADIDO (2026-07-29): el reverso del hueco de gabber en el rumble bed. La cama
  // oscura de estos géneros son DOS capas —este hum de máquina y el peso grave de samples
  // (industrial-rumble-bed.js)— y hardcore tenía la segunda pero no esta: cuerpo sin
  // ambiente de fábrica. Cada género del grupo lleva ahora las dos.
  const GENRES = new Set(['industrial', 'hardtechno', 'gabber', 'hardcore']);
  let lastDroneBar = -999;
  let lastNoiseBar = -999;
  let lastMaqBar = -999;
  let ultimaMaquina = '';

  function ctxOk() { return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null; }
  function out() { return window.busDelContexto(ctxOk(), window.musicBus, window.masterBus); }
  function noiseBuf() { const c = ctxOk(); return (typeof getCachedNoiseBuffer === 'function' && c) ? getCachedNoiseBuffer(c, 'white') : null; }

  // ── REVERB CAVERNOSO compartido (nave industrial) ────────────────────────────
  // Un ÚNICO convolver con IR larga (~3.8s) que reciben texturas y percusión metálica
  // por SEND (no en serie). Da el eco de hangar/fábrica que el filtro solo no consigue.
  // Se crea perezosamente y persiste (un nodo, no por voz). Opt-out:
  //   window.INDUSTRIAL_CAVERN_REVERB_ENABLED = false  ·  nivel global: window.INDUSTRIAL_CAVERN_REVERB_GAIN
  let cavernConvolver = null, cavernSend = null, cavernCtxRef = null;
  // PODA POR DESCONEXIÓN (auditoría 07-15, mismo patrón que kick-rumble/convolution-reverb):
  // sin esto, tras visitar industrial UNA vez el convolver de ~2.6s quedaba con camino a
  // destination PARA SIEMPRE, convolucionando silencio en todos los géneros (suelo de CPU).
  // Hombre muerto: cada uso del send rearma 12s (cubre el drone más largo + la cola de la IR);
  // si dejan de llegar disparos (cambio de género, pausa, stop) se desconecta la salida —
  // coste real cero — y el propio getCavernReverbSend reconecta al volver.
  let cavernTame = null, cavernSalidaBus = null, cavernSalidaConectada = false, cavernPodaTimer = null;
  function rearmarPodaCavern() {
    if (cavernPodaTimer) window.clearTimeout(cavernPodaTimer);
    cavernPodaTimer = window.setTimeout(() => {
      cavernPodaTimer = null;
      try { if (cavernTame) cavernTame.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'industrial-texture.js · rearmarPodaCavern'); }
      cavernSalidaConectada = false;
    }, 12000);
  }
  function getCavernReverbSend() {
    if (window.INDUSTRIAL_CAVERN_REVERB_ENABLED === false) return null;
    // MÓVIL honesto/lite: convolver de 3.8s procesando continuo — fuera en tier bajo (como kick-rumble).
    if (window.HONEST_MOBILE_MODE === true || window.AUDIO_ENGINE_LITE === true) return null;
    const ctx = ctxOk(); const o = out();
    if (!ctx || !o || typeof createImpulseResponse !== 'function') return null;
    // Recrear si cambió el AudioContext (recarga de grafo) para no apuntar a un nodo muerto.
    if (cavernSend && cavernCtxRef === ctx) {
      if (!cavernSalidaConectada && cavernTame && cavernSalidaBus) {
        try { cavernTame.connect(cavernSalidaBus); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
        cavernSalidaConectada = true;
      }
      rearmarPodaCavern();
      const lvl = Number.isFinite(Number(window.INDUSTRIAL_CAVERN_REVERB_GAIN)) ? Number(window.INDUSTRIAL_CAVERN_REVERB_GAIN) : 0.5;
      try { cavernSend.gain.setTargetAtTime(lvl, ctx.currentTime, 0.3); } catch (e) { window.RedDeFallos?.avisar(e, 'setTargetAtTime'); }
      return cavernSend;
    }
    try {
      // IR 3.8→2.6s (2.0 en máquina justa): coste de convolver continuo — culpable de microparones
      // en industrial en equipos al límite. 2.6s sigue sonando a hangar.
      const esJusta = typeof window.isLowEndDevice === 'function' && window.isLowEndDevice();
      const seconds = esJusta ? 2.0 : 2.6, decay = 3.2;   // cola oscura = hangar/nave
      cavernConvolver = ctx.createConvolver();
      cavernConvolver.buffer = createImpulseResponse(ctx, seconds, decay);
      // Recortar el brillo de la cola para que el eco no embarre los agudos del kit.
      const tame = ctx.createBiquadFilter(); tame.type = 'lowpass'; tame.frequency.value = 3200; tame.Q.value = 0.5;
      cavernSend = ctx.createGain();
      const lvl = Number.isFinite(Number(window.INDUSTRIAL_CAVERN_REVERB_GAIN)) ? Number(window.INDUSTRIAL_CAVERN_REVERB_GAIN) : 0.5;
      cavernSend.gain.value = lvl;
      cavernSend.connect(cavernConvolver); cavernConvolver.connect(tame); tame.connect(o);
      cavernCtxRef = ctx;
      cavernTame = tame; cavernSalidaBus = o; cavernSalidaConectada = true;
      rearmarPodaCavern();
      return cavernSend;
    } catch (e) {
      cavernConvolver = null; cavernSend = null; cavernCtxRef = null;
      cavernTame = null; cavernSalidaBus = null; cavernSalidaConectada = false;
      return null;
    }
  }
  // Exponer el send para que industrial-metal.js comparta la MISMA nave (no dos colas distintas).
  window.getIndustrialCavernReverbSend = getCavernReverbSend;
  function isActive() {
    if (window.INDUSTRIAL_TEXTURE_ENABLED === false) return false;
    if (typeof state === 'undefined' || !state || !state.playing) return false;
    // Fusión NO hereda esta capa aunque su cara sea industrial (oído 2026-09-02, "suena
    // muy sucio" a los minutos de conectarla): hum + estática es suciedad literal y en
    // fusión hay banda encima. El peso industrial le llega por rumble y cama, más limpios.
    return GENRES.has(String(state.autoComposerGenre || '').toLowerCase());
  }

  // Drone de máquina: hum + motor + wash de ruido, todo por un lowpass con LFO lento.
  function triggerMachineDrone(seconds) {
    const ctx = ctxOk(); const o = out(); if (!ctx || !o) return;
    const now = ctx.currentTime;
    const dur = Math.max(1, Math.min(20, Number(seconds) || 8));
    const droneBase = Number.isFinite(Number(window.INDUSTRIAL_DRONE_GAIN)) ? Number(window.INDUSTRIAL_DRONE_GAIN) : 0.11;  // AGRESIVIDAD #4: 0.085→0.11, drone de máquina más presente (atmósfera opresiva). Tunable: window.INDUSTRIAL_DRONE_GAIN
    // "a industrial le FALTA industria": el propio género industrial sube la cama de máquina
    // (hum/motor/wash) +60% respecto a hardtechno/gabber (que ya van bien) → la fábrica se OYE.
    const droneGenre = String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase();
    const lvl = droneGenre === 'industrial' ? droneBase * 1.6 : droneBase;
    const hum = (typeof state !== 'undefined' && state && Number(state.bpm) > 0) ? 50 : 50; // hum eléctrico 50 Hz
    try {
      const mix = ctx.createGain();
      mix.gain.setValueAtTime(0.0001, now);
      mix.gain.linearRampToValueAtTime(lvl, now + Math.min(1.5, dur * 0.18));
      mix.gain.setValueAtTime(lvl, now + dur * 0.7);
      mix.gain.linearRampToValueAtTime(0.0001, now + dur);
      // Lowpass oscuro con LFO LENTO → la máquina "respira". Frecuencia base y velocidad
      // del LFO JITTEAN por disparo para que dos drones consecutivos no respiren igual.
      const baseCut = 360 + AzarDeAudio.tirar() * 160;     // 360-520 Hz
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = baseCut; lp.Q.value = 3;
      const lfo = ctx.createOscillator(); lfo.type = 'sine';
      lfo.frequency.value = 0.045 + AzarDeAudio.tirar() * 0.04;  // ~13-22s por ciclo (varía)
      const lfoG = ctx.createGain(); lfoG.gain.value = 200 + AzarDeAudio.tirar() * 90;
      lfo.connect(lfoG); lfoG.connect(lp.frequency);
      // PANEO orbital MUY lento → la máquina deambula en el estéreo, no es un punto fijo.
      const panner = (typeof ctx.createStereoPanner === 'function') ? ctx.createStereoPanner() : null;
      let panLfo = null, panLfoG = null;
      if (panner) {
        panLfo = ctx.createOscillator(); panLfo.type = 'sine';
        panLfo.frequency.value = 0.03 + AzarDeAudio.tirar() * 0.03;     // ~17-33s, desfasado del filtro
        panLfoG = ctx.createGain(); panLfoG.gain.value = 0.4;     // ±0.4 (no full L/R, queda centrado-ish)
        panLfo.connect(panLfoG); panLfoG.connect(panner.pan);
        lp.connect(panner); panner.connect(mix);
        panLfo.start(now); panLfo.stop(now + dur + 0.2);
      } else {
        lp.connect(mix);
      }
      mix.connect(o);
      lfo.start(now); lfo.stop(now + dur + 0.2);
      const nodes = [lp, lfo, lfoG, mix];
      if (panner) { nodes.push(panner, panLfo, panLfoG); }
      // Voces graves: SOLO sub + un zumbido eléctrico LEVE. Antes había octava + QUINTA
      // (hum*1.5) → eso formaba un ACORDE sostenido = sonaba a ACORDEÓN/órgano. Una
      // máquina no toca acordes: es sub (peso) + un hum eléctrico ruidoso (zumbido), y el
      // carácter industrial lo pone el WASH DE RUIDO de abajo (mucho más alto ahora).
      const voces = [
        { f: hum * 0.5, type: 'sine', g: 0.6, det: 0 },        // sub rumble 25Hz (peso, sin tono)
        { f: hum, type: 'sawtooth', g: 0.18, det: 12 },        // zumbido eléctrico 50Hz leve (NO acorde)
      ];
      for (const v of voces) {
        const osc = ctx.createOscillator(); osc.type = v.type;
        osc.frequency.value = v.f; osc.detune.value = v.det;
        const g = ctx.createGain(); g.gain.value = v.g;
        osc.connect(g); g.connect(lp);
        osc.start(now); osc.stop(now + dur + 0.2);
        osc.onended = () => { try { osc.disconnect(); } catch (e) {} try { g.disconnect(); } catch (e) {} };
      }
      // Wash de ruido de fábrica (bandpass barriendo MUY lento). Ahora con MOVIMIENTO:
      // un barrido base aleatorio (sube o baja, rango variable) MÁS un LFO lento que lo
      // ondula → no es una rampa recta y única, "ondea" como el aire de una nave.
      const nb = noiseBuf();
      if (nb) {
        const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true;
        n.playbackRate.value = 0.85 + AzarDeAudio.tirar() * 0.3;       // textura de ruido distinta por disparo
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.0 + AzarDeAudio.tirar() * 0.8;
        const up = AzarDeAudio.tirar() < 0.5;
        const fLo = 450 + AzarDeAudio.tirar() * 250, fHi = 1300 + AzarDeAudio.tirar() * 900;
        bp.frequency.setValueAtTime(up ? fLo : fHi, now);
        bp.frequency.linearRampToValueAtTime(up ? fHi : fLo, now + dur);   // barrido (dirección varía)
        // LFO lento que ondula el bandpass sobre el barrido (movimiento dentro del movimiento).
        const washLfo = ctx.createOscillator(); washLfo.type = 'sine'; washLfo.frequency.value = 0.08 + AzarDeAudio.tirar() * 0.06;
        const washLfoG = ctx.createGain(); washLfoG.gain.value = 180;
        washLfo.connect(washLfoG); washLfoG.connect(bp.frequency);
        washLfo.start(now); washLfo.stop(now + dur + 0.2);
        const ng = ctx.createGain(); ng.gain.value = 1.4; // ruido de fábrica DOMINANTE (no el tono)
        n.connect(bp); bp.connect(ng); ng.connect(mix);
        // SEND al reverb cavernoso: el wash gana cuerpo/eco de hangar (nivel bajo).
        const cav = getCavernReverbSend();
        let cavTap = null;
        if (cav) {
          cavTap = ctx.createGain(); cavTap.gain.value = 0.35;   // proporción del wash al eco
          ng.connect(cavTap); cavTap.connect(cav);
        }
        n.start(now); n.stop(now + dur + 0.2);
        n.onended = () => { [n, bp, ng, washLfo, washLfoG, cavTap].forEach(x => { try { x && x.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'industrial-texture.js · onended'); } }); };
      }
      setTimeoutSafe(() => { nodes.forEach(x => { try { x.disconnect(); } catch (e) {} }); }, (dur + 0.4) * 1000);
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // Ráfaga de ruido/estática (interferencia, found sound): ruido con barrido de filtro.
  function triggerNoiseBurst() {
    const ctx = ctxOk(); const o = out(); const nb = noiseBuf(); if (!ctx || !o || !nb) return;
    const now = ctx.currentTime;
    const lvl = Number.isFinite(Number(window.INDUSTRIAL_NOISE_GAIN)) ? Number(window.INDUSTRIAL_NOISE_GAIN) : 0.11;  // 0.14→0.11 (07-15 a oído: "casi hace daño" junto al techo de 3.2kHz). Tunable: window.INDUSTRIAL_NOISE_GAIN
    const dur = 0.6 + AzarDeAudio.tirar() * 0.8;
    try {
      const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true;
      // DOMADO A OÍDO 07-15 ("chirría demasiado, muy agudo, casi hace daño"): el sweep subía a
      // 6-7kHz con Q 4-10 = silbido punzante. Techo a 3.2kHz y Q 3-6: sigue siendo interferencia
      // de fábrica, sin taladrar el oído.
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3 + AzarDeAudio.tirar() * 3;
      const up = AzarDeAudio.tirar() < 0.5;
      bp.frequency.setValueAtTime(up ? 700 : 3200, now);
      bp.frequency.exponentialRampToValueAtTime(up ? 3200 : 650, now + dur);  // sweep (interferencia)
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(lvl, now + dur * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      n.connect(bp); bp.connect(g); g.connect(o);
      // SEND al reverb cavernoso → la ráfaga de estática rebota en la nave (eco de hangar).
      const cav = getCavernReverbSend();
      let cavTap = null;
      if (cav) { cavTap = ctx.createGain(); cavTap.gain.value = 0.5; g.connect(cavTap); cavTap.connect(cav); }
      n.start(now); n.stop(now + dur + 0.05);
      n.onended = () => { [n, bp, g, cavTap].forEach(x => { try { x && x.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'industrial-texture.js · onended'); } }); };
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  function setTimeoutSafe(fn, ms) { if (typeof window !== 'undefined' && window.setTimeout) window.setTimeout(fn, ms); }

  // ══════════════════════════════════════════════════════════════════════════
  // MAQUINARIA DE FÁBRICA (07-15, pedido A OÍDO: "echo en falta sonido de motor, sierra,
  // martillo eléctrico, sirena industrial, locomotora" + "industrial SALVAJE"). Eventos
  // sintetizados GRAVES/MEDIOS (todo ≤ ~2.2kHz — la chapa aguda punzaba), frecuentes y con
  // pegada. Sin assets: osciladores+ruido+filtros, vida corta, coste bajo. NO en móvil lite.
  // Opt-out: window.INDUSTRIAL_MAQUINARIA = false · nivel: window.INDUSTRIAL_MAQUINARIA_GAIN
  // ══════════════════════════════════════════════════════════════════════════
  const DURACION_DE_LA_SIRENA = 33;
  const DESCANSO_DE_LA_SIRENA = 180;
  let sirenaSonandoHasta = 0;
  let sirenaPermitidaDesde = 0;
  function triggerMaquinaria(tipoForzado) {
    const ctx = ctxOk(); const o = out(); if (!ctx || !o) return;
    if (window.HONEST_MOBILE_MODE === true || window.AUDIO_ENGINE_LITE === true) return;
    const now = ctx.currentTime;
    const base = Number.isFinite(Number(window.INDUSTRIAL_MAQUINARIA_GAIN)) ? Number(window.INDUSTRIAL_MAQUINARIA_GAIN) : 0.36;   // 0.24→0.36 (07-15: el usuario no las distinguía bajo kick+rumble — dispara y no se oye = no existe)
    const bpm = (typeof state !== 'undefined' && Number(state.bpm)) || 130;
    const beat = 60 / bpm;
    const nb = noiseBuf();
    // No repetir la misma máquina dos veces seguidas (variedad salvaje, no loop).
    const tipos = ['motor', 'locomotora', 'martillo', 'sierra', 'sirena'];
    let tipo = tipoForzado || tipos[Math.floor(AzarDeAudio.tirar() * tipos.length)];
    // LA SIRENA, MÁS ESPORÁDICA (2026-08-16). Con dieciséis segundos de duración ya no es
    // un adorno más: es un acontecimiento, y un acontecimiento cada 24 compases cansa. Dos
    // de cada tres veces que le tocaría, cede el turno a otra máquina → sale ~1 de cada 15
    // disparos, algo así como cada minuto y medio. Las otras cuatro son cortas y pueden
    // repetirse a menudo sin gastarse.
    if (!tipoForzado && tipo === 'sirena' && AzarDeAudio.tirar() < 0.66) {
      tipo = tipos[Math.floor(AzarDeAudio.tirar() * 4)];
    }
    if (!tipoForzado && tipo === ultimaMaquina) tipo = tipos[(tipos.indexOf(tipo) + 1) % tipos.length];
    // LA SIRENA ES UN ACONTECIMIENTO (11-01, el usuario: «las sirenas no paran… demasiadas cosas haciendo ruido a la vez»). Dura 33 s:
    // mientras suena no entra otra máquina encima, y no vuelve hasta pasados tres minutos.
    if (!tipoForzado && now < sirenaSonandoHasta) return;
    if (!tipoForzado && tipo === 'sirena' && now < sirenaPermitidaDesde) tipo = 'motor';
    // Dos voces de fábrica más (11-02): de vez en cuando, en vez de una máquina, la bocina de turno o el klaxon. Una a la vez, como el resto.
    if (!tipoForzado && tipo !== 'sirena' && AzarDeAudio.tirar() < 0.15) {
      window.ensureGenreSignatureFx?.aDemanda?.(AzarDeAudio.tirar() < 0.5 ? 'bocinaTurno' : 'klaxon', { cuando: now, destino: o });
      return;
    }
    if (tipo === 'sirena') { sirenaSonandoHasta = now + DURACION_DE_LA_SIRENA; sirenaPermitidaDesde = now + DURACION_DE_LA_SIRENA + DESCANSO_DE_LA_SIRENA; }
    ultimaMaquina = tipo;
    // Chivato de verificación (barato): window.__maqDebug acumula qué máquina sonó y cuándo.
    (window.__maqDebug = window.__maqDebug || []).push({ t: Math.round(now), tipo });
    if (window.__maqDebug.length > 40) window.__maqDebug.splice(0, 20);

    const nodos = [];
    const master = ctx.createGain(); master.gain.value = 0.0001; master.connect(o); nodos.push(master);
    const cav = getCavernReverbSend();
    if (cav) { const tap = ctx.createGain(); tap.gain.value = 0.4; master.connect(tap); tap.connect(cav); nodos.push(tap); }
    const rampa = (dur, nivel) => {
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(nivel, now + Math.min(0.4, dur * 0.2));
      master.gain.setValueAtTime(nivel, now + dur * 0.75);
      master.gain.linearRampToValueAtTime(0.0001, now + dur);
    };
    const limpiar = (dur) => setTimeoutSafe(() => { nodos.forEach(x => { try { x.disconnect(); } catch (e) {} }); }, (dur + 0.6) * 1000);
    try {
      if (tipo === 'motor') {
        // MOTOR que MUELE: dos saws graves batiendo (desafinadas) + AM rápida (traqueteo).
        // Lowpass 240→720 (a oído 07-15: "la sirena sí, los otros no" — bajo 500Hz el kick+rumble
        // ENMASCARAN todo; el motor ahora asoma sus armónicos al hueco de medios donde vive la sirena).
        const dur = beat * 8;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 720; lp.Q.value = 2.5;
        const am = ctx.createGain(); am.gain.value = 0.7;
        const amLfo = ctx.createOscillator(); amLfo.type = 'square'; amLfo.frequency.value = 7 + AzarDeAudio.tirar() * 3;
        const amLfoG = ctx.createGain(); amLfoG.gain.value = 0.3;
        amLfo.connect(amLfoG); amLfoG.connect(am.gain);
        for (const det of [0, 9]) {
          const osc = ctx.createOscillator(); osc.type = 'sawtooth';
          osc.frequency.value = 52 + AzarDeAudio.tirar() * 8; osc.detune.value = det;
          const g = ctx.createGain(); g.gain.value = 0.5;
          osc.connect(g); g.connect(lp);
          osc.start(now); osc.stop(now + dur + 0.1);
          nodos.push(osc, g);
        }
        lp.connect(am); am.connect(master);
        amLfo.start(now); amLfo.stop(now + dur + 0.1);
        nodos.push(lp, am, amLfo, amLfoG);
        rampa(dur, base); limpiar(dur);
      } else if (tipo === 'locomotora') {
        // LOCOMOTORA: chug-chug de ruido a golpes de pulso (acelera un pelín) + thump grave por golpe.
        const dur = beat * 8;
        if (nb) {
          const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true;
          // 340→760Hz: el chug vivía bajo el kick (enmascarado); en medios se ENTIENDE como locomotora.
          const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 760; bp.Q.value = 1.1;
          const gate = ctx.createGain(); gate.gain.value = 0.12;
          const chug = ctx.createOscillator(); chug.type = 'square';
          chug.frequency.setValueAtTime(1 / beat, now);
          chug.frequency.linearRampToValueAtTime(1.35 / beat, now + dur);   // acelera como al arrancar
          const chugG = ctx.createGain(); chugG.gain.value = 0.55;
          chug.connect(chugG); chugG.connect(gate.gain);
          n.connect(bp); bp.connect(gate); gate.connect(master);
          n.start(now); n.stop(now + dur + 0.1);
          chug.start(now); chug.stop(now + dur + 0.1);
          nodos.push(n, bp, gate, chug, chugG);
        }
        const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 42;
        const subG = ctx.createGain(); subG.gain.value = 0.35;
        sub.connect(subG); subG.connect(master);
        sub.start(now); sub.stop(now + dur + 0.1);
        nodos.push(sub, subG);
        rampa(dur, base * 1.1); limpiar(dur);
      } else if (tipo === 'martillo') {
        // MARTILLO ELÉCTRICO: TA-TA-TA-TA — square grave gateada a ~14Hz, en 3 ráfagas con respiro.
        const rafaga = 0.9, hueco = 0.45, total = 3 * rafaga + 2 * hueco;
        // 66Hz/480 → 96Hz/950: el TA-TA-TA competía con el kick en graves; en medios PEGA y se distingue.
        const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 96;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 1.6;
        const gate = ctx.createGain(); gate.gain.value = 0;
        const rate = 13 + AzarDeAudio.tirar() * 4;
        const gLfo = ctx.createOscillator(); gLfo.type = 'square'; gLfo.frequency.value = rate;
        const gLfoG = ctx.createGain(); gLfoG.gain.value = 0.5;
        gLfo.connect(gLfoG); gLfoG.connect(gate.gain);
        for (let r = 0; r < 3; r += 1) {
          const t0 = now + r * (rafaga + hueco);
          gate.gain.setValueAtTime(0.5, t0);
          gate.gain.setValueAtTime(0, t0 + rafaga);
        }
        osc.connect(bp); bp.connect(gate); gate.connect(master);
        osc.start(now); osc.stop(now + total + 0.1);
        gLfo.start(now); gLfo.stop(now + total + 0.1);
        nodos.push(osc, bp, gate, gLfo, gLfoG);
        rampa(total, base * 1.15); limpiar(total);
      } else if (tipo === 'sierra') {
        // SIERRA CIRCULAR: saw que REVOLUCIONA (sube al morder, baja al soltar) + resonancia media.
        const dur = 2.2;
        // Registro subido (115-205 → 170-320, bp hasta 1500): la sierra vivía bajo el rumble
        // (enmascarada); ahora muerde en los medios donde SÍ se oye (como la sirena).
        const osc = ctx.createOscillator(); osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + dur * 0.45);   // muerde
        osc.frequency.exponentialRampToValueAtTime(140, now + dur);          // suelta
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 4;
        bp.frequency.setValueAtTime(550, now);
        bp.frequency.exponentialRampToValueAtTime(1500, now + dur * 0.45);
        bp.frequency.exponentialRampToValueAtTime(480, now + dur);
        osc.connect(bp); bp.connect(master);
        osc.start(now); osc.stop(now + dur + 0.1);
        nodos.push(osc, bp);
        if (nb) {   // polvo/fricción
          const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true;
          const ng = ctx.createGain(); ng.gain.value = 0.10;
          n.connect(bp); nodos.push(n, ng);
          n.start(now); n.stop(now + dur + 0.1);
        }
        rampa(dur, base); limpiar(dur);
      } else {
        // SIRENA ANTIAÉREA (2026-08-16, oído: "eso no es una sirena antiaérea, no se parece
        // en nada"). Y tenía razón — lo que había eran 290→640 Hz en 0,8 s repetidos dos
        // veces con un triángulo puro: eso es un coche de policía o un barrido de sinte, no
        // una alarma de bombardeo. Las dos cosas que la definen y que faltaban:
        //
        //  1. EL CICLO ES LENTÍSIMO. El "wail" de una sirena de guerra sube durante 6-10
        //     segundos y baja otros tantos; ahí está su angustia. A 0,8 s por rampa lo que
        //     se oye es un efecto, no una alarma. Aquí: 5 s subiendo y 5 bajando.
        //  2. ES MECÁNICA, NO ELECTRÓNICA. Un rotor con decenas de aspas cortando aire
        //     produce un timbre DENSO y lleno de armónicos, más el batido entre bocas que
        //     nunca giran exactamente igual. Por eso van dos sierras (sawtooth) con una
        //     desafinada 14 cents en vez de un triángulo limpio: el batido es la firma.
        //
        // El lowpass sube a 2.200 (a 1.400 se comía los armónicos que la hacen reconocible)
        // pero sigue domada: esto tiene que sonar a fábrica lejana, no reventar la mezcla.
        // Más GRAVE y más LARGA (2026-08-16, 2ª pasada de oído: "la sirena un poco más
        // grave… y más esporádica quizás pero que dure más rato"). 380-880 era el wail de
        // una sirena mediana; las grandes de ciudad —las que se oyen a kilómetros y suenan
        // de verdad siniestras— viven más abajo. Y el ciclo se va a DIECISÉIS segundos: ocho
        // subiendo y ocho bajando. Alargarla es justo lo contrario de acortarla, que fue lo
        // que la convirtió en un coche de policía.
        // TRES CICLOS (2026-08-16, 3ª pasada: "más subidas y bajadas en la sirena"). Una
        // sirena de bombardeo no hace un wail y calla: repite el ciclo una y otra vez
        // mientras dura la alarma, y esa insistencia es parte de lo que angustia. Tres
        // subidas y tres bajadas de 5,5 s cada tramo = TREINTA Y TRES segundos.
        // Los tramos se acortan un poco respecto al ciclo único de 8 s para que el total no
        // se vaya de madre, pero siguen siendo lentos: por debajo de ~4 s de rampa vuelve a
        // sonar a coche de policía, que es el error del que venimos.
        const ciclos = 3, subida = 5.5, ciclo = subida * 2, dur = ciclo * ciclos;
        const oscA = ctx.createOscillator(); oscA.type = 'sawtooth';
        const oscB = ctx.createOscillator(); oscB.type = 'sawtooth';
        oscB.detune.value = 14;                       // el batido entre bocas del rotor
        for (const osc of [oscA, oscB]) {
          osc.frequency.setValueAtTime(240, now);
          for (let c = 0; c < ciclos; c += 1) {
            const t0 = now + c * ciclo;
            osc.frequency.exponentialRampToValueAtTime(560, t0 + subida);
            osc.frequency.exponentialRampToValueAtTime(240, t0 + ciclo);
          }
        }
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 0.9;
        // Entra y sale con el propio barrido: una sirena mecánica tarda en coger revoluciones.
        const gSir = ctx.createGain();
        gSir.gain.setValueAtTime(0.0001, now);
        gSir.gain.linearRampToValueAtTime(1, now + 1.2);
        gSir.gain.setValueAtTime(1, now + dur - 1.5);
        gSir.gain.linearRampToValueAtTime(0.0001, now + dur);
        oscA.connect(lp); oscB.connect(lp); lp.connect(gSir); gSir.connect(master);
        oscA.start(now); oscB.start(now);
        oscA.stop(now + dur + 0.1); oscB.stop(now + dur + 0.1);
        nodos.push(oscA, oscB, lp, gSir);
        rampa(dur, base * 0.85); limpiar(dur);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  function ensureIndustrialTexture(currentBar) {
    if (!isActive()) { lastDroneBar = -999; return; }
    const bar = Math.floor(Number(currentBar) || 0);
    if (bar <= 0) return;
    const bpm = (typeof state !== 'undefined' && Number(state.bpm)) || 130;
    const secPerBar = (60 / bpm) * 4;
    const DRONE_EVERY = 4;
    if (bar < lastDroneBar || bar >= lastDroneBar + DRONE_EVERY) {   // `<`: se paró y se volvió a empezar
      lastDroneBar = bar;
      triggerMachineDrone(secPerBar * (DRONE_EVERY + 0.6));   // solapa con el siguiente
    }
    // Ráfaga de estática: en múltiplos de 4 con probabilidad creciente → más actividad
    // (evita el colchón estático), pero sin saturar: prob 0.45 en /4, garantizada en /16.
    if (bar % 4 === 0 && bar !== lastNoiseBar) {
      const guaranteed = (bar % 16 === 0);
      if (guaranteed || AzarDeAudio.tirar() < 0.45) {
        lastNoiseBar = bar;
        triggerNoiseBurst();
        // De vez en cuando, una segunda ráfaga solapada (capa de interferencia doble).
        if (AzarDeAudio.tirar() < 0.25) setTimeoutSafe(() => triggerNoiseBurst(), 200 + AzarDeAudio.tirar() * 400);
      }
    }
    // MAQUINARIA (motor/locomotora/martillo/sierra/sirena): a contratiempo de las ráfagas
    // (bar%4===2). Prob 0.65 y garantía cada 12 compases eran una máquina cada 7 s bajo todo lo demás (11-01): 0.35, cada 24.
    if (bar % 4 === 2 && bar !== lastMaqBar) {
      const garantizada = (bar % 24 === 10);
      if (garantizada || AzarDeAudio.tirar() < 0.35) {
        lastMaqBar = bar;
        triggerMaquinaria();
      }
    }
  }

  window.ensureIndustrialTexture = ensureIndustrialTexture;
  window.triggerIndustrialMaquinaria = triggerMaquinaria;   // prueba manual: triggerIndustrialMaquinaria('sierra')
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[IndustrialTexture] módulo cargado (drones + ruido)');
})();
