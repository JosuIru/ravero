/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                   NEON GRID MIXER - Utilidades de Audio                  ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Funciones compartidas para procesamiento de audio.                      ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONVERSIONES
  // ============================================

  /**
   * Convierte decibeles a ganancia lineal
   */
  function dbToGain(db) {
  return Math.pow(10, db / 20);
}

/**
 * Convierte ganancia lineal a decibeles
 */
function gainToDb(gain) {
  if (gain <= 0) return -Infinity;
  return 20 * Math.log10(gain);
}

/**
 * Convierte nota MIDI a frecuencia Hz. FUENTE ÚNICA (antes app.js definía la global
 * homónima, que es la que usaban los 15 llamadores reales; aquí vivía además una copia
 * sin usar bajo AudioUtils). Unificado en lote 107 conservando EXACTAMENTE el
 * comportamiento de producción de app.js:
 *   - delega en InstrumentEngine (tabla precalculada con redondeo/clamp a semitono),
 *   - si el módulo aún no cargó, tabla global MIDI_FREQ_TABLE para enteros en rango,
 *   - en último recurso la fórmula directa (admite microtonos / fuera de [0,127]).
 * El cuerpo corre en tiempo de llamada, así que el orden de carga (audio-utils 4025 <
 * instrument-engine 4055) no afecta: cualquier llamador real corre con ambos cargados.
 */
function midiToFrequency(midiNote) {
  // MIDI FRACCIONAL (microtonos, theremin sin quantize): fórmula directa. Delegar primero en
  // InstrumentEngine (que redondea+clampa) MATABA los microtonos → el theremin sonaba escalonado
  // por semitonos aunque su rama "admite microtonos" existiera (era inalcanzable).
  if (Number.isFinite(midiNote) && midiNote % 1 !== 0) {
    return 440 * Math.pow(2, (midiNote - 69) / 12);
  }
  if (window.InstrumentEngine?.midiToFrequency) {
    return window.InstrumentEngine.midiToFrequency(midiNote);
  }
  const roundedMidiNote = Math.round(midiNote);
  if (roundedMidiNote === midiNote && roundedMidiNote >= 0 && roundedMidiNote <= 127 && window.MIDI_FREQ_TABLE) {
    return window.MIDI_FREQ_TABLE[roundedMidiNote];
  }
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

/**
 * Convierte frecuencia Hz a nota MIDI
 */
function frequencyToMidi(frequency) {
  return 69 + 12 * Math.log2(frequency / 440);
}

/**
 * Convierte BPM y subdivisión a duración en segundos
 */
function bpmToDuration(bpm, subdivision = 1) {
  return (60 / bpm) * subdivision;
}

/**
 * Convierte samples a segundos
 */
function samplesToSeconds(samples, sampleRate) {
  return samples / sampleRate;
}

/**
 * Convierte segundos a samples
 */
function secondsToSamples(seconds, sampleRate) {
  return Math.round(seconds * sampleRate);
}

// ============================================
// BUFFERS
// ============================================

/**
 * Crea un AudioBuffer vacío
 */
function createEmptyBuffer(audioContext, duration, channels = 2) {
  const sampleRate = audioContext.sampleRate;
  const length = Math.ceil(duration * sampleRate);
  return audioContext.createBuffer(channels, length, sampleRate);
}

/**
 * Copia un AudioBuffer
 */
function copyBuffer(audioContext, sourceBuffer) {
  const newBuffer = audioContext.createBuffer(
    sourceBuffer.numberOfChannels,
    sourceBuffer.length,
    sourceBuffer.sampleRate
  );

  for (let channel = 0; channel < sourceBuffer.numberOfChannels; channel++) {
    const sourceData = sourceBuffer.getChannelData(channel);
    const destData = newBuffer.getChannelData(channel);
    destData.set(sourceData);
  }

  return newBuffer;
}

/**
 * Concatena múltiples buffers
 */
function concatBuffers(audioContext, buffers) {
  if (buffers.length === 0) return null;
  if (buffers.length === 1) return copyBuffer(audioContext, buffers[0]);

  const channels = buffers[0].numberOfChannels;
  const sampleRate = buffers[0].sampleRate;
  const totalLength = buffers.reduce((sum, buf) => sum + buf.length, 0);

  const result = audioContext.createBuffer(channels, totalLength, sampleRate);

  let offset = 0;
  buffers.forEach(buffer => {
    for (let channel = 0; channel < channels; channel++) {
      const destData = result.getChannelData(channel);
      const sourceData = buffer.getChannelData(channel);
      destData.set(sourceData, offset);
    }
    offset += buffer.length;
  });

  return result;
}

/**
 * Extrae una porción de un buffer
 */
function sliceBuffer(audioContext, buffer, startSeconds, endSeconds) {
  const sampleRate = buffer.sampleRate;
  const startSample = Math.floor(startSeconds * sampleRate);
  const endSample = Math.min(Math.ceil(endSeconds * sampleRate), buffer.length);
  const length = endSample - startSample;

  if (length <= 0) return null;

  const result = audioContext.createBuffer(
    buffer.numberOfChannels,
    length,
    sampleRate
  );

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const sourceData = buffer.getChannelData(channel);
    const destData = result.getChannelData(channel);
    destData.set(sourceData.subarray(startSample, endSample));
  }

  return result;
}

/**
 * Normaliza un buffer a un nivel pico
 */
function normalizeBuffer(buffer, targetPeak = 0.99) {
  let maxPeak = 0;

  // Encontrar pico máximo
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      maxPeak = Math.max(maxPeak, Math.abs(data[i]));
    }
  }

  if (maxPeak === 0 || maxPeak >= targetPeak) return;

  const gain = targetPeak / maxPeak;

  // Aplicar ganancia
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      data[i] *= gain;
    }
  }
}

/**
 * Aplica fade in/out a un buffer
 */
function applyFades(buffer, fadeInSeconds, fadeOutSeconds) {
  const sampleRate = buffer.sampleRate;
  const fadeInSamples = Math.min(Math.floor(fadeInSeconds * sampleRate), buffer.length / 2);
  const fadeOutSamples = Math.min(Math.floor(fadeOutSeconds * sampleRate), buffer.length / 2);

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);

    // Fade in
    for (let i = 0; i < fadeInSamples; i++) {
      data[i] *= i / fadeInSamples;
    }

    // Fade out
    for (let i = 0; i < fadeOutSamples; i++) {
      const idx = buffer.length - 1 - i;
      data[idx] *= i / fadeOutSamples;
    }
  }
}

// ============================================
// ANÁLISIS
// ============================================

/**
 * Calcula el pico máximo de un buffer
 */
function getPeakLevel(buffer) {
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      peak = Math.max(peak, Math.abs(data[i]));
    }
  }
  return peak;
}

/**
 * Calcula el nivel RMS de un buffer
 */
function getRMSLevel(buffer) {
  let sumSquares = 0;
  let count = 0;

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      sumSquares += data[i] * data[i];
      count++;
    }
  }

  return Math.sqrt(sumSquares / count);
}

/**
 * Detecta silencios en un buffer
 * @returns {Array<{start, end}>} Regiones de silencio
 */
function detectSilence(buffer, threshold = 0.01, minDurationSeconds = 0.1) {
  const sampleRate = buffer.sampleRate;
  const minSamples = Math.floor(minDurationSeconds * sampleRate);
  const silences = [];

  // Usar solo el primer canal para detección
  const data = buffer.getChannelData(0);
  let silenceStart = null;

  for (let i = 0; i < data.length; i++) {
    const isSilent = Math.abs(data[i]) < threshold;

    if (isSilent && silenceStart === null) {
      silenceStart = i;
    } else if (!isSilent && silenceStart !== null) {
      const duration = i - silenceStart;
      if (duration >= minSamples) {
        silences.push({
          start: silenceStart / sampleRate,
          end: i / sampleRate,
        });
      }
      silenceStart = null;
    }
  }

  // Verificar silencio al final
  if (silenceStart !== null) {
    const duration = data.length - silenceStart;
    if (duration >= minSamples) {
      silences.push({
        start: silenceStart / sampleRate,
        end: data.length / sampleRate,
      });
    }
  }

  return silences;
}

// ============================================
// DITHERING
// ============================================

/**
 * Aplica dithering TPDF (Triangular Probability Density Function)
 * Mejora la calidad al reducir bit depth
 * @param {AudioBuffer} buffer - Buffer a procesar
 * @param {number} bitDepth - Profundidad de bits destino (16, 24)
 */
function applyDithering(buffer, bitDepth = 16) {
  const ditherAmount = 1 / Math.pow(2, bitDepth);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < channelData.length; i++) {
      // TPDF: suma de dos valores aleatorios
      const dither = (Math.random() - 0.5 + Math.random() - 0.5) * ditherAmount;
      channelData[i] = Math.max(-1, Math.min(1, channelData[i] + dither));
    }
  }
  return buffer;
}

// ============================================
// EFECTOS SIMPLES
// ============================================

/**
 * Aplica ganancia a un buffer
 */
function applyGain(buffer, gain) {
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      data[i] *= gain;
    }
  }
}

/**
 * Invierte la fase de un buffer
 */
function invertPhase(buffer) {
  applyGain(buffer, -1);
}

/**
 * Revierte un buffer (reproduce al revés)
 */
function reverseBuffer(buffer) {
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    data.reverse();
  }
}

/**
 * Convierte stereo a mono
 */
function stereoToMono(audioContext, buffer) {
  if (buffer.numberOfChannels === 1) return buffer;

  const monoBuffer = audioContext.createBuffer(1, buffer.length, buffer.sampleRate);
  const monoData = monoBuffer.getChannelData(0);

  for (let i = 0; i < buffer.length; i++) {
    let sum = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      sum += buffer.getChannelData(channel)[i];
    }
    monoData[i] = sum / buffer.numberOfChannels;
  }

  return monoBuffer;
}

// ============================================
// ENCODERS
// ============================================

/**
 * Codifica un buffer a WAV
 */
function encodeWAV(buffer, bitDepth = 16) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = length * blockAlign;
  const fileSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(fileSize);
  const view = new DataView(arrayBuffer);

  // RIFF header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, fileSize - 8, true);
  writeString(view, 8, 'WAVE');

  // fmt chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);  // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Audio data
  const channels = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      if (bitDepth === 16) {
        const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(offset, intSample, true);
        offset += 2;
      } else if (bitDepth === 24) {
        const intSample = sample < 0 ? sample * 0x800000 : sample * 0x7FFFFF;
        view.setUint8(offset, intSample & 0xFF);
        view.setUint8(offset + 1, (intSample >> 8) & 0xFF);
        view.setUint8(offset + 2, (intSample >> 16) & 0xFF);
        offset += 3;
      }
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

// ============================================
// EXPORTAR
// ============================================

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    dbToGain, gainToDb,
    midiToFrequency, frequencyToMidi,
    bpmToDuration,
    samplesToSeconds, secondsToSamples,
    createEmptyBuffer, copyBuffer, concatBuffers, sliceBuffer,
    normalizeBuffer, applyFades,
    getPeakLevel, getRMSLevel, detectSilence,
    applyDithering,
    applyGain, invertPhase, reverseBuffer, stereoToMono,
    encodeWAV,
  };
}

if (typeof window !== 'undefined') {
  window.AudioUtils = {
    dbToGain, gainToDb,
    midiToFrequency, frequencyToMidi,
    bpmToDuration,
    samplesToSeconds, secondsToSamples,
    createEmptyBuffer, copyBuffer, concatBuffers, sliceBuffer,
    normalizeBuffer, applyFades,
    getPeakLevel, getRMSLevel, detectSilence,
    applyDithering,
    applyGain, invertPhase, reverseBuffer, stereoToMono,
    encodeWAV,
  };

  // midiToFrequency también se expone como GLOBAL (fuente única): es el símbolo que
  // usan los 15 llamadores de app.js/src/. Antes lo definía app.js (último script).
  window.midiToFrequency = midiToFrequency;
}

})();
