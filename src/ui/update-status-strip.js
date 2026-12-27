/**
 * AUTO-MIGRATED: updateStatusStrip (Fase 3)
 */
(function() {
  'use strict';

  function updateStatusStrip() {
    const filled = state.clipNotes.filter(Boolean).length;
    if (!statusStripCache) {
      statusStripCache = {
        playEl: document.getElementById("statusPlay"),
        styleEl: document.getElementById("statusStyle"),
        clipEl: document.getElementById("statusClip"),
        modeEl: document.getElementById("statusMode"),
        focusEl: document.getElementById("statusFocus"),
      };
    }
    const { playEl, styleEl, clipEl, modeEl, focusEl } = statusStripCache;
    if (playEl) playEl.textContent = `${tUi("statusState")}: ${state.playing ? tUi("statusPlaying") : tUi("statusStopped")}${state.isRecording ? " + REC" : ""}`;
    if (styleEl) styleEl.textContent = `${tUi("statusStyle")}: ${state.currentStyleLabel}`;
    if (clipEl) clipEl.textContent = `${tUi("statusClip")}: ${filled}/16 · ${tUi("melody")}`;
    if (modeEl) modeEl.textContent = `Modo: ${getWorkspaceProfileLabel()} · ${getWorkspaceWorkflowLabel()} · ${getWorkspaceUiTierLabel()}`;
    if (focusEl) focusEl.textContent = `Foco: ${getWorkspacePanelTitle(state.focusedPanel || "arrangement")}`;
    updateWorkspaceToolsOverview();
    updateArrangementDockOverview();
  }

  window.updateStatusStrip = updateStatusStrip;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateStatusStrip cargado');
})();
