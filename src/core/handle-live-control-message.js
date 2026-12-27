/**
 * AUTO-MIGRATED: handleLiveControlMessage (Fase 3)
 */
(function() {
  'use strict';

  function handleLiveControlMessage(data) {
    if (data.action === "scene" && typeof data.slot === "string") {
      const slot = data.slot.toUpperCase();
      if (slot === "A" || slot === "B" || slot === "C") loadScene(slot);
      return;
    }
    if (data.action === "panic") {
      panicAllAudio();
      return;
    }
    if (data.type === "set" && typeof data.target === "string") {
      applyLiveControlValue(data.target, data.value);
      return;
    }
    if (data.type === "batch" && Array.isArray(data.items)) {
      data.items.forEach((item) => {
        if (item && typeof item.target === "string") applyLiveControlValue(item.target, item.value);
      });
    }
  }

  window.handleLiveControlMessage = handleLiveControlMessage;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] handleLiveControlMessage cargado');
})();
