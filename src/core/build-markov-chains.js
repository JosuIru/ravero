/**
 * AUTO-MIGRATED: buildMarkovChains (Fase 3)
 */
(function() {
  'use strict';

  function buildMarkovChains(patterns) {
    const order = markovState.order;
    markovState.chains = {};
  
    TRACKS.forEach((trackName) => {
      const pattern = patterns[trackName];
      if (!pattern) return;
  
      const trackChains = {};
      const extended = [...pattern, ...pattern.slice(0, order)];
  
      for (let i = 0; i < pattern.length; i++) {
        const context = extended.slice(i, i + order).join(",");
        const nextValue = extended[i + order];
  
        if (!trackChains[context]) {
          trackChains[context] = { 0: 0, 1: 0 };
        }
        trackChains[context][nextValue]++;
      }
  
      // Normalizar probabilidades
      Object.keys(trackChains).forEach((context) => {
        const counts = trackChains[context];
        const total = counts[0] + counts[1];
        trackChains[context] = {
          0: counts[0] / total,
          1: counts[1] / total,
        };
      });
  
      markovState.chains[trackName] = trackChains;
    });
  
    markovState.trained = true;
    updateMarkovStatus(`Entrenado con orden ${order}`);
  }

  window.buildMarkovChains = buildMarkovChains;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildMarkovChains cargado');
})();
