/**
 * ============================================================================
 * EXPORT STEMS + MASTER WAV — captura en tiempo real (una sola pasada)
 * ============================================================================
 *
 * OJO, ESTO YA NO ES LA ÚNICA VÍA (2026-07-27): src/export/offline-song-export.js exporta
 * máster y stems OFFLINE, más rápido que tiempo real y con los stems alineados por
 * construcción (una sola pasada multicanal). Reaprovecha el render offline del motor que
 * usa el modo Radio. Esta captura en vivo sigue valiendo para grabar lo que suena AHORA
 * —una toma concreta, con los mandos donde estén— pero para exportar una canción, la vía
 * offline es mejor en todo. El párrafo siguiente explica por qué se hizo así en su día.
 *
 * No existía render offline funcional POR ESTE CAMINO (renderProjectToContext y
 * ProExporter.renderAudio renderizan SILENCIO). Y como el motor es generativo
 * (cada vuelta suena distinto), los stems SOLO cuadran entre sí si se capturan
 * SIMULTÁNEAMENTE. Por eso esto graba en tiempo real con taps en paralelo:
 *
 *   masterOutputGain → recorder "Master"   (mezcla final con FX globales)
 *   drumsBus         → recorder "Drums"     (toda la percusión)
 *   musicBus         → recorder "Instruments" (synths + samples reales + bajo;
 *                       instrumentPdcDelay y el bajo desembocan en musicBus)
 *
 * Cada tap es ADITIVO (Web Audio reparte la señal en abanico): conectar un
 * destino extra NO altera el camino al master. El nodo grabador se mantiene
 * "vivo" en el grafo vía una ganancia a 0 hacia destination (silenciosa).
 *
 * Stems = pre-bus-de-master (sin el limitado/EQ del master), que es justo lo
 * que un productor quiere para remezclar. El FX global (reverb/delay) vive solo
 * en el stem Master, porque sus returns van directos al masterBus.
 */
(function () {
  'use strict';

  // Worklet grabador: LEE el input y acumula bloques (NO escribe output — eso
  // rompía el procesado en Chrome); los vuelca al hilo principal cada ~8192 frames
  // y al parar. Al nodo lo mantiene vivo el keep-alive (ganancia 0 → destination).
  const RECORDER_WORKLET_SOURCE = `
    class NGStemRecorder extends AudioWorkletProcessor {
      constructor() {
        super();
        this._recording = false;
        this._bufL = [];
        this._bufR = [];
        this._frames = 0;
        this.port.onmessage = (event) => {
          if (event.data === 'start') { this._recording = true; this._bufL = []; this._bufR = []; this._frames = 0; }
          else if (event.data === 'stop') { this._flush(); this._recording = false; }
        };
      }
      _flush() {
        if (!this._bufL.length) return;
        this.port.postMessage({ left: this._bufL, right: this._bufR });
        this._bufL = [];
        this._bufR = [];
        this._frames = 0;
      }
      process(inputs) {
        // IMPORTANTE: NO escribir en 'outputs'. Verificado en vivo en Chrome: si el
        // worklet hace pass-through (output[ch].set(input[ch])) con outputChannelCount
        // forzado, el motor deja de llamar a process() tras el primer quantum (captura
        // de 128 frames = 2.9ms). Basta con LEER el input y acumular; al nodo lo
        // mantiene "vivo" la conexión a la ganancia 0 → destination (keep-alive).
        const input = inputs[0];
        if (this._recording && input && input[0] && input[0].length) {
          this._bufL.push(input[0].slice(0));
          this._bufR.push((input[1] || input[0]).slice(0));
          this._frames += input[0].length;
          if (this._frames >= 8192) this._flush();
        }
        return true;
      }
    }
    registerProcessor('ng-stem-recorder', NGStemRecorder);
  `;

  let workletModuleReady = false;

  async function ensureWorkletModule(audioContext) {
    if (workletModuleReady) return true;
    const blob = new Blob([RECORDER_WORKLET_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    try {
      await audioContext.audioWorklet.addModule(url);
      workletModuleReady = true;
    } catch (error) {
      console.error('[StemsExport] no se pudo cargar el worklet grabador:', error);
      workletModuleReady = false;
    } finally {
      URL.revokeObjectURL(url);
    }
    return workletModuleReady;
  }

  // Crea un grabador colgado de sourceNode. Devuelve helpers start/stop/teardown.
  function createTap(audioContext, sourceNode, silentSink) {
    const recorder = new AudioWorkletNode(audioContext, 'ng-stem-recorder', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
    });
    const blocksLeft = [];
    const blocksRight = [];
    recorder.port.onmessage = (event) => {
      const data = event.data;
      if (!data || !data.left) return;
      for (let i = 0; i < data.left.length; i += 1) {
        blocksLeft.push(data.left[i]);
        blocksRight.push(data.right[i]);
      }
    };
    sourceNode.connect(recorder);   // TAP aditivo (no altera el camino al master)
    recorder.connect(silentSink);   // keep-alive silencioso (ganancia 0 → destination)
    return {
      start() { recorder.port.postMessage('start'); },
      stop() { recorder.port.postMessage('stop'); },
      teardown() {
        try { sourceNode.disconnect(recorder); } catch (e) { /* ya desconectado */ }
        try { recorder.disconnect(); } catch (e) { /* ya desconectado */ }
      },
      buildAudioBuffer() {
        const totalFrames = blocksLeft.reduce((sum, block) => sum + block.length, 0) || 1;
        const buffer = audioContext.createBuffer(2, totalFrames, audioContext.sampleRate);
        const left = buffer.getChannelData(0);
        const right = buffer.getChannelData(1);
        let offset = 0;
        for (let i = 0; i < blocksLeft.length; i += 1) {
          left.set(blocksLeft[i], offset);
          right.set(blocksRight[i], offset);
          offset += blocksLeft[i].length;
        }
        return buffer;
      },
      hasAudio() { return blocksLeft.length > 0; },
    };
  }

  // Codificador WAV PCM 16-bit estéreo.
  function audioBufferToWav(buffer) {
    const numChannels = Math.min(2, buffer.numberOfChannels);
    const sampleRate = buffer.sampleRate;
    const frames = buffer.length;
    const blockAlign = numChannels * 2;
    const dataSize = frames * blockAlign;
    const arrayBuffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(arrayBuffer);
    const writeString = (offset, text) => {
      for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels = [];
    for (let ch = 0; ch < numChannels; ch += 1) channels.push(buffer.getChannelData(ch));
    let offset = 44;
    for (let frame = 0; frame < frames; frame += 1) {
      for (let ch = 0; ch < numChannels; ch += 1) {
        let sample = Math.max(-1, Math.min(1, channels[ch][frame]));
        sample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        view.setInt16(offset, sample, true);
        offset += 2;
      }
    }
    return new Blob([arrayBuffer], { type: 'audio/wav' });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function toast(message, severity, ms) {
    if (typeof window.showToast === 'function') {
      window.showToast(message, { severity: severity || 'info', autoCloseMs: ms || 3000 });
    }
  }

  let exporting = false;

  /**
   * Captura Master + Drums + Instruments en tiempo real y descarga 3 WAV.
   * @param {Object} options { bars }
   */
  async function exportStems(options = {}) {
    if (exporting) return false;
    const audioContext = window.audioCtx;
    if (!audioContext) { toast('El motor de audio no está listo', 'error'); return false; }
    if (!window.state || !window.state.playing) {
      toast('Pon el AutoDJ o el secuenciador a sonar antes de exportar stems', 'info', 4000);
      return false;
    }
    const masterNode = window.masterOutputGain;
    const drumsNode = window.drumsBus;
    const musicNode = window.musicBus;
    if (!masterNode || !drumsNode || !musicNode) { toast('No encuentro los buses de audio', 'error'); return false; }

    const ready = await ensureWorkletModule(audioContext);
    if (!ready) { toast('No se pudo iniciar la captura de stems', 'error'); return false; }

    exporting = true;
    const bpm = Math.max(20, Number(window.state.bpm) || 120);
    const bars = Math.max(1, Math.min(64, Number(options.bars) || 8));
    const durationSeconds = (60 / bpm) * 4 * bars;

    // Sumidero silencioso compartido (keep-alive de los grabadores).
    const silentSink = audioContext.createGain();
    silentSink.gain.value = 0;
    silentSink.connect(audioContext.destination);

    const taps = [
      { name: 'master', tap: createTap(audioContext, masterNode, silentSink) },
      { name: 'drums', tap: createTap(audioContext, drumsNode, silentSink) },
      { name: 'instruments', tap: createTap(audioContext, musicNode, silentSink) },
    ];

    toast(`Grabando stems (${bars} compases, ~${Math.round(durationSeconds)}s)…`, 'info', Math.round(durationSeconds * 1000));
    try {
      taps.forEach((entry) => entry.tap.start());
      await new Promise((resolve) => setTimeout(resolve, durationSeconds * 1000));
      taps.forEach((entry) => entry.tap.stop());
      // pequeño margen para que llegue el último flush por el port
      await new Promise((resolve) => setTimeout(resolve, 120));

      let exported = 0;
      for (const entry of taps) {
        if (!entry.tap.hasAudio()) continue;
        const blob = audioBufferToWav(entry.tap.buildAudioBuffer());
        downloadBlob(blob, `neon-grid-stem-${entry.name}.wav`);
        exported += 1;
      }
      toast(exported ? `${exported} stems exportados` : 'No se capturó audio (¿estaba sonando?)',
        exported ? 'success' : 'info', 4000);
      return exported > 0;
    } catch (error) {
      console.error('[StemsExport] error durante la captura:', error);
      toast('Error capturando stems', 'error');
      return false;
    } finally {
      taps.forEach((entry) => entry.tap.teardown());
      try { silentSink.disconnect(); } catch (e) { /* ya desconectado */ }
      exporting = false;
    }
  }

  /** Igual que exportStems pero solo descarga el WAV del Master (mezcla final). */
  async function exportMasterWav(options = {}) {
    if (exporting) return false;
    const audioContext = window.audioCtx;
    if (!audioContext) { toast('El motor de audio no está listo', 'error'); return false; }
    if (!window.state || !window.state.playing) {
      toast('Pon algo a sonar antes de exportar el master', 'info', 4000);
      return false;
    }
    if (!window.masterOutputGain) { toast('No encuentro la salida master', 'error'); return false; }
    if (!(await ensureWorkletModule(audioContext))) { toast('No se pudo iniciar la captura', 'error'); return false; }

    exporting = true;
    const bpm = Math.max(20, Number(window.state.bpm) || 120);
    const bars = Math.max(1, Math.min(64, Number(options.bars) || 8));
    const durationSeconds = (60 / bpm) * 4 * bars;
    const silentSink = audioContext.createGain();
    silentSink.gain.value = 0;
    silentSink.connect(audioContext.destination);
    const tap = createTap(audioContext, window.masterOutputGain, silentSink);
    toast(`Grabando master (${bars} compases)…`, 'info', Math.round(durationSeconds * 1000));
    try {
      tap.start();
      await new Promise((resolve) => setTimeout(resolve, durationSeconds * 1000));
      tap.stop();
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (!tap.hasAudio()) { toast('No se capturó audio', 'info'); return false; }
      downloadBlob(audioBufferToWav(tap.buildAudioBuffer()), 'neon-grid-master.wav');
      toast('Master WAV exportado', 'success', 4000);
      return true;
    } finally {
      tap.teardown();
      try { silentSink.disconnect(); } catch (e) { /* ya */ }
      exporting = false;
    }
  }

  window.StemsExport = { exportStems, exportMasterWav, isExporting: () => exporting };
})();
