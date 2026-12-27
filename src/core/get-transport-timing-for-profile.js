/**
 * AUTO-MIGRATED: getTransportTimingForProfile (Fase 3)
 */
(function() {
  'use strict';

  function getTransportTimingForProfile(profile = performanceProfile, mode = audioTimingMode) {
    const normalizedMode = isValidAudioTimingMode(mode) ? mode : "auto";
    if (normalizedMode !== "auto") {
      const preset = AUDIO_TIMING_MODE_PRESETS[normalizedMode];
      // En móvil, usar valores más conservadores para evitar cortes
      if (IS_MOBILE_DEVICE) {
        return {
          ...preset,
          lookAheadMs: Math.max(preset.lookAheadMs, MOBILE_AUDIO_TIMING.lookAheadMs),
          scheduleAhead: Math.max(preset.scheduleAhead, MOBILE_AUDIO_TIMING.scheduleAhead),
        };
      }
      return preset;
    }
    // En móvil con modo auto, usar timing conservador
    if (IS_MOBILE_DEVICE) return MOBILE_AUDIO_TIMING;
    return TRANSPORT_TIMING_BY_PROFILE[profile] || TRANSPORT_TIMING_BY_PROFILE.balanced;
  }

  window.getTransportTimingForProfile = getTransportTimingForProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getTransportTimingForProfile cargado');
})();
