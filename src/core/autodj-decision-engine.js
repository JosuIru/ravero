(function () {
  "use strict";

  function runPatternStyleDecisions(ctx) {
    const state = ctx.state;
    let actions = Number(ctx.actions) || 0;
    const actionBudget = Number(ctx.actionBudget) || 0;
    const allowAction = () => actions < actionBudget;
    let mutationCooldown = Number(ctx.autoComposerMutationCooldownCycles) || 0;
    let fillCooldown = Number(ctx.autoComposerFillCooldownCycles) || 0;
    let randomCooldown = Number(ctx.autoComposerRandomCooldownCycles) || 0;

    if (ctx.isPhraseBoundary && mutationCooldown <= 0 && allowAction() && Math.random() < (Number(ctx.mutateChancePlanned) || 0)) {
      ctx.mutatePatterns();
      ctx.pushDebug?.("mutate");
      mutationCooldown = Math.max(1, Math.round(2 + (Number(ctx.stability) || 0) * 3));
      actions += 1;
    }
    if (ctx.isPhraseBoundary && fillCooldown <= 0 && allowAction() && Math.random() < (Number(ctx.fillChancePlanned) || 0)) {
      ctx.fillPatterns();
      ctx.pushDebug?.("fill");
      fillCooldown = Math.max(1, Math.round(2 + (Number(ctx.stability) || 0) * 2));
      actions += 1;
    }
    if (ctx.isPhraseBoundary && randomCooldown <= 0 && allowAction() && Math.random() < (Number(ctx.randomTrackChancePlanned) || 0)) {
      // …y sin las piezas calladas enteras: sortearle un patrón a un bombo que la cara no toca le escribía cinco golpes
      // por compás en el pico (12-07, música de cámara).
      const freeTracks = ctx.TRACKS.filter((track) => !ctx.lockedTracks.has(track) && (state.patterns?.[track] || []).some(Boolean));
      const edits = Math.max(1, Math.min(3, Math.round((1 + Math.floor(((Number(ctx.intensity) || 0) + (Number(ctx.volatility) || 0)) * 2)) * (Number(ctx.fidelityRandomMul) || 1))));
      for (let i = 0; i < edits; i += 1) {
        const pick = freeTracks[Math.floor(Math.random() * freeTracks.length)];
        if (pick) ctx.randomizeTrackPattern(pick);
      }
      ctx.pushDebug?.("rand tracks");
      randomCooldown = Math.max(1, Math.round(2 + (Number(ctx.stability) || 0) * 4));
      actions += 1;
    }

    const progChanceMultiplier = ctx.progBuildIntensity === "soft"
      ? 0.72
      : (ctx.progBuildIntensity === "hard" ? 1.28 : 1);
    const progressiveBuildChance = ctx.progBuildMode && !ctx.startupWarmupActive
      ? ctx.clamp((0.16 + (Number(ctx.intensity) || 0) * 0.34 + (Number(ctx.deltaAbs) || 0) / 18) * progChanceMultiplier * (Number(ctx.aggressiveChanceMul) || 1), 0, 0.95)
      : 0;
    const shouldForceProgBuild = !ctx.startupWarmupActive && ctx.progBuildMode && ctx.isPhraseBoundary && (Number(ctx.cycleCounter) || 0) % 2 === 0;
    if (ctx.isPhraseBoundary && allowAction() && ctx.progBuildMode && (shouldForceProgBuild || Math.random() < progressiveBuildChance)) {
      ctx.triggerAutoComposerProgressiveBuild(Number(ctx.intensity) || 0, Number(ctx.limitedDelta) || 0);
      ctx.pushDebug?.("prog build");
      actions += 1;
    }

    if (ctx.isPhraseBoundary && allowAction() && ctx.canStyleChange && (Number(state.autoComposerStyleCooldownBars) || 0) <= 0 && Math.random() < (Number(ctx.styleChancePlanned) || 0)) {
      let pool = ctx.realBandMode
        ? (ctx.realStylePools[state.autoComposerGenre] || ctx.getAutoComposerStylePool())
        : ctx.getAutoComposerStylePool();
      if (ctx.fidelityLevel === "strict") {
        pool = ctx.getAutoDjStrictStylePool(state.autoComposerGenre, pool);
      }
      const styleKey = ctx.fidelityLevel === "strict"
        ? ctx.pickRandomEntry(pool, pool[0])
        : pool[Math.floor(Math.random() * pool.length)];
      if (styleKey) {
        // preserveUserMutes: el AutoDJ rota estilo SOLO; no debe vaciar los mutes/solos
        // que el usuario puso a mano (antes los borraba en cada cambio de estilo).
        ctx.applyStylePreset(styleKey, { preserveUserMutes: true, conservarTempo: true });   // el tempo es de la cara (2026-10-22)
        state.autoComposerStyleCooldownBars = Math.max(
          ctx.ultraStableMode ? 32 : 0,
          2 + Math.round(ctx.lerp(1, 6, 1 - (Number(ctx.intensity) || 0))) + Math.round((Number(ctx.stability) || 0) * 4),
        );
        state.autoComposerBarsSinceStyleChange = 0;
        ctx.pushDebug?.(`style ${styleKey}`);
      }
      actions += 1;
    }

    const expressiveActions = (!ctx.startupWarmupActive && allowAction())
      ? (ctx.applyAutoComposerExpressiveLayers(ctx.profile, (Number(ctx.intensity) || 0) * (0.55 + (Number(ctx.volatility) || 0) * 0.45)) || 0)
      : 0;
    if (expressiveActions > 0) ctx.pushDebug?.(`expressive ${expressiveActions}`);
    actions = Math.min(actionBudget, actions + expressiveActions);

    return {
      actions,
      autoComposerMutationCooldownCycles: mutationCooldown,
      autoComposerFillCooldownCycles: fillCooldown,
      autoComposerRandomCooldownCycles: randomCooldown,
    };
  }

  window.AutoDjDecisionEngine = Object.freeze({
    runPatternStyleDecisions,
  });
})();
