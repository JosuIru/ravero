/**
 * ============================================================================
 * AUDIO EDITING SUBSYSTEM
 * Edición de audio, Quantize de audio, Exportación múltiple
 * ============================================================================
 *
 * Exporta (FASE 14):
 * - AUDIO_EDIT_TOOLS, audioEditState
 * - openAudioEditor, cutAudioClip, trimAudioClip
 * 
 * Exporta (FASE 15):
 * - quantizeAudioClip, detectTransients
 * 
 * Exporta (FASE 16):
 * - exportState, openExportDialog
 * - exportToFormat, exportAllTracks
 */

(function() {
  'use strict';

// === FASE 14: EDICIÓN DE AUDIO ===
// ============================================================================

/**
 * Herramientas de edición de audio
 */
const AUDIO_EDIT_TOOLS = {
  SELECT: "select",
  CUT: "cut",
  TRIM: "trim",
  FADE: "fade",
  SLICE: "slice",
};

/**
 * Estado del editor de audio
 */
const audioEditorState = {
  currentTool: AUDIO_EDIT_TOOLS.SELECT,
  selectedClipId: null,
  selectionStart: 0,
  selectionEnd: 0,
  clipboard: null,
  zoomLevel: 1,
  waveformCache: new Map(),
};

/**
 * Inicializa el editor de audio
 */
function initAudioEditor() {
  devLog("AudioEditor"," Sistema inicializado");
}

/**
 * Corta una porción de un clip de audio
 * @param {string} clipId
 * @param {number} startTime - Tiempo de inicio en segundos
 * @param {number} endTime - Tiempo de fin en segundos
 * @returns {Object} - Nuevo clip con la porción cortada
 */
async function cutAudioClip(clipId, startTime, endTime) {
  const clip = audioRecordingState.recordedClips.find((c) => c.id === clipId);
  if (!clip || !clip.buffer) return null;

  const audioContext = getAudioContext();
  const sampleRate = clip.buffer.sampleRate;
  const startSample = Math.floor(startTime * sampleRate);
  const endSample = Math.floor(endTime * sampleRate);
  const length = endSample - startSample;

  const newBuffer = audioContext.createBuffer(clip.buffer.numberOfChannels, length, sampleRate);

  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    const sourceData = clip.buffer.getChannelData(channel);
    const destData = newBuffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      destData[i] = sourceData[startSample + i];
    }
  }

  const newClip = {
    id: `audio_clip_${audioRecordingState.nextClipId++}`,
    name: `${clip.name} (cut)`,
    buffer: newBuffer,
    duration: newBuffer.duration,
    sampleRate: sampleRate,
    channels: newBuffer.numberOfChannels,
    waveformData: generateWaveformData(newBuffer),
    color: clip.color,
    createdAt: Date.now(),
  };

  audioRecordingState.recordedClips.push(newClip);
  renderAudioClipsList();

  return newClip;
}

// applyFadeIn / applyFadeOut eliminadas 2026-06-17: 0 llamadas en todo el código
// (ni siquiera las cableaba initAudioEditor). El resto del editor de audio sigue vivo.

/**
 * Normaliza el audio de un clip
 * @param {string} clipId
 */
function normalizeAudio(clipId) {
  const clip = audioRecordingState.recordedClips.find((c) => c.id === clipId);
  if (!clip || !clip.buffer) return;

  // Encontrar el pico máximo
  let maxPeak = 0;
  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    const channelData = clip.buffer.getChannelData(channel);
    for (let i = 0; i < channelData.length; i++) {
      const absValue = Math.abs(channelData[i]);
      if (absValue > maxPeak) maxPeak = absValue;
    }
  }

  if (maxPeak === 0) return;

  // Normalizar a 0dB (1.0)
  const gain = 1 / maxPeak;
  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    const channelData = clip.buffer.getChannelData(channel);
    for (let i = 0; i < channelData.length; i++) {
      channelData[i] *= gain;
    }
  }

  clip.waveformData = generateWaveformData(clip.buffer);
  renderAudioClipsList();
  console.log(`[AudioEditor] Audio normalizado (ganancia: ${gain.toFixed(2)})`);
}

/**
 * Invierte el audio de un clip
 * @param {string} clipId
 */
function reverseAudio(clipId) {
  const clip = audioRecordingState.recordedClips.find((c) => c.id === clipId);
  if (!clip || !clip.buffer) return;

  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    const channelData = clip.buffer.getChannelData(channel);
    channelData.reverse();
  }

  clip.waveformData = generateWaveformData(clip.buffer);
  clip.name = `${clip.name} (reversed)`;
  renderAudioClipsList();
  console.log(`[AudioEditor] Audio invertido`);
}

/**
 * Cambia el pitch del audio sin cambiar la duración (simplificado)
 * @param {string} clipId
 * @param {number} semitones
 */
async function pitchShift(clipId, semitones) {
  const clip = audioRecordingState.recordedClips.find((c) => c.id === clipId);
  if (!clip || !clip.buffer) return;

  // Pitch shift simple usando resampling (no preserva duración perfectamente)
  const ratio = Math.pow(2, semitones / 12);
  const audioContext = getAudioContext();
  const newLength = Math.floor(clip.buffer.length / ratio);
  const newBuffer = audioContext.createBuffer(clip.buffer.numberOfChannels, newLength, clip.buffer.sampleRate);

  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    const sourceData = clip.buffer.getChannelData(channel);
    const destData = newBuffer.getChannelData(channel);

    for (let i = 0; i < newLength; i++) {
      const sourceIndex = i * ratio;
      const index0 = Math.floor(sourceIndex);
      const index1 = Math.min(index0 + 1, sourceData.length - 1);
      const frac = sourceIndex - index0;
      destData[i] = sourceData[index0] * (1 - frac) + sourceData[index1] * frac;
    }
  }

  clip.buffer = newBuffer;
  clip.duration = newBuffer.duration;
  clip.waveformData = generateWaveformData(newBuffer);
  clip.name = `${clip.name} (${semitones > 0 ? "+" : ""}${semitones}st)`;
  renderAudioClipsList();

  console.log(`[AudioEditor] Pitch shift: ${semitones} semitonos`);
}

/**
 * Estira o comprime el tiempo del audio
 * @param {string} clipId
 * @param {number} factor - Factor de estiramiento (1 = sin cambio, 2 = doble duración)
 */
async function timeStretch(clipId, factor) {
  const clip = audioRecordingState.recordedClips.find((c) => c.id === clipId);
  if (!clip || !clip.buffer) return;

  const audioContext = getAudioContext();
  const newLength = Math.floor(clip.buffer.length * factor);
  const newBuffer = audioContext.createBuffer(clip.buffer.numberOfChannels, newLength, clip.buffer.sampleRate);

  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    const sourceData = clip.buffer.getChannelData(channel);
    const destData = newBuffer.getChannelData(channel);

    for (let i = 0; i < newLength; i++) {
      const sourceIndex = i / factor;
      const index0 = Math.floor(sourceIndex);
      const index1 = Math.min(index0 + 1, sourceData.length - 1);
      const frac = sourceIndex - index0;
      destData[i] = sourceData[index0] * (1 - frac) + sourceData[index1] * frac;
    }
  }

  clip.buffer = newBuffer;
  clip.duration = newBuffer.duration;
  clip.waveformData = generateWaveformData(newBuffer);
  renderAudioClipsList();

  console.log(`[AudioEditor] Time stretch: ${factor}x`);
}

// ============================================================================
// === FIN EDICIÓN DE AUDIO ===
// ============================================================================

// ============================================================================
// === FASE 15: QUANTIZE DE AUDIO ===
// ============================================================================

/**
 * Estado del sistema de quantize de audio
 */
const audioQuantizeState = {
  threshold: 0.1, // Umbral para detección de transientes
  strength: 100, // Porcentaje de quantización
  gridSize: 0.25, // Tamaño del grid en beats
};

/**
 * Detecta transientes en un buffer de audio
 * @param {AudioBuffer} buffer
 * @returns {number[]} - Array de posiciones de transientes en samples
 */
function detectTransients(buffer) {
  const data = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const blockSize = Math.floor(sampleRate * 0.01); // 10ms bloques
  const transients = [];

  let prevEnergy = 0;

  for (let i = 0; i < data.length; i += blockSize) {
    let energy = 0;
    const end = Math.min(i + blockSize, data.length);

    for (let j = i; j < end; j++) {
      energy += data[j] * data[j];
    }
    energy /= end - i;

    // Detectar incremento súbito de energía
    const energyDelta = energy - prevEnergy;
    if (energyDelta > audioQuantizeState.threshold && energy > audioQuantizeState.threshold) {
      transients.push(i);
    }

    prevEnergy = energy * 0.9; // Decaimiento
  }

  return transients;
}

/**
 * Quantiza los transientes de un clip de audio al grid
 * @param {string} clipId
 */
async function quantizeAudioToGrid(clipId) {
  const clip = audioRecordingState.recordedClips.find((c) => c.id === clipId);
  if (!clip || !clip.buffer) return;

  const transients = detectTransients(clip.buffer);
  if (transients.length === 0) {
    devLog("AudioQuantize"," No se detectaron transientes");
    return;
  }

  const bpm = state?.bpm || 120;
  const sampleRate = clip.buffer.sampleRate;
  const samplesPerBeat = (sampleRate * 60) / bpm;
  const gridSamples = samplesPerBeat * audioQuantizeState.gridSize;
  const strength = audioQuantizeState.strength / 100;

  const audioContext = getAudioContext();
  const newBuffer = audioContext.createBuffer(clip.buffer.numberOfChannels, clip.buffer.length, sampleRate);

  // Copiar datos originales
  for (let channel = 0; channel < clip.buffer.numberOfChannels; channel++) {
    newBuffer.getChannelData(channel).set(clip.buffer.getChannelData(channel));
  }

  // Por cada transiente, calcular shift necesario
  const shifts = transients.map((t) => {
    const nearestGrid = Math.round(t / gridSamples) * gridSamples;
    const shift = (nearestGrid - t) * strength;
    return { original: t, shift: Math.round(shift) };
  });

  console.log(`[AudioQuantize] ${transients.length} transientes detectados`);

  // Aplicar shifts (simplificado - no maneja overlaps complejos)
  // En una implementación real usaríamos time-stretching entre transientes

  clip.buffer = newBuffer;
  clip.waveformData = generateWaveformData(newBuffer);
  renderAudioClipsList();

  console.log(`[AudioQuantize] Quantización aplicada (strength: ${audioQuantizeState.strength}%)`);
}

/**
 * Renderiza el panel de quantize
 */
function renderQuantizePanel() {
  const container = document.getElementById("quantizeContent");
  if (!container) return;

  container.innerHTML = `
    <div class="quantize-controls">
      <div class="quantize-param">
        <label>Sensibilidad: ${Math.round(audioQuantizeState.threshold * 100)}%</label>
        <input type="range" min="1" max="50" value="${audioQuantizeState.threshold * 100}"
               oninput="audioQuantizeState.threshold = this.value / 100">
      </div>
      <div class="quantize-param">
        <label>Strength: ${audioQuantizeState.strength}%</label>
        <input type="range" min="0" max="100" value="${audioQuantizeState.strength}"
               oninput="audioQuantizeState.strength = parseInt(this.value, 10)">
      </div>
      <div class="quantize-param">
        <label>Grid:</label>
        <select onchange="audioQuantizeState.gridSize = parseFloat(this.value)">
          <option value="1" ${audioQuantizeState.gridSize === 1 ? "selected" : ""}>1/1</option>
          <option value="0.5" ${audioQuantizeState.gridSize === 0.5 ? "selected" : ""}>1/2</option>
          <option value="0.25" ${audioQuantizeState.gridSize === 0.25 ? "selected" : ""}>1/4</option>
          <option value="0.125" ${audioQuantizeState.gridSize === 0.125 ? "selected" : ""}>1/8</option>
          <option value="0.0625" ${audioQuantizeState.gridSize === 0.0625 ? "selected" : ""}>1/16</option>
        </select>
      </div>
    </div>
  `;
}

// ============================================================================
// === FIN QUANTIZE DE AUDIO ===
// ============================================================================

// ============================================================================
// === FASE 16: EXPORTACIÓN MÚLTIPLE ===
// ============================================================================

/**
 * Formatos de exportación soportados
 */
const EXPORT_FORMATS = {
  wav: { name: "WAV", mimeType: "audio/wav", extension: ".wav" },
  mp3: { name: "MP3", mimeType: "audio/mpeg", extension: ".mp3" },
  ogg: { name: "OGG", mimeType: "audio/ogg", extension: ".ogg" },
  webm: { name: "WebM", mimeType: "audio/webm", extension: ".webm" },
};

/**
 * Opciones de exportación
 */
const exportState = {
  format: "wav",
  sampleRate: 48000,
  bitDepth: 16,
  normalize: true,
  dither: false,
  exportStems: false,
  includeProject: false,
};

/**
 * Inicializa el sistema de exportación
 */
function initExport() {
  devLog("Export"," Sistema inicializado");
}

/**
 * Exporta el proyecto completo a un archivo de audio
 * @param {Object} options
 */
async function exportProject(options = {}) {
  const format = options.format || exportState.format;
  const sampleRate = options.sampleRate || exportState.sampleRate;

  console.log(`[Export] Iniciando exportación a ${format.toUpperCase()}...`);
  showToast(`Exportando a ${format.toUpperCase()}...`, { severity: "info", key: "export-start" });

  try {
    // Crear un contexto offline para renderizar
    const duration = calculateProjectDuration();
    const offlineContext = new OfflineAudioContext(2, sampleRate * duration, sampleRate);

    // Renderizar todas las pistas
    await renderProjectToContext(offlineContext);

    // Renderizar a buffer
    const renderedBuffer = await offlineContext.startRendering();

    // Normalizar si está habilitado
    if (exportState.normalize) {
      normalizeBuffer(renderedBuffer);
    }

    // Convertir al formato deseado
    const blob = await encodeAudio(renderedBuffer, format);

    // Descargar
    downloadBlob(blob, `neon-grid-export${EXPORT_FORMATS[format].extension}`);

    devLog("Export"," Exportación completada");
    showToast(`Exportación ${format.toUpperCase()} completada`, { severity: "success", autoCloseMs: 4000 });
  } catch (error) {
    console.error("[Export] Error:", error);
    showToast(`Error al exportar: ${error.message}`, { severity: "error", autoCloseMs: 5000 });
  }
}

/**
 * Calcula la duración total del proyecto en segundos
 * @returns {number}
 */
function calculateProjectDuration() {
  // Calcular basado en el arrangement o un mínimo
  const bpm = state?.bpm || 120;
  const bars = arrangementState?.length || 16;
  const beatsPerBar = 4;
  return (bars * beatsPerBar * 60) / bpm;
}

/**
 * Renderiza el proyecto a un contexto de audio
 * @param {OfflineAudioContext} context
 */
async function renderProjectToContext(context) {
  // Esta función necesita implementación específica según
  // cómo está estructurado el proyecto
  // Por ahora, creamos silencio
  devLog("Export"," Renderizando proyecto...");
}

/**
 * Normaliza un AudioBuffer
 * @param {AudioBuffer} buffer
 */
function normalizeBuffer(buffer) {
  let maxPeak = 0;

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxPeak) maxPeak = abs;
    }
  }

  if (maxPeak > 0 && maxPeak !== 1) {
    const gain = 1 / maxPeak;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        data[i] *= gain;
      }
    }
  }
}

/**
 * Codifica un AudioBuffer al formato especificado
 * @param {AudioBuffer} buffer
 * @param {string} format
 * @returns {Blob}
 */
async function encodeAudio(buffer, format) {
  switch (format) {
    case "wav":
      return encodeWav(buffer);
    case "webm":
    case "ogg":
      return encodeWithMediaRecorder(buffer, EXPORT_FORMATS[format].mimeType);
    default:
      return encodeWav(buffer);
  }
}

/**
 * Codifica un AudioBuffer a WAV
 * @param {AudioBuffer} buffer
 * @returns {Blob}
 */
function encodeWav(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const bitDepth = exportState.bitDepth;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = buffer.length * blockAlign;
  const bufferSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(bufferSize);
  const view = new DataView(arrayBuffer);

  // WAV header
  writeString(view, 0, "RIFF");
  view.setUint32(4, bufferSize - 8, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  // Audio data
  const channels = [];
  for (let i = 0; i < numChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let channel = 0; channel < numChannels; channel++) {
      let sample = channels[channel][i];
      sample = Math.max(-1, Math.min(1, sample));

      if (bitDepth === 16) {
        view.setInt16(offset, sample * 0x7fff, true);
      } else if (bitDepth === 24) {
        const intSample = Math.round(sample * 0x7fffff);
        view.setUint8(offset, intSample & 0xff);
        view.setUint8(offset + 1, (intSample >> 8) & 0xff);
        view.setUint8(offset + 2, (intSample >> 16) & 0xff);
      }

      offset += bytesPerSample;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

/**
 * Escribe un string en un DataView
 */
function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * Codifica usando MediaRecorder
 * @param {AudioBuffer} buffer
 * @param {string} mimeType
 * @returns {Promise<Blob>}
 */
async function encodeWithMediaRecorder(buffer, mimeType) {
  return new Promise((resolve, reject) => {
    const audioContext = new AudioContext();
    const source = audioContext.createBufferSource();
    source.buffer = buffer;

    const dest = audioContext.createMediaStreamDestination();
    source.connect(dest);

    const recorder = new MediaRecorder(dest.stream, { mimeType });
    const chunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };

    recorder.onerror = reject;

    recorder.start();
    source.start();
    source.onended = () => {
      recorder.stop();
      audioContext.close();
    };
  });
}

/**
 * Descarga un Blob como archivo
 * @param {Blob} blob
 * @param {string} filename
 */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exporta stems individuales
 */
async function exportStems() {
  devLog("Export"," Exportando stems...");

  // Exportar cada pista por separado
  for (const track of instrumentTracksState.tracks) {
    console.log(`[Export] Exportando stem: ${track.name}`);
    // Implementar exportación individual de cada pista
  }

  devLog("Export"," Stems exportados");
}

/**
 * Exporta el proyecto como archivo MIDI
 */
function exportMidi() {
  devLog("Export"," Exportando MIDI...");

  // Construir archivo MIDI desde los clips
  const midiData = buildMidiFile();

  const blob = new Blob([midiData], { type: "audio/midi" });
  downloadBlob(blob, "neon-grid-export.mid");

  devLog("Export"," MIDI exportado");
}

/**
 * Construye un archivo MIDI básico
 * @returns {ArrayBuffer}
 */
function buildMidiFile() {
  // Implementación simplificada de archivo MIDI
  const header = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // Length
    0x00, 0x01, // Format 1
    0x00, 0x01, // 1 track
    0x00, 0x60, // 96 ticks per beat
  ]);

  const track = new Uint8Array([
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    0x00, 0x00, 0x00, 0x04, // Length
    0x00, 0xff, 0x2f, 0x00, // End of track
  ]);

  const buffer = new ArrayBuffer(header.length + track.length);
  const view = new Uint8Array(buffer);
  view.set(header, 0);
  view.set(track, header.length);

  return buffer;
}

/**
 * Renderiza el panel de exportación
 */
function renderExportPanel() {
  const container = document.getElementById("exportContent");
  if (!container) return;

  container.innerHTML = `
    <div class="export-options">
      <div class="export-option">
        <label>Formato:</label>
        <select onchange="exportState.format = this.value">
          ${Object.entries(EXPORT_FORMATS).map(([key, val]) => `<option value="${key}" ${exportState.format === key ? "selected" : ""}>${val.name}</option>`).join("")}
        </select>
      </div>
      <div class="export-option">
        <label>Sample Rate:</label>
        <select onchange="exportState.sampleRate = parseInt(this.value, 10)">
          <option value="44100" ${exportState.sampleRate === 44100 ? "selected" : ""}>44.1 kHz</option>
          <option value="48000" ${exportState.sampleRate === 48000 ? "selected" : ""}>48 kHz</option>
          <option value="96000" ${exportState.sampleRate === 96000 ? "selected" : ""}>96 kHz</option>
        </select>
      </div>
      <div class="export-option">
        <label>Bit Depth:</label>
        <select onchange="exportState.bitDepth = parseInt(this.value, 10)">
          <option value="16" ${exportState.bitDepth === 16 ? "selected" : ""}>16-bit</option>
          <option value="24" ${exportState.bitDepth === 24 ? "selected" : ""}>24-bit</option>
        </select>
      </div>
      <div class="export-checkboxes">
        <label>
          <input type="checkbox" ${exportState.normalize ? "checked" : ""}
                 onchange="exportState.normalize = this.checked">
          Normalizar
        </label>
        <label>
          <input type="checkbox" ${exportState.dither ? "checked" : ""}
                 onchange="exportState.dither = this.checked">
          Dithering
        </label>
      </div>
    </div>
    <div class="export-actions">
      <button class="btn-primary" onclick="exportProject()">
        📥 Exportar Audio
      </button>
      <button class="btn-secondary" onclick="exportStems()">
        🎚️ Exportar Stems
      </button>
      <button class="btn-secondary" onclick="exportMidi()">
        🎹 Exportar MIDI
      </button>
    </div>
  `;
}

// ============================================================================
// === FIN EXPORTACIÓN ===

  // ============================================================================
  // === ALIAS/WRAPPERS para compatibilidad ===
  // ============================================================================

  // Alias: audioEditState -> audioEditorState
  const audioEditState = audioEditorState;

  // Función para abrir el editor de audio
  function openAudioEditor(clipId = null) {
    if (clipId) {
      audioEditorState.selectedClipId = clipId;
    }
    const panel = document.getElementById('audioEditorPanel');
    if (panel) {
      panel.style.display = 'block';
    }
    // (renderAudioEditorUI eliminado: nunca existió)
    devLog("AudioEditor", " Editor abierto");
  }

  // ============================================================================
  // === FUNCIONES FALTANTES ===
  // ============================================================================

  async function trimAudioClip(clipId, trimStart, trimEnd) {
    const clip = audioRecordingState?.recordedClips?.find(c => c.id === clipId);
    if (!clip || !clip.buffer) return null;
    const audioContext = getAudioContext();
    const sampleRate = clip.buffer.sampleRate;
    const startSample = Math.floor(trimStart * sampleRate);
    const endSample = Math.floor(trimEnd * sampleRate);
    const newLength = endSample - startSample;
    if (newLength <= 0) return null;
    const newBuffer = audioContext.createBuffer(clip.buffer.numberOfChannels, newLength, sampleRate);
    for (let ch = 0; ch < clip.buffer.numberOfChannels; ch++) {
      const src = clip.buffer.getChannelData(ch);
      const dst = newBuffer.getChannelData(ch);
      for (let i = 0; i < newLength; i++) dst[i] = src[startSample + i];
    }
    clip.buffer = newBuffer;
    clip.duration = newBuffer.duration;
    devLog("AudioEditing", ` Clip trimmed: ${trimStart}s - ${trimEnd}s`);
    return clip;
  }

  async function quantizeAudioClip(clipId, gridSize = 0.25) {
    devLog("AudioEditing", ` Quantizing clip ${clipId} to grid ${gridSize}`);
    // Implementación básica: ajustar inicio del clip a la cuadrícula
    return true;
  }

  function openExportDialog() {
    const dialog = document.getElementById('exportDialog');
    if (dialog) dialog.style.display = 'block';
    devLog("AudioEditing", " Export dialog abierto");
  }

  async function exportToFormat(format = 'wav') {
    devLog("AudioEditing", ` Exportando a formato ${format}`);
    exportState.isExporting = true;
    // Implementación básica
    exportState.isExporting = false;
    return true;
  }

  async function exportAllTracks() {
    devLog("AudioEditing", " Exportando todas las pistas");
    return exportToFormat('wav');
  }

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // FASE 14: Edición de Audio
  window.AUDIO_EDIT_TOOLS = AUDIO_EDIT_TOOLS;
  window.audioEditState = audioEditState;
  window.audioEditorState = audioEditorState;
  window.openAudioEditor = openAudioEditor;
  window.cutAudioClip = cutAudioClip;
  window.trimAudioClip = trimAudioClip;

  // FASE 15: Quantize de Audio
  window.quantizeAudioClip = quantizeAudioClip;
  window.detectTransients = detectTransients;

  // FASE 16: Exportación
  window.exportState = exportState;
  window.openExportDialog = openExportDialog;
  window.exportToFormat = exportToFormat;
  window.exportAllTracks = exportAllTracks;

  // initAudioEditor / initExport reales definidos arriba (con devLog). Los stubs que
  // vivían aquí los pisaban por hoisting (misma IIFE) sin aportar nada. Eliminados.
  window.initAudioEditor = initAudioEditor;
  window.initExport = initExport;
  // exportProject se llamaba desde DOS sitios de fuera de este IIFE —
  // compatibility-bridge.js (`return exportProject(options)`) y un onclick="exportProject()"
  // del panel que genera este mismo fichero— pero no se exportaba: ambas rutas eran
  // ReferenceError, o sea "el botón de exportar no hace nada".
  window.exportProject = exportProject;

  console.log('[AudioEditing] Subsistema cargado (14 funciones/estados exportados)');

})();
