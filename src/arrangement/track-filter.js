/**
 * ============================================================================
 *  ARRANGEMENT — Track Filter (Fase 3)
 * ============================================================================
 *  Extraído de app.js:5170.
 *
 *  Funciones puras que deciden si una pista debe sonar en un step concreto.
 *  Sin side-effects, solo lógica de filtrado (muted/solo/pattern).
 *
 *  ⚠️ NOTA: shouldTrackPlayWithArrangement (más compleja, con lógica de
 *  arrangement) queda en app.js hasta una migración posterior por su alta
 *  acoplación con arrangementState y getActiveArrangementClipForTrack.
 * ============================================================================
 */

(function() {
  'use strict';

  /**
   * Decide si una pista debe reproducirse en un step específico.
   * Modo sin arrangement: consulta pattern + mute/solo state.
   */
  function shouldTrackPlay(track, step, patterns, muted, soloed) {
    if (!patterns[track]?.[step]) return false;
    if (muted.has(track)) return false;
    if (soloed.size > 0 && !soloed.has(track)) return false;
    return true;
  }

  // Alias global
  window.shouldTrackPlay = shouldTrackPlay;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Arrangement.TrackFilter] Modulo cargado');

})();
