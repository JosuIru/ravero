/**
 * AUTO-MIGRATED: runAutoDjArrangementLayer (Fase 3)
 */
(function() {
  'use strict';

  function runAutoDjArrangementLayer(options = {}) {
    const result = window.AutoDjArrangementDecision?.runArrangementDecisionAndFallback?.({
      state: options.state,
      actions: options.actions,
      actionBudget: options.actionBudget,
      isPhraseBoundary: options.isPhraseBoundary,
      startupWarmupActive: options.startupWarmupActive,
      mobileRecoveryMode: options.mobileRecoveryMode,
      effectiveStableSoundLock: options.effectiveStableSoundLock,
      intensity: options.intensity,
      sectionName: options.sectionName,
      isMobileDevice: options.isMobileDevice,
      highPressure: options.highPressure,
      globalAudioStress: options.globalAudioStress,
      arrangementCtx: options.arrangementCtx,
      songForm: options.songForm,
      motifFamily: options.motifFamily,
      phraseSlot: options.phraseSlot,
      arrangementMacroMode: options.state.autoComposerArrangementMacroMode,
      arrangementMacroFamilyTransitionLeft: options.state.autoComposerArrangementMacroFamilyTransitionLeft,
      arrangementMacroGlueBars: options.state.autoComposerArrangementMacroGlueBars,
      arrangementMacroRepeatCount: options.state.autoComposerArrangementMacroRepeatCount,
      arrangementMacroSimilarityHits: options.state.autoComposerArrangementMacroSimilarityHits,
      arrangementMacroNoveltyLast: options.state.autoComposerArrangementMacroNoveltyLast,
      arrangementMacroAntiRepeatActive: options.state.autoComposerArrangementMacroAntiRepeatActive,
      clamp,
      volatility: options.volatility,
      stability: options.stability,
      realBandMode: options.realBandMode,
      drumFillActions: options.drumFillActions,
      reggaeRootsActions: options.reggaeRootsActions,
      arrangementHumanizeActions: options.arrangementHumanizeActions,
      sectionMixActions: options.sectionMixActions,
      sectionLiftActions: options.sectionLiftActions,
      bandRealismActions: options.bandRealismActions,
      instGuardActions: options.instGuardActions,
      melodyActions: options.melodyActions,
      hookActions: options.hookActions,
      counterlineActions: options.counterlineActions,
      vocalLayerActions: options.vocalLayerActions,
      vocalTimbreActions: options.vocalTimbreActions,
      cadenceActions: options.cadenceActions,
      bassPatternActions: options.bassPatternActions,
      bassRoleActions: options.bassRoleActions,
      applyAutoDjArrangementEvolution,
      applyAutoDjArrangementMicroVariations,
      applyAutoDjArrangementMacroRewrite,
      setReactorEvolve,
      toggleArrangementMode,
      mutatePatterns,
      applyAutoComposerBassRole,
      batchPatternRefresh: options.batchPatternRefresh,
      suppressStepGridVisualRefreshRef: { set: (value) => { suppressStepGridVisualRefresh = Boolean(value); } },
      flushStepGridVisualRefresh,
      pushDebug: options.pushDebug,
    }) || null;
  
    return {
      actions: Number(result?.actions) || options.actions,
    };
  }

  window.runAutoDjArrangementLayer = runAutoDjArrangementLayer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAutoDjArrangementLayer cargado');
})();
