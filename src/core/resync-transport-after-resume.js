/**
 * AUTO-MIGRATED: resyncTransportAfterResume (Fase 3)
 */
(function() {
  'use strict';

  function resyncTransportAfterResume() {
    if (!audioCtx) return;
  
    // Reiniciar nextNoteTime al tiempo actual + pequeño offset
    state.nextNoteTime = audioCtx.currentTime + 0.05;
  
    // Si hay worklet de transport, también resincronizarlo
    if (transportWorkletNode && transportWorkletReady) {
      try {
        transportWorkletNode.port.postMessage({
          type: 'resync',
          currentTime: audioCtx.currentTime
        });
      } catch (error) {
        console.debug('[Transport] Error al resincronizar worklet:', error.message);
      }
    }
  
    console.log('[Audio] Transport resincronizado después de resume');
  }

  window.resyncTransportAfterResume = resyncTransportAfterResume;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resyncTransportAfterResume cargado');
})();
