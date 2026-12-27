/**
 * AUTO-MIGRATED: initiateTransition (Fase 3)
 */
(function() {
  'use strict';

  function initiateTransition(fromSection, toSection, barsUntilTransition = 1) {
    const transitionKey = `${fromSection}_to_${toSection}`;
    const profile = TRANSITION_PROFILES[transitionKey] || TRANSITION_PROFILES.verse_to_chorus;
  
    transitionState = {
      isTransitioning: true,
      // state.currentBar no existe (guardián statehuerfano, 2026-09-02): era siempre 0 y el
      // tick descontaba un compás en el mismo compás en que arrancaba la transición si
      // esta empezaba en el paso 0. El compás real sale del contador de pasos.
      transitionStartBar: Math.floor((Number(state.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)),
      transitionType: transitionKey,
      profile: profile,
      barsRemaining: barsUntilTransition,
      riserActive: false,
      snareRollActive: false,
      filterSweepActive: false,
      crashScheduled: profile.useCrash,
    };
  
    devLog("Transition", `Initiated: ${transitionKey}, bars until: ${barsUntilTransition}`);
  
    // scheduleRiser retirado (2026-09-02): llevaba muerto desde la migración (salía por
    // `state.audioContext`, inexistente); el riser de la subida lo pone run-bar (EDM_BUILDUP).
  
    // Iniciar filter sweep si corresponde
    if (profile.filterSweep) {
      scheduleFilterSweep(profile.filterSweep, barsUntilTransition);
    }
  
    return transitionState;
  }

  window.initiateTransition = initiateTransition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initiateTransition cargado');
})();
