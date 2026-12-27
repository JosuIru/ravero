// Helpers de estado de rendimiento (visualizer/webcam, umbral de riesgo, política de fase).
// Migrados del monolito app.js (lote 34). Deps globales: globalThis.visualizerState,
// globalThis.webcamTrackingState, performanceManualMode, IS_MOBILE_DEVICE. Consumidos por src/.
(function () {
  "use strict";

  // Estado del visualizer (o null si no es un objeto).
  function getPerfVisualizerState() {
    const v = globalThis.visualizerState;
    return v && typeof v === "object" ? v : null;
  }

  // Estado del tracking por webcam (o null si no es un objeto).
  function getPerfWebcamState() {
    const w = globalThis.webcamTrackingState;
    return w && typeof w === "object" ? w : null;
  }

  // Umbral de lag (ms) para snapshot de riesgo, ajustado por modo/FPS/lag/salud de audio.
  function getRiskSnapshotLagThreshold(fps, lagAvg, audioHealth, mode = performanceManualMode) {
    let threshold = IS_MOBILE_DEVICE ? 92 : 66;
    if (mode === "quality") threshold -= IS_MOBILE_DEVICE ? 8 : 6;
    else if (mode === "cpu") threshold += IS_MOBILE_DEVICE ? 10 : 8;
    if ((Number(fps) || 0) < (IS_MOBILE_DEVICE ? 24 : 38)) threshold -= IS_MOBILE_DEVICE ? 6 : 5;
    if ((Number(lagAvg) || 0) > (IS_MOBILE_DEVICE ? 46 : 34)) threshold -= IS_MOBILE_DEVICE ? 8 : 7;
    if (audioHealth === "load") threshold -= 6;
    const min = IS_MOBILE_DEVICE ? 62 : 46;
    const max = IS_MOBILE_DEVICE ? 125 : 95;
    return Math.max(min, Math.min(max, Math.round(threshold)));
  }

  // Política de qué permite cada fase del ciclo AutoDJ (hooks/themes/texture) según el stagger.
  function computeAutoDjCyclePhasePolicy(options = {}) {
    const staggerHeavy = Boolean(options.staggerHeavy);
    const isPhraseBoundary = Boolean(options.isPhraseBoundary);
    const heavyPhase = Math.max(0, Number(options.heavyPhase) || 0);

    return {
      phaseAllowsHooks: !staggerHeavy || isPhraseBoundary || heavyPhase === 0,
      phaseAllowsThemes: !staggerHeavy || isPhraseBoundary || heavyPhase === 1,
      phaseAllowsTexture: !staggerHeavy || isPhraseBoundary || heavyPhase >= 2,
    };
  }

  window.getPerfVisualizerState = getPerfVisualizerState;
  window.getPerfWebcamState = getPerfWebcamState;
  window.getRiskSnapshotLagThreshold = getRiskSnapshotLagThreshold;
  window.computeAutoDjCyclePhasePolicy = computeAutoDjCyclePhasePolicy;
})();
