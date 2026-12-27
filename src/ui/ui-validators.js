/**
 * Validadores de valores de configuración de UI (tema, idioma, tier, escena visual).
 * Migrados de app.js 2026-06-17 (desmontaje del monolito). Puros salvo isValidUiLanguage,
 * que consulta window.UI_LANGUAGE_SET (src/ui/ui-config.js) con fallback robusto.
 */
(function() {
  'use strict';

  function isValidUiTheme(value) {
    return value === "default" || value === "hi-contrast" || value === "studio-dim";
  }

  function isValidUiLanguage(value) {
    return (window.UI_LANGUAGE_SET || new Set(["es", "en", "eu"])).has(value);
  }

  function isValidUiTier(value) {
    return value === "essential" || value === "advanced" || value === "pro";
  }

  function isValidVisualSceneKey(value) {
    return value === "none" || value === "minimal" || value === "studioFocus" || value === "soundDesign";
  }

  // ¿El elemento está realmente pintado en pantalla? (conectado, no oculto,
  // display/visibility visibles y con rectángulos de layout). Migrado del monolito (lote 8).
  function isUiSurfaceRenderable(element) {
    if (!(element instanceof Element) || !element.isConnected || element.hidden) return false;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return false;
    return element.getClientRects().length > 0;
  }

  window.isValidUiTheme = isValidUiTheme;
  window.isValidUiLanguage = isValidUiLanguage;
  window.isValidUiTier = isValidUiTier;
  window.isValidVisualSceneKey = isValidVisualSceneKey;
  window.isUiSurfaceRenderable = isUiSurfaceRenderable;
})();
