/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                   NEON GRID MIXER - Sawblade Subsystem                    ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Subsistema de Sierra (Sawblade) controlado por ArrangementHub y Auto DJ.║
 * ║  Track integrado con modos: Arco (sustain) / Baqueta (percusivo).        ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function () {
  "use strict";

  // ============================================
  // CONSTANTES
  // ============================================
  const SAWBLADE_CONFIG = {
    modes: ["bow", "stick"],
    defaultMode: "bow",
    minRotation: 0,
    maxRotation: 360,
    resonances: {
      low: { frequency: 150, Q: 8 },
      mid: { frequency: 600, Q: 10 },
      high: { frequency: 2000, Q: 12 },
    },
    bowAttack: 0.3,
    bowRelease: 0.5,
    stickAttack: 0.001,
    stickDecay: 0.05,
    stickSustain: 0.1,
    stickRelease: 0.2,
    harmonics: [1, 2.7, 5.4, 8.1, 11.2], // Ratios de parciales inarmónicos
  };

  // ============================================
  // ESTADO LOCAL
  // ============================================
  const sawbladeState = {
    // Audio nodes
    oscillators: [], // Array de oscillators para parciales
    gainNodes: [], // Ganancia por parcial
    masterGain: null,
    filterNode: null,
    reverbSend: null,

    // Estado
    playing: false,
    rotation: 0,
    mode: SAWBLADE_CONFIG.defaultMode,
    volume: 0.7,
    resonance: 0.5,
    brightness: 0.5,
    controlMode: "manual", // 'manual', 'autoDj'

    // Auto DJ
    autoDjEnergy: 0.5,
    autoDjPhase: 0,

    // Referencias
    audioContext: null,
    outputNode: null,
    initialized: false,
  };

  // ============================================
  // INICIALIZACIÓN
  // ============================================

  /**
   * Inicializa el subsistema de Sawblade.
   * @param {AudioContext} audioContext - Contexto de audio
   * @param {AudioNode} outputNode - Nodo de salida (mixer channel)
   */
  function init(audioContext, outputNode) {
    if (sawbladeState.initialized) {
      console.warn("SawbladeSubsystem already initialized");
      return;
    }

    sawbladeState.audioContext = audioContext;
    sawbladeState.outputNode = outputNode;

    // Crear cadena de audio
    createAudioChain();

    // Suscribirse a eventos del Hub
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.on(ArrangementHub.EVENTS.PLAY, handlePlay);
      ArrangementHub.on(ArrangementHub.EVENTS.STOP, handleStop);
      ArrangementHub.on(ArrangementHub.EVENTS.TICK, handleTick);
      ArrangementHub.on(ArrangementHub.EVENTS.AUTODJ_TICK, handleAutoDjTick);
      ArrangementHub.on(
        ArrangementHub.EVENTS.AUTODJ_ENERGY_CHANGE,
        handleEnergyChange
      );
      ArrangementHub.on(ArrangementHub.EVENTS.STATE_CHANGE, handleStateChange);
    }

    sawbladeState.initialized = true;
    console.log("SawbladeSubsystem initialized");
  }

  /**
   * Destruye el subsistema.
   */
  function destroy() {
    stopPlaying();

    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.off(ArrangementHub.EVENTS.PLAY, handlePlay);
      ArrangementHub.off(ArrangementHub.EVENTS.STOP, handleStop);
      ArrangementHub.off(ArrangementHub.EVENTS.TICK, handleTick);
      ArrangementHub.off(ArrangementHub.EVENTS.AUTODJ_TICK, handleAutoDjTick);
      ArrangementHub.off(
        ArrangementHub.EVENTS.AUTODJ_ENERGY_CHANGE,
        handleEnergyChange
      );
      ArrangementHub.off(ArrangementHub.EVENTS.STATE_CHANGE, handleStateChange);
    }

    // ARREGLO: Detener Y desconectar osciladores
    sawbladeState.oscillators.forEach((osc) => {
      try { osc.stop(); } catch (e) { /* Ignorar si ya estaba detenido */ }
      osc.disconnect();
    });

    sawbladeState.gainNodes.forEach((gain) => gain.disconnect());

    // ARREGLO: filterNode faltaba desconectar
    if (sawbladeState.filterNode) {
      sawbladeState.filterNode.disconnect();
      sawbladeState.filterNode = null;
    }

    if (sawbladeState.masterGain) {
      sawbladeState.masterGain.disconnect();
      sawbladeState.masterGain = null;
    }

    sawbladeState.oscillators = [];
    sawbladeState.gainNodes = [];
    sawbladeState.initialized = false;
  }

  // ============================================
  // CADENA DE AUDIO
  // ============================================

  function createAudioChain() {
    const ctx = sawbladeState.audioContext;

    // Filtro de resonancia
    sawbladeState.filterNode = ctx.createBiquadFilter();
    sawbladeState.filterNode.type = "bandpass";
    sawbladeState.filterNode.frequency.value = 600;
    sawbladeState.filterNode.Q.value = 10;

    // Ganancia master
    sawbladeState.masterGain = ctx.createGain();
    sawbladeState.masterGain.gain.value = 0; // Empieza muted

    // Crear oscillators para cada parcial
    const baseFrequency = 200; // Frecuencia base de la sierra
    SAWBLADE_CONFIG.harmonics.forEach((ratio, index) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = baseFrequency * ratio;

      const gain = ctx.createGain();
      // Ganancia decrece con el índice del parcial
      gain.gain.value = 0.5 / (index + 1);

      osc.connect(gain);
      gain.connect(sawbladeState.filterNode);

      sawbladeState.oscillators.push(osc);
      sawbladeState.gainNodes.push(gain);

      osc.start();
    });

    // Conexiones
    sawbladeState.filterNode.connect(sawbladeState.masterGain);

    if (sawbladeState.outputNode) {
      sawbladeState.masterGain.connect(sawbladeState.outputNode);
    }
  }

  // ============================================
  // HANDLERS DE EVENTOS
  // ============================================

  function handlePlay(event) {
    const track = ArrangementHub.getTrack("sawblade");
    if (track && track.enabled && !track.muted) {
      if (sawbladeState.mode === "bow") {
        startBowMode();
      }
    }
  }

  function handleStop(event) {
    stopPlaying();
  }

  function handleTick(event) {
    // En modo stick, disparar en ciertos beats
    if (sawbladeState.mode === "stick" && sawbladeState.controlMode === "autoDj") {
      const track = ArrangementHub.getTrack("sawblade");
      if (!track || !track.enabled || track.muted) return;

      // Disparar en beats específicos
      const { step } = event;
      if (step % 8 === 0) {
        // Cada 2 beats
        triggerStick();
      }
    }
  }

  function handleAutoDjTick(event) {
    if (sawbladeState.controlMode !== "autoDj") return;

    const { bar, step } = event;
    updateAutoDjModulation(bar, step);
  }

  function handleEnergyChange(event) {
    sawbladeState.autoDjEnergy = event.energy;

    if (sawbladeState.controlMode === "autoDj") {
      // Ajustar brillo según energía
      setBrightness(0.3 + event.energy * 0.7);

      // Ajustar resonancia
      setResonance(0.3 + event.energy * 0.5);
    }
  }

  // Guard contra reentrada
  let isProcessingStateChange = false;

  function handleStateChange(event) {
    // Prevenir recursión infinita
    if (isProcessingStateChange) return;

    isProcessingStateChange = true;
    try {
      if (event.path === "tracks.sawblade.mode") {
        setMode(event.value);
      } else if (event.path === "tracks.sawblade.rotation") {
        setRotation(event.value);
      } else if (event.path === "tracks.sawblade.enabled") {
        // Manejar activación/desactivación desde AutoDJ
        if (event.value) {
          sawbladeState.controlMode = "autoDj";
          // Iniciar si hay reproducción activa
          if (typeof ArrangementHub !== "undefined") {
            const transport = ArrangementHub.getTransport();
            if (transport && transport.playing) {
              startBowMode();
            }
          }
        } else {
          stopPlaying();
          sawbladeState.controlMode = "manual";
        }
      }
    } finally {
      isProcessingStateChange = false;
    }
  }

  // ============================================
  // MODOS DE REPRODUCCIÓN
  // ============================================

  function startBowMode() {
    if (sawbladeState.playing && sawbladeState.mode === "bow") return;

    sawbladeState.playing = true;
    sawbladeState.mode = "bow";

    const ctx = sawbladeState.audioContext;
    const now = ctx.currentTime;

    // Fade in suave (arco)
    sawbladeState.masterGain.gain.cancelScheduledValues(now);
    sawbladeState.masterGain.gain.setValueAtTime(0, now);
    sawbladeState.masterGain.gain.linearRampToValueAtTime(
      sawbladeState.volume,
      now + SAWBLADE_CONFIG.bowAttack
    );
  }

  function triggerStick() {
    const ctx = sawbladeState.audioContext;
    const now = ctx.currentTime;

    // ADSR de percusión
    sawbladeState.masterGain.gain.cancelScheduledValues(now);
    sawbladeState.masterGain.gain.setValueAtTime(0, now);

    // Attack
    sawbladeState.masterGain.gain.linearRampToValueAtTime(
      sawbladeState.volume,
      now + SAWBLADE_CONFIG.stickAttack
    );

    // Decay → Sustain
    sawbladeState.masterGain.gain.linearRampToValueAtTime(
      sawbladeState.volume * SAWBLADE_CONFIG.stickSustain,
      now + SAWBLADE_CONFIG.stickAttack + SAWBLADE_CONFIG.stickDecay
    );

    // Release
    sawbladeState.masterGain.gain.linearRampToValueAtTime(
      0,
      now +
        SAWBLADE_CONFIG.stickAttack +
        SAWBLADE_CONFIG.stickDecay +
        SAWBLADE_CONFIG.stickRelease
    );
  }

  function stopPlaying() {
    if (!sawbladeState.playing) return;

    sawbladeState.playing = false;

    const ctx = sawbladeState.audioContext;
    const now = ctx.currentTime;

    // Fade out
    sawbladeState.masterGain.gain.cancelScheduledValues(now);
    sawbladeState.masterGain.gain.setValueAtTime(
      sawbladeState.masterGain.gain.value,
      now
    );
    sawbladeState.masterGain.gain.linearRampToValueAtTime(
      0,
      now + SAWBLADE_CONFIG.bowRelease
    );
  }

  // ============================================
  // CONTROL DE PARÁMETROS
  // ============================================

  function setRotation(rotation) {
    sawbladeState.rotation = rotation % 360;

    // La rotación afecta el pitch de los parciales
    const rotationFactor = 1 + (rotation / 360) * 0.5; // 1.0 - 1.5
    const baseFrequency = 200 * rotationFactor;

    sawbladeState.oscillators.forEach((osc, index) => {
      const ratio = SAWBLADE_CONFIG.harmonics[index];
      osc.frequency.setTargetAtTime(
        baseFrequency * ratio,
        sawbladeState.audioContext.currentTime,
        0.05
      );
    });

    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.setSawbladeRotation(rotation);
    }
  }

  function setMode(mode) {
    if (!SAWBLADE_CONFIG.modes.includes(mode)) return;

    const wasPlaying = sawbladeState.playing;

    if (wasPlaying) {
      stopPlaying();
    }

    sawbladeState.mode = mode;

    if (wasPlaying && mode === "bow") {
      startBowMode();
    }

    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.setSawbladeMode(mode);
    }
  }

  function setVolume(volume) {
    sawbladeState.volume = Math.max(0, Math.min(1, volume));

    if (sawbladeState.playing && sawbladeState.mode === "bow") {
      sawbladeState.masterGain.gain.setTargetAtTime(
        sawbladeState.volume,
        sawbladeState.audioContext.currentTime,
        0.05
      );
    }
  }

  function setResonance(resonance) {
    sawbladeState.resonance = Math.max(0, Math.min(1, resonance));

    // Mapear resonancia a Q del filtro
    const qValue = 1 + resonance * 15;
    sawbladeState.filterNode.Q.setTargetAtTime(
      qValue,
      sawbladeState.audioContext.currentTime,
      0.05
    );
  }

  function setBrightness(brightness) {
    sawbladeState.brightness = Math.max(0, Math.min(1, brightness));

    // Mapear brillo a frecuencia del filtro
    const filterFreq = 200 + brightness * 4000;
    sawbladeState.filterNode.frequency.setTargetAtTime(
      filterFreq,
      sawbladeState.audioContext.currentTime,
      0.05
    );
  }

  function setControlMode(mode) {
    if (!["manual", "autoDj"].includes(mode)) return;
    sawbladeState.controlMode = mode;
  }

  // ============================================
  // AUTO DJ MODULATION
  // ============================================

  function updateAutoDjModulation(bar, step) {
    // Modular rotación con el tiempo
    const phase = (bar * 16 + step) / 32; // Ciclo cada 2 barras
    sawbladeState.autoDjPhase = phase;

    // Rotación sinusoidal
    const rotation = 180 + Math.sin(phase * Math.PI * 2) * 180 * sawbladeState.autoDjEnergy;
    setRotation(rotation);

    // En energía alta, cambiar a modo percusivo ocasionalmente
    if (sawbladeState.autoDjEnergy > 0.7 && bar % 4 === 0) {
      if (sawbladeState.mode !== "stick") {
        setMode("stick");
      }
    } else if (sawbladeState.autoDjEnergy < 0.4) {
      if (sawbladeState.mode !== "bow") {
        setMode("bow");
      }
    }
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  function getState() {
    return {
      playing: sawbladeState.playing,
      rotation: sawbladeState.rotation,
      mode: sawbladeState.mode,
      volume: sawbladeState.volume,
      resonance: sawbladeState.resonance,
      brightness: sawbladeState.brightness,
      controlMode: sawbladeState.controlMode,
    };
  }

  // ============================================
  // EXPORTAR
  // ============================================
  const SawbladeSubsystem = {
    init,
    destroy,

    // Control
    startBowMode,
    triggerStick,
    stopPlaying,
    setRotation,
    setMode,
    setVolume,
    setResonance,
    setBrightness,
    setControlMode,

    // Estado
    getState,

    // Constantes
    CONFIG: SAWBLADE_CONFIG,
  };

  if (typeof window !== "undefined") {
    window.SawbladeSubsystem = SawbladeSubsystem;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = SawbladeSubsystem;
  }
})();
