// Selección del modo de timing de audio (auto/eco/…), migrada del monolito (lote 88).
// Valida el modo, lo escribe en el let global audioTimingMode (declarado en app.js y
// ya leído bare por varios módulos de src/: la escritura cruzada del binding global
// funciona), reaplica el perfil de timing del transporte y refresca los botones.
// Deps en src/: isValidAudioTimingMode, applyTransportTimingProfile,
// refreshWorkspaceButtons, saveWorkspaceUiState.
(function () {
  "use strict";

  function setAudioTimingMode(nextMode, options = {}) {
    const { save = false } = options;
    const mode = String(nextMode || "auto");
    audioTimingMode = isValidAudioTimingMode(mode) ? mode : "auto";
    applyTransportTimingProfile(performanceProfile, { force: true });
    refreshWorkspaceButtons();
    if (save) saveWorkspaceUiState();
  }

  window.setAudioTimingMode = setAudioTimingMode;
})();
