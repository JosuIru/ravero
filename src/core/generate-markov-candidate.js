/**
 * AUTO-MIGRATED: generateMarkovCandidate (Fase 3)
 */
(function() {
  'use strict';

  function generateMarkovCandidate(trackName, seedPattern) {
    const chains = markovState.chains[trackName];
    const sourcePattern = seedPattern || state.patterns[trackName];
    if (!chains || !sourcePattern) return null;
  
    const order = markovState.order;
    const temperature = Math.max(0.05, markovState.temperature);
    const pattern = [];
  
    for (let i = 0; i < order; i += 1) {
      pattern.push(sourcePattern[i] ?? (Math.random() > 0.5 ? 1 : 0));
    }
  
    for (let i = order; i < 16; i += 1) {
      const context = pattern.slice(i - order, i).join(",");
      const probs = chains[context];
      if (!probs) {
        pattern.push(Math.random() > 0.5 ? 1 : 0);
        continue;
      }
      const adjustedProb1 = Math.pow(probs[1], 1 / temperature);
      const adjustedProb0 = Math.pow(probs[0], 1 / temperature);
      const total = adjustedProb0 + adjustedProb1;
      const normalizedProb1 = total <= 0 ? 0.5 : adjustedProb1 / total;
      pattern.push(Math.random() < normalizedProb1 ? 1 : 0);
    }
  
    const blended = blendPatternBySimilarity(sourcePattern, pattern.slice(0, 16), markovState.similarity);
    const adjusted = adjustPatternDensity(blended, markovState.targetDensity);
    return applyMarkovAnchors(trackName, adjusted, sourcePattern);
  }

  window.generateMarkovCandidate = generateMarkovCandidate;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] generateMarkovCandidate cargado');
})();
