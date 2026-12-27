// Compatibilidad de getUserMedia para el sampler de micrófono, migrada del monolito
// app.js (lote 100). Funciones puras sobre navigator (con fallbacks legacy); el mensaje
// de error usa isSecureMediaContext (ya en window). Las invoca app.js via window.*.
(function () {
  "use strict";

  // ¿Hay alguna forma de getUserMedia disponible (moderna o legacy)?
  function hasGetUserMediaSupport() {
    if (navigator.mediaDevices?.getUserMedia) return true;
    return Boolean(
      navigator.getUserMedia
      || navigator.webkitGetUserMedia
      || navigator.mozGetUserMedia
      || navigator.msGetUserMedia,
    );
  }

  // getUserMedia que normaliza la API moderna y las legacy a una Promise.
  function getUserMediaCompat(constraints) {
    if (navigator.mediaDevices?.getUserMedia) {
      return navigator.mediaDevices.getUserMedia(constraints);
    }
    const legacy = navigator.getUserMedia
      || navigator.webkitGetUserMedia
      || navigator.mozGetUserMedia
      || navigator.msGetUserMedia;
    if (!legacy) return Promise.reject(new Error("get_user_media_unavailable"));
    return new Promise((resolve, reject) => legacy.call(navigator, constraints, resolve, reject));
  }

  // Traduce un error de getUserMedia a un mensaje claro para el usuario.
  function getInstrumentMicAccessErrorMessage(err) {
    const name = String(err?.name || "");
    if (!isSecureMediaContext()) return "Sampler de micro: usa HTTPS o localhost para habilitar el micrófono.";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Sampler de micro: permiso de micrófono denegado.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "Sampler de micro: no se encontró micrófono.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Sampler de micro: el micrófono está ocupado por otra app.";
    }
    return "Sampler de micro: no se pudo acceder al micrófono.";
  }

  window.hasGetUserMediaSupport = hasGetUserMediaSupport;
  window.getUserMediaCompat = getUserMediaCompat;
  window.getInstrumentMicAccessErrorMessage = getInstrumentMicAccessErrorMessage;
})();
