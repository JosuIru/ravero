/**
 * AUTO-COMPOSER — Transition Ear Candy (Fase 1) · app.js:28954
 * Inserta un clip de fill (hihat/clap/snare) en el arrangement al entrar a una nueva seccion.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-transition-ear-candy') : Math.random());

  function applyAutoComposerTransitionEarCandy(impact = 0.4) {
    const state = window.state || {};
    const arrangementState = window.arrangementState;
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    if (!arrangementState || !arrangementState.enabled || !Array.isArray(arrangementState.clips)) return 0;
    const fillTrackPool = ['hihat', 'clap', 'snare'].filter((trackId) => Array.isArray(state.patternBank?.[trackId])
      && arrangementState.tracks?.some((track) => String(track?.id) === trackId));
    if (!fillTrackPool.length) return 0;

    const canPlace = window.canPlaceAutoDjArrangementClip;
    const buildVariant = window.buildAutoDjArrangementPatternVariant;
    const createClip = window.createArrangementClip;
    const isDrumLike = window.isDrumLikeInstrument || (() => false);
    const inferCategory = window.inferClipInstrumentCategory || (() => '');
    const insertClip = window.arrangementInsertClip;
    const syncTrackInstrument = window.syncArrangementTrackInstrumentState || (() => {});
    const updateUI = window.updateArrangementUI || (() => {});
    const saveStorage = window.saveArrangementToStorage || (() => {});
    const savePatternBank = window.savePatternBankToStorage || (() => {});

    if (typeof canPlace !== 'function' || typeof buildVariant !== 'function'
      || typeof createClip !== 'function' || typeof insertClip !== 'function') {
      return 0;
    }

    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const startBar = Math.max(0, currentBar + 1);
    const fillTrack = fillTrackPool[Math.floor(tiradaDelCompas() * fillTrackPool.length)];
    if (!canPlace(fillTrack, startBar, 1, null)) return 0;
    const basePatternId = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[fillTrack]) || 0));
    const fillPatternId = buildVariant(fillTrack, basePatternId, clamp(impact, 0.25, 1));
    const clip = createClip(fillTrack, fillPatternId, startBar, 1);
    const channelInstrument = String(state.channels?.[fillTrack]?.instrument || '').trim();
    const fillTrackIsDrum = isDrumLike(fillTrack, fillTrack);
    const channelInstrumentIsMelodic = channelInstrument && !isDrumLike(channelInstrument, '');
    clip.instrument = (fillTrackIsDrum && channelInstrumentIsMelodic) ? '' : channelInstrument;
    clip.instrumentCategory = inferCategory(fillTrack, clip.instrument);
    insertClip(clip, { trackId: fillTrack || null });
    syncTrackInstrument();
    updateUI();
    saveStorage();
    if (fillPatternId !== basePatternId) savePatternBank();
    return 1;
  }

  window.applyAutoComposerTransitionEarCandy = applyAutoComposerTransitionEarCandy;
  console.log('[AutoComposer.ApplyTransitionEarCandy] Modulo cargado');
})();
