// Refresco visual (coalescido) de la rejilla de steps. Migrados del monolito app.js
// (lote 15). Leen/escriben las flags globales suppressStepGridVisualRefresh y
// stepGridVisualRefreshPending (let top-level de app.js, binding compartido en runtime)
// y delegan en updateStepGridVisuals/updateWelcomeVisibility (ya en src/).
// requestStepGridVisualRefresh lo consumen muchos módulos de src/autocomposer/.
(function () {
  "use strict";

  // Pide un refresco: si está suprimido (batch en curso) lo marca pendiente; si no, pinta ya.
  function requestStepGridVisualRefresh() {
    if (suppressStepGridVisualRefresh) {
      stepGridVisualRefreshPending = true;
      return;
    }
    updateStepGridVisuals();
    // Verificar si hay contenido activo para ocultar welcome
    if (typeof updateWelcomeVisibility === "function") updateWelcomeVisibility();
  }

  // Aplica un refresco pendiente (al terminar un batch) y limpia la flag.
  function flushStepGridVisualRefresh() {
    if (!stepGridVisualRefreshPending) return;
    stepGridVisualRefreshPending = false;
    updateStepGridVisuals();
  }

  window.requestStepGridVisualRefresh = requestStepGridVisualRefresh;
  window.flushStepGridVisualRefresh = flushStepGridVisualRefresh;
})();
