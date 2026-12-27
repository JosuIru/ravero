/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                   NEON GRID MIXER - Theremin Subsystem                    ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Subsistema de Theremin controlado por ArrangementHub y Auto DJ.         ║
 * ║  Track integrado en el arrangement con control manual, webcam o Auto DJ. ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function () {
  "use strict";

  // ============================================
  // CONSTANTES
  // ============================================
  const THEREMIN_CONFIG = {
    minFrequency: 65, // C2
    maxFrequency: 2093, // C7
    defaultFrequency: 440, // A4
    waveforms: ["sine", "triangle", "sawtooth", "square"],
    defaultWaveform: "sine",
    vibratoRateRange: { min: 0, max: 15 },
    vibratoDepthRange: { min: 0, max: 50 },
    attackTime: 0.05,
    releaseTime: 0.1,
  };

  // Nivel del theremin conducido por el AutoDJ en los géneros donde es color HABITUAL
  // (no invitado raro). Valores fijados a oído por el usuario el 2026-08-23; el resto de
  // géneros conserva el cap 0,20 / cutoff 1100 del invitado lejano. Expuesto para que
  // expressive-layers ponga el fader del canal a juego al invitarlo.
  const THEREMIN_PRESENTE_POR_GENERO = {
    // vol 0,45/fader 0,6 → 0,6/0,8 (mismo dia, "subelo mas… asi se queda bien").
    // 0,6/0,8 → 0,5/0,7 (2026-08-23, "baja un pelin el theremin"): un escalon, no dos.
    house: { vol: 0.5, cutoff: 2600, fader: 0.7 },
    techno: { vol: 0.5, cutoff: 2600, fader: 0.7 },
  };
  window.THEREMIN_PRESENTE_POR_GENERO = THEREMIN_PRESENTE_POR_GENERO;

  // ============================================
  // ESTADO LOCAL
  // ============================================
  const thereminState = {
    // Audio nodes
    oscillator: null,
    gainNode: null,
    vibratoOsc: null,
    vibratoGain: null,
    filterNode: null,

    // Estado
    playing: false,
    frequency: THEREMIN_CONFIG.defaultFrequency,
    volume: 0.7,
    waveform: THEREMIN_CONFIG.defaultWaveform,
    vibrato: { rate: 5, depth: 10 },
    filter: { frequency: 2000, Q: 1 },
    controlMode: "manual", // 'manual', 'webcam', 'autoDj'

    // Webcam
    webcamActive: false,
    webcamStream: null,
    handTracker: null,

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
   * Inicializa el subsistema de Theremin.
   * @param {AudioContext} audioContext - Contexto de audio
   * @param {AudioNode} outputNode - Nodo de salida (mixer channel)
   */
  function init(audioContext, outputNode) {
    if (thereminState.initialized) {
      console.warn("ThereminSubsystem already initialized");
      return;
    }

    thereminState.audioContext = audioContext;
    thereminState.outputNode = outputNode;

    // Crear cadena de audio
    createAudioChain();

    // Suscribirse a eventos del Hub
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.on(ArrangementHub.EVENTS.PLAY, handlePlay);
      ArrangementHub.on(ArrangementHub.EVENTS.STOP, handleStop);
      ArrangementHub.on(ArrangementHub.EVENTS.AUTODJ_TICK, handleAutoDjTick);
      ArrangementHub.on(
        ArrangementHub.EVENTS.AUTODJ_ENERGY_CHANGE,
        handleEnergyChange
      );
      ArrangementHub.on(ArrangementHub.EVENTS.STATE_CHANGE, handleStateChange);
    }

    thereminState.initialized = true;
    console.log("ThereminSubsystem initialized");
  }

  /**
   * Destruye el subsistema.
   */
  function destroy() {
    stopPlaying();
    stopWebcam();

    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.off(ArrangementHub.EVENTS.PLAY, handlePlay);
      ArrangementHub.off(ArrangementHub.EVENTS.STOP, handleStop);
      ArrangementHub.off(ArrangementHub.EVENTS.AUTODJ_TICK, handleAutoDjTick);
      ArrangementHub.off(
        ArrangementHub.EVENTS.AUTODJ_ENERGY_CHANGE,
        handleEnergyChange
      );
      ArrangementHub.off(ArrangementHub.EVENTS.STATE_CHANGE, handleStateChange);
    }

    // ARREGLO: oscillator - detener y desconectar
    if (thereminState.oscillator) {
      try { thereminState.oscillator.stop(); } catch (e) { /* Ignorar si ya estaba detenido */ }
      thereminState.oscillator.disconnect();
      thereminState.oscillator = null;
    }

    // ARREGLO: vibratoOsc (faltaba completamente)
    if (thereminState.vibratoOsc) {
      try { thereminState.vibratoOsc.stop(); } catch (e) { /* Ignorar si ya estaba detenido */ }
      thereminState.vibratoOsc.disconnect();
      thereminState.vibratoOsc = null;
    }

    // ARREGLO: vibratoGain (faltaba)
    if (thereminState.vibratoGain) {
      thereminState.vibratoGain.disconnect();
      thereminState.vibratoGain = null;
    }

    // ARREGLO: filterNode (faltaba)
    if (thereminState.filterNode) {
      thereminState.filterNode.disconnect();
      thereminState.filterNode = null;
    }

    if (thereminState.gainNode) {
      thereminState.gainNode.disconnect();
      thereminState.gainNode = null;
    }

    thereminState.initialized = false;
  }

  // ============================================
  // CADENA DE AUDIO
  // ============================================

  function createAudioChain() {
    const ctx = thereminState.audioContext;

    // Oscillator principal
    thereminState.oscillator = ctx.createOscillator();
    thereminState.oscillator.type = thereminState.waveform;
    thereminState.oscillator.frequency.value = thereminState.frequency;

    // Vibrato LFO
    thereminState.vibratoOsc = ctx.createOscillator();
    thereminState.vibratoOsc.type = "sine";
    thereminState.vibratoOsc.frequency.value = thereminState.vibrato.rate;

    thereminState.vibratoGain = ctx.createGain();
    thereminState.vibratoGain.gain.value = thereminState.vibrato.depth;

    // Filtro
    thereminState.filterNode = ctx.createBiquadFilter();
    thereminState.filterNode.type = "lowpass";
    thereminState.filterNode.frequency.value = thereminState.filter.frequency;
    thereminState.filterNode.Q.value = thereminState.filter.Q;

    // Ganancia de salida
    thereminState.gainNode = ctx.createGain();
    thereminState.gainNode.gain.value = 0; // Empieza muted

    // Conexiones
    // Vibrato → Frecuencia del oscillator
    thereminState.vibratoOsc.connect(thereminState.vibratoGain);
    thereminState.vibratoGain.connect(thereminState.oscillator.frequency);

    // Oscillator → Filtro → Ganancia → Salida
    thereminState.oscillator.connect(thereminState.filterNode);
    thereminState.filterNode.connect(thereminState.gainNode);

    if (thereminState.outputNode) {
      thereminState.gainNode.connect(thereminState.outputNode);
    }

    // Iniciar oscillators (silenciados)
    thereminState.oscillator.start();
    thereminState.vibratoOsc.start();
  }

  // ============================================
  // HANDLERS DE EVENTOS
  // ============================================

  function handlePlay(event) {
    const track = ArrangementHub.getTrack("theremin");
    if (track && track.enabled && !track.muted) {
      startPlaying();
    }
  }

  function handleStop(event) {
    stopPlaying();
  }

  function handleAutoDjTick(event) {
    if (thereminState.controlMode !== "autoDj") return;

    // Modular frecuencia basada en Auto DJ
    const { bar, step } = event;
    updateAutoDjModulation(bar, step);
  }

  function handleEnergyChange(event) {
    thereminState.autoDjEnergy = event.energy;

    if (thereminState.controlMode === "autoDj") {
      // Ajustar vibrato y filtro según energía
      const vibratoDepth = 5 + event.energy * 30;
      setVibrato(thereminState.vibrato.rate, vibratoDepth);

      const filterFreq = 500 + event.energy * 3500;
      setFilter(filterFreq, thereminState.filter.Q);
    }
  }

  // Guard contra reentrada
  let isProcessingStateChange = false;

  function handleStateChange(event) {
    // Prevenir recursión infinita
    if (isProcessingStateChange) return;

    isProcessingStateChange = true;
    try {
      if (event.path === "tracks.theremin.controlMode") {
        thereminState.controlMode = event.value;
        handleControlModeChange(event.value);
      } else if (event.path === "tracks.theremin.frequency") {
        setFrequency(event.value);
      } else if (event.path === "tracks.theremin.enabled") {
        // Manejar activación/desactivación desde AutoDJ
        if (event.value) {
          thereminState.controlMode = "autoDj";
          // Iniciar si hay reproducción activa
          if (typeof ArrangementHub !== "undefined") {
            const transport = ArrangementHub.getTransport();
            if (transport && transport.playing) {
              startPlaying();
            }
          }
        } else {
          stopPlaying();
          thereminState.controlMode = "manual";
        }
      }
    } finally {
      isProcessingStateChange = false;
    }
  }

  // ============================================
  // CONTROL DE AUDIO
  // ============================================

  function startPlaying() {
    if (thereminState.playing) return;

    thereminState.playing = true;

    // Fade in
    const ctx = thereminState.audioContext;
    thereminState.gainNode.gain.cancelScheduledValues(ctx.currentTime);
    thereminState.gainNode.gain.setTargetAtTime(
      thereminState.volume,
      ctx.currentTime,
      THEREMIN_CONFIG.attackTime
    );
  }

  function stopPlaying() {
    if (!thereminState.playing) return;

    thereminState.playing = false;

    // Fade out
    const ctx = thereminState.audioContext;
    thereminState.gainNode.gain.cancelScheduledValues(ctx.currentTime);
    thereminState.gainNode.gain.setTargetAtTime(
      0,
      ctx.currentTime,
      THEREMIN_CONFIG.releaseTime
    );
    // La frase programa la frecuencia hacia el futuro: al parar, fuera también.
    if (thereminState.oscillator && thereminState.oscillator.frequency) {
      try { thereminState.oscillator.frequency.cancelScheduledValues(ctx.currentTime); } catch (_e) { /* tolerar */ }
    }
  }

  // PARADA DE TRANSPORTE (2026-08-23): la llama playback-stop. Distinta de stopPlaying en
  // que no depende de `playing` (si el flag se quedó desincronizado, la ganancia seguía
  // programada) y en que vacía la frase guardada para el espejo legacy, que si no se
  // re-aplicaría en el siguiente tick con tiempos ya pasados.
  function pararDelTodo() {
    thereminState.playing = false;
    const ctx = thereminState.audioContext;
    if (ctx && thereminState.gainNode) {
      try {
        thereminState.gainNode.gain.cancelScheduledValues(ctx.currentTime);
        thereminState.gainNode.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'theremin-subsystem.js · pararDelTodo'); /* tolerar */ }
    }
    if (ctx && thereminState.oscillator && thereminState.oscillator.frequency) {
      try { thereminState.oscillator.frequency.cancelScheduledValues(ctx.currentTime); } catch (_e) { /* tolerar */ }
    }
    thereminVariationState.fraseProgramada = null;
    thereminVariationState.fraseCierre = null;
  }

  function setFrequency(frequency) {
    const clampedFreq = Math.max(
      THEREMIN_CONFIG.minFrequency,
      Math.min(THEREMIN_CONFIG.maxFrequency, frequency)
    );
    thereminState.frequency = clampedFreq;

    if (thereminState.oscillator) {
      const ctx = thereminState.audioContext;
      thereminState.oscillator.frequency.setTargetAtTime(
        clampedFreq,
        ctx.currentTime,
        0.01
      );
    }
  }

  function setVolume(volume) {
    thereminState.volume = Math.max(0, Math.min(1, volume));

    if (thereminState.playing && thereminState.gainNode) {
      const ctx = thereminState.audioContext;
      thereminState.gainNode.gain.setTargetAtTime(
        thereminState.volume,
        ctx.currentTime,
        0.01
      );
    }
  }

  function setWaveform(waveform) {
    if (!THEREMIN_CONFIG.waveforms.includes(waveform)) return;

    thereminState.waveform = waveform;
    if (thereminState.oscillator) {
      thereminState.oscillator.type = waveform;
    }
  }

  function setVibrato(rate, depth) {
    thereminState.vibrato.rate = rate;
    thereminState.vibrato.depth = depth;

    if (thereminState.vibratoOsc) {
      thereminState.vibratoOsc.frequency.value = rate;
    }
    if (thereminState.vibratoGain) {
      thereminState.vibratoGain.gain.value = depth;
    }
  }

  function setFilter(frequency, q) {
    thereminState.filter.frequency = frequency;
    thereminState.filter.Q = q;

    if (thereminState.filterNode) {
      thereminState.filterNode.frequency.value = frequency;
      thereminState.filterNode.Q.value = q;
    }
  }

  // ============================================
  // MODOS DE CONTROL
  // ============================================

  function setControlMode(mode) {
    if (!["manual", "webcam", "autoDj"].includes(mode)) return;

    thereminState.controlMode = mode;
    handleControlModeChange(mode);

    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.setThereminControlMode(mode);
    }
  }

  function handleControlModeChange(mode) {
    // Limpiar modo anterior
    if (mode !== "webcam" && thereminState.webcamActive) {
      stopWebcam();
    }

    // Configurar nuevo modo
    if (mode === "webcam") {
      startWebcam();
    }
  }

  // ============================================
  // WEBCAM CONTROL
  // ============================================

  async function startWebcam() {
    if (thereminState.webcamActive) return;

    try {
      thereminState.webcamStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
      });
      thereminState.webcamActive = true;

      // Aquí se integraría el tracking de manos (MediaPipe, etc.)
      // Por ahora solo marca como activo
      console.log("Webcam started for theremin control");
    } catch (error) {
      console.error("Failed to start webcam:", error);
      thereminState.webcamActive = false;
    }
  }

  function stopWebcam() {
    if (!thereminState.webcamActive) return;

    if (thereminState.webcamStream) {
      thereminState.webcamStream.getTracks().forEach((track) => track.stop());
      thereminState.webcamStream = null;
    }

    thereminState.webcamActive = false;
    console.log("Webcam stopped");
  }

  /**
   * Procesa posición de mano desde webcam.
   * @param {number} x - Posición X normalizada (0-1)
   * @param {number} y - Posición Y normalizada (0-1)
   */
  function processHandPosition(x, y) {
    if (thereminState.controlMode !== "webcam") return;

    // X controla frecuencia
    const freqRange =
      THEREMIN_CONFIG.maxFrequency - THEREMIN_CONFIG.minFrequency;
    const frequency = THEREMIN_CONFIG.minFrequency + x * freqRange;
    setFrequency(frequency);

    // Y controla volumen
    setVolume(1 - y); // Invertido: arriba = más volumen

    // Actualizar Hub
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.setThereminFrequency(frequency);
    }
  }

  // ============================================
  // AUTO DJ MODULATION - MEJORADO PARA VARIACIÓN
  // ============================================

  // Copia local ELIMINADA (auditoría 2026-07-08): hacía shadowing con 7 claves
  // mientras la UI leía la global de app.js con otras 6 → escalas elegidas aquí
  // que la rejilla no podía dibujar. Ahora TODOS leen la global léxica de app.js
  // (8 claves, unión), resuelta en call-time (app.js ya cargó cuando esto corre).

  // Estado de variación
  let thereminVariationState = {
    currentScale: "pentatonic",
    currentWaveform: "sine",
    phraseCounter: 0,
    lastScaleChange: 0,
    melodicDirection: 1,
    noteMemory: [],
  };

  function updateAutoDjModulation(bar, step) {
    const ctx = thereminState.audioContext;
    if (!ctx) return;

    const phase = (bar * 16 + step) / 64;
    thereminState.autoDjPhase = phase;

    // Cambiar escala cada 8-16 barras para variación
    if (bar !== thereminVariationState.lastScaleChange && bar % (8 + Math.floor(thereminState.autoDjEnergy * 8)) === 0) {
      thereminVariationState.lastScaleChange = bar;
      const scaleNames = Object.keys(THEREMIN_SCALES);
      const randomScale = scaleNames[Math.floor(Math.random() * scaleNames.length)];
      thereminVariationState.currentScale = randomScale;

      // Cambiar forma de onda ocasionalmente (cada 16-32 barras)
      if (bar % 16 === 0 && Math.random() < 0.5) {
        const waveforms = THEREMIN_CONFIG.waveforms;
        const newWave = waveforms[Math.floor(Math.random() * waveforms.length)];
        thereminVariationState.currentWaveform = newWave;
        setWaveform(newWave);
      }
    }

    // Obtener escala actual — PRIORIDAD: la escala VIVA de la canción + su tónica
    // (el theremin AFINADO con el tema). La rotación de escalas aleatorias de arriba
    // queda como fallback: elegir una escala al azar cada 8-16 compases sonaba fuera
    // de tono respecto a la canción ("acaba siendo hasta molesto").
    let scale = THEREMIN_SCALES[thereminVariationState.currentScale] || THEREMIN_SCALES.pentatonic;
    let rootOffset = 0;
    if (typeof window.getLiveScaleDegrees === "function") {
      const liveScale = window.getLiveScaleDegrees();
      if (liveScale && Array.isArray(liveScale.semis) && liveScale.semis.length >= 5) {
        scale = liveScale.semis;
        const phraseRoot = Number(window.state && window.state.autoComposerPhraseRoot);
        if (Number.isFinite(phraseRoot)) rootOffset = ((phraseRoot % 12) + 12) % 12;
      }
    }

    // ── EL THEREMIN COMPONE UNA FRASE, NO ELIGE UNA NOTA (2026-08-23) ──────────────────
    // Oído del usuario: "ha vuelto a ser un tono fijo sin variación… se podía usar mucho
    // mejor, con variaciones y melodías". Lo que había aquí elegía UNA nota por compás
    // con `floor(phase·len·2 + dir·step·0,1) % len`, y como el tick entra una vez por
    // compás con step = (bar%4)·4, la aritmética da el ciclo `0 4 2 0` repetido idéntico
    // toda la canción: tres grados de siete, una nota por compás, sin articulación
    // (simulado exacto: 32 compases → 3 notas distintas). Eso el oído lo llama tono fijo.
    // Un theremin sostenido sin sitio adonde ir ES un drone, por muy afinado que esté.
    //
    // Ahora el tick programa una FRASE entera para el compás que empieza, con las cosas
    // que hacen que una línea se oiga como tocada:
    //   - varias notas por compás (2 en calma, hasta 5 en tensión), cada una con su
    //     envolvente — ataque, sostén, y un hueco antes de la siguiente;
    //   - contorno por GRADOS de escala con memoria: pasos conjuntos, salto ocasional, y
    //     una dirección que se mantiene unos compases y luego cambia;
    //   - forma de PREGUNTA/RESPUESTA cada 4 compases: la frase impar acaba en un grado
    //     abierto (5ª o 7ª), la par resuelve en la tónica y la sostiene;
    //   - AIRE: el último compás de cada 4 calla la segunda mitad — el theremin respira,
    //     que es lo que lo convierte en una voz y no en una capa;
    //   - glissando corto entre notas (el gesto del instrumento), no un salto seco.
    // La frecuencia se programa en el TIEMPO del compás, no en currentTime: si se
    // programara ahora mismo todo el compás, sonaría la última nota y nada más.
    // Knob: THEREMIN_NOTAS_MAX (def 5). (THEREMIN_FRASE, maduro, inlineado el 2026-10-17.)
    const energy = thereminState.autoDjEnergy;
    const bpm = Number(window.state && (window.state.bpm || window.state.tempo)) || 120;
      const duracionCompas = (60 / bpm) * 4;
      const t0 = ctx.currentTime;
      const posEnFrase = ((bar % 4) + 4) % 4;           // 0..3 dentro del grupo de 4
      const esRespuesta = posEnFrase >= 2;               // compases 2-3 responden a 0-1
      const esCierre = posEnFrase === 3;                 // el último respira

      // IDIOMA POR GÉNERO (idioma-del-theremin.js): registro, densidad, glissando, vibrato y silencios.
      const idiomaDelGenero = window.IdiomaDelTheremin ? window.IdiomaDelTheremin.perfil() : null;
      // Registro: el theremin vive en una octava y media, centrada según la energía (o fijada por el idioma).
      const octavaBase = idiomaDelGenero ? idiomaDelGenero.octava : (energy > 0.6 ? 72 : (energy < 0.3 ? 48 : 60));
      const gradosDisponibles = scale.length;

      // Memoria melódica en GRADOS (no en semitonos): así los pasos son diatónicos.
      const mem = thereminVariationState;
      if (!Number.isFinite(mem.gradoActual)) mem.gradoActual = Math.floor(gradosDisponibles * 0.4);
      if (!Number.isFinite(mem.octavaRel)) mem.octavaRel = 0;
      if (posEnFrase === 0 && bar !== mem.ultimoCompasDireccion) {
        mem.ultimoCompasDireccion = bar;
        // La dirección se mantiene un grupo y cambia con probabilidad: así hay arcos que
        // suben dos frases seguidas y luego descienden, no un zigzag por compás.
        if (Math.random() < 0.45) mem.melodicDirection = -mem.melodicDirection;
      }

      // Cuántas notas en este compás: calma 2, tensión hasta THEREMIN_NOTAS_MAX.
      const notasMax = Math.max(2, Math.min(8, Number(window.THEREMIN_NOTAS_MAX) || 5));
      let numNotas = idiomaDelGenero
        ? idiomaDelGenero.notas[0] + Math.round(Math.max(0, Math.min(1, energy)) * (idiomaDelGenero.notas[1] - idiomaDelGenero.notas[0]))
        : 2 + Math.round(Math.max(0, Math.min(1, energy)) * (notasMax - 2));
      if (esCierre) numNotas = Math.max(1, Math.round(numNotas / 2));   // el cierre respira: mitad de notas, resto silencio
      const duracionNota = (esCierre ? duracionCompas * 0.5 : duracionCompas) / numNotas;

      const volumenPico = Math.max(0.0001, Number(thereminState.volume) || 0) * (0.7 + 0.3 * energy);
      if (thereminState.oscillator) thereminState.oscillator.frequency.cancelScheduledValues(t0);
      if (thereminState.gainNode) thereminState.gainNode.gain.cancelScheduledValues(t0);
      // Compás callado del idioma (eco, canto): el theremin respira un compás entero.
      if (idiomaDelGenero && window.IdiomaDelTheremin.compasCallado(idiomaDelGenero, bar)) {
        if (thereminState.gainNode) thereminState.gainNode.gain.setTargetAtTime(0.0001, t0, 0.15);
        mem.fraseProgramada = [];
        return;
      }

      let ultimaFreq = Number(thereminState.frequency) || 440;
      // Se guarda la frase programada para que el ESPEJO al theremin legacy (abajo) la
      // replique nota a nota: si le mandara solo la última frecuencia en currentTime, el
      // legacy seguiría siendo el tono fijo que motivó todo esto.
      mem.fraseProgramada = [];
      for (let i = 0; i < numNotas; i += 1) {
        const tn = t0 + i * duracionNota;
        const esUltimaDelCompas = (i === numNotas - 1);
        let grado;
        if (esUltimaDelCompas && posEnFrase === 1) {
          // Fin de la PREGUNTA: grado abierto (5ª si la escala la tiene; si no, el penúltimo),
          // y en la octava CENTRAL: la pregunta queda suspendida ARRIBA, para que la respuesta
          // tenga adonde bajar. Sin esto el rebote de registro la dejaba en la octava grave y
          // la 5ª sonaba más baja que el material anterior: una pregunta que no pregunta.
          grado = gradosDisponibles >= 5 ? 4 : gradosDisponibles - 2;
          mem.octavaRel = 0;
        } else if (esUltimaDelCompas && esCierre) {
          grado = 0;                                     // RESPUESTA: resuelve en la tónica
          mem.octavaRel = 0;                             // ...y en su octava, no una abajo
        } else {
          // Paso conjunto en la dirección vigente, con salto ocasional de tercera/cuarta.
          const salto = (Math.random() < 0.18) ? (Math.random() < 0.5 ? 2 : 3) : 1;
          const avance = (Math.random() < 0.82 ? 1 : -1) * mem.melodicDirection * salto;
          grado = mem.gradoActual + avance;
          // Rebote en los bordes del registro: cambiar de octava relativa en vez de clavarse.
          if (grado >= gradosDisponibles) { grado -= gradosDisponibles; mem.octavaRel = Math.min(1, mem.octavaRel + 1); }
          if (grado < 0) { grado += gradosDisponibles; mem.octavaRel = Math.max(-1, mem.octavaRel - 1); }
        }
        const decisionDelIdioma = idiomaDelGenero ? window.IdiomaDelTheremin.elegirGrado({
          idioma: idiomaDelGenero.idioma, posicionEnFrase: posEnFrase, indiceDeNota: i, numNotas,
          gradoPropuesto: grado, gradosDisponibles, bar,
        }) : null;
        if (decisionDelIdioma) {
          grado = Math.max(0, Math.min(gradosDisponibles - 1, decisionDelIdioma.grado));
          if (Number.isFinite(decisionDelIdioma.octava)) mem.octavaRel = decisionDelIdioma.octava;
        }
        mem.gradoActual = grado;
        const midi = octavaBase + rootOffset + scale[grado] + mem.octavaRel * 12;
        const freq = Math.max(THEREMIN_CONFIG.minFrequency, Math.min(THEREMIN_CONFIG.maxFrequency, 440 * Math.pow(2, (midi - 69) / 12)));

        // GLISSANDO PROPORCIONAL AL SALTO (2026-08-28). Antes todos los portamentos
        // duraban lo mismo (0,08 s), y en el theremin eso es imposible: no hay trastes,
        // la mano RECORRE el espacio, así que una segunda llega casi al instante y una
        // décima tarda. Un glissando de duración fija delata que no hay mano. Ahora el
        // tiempo de viaje crece con el intervalo — con un mínimo audible, porque incluso
        // la nota vecina se alcanza deslizando, y un tope para que no se coma la nota.
        // Knob: THEREMIN_GLISS_MUL (def 1).
        const saltoEnSemitonos = Math.abs(12 * Math.log2(Math.max(1, freq) / Math.max(1, ultimaFreq)));
        const multiplicadorDeGliss = (Number.isFinite(Number(window.THEREMIN_GLISS_MUL))
          ? Math.max(0, Number(window.THEREMIN_GLISS_MUL)) : 1) * (idiomaDelGenero ? idiomaDelGenero.gliss : 1);
        const tiempoDeViaje = Math.min(
          duracionNota * 0.45,
          (0.018 + saltoEnSemitonos * 0.011) * multiplicadorDeGliss,
        );
        if (thereminState.oscillator) {
          thereminState.oscillator.frequency.setValueAtTime(ultimaFreq, tn);
          thereminState.oscillator.frequency.exponentialRampToValueAtTime(freq, tn + Math.max(0.006, tiempoDeViaje));
        }
        // Envolvente por nota: ataque, sostén, y hueco antes de la siguiente. La nota
        // final de la respuesta se SOSTIENE entera (cadencia que respira).
        if (thereminState.gainNode) {
          // LA MANO IZQUIERDA (2026-08-28). En el theremin el volumen lo lleva la otra mano,
          // y por eso ninguna nota suena igual que la anterior: el ataque de una nota larga
          // se abre despacio y la nota CRECE mientras suena (el swell que hace llorar al
          // instrumento), mientras que una corta entra más directa. Antes todas tenían el
          // mismo ataque y el mismo pico: eso es un oscilador con puerta, no un intérprete.
          const sostiene = esUltimaDelCompas && esRespuesta;
          // Las notas largas se abren más despacio; las cortas atacan.
          const ataque = Math.min(duracionNota * (sostiene ? 0.38 : 0.22), sostiene ? 0.22 : 0.06);
          const finNota = tn + duracionNota * (sostiene ? 0.98 : 0.72);
          // Presencia por altura: la voz del theremin pesa más arriba, como la de un
          // cantante. Sutil (±8 %) — es color, no una rampa de volumen.
          const alturaRelativa = Math.max(-1, Math.min(1, (midi - (octavaBase + 6)) / 18));
          const picoDeLaNota = volumenPico * (1 + alturaRelativa * 0.08);
          thereminState.gainNode.gain.setValueAtTime(Math.max(0.0001, picoDeLaNota * 0.05), tn);
          thereminState.gainNode.gain.linearRampToValueAtTime(picoDeLaNota, tn + ataque);
          // SWELL: la nota sostenida sigue creciendo un 12 % después de llegar, en vez de
          // quedarse plana. Es el gesto que convierte una nota tenida en una frase.
          if (sostiene) {
            thereminState.gainNode.gain.linearRampToValueAtTime(
              picoDeLaNota * 1.12,
              tn + Math.min(duracionNota * 0.8, ataque + duracionNota * 0.4),
            );
          }
          thereminState.gainNode.gain.setTargetAtTime(sostiene ? picoDeLaNota * 0.8 : picoDeLaNota * 0.06, finNota, 0.05);
        }

        // 3) VIBRATO QUE ENTRA TARDE Y FLORECE (2026-08-28). El vibrato global de abajo es
        // constante: está ahí desde el primer milisegundo de cada nota, y eso es justo lo
        // que NO hace un intérprete — el vibrato se AÑADE cuando la nota ya se ha afinado,
        // y crece con ella. Un vibrato desde el ataque emborrona la afinación y suena a
        // efecto de sintetizador; uno que entra tarde suena a alguien sosteniendo la nota.
        // Solo en las notas con tiempo para florecer: en las cortas ni se intenta.
        // Knob: THEREMIN_VIBRATO_TARDIO = false.
        if (window.THEREMIN_VIBRATO_TARDIO !== false && thereminState.vibratoGain
            && duracionNota > 0.22) {
          const profundidadPlena = (5 + Math.max(0, Math.min(1, energy)) * 25) * (idiomaDelGenero ? idiomaDelGenero.vibratoProfundidad : 1);
          const entradaDelVibrato = tn + Math.min(0.18, duracionNota * 0.35);
          thereminState.vibratoGain.gain.cancelScheduledValues(tn);
          thereminState.vibratoGain.gain.setValueAtTime(profundidadPlena * 0.15, tn);
          thereminState.vibratoGain.gain.linearRampToValueAtTime(
            profundidadPlena * (esUltimaDelCompas && esRespuesta ? 1.25 : 1),
            entradaDelVibrato + Math.min(0.5, duracionNota * 0.5),
          );
        }
        mem.fraseProgramada.push({ tn, freq, desde: ultimaFreq, glide: Math.min(0.08, duracionNota * 0.25),
          ataque: Math.min(0.06, duracionNota * 0.2),
          finNota: tn + duracionNota * ((esUltimaDelCompas && esRespuesta) ? 0.98 : 0.72),
          sostiene: esUltimaDelCompas && esRespuesta });
        ultimaFreq = freq;
      }
      // Historial corto para diagnóstico (sonda / consola): qué notas y glissandos tocó cada compás.
      mem.historial = (mem.historial || []).slice(-15);
      mem.historial.push({ bar, idioma: idiomaDelGenero ? idiomaDelGenero.idioma : 'pasos',
        midis: mem.fraseProgramada.map((nota) => Math.round(69 + 12 * Math.log2(nota.freq / 440))) });
      mem.fraseCierre = esCierre ? (t0 + duracionCompas * 0.5) : null;
      // El cierre calla la segunda mitad del compás: el aire entre frases.
      if (esCierre && thereminState.gainNode) {
        thereminState.gainNode.gain.setTargetAtTime(0.0001, t0 + duracionCompas * 0.5, 0.08);
      }
      thereminState.frequency = ultimaFreq;

    // Modular vibrato según intensidad.
    // LA VELOCIDAD SIEMPRE; LA PROFUNDIDAD SOLO SI NADIE LA ESTÁ TOCANDO NOTA A NOTA
    // (2026-08-28). El vibrato tardío de la frase programa `vibratoGain` en el TIEMPO de
    // cada nota; si aquí se volviera a escribir el mismo AudioParam en `currentTime`, los
    // dos se pisarían y el resultado sería el de siempre cuando hay dos escritores sobre
    // un mismo mando: ni una cosa ni la otra. Con el camino antiguo (la nota por compás, ya retirado)
    // o el vibrato tardío desactivado, esto sigue mandando como hasta ahora.
    const idiomaDelVibrato = window.IdiomaDelTheremin ? window.IdiomaDelTheremin.perfil() : null;
    const dynamicVibratoRate = idiomaDelVibrato ? idiomaDelVibrato.vibratoVelocidad + energy * 1.5 : 4 + energy * 6;
    const dynamicVibratoDepth = 5 + energy * 25;
    const laFraseGobiernaElVibrato = window.THEREMIN_VIBRATO_TARDIO !== false;
    if (thereminState.vibratoOsc && thereminState.vibratoGain) {
      thereminState.vibratoOsc.frequency.setTargetAtTime(dynamicVibratoRate, ctx.currentTime, 0.1);
      if (!laFraseGobiernaElVibrato) {
        thereminState.vibratoGain.gain.setTargetAtTime(dynamicVibratoDepth, ctx.currentTime, 0.1);
      }
    }

    // Modular filtro para más expresión
    const filterSweep = 800 + energy * 3000 + Math.sin(phase * Math.PI * 2) * 500;
    if (thereminState.filterNode) {
      thereminState.filterNode.frequency.setTargetAtTime(filterSweep, ctx.currentTime, 0.1);
    }
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  function getState() {
    return {
      playing: thereminState.playing,
      frequency: thereminState.frequency,
      volume: thereminState.volume,
      waveform: thereminState.waveform,
      vibrato: { ...thereminState.vibrato },
      filter: { ...thereminState.filter },
      controlMode: thereminState.controlMode,
      webcamActive: thereminState.webcamActive,
    };
  }

  // TICK directo desde el ciclo del AutoDJ (run-bar): la modulación melódica dependía
  // de los eventos AUTODJ_TICK del hub, que NUNCA llegan (el conductor del hub no se
  // registra) → el theremin del AutoDJ quedaba clavado en su frecuencia por defecto
  // ("pitido plano sin variación de tono que se arrastra"). Esta entrada no depende
  // del hub, fuerza el modo autoDj (salvo webcam, que manda) y acota el nivel: el
  // theremin del AutoDJ es una capa de COLOR, no un protagonista.
  function autoDjTick(bar, step) {
    const st = window.state || {};
    if (thereminState.controlMode === "webcam") return;
    if (!thereminState.initialized || !thereminState.gainNode) return;
    if (!st.autoComposerThereminEnabled) {
      // Botón apagado con el theremin del AutoDJ aún sonando → pararlo (sin esto el
      // drone seguía hasta recargar). La webcam ya salió arriba; cualquier otro modo con
      // el AutoDJ en marcha es un oscilador huérfano (2026-09-03: el invitado de
      // expressive-layers lo arrancaba en modo "manual" y aquí no se paraba → zumbido
      // fijo sin modulación en house).
      if (thereminState.playing) stopPlaying();
      return;
    }
    // GOBERNANZA POR GÉNERO EN EL TICK (2026-08-01, "¿el theremin suena hasta en
    // flamenco?"): la despedida del invitado vive en el ciclo expresivo, que en móvil
    // se SALTA (AUTO_DJ_STABLE_RUNTIME) — un theremin que entró en techno seguía
    // sonando tras rotar a flamenco porque nadie corría la despedida. Este tick corre
    // SIEMPRE (cada compás), así que la última línea de defensa va aquí: género no
    // idiomático → apagar y salir.
    if (typeof window.thereminPermitidoEnGenero === "function"
        && !window.thereminPermitidoEnGenero(st.autoComposerGenre)) {
      if (thereminState.playing && thereminState.controlMode === "autoDj") stopPlaying();
      if (thereminState.gainNode && thereminState.audioContext) {
        try {
          thereminState.gainNode.gain.cancelScheduledValues((window.RejillaDelCompas?.instante(thereminState.audioContext) ?? thereminState.audioContext.currentTime));
          thereminState.gainNode.gain.setTargetAtTime(0.0001, (window.RejillaDelCompas?.instante(thereminState.audioContext) ?? thereminState.audioContext.currentTime), 0.15);
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'theremin-subsystem.js · autoDjTick'); /* nunca romper el tick por esto */ }
      }
      return;
    }
    if (thereminState.controlMode !== "autoDj") thereminState.controlMode = "autoDj";
    // Cap de volumen BAJADO 0.35→0.20 (pedido: "bajar el theremin, que se escuche más
    // lejos"). Override: window.THEREMIN_AUTODJ_VOL.
    // HOUSE Y TECHNO, MÁS PRESENTE (2026-08-23, a oído del usuario: "está muy bajo" → probó
    // vol 0,45 / cutoff 2600 / fader 0,6 y "con esos tres valores suena bien"). El 0,20 y el
    // 1100 Hz eran para el invitado RARO y lejano de dark/ambient/cinematic, y ahí siguen;
    // en los dos géneros donde el theremin es color habitual pide otro nivel. Los tres
    // valores son los que él oyó, no una estimación.
    const generoTheremin = String(st.autoComposerGenre || "").toLowerCase();
    const presente = THEREMIN_PRESENTE_POR_GENERO[generoTheremin] || null;
    const capVol = Number.isFinite(Number(window.THEREMIN_AUTODJ_VOL)) ? Number(window.THEREMIN_AUTODJ_VOL)
      : (presente ? presente.vol : 0.20);
    if (Number(thereminState.volume) > capVol) thereminState.volume = capVol;
    // "Más lejos" = más OSCURO (lowpass bajo) — el filtrado de agudos es la pista
    // psicoacústica de distancia. Bajamos el cutoff del filtro del theremin en autoDj.
    if (thereminState.filterNode && thereminState.audioContext) {
      const lejosCutoff = Number.isFinite(Number(window.THEREMIN_AUTODJ_CUTOFF)) ? Number(window.THEREMIN_AUTODJ_CUTOFF)
        : (presente ? presente.cutoff : 1100);
      thereminState.filterNode.frequency.setTargetAtTime(lejosCutoff, (window.RejillaDelCompas?.instante(thereminState.audioContext) ?? thereminState.audioContext.currentTime), 0.5);
    }
    // SOLO EN BUILDS/DROPS (pedido a oído): el theremin es una capa de TENSIÓN, no un
    // drone permanente — sonando continuo "acaba siendo hasta molesto". Fuera de esas
    // fases se desvanece (cola suave de ~1s) y no se modula; al entrar la tensión, el
    // tick lo ARRANCA él mismo (el botón del AutoDJ solo ponía el flag y nadie llamaba
    // a startPlaying → nunca sonaba salvo arrancarlo a mano en su panel). Opt-out
    // (sonar siempre): retirado el 2026-10-17 (knob THEREMIN_TENSION_ONLY maduro, inlineado).
    const phaseRaw = String(st.autoComposerMacroPhase || "groove").toLowerCase();
      const sectionKey = (typeof window.getAutoComposerSectionKey === "function")
        ? window.getAutoComposerSectionKey(phaseRaw)
        : phaseRaw;
      const enTension = sectionKey === "build" || sectionKey === "drop"
        || /build|drop|peak|chorus/.test(phaseRaw);
      if (!enTension) {
        if (thereminState.playing) stopPlaying();
        const fadeCtx = thereminState.audioContext || window.audioCtx;
        if (thereminState.gainNode && fadeCtx) {
          thereminState.gainNode.gain.setTargetAtTime(0, (window.RejillaDelCompas?.instante(fadeCtx) ?? fadeCtx.currentTime), 0.4);
        }
        const legacyFade = window.thereminState;
        if (legacyFade && legacyFade !== thereminState && legacyFade.gainNode && window.audioCtx) {
          legacyFade.gainNode.gain.setTargetAtTime(0, window.audioCtx.currentTime, 0.4);
        }
        return;
      }
    // POR TURNOS DE FRASE (2026-08-23, el usuario: "llévalo también al tocador del
    // subsistema"). La dosificación "una frase de cada N" vivía solo en el tocador de
    // expressive-layers, que en house/techno NO corre (exige un clip de arreglo que el
    // AutoDJ no crea); aquí, el que sí suena en esos géneros, el theremin intervenía en
    // TODOS los compases de tensión seguidos. Misma regla y mismo knob que allí:
    // THEREMIN_FRASES_DE_CADA (def 2), ventana de 4 compases
    // lo apaga. En los turnos de silencio se funde suave y NO se programa frase — si se
    // cortara en seco entre frase y frase sonaría a parpadeo, no a intervención.
    const fraseActual = Math.floor((Number(bar) || 0) / 4);
      const unaDeCada = Math.max(1, Number(window.THEREMIN_FRASES_DE_CADA) || 2);
      if (fraseActual % unaDeCada !== 0) {
        const ctxTurno = thereminState.audioContext || window.audioCtx;
        if (thereminState.gainNode && ctxTurno) {
          thereminState.gainNode.gain.cancelScheduledValues(ctxTurno.currentTime);
          thereminState.gainNode.gain.setTargetAtTime(0.0001, ctxTurno.currentTime, 0.25);
        }
        const legacyTurno = window.thereminState;
        if (legacyTurno && legacyTurno !== thereminState && legacyTurno.gainNode && window.audioCtx) {
          legacyTurno.gainNode.gain.cancelScheduledValues(window.audioCtx.currentTime);
          legacyTurno.gainNode.gain.setTargetAtTime(0.0001, window.audioCtx.currentTime, 0.25);
        }
        thereminVariationState.fraseProgramada = null;
        return;
      }
    if (!thereminState.playing) startPlaying();
    try { updateAutoDjModulation(Number(bar) || 0, Number(step) || 0); } catch (_e) { window.RedDeFallos?.anotar(_e, 'theremin-subsystem.js · autoDjTick'); /* tolerar */ }
    // ESPEJO al theremin LEGACY (window.thereminState de app.js — es un objeto
    // DISTINTO al de este subsistema): si su oscilador está sonando, recibe la
    // misma frecuencia modulada/afinada. Sin esto, el theremin del panel clásico
    // seguía siendo el pitido plano aunque el del subsistema modulara.
    try {
      const legacy = window.thereminState;
      const legacyCtx = window.audioCtx;
      if (legacy && legacy !== thereminState && legacy.oscillator && legacyCtx
          && Number.isFinite(Number(thereminState.frequency))) {
        const frase = thereminVariationState.fraseProgramada;
        const legacyVolObjetivo = Math.min(Math.max(Number(legacy.currentVol) || 0, 0), 0.35);
        if (Array.isArray(frase) && frase.length) {
          // La misma frase, nota a nota y en el mismo reloj: glissando + envolvente.
          legacy.oscillator.frequency.cancelScheduledValues(legacyCtx.currentTime);
          if (legacy.gainNode) legacy.gainNode.gain.cancelScheduledValues(legacyCtx.currentTime);
          for (const n of frase) {
            legacy.oscillator.frequency.setValueAtTime(n.desde, n.tn);
            legacy.oscillator.frequency.exponentialRampToValueAtTime(n.freq, n.tn + n.glide);
            if (legacy.gainNode && legacyVolObjetivo > 0) {
              legacy.gainNode.gain.setValueAtTime(Math.max(0.0001, legacyVolObjetivo * 0.05), n.tn);
              legacy.gainNode.gain.linearRampToValueAtTime(legacyVolObjetivo, n.tn + n.ataque);
              legacy.gainNode.gain.setTargetAtTime(n.sostiene ? legacyVolObjetivo * 0.8 : legacyVolObjetivo * 0.06, n.finNota, 0.05);
            }
          }
          if (legacy.gainNode && Number.isFinite(thereminVariationState.fraseCierre)) {
            legacy.gainNode.gain.setTargetAtTime(0.0001, thereminVariationState.fraseCierre, 0.08);
          }
        } else {
          legacy.oscillator.frequency.setTargetAtTime(Number(thereminState.frequency), legacyCtx.currentTime, 0.04);
          // Restaurar SIEMPRE la ganancia legacy en tensión (el gate de arriba la fundió
          // a 0 fuera de build/drop; si solo se tocara cuando currentVol > 0.35, un
          // volumen bajo dejaría el legacy mudo para siempre) — capada a 0.35.
          if (legacy.gainNode && legacyVolObjetivo > 0) legacy.gainNode.gain.setTargetAtTime(legacyVolObjetivo, legacyCtx.currentTime, 0.2);
        }
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'theremin-subsystem.js · autoDjTick'); /* tolerar */ }
  }

  // ============================================
  // EXPORTAR
  // ============================================
  const ThereminSubsystem = {
    init,
    destroy,

    // Control
    startPlaying,
    stopPlaying,
    setFrequency,
    setVolume,
    setWaveform,
    setVibrato,
    setFilter,

    // Modos
    setControlMode,
    processHandPosition,

    // Estado
    getState,

    // Constantes
    CONFIG: THEREMIN_CONFIG,
  };

  // SILENCIADO INMEDIATO (2026-07-29, oído: "he parado la radio y seguía sonando").
  //
  // El theremin es un OSCILADOR CONTINUO: arranca una vez y no se detiene nunca — sólo se
  // modula su ganancia, que es como funciona un theremin de verdad. La capa expresiva del
  // AutoDJ le programa la envolvente de todo un compás POR ADELANTADO
  // (setTargetAtTime/linearRamp en instantes futuros), así que al parar el transporte esas
  // rampas SIGUEN EJECUTÁNDOSE: nadie las cancela, el oscilador nunca murió, y si la última
  // dejó ganancia por encima de cero el pitido se queda para siempre.
  //
  // Parar el oscilador no serviría —haría falta recrearlo para volver a sonar—; lo correcto
  // es cancelar lo programado y clavar la ganancia a cero. Se llama desde el stop del
  // transporte y desde pararRadio. Incluye el sawblade, que es el mismo diseño.
  function silenciarDispositivosManuales() {
    const ctx = window.audioCtx;
    if (!ctx) return;
    for (const estado of [window.thereminState, window.sawBladeState]) {
      const gain = estado && estado.gainNode;
      if (!gain || !gain.gain) continue;
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(0, ctx.currentTime);
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'theremin-subsystem.js · silenciarDispositivosManuales'); /* nunca romper la parada por esto */ }
    }
  }

  if (typeof window !== "undefined") {
    ThereminSubsystem.pararDelTodo = pararDelTodo;
    window.ThereminSubsystem = ThereminSubsystem;
    window.autoDjThereminTick = autoDjTick;
    window.__historialDelTheremin = () => (thereminVariationState.historial || []).slice();
  }
  if (typeof window !== "undefined") {
    window.silenciarDispositivosManuales = silenciarDispositivosManuales;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ThereminSubsystem;
  }
})();
