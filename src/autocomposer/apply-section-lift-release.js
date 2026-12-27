/**
 * AUTO-COMPOSER — Section Lift/Release (Fase 1) · app.js:9181
 * Maquina de estados para lift (build previo a drop) y release (entrada a drop).
 */
(function() {
  'use strict';

  function applyAutoComposerSectionLiftRelease(arrangementCtx, options = {}) {
    const state = window.state || {};
    const audioCtx = window.audioCtx;
    if (!state.autoComposerEnabled || !state.playing || !audioCtx || !arrangementCtx?.section) return 0;

    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const nudgeRangeValueWithInput = window.nudgeRangeValueWithInput || (() => false);

    const isPhraseBoundary = Boolean(options.isPhraseBoundary);
    const startupWarmupActive = Boolean(options.startupWarmupActive);
    if (startupWarmupActive) return 0;

    const plan = arrangementCtx.plan;
    const sectionKey = getSectionKey(arrangementCtx.section?.name || 'loop');
    const sectionCount = Array.isArray(plan?.sections) ? plan.sections.length : 0;
    const nextSection = sectionCount > 0
      ? plan.sections[(Math.max(0, Number(arrangementCtx.sectionIndex) || 0) + 1) % sectionCount]
      : null;
    const nextKey = getSectionKey(nextSection?.name || 'loop');

    const barsLeft = Math.max(1, Number(arrangementCtx.barsLeftInSection) || 1);
    const enteringDrop = sectionKey === 'drop' && arrangementCtx.isSectionStart;
    const shouldLift = barsLeft <= 2 && nextKey === 'drop' && (sectionKey === 'build' || sectionKey === 'verse' || sectionKey === 'loop');
    const shouldRelease = enteringDrop;

    if (shouldLift && (state.autoComposerSectionLiftMode === 'idle' || state.autoComposerSectionLiftMode === 'recover')) {
      state.autoComposerSectionLiftMode = 'lift';
      state.autoComposerSectionLiftBarsLeft = 0;
      state.autoComposerSectionLiftBase = {
        eqMid: Number(state.masterEqMid) || 0,
        eqHigh: Number(state.masterEqHigh) || 0,
        reverb: clamp(Number(state.returnReverbLevel) || 0.32, 0, 1),
        delay: clamp(Number(state.returnDelayLevel) || 0.26, 0, 1),
        comp: clamp(Number(state.masterComp) || 0.52, 0, 1),
      };
    }

    if (shouldRelease) {
      if (!state.autoComposerSectionLiftBase || typeof state.autoComposerSectionLiftBase !== 'object') {
        state.autoComposerSectionLiftBase = {
          eqMid: Number(state.masterEqMid) || 0,
          eqHigh: Number(state.masterEqHigh) || 0,
          reverb: clamp(Number(state.returnReverbLevel) || 0.32, 0, 1),
          delay: clamp(Number(state.returnDelayLevel) || 0.26, 0, 1),
          comp: clamp(Number(state.masterComp) || 0.52, 0, 1),
        };
      }
      state.autoComposerSectionLiftMode = 'release';
      state.autoComposerSectionLiftBarsLeft = 2;
    }

    const base = state.autoComposerSectionLiftBase;
    if (!base || typeof base !== 'object') return 0;
    let actions = 0;
    // EN BANDA, EL ESPACIO ES DEL AUTOMIX (2026-11-21). Este lift sube reverb y delay antes del drop y los seca al
    // entrar: es el gesto del club. En banda el estribillo cuenta como drop, así que secaba justo lo que
    // apply-section-automix.js (ESPACIO_DE_BANDA) abre — dos dueños del mismo fader. En banda aquí solo el EQ y la
    // compresión; reverb y delay los decide la tabla de espacio de banda.
    const espacioDelAutomix = typeof window.getGenreFamily === 'function' && window.getGenreFamily(state.autoComposerGenre) === 'band';
    const empujarEspacio = (id, objetivo, paso) => !espacioDelAutomix && nudgeRangeValueWithInput(id, objetivo, paso);

    if (state.autoComposerSectionLiftMode === 'lift') {
      if (nudgeRangeValueWithInput('masterEqHigh', clamp(Number(base.eqHigh) + 2.2, -12, 6.5), 0.32)) actions += 1;
      if (nudgeRangeValueWithInput('masterEqMid', clamp(Number(base.eqMid) + 0.9, -12, 6), 0.24)) actions += 1;
      if (empujarEspacio('returnReverbLevel', clamp(Number(base.reverb) + 0.09, 0.08, 0.58), 0.02)) actions += 1;
      if (empujarEspacio('returnDelayLevel', clamp(Number(base.delay) + 0.07, 0.06, 0.5), 0.018)) actions += 1;
      if (nudgeRangeValueWithInput('masterComp', clamp(Number(base.comp) + 0.03, 0.28, 0.76), 0.012)) actions += 1;
      return actions;
    }

    if (state.autoComposerSectionLiftMode === 'release') {
      if (nudgeRangeValueWithInput('masterEqHigh', clamp(Number(base.eqHigh) + 0.35, -12, 5), 0.4)) actions += 1;
      if (nudgeRangeValueWithInput('masterEqMid', clamp(Number(base.eqMid) - 0.2, -12, 6), 0.26)) actions += 1;
      if (empujarEspacio('returnReverbLevel', clamp(Number(base.reverb) - 0.07, 0.08, 0.52), 0.028)) actions += 1;
      if (empujarEspacio('returnDelayLevel', clamp(Number(base.delay) - 0.05, 0.05, 0.45), 0.024)) actions += 1;
      if (nudgeRangeValueWithInput('masterComp', clamp(Number(base.comp) + 0.06, 0.28, 0.78), 0.016)) actions += 1;
      if (isPhraseBoundary) {
        state.autoComposerSectionLiftBarsLeft = Math.max(0, Number(state.autoComposerSectionLiftBarsLeft) - 1);
        if (state.autoComposerSectionLiftBarsLeft <= 0) state.autoComposerSectionLiftMode = 'recover';
      }
      return actions;
    }

    if (state.autoComposerSectionLiftMode === 'recover') {
      if (nudgeRangeValueWithInput('masterEqHigh', clamp(Number(base.eqHigh), -12, 12), 0.22)) actions += 1;
      if (nudgeRangeValueWithInput('masterEqMid', clamp(Number(base.eqMid), -12, 12), 0.2)) actions += 1;
      if (empujarEspacio('returnReverbLevel', clamp(Number(base.reverb), 0, 1), 0.016)) actions += 1;
      if (empujarEspacio('returnDelayLevel', clamp(Number(base.delay), 0, 1), 0.014)) actions += 1;
      if (nudgeRangeValueWithInput('masterComp', clamp(Number(base.comp), 0, 1), 0.01)) actions += 1;
      if (actions === 0) {
        state.autoComposerSectionLiftMode = 'idle';
        state.autoComposerSectionLiftBarsLeft = 0;
        state.autoComposerSectionLiftBase = null;
      }
    }
    return actions;
  }

  window.applyAutoComposerSectionLiftRelease = applyAutoComposerSectionLiftRelease;
  console.log('[AutoComposer.ApplySectionLiftRelease] Modulo cargado');
})();
