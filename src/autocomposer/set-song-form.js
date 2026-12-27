/**
 * AUTO-MIGRATED: setAutoComposerSongForm (Fase 3)
 */
(function() {
  'use strict';

  function setAutoComposerSongForm(nextSongForm, options = {}) {
    const { emitStatus = true, emitToast = true } = options;
    const next = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(nextSongForm) ? nextSongForm : "auto";
    state.autoComposerSongForm = next;
    state.__songFormElegidaPorUsuario = next !== "auto";   // manual manda sobre la forma automática por género
    state.__songFormOrigen = next !== "auto" ? "manual" : "auto";
    if (next === "auto") state.autoComposerGenreManualLock = false;
    if (!arrangementState.enabled) toggleArrangementMode(true);
    updateArrangementLabel(getArrangementForStep(state.playbackStepCounter).name);
    const cycleBtn = document.getElementById("autoComposerSongFormCycleBtn");
    if (cycleBtn) {
      cycleBtn.classList.remove("form-flash");
      void cycleBtn.offsetWidth;
      cycleBtn.classList.add("form-flash");
      if (autoComposerSongFormFlashTimerId) TimerRegistry.clear(autoComposerSongFormFlashTimerId);
      autoComposerSongFormFlashTimerId = TimerRegistry.setTimeout(() => {
        cycleBtn.classList.remove("form-flash");
        autoComposerSongFormFlashTimerId = null;
      }, 520, "autocomposer");
    }
    refreshAutoComposerControls();
    if (emitStatus) refreshAutoComposerStatus(`song form ${next}`);
    if (emitToast) {
      showToast(`Song Form: ${getAutoComposerSongFormLabel(next)}`, {
        severity: "info",
        duration: 1600,
        key: `song-form:${next}`,
      });
    }
  }

  window.setAutoComposerSongForm = setAutoComposerSongForm;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoComposerSongForm cargado');
})();
