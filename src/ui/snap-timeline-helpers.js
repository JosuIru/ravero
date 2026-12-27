/**
 * Helpers de UTILIDAD para Snap-to-Grid y Timeline Zoom (Fase 3 — desmontaje de app.js).
 *
 * Son lectores/forwarders no críticos (los usan arrangement y piano roll). Leen los
 * sistemas vivos `snapGridSystem` / `timelineZoomSystem`, que son `let` top-level de
 * app.js en el ÁMBITO LÉXICO GLOBAL compartido por todos los <script> clásicos: el
 * mismo binding que ya escribe src/core/init-snap-grid.js (migrado en Fase 3). Por eso
 * la lectura desde este IIFE resuelve al sistema real. Se invocan en runtime (tras la
 * init), así que no hay problema de TDZ aunque este archivo cargue antes que app.js.
 *
 * NOTA: las declaraciones `let snapGridSystem` / `let timelineZoomSystem` y el cableado
 * de auto-init SIGUEN en app.js (init las escribe por nombre, necesitan ese binding).
 */
(function() {
  'use strict';

  // Funciones de utilidad para snap (usadas por arrangement y piano roll)
  window.applySnapToPosition = function(position) {
    return snapGridSystem ? snapGridSystem.snapToGrid(position) : position;
  };

  window.applySnapToDuration = function(duration, minDuration = 1) {
    return snapGridSystem ? snapGridSystem.snapDuration(duration, minDuration) : Math.max(minDuration, duration);
  };

  window.isSnapEnabled = function() {
    return snapGridSystem ? snapGridSystem.isEnabled : false;
  };

  // Funciones de utilidad para zoom del timeline
  window.getTimelineZoomLevel = function() {
    return timelineZoomSystem ? timelineZoomSystem.horizontalZoom : 1;
  };

  window.setTimelineZoom = function(horizontal, vertical) {
    if (timelineZoomSystem) {
      timelineZoomSystem.setZoom(horizontal, vertical);
    }
  };

  window.fitTimelineToWindow = function() {
    if (timelineZoomSystem) {
      timelineZoomSystem.fitToWindow();
    }
  };

  window.zoomTimelineToSelection = function(startStep, endStep) {
    if (timelineZoomSystem) {
      timelineZoomSystem.zoomToSelection(startStep, endStep);
    }
  };
})();
