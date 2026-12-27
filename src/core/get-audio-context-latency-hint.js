/**
 * AUTO-MIGRATED: getAudioContextLatencyHint (Fase 3)
 */
(function() {
  'use strict';

  function getAudioContextLatencyHint() {
    if (audioTimingMode !== "auto") {
      return AUDIO_TIMING_MODE_PRESETS[audioTimingMode]?.latencyHint || "balanced";
    }
    // Delegar al módulo si está disponible
    if (window.AudioContextManager?.getAudioContextLatencyHint) {
      return window.AudioContextManager.getAudioContextLatencyHint();
    }
    // Fallback local
    if (IS_MOBILE_DEVICE) return "playback";
    if (window.innerWidth < 700) return "balanced";
    if (performanceProfile === "ultra") return "interactive";
    if (performanceProfile === "eco") return "playback";
    return "balanced";
  }

  window.getAudioContextLatencyHint = getAudioContextLatencyHint;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAudioContextLatencyHint cargado');
})();
