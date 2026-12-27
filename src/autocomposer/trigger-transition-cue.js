/**
 * AUTO-MIGRATED: triggerAutoComposerTransitionCue (Fase 3)
 */
(function() {
  'use strict';

  function triggerAutoComposerTransitionCue(deltaBpm, intensity) {
    if (!state.autoComposerTransitionFxEnabled) return;
    const impact = clamp((Math.abs(deltaBpm) / 24) * (0.45 + intensity * 0.55), 0, 1);
    if (impact < 0.1) return;
    fillPatterns();
    const prevSceneSmooth = state.sceneRecallSmooth;
    const prevSceneMs = state.sceneTransitionMs;
    state.sceneRecallSmooth = true;
    state.sceneTransitionMs = Math.round(clamp(320 + impact * 1200, 300, 1700));
    performSceneRecall(getSceneSnapshot());
    state.sceneRecallSmooth = prevSceneSmooth;
    state.sceneTransitionMs = prevSceneMs;
  
    const delayPeak = clamp(state.returnDelayLevel + 0.08 + impact * 0.32, 0, 1);
    const reverbPeak = clamp(state.returnReverbLevel + 0.06 + impact * 0.34, 0, 1);
    const sidechainBase = clamp(Number(state.sidechainAmount ?? state.sidechain) || 0.52, 0, 1);
    const sidechainPeak = clamp(sidechainBase + 0.08 + impact * 0.16, 0, 0.82);
    const eqLowBase = clamp(Number(state.masterEqLow) || 0, -12, 12);
    const eqHighBase = clamp(Number(state.masterEqHigh) || 0, -12, 12);
    const eqLowDip = clamp(eqLowBase - (0.8 + impact * 1.6), -12, 12);
    const eqHighLift = clamp(eqHighBase + (0.8 + impact * 2.4), -12, 12);
    tweenAutomationToValue("returnDelayLevel", delayPeak, 0.18, "linear");
    tweenAutomationToValue("returnReverbLevel", reverbPeak, 0.22, "linear");
    tweenAutomationToValue("sidechain", sidechainPeak, 0.16, "linear");
    tweenAutomationToValue("masterEqLow", eqLowDip, 0.14, "smooth");
    tweenAutomationToValue("masterEqHigh", eqHighLift, 0.18, "smooth");
    applyAutoComposerTransitionEarCandy(impact);
    if (autoComposerTransitionFxTimerId) TimerRegistry.clear(autoComposerTransitionFxTimerId);
    autoComposerTransitionFxTimerId = TimerRegistry.setTimeout(() => {
      tweenAutomationToValue("returnDelayLevel", state.returnDelayLevel, 0.45, "smooth");
      tweenAutomationToValue("returnReverbLevel", state.returnReverbLevel, 0.55, "smooth");
      tweenAutomationToValue("sidechain", sidechainBase, 0.32, "smooth");
      tweenAutomationToValue("masterEqLow", eqLowBase, 0.32, "smooth");
      tweenAutomationToValue("masterEqHigh", eqHighBase, 0.4, "smooth");
      autoComposerTransitionFxTimerId = null;
    }, 420, "autocomposer");
  }

  window.triggerAutoComposerTransitionCue = triggerAutoComposerTransitionCue;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerAutoComposerTransitionCue cargado');
})();
