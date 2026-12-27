/**
 * AUTO-MIGRATED: setupHistoryTracking (Fase 3)
 */
(function() {
  'use strict';

  function setupHistoryTracking() {
    projectHistoryPast.length = 0;
    projectHistoryFuture.length = 0;
    pushHistorySnapshot(true);
    const shouldTrackTarget = (target) => {
      if (!target || !(target instanceof Element)) return false;
      if (target.closest("#tutorialOverlay")) return false;
      const interactive = target.closest("input, select, button, .step, .track-action, .panel-action");
      if (!interactive) return false;
      const id = interactive.id || "";
      if (id === "playBtn" || id === "stopBtn" || id === "recBtn") return false;
      if (id === "undoBtn" || id === "redoBtn") return false;
      if (id === "exportBtn" || id === "exportStemsBtn") return false;
      if (id === "saveRecoveryBtn" || id === "loadRecoveryBtn" || id === "recoverySelect" || id === "recoveryName" || id === "recoveryPass" || id === "toggleRecoveryPinBtn" || id === "renameRecoveryBtn" || id === "deleteRecoveryBtn" || id === "recoveryImportMode" || id === "exportRecoveryPackBtn" || id === "inspectRecoveryPackBtn" || id === "importRecoveryPackBtn" || id === "recoveryImportInput") return false;
      return true;
    };
    document.addEventListener("input", (event) => {
      if (shouldTrackTarget(event.target)) scheduleHistorySnapshot();
    }, true);
    document.addEventListener("change", (event) => {
      if (shouldTrackTarget(event.target)) scheduleHistorySnapshot();
    }, true);
    document.addEventListener("click", (event) => {
      if (shouldTrackTarget(event.target)) scheduleHistorySnapshot();
    }, true);
  }

  window.setupHistoryTracking = setupHistoryTracking;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setupHistoryTracking cargado');
})();
