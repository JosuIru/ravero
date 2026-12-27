/**
 * AUTO-MIGRATED: initProMidiControls (Fase 3)
 */
(function() {
  'use strict';

  function initProMidiControls() {
    const midiClockStartBtn = document.getElementById("midiClockStartBtn");
    const midiClockStopBtn = document.getElementById("midiClockStopBtn");
    const midiClockStatus = document.getElementById("midiClockStatus");
    const velocityCurve = document.getElementById("velocityCurve");
    const velocitySensitivity = document.getElementById("velocitySensitivity");
    const programNumber = document.getElementById("programNumber");
    const sendProgramChangeBtn = document.getElementById("sendProgramChangeBtn");
  
    // MIDI Clock
    if (midiClockStartBtn) {
      midiClockStartBtn.addEventListener("click", () => {
        ProMIDI.startClock();
        if (midiClockStatus) midiClockStatus.textContent = `${tUi("clockRunning")} @ ${state.bpm} BPM`;
        midiClockStartBtn.classList.add("active");
      });
    }
  
    if (midiClockStopBtn) {
      midiClockStopBtn.addEventListener("click", () => {
        ProMIDI.stopClock();
        if (midiClockStatus) midiClockStatus.textContent = tUi("clockStopped");
        midiClockStartBtn?.classList.remove("active");
      });
    }
  
    // Velocity Curve
    if (velocityCurve) {
      velocityCurve.addEventListener("change", () => {
        ProMIDI.setVelocityCurve(velocityCurve.value);
      });
    }
  
    // Velocity Sensitivity
    if (velocitySensitivity) {
      velocitySensitivity.addEventListener("input", () => {
        ProMIDI.setVelocitySensitivity(Number(velocitySensitivity.value));
      });
    }
  
    // Program Change
    if (sendProgramChangeBtn && programNumber) {
      sendProgramChangeBtn.addEventListener("click", () => {
        const program = Number(programNumber.value);
        if (program >= 0 && program <= 127) {
          ProMIDI.sendProgramChange(0, program);
        }
      });
    }
  }

  window.initProMidiControls = initProMidiControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initProMidiControls cargado');
})();
