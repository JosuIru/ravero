/**
 * AUTO-MIGRATED: toggleSonifyDrone (Fase 3)
 */
(function() {
  'use strict';

  function toggleSonifyDrone() {
    if (sonifyPaused) {
      updateSonifyInfo("Lab Sonico en pausa. Quita Pause para usar Drone.");
      return;
    }
    if (sawBladeState.active) {
      updateSonifyInfo("Lab Sonico bloqueado mientras Sierra esta activa.");
      return;
    }
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (sonifyHardMuted) {
      sonifyHardMuted = false;
      setSonifyInstrumentMute(false, true);
    }
    if (sonifyDroneOsc) {
      stopSonifyDrone(true);
      return;
    }
  
    const btn = document.getElementById("sonifyDroneBtn");
    const wave = document.getElementById("sonifyDroneWave")?.value || "sawtooth";
    const level = Number(document.getElementById("sonifyDroneLevel")?.value || 0.12);
    sonifyDroneOsc = audioCtx.createOscillator();
    sonifyDroneOsc.type = wave;
    sonifyDroneOsc.frequency.value = sonifyBaseFrequency;
    sonifyDroneGain = audioCtx.createGain();
    sonifyDroneGain.gain.value = level;
    sonifyDroneFilter = audioCtx.createBiquadFilter();
    sonifyDroneFilter.type = "lowpass";
    sonifyDroneFilter.frequency.value = 1800;
    sonifyDroneFilter.Q.value = 0.5;
    sonifyDroneOsc.connect(sonifyDroneFilter);
    sonifyDroneFilter.connect(sonifyDroneGain);
    sonifyDroneGain.connect(instrumentBus || masterBus || audioCtx.destination);
    sonifyDroneOsc.start();
    if (btn) {
      btn.textContent = "Dron activo";
      btn.classList.add("active");
    }
    refreshTutorialStepGate();
  }

  window.toggleSonifyDrone = toggleSonifyDrone;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] toggleSonifyDrone cargado');
})();
