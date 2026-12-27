/**
 * SWEETENER de percusión latina (sintetizado) para salsa/latin: MARACAS (shaker en 16avos)
 * + CAMPANA / cowbell (patrón mambo en corcheas). Va ENCIMA de la conga/bongó real
 * (latin-percussion.js) para dar el groove caliente y continuo que faltaba.
 *
 * Synth ligero directo al drumsBus (como la darbuka). Se dispara por paso desde scheduleNote.
 */
(function() {
  'use strict';

  // HUMANIZACIÓN ("cascabeles + moneda de Mario, siempre iguales"): antes UN solo
  // buffer de ruido cacheado + velocities/frecuencias CLAVADAS = cada golpe era
  // físicamente idéntico al anterior → mecánico. Una mano real nunca repite el
  // golpe: jitter en velocity/decay/brillo y arranque aleatorio dentro del ruido.
  let noiseBuf = null;
  function getNoise(ctx) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(ctx.sampleRate * 0.6);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = AzarDeAudio.tirar() * 2 - 1;
    return noiseBuf;
  }

  function maraca(ctx, out, time, vel) {
    const src = ctx.createBufferSource(); src.buffer = getNoise(ctx);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass';
    hp.frequency.value = 4800 + AzarDeAudio.tirar() * 1200; // brillo distinto por golpe
    hp.Q.value = 0.6;
    const g = ctx.createGain();
    const v = Math.max(0.0002, vel * (0.75 + AzarDeAudio.tirar() * 0.5)); // ±25%
    const decay = 0.038 + AzarDeAudio.tirar() * 0.018;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(v, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    src.connect(hp); hp.connect(g); g.connect(out);
    // Arranque en un punto ALEATORIO del ruido: textura distinta en cada golpe.
    src.start(time, AzarDeAudio.tirar() * 0.4); src.stop(time + 0.09);
    src.onended = () => { try { src.disconnect(); hp.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function campana(ctx, out, time, vel, open) {
    // Cowbell: dos cuadradas + bandpass, decay corto (cerrada) o medio (abierta en los tiempos).
    // Jitter de afinación ±1.5% y de decay: la campana es la misma, pero el GOLPE
    // (sitio/fuerza del palo) nunca lo es — sin esto sonaba a "moneda de Mario".
    const tuneJitter = 1 + (AzarDeAudio.tirar() * 0.03 - 0.015);
    const o1 = ctx.createOscillator(); o1.type = 'square'; o1.frequency.value = (open ? 540 : 835) * tuneJitter;
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = (open ? 800 : 1240) * tuneJitter;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = (open ? 620 : 1000) * (1 + (AzarDeAudio.tirar() * 0.12 - 0.06));
    bp.Q.value = 1.0 + AzarDeAudio.tirar() * 0.5;
    const g = ctx.createGain();
    const dur = (open ? 0.18 : 0.07) * (0.85 + AzarDeAudio.tirar() * 0.3);
    const v = Math.max(0.0002, vel * (0.78 + AzarDeAudio.tirar() * 0.44)); // ±22%
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(v, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o1.connect(bp); o2.connect(bp); bp.connect(g); g.connect(out);
    o1.start(time); o2.start(time); o1.stop(time + dur + 0.02); o2.stop(time + dur + 0.02);
    o1.onended = () => { try { o1.disconnect(); o2.disconnect(); bp.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // BRASS STAB (mambo): acorde corto de metales (root+3+5) sintetizado, punzante.
  function brassStab(ctx, out, time, rootMidi, vel) {
    const freqs = [rootMidi, rootMidi + 4, rootMidi + 7].map((m) => 440 * Math.pow(2, (m - 69) / 12));
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), time + 0.02);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vel * 0.5), time + 0.10);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
    lp.connect(g); g.connect(out);
    freqs.forEach((f) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = 0.33;
      o.connect(og); og.connect(lp);
      o.start(time); o.stop(time + 0.32);
      o.onended = () => { try { o.disconnect(); og.disconnect(); } catch (e) {} };
    });
    window.setTimeout(() => { try { lp.disconnect(); g.disconnect(); } catch (e) {} }, Math.max(0, (time - ctx.currentTime) * 1000) + 400);
  }

  // STEEL DRUM (steel pan): pluck metálico brillante (FM inarmónico) para un adorno melódico.
  function steelDrum(ctx, out, time, midi, vel) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = f;
    const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 3.1; // inarmónico
    const modG = ctx.createGain(); modG.gain.value = f * 1.4;
    mod.connect(modG); modG.connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.9);
    car.connect(g); g.connect(out);
    car.start(time); mod.start(time); car.stop(time + 1.0); mod.stop(time + 1.0);
    car.onended = () => { try { car.disconnect(); mod.disconnect(); modG.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function currentRootMidi() {
    const r = Number(state.autoComposerBandChordRoot);
    let m = Number.isFinite(r) ? r : (Number(state.autoComposerPhraseRoot) || 48);
    while (m > 67) m -= 12;
    while (m < 55) m += 12; // registro de metales (G3-G4)
    return m;
  }

  // SWEETENER POR SUBESTILO: la campana MAMBO y los stabs de metales son de SALSA — cumbia/
  // merengue/bachata/bolero no los llevan. El bolero (lento) tampoco quiere maracas en 16avos.
  // WHITELIST de subestilos de SALSA (antes blacklist: 'generico' del latin no estaba en ella →
  // campana de MAMBO + stabs en el latin genérico, justo lo que el comentario de arriba prohíbe).
  const SALSA_SUBS_SWEET = ['son', 'dura', 'mambo', 'timba', 'songo', 'guaracha', 'romantica'];
  // Campana: PATRÓN de campana mambo (no corcheas planas de metrónomo) —
  // abierta en 1 y 3, cerradas alrededor, y el hueco del step 4 que le da el
  // balanceo. Antes era una corchea constante = "moneda de Mario cada medio beat".
  const MAMBO_BELL_STEPS = { 0: 'open', 2: 'closed', 6: 'closed', 8: 'open', 10: 'closed', 12: 'closed', 14: 'closed' };

  /**
   * DECIDIDO AL COMPONER (2026-11-06, golpes-del-compas.js): maracas, campana y golpe de metales de un paso, con su
   * fuerza antes del canal. Antes el golpe de metales iba «cada 2 compases» con un contador local que solo contaba los
   * compases TOCADOS (otra cuenta tras un salto o un relevo), y las maracas y la fuerza del golpe con el azar del
   * render. Ahora salen del compás de la canción y de tiradas fijas por (canción, compás, paso). La nota del golpe de
   * metales se lee al sonar: el acorde puede cambiar a mitad de compás.
   */
  function decidirSweetener(pasoAbsoluto) {
    if (typeof state === 'undefined' || !state) return [];
    const genre = String(state.autoComposerGenre || '').toLowerCase();
    if (genre !== 'salsa' && genre !== 'latin') return [];
    const pasosPorCompas = Number(window.STEPS) || 16;
    const s = (((Number(pasoAbsoluto) || 0) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    const compasDeLaCancion = Math.floor((pasoAbsoluto - (Number(state.autoComposerSongStartStep) || 0)) / pasosPorCompas);
    const tirada = (...partes) => (window.Semillas?.tiradaPorClave ? window.Semillas.tiradaPorClave('sweetener-latino', compasDeLaCancion, s, ...partes) : Math.random());
    const subSweet = String(((state.autoComposerSongRecipe) || {}).subgenre || '').toLowerCase();
    const esSalsaSweet = SALSA_SUBS_SWEET.includes(subSweet) || (subSweet === '' && genre === 'salsa');
    const esLentoSweet = subSweet === 'bolero';
    const golpes = [];
    // Maracas: shaker en 16avos con RESPIRACIÓN — acento de patrón (1 y 3) y ~5%
    // de golpes que se callan (la muñeca real no es un metrónomo). El bolero las omite (demasiado
    // movidas para su tempo íntimo).
    if (!esLentoSweet && tirada('maraca') >= 0.05) golpes.push({ pieza: 'maraca', fuerza: s % 4 === 0 ? 0.11 : (s % 2 === 0 ? 0.085 : 0.055) });
    const bellHit = esSalsaSweet ? MAMBO_BELL_STEPS[s] : null;   // campana mambo: solo salsa
    if (bellHit) golpes.push({ pieza: 'campana', abierta: bellHit === 'open', fuerza: bellHit === 'open' ? 0.16 : 0.10 });
    // METALES (mambo stab): golpe de acorde en las anticipaciones (steps 6 y 14), cada 2
    // compases (acento, no constante). Más fuerte en salsa que en latin. Solo subestilos de salsa.
    if (esSalsaSweet && (s === 6 || s === 14) && compasDeLaCancion % 2 === 1) {
      golpes.push({ pieza: 'metales', fuerza: (genre === 'salsa' ? 0.16 : 0.11) * (0.8 + tirada('metales') * 0.4) });
    }
    // STEEL DRUM: OFF por defecto ("la moneda de videojuego"): el arpegio mayor
    // ascendente en FM brillante es nota por nota el ding de la moneda, y como
    // adorno recurrente cansaba.
    return golpes;
  }
  window.GolpesDelCompas?.registrar('sweetener-latino', { decidir: decidirSweetener });

  // Al sonar: solo el gobierno del canal y el disparo.
  function triggerLatinSweetener(step, time) {
    if (typeof state === 'undefined' || !state) return;
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    const pasoAbsoluto = Number(state.playbackStepCounter) || 0;
    const golpes = window.GolpesDelCompas ? window.GolpesDelCompas.delPaso('sweetener-latino', pasoAbsoluto) : decidirSweetener(pasoAbsoluto);
    if (!golpes.length) return;
    // GOBIERNO (2026-08-07, cazado con la sonda de suelo): esto iba DIRECTO a drumsBus
    // sin canal — inmune a mute/solo/fader ("fuentes fuera de gobierno"). Con todo
    // muteado, las maracas seguían inundando el suelo de la sonda de balance (−35 dB
    // en salsa = cinco pistas reales acusadas de MUDA en falso) y en vivo el usuario
    // no tenía mando. Gobierno mínimo: el canal de percusión (perc, o hihat como
    // pariente del shaker) manda — su mute calla y su fader escala.
    const canalGobierno = (state.channels && (state.channels.perc || state.channels.hihat)) || null;
    if (canalGobierno && canalGobierno.muted) return;
    const volGobierno = (canalGobierno && Number.isFinite(Number(canalGobierno.volume)))
      ? Math.max(0, Math.min(1.5, Number(canalGobierno.volume))) : 1;
    if (volGobierno <= 0.001) return;
    const out = window.busDelContexto(audioCtx, window.drumsBus, window.musicBus, window.masterBus);
    for (const golpe of golpes) {
      if (golpe.pieza === 'maraca') maraca(audioCtx, out, time, golpe.fuerza * volGobierno);
      else if (golpe.pieza === 'campana') campana(audioCtx, out, time, golpe.fuerza * volGobierno, golpe.abierta);
      else if (golpe.pieza === 'metales') brassStab(audioCtx, out, time, currentRootMidi(), golpe.fuerza * volGobierno);
    }
  }

  window.triggerLatinSweetener = triggerLatinSweetener;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[LatinSweetener] Módulo cargado (maracas + campana)');
})();
