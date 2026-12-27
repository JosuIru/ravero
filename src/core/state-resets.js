// Resets de fragmentos de state, migrados del monolito app.js (lote 106).
// resetPatterns restaura los patrones por defecto del beat sequencer (respetando pistas
// bloqueadas); resetAutoComposerDrumFillAccent limpia el acento de relleno de batería del
// autocomposer. Deps globales: TRACKS, defaultPatterns y requestStepGridVisualRefresh
// (en window), además de state.
(function () {
  "use strict";

  // Restaura cada pista no bloqueada a su patrón por defecto y refresca la rejilla.
  function resetPatterns() {
    TRACKS.forEach((track) => {
      if (state.lockedTracks.has(track)) return;
      state.patterns[track] = [...defaultPatterns[track]];
    });
    requestStepGridVisualRefresh();
  }

  // Limpia el acento de relleno de batería del autocomposer y su contador de compases.
  function resetAutoComposerDrumFillAccent() {
    state.autoComposerDrumFillAccent = { kick: null, snare: null, hihat: null, clap: null };
    state.autoComposerDrumFillAccentBarsLeft = 0;
  }

  window.resetPatterns = resetPatterns;
  window.resetAutoComposerDrumFillAccent = resetAutoComposerDrumFillAccent;
})();
