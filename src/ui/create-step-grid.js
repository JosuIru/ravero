/**
 * AUTO-MIGRATED: createStepGrid (Fase 3)
 */
(function() {
  'use strict';
  /* eslint-disable no-unreachable -- función desactivada (return temprano) con implementación aparcada */

  function createStepGrid() {
    // MIXER DESHABILITADO - no crear step grids. La implementación de abajo queda aparcada
    // (reactivable si se quita el return). Intencional, no código muerto.
    return;
    TRACKS.forEach((track) => {
      const container = document.querySelector(`.steps[data-track="${track}"]`);
      if (!container) {
        console.warn(`[StepGrid] Container no encontrado para track: ${track}`);
        return;
      }
      if (!state.patterns[track]) {
        console.warn(`[StepGrid] Pattern no encontrado para track: ${track}`);
        return;
      }
      container.innerHTML = "";
      state.patterns[track].forEach((active, index) => {
        const button = document.createElement("button");
        button.className = `step ${active ? "on" : ""}`;
        button.setAttribute("aria-label", `${track} paso ${index + 1}`);
        button.dataset.index = index;
        button.addEventListener("click", () => {
          // Snapshot del gesto para que Ctrl+Z deshaga el paso editado y no salte al
          // último snapshot de otra acción. OJO: esta función está APARCADA (return
          // temprano arriba) — la ruta VIVA del step grid es renderStepGridForTrack en
          // src/subsystems/pattern-system-subsystem.js, que lleva el mismo registro.
          // Se replica aquí para que reactivar el mixer no reabra el agujero.
          if (typeof pushUndoStateDebounced === "function") {
            pushUndoStateDebounced("Editar pasos");
          }
          state.patterns[track][index] = state.patterns[track][index] ? 0 : 1;
          button.classList.toggle("on");
          syncPatternToBank(track);
        });
        container.appendChild(button);
      });
    });
    // Invalidar cache de step grid
    stepGridContainerCache = null;
    stepGridButtonsCache = null;
    invalidatePlayheadNodeCache();
  }

  window.createStepGrid = createStepGrid;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] createStepGrid cargado');
})();
