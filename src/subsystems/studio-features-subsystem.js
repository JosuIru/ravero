/**
 * ============================================================================
 * STUDIO FEATURES SUBSYSTEM
 * Drum Kit Designer, Modular Routing, Video Sync, Tempo Detection, Freeze/Bounce
 * ============================================================================
 *
 * FASE 27: DRUM KIT DESIGNER
 * FASE 28: MODULAR ROUTING
 * FASE 29: VIDEO SYNC
 * FASE 30: TEMPO DETECTION
 * FASE 31: FREEZE/BOUNCE
 */

(function() {
  'use strict';

// === FASE 27: DRUM KIT DESIGNER ===
// ============================================================================

const drumKitDesignerState = {
  currentKit: 'acoustic',
  kits: {},
  pieces: ['kick', 'snare', 'hihat', 'tom1', 'tom2', 'floor', 'crash', 'ride'],
  mixing: {
    kick: { volume: 1, pan: 0, tune: 0, decay: 1, damping: 0.5 },
    snare: { volume: 1, pan: 0, tune: 0, decay: 1, damping: 0.3, snares: 0.7 },
    hihat: { volume: 0.8, pan: 0.2, tune: 0, decay: 0.5, openness: 0 },
    tom1: { volume: 0.9, pan: -0.3, tune: 0, decay: 0.8, damping: 0.4 },
    tom2: { volume: 0.9, pan: 0, tune: 0, decay: 0.8, damping: 0.4 },
    floor: { volume: 0.9, pan: 0.3, tune: 0, decay: 1, damping: 0.5 },
    crash: { volume: 0.7, pan: -0.4, tune: 0, decay: 2, damping: 0.2 },
    ride: { volume: 0.6, pan: 0.4, tune: 0, decay: 1.5, damping: 0.3 },
  },
  effects: {
    roomSize: 0.3,
    overhead: 0.5,
    compression: 0.4,
    saturation: 0.2,
  },
  layering: {},  // { piece: [{ sample, velocityMin, velocityMax, probability }] }
};

const drumKitPresets = {
  acoustic: {
    name: 'Acoustic Studio',
    description: 'Kit acústico clásico de estudio',
    pieces: {
      kick: { samples: ['kick_studio'], tune: 0, character: 'punchy' },
      snare: { samples: ['snare_studio'], tune: 0, character: 'crack' },
      hihat: { samples: ['hihat_studio'], tune: 0, character: 'bright' },
    },
  },
  electronic: {
    name: 'Electronic 808',
    description: 'Sonidos electrónicos clásicos',
    pieces: {
      kick: { samples: ['kick_808'], tune: -2, character: 'deep' },
      snare: { samples: ['snare_808'], tune: 0, character: 'snap' },
      hihat: { samples: ['hihat_808'], tune: 0, character: 'crisp' },
    },
  },
  rock: {
    name: 'Rock Power',
    description: 'Kit potente para rock',
    pieces: {
      kick: { samples: ['kick_rock'], tune: -1, character: 'boom' },
      snare: { samples: ['snare_rock'], tune: 0, character: 'fat' },
      hihat: { samples: ['hihat_rock'], tune: 0, character: 'cutting' },
    },
  },
  jazz: {
    name: 'Jazz Brush',
    description: 'Kit suave de jazz con escobillas',
    pieces: {
      kick: { samples: ['kick_jazz'], tune: 1, character: 'warm' },
      snare: { samples: ['snare_brush'], tune: 0, character: 'soft' },
      hihat: { samples: ['hihat_jazz'], tune: 0, character: 'dark' },
    },
  },
};

function loadDrumKit(kitName) {
  const preset = drumKitPresets[kitName];
  if (!preset) {
    console.warn(`[DrumKitDesigner] Kit no encontrado: ${kitName}`);
    return false;
  }

  drumKitDesignerState.currentKit = kitName;
  drumKitDesignerState.kits[kitName] = { ...preset };

  console.log(`[DrumKitDesigner] Kit cargado: ${preset.name}`);
  return true;
}

function setDrumPieceParameter(piece, param, value) {
  if (!drumKitDesignerState.mixing[piece]) return false;

  const mixing = drumKitDesignerState.mixing[piece];

  switch (param) {
    case 'volume':
      mixing.volume = Math.max(0, Math.min(2, value));
      break;
    case 'pan':
      mixing.pan = Math.max(-1, Math.min(1, value));
      break;
    case 'tune':
      mixing.tune = Math.max(-12, Math.min(12, value));  // semitonos
      break;
    case 'decay':
      mixing.decay = Math.max(0.1, Math.min(5, value));
      break;
    case 'damping':
      mixing.damping = Math.max(0, Math.min(1, value));
      break;
    default:
      mixing[param] = value;
  }

  return true;
}

function addDrumLayer(piece, sampleBuffer, options = {}) {
  if (!drumKitDesignerState.layering[piece]) {
    drumKitDesignerState.layering[piece] = [];
  }

  const layer = {
    id: Date.now(),
    buffer: sampleBuffer,
    velocityMin: options.velocityMin || 0,
    velocityMax: options.velocityMax || 127,
    probability: options.probability || 100,
    volume: options.volume || 1,
    tune: options.tune || 0,
  };

  drumKitDesignerState.layering[piece].push(layer);
  console.log(`[DrumKitDesigner] Layer añadido a ${piece}`);
  return layer;
}

function playDrumPiece(piece, velocity, audioContext, destination) {
  const mixing = drumKitDesignerState.mixing[piece];
  if (!mixing) return null;

  const layers = drumKitDesignerState.layering[piece] || [];

  // Seleccionar layers según velocidad
  const activeLayers = layers.filter(layer =>
    velocity >= layer.velocityMin &&
    velocity <= layer.velocityMax &&
    Math.random() * 100 < layer.probability
  );

  if (activeLayers.length === 0) return null;

  const nodes = [];

  activeLayers.forEach(layer => {
    if (!layer.buffer) return;

    const source = audioContext.createBufferSource();
    source.buffer = layer.buffer;

    // Tune
    const totalTune = mixing.tune + layer.tune;
    source.playbackRate.value = Math.pow(2, totalTune / 12);

    // Volume y velocity
    const gainNode = audioContext.createGain();
    const velocityFactor = velocity / 127;
    gainNode.gain.value = mixing.volume * layer.volume * velocityFactor;

    // Pan
    const panNode = audioContext.createStereoPanner();
    panNode.pan.value = mixing.pan;

    // Decay envelope
    const decayTime = mixing.decay * (layer.buffer.duration || 1);
    gainNode.gain.setValueAtTime(gainNode.gain.value, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + decayTime);

    // Connect
    source.connect(gainNode);
    gainNode.connect(panNode);
    panNode.connect(destination);

    source.start();
    source.stop(audioContext.currentTime + decayTime + 0.1);

    nodes.push({ source, gain: gainNode, pan: panNode });
  });

  return nodes;
}

function renderDrumKitUI(container) {
  container.innerHTML = `
    <div class="drum-kit-designer">
      <div class="kit-selector">
        <label>Kit:</label>
        <select id="drumKitSelect">
          ${Object.entries(drumKitPresets).map(([key, preset]) =>
            `<option value="${key}" ${key === drumKitDesignerState.currentKit ? 'selected' : ''}>${preset.name}</option>`
          ).join('')}
        </select>
      </div>
      <div class="drum-pieces">
        ${drumKitDesignerState.pieces.map(piece => `
          <div class="drum-piece" data-piece="${piece}">
            <div class="piece-name">${piece.toUpperCase()}</div>
            <div class="piece-controls">
              <label>Vol</label>
              <input type="range" class="drum-vol" min="0" max="200" value="${drumKitDesignerState.mixing[piece]?.volume * 100 || 100}">
              <label>Pan</label>
              <input type="range" class="drum-pan" min="-100" max="100" value="${(drumKitDesignerState.mixing[piece]?.pan || 0) * 100}">
              <label>Tune</label>
              <input type="range" class="drum-tune" min="-12" max="12" value="${drumKitDesignerState.mixing[piece]?.tune || 0}">
              <label>Decay</label>
              <input type="range" class="drum-decay" min="10" max="500" value="${(drumKitDesignerState.mixing[piece]?.decay || 1) * 100}">
            </div>
          </div>
        `).join('')}
      </div>
      <div class="kit-effects">
        <label>Room</label>
        <input type="range" id="kitRoom" min="0" max="100" value="${drumKitDesignerState.effects.roomSize * 100}">
        <label>Overhead</label>
        <input type="range" id="kitOverhead" min="0" max="100" value="${drumKitDesignerState.effects.overhead * 100}">
        <label>Comp</label>
        <input type="range" id="kitComp" min="0" max="100" value="${drumKitDesignerState.effects.compression * 100}">
      </div>
    </div>
  `;
}

// FASES 28 (Modular Routing) y 29 (Video Sync) eliminadas 2026-06-17: implementación
// huérfana, 0 usos totales (estado + todas las funciones). Modular routing vivo en
// src/ui/open-modular-routing.js; video sync en src/ui/open-video-sync.js.
// ============================================================================
// === FASE 30: TEMPO DETECTION ===
// ============================================================================

const tempoDetectionState = {
  analyzing: false,
  lastResult: null,
  confidence: 0,
  beats: [],           // [{ time, strength }]
  downbeats: [],       // [time]
  timeSignature: null,
};

async function detectTempo(audioBuffer, options = {}) {
  tempoDetectionState.analyzing = true;
  try {
    const resolvedBuffer = resolveTempoAudioBuffer(audioBuffer);
    if (!resolvedBuffer || typeof resolvedBuffer.getChannelData !== "function") {
      console.warn("[TempoDetection] No se encontró AudioBuffer válido para analizar");
      return null;
    }

    const sampleRate = resolvedBuffer.sampleRate;
    const data = resolvedBuffer.getChannelData(0);

    // Parámetros
    const minBpm = options.minBpm || 60;
    const maxBpm = options.maxBpm || 200;
    const windowSize = 1024;
    const hopSize = 512;

    if (!data || data.length < windowSize + hopSize) {
      console.warn("[TempoDetection] Audio demasiado corto para detección fiable");
      return null;
    }

    console.log('[TempoDetection] Analizando audio...');

    // Calcular onset strength envelope
    const onsetEnvelope = computeOnsetStrength(data, sampleRate, windowSize, hopSize);
    if (!onsetEnvelope || onsetEnvelope.length < 4) {
      console.warn("[TempoDetection] Señal insuficiente para detección de tempo");
      return null;
    }

    // Autocorrelación para detectar periodicidad
    const autocorr = computeAutocorrelation(onsetEnvelope);

    // Encontrar picos en autocorrelación
    const peaks = findPeaks(autocorr, minBpm, maxBpm, sampleRate, hopSize);

    // Seleccionar el BPM más probable
    let bestBpm = 120;
    let bestConfidence = 0;

    peaks.forEach(peak => {
      if (peak.strength > bestConfidence) {
        bestConfidence = peak.strength;
        bestBpm = peak.bpm;
      }
    });

    // Detectar beats individuales
    const beats = detectBeats(onsetEnvelope, bestBpm, sampleRate, hopSize);

    // Detectar downbeats (primer tiempo del compás)
    const downbeats = detectDownbeats(data, beats, sampleRate);

    // Inferir signatura de tiempo
    const timeSignature = inferTimeSignature(beats, downbeats);

    tempoDetectionState.lastResult = bestBpm;
    tempoDetectionState.confidence = bestConfidence;
    tempoDetectionState.beats = beats;
    tempoDetectionState.downbeats = downbeats;
    tempoDetectionState.timeSignature = timeSignature;

    console.log(`[TempoDetection] BPM detectado: ${bestBpm.toFixed(1)} (confianza: ${(bestConfidence * 100).toFixed(1)}%)`);
    console.log(`[TempoDetection] Signatura: ${timeSignature?.numerator || '?'}/${timeSignature?.denominator || '?'}`);

    return {
      bpm: bestBpm,
      confidence: bestConfidence,
      beats,
      downbeats,
      timeSignature,
    };
  } finally {
    tempoDetectionState.analyzing = false;
  }
}

function resolveTempoAudioBuffer(source) {
  if (source && typeof source.getChannelData === "function" && Number.isFinite(source.sampleRate)) {
    return source;
  }

  if (source && typeof source === "object") {
    if (source.audioBuffer && typeof source.audioBuffer.getChannelData === "function") return source.audioBuffer;
    if (source.buffer && typeof source.buffer.getChannelData === "function") return source.buffer;
  }

  const sourceId = typeof source === "string"
    ? source
    : (
      source && typeof source === "object"
        ? (source.id || source.audioId || source.audioClipId || source.loopId || null)
        : null
    );
  if (!sourceId) return null;

  const arrangementClip = arrangementState?.clips?.find((clip) =>
    clip?.id === sourceId
    || clip?.audioId === sourceId
    || clip?.audioClipId === sourceId
    || clip?.loopId === sourceId
  );
  if (arrangementClip?.audioBuffer && typeof arrangementClip.audioBuffer.getChannelData === "function") {
    return arrangementClip.audioBuffer;
  }

  const recordedClip = audioRecordingState?.recordedClips?.find((clip) => clip?.id === sourceId);
  if (recordedClip?.buffer && typeof recordedClip.buffer.getChannelData === "function") {
    return recordedClip.buffer;
  }

  const loop = loopLibraryState?.loops?.find((item) => item?.id === sourceId);
  if (loop?.buffer && typeof loop.buffer.getChannelData === "function") {
    return loop.buffer;
  }

  // (Fallback a TracksManager.importedAudioFiles RETIRADO 2026-08-17 junto con su
  // módulo: era un almacén sin escritores alcanzables —el panel que lo llenaba no
  // existía en index.html—, así que este `find` siempre recorría un array vacío.)
  return null;
}

function computeOnsetStrength(data, sampleRate, windowSize, hopSize) {
  const rawFrames = Math.floor((data.length - windowSize) / hopSize);
  const numFrames = Math.max(0, rawFrames);
  const envelope = new Float32Array(numFrames);

  let prevSpectrum = null;

  for (let frame = 0; frame < numFrames; frame++) {
    const start = frame * hopSize;

    // Calcular espectro de magnitud
    const spectrum = new Float32Array(windowSize / 2);

    for (let k = 0; k < windowSize / 2; k++) {
      let real = 0, imag = 0;
      for (let n = 0; n < windowSize; n++) {
        const angle = -2 * Math.PI * k * n / windowSize;
        const sample = data[start + n] || 0;
        const window = 0.5 * (1 - Math.cos(2 * Math.PI * n / windowSize));
        real += sample * window * Math.cos(angle);
        imag += sample * window * Math.sin(angle);
      }
      spectrum[k] = Math.sqrt(real * real + imag * imag);
    }

    // Spectral flux (diferencia con frame anterior)
    if (prevSpectrum) {
      let flux = 0;
      for (let k = 0; k < spectrum.length; k++) {
        const diff = spectrum[k] - prevSpectrum[k];
        flux += Math.max(0, diff);  // Solo incrementos
      }
      envelope[frame] = flux;
    }

    prevSpectrum = spectrum.slice();
  }

  // Normalizar
  let maxFlux = 0;
  for (let i = 0; i < envelope.length; i += 1) {
    if (envelope[i] > maxFlux) maxFlux = envelope[i];
  }
  if (maxFlux > 0) {
    for (let i = 0; i < envelope.length; i++) {
      envelope[i] /= maxFlux;
    }
  }

  return envelope;
}

function computeAutocorrelation(signal) {
  const n = signal.length;
  const result = new Float32Array(n);

  for (let lag = 0; lag < n; lag++) {
    let sum = 0;
    for (let i = 0; i < n - lag; i++) {
      sum += signal[i] * signal[i + lag];
    }
    result[lag] = sum / (n - lag);
  }

  // Normalizar
  const max = result[0];
  if (max > 0) {
    for (let i = 0; i < n; i++) {
      result[i] /= max;
    }
  }

  return result;
}

function findPeaks(autocorr, minBpm, maxBpm, sampleRate, hopSize) {
  const peaks = [];

  // Convertir BPM a lag en frames
  const minLag = Math.floor((60 / maxBpm) * sampleRate / hopSize);
  const maxLag = Math.floor((60 / minBpm) * sampleRate / hopSize);

  for (let lag = minLag; lag < maxLag && lag < autocorr.length - 1; lag++) {
    // Es un pico local?
    if (autocorr[lag] > autocorr[lag - 1] && autocorr[lag] > autocorr[lag + 1]) {
      const bpm = 60 / (lag * hopSize / sampleRate);
      peaks.push({
        lag,
        bpm,
        strength: autocorr[lag],
      });
    }
  }

  // Ordenar por fuerza
  peaks.sort((a, b) => b.strength - a.strength);

  return peaks.slice(0, 10);  // Top 10 candidatos
}

function detectBeats(envelope, bpm, sampleRate, hopSize) {
  const beats = [];
  const beatInterval = (60 / bpm) * sampleRate / hopSize;

  // Threshold adaptativo
  const windowSize = Math.floor(beatInterval * 2);
  let lastBeatFrame = -beatInterval;

  for (let i = 0; i < envelope.length; i++) {
    // Calcular threshold local
    const start = Math.max(0, i - windowSize);
    const end = Math.min(envelope.length, i + windowSize);
    let localMean = 0;
    for (let j = start; j < end; j++) {
      localMean += envelope[j];
    }
    localMean /= (end - start);

    const threshold = localMean * 1.5;

    // Detectar pico sobre threshold
    if (envelope[i] > threshold && i - lastBeatFrame > beatInterval * 0.5) {
      const time = i * hopSize / sampleRate;
      beats.push({
        time,
        strength: envelope[i],
      });
      lastBeatFrame = i;
    }
  }

  return beats;
}

function detectDownbeats(data, beats, sampleRate) {
  if (beats.length < 4) return [];

  const downbeats = [];

  // Analizar energía de graves en cada beat
  const lowEnergies = beats.map(beat => {
    const start = Math.floor(beat.time * sampleRate);
    const end = Math.min(start + 2048, data.length);

    // Filtro paso bajo simple
    let lowEnergy = 0;
    for (let i = start; i < end; i++) {
      lowEnergy += data[i] * data[i];
    }

    return { time: beat.time, energy: lowEnergy };
  });

  // Encontrar patrón de acentuación cada 4 beats
  for (let i = 0; i < lowEnergies.length; i += 4) {
    const group = lowEnergies.slice(i, i + 4);
    if (group.length === 0) continue;

    // El beat con más energía es probablemente el downbeat
    const maxBeat = group.reduce((max, b) => b.energy > max.energy ? b : max, group[0]);
    downbeats.push(maxBeat.time);
  }

  return downbeats;
}

function inferTimeSignature(beats, downbeats) {
  if (downbeats.length < 2) return { numerator: 4, denominator: 4 };

  // Calcular beats entre downbeats
  const beatsPerMeasure = [];

  for (let i = 0; i < downbeats.length - 1; i++) {
    const start = downbeats[i];
    const end = downbeats[i + 1];

    const beatsInMeasure = beats.filter(b => b.time >= start && b.time < end).length;
    beatsPerMeasure.push(beatsInMeasure);
  }

  // Encontrar el valor más común
  const counts = {};
  beatsPerMeasure.forEach(n => {
    counts[n] = (counts[n] || 0) + 1;
  });

  let mostCommon = 4;
  let maxCount = 0;
  Object.entries(counts).forEach(([n, count]) => {
    if (count > maxCount) {
      maxCount = count;
      mostCommon = parseInt(n, 10);
    }
  });

  return {
    numerator: mostCommon,
    denominator: 4,
  };
}

// applyDetectedTempo MUERTA borrada: estaba a nivel raíz (global), pisada por la viva de
// app.js (la que cablea el onclick), y encima llamaba a updateBpmDisplay() que NO existe
// (habría lanzado si se ejecutara). Resuelve la colisión que destapó el guardián ampliado
// (ahora caza funciones de src/ a nivel raíz, no solo asignaciones explícitas al objeto global).

function createBeatGrid(duration) {
  if (!tempoDetectionState.lastResult) return [];

  const bpm = tempoDetectionState.lastResult;
  const beatInterval = 60 / bpm;
  const grid = [];

  for (let time = 0; time < duration; time += beatInterval) {
    grid.push({
      time,
      isDownbeat: tempoDetectionState.downbeats.some(d => Math.abs(d - time) < 0.05),
    });
  }

  return grid;
}

// ============================================================================
// === FASE 31: FREEZE/BOUNCE ===
// ============================================================================

const freezeBounceState = {
  frozenTracks: {},   // { trackId: { buffer, timestamp, settings } }
  bounceQueue: [],    // [{ trackIds, options }]
  rendering: false,
  progress: 0,
};

async function freezeTrack(trackId, audioContext, options = {}) {
  console.log(`[Freeze] Congelando track: ${trackId}`);

  const startBar = options.startBar || 0;
  const endBar = options.endBar || 16;
  const bpm = state.bpm || 120;

  const secondsPerBar = (60 / bpm) * 4;
  const duration = (endBar - startBar) * secondsPerBar;
  const sampleRate = audioContext.sampleRate;

  // Crear OfflineAudioContext
  const offlineCtx = new OfflineAudioContext(2, duration * sampleRate, sampleRate);

  // Obtener la cadena de audio del track
  const trackPatterns = state.patterns[trackId];
  const trackSampler = state.samplers?.[trackId];

  if (!trackPatterns || !trackSampler) {
    console.warn(`[Freeze] Track no encontrado: ${trackId}`);
    return null;
  }

  // Renderizar patrón en offline context
  const stepDuration = 60 / bpm / 4;  // 16th notes

  for (let bar = startBar; bar < endBar; bar++) {
    for (let step = 0; step < 16; step++) {
      if (trackPatterns[step]) {
        const time = ((bar - startBar) * 16 + step) * stepDuration;

        // Crear source para este step
        if (trackSampler.buffer) {
          const source = offlineCtx.createBufferSource();
          source.buffer = trackSampler.buffer;

          const gainNode = offlineCtx.createGain();
          gainNode.gain.value = trackSampler.volume || 1;

          source.connect(gainNode);
          gainNode.connect(offlineCtx.destination);

          source.start(time);
        }
      }
    }
  }

  // Renderizar
  freezeBounceState.rendering = true;
  const renderedBuffer = await offlineCtx.startRendering();
  freezeBounceState.rendering = false;

  // Guardar en estado
  freezeBounceState.frozenTracks[trackId] = {
    buffer: renderedBuffer,
    timestamp: Date.now(),
    settings: {
      startBar,
      endBar,
      bpm,
      originalPatterns: [...trackPatterns],
    },
  };

  console.log(`[Freeze] Track congelado: ${trackId} (${duration.toFixed(2)}s)`);
  return renderedBuffer;
}

function unfreezeTrack(trackId) {
  const frozen = freezeBounceState.frozenTracks[trackId];
  if (!frozen) return false;

  // Restaurar patrones originales
  if (frozen.settings.originalPatterns) {
    state.patterns[trackId] = frozen.settings.originalPatterns;
  }

  delete freezeBounceState.frozenTracks[trackId];
  console.log(`[Freeze] Track descongelado: ${trackId}`);
  return true;
}

function isTrackFrozen(trackId) {
  return !!freezeBounceState.frozenTracks[trackId];
}

async function bounceSelection(trackIds, audioContext, options = {}) {
  console.log(`[Bounce] Mezclando tracks: ${trackIds.join(', ')}`);

  const startBar = options.startBar || 0;
  const endBar = options.endBar || 16;
  const bpm = state.bpm || 120;
  const name = options.name || `Bounce_${Date.now()}`;

  const secondsPerBar = (60 / bpm) * 4;
  const duration = (endBar - startBar) * secondsPerBar;
  const sampleRate = audioContext.sampleRate;

  const offlineCtx = new OfflineAudioContext(2, duration * sampleRate, sampleRate);

  // Renderizar cada track
  for (const trackId of trackIds) {
    const trackPatterns = state.patterns[trackId];
    const trackSampler = state.samplers?.[trackId];

    if (!trackPatterns || !trackSampler?.buffer) continue;

    const stepDuration = 60 / bpm / 4;

    for (let bar = startBar; bar < endBar; bar++) {
      for (let step = 0; step < 16; step++) {
        if (trackPatterns[step]) {
          const time = ((bar - startBar) * 16 + step) * stepDuration;

          const source = offlineCtx.createBufferSource();
          source.buffer = trackSampler.buffer;

          const gainNode = offlineCtx.createGain();
          gainNode.gain.value = (trackSampler.volume || 1) * (state.mix?.[trackId]?.volume || 1);

          const panNode = offlineCtx.createStereoPanner();
          panNode.pan.value = state.mix?.[trackId]?.pan || 0;

          source.connect(gainNode);
          gainNode.connect(panNode);
          panNode.connect(offlineCtx.destination);

          source.start(time);
        }
      }
    }
  }

  // Renderizar
  freezeBounceState.rendering = true;
  freezeBounceState.progress = 0;

  const renderedBuffer = await offlineCtx.startRendering();

  freezeBounceState.rendering = false;
  freezeBounceState.progress = 100;

  console.log(`[Bounce] Bounce completado: ${name} (${duration.toFixed(2)}s)`);

  return {
    buffer: renderedBuffer,
    name,
    duration,
    trackIds,
    settings: { startBar, endBar, bpm },
  };
}

async function bounceToStem(trackId, audioContext, options = {}) {
  const result = await bounceSelection([trackId], audioContext, {
    ...options,
    name: options.name || `Stem_${trackId}`,
  });

  return result;
}

async function exportBounce(bounceResult, format = 'wav') {
  if (!bounceResult?.buffer) return null;

  const buffer = bounceResult.buffer;
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;

  if (format === 'wav') {
    // Crear archivo WAV
    const bytesPerSample = 2;  // 16-bit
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
    view.setUint16(34, 16, true);  // bits per sample

    // data chunk
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Escribir samples
    const channels = [];
    for (let c = 0; c < numChannels; c++) {
      channels.push(buffer.getChannelData(c));
    }

    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let c = 0; c < numChannels; c++) {
        const sample = Math.max(-1, Math.min(1, channels[c][i]));
        const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(offset, intSample, true);
        offset += 2;
      }
    }

    const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
    const filename = `${bounceResult.name}.wav`;

    // Descargar
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);

    console.log(`[Bounce] Exportado: ${filename}`);
    return blob;
  }

  return null;
}

// writeString ya definido arriba (línea ~13824)

async function bounceArrangement(audioContext, options = {}) {
  const arrangement = state.arrangement;
  if (!arrangement || arrangement.clips.length === 0) {
    console.warn('[Bounce] No hay arrangement para exportar');
    return null;
  }

  // Encontrar duración total
  let maxEndBar = 0;
  arrangement.clips.forEach(clip => {
    const endBar = clip.startBar + clip.durationBars;
    if (endBar > maxEndBar) maxEndBar = endBar;
  });

  const allTrackIds = [...new Set(arrangement.clips.map(c => c.trackId))];

  return bounceSelection(allTrackIds, audioContext, {
    ...options,
    startBar: 0,
    endBar: maxEndBar,
    name: options.name || 'Arrangement_Export',
  });
}

// ============================================================================
// === FIN FASES 27-31 ===

  // ============================================================================
  // === FUNCIONES DE APERTURA (STUBS) ===
  // ============================================================================

  // openDrumKitDesigner/openModularRouting/openVideoSync eliminados 2026-06-17: stubs
  // muertos (los paneles vivos son openDrumKitDesignerPanel en index.html y las versiones
  // *UI de src/ui/). modular/video ya se borraron arriba.

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // FASE 27: Drum Kit Designer (solo el estado; el panel vivo está en index.html)
  window.drumKitDesignerState = drumKitDesignerState;

  // FASE 30: Tempo Detection
  window.tempoDetectionState = tempoDetectionState;
  window.detectTempo = detectTempo;
  
  // FASE 31: Freeze/Bounce. freezeTrack y bounceTrack los provee app.js (versiones VIVAS:
  // freeze "marcado sin render" + bounce real) que pisaban estas por orden de carga. Se
  // retiran del export para resolver la colisión global; bounceSelection (la real interna,
  // usada aquí) se mantiene. La freezeTrack vieja de este módulo queda sin exportar.
  window.freezeBounceState = freezeBounceState;
  window.bounceSelection = bounceSelection;

  console.log('[StudioFeatures] Subsistema cargado (12 funciones/estados exportados)');

})();
