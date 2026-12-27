// Getters de estado/segmento/geometría. Migrados del monolito app.js (lote 29).
// Deps globales: importedSongBuffer/Start/End, state, WORKSPACE_PANEL_KEYS_SET y las
// funciones getPanelPopoutGeometryMap / normalizePanelPopoutGeometry. Consumidos por src/.
(function () {
  "use strict";

  // Tiempos del segmento de la canción importada (start/end/length, en segundos).
  function getSongSegmentTimes() {
    const duration = Math.max(0, importedSongBuffer?.duration || 0);
    const startFrac = Math.max(0, Math.min(1, importedSongStart));
    const endFrac = Math.max(startFrac + 0.01, Math.min(1, importedSongEnd));
    const startTime = duration * startFrac;
    const endTime = duration * endFrac;
    const segmentLength = Math.max(0.01, Math.min(duration - startTime, endTime - startTime));
    return { start: startTime, end: startTime + segmentLength, length: segmentLength };
  }

  // Geometría de popout normalizada de un panel del workspace (o null si no es panel válido).
  function getPanelPopoutGeometry(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return null;
    const map = getPanelPopoutGeometryMap();
    return normalizePanelPopoutGeometry(map[key]);
  }

  // Valor actual de un parámetro de automatización leído del state.
  function getAutomationCurrentValue(paramKey) {
    if (paramKey === "masterFuzz") return state.masterFuzz;
    if (paramKey === "sidechain") return state.sidechain;
    if (paramKey === "returnDelayLevel") return state.returnDelayLevel;
    if (paramKey === "returnReverbLevel") return state.returnReverbLevel;
    if (paramKey === "busDrumsVol") return state.busLevels.drums;
    if (paramKey === "busMusicVol") return state.busLevels.music;
    if (paramKey === "instrumentDistort") return state.instrumentDistort;
    if (paramKey === "instrumentFold") return state.instrumentFold;
    if (paramKey === "instrumentCrush") return state.instrumentCrush;
    return 0;
  }

  // Geometría actual de la ventana del navegador, normalizada como popout. [lote 35]
  function captureCurrentWindowGeometry() {
    return normalizePanelPopoutGeometry({
      width: Number(window.outerWidth || window.innerWidth || 0),
      height: Number(window.outerHeight || window.innerHeight || 0),
      left: Number(window.screenX || window.screenLeft || 0),
      top: Number(window.screenY || window.screenTop || 0),
    });
  }

  window.getSongSegmentTimes = getSongSegmentTimes;
  window.getPanelPopoutGeometry = getPanelPopoutGeometry;
  window.getAutomationCurrentValue = getAutomationCurrentValue;
  window.captureCurrentWindowGeometry = captureCurrentWindowGeometry;
})();
