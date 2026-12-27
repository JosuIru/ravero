/**
 * AUTO-MIGRATED: updateStepGridVisuals (Fase 3)
 */
(function() {
  'use strict';

  function updateStepGridVisuals() {
    // Verificación defensiva de state.patterns
    if (!state?.patterns) return;
  
    // Inicializar cache si es necesario
    if (!stepGridContainerCache) {
      stepGridContainerCache = {};
      stepGridButtonsCache = {};
      TRACKS.forEach(t => {
        stepGridContainerCache[t] = document.querySelector(`.steps[data-track="${t}"]`);
        if (stepGridContainerCache[t]) {
          stepGridButtonsCache[t] = stepGridContainerCache[t].querySelectorAll(".step");
        }
      });
    }
  
    // Verificar que el cache sigue válido
    if (!stepGridContainerCache) return;
  
    for (const track of TRACKS) {
      const container = stepGridContainerCache[track];
      if (!container) continue;
      const buttons = stepGridButtonsCache[track];
      const pattern = state.patterns[track];
      if (!pattern) continue;
      if (!buttons || buttons.length !== pattern.length) {
        // Si no coincide, hay que recrear la grilla completa y salir
        createStepGrid();
        return; // Salir de la función, createStepGrid ya actualizó todo
      }
      pattern.forEach((active, index) => {
        const button = buttons[index];
        if (button) button.classList.toggle("on", active === 1);
      });
    }
  }

  window.updateStepGridVisuals = updateStepGridVisuals;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateStepGridVisuals cargado');
})();
