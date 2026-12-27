/**
 * AUTO-MIGRATED: finishQuickAudioDiagnostic (Fase 3)
 */
(function() {
  'use strict';

  function finishQuickAudioDiagnostic(message) {
    if (quickAudioDiagTimerId) {
      TimerRegistry.clear(quickAudioDiagTimerId);
      quickAudioDiagTimerId = null;
    }
    quickAudioDiagEndsAt = 0;
    quickAudioDiagStats = null;
    const btn = document.getElementById("quickAudioDiagBtn");
    if (btn) {
      btn.textContent = "Test Audio 30s";
      btn.classList.remove("active");
    }
    const topBtn = document.getElementById("quickAudioDiagTopBtn");
    if (topBtn) {
      topBtn.textContent = "Test Audio 30s";
      topBtn.classList.remove("active");
    }
    updateQuickAudioDiagStatus(message);
    refreshWorkspaceButtons();
  }

  window.finishQuickAudioDiagnostic = finishQuickAudioDiagnostic;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] finishQuickAudioDiagnostic cargado');
})();
