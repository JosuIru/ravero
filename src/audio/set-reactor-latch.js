/**
 * AUTO-MIGRATED: setReactorLatch (Fase 3)
 */
(function() {
  'use strict';

  function setReactorLatch(enabled) {
    state.reactorLatch = enabled;
    const btn = document.getElementById("reactorLatchBtn");
    if (btn) {
      btn.textContent = enabled ? "Latch On" : "Latch Off";
      btn.classList.toggle("active", enabled);
    }
    if (reactorLatchTimerId) {
      TimerRegistry.clear(reactorLatchTimerId);
      reactorLatchTimerId = null;
    }
    if (!enabled) return;
  
    reactorLatchTimerId = TimerRegistry.setInterval(() => {
      const nextX = Math.max(0, Math.min(1, state.reactorX + (AzarDeAudio.tirar() * 2 - 1) * 0.08));
      const nextY = Math.max(0, Math.min(1, state.reactorY + (AzarDeAudio.tirar() * 2 - 1) * 0.08));
      applyReactor(nextX, nextY, "latch");
    }, 640, "reactor");
  }

  window.setReactorLatch = setReactorLatch;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setReactorLatch cargado');
})();
