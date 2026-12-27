/**
 * AUTO-MIGRATED: toggleRecording (Fase 3)
 */
(function() {
  'use strict';

  function toggleRecording() {
    const recBtn = document.getElementById("recBtn");
  
    if (!state.isRecording) {
      if (!initMediaRecorder()) return;
      recordedChunks = [];
      state.isRecording = true;
      recBtn.classList.add("active");
      recBtn.textContent = "Stop Rec";
      mediaRecorder.start();
      if (!state.playing) start();
      updateStatusStrip();
      return;
    }
  
    state.isRecording = false;
    recBtn.classList.remove("active");
    recBtn.textContent = "Rec";
    if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
    updateStatusStrip();
  }

  window.toggleRecording = toggleRecording;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleRecording cargado');
})();
