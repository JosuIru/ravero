/**
 * AUTO-MIGRATED: suggestNextChord (Fase 3)
 */
(function() {
  'use strict';

  function suggestNextChord(currentChord, genre = 'house') {
    const suggestions = CHORD_SUGGESTIONS[currentChord] || CHORD_SUGGESTIONS[0];
  
    // Ajustar por género (algunos géneros prefieren ciertas progresiones)
    let weights = [...suggestions.weights];
  
    if (['minimal', 'techno', 'acid'].includes(genre)) {
      // Géneros minimalistas: preferir repetir el mismo acorde
      return Math.random() < 0.4 ? currentChord : suggestions.next[0];
    }
  
    if (['psytrance', 'goa', 'trance'].includes(genre)) {
      // Trance: preferir acordes menores (vi)
      const viIndex = suggestions.next.indexOf(5);
      if (viIndex !== -1) weights[viIndex] *= 1.5;
    }
  
    // Selección ponderada
    const total = weights.reduce((a, b) => a + b, 0);
    let random = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      random -= weights[i];
      if (random <= 0) return suggestions.next[i];
    }
    return suggestions.next[0];
  }

  window.suggestNextChord = suggestNextChord;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] suggestNextChord cargado');
})();
