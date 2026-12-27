// Controles del preview de la webcam/theremin del monitor de rendimiento.
// Migrados del monolito app.js (lote 92). setPerfPreviewStride ajusta cada cuántos
// frames se redibuja el preview (red de alivio de carga); setThereminPreviewModeUiValue
// refleja el modo en el input de la UI. Deps globales: getPerfWebcamState y
// getPerfPreviewModeLabel (ya en src/), y el DOM.
(function () {
  "use strict";

  // Escribe el modo/etiqueta del preview en el input de la UI del theremin.
  function setThereminPreviewModeUiValue(mode) {
    const previewInput = document.getElementById("thereminPreviewFps");
    if (previewInput) previewInput.value = mode;
  }

  // Ajusta el "stride" de dibujado del preview (1-3): redibuja 1 de cada N frames.
  // Devuelve true si cambió (lo usan los pasos de alivio/protección de rendimiento).
  function setPerfPreviewStride(nextStride) {
    const webcam = getPerfWebcamState();
    if (!webcam) return false;
    const next = Math.max(1, Math.min(3, Math.round(Number(nextStride) || 2)));
    if (webcam.previewDrawStride === next) return false;
    webcam.previewDrawStride = next;
    setThereminPreviewModeUiValue(getPerfPreviewModeLabel());
    return true;
  }

  window.setThereminPreviewModeUiValue = setThereminPreviewModeUiValue;
  window.setPerfPreviewStride = setPerfPreviewStride;
})();
