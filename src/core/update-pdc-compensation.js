/**
 * AUTO-MIGRATED: updatePdcCompensationRouting (Fase 3)
 */
(function() {
  'use strict';

  function updatePdcCompensationRouting() {
    if (!audioCtx || !channels || Object.keys(channels).length === 0) return;
    ensureExtraLatencyDefaults();
    const maxLatencyMs = Math.max(
      getMaxChannelLatencyMs(),
      state.extraLatencyMs.instrument,
      state.extraLatencyMs.theremin,
      state.extraLatencyMs.returnDelay,
      state.extraLatencyMs.returnReverb,
    );
    TRACKS.forEach((track) => {
      ensureChannelLatencyDefaults(track);
      const delayNode = channels[track]?.pdcDelay;
      if (!delayNode) return;
      const compensationMs = Math.max(0, maxLatencyMs - state.channelLatencyMs[track]);
      delayNode.delayTime.value = Math.min(0.15, compensationMs / 1000);
    });
    if (instrumentPdcDelay) {
      const compensationMs = Math.max(0, maxLatencyMs - state.extraLatencyMs.instrument);
      instrumentPdcDelay.delayTime.value = Math.min(0.15, compensationMs / 1000);
    }
    if (thereminPdcDelay) {
      const compensationMs = Math.max(0, maxLatencyMs - state.extraLatencyMs.theremin);
      thereminPdcDelay.delayTime.value = Math.min(0.15, compensationMs / 1000);
    }
    if (returnDelayPdcNode) {
      const compensationMs = Math.max(0, maxLatencyMs - state.extraLatencyMs.returnDelay);
      returnDelayPdcNode.delayTime.value = Math.min(0.15, compensationMs / 1000);
    }
    if (returnReverbPdcNode) {
      const compensationMs = Math.max(0, maxLatencyMs - state.extraLatencyMs.returnReverb);
      returnReverbPdcNode.delayTime.value = Math.min(0.15, compensationMs / 1000);
    }
    refreshPdcInspectorUi();
  }

  // Mide la latencia real de las rutas con cola (delay/reverb/dispersión) vía render
  // offline y la aplica como compensación PDC. Migrada del monolito app.js junto a su
  // hermana updatePdcCompensationRouting. Deps window-accesibles (setPdcMeasureStatus,
  // measureOfflinePathLatencyMs, createImpulseResponse, ensureExtraLatencyDefaults) y
  // nodos/estado de app.js (fxDelayNode, instrumentDisperseDelay, state, thereminState).
  async function measureAndApplyPdcFromImpulse() {
    setPdcMeasureStatus("midiendo...");
    try {
      const delaySeconds = Number.isFinite(fxDelayNode?.delayTime?.value) ? Number(fxDelayNode.delayTime.value) : 0.28;
      const disperseSeconds = Number.isFinite(instrumentDisperseDelay?.delayTime?.value) ? Number(instrumentDisperseDelay.delayTime.value) : 0.02;

      const measuredReturnDelay = await measureOfflinePathLatencyMs(delaySeconds + 0.25, (ctx, source, output) => {
        const delay = ctx.createDelay(1.2);
        delay.delayTime.value = Math.max(0, Math.min(1.0, delaySeconds));
        source.connect(delay);
        delay.connect(output);
      });
      const measuredReturnReverb = await measureOfflinePathLatencyMs(0.8, (ctx, source, output) => {
        const convolver = ctx.createConvolver();
        convolver.buffer = createImpulseResponse(ctx, 2.6, 2.2);
        source.connect(convolver);
        convolver.connect(output);
      });
      const measuredInstrument = await measureOfflinePathLatencyMs(disperseSeconds + 0.2, (ctx, source, output) => {
        const delay = ctx.createDelay(1.2);
        delay.delayTime.value = Math.max(0, Math.min(1.0, disperseSeconds));
        source.connect(delay);
        delay.connect(output);
      });

      ensureExtraLatencyDefaults();
      state.extraLatencyMs.returnDelay = Math.max(0, Math.min(120, Math.round(measuredReturnDelay)));
      state.extraLatencyMs.returnReverb = Math.max(0, Math.min(120, Math.round(measuredReturnReverb)));
      state.extraLatencyMs.instrument = Math.max(0, Math.min(120, Math.round(measuredInstrument)));
      state.extraLatencyMs.theremin = Math.max(
        0,
        Math.min(120, Math.round((thereminState.glideTime || 0.02) * 1000 * 0.5 + (thereminState.quantize ? 1 : 0))),
      );
      updatePdcCompensationRouting();
      setPdcMeasureStatus(
        `ok · inst ${Math.round(state.extraLatencyMs.instrument)}ms · theremin ${Math.round(state.extraLatencyMs.theremin)}ms · dly ${Math.round(state.extraLatencyMs.returnDelay)}ms · rev ${Math.round(state.extraLatencyMs.returnReverb)}ms`,
      );
    } catch {
      setPdcMeasureStatus("error en medicion", true);
    }
  }

  window.updatePdcCompensationRouting = updatePdcCompensationRouting;
  window.measureAndApplyPdcFromImpulse = measureAndApplyPdcFromImpulse;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updatePdcCompensationRouting cargado');
})();
