/**
 * AUTO-MIGRATED: attachMidiLearnClickBinding (Fase 3)
 */
(function() {
  'use strict';

  function attachMidiLearnClickBinding() {
    if (midiLearnClickBindingAttached) return;
    document.addEventListener("pointerdown", (event) => {
      const targetEl = event.target?.closest?.("input, select, button");
      if (!targetEl) return;
      const id = targetEl.id;
      if (!id) return;
      const liveTarget = LIVE_LEARN_ELEMENT_TARGETS[id];
      if (!liveTarget) return;
      setMidiLearnTarget(liveTarget, "click");
      highlightMidiLearnElement(targetEl, 5200);
      armMidiLearnOneShot(5000);
    });
    midiLearnClickBindingAttached = true;
  }

  window.attachMidiLearnClickBinding = attachMidiLearnClickBinding;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachMidiLearnClickBinding cargado');
})();
