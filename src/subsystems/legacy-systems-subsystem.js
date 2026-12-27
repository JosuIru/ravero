/**
 * ============================================================================
 * LEGACY SYSTEMS SUBSYSTEM
 * Sistemas profesionales heredados (MIDI, Reverb, Metering, Effects, Export)
 * ============================================================================
 *
 * Incluye:
 * - SISTEMA 1: MIDI Completo (MIDISystem)
 * - SISTEMA 2: Reverb Freeverb (FreeverbReverb)
 * - SISTEMA 7: Metering Profesional (ProfessionalMeter)
 * - SISTEMA 8: Multiband Compressor
 * - SISTEMA 9: Transient Shaper
 * - SISTEMA 10: Export Profesional (ProExporter)
 * - SISTEMA 11: MIDI Profesional (ProMIDI)
 * - SISTEMA 3: Undo/Redo Legacy (UndoSystem)
 * - Inicialización de sistemas
 *
 * Exporta:
 * - MIDISystem, initMIDISystem
 * - FreeverbReverb, createFreeverbReverb, updateFreeverbParams
 * - ProfessionalMeter
 * - MultibandCompressor, createMultibandCompressor
 * - TransientShaper, createTransientShaper
 * - ProExporter
 * - ProMIDI
 * - UndoSystem, undoAction, redoAction, pushUndoState
 * - initNewSystems
 */

(function() {
  'use strict';

// === SISTEMA 1: MIDI COMPLETO ===
// ============================================================================

const MIDISystem = {
  inputs: new Map(),
  outputs: new Map(),
  clockEnabled: false,
  clockPPQ: 24,
  clockCounter: 0,
  externalClockBpm: 120,
  lastClockTime: 0,

  async init() {
    if (!navigator.requestMIDIAccess) {
      console.warn("[MIDI] Web MIDI API no soportada en este navegador");
      state.midiEnabled = false;
      return false;
    }
    try {
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      midiAccess.inputs.forEach((input, id) => {
        this.inputs.set(id, input);
        midiInputs.set(id, input);
        input.onmidimessage = this.handleMessage.bind(this);
      });
      midiAccess.outputs.forEach((output, id) => {
        this.outputs.set(id, output);
        midiOutputs.set(id, output);
      });
      midiAccess.onstatechange = this.handleStateChange.bind(this);
      state.midiEnabled = true;
      state.midiInputDevices = Array.from(this.inputs.values()).map(i => ({ id: i.id, name: i.name }));
      state.midiOutputDevices = Array.from(this.outputs.values()).map(o => ({ id: o.id, name: o.name }));
      this.updateMidiDeviceUI();
      console.log(`[MIDI] Inicializado: ${this.inputs.size} inputs, ${this.outputs.size} outputs`);
      return true;
    } catch (err) {
      const denied = err?.name === "NotAllowedError" || err?.name === "SecurityError";
      if (denied) {
        console.warn("[MIDI] Permiso no concedido. MIDI desactivado hasta habilitarlo en el navegador.");
      } else {
        console.warn("[MIDI] Error al inicializar:", err);
      }
      state.midiEnabled = false;
      state.midiInputDevices = [];
      state.midiOutputDevices = [];
      this.updateMidiDeviceUI();
      return false;
    }
  },

  handleStateChange(event) {
    const port = event.port;
    if (port.type === "input") {
      if (port.state === "connected") {
        this.inputs.set(port.id, port);
        midiInputs.set(port.id, port);
        port.onmidimessage = this.handleMessage.bind(this);
      } else {
        this.inputs.delete(port.id);
        midiInputs.delete(port.id);
        // El teclado se fue con teclas pisadas: sus note-off ya no llegarán y las voces sonarían para siempre.
        if (typeof activeInstrumentVoices !== "undefined" && activeInstrumentVoices && typeof stopInstrumentVoice === "function") {
          Array.from(activeInstrumentVoices.keys()).forEach((nota) => stopInstrumentVoice(nota));
        }
      }
    } else if (port.type === "output") {
      if (port.state === "connected") {
        this.outputs.set(port.id, port);
        midiOutputs.set(port.id, port);
      } else {
        this.outputs.delete(port.id);
        midiOutputs.delete(port.id);
      }
    }
    state.midiInputDevices = Array.from(this.inputs.values()).map(i => ({ id: i.id, name: i.name }));
    state.midiOutputDevices = Array.from(this.outputs.values()).map(o => ({ id: o.id, name: o.name }));
    this.updateMidiDeviceUI();
  },

  handleMessage(event) {
    const [status, data1, data2] = event.data;
    // Mensajes de tiempo real (reloj, start, stop): con `status & 0xF0` todos valdrían 0xF0 y no casarían nunca.
    if (status >= 0xF8) {
      if (state.midiClockMode !== "external") return;
      if (status === 0xF8) this.onExternalClock();
      else if (status === 0xFA) this.onExternalStart();
      else if (status === 0xFC) this.onExternalStop();
      return;
    }
    const channel = status & 0x0F;
    const messageType = status & 0xF0;
    if (messageType < 0xF0) window.MargenDeSalida?.anotarDirecto();

    switch (messageType) {
      case 0x90: // Note On
        if (data2 > 0) {
          this.onNoteOn(channel, data1, data2);
        } else {
          this.onNoteOff(channel, data1);
        }
        break;
      case 0x80: // Note Off
        this.onNoteOff(channel, data1);
        break;
      case 0xB0: // Control Change
        this.onCC(channel, data1, data2);
        break;
      case 0xE0: // Pitch Bend
        this.onPitchBend(channel, data1, data2);
        break;
    }
  },

  onNoteOn(channel, noteNumber, velocity) {
    if (state.midiLearnActive && state.midiLearnTarget) {
      // MIDI Learn mode - no tocar nota, asignar
      return;
    }
    const normalizedVelocity = velocity / 127;
    // Frecuencia pre-calculada desde tabla para mejor rendimiento
    const frequency = midiToFrequency(noteNumber);

    window.TemaDelOyente?.oir(noteNumber);   // lo que toca el oyente puede volver como tema
    if (audioCtx && instrumentBus) {
      // En el tono de la canción, si está encendido (src/mando/mando-musico.js); si no, la misma nota.
      startInstrumentVoice(window.NotasCompartidas?.enTono?.alPulsar(noteNumber) ?? noteNumber, normalizedVelocity);
    }
  },

  onNoteOff(channel, noteNumber) {
    if (audioCtx && instrumentBus) {
      stopInstrumentVoice(window.NotasCompartidas?.enTono?.alSoltar(noteNumber) ?? noteNumber); // la que SONÓ
    }
  },

  onCC(channel, cc, value) {
    const normalizedValue = value / 127;

    // MIDI Learn
    if (state.midiLearnActive && state.midiLearnTarget) {
      externalLiveControl.midiCcMap[cc] = state.midiLearnTarget;
      saveStoredMidiCcMap(externalLiveControl.midiCcMap);
      state.midiLearnActive = false;
      state.midiLearnTarget = null;
      renderMidiMappingUi();
      return;
    }

    // Aplicar CC mapeado
    const targetKey = externalLiveControl.midiCcMap[cc];
    if (targetKey && targetKey !== "none") {
      applyMidiCcToTarget(targetKey, normalizedValue);
    }
  },

  onPitchBend(channel, lsb, msb) {
    const value = ((msb << 7) + lsb - 8192) / 8192; // -1 a 1
    // Aplicar pitch bend al instrumento si está activo
  },

  onExternalClock() {
    const now = performance.now();
    this.clockCounter++;

    if (this.lastClockTime > 0) {
      const delta = now - this.lastClockTime;
      const instantBpm = 60000 / (delta * this.clockPPQ);
      this.externalClockBpm = this.externalClockBpm * 0.9 + instantBpm * 0.1;
    }
    this.lastClockTime = now;

    // Sincronizar step cada 6 clocks (24 PPQ / 4 = 6 clocks por step a 1/16)
    if (this.clockCounter % 6 === 0 && state.playing) {
      const externalStep = Math.floor(this.clockCounter / 6) % STEPS;
      if (externalStep !== state.step) {
        // Resincronizar
      }
    }
  },

  onExternalStart() {
    this.clockCounter = 0;
    if (!externalMidiTransportArmed) {
      console.info("[MIDI Clock] Start externo ignorado: auto-start no armado");
      return;
    }
    if (!state.playing) {
      start({ source: "midi-external" });
    }
  },

  onExternalStop() {
    if (state.playing) {
      stop({ source: "midi-external" });
    }
  },

  // Nota: Los catch vacíos en MIDI son intencionales - los dispositivos pueden
  // desconectarse durante el envío y no queremos saturar la consola con errores
  // ya que el reloj MIDI envía 24 pulsos por beat.

  sendClock() {
    if (state.midiClockMode !== "send") return;
    this.outputs.forEach(output => {
      try {
        output.send([0xF8]);
      } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendClock'); /* dispositivo desconectado */ }
    });
  },

  sendStart() {
    if (state.midiClockMode !== "send") return;
    this.outputs.forEach(output => {
      try {
        output.send([0xFA]);
      } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendStart'); /* dispositivo desconectado */ }
    });
  },

  sendStop() {
    if (state.midiClockMode !== "send") return;
    this.outputs.forEach(output => {
      try {
        output.send([0xFC]);
      } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendStop'); /* dispositivo desconectado */ }
    });
  },

  sendNoteOn(channel, note, velocity) {
    const status = 0x90 | (channel & 0x0F);
    this.outputs.forEach(output => {
      try {
        output.send([status, note & 0x7F, velocity & 0x7F]);
      } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendNoteOn'); /* dispositivo desconectado */ }
    });
  },

  sendNoteOff(channel, note) {
    const status = 0x80 | (channel & 0x0F);
    this.outputs.forEach(output => {
      try {
        output.send([status, note & 0x7F, 0]);
      } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendNoteOff'); /* dispositivo desconectado */ }
    });
  },

  updateMidiDeviceUI() {
    const inputList = document.getElementById("midiInputList");
    const outputList = document.getElementById("midiOutputList");
    const statusEl = document.getElementById("midiStatus");

    if (statusEl) {
      statusEl.textContent = state.midiEnabled
        ? `MIDI: ${this.inputs.size} in / ${this.outputs.size} out`
        : "MIDI: No disponible";
      statusEl.classList.toggle("active", state.midiEnabled && this.inputs.size > 0);
    }

    if (inputList) {
      inputList.innerHTML = "";
      this.inputs.forEach((input, id) => {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = input.name || id;
        inputList.appendChild(opt);
      });
    }

    if (outputList) {
      outputList.innerHTML = "";
      this.outputs.forEach((output, id) => {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = output.name || id;
        outputList.appendChild(opt);
      });
    }
  },

  startMidiLearn(targetKey) {
    state.midiLearnActive = true;
    state.midiLearnTarget = targetKey;
    const statusEl = document.getElementById("midiLearnStatus");
    if (statusEl) {
      statusEl.textContent = `Mueve un control MIDI para asignar a ${targetKey}...`;
      statusEl.classList.add("active");
    }
  },

  cancelMidiLearn() {
    state.midiLearnActive = false;
    state.midiLearnTarget = null;
    const statusEl = document.getElementById("midiLearnStatus");
    if (statusEl) {
      statusEl.textContent = "";
      statusEl.classList.remove("active");
    }
  },

  // ============================================
  // FUNCIONES PRO (anteriormente en ProMIDI)
  // ============================================

  // Configuración de velocity
  velocityCurve: "linear", // linear, soft, hard, s-curve
  velocitySensitivity: 1.0,

  // Aplicar curva de velocity
  applyVelocityCurve(inputVelocity) {
    let velocity = inputVelocity / 127;
    switch (this.velocityCurve) {
      case "soft":
        velocity = Math.sqrt(velocity);
        break;
      case "hard":
        velocity = velocity * velocity;
        break;
      case "s-curve":
        velocity = velocity < 0.5
          ? 2 * velocity * velocity
          : 1 - Math.pow(-2 * velocity + 2, 2) / 2;
        break;
    }
    velocity = velocity * this.velocitySensitivity;
    return Math.round(Math.max(1, Math.min(127, velocity * 127)));
  },

  // Enviar Program Change
  sendProgramChange(channel, program) {
    const status = 0xC0 | (channel & 0x0F);
    this.outputs.forEach(output => {
      try { output.send([status, program & 0x7F]); } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendProgramChange'); /* dispositivo desconectado */ }
    });
    console.log(`[MIDI] Program change: ${program}`);
  },

  // Enviar Control Change
  sendCC(channel, controller, value) {
    const status = 0xB0 | (channel & 0x0F);
    this.outputs.forEach(output => {
      try { output.send([status, controller & 0x7F, value & 0x7F]); } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendCC'); /* dispositivo desconectado */ }
    });
  },

  // Enviar Pitch Bend (-8192 a 8191)
  sendPitchBend(channel, value) {
    const bendValue = Math.max(-8192, Math.min(8191, value)) + 8192;
    const lsb = bendValue & 0x7F;
    const msb = (bendValue >> 7) & 0x7F;
    const status = 0xE0 | (channel & 0x0F);
    this.outputs.forEach(output => {
      try { output.send([status, lsb, msb]); } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · sendPitchBend'); /* dispositivo desconectado */ }
    });
  },

  // Configurar curva de velocity
  setVelocityCurve(curve) {
    if (["linear", "soft", "hard", "s-curve"].includes(curve)) {
      this.velocityCurve = curve;
      console.log(`[MIDI] Velocity curve: ${curve}`);
    }
  }
};

function applyMidiCcToTarget(targetKey, normalizedValue) {
  const parts = targetKey.split(".");
  const domain = parts[0];
  const param = parts[1];

  switch (domain) {
    case "master":
      if (param === "masterVol") {
        const el = document.getElementById("masterVol");
        if (el) { el.value = normalizedValue; el.dispatchEvent(new Event("input")); }
      } else if (param === "drive") {
        const val = normalizedValue * 30;
        setDrive(val);
        const el = document.getElementById("drive");
        if (el) el.value = val;
      } else if (param === "fuzz") {
        setMasterFuzz(normalizedValue);
        const el = document.getElementById("masterFuzz");
        if (el) el.value = normalizedValue;
      }
      break;
    case "viz":
      if (param === "bgMix" && visualizerState) {
        visualizerState.bgMix = normalizedValue;
        const el = document.getElementById("vizBgMix");
        if (el) el.value = normalizedValue;
      } else if (param === "glow" && visualizerState) {
        visualizerState.glow = normalizedValue;
        const el = document.getElementById("vizGlow");
        if (el) el.value = normalizedValue;
      }
      break;
    case "reactor":
      if (param === "x") {
        state.reactorX = normalizedValue;
        applyReactor(state.reactorX, state.reactorY);
      } else if (param === "y") {
        state.reactorY = normalizedValue;
        applyReactor(state.reactorX, state.reactorY);
      }
      break;
    case "theremin":
      if (param === "output" && thereminState) {
        thereminState.outputLevel = normalizedValue;
        const el = document.getElementById("thereminOutput");
        if (el) el.value = normalizedValue;
      }
      break;
    case "markov":
      if (param === "temperature") {
        markovState.temperature = normalizedValue;
        const el = document.getElementById("markovTemperature");
        if (el) el.value = normalizedValue;
      } else if (param === "density") {
        markovState.targetDensity = normalizedValue;
        const el = document.getElementById("markovDensity");
        if (el) el.value = normalizedValue;
      }
      break;
    case "sonify":
      if (param === "vibe") {
        const el = document.getElementById("sonifyVibe");
        if (el) { el.value = normalizedValue; }
      }
      break;
  }
}

function initMIDISystem() {
  if (midiSystemInitStarted && midiSystemInitPromise) return midiSystemInitPromise;
  midiSystemInitStarted = true;
  midiSystemInitPromise = MIDISystem.init().then((success) => {
    if (success) {
      devLog("MIDI"," System initialized successfully");
    } else {
      const statusEl = document.getElementById("midiStatus");
      if (statusEl && !state.midiEnabled) statusEl.textContent = "MIDI: desactivado (actívalo manualmente)";
    }
    // Un «no» (sin permiso, sin teclado) no se recuerda: tras dar permiso, «Conectar teclado MIDI» devolvía el false
    // guardado hasta recargar.
    if (!success) midiSystemInitPromise = null;
    return success;
  }).catch(() => { midiSystemInitPromise = null; return false; });
  return midiSystemInitPromise;
}

// ============================================================================
// === SISTEMA 2: REVERB FREEVERB DE CALIDAD ===
// ============================================================================
// ✅ EXTRAÍDO A MÓDULO: src/effects/reverb.js
// FreeverbReverb ahora se carga desde el módulo externo.
// ============================================================================

// Si el módulo no está cargado, usar la implementación inline
// FreeverbReverb: lo define src/effects/reverb.js, que carga MUCHO antes que este subsistema.
// Aquí vivía una SEGUNDA implementación inline completa como fallback (185 líneas).
// Retirada 2026-08-17: nunca se activaba (el `||` cortocircuitaba siempre) y había
// DIVERGIDO del módulo real, así que de activarse habría dado un sonido distinto sin
// que nada avisara. Ahora, si el módulo faltara, se ve en consola en vez de degradar
// en silencio.
var FreeverbReverb = window.FreeverbReverb;
if (!FreeverbReverb) console.error('[legacy-systems] falta FreeverbReverb: ¿no se cargó src/effects/reverb.js?');

// Nivel del RETORNO del Freeverb. Local al módulo a propósito: sus hermanas
// (freeverbInstance/Input/Output) son globales de app.js por herencia, pero un símbolo
// nuevo no tiene por qué serlo — la regla de oro del repo es una sola definición por
// símbolo, y aquí no hace falta ninguna global más.
let freeverbReturnGain = null;
// AudioContext con el que se cableó el Freeverb. Si el grafo se reconstruye, el contexto
// cambia y hay que rehacer el cableado (los nodos viejos cuelgan de un grafo muerto).
let freeverbCtxDelGrafo = null;

function createFreeverbReverb() {
  if (!audioCtx) return null;

  freeverbInstance = new FreeverbReverb(audioCtx, {
    roomSize: state.freeverbRoomSize,
    damping: state.freeverbDamping,
    wet: state.freeverbWet,
    // dry SIEMPRE 0: ver conectarFreeverbAlGrafo(). Aquí es un RETORNO de send, y la
    // señal seca ya llega al máster por su camino directo; dejar pasar dry la sumaría
    // por segunda vez (subida de nivel y turbidez, no reverb).
    dry: 0,
    predelay: state.freeverbPredelay
  });

  freeverbInput = freeverbInstance.input;
  freeverbOutput = freeverbInstance.output;

  return freeverbInstance;
}

/**
 * NIVEL DE RETORNO del Freeverb (knob: window.FREEVERB_RETURN, 0..1.5).
 *
 * Conservador a propósito. El wet del perfil de género ya modula el carácter dentro del
 * efecto (0.10 en flamenco, 0.78 en sueño); esto es el mando global de cuánta de esa cola
 * entra en el máster, y se queda por debajo de 1 porque el Freeverb entra EN PARALELO con
 * la reverb de convolución que ya estaba sonando: son dos colas sumándose, no una.
 */
function nivelDeRetornoDelFreeverb() {
  const knob = Number(window.FREEVERB_RETURN);
  if (Number.isFinite(knob)) return Math.max(0, Math.min(1.5, knob));
  return 0.5;
}

/**
 * CONECTA el Freeverb al grafo. Lo que faltaba: su ENTRADA.
 *
 * El bug (auditoría 2026-08-03): se conectaba `freeverbInstance.connect(masterBus)`, y
 * `connect()` en FreeverbReverb solo enchufa `this.output`. Nadie alimentaba `this.input`,
 * así que los 8 combs y los 4 allpass procesaban SILENCIO y sumaban silencio al máster.
 * Mientras tanto 57 de los 65 géneros declaran un perfil de freeverb afinado a mano
 * (roomSize/damping/wet/dry por género), el AutoDJ lo enciende solo con freeverbBtn.click()
 * y la UI pasaba a "Freeverb On". Los 8 géneros que lo declaran `false` sonaban idénticos.
 * El delator estaba en el propio guard: comprobaba que existiera `fxReverbInput`… y no lo
 * usaba. Era un cableado escrito a medias.
 *
 * Se monta como RETORNO en paralelo con la reverb de convolución, que es lo que decía el
 * comentario original ("en paralelo con el reverb existente") y lo que encaja con el resto
 * de returns del grafo:
 *
 *     fxReverbInput ──┬──> fxReverbConvolver ──> fxReverbWet ──> returnReverbPdc ──> masterBus
 *                     └──> freeverb.input ──> (wet) ──> freeverbReturnGain ──> masterBus
 *
 * Por eso dry = 0: en un send/return el "seco" lo pone la señal directa del instrumento.
 */
function conectarFreeverbAlGrafo() {
  // Diagnóstico legible en consola (`window.__freeverbEstado`), en la línea de __bassAudit.
  // No es adorno: el fallo que esto arregla era INVISIBLE —la UI decía "On", el efecto
  // existía y no sonaba—, así que dejar por escrito si la ENTRADA quedó cableada es lo que
  // permite responder "¿está sonando de verdad?" sin volver a auditar el grafo entero.
  const estado = { conectado: false, motivo: null, entradaCableada: false, nivelRetorno: null };
  window.__freeverbEstado = estado;

  // APAGADO POR DEFECTO, POR COSTE (2026-08-04). Hay que pedirlo con
  // `window.FREEVERB_ENABLED = true`.
  //
  // El cableado ya está arreglado y verificado, pero medido en render offline el efecto
  // cuesta ×15 respecto al grafo de referencia (~3,4 % de un núcleo él solo): 16 combs y 8
  // allpass, cada uno con su delay realimentado y su biquad. Y no llega a un motor que
  // careciera de espacio — se SUMA a la reverb de convolución, que ya venía sonando. El
  // usuario lo notó en cuanto empezó a sonar de verdad ("lo siento como lento todo").
  // Las variantes medidas no lo salvan: 4 combs ×9,8, mono ×10,9, sin damper ×10,0.
  //
  // Encenderlo es un cambio de sonido en 57 géneros Y un cambio de coste; que sea una
  // decisión explícita y no un efecto lateral de haber reparado el cable.
  if (window.FREEVERB_ENABLED !== true) { estado.motivo = 'apagado por defecto (window.FREEVERB_ENABLED = true para encenderlo)'; return null; }
  if (!audioCtx) { estado.motivo = 'sin audioCtx'; return null; }
  if (typeof fxReverbInput === 'undefined' || !fxReverbInput) { estado.motivo = 'sin fxReverbInput (grafo no creado)'; return null; }
  if (typeof masterBus === 'undefined' || !masterBus) { estado.motivo = 'sin masterBus'; return null; }

  // YA CONECTADO Y SANO → no reconstruir. Cada instancia son ~60 nodos de audio; recrearla
  // en cada llamada era churn puro, y el AutoDJ llama aquí al cambiar de género.
  if (freeverbInstance && freeverbReturnGain && freeverbCtxDelGrafo === audioCtx) {
    estado.conectado = true;
    estado.entradaCableada = true;
    estado.nivelRetorno = freeverbReturnGain.gain.value;
    estado.motivo = 'ya estaba conectado (reutilizada)';
    return freeverbInstance;
  }
  // MODO MÓVIL HONESTO: misma política que la reverb de convolución justo al lado — no se
  // alimenta la cola cara. El Freeverb no hace FFT, pero son 24 líneas de delay con
  // realimentación corriendo por muestra, y el móvil es donde duele.
  if (window.HONEST_MOBILE_MODE === true) { estado.motivo = 'modo móvil honesto'; return null; }

  desconectarFreeverbDelGrafo();
  window.__freeverbEstado = estado;   // desconectar lo reescribe; este es el vigente
  createFreeverbReverb();
  if (!freeverbInstance) { estado.motivo = 'no se pudo crear la instancia'; return null; }

  freeverbReturnGain = audioCtx.createGain();
  freeverbReturnGain.gain.value = nivelDeRetornoDelFreeverb();
  fxReverbInput.connect(freeverbInstance.input);   // ← LO QUE FALTABA
  freeverbInstance.connect(freeverbReturnGain);
  freeverbReturnGain.connect(masterBus);

  estado.conectado = true;
  estado.entradaCableada = true;
  estado.nivelRetorno = freeverbReturnGain.gain.value;
  freeverbCtxDelGrafo = audioCtx;
  return freeverbInstance;
}

/** Suelta el Freeverb del grafo dejando el send y el máster como estaban. */
function desconectarFreeverbDelGrafo() {
  if (freeverbInstance) {
    // El send hacia la entrada también hay que soltarlo, o el efecto sigue recibiendo
    // señal (y consumiendo CPU) después de "apagarlo".
    try {
      if (typeof fxReverbInput !== 'undefined' && fxReverbInput) fxReverbInput.disconnect(freeverbInstance.input);
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'legacy-systems-subsystem.js · desconectarFreeverbDelGrafo'); /* ya estaba suelto */ }
    // dispose(), NO disconnect() — esto costó un parón en vivo (2026-08-04).
    // `disconnect()` suelta ÚNICAMENTE `this.output`; los ~60 nodos internos (16 combs y 8
    // allpass, cada uno con su delay, su biquad y sus gains) se quedaban conectados entre sí
    // y, lo que importa, CON SUS BUCLES DE REALIMENTACIÓN VIVOS. Un DelayNode realimentado
    // que se alimenta a sí mismo no lo recoge el recolector y sigue procesando por muestra.
    // Como el AutoDJ apaga y enciende el efecto al cambiar de género, cada cambio dejaba
    // otra reverb fantasma corriendo: la CPU subía sin techo y el audio empezaba a pararse.
    // `dispose()` sí desmonta los nodos internos uno a uno.
    try { freeverbInstance.dispose(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'legacy-systems-subsystem.js · desconectarFreeverbDelGrafo'); /* ya estaba suelto */ }
    try { freeverbInstance.disconnect(); } catch (_e) { /* ya estaba suelto */ }
    freeverbInstance = null;
    freeverbInput = null;
    freeverbOutput = null;
  }
  if (freeverbReturnGain) {
    try { freeverbReturnGain.disconnect(); } catch (_e) { /* ya estaba suelto */ }
    freeverbReturnGain = null;
  }
  freeverbCtxDelGrafo = null;
  window.__freeverbEstado = { conectado: false, motivo: 'desconectado', entradaCableada: false, nivelRetorno: null };
}

function updateFreeverbParams() {
  if (!freeverbInstance) return;
  freeverbInstance.setRoomSize(state.freeverbRoomSize);
  freeverbInstance.setDamping(state.freeverbDamping);
  freeverbInstance.setWet(state.freeverbWet);
  // dry NO se toca: es un retorno 100% húmedo (ver conectarFreeverbAlGrafo). Antes esta
  // línea era `setDry(state.freeverbDry)`, y como el AutoDJ escribe freeverbDry por género
  // habría resucitado la señal seca duplicada en cada cambio de género.
  freeverbInstance.setDry(0);
  freeverbInstance.setPredelay(state.freeverbPredelay);
  if (freeverbReturnGain) {
    freeverbReturnGain.gain.setTargetAtTime(nivelDeRetornoDelFreeverb(), audioCtx.currentTime, 0.05);
  }
}

// ============================================================================
// === SISTEMA 7: METERING PROFESIONAL (LUFS, VU, Peak, Spectrum) ===
// ============================================================================
// ✅ EXTRAÍDO A MÓDULO: src/core/metering.js
// ProfessionalMeter ahora se carga desde el módulo externo.
// Este código se mantiene comentado como referencia/fallback.
// ============================================================================

// Si el módulo no está cargado, usar la implementación inline
// ProfessionalMeter: lo define src/core/metering.js, que carga MUCHO antes que este subsistema.
// Aquí vivía una SEGUNDA implementación inline completa como fallback (453 líneas).
// Retirada 2026-08-17: nunca se activaba (el `||` cortocircuitaba siempre) y había
// DIVERGIDO del módulo real, así que de activarse habría dado un sonido distinto sin
// que nada avisara. Ahora, si el módulo faltara, se ve en consola en vez de degradar
// en silencio.
var ProfessionalMeter = window.ProfessionalMeter;
if (!ProfessionalMeter) console.error('[legacy-systems] falta ProfessionalMeter: ¿no se cargó src/core/metering.js?');

// ============================================================================
// === SISTEMA 8: MULTIBAND COMPRESSOR ===
// ============================================================================
// ✅ EXTRAÍDO A MÓDULO: src/effects/dynamics.js
// MultibandCompressor ahora se carga desde el módulo externo.
// ============================================================================

// Si el módulo no está cargado, usar la implementación inline
// MultibandCompressor: lo define src/effects/dynamics.js, que carga MUCHO antes que este subsistema.
// Aquí vivía una SEGUNDA implementación inline completa como fallback (123 líneas).
// Retirada 2026-08-17: nunca se activaba (el `||` cortocircuitaba siempre) y había
// DIVERGIDO del módulo real, así que de activarse habría dado un sonido distinto sin
// que nada avisara. Ahora, si el módulo faltara, se ve en consola en vez de degradar
// en silencio.
var MultibandCompressor = window.MultibandCompressor;
if (!MultibandCompressor) console.error('[legacy-systems] falta MultibandCompressor: ¿no se cargó src/effects/dynamics.js?');

let multibandCompressor = null;

function createMultibandCompressor() {
  if (!audioCtx) return null;

  multibandCompressor = new MultibandCompressor(audioCtx, {
    lowFreq: 200,
    highFreq: 4000
  });

  return multibandCompressor;
}

// ============================================================================
// === SISTEMA 9: TRANSIENT SHAPER ===
// ============================================================================
// ✅ EXTRAÍDO A MÓDULO: src/effects/dynamics.js
// TransientShaper ahora se carga desde el módulo externo.
// ============================================================================

// Si el módulo no está cargado, usar la implementación inline
// TransientShaper: lo define src/effects/dynamics.js, que carga MUCHO antes que este subsistema.
// Aquí vivía una SEGUNDA implementación inline completa como fallback (79 líneas).
// Retirada 2026-08-17: nunca se activaba (el `||` cortocircuitaba siempre) y había
// DIVERGIDO del módulo real, así que de activarse habría dado un sonido distinto sin
// que nada avisara. Ahora, si el módulo faltara, se ve en consola en vez de degradar
// en silencio.
var TransientShaper = window.TransientShaper;
if (!TransientShaper) console.error('[legacy-systems] falta TransientShaper: ¿no se cargó src/effects/dynamics.js?');

let transientShaper = null;

function createTransientShaper() {
  if (!audioCtx) return null;

  transientShaper = new TransientShaper(audioCtx);
  return transientShaper;
}

// ============================================================================
// === SISTEMA 10: EXPORT PROFESIONAL (MP3, WAV 24-bit, Dithering) ===
// ============================================================================
// ⚠️ LEGACY: Usar exportProjectUnified() del compatibility-bridge.js
// Este sistema se mantiene por compatibilidad pero sus funciones están
// disponibles vía:
//   - AudioUtils.applyDithering() - dithering TPDF
//   - AudioUtils.normalizeBuffer() - normalización
//   - AudioUtils.encodeWAV() - codificación WAV
//   - exportProjectUnified() - función unificada de exportación
// ============================================================================

const ProExporter = {
  isExporting: false,
  progress: 0,

  // Dithering TPDF (Triangular Probability Density Function)
  applyDithering(buffer, bitDepth = 16) {
    const ditherAmount = 1 / Math.pow(2, bitDepth);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < channelData.length; i++) {
        // TPDF dithering: sum of two random values
        const dither = (Math.random() - 0.5 + Math.random() - 0.5) * ditherAmount;
        channelData[i] = Math.max(-1, Math.min(1, channelData[i] + dither));
      }
    }
    return buffer;
  },

  // Export WAV con opciones profesionales
  async exportWav(options = {}) {
    const {
      bars = 8,
      bitDepth = 16, // 16 or 24
      sampleRate = 48000,
      normalize = true,
      dither = true,
      filename = "export"
    } = options;

    this.isExporting = true;
    this.progress = 0;

    try {
      // Crear offline context
      const duration = (60 / state.bpm) * 4 * bars; // 4 beats per bar
      const offlineCtx = new OfflineAudioContext(2, duration * sampleRate, sampleRate);

      this.progress = 10;
      this.updateExportUI();

      // Renderizar audio (usar función existente si disponible)
      const renderedBuffer = await this.renderAudio(offlineCtx, duration);

      this.progress = 60;
      this.updateExportUI();

      // Aplicar normalización si se requiere
      let processedBuffer = renderedBuffer;
      if (normalize) {
        processedBuffer = this.normalizeBuffer(renderedBuffer);
      }

      // Aplicar dithering para bit depths menores
      if (dither && bitDepth < 24) {
        processedBuffer = this.applyDithering(processedBuffer, bitDepth);
      }

      this.progress = 80;
      this.updateExportUI();

      // Convertir a WAV
      const wavBlob = this.bufferToWav(processedBuffer, bitDepth);

      this.progress = 95;
      this.updateExportUI();

      // Descargar
      const url = URL.createObjectURL(wavBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${filename}_${bitDepth}bit_${sampleRate}Hz.wav`;
      link.click();
      URL.revokeObjectURL(url);

      this.progress = 100;
      this.updateExportUI();

      console.log(`[Export] WAV ${bitDepth}-bit exported successfully`);
      return true;

    } catch (error) {
      console.error("[Export] Error:", error);
      return false;
    } finally {
      this.isExporting = false;
    }
  },

  // Normalizar buffer al pico máximo
  normalizeBuffer(buffer, targetPeak = 0.95) {
    let maxPeak = 0;

    // Encontrar pico máximo
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < channelData.length; i++) {
        const abs = Math.abs(channelData[i]);
        if (abs > maxPeak) maxPeak = abs;
      }
    }

    // Aplicar ganancia de normalización
    if (maxPeak > 0 && maxPeak !== targetPeak) {
      const gain = targetPeak / maxPeak;
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < channelData.length; i++) {
          channelData[i] *= gain;
        }
      }
    }

    return buffer;
  },

  // Convertir AudioBuffer a WAV blob
  bufferToWav(buffer, bitDepth = 16) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const bytesPerSample = bitDepth / 8;
    const blockAlign = numChannels * bytesPerSample;

    const samples = buffer.length;
    const dataSize = samples * blockAlign;
    const arrayBuffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(arrayBuffer);

    // WAV header
    const writeString = (offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true); // byte rate
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitDepth, true);
    writeString(36, "data");
    view.setUint32(40, dataSize, true);

    // Write samples
    let offset = 44;
    const channelData = [];
    for (let c = 0; c < numChannels; c++) {
      channelData.push(buffer.getChannelData(c));
    }

    for (let i = 0; i < samples; i++) {
      for (let c = 0; c < numChannels; c++) {
        const sample = Math.max(-1, Math.min(1, channelData[c][i]));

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

    return new Blob([arrayBuffer], { type: "audio/wav" });
  },

  // Render audio (simplified - uses existing render if available)
  async renderAudio(offlineCtx, duration) {
    // Create basic render - in real implementation, would replicate the audio graph
    const oscillator = offlineCtx.createOscillator();
    const gain = offlineCtx.createGain();
    gain.gain.value = 0;
    oscillator.connect(gain);
    gain.connect(offlineCtx.destination);
    oscillator.start();

    return await offlineCtx.startRendering();
  },

  // Export MP3 usando lamejs (requiere librería externa)
  async exportMp3(options = {}) {
    const {
      bars = 8,
      bitrate = 320, // kbps
      sampleRate = 44100,
      filename = "export"
    } = options;

    // El codificador MP3 (lamejs) NO está en el repo: se trae de un CDN la primera vez.
    // Eso falla sin conexión —y la app está pensada para funcionar offline—, así que si no
    // se puede traer, en vez de dejar al usuario sin nada se EXPORTA EN WAV, que no
    // depende de terceros y es la ruta que siempre funciona. Antes esto era un alert() en
    // inglés diciendo "add it to your project": un mensaje de desarrollador, que bloquea la
    // pestaña y no ofrece salida.
    if (typeof lamejs === "undefined") {
      console.warn("[Export] lamejs no cargado; intentando CDN…");

      try {
        await this.loadLameJs();
      } catch (e) {
        console.error("[Export] no se pudo cargar lamejs:", e);
        if (typeof showToast === "function") {
          showToast("Sin codificador MP3 (hace falta conexión): exportando en WAV", { severity: "warn" });
        }
        this.isExporting = false;
        return this.exportWav({ bars, sampleRate, filename });
      }
    }

    this.isExporting = true;
    this.progress = 0;

    try {
      // First render to WAV buffer
      const duration = (60 / state.bpm) * 4 * bars;
      const offlineCtx = new OfflineAudioContext(2, duration * sampleRate, sampleRate);

      const renderedBuffer = await this.renderAudio(offlineCtx, duration);

      this.progress = 30;
      this.updateExportUI();

      // Convert to MP3
      const mp3Data = await this.encodeToMp3(renderedBuffer, bitrate);

      this.progress = 90;
      this.updateExportUI();

      // Download
      const blob = new Blob(mp3Data, { type: "audio/mp3" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${filename}_${bitrate}kbps.mp3`;
      link.click();
      URL.revokeObjectURL(url);

      this.progress = 100;
      this.updateExportUI();

      console.log(`[Export] MP3 ${bitrate}kbps exported successfully`);
      return true;

    } catch (error) {
      console.error("[Export] MP3 error:", error);
      return false;
    } finally {
      this.isExporting = false;
    }
  },

  // Encode buffer to MP3
  async encodeToMp3(buffer, bitrate) {
    const channels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const samples = buffer.length;

    const mp3encoder = new lamejs.Mp3Encoder(channels, sampleRate, bitrate);
    const mp3Data = [];

    const left = buffer.getChannelData(0);
    const right = channels > 1 ? buffer.getChannelData(1) : left;

    // Convert float to int16
    const leftInt = new Int16Array(samples);
    const rightInt = new Int16Array(samples);

    for (let i = 0; i < samples; i++) {
      leftInt[i] = Math.max(-32768, Math.min(32767, left[i] * 32768));
      rightInt[i] = Math.max(-32768, Math.min(32767, right[i] * 32768));
    }

    // Encode in chunks
    const chunkSize = 1152;
    for (let i = 0; i < samples; i += chunkSize) {
      const leftChunk = leftInt.subarray(i, i + chunkSize);
      const rightChunk = rightInt.subarray(i, i + chunkSize);
      const mp3buf = mp3encoder.encodeBuffer(leftChunk, rightChunk);
      if (mp3buf.length > 0) {
        mp3Data.push(mp3buf);
      }
    }

    // Flush remaining
    const mp3buf = mp3encoder.flush();
    if (mp3buf.length > 0) {
      mp3Data.push(mp3buf);
    }

    return mp3Data;
  },

  // Load lamejs from CDN
  loadLameJs() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  },

  updateExportUI() {
    const progressEl = document.getElementById("exportProgress");
    const statusEl = document.getElementById("exportStatus");

    if (progressEl) {
      progressEl.style.width = `${this.progress}%`;
    }

    if (statusEl) {
      if (this.progress < 100) {
        statusEl.textContent = `${tUi("exporting")} ${this.progress}%`;
      } else {
        statusEl.textContent = tUi("exportDone");
        setTimeout(() => {
          statusEl.textContent = "";
        }, 3000);
      }
    }
  }
};

// ============================================================================
// === SISTEMA 11: MIDI PROFESIONAL (Clock, Velocity, Program Change) ===
// ============================================================================
// ✅ PARCIALMENTE FUSIONADO: Las funciones principales están en MIDISystem:
//   - MIDISystem.applyVelocityCurve() - curvas de velocity
//   - MIDISystem.sendProgramChange() - program change
//   - MIDISystem.sendCC() - control change
//   - MIDISystem.sendPitchBend() - pitch bend
//   - MIDISystem.setVelocityCurve() - configurar curva
//
// ProMIDI mantiene funciones de MIDI Clock avanzado (setInterval-based):
//   - startClock() / stopClock() - clock independiente del transport
//   - sendClockPulse() - pulsos manuales
//
// Para código nuevo, preferir MIDISystem. ProMIDI es para clock avanzado.
// ============================================================================

const ProMIDI = {
  // MIDI Clock state (funcionalidad única de ProMIDI)
  clockRunning: false,
  clockIntervalId: null,
  clockPPQ: 24, // Pulses per quarter note (standard)
  lastClockTime: 0,
  clockCounter: 0,

  // Velocity settings (delegados a MIDISystem)
  get velocityCurve() { return MIDISystem?.velocityCurve || "linear"; },
  set velocityCurve(v) { if (MIDISystem) MIDISystem.velocityCurve = v; },
  get velocitySensitivity() { return MIDISystem?.velocitySensitivity || 1.0; },
  set velocitySensitivity(v) { if (MIDISystem) MIDISystem.velocitySensitivity = v; },
  defaultVelocity: 100,

  // Program change
  currentProgram: 0,
  programChangeCallback: null,

  // Start sending MIDI Clock
  startClock() {
    if (this.clockRunning) return;

    this.clockRunning = true;
    this.clockCounter = 0;

    // Send MIDI Start
    this.sendMidiMessage([0xFA]);

    // Calculate interval for 24 PPQ
    const msPerBeat = 60000 / state.bpm;
    const msPerPulse = msPerBeat / this.clockPPQ;

    this.clockIntervalId = setInterval(() => {
      this.sendClockPulse();
    }, msPerPulse);

    console.log(`[ProMIDI] Clock started at ${state.bpm} BPM`);
  },

  stopClock() {
    if (!this.clockRunning) return;

    this.clockRunning = false;
    if (this.clockIntervalId) {
      clearInterval(this.clockIntervalId);
      this.clockIntervalId = null;
    }

    // Send MIDI Stop
    this.sendMidiMessage([0xFC]);

    devLog("ProMIDI"," Clock stopped");
  },

  sendClockPulse() {
    // Send MIDI Clock (0xF8)
    this.sendMidiMessage([0xF8]);
    this.clockCounter++;

    // Also sync internal position
    if (this.clockCounter % this.clockPPQ === 0) {
      // One beat passed
    }
  },

  updateClockTempo(newBpm) {
    if (!this.clockRunning) return;

    // Restart clock with new tempo
    this.stopClock();
    this.startClock();
  },

  // Send MIDI message to all outputs
  sendMidiMessage(data) {
    if (!MIDISystem || !MIDISystem.outputs) return;

    MIDISystem.outputs.forEach(output => {
      try {
        output.send(data);
      } catch (e) {
        console.warn("[ProMIDI] Failed to send:", e);
      }
    });
  },

  // ============================================
  // FUNCIONES DELEGADAS A MIDISystem
  // Estos métodos son wrappers para compatibilidad
  // ============================================

  // Apply velocity curve (delegado a MIDISystem)
  applyVelocityCurve(inputVelocity) {
    return MIDISystem?.applyVelocityCurve?.(inputVelocity) || inputVelocity;
  },

  // Send Note On with velocity (delegado)
  sendNoteOn(channel, note, velocity) {
    const processedVelocity = this.applyVelocityCurve(velocity);
    MIDISystem?.sendNoteOn?.(channel, note, processedVelocity);
  },

  // Send Note Off (delegado)
  sendNoteOff(channel, note) {
    MIDISystem?.sendNoteOff?.(channel, note);
  },

  // Send Program Change (delegado + callback local)
  sendProgramChange(channel, program) {
    MIDISystem?.sendProgramChange?.(channel, program);
    this.currentProgram = program;
    if (this.programChangeCallback) {
      this.programChangeCallback(program);
    }
  },

  // Send Control Change (delegado)
  sendCC(channel, controller, value) {
    MIDISystem?.sendCC?.(channel, controller, value);
  },

  // Send Pitch Bend (delegado)
  sendPitchBend(channel, value) {
    MIDISystem?.sendPitchBend?.(channel, value);
  },

  // Handle incoming Program Change
  onProgramChange(program) {
    // Map program numbers to presets
    const presetMap = {
      0: "neon-lead",
      1: "supersaw",
      2: "darkpad",
      3: "sub",
      4: "electro",
      5: "mic-sample"
    };

    const presetName = presetMap[program];
    if (presetName && typeof applyInstrumentPreset === "function") {
      applyInstrumentPreset(presetName);
    }
  },

  // Set velocity curve
  setVelocityCurve(curve) {
    if (["linear", "soft", "hard", "s-curve"].includes(curve)) {
      this.velocityCurve = curve;
    }
  },

  // Set velocity sensitivity
  setVelocitySensitivity(sensitivity) {
    this.velocitySensitivity = Math.max(0.1, Math.min(2.0, sensitivity));
  }
};

// ============================================================================
// === SISTEMA 3: UNDO/REDO (LEGACY - Snapshot-based) ===
// ============================================================================
// NOTA: Este sistema captura snapshots completos del estado.
// Para operaciones granulares (toggle step, mover nota), usar FASE 6 (Command Pattern).
// Este sistema se mantiene para compatibilidad con el mixer y controles master.
// TODO: Consolidar con FASE 6 en futura refactorización.
// ============================================================================

const UndoSystem = {
  maxHistory: 100,
  isUndoing: false,
  _uiCache: null, // Cache de elementos DOM para _updateUI
  trackedKeys: [
    "patterns", "channelProbability", "bpm", "swing", "humanize", "sidechain",
    "instrumentPreset", "instrumentOctave", "instrumentVol", "instrumentReverb",
    "instrumentSpread", "chordMode", "arpRate", "voiceMode",
    "instrumentDistort", "instrumentFold", "instrumentCrush", "instrumentRing", "instrumentDisperse",
    "masterFuzz", "masterComp", "masterCeiling", "masterEqLow", "masterEqMid", "masterEqHigh",
    "returnDelayLevel", "returnReverbLevel", "clipNotes", "harmonyKey", "harmonyScale",
    "harmonyProgression", "bassNotesByStep", "kickTune", "kickBoom",
    // `automation` faltaba, y automation-lanes.js SÍ apila snapshots al editar
    // ("Editar automation", "Eliminar punto automation"…): el paso se gastaba sin
    // guardar las lanes, así que Ctrl+Z tras dibujar automation no deshacía nada (y
    // podía revertir OTRA cosa anterior). Va con structuredClone como el resto.
    "automation"
  ],

  captureState() {
    const snapshot = {};
    this.trackedKeys.forEach(key => {
      const value = state[key];
      if (value === undefined) return;
      if (typeof value === "object" && value !== null) {
        if (value instanceof Set) {
          snapshot[key] = Array.from(value);
        } else if (value instanceof Map) {
          snapshot[key] = Object.fromEntries(value);
        } else {
          // structuredClone es más eficiente que JSON.parse(JSON.stringify)
          try {
            snapshot[key] = structuredClone(value);
          } catch {
            snapshot[key] = JSON.parse(JSON.stringify(value));
          }
        }
      } else {
        snapshot[key] = value;
      }
    });
    snapshot._timestamp = Date.now();
    return snapshot;
  },

  pushState(actionName = "change") {
    if (this.isUndoing || !undoSystemActive) return;

    const currentSnapshot = this.captureState();
    currentSnapshot._actionName = actionName;

    // Evitar duplicados si el estado no cambió significativamente
    if (state.undoHistory.length > 0) {
      const lastSnapshot = state.undoHistory[state.undoHistory.length - 1];
      if (this._snapshotsEqual(currentSnapshot, lastSnapshot)) return;
    }

    state.undoHistory.push(currentSnapshot);
    state.undoFuture = []; // Limpiar redo stack

    if (state.undoHistory.length > this.maxHistory) {
      state.undoHistory.shift();
    }

    this._updateUI();
  },

  undo() {
    if (state.undoHistory.length <= 1) return false;

    this.isUndoing = true;
    const currentSnapshot = state.undoHistory.pop();
    state.undoFuture.push(currentSnapshot);

    const previousSnapshot = state.undoHistory[state.undoHistory.length - 1];
    this._applySnapshot(previousSnapshot);

    this.isUndoing = false;
    this._updateUI();
    return true;
  },

  redo() {
    if (state.undoFuture.length === 0) return false;

    this.isUndoing = true;
    const nextSnapshot = state.undoFuture.pop();
    state.undoHistory.push(nextSnapshot);

    this._applySnapshot(nextSnapshot);

    this.isUndoing = false;
    this._updateUI();
    return true;
  },

  _applySnapshot(snapshot) {
    this.trackedKeys.forEach(key => {
      if (snapshot[key] === undefined) return;
      const value = snapshot[key];
      if (Array.isArray(value) && state[key] instanceof Set) {
        state[key] = new Set(value);
      } else if (typeof value === "object" && value !== null && state[key] instanceof Map) {
        state[key] = new Map(Object.entries(value));
      } else if (typeof value === "object" && value !== null) {
        state[key] = JSON.parse(JSON.stringify(value));
      } else {
        state[key] = value;
      }
    });

    // Refrescar UI
    this._refreshAllUI();
  },

  _refreshAllUI() {
    // Renderizar patrones
    TRACKS.forEach(track => {
      const container = document.getElementById(`steps-${track}`);
      if (container) {
        const steps = container.querySelectorAll(".step");
        steps.forEach((stepEl, i) => {
          stepEl.classList.toggle("active", state.patterns[track][i] === 1);
        });
      }
    });

    // Actualizar controles master
    const setVal = (id, value) => {
      const el = document.getElementById(id);
      if (el && value !== undefined) el.value = value;
    };

    setVal("tempo", state.bpm);
    setVal("swing", state.swing);
    setVal("humanize", state.humanize);
    setVal("sidechain", state.sidechain);
    setVal("masterFuzz", state.masterFuzz);
    setVal("masterComp", state.masterComp);
    setVal("masterCeiling", state.masterCeiling);
    setVal("returnDelayLevel", state.returnDelayLevel);
    setVal("returnReverbLevel", state.returnReverbLevel);
    setVal("instrumentSelect", state.instrumentPreset);
    setVal("instrumentOctave", state.instrumentOctave);
    setVal("instrumentDistort", state.instrumentDistort);
    setVal("instrumentFold", state.instrumentFold);
    setVal("instrumentCrush", state.instrumentCrush);
    setVal("instrumentRing", state.instrumentRing);
    setVal("instrumentDisperse", state.instrumentDisperse);

    // Aplicar valores a los nodos de audio
    if (typeof setMasterFuzz === "function") setMasterFuzz(state.masterFuzz);
    if (typeof setMasterCompression === "function") setMasterCompression(state.masterComp);

    // Automation: ahora entra en el snapshot, así que hay que REDIBUJARLA tras
    // deshacer/rehacer. Sin esto el estado volvía atrás pero la lane seguía pintada
    // con los puntos viejos — la pantalla mintiendo sobre lo que suena. Se invalida
    // además la caché de lanes activas del módulo (si no, sigue aplicando las de antes).
    if (typeof AutomationLanes !== "undefined" && AutomationLanes) {
      AutomationLanes._cacheDirty = true;
      if (typeof AutomationLanes.renderAllLanes === "function") {
        try { AutomationLanes.renderAllLanes(); } catch (error) { window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · _refreshAllUI'); /* la UI puede no estar montada */ }
      }
    }
    // OJO con el nombre: la función real es refreshAutomationUi (i minúscula).
    if (typeof refreshAutomationUi === "function") refreshAutomationUi();
    if (typeof refreshAutomationOverview === "function") refreshAutomationOverview();
    if (typeof refreshAutomationLaneGrid === "function") refreshAutomationLaneGrid();
  },

  // Comparación profunda más eficiente que JSON.stringify
  _deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a === null || b === null) return a === b;
    if (typeof a !== "object") return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!this._deepEqual(a[i], b[i])) return false;
      }
      return true;
    }
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
      if (!this._deepEqual(a[key], b[key])) return false;
    }
    return true;
  },

  _snapshotsEqual(snapshotA, snapshotB) {
    return this.trackedKeys.every(key => {
      const a = snapshotA[key];
      const b = snapshotB[key];
      if (a === undefined && b === undefined) return true;
      return this._deepEqual(a, b);
    });
  },

  _updateUI() {
    // Cache de elementos DOM para mejor rendimiento
    if (!this._uiCache) {
      this._uiCache = {
        undoBtn: document.getElementById("undoBtn"),
        redoBtn: document.getElementById("redoBtn"),
        masterUndoBtn: document.getElementById("masterUndoBtn"),
        masterRedoBtn: document.getElementById("masterRedoBtn"),
        undoCount: document.getElementById("undoCount")
      };
    }
    const { undoBtn, redoBtn, masterUndoBtn, masterRedoBtn, undoCount } = this._uiCache;

    const undoDisabled = state.undoHistory.length <= 1;
    const redoDisabled = state.undoFuture.length === 0;
    const lastAction = state.undoHistory.length > 1
      ? state.undoHistory[state.undoHistory.length - 1]._actionName
      : "";
    const nextAction = state.undoFuture.length > 0
      ? state.undoFuture[state.undoFuture.length - 1]._actionName
      : "";

    if (undoBtn) {
      undoBtn.disabled = undoDisabled;
      undoBtn.title = lastAction ? `Deshacer: ${lastAction}` : "Deshacer";
    }
    if (masterUndoBtn) {
      masterUndoBtn.disabled = undoDisabled;
      masterUndoBtn.title = lastAction ? `Deshacer: ${lastAction}` : "Deshacer";
    }

    if (redoBtn) {
      redoBtn.disabled = redoDisabled;
      redoBtn.title = nextAction ? `Rehacer: ${nextAction}` : "Rehacer";
    }
    if (masterRedoBtn) {
      masterRedoBtn.disabled = redoDisabled;
      masterRedoBtn.title = nextAction ? `Rehacer: ${nextAction}` : "Rehacer";
    }

    if (undoCount) {
      undoCount.textContent = `${state.undoHistory.length - 1}/${state.undoFuture.length}`;
    }
  },

  // Versión con debounce para cambios frecuentes
  debouncedPush(actionName, delay = 300) {
    if (undoDebouncerTimerId) TimerRegistry.clear(undoDebouncerTimerId);
    undoDebouncerTimerId = TimerRegistry.setTimeout(() => {
      this.pushState(actionName);
    }, delay, "undo");
  },

  // Captura inicial
  init() {
    if (state.undoHistory.length === 0) {
      this.pushState("Estado inicial");
    }
    this._updateUI();
  }
};

function undoAction() {
  return UndoSystem.undo();
}

function redoAction() {
  return UndoSystem.redo();
}

function pushUndoState(actionName) {
  UndoSystem.pushState(actionName);
}

function pushUndoStateDebounced(actionName) {
  UndoSystem.debouncedPush(actionName);
}

// ============================================================================
// === SISTEMA 4: AUTOMATION VISUAL CON LANES ===
// === IMPLEMENTACIÓN: src/core/automation-lanes.js ===
// ============================================================================
// Este sistema está completamente implementado en el módulo externo.
// Ver: src/core/automation-lanes.js para la implementación completa.

// Referencias al módulo externo (cargado antes de app.js en index.html)
var AutomationLanes = window.AutomationLanes;
var attachAutomationLaneEvents = window.attachAutomationLaneEvents;

// ============================================================================
// === SISTEMA 5: MOTOR DE MELODÍAS INTELIGENTES (HARMONY ENGINE) ===
// === IMPLEMENTACIÓN: src/music/harmony-engine.js ===
// ============================================================================
// Este sistema está completamente implementado en el módulo externo.
// Ver: src/music/harmony-engine.js para la implementación completa (1326 líneas).

// Referencias al módulo externo (cargado antes de app.js en index.html)
var HarmonyEngine = window.HarmonyEngine;
var attachHarmonyControls = window.attachHarmonyControls;

// harmonyAdvanceOnStep retirada (2026-09-02): nadie la llamaba y su módulo dividía por
// `state.harmonyBarsPerChord`, que no existe (NaN → nunca avanzaba).

// === SISTEMA 6: CONTROL POR AGENTES IA ===
// === IMPLEMENTACIÓN: src/core/ai-agent-system.js ===
// ============================================================================
// Este sistema está completamente implementado en el módulo externo.
// Ver: src/core/ai-agent-system.js para la implementación completa.

// Referencias al módulo externo (cargado antes de app.js en index.html)
var AIAgentSystem = window.AIAgentSystem;
var attachAIAgentControls = window.attachAIAgentControls;
var aiAgentTrackBars = window.aiAgentTrackBars;

// Variable para el intervalo del agente autónomo (usada por el módulo externo)
var aiAgentIntervalId = null;
var aiAgentLastActionTime = 0;

// ============================================================================
// === INICIALIZACIÓN DE NUEVOS SISTEMAS ===
// ============================================================================

function initNewSystems() {
  // 1. MIDI (lazy init bajo demanda para evitar prompts automáticos)
  const midiStatus = document.getElementById("midiStatus");
  if (midiStatus && !state.midiEnabled) midiStatus.textContent = "MIDI: en espera (activar manualmente)";

  // 2. Undo/Redo
  UndoSystem.init();

  // 3. Harmony Engine
  attachHarmonyControls();

  // 4. Automation Lanes
  attachAutomationLaneEvents();

  // 5. AI Agents
  attachAIAgentControls();

  // 6. Freeverb Controls
  attachFreeverbControls();

  // 7. MIDI Panel Controls
  attachMIDIPanelControls();

  // 8. Automation Panel Controls
  attachAutomationPanelControls();

  // 9. Atajos de teclado para undo/redo
  // NOTA: Desactivado - ahora se usa el handler global unificado (línea ~38297)
  // que llama a globalUndo/globalRedo del compatibility-bridge.js
  // Este handler redundante causaba conflictos con múltiples sistemas.
  devLog("NewSystems"," Undo/Redo: usando handler global unificado");

  devLog("NewSystems"," All systems initialized");
}

function attachFreeverbControls() {
  const roomSizeEl = document.getElementById("freeverbRoomSize");
  const dampingEl = document.getElementById("freeverbDamping");
  const wetEl = document.getElementById("freeverbWet");
  const dryEl = document.getElementById("freeverbDry");
  const predelayEl = document.getElementById("freeverbPredelay");
  const enableBtn = document.getElementById("freeverbEnableBtn");

  if (roomSizeEl) {
    roomSizeEl.addEventListener("input", () => {
      state.freeverbRoomSize = parseFloat(roomSizeEl.value);
      updateFreeverbParams();
    });
  }

  if (dampingEl) {
    dampingEl.addEventListener("input", () => {
      state.freeverbDamping = parseFloat(dampingEl.value);
      updateFreeverbParams();
    });
  }

  if (wetEl) {
    wetEl.addEventListener("input", () => {
      state.freeverbWet = parseFloat(wetEl.value);
      updateFreeverbParams();
    });
  }

  if (dryEl) {
    dryEl.addEventListener("input", () => {
      state.freeverbDry = parseFloat(dryEl.value);
      updateFreeverbParams();
    });
  }

  if (predelayEl) {
    predelayEl.addEventListener("input", () => {
      state.freeverbPredelay = parseFloat(predelayEl.value);
      updateFreeverbParams();
    });
  }

  if (enableBtn) {
    enableBtn.addEventListener("click", () => {
      // EL ESTADO MANDA, NO EL TEXTO DEL BOTÓN (auditoría 2026-08-03).
      //
      // `state.freeverbEnabled` lo LEEN seis sitios para decidir si encender o apagar la
      // reverb —apply-genre-immediate, apply-mix-enhancements, reroll-song-variation y la
      // línea de traza de run-bar— y NADIE lo escribía: era `undefined` para siempre.
      // Con lo cual `!state.freeverbEnabled` era siempre cierto y el AutoDJ pulsaba este
      // botón en CADA cambio de género; como el handler se guiaba por su propio textContent,
      // el efecto quedaba alternando encendido/apagado sin relación con lo que pedía el
      // género. Y la rama de apagar (`!cfg.enabled && state.freeverbEnabled`) no se cumplía
      // jamás, así que los 8 géneros que declaran `enabled: false` nunca lo apagaban.
      // Sin esto, arreglar el cableado del Freeverb solo habría servido para que el
      // parpadeo se oyera.
      const estabaEncendido = state.freeverbEnabled === true;
      if (estabaEncendido) {
        // Desactivar Freeverb
        desconectarFreeverbDelGrafo();
        state.freeverbEnabled = false;
        enableBtn.textContent = tUi("freeverbOff");
        enableBtn.classList.remove("active");
      } else {
        // Activar Freeverb
        const conectado = conectarFreeverbAlGrafo();
        // Si no se pudo cablear (sin grafo aún, o modo móvil honesto), NO se marca como
        // encendido: si no, el estado mentiría y el AutoDJ nunca volvería a intentarlo.
        state.freeverbEnabled = Boolean(conectado);
        enableBtn.textContent = conectado ? tUi("freeverbOn") : tUi("freeverbOff");
        enableBtn.classList.toggle("active", Boolean(conectado));
      }
    });
  }
}

function attachMIDIPanelControls() {
  const clockModeEl = document.getElementById("midiClockMode");
  const cancelBtn = document.getElementById("midiLearnCancelBtn");

  if (clockModeEl) {
    clockModeEl.addEventListener("change", () => {
      state.midiClockMode = clockModeEl.value;
    });
  }

  // #midiLearnBtn abre el panel de MIDILearnSystem (src/midi/init-learn-system.js). Aquí armaba además el learn
  // antiguo con destino fijo al volumen máster: callaba el teclado y el primer knob movido quedaba guardado
  // moviendo el volumen general para siempre.

  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      MIDISystem.cancelMidiLearn();
    });
  }
}

function attachAutomationPanelControls() {
  const readEl = document.getElementById("automationReadEnabled");
  const writeEl = document.getElementById("automationWriteEnabled");
  const paramSelect = document.getElementById("automationLaneParamSelect");
  const clearBtn = document.getElementById("automationClearLane");

  if (readEl) {
    readEl.addEventListener("change", () => {
      state.automation.readEnabled = readEl.checked;
    });
  }

  if (writeEl) {
    writeEl.addEventListener("change", () => {
      state.automation.writeEnabled = writeEl.checked;
    });
  }

  if (paramSelect) {
    paramSelect.addEventListener("change", () => {
      state.automation.selectedParam = paramSelect.value;
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      try {
        // Los DOS sistemas comparten state.automation.lanes con formatos distintos, así
        // que hay que limpiar por las dos vías: clearLane cubre el de puntos/bezier y
        // clearSelectedAutomationLane el de pasos (que es el que aplica el reloj y el que
        // se quedaba sonando). Antes solo se llamaba al primero → "Limpiar" no limpiaba.
        if (typeof clearSelectedAutomationLane === "function") {
          clearSelectedAutomationLane();
        }
        if (AutomationLanes && typeof AutomationLanes.clearLane === "function") {
          AutomationLanes.clearLane(state.automation.selectedParam);
        }
      } catch (error) {
        window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · attachAutomationPanelControls');
        // Si AutomationLanes aún no está listo, no romper UI/audio.
      }
    });
  }
}

// Integración con scheduler existente
function runNewSystemsPerStep(step) {
  if (!moduleStatesReady) return;
  // Automation lanes
  try {
    const lagPressure = Number(performanceMonitorSchedulerLagEma) || 0;
    const quarterRateAutomation = IS_MOBILE_DEVICE && lagPressure > 46;
    const halfRateAutomation = IS_MOBILE_DEVICE && (lagPressure > 24 || !state.autoComposerEnabled);
    if ((quarterRateAutomation && step % 4 === 0) || (!quarterRateAutomation && (!halfRateAutomation || step % 2 === 0))) {
      if (AutomationLanes && typeof AutomationLanes.processStep === "function") {
        AutomationLanes.processStep(step);
      }
    }
  } catch (error) {
    window.RedDeFallos?.anotar(error, 'legacy-systems-subsystem.js · runNewSystemsPerStep');
    // Evita cortar scheduler/audio por orden de inicialización.
  }

  // Harmony auto-advance (cada compás completo)
  if (step === 0) {
    // Avanzar progresión de acordes usando HarmonyEngine
    // Gating: si el auto-composer esta activo, la progresion la gestiona el
    // auto-composer (band o phrase plan) — un solo motor armonico a la vez.
    // Ademas respetar harmonyBarsPerChord (default 4): avance cada N barras,
    // no cada barra, que era el origen percibido del "cambio muy rapido".
    const autoComposerOwnsChord = Boolean(state && state.autoComposerEnabled);
    const barsPerChord = Math.max(1, Number(state && state.harmonyBarsPerChord) || 4);
    const barCounter = (state && state.harmonyBarCounter) || 0;
    if (!autoComposerOwnsChord && typeof HarmonyEngine !== "undefined" && HarmonyEngine.advanceProgression) {
      if (barCounter % barsPerChord === 0) {
        HarmonyEngine.advanceProgression();
      }
    }
    if (typeof state !== "undefined") {
      state.harmonyBarCounter = barCounter + 1;
      state.aiAgentBarsSinceChange = (state.aiAgentBarsSinceChange || 0) + 1;
    }
  }
}

// Hook para capturar cambios para undo
function hookUndoOnPatternChange() {
  // Se llama después de cualquier cambio de patrón
  pushUndoStateDebounced("Editar patrón");
}


// ============================================================================
// === EXPORTACIONES ===
// ============================================================================

  // SISTEMA 1: MIDI Completo
  window.MIDISystem = MIDISystem;
  window.initMIDISystem = initMIDISystem;
  window.applyMidiCcToTarget = applyMidiCcToTarget;

  // SISTEMA 2: Reverb Freeverb
  window.FreeverbReverb = FreeverbReverb;
  window.createFreeverbReverb = createFreeverbReverb;
  window.updateFreeverbParams = updateFreeverbParams;
  // Expuestas para que el AutoDJ y la reconstrucción del grafo puedan (re)cablear el
  // Freeverb sin depender del click en el botón de la UI.
  window.conectarFreeverbAlGrafo = conectarFreeverbAlGrafo;
  window.desconectarFreeverbDelGrafo = desconectarFreeverbDelGrafo;

  // SISTEMA 7: Metering Profesional
  window.ProfessionalMeter = ProfessionalMeter;

  // SISTEMA 8: Multiband Compressor
  window.MultibandCompressor = MultibandCompressor;
  window.createMultibandCompressor = createMultibandCompressor;

  // SISTEMA 9: Transient Shaper
  window.TransientShaper = TransientShaper;
  window.createTransientShaper = createTransientShaper;

  // SISTEMA 10: Export Profesional
  window.ProExporter = ProExporter;

  // SISTEMA 11: MIDI Profesional
  window.ProMIDI = ProMIDI;

  // SISTEMA 3: Undo/Redo Legacy
  window.UndoSystem = UndoSystem;
  window.undoAction = undoAction;
  window.redoAction = redoAction;
  window.pushUndoState = pushUndoState;
  window.pushUndoStateDebounced = pushUndoStateDebounced;

  // SISTEMA 4-6: Referencias módulos externos
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (AutomationLanes)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (HarmonyEngine)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (AIAgentSystem)

  // Inicialización
  window.initNewSystems = initNewSystems;
  window.attachFreeverbControls = attachFreeverbControls;
  window.attachMIDIPanelControls = attachMIDIPanelControls;
  window.attachAutomationPanelControls = attachAutomationPanelControls;
  window.runNewSystemsPerStep = runNewSystemsPerStep;
  window.hookUndoOnPatternChange = hookUndoOnPatternChange;

  console.log('[LegacySystems] Subsistema cargado (MIDI, Reverb, Metering, Dynamics, Export, Undo)');

})();
