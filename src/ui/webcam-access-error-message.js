/**
 * AUTO-MIGRATED: getWebcamAccessErrorMessage (Fase 3)
 */
(function() {
  'use strict';

  function getWebcamAccessErrorMessage(err) {
    const name = String(err?.name || "");
    const message = String(err?.message || "");
    if (message === "get_user_media_unavailable") {
      return "getUserMedia no disponible en este navegador/WebView.";
    }
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Permiso de camara denegado. Habilitalo en ajustes del navegador/sitio.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "No se encontro camara disponible en el dispositivo.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "La camara esta en uso por otra app o bloqueada por el sistema.";
    }
    if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
      return "La configuracion de camara solicitada no esta soportada.";
    }
    if (name === "SecurityError") {
      return "La camara requiere contexto seguro (HTTPS o localhost).";
    }
    return "No se pudo acceder a la webcam.";
  }

  window.getWebcamAccessErrorMessage = getWebcamAccessErrorMessage;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getWebcamAccessErrorMessage cargado');
})();
