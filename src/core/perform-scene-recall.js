/**
 * AUTO-MIGRATED: performSceneRecall (Fase 3)
 */
(function() {
  'use strict';

  function performSceneRecall(scene) {
    if (!scene) return;
    if (!state.sceneRecallSmooth || !audioCtx || !masterBus) {
      applySceneSnapshot(scene);
      return;
    }
  
    const totalMs = clamp(Number(state.sceneTransitionMs) || 1200, 200, 4000);
    const halfMs = totalMs / 2;
    const halfSec = halfMs / 1000;
    const now = audioCtx.currentTime;
    const currentGain = Math.max(0.0001, masterBus.gain.value);
    const floor = state.playing ? 0.24 : 0.0001;
  
    masterBus.gain.cancelScheduledValues(now);
    masterBus.gain.setValueAtTime(currentGain, now);
    masterBus.gain.linearRampToValueAtTime(floor, now + halfSec);
  
    if (sceneRecallTimerId) TimerRegistry.clear(sceneRecallTimerId);
    sceneRecallTimerId = TimerRegistry.setTimeout(() => {
      applySceneSnapshot(scene);
      // Ley POST (12-07): masterBus vuelve a su referencia (1). Volvía al valor del deslizador, y con el volumen bajado
      // se aplicaba dos veces (aquí y en el nodo de salida) hasta el siguiente play.
      const target = 1;
      const t = audioCtx.currentTime;
      masterBus.gain.cancelScheduledValues(t);
      masterBus.gain.setValueAtTime(Math.max(0.0001, masterBus.gain.value), t);
      masterBus.gain.linearRampToValueAtTime(target, t + halfSec);
      sceneRecallTimerId = null;
    }, halfMs + 20, "scenes");
  }

  window.performSceneRecall = performSceneRecall;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] performSceneRecall cargado');
})();
