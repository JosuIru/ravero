/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                     NEON GRID MIXER - ArrangementHub                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Event Bus Central para coordinar todos los subsistemas de la app.       ║
 * ║  El Arrangement es el centro: todos los demás componentes son "esclavos" ║
 * ║  que escuchan y responden a eventos del Hub.                             ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function () {
  "use strict";

  // ============================================
  // CONSTANTES DE EVENTOS
  // ============================================
  const HUB_EVENTS = {
    // Transport
    PLAY: "hub:play",
    STOP: "hub:stop",
    PAUSE: "hub:pause",
    TICK: "hub:tick",
    BAR_CHANGE: "hub:barChange",
    STEP_CHANGE: "hub:stepChange",

    // Timeline
    BPM_CHANGE: "hub:bpmChange",
    TIME_SIGNATURE_CHANGE: "hub:timeSignatureChange",
    LOOP_CHANGE: "hub:loopChange",
    SEEK: "hub:seek",

    // Tracks
    TRACK_ADD: "hub:trackAdd",
    TRACK_REMOVE: "hub:trackRemove",
    TRACK_MUTE: "hub:trackMute",
    TRACK_SOLO: "hub:trackSolo",
    TRACK_ARM: "hub:trackArm",
    TRACK_VOLUME: "hub:trackVolume",
    TRACK_PAN: "hub:trackPan",

    // Clips
    CLIP_ADD: "hub:clipAdd",
    CLIP_REMOVE: "hub:clipRemove",
    CLIP_MOVE: "hub:clipMove",
    CLIP_RESIZE: "hub:clipResize",
    CLIP_DUPLICATE: "hub:clipDuplicate",

    // Conductors (Auto DJ, etc.)
    CONDUCTOR_START: "hub:conductorStart",
    CONDUCTOR_STOP: "hub:conductorStop",
    AUTODJ_TICK: "hub:autoDjTick",
    AUTODJ_PHRASE_END: "hub:autoDjPhraseEnd",
    AUTODJ_ENERGY_CHANGE: "hub:autoDjEnergyChange",

    // Estado
    STATE_CHANGE: "hub:stateChange",
    UNDO: "hub:undo",
    REDO: "hub:redo",
  };

  // ============================================
  // ESTADO DEL HUB
  // ============================================
  const hubState = {
    // Timeline
    timeline: {
      bpm: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      currentBar: 0,
      currentStep: 0,
      absoluteStep: 0,
      length: 64,
    },

    // Transport
    transport: {
      playing: false,
      recording: false,
      looping: false,
      loopStart: 0,
      loopEnd: 16,
      metronomeEnabled: false,
      countInEnabled: false,
    },

    // Tracks (incluyendo Theremin y Sawblade)
    tracks: {
      drums: {
        id: "drums",
        enabled: true,
        muted: false,
        solo: false,
        volume: 0.8,
        pan: 0,
        armed: false,
        clips: [],
      },
      bass: {
        id: "bass",
        enabled: true,
        muted: false,
        solo: false,
        volume: 0.8,
        pan: 0,
        armed: false,
        clips: [],
      },
      instrument: {
        id: "instrument",
        enabled: true,
        muted: false,
        solo: false,
        volume: 0.7,
        pan: 0,
        armed: false,
        clips: [],
        // Instrumento principal (sintetizador/sampler)
        bank: "synth-pad",
        preset: "default",
      },
      theremin: {
        id: "theremin",
        enabled: false,
        muted: false,
        solo: false,
        volume: 0.7,
        pan: 0,
        armed: false,
        clips: [],
        // Parámetros específicos de Theremin
        frequency: 440,
        waveform: "sine",
        vibrato: { rate: 5, depth: 10 },
        controlMode: "manual", // 'manual', 'webcam', 'autoDj'
      },
      sawblade: {
        id: "sawblade",
        enabled: false,
        muted: false,
        solo: false,
        volume: 0.7,
        pan: 0,
        armed: false,
        clips: [],
        // Parámetros específicos de Sawblade
        rotation: 0,
        mode: "bow", // 'bow' (sustain), 'stick' (percusivo)
        resonance: 0.5,
        controlMode: "manual", // 'manual', 'autoDj'
      },
      autoDj: {
        id: "autoDj",
        enabled: false,
        conducting: false,
      },
    },

    // Conductor activo
    activeConductor: null, // 'autoDj', null

    // Clips globales
    clips: [],

    // Marcadores
    markers: [],
  };

  // ============================================
  // EVENT EMITTER
  // ============================================
  const eventListeners = new Map();

  function on(eventName, callback) {
    if (!eventListeners.has(eventName)) {
      eventListeners.set(eventName, new Set());
    }
    eventListeners.get(eventName).add(callback);

    // Retornar función para desuscribirse
    return () => off(eventName, callback);
  }

  function off(eventName, callback) {
    const listeners = eventListeners.get(eventName);
    if (listeners) {
      listeners.delete(callback);
    }
  }

  function emit(eventName, data = {}) {
    const listeners = eventListeners.get(eventName);
    if (listeners) {
      const eventData = {
        type: eventName,
        timestamp: performance.now(),
        ...data,
      };
      listeners.forEach((callback) => {
        try {
          callback(eventData);
        } catch (error) {
          console.error(`Error in event listener for ${eventName}:`, error);
        }
      });
    }
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  // Transport
  function play() {
    if (hubState.transport.playing) return;

    hubState.transport.playing = true;
    emit(HUB_EVENTS.PLAY, {
      bar: hubState.timeline.currentBar,
      step: hubState.timeline.currentStep,
    });
  }

  function stop() {
    hubState.transport.playing = false;
    hubState.timeline.currentStep = 0;
    hubState.timeline.absoluteStep = 0;

    emit(HUB_EVENTS.STOP, {
      bar: hubState.timeline.currentBar,
    });
  }

  function pause() {
    hubState.transport.playing = false;
    emit(HUB_EVENTS.PAUSE, {
      bar: hubState.timeline.currentBar,
      step: hubState.timeline.currentStep,
    });
  }

  function tick() {
    if (!hubState.transport.playing) return;

    const previousBar = hubState.timeline.currentBar;
    const stepsPerBar =
      hubState.timeline.timeSignature.numerator *
      (16 / hubState.timeline.timeSignature.denominator);

    hubState.timeline.currentStep++;
    hubState.timeline.absoluteStep++;

    // Cambio de barra
    if (hubState.timeline.currentStep >= stepsPerBar) {
      hubState.timeline.currentStep = 0;
      hubState.timeline.currentBar++;

      // Loop handling
      if (hubState.transport.looping) {
        if (hubState.timeline.currentBar >= hubState.transport.loopEnd) {
          hubState.timeline.currentBar = hubState.transport.loopStart;
        }
      }

      emit(HUB_EVENTS.BAR_CHANGE, {
        previousBar,
        currentBar: hubState.timeline.currentBar,
        step: hubState.timeline.currentStep,
      });
    }

    emit(HUB_EVENTS.TICK, {
      bar: hubState.timeline.currentBar,
      step: hubState.timeline.currentStep,
      absoluteStep: hubState.timeline.absoluteStep,
    });

    // Auto DJ tick si está activo como conductor
    if (
      hubState.activeConductor === "autoDj" &&
      hubState.tracks.autoDj.conducting
    ) {
      emit(HUB_EVENTS.AUTODJ_TICK, {
        bar: hubState.timeline.currentBar,
        step: hubState.timeline.currentStep,
      });
    }
  }

  // Timeline
  function setBpm(newBpm) {
    const oldBpm = hubState.timeline.bpm;
    const clampedBpm = Math.max(30, Math.min(300, newBpm));
    if (clampedBpm === oldBpm) return;
    hubState.timeline.bpm = clampedBpm;

    emit(HUB_EVENTS.BPM_CHANGE, {
      oldBpm,
      newBpm: clampedBpm,
    });
  }

  function setTimeSignature(numerator, denominator) {
    const old = { ...hubState.timeline.timeSignature };
    hubState.timeline.timeSignature = { numerator, denominator };

    emit(HUB_EVENTS.TIME_SIGNATURE_CHANGE, {
      old,
      new: { numerator, denominator },
    });
  }

  function seek(bar, step = 0) {
    const previousBar = hubState.timeline.currentBar;
    const previousStep = hubState.timeline.currentStep;

    hubState.timeline.currentBar = bar;
    hubState.timeline.currentStep = step;

    emit(HUB_EVENTS.SEEK, {
      from: { bar: previousBar, step: previousStep },
      to: { bar, step },
    });
  }

  function setLoop(enabled, start = null, end = null) {
    const old = {
      enabled: hubState.transport.looping,
      start: hubState.transport.loopStart,
      end: hubState.transport.loopEnd,
    };

    hubState.transport.looping = enabled;
    if (start !== null) hubState.transport.loopStart = start;
    if (end !== null) hubState.transport.loopEnd = end;

    emit(HUB_EVENTS.LOOP_CHANGE, {
      old,
      new: {
        enabled: hubState.transport.looping,
        start: hubState.transport.loopStart,
        end: hubState.transport.loopEnd,
      },
    });
  }

  // Tracks
  function setTrackEnabled(trackId, enabled) {
    const track = hubState.tracks[trackId];
    if (!track) return false;

    track.enabled = enabled;
    emit(HUB_EVENTS.STATE_CHANGE, {
      path: `tracks.${trackId}.enabled`,
      value: enabled,
    });
    return true;
  }

  function setTrackMuted(trackId, muted) {
    const track = hubState.tracks[trackId];
    if (!track) return false;

    track.muted = muted;
    emit(HUB_EVENTS.TRACK_MUTE, {
      trackId,
      muted,
    });
    return true;
  }

  function setTrackSolo(trackId, solo) {
    const track = hubState.tracks[trackId];
    if (!track) return false;

    track.solo = solo;
    emit(HUB_EVENTS.TRACK_SOLO, {
      trackId,
      solo,
    });
    return true;
  }

  function setTrackVolume(trackId, volume) {
    const track = hubState.tracks[trackId];
    if (!track) return false;

    track.volume = Math.max(0, Math.min(1, volume));
    emit(HUB_EVENTS.TRACK_VOLUME, {
      trackId,
      volume: track.volume,
    });
    return true;
  }

  function setTrackPan(trackId, pan) {
    const track = hubState.tracks[trackId];
    if (!track) return false;

    track.pan = Math.max(-1, Math.min(1, pan));
    emit(HUB_EVENTS.TRACK_PAN, {
      trackId,
      pan: track.pan,
    });
    return true;
  }

  // Conductor
  function setConductor(conductorId) {
    const old = hubState.activeConductor;
    hubState.activeConductor = conductorId;

    if (conductorId === "autoDj") {
      hubState.tracks.autoDj.conducting = true;
      emit(HUB_EVENTS.CONDUCTOR_START, { conductor: conductorId });
    } else if (old === "autoDj") {
      hubState.tracks.autoDj.conducting = false;
      emit(HUB_EVENTS.CONDUCTOR_STOP, { conductor: old });
    }
  }

  // Theremin específico
  function setThereminFrequency(frequency) {
    hubState.tracks.theremin.frequency = frequency;
    emit(HUB_EVENTS.STATE_CHANGE, {
      path: "tracks.theremin.frequency",
      value: frequency,
    });
  }

  function setThereminControlMode(mode) {
    hubState.tracks.theremin.controlMode = mode;
    emit(HUB_EVENTS.STATE_CHANGE, {
      path: "tracks.theremin.controlMode",
      value: mode,
    });
  }

  // Sawblade específico
  function setSawbladeRotation(rotation) {
    hubState.tracks.sawblade.rotation = rotation;
    emit(HUB_EVENTS.STATE_CHANGE, {
      path: "tracks.sawblade.rotation",
      value: rotation,
    });
  }

  function setSawbladeMode(mode) {
    hubState.tracks.sawblade.mode = mode;
    emit(HUB_EVENTS.STATE_CHANGE, {
      path: "tracks.sawblade.mode",
      value: mode,
    });
  }

  // Estado
  function getState() {
    return JSON.parse(JSON.stringify(hubState));
  }

  function getTrack(trackId) {
    return hubState.tracks[trackId]
      ? { ...hubState.tracks[trackId] }
      : null;
  }

  function getTimeline() {
    return { ...hubState.timeline };
  }

  function getTransport() {
    return { ...hubState.transport };
  }

  // ============================================
  // CLIPS API
  // ============================================
  let clipIdCounter = 0;

  function generateClipId() {
    return `clip_${Date.now()}_${++clipIdCounter}`;
  }

  // Defaults de tipo de clip por categoría de instrumento
  const INSTRUMENT_CLIP_DEFAULTS = {
    // Percusión: Audio por defecto (son samples/loops pregrabados)
    drums: { type: "audio", color: "#ff7043" },
    percussion: { type: "audio", color: "#ff7043" },
    // Instrumentos melódicos: MIDI por defecto (se adaptan al instrumento)
    bass: { type: "midi", color: "#27ae60" },
    strings: { type: "midi", color: "#ffd700" },
    piano: { type: "midi", color: "#9b59b6" },
    keys: { type: "midi", color: "#9b59b6" },
    synth: { type: "midi", color: "#00ffff" },
    winds: { type: "midi", color: "#87ceeb" },
    brass: { type: "midi", color: "#87ceeb" },
    theremin: { type: "midi", color: "#ff00ff" },
    sawblade: { type: "midi", color: "#ff5500" },
    // Por defecto: MIDI
    default: { type: "midi", color: "#00ff88" },
  };

  /**
   * Obtiene el tipo de clip y color predeterminado para un instrumento.
   * @param {string} instrumentCategory - Categoría del instrumento (drums, strings, etc.)
   * @returns {{ type: string, color: string }}
   */
  function getInstrumentClipDefaults(instrumentCategory) {
    const category = (instrumentCategory || "").toLowerCase();
    return INSTRUMENT_CLIP_DEFAULTS[category] || INSTRUMENT_CLIP_DEFAULTS.default;
  }

  function addClip(clip) {
    // Obtener defaults según la categoría del instrumento del track
    const trackId = clip.trackId;
    const instrumentDefaults = getInstrumentClipDefaults(trackId);

    const newClip = {
      id: clip.id || generateClipId(),
      trackId: clip.trackId,
      patternId: clip.patternId || null,
      startBar: clip.startBar,
      durationBars: clip.durationBars || 4,
      // TIPO: 'midi' (verde, se adapta al instrumento) o 'audio' (azul, sonido fijo)
      type: clip.type || instrumentDefaults.type,
      color: clip.color || instrumentDefaults.color,
      name: clip.name || "Clip",
      // Categoría de instrumento para estilos visuales
      instrumentCategory: clip.instrumentCategory || trackId,
    };

    // Collision check
    if (checkClipCollision(newClip, hubState.clips)) {
      console.warn("Clip collision detected");
      return null;
    }

    hubState.clips.push(newClip);

    // Agregar referencia en el track
    const track = hubState.tracks[clip.trackId];
    if (track && track.clips) {
      track.clips.push(newClip.id);
    }

    emit(HUB_EVENTS.CLIP_ADD, { clip: newClip });
    return newClip;
  }

  function removeClip(clipId) {
    const clipIndex = hubState.clips.findIndex((c) => c.id === clipId);
    if (clipIndex === -1) return false;

    const clip = hubState.clips[clipIndex];
    hubState.clips.splice(clipIndex, 1);

    // Eliminar referencia en el track
    const track = hubState.tracks[clip.trackId];
    if (track && track.clips) {
      const trackClipIndex = track.clips.indexOf(clipId);
      if (trackClipIndex !== -1) {
        track.clips.splice(trackClipIndex, 1);
      }
    }

    emit(HUB_EVENTS.CLIP_REMOVE, { clipId, clip });
    return true;
  }

  function moveClip(clipId, newStartBar, newTrackId = null) {
    const clip = hubState.clips.find((c) => c.id === clipId);
    if (!clip) return false;

    const oldStartBar = clip.startBar;
    const oldTrackId = clip.trackId;

    // Crear copia temporal para verificar colisión
    const testClip = {
      ...clip,
      startBar: newStartBar,
      trackId: newTrackId || clip.trackId,
    };

    if (checkClipCollision(testClip, hubState.clips, clipId)) {
      console.warn("Clip move collision detected");
      return false;
    }

    clip.startBar = newStartBar;
    if (newTrackId) {
      // Actualizar referencias de tracks
      const oldTrack = hubState.tracks[oldTrackId];
      const newTrack = hubState.tracks[newTrackId];

      if (oldTrack && oldTrack.clips) {
        const idx = oldTrack.clips.indexOf(clipId);
        if (idx !== -1) oldTrack.clips.splice(idx, 1);
      }

      if (newTrack && newTrack.clips) {
        newTrack.clips.push(clipId);
      }

      clip.trackId = newTrackId;
    }

    emit(HUB_EVENTS.CLIP_MOVE, {
      clipId,
      oldStartBar,
      newStartBar,
      oldTrackId,
      newTrackId: newTrackId || oldTrackId,
    });

    return true;
  }

  function resizeClip(clipId, newDuration) {
    const clip = hubState.clips.find((c) => c.id === clipId);
    if (!clip) return false;

    const oldDuration = clip.durationBars;

    // Verificar colisión con nueva duración
    const testClip = { ...clip, durationBars: newDuration };
    if (checkClipCollision(testClip, hubState.clips, clipId)) {
      console.warn("Clip resize collision detected");
      return false;
    }

    clip.durationBars = newDuration;

    emit(HUB_EVENTS.CLIP_RESIZE, {
      clipId,
      oldDuration,
      newDuration,
    });

    return true;
  }

  function duplicateClip(clipId, targetBar = null) {
    const originalClip = hubState.clips.find((c) => c.id === clipId);
    if (!originalClip) return null;

    const newStartBar =
      targetBar !== null
        ? targetBar
        : originalClip.startBar + originalClip.durationBars;

    const newClip = addClip({
      ...originalClip,
      id: null, // Generar nuevo ID
      startBar: newStartBar,
      name: `${originalClip.name} (copy)`,
    });

    if (newClip) {
      emit(HUB_EVENTS.CLIP_DUPLICATE, {
        originalClipId: clipId,
        newClip,
      });
    }

    return newClip;
  }

  function getClip(clipId) {
    const clip = hubState.clips.find((c) => c.id === clipId);
    return clip ? { ...clip } : null;
  }

  function getClipsForTrack(trackId) {
    return hubState.clips
      .filter((c) => c.trackId === trackId)
      .map((c) => ({ ...c }));
  }

  function getClipsInRange(startBar, endBar) {
    return hubState.clips
      .filter(
        (c) =>
          c.startBar < endBar && c.startBar + c.durationBars > startBar
      )
      .map((c) => ({ ...c }));
  }

  // ============================================
  // UTILIDADES
  // ============================================

  /**
   * Verifica colisión de clips en la misma pista
   */
  function checkClipCollision(clip, clips, excludeClipId = null) {
    const { trackId, startBar, durationBars } = clip;
    const endBar = startBar + durationBars;

    return clips.some((existing) => {
      if (excludeClipId && existing.id === excludeClipId) return false;
      if (existing.trackId !== trackId) return false;

      const existingEnd = existing.startBar + existing.durationBars;
      return startBar < existingEnd && endBar > existing.startBar;
    });
  }

  // ============================================
  // EXPORTAR API GLOBAL
  // ============================================
  const ArrangementHub = {
    // Eventos (constantes)
    EVENTS: HUB_EVENTS,
    on,
    off,
    emit,

    // Transport
    play,
    stop,
    pause,
    tick,

    // Timeline
    setBpm,
    setTimeSignature,
    seek,
    setLoop,

    // Tracks
    setTrackEnabled,
    setTrackMuted,
    setTrackSolo,
    setTrackVolume,
    setTrackPan,

    // Conductor
    setConductor,

    // Theremin
    setThereminFrequency,
    setThereminControlMode,

    // Sawblade
    setSawbladeRotation,
    setSawbladeMode,

    // Clips
    addClip,
    removeClip,
    moveClip,
    resizeClip,
    duplicateClip,
    getClip,
    getClipsForTrack,
    getClipsInRange,

    // Estado (lectura)
    getState,
    getTrack,
    getTimeline,
    getTransport,

    // Utilidades
    checkClipCollision,

    // Defaults de instrumento para clips
    getInstrumentClipDefaults,
    INSTRUMENT_CLIP_DEFAULTS,
  };

  // Exponer globalmente
  if (typeof window !== "undefined") {
    window.ArrangementHub = ArrangementHub;
  }

  // Exponer para módulos ES si están disponibles
  if (typeof module !== "undefined" && module.exports) {
    module.exports = ArrangementHub;
  }
})();
