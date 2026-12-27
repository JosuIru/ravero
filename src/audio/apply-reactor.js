/**
 * AUTO-MIGRATED: applyReactor (Fase 3)
 */
(function() {
  'use strict';
  // Sin saltos (02-10, auditoría de sonido): niveles que suenan, con rampa corta; sin contexto corriendo, tal cual.
  const moverSuave = (param, valor) => {
    const ctx = window.audioCtx || null;
    if (ctx && ctx.state === 'running' && typeof param.setTargetAtTime === 'function') param.setTargetAtTime(valor, ctx.currentTime, 0.03);
    else param.value = valor;
  };

  function applyReactor(xInput, yInput, source = "manual", options = {}) {
    const { silent = false, record = false } = options;
    const x = Math.max(0, Math.min(1, Number(xInput)));
    const y = Math.max(0, Math.min(1, Number(yInput)));
    state.reactorX = x;
    state.reactorY = y;
  
    const drive = Math.round(6 + x * 24);
    const delayMix = Math.min(0.6, 0.05 + y * 0.45);
    const fuzz = Math.min(1, 0.08 + x * 0.56);
    const sidechain = Math.min(1, 0.18 + x * 0.62);
    const distort = Math.min(1, 0.14 + x * 0.74);
    const fold = Math.min(1, 0.08 + x * 0.78);
    const crush = Math.min(1, 0.08 + x * 0.5 + (1 - y) * 0.28);
    const ring = Math.min(1, 0.12 + x * 0.42 + y * 0.24);
    const disperse = Math.min(1, 0.05 + y * 0.84);
    const reverb = Math.min(0.8, 0.05 + y * 0.6);
  
    state.sidechain = sidechain;
    state.masterFuzz = fuzz;
    state.instrumentDistort = distort;
    state.instrumentFold = fold;
    state.instrumentCrush = crush;
    state.instrumentRing = ring;
    state.instrumentDisperse = disperse;
    state.instrumentReverb = reverb;
  
    // Cache de elementos DOM del reactor para mejor rendimiento
    if (!reactorUiCache) {
      reactorUiCache = {
        reactorX: document.getElementById("reactorX"),
        reactorY: document.getElementById("reactorY"),
        drive: document.getElementById("drive"),
        delayMix: document.getElementById("delayMix"),
        masterFuzz: document.getElementById("masterFuzz"),
        sidechain: document.getElementById("sidechain"),
        instrumentDistort: document.getElementById("instrumentDistort"),
        instrumentFold: document.getElementById("instrumentFold"),
        instrumentCrush: document.getElementById("instrumentCrush"),
        instrumentRing: document.getElementById("instrumentRing"),
        instrumentDisperse: document.getElementById("instrumentDisperse"),
        instrumentReverb: document.getElementById("instrumentReverb"),
      };
    }
    if (reactorUiCache.reactorX) reactorUiCache.reactorX.value = String(state.reactorX);
    if (reactorUiCache.reactorY) reactorUiCache.reactorY.value = String(state.reactorY);
    if (reactorUiCache.drive) reactorUiCache.drive.value = String(drive);
    if (reactorUiCache.delayMix) reactorUiCache.delayMix.value = String(delayMix);
    if (reactorUiCache.masterFuzz) reactorUiCache.masterFuzz.value = String(state.masterFuzz);
    if (reactorUiCache.sidechain) reactorUiCache.sidechain.value = String(state.sidechain);
    if (reactorUiCache.instrumentDistort) reactorUiCache.instrumentDistort.value = String(state.instrumentDistort);
    if (reactorUiCache.instrumentFold) reactorUiCache.instrumentFold.value = String(state.instrumentFold);
    if (reactorUiCache.instrumentCrush) reactorUiCache.instrumentCrush.value = String(state.instrumentCrush);
    if (reactorUiCache.instrumentRing) reactorUiCache.instrumentRing.value = String(state.instrumentRing);
    if (reactorUiCache.instrumentDisperse) reactorUiCache.instrumentDisperse.value = String(state.instrumentDisperse);
    if (reactorUiCache.instrumentReverb) reactorUiCache.instrumentReverb.value = String(state.instrumentReverb);
  
    setDrive(drive);
    if (delayWet) moverSuave(delayWet.gain, delayMix);
    setMasterFuzz(state.masterFuzz);
    if (instrumentSaturator) setInstrumentDistort(state.instrumentDistort);
    if (instrumentWavefolder) setInstrumentFold(state.instrumentFold);
    if (instrumentCrusher) setInstrumentCrush(state.instrumentCrush);
    if (instrumentRingGain) setInstrumentRing(state.instrumentRing);
    if (instrumentDisperseSend) setInstrumentDisperse(state.instrumentDisperse);
    if (instrumentReverbSend) moverSuave(instrumentReverbSend.gain, state.instrumentReverb);
  
    if (record) recordReactorMacroPoint(x, y);
    if (source === "hit" || source === "hotkey") state.lastReactorHitAt = Date.now();
    if (!silent) updateReactorInfo(`Reactor ${source}: brutalidad ${Math.round(x * 100)}% · espacio ${Math.round(y * 100)}%`);
  }

  window.applyReactor = applyReactor;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyReactor cargado');
})();
