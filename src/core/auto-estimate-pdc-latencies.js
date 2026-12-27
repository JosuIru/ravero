/**
 * AUTO-MIGRATED: autoEstimatePdcLatencies (Fase 3)
 */
(function() {
  'use strict';

  function autoEstimatePdcLatencies() {
    ensureExtraLatencyDefaults();
    TRACKS.forEach((track) => {
      ensureChannelLatencyDefaults(track);
      ensureChannelSendDefaults(track);
      const send = state.channelSends[track];
      const baseFilter = Number(document.querySelector(`.channel[data-channel="${track}"] .filter`)?.value || 8000);
      let estimate = 0;
      if (send.delayPre && send.delay > 0) estimate += send.delay * 4;
      if (send.reverbPre && send.reverb > 0) estimate += send.reverb * 6;
      if (baseFilter < 1200) estimate += 1;
      if (track === "bass" && state.sidechain > 0.6) estimate += 1;
      state.channelLatencyMs[track] = Math.max(0, Math.min(120, Math.round(estimate)));
    });
  
    state.extraLatencyMs.instrument = Math.max(
      0,
      Math.min(
        120,
        Math.round(
          state.instrumentDistort * 3
          + state.instrumentFold * 4
          + state.instrumentCrush * 3
          + state.instrumentDisperse * 9
          + state.instrumentReverb * 2,
        ),
      ),
    );
    state.extraLatencyMs.theremin = Math.max(
      0,
      Math.min(120, Math.round((thereminState.glideTime || 0.02) * 1000 * 0.5 + (thereminState.quantize ? 1 : 0))),
    );
    state.extraLatencyMs.returnDelay = Math.max(0, Math.min(120, Math.round(2 + state.returnDelayLevel * 4)));
    state.extraLatencyMs.returnReverb = Math.max(0, Math.min(120, Math.round(6 + state.returnReverbLevel * 10)));
  
    document.querySelectorAll(".channel").forEach((panel) => {
      const track = panel.dataset.channel;
      const input = panel.querySelector(".pdc-latency");
      if (input && TRACKS_SET.has(track)) input.value = String(state.channelLatencyMs[track] ?? 0);
    });
  
    updatePdcCompensationRouting();
  }

  window.autoEstimatePdcLatencies = autoEstimatePdcLatencies;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] autoEstimatePdcLatencies cargado');
})();
