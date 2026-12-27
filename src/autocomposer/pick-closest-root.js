/**
 * AUTO-MIGRATED: pickClosestRootFromPool (Fase 3)
 */
(function() {
  'use strict';

  function pickClosestRootFromPool(targetRoot, pool, fallback = 48) {
    const target = Math.round(Number(targetRoot) || fallback);
    const roots = Array.isArray(pool) && pool.length ? pool.map((v) => Math.round(Number(v) || fallback)) : [fallback];
    let best = roots[0];
    let bestDist = Math.abs(best - target);
    for (let i = 1; i < roots.length; i += 1) {
      const candidate = roots[i];
      const dist = Math.abs(candidate - target);
      if (dist < bestDist) {
        best = candidate;
        bestDist = dist;
      }
    }
    return Math.max(24, Math.min(84, best));
  }

  window.pickClosestRootFromPool = pickClosestRootFromPool;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] pickClosestRootFromPool cargado');
})();
