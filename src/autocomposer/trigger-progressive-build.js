/**
 * AUTO-MIGRATED: triggerAutoComposerProgressiveBuild (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('trigger-progressive-build') : Math.random());

  function triggerAutoComposerProgressiveBuild(intensity, deltaBpm = 0) {
    const level = state.autoComposerProgBuildIntensity === "soft"
      ? 0.8
      : (state.autoComposerProgBuildIntensity === "hard" ? 1.24 : 1);
    const impact = clamp((0.4 + intensity * 0.6 + Math.abs(deltaBpm) / 18) * level, 0.3, 1);
    const baseDelay = state.returnDelayLevel;
    const baseReverb = state.returnReverbLevel;
    const baseSidechain = state.sidechain;
    const delayPeak = clamp(baseDelay + 0.12 + impact * 0.22, 0, 1);
    const reverbPeak = clamp(baseReverb + 0.1 + impact * 0.24, 0, 1);
    const sidechainPeak = clamp(baseSidechain + 0.12 + impact * 0.2, 0, 1);
  
    fillPatterns();
    if (tiradaDelCompas() < (state.autoComposerProgBuildIntensity === "hard" ? 0.72 : 0.5)) mutatePatterns();
    state.sidechain = sidechainPeak;
    const sidechainInput = document.getElementById("sidechain");
    if (sidechainInput) sidechainInput.value = String(state.sidechain);
    tweenAutomationToValue("returnDelayLevel", delayPeak, 0.26, "smooth");
    tweenAutomationToValue("returnReverbLevel", reverbPeak, 0.3, "smooth");
    setAutoComposerBuildIndicator("build");
    if (autoComposerBuildIndicatorDropTimerId) TimerRegistry.clear(autoComposerBuildIndicatorDropTimerId);
    if (autoComposerBuildIndicatorTimerId) TimerRegistry.clear(autoComposerBuildIndicatorTimerId);
  
    if (autoComposerProgBuildTimerId) TimerRegistry.clear(autoComposerProgBuildTimerId);
    const releaseMs = state.autoComposerProgBuildIntensity === "hard" ? 680 : (state.autoComposerProgBuildIntensity === "soft" ? 480 : 560);
    const dropDelayMs = Math.max(140, Math.round(releaseMs * 0.42));
    autoComposerBuildIndicatorDropTimerId = TimerRegistry.setTimeout(() => {
      setAutoComposerBuildIndicator("drop");
      autoComposerBuildIndicatorDropTimerId = null;
    }, dropDelayMs, "autocomposer");
    autoComposerBuildIndicatorTimerId = TimerRegistry.setTimeout(() => {
      setAutoComposerBuildIndicator("idle");
      autoComposerBuildIndicatorTimerId = null;
    }, releaseMs + 420, "autocomposer");
    autoComposerProgBuildTimerId = TimerRegistry.setTimeout(() => {
      state.sidechain = baseSidechain;
      if (sidechainInput) sidechainInput.value = String(state.sidechain);
      tweenAutomationToValue("returnDelayLevel", baseDelay, 0.48, "smooth");
      tweenAutomationToValue("returnReverbLevel", baseReverb, 0.55, "smooth");
      autoComposerProgBuildTimerId = null;
    }, releaseMs, "autocomposer");
  }

  window.triggerAutoComposerProgressiveBuild = triggerAutoComposerProgressiveBuild;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerAutoComposerProgressiveBuild cargado');
})();
