// Setters de presentación del workspace, migrados del monolito (lote 86): tema de UI,
// modo de vista y valor del control de calidad del visualizador. Escriben state y
// aplican/persisten el estado del workspace. Deps en src/: isValidUiTheme,
// applyWorkspaceUiState, saveWorkspaceUiState, saveUiThemePreference.
(function () {
  "use strict";

  // Cambia el tema de UI (si es válido), lo aplica y lo persiste. Con persist=false
  // se omite guardar la preferencia de tema (p.ej. al restaurar estado).
  function setUiTheme(theme, persist = true) {
    if (!isValidUiTheme(theme)) return;
    state.uiTheme = theme;
    applyWorkspaceUiState();
    saveWorkspaceUiState();
    if (persist) saveUiThemePreference();
  }

  // Cambia el modo de vista del workspace entre full/compact/steps.
  function setViewMode(mode) {
    if (!["full", "compact", "steps"].includes(mode)) return;
    state.viewMode = mode;
    applyWorkspaceUiState();
    saveWorkspaceUiState();
  }

  // Refleja el valor de calidad del visualizador en su control de la UI.
  function setVisualizerQualityUiValue(quality) {
    const qualityInput = document.getElementById("vizQuality");
    if (qualityInput) qualityInput.value = quality;
  }

  window.setUiTheme = setUiTheme;
  window.setViewMode = setViewMode;
  window.setVisualizerQualityUiValue = setVisualizerQualityUiValue;
})();
