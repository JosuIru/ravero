/**
 * AUTO-MIGRATED: resolveAutoDjSetPhaseFromSession (Fase 3)
 */
(function() {
  'use strict';

  function resolveAutoDjSetPhaseFromSession(mode = state.autoDjSetAutoMode) {
    const profile = normalizeAutoDjSetAutoMode(mode);
    if (profile === "manual") {
      const currentPhase = getAutoDjCurrentPhaseFromSongForm();
      if (currentPhase) return currentPhase;
    }
    const hour = new Date().getHours();
    const energy = clamp(Number(state.autoComposerEnergy) || getAutoComposerEnergy01() || 0.58, 0, 1);
    const isLateNight = hour >= 0 && hour < 6;
    const isNight = hour >= 22 || hour < 6;
    const isPrimeWindow = (hour >= 20 && hour < 24) || (hour >= 0 && hour < 2);
    const isDayWarmupWindow = hour >= 10 && hour < 18;
  
    const primeThreshold = profile === "aggressive" ? 0.62 : (profile === "conservative" ? 0.82 : 0.7);
    const warmupThreshold = profile === "aggressive" ? 0.34 : (profile === "conservative" ? 0.5 : 0.4);
  
    if (isLateNight) return "closing";
    if (energy >= primeThreshold || (isPrimeWindow && energy >= primeThreshold - 0.12)) return "prime";
    if (isNight && energy < 0.44) return "closing";
    if (profile === "conservative" && !isPrimeWindow && energy < primeThreshold) return "warmup";
    if (isDayWarmupWindow && energy <= 0.64) return "warmup";
    if (energy <= warmupThreshold) return "warmup";
    if (energy >= primeThreshold) return "prime";
    return "closing";
  }

  window.resolveAutoDjSetPhaseFromSession = resolveAutoDjSetPhaseFromSession;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resolveAutoDjSetPhaseFromSession cargado');
})();
