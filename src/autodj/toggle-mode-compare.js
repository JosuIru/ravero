/**
 * AUTO-MIGRATED: toggleAutoDjModeCompare (Fase 3)
 */
(function() {
  'use strict';

  function toggleAutoDjModeCompare() {
    const slotA = state.autoComposerModeSlotA;
    const slotB = state.autoComposerModeSlotB;
    if (slotA && slotB) {
      const current = buildAutoDjModeSnapshot();
      const currentMode = AUTO_DJ_BEHAVIOR_MODES.has(current.behaviorMode) ? current.behaviorMode : "club";
      const target = currentMode === (AUTO_DJ_BEHAVIOR_MODES.has(slotA.behaviorMode) ? slotA.behaviorMode : "club") ? slotB : slotA;
      applyAutoDjModeSnapshot(target);
      refreshAutoComposerStatus(`Auto DJ A/B -> ${target === slotA ? "A" : "B"}`);
      return;
    }
    if (slotA) {
      applyAutoDjModeSnapshot(slotA);
      refreshAutoComposerStatus("Auto DJ A aplicado");
      return;
    }
    if (slotB) {
      applyAutoDjModeSnapshot(slotB);
      refreshAutoComposerStatus("Auto DJ B aplicado");
      return;
    }
    refreshAutoComposerStatus("A/B vacío: guarda A o B");
  }

  window.toggleAutoDjModeCompare = toggleAutoDjModeCompare;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleAutoDjModeCompare cargado');
})();
