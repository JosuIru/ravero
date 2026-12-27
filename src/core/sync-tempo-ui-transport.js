/**
 * AUTO-MIGRATED: syncTempoUiAndTransport (Fase 3)
 */
(function() {
  'use strict';

  function syncTempoUiAndTransport(force = false) {
    const bpm = clamp(Number(state.bpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));
    state.bpm = bpm;
    if (!tempoInputEl) tempoInputEl = document.getElementById("tempo");
    if (!tempoValueEl) tempoValueEl = document.getElementById("tempoValue");
    const roundedBpm = Math.round(bpm);
    if (force || tempoUiLastRoundedBpm !== roundedBpm) {
      const nextRounded = String(roundedBpm);
      if (tempoInputEl && tempoInputEl.value !== nextRounded) tempoInputEl.value = nextRounded;
      if (tempoValueEl && tempoValueEl.textContent !== nextRounded) tempoValueEl.textContent = nextRounded;
      tempoUiLastRoundedBpm = roundedBpm;
    }
    if (hasWorkletTransport()) {
      const lastSent = Number(state.autoComposerTempoLastSentBpm) || 0;
      if (force || Math.abs(lastSent - bpm) >= 0.2) {
        transportWorkletNode.port.postMessage({ type: "setBpm", bpm });
        state.autoComposerTempoLastSentBpm = bpm;
      }
    }
  }

  window.syncTempoUiAndTransport = syncTempoUiAndTransport;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncTempoUiAndTransport cargado');
})();
