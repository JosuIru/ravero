/**
 * AUTO-MIGRATED: evolvePatterns (Fase 3)
 */
(function() {
  'use strict';

  function evolvePatterns() {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no evolucionar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return;
  
    // Intensidad base aumentada para más evolución
    const intensity = 0.12 + state.reactorX * 0.22;
    TRACKS.forEach((track) => {
      if (state.lockedTracks.has(track)) return;
      const laneBoost = track === "hihat" ? 1.55 : track === "kick" ? 0.95 : 1.25;
      state.patterns[track] = state.patterns[track].map((step, idx) => {
        const anchor = idx % 4 === 0 ? 0.5 : 1;
        if (Math.random() < intensity * laneBoost * anchor) return step ? 0 : 1;
        return step;
      });
      if (track === "kick") {
        [0, 4, 8, 12].forEach((idx) => {
          if (Math.random() < 0.65) state.patterns.kick[idx] = 1;
        });
      }
      // RESPETAR LAS FIRMAS DE GÉNERO: el reactor mutaba el secuenciador en vivo
      // (state.patterns — canal PARALELO a los clips: suena aunque silencies el
      // track del arrangement) ignorando AUTO_COMPOSER_GENRE_SIGNATURES — por eso
      // el clap prohibido de ingravidez volvía "de seguido". Cuarto escritor con
      // la misma verja: required→1, forbidden→0.
      const genreSignature = (window.AUTO_COMPOSER_GENRE_SIGNATURES || {})[String(state.autoComposerGenre || '').toLowerCase()];
      const trackSignature = genreSignature && genreSignature[track];
      if (trackSignature) {
        if (Array.isArray(trackSignature.required)) {
          for (const stepReq of trackSignature.required) {
            if (stepReq >= 0 && stepReq < state.patterns[track].length) state.patterns[track][stepReq] = 1;
          }
        }
        if (Array.isArray(trackSignature.forbidden)) {
          for (const stepForb of trackSignature.forbidden) {
            if (stepForb >= 0 && stepForb < state.patterns[track].length) state.patterns[track][stepForb] = 0;
          }
        }
      }
    });
    requestStepGridVisualRefresh();
    updateReactorInfo(`Evolve aplicado (cada ${state.reactorEvolveBars} bars).`);
  }

  window.evolvePatterns = evolvePatterns;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] evolvePatterns cargado');
})();
