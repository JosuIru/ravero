/**
 * AUTO-MIGRATED: updateQuickAudioDiagStatus (Fase 3)
 */
(function() {
  'use strict';

  function updateQuickAudioDiagStatus(message) {
    if (!quickAudioDiagStatusEl) quickAudioDiagStatusEl = document.getElementById("perfQuickDiagStatus");
    const text = `Diag: ${message}`;
    setThrottledStatusText(
      "quick-audio-diag",
      (nextText) => {
        if (!quickAudioDiagStatusEl) quickAudioDiagStatusEl = document.getElementById("perfQuickDiagStatus");
        if (quickAudioDiagStatusEl) quickAudioDiagStatusEl.textContent = nextText;
      },
      text,
      120,
    );
    if (/riesgo|error|clip|lag/i.test(String(message || ""))) {
      showToast(text, { severity: /error/i.test(String(message || "")) ? "error" : "warn", key: `perf-diag:${message}` });
    }
  }

  window.updateQuickAudioDiagStatus = updateQuickAudioDiagStatus;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateQuickAudioDiagStatus cargado');
})();
