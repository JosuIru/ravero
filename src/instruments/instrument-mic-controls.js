// Controles del sampler de micrófono migrados del monolito app.js (lote 68).
// Estado/UI del sampler de micro: estatus, botones, limpieza de muestra y parada
// de las pistas del stream. Dependen de globals top-level de app.js (lets de estado
// instrumentMic*, instrumentSampleBuffer, instrumentCompact*) y de otros globals
// (state, document, showToast) accesibles por el entorno léxico global compartido.
(function () {
  'use strict';

  function updateInstrumentMicStatus(text, isError = false) {
    const el = document.getElementById("instrumentMicStatus");
    if (el) {
      el.textContent = text;
      el.classList.toggle("hint-error", Boolean(isError));
    }
    instrumentCompactMicText = String(text || "Sampler de micro: sin muestra cargada.");
    instrumentCompactMicError = Boolean(isError);
    refreshInstrumentCompactStatusLine();
    if (isError) showToast(text, { severity: "error", key: `mic-error:${text}` });
  }

  function refreshInstrumentMicButtons() {
    const recBtn = document.getElementById("instrumentMicRecBtn");
    const stopBtn = document.getElementById("instrumentMicStopBtn");
    const clearBtn = document.getElementById("instrumentMicClearBtn");
    const exportBtn = document.getElementById("instrumentMicExportBtn");
    if (recBtn) {
      recBtn.classList.toggle("active", instrumentMicRecording);
      recBtn.textContent = instrumentMicRecording ? "Grabando..." : "Grabar mic";
      recBtn.disabled = instrumentMicRecording;
    }
    if (stopBtn) stopBtn.disabled = !instrumentMicRecording;
    if (clearBtn) clearBtn.disabled = !instrumentSampleBuffer && !instrumentMicRecording;
    if (exportBtn) exportBtn.disabled = !instrumentSampleBuffer;
  }

  function clearInstrumentMicSample() {
    stopAllInstrumentVoices();
    state.instrumentSamplerBank = "none";
    const bankSelect = document.getElementById("instrumentSamplerBank");
    if (bankSelect) bankSelect.value = "none";
    clearInstrumentSampleMap();
    setInstrumentSampleBuffer(null, "");
  }

  function stopInstrumentMicStreamTracks() {
    if (!instrumentMicStream) return;
    instrumentMicStream.getTracks().forEach((track) => track.stop());
    instrumentMicStream = null;
  }

  // Exporta la toma actual del sampler de micro a WAV. Migrada del monolito app.js;
  // su hogar natural es este módulo (ya gestiona instrumentSampleBuffer/Name y el
  // estatus). Deps window-accesibles: audioBufferToWav, downloadBlob; instrumentSampleBuffer
  // e instrumentSampleName son lets top-level de app.js (entorno léxico global compartido).
  function exportInstrumentSampleTake() {
    if (!instrumentSampleBuffer) {
      updateInstrumentMicStatus("Sampler de micro: no hay ninguna toma para exportar.", true);
      return;
    }
    const wav = audioBufferToWav(instrumentSampleBuffer);
    const safeName = (instrumentSampleName || "mic-take").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
    downloadBlob(wav, `${safeName || "mic-take"}.wav`);
  }

  window.updateInstrumentMicStatus = updateInstrumentMicStatus;
  window.refreshInstrumentMicButtons = refreshInstrumentMicButtons;
  window.clearInstrumentMicSample = clearInstrumentMicSample;
  window.stopInstrumentMicStreamTracks = stopInstrumentMicStreamTracks;
  window.exportInstrumentSampleTake = exportInstrumentSampleTake;
})();
