/**
 * ============================================================================
 * GARAGEBAND FEATURES SUBSYSTEM
 * Alchemy Synth, Live Loops, Arpeggiator, Flex Pitch, Instrument Browser
 * ============================================================================
 *
 * Exporta:
 * - alchemyState, openAlchemySynth, updateAlchemyTransformPad
 * - liveLoopsState, openLiveLoops, exportLiveLoopsToArrangement
 * - arpeggiatorState, openArpeggiator
 * - openFlexPitch
 * - openInstrumentBrowser
 */

(function() {
  'use strict';


/**
 * Estado del Alchemy Synth
 */
const alchemyState = {
  currentPreset: "Warm Pad",
  engine: "analog",
  transformPad: { x: 0.5, y: 0.5 },
  sources: [
    { type: "analog", volume: 0.8, pan: 0 },
    { type: "fm", volume: 0.5, pan: -0.3 },
    { type: "granular", volume: 0.3, pan: 0.3 },
    { type: "spectral", volume: 0.4, pan: 0 }
  ],
  filter: { cutoff: 8000, resonance: 0.3, type: "lowpass" },
  envelope: { attack: 0.1, decay: 0.3, sustain: 0.7, release: 0.5 },
  lfo: { rate: 2, depth: 0.3, shape: "sine", target: "filter" },
  effects: { reverb: 0.3, delay: 0.2, chorus: 0.1 }
};

/**
 * Abre el panel de Alchemy Synth
 */
function openAlchemySynth(trackId = null) {
  const existingModal = document.getElementById('alchemyModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'alchemyModal';
  modal.className = 'pattern-editor-modal glass';
  modal.style.width = '700px';
  modal.innerHTML = `
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #9B59B6 0%, #3498DB 100%);">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">🎛️ ALCHEMY SYNTH</span>
        <span class="pattern-editor-pattern-name">${alchemyState.currentPreset}</span>
      </div>
      <div class="pattern-editor-controls">
        <select id="alchemyPresetSelect" style="background: rgba(0,0,0,0.3); border: none; color: white; padding: 4px 8px; border-radius: 4px;">
          <optgroup label="Leads">${GARAGEBAND_VIRTUAL_INSTRUMENTS.alchemy.presets.leads.map(p => `<option>${p}</option>`).join('')}</optgroup>
          <optgroup label="Pads">${GARAGEBAND_VIRTUAL_INSTRUMENTS.alchemy.presets.pads.map(p => `<option>${p}</option>`).join('')}</optgroup>
          <optgroup label="Bass">${GARAGEBAND_VIRTUAL_INSTRUMENTS.alchemy.presets.bass.map(p => `<option>${p}</option>`).join('')}</optgroup>
          <optgroup label="Keys">${GARAGEBAND_VIRTUAL_INSTRUMENTS.alchemy.presets.keys.map(p => `<option>${p}</option>`).join('')}</optgroup>
        </select>
        <button class="btn btn-small alchemy-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="alchemy-content" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px;">
      <!-- Transform Pad -->
      <div class="alchemy-transform-pad" style="grid-column: span 2;">
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Transform Pad</div>
        <div id="transformPadContainer" style="position: relative; width: 100%; height: 200px; background: linear-gradient(135deg, rgba(155,89,182,0.2) 0%, rgba(52,152,219,0.2) 50%, rgba(46,204,113,0.2) 100%); border-radius: 12px; cursor: crosshair;">
          <div id="transformPadCursor" style="position: absolute; width: 24px; height: 24px; background: var(--accent); border-radius: 50%; transform: translate(-50%, -50%); left: 50%; top: 50%; box-shadow: 0 0 20px var(--accent);"></div>
          <div style="position: absolute; top: 8px; left: 8px; font-size: 0.65rem; color: var(--muted);">A</div>
          <div style="position: absolute; top: 8px; right: 8px; font-size: 0.65rem; color: var(--muted);">B</div>
          <div style="position: absolute; bottom: 8px; left: 8px; font-size: 0.65rem; color: var(--muted);">C</div>
          <div style="position: absolute; bottom: 8px; right: 8px; font-size: 0.65rem; color: var(--muted);">D</div>
        </div>
      </div>

      <!-- Sources -->
      <div class="alchemy-sources">
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Fuentes de Síntesis</div>
        ${['Analog', 'FM', 'Granular', 'Spectral'].map((src, i) => `
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
            <span style="width: 60px; font-size: 0.7rem;">${src}</span>
            <input type="range" class="alchemy-source-vol" data-source="${i}" min="0" max="1" step="0.01" value="${alchemyState.sources[i].volume}" style="flex: 1;" />
          </div>
        `).join('')}
      </div>

      <!-- Filter & Envelope -->
      <div class="alchemy-filter">
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Filtro</div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div>
            <label style="font-size: 0.65rem; color: var(--muted);">Cutoff</label>
            <input type="range" id="alchemyCutoff" min="20" max="20000" value="${alchemyState.filter.cutoff}" style="width: 100%;" />
          </div>
          <div>
            <label style="font-size: 0.65rem; color: var(--muted);">Resonance</label>
            <input type="range" id="alchemyResonance" min="0" max="1" step="0.01" value="${alchemyState.filter.resonance}" style="width: 100%;" />
          </div>
        </div>

        <div style="font-size: 0.75rem; color: var(--muted); margin: 12px 0 8px;">Envolvente ADSR</div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;">
          ${['A', 'D', 'S', 'R'].map((p, i) => `
            <div style="text-align: center;">
              <input type="range" class="alchemy-adsr" data-param="${['attack','decay','sustain','release'][i]}" min="0" max="1" step="0.01" value="${Object.values(alchemyState.envelope)[i]}" style="width: 100%; transform: rotate(-90deg); height: 60px;" />
              <div style="font-size: 0.6rem; color: var(--muted);">${p}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Effects -->
      <div class="alchemy-effects" style="grid-column: span 2;">
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Efectos</div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
          ${['Reverb', 'Delay', 'Chorus'].map(fx => `
            <div>
              <label style="font-size: 0.65rem; color: var(--muted);">${fx}</label>
              <input type="range" class="alchemy-fx" data-effect="${fx.toLowerCase()}" min="0" max="1" step="0.01" value="${alchemyState.effects[fx.toLowerCase()]}" style="width: 100%;" />
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Transform Pad interaction con cleanup adecuado
  const CONTEXT_ID = 'alchemySynth';
  EventListenerManager.cleanup(CONTEXT_ID); // Limpiar listeners previos si existen

  const transformPad = modal.querySelector('#transformPadContainer');
  const cursor = modal.querySelector('#transformPadCursor');
  let cachedRect = null; // Cache del rect para evitar reflows

  const updateTransformPad = (e) => {
    if (!cachedRect) cachedRect = transformPad.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - cachedRect.left) / cachedRect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - cachedRect.top) / cachedRect.height));

    cursor.style.left = `${x * 100}%`;
    cursor.style.top = `${y * 100}%`;

    alchemyState.transformPad = { x, y };
    applyAlchemyTransform(x, y);
  };

  // Throttle para limitar a 60fps
  const throttledUpdate = rafThrottle(updateTransformPad);

  let isDragging = false;

  const handleMouseDown = (e) => {
    isDragging = true;
    cachedRect = transformPad.getBoundingClientRect(); // Actualizar cache al iniciar drag
    updateTransformPad(e);
  };

  const handleMouseMove = (e) => {
    if (isDragging) throttledUpdate(e);
  };

  const handleMouseUp = () => {
    isDragging = false;
    cachedRect = null; // Invalidar cache al soltar
  };

  // Registrar listeners con EventListenerManager para cleanup
  EventListenerManager.add(CONTEXT_ID, transformPad, 'mousedown', handleMouseDown);
  EventListenerManager.add(CONTEXT_ID, document, 'mousemove', handleMouseMove);
  EventListenerManager.add(CONTEXT_ID, document, 'mouseup', handleMouseUp);

  // Función de cleanup del modal
  const closeAlchemySynth = () => {
    EventListenerManager.cleanup(CONTEXT_ID);
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  };

  const closeBtn = modal.querySelector('.alchemy-close');
  if (closeBtn) {
    EventListenerManager.add(CONTEXT_ID, closeBtn, 'click', closeAlchemySynth);
  }

  // También limpiar si se hace click fuera del modal
  EventListenerManager.add(CONTEXT_ID, modal, 'click', (e) => {
    if (e.target === modal) closeAlchemySynth();
  });

  requestAnimationFrame(() => modal.classList.add('open'));
}

/**
 * Aplica la transformación del Transform Pad de Alchemy
 */
function applyAlchemyTransform(x, y) {
  // Morphing entre las 4 fuentes de síntesis basado en posición X/Y
  const topLeft = (1 - x) * (1 - y);
  const topRight = x * (1 - y);
  const bottomLeft = (1 - x) * y;
  const bottomRight = x * y;

  alchemyState.sources[0].volume = topLeft;
  alchemyState.sources[1].volume = topRight;
  alchemyState.sources[2].volume = bottomLeft;
  alchemyState.sources[3].volume = bottomRight;

  // Emitir evento
  if (typeof ArrangementHub !== 'undefined') {
    ArrangementHub.emit('alchemy:transform', { x, y, sources: alchemyState.sources });
  }
}

/**
 * Estado de Live Loops
 */
const liveLoopsState = {
  grid: Array(8).fill(null).map(() => Array(8).fill({ state: 'empty', clip: null })),
  currentScene: 0,
  playingCells: new Set(),
  queuedCells: new Set(),
  timeSnap: '1bar',
  recording: false,
  recordingCell: null
};

/**
 * Abre el panel de Live Loops
 */
function openLiveLoops() {
  const existingModal = document.getElementById('liveLoopsModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'liveLoopsModal';
  modal.className = 'pattern-editor-modal glass';
  modal.style.width = '800px';
  modal.innerHTML = `
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #E74C3C 0%, #9B59B6 100%);">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">🎵 LIVE LOOPS</span>
      </div>
      <div class="pattern-editor-controls">
        <select id="liveLoopsTimeSnap" style="background: rgba(0,0,0,0.3); border: none; color: white; padding: 4px 8px; border-radius: 4px;">
          ${LIVE_LOOPS_CONFIG.timeSnap.map(snap => `<option value="${snap}" ${snap === liveLoopsState.timeSnap ? 'selected' : ''}>${snap}</option>`).join('')}
        </select>
        <button class="btn btn-small live-loops-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="live-loops-content" style="padding: 16px;">
      <!-- Scene triggers (columnas) -->
      <div class="scene-triggers" style="display: flex; gap: 4px; margin-bottom: 8px; padding-left: 100px;">
        ${Array(8).fill(0).map((_, i) => `
          <button class="scene-trigger" data-scene="${i}"
                  style="width: 70px; height: 30px; background: ${LIVE_LOOPS_CONFIG.sceneColors[i]}; border: none; border-radius: 4px; cursor: pointer; color: white; font-weight: bold;">
            ▶ ${i + 1}
          </button>
        `).join('')}
      </div>

      <!-- Grid de celdas -->
      <div class="live-loops-grid" style="display: grid; grid-template-columns: 100px repeat(8, 70px); gap: 4px;">
        ${arrangementState.tracks.slice(0, 8).map((track, row) => `
          <div class="track-label" style="display: flex; align-items: center; padding: 0 8px; background: rgba(255,255,255,0.05); border-radius: 4px; font-size: 0.75rem;">
            ${track.name}
          </div>
          ${Array(8).fill(0).map((_, col) => `
            <div class="live-loop-cell" data-row="${row}" data-col="${col}"
                 style="width: 70px; height: 50px; background: rgba(255,255,255,0.05); border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.15s, border-color 0.15s;">
              <span style="font-size: 1.5rem; opacity: 0.3;">+</span>
            </div>
          `).join('')}
        `).join('')}
      </div>

      <!-- Recording Controls -->
      <div class="live-loops-recording" style="margin-top: 12px; padding: 12px; background: rgba(231,76,60,0.1); border-radius: 8px; display: flex; gap: 12px; align-items: center; justify-content: center;">
        <button id="liveLoopsRecordBtn" class="btn btn-small" style="background: ${liveLoopsState.recording ? '#E74C3C' : 'rgba(255,255,255,0.1)'};">
          ${liveLoopsState.recording ? '⏹ Stop Recording' : '⏺ Record Session'}
        </button>
        <button id="liveLoopsToArrangementBtn" class="btn btn-small" style="background: rgba(46,204,113,0.3);">
          📤 Export to Arrangement
        </button>
        <span id="liveLoopsRecordTime" style="font-size: 0.75rem; color: var(--muted);">
          ${liveLoopsState.recording ? 'Recording...' : 'Ready'}
        </span>
      </div>

      <!-- Remix FX -->
      <div class="remix-fx-bar" style="margin-top: 12px; padding: 12px; background: rgba(0,0,0,0.3); border-radius: 8px;">
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Remix FX</div>
        <div style="display: flex; gap: 8px; justify-content: center; flex-wrap: wrap;">
          ${Object.entries(REMIX_FX_CONFIG.effects).map(([key, fx]) => `
            <button class="remix-fx-btn" data-fx="${key}"
                    style="padding: 8px 12px; background: rgba(255,255,255,0.1); border: none; border-radius: 6px; cursor: pointer; color: var(--text); min-width: 80px;">
              ${fx.icon} ${fx.name}
            </button>
          `).join('')}
        </div>
        <!-- Remix FX XY Pad -->
        <div id="remixFXPad" style="margin-top: 12px; height: 100px; background: linear-gradient(135deg, rgba(231,76,60,0.2) 0%, rgba(155,89,182,0.2) 100%); border-radius: 8px; position: relative; cursor: crosshair; display: none;">
          <div id="remixFXCursor" style="position: absolute; width: 20px; height: 20px; background: var(--accent); border-radius: 50%; transform: translate(-50%, -50%); left: 50%; top: 50%; pointer-events: none;"></div>
          <div style="position: absolute; bottom: 4px; left: 8px; font-size: 0.6rem; color: var(--muted);">X: Parameter 1</div>
          <div style="position: absolute; bottom: 4px; right: 8px; font-size: 0.6rem; color: var(--muted);">Y: Parameter 2</div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Contexto para EventListenerManager
  const LIVE_LOOPS_CONTEXT = 'liveLoops';
  EventListenerManager.cleanup(LIVE_LOOPS_CONTEXT); // Limpiar previos

  // Event listeners para celdas (usando EventListenerManager)
  modal.querySelectorAll('.live-loop-cell').forEach(cell => {
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, cell, 'click', () => {
      const row = parseInt(cell.dataset.row, 10);
      const col = parseInt(cell.dataset.col, 10);
      toggleLiveLoopCell(row, col, cell);
    });
  });

  // Event listeners para scenes
  modal.querySelectorAll('.scene-trigger').forEach(btn => {
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, btn, 'click', () => {
      const scene = parseInt(btn.dataset.scene, 10);
      launchLiveLoopsScene(scene);
    });
  });

  // Event listeners para Remix FX
  modal.querySelectorAll('.remix-fx-btn').forEach(btn => {
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, btn, 'click', () => {
      const fx = btn.dataset.fx;
      toggleRemixFX(fx, btn, modal);
    });
  });

  const remixFXPad = modal.querySelector('#remixFXPad');
  const remixFXCursor = modal.querySelector('#remixFXCursor');
  let remixFXDragging = false;
  let cachedPadRect = null;

  if (remixFXPad) {
    const handlePadMouseDown = (e) => {
      remixFXDragging = true;
      cachedPadRect = remixFXPad.getBoundingClientRect();
      updateRemixFXPad(e, remixFXPad, remixFXCursor);
    };

    const handlePadMouseMove = rafThrottle((e) => {
      if (remixFXDragging) updateRemixFXPad(e, remixFXPad, remixFXCursor);
    });

    const handlePadMouseUp = () => {
      remixFXDragging = false;
      cachedPadRect = null;
    };

    EventListenerManager.add(LIVE_LOOPS_CONTEXT, remixFXPad, 'mousedown', handlePadMouseDown);
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, remixFXPad, 'mousemove', handlePadMouseMove);
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, remixFXPad, 'mouseup', handlePadMouseUp);
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, remixFXPad, 'mouseleave', handlePadMouseUp);
  }

  // Record Session button
  const recordBtn = modal.querySelector('#liveLoopsRecordBtn');
  if (recordBtn) {
    const handleRecord = () => toggleLiveLoopsRecording(modal);
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, recordBtn, 'click', handleRecord);
  }

  // Export to Arrangement button
  const exportBtn = modal.querySelector('#liveLoopsToArrangementBtn');
  if (exportBtn) {
    const handleExport = () => exportLiveLoopsToArrangement();
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, exportBtn, 'click', handleExport);
  }

  // Función de cleanup del modal
  const closeLiveLoops = () => {
    EventListenerManager.cleanup(LIVE_LOOPS_CONTEXT);
    if (liveLoopsState.recording) {
      toggleLiveLoopsRecording(modal);
    }
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  };

  const closeBtn = modal.querySelector('.live-loops-close');
  if (closeBtn) {
    EventListenerManager.add(LIVE_LOOPS_CONTEXT, closeBtn, 'click', closeLiveLoops);
  }

  requestAnimationFrame(() => modal.classList.add('open'));
}

/**
 * Toggle una celda de Live Loops
 */
function toggleLiveLoopCell(row, col, cellElement) {
  const cellState = liveLoopsState.grid[row][col];

  if (cellState.state === 'empty') {
    // Crear nuevo clip
    cellElement.style.background = LIVE_LOOPS_CONFIG.sceneColors[col];
    cellElement.innerHTML = '<span style="font-size: 0.8rem;">▶</span>';
    liveLoopsState.grid[row][col] = { state: 'loaded', clip: { row, col } };
  } else if (cellState.state === 'loaded') {
    // Reproducir
    cellElement.style.boxShadow = '0 0 15px ' + LIVE_LOOPS_CONFIG.sceneColors[col];
    liveLoopsState.grid[row][col].state = 'playing';
    liveLoopsState.playingCells.add(`${row}-${col}`);
    showToast(`Playing cell ${row + 1}-${col + 1}`, { severity: 'info' });
  } else if (cellState.state === 'playing') {
    // Detener
    cellElement.style.boxShadow = 'none';
    liveLoopsState.grid[row][col].state = 'loaded';
    liveLoopsState.playingCells.delete(`${row}-${col}`);
  }
}

/**
 * Lanza una escena completa de Live Loops
 */
function launchLiveLoopsScene(sceneIndex) {
  showToast(`Launching Scene ${sceneIndex + 1}`, { severity: 'success' });
  liveLoopsState.currentScene = sceneIndex;

  // Detener celdas actuales y lanzar las de la nueva escena
  liveLoopsState.playingCells.clear();

  for (let row = 0; row < 8; row++) {
    if (liveLoopsState.grid[row][sceneIndex].state !== 'empty') {
      liveLoopsState.grid[row][sceneIndex].state = 'playing';
      liveLoopsState.playingCells.add(`${row}-${sceneIndex}`);
    }
  }
}

/**
 * Toggle efecto Remix FX
 */
function toggleRemixFX(fxName, btnElement, modal = null) {
  const isActive = btnElement.classList.toggle('active');

  if (isActive) {
    btnElement.style.background = 'var(--accent)';
    btnElement.style.color = 'var(--bg)';
    showToast(`${REMIX_FX_CONFIG.effects[fxName].name} ON`, { severity: 'info' });
  } else {
    btnElement.style.background = 'rgba(255,255,255,0.1)';
    btnElement.style.color = 'var(--text)';
  }

  // Emitir evento
  if (typeof ArrangementHub !== 'undefined') {
    ArrangementHub.emit('remixfx:toggle', { effect: fxName, active: isActive });
  }

  // Mostrar/ocultar XY pad para efectos tipo XY
  const fxConfig = REMIX_FX_CONFIG.effects[fxName];
  const xyPad = document.getElementById('remixFXPad');
  if (xyPad && fxConfig.type === 'xy') {
    xyPad.style.display = isActive ? 'block' : 'none';
    if (isActive) {
      remixFXState.activeEffect = fxName;
      initRemixFXAudio(fxName);
    } else {
      stopRemixFXAudio(fxName);
    }
  }
}

/**
 * Estado global de Remix FX para procesamiento de audio
 */
const remixFXState = {
  activeEffect: null,
  nodes: {},           // Nodos de audio por efecto
  params: { x: 0.5, y: 0.5 },
  recording: false,
  recordingData: [],   // Datos de automatización grabados
  insertedChainNode: null  // nodo de efecto injertado en el master chain
};

/**
 * Actualiza el pad XY de Remix FX
 */
function updateRemixFXPad(event, pad, cursor) {
  const rect = pad.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));

  cursor.style.left = `${x * 100}%`;
  cursor.style.top = `${y * 100}%`;

  remixFXState.params = { x, y };
  applyRemixFXParams(remixFXState.activeEffect, x, y);
}

/**
 * Entrada del master chain (limitador/ceiling/presence/air/safety-clip/medidores).
 * Topología real: masterBus.connect(highpass) (app.js:2408), highpass expuesto como
 * window.masterHighpassNode.
 * @returns {AudioNode|null}
 */
function getMasterChainInputNode() {
  return (typeof window !== 'undefined' && window.masterHighpassNode) || null;
}

/**
 * Inserta un efecto ENTRE masterBus y el master chain: masterBus → efecto →
 * highpass → resto → salida. Usa disconnect ESPECÍFICO del chainInput para no
 * romper el medidor paralelo (saturationAnalyserMaster). Si no existe el
 * chainInput, NO toca el routing (fallback conservador).
 * @param {AudioNode} effectNode
 * @returns {boolean}
 */
function insertEffectInMasterChainGB(effectNode) {
  const chainInput = getMasterChainInputNode();
  if (!masterBus || !effectNode) return false;
  if (!chainInput) {
    console.warn('[RemixFX/GB] window.masterHighpassNode no disponible; ' +
      'NO se inserta el efecto para no romper el master chain.');
    return false;
  }
  try {
    masterBus.disconnect(chainInput);
  } catch (e) { /* arista inexistente: el connect siguiente la crea */ }
  masterBus.connect(effectNode);
  effectNode.connect(chainInput);
  remixFXState.insertedChainNode = effectNode;
  return true;
}

/**
 * Restaura masterBus → highpass retirando el efecto injertado.
 * @param {AudioNode} effectNode
 */
function removeEffectFromMasterChainGB(effectNode) {
  const chainInput = getMasterChainInputNode();
  if (!masterBus || !chainInput) return;
  if (effectNode) {
    try { masterBus.disconnect(effectNode); } catch (e) { /* ya desconectado */ }
    try { effectNode.disconnect(); } catch (e) { /* ya desconectado */ }
  }
  try { masterBus.connect(chainInput); } catch (e) { window.RedDeFallos?.anotar(e, 'garageband-features-subsystem.js · removeEffectFromMasterChainGB'); /* ya conectado */ }
  if (remixFXState.insertedChainNode === effectNode) {
    remixFXState.insertedChainNode = null;
  }
}

/**
 * Inicializa el procesamiento de audio para un efecto Remix FX
 */
function initRemixFXAudio(fxName) {
  if (!audioCtx) return;

  const fxConfig = REMIX_FX_CONFIG.effects[fxName];

  switch(fxName) {
    case 'filter':
      // Crear filtro paso alto/bajo controlable
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 8000;
      filter.Q.value = 5;
      remixFXState.nodes.filter = filter;
      // Insertar en el master chain (NO directo a destination): conserva limitador/medidores.
      insertEffectInMasterChainGB(filter);
      break;

    case 'downsample':
      // Crear bitcrusher usando WaveShaperNode
      const crusher = audioCtx.createWaveShaper();
      const bitDepth = 8;
      const samples = 44100;
      const curve = new Float32Array(samples);
      const step = Math.pow(0.5, bitDepth);
      for (let i = 0; i < samples; i++) {
        const x = (i * 2) / samples - 1;
        curve[i] = Math.round(x / step) * step;
      }
      crusher.curve = curve;
      crusher.oversample = 'none';
      remixFXState.nodes.downsample = crusher;
      insertEffectInMasterChainGB(crusher);
      break;

    case 'gater':
      // Crear gate rítmico usando GainNode
      const gater = audioCtx.createGain();
      gater.gain.value = 1;
      remixFXState.nodes.gater = gater;
      remixFXState.nodes.gaterInterval = TimerRegistry.setInterval(() => {
        const division = 1/8; // Default 1/8 note
        const beatTime = 60 / state.bpm * division;
        gater.gain.setValueAtTime(1, audioCtx.currentTime);
        gater.gain.setValueAtTime(0, audioCtx.currentTime + beatTime * 0.5);
      }, (60 / state.bpm / 4) * 1000, "effects");
      insertEffectInMasterChainGB(gater);
      break;

    case 'repeater':
      // Delay feedback para repetición
      const delay = audioCtx.createDelay(2);
      const feedback = audioCtx.createGain();
      delay.delayTime.value = 60 / (Math.max(20, Number(state.bpm) || 120)) / 4; // 1/16 note (bpm 0 → Infinity lanza)
      feedback.gain.value = 0.7;
      delay.connect(feedback);
      feedback.connect(delay);
      remixFXState.nodes.repeater = { delay, feedback };
      // Tap en paralelo: el dry sigue masterBus → highpass intacto; el wet (delay)
      // entra al master chain por el chainInput (NO a destination) para pasar por
      // el limitador/protección.
      {
        const repeaterChainInput = getMasterChainInputNode();
        if (masterBus && repeaterChainInput) {
          masterBus.connect(delay);
          delay.connect(repeaterChainInput);
        } else if (masterBus && !repeaterChainInput) {
          console.warn('[RemixFX/GB] window.masterHighpassNode no disponible; ' +
            'NO se conecta el repeater para no saltarse el master chain.');
        }
      }
      break;
  }

  showToast(`${fxConfig.name} audio processing active`, { severity: 'info' });
}

/**
 * Aplica los parámetros X/Y a un efecto Remix FX activo
 */
function applyRemixFXParams(fxName, x, y) {
  if (!remixFXState.nodes[fxName]) return;

  switch(fxName) {
    case 'filter':
      const filter = remixFXState.nodes.filter;
      // X controla frecuencia (20Hz - 20kHz logarítmico)
      const minFreq = 20;
      const maxFreq = 20000;
      filter.frequency.value = minFreq * Math.pow(maxFreq / minFreq, x);
      // Y controla resonancia (0 - 20)
      filter.Q.value = y * 20;
      // Cambiar tipo basado en posición Y
      filter.type = y < 0.5 ? 'lowpass' : 'highpass';
      break;

    case 'downsample':
      // Recalcular curva basada en X (bit depth)
      const crusher = remixFXState.nodes.downsample;
      const bitDepth = Math.floor(1 + x * 15); // 1-16 bits
      const step = Math.pow(0.5, bitDepth);
      const curve = new Float32Array(44100);
      for (let i = 0; i < 44100; i++) {
        const val = (i * 2) / 44100 - 1;
        curve[i] = Math.round(val / step) * step;
      }
      crusher.curve = curve;
      break;

    case 'repeater':
      const { delay, feedback } = remixFXState.nodes.repeater;
      // X controla tiempo de delay (1/32 a 1/2 note)
      const divisions = [1/32, 1/16, 1/8, 1/4, 1/2];
      const divIndex = Math.floor(x * (divisions.length - 1));
      delay.delayTime.value = 60 / (Math.max(20, Number(state.bpm) || 120)) * divisions[divIndex];
      // Y controla feedback
      feedback.gain.value = y * 0.9;
      break;
  }
}

/**
 * Detiene el procesamiento de audio de un efecto Remix FX
 */
function stopRemixFXAudio(fxName) {
  if (remixFXState.nodes[fxName]) {
    // Limpiar intervalo si existe (usando TimerRegistry)
    if (remixFXState.nodes.gaterInterval) {
      TimerRegistry.clear(remixFXState.nodes.gaterInterval);
      delete remixFXState.nodes.gaterInterval;
    }

    // Retirar el efecto del master chain y restaurar masterBus → highpass.
    // (NO reconectar a destination: eso saltaría toda la cadena de protección.)
    const nodeEntry = remixFXState.nodes[fxName];
    const effectChainNode = fxName === 'repeater'
      ? (nodeEntry && nodeEntry.delay) || null
      : nodeEntry;
    if (effectChainNode) {
      removeEffectFromMasterChainGB(effectChainNode);
    }

    // Limpiar nodo
    delete remixFXState.nodes[fxName];
  }
  remixFXState.activeEffect = null;
}

/**
 * Estado de grabación de Live Loops
 */
const liveLoopsRecordingState = {
  startTime: null,
  events: [],      // {time, type, row, col, scene}
  duration: 0
};

/**
 * Toggle grabación de sesión Live Loops
 */
function toggleLiveLoopsRecording(modal) {
  liveLoopsState.recording = !liveLoopsState.recording;

  const recordBtn = modal.querySelector('#liveLoopsRecordBtn');
  const recordTime = modal.querySelector('#liveLoopsRecordTime');

  if (liveLoopsState.recording) {
    // Iniciar grabación
    liveLoopsRecordingState.startTime = Date.now();
    liveLoopsRecordingState.events = [];

    // Grabar estado inicial de celdas en reproducción
    liveLoopsState.playingCells.forEach(cellKey => {
      const [row, col] = cellKey.split('-').map(Number);
      liveLoopsRecordingState.events.push({
        time: 0,
        type: 'cell_start',
        row,
        col
      });
    });

    recordBtn.textContent = '⏹ Stop Recording';
    recordBtn.style.background = '#E74C3C';
    recordTime.textContent = 'Recording: 0:00';

    // Timer de actualización (usando TimerRegistry)
    liveLoopsRecordingState.timerInterval = TimerRegistry.setInterval(() => {
      const elapsed = Math.floor((Date.now() - liveLoopsRecordingState.startTime) / 1000);
      const mins = Math.floor(elapsed / 60);
      const secs = elapsed % 60;
      recordTime.textContent = `Recording: ${mins}:${secs.toString().padStart(2, '0')}`;
    }, 1000, "liveloops");

    showToast('Live Loops recording started', { severity: 'info' });

  } else {
    // Detener grabación
    TimerRegistry.clear(liveLoopsRecordingState.timerInterval);
    liveLoopsRecordingState.duration = Date.now() - liveLoopsRecordingState.startTime;

    recordBtn.textContent = '⏺ Record Session';
    recordBtn.style.background = 'rgba(255,255,255,0.1)';

    const durationSecs = Math.floor(liveLoopsRecordingState.duration / 1000);
    recordTime.textContent = `Recorded: ${Math.floor(durationSecs / 60)}:${(durationSecs % 60).toString().padStart(2, '0')}`;

    showToast(`Live Loops session recorded (${liveLoopsRecordingState.events.length} events)`, { severity: 'success' });
  }
}

/**
 * Exporta la sesión grabada de Live Loops al Arrangement lineal
 */
function exportLiveLoopsToArrangement() {
  if (liveLoopsRecordingState.events.length === 0) {
    showToast('No hay sesión grabada. Graba primero una sesión.', { severity: 'warning' });
    return;
  }

  const durationMs = liveLoopsRecordingState.duration;
  const durationBars = Math.ceil((durationMs / 1000) / (60 / state.bpm) / 4); // 4 beats per bar

  // Obtener posición actual del arrangement
  const startBar = arrangementState.currentBar || 0;

  // Procesar eventos y crear clips
  let clipsCreated = 0;
  const cellClips = new Map(); // Para rastrear clips activos por celda

  liveLoopsRecordingState.events.forEach(event => {
    const eventBar = startBar + Math.floor((event.time / 1000) / (60 / state.bpm) / 4);

    if (event.type === 'cell_start') {
      cellClips.set(`${event.row}-${event.col}`, { startBar: eventBar, row: event.row, col: event.col });
    } else if (event.type === 'cell_stop') {
      const clipInfo = cellClips.get(`${event.row}-${event.col}`);
      if (clipInfo) {
        const clipDuration = Math.max(1, eventBar - clipInfo.startBar);
        const trackId = arrangementState.tracks[event.row]?.id || TRACKS[event.row % TRACKS.length];
        const patternId = state.selectedPatternIndex?.[trackId] || 0;

        addClip(trackId, patternId, clipInfo.startBar, clipDuration);
        clipsCreated++;
        cellClips.delete(`${event.row}-${event.col}`);
      }
    } else if (event.type === 'scene_launch') {
      // Cerrar clips abiertos y abrir nuevos para la escena
      cellClips.forEach((clipInfo, key) => {
        const [row, col] = key.split('-').map(Number);
        const clipDuration = Math.max(1, eventBar - clipInfo.startBar);
        const trackId = arrangementState.tracks[row]?.id || TRACKS[row % TRACKS.length];
        const patternId = state.selectedPatternIndex?.[trackId] || 0;
        addClip(trackId, patternId, clipInfo.startBar, clipDuration);
        clipsCreated++;
      });
      cellClips.clear();

      // Abrir nuevos clips para la escena
      for (let row = 0; row < 8; row++) {
        if (liveLoopsState.grid[row][event.scene]?.state !== 'empty') {
          cellClips.set(`${row}-${event.scene}`, { startBar: eventBar, row, col: event.scene });
        }
      }
    }
  });

  // Cerrar clips que aún estén abiertos al final
  cellClips.forEach((clipInfo, key) => {
    const [row, col] = key.split('-').map(Number);
    const clipDuration = Math.max(1, durationBars);
    const trackId = arrangementState.tracks[row]?.id || TRACKS[row % TRACKS.length];
    const patternId = state.selectedPatternIndex?.[trackId] || 0;
    addClip(trackId, patternId, clipInfo.startBar, clipDuration);
    clipsCreated++;
  });

  updateArrangementUI();
  showToast(`Exportado: ${clipsCreated} clips creados en el arrangement`, { severity: 'success' });

  // Cerrar modal de Live Loops
  const modal = document.getElementById('liveLoopsModal');
  if (modal) {
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  }
}

/**
 * Estado del Arpegiador
 */
const arpeggiatorState = {
  enabled: false,
  pattern: 'up',
  rate: '1/8',
  octaves: 2,
  gate: 0.5,
  velocity: 'fixed',
  heldNotes: []
};

/**
 * Configura el arpegiador automáticamente según el género del Auto DJ
 * @param {string} genre - El género musical
 * @param {boolean} forceEnable - Forzar activación aunque el perfil diga enabled:false
 * @returns {Object} - El perfil aplicado
 */
function configureArpeggiatorForGenre(genre, forceEnable = false) {
  const normalizedGenre = String(genre || "mixed").toLowerCase().replace(/\s+/g, "");
  const profile = ARPEGGIATOR_GENRE_PROFILES[normalizedGenre] || ARPEGGIATOR_GENRE_PROFILES.mixed;

  // Aplicar configuración al estado del arpegiador UI
  arpeggiatorState.pattern = profile.pattern || "up";
  arpeggiatorState.rate = profile.rate || "1/8";
  arpeggiatorState.octaves = profile.octaves || 2;
  arpeggiatorState.gate = profile.gate || 0.5;
  arpeggiatorState.velocity = profile.velocity || "fixed";

  // Solo activar si el perfil lo indica o se fuerza
  if (forceEnable || profile.enabled) {
    arpeggiatorState.enabled = true;
  } else {
    arpeggiatorState.enabled = false;
  }

  // Sincronizar también con midiEffectsState.arpeggiator para el procesamiento MIDI
  if (typeof midiEffectsState !== "undefined" && midiEffectsState.arpeggiator) {
    midiEffectsState.arpeggiator.enabled = arpeggiatorState.enabled;
    midiEffectsState.arpeggiator.mode = profile.pattern || "up";
    midiEffectsState.arpeggiator.octaves = profile.octaves || 2;
    midiEffectsState.arpeggiator.gate = profile.gate || 0.5;
    // Convertir rate de string "1/16" a divisiones por beat
    const rateMap = { "1/4": 4, "1/8": 8, "1/8T": 12, "1/16": 16, "1/16T": 24, "1/32": 32 };
    midiEffectsState.arpeggiator.rate = rateMap[profile.rate] || 8;
  }

  // Actualizar UI si el modal está abierto
  const arpModal = document.getElementById("arpeggiatorModal");
  if (arpModal) {
    const toggleBtn = arpModal.querySelector("#arpToggle");
    if (toggleBtn) {
      toggleBtn.textContent = arpeggiatorState.enabled ? "ON" : "OFF";
      toggleBtn.style.background = arpeggiatorState.enabled ? "var(--accent)" : "";
    }
    const rateSelect = arpModal.querySelector("#arpRate");
    if (rateSelect) rateSelect.value = arpeggiatorState.rate;
    const octavesInput = arpModal.querySelector("#arpOctaves");
    if (octavesInput) octavesInput.value = arpeggiatorState.octaves;
    const gateInput = arpModal.querySelector("#arpGate");
    if (gateInput) gateInput.value = arpeggiatorState.gate;
  }

  console.debug(`[Arpeggiator] Configured for genre "${normalizedGenre}":`, {
    enabled: arpeggiatorState.enabled,
    pattern: arpeggiatorState.pattern,
    rate: arpeggiatorState.rate,
    octaves: arpeggiatorState.octaves,
  });

  return profile;
}

/**
 * Obtiene si el género actual debería usar arpegiador
 * @returns {boolean}
 */
function shouldGenreUseArpeggiator() {
  // FIX: Usar misma normalización que configureArpeggiatorForGenre (quitar espacios)
  const genre = String(state.autoComposerGenre || "mixed").toLowerCase().replace(/\s+/g, "");
  const profile = ARPEGGIATOR_GENRE_PROFILES[genre] || ARPEGGIATOR_GENRE_PROFILES.mixed;
  return Boolean(profile.enabled);
}

// Exportar para uso global
if (typeof window !== "undefined") {
  window.configureArpeggiatorForGenre = configureArpeggiatorForGenre;
  window.shouldGenreUseArpeggiator = shouldGenreUseArpeggiator;
}

/**
 * Estado del hi-hat openness por step para el género actual
 */
const hihatOpennessState = {
  pattern: new Array(16).fill(0.3),
  defaultOpenness: 0.3,
  currentGenre: "mixed"
};

/**
 * Configura el openness del hi-hat automáticamente según el género
 * @param {string} genre - El género musical
 */
function configureHihatForGenre(genre) {
  const normalizedGenre = String(genre || "mixed").toLowerCase().replace(/\s+/g, "");
  const profile = HIHAT_GENRE_PROFILES[normalizedGenre] || HIHAT_GENRE_PROFILES.mixed;

  hihatOpennessState.currentGenre = normalizedGenre;
  hihatOpennessState.defaultOpenness = profile.defaultOpenness || 0.3;

  // Generar patrón de openness por step
  const pattern = new Array(16).fill(profile.defaultOpenness);

  // Aplicar openness en steps de acento (offbeat típicamente)
  if (Array.isArray(profile.accentSteps)) {
    profile.accentSteps.forEach(step => {
      if (step >= 0 && step < 16) {
        pattern[step] = profile.offbeatOpenness || profile.defaultOpenness + 0.2;
      }
    });
  }

  hihatOpennessState.pattern = pattern;

  console.debug(`[HiHat] Configured for genre "${normalizedGenre}":`, {
    defaultOpenness: profile.defaultOpenness,
    offbeatOpenness: profile.offbeatOpenness,
    accentSteps: profile.accentSteps
  });

  return profile;
}

/**
 * Obtiene el openness del hi-hat para un step específico
 * @param {number} step - Número de step (0-15)
 * @returns {number} - Valor de openness (0-1)
 */
function getHihatOpennessForStep(step) {
  const safeStep = Math.max(0, Math.min(15, Math.floor(step)));
  return hihatOpennessState.pattern[safeStep] || hihatOpennessState.defaultOpenness;
}

/**
 * Configura los efectos de guitarra automáticamente según el género
 * @param {string} genre - El género musical
 */
function configureGuitarFxForGenre(genre) {
  const normalizedGenre = String(genre || "mixed").toLowerCase().replace(/\s+/g, "");
  const profile = GUITAR_FX_GENRE_PROFILES[normalizedGenre] || GUITAR_FX_GENRE_PROFILES.mixed;

  // Aplicar configuración de amp si existe
  if (profile.amp && typeof state !== "undefined") {
    state.ampGain = profile.amp.gain || 0.5;
    state.ampBass = profile.amp.bass || 0.5;
    state.ampMid = profile.amp.mid || 0.5;
    state.ampTreble = profile.amp.treble || 0.5;
    state.ampPresence = profile.amp.presence || 0.5;
    state.ampModel = profile.amp.model || "twin";
  }

  // Aplicar configuración de pedales
  if (profile.pedals && typeof state !== "undefined") {
    if (profile.pedals.overdrive !== undefined) state.pedalOverdrive = profile.pedals.overdrive;
    if (profile.pedals.distortion !== undefined) state.pedalDistortion = profile.pedals.distortion;
    if (profile.pedals.chorus !== undefined) state.pedalChorus = profile.pedals.chorus;
    if (profile.pedals.delay !== undefined) state.pedalDelay = profile.pedals.delay;
    if (profile.pedals.reverb !== undefined) state.pedalReverb = profile.pedals.reverb;
    if (profile.pedals.phaser !== undefined) state.pedalPhaser = profile.pedals.phaser;
    if (profile.pedals.compressor !== undefined) state.pedalCompressor = profile.pedals.compressor;
  }

  // Configurar Wah-Wah si el perfil lo indica
  if (profile.wahWah && typeof wahWahEffectInstance !== "undefined" && wahWahEffectInstance) {
    if (profile.wahWah.enabled) {
      wahWahEffectInstance.setActive(true);
      if (profile.wahWah.mode === "auto") {
        wahWahEffectInstance.setMode("auto");
        wahWahEffectInstance.setLfoRate(profile.wahWah.rate || 2);
        wahWahEffectInstance.setLfoDepth(profile.wahWah.depth || 0.5);
      }
    } else {
      wahWahEffectInstance.setActive(false);
    }
  }

  console.debug(`[GuitarFX] Configured for genre "${normalizedGenre}":`, {
    amp: profile.amp?.model,
    gain: profile.amp?.gain,
    wahWah: profile.wahWah?.enabled
  });

  return profile;
}

/**
 * Configura el Wah-Wah automáticamente según el género
 * @param {string} genre - El género musical
 */
function configureWahWahForGenre(genre) {
  const normalizedGenre = String(genre || "mixed").toLowerCase();

  // Géneros que usan wah-wah frecuentemente
  const wahGenres = {
    funk: { enabled: true, mode: "auto", rate: 3, depth: 0.7, resonance: 6 },
    disco: { enabled: true, mode: "auto", rate: 2.5, depth: 0.6, resonance: 5 },
    metal: { enabled: false }, // Solo en solos
    rock: { enabled: false },
    blues: { enabled: false }, // Manual típicamente
    reggae: { enabled: false },
  };

  const config = wahGenres[normalizedGenre] || { enabled: false };

  if (typeof wahWahEffectInstance !== "undefined" && wahWahEffectInstance) {
    wahWahEffectInstance.setActive(config.enabled);
    if (config.enabled) {
      wahWahEffectInstance.setMode(config.mode || "auto");
      wahWahEffectInstance.setLfoRate(config.rate || 2);
      wahWahEffectInstance.setLfoDepth(config.depth || 0.5);
      if (config.resonance) wahWahEffectInstance.setResonance(config.resonance);
    }
  }

  console.debug(`[WahWah] Configured for genre "${normalizedGenre}": enabled=${config.enabled}`);
  return config;
}

/**
 * Configura los riffs automáticamente según el género
 * @param {string} genre - El género musical
 */
function configureRiffsForGenre(genre) {
  const normalizedGenre = String(genre || "mixed").toLowerCase();
  const profile = RIFF_GENRE_PRESETS[normalizedGenre] || RIFF_GENRE_PRESETS.mixed;

  // Si no hay instancia del RiffSequencer, crear una
  if (typeof RiffSequencer !== "undefined" && !window.riffSequencerInstance) {
    window.riffSequencerInstance = new RiffSequencer();
  }

  const riffSeq = window.riffSequencerInstance;
  if (!riffSeq) {
    console.debug("[Riffs] RiffSequencer not available");
    return null;
  }

  // Limpiar riffs anteriores
  riffSeq.clearAll();

  // Verificar probabilidad
  if (Math.random() > profile.probability) {
    // No activar riffs esta vez
    if (state.riffSequencer) {
      state.riffSequencer.enabled = false;
    }
    console.debug(`[Riffs] Skipped for genre "${normalizedGenre}" (probability: ${profile.probability})`);
    return profile;
  }

  // Cargar presets de guitarra
  if (profile.guitar && Array.isArray(profile.guitar)) {
    const guitarPreset = profile.guitar[Math.floor(Math.random() * profile.guitar.length)];
    riffSeq.loadPreset("guitar", guitarPreset);
    console.debug(`[Riffs] Loaded guitar preset: ${guitarPreset}`);
  }

  // Cargar presets de bajo
  if (profile.bass && Array.isArray(profile.bass)) {
    const bassPreset = profile.bass[Math.floor(Math.random() * profile.bass.length)];
    riffSeq.loadPreset("bass", bassPreset);
    console.debug(`[Riffs] Loaded bass preset: ${bassPreset}`);
  }

  // Activar el sistema de riffs si hay algún riff cargado
  const activeRiffs = {};
  // En AutoDJ, los tracks guitar_lead/guitar_rhythm REALES ya tocan la guitarra, así que
  // el riff de guitarra SYNTH del GarageBand sobra y suena "a sintetizador" encima de las
  // reales ("uno cae en sintetizador"). Se desactiva en AutoDJ; reactivable con
  // (knob retirado el 2026-10-17: maduro, inlineado). El riff de bajo sí se conserva.
  const skipSynthGuitarRiff = (typeof state !== "undefined" && state.autoComposerEnabled) && true;
  if (profile.guitar && !skipSynthGuitarRiff) activeRiffs.guitar = true;
  // El riff de BAJO synth también sobra en AutoDJ: el bajo REAL ya viene de los
  // clips (generador de líneas por género) y este riff fijo sonaba ENCIMA con su
  // preset repetido ("siempre la misma melodía" + volúmenes que no obedecen al
  // mixer, porque esta ruta lo puentea). (knob retirado el 2026-10-17: maduro, inlineado).
  const skipSynthBassRiff = (typeof state !== "undefined" && state.autoComposerEnabled) && true;
  if (profile.bass && !skipSynthBassRiff) activeRiffs.bass = true;
  // Verja global de diagnóstico/usuario: AUTODJ_RIFFS_ENABLED (inlineado el 2026-10-16: siempre activo)=false apaga TODO
  // el sistema de riffs aunque el género lo pida.

  if (Object.keys(activeRiffs).length > 0) {
    if (!state.riffSequencer) {
      state.riffSequencer = { enabled: false, activeRiffs: {} };
    }
    state.riffSequencer.enabled = true;
    state.riffSequencer.activeRiffs = activeRiffs;
    console.log(`[Riffs] Enabled for genre "${normalizedGenre}" with tracks:`, Object.keys(activeRiffs));
  }

  return profile;
}

/**
 * Aplica todos los perfiles de género para instrumentos de banda
 * @param {string} genre - El género musical
 */
// ⚠️ DE LAS CINCO LLAMADAS DE ABAJO, SOLO LA PRIMERA SUENA (auditoría 2026-08-12).
// Medido contando lectores fuera del archivo que escribe cada campo:
//   configureHihatForGenre    → state.hihatOpenness  · 84 lectores → VIVA
//   configureGuitarFxForGenre → state.ampGain/ampModel/ampTreble…  · 0 lectores → MUERTA
//   configureWahWahForGenre   → state.wahMin…        · 0 lectores → MUERTA
//   configureRiffsForGenre    → state.riffPreset     · 0 lectores → MUERTA
//   configureKillSwitchForGenre → state.killSwitchRate · 0 lectores → MUERTA
// (0 apariciones también en index.html, así que tampoco las lee la UI.)
//
// Lo que de verdad hace cada cosa, para quien venga a afinar timbre de guitarra:
//   · ampli por género  → GUITAR_TONE_RANGES + pickGuitarToneForGenre + connectGuitarVoiceAmp
//   · killswitch        → src/effects/killswitch.js, que tiene SU PROPIA copia de la tabla
//                         KILLSWITCH_GENRE_PATTERNS y sí la consume
//   · wah               → src/effects/wah-wah.js
// Las cuatro llamadas muertas se dejan (son baratas y describen una intención cableable),
// pero editarlas NO cambia el sonido. Se avisa aquí porque este archivo es donde alguien
// buscaría el tono de la guitarra por género y se llevaría el chasco en silencio.
function applyBandGenreProfiles(genre) {
  const normalizedGenre = String(genre || "mixed").toLowerCase();

  // Solo aplicar para géneros de banda
  const bandGenres = new Set(["rock", "metal", "punk", "reggae", "ska", "funk", "blues", "jazz", "hardrock", "grunge"]);
  if (!bandGenres.has(normalizedGenre)) return;

  configureHihatForGenre(normalizedGenre);      // la única que llega al audio
  configureGuitarFxForGenre(normalizedGenre);   // no-op de facto (ver aviso arriba)
  configureWahWahForGenre(normalizedGenre);     // no-op de facto
  configureRiffsForGenre(normalizedGenre);      // no-op de facto
  configureKillSwitchForGenre(normalizedGenre); // no-op de facto (el vivo es effects/killswitch.js)

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log(`[Band Profiles] Applied for genre: ${normalizedGenre} (hihat + guitarFx + wahWah + riffs + killSwitch)`);
  }
}

// Exportar funciones
if (typeof window !== "undefined") {
  window.configureHihatForGenre = configureHihatForGenre;
  window.getHihatOpennessForStep = getHihatOpennessForStep;
  window.configureGuitarFxForGenre = configureGuitarFxForGenre;
  window.configureWahWahForGenre = configureWahWahForGenre;
  window.configureRiffsForGenre = configureRiffsForGenre;
  window.applyBandGenreProfiles = applyBandGenreProfiles;
}

/**
 * Abre el panel del Arpegiador
 */
function openArpeggiator(trackId = null) {
  const existingModal = document.getElementById('arpeggiatorModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'arpeggiatorModal';
  modal.className = 'pattern-editor-modal glass';
  modal.innerHTML = `
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #2ECC71 0%, #3498DB 100%);">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">🎵 ARPEGIADOR</span>
      </div>
      <div class="pattern-editor-controls">
        <button class="btn btn-small ${arpeggiatorState.enabled ? 'active' : ''}" id="arpToggle" style="${arpeggiatorState.enabled ? 'background: var(--accent);' : ''}">
          ${arpeggiatorState.enabled ? 'ON' : 'OFF'}
        </button>
        <button class="btn btn-small arp-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="arp-content" style="padding: 16px;">
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;">
        <!-- Pattern -->
        <div>
          <label style="font-size: 0.75rem; color: var(--muted);">Patrón</label>
          <div style="display: flex; gap: 4px; margin-top: 4px;">
            ${ARPEGGIATOR_CONFIG.patterns.map(p => `
              <button class="arp-pattern-btn ${p === arpeggiatorState.pattern ? 'active' : ''}" data-pattern="${p}"
                      style="padding: 6px 10px; border-radius: 4px; background: ${p === arpeggiatorState.pattern ? 'var(--accent)' : 'rgba(255,255,255,0.1)'}; border: none; cursor: pointer; color: var(--text); font-size: 0.7rem;">
                ${p === 'up' ? '↑' : p === 'down' ? '↓' : p === 'updown' ? '↑↓' : p === 'random' ? '?' : p === 'chord' ? '♦' : '♪'}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Rate -->
        <div>
          <label style="font-size: 0.75rem; color: var(--muted);">Rate</label>
          <select id="arpRate" style="width: 100%; margin-top: 4px; padding: 8px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">
            ${ARPEGGIATOR_CONFIG.rates.map(r => `<option value="${r}" ${r === arpeggiatorState.rate ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </div>

        <!-- Octaves -->
        <div>
          <label style="font-size: 0.75rem; color: var(--muted);">Octavas: ${arpeggiatorState.octaves}</label>
          <input type="range" id="arpOctaves" min="1" max="4" value="${arpeggiatorState.octaves}" style="width: 100%;" />
        </div>

        <!-- Gate -->
        <div>
          <label style="font-size: 0.75rem; color: var(--muted);">Gate: ${Math.round(arpeggiatorState.gate * 100)}%</label>
          <input type="range" id="arpGate" min="0.1" max="1" step="0.05" value="${arpeggiatorState.gate}" style="width: 100%;" />
        </div>
      </div>

      <!-- Visual preview -->
      <div style="margin-top: 16px; padding: 12px; background: var(--bg); border-radius: 8px;">
        <div style="font-size: 0.7rem; color: var(--muted); margin-bottom: 8px;">Preview</div>
        <div id="arpPreview" style="display: flex; gap: 4px; height: 40px; align-items: flex-end;">
          ${Array(16).fill(0).map((_, i) => `
            <div class="arp-step" style="flex: 1; background: var(--accent); opacity: ${(i % 4 === 0) ? 0.8 : 0.3}; height: ${30 + Math.random() * 30}%;"></div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Event listeners
  modal.querySelector('#arpToggle').addEventListener('click', (e) => {
    arpeggiatorState.enabled = !arpeggiatorState.enabled;
    e.target.textContent = arpeggiatorState.enabled ? 'ON' : 'OFF';
    e.target.style.background = arpeggiatorState.enabled ? 'var(--accent)' : '';
    showToast(`Arpegiador ${arpeggiatorState.enabled ? 'activado' : 'desactivado'}`, { severity: 'info' });
  });

  modal.querySelectorAll('.arp-pattern-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      modal.querySelectorAll('.arp-pattern-btn').forEach(b => {
        b.classList.remove('active');
        b.style.background = 'rgba(255,255,255,0.1)';
      });
      btn.classList.add('active');
      btn.style.background = 'var(--accent)';
      arpeggiatorState.pattern = btn.dataset.pattern;
    });
  });

  modal.querySelector('.arp-close').addEventListener('click', () => {
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  });

  requestAnimationFrame(() => modal.classList.add('open'));
}

/**
 * Estado de Flex Pitch
 */
const flexPitchState = {
  enabled: false,
  correctionStrength: 50,
  pitchDrift: 0,
  vibratoAmount: 100,
  formantShift: 0,
  scale: 'chromatic',
  notes: [] // Notas detectadas
};

/**
 * Abre el editor de Flex Pitch
 */
function openFlexPitch(clipId) {
  const clip = getClipById(clipId);
  if (!clip) {
    showToast('Clip no encontrado', { severity: 'warning' });
    return;
  }

  const existingModal = document.getElementById('flexPitchModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'flexPitchModal';
  modal.className = 'pattern-editor-modal glass';
  modal.style.width = '800px';
  modal.innerHTML = `
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #E67E22 0%, #F1C40F 100%);">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">🎤 FLEX PITCH</span>
        <span class="pattern-editor-pattern-name">${clip.name || clip.id}</span>
      </div>
      <div class="pattern-editor-controls">
        <button class="btn btn-small flex-pitch-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="flex-pitch-content" style="padding: 16px;">
      <!-- Piano roll estilo para pitch -->
      <div class="flex-pitch-editor" style="position: relative; height: 200px; background: var(--bg); border-radius: 8px; overflow: hidden;">
        <div class="pitch-grid" style="position: absolute; inset: 0; display: flex;">
          ${['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((note, i) => `
            <div style="flex: 1; border-right: 1px solid rgba(255,255,255,0.05); display: flex; align-items: flex-end; justify-content: center; padding-bottom: 4px;">
              <span style="font-size: 0.6rem; color: var(--muted);">${note}</span>
            </div>
          `).join('')}
        </div>
        <div class="pitch-notes" style="position: absolute; inset: 0;">
          <!-- Las notas detectadas se dibujarían aquí -->
          <div style="position: absolute; left: 10%; top: 30%; width: 15%; height: 8px; background: var(--accent); border-radius: 2px;"></div>
          <div style="position: absolute; left: 30%; top: 45%; width: 20%; height: 8px; background: var(--accent); border-radius: 2px;"></div>
          <div style="position: absolute; left: 55%; top: 25%; width: 12%; height: 8px; background: var(--accent); border-radius: 2px;"></div>
          <div style="position: absolute; left: 70%; top: 55%; width: 18%; height: 8px; background: var(--accent); border-radius: 2px;"></div>
        </div>
      </div>

      <!-- Controles -->
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 16px;">
        <div>
          <label style="font-size: 0.7rem; color: var(--muted);">Corrección: ${flexPitchState.correctionStrength}%</label>
          <input type="range" id="flexPitchCorrection" min="0" max="100" value="${flexPitchState.correctionStrength}" style="width: 100%;" />
        </div>
        <div>
          <label style="font-size: 0.7rem; color: var(--muted);">Drift: ${flexPitchState.pitchDrift}%</label>
          <input type="range" id="flexPitchDrift" min="0" max="100" value="${flexPitchState.pitchDrift}" style="width: 100%;" />
        </div>
        <div>
          <label style="font-size: 0.7rem; color: var(--muted);">Vibrato: ${flexPitchState.vibratoAmount}%</label>
          <input type="range" id="flexPitchVibrato" min="0" max="100" value="${flexPitchState.vibratoAmount}" style="width: 100%;" />
        </div>
        <div>
          <label style="font-size: 0.7rem; color: var(--muted);">Formant: ${flexPitchState.formantShift}</label>
          <input type="range" id="flexPitchFormant" min="-12" max="12" value="${flexPitchState.formantShift}" style="width: 100%;" />
        </div>
      </div>

      <!-- Escala -->
      <div style="margin-top: 16px;">
        <label style="font-size: 0.7rem; color: var(--muted);">Escala:</label>
        <select id="flexPitchScale" style="margin-left: 8px; padding: 6px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">
          ${FLEX_PITCH_CONFIG.scales.map(s => `<option value="${s}" ${s === flexPitchState.scale ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`).join('')}
        </select>
      </div>

      <!-- Acciones -->
      <div style="display: flex; gap: 8px; margin-top: 16px; justify-content: flex-end;">
        <button class="btn btn-small" id="flexPitchDetect">🔍 Detectar Notas</button>
        <button class="btn btn-small" id="flexPitchCorrectAll">✨ Corregir Todo</button>
        <button class="btn btn-small btn-primary" id="flexPitchApply">✓ Aplicar</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector('.flex-pitch-close').addEventListener('click', () => {
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  });

  modal.querySelector('#flexPitchDetect').addEventListener('click', () => {
    showToast('Detectando notas...', { severity: 'info' });
  });

  modal.querySelector('#flexPitchCorrectAll').addEventListener('click', () => {
    showToast('Corrigiendo pitch...', { severity: 'info' });
  });

  modal.querySelector('#flexPitchApply').addEventListener('click', () => {
    showToast('Flex Pitch aplicado', { severity: 'success' });
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  });

  requestAnimationFrame(() => modal.classList.add('open'));
}

/**
 * Abre el browser de instrumentos virtuales GarageBand
 */
function openInstrumentBrowser() {
  const existingModal = document.getElementById('instrumentBrowserModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'instrumentBrowserModal';
  modal.className = 'pattern-editor-modal glass';
  modal.style.width = '750px';
  modal.innerHTML = `
    <div class="pattern-editor-header">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">🎹 INSTRUMENTOS VIRTUALES</span>
      </div>
      <div class="pattern-editor-controls">
        <button class="btn btn-small browser-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="browser-content" style="padding: 16px;">
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
        <!-- Alchemy Synth -->
        <div class="instrument-card" onclick="openAlchemySynth()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(155,89,182,0.2) 0%, rgba(52,152,219,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎛️</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Alchemy Synth</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Síntesis avanzada</div>
        </div>

        <!-- Retro Synth -->
        <div class="instrument-card" onclick="openRetroSynth()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(231,76,60,0.2) 0%, rgba(241,196,15,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎹</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Retro Synth</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Analog, FM, Wavetable, Sync</div>
        </div>

        <!-- Vintage B3 -->
        <div class="instrument-card" onclick="openVintageB3()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(139,69,19,0.2) 0%, rgba(210,105,30,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎹</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Órgano vintage</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Órgano con altavoz giratorio</div>
        </div>

        <!-- Vintage Electric Piano -->
        <div class="instrument-card" onclick="openVintageElectricPiano()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(52,152,219,0.2) 0%, rgba(26,188,156,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎹</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Vintage EP</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Pianos eléctricos y clavi</div>
        </div>

        <!-- Drummer -->
        <div class="instrument-card" onclick="showDrummerAIModal()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(231,76,60,0.2) 0%, rgba(155,89,182,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🥁</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Drummer</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">28 bateristas virtuales</div>
        </div>

        <!-- Live Loops -->
        <div class="instrument-card" onclick="openLiveLoops()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(231,76,60,0.2) 0%, rgba(241,196,15,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎵</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Live Loops</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Cuadrícula de celdas</div>
        </div>

        <!-- Arpegiador -->
        <div class="instrument-card" onclick="openArpeggiator()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(46,204,113,0.2) 0%, rgba(52,152,219,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎵</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Arpegiador</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Patrones automáticos</div>
        </div>

        <!-- Flex Pitch -->
        <div class="instrument-card" onclick="openFlexPitch('current')"
             style="padding: 16px; background: linear-gradient(135deg, rgba(230,126,34,0.2) 0%, rgba(241,196,15,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎤</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Flex Pitch</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Corrección de tono</div>
        </div>

        <!-- Smart Instruments -->
        <div class="instrument-card" onclick="showToast('Smart Instruments: usa el panel de instrumentos', {severity: 'info'})"
             style="padding: 16px; background: linear-gradient(135deg, rgba(142,68,173,0.2) 0%, rgba(155,89,182,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🎸</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Smart Instruments</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Autocompletado inteligente</div>
        </div>

        <!-- Beat Sequencer -->
        <div class="instrument-card" onclick="openBeatSequencer()"
             style="padding: 16px; background: linear-gradient(135deg, rgba(231,76,60,0.2) 0%, rgba(44,62,80,0.2) 100%); border-radius: 12px; cursor: pointer; transition: background 0.2s, border-color 0.2s;">
          <div style="font-size: 2rem; text-align: center;">🥁</div>
          <div style="font-weight: 600; text-align: center; margin-top: 8px;">Beat Sequencer</div>
          <div style="font-size: 0.7rem; color: var(--muted); text-align: center;">Estilo 808 / 909</div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Hover effects - sin transformaciones que muevan el elemento
  modal.querySelectorAll('.instrument-card').forEach(card => {
    card.addEventListener('mouseenter', () => {
      card.style.boxShadow = '0 8px 25px rgba(0,0,0,0.3), 0 0 0 2px var(--accent)';
      card.style.borderColor = 'var(--accent)';
    });
    card.addEventListener('mouseleave', () => {
      card.style.boxShadow = 'none';
      card.style.borderColor = 'rgba(255,255,255,0.1)';
    });
  });

  modal.querySelector('.browser-close').addEventListener('click', () => {
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  });

  requestAnimationFrame(() => modal.classList.add('open'));
}


  // ============================================================================
  // === STUBS/FUNCIONES FALTANTES ===
  // ============================================================================

  function updateAlchemyTransformPad(x, y) {
    if (alchemyState) {
      alchemyState.transformX = Math.max(0, Math.min(1, x || 0));
      alchemyState.transformY = Math.max(0, Math.min(1, y || 0));
      // Actualizar visualización si existe
      const pad = document.getElementById('alchemyTransformPad');
      if (pad) {
        const cursor = pad.querySelector('.transform-cursor');
        if (cursor) {
          cursor.style.left = `${alchemyState.transformX * 100}%`;
          cursor.style.top = `${(1 - alchemyState.transformY) * 100}%`;
        }
      }
    }
  }

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // Alchemy Synth
  window.alchemyState = alchemyState;
  window.openAlchemySynth = openAlchemySynth;
  window.updateAlchemyTransformPad = updateAlchemyTransformPad;

  // Live Loops
  window.liveLoopsState = liveLoopsState;
  window.openLiveLoops = openLiveLoops;
  window.exportLiveLoopsToArrangement = exportLiveLoopsToArrangement;

  // Arpeggiator
  window.arpeggiatorState = arpeggiatorState;
  window.openArpeggiator = openArpeggiator;

  // Flex Pitch
  window.openFlexPitch = openFlexPitch;

  // Instrument Browser
  window.openInstrumentBrowser = openInstrumentBrowser;

  console.log('[GarageBandFeatures] Subsistema cargado (11 funciones/estados exportados)');

})();
