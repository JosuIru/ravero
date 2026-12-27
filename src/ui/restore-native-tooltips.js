/**
 * AUTO-MIGRATED: restoreNativeTooltips (Fase 3)
 */
(function() {
  'use strict';

  // Estado propio del módulo (antes eran const léxicos en app.js → referencia bare
  // frágil que daba "savedTooltipTitles is not defined" si este código corría antes
  // de que app.js evaluara su declaración). Se comparten vía window por si app.js u
  // otro módulo los usa.
  const savedTooltipTitles = window.savedTooltipTitles || (window.savedTooltipTitles = new WeakMap());
  const savedTooltipElements = window.savedTooltipElements || (window.savedTooltipElements = new Set());

  function disableNativeTooltips() {
    document.querySelectorAll("[title]").forEach(el => {
      const title = el.getAttribute("title");
      if (title) {
        savedTooltipTitles.set(el, title);
        savedTooltipElements.add(el);
        el.removeAttribute("title");
      }
    });
  }

  function restoreNativeTooltips() {
    // Iterar solo sobre elementos que guardamos, no todo el DOM
    for (const el of savedTooltipElements) {
      if (!el.isConnected) {
        // Elemento ya no está en el DOM, limpiar
        savedTooltipElements.delete(el);
        continue;
      }
      const savedTitle = savedTooltipTitles.get(el);
      if (savedTitle && !el.hasAttribute("title")) {
        el.setAttribute("title", savedTitle);
      }
    }
    savedTooltipElements.clear();
  }

  window.disableNativeTooltips = disableNativeTooltips;
  window.restoreNativeTooltips = restoreNativeTooltips;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] restoreNativeTooltips cargado');
})();
