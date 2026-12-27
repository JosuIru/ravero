/**
 * AUTO-COMPOSER — Hook Automation (Fase 1) · app.js:27918
 * Calcula y suaviza autoComposerHookAmount por genero/seccion/energia.
 */
(function() {
  'use strict';

  const HOOK_BASE_BY_GENRE = {
    rock: 0.68,    hardrock: 0.70,
    funkrock: 0.66,
    grunge: 0.62,
    punk: 0.74,
    reggae: 0.6,
    ska: 0.64,
    pop: 0.72,
    reggaeton: 0.78,
    afrobeats: 0.7,
    metal: 0.62,
    synthwave: 0.74,
    drill: 0.66,
  };

  function applyAutoComposerHookAutomation(genreKey, arrangementCtx, intensity, options = {}) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);

    const sectionName = arrangementCtx?.section?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);
    const energy = getEnergy01();
    const stability = clamp(Number(state.autoComposerStability) || 0.72, 0, 1);
    const phraseBoundary = Boolean(options.isPhraseBoundary);
    const startupWarmup = Boolean(options.startupWarmupActive);
    const recovery = Boolean(options.mobileRecoveryMode || options.effectiveStableSoundLock);
    const sectionAdjust = sectionKey === 'chorus'
      ? 0.12
      : (sectionKey === 'drop'
        ? 0.14
        : (sectionKey === 'build'
          ? 0.08
          : (sectionKey === 'bridge' || sectionKey === 'break' ? -0.08 : 0)));
    const base = Number(HOOK_BASE_BY_GENRE[genreKey] ?? 0.66);
    const intensityAdj = clamp(Number(intensity) || 0, 0, 1) * 0.14;
    const energyAdj = (energy - 0.5) * 0.18;
    const stabilityAdj = -stability * 0.08;
    const recoveryAdj = recovery ? -0.14 : 0;
    const warmupAdj = startupWarmup ? -0.22 : 0;
    const target = clamp(base + sectionAdjust + intensityAdj + energyAdj + stabilityAdj + recoveryAdj + warmupAdj, 0.12, 0.95);
    const current = clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1);
    const smooth = phraseBoundary ? 0.42 : 0.16;
    const next = clamp(lerp(current, target, smooth), 0, 1);
    if (Math.abs(next - current) < 0.003) return 0;
    state.autoComposerHookAmount = next;
    const hookInput = document.getElementById('autoComposerHookAmount');
    if (hookInput) hookInput.value = String(next);
    return 1;
  }

  window.applyAutoComposerHookAutomation = applyAutoComposerHookAutomation;
  console.log('[AutoComposer.ApplyHookAutomation] Modulo cargado');
})();
