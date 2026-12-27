(function () {
  "use strict";

  function computeActionBudgetAndChances(ctx) {
    const clamp = ctx.clamp;
    const isMobileDevice = Boolean(ctx.isMobileDevice);
    const startupWarmupActive = Boolean(ctx.startupWarmupActive);
    const mobileRecoveryMode = Boolean(ctx.mobileRecoveryMode);
    const mobileTempoFreeze = Boolean(ctx.mobileTempoFreeze);
    const globalAudioStress = Boolean(ctx.globalAudioStress);
    const ultraStableMode = Boolean(ctx.ultraStableMode);
    const isPhraseBoundary = Boolean(ctx.isPhraseBoundary);
    const baseActionBudget = Number(ctx.baseActionBudget) || 1;
    const behaviorActionMul = Number(ctx.behaviorActionMul) || 1;
    const fidelityActionMul = Number(ctx.fidelityActionMul) || 1;
    const behaviorMode = String(ctx.behaviorMode || "club");
    const highPressure = Boolean(ctx.highPressure);
    const realBandMode = Boolean(ctx.realBandMode);
    const songFormActionCap = Number(ctx.songFormActionCap) || 1;
    const autoDjSessionStressCycles = Number(ctx.autoDjSessionStressCycles) || 0;
    const infiniteMelodyMode = Boolean(ctx.infiniteMelodyMode);
    const profile = ctx.profile || {};
    const intensity = Number(ctx.intensity) || 0;
    const volatility = Number(ctx.volatility) || 0;
    const behavior = ctx.behavior || {};
    const fidelity = ctx.fidelity || {};
    const planner = ctx.planner || {};

    const tunedBaseActionBudget = Math.max(1, Math.min(isMobileDevice ? 3 : 5, Math.round(baseActionBudget * behaviorActionMul * fidelityActionMul)));
    const guardedBaseBudget = (startupWarmupActive || mobileRecoveryMode || mobileTempoFreeze || globalAudioStress) ? 1 : tunedBaseActionBudget;
    const rawActionBudget = ultraStableMode
      ? (isPhraseBoundary ? 1 : 0)
      : (isPhraseBoundary ? guardedBaseBudget : Math.max((startupWarmupActive || mobileTempoFreeze || globalAudioStress) ? 0 : 1, Math.min(isMobileDevice ? 1 : 2, guardedBaseBudget - 1)));
    const aggressiveMode = behaviorMode === "aggressive";
    const stressLevel = clamp(autoDjSessionStressCycles / 10, 0, 1);
    const aggressivePhraseCap = aggressiveMode ? (isMobileDevice ? 1 : (highPressure ? 1 : 2)) : rawActionBudget;
    const fidelityActionCap = Math.max(1, Math.round((realBandMode ? songFormActionCap : aggressivePhraseCap) * fidelityActionMul));
    const actionBudget = Math.max(0, Math.min(rawActionBudget, realBandMode ? Math.min(aggressivePhraseCap, fidelityActionCap) : fidelityActionCap));

    const infiniteFactor = infiniteMelodyMode ? 0 : 1;
    const recoveryChanceMul = startupWarmupActive ? 0.2 : ((mobileRecoveryMode || mobileTempoFreeze || globalAudioStress) ? 0.24 : 1);
    const aggressiveChanceMul = aggressiveMode
      ? clamp(0.86 - stressLevel * 0.42 - (highPressure ? 0.14 : 0), 0.3, 1)
      : 1;

    const mutateChanceBase = ((profile.mutateBase ?? 0.32) + intensity * 0.34) * (0.4 + volatility * 0.6) * infiniteFactor * (Number(behavior.mutateMul) || 1) * recoveryChanceMul * aggressiveChanceMul;
    const fillChanceBase = ((profile.fillBase ?? 0.22) + intensity * 0.24) * (0.35 + volatility * 0.65) * infiniteFactor * (Number(behavior.fillMul) || 1) * recoveryChanceMul * aggressiveChanceMul;
    const randomTrackChanceBase = ((profile.randomTrackBase ?? 0.22) + intensity * 0.28) * (0.3 + volatility * 0.7) * infiniteFactor * (Number(behavior.randomMul) || 1) * recoveryChanceMul * aggressiveChanceMul;
    const styleChanceBase = ((profile.styleBase ?? 0.24) + intensity * 0.18) * (0.25 + volatility * 0.75) * infiniteFactor * (startupWarmupActive ? 0 : 1) * aggressiveChanceMul;
    const instrumentChanceBase = ((profile.instrumentBase ?? 0.48) + intensity * 0.22) * (0.65 + volatility * 0.35) * (startupWarmupActive ? 0.2 : 1) * aggressiveChanceMul;

    const mutateChance = (realBandMode ? mutateChanceBase * 0.18 * (Number(ctx.songFormMutateMul) || 1) : mutateChanceBase) * (Number(fidelity.mutateMul) || 1);
    const fillChance = (realBandMode ? fillChanceBase * 0.58 * (Number(ctx.songFormFillMul) || 1) : fillChanceBase) * (Number(fidelity.fillMul) || 1);
    const randomTrackChance = (realBandMode ? randomTrackChanceBase * 0.08 * (Number(ctx.songFormRandomMul) || 1) : randomTrackChanceBase) * (Number(fidelity.randomMul) || 1);
    const styleChance = (realBandMode ? styleChanceBase * 0.4 * (Number(ctx.songFormStyleMul) || 1) : styleChanceBase) * (Number(fidelity.styleMul) || 1);
    const instrumentChance = (realBandMode ? instrumentChanceBase * 0.7 * (Number(ctx.songFormInstrumentMul) || 1) : instrumentChanceBase) * (Number(fidelity.instrumentMul) || 1);

    const mutateChancePlanned = clamp(mutateChance * (Number(planner.mutateMul) || 1), 0, 0.98);
    const fillChancePlanned = clamp(fillChance * (Number(planner.fillMul) || 1), 0, 0.98);
    const randomTrackChancePlanned = clamp(randomTrackChance * (Number(planner.randomMul) || 1), 0, 0.98);
    const styleChancePlanned = clamp(styleChance * (Number(planner.styleMul) || 1), 0, 0.98);
    const instrumentChancePlanned = clamp(instrumentChance * (Number(planner.instrumentMul) || 1), 0, 0.98);
    const batchPatternRefresh = isMobileDevice || highPressure;

    return {
      tunedBaseActionBudget,
      guardedBaseBudget,
      rawActionBudget,
      aggressiveMode,
      stressLevel,
      aggressivePhraseCap,
      fidelityActionCap,
      actionBudget,
      recoveryChanceMul,
      aggressiveChanceMul,
      mutateChancePlanned,
      fillChancePlanned,
      randomTrackChancePlanned,
      styleChancePlanned,
      instrumentChancePlanned,
      batchPatternRefresh,
    };
  }

  window.AutoDjActionBudget = Object.freeze({
    computeActionBudgetAndChances,
  });
})();
