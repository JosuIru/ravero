/**
 * AUTO-MIGRATED: smoothReactorMacro (Fase 3)
 */
(function() {
  'use strict';

  function smoothReactorMacro() {
    const hasPoints = state.reactorMacro.some(Boolean);
    if (!hasPoints) {
      updateReactorInfo("Macro vacia, nada que suavizar.");
      return;
    }
    const smoothAt = (idx, axis) => {
      const prev = state.reactorMacro[(idx - 1 + STEPS) % STEPS];
      const curr = state.reactorMacro[idx];
      const next = state.reactorMacro[(idx + 1) % STEPS];
      const fallback = curr?.[axis] ?? 0;
      const pv = prev?.[axis] ?? fallback;
      const cv = curr?.[axis] ?? fallback;
      const nv = next?.[axis] ?? fallback;
      return Math.max(0, Math.min(1, pv * 0.25 + cv * 0.5 + nv * 0.25));
    };
    state.reactorMacro = state.reactorMacro.map((point, idx) => {
      if (!point) return null;
      return { x: smoothAt(idx, "x"), y: smoothAt(idx, "y") };
    });
    updateReactorInfo("Macro suavizada (filtro 3 puntos).");
  }

  window.smoothReactorMacro = smoothReactorMacro;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] smoothReactorMacro cargado');
})();
