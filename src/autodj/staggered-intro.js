/**
 * AUTO-MIGRATED: performAutoDjStaggeredIntro (Fase 3)
 */
(function() {
  'use strict';

  function performAutoDjStaggeredIntro(tracks = ["kick", "hihat", "snare", "bass", "clap"], delayBetweenMs = 400) {
    // Limpiar timers anteriores
    autoDjStaggeredIntroTimers.forEach(id => TimerRegistry.clear(id));
    autoDjStaggeredIntroTimers = [];
  
    // Primero mutear todos
    tracks.forEach(track => {
      if (state.channels?.[track]) {
        state.channels[track]._staggerMuted = true;
      }
    });
  
    // Introducir uno a uno con delay
    tracks.forEach((track, index) => {
      const timerId = TimerRegistry.setTimeout(() => {
        if (state.channels?.[track]) {
          state.channels[track]._staggerMuted = false;
        }
        console.log(`[Auto DJ] Introduciendo track: ${track}`);
      }, delayBetweenMs * (index + 1), "autodj");
      autoDjStaggeredIntroTimers.push(timerId);
    });
  }

  window.performAutoDjStaggeredIntro = performAutoDjStaggeredIntro;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] performAutoDjStaggeredIntro cargado');
})();
