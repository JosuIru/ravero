/**
 * AUTO-MIGRATED: humanizeReactorMacro (Fase 3)
 */
(function() {
  'use strict';

  function humanizeReactorMacro() {
    const hasPoints = state.reactorMacro.some(Boolean);
    if (!hasPoints) {
      updateReactorInfo("Macro vacia, nada que humanizar.");
      return;
    }
    const amount = 0.045;
    state.reactorMacro = state.reactorMacro.map((point) => {
      if (!point) return null;
      const jitter = () => (AzarDeAudio.tirar() * 2 - 1) * amount;
      return {
        x: Math.max(0, Math.min(1, point.x + jitter())),
        y: Math.max(0, Math.min(1, point.y + jitter())),
      };
    });
    updateReactorInfo("Macro humanizada (micro-variacion controlada).");
  }

  window.humanizeReactorMacro = humanizeReactorMacro;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] humanizeReactorMacro cargado');
})();
