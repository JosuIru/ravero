/**
 * AUTO-MIGRATED: hexToRgb (Fase 3)
 */
(function() {
  'use strict';

  function hexToRgb(hex) {
    if (hexToRgbCache.has(hex)) return hexToRgbCache.get(hex);
    const clean = hex.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const int = Number.parseInt(full, 16);
    const result = {
      r: (int >> 16) & 255,
      g: (int >> 8) & 255,
      b: int & 255,
    };
    // Limitar tamaño del cache
    if (hexToRgbCache.size > 50) hexToRgbCache.clear();
    hexToRgbCache.set(hex, result);
    return result;
  }

  window.hexToRgb = hexToRgb;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] hexToRgb cargado');
})();
