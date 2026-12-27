/**
 * AUTO-MIGRATED: ensurePlayheadNodeCache (Fase 3)
 */
(function() {
  'use strict';

  function ensurePlayheadNodeCache() {
    if (!playheadNodeCacheDirty) return;
    playheadStepNodeCache.clear();
    playheadAutomationNodeCache.clear();
    playheadAutomationMiniNodeCache.clear();
    for (let i = 0; i < STEPS; i += 1) {
      playheadStepNodeCache.set(i, []);
      playheadAutomationNodeCache.set(i, []);
      playheadAutomationMiniNodeCache.set(i, []);
    }
    document.querySelectorAll(".step[data-index]").forEach((node) => {
      const idx = Number(node.dataset.index);
      if (!Number.isFinite(idx)) return;
      const bucket = playheadStepNodeCache.get(idx);
      if (bucket) bucket.push(node);
    });
    document.querySelectorAll(".automation-step[data-step]").forEach((node) => {
      const idx = Number(node.dataset.step);
      if (!Number.isFinite(idx)) return;
      const bucket = playheadAutomationNodeCache.get(idx);
      if (bucket) bucket.push(node);
    });
    document.querySelectorAll(".automation-mini-step[data-step]").forEach((node) => {
      const idx = Number(node.dataset.step);
      if (!Number.isFinite(idx)) return;
      const bucket = playheadAutomationMiniNodeCache.get(idx);
      if (bucket) bucket.push(node);
    });
    playheadNodeCacheDirty = false;
  }

  // Marca sucia la caché de nodos del playhead (let top-level de app.js). [lote 128]
  function invalidatePlayheadNodeCache() {
    playheadNodeCacheDirty = true;
  }

  window.ensurePlayheadNodeCache = ensurePlayheadNodeCache;
  window.invalidatePlayheadNodeCache = invalidatePlayheadNodeCache;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensurePlayheadNodeCache cargado');
})();
