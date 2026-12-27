/**
 * AUTO-MIGRATED: drawThereminStaticLayer (Fase 3)
 */
(function() {
  'use strict';

  function drawThereminStaticLayer(targetCtx, width, height) {
    // Verja: si la escala activa no existe en THEREMIN_SCALES (p.ej. el AutoDJ pone una
    // escala no mapeada), caer a 'minor' en vez de petar con scale.length undefined.
    const scale = THEREMIN_SCALES[thereminState.scale] || THEREMIN_SCALES.minor || THEREMIN_SCALES.major;
    const scaleLen = Array.isArray(scale) ? scale.length : 7;
    const divisions = thereminState.quantize ? scaleLen * thereminState.rangeOctaves : thereminState.rangeOctaves * 12;
    const signature = `${width}|${height}|${thereminState.scale}|${thereminState.rangeOctaves}|${thereminState.quantize ? 1 : 0}`;
    if (!thereminState.staticLayerCanvas || thereminState.staticLayerSignature !== signature) {
      const layer = thereminState.staticLayerCanvas || document.createElement("canvas");
      layer.width = width;
      layer.height = height;
      const ctx = layer.getContext("2d");
      ctx.clearRect(0, 0, width, height);
      const bgGradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width * 0.6);
      bgGradient.addColorStop(0, "rgba(42, 247, 178, 0.08)");
      bgGradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(42, 247, 178, 0.15)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= divisions; i++) {
        const x = (i / divisions) * width;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let i = 0; i <= 4; i++) {
        const y = (i / 4) * height;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      thereminState.staticLayerCanvas = layer;
      thereminState.staticLayerSignature = signature;
    }
    targetCtx.clearRect(0, 0, width, height);
    targetCtx.drawImage(thereminState.staticLayerCanvas, 0, 0);
  }

  window.drawThereminStaticLayer = drawThereminStaticLayer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawThereminStaticLayer cargado');
})();
