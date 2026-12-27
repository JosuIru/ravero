/**
 * Audio Recording Subsystem
 * Sistema de grabación de audio con soporte para dispositivos, monitorización y clips
 * Extraído de app.js - FASE 7
 */
(function() {
  'use strict';

  // ========== CONSTANTES ==========
  const AUDIO_RECORDING_STORAGE_KEY = "neon-grid-audio-clips-v1";
  const SUPPORTED_AUDIO_FORMATS = ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav"];
  const MAX_RECORDING_DURATION_MS = 600000;

  // ========== ESTADO ==========
  const audioRecordingState = {
    isRecording: false,
    isPaused: false,
    isMonitoring: false,
    mediaRecorder: null,
    audioStream: null,
    audioChunks: [],
    recordingStartTime: 0,
    recordingDuration: 0,
    selectedInputDevice: null,
    inputDevices: [],
    monitorGain: null,
    analyserNode: null,
    recordedClips: [],
    nextClipId: 1,
    countInEnabled: true,
    countInBars: 1,
    punchInEnabled: false,
    punchInStart: 0,
    punchOutEnd: 0,
    inputLevel: 0,
    clipboardClip: null,
  };

  let inputLevelMeterBuffer = null;
  let inputLevelMeterBufferSize = 0;
  // ids de rAF para cancelar el bucle anterior antes de relanzar y evitar
  // bucles duplicados (reabrir el panel o una carrera async arrancaba un 2o
  // bucle sin matar el 1o → CPU acumulada, peor en móvil).
  let inputLevelMeterRafId = null;
  let recordingDurationRafId = null;

  // ========== AUDIO CONTEXT HELPER ==========

  function getAudioContext() {
    if (typeof window.audioCtx !== "undefined" && window.audioCtx) {
      if (window.AudioContextManager && window.AudioContextManager.setAudioContext) {
        window.AudioContextManager.setAudioContext(window.audioCtx);
      }
      return window.audioCtx;
    }
    if (window.AudioContextManager && window.AudioContextManager.getAudioContext) {
      const moduleCtx = window.AudioContextManager.getAudioContext(true);
      if (moduleCtx) return moduleCtx;
    }
    if (!window._neonGridAudioContext) {
      console.warn("[getAudioContext] audioCtx no disponible, creando contexto de emergencia");
      window._neonGridAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return window._neonGridAudioContext;
  }

  // ========== FUNCIONES PRINCIPALES ==========

  async function initAudioRecording() {
    try {
      loadAudioClipsFromStorage();
      await enumerateAudioInputDevices();
      navigator.mediaDevices.addEventListener("devicechange", enumerateAudioInputDevices);
      if (typeof window.devLog === "function") {
        window.devLog("AudioRecording", " Sistema de grabación inicializado");
      }
    } catch (error) {
      console.error("[AudioRecording] Error inicializando:", error);
    }
  }

  async function enumerateAudioInputDevices() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      audioRecordingState.inputDevices = devices.filter(function(d) { return d.kind === "audioinput"; });
      if (!audioRecordingState.selectedInputDevice && audioRecordingState.inputDevices.length > 0) {
        audioRecordingState.selectedInputDevice = audioRecordingState.inputDevices[0].deviceId;
      }
      renderAudioInputSelector();
      console.log("[AudioRecording] " + audioRecordingState.inputDevices.length + " dispositivos de entrada encontrados");
    } catch (error) {
      console.error("[AudioRecording] Error enumerando dispositivos:", error);
    }
  }

  async function getAudioInputStream(deviceId) {
    deviceId = deviceId || null;
    try {
      const constraints = {
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 48000,
          channelCount: 2,
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      audioRecordingState.audioStream = stream;
      return stream;
    } catch (error) {
      console.error("[AudioRecording] Error obteniendo stream:", error);
      if (error.name === "NotAllowedError") {
        (window.showToast ? window.showToast("Permiso de micrófono denegado. Por favor, permite el acceso al micrófono.", { severity: "warning" }) : window.alert("Permiso de micrófono denegado. Por favor, permite el acceso al micrófono."));
      }
      return null;
    }
  }

  async function startInputMonitoring() {
    if (audioRecordingState.isMonitoring) return;
    const stream = await getAudioInputStream(audioRecordingState.selectedInputDevice);
    if (!stream) return;

    const audioContext = getAudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    audioRecordingState.monitorGain = audioContext.createGain();
    audioRecordingState.monitorGain.gain.value = 0.8;
    audioRecordingState.analyserNode = audioContext.createAnalyser();
    audioRecordingState.analyserNode.fftSize = 256;

    source.connect(audioRecordingState.analyserNode);
    source.connect(audioRecordingState.monitorGain);
    audioRecordingState.monitorGain.connect(audioContext.destination);
    audioRecordingState.isMonitoring = true;
    if (inputLevelMeterRafId !== null) cancelAnimationFrame(inputLevelMeterRafId);
    updateInputLevelMeter();
    renderRecordingControls();
    if (typeof window.devLog === "function") {
      window.devLog("AudioRecording", " Monitorización iniciada");
    }
  }

  function stopInputMonitoring() {
    if (!audioRecordingState.isMonitoring) return;
    if (audioRecordingState.monitorGain) {
      audioRecordingState.monitorGain.disconnect();
      audioRecordingState.monitorGain = null;
    }
    if (audioRecordingState.audioStream) {
      audioRecordingState.audioStream.getTracks().forEach(function(track) { track.stop(); });
      audioRecordingState.audioStream = null;
    }
    audioRecordingState.isMonitoring = false;
    if (inputLevelMeterRafId !== null) { cancelAnimationFrame(inputLevelMeterRafId); inputLevelMeterRafId = null; }
    audioRecordingState.analyserNode = null;
    renderRecordingControls();
    if (typeof window.devLog === "function") {
      window.devLog("AudioRecording", " Monitorización detenida");
    }
  }

  function updateInputLevelMeter() {
    if (!audioRecordingState.isMonitoring || !audioRecordingState.analyserNode) { inputLevelMeterRafId = null; return; }
    var binCount = audioRecordingState.analyserNode.frequencyBinCount;
    if (!inputLevelMeterBuffer || inputLevelMeterBufferSize !== binCount) {
      inputLevelMeterBuffer = new Uint8Array(binCount);
      inputLevelMeterBufferSize = binCount;
    }
    audioRecordingState.analyserNode.getByteFrequencyData(inputLevelMeterBuffer);
    var sum = 0;
    for (var i = 0; i < inputLevelMeterBuffer.length; i++) {
      sum += inputLevelMeterBuffer[i] * inputLevelMeterBuffer[i];
    }
    var rms = Math.sqrt(sum / inputLevelMeterBuffer.length);
    audioRecordingState.inputLevel = rms / 255;

    var levelMeter = typeof window.getEl === "function" ? window.getEl("inputLevelMeter") : document.getElementById("inputLevelMeter");
    if (levelMeter) {
      levelMeter.style.transform = "scaleX(" + audioRecordingState.inputLevel + ")";
      levelMeter.className = "input-level-bar" + (audioRecordingState.inputLevel > 0.9 ? " clipping" : "");
    }
    inputLevelMeterRafId = requestAnimationFrame(updateInputLevelMeter);
  }

  async function startRecording(options) {
    options = options || {};
    if (audioRecordingState.isRecording) return;
    if (!audioRecordingState.audioStream) {
      var stream = await getAudioInputStream(audioRecordingState.selectedInputDevice);
      if (!stream) return;
    }
    var mimeType = SUPPORTED_AUDIO_FORMATS.find(function(format) { return MediaRecorder.isTypeSupported(format); });
    if (!mimeType) {
      console.error("[AudioRecording] No se encontró formato de audio soportado");
      return;
    }
    if (audioRecordingState.countInEnabled && options.withCountIn !== false) {
      await performCountIn();
    }
    try {
      audioRecordingState.mediaRecorder = new MediaRecorder(audioRecordingState.audioStream, {
        mimeType: mimeType,
        audioBitsPerSecond: 256000,
      });
      audioRecordingState.audioChunks = [];
      audioRecordingState.mediaRecorder.ondataavailable = function(event) {
        if (event.data.size > 0) {
          audioRecordingState.audioChunks.push(event.data);
        }
      };
      audioRecordingState.mediaRecorder.onstop = function() {
        processRecordedAudio();
      };
      audioRecordingState.mediaRecorder.start(100);
      audioRecordingState.isRecording = true;
      audioRecordingState.recordingStartTime = Date.now();
      if (recordingDurationRafId !== null) cancelAnimationFrame(recordingDurationRafId);
      updateRecordingDuration();
      renderRecordingControls();
      if (typeof window.devLog === "function") {
        window.devLog("AudioRecording", " Grabación iniciada");
      }
    } catch (error) {
      console.error("[AudioRecording] Error iniciando grabación:", error);
    }
  }

  async function performCountIn() {
    var beatsPerBar = 4;
    var totalBeats = audioRecordingState.countInBars * beatsPerBar;
    var beatDuration = 60000 / (window.state && window.state.bpm ? window.state.bpm : 120);
    var countInDisplay = document.getElementById("countInDisplay");
    if (countInDisplay) countInDisplay.style.display = "flex";

    for (var beat = 0; beat < totalBeats; beat++) {
      var beatInBar = (beat % beatsPerBar) + 1;
      if (countInDisplay) {
        countInDisplay.textContent = beatInBar;
        countInDisplay.classList.add("pulse");
      }
      playMetronomeClick(beat % beatsPerBar === 0);
      await new Promise(function(resolve) { setTimeout(resolve, beatDuration); });
      if (countInDisplay) countInDisplay.classList.remove("pulse");
    }
    if (countInDisplay) countInDisplay.style.display = "none";
  }

  function playMetronomeClick(isDownbeat) {
    var audioContext = getAudioContext();
    var oscillator = audioContext.createOscillator();
    var gainNode = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = isDownbeat ? 1000 : 800;
    gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.05);
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.05);
  }

  function pauseRecording() {
    if (!audioRecordingState.isRecording || audioRecordingState.isPaused) return;
    if (audioRecordingState.mediaRecorder && audioRecordingState.mediaRecorder.state === "recording") {
      audioRecordingState.mediaRecorder.pause();
      audioRecordingState.isPaused = true;
      renderRecordingControls();
    }
  }

  function resumeRecording() {
    if (!audioRecordingState.isRecording || !audioRecordingState.isPaused) return;
    if (audioRecordingState.mediaRecorder && audioRecordingState.mediaRecorder.state === "paused") {
      audioRecordingState.mediaRecorder.resume();
      audioRecordingState.isPaused = false;
      renderRecordingControls();
    }
  }

  function stopRecording() {
    if (!audioRecordingState.isRecording) return;
    if (audioRecordingState.mediaRecorder && audioRecordingState.mediaRecorder.state !== "inactive") {
      audioRecordingState.mediaRecorder.stop();
    }
    audioRecordingState.isRecording = false;
    if (recordingDurationRafId !== null) { cancelAnimationFrame(recordingDurationRafId); recordingDurationRafId = null; }
    audioRecordingState.isPaused = false;
    audioRecordingState.recordingDuration = Date.now() - audioRecordingState.recordingStartTime;
    renderRecordingControls();
  }

  function updateRecordingDuration() {
    if (!audioRecordingState.isRecording) { recordingDurationRafId = null; return; }
    var elapsed = Date.now() - audioRecordingState.recordingStartTime;
    var seconds = Math.floor(elapsed / 1000);
    var minutes = Math.floor(seconds / 60);
    var displaySeconds = seconds % 60;
    var durationDisplay = document.getElementById("recordingDuration");
    if (durationDisplay) {
      durationDisplay.textContent = minutes.toString().padStart(2, "0") + ":" + displaySeconds.toString().padStart(2, "0");
    }
    if (elapsed >= MAX_RECORDING_DURATION_MS) {
      recordingDurationRafId = null;
      stopRecording();
      return;
    }
    recordingDurationRafId = requestAnimationFrame(updateRecordingDuration);
  }

  async function processRecordedAudio() {
    if (audioRecordingState.audioChunks.length === 0) return;
    var blob = new Blob(audioRecordingState.audioChunks, { type: audioRecordingState.audioChunks[0].type });
    var arrayBuffer = await blob.arrayBuffer();
    var audioContext = getAudioContext();

    try {
      var audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      var clip = {
        id: "audio_clip_" + audioRecordingState.nextClipId++,
        name: "Recording " + new Date().toLocaleTimeString(),
        blob: blob,
        buffer: audioBuffer,
        duration: audioBuffer.duration,
        sampleRate: audioBuffer.sampleRate,
        channels: audioBuffer.numberOfChannels,
        waveform: generateWaveformData(audioBuffer),
        createdAt: Date.now(),
      };
      audioRecordingState.recordedClips.push(clip);
      saveAudioClipsToStorage();
      renderAudioClipsList();
      console.log("[AudioRecording] Clip creado: " + clip.name + " (" + clip.duration.toFixed(2) + "s)");
    } catch (error) {
      console.error("[AudioRecording] Error procesando audio:", error);
    }
  }

  function generateWaveformData(audioBuffer) {
    var rawData = audioBuffer.getChannelData(0);
    var samples = 100;
    var blockSize = Math.floor(rawData.length / samples);
    var waveform = [];
    for (var i = 0; i < samples; i++) {
      var sum = 0;
      for (var j = 0; j < blockSize; j++) {
        sum += Math.abs(rawData[i * blockSize + j]);
      }
      waveform.push(sum / blockSize);
    }
    var max = Math.max.apply(null, waveform);
    return waveform.map(function(v) { return v / max; });
  }

  function playAudioClip(clipId) {
    var clip = audioRecordingState.recordedClips.find(function(c) { return c.id === clipId; });
    if (!clip || !clip.buffer) return;
    var audioContext = getAudioContext();
    var source = audioContext.createBufferSource();
    source.buffer = clip.buffer;
    source.connect(audioContext.destination);
    source.start();
  }

  function deleteAudioClip(clipId) {
    var idx = audioRecordingState.recordedClips.findIndex(function(c) { return c.id === clipId; });
    if (idx !== -1) {
      audioRecordingState.recordedClips.splice(idx, 1);
      saveAudioClipsToStorage();
      renderAudioClipsList();
    }
  }

  function renameAudioClip(clipId, newName) {
    var clip = audioRecordingState.recordedClips.find(function(c) { return c.id === clipId; });
    if (clip) {
      clip.name = (newName.trim().slice(0, 50) || clip.name);
      saveAudioClipsToStorage();
      renderAudioClipsList();
    }
  }

  function addAudioClipToArrangement(clipId, startBar) {
    startBar = startBar || 0;
    var clip = audioRecordingState.recordedClips.find(function(c) { return c.id === clipId; });
    if (!clip) return;
    if (window.arrangementState) {
      var arrangementClip = {
        id: "arr_" + clip.id + "_" + Date.now(),
        audioClipId: clip.id,
        name: clip.name,
        startBar: startBar,
        duration: clip.duration,
        trackId: null,
      };
      window.arrangementState.clips.push(arrangementClip);
      if (typeof window.renderArrangement === "function") window.renderArrangement();
    }
  }

  function saveAudioClipsToStorage() {
    try {
      var clipsData = audioRecordingState.recordedClips.map(function(clip) {
        return {
          id: clip.id,
          name: clip.name,
          duration: clip.duration,
          sampleRate: clip.sampleRate,
          channels: clip.channels,
          waveform: clip.waveform,
          createdAt: clip.createdAt,
        };
      });
      localStorage.setItem(AUDIO_RECORDING_STORAGE_KEY, JSON.stringify(clipsData));
    } catch (e) {
      console.warn("[AudioRecording] Error guardando clips:", e);
    }
  }

  function loadAudioClipsFromStorage() {
    try {
      var data = localStorage.getItem(AUDIO_RECORDING_STORAGE_KEY);
      if (data) {
        var clips = JSON.parse(data);
        clips.forEach(function(clip) {
          audioRecordingState.recordedClips.push({
            id: clip.id,
            name: clip.name,
            duration: clip.duration,
            sampleRate: clip.sampleRate,
            channels: clip.channels,
            waveform: clip.waveform,
            createdAt: clip.createdAt,
            buffer: null,
            blob: null,
          });
        });
        audioRecordingState.nextClipId = clips.length + 1;
      }
    } catch (e) {
      console.warn("[AudioRecording] Error cargando clips:", e);
    }
  }

  // ========== UI RENDERING ==========

  function renderAudioInputSelector() {
    var container = document.getElementById("audioInputSelector");
    if (!container) return;
    var options = audioRecordingState.inputDevices.map(function(d) {
      var selected = d.deviceId === audioRecordingState.selectedInputDevice ? " selected" : "";
      var label = d.label || ("Micrófono " + d.deviceId.slice(0, 8));
      return '<option value="' + d.deviceId + '"' + selected + '>' + label + '</option>';
    }).join("");
    container.innerHTML = '<select onchange="audioRecordingState.selectedInputDevice = this.value">' + options + '</select>';
  }

  function renderRecordingControls() {
    var container = document.getElementById("recordingControls");
    if (!container) return;
    var isRec = audioRecordingState.isRecording;
    var isPaused = audioRecordingState.isPaused;
    var isMon = audioRecordingState.isMonitoring;

    var html = '<div class="recording-controls">';
    html += '<button onclick="' + (isMon ? 'stopInputMonitoring' : 'startInputMonitoring') + '()" class="' + (isMon ? 'active' : '') + '">';
    html += isMon ? '🎧 Monitor ON' : '🎧 Monitor';
    html += '</button>';
    html += '<button onclick="' + (isRec ? 'stopRecording' : 'startRecording') + '()" class="' + (isRec ? 'recording' : '') + '">';
    html += isRec ? '⏹️ Detener' : '⏺️ Grabar';
    html += '</button>';
    if (isRec) {
      html += '<button onclick="' + (isPaused ? 'resumeRecording' : 'pauseRecording') + '()">';
      html += isPaused ? '▶️ Continuar' : '⏸️ Pausar';
      html += '</button>';
    }
    html += '<span id="recordingDuration">' + (isRec ? '00:00' : '') + '</span>';
    html += '</div>';
    html += '<div class="input-level-container"><div id="inputLevelMeter" class="input-level-bar"></div></div>';
    container.innerHTML = html;
  }

  function renderAudioClipsList() {
    var container = document.getElementById("audioClipsList");
    if (!container) return;
    if (audioRecordingState.recordedClips.length === 0) {
      container.innerHTML = '<p class="no-clips">No hay clips grabados</p>';
      return;
    }
    var html = audioRecordingState.recordedClips.map(function(clip) {
      var waveformSvg = renderWaveformSVG(clip.waveform || []);
      var duration = clip.duration ? clip.duration.toFixed(2) : '?';
      return '<div class="audio-clip-item" data-clip-id="' + clip.id + '">' +
        '<div class="clip-waveform">' + waveformSvg + '</div>' +
        '<div class="clip-info">' +
        '<input type="text" value="' + clip.name + '" onchange="renameAudioClip(\'' + clip.id + '\', this.value)">' +
        '<span class="clip-duration">' + duration + 's</span>' +
        '</div>' +
        '<div class="clip-actions">' +
        '<button onclick="playAudioClip(\'' + clip.id + '\')" title="Reproducir">▶️</button>' +
        '<button onclick="addAudioClipToArrangement(\'' + clip.id + '\')" title="Añadir al arreglo">➕</button>' +
        '<button onclick="deleteAudioClip(\'' + clip.id + '\')" title="Eliminar">🗑️</button>' +
        '</div>' +
        '</div>';
    }).join('');
    container.innerHTML = html;
  }

  function renderWaveformSVG(waveformData) {
    var width = 150;
    var height = 30;
    var points = [];
    for (let i = 0; i < waveformData.length; i++) {
      const x = (i / waveformData.length) * width;
      const y = height / 2 - waveformData[i] * (height / 2) * 0.9;
      points.push(x + "," + y);
    }
    for (let i = waveformData.length - 1; i >= 0; i--) {
      const x = (i / waveformData.length) * width;
      const y = height / 2 + waveformData[i] * (height / 2) * 0.9;
      points.push(x + "," + y);
    }
    return '<svg viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="none">' +
      '<polygon points="' + points.join(" ") + '" fill="currentColor" opacity="0.7"/>' +
      '</svg>';
  }

  // ========== EXPORTS ==========
  window.audioRecordingState = audioRecordingState;
  window.initAudioRecording = initAudioRecording;
  window.enumerateAudioInputDevices = enumerateAudioInputDevices;
  window.getAudioInputStream = getAudioInputStream;
  window.startInputMonitoring = startInputMonitoring;
  window.stopInputMonitoring = stopInputMonitoring;
  window.startRecording = startRecording;
  window.pauseRecording = pauseRecording;
  window.resumeRecording = resumeRecording;
  window.stopRecording = stopRecording;
  window.playAudioClip = playAudioClip;
  window.deleteAudioClip = deleteAudioClip;
  window.renameAudioClip = renameAudioClip;
  window.addAudioClipToArrangement = addAudioClipToArrangement;
  window.renderAudioInputSelector = renderAudioInputSelector;
  window.renderRecordingControls = renderRecordingControls;
  window.renderAudioClipsList = renderAudioClipsList;
  window.getAudioContext = getAudioContext;

  window.AUDIO_RECORDING_STORAGE_KEY = AUDIO_RECORDING_STORAGE_KEY;
  window.SUPPORTED_AUDIO_FORMATS = SUPPORTED_AUDIO_FORMATS;
  window.MAX_RECORDING_DURATION_MS = MAX_RECORDING_DURATION_MS;

  console.log('[AudioRecording] Subsistema cargado (18 funciones exportadas)');
})();
