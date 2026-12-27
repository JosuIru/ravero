/**
 * AUTO-MIGRATED: getRecommendedRiser (Fase 3)
 */
(function() {
  'use strict';

  function getRecommendedRiser(genre) {
    const riserMap = {
      techno: 'sweep',
      house: 'whitenoise',
      trance: 'whitenoise',
      psytrance: 'sweep',
      hardtechno: 'snareRoll',
      gabber: 'kickRoll',
      drumandbass: 'snareRoll',
      dubstep: 'whitenoise',
      breakbeat: 'snareRoll',
      minimal: 'sweep',
      acid: 'sweep',
      deephouse: 'whitenoise',
      techhouse: 'whitenoise'
    };
    return riserMap[genre] || 'whitenoise';
  }

  window.getRecommendedRiser = getRecommendedRiser;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getRecommendedRiser cargado');
})();
