// Controles de rendimiento/pausa del visualizador migrados del monolito (lote 72).
// Deciden si el bucle de render debe correr ahora, lo pausan/reanudan y ajustan la
// calidad según el perfil de rendimiento. Solo dependen de globals (state,
// visualizerState, IS_MOBILE_DEVICE) y de otras funciones globales ya disponibles.
(function () {
  "use strict";

  // ¿Procede pintar un frame del visualizador en este instante?
  // Evita gastar CPU cuando el panel está oculto, minimizado o pausado, y en móvil
  // solo deja correr el visualizador si es el panel enfocado.
  function shouldRunVisualizerNow() {
    if (!globalThis.visualizerState) return false;
    if (document.hidden) return false;
    if (visualizerState.paused) return false;
    if (state.panelMinimized?.has?.("visualizer")) return false;
    if (!isPanelUiSurfaceVisible("visualizer")) return false;
    if (IS_MOBILE_DEVICE && state.focusedPanel !== "visualizer") return false;
    return true;
  }

  // Pausa o reanuda el visualizador; al reanudar reinicia el reloj de frames y
  // vuelve a inicializarlo, refrescando los controles del panel en el workspace.
  function setVisualizerPaused(paused) {
    const visualizerStateRef =
      globalThis.visualizerState && typeof globalThis.visualizerState === "object" ? globalThis.visualizerState : null;
    if (!visualizerStateRef) return;
    visualizerStateRef.paused = Boolean(paused);
    if (visualizerStateRef.paused) {
      stopVisualizerLoop();
    } else {
      visualizerStateRef.lastFrameAt = 0;
      initVisualizer();
    }
    refreshWorkspacePanelControls();
  }

  // Cambia la calidad del visualizador según el perfil de rendimiento activo.
  // Devuelve true solo si hubo cambio real (para que el llamante sepa si actuó).
  function setPerfVisualizerQuality(nextQuality) {
    const perfVisualizerState = getPerfVisualizerState();
    if (!perfVisualizerState) return false;
    if (perfVisualizerState.quality === nextQuality) return false;
    if (typeof applyVisualizerQuality === "function") applyVisualizerQuality(nextQuality);
    else perfVisualizerState.quality = nextQuality;
    setVisualizerQualityUiValue(nextQuality);
    return true;
  }

  window.shouldRunVisualizerNow = shouldRunVisualizerNow;
  window.setVisualizerPaused = setVisualizerPaused;
  window.setPerfVisualizerQuality = setPerfVisualizerQuality;
})();
