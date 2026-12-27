/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Feature Panels                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Lógica de inicialización para todos los feature panels:                 ║
 * ║  - Comping, Step Sequencer Pro, Score Editor                             ║
 * ║  - Spectral Editor, Spatial Audio, Drum Kit Designer                     ║
 * ║  - Modular Routing, Video Sync, Tempo Detection, Freeze/Bounce          ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // COMPING PANEL
  // ============================================

  class CompingPanel {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.takes = [];
      this.activeTake = null;
      this.compRegions = [];
      this.crossfadeDuration = 10; // ms
      this.mediaRecorder = null;
      this.recordedChunks = [];
      this.isRecording = false;
      this.recordingStream = null;
    }

    init() {
      this._setupUI();
      this._attachEvents();
    }

    _setupUI() {
      const panel = document.getElementById('compingPanel');
      if (!panel) return;

      const takesList = panel.querySelector('#takesList');
      if (takesList) {
        this._renderTakesList(takesList);
      }
    }

    _renderTakesList(container) {
      if (this.takes.length === 0) {
        container.innerHTML = '<p class="hint">No hay takes grabados. Graba tu primera toma.</p>';
        return;
      }

      container.innerHTML = this.takes.map((take, i) => `
        <div class="take-item ${take.id === this.activeTake ? 'active' : ''}" data-take-id="${take.id}">
          <span class="take-number">${i + 1}</span>
          <div class="take-waveform" data-take-id="${take.id}"></div>
          <button class="take-play-btn" data-take-id="${take.id}">▶</button>
          <button class="take-delete-btn" data-take-id="${take.id}">✕</button>
        </div>
      `).join('');
    }

    _attachEvents() {
      const panel = document.getElementById('compingPanel');
      if (!panel) return;

      // Record new take
      panel.querySelector('#recordNewTake')?.addEventListener('click', () => {
        this.recordTake();
      });

      // Auto select best
      panel.querySelector('#autoSelectBest')?.addEventListener('click', () => {
        this.autoSelectBest();
      });

      // Crossfade slider
      panel.querySelector('#crossfadeDuration')?.addEventListener('input', (e) => {
        this.crossfadeDuration = parseInt(e.target.value, 10);
        const valueEl = panel.querySelector('#crossfadeValue');
        if (valueEl) valueEl.textContent = `${this.crossfadeDuration}ms`;
      });

      // Delegación de eventos para play/delete de takes
      const takesList = panel.querySelector('#takesList');
      if (takesList) {
        takesList.addEventListener('click', (e) => {
          const playBtn = e.target.closest('.take-play-btn');
          const deleteBtn = e.target.closest('.take-delete-btn');
          const takeItem = e.target.closest('.take-item');

          if (playBtn) {
            this.playTake(playBtn.dataset.takeId);
          } else if (deleteBtn) {
            this.deleteTake(deleteBtn.dataset.takeId);
          } else if (takeItem) {
            this.selectTake(takeItem.dataset.takeId);
          }
        });
      }
    }

    deleteTake(takeId) {
      this.takes = this.takes.filter(t => t.id !== takeId);
      if (this.activeTake === takeId) {
        this.activeTake = this.takes.length > 0 ? this.takes[0].id : null;
      }
      this._setupUI();
    }

    selectTake(takeId) {
      this.activeTake = takeId;
      this._setupUI();
    }

    async recordTake() {
      // Si ya está grabando, detener y guardar
      if (this.isRecording) {
        this._stopRecording();
        return;
      }

      try {
        // Solicitar acceso al micrófono
        this.recordingStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            sampleRate: this.audioContext.sampleRate
          }
        });

        // Crear MediaRecorder
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';

        this.mediaRecorder = new MediaRecorder(this.recordingStream, { mimeType });
        this.recordedChunks = [];

        this.mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            this.recordedChunks.push(event.data);
          }
        };

        this.mediaRecorder.onstop = async () => {
          await this._processTakeRecording();
        };

        // Iniciar grabación
        this.mediaRecorder.start(100); // Guardar cada 100ms
        this.isRecording = true;
        this._updateRecordButton(true);

        console.log('[CompingPanel] Grabación iniciada');

      } catch (error) {
        console.error('[CompingPanel] Error iniciando grabación:', error);
        this._showError('No se pudo acceder al micrófono');
      }
    }

    _stopRecording() {
      if (this.mediaRecorder && this.isRecording) {
        this.mediaRecorder.stop();
        this.isRecording = false;
        this._updateRecordButton(false);

        // Detener el stream
        if (this.recordingStream) {
          this.recordingStream.getTracks().forEach(track => track.stop());
          this.recordingStream = null;
        }

        console.log('[CompingPanel] Grabación detenida');
      }
    }

    async _processTakeRecording() {
      if (this.recordedChunks.length === 0) return;

      try {
        const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
        const arrayBuffer = await blob.arrayBuffer();
        const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

        const take = {
          id: `take_${Date.now()}`,
          buffer: audioBuffer,
          timestamp: new Date(),
          duration: audioBuffer.duration,
          rms: this._calculateRMS(audioBuffer)
        };

        this.takes.push(take);
        this._setupUI();
        this._drawWaveform(take);

        console.log(`[CompingPanel] Take guardado: ${take.id}, duración: ${take.duration.toFixed(2)}s`);

      } catch (error) {
        console.error('[CompingPanel] Error procesando grabación:', error);
      }
    }

    _calculateRMS(audioBuffer) {
      const channelData = audioBuffer.getChannelData(0);
      let sumOfSquares = 0;
      for (let i = 0; i < channelData.length; i++) {
        sumOfSquares += channelData[i] * channelData[i];
      }
      return Math.sqrt(sumOfSquares / channelData.length);
    }

    _updateRecordButton(isRecording) {
      const panel = document.getElementById('compingPanel');
      const button = panel?.querySelector('#recordNewTake');
      if (button) {
        button.textContent = isRecording ? '⏹ Detener' : '⏺ Grabar Take';
        button.classList.toggle('recording', isRecording);
      }
    }

    _showError(message) {
      const panel = document.getElementById('compingPanel');
      const takesList = panel?.querySelector('#takesList');
      if (takesList) {
        takesList.innerHTML = `<p class="error">${message}</p>`;
      }
    }

    _drawWaveform(take) {
      const panel = document.getElementById('compingPanel');
      const waveformEl = panel?.querySelector(`[data-take-id="${take.id}"] .take-waveform`);
      if (!waveformEl || !take.buffer) return;

      const canvas = document.createElement('canvas');
      canvas.width = waveformEl.clientWidth || 200;
      canvas.height = 30;
      waveformEl.innerHTML = '';
      waveformEl.appendChild(canvas);

      const ctx = canvas.getContext('2d');
      const channelData = take.buffer.getChannelData(0);
      const step = Math.ceil(channelData.length / canvas.width);
      const amplitude = canvas.height / 2;

      ctx.fillStyle = 'rgba(42, 247, 178, 0.3)';
      ctx.strokeStyle = '#2af7b2';
      ctx.lineWidth = 1;
      ctx.beginPath();

      for (let x = 0; x < canvas.width; x++) {
        const startIndex = x * step;
        let min = 1, max = -1;
        for (let j = 0; j < step && startIndex + j < channelData.length; j++) {
          const sample = channelData[startIndex + j];
          if (sample < min) min = sample;
          if (sample > max) max = sample;
        }
        const yMin = (1 + min) * amplitude;
        const yMax = (1 + max) * amplitude;
        ctx.fillRect(x, yMin, 1, yMax - yMin);
      }

      ctx.stroke();
    }

    playTake(takeId) {
      const take = this.takes.find(t => t.id === takeId);
      if (!take || !take.buffer) return;

      // ARREGLO: Detener reproducción anterior
      if (this._currentPlayingSource) {
        try { this._currentPlayingSource.stop(); } catch (e) { /* Ignorar */ }
        this._currentPlayingSource.disconnect();
      }

      const source = this.audioContext.createBufferSource();
      source.buffer = take.buffer;
      source.connect(this.audioContext.destination);

      // ARREGLO: Auto-cleanup cuando termine
      source.onended = () => {
        source.disconnect();
        if (this._currentPlayingSource === source) {
          this._currentPlayingSource = null;
        }
      };

      this._currentPlayingSource = source;
      source.start();
    }

    autoSelectBest() {
      // Análisis: seleccionar take con mayor RMS (mejor nivel)
      if (this.takes.length === 0) return;

      // Encontrar el take con mayor RMS
      let bestTake = this.takes[0];
      let bestRms = bestTake.rms || 0;

      for (const take of this.takes) {
        const currentRms = take.rms || 0;
        if (currentRms > bestRms) {
          bestRms = currentRms;
          bestTake = take;
        }
      }

      this.activeTake = bestTake.id;
      this._setupUI();
      console.log(`[CompingPanel] Mejor take seleccionado: ${bestTake.id} (RMS: ${bestRms.toFixed(4)})`);
    }
  }

  // ============================================
  // STEP SEQUENCER PRO
  // ============================================

  class StepSequencerPro {
    constructor() {
      this.tracks = 8;
      this.steps = 16;
      this.pattern = Array(this.tracks).fill(null).map(() => Array(this.steps).fill(false));
      this.euclideanMode = false;
      this.swingAmount = 0;
      this.humanizeAmount = 0;
      this.swingGrid = 8;
    }

    init() {
      this._setupUI();
      this._attachEvents();
      this._initPolyrhythm();
    }

    _setupUI() {
      const panel = document.getElementById('stepSeqProPanel');
      if (!panel) return;

      const grid = panel.querySelector('.step-grid-pro');
      if (!grid) return;

      grid.innerHTML = '';

      for (let track = 0; track < this.tracks; track++) {
        for (let step = 0; step < this.steps; step++) {
          const stepEl = document.createElement('div');
          stepEl.className = `step ${this.pattern[track][step] ? 'active' : ''}`;
          stepEl.dataset.track = track;
          stepEl.dataset.step = step;
          grid.appendChild(stepEl);
        }
      }

      // Preview de Euclidean
      this._drawEuclideanPreview();
    }

    _initPolyrhythm() {
      const container = document.getElementById('polyrhythmContainer');
      if (container && typeof getPolyrhythmUI === 'function') {
        const polyUI = getPolyrhythmUI({
          numTracks: 5,
          trackNames: ['Kick', 'Snare', 'HiHat', 'Bass', 'Clap'],
          onLengthChange: (data) => {
            // Enviar al transport
            if (typeof transportWorkletNode !== 'undefined' && transportWorkletNode) {
              const tracks = ['kick', 'snare', 'hihat', 'bass', 'clap'];
              if (tracks[data.trackIndex]) {
                transportWorkletNode.port.postMessage({
                  type: 'setPatternLength',
                  track: tracks[data.trackIndex],
                  length: data.length
                });
              }
            }
          }
        });
        polyUI.mount(container);
      }
    }

    _attachEvents() {
      const panel = document.getElementById('stepSeqProPanel');
      if (!panel) return;

      const grid = panel.querySelector('.step-grid-pro');
      if (grid) {
        grid.addEventListener('click', (e) => {
          const step = e.target.closest('.step');
          if (step) {
            const track = parseInt(step.dataset.track, 10);
            const stepIndex = parseInt(step.dataset.step, 10);
            this.toggleStep(track, stepIndex);
          }
        });
      }

      // Swing controls
      const swingSlider = panel.querySelector('#seqSwing');
      const swingValue = panel.querySelector('#seqSwingValue');
      if (swingSlider) {
        swingSlider.addEventListener('input', (e) => {
          this.swingAmount = parseInt(e.target.value, 10);
          if (swingValue) swingValue.textContent = `${this.swingAmount}%`;
          this._sendSwingToTransport();
        });
      }

      const humanizeSlider = panel.querySelector('#seqHumanize');
      const humanizeValue = panel.querySelector('#seqHumanizeValue');
      if (humanizeSlider) {
        humanizeSlider.addEventListener('input', (e) => {
          this.humanizeAmount = parseInt(e.target.value, 10);
          if (humanizeValue) humanizeValue.textContent = `${this.humanizeAmount}ms`;
          this._sendSwingToTransport();
        });
      }

      const swingGridSelect = panel.querySelector('#seqSwingGrid');
      if (swingGridSelect) {
        swingGridSelect.addEventListener('change', (e) => {
          this.swingGrid = parseInt(e.target.value, 10);
          this._sendSwingToTransport();
        });
      }

      // Euclidean generator
      panel.querySelector('#euclideanSteps')?.addEventListener('input', () => this._drawEuclideanPreview());
      panel.querySelector('#euclideanPulses')?.addEventListener('input', () => this._drawEuclideanPreview());
      panel.querySelector('#euclideanRotation')?.addEventListener('input', () => this._drawEuclideanPreview());
      panel.querySelector('#applyEuclidean')?.addEventListener('click', () => this._applyEuclidean());
    }

    _sendSwingToTransport() {
      if (typeof transportWorkletNode !== 'undefined' && transportWorkletNode) {
        transportWorkletNode.port.postMessage({
          type: 'setSwing',
          amount: this.swingAmount,
          grid: this.swingGrid,
          humanize: this.humanizeAmount
        });
      }
    }

    toggleStep(track, step) {
      this.pattern[track][step] = !this.pattern[track][step];
      this._setupUI();
    }

    generateEuclidean(steps, pulses, rotation = 0) {
      // Algoritmo de Bjorklund para ritmos euclidianos
      if (pulses > steps) pulses = steps;

      const pattern = new Array(steps).fill(false);

      if (pulses === 0) return pattern;
      if (pulses === steps) return pattern.fill(true);

      let bucket = 0;
      for (let i = 0; i < steps; i++) {
        bucket += pulses;
        if (bucket >= steps) {
          bucket -= steps;
          pattern[i] = true;
        }
      }

      // Aplicar rotación
      if (rotation > 0) {
        const rotated = [...pattern.slice(-rotation), ...pattern.slice(0, -rotation)];
        return rotated;
      }

      return pattern;
    }

    _drawEuclideanPreview() {
      const panel = document.getElementById('stepSeqProPanel');
      if (!panel) return;

      const canvas = panel.querySelector('#euclideanPreviewCanvas');
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;

      const steps = parseInt(panel.querySelector('#euclideanSteps')?.value || '16', 10);
      const pulses = parseInt(panel.querySelector('#euclideanPulses')?.value || '4', 10);
      const rotation = parseInt(panel.querySelector('#euclideanRotation')?.value || '0', 10);

      const pattern = this.generateEuclidean(steps, pulses, rotation);

      // Limpiar
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(0, 0, width, height);

      // Dibujar steps
      const stepWidth = width / steps;
      const padding = 2;

      for (let i = 0; i < steps; i++) {
        const x = i * stepWidth + padding;
        const w = stepWidth - padding * 2;

        if (pattern[i]) {
          // Step activo
          ctx.fillStyle = '#2af7b2';
          ctx.shadowColor = '#2af7b2';
          ctx.shadowBlur = 8;
        } else {
          // Step inactivo
          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
          ctx.shadowBlur = 0;
        }

        ctx.fillRect(x, 8, w, height - 16);
      }

      ctx.shadowBlur = 0;
    }

    _applyEuclidean() {
      const panel = document.getElementById('stepSeqProPanel');
      if (!panel) return;

      const steps = parseInt(panel.querySelector('#euclideanSteps')?.value || '16', 10);
      const pulses = parseInt(panel.querySelector('#euclideanPulses')?.value || '4', 10);
      const rotation = parseInt(panel.querySelector('#euclideanRotation')?.value || '0', 10);
      const targetTrack = parseInt(panel.querySelector('#euclideanTrack')?.value || '0', 10);

      const euclideanPattern = this.generateEuclidean(steps, pulses, rotation);

      // Aplicar al track seleccionado en el state global si existe
      if (typeof state !== 'undefined' && state.patterns) {
        const trackNames = ['kick', 'snare', 'hihat', 'bass', 'clap'];
        const trackName = trackNames[targetTrack];

        if (trackName && state.patterns[trackName]) {
          const patternLength = state.patterns[trackName].length;
          for (let i = 0; i < patternLength; i++) {
            state.patterns[trackName][i] = euclideanPattern[i % euclideanPattern.length] ? 1 : 0;
          }

          // Sincronizar con pattern bank y actualizar UI
          if (typeof syncPatternToBank === 'function') {
            syncPatternToBank(trackName);
          }
          if (typeof requestStepGridVisualRefresh === 'function') {
            requestStepGridVisualRefresh();
          }
        }
      }

      // Actualizar el pattern interno también
      for (let i = 0; i < this.steps; i++) {
        this.pattern[targetTrack][i] = euclideanPattern[i % euclideanPattern.length] || false;
      }

      this._setupUI();
    }
  }

  // ============================================
  // SPECTRAL EDITOR
  // ============================================

  class SpectralEditor {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.analyser = null;
      this.canvas = null;
      this.ctx = null;
      this.isRunning = false;
    }

    init() {
      const panel = document.getElementById('spectralEditorPanel');
      if (!panel) return;

      this.canvas = panel.querySelector('#spectralCanvas');
      if (this.canvas) {
        this.ctx = this.canvas.getContext('2d');
        this._setupAnalyser();
      }
    }

    _setupAnalyser() {
      if (!this.audioContext) return;

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;
    }

    start() {
      this.isRunning = true;
      this._draw();
    }

    stop() {
      this.isRunning = false;
    }

    _draw() {
      if (!this.isRunning || !this.analyser || !this.ctx) return;

      // Canvas oculto (panel cerrado/fachada móvil) = no dibujar; re-chequear con
      // calma en vez de girar a 60 fps a ciegas. Corría SIEMPRE tras abrir el panel
      // una vez, incluso tapado — jank permanente en móviles de gama baja.
      if (!this.canvas || this.canvas.offsetParent === null || document.hidden) {
        setTimeout(() => this._draw(), 800);
        return;
      }
      // Throttle: 60 fps era gratuito en desktop y jank en móvil; 20 fps se ve igual.
      const now = performance.now();
      if (this._lastDrawAt && (now - this._lastDrawAt) < 50) {
        requestAnimationFrame(() => this._draw());
        return;
      }
      this._lastDrawAt = now;

      const bufferLength = this.analyser.frequencyBinCount;
      // Reutilizar el buffer (antes: new Uint8Array cada frame = churn de GC).
      if (!this._freqData || this._freqData.length !== bufferLength) {
        this._freqData = new Uint8Array(bufferLength);
      }
      const dataArray = this._freqData;
      this.analyser.getByteFrequencyData(dataArray);

      const width = this.canvas.width;
      const height = this.canvas.height;

      // Limpiar
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      this.ctx.fillRect(0, 0, width, height);

      // Dibujar espectrograma
      const barWidth = width / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * height;
        const hue = (i / bufferLength) * 180 + 160; // Cyan a magenta

        this.ctx.fillStyle = `hsl(${hue}, 80%, ${50 + dataArray[i] / 5}%)`;
        this.ctx.fillRect(x, height - barHeight, barWidth, barHeight);

        x += barWidth;
      }

      requestAnimationFrame(() => this._draw());
    }
  }

  // ============================================
  // SPATIAL AUDIO
  // ============================================

  class SpatialAudioPanel {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.listener = null;
      this.sources = [];
    }

    init() {
      const panel = document.getElementById('spatialAudioPanel');
      if (!panel) return;

      if (this.audioContext) {
        this.listener = this.audioContext.listener;
      }

      this._setupUI();
      this._attachEvents();
    }

    _setupUI() {
      const panel = document.getElementById('spatialAudioPanel');
      if (!panel) return;

      const visualizer = panel.querySelector('.spatial-visualizer');
      if (!visualizer) return;

      // Crear listener en el centro
      let listenerEl = visualizer.querySelector('.spatial-listener');
      if (!listenerEl) {
        listenerEl = document.createElement('div');
        listenerEl.className = 'spatial-listener';
        visualizer.appendChild(listenerEl);
      }
    }

    _attachEvents() {
      const panel = document.getElementById('spatialAudioPanel');
      if (!panel) return;

      // Drag de sources
      panel.querySelectorAll('.spatial-source').forEach(source => {
        this._makeDraggable(source);
      });
    }

    _makeDraggable(element) {
      let isDragging = false;
      let startX, startY;

      // Los listeners globales se registran solo durante el drag y se quitan al
      // soltar. Antes se añadían mousemove/mouseup permanentes a document por
      // cada .spatial-source, acumulándose cada vez que se reabría el panel.
      const onMouseMove = (e) => {
        if (!isDragging) return;

        const parent = element.parentElement;
        const rect = parent.getBoundingClientRect();

        let newX = e.clientX - startX;
        let newY = e.clientY - startY;

        // Clamp dentro del contenedor
        newX = Math.max(0, Math.min(rect.width - element.offsetWidth, newX));
        newY = Math.max(0, Math.min(rect.height - element.offsetHeight, newY));

        element.style.left = `${newX}px`;
        element.style.top = `${newY}px`;

        // Actualizar posición 3D
        this._updateSourcePosition(element, newX, newY, rect);
      };

      const onMouseUp = () => {
        isDragging = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      };

      element.addEventListener('mousedown', (e) => {
        isDragging = true;
        startX = e.clientX - element.offsetLeft;
        startY = e.clientY - element.offsetTop;
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
      });
    }

    _updateSourcePosition(element, x, y, containerRect) {
      // Convertir a coordenadas 3D (-1 a 1)
      const normalizedX = (x / containerRect.width) * 2 - 1;
      const normalizedY = 1 - (y / containerRect.height) * 2; // Invertir Y

      const sourceId = element.dataset.sourceId;
      const source = this.sources.find(s => s.id === sourceId);

      if (source && source.panner) {
        source.panner.setPosition(normalizedX * 10, normalizedY * 10, -5);
      }
    }
  }

  // ============================================
  // DRUM KIT DESIGNER
  // ============================================

  class DrumKitDesigner {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.pads = [];
      this.samples = new Map();
    }

    init() {
      this._setupUI();
      this._attachEvents();
    }

    _setupUI() {
      const container = document.getElementById('drumKitContainer');
      if (!container) return;

      const padNames = ['Kick', 'Snare', 'HiHat', 'Clap', 'Tom 1', 'Tom 2', 'Crash', 'Ride'];

      container.innerHTML = padNames.map((name, i) => `
        <div class="drum-pad" data-pad="${i}">
          <span>${name}</span>
        </div>
      `).join('');
    }

    _attachEvents() {
      const container = document.getElementById('drumKitContainer');
      if (!container) return;

      container.addEventListener('mousedown', (e) => {
        const pad = e.target.closest('.drum-pad');
        if (pad) {
          this.triggerPad(parseInt(pad.dataset.pad, 10));
          pad.classList.add('playing');
        }
      });

      container.addEventListener('mouseup', (e) => {
        const pad = e.target.closest('.drum-pad');
        if (pad) {
          pad.classList.remove('playing');
        }
      });

      // Keyboard shortcuts
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8'];
      document.addEventListener('keydown', (e) => {
        const index = keys.indexOf(e.key);
        if (index !== -1) {
          this.triggerPad(index);
        }
      });
    }

    triggerPad(index) {
      const sample = this.samples.get(index);

      if (sample) {
        const source = this.audioContext.createBufferSource();
        source.buffer = sample;
        source.connect(this.audioContext.destination);
        // ARREGLO: Auto-cleanup cuando termine
        source.onended = () => source.disconnect();
        source.start();
      }

      // Visual feedback
      const pad = document.querySelector(`.drum-pad[data-pad="${index}"]`);
      if (pad) {
        pad.classList.add('playing');
        setTimeout(() => pad.classList.remove('playing'), 100);
      }
    }

    async loadSample(index, url) {
      try {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
        this.samples.set(index, audioBuffer);
      } catch (error) {
        console.error(`[DrumKitDesigner] Error cargando sample ${index}:`, error);
      }
    }
  }

  // ============================================
  // TEMPO DETECTION
  // ============================================

  class TempoDetection {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.detectedBpm = null;
    }

    init() {
      this._setupUI();
      this._attachEvents();
    }

    _setupUI() {
      const panel = document.getElementById('tempoDetectionPanel');
      if (!panel) return;

      const result = panel.querySelector('.tempo-result');
      if (result && !result.querySelector('.tempo-value')) {
        result.innerHTML = `
          <div>
            <span class="tempo-value">--</span>
            <span class="tempo-unit">BPM</span>
          </div>
          <div class="tempo-confidence">
            Confianza: <span class="confidence-value">--</span>
          </div>
        `;
      }
    }

    _attachEvents() {
      const panel = document.getElementById('tempoDetectionPanel');
      if (!panel) return;

      panel.querySelector('#analyzeTempoBtn')?.addEventListener('click', () => {
        this.analyzeFromMicrophone();
      });

      panel.querySelector('#tapTempoBtn')?.addEventListener('click', () => {
        this.tapTempo();
      });
    }

    async analyzeFromMicrophone() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const source = this.audioContext.createMediaStreamSource(stream);

        // Análisis básico de tempo usando autocorrelación
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 2048;
        source.connect(analyser);

        const bufferLength = analyser.fftSize;
        const dataArray = new Float32Array(bufferLength);

        // Analizar durante 5 segundos
        setTimeout(() => {
          analyser.getFloatTimeDomainData(dataArray);
          this.detectedBpm = this._detectBpm(dataArray);
          this._updateUI();

          // Detener grabación
          stream.getTracks().forEach(track => track.stop());
        }, 5000);

      } catch (error) {
        console.error('[TempoDetection] Error:', error);
      }
    }

    _detectBpm(data) {
      // Algoritmo simplificado de detección de tempo
      // En producción usaríamos autocorrelación o un algoritmo más sofisticado

      const peaks = [];
      const threshold = 0.5;

      for (let i = 1; i < data.length - 1; i++) {
        if (data[i] > threshold && data[i] > data[i - 1] && data[i] > data[i + 1]) {
          peaks.push(i);
        }
      }

      if (peaks.length < 2) return 120; // Default

      // Calcular intervalo promedio
      let totalInterval = 0;
      for (let i = 1; i < peaks.length; i++) {
        totalInterval += peaks[i] - peaks[i - 1];
      }
      const avgInterval = totalInterval / (peaks.length - 1);

      // Convertir a BPM
      const samplesPerMinute = this.audioContext.sampleRate * 60;
      const bpm = samplesPerMinute / avgInterval;

      // Ajustar a rango razonable
      let adjustedBpm = bpm;
      while (adjustedBpm < 60) adjustedBpm *= 2;
      while (adjustedBpm > 180) adjustedBpm /= 2;

      return Math.round(adjustedBpm);
    }

    // Tap tempo
    _tapTimes = [];
    tapTempo() {
      const now = Date.now();
      this._tapTimes.push(now);

      // Mantener solo los últimos 8 taps
      if (this._tapTimes.length > 8) {
        this._tapTimes.shift();
      }

      if (this._tapTimes.length >= 2) {
        let totalInterval = 0;
        for (let i = 1; i < this._tapTimes.length; i++) {
          totalInterval += this._tapTimes[i] - this._tapTimes[i - 1];
        }
        const avgInterval = totalInterval / (this._tapTimes.length - 1);
        this.detectedBpm = Math.round(60000 / avgInterval);
        this._updateUI();
      }

      // Reset si pasa mucho tiempo sin tap
      clearTimeout(this._tapTimeout);
      this._tapTimeout = setTimeout(() => {
        this._tapTimes = [];
      }, 2000);
    }

    _updateUI() {
      const panel = document.getElementById('tempoDetectionPanel');
      if (!panel) return;

      const valueEl = panel.querySelector('.tempo-value');
      if (valueEl && this.detectedBpm) {
        valueEl.textContent = this.detectedBpm;
      }
    }
  }

  // ============================================
  // FREEZE/BOUNCE
  // ============================================

  class FreezeBounce {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.isProcessing = false;
      this.progress = 0;
      this.selectedTrackIndex = 0;
      this.frozenTracks = new Map(); // trackIndex -> audioBuffer
      this.availableTracks = ['kick', 'snare', 'hihat', 'clap', 'bass', 'synth', 'pad', 'lead'];
    }

    init() {
      this._setupUI();
      this._attachEvents();
    }

    _setupUI() {
      const panel = document.getElementById('freezeBouncePanel');
      if (!panel) return;

      if (!panel.querySelector('.panel-content')) {
        // Generar opciones de tracks
        const trackOptions = this.availableTracks.map((track, index) =>
          `<option value="${index}">${track.charAt(0).toUpperCase() + track.slice(1)}</option>`
        ).join('');

        panel.innerHTML += `
          <div class="panel-content">
            <div class="freeze-options">
              <label>
                Pista:
                <select id="freezeTrackSelect">
                  ${trackOptions}
                </select>
              </label>
              <label>
                <input type="checkbox" id="freezeIncludeEffects" checked />
                Incluir efectos
              </label>
              <label>
                <input type="checkbox" id="freezeTailEnabled" checked />
                Incluir cola de reverb
              </label>
              <label>
                Duración cola:
                <input type="number" id="freezeTailDuration" value="2" min="0" max="10" step="0.5" /> s
              </label>
              <label>
                Duración total:
                <input type="number" id="bounceDuration" value="8" min="1" max="300" step="1" /> s
              </label>
            </div>
            <div class="freeze-actions">
              <button id="freezeTrackBtn" class="btn">Congelar Pista</button>
              <button id="bounceTrackBtn" class="btn">Bounce a Audio</button>
              <button id="exportStemBtn" class="btn">Exportar Stem</button>
            </div>
            <div class="bounce-progress hidden">
              <div class="progress-bar">
                <div class="progress-fill"></div>
              </div>
              <span class="progress-text">0%</span>
            </div>
            <div class="frozen-tracks-list"></div>
          </div>
        `;
      }

      this._updateFrozenTracksList();
    }

    _attachEvents() {
      const panel = document.getElementById('freezeBouncePanel');
      if (!panel) return;

      // Track selection
      panel.querySelector('#freezeTrackSelect')?.addEventListener('change', (e) => {
        this.selectedTrackIndex = parseInt(e.target.value, 10);
      });

      panel.querySelector('#freezeTrackBtn')?.addEventListener('click', () => {
        this.freezeTrack(this.selectedTrackIndex);
      });

      panel.querySelector('#bounceTrackBtn')?.addEventListener('click', () => {
        this.bounceToAudio(this.selectedTrackIndex);
      });

      panel.querySelector('#exportStemBtn')?.addEventListener('click', () => {
        this.exportStem(this.selectedTrackIndex);
      });
    }

    async freezeTrack(trackIndex) {
      if (this.isProcessing) return;

      this.isProcessing = true;
      this._showProgress();

      try {
        const trackName = this.availableTracks[trackIndex] || 'track';
        const includeEffects = document.getElementById('freezeIncludeEffects')?.checked ?? true;
        const includeTail = document.getElementById('freezeTailEnabled')?.checked ?? true;
        const tailDuration = parseFloat(document.getElementById('freezeTailDuration')?.value || 2);
        const bounceDuration = parseFloat(document.getElementById('bounceDuration')?.value || 8);

        const totalDuration = bounceDuration + (includeTail ? tailDuration : 0);

        // Renderizar con OfflineAudioContext
        const audioBuffer = await this._renderTrackOffline(trackIndex, totalDuration, includeEffects);

        if (audioBuffer) {
          this.frozenTracks.set(trackIndex, {
            buffer: audioBuffer,
            name: trackName,
            timestamp: new Date()
          });

          this._updateFrozenTracksList();
          console.log(`[FreezeBounce] Track ${trackName} congelada (${totalDuration.toFixed(1)}s)`);
        }

      } catch (error) {
        console.error('[FreezeBounce] Error congelando pista:', error);
      } finally {
        this.isProcessing = false;
        this._hideProgress();
      }
    }

    async _renderTrackOffline(trackIndex, durationSeconds, includeEffects) {
      const sampleRate = this.audioContext.sampleRate;
      const numberOfChannels = 2;
      const frameCount = Math.ceil(sampleRate * durationSeconds);

      // Crear OfflineAudioContext
      const offlineContext = new OfflineAudioContext(numberOfChannels, frameCount, sampleRate);

      // Obtener configuración del track desde el estado global
      const trackName = this.availableTracks[trackIndex];
      const trackGainValue = this._getTrackGain(trackName);

      // Crear nodo de ganancia principal
      const masterGain = offlineContext.createGain();
      masterGain.gain.value = trackGainValue;
      masterGain.connect(offlineContext.destination);

      // Simular generación de audio del track
      // En una implementación real, aquí se reconstruiría el audio del track
      await this._simulateTrackGeneration(offlineContext, masterGain, trackName, durationSeconds, includeEffects);

      // Actualizar progreso durante renderizado
      const startTime = performance.now();
      const estimatedTime = durationSeconds * 100; // ms aproximado

      const progressInterval = setInterval(() => {
        const elapsed = performance.now() - startTime;
        const progress = Math.min(95, (elapsed / estimatedTime) * 100);
        this.progress = Math.round(progress);
        this._updateProgress();
      }, 50);

      try {
        // Renderizar
        const renderedBuffer = await offlineContext.startRendering();
        this.progress = 100;
        this._updateProgress();
        return renderedBuffer;
      } finally {
        clearInterval(progressInterval);
      }
    }

    async _simulateTrackGeneration(offlineContext, destination, trackName, duration, includeEffects) {
      // Generar audio de prueba basado en el tipo de track
      const sampleRate = offlineContext.sampleRate;
      const frameCount = Math.ceil(sampleRate * duration);
      const buffer = offlineContext.createBuffer(2, frameCount, sampleRate);

      const leftChannel = buffer.getChannelData(0);
      const rightChannel = buffer.getChannelData(1);

      // Generar contenido según el tipo de track
      const frequency = this._getFrequencyForTrack(trackName);

      for (let i = 0; i < frameCount; i++) {
        const time = i / sampleRate;
        const envelope = Math.exp(-time * 0.5) * Math.sin(2 * Math.PI * 2 * time); // Pulso cada medio segundo
        const sample = Math.sin(2 * Math.PI * frequency * time) * envelope * 0.3;
        leftChannel[i] = sample;
        rightChannel[i] = sample;
      }

      const source = offlineContext.createBufferSource();
      source.buffer = buffer;

      if (includeEffects) {
        // Añadir efectos básicos
        const filter = offlineContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 8000;

        source.connect(filter);
        filter.connect(destination);
      } else {
        source.connect(destination);
      }

      source.start(0);
    }

    _getFrequencyForTrack(trackName) {
      const frequencies = {
        kick: 60,
        snare: 200,
        hihat: 8000,
        clap: 1500,
        bass: 80,
        synth: 440,
        pad: 330,
        lead: 880
      };
      return frequencies[trackName] || 440;
    }

    _getTrackGain(trackName) {
      // Obtener ganancia del track desde estado global si existe
      if (typeof state !== 'undefined' && state.trackGains && state.trackGains[trackName] !== undefined) {
        return state.trackGains[trackName];
      }
      return 0.8;
    }

    async bounceToAudio(trackIndex) {
      if (this.isProcessing) return;

      // Si no hay track congelado, hacer freeze primero
      if (!this.frozenTracks.has(trackIndex)) {
        await this.freezeTrack(trackIndex);
      }

      const frozenData = this.frozenTracks.get(trackIndex);
      if (!frozenData) {
        console.warn('[FreezeBounce] No hay audio para bounce');
        return;
      }

      console.log(`[FreezeBounce] Track ${frozenData.name} bounced a audio`);
      return frozenData.buffer;
    }

    async exportStem(trackIndex) {
      const audioBuffer = await this.bounceToAudio(trackIndex);
      if (!audioBuffer) return;

      const trackName = this.availableTracks[trackIndex] || 'track';

      // Generar WAV y descargar
      const wavBlob = this._audioBufferToWav(audioBuffer);
      this._downloadBlob(wavBlob, `${trackName}_stem_${Date.now()}.wav`);

      console.log(`[FreezeBounce] Stem ${trackName} exportado como WAV`);
    }

    _audioBufferToWav(audioBuffer) {
      const numberOfChannels = audioBuffer.numberOfChannels;
      const sampleRate = audioBuffer.sampleRate;
      const format = 1; // PCM
      const bitDepth = 16;

      const bytesPerSample = bitDepth / 8;
      const blockAlign = numberOfChannels * bytesPerSample;

      // Interleave canales
      const length = audioBuffer.length;
      const interleavedLength = length * numberOfChannels;
      const interleaved = new Float32Array(interleavedLength);

      const channels = [];
      for (let ch = 0; ch < numberOfChannels; ch++) {
        channels.push(audioBuffer.getChannelData(ch));
      }

      for (let i = 0; i < length; i++) {
        for (let ch = 0; ch < numberOfChannels; ch++) {
          interleaved[i * numberOfChannels + ch] = channels[ch][i];
        }
      }

      // Convertir a 16-bit PCM
      const dataLength = interleavedLength * bytesPerSample;
      const buffer = new ArrayBuffer(44 + dataLength);
      const view = new DataView(buffer);

      // Escribir cabecera WAV
      const writeString = (offset, string) => {
        for (let i = 0; i < string.length; i++) {
          view.setUint8(offset + i, string.charCodeAt(i));
        }
      };

      writeString(0, 'RIFF');
      view.setUint32(4, 36 + dataLength, true);
      writeString(8, 'WAVE');
      writeString(12, 'fmt ');
      view.setUint32(16, 16, true); // Chunk size
      view.setUint16(20, format, true);
      view.setUint16(22, numberOfChannels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * blockAlign, true);
      view.setUint16(32, blockAlign, true);
      view.setUint16(34, bitDepth, true);
      writeString(36, 'data');
      view.setUint32(40, dataLength, true);

      // Escribir datos de audio
      let offset = 44;
      for (let i = 0; i < interleavedLength; i++) {
        const sample = Math.max(-1, Math.min(1, interleaved[i]));
        const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(offset, intSample, true);
        offset += 2;
      }

      return new Blob([buffer], { type: 'audio/wav' });
    }

    _downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    }

    _updateFrozenTracksList() {
      const panel = document.getElementById('freezeBouncePanel');
      const listEl = panel?.querySelector('.frozen-tracks-list');
      if (!listEl) return;

      if (this.frozenTracks.size === 0) {
        listEl.innerHTML = '<p class="hint">No hay pistas congeladas</p>';
        return;
      }

      const items = [];
      this.frozenTracks.forEach((data, index) => {
        const duration = data.buffer ? data.buffer.duration.toFixed(1) : '?';
        items.push(`
          <div class="frozen-track-item" data-track="${index}">
            <span class="frozen-track-name">${data.name}</span>
            <span class="frozen-track-duration">${duration}s</span>
            <button class="unfreeze-btn" data-track="${index}">Descongelar</button>
          </div>
        `);
      });

      listEl.innerHTML = items.join('');

      // Event listeners para descongelar
      listEl.querySelectorAll('.unfreeze-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const trackIndex = parseInt(e.target.dataset.track, 10);
          this.unfreezeTrack(trackIndex);
        });
      });
    }

    unfreezeTrack(trackIndex) {
      this.frozenTracks.delete(trackIndex);
      this._updateFrozenTracksList();
      console.log(`[FreezeBounce] Track ${trackIndex} descongelada`);
    }

    _showProgress() {
      const panel = document.getElementById('freezeBouncePanel');
      const progress = panel?.querySelector('.bounce-progress');
      if (progress) progress.classList.remove('hidden');
    }

    _hideProgress() {
      const panel = document.getElementById('freezeBouncePanel');
      const progress = panel?.querySelector('.bounce-progress');
      if (progress) progress.classList.add('hidden');
    }

    _updateProgress() {
      const panel = document.getElementById('freezeBouncePanel');
      const fill = panel?.querySelector('.bounce-progress .progress-fill');
      const text = panel?.querySelector('.bounce-progress .progress-text');

      if (fill) fill.style.width = `${this.progress}%`;
      if (text) text.textContent = `${this.progress}%`;
    }
  }

  // ============================================
  // INICIALIZACIÓN GLOBAL
  // ============================================

  let featurePanels = null;

  function initFeaturePanels(audioContext) {
    featurePanels = {
      comping: new CompingPanel(audioContext),
      stepSeqPro: new StepSequencerPro(),
      spectralEditor: new SpectralEditor(audioContext),
      spatialAudio: new SpatialAudioPanel(audioContext),
      drumKit: new DrumKitDesigner(audioContext),
      tempoDetection: new TempoDetection(audioContext),
      freezeBounce: new FreezeBounce(audioContext)
    };

    // Inicializar cada panel
    Object.values(featurePanels).forEach(panel => {
      if (panel.init) panel.init();
    });

    return featurePanels;
  }

  function getFeaturePanels() {
    return featurePanels;
  }

  // ============================================
  // FUNCIONES DE APERTURA/CIERRE DE PANELES
  // ============================================

  /**
   * Abre un panel de características por su ID
   * @param {string} panelId - ID del panel a abrir
   */
  function openFeaturePanel(panelId) {
    const panel = document.getElementById(panelId);
    if (!panel) {
      console.warn(`[FeaturePanels] Panel no encontrado: ${panelId}`);
      return;
    }

    // Cerrar otros feature panels abiertos
    document.querySelectorAll('.feature-panel:not(.hidden)').forEach(openPanel => {
      if (openPanel.id !== panelId) {
        openPanel.classList.add('hidden');
      }
    });

    // Mostrar el panel solicitado
    panel.classList.remove('hidden');

    // Inicializar el panel si tiene un método de inicialización
    const panelKey = panelId.replace('Panel', '');
    if (featurePanels && featurePanels[panelKey] && typeof featurePanels[panelKey].init === 'function') {
      featurePanels[panelKey].init();
    }

    console.log(`[FeaturePanels] Panel abierto: ${panelId}`);
  }

  /**
   * Cierra un panel de características por su ID
   * @param {string} panelId - ID del panel a cerrar
   */
  function closeFeaturePanel(panelId) {
    const panel = document.getElementById(panelId);
    if (!panel) {
      console.warn(`[FeaturePanels] Panel no encontrado: ${panelId}`);
      return;
    }

    panel.classList.add('hidden');
    // Si era el último abierto, retirar el fondo oscuro (si no, la página quedaba tapada).
    const fondo = document.getElementById('featurePanelOverlay');
    if (fondo && document.querySelectorAll('.feature-panel:not(.hidden)').length === 0) fondo.classList.remove('visible');
    console.log(`[FeaturePanels] Panel cerrado: ${panelId}`);
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof window !== 'undefined') {
    // export retirado (lote colisiones 2026-07-09): openFeaturePanel — PISADO
    // por open-feature-panel.js (el router a las UIs dedicadas, carga después)
    // y en runtime además lo redefine el script inline de index.html
    // (memoria feature-panels-inline-override).
    window.closeFeaturePanel = closeFeaturePanel;
    window.initFeaturePanels = initFeaturePanels;
    window.getFeaturePanels = getFeaturePanels;
    window.CompingPanel = CompingPanel;
    window.StepSequencerPro = StepSequencerPro;
    window.SpectralEditor = SpectralEditor;
    window.SpatialAudioPanel = SpatialAudioPanel;
    window.DrumKitDesigner = DrumKitDesigner;
    window.TempoDetection = TempoDetection;
    window.FreezeBounce = FreezeBounce;
  }

})();
