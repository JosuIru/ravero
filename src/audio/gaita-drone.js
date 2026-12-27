/**
 * DRONE DE GAITA (bordón continuo) — SAMPLES REALES (FreePats CC0).
 * ============================================================================
 * El banco de gaita (FreePats) es el chanter (melodía); este módulo añade los DRONES —el
 * bordón grave continuo, 1-2 octavas bajo la tónica— que son LA seña de la gaita y que el
 * chanter solo no da. Antes se sintetizaba; ahora reproduce los DRONES GRABADOS de verdad
 * (drone_G2 y drone_G3 de FreePats, CC0), en bucle, afinados a la tónica de la tonada.
 *
 * Dos voces: roncón grave (drone_G2, base MIDI 43) y tenor (drone_G3, base MIDI 55), ambos
 * pitch-shifteados por playbackRate a la tónica (en Sol = sin shift = drone puro). Bucle
 * continuo con respiración lenta del fuelle. SOLO cuando la gaita es el lead.
 *
 * Espejo de industrial-rumble-bed: update por compás (run-bar, idempotente) + parada en
 * playback-stop (sin drone zombi). Nodos en AudioNodeRegistry.
 * Nivel: CELTA_GAITA_DRONE_GAIN.
 */
(function () {
  'use strict';

  const REG_CATEGORY = 'gaita-drone';
  // Drones grabados y su pitch base (MIDI). El grave en G2, el tenor en G3 (una 8ª arriba).
  const DRONES = [
    { url: 'assets/multisamples/gaita-drone/gaita_drone_g2.wav', baseMidi: 43, level: 0.55 },
    { url: 'assets/multisamples/gaita-drone/gaita_drone_g3.wav', baseMidi: 55, level: 0.40 },
  ];

  let buffers = null, loadPromise = null;
  let voices = null;            // [{src, gain, ids}]
  let masterGain = null, masterId = null;
  let breathLfo = null, breathGain = null, breathLfoId = null, breathGainId = null;
  let lastPc = -1;

  function droneDest() {
    return (typeof musicBus !== 'undefined' && musicBus)
      || (typeof masterBus !== 'undefined' && masterBus)
      || audioCtx.destination;
  }
  function reg(node, kind) {
    const r = window.AudioNodeRegistry;
    if (!r) return null;
    return kind === 'osc' ? r.registerOscillator(node, REG_CATEGORY) : r.registerNode(node, REG_CATEGORY);
  }
  function releaseId(id) { const r = window.AudioNodeRegistry; if (r && id) try { r.release(id); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }

  async function loadBuffers() {
    if (buffers) return true;
    if (loadPromise) return loadPromise;
    if (typeof audioCtx === 'undefined' || !audioCtx) return false;
    loadPromise = (async () => {
      const out = [];
      for (const d of DRONES) {
        try {
          const res = await fetch(d.url, { cache: 'force-cache' });
          if (res.ok) out.push(await audioCtx.decodeAudioData(await res.arrayBuffer()));
          else out.push(null);
        } catch (e) { out.push(null); }
      }
      buffers = out.some(Boolean) ? out : null;
      return Boolean(buffers);
    })().finally(() => { loadPromise = null; });
    return loadPromise;
  }

  // Tónica de la tonada → pitch-class; el drone se afina a ella (en G = sin shift).
  function tonicPc() {
    const root = Number((typeof state !== 'undefined' && state && state.autoComposerPhraseRoot)) || 48;
    return ((Math.round(root) % 12) + 12) % 12;
  }
  // playbackRate para llevar la base (G) a la tónica. El roncón se coloca en 36+pc; G2=43.
  function rateForPc(pc) { return Math.pow(2, ((36 + pc) - 43) / 12); }

  function startDrone(targetGain) {
    const now = audioCtx.currentTime;
    masterGain = audioCtx.createGain();
    masterGain.gain.value = targetGain;
    masterGain.connect(droneDest());
    masterId = reg(masterGain);
    const pc = tonicPc(); lastPc = pc;
    const rate = rateForPc(pc);
    voices = [];
    for (let i = 0; i < DRONES.length; i += 1) {
      if (!buffers[i]) continue;
      const src = audioCtx.createBufferSource();
      src.buffer = buffers[i]; src.loop = true;
      try { src.playbackRate.value = rate; } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, DRONES[i].level), now + 1.6); // entra suave
      src.connect(gain); gain.connect(masterGain);
      src.start(now);
      const srcId = reg(src), gainId = reg(gain);
      voices.push({ src, gain, ids: [srcId, gainId], rateMul: 1 });
    }
    // 3ª VOZ A LA 5ª (def ON): la gaita real suena LLENA porque al roncón (tónica) se le suma un
    // bordón a la QUINTA (la "ronqueta"/dominante). Reusamos el sample del roncón (buffers[0])
    // pitch-shifteado ×1.5 (5ª justa) → tónica+5ª = el bordón doble característico, sin sample
    // nuevo.
    if (buffers[0]) {
      const src5 = audioCtx.createBufferSource();
      src5.buffer = buffers[0]; src5.loop = true;
      try { src5.playbackRate.value = rate * 1.5; } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      const gain5 = audioCtx.createGain();
      gain5.gain.setValueAtTime(0.0001, now);
      gain5.gain.exponentialRampToValueAtTime(0.16, now + 1.8);   // 0.26 ensuciaba con el chanter; quinta presente, pero claramente de fondo.
      src5.connect(gain5); gain5.connect(masterGain);
      src5.start(now);
      const src5Id = reg(src5), gain5Id = reg(gain5);
      voices.push({ src: src5, gain: gain5, ids: [src5Id, gain5Id], rateMul: 1.5 });
    }
    // RESPIRACIÓN del fuelle: LFO muy lento (~0.13 Hz) ±6% del master → no es un tono congelado.
    try {
        breathLfo = audioCtx.createOscillator(); breathLfo.type = 'sine';
        breathLfo.frequency.value = 0.10 + AzarDeAudio.tirar() * 0.06;
        breathGain = audioCtx.createGain(); breathGain.gain.value = targetGain * 0.06;
        breathLfo.connect(breathGain); breathGain.connect(masterGain.gain);
        breathLfo.start(now);
        breathLfoId = reg(breathLfo, 'osc'); breathGainId = reg(breathGain);
        const r = window.AudioNodeRegistry; if (r && breathLfoId) r.markStarted(breathLfoId);
      } catch (e) { breathLfo = null; breathGain = null; }
  }

  // Reafina las voces a una tónica nueva sin cortar el drone (cambia playbackRate).
  function retune(pc) {
    if (!voices) return;
    const now = audioCtx.currentTime;
    const rate = rateForPc(pc);
    voices.forEach((v) => { try { v.src.playbackRate.setTargetAtTime(rate * (v.rateMul || 1), now, 0.25); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } });
    lastPc = pc;
  }

  function stopDrone(fadeSec) {
    if (!masterGain) { voices = null; breathLfo = null; breathGain = null; return; }
    const fade = Number.isFinite(fadeSec) ? fadeSec : 0.8;
    const now = audioCtx.currentTime;
    const mg = masterGain, vs = voices, lfo = breathLfo;
    const ids = [masterId, breathLfoId, breathGainId].concat(vs ? vs.reduce((a, v) => a.concat(v.ids), []) : []);
    try {
      mg.gain.cancelScheduledValues(now);
      mg.gain.setValueAtTime(Math.max(0.0001, Number(mg.gain.value) || 0.0001), now);
      mg.gain.linearRampToValueAtTime(0.0001, now + fade);
    } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    if (typeof window !== 'undefined' && window.setTimeout) {
      window.setTimeout(() => {
        try { if (lfo) lfo.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        if (vs) vs.forEach((v) => { try { v.src.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } });
        ids.forEach(releaseId);
      }, fade * 1000 + 160);
    }
    masterGain = null; voices = null; breathLfo = null; breathGain = null;
    masterId = null; breathLfoId = null; breathGainId = null; lastPc = -1;
  }

  // ¿Suena una tonada de gaita? SOLO cuando la gaita ES el lead (no bajo violín/acordeón).
  function gaitaActive() {
    if (typeof state === 'undefined' || !state) return false;
    if (!state.autoComposerEnabled || !state.playing) return false;
    if (!/^(celtic|celta)$/.test(String(state.autoComposerGenre || '').toLowerCase())) return false;
    const lead = String((state.autoComposerSongRecipe || {}).lead || '').toLowerCase();
    return lead === 'bagpipe' || lead === 'gaita';
  }

  // Llamar por compás (run-bar): idempotente. Arranca/para el drone y lo reafina a la tónica.
  function updateGaitaDrone() {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    if (!gaitaActive()) { if (masterGain) stopDrone(1.0); return; }
    if (!buffers) { if (!loadPromise) loadBuffers().then((ok) => { if (ok) updateGaitaDrone(); }); return; }
    const targetGain = Number.isFinite(Number(window.CELTA_GAITA_DRONE_GAIN))
      ? Math.max(0, Math.min(0.4, Number(window.CELTA_GAITA_DRONE_GAIN))) : 0.09;
    if (!masterGain) { startDrone(targetGain); return; }
    masterGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.5);
    const pc = tonicPc();
    if (pc !== lastPc) retune(pc);
  }

  window.updateGaitaDrone = updateGaitaDrone;
  window.stopGaitaDrone = function () { stopDrone(0.6); };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GaitaDrone] drones reales (FreePats CC0) cargado');
})();
