// Historial de undo/redo del proyecto, migrado del monolito app.js (lote 97).
// El ESTADO sigue viviendo como let/const top-level en app.js (projectHistoryPast/Future,
// projectAutosaveDirty, applyingProjectSnapshot, projectLastHistoryHash,
// historyCaptureTimerId) porque otros módulos de src/ también lo leen/reasignan; estas
// funciones lo referencian/mutan bare por el global lexical environment compartido —
// patrón ya establecido (ver apply-project-snapshot.js, project-autosave.js,
// setup-history-tracking.js). Deps globales: getProjectSnapshot, hashProjectSnapshot,
// applyProjectSnapshot, TimerRegistry (todas en window).
(function () {
  "use strict";

  // Marca el proyecto como "con cambios sin guardar" (lo lee el autosave).
  function markProjectDirty() {
    projectAutosaveDirty = true;
  }

  // Habilita/deshabilita los botones undo/redo según haya historial disponible.
  function updateHistoryButtons() {
    const undoBtn = document.getElementById("undoBtn");
    const redoBtn = document.getElementById("redoBtn");
    if (undoBtn) undoBtn.disabled = projectHistoryPast.length <= 1;
    if (redoBtn) redoBtn.disabled = projectHistoryFuture.length === 0;
  }

  // Captura un snapshot del proyecto en el historial (si cambió respecto al último, o
  // si force=true). Limita el pasado a 80 entradas y descarta el futuro (rama nueva).
  function pushHistorySnapshot(force = false) {
    if (applyingProjectSnapshot) return;
    markProjectDirty();
    const snapshot = getProjectSnapshot();
    const hash = hashProjectSnapshot(snapshot);
    if (!force && hash === projectLastHistoryHash) return;
    projectHistoryPast.push(snapshot);
    while (projectHistoryPast.length > 80) projectHistoryPast.shift();
    projectHistoryFuture.length = 0;
    projectLastHistoryHash = hash;
    updateHistoryButtons();
  }

  // Agenda un snapshot diferido (debounce 220ms) para no capturar en cada microcambio.
  function scheduleHistorySnapshot() {
    if (applyingProjectSnapshot) return;
    markProjectDirty();
    if (historyCaptureTimerId) TimerRegistry.clear(historyCaptureTimerId);
    historyCaptureTimerId = TimerRegistry.setTimeout(() => {
      historyCaptureTimerId = null;
      pushHistorySnapshot(false);
    }, 220, "history");
  }

  // Deshace: restaura el snapshot anterior y mueve el actual al futuro.
  function undoProjectState() {
    if (projectHistoryPast.length <= 1) return;
    const current = projectHistoryPast.pop();
    if (current) projectHistoryFuture.push(current);
    const previous = projectHistoryPast[projectHistoryPast.length - 1];
    if (previous) {
      applyProjectSnapshot(structuredClone(previous), { skipHistory: true });
      projectLastHistoryHash = hashProjectSnapshot(previous);
    }
    updateHistoryButtons();
  }

  // Rehace: reaplica el siguiente snapshot del futuro y lo devuelve al pasado.
  function redoProjectState() {
    if (projectHistoryFuture.length === 0) return;
    const snapshot = projectHistoryFuture.pop();
    if (!snapshot) return;
    applyProjectSnapshot(structuredClone(snapshot), { skipHistory: true });
    projectHistoryPast.push(snapshot);
    projectLastHistoryHash = hashProjectSnapshot(snapshot);
    updateHistoryButtons();
  }

  window.markProjectDirty = markProjectDirty;
  window.updateHistoryButtons = updateHistoryButtons;
  window.pushHistorySnapshot = pushHistorySnapshot;
  window.scheduleHistorySnapshot = scheduleHistorySnapshot;
  window.undoProjectState = undoProjectState;
  window.redoProjectState = redoProjectState;
})();
