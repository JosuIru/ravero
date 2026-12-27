/**
 * AUTO-MIGRATED: getRecommendedTransition (Fase 3)
 */
(function() {
  'use strict';

  function getRecommendedTransition(fromSection, toSection) {
    const transitionMap = {
      'intro_verse': 'smooth',
      'intro_chorus': 'smooth',
      'verse_chorus': 'quick',
      'verse_prechorus': 'quick',
      'prechorus_chorus': 'quick',
      'chorus_verse': 'smooth',
      'chorus_bridge': 'smooth',
      'chorus_breakdown': 'breakdown',
      'buildup_drop': 'drop',
      'breakdown_buildup': 'smooth',
      'breakdown_drop': 'drop',
      'drop_breakdown': 'breakdown',
      'drop_verse': 'smooth',
      'any_outro': 'long'
    };
  
    const key = `${fromSection}_${toSection}`;
    return transitionMap[key] || transitionMap[`any_${toSection}`] || 'smooth';
  }

  window.getRecommendedTransition = getRecommendedTransition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getRecommendedTransition cargado');
})();
