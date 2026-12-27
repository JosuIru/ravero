/**
 * AUTO-COMPOSER — Chorus Cadence (Fase 1) · app.js:27964
 * Inyecta una cadencia ascendente en los ultimos 4 steps del clip del lead al entrar a chorus/drop.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-chorus-cadence') : Math.random());

  function applyAutoComposerChorusCadence(genreKey, arrangementCtx, intensity, isPhraseBoundary) {
    if (!isPhraseBoundary) return 0;

    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const CADENCE_GENRES = window.AUTO_COMPOSER_CHORUS_CADENCE_GENRES || new Set();
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 4, 5, 7, 9, 11]);
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);

    if (!CADENCE_GENRES.has(genreKey)) return 0;
    const sectionName = arrangementCtx?.section?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);
    if (!['chorus', 'drop', 'build'].includes(sectionKey) && !String(sectionName).toLowerCase().includes('pre-chorus')) return 0;
    if (state.lockedTracks?.has('bass')) return 0;
    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) return 0;

    const barsLeft = Math.max(1, Number(arrangementCtx?.barsLeftInSection) || 1);
    const root = Math.max(28, Math.min(72, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
    const scale = buildScaleSteps(state.autoComposerScale);
    const energy = getEnergy01();
    const chance = clamp(0.36 + Number(intensity || 0) * 0.34 + energy * 0.18 + (barsLeft <= 2 ? 0.18 : 0), 0.2, 0.95);
    if (tiradaDelCompas() > chance) return 0;

    const leadOffsets = sectionKey === 'build'
      ? [4, 7, 9, 12]
      : (sectionKey === 'drop' ? [0, 5, 7, 12] : [2, 5, 7, 12]);
    const cadenceNotes = leadOffsets.map((offset) => {
      const degree = Math.max(0, Math.min(scale.length - 1, Math.floor(offset / 2)));
      const semitone = scale[degree] ?? offset;
      return Math.max(24, Math.min(96, root + semitone));
    });
    const targetSteps = [12, 13, 14, 15];
    targetSteps.forEach((step, idx) => {
      state.clipNotes[step] = { midi: cadenceNotes[idx] };
    });
    state.autoComposerLastMidi = cadenceNotes[cadenceNotes.length - 1];
    state.clipEnabled = true;
    state.autoComposerBassTurnaroundBarsLeft = Math.max(2, Number(state.autoComposerBassTurnaroundBarsLeft) || 0);
    if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    if (typeof window.refreshClipButtons === 'function') window.refreshClipButtons();
    if (typeof window.updateClipStatus === 'function') window.updateClipStatus();
    return 1;
  }

  window.applyAutoComposerChorusCadence = applyAutoComposerChorusCadence;
  console.log('[AutoComposer.ApplyChorusCadence] Modulo cargado');
})();
