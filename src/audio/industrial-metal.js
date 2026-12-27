/**
 * Percusión metálica para INDUSTRIAL — el clang mecánico que le faltaba.
 *
 * El usuario: "en industrial le falta el sonido industrial". Lo más característico del
 * industrial (el de chatarrería berlinés y el industrial-rock americano) es la PERCUSIÓN METÁLICA: yunques,
 * chapas, golpes de metal sobre el backbeat → sensación de fábrica/máquina. Aquí se
 * layerea un golpe de yunque/chapa (banco metal-perc, VCSL CC0) sobre la caja (backbeat)
 * y un tic metálico ocasional sobre el riq/hihat (textura de máquina).
 *
 * Se llama desde triggerSnare / triggerHat (capa, NO sustituye el sonido base).
 * Géneros: industrial (+ hardtechno/gabber opcional). Opt-out:
 *   window.INDUSTRIAL_METAL_ENABLED = false  ·  nivel: window.INDUSTRIAL_METAL_GAIN
 */
(function () {
  'use strict';

  const BANK = 'metal-perc';
  const GENRES = new Set(['industrial', 'hardtechno', 'gabber']);
  let preloadStarted = false;
  let gongDelPicoDado = false;

  function active() {
    if (window.INDUSTRIAL_METAL_ENABLED === false) return false;
    if (typeof state === 'undefined' || !state) return false;
    // Indus-jungle (11-01): la caja de chapa que le faltaba para sonar a industrial; fusión no estaba en la lista.
    const generoVivo = String(state.autoComposerGenre || '').toLowerCase();
    const caraIndustrialDeFusion = generoVivo === 'fusion' && String(state.autoComposerSongRecipe?.subgenre || '') === 'indusjungle';
    if (!GENRES.has(generoVivo) && !caraIndustrialDeFusion) return false;
    const cached = typeof isBankCached === 'function' && isBankCached(BANK);
    if (!cached) {
      if (!preloadStarted && typeof preloadInstrumentBanks === 'function') {
        preloadStarted = true;
        try { const p = preloadInstrumentBanks([BANK]); if (p && p.catch) p.catch(() => { preloadStarted = false; }); }
        catch (e) { preloadStarted = false; }
      }
      return false;
    }
    return true;
  }

  function pickZone(map, midi) {
    for (let i = 0; i < map.length; i++) {
      const z = map[i];
      const lo = Number.isFinite(z.midiMin) ? z.midiMin : z.midi;
      const hi = Number.isFinite(z.midiMax) ? z.midiMax : z.midi;
      if (midi >= lo && midi <= hi) return z;
    }
    return map[0] || null;
  }

  function playHit(midi, time, velocity, detuneCents, out) {
    const ctx = (typeof audioCtx !== 'undefined') ? audioCtx : null;
    if (!ctx || typeof getCachedBankSampleMap !== 'function') return;
    const map = getCachedBankSampleMap(BANK);
    if (!map || !map.length) return;
    const zone = pickZone(map, midi);
    const buffer = zone && (zone.buffer || (Array.isArray(zone.layers) && zone.layers[0] && zone.layers[0].buffer));
    if (!buffer || !(Number(buffer.duration) > 0.02)) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (detuneCents) src.detune.value = detuneCents;
      const gain = ctx.createGain();
      const metalBase = Number.isFinite(Number(window.INDUSTRIAL_METAL_GAIN)) ? Number(window.INDUSTRIAL_METAL_GAIN) : 0.85;
      // "a industrial le FALTA industria": el género industrial sube el clang de yunque/chapa
      // +35% sobre hardtechno/gabber (que ya van bien) → la percusión metálica DEFINE el género.
      const metalGenre = String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase();
      const lvl = metalGenre === 'industrial' ? metalBase * 1.35 : metalBase;
      gain.gain.value = (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.5, Number(velocity) || 0.8))) * lvl;
      src.connect(gain);
      gain.connect(window.busDelContexto(ctx, out, window.drumsBus, window.musicBus));
      // SEND al reverb cavernoso compartido (industrial-texture.js) → el clang resuena en
      // la nave. Bajo nivel para no hacer barro; opt-out: window.INDUSTRIAL_CAVERN_REVERB_ENABLED.
      let cavTap = null;
      try {
        const cav = (typeof window.getIndustrialCavernReverbSend === 'function') ? window.getIndustrialCavernReverbSend() : null;
        if (cav) {
          const cavLvl = Number.isFinite(Number(window.INDUSTRIAL_METAL_REVERB_SEND)) ? Number(window.INDUSTRIAL_METAL_REVERB_SEND) : 0.3;
          cavTap = ctx.createGain(); cavTap.gain.value = (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.0, Number(velocity) || 0.8))) * lvl * cavLvl;
          gain.connect(cavTap); cavTap.connect(cav);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "sin reverb"); }
      src.start(time);
      src.onended = () => { try { src.disconnect(); } catch (e) {} try { gain.disconnect(); } catch (e) {} try { if (cavTap) cavTap.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'industrial-metal.js · onended'); } };
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // GATED REVERB de caja: cola de placa brillante (ruido difuso filtrado) que MANTIENE
  // y se CORTA en seco → la caja explosiva tan del industrial/80s. No es un reverb real
  // (sería caro por nota); es la envolvente característica: ataque rápido → meseta →
  // corte abrupto (el "gate").
  function playGatedReverb(time, velocity, out, opts) {
    const ctx = (typeof audioCtx !== 'undefined') ? audioCtx : null;
    const nb = (typeof getCachedNoiseBuffer === 'function' && ctx) ? getCachedNoiseBuffer(ctx, 'white') : null;
    if (!ctx || !nb) return;
    const now = Number(time) || 0;
    const ajustes = opts || {};
    const lvl = (Number.isFinite(Number(ajustes.gain)) ? Number(ajustes.gain)
      : (Number.isFinite(Number(window.INDUSTRIAL_GATED_REVERB_GAIN)) ? Number(window.INDUSTRIAL_GATED_REVERB_GAIN) : 0.22))
      * (Number(velocity) === 0 ? 0 : Math.max(0.1, Math.min(1.4, Number(velocity) || 0.8)));
    const holdMul = Number.isFinite(Number(ajustes.holdMul)) ? Math.max(0.5, Math.min(2.5, Number(ajustes.holdMul))) : 1;
    const hold = (0.16 + AzarDeAudio.tirar() * 0.10) * holdMul;   // 160-260 ms de cola antes del corte (industrial lo acorta vía holdMul; synthwave lo deja largo)
    try {
      const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.7; // brillo de placa
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;                    // sin graves (cuerpo lo da la caja)
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(lvl, now + 0.008);          // ataque (la "explosión")
      g.gain.setValueAtTime(lvl * 0.72, now + hold);                  // meseta
      g.gain.linearRampToValueAtTime(0.0001, now + hold + 0.012);     // CORTE SECO (gate)
      n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(window.busDelContexto(ctx, out, window.drumsBus, window.musicBus));
      n.start(now); n.stop(now + hold + 0.06);
      n.onended = () => { [n, bp, hp, g].forEach(x => { try { x.disconnect(); } catch (e) {} }); };
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  // Layer sobre un rol del beat. snare → clang de yunque + gated reverb (la caja
  // industrial); hihat → tic metálico ocasional (textura de máquina).
  // Pool de "chapas" para que el clang NO sea el mismo golpe repetido: varias zonas del
  // banco metal-perc + detune aleatorio + jitter de velocidad → cada golpe suena distinto.
  function maybeLayerIndustrialMetal(role, time, velocity, out) {
    if (!active()) return;
    const t = Number(time) || 0;
    if (role === 'snare' || role === 'clap') {
      const juego = window.PercusionDeGenero.juegoDeChapa();
      const chapas = juego.capa;
      // EL GONG ES UN EVENTO: abre cada pico una vez y calla hasta el siguiente.
      const enElPico = /peak|drop/i.test(String(state.autoComposerMacroPhase || ''));
      // 11-04, el usuario oyendo el banco golpe a golpe: «el primero (el gong) es el que me molesta que suene tanto». Fuera de
      // serie; GONG_DEL_PICO = true lo devuelve.
      if (enElPico && !gongDelPicoDado && window.GONG_DEL_PICO === true) playHit(juego.gong, t, 0.6, 0, out);
      gongDelPicoDado = enElPico;
      const midi = chapas[Math.floor(AzarDeAudio.tirar() * chapas.length)];           // chapa aleatoria
      const velJitter = 0.82 + AzarDeAudio.tirar() * 0.22;                            // ±dinámica del golpe
      const detune = (AzarDeAudio.tirar() * 2 - 1) * 35;                              // ±35 cents (afinación viva)
      playHit(midi, t, (Number(velocity) === 0 ? 0 : (Number(velocity) || 0.8)) * velJitter, detune, out);
      // Doble golpe ocasional (rebote metálico / flam de chapa) → variación rítmica.
      if (AzarDeAudio.tirar() < 0.12) {
        const echoMidi = chapas[Math.floor(AzarDeAudio.tirar() * chapas.length)];
        playHit(echoMidi, t + 0.03 + AzarDeAudio.tirar() * 0.04, (Number(velocity) === 0 ? 0 : (Number(velocity) || 0.8)) * 0.45, detune + 20, out);
      }
      // FIX "un snare como platos que se estiran, suena muchas veces y tapa" (r249): la cola gated saltaba
      // en CADA snare → constante y enmascarando. Ahora es un ACCENT ocasional (no en cada golpe) → "unos
      // más suaves y luego estos", como pedía el usuario. Knob: INDUSTRIAL_GATED_REVERB_CHANCE (def 0.5).
      const probGated = Number.isFinite(Number(window.INDUSTRIAL_GATED_REVERB_CHANCE)) ? Number(window.INDUSTRIAL_GATED_REVERB_CHANCE) : 0.5;
      // opts SOLO para industrial (synthwave llama directo sin opts → conserva su caja 80s larga/icónica):
      // gain 0.22→0.16 (no tapa) + holdMul 0.6 (~100-155 ms, caja no "plato estirado").
      if (AzarDeAudio.tirar() < probGated) playGatedReverb(t, velocity, out, { gain: 0.16, holdMul: 0.6 });
    } else if (role === 'hihat') {
      if (AzarDeAudio.tirar() < 0.18) {                                               // tic agudo de máquina
        const tics = window.PercusionDeGenero.juegoDeChapa().tics;
        const tic = tics[AzarDeAudio.tirar() < 0.5 ? 0 : 1];
        playHit(tic, t, (Number(velocity) || 0.6) * (0.4 + AzarDeAudio.tirar() * 0.25), (AzarDeAudio.tirar() * 2 - 1) * 45, out);
      }
    }
  }

  window.maybeLayerIndustrialMetal = maybeLayerIndustrialMetal;
  // Exportado suelto: SYNTHWAVE usa la MISMA cola gated (la caja ochentera icónica,
  // la de las baladas de los 80/outrun) desde trigger-snare, sin la capa de yunques ni el banco
  // metal-perc (por eso no pasa por active()).
  window.playGatedReverb = playGatedReverb;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[IndustrialMetal] módulo cargado (clang metálico)');
})();
