/**
 * AUTO-MIGRATED: applyMacroMorph (Fase 3)
 */
(function() {
  'use strict';

  function applyMacroMorph(alpha) {
    const mix = Math.max(0, Math.min(1, Number(alpha)));
    state.macroMorph = mix;
    const result = Array.from({ length: STEPS }, (_, idx) => {
      const a = state.reactorMacroSlotA[idx];
      const b = state.reactorMacroSlotB[idx];
      if (!a && !b) return null;
      if (!a) return { x: b.x, y: b.y };
      if (!b) return { x: a.x, y: a.y };
      return {
        x: a.x * (1 - mix) + b.x * mix,
        y: a.y * (1 - mix) + b.y * mix,
      };
    });
    state.reactorMacro = result;
    const morphEl = document.getElementById("macroMorph");
    if (morphEl) morphEl.value = String(mix);
    updateReactorInfo(`Macro Morph ${Math.round(mix * 100)}% (A -> B).`);
  }

  window.applyMacroMorph = applyMacroMorph;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyMacroMorph cargado');
})();
