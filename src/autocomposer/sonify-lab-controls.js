// Controles del Lab Sónico (sonificación) migrados del monolito app.js (lote 71).
// Estatus, botón de pausa, parámetros del drone y parada total del lab. Dependen de
// globals top-level de app.js (lets sonify* y sets instrumentHeldRoots/instrumentRootNotes,
// audioCtx) y de funciones ya en src/ (stopSonifyDrone, setSonifyInstrumentMute) o en
// app.js (stopAllInstrumentVoices, stopArpTimer), accesibles por el entorno léxico
// global compartido.
(function () {
  'use strict';

  function updateSonifyInfo(message) {
    const el = document.getElementById("sonifyInfo");
    if (el) el.textContent = message;
  }

  function refreshSonifyPauseButton() {
    const btn = document.getElementById("sonifyPauseBtn");
    if (!btn) return;
    btn.textContent = sonifyPaused ? "Pausa activa" : "Pausa inactiva";
    btn.classList.toggle("active", sonifyPaused);
  }

  function refreshSonifyDroneParams() {
    if (sonifyPaused) return;
    const wave = document.getElementById("sonifyDroneWave")?.value || "sawtooth";
    const level = Number(document.getElementById("sonifyDroneLevel")?.value || 0.12);
    if (sonifyDroneOsc) sonifyDroneOsc.type = wave;
    if (sonifyDroneGain && audioCtx) {
      sonifyDroneGain.gain.setTargetAtTime(level, audioCtx.currentTime, 0.04);
    }
  }

  function stopSonifyLabAudio(options = {}) {
    const hardMute = options.hardMute !== false;
    stopSonifyDrone(true);
    stopAllInstrumentVoices();
    instrumentHeldRoots.clear();
    instrumentRootNotes.clear();
    stopArpTimer();
    setSonifyInstrumentMute(true, true);
    sonifyHardMuted = hardMute;
    if (!hardMute) setSonifyInstrumentMute(false);
    updateSonifyInfo("Lab Sonico detenido.");
  }

  window.updateSonifyInfo = updateSonifyInfo;
  window.refreshSonifyPauseButton = refreshSonifyPauseButton;
  window.refreshSonifyDroneParams = refreshSonifyDroneParams;
  window.stopSonifyLabAudio = stopSonifyLabAudio;
})();
