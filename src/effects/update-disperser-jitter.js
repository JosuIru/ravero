/**
 * AUTO-MIGRATED: updateDisperserJitter (Fase 3)
 */
(function() {
  'use strict';

  function updateDisperserJitter() {
    if (instrumentDisperseJitterTimerId) {
      TimerRegistry.clear(instrumentDisperseJitterTimerId);
    }
    // Intervalo más largo en móvil para ahorrar CPU
    const jitterIntervalMs = IS_MOBILE_DEVICE ? 150 : 95;
    instrumentDisperseJitterTimerId = TimerRegistry.setInterval(() => {
      if (!audioCtx || !instrumentDisperseDelay || !instrumentDispersePan) return;
      const depth = state.instrumentDisperse;
      const now = audioCtx.currentTime;
      if (depth < 0.01) {
        instrumentDisperseDelay.delayTime.setTargetAtTime(0.012, now, 0.03);
        instrumentDispersePan.pan.setTargetAtTime(0, now, 0.08);
        return;
      }
      const base = 0.008 + depth * 0.065;
      const spread = 0.004 + depth * 0.13;
      instrumentDisperseDelay.delayTime.setTargetAtTime(base + AzarDeAudio.tirar() * spread, now, 0.03);
      instrumentDispersePan.pan.setTargetAtTime((AzarDeAudio.tirar() * 2 - 1) * Math.min(1, depth * 1.15), now, 0.09);
    }, jitterIntervalMs, "effects");
  }

  window.updateDisperserJitter = updateDisperserJitter;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateDisperserJitter cargado');
})();
