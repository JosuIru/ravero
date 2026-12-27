// Ajusta el tamaño de buffer de un canvas a su tamaño en pantalla por el devicePixelRatio
// (con tope opcional de DPR). Migrada del monolito app.js (lote 104). Utilidad pura
// (canvas + devicePixelRatio + Math); devuelve true si cambió el tamaño. La usan los
// canvas de theremin/sawblade y el visualizer via window.*.
(function () {
  "use strict";

  function resizeCanvasToDisplaySize(canvas, maxDpr = null) {
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const rawDpr = window.devicePixelRatio || 1;
    const dpr = Number.isFinite(maxDpr) ? Math.max(1, Math.min(rawDpr, maxDpr)) : rawDpr;
    const displayWidth = Math.max(1, Math.round(rect.width * dpr));
    const displayHeight = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width === displayWidth && canvas.height === displayHeight) return false;
    canvas.width = displayWidth;
    canvas.height = displayHeight;
    return true;
  }

  window.resizeCanvasToDisplaySize = resizeCanvasToDisplaySize;
})();
