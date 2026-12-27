/**
 * AUTO-MIGRATED: initMediaRecorder (Fase 3)
 */
(function() {
  'use strict';

  function initMediaRecorder() {
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
    }
    if (mediaRecorder) return true;
    if (typeof MediaRecorder === "undefined") {
      (window.showToast ? window.showToast("Tu navegador no soporta grabacion directa.", { severity: "warning" }) : window.alert("Tu navegador no soporta grabacion directa."));
      return false;
    }
  
    try {
      mediaRecorder = new MediaRecorder(mediaDestination.stream);
      mediaRecorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) recordedChunks.push(event.data);
      });
      mediaRecorder.addEventListener("stop", () => {
        const recordedBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || "audio/webm" });
        if (recordedBlob.size > 0) downloadBlob(recordedBlob, "neon-grid-live-take.webm");
      });
      return true;
    } catch {
      (window.showToast ? window.showToast("No se pudo iniciar la grabacion en este navegador.", { severity: "warning" }) : window.alert("No se pudo iniciar la grabacion en este navegador."));
      return false;
    }
  }

  window.initMediaRecorder = initMediaRecorder;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initMediaRecorder cargado');
})();
