// Importación/grabación del sampler de instrumento, migrado del monolito app.js.
// Cubre: grabación por micrófono (MediaRecorder), import de un sample suelto y de un
// multisample por archivos con nota en el nombre. Comparten el helper privado
// decodeInstrumentMicBlob (también lo usa importSongFromFile, por eso se expone a window).
//
// MIGRACIÓN (no dedup): los consumidores (instrument-controls.js) usan typeof+llamada
// bare → caen a window.X. Las deps externas son window-accesibles (createAudioGraph,
// attachChannelControls, mapWithConcurrency, parseMidiFromSampleFilename,
// setInstrumentSampleBuffer, updateInstrumentMicStatus…) y el ESTADO (lets
// instrumentSample*/instrumentMic*) SIGUE en app.js: estas funciones lo leen/escriben por
// el entorno léxico global compartido entre <script> clásicos (escritura cruzada probada).
(function () {
  'use strict';

  async function decodeInstrumentMicBlob(blob) {
    if (!blob || blob.size === 0) return null;
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
    }
    if (audioCtx.state === "suspended") await audioCtx.resume();
    const srcBuffer = await blob.arrayBuffer();
    return audioCtx.decodeAudioData(srcBuffer.slice(0));
  }

  async function importInstrumentMultisampleFromFiles(files) {
    const list = Array.from(files || []).filter((file) => file && file.size > 0);
    if (!list.length) return;
    try {
      if (!audioCtx) {
        createAudioGraph();
        attachChannelControls();
      }
      if (audioCtx.state === "suspended") await audioCtx.resume();
      const baseByMidi = new Map();
      const releaseByMidi = new Map();
      const hw = Math.max(2, Number(navigator.hardwareConcurrency || 4));
      const concurrency = Math.max(2, Math.min(4, Math.floor(hw / 2)));
      let completed = 0;
      updateInstrumentMicStatus(`Sampler de micro: analizando ${list.length} archivos...`);
      const parsedEntries = await mapWithConcurrency(
        list,
        async (file, index) => {
          try {
            const decoded = await decodeInstrumentMicBlob(file);
            const midi = parseMidiFromSampleFilename(file.name);
            if (!decoded || !Number.isFinite(midi)) return null;
            return {
              midi,
              buffer: decoded,
              isRelease: isReleaseSampleFilename(file.name),
              name: file.name ? file.name.replace(/\.[^/.]+$/, "") : `sample-${index + 1}`,
            };
          } catch {
            return null;
          } finally {
            completed += 1;
            updateInstrumentMicStatus(`Sampler de micro: procesando ${completed}/${list.length}...`);
          }
        },
        concurrency,
      );
      parsedEntries.filter(Boolean).forEach((entry) => {
        const target = entry.isRelease ? releaseByMidi : baseByMidi;
        if (!target.has(entry.midi)) target.set(entry.midi, []);
        target.get(entry.midi).push(entry);
      });
      const mapped = Array.from(baseByMidi.entries()).map(([midi, entries]) => ({
        midi,
        name: entries[0]?.name || `sample-${midi}`,
        buffer: entries[0]?.buffer || null,
        buffers: entries.map((entry) => entry.buffer).filter(Boolean),
        releaseBuffers: (releaseByMidi.get(midi) || []).map((entry) => entry.buffer).filter(Boolean),
      })).filter((entry) => entry.buffer);
      if (!mapped.length) {
        updateInstrumentMicStatus("Sampler de micro: el multisample necesita nombres con nota (ej: Violin_C4.wav).", true);
        return;
      }
      mapped.sort((a, b) => a.midi - b.midi);
      instrumentSampleMap = mapped;
      instrumentSampleVariantBuffers = [];
      instrumentSampleVariantIndex = 0;
      instrumentSampleBuffer = mapped[0].buffer;
      instrumentSampleName = `Multi ${mapped.length} zonas`;
      window.__instrumentSampleMapBank = "none"; // multisample del usuario, no un banco con nombre
      state.instrumentSamplerBank = "none";
      const bankSelect = document.getElementById("instrumentSamplerBank");
      if (bankSelect) bankSelect.value = "none";
      state.instrumentSampleRootMidi = mapped[Math.floor(mapped.length / 2)].midi;
      const rootInput = document.getElementById("instrumentSampleRoot");
      if (rootInput) rootInput.value = String(state.instrumentSampleRootMidi);
      if (state.instrumentPreset !== "mic-sample") {
        state.instrumentPreset = "mic-sample";
        const select = document.getElementById("instrumentSelect");
        if (select) select.value = "mic-sample";
      }
      const releaseCount = mapped.reduce((sum, zone) => sum + zone.releaseBuffers.length, 0);
      const layerCount = mapped.reduce((sum, zone) => sum + zone.buffers.length, 0);
      updateInstrumentMicStatus(`Sampler de micro: multisample cargado (${mapped.length} zonas, ${layerCount} capas, ${releaseCount} releases).`);
      refreshInstrumentMicButtons();
    } catch {
      updateInstrumentMicStatus("Sampler de micro: error al importar el multisample.", true);
    }
  }

  async function startInstrumentMicRecording() {
    if (instrumentMicRecording) return;
    if (typeof MediaRecorder === "undefined") {
      updateInstrumentMicStatus("Sampler de micro: MediaRecorder no está soportado en este navegador.", true);
      return;
    }
    if (!hasGetUserMediaSupport()) {
      const base = !isSecureMediaContext()
        ? "Sampler de micro: getUserMedia no está disponible (requiere HTTPS o localhost)."
        : "Sampler de micro: getUserMedia no está disponible en este navegador/WebView.";
      updateInstrumentMicStatus(base, true);
      return;
    }
    try {
      if (!audioCtx) {
        createAudioGraph();
        attachChannelControls();
      }
      if (audioCtx.state === "suspended") await audioCtx.resume();

      instrumentMicStream = await getUserMediaCompat({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      instrumentMicChunks = [];
      instrumentMicRecorder = new MediaRecorder(instrumentMicStream);
      instrumentMicRecorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) instrumentMicChunks.push(event.data);
      });
      instrumentMicRecorder.addEventListener("stop", async () => {
        try {
          const mimeType = instrumentMicRecorder?.mimeType || "audio/webm";
          const blob = new Blob(instrumentMicChunks, { type: mimeType });
          instrumentMicChunks = [];
          if (!blob.size) {
            updateInstrumentMicStatus("Sampler de micro: la grabación quedó vacía.", true);
            return;
          }
          const decoded = await decodeInstrumentMicBlob(blob);
          if (!decoded) {
            updateInstrumentMicStatus("Sampler de micro: no se pudo decodificar el audio.", true);
            return;
          }
          const takeName = `Mic Take ${new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
          state.instrumentSamplerBank = "none";
          instrumentSampleVariantBuffers = [];
          instrumentSampleVariantIndex = 0;
          clearInstrumentSampleMap();
          const bankSelect = document.getElementById("instrumentSamplerBank");
          if (bankSelect) bankSelect.value = "none";
          setInstrumentSampleBuffer(decoded, takeName);
        } catch {
          updateInstrumentMicStatus("Sampler de micro: error al procesar la grabación.", true);
        } finally {
          stopInstrumentMicStreamTracks();
          instrumentMicRecorder = null;
          instrumentMicRecording = false;
          refreshInstrumentMicButtons();
        }
      });
      instrumentMicRecorder.start();
      instrumentMicRecording = true;
      updateInstrumentMicStatus("Sampler de micro: grabando toma...");
      refreshInstrumentMicButtons();
    } catch (err) {
      stopInstrumentMicStreamTracks();
      instrumentMicRecorder = null;
      instrumentMicRecording = false;
      refreshInstrumentMicButtons();
      updateInstrumentMicStatus(getInstrumentMicAccessErrorMessage(err), true);
    }
  }

  async function importInstrumentSampleFromFile(file) {
    if (!file) return;
    try {
      const decoded = await decodeInstrumentMicBlob(file);
      if (!decoded) {
        updateInstrumentMicStatus("Sampler de micro: no se pudo leer el archivo.", true);
        return;
      }
      const name = file.name ? file.name.replace(/\.[^/.]+$/, "") : "Toma importada";
      state.instrumentSamplerBank = "none";
      instrumentSampleVariantBuffers = [];
      instrumentSampleVariantIndex = 0;
      clearInstrumentSampleMap();
      const bankSelect = document.getElementById("instrumentSamplerBank");
      if (bankSelect) bankSelect.value = "none";
      setInstrumentSampleBuffer(decoded, name);
    } catch {
      updateInstrumentMicStatus("Sampler de micro: archivo inválido o formato no soportado.", true);
    }
  }

  window.decodeInstrumentMicBlob = decodeInstrumentMicBlob;
  window.importInstrumentMultisampleFromFiles = importInstrumentMultisampleFromFiles;
  window.startInstrumentMicRecording = startInstrumentMicRecording;
  window.importInstrumentSampleFromFile = importInstrumentSampleFromFile;
})();
