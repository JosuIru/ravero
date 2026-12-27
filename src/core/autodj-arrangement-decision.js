(function () {
  "use strict";

  function runArrangementDecisionAndFallback(ctx) {
    let actions = Number(ctx.actions) || 0;
    const actionBudget = Number(ctx.actionBudget) || 0;
    const allowAction = () => actions < actionBudget;
    const pushDebug = ctx.pushDebug;

    const arrangementEvolutionActions = ctx.applyAutoDjArrangementEvolution({
      isPhraseBoundary: ctx.isPhraseBoundary,
      startupWarmupActive: ctx.startupWarmupActive,
      mobileRecoveryMode: ctx.mobileRecoveryMode,
      effectiveStableSoundLock: ctx.effectiveStableSoundLock,
      continuous: true,
    });
    const arrangementMicroActions = ctx.applyAutoDjArrangementMicroVariations({
      isPhraseBoundary: ctx.isPhraseBoundary,
      startupWarmupActive: ctx.startupWarmupActive,
      mobileRecoveryMode: ctx.mobileRecoveryMode,
      effectiveStableSoundLock: ctx.effectiveStableSoundLock,
      intensity: ctx.intensity,
      sectionName: ctx.sectionName,
    });
    const arrangementMacroActions = ctx.applyAutoDjArrangementMacroRewrite({
      isPhraseBoundary: ctx.isPhraseBoundary,
      startupWarmupActive: ctx.startupWarmupActive,
      mobileRecoveryMode: ctx.mobileRecoveryMode,
      effectiveStableSoundLock: ctx.effectiveStableSoundLock,
      mobileDevice: ctx.isMobileDevice,
      highPressure: ctx.highPressure,
      globalAudioStress: ctx.globalAudioStress,
      arrangementCtx: ctx.arrangementCtx,
      songForm: ctx.songForm,
      intensity: ctx.intensity,
      motifFamily: ctx.motifFamily,
      phraseSlot: ctx.phraseSlot,
    });

    const structuralActions = Number(ctx.drumFillActions || 0)
      + Number(ctx.reggaeRootsActions || 0)
      + Number(ctx.arrangementHumanizeActions || 0)
      + Number(ctx.sectionMixActions || 0)
      + Number(ctx.sectionLiftActions || 0)
      + Number(ctx.bandRealismActions || 0)
      + Number(ctx.instGuardActions || 0)
      + Number(ctx.melodyActions || 0)
      + Number(ctx.hookActions || 0)
      + Number(ctx.counterlineActions || 0)
      + Number(ctx.vocalLayerActions || 0)
      + Number(ctx.vocalTimbreActions || 0)
      + Number(ctx.cadenceActions || 0)
      + Number(ctx.bassPatternActions || 0)
      + Number(ctx.bassRoleActions || 0)
      + Number(arrangementMicroActions || 0)
      + Number(arrangementMacroActions || 0);

    if (arrangementEvolutionActions > 0) {
      pushDebug?.(`arr ${arrangementEvolutionActions}`);
      actions = Math.min(actionBudget, actions + 1);
    }
    if (arrangementMicroActions > 0) {
      pushDebug?.(`arr mv ${arrangementMicroActions}`);
      actions = Math.min(actionBudget, actions + 1);
    }
    if (arrangementMacroActions > 0) {
      pushDebug?.(
        `arr macro ${ctx.arrangementMacroMode}${String(ctx.motifFamily || "A").toUpperCase()}/${String(ctx.phraseSlot || "A").toUpperCase()} `
        + `t${Math.max(0, Number(ctx.arrangementMacroFamilyTransitionLeft) || 0)} `
        + `g${Math.max(1, Number(ctx.arrangementMacroGlueBars) || 0)} `
        + `r${Math.max(0, Number(ctx.arrangementMacroRepeatCount) || 0)} `
        + `s${Math.max(0, Number(ctx.arrangementMacroSimilarityHits) || 0)} `
        + `n${Math.round(ctx.clamp(Number(ctx.arrangementMacroNoveltyLast) || 0, 0, 1) * 100)}`
        + `${ctx.arrangementMacroAntiRepeatActive ? "!" : ""} ${arrangementMacroActions}`
      );
      actions = Math.min(actionBudget, actions + 1);
    }

    if (!ctx.startupWarmupActive && ctx.isPhraseBoundary && allowAction() && Math.random() < (0.18 + ctx.intensity * 0.28) * (0.4 + ctx.volatility * 0.6)) {
      ctx.setReactorEvolve(true);
      ctx.state.reactorEvolveBars = Math.max(1, Math.min(6, 1 + Math.round((1 - ctx.intensity) * 3)));
      const evolveBarsInput = document.getElementById("evolveBars");
      if (evolveBarsInput) evolveBarsInput.value = String(ctx.state.reactorEvolveBars);
      pushDebug?.(`evolve ${ctx.state.reactorEvolveBars}b`);
    }
    if (!ctx.startupWarmupActive && ctx.isPhraseBoundary && allowAction() && Math.random() < (0.1 + ctx.intensity * 0.22) * (0.45 + ctx.volatility * 0.55)) {
      ctx.toggleArrangementMode(true);
      pushDebug?.("arrange on");
    }

    if (actions === 0 && !ctx.startupWarmupActive) {
      if (structuralActions > 0) {
        pushDebug?.("hold groove+");
      } else if (ctx.stability < 0.65) {
        if (!ctx.realBandMode) {
          ctx.mutatePatterns();
          pushDebug?.("fallback mutate");
          actions = 1;
        } else {
          const fallbackBass = ctx.isPhraseBoundary
            ? (ctx.applyAutoComposerBassRole(ctx.state.autoComposerGenre, Math.max(0.2, ctx.intensity), true) || 0)
            : 0;
          if (fallbackBass > 0) {
            pushDebug?.("fallback bass move");
            actions = 1;
          } else {
            pushDebug?.("fallback hold groove");
          }
        }
      } else {
        pushDebug?.("hold groove");
      }
    }

    if (ctx.batchPatternRefresh) {
      ctx.suppressStepGridVisualRefreshRef.set(false);
      ctx.flushStepGridVisualRefresh();
    }

    return {
      actions,
      arrangementEvolutionActions,
      arrangementMicroActions,
      arrangementMacroActions,
      structuralActions,
    };
  }

  window.AutoDjArrangementDecision = Object.freeze({
    runArrangementDecisionAndFallback,
  });
})();
