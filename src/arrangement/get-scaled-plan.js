/**
 * AUTO-MIGRATED: getScaledArrangementPlan (Fase 3)
 */
(function() {
  'use strict';

  function getScaledArrangementPlan(basePlan, baseKey, targetBars) {
    const desiredBars = Math.max(8, Math.round(Number(targetBars) || basePlan.totalBars));
    if (!Number.isFinite(desiredBars) || desiredBars === basePlan.totalBars) return basePlan;
    const cacheKey = `${baseKey}:${desiredBars}`;
    if (autoComposerArrangementPlanCache.has(cacheKey)) {
      return autoComposerArrangementPlanCache.get(cacheKey);
    }
    const ratio = desiredBars / Math.max(1, Number(basePlan.totalBars) || 1);
    const scaledSections = basePlan.sections.map((section) => ({
      ...section,
      gain: section?.gain ? { ...section.gain } : null,
      bars: Math.max(1, Math.round((Number(section?.bars) || 1) * ratio)),
    }));
    let currentBars = scaledSections.reduce((sum, s) => sum + Math.max(1, Number(s.bars) || 1), 0);
    let delta = desiredBars - currentBars;
    const priorityOrder = ["chorus", "verse", "drop", "build", "bridge", "intro", "outro", "break"];
    const sortedIndexes = scaledSections
      .map((section, index) => ({ index, score: priorityOrder.findIndex((p) => String(section?.name || "").toLowerCase().includes(p)) }))
      .sort((a, b) => ((a.score < 0 ? 999 : a.score) - (b.score < 0 ? 999 : b.score)))
      .map((entry) => entry.index);
    let guard = 0;
    while (delta !== 0 && guard < 512) {
      guard += 1;
      for (const idx of sortedIndexes) {
        if (delta === 0) break;
        const section = scaledSections[idx];
        if (!section) continue;
        if (delta > 0) {
          section.bars = Math.max(1, Number(section.bars) || 1) + 1;
          delta -= 1;
        } else if ((Number(section.bars) || 1) > 1) {
          section.bars = Math.max(1, Number(section.bars) || 1) - 1;
          delta += 1;
        }
      }
      if (sortedIndexes.length === 0) break;
    }
    const scaledPlan = buildArrangementMeta(scaledSections);
    // Limitar tamaño de cache para evitar crecimiento indefinido
    if (autoComposerArrangementPlanCache.size > 50) {
      autoComposerArrangementPlanCache.clear();
    }
    autoComposerArrangementPlanCache.set(cacheKey, scaledPlan);
    return scaledPlan;
  }

  window.getScaledArrangementPlan = getScaledArrangementPlan;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getScaledArrangementPlan cargado');
})();
