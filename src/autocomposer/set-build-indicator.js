/**
 * AUTO-MIGRATED: setAutoComposerBuildIndicator (Fase 3)
 */
(function() {
  'use strict';

  function setAutoComposerBuildIndicator(mode = "idle") {
    const el = document.getElementById("autoComposerBuildState");
    if (!el) return;
    if (mode === "build") {
      el.textContent = "SUBIDA";
      el.classList.add("active");
      el.classList.remove("drop");
      return;
    }
    if (mode === "drop") {
      el.textContent = "DROP";
      el.classList.add("active", "drop");
      return;
    }
    el.textContent = "EN ESPERA";
    el.classList.remove("active", "drop");
  }

  window.setAutoComposerBuildIndicator = setAutoComposerBuildIndicator;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoComposerBuildIndicator cargado');
})();
