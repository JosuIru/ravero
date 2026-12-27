/**
 * AUTO-MIGRATED: setSonifyPaused (Fase 3)
 */
(function() {
  'use strict';

  function setSonifyPaused(paused, resumeAudio = true) {
    sonifyPaused = Boolean(paused);
    const sonifyControls = [
      "sonifyColor",
      "sonifyMaterial",
      "sonifyMaterialB",
      "sonifyMorph",
      "sonifyMacro",
      "sonifyVibe",
      "sonifyDroneWave",
      "sonifyDroneLevel",
      "sonifyApplyBtn",
      "sonifyRandomBtn",
      "sonifyDroneBtn",
    ];
    sonifyControls.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = sonifyPaused;
    });
    if (sonifyPaused) {
      stopSonifyLabAudio({ hardMute: true });
      updateSonifyInfo("Lab Sonico en pausa.");
    } else {
      if (resumeAudio) {
        sonifyHardMuted = false;
        setSonifyInstrumentMute(false);
        updateSonifyInfo("Lab Sonico activo.");
      } else {
        updateSonifyInfo("Lab Sonico listo (mute duro).");
      }
    }
    refreshSonifyPauseButton();
    refreshWorkspacePanelControls();
  }

  window.setSonifyPaused = setSonifyPaused;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setSonifyPaused cargado');
})();
