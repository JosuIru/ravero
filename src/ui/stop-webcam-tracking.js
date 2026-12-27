/**
 * AUTO-MIGRATED: stopWebcamTracking (Fase 3)
 */
(function() {
  'use strict';

  function stopWebcamTracking() {
    thereminState.webcamActive = false;
    thereminState.lastDrawSignature = "";
    // Cancelar RAF pendiente para evitar memory leak
    if (webcamTrackingState.rafId) {
      cancelAnimationFrame(webcamTrackingState.rafId);
      webcamTrackingState.rafId = null;
    }
    if (thereminState.videoElement) {
      thereminState.videoElement.pause?.();
      if (thereminState.videoElement.srcObject) {
        thereminState.videoElement.srcObject.getTracks().forEach((track) => track.stop());
      }
      thereminState.videoElement.srcObject = null;
      thereminState.videoElement = null;
    }
    refreshWebcamPerfModeLabel();
  }

  window.stopWebcamTracking = stopWebcamTracking;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopWebcamTracking cargado');
})();
