/**
 * AUTO-MIGRATED: initSessionViewSystem (Fase 3)
 */
(function() {
  'use strict';

  function initSessionViewSystem() {
    if (sessionViewInstance) return sessionViewInstance;
    if (typeof SessionView === "undefined") {
      console.warn("[SessionView] SessionView no está cargado");
      return;
    }
  
    if (!audioCtx) {
      console.warn("[SessionView] AudioContext no disponible");
      return;
    }
  
    sessionViewInstance = new SessionView(audioCtx, {
      tracks: TRACKS,
      bpm: state.bpm || 120,
      stepsPerBeat: 4
    });
  
    // Configurar contenedor UI
    const container = document.getElementById("sessionViewPanel");
    if (container && typeof sessionViewInstance.attachToContainer === "function") {
      sessionViewInstance.attachToContainer(container);
    }
  
    // Sincronizar con transport
    if (transportWorkletNode && typeof sessionViewInstance.syncWithTransport === "function") {
      sessionViewInstance.syncWithTransport(transportWorkletNode);
    }
  
    // Event listeners
    document.addEventListener("clip-launched", (event) => {
      const { clipId, trackId, sceneIndex } = event.detail;
      console.log(`[SessionView] Clip lanzado: ${clipId} en ${trackId}, escena ${sceneIndex}`);
  
      // Emitir evento al ArrangementHub
      if (typeof ArrangementHub !== 'undefined') {
        ArrangementHub.emit('session:clipLaunched', { clipId, trackId, sceneIndex });
      }
    });
  
    document.addEventListener("scene-launched", (event) => {
      const { sceneIndex } = event.detail;
      console.log(`[SessionView] Escena ${sceneIndex} lanzada`);
  
      // Emitir evento al ArrangementHub
      if (typeof ArrangementHub !== 'undefined') {
        ArrangementHub.emit('session:sceneLaunched', { sceneIndex });
      }
    });
  
    devLog("SessionView"," Sistema inicializado");
    return sessionViewInstance;
  }

  window.initSessionViewSystem = initSessionViewSystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initSessionViewSystem cargado');
})();
