/**
 * AUTO-MIGRATED: stopSonifyDrone (Fase 3)
 */
(function() {
  'use strict';

  function stopSonifyDrone(resetButton = true) {
    if (!sonifyDroneOsc && !sonifyDroneGain && !sonifyDroneFilter) {
      if (resetButton) {
        const btn = document.getElementById("sonifyDroneBtn");
        if (btn) {
          btn.textContent = "Dron inactivo";
          btn.classList.remove("active");
        }
      }
      return;
    }
  
    try {
      sonifyDroneOsc?.stop();
    } catch {
      // noop
    }
    try {
      sonifyDroneOsc?.disconnect();
    } catch {
      // noop
    }
    try {
      sonifyDroneGain?.disconnect();
    } catch {
      // noop
    }
    try {
      sonifyDroneFilter?.disconnect();
    } catch {
      // noop
    }
  
    sonifyDroneOsc = null;
    sonifyDroneGain = null;
    sonifyDroneFilter = null;
  
    if (resetButton) {
      const btn = document.getElementById("sonifyDroneBtn");
      if (btn) {
        btn.textContent = "Dron inactivo";
        btn.classList.remove("active");
      }
    }
    refreshTutorialStepGate();
  }

  window.stopSonifyDrone = stopSonifyDrone;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopSonifyDrone cargado');
})();
