/**
 * ============================================================================
 * AMP DESIGNER SUBSYSTEM
 * Simulador de amplificadores de guitarra y bajo
 * ============================================================================
 *
 * Exporta:
 * - ampDesignerState
 * - openAmpDesigner, renderAmpDesignerContent
 * - setAmpModel, setCabinetModel
 */

(function() {
  'use strict';

// ============================================================================
// === FASE 11: AMP DESIGNER ===
// ============================================================================


/**
 * Modelos de cabinets
 */
const CABINET_MODELS = {
  "1x12": { name: "1x12 Combo", irLength: 0.1, lowCut: 80, highCut: 8000 },
  "2x12": { name: "2x12 Open Back", irLength: 0.15, lowCut: 70, highCut: 9000 },
  "4x12": { name: "4x12 Closed", irLength: 0.2, lowCut: 60, highCut: 7500 },
  "4x12v30": { name: "4x12 V30", irLength: 0.18, lowCut: 65, highCut: 8500 },
};

/**
 * Estado del Amp Designer
 */
const ampDesignerState = {
  enabled: false,
  selectedAmp: "crunch",
  selectedCabinet: "4x12",
  settings: {
    drive: 0.5,
    bass: 0.5,
    mid: 0.5,
    treble: 0.5,
    presence: 0.5,
    masterVolume: 0.7,
    reverbMix: 0.2,
  },
  nodes: {
    input: null,
    preGain: null,
    distortion: null,
    toneStack: null,
    cabinet: null,
    reverb: null,
    output: null,
  },
};

/**
 * Inicializa el Amp Designer
 */
function initAmpDesigner() {
  renderAmpDesignerPanel();
  devLog("AmpDesigner"," Sistema inicializado");
}

/**
 * Crea la cadena de procesamiento del amplificador
 * @param {AudioContext} audioContext
 * @returns {Object} - Nodos de entrada y salida
 */
function createAmpChain(audioContext) {
  const amp = AMP_MODELS[ampDesignerState.selectedAmp];
  const cab = CABINET_MODELS[ampDesignerState.selectedCabinet];

  // Pre-gain
  const preGain = audioContext.createGain();
  preGain.gain.value = amp.preGain * ampDesignerState.settings.drive;

  // Waveshaper para distorsión
  const distortion = audioContext.createWaveShaper();
  distortion.curve = makeDistortionCurve(ampDesignerState.settings.drive * 100);
  distortion.oversample = "4x";

  // EQ de 3 bandas (tone stack)
  const lowShelf = audioContext.createBiquadFilter();
  lowShelf.type = "lowshelf";
  lowShelf.frequency.value = 200;
  lowShelf.gain.value = (ampDesignerState.settings.bass - 0.5) * 24;

  const midPeak = audioContext.createBiquadFilter();
  midPeak.type = "peaking";
  midPeak.frequency.value = 800;
  midPeak.Q.value = 1;
  midPeak.gain.value = (ampDesignerState.settings.mid - 0.5) * 24;

  const highShelf = audioContext.createBiquadFilter();
  highShelf.type = "highshelf";
  highShelf.frequency.value = 3000;
  highShelf.gain.value = (ampDesignerState.settings.treble - 0.5) * 24;

  // Presence
  const presence = audioContext.createBiquadFilter();
  presence.type = "peaking";
  presence.frequency.value = 4000;
  presence.Q.value = 0.7;
  presence.gain.value = (ampDesignerState.settings.presence - 0.5) * 12;

  // Simulación de cabinet (filtros)
  const cabLow = audioContext.createBiquadFilter();
  cabLow.type = "highpass";
  cabLow.frequency.value = cab.lowCut;

  const cabHigh = audioContext.createBiquadFilter();
  cabHigh.type = "lowpass";
  cabHigh.frequency.value = cab.highCut;

  // Reverb simple: "sala de amplificador" corta por convolución. FIX 2026-08-17:
  // estos nodos se creaban, se configuraban… y la cadena los saltaba (y el convolver
  // ni siquiera tenía impulso) — el slider de Reverb del panel era un mando pintado.
  const reverb = audioContext.createConvolver();
  reverb.buffer = makeAmpReverbImpulse(audioContext);
  const reverbGain = audioContext.createGain();
  reverbGain.gain.value = ampDesignerState.settings.reverbMix;

  // Master volume
  const masterGain = audioContext.createGain();
  masterGain.gain.value = ampDesignerState.settings.masterVolume;

  // Conectar cadena
  preGain.connect(distortion);
  distortion.connect(lowShelf);
  lowShelf.connect(midPeak);
  midPeak.connect(highShelf);
  highShelf.connect(presence);
  presence.connect(cabLow);
  cabLow.connect(cabHigh);
  cabHigh.connect(masterGain);
  // Rama húmeda en paralelo post-cabinet (send): el mando Reverb dosifica cuánta
  // sala entra junto a la señal seca.
  cabHigh.connect(reverb);
  reverb.connect(reverbGain);
  reverbGain.connect(masterGain);

  // Guardar referencias
  ampDesignerState.nodes = {
    input: preGain,
    preGain,
    distortion,
    toneStack: { lowShelf, midPeak, highShelf, presence },
    cabinet: { cabLow, cabHigh },
    reverb: { convolver: reverb, wetGain: reverbGain },
    output: masterGain,
  };

  return { input: preGain, output: masterGain };
}

/**
 * Crea una curva de distorsión de alta resolución para amplificador
 * @param {number} amount - Cantidad de distorsión (0-100)
 * @returns {Float32Array}
 */
function makeAmpDistortionCurve(amount) {
  const samples = 44100;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;

  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }

  return curve;
}

/**
 * Carga un preset de amplificador
 * @param {string} presetName
 */
function loadAmpPreset(presetName) {
  const preset = AMP_MODELS[presetName];
  if (!preset) return;

  ampDesignerState.selectedAmp = presetName;
  ampDesignerState.settings = {
    ...ampDesignerState.settings,
    drive: preset.drive,
    bass: preset.bass,
    mid: preset.mid,
    treble: preset.treble,
    presence: preset.presence,
  };

  renderAmpDesignerPanel();
  console.log(`[AmpDesigner] Preset cargado: ${preset.name}`);
}

/**
 * Renderiza el panel del Amp Designer
 */
function renderAmpDesignerPanel() {
  const container = document.getElementById("ampDesignerContent");
  if (!container) return;

  const ampNames = Object.keys(AMP_MODELS);
  const cabNames = Object.keys(CABINET_MODELS);

  container.innerHTML = `
    <div class="amp-designer">
      <div class="amp-header">
        <select class="amp-selector" onchange="loadAmpPreset(this.value)">
          ${ampNames.map((name) => `<option value="${name}" ${ampDesignerState.selectedAmp === name ? "selected" : ""}>${AMP_MODELS[name].name}</option>`).join("")}
        </select>
        <select class="cab-selector" onchange="ampDesignerState.selectedCabinet = this.value; renderAmpDesignerPanel()">
          ${cabNames.map((name) => `<option value="${name}" ${ampDesignerState.selectedCabinet === name ? "selected" : ""}>${CABINET_MODELS[name].name}</option>`).join("")}
        </select>
      </div>
      <div class="amp-knobs">
        ${["drive", "bass", "mid", "treble", "presence", "masterVolume"].map(
          (param) => `
          <div class="amp-knob">
            <input type="range" min="0" max="100" value="${Math.round(ampDesignerState.settings[param] * 100)}"
                   oninput="ampDesignerState.settings.${param} = this.value / 100; updateAmpKnobDisplay(this)">
            <label>${param.charAt(0).toUpperCase() + param.slice(1)}</label>
            <span class="knob-value">${Math.round(ampDesignerState.settings[param] * 100)}%</span>
          </div>
        `
        ).join("")}
      </div>
      <div class="amp-reverb">
        <label>Reverb: ${Math.round(ampDesignerState.settings.reverbMix * 100)}%</label>
        <input type="range" min="0" max="100" value="${Math.round(ampDesignerState.settings.reverbMix * 100)}"
               oninput="ampDesignerState.settings.reverbMix = this.value / 100; if (ampDesignerState.nodes && ampDesignerState.nodes.reverb) ampDesignerState.nodes.reverb.wetGain.gain.value = this.value / 100">
      </div>
    </div>
  `;
}

/**
 * Impulso sintético para la reverb del amplificador: ruido con caída exponencial
 * (~0,8 s), suficiente como "sala" corta sin cargar ningún asset.
 */
function makeAmpReverbImpulse(context) {
  const durationSeconds = 0.8;
  const sampleFrames = Math.max(1, Math.floor(context.sampleRate * durationSeconds));
  const impulseBuffer = context.createBuffer(2, sampleFrames, context.sampleRate);
  for (let channelIndex = 0; channelIndex < 2; channelIndex++) {
    const channelData = impulseBuffer.getChannelData(channelIndex);
    for (let frameIndex = 0; frameIndex < sampleFrames; frameIndex++) {
      const decay = Math.pow(1 - frameIndex / sampleFrames, 2.4);
      channelData[frameIndex] = (Math.random() * 2 - 1) * decay;
    }
  }
  return impulseBuffer;
}

/**
 * Actualiza el display de un knob
 */
function updateAmpKnobDisplay(input) {
  const valueSpan = input.parentElement.querySelector(".knob-value");
  if (valueSpan) {
    valueSpan.textContent = `${input.value}%`;
  }
}

// ============================================================================
// === FIN AMP DESIGNER ===
// ============================================================================

  // ============================================================================
  // === STUBS/FUNCIONES FALTANTES ===
  // ============================================================================

  function openAmpDesigner() {
    ampDesignerState.active = true;
    const panel = document.getElementById('ampDesignerPanel');
    if (panel) panel.style.display = 'block';
    if (typeof renderAmpDesignerContent === 'function') renderAmpDesignerContent();
    devLog("AmpDesigner", " Panel abierto");
  }

  // ============================================================================
  // === FUNCIONES FALTANTES ===
  // ============================================================================

  function renderAmpDesignerContent() {
    const container = document.getElementById('ampDesignerContent');
    if (!container) return;
    container.innerHTML = `
      <div class="amp-controls">
        <label>Amp Model: <select id="ampModelSelect" onchange="setAmpModel(this.value)">
          <option value="clean">Clean</option>
          <option value="crunch">Crunch</option>
          <option value="highgain">High Gain</option>
        </select></label>
        <label>Cabinet: <select id="cabinetSelect" onchange="setCabinetModel(this.value)">
          <option value="1x12">1x12</option>
          <option value="2x12">2x12</option>
          <option value="4x12">4x12</option>
        </select></label>
      </div>
    `;
  }

  function setAmpModel(model) {
    if (ampDesignerState) {
      ampDesignerState.currentAmp = model;
      devLog("AmpDesigner", ` Amp model: ${model}`);
    }
  }

  function setCabinetModel(cabinet) {
    if (ampDesignerState) {
      ampDesignerState.currentCabinet = cabinet;
      devLog("AmpDesigner", ` Cabinet: ${cabinet}`);
    }
  }

  // initAmpDesigner real definido arriba (llama a renderAmpDesignerPanel).
  // El stub que vivía aquí lo pisaba por hoisting (misma IIFE) y dejaba el panel vacío.

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  window.ampDesignerState = ampDesignerState;
  window.openAmpDesigner = openAmpDesigner;
  window.renderAmpDesignerContent = renderAmpDesignerContent;
  window.setAmpModel = setAmpModel;
  window.setCabinetModel = setCabinetModel;
  window.initAmpDesigner = initAmpDesigner;

  console.log('[AmpDesigner] Subsistema cargado (6 funciones/estados exportados)');

})();
