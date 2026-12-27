/**
 * AUTO-COMPOSER — Song Arrangement Humanize (Fase 1) · app.js:27931
 * Edita patrones y probabilidad por seccion/boundary para estructurar el arreglo.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-song-arrangement-humanize') : Math.random());

  function applyAutoComposerSongArrangementHumanize(genreKey, sectionName, intensity, isPhraseBoundary, context = {}) {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');

    if (!isPhraseBoundary || !REAL_BAND_GENRES.has(genreKey)) return 0;
    const section = String(sectionName || '').toLowerCase();
    const sectionKey = getSectionKey(sectionName);
    const barNumber = Math.max(1, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS) + 1);
    const isBar4 = barNumber % 4 === 0;
    const isBar8 = barNumber % 8 === 0;
    const isBar16 = barNumber % 16 === 0;
    const editTrack = (track, updater) => {
      if (state.lockedTracks?.has(track)) return 0;
      const pattern = state.patterns?.[track];
      if (!Array.isArray(pattern) || pattern.length !== STEPS) return 0;
      let changed = 0;
      for (let step = 0; step < STEPS; step += 1) {
        const next = updater(step, Number(pattern[step]) === 1 ? 1 : 0);
        const safeNext = next ? 1 : 0;
        if (pattern[step] !== safeNext) {
          pattern[step] = safeNext;
          changed += 1;
        }
      }
      return changed;
    };
    let edits = 0;

    const isIntro = section.includes('intro');
    const isOutro = section.includes('outro');
    const isBreak = sectionKey === 'break';
    const isBuild = sectionKey === 'build';
    const isDrop = sectionKey === 'drop';
    const isSectionStart = Boolean(context.isSectionStart);
    const isSectionEnd = Boolean(context.isSectionEnd);

    if (isIntro || isOutro || isBreak) {
      edits += editTrack('hihat', (step, current) => (step % 2 === 1 ? 0 : current));
      edits += editTrack('clap', (step, current) => (step % 8 === 4 ? current : 0));
      edits += editTrack('kick', (step, current) => (step % 4 === 0 ? current : (tiradaDelCompas() < 0.2 ? 1 : 0)));
    } else if (isBuild) {
      edits += editTrack('hihat', (step, current) => (step >= 8 ? 1 : current));
      edits += editTrack('snare', (step, current) => (step >= 12 && step % 2 === 0 ? 1 : current));
    } else if (isDrop) {
      edits += editTrack('kick', (step, current) => {
        if (step % 4 === 0) return 1;
        if (genreKey === 'punk' || genreKey === 'rock') return step % 2 === 0 ? Math.max(current, 1) : current;
        return current;
      });
      edits += editTrack('snare', (step, current) => (step % 4 === 2 ? 1 : current));
      edits += editTrack('clap', (step, current) => (step % 8 === 4 || step % 8 === 6 ? Math.max(current, 1) : current));
    }

    if (isSectionStart && !isIntro) {
      edits += editTrack('kick', (step, current) => (step === 0 || step === 8 ? Math.max(current, 1) : current));
      edits += editTrack('snare', (step, current) => (step === 4 || step === 12 ? Math.max(current, 1) : current));
    }
    if (isSectionEnd && !isOutro) {
      edits += editTrack('snare', (step, current) => (step >= 14 ? 1 : current));
      edits += editTrack('hihat', (step, current) => (step >= 12 ? 1 : current));
    }

    if (isBar16) {
      edits += editTrack('snare', (step, current) => (step >= 12 ? 1 : current));
      edits += editTrack('hihat', (step, current) => (step >= 8 ? 1 : current));
      edits += editTrack('kick', (step, current) => (step % 4 === 0 || step === 14 ? 1 : current));
    } else if (isBar8) {
      edits += editTrack('snare', (step, current) => (step === 14 || step === 15 ? 1 : current));
      edits += editTrack('kick', (step, current) => (step === 12 || step === 14 ? Math.max(current, 1) : current));
    } else if (isBar4) {
      edits += editTrack('hihat', (step, current) => (step >= 12 ? 1 : current));
      edits += editTrack('snare', (step, current) => (step === 14 ? 1 : current));
    }

    const prob = state.channelProbability || {};
    if (isIntro || isOutro || isBreak) {
      prob.hihat = clamp((Number(prob.hihat) || 1) * 0.88, 0.55, 1);
      prob.clap = clamp((Number(prob.clap) || 1) * 0.86, 0.45, 1);
    } else if (isBuild) {
      prob.hihat = clamp((Number(prob.hihat) || 1) * 1.06, 0.6, 1);
      prob.snare = clamp((Number(prob.snare) || 1) * 1.05, 0.6, 1);
    } else if (isDrop) {
      prob.kick = clamp((Number(prob.kick) || 1) * 1.05, 0.7, 1);
      prob.snare = clamp((Number(prob.snare) || 1) * 1.03, 0.6, 1);
    } else {
      const neutralPull = 0.2 + clamp(Number(intensity) || 0, 0, 1) * 0.1;
      prob.kick = clamp(lerp(Number(prob.kick) || 1, 1, neutralPull), 0.6, 1);
      prob.snare = clamp(lerp(Number(prob.snare) || 1, 1, neutralPull), 0.6, 1);
      prob.hihat = clamp(lerp(Number(prob.hihat) || 1, 1, neutralPull), 0.55, 1);
      prob.clap = clamp(lerp(Number(prob.clap) || 1, 1, neutralPull), 0.45, 1);
    }
    state.channelProbability = prob;

    if (edits > 0 && typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    return edits > 0 ? 1 : 0;
  }

  window.applyAutoComposerSongArrangementHumanize = applyAutoComposerSongArrangementHumanize;
  console.log('[AutoComposer.ApplySongArrangementHumanize] Modulo cargado');
})();
