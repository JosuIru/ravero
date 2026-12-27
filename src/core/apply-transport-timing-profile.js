/**
 * AUTO-MIGRATED: applyTransportTimingProfile (Fase 3)
 */
(function() {
  'use strict';

  function applyTransportTimingProfile(profile = performanceProfile, options = {}) {
    const force = Boolean(options.force);
    const timing = getTransportTimingForProfile(profile, audioTimingMode);
    const nextLookAheadMs = Math.max(8, Math.min(80, Number(timing.lookAheadMs) || 25));
    const nextScheduleAhead = Math.max(0.04, Math.min(0.4, Number(timing.scheduleAhead) || 0.12));
    const changed =
      force
      || Math.abs((Number(state.lookAheadMs) || 0) - nextLookAheadMs) > 0.001
      || Math.abs((Number(state.scheduleAhead) || 0) - nextScheduleAhead) > 0.0001;
    if (!changed) return;
    state.lookAheadMs = nextLookAheadMs;
    state.scheduleAhead = nextScheduleAhead;
  
    if (state.timerId) {
      setTransportTimer(state.lookAheadMs);
    }
    if (hasWorkletTransport()) {
      transportWorkletNode.port.postMessage({
        type: "config",
        bpm: state.bpm,
        lookAhead: state.scheduleAhead,
        steps: STEPS,
        stepsPerBeat: TRANSPORT_STEPS_PER_BEAT,
      });
    }
  }

  window.applyTransportTimingProfile = applyTransportTimingProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyTransportTimingProfile cargado');
})();
