/**
 * ============================================================================
 * PEDALBOARD SUBSYSTEM
 * Simulador de pedales de efectos para guitarra
 * ============================================================================
 *
 * Exporta:
 * - pedalboardState, PEDAL_TYPES
 * - openPedalboard, renderPedalboardContent
 * - addPedal, removePedal, reorderPedals
 */

(function() {
  'use strict';

// === FASE 12: PEDALBOARD ===
// ============================================================================


/**
 * Estado del Pedalboard
 */
const pedalboardState = {
  pedals: [], // Array de pedales activos en orden
  bypassAll: false,
  nextPedalId: 1,
};

/**
 * Inicializa el Pedalboard
 */
function initPedalboard() {
  renderPedalboard();
  devLog("Pedalboard"," Sistema inicializado");
}

/**
 * Añade un pedal al pedalboard
 * @param {string} type - Tipo de pedal
 */
function addPedal(type) {
  const pedalDef = PEDAL_TYPES[type];
  if (!pedalDef) return;

  const pedal = {
    id: `pedal_${pedalboardState.nextPedalId++}`,
    type: type,
    name: pedalDef.name,
    enabled: true,
    params: { ...pedalDef.params },
  };

  pedalboardState.pedals.push(pedal);
  renderPedalboard();
  console.log(`[Pedalboard] Pedal añadido: ${pedal.name}`);
}

/**
 * Elimina un pedal del pedalboard
 * @param {string} pedalId
 */
function removePedal(pedalId) {
  const index = pedalboardState.pedals.findIndex((p) => p.id === pedalId);
  if (index !== -1) {
    pedalboardState.pedals.splice(index, 1);
    renderPedalboard();
  }
}

/**
 * Mueve un pedal en el orden del pedalboard
 * @param {string} pedalId
 * @param {number} direction - -1 para izquierda, 1 para derecha
 */
function movePedal(pedalId, direction) {
  const index = pedalboardState.pedals.findIndex((p) => p.id === pedalId);
  if (index === -1) return;

  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= pedalboardState.pedals.length) return;

  const [pedal] = pedalboardState.pedals.splice(index, 1);
  pedalboardState.pedals.splice(newIndex, 0, pedal);
  renderPedalboard();
}

/**
 * Toggle bypass de un pedal
 * @param {string} pedalId
 */
function togglePedalBypass(pedalId) {
  const pedal = pedalboardState.pedals.find((p) => p.id === pedalId);
  if (pedal) {
    pedal.enabled = !pedal.enabled;
    renderPedalboard();
  }
}

/**
 * Actualiza un parámetro de pedal
 * @param {string} pedalId
 * @param {string} param
 * @param {number} value
 */
function updatePedalParam(pedalId, param, value) {
  const pedal = pedalboardState.pedals.find((p) => p.id === pedalId);
  if (pedal && pedal.params.hasOwnProperty(param)) {
    pedal.params[param] = value;
  }
}

/**
 * Crea la cadena de procesamiento del pedalboard
 * @param {AudioContext} audioContext
 * @returns {Object}
 */
function createPedalboardChain(audioContext) {
  if (pedalboardState.pedals.length === 0 || pedalboardState.bypassAll) {
    return null;
  }

  let firstNode = null;
  let lastNode = null;

  pedalboardState.pedals.forEach((pedal) => {
    if (!pedal.enabled) return;

    const nodes = createPedalNodes(audioContext, pedal);
    if (!nodes) return;

    if (!firstNode) {
      firstNode = nodes.input;
    }
    if (lastNode) {
      lastNode.connect(nodes.input);
    }
    lastNode = nodes.output;
  });

  return firstNode && lastNode ? { input: firstNode, output: lastNode } : null;
}

/**
 * Crea los nodos de audio para un pedal específico
 * @param {AudioContext} audioContext
 * @param {Object} pedal
 * @returns {Object}
 */
function createPedalNodes(audioContext, pedal) {
  switch (pedal.type) {
    case "distortion":
    case "overdrive":
    case "fuzz":
      return createDistortionPedal(audioContext, pedal);
    case "chorus":
    case "flanger":
      return createModulationPedal(audioContext, pedal);
    case "delay":
      return createDelayPedal(audioContext, pedal);
    case "reverb":
      return createReverbPedal(audioContext, pedal);
    case "compressor":
      return createCompressorPedal(audioContext, pedal);
    case "wah":
      return createWahPedal(audioContext, pedal);
    default:
      return null;
  }
}

/**
 * Crea un pedal de distorsión
 */
function createDistortionPedal(audioContext, pedal) {
  const input = audioContext.createGain();
  const distortion = audioContext.createWaveShaper();
  const tone = audioContext.createBiquadFilter();
  const output = audioContext.createGain();

  // ?? (no ||) para no pisar un 0 deliberado del knob: la UI escribe value/100,
  // así que 0 es un ajuste real (drive a fondo bajo / tono oscuro / pedal mudo).
  const driveValue = pedal.params.drive ?? pedal.params.gain ?? pedal.params.fuzz ?? 0.5;
  distortion.curve = makeDistortionCurve(driveValue * 150);
  distortion.oversample = "4x";

  tone.type = "lowpass";
  tone.frequency.value = 2000 + (pedal.params.tone ?? 0.5) * 6000;

  output.gain.value = pedal.params.level ?? pedal.params.volume ?? 0.7;

  input.connect(distortion);
  distortion.connect(tone);
  tone.connect(output);

  return { input, output };
}

/**
 * Crea un pedal de modulación (chorus/flanger)
 */
function createModulationPedal(audioContext, pedal) {
  const input = audioContext.createGain();
  const delay = audioContext.createDelay();
  const lfo = audioContext.createOscillator();
  const lfoGain = audioContext.createGain();
  const wet = audioContext.createGain();
  const dry = audioContext.createGain();
  const output = audioContext.createGain();

  const baseDelay = pedal.type === "chorus" ? 0.02 : 0.005;
  delay.delayTime.value = baseDelay;

  lfo.frequency.value = (pedal.params.rate ?? 0.5) * 5;
  lfoGain.gain.value = (pedal.params.depth ?? 0.5) * baseDelay;

  wet.gain.value = pedal.params.mix ?? 0.5;
  dry.gain.value = 1 - (pedal.params.mix ?? 0.5);

  lfo.connect(lfoGain);
  lfoGain.connect(delay.delayTime);
  lfo.start();

  input.connect(dry);
  input.connect(delay);
  delay.connect(wet);
  dry.connect(output);
  wet.connect(output);

  return { input, output };
}

/**
 * Crea un pedal de delay
 */
function createDelayPedal(audioContext, pedal) {
  const input = audioContext.createGain();
  const delay = audioContext.createDelay(2);
  const feedback = audioContext.createGain();
  const wet = audioContext.createGain();
  const dry = audioContext.createGain();
  const output = audioContext.createGain();

  delay.delayTime.value = (pedal.params.time ?? 0.4) * 1.5;
  feedback.gain.value = pedal.params.feedback ?? 0.4;
  wet.gain.value = pedal.params.mix ?? 0.5;
  dry.gain.value = 1 - (pedal.params.mix ?? 0.5);

  input.connect(dry);
  input.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  dry.connect(output);
  wet.connect(output);

  return { input, output };
}

/**
 * Crea un pedal de reverb
 */
function createReverbPedal(audioContext, pedal) {
  const input = audioContext.createGain();
  const convolver = audioContext.createConvolver();
  const wet = audioContext.createGain();
  const dry = audioContext.createGain();
  const output = audioContext.createGain();

  // Generar impulse response sintético
  const decay = (pedal.params.decay ?? 0.5) * 3;
  const sampleRate = audioContext.sampleRate;
  // Mínimo 1 muestra: con decay=0 (knob a fondo) createBuffer(2, 0, …) lanzaría.
  const length = Math.max(1, Math.floor(sampleRate * decay));
  const impulse = audioContext.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, pedal.params.damping ?? 0.5);
    }
  }

  convolver.buffer = impulse;
  wet.gain.value = pedal.params.mix ?? 0.4;
  dry.gain.value = 1 - (pedal.params.mix ?? 0.4);

  input.connect(dry);
  input.connect(convolver);
  convolver.connect(wet);
  dry.connect(output);
  wet.connect(output);

  return { input, output };
}

/**
 * Crea un pedal compresor
 */
function createCompressorPedal(audioContext, pedal) {
  const input = audioContext.createGain();
  const compressor = audioContext.createDynamicsCompressor();
  const output = audioContext.createGain();

  compressor.threshold.value = -50 + (pedal.params.threshold ?? 0.5) * 50;
  compressor.ratio.value = 1 + (pedal.params.ratio ?? 0.5) * 19;
  compressor.attack.value = (pedal.params.attack ?? 0.3) * 0.1;
  compressor.release.value = (pedal.params.release ?? 0.5) * 0.5;

  input.connect(compressor);
  compressor.connect(output);

  return { input, output };
}

/**
 * Crea un pedal wah
 */
function createWahPedal(audioContext, pedal) {
  const input = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const output = audioContext.createGain();

  filter.type = "bandpass";
  filter.frequency.value = 200 + (pedal.params.frequency ?? 0.5) * 2000;
  filter.Q.value = 5 + (pedal.params.resonance ?? 0.6) * 20;

  // Auto-wah con LFO
  if (pedal.params.auto) {
    const lfo = audioContext.createOscillator();
    const lfoGain = audioContext.createGain();

    lfo.frequency.value = (pedal.params.rate ?? 0.5) * 5;
    lfoGain.gain.value = 1000;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
  }

  input.connect(filter);
  filter.connect(output);

  return { input, output };
}

/**
 * Renderiza el pedalboard
 */
function renderPedalboard() {
  const container = document.getElementById("pedalboardContent");
  if (!container) return;

  const availablePedals = Object.keys(PEDAL_TYPES);

  container.innerHTML = `
    <div class="pedalboard-header">
      <select class="add-pedal-select" onchange="if(this.value) { addPedal(this.value); this.value=''; }">
        <option value="">+ Añadir pedal...</option>
        ${availablePedals.map((type) => `<option value="${type}">${PEDAL_TYPES[type].icon} ${PEDAL_TYPES[type].name}</option>`).join("")}
      </select>
      <label>
        <input type="checkbox" ${pedalboardState.bypassAll ? "checked" : ""}
               onchange="pedalboardState.bypassAll = this.checked; renderPedalboard()">
        Bypass All
      </label>
    </div>
    <div class="pedalboard-chain ${pedalboardState.bypassAll ? "bypassed" : ""}">
      ${
        pedalboardState.pedals.length === 0
          ? '<div class="no-pedals">Arrastra pedales aquí</div>'
          : pedalboardState.pedals.map((pedal, index) => renderPedal(pedal, index)).join('<div class="pedal-connector">→</div>')
      }
    </div>
  `;
}

/**
 * Renderiza un pedal individual
 */
function renderPedal(pedal, index) {
  const def = PEDAL_TYPES[pedal.type];

  return `
    <div class="pedal ${pedal.enabled ? "enabled" : "bypassed"}"
         style="--pedal-color: ${def.color}"
         data-pedal-id="${pedal.id}">
      <div class="pedal-header">
        <span class="pedal-icon">${def.icon}</span>
        <span class="pedal-name">${def.name}</span>
        <button class="pedal-remove" onclick="removePedal('${pedal.id}')">×</button>
      </div>
      <div class="pedal-controls">
        ${Object.entries(pedal.params)
          .filter(([key, value]) => typeof value === "number")
          .map(
            ([key, value]) => `
          <div class="pedal-knob">
            <input type="range" min="0" max="100" value="${Math.round(value * 100)}"
                   oninput="updatePedalParam('${pedal.id}', '${key}', this.value / 100)">
            <label>${key}</label>
          </div>
        `
          )
          .join("")}
      </div>
      <div class="pedal-footer">
        <button class="pedal-move" onclick="movePedal('${pedal.id}', -1)" ${index === 0 ? "disabled" : ""}>◀</button>
        <button class="pedal-bypass ${pedal.enabled ? "on" : "off"}"
                onclick="togglePedalBypass('${pedal.id}')">
          ${pedal.enabled ? "ON" : "OFF"}
        </button>
        <button class="pedal-move" onclick="movePedal('${pedal.id}', 1)"
                ${index === pedalboardState.pedals.length - 1 ? "disabled" : ""}>▶</button>
      </div>
    </div>
  `;
}

// ============================================================================
// === FIN PEDALBOARD ===

  // ============================================================================
  // === STUBS/DEFINICIONES FALTANTES ===
  // ============================================================================

  // Tipos de pedales disponibles
  const PEDAL_TYPES = {
    'overdrive': { name: 'Overdrive', category: 'distortion', icon: '🔥' },
    'distortion': { name: 'Distortion', category: 'distortion', icon: '⚡' },
    'fuzz': { name: 'Fuzz', category: 'distortion', icon: '🌀' },
    'chorus': { name: 'Chorus', category: 'modulation', icon: '🌊' },
    'flanger': { name: 'Flanger', category: 'modulation', icon: '✨' },
    'phaser': { name: 'Phaser', category: 'modulation', icon: '🔮' },
    'delay': { name: 'Delay', category: 'time', icon: '🔁' },
    'reverb': { name: 'Reverb', category: 'time', icon: '🏔️' },
    'compressor': { name: 'Compressor', category: 'dynamics', icon: '📊' },
    'eq': { name: 'EQ', category: 'filter', icon: '📈' },
    'wah': { name: 'Wah', category: 'filter', icon: '👄' },
    'tremolo': { name: 'Tremolo', category: 'modulation', icon: '〰️' }
  };

  // ============================================================================
  // === FUNCIONES FALTANTES ===
  // ============================================================================

  function openPedalboard() {
    pedalboardState.active = true;
    const panel = document.getElementById('pedalboardPanel');
    if (panel) panel.style.display = 'block';
    renderPedalboardContent();
    devLog("Pedalboard", " Panel abierto");
  }

  function renderPedalboardContent() {
    const container = document.getElementById('pedalboardContent');
    if (!container) return;
    const pedals = pedalboardState.pedals || [];
    container.innerHTML = pedals.map((pedal, idx) => `
      <div class="pedal-item" data-pedal-idx="${idx}">
        <span class="pedal-icon">${PEDAL_TYPES[pedal.type]?.icon || '🎸'}</span>
        <span class="pedal-name">${PEDAL_TYPES[pedal.type]?.name || pedal.type}</span>
        <button class="pedal-remove" onclick="removePedal(${idx})">×</button>
      </div>
    `).join('') || '<p class="hint">Sin pedales</p>';
  }

  // addPedal / removePedal reales definidos ARRIBA (crean el pedal completo {id,type,name,
  // enabled,params} y usan renderPedalboard, el render dominante: openPedalboard/init lo
  // llaman). Estos stubs creaban {type,settings} y usaban renderPedalboardContent → pisaban
  // por hoisting con un modelo de pedal incompleto. Eliminados.

  function reorderPedals(fromIndex, toIndex) {
    if (!pedalboardState.pedals) return;
    const [pedal] = pedalboardState.pedals.splice(fromIndex, 1);
    pedalboardState.pedals.splice(toIndex, 0, pedal);
    renderPedalboardContent();
  }

  // initPedalboard real definido arriba (llama a renderPedalboard).
  // El stub que vivía aquí lo pisaba por hoisting (misma IIFE) y dejaba el panel vacío.

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  window.pedalboardState = pedalboardState;
  window.PEDAL_TYPES = PEDAL_TYPES;
  window.openPedalboard = openPedalboard;
  window.renderPedalboardContent = renderPedalboardContent;
  window.addPedal = addPedal;
  window.removePedal = removePedal;
  window.reorderPedals = reorderPedals;
  window.initPedalboard = initPedalboard;

  console.log('[Pedalboard] Subsistema cargado (8 funciones/estados exportados)');

})();
