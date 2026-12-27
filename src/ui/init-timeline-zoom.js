/**
 * AUTO-MIGRATED: initTimelineZoom (Fase 3)
 */
(function() {
  'use strict';

  function initTimelineZoom() {
    // Idempotencia: si ya hay una instancia, no vuelvas a inicializar (evita
    // duplicar los listeners de document/wheel en una 2ª llamada).
    if (typeof timelineZoomSystem !== "undefined" && timelineZoomSystem) return;

    if (typeof TimelineZoom === "undefined") {
      console.warn("[TimelineZoom] TimelineZoom no está cargado");
      return;
    }
  
    // Buscar contenedor del arrangement (selectores correctos del HTML)
    const arrangementContainer = document.querySelector("#arrangementPanel, .arrangement-panel, #arrangementContent");
  
    if (!arrangementContainer) {
      devLog("TimelineZoom"," No se encontró contenedor de arrangement, intentando más tarde...");
      setTimeout(initTimelineZoom, 1000);
      return;
    }
  
    timelineZoomSystem = new TimelineZoom({
      container: "#arrangementPanel, .arrangement-panel",
      timeline: ".arrangement-ruler, .arrangement-timeline",
      tracks: ".arrangement-tracks, .arrangement-tracks-container",
      smoothTransitions: true,
      transitionDuration: 150,
      onZoomChange: ({ horizontal, vertical, horizontalPercent }) => {
        // El zoom horizontal lo aplica el arrangement (ancho de compás de regla, pistas y
        // cabezal a la vez). Antes se escribía zoomLevel a pelo y se llamaba a un
        // renderArrangementTimeline que no existe: nada repintaba hasta el siguiente cambio.
        if (typeof window.setArrangementZoom === "function") {
          window.setArrangementZoom(horizontal);
        }
  
        // Actualizar UnifiedState si existe
        if (typeof setState === "function") {
          setState("pianoRoll.zoom.x", horizontal, false);
          setState("pianoRoll.zoom.y", vertical, false);
        }
  
        // Mostrar indicador temporal de zoom
        showZoomIndicator(horizontalPercent);
      }
    });
  
    devLog("TimelineZoom"," Sistema inicializado correctamente");
  }

  window.initTimelineZoom = initTimelineZoom;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initTimelineZoom cargado');
})();
