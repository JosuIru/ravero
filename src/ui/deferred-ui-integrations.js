/**
 * INTEGRACIONES DIFERIDAS DE UI (desmontaje de app.js): auto-inits que esperan a
 * DOMContentLoaded y delegan en deferDesktopUiInit (src/ui/deferred-desktop-ui.js).
 *
 *  - MIDI Learn / Snap Grid / Timeline Zoom (los init* viven en src/midi y src/ui)
 *  - Time Signature System: wrappers window.* de compases variables (3/4, 6/8…)
 *
 * Carga tras deferred-desktop-ui.js. Los handlers resuelven sus globals en
 * tiempo de llamada (DOMContentLoaded dispara después de que cargue app.js).
 */
(function initDeferredUiSystems() {

// ============================================================================
// SISTEMA MIDI LEARN - Integración
// ============================================================================

// Variable global para el sistema MIDI
let midiLearnSystem = null;

/**
 * Inicializa el sistema MIDI Learn
 */

/**
 * Registra los controles principales de la app como MIDI-learnable
 */

// Exportar para uso global
window.midiLearnSystem = null;

// Auto-inicializar después de que cargue el DOM
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      deferDesktopUiInit(initMIDILearnSystem, 500);
    });
  } else {
    deferDesktopUiInit(initMIDILearnSystem, 500);
  }
}

// ============================================================================
// SNAP TO GRID - Integración
// ============================================================================

let snapGridSystem = null;

/**
 * Inicializa el sistema de Snap to Grid
 */

// Exportar para uso global
window.snapGridSystem = null;

// applySnapToPosition/applySnapToDuration/isSnapEnabled migrados a
// src/ui/snap-timeline-helpers.js (Fase 3 — desmontaje)

// Auto-inicializar Snap Grid
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      deferDesktopUiInit(initSnapGridSystem, 300);
    });
  } else {
    deferDesktopUiInit(initSnapGridSystem, 300);
  }
}

// ============================================================================
// TIMELINE ZOOM - Integración
// ============================================================================

let timelineZoomSystem = null;

/**
 * Inicializa el sistema de zoom del timeline
 */

/**
 * Muestra un indicador temporal de zoom
 */

// Exportar para uso global
window.timelineZoomSystem = null;

// getTimelineZoomLevel/setTimelineZoom/fitTimelineToWindow/zoomTimelineToSelection
// migrados a src/ui/snap-timeline-helpers.js (Fase 3 — desmontaje)

// Auto-inicializar Timeline Zoom
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      deferDesktopUiInit(initTimelineZoom, 600);
    });
  } else {
    deferDesktopUiInit(initTimelineZoom, 600);
  }
}

})();

// ============================================================================
// TIME SIGNATURE SYSTEM - Integración
// Sistema de compases variables (3/4, 4/4, 5/4, 6/8, 7/8, etc.)
// ============================================================================
(function() {
  "use strict";

  let timeSignatureSystem = null;

  /**
   * Inicializa el sistema de time signatures
   */
  function initTimeSignatureSystem() {
    // Verificar que TimeSignatureSystem esté disponible
    if (typeof getTimeSignature !== "function") {
      devLog("TimeSignature"," Sistema no encontrado, intentando más tarde...");
      setTimeout(initTimeSignatureSystem, 500);
      return;
    }

    timeSignatureSystem = getTimeSignature();

    // Configurar callback de cambio
    timeSignatureSystem.onSignatureChange = handleTimeSignatureChange;

    // Vincular el select del HTML si existe
    const timeSignatureSelect = document.getElementById("timeSignatureSelect");
    if (timeSignatureSelect) {
      // Sincronizar valor inicial
      timeSignatureSelect.value = timeSignatureSystem.currentSignature;
      updateTimeSignatureInfo();

      // Evento de cambio
      timeSignatureSelect.addEventListener("change", (event) => {
        timeSignatureSystem.setTimeSignature(event.target.value);
      });
    }

    // Escuchar evento global de cambio
    document.addEventListener("timesignature:change", (event) => {
      updateGridVisualization(event.detail);
    });

    devLog("TimeSignature",` Sistema inicializado: ${timeSignatureSystem.label} (${timeSignatureSystem.stepsPerBar} steps/bar)`);
  }

  /**
   * Maneja el cambio de time signature
   */
  function handleTimeSignatureChange(data) {
    devLog("TimeSignature",` Cambio: ${data.previous} → ${data.current} (${data.stepsPerBar} steps/bar)`);

    updateTimeSignatureInfo();
    updateGridVisualization(data);

    // Actualizar UnifiedState si existe
    if (typeof setState === "function") {
      setState("project.timeSignature.numerator", data.signature.numerator, false);
      setState("project.timeSignature.denominator", data.signature.denominator, false);
    }

    // Actualizar pattern length máximo si los patrones existentes lo exceden
    updatePatternLengthsForTimeSignature(data.stepsPerBar);
  }

  /**
   * Actualiza el indicador de información de time signature
   */
  function updateTimeSignatureInfo() {
    if (!timeSignatureSystem) return;

    const infoElement = document.getElementById("timeSignatureInfo");
    if (infoElement) {
      infoElement.textContent = `${timeSignatureSystem.stepsPerBar} steps/bar`;
    }

    // Actualizar selector si existe
    const selectElement = document.getElementById("timeSignatureSelect");
    if (selectElement && selectElement.value !== timeSignatureSystem.currentSignature) {
      selectElement.value = timeSignatureSystem.currentSignature;
    }

    // Mostrar badge de compás compuesto si aplica
    updateCompoundBadge();
  }

  /**
   * Actualiza el badge de compás compuesto
   */
  function updateCompoundBadge() {
    if (!timeSignatureSystem) return;

    const selector = document.querySelector(".time-signature-selector");
    if (!selector) return;

    // Remover badge existente
    const existingBadge = selector.querySelector(".time-signature-compound-badge");
    if (existingBadge) {
      existingBadge.remove();
    }

    // Añadir badge si es compuesto (denominador 8)
    if (timeSignatureSystem.denominator === 8) {
      const badge = document.createElement("span");
      badge.className = "time-signature-compound-badge";
      badge.textContent = "Compound";
      selector.appendChild(badge);
    }
  }

  /**
   * Actualiza la visualización del grid según el time signature
   */
  function updateGridVisualization(data) {
    // Actualizar atributo data en step grids
    const stepGrids = document.querySelectorAll(".step-grid, .steps");
    stepGrids.forEach(grid => {
      grid.setAttribute("data-time-sig", data.signature?.label || data.current);
    });

    // Actualizar clases de beats y compases
    const stepsPerBar = data.stepsPerBar || timeSignatureSystem?.stepsPerBar || 16;
    const grouping = data.grouping || timeSignatureSystem?.grouping || [4, 4, 4, 4];

    // Calcular posiciones de inicio de beat según agrupación
    const stepElements = document.querySelectorAll(".step");
    if (stepElements.length === 0) return;

    const stepsPerGroupUnit = (timeSignatureSystem?.denominator || 4) >= 8 ? 2 : 4;

    stepElements.forEach((step, index) => {
      const stepInBar = index % stepsPerBar;

      // Remover clases anteriores
      step.classList.remove("beat-start", "bar-start");

      // Marcar inicio de compás
      if (stepInBar === 0) {
        step.classList.add("bar-start");
      } else {
        // Marcar inicio de beats según agrupación
        let accumulatedSteps = 0;
        for (const groupSize of grouping) {
          accumulatedSteps += groupSize * stepsPerGroupUnit;
          if (stepInBar === accumulatedSteps && stepInBar < stepsPerBar) {
            step.classList.add("beat-start");
            break;
          }
        }
      }
    });
  }

  /**
   * Actualiza los patrones existentes si exceden el nuevo stepsPerBar
   */
  function updatePatternLengthsForTimeSignature(newStepsPerBar) {
    // Verificar si existe el sistema de pattern length
    if (typeof patternLengthState === "undefined") return;

    // No ajustar automáticamente - solo mostrar advertencia si hay patrones más largos
    const longestPattern = Math.max(...Object.values(patternLengthState.lengths || {}));
    if (longestPattern > newStepsPerBar * 4) { // 4 compases máximo sin advertencia
      console.warn(`[TimeSignature] Algunos patrones (${longestPattern} steps) son muy largos para ${newStepsPerBar} steps/bar`);
    }
  }

  /**
   * Obtiene el número de steps por compás actual
   */
  window.getStepsPerBar = function() {
    return timeSignatureSystem ? timeSignatureSystem.stepsPerBar : 16;
  };

  /**
   * Obtiene el time signature actual
   */
  window.getCurrentTimeSignature = function() {
    return timeSignatureSystem ? {
      numerator: timeSignatureSystem.numerator,
      denominator: timeSignatureSystem.denominator,
      label: timeSignatureSystem.label,
      stepsPerBar: timeSignatureSystem.stepsPerBar,
      grouping: timeSignatureSystem.grouping
    } : { numerator: 4, denominator: 4, label: "4/4", stepsPerBar: 16, grouping: [1, 1, 1, 1] };
  };

  /**
   * Cambia el time signature programáticamente
   */
  window.setTimeSignature = function(signatureKey) {
    if (timeSignatureSystem) {
      return timeSignatureSystem.setTimeSignature(signatureKey);
    }
    return false;
  };

  /**
   * Obtiene los puntos de grid para visualización
   */
  window.getTimeSignatureGridPoints = function(totalSteps) {
    if (timeSignatureSystem) {
      return timeSignatureSystem.getGridPoints(totalSteps);
    }
    return { bars: [], beats: [], subdivisions: [] };
  };

  /**
   * Calcula posición de compás/beat para un step dado
   */
  window.getBarBeatPosition = function(absoluteStep) {
    if (timeSignatureSystem) {
      return timeSignatureSystem.getBarBeatPosition(absoluteStep);
    }
    return { bar: 0, beat: 0, stepInBar: 0, stepInBeat: 0 };
  };

  // Exportar referencia al sistema
  window.timeSignatureSystem = null;
  window.initTimeSignatureSystem = initTimeSignatureSystem;

  // Auto-inicializar
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        deferDesktopUiInit(initTimeSignatureSystem, 700);
      });
    } else {
      deferDesktopUiInit(initTimeSignatureSystem, 700);
    }
  }

})();
