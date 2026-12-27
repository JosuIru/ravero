/**
 * ============================================================================
 * DRUMMER VIRTUAL IA SUBSYSTEM
 * Baterista virtual con IA, 28 bateristas, 6 géneros
 * ============================================================================
 *
 * Exporta:
 * - drummerAIState
 * - openDrummerAI, openDrummerModal
 * - generateDrumPattern, selectDrummer
 */

(function() {
  'use strict';

// ============================================================================
// === FASE 10: DRUMMER VIRTUAL IA ===
// ============================================================================


/**
 * Fills de batería
 */
const DRUMMER_FILLS = {
  simple: {
    kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  complex: {
    kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0],
  },
};

/**
 * Estado del Drummer Virtual
 */
const drummerAIState = {
  enabled: false,
  genre: "rock",
  complexity: 0.5, // 0-1
  intensity: 0.7, // 0-1
  fillFrequency: 4, // cada N compases
  humanize: true,
  followChords: true,
  currentBar: 0,
  generatedPattern: null,
};

/**
 * Inicializa el Drummer Virtual
 */
function initDrummerAI() {
  renderDrummerAIPanel();
  devLog("DrummerAI"," Sistema inicializado");
}

/**
 * Genera un patrón de batería basado en parámetros
 * @returns {Object}
 */
function generateDrumPattern() {
  const basePattern = DRUMMER_PATTERNS[drummerAIState.genre] || DRUMMER_PATTERNS.rock;
  const pattern = {
    kick: [...basePattern.kick],
    snare: [...basePattern.snare],
    hihat: [...basePattern.hihat],
    // Copiar velocidades si existen en el preset del género
    kickVelocity: basePattern.kickVelocity ? [...basePattern.kickVelocity] : null,
    snareVelocity: basePattern.snareVelocity ? [...basePattern.snareVelocity] : null,
    hihatOpenness: basePattern.hihatOpenness ? [...basePattern.hihatOpenness] : null,
    // Elementos adicionales del patrón
    rimshot: basePattern.rimshot ? [...basePattern.rimshot] : null,
  };

  // Añadir variaciones según complejidad
  if (drummerAIState.complexity > 0.3) {
    addPatternVariations(pattern, drummerAIState.complexity);
  }

  // Ajustar según intensidad
  adjustPatternIntensity(pattern, drummerAIState.intensity);

  // Humanizar velocidades
  if (drummerAIState.humanize) {
    humanizePattern(pattern);
  }

  drummerAIState.generatedPattern = pattern;
  return pattern;
}

/**
 * Añade variaciones al patrón según complejidad
 */
function addPatternVariations(pattern, complexity) {
  const variationChance = complexity * 0.3;

  for (let i = 0; i < 16; i++) {
    // Ghost notes en snare
    if (Math.random() < variationChance && pattern.snare[i] === 0) {
      pattern.snare[i] = Math.random() < 0.3 ? 0.3 : 0; // Ghost note
    }

    // Kicks adicionales
    if (Math.random() < variationChance * 0.5 && pattern.kick[i] === 0) {
      pattern.kick[i] = Math.random() < 0.4 ? 0.7 : 0;
    }

    // Variaciones en hihat (abierto/cerrado)
    if (Math.random() < variationChance && pattern.hihat[i] === 1) {
      pattern.hihat[i] = Math.random() < 0.2 ? 1.5 : 1; // 1.5 = open hihat
    }
  }
}

/**
 * Ajusta la intensidad del patrón
 */
function adjustPatternIntensity(pattern, intensity) {
  // Añadir más golpes en intensidades altas
  if (intensity > 0.7) {
    for (let i = 0; i < 16; i++) {
      if (i % 2 === 1 && pattern.hihat[i] === 0) {
        pattern.hihat[i] = 0.8;
      }
    }
  }

  // Reducir golpes en intensidades bajas
  if (intensity < 0.3) {
    for (let i = 0; i < 16; i++) {
      if (i % 4 !== 0 && pattern.kick[i] > 0) {
        pattern.kick[i] = Math.random() < 0.5 ? 0 : pattern.kick[i];
      }
    }
  }
}

/**
 * Humaniza el patrón con variaciones de velocity y timing
 */
function humanizePattern(pattern) {
  for (const track of Object.keys(pattern)) {
    for (let i = 0; i < pattern[track].length; i++) {
      if (pattern[track][i] > 0) {
        // Variar velocity ±10%
        const variation = 1 + (Math.random() - 0.5) * 0.2;
        pattern[track][i] = Math.min(1, pattern[track][i] * variation);
      }
    }
  }
}

/**
 * Genera un fill de batería
 * @param {string} type - Tipo de fill (simple, complex)
 * @returns {Object}
 */
function generateDrumFill(type = "simple") {
  const baseFill = DRUMMER_FILLS[type] || DRUMMER_FILLS.simple;
  const fill = {
    kick: [...baseFill.kick],
    snare: [...baseFill.snare],
    hihat: [...baseFill.hihat],
  };

  if (drummerAIState.humanize) {
    humanizePattern(fill);
  }

  return fill;
}

/**
 * Verifica si debe insertar un fill
 * @param {number} barNumber
 * @returns {boolean}
 */
function shouldInsertFill(barNumber) {
  return barNumber > 0 && barNumber % drummerAIState.fillFrequency === drummerAIState.fillFrequency - 1;
}

/**
 * Aplica el patrón generado a las pistas del secuenciador
 */
function applyDrummerPatternToSequencer() {
  const pattern = generateDrumPattern();

  if (typeof state !== "undefined" && state.patterns) {
    for (const track of ["kick", "snare", "hihat"]) {
      if (state.patterns[track] && pattern[track]) {
        for (let i = 0; i < Math.min(16, pattern[track].length); i++) {
          state.patterns[track][i] = pattern[track][i] > 0;
        }
      }
    }

    // FIX dead-call: renderGrid nunca existió; el refresh vivo de la rejilla:
    if (typeof requestStepGridVisualRefresh === "function") {
      requestStepGridVisualRefresh();
    }
  }

  console.log(`[DrummerAI] Patrón ${drummerAIState.genre} aplicado`);
}

/**
 * Renderiza el panel del Drummer AI
 */
function renderDrummerAIPanel() {
  const container = document.getElementById("drummerAIContent");
  if (!container) return;

  const genres = Object.keys(DRUMMER_PATTERNS);

  container.innerHTML = `
    <div class="drummer-controls">
      <div class="drummer-genre-selector">
        <label>Género:</label>
        <select onchange="drummerAIState.genre = this.value; generateDrumPattern()">
          ${genres.map((g) => `<option value="${g}" ${drummerAIState.genre === g ? "selected" : ""}>${g.charAt(0).toUpperCase() + g.slice(1)}</option>`).join("")}
        </select>
      </div>
      <div class="drummer-slider">
        <label>Complejidad: ${Math.round(drummerAIState.complexity * 100)}%</label>
        <input type="range" min="0" max="100" value="${drummerAIState.complexity * 100}"
               oninput="drummerAIState.complexity = this.value / 100; this.previousElementSibling.textContent = 'Complejidad: ' + Math.round(this.value) + '%'">
      </div>
      <div class="drummer-slider">
        <label>Intensidad: ${Math.round(drummerAIState.intensity * 100)}%</label>
        <input type="range" min="0" max="100" value="${drummerAIState.intensity * 100}"
               oninput="drummerAIState.intensity = this.value / 100; this.previousElementSibling.textContent = 'Intensidad: ' + Math.round(this.value) + '%'">
      </div>
      <div class="drummer-options">
        <label>
          <input type="checkbox" ${drummerAIState.humanize ? "checked" : ""}
                 onchange="drummerAIState.humanize = this.checked">
          Humanizar
        </label>
        <label>
          Fill cada:
          <select onchange="drummerAIState.fillFrequency = parseInt(this.value, 10)">
            <option value="2" ${drummerAIState.fillFrequency === 2 ? "selected" : ""}>2 compases</option>
            <option value="4" ${drummerAIState.fillFrequency === 4 ? "selected" : ""}>4 compases</option>
            <option value="8" ${drummerAIState.fillFrequency === 8 ? "selected" : ""}>8 compases</option>
          </select>
        </label>
      </div>
      <div class="drummer-actions">
        <button class="btn-primary" onclick="applyDrummerPatternToSequencer()">
          🥁 Generar Patrón
        </button>
        <button class="btn-secondary" onclick="applyDrummerPatternToSequencer()">
          🔀 Variación
        </button>
      </div>
      <div class="drummer-arrangement-actions" style="margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line);">
        <button class="btn-primary" onclick="applyDrummerToArrangement()">
          📍 Añadir al Arrangement
        </button>
        <span style="font-size: 0.75rem; color: var(--muted); margin-left: 8px;">
          Bar actual: ${typeof arrangementState !== 'undefined' ? arrangementState.currentBar + 1 : 1}
        </span>
      </div>
    </div>
  `;
}

/**
 * Abre el panel de Drummer AI
 * Se puede llamar desde el botón de la toolbar del arrangement
 */
function openDrummerAI() {
  // Buscar el panel del drummer
  const drummerPanel = document.querySelector('[data-panel="drummer"], #drummerAIPanel, .drummer-panel');

  if (drummerPanel) {
    // Si existe, mostrarlo
    drummerPanel.style.display = 'flex';
    drummerPanel.classList.add('active');
  } else {
    // Si no hay panel dedicado, mostrar en modal
    openDrummerModal();
  }

  showToast('Drummer AI: selecciona un género y genera patrones', { severity: 'info' });
}

/**
 * Abre el Drummer AI en un modal
 */
function openDrummerModal() {
  const existingModal = document.getElementById('drummerAIModal');
  if (existingModal) existingModal.remove();

  const genres = Object.keys(DRUMMER_PATTERNS);

  const modal = document.createElement('div');
  modal.id = 'drummerAIModal';
  modal.className = 'pattern-editor-modal glass';
  modal.innerHTML = `
    <div class="pattern-editor-header">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name" style="color: #E74C3C">🤖 DRUMMER AI</span>
        <span class="pattern-editor-pattern-name">Generador de patrones</span>
      </div>
      <div class="pattern-editor-controls">
        <button class="btn btn-small drummer-modal-close" title="Cerrar">✕</button>
      </div>
    </div>
    <div class="drummer-modal-content" style="padding: 16px;">
      <div class="drummer-controls">
        <div class="drummer-genre-selector" style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 4px; font-size: 0.8rem;">Género:</label>
          <select id="drummerGenreSelect" style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid var(--line); border-radius: 4px; color: var(--text);">
            ${genres.map(g => `<option value="${g}" ${drummerAIState.genre === g ? 'selected' : ''}>${g.charAt(0).toUpperCase() + g.slice(1)}</option>`).join('')}
          </select>
        </div>
        <div class="drummer-slider" style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 4px; font-size: 0.8rem;">Complejidad: <span id="drummerComplexityValue">${Math.round(drummerAIState.complexity * 100)}%</span></label>
          <input type="range" id="drummerComplexitySlider" min="0" max="100" value="${drummerAIState.complexity * 100}" style="width: 100%;">
        </div>
        <div class="drummer-slider" style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 4px; font-size: 0.8rem;">Intensidad: <span id="drummerIntensityValue">${Math.round(drummerAIState.intensity * 100)}%</span></label>
          <input type="range" id="drummerIntensitySlider" min="0" max="100" value="${drummerAIState.intensity * 100}" style="width: 100%;">
        </div>
        <div class="drummer-options" style="margin-bottom: 16px; display: flex; gap: 12px; flex-wrap: wrap;">
          <label style="display: flex; align-items: center; gap: 4px; font-size: 0.8rem;">
            <input type="checkbox" id="drummerHumanize" ${drummerAIState.humanize ? 'checked' : ''}>
            Humanizar
          </label>
          <label style="display: flex; align-items: center; gap: 4px; font-size: 0.8rem;">
            Fill cada:
            <select id="drummerFillSelect" style="padding: 4px; background: var(--bg); border: 1px solid var(--line); border-radius: 4px; color: var(--text);">
              <option value="2" ${drummerAIState.fillFrequency === 2 ? 'selected' : ''}>2</option>
              <option value="4" ${drummerAIState.fillFrequency === 4 ? 'selected' : ''}>4</option>
              <option value="8" ${drummerAIState.fillFrequency === 8 ? 'selected' : ''}>8</option>
            </select>
            bars
          </label>
        </div>
        <div class="drummer-preview" style="background: var(--bg); padding: 12px; border-radius: 8px; margin-bottom: 16px;">
          <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Preview del patrón:</div>
          <div id="drummerPreviewGrid" style="display: flex; flex-direction: column; gap: 4px; font-family: monospace; font-size: 0.7rem;">
            <!-- Se llena con el preview del patrón -->
          </div>
        </div>
        <div class="drummer-actions" style="display: flex; gap: 8px;">
          <button class="btn btn-primary" id="drummerGenerateBtn" style="flex: 1;">🥁 Generar</button>
          <button class="btn btn-secondary" id="drummerApplyBtn" style="flex: 1;">📍 Añadir a Bar ${typeof arrangementState !== 'undefined' ? arrangementState.currentBar + 1 : 1}</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const category = 'modal:drummerAIModal2';

  const closeModal = () => {
    ListenerRegistry.removeCategory(category);
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  };

  // Setup eventos del modal (gestionados)
  addManagedListener(modal.querySelector('.drummer-modal-close'), 'click', closeModal, category);

  addManagedListener(modal.querySelector('#drummerGenreSelect'), 'change', (e) => {
    drummerAIState.genre = e.target.value;
    updateDrummerPreview();
  }, category);

  addManagedListener(modal.querySelector('#drummerComplexitySlider'), 'input', (e) => {
    drummerAIState.complexity = e.target.value / 100;
    modal.querySelector('#drummerComplexityValue').textContent = `${Math.round(e.target.value)}%`;
    updateDrummerPreview();
  }, category);

  addManagedListener(modal.querySelector('#drummerIntensitySlider'), 'input', (e) => {
    drummerAIState.intensity = e.target.value / 100;
    modal.querySelector('#drummerIntensityValue').textContent = `${Math.round(e.target.value)}%`;
    updateDrummerPreview();
  }, category);

  addManagedListener(modal.querySelector('#drummerHumanize'), 'change', (e) => {
    drummerAIState.humanize = e.checked;
  }, category);

  addManagedListener(modal.querySelector('#drummerFillSelect'), 'change', (e) => {
    drummerAIState.fillFrequency = parseInt(e.target.value, 10);
  }, category);

  addManagedListener(modal.querySelector('#drummerGenerateBtn'), 'click', () => {
    generateDrumPattern();
    updateDrummerPreview();
    showToast('Patrón generado', { severity: 'success' });
  }, category);

  addManagedListener(modal.querySelector('#drummerApplyBtn'), 'click', () => {
    applyDrummerToArrangement();
    closeModal();
  }, category);

  // Generar preview inicial
  generateDrumPattern();
  updateDrummerPreview();

  requestAnimationFrame(() => modal.classList.add('open'));
}

/**
 * Actualiza el preview visual del patrón de drummer
 */
function updateDrummerPreview() {
  const previewGrid = document.getElementById('drummerPreviewGrid');
  if (!previewGrid || !drummerAIState.generatedPattern) return;

  const pattern = drummerAIState.generatedPattern;
  const tracks = ['kick', 'snare', 'hihat'];
  const icons = { kick: '●', snare: '◆', hihat: '○' };

  previewGrid.innerHTML = tracks.map(track => {
    const steps = pattern[track] || [];
    const stepsHtml = steps.map((v, i) => {
      const isBeat = i % 4 === 0;
      const isActive = v > 0;
      const opacity = typeof v === 'number' ? Math.max(0.3, v) : (isActive ? 1 : 0.15);
      return `<span style="opacity: ${opacity}; ${isBeat ? 'color: var(--accent);' : ''}">${isActive ? icons[track] : '·'}</span>`;
    }).join('');
    return `<div style="display: flex; gap: 2px;"><span style="width: 40px; color: var(--muted);">${track}:</span>${stepsHtml}</div>`;
  }).join('');
}

/**
 * Aplica el patrón de Drummer AI al arrangement
 * Crea clips para kick, snare y hihat en la posición actual
 */
function applyDrummerToArrangement() {
  if (!drummerAIState.generatedPattern) {
    generateDrumPattern();
  }

  const pattern = drummerAIState.generatedPattern;
  const startBar = typeof arrangementState !== 'undefined' ? arrangementState.currentBar : 0;
  const durationBars = 4;  // Duración del clip

  const drumTracks = ['kick', 'snare', 'hihat'];
  let clipsCreated = 0;

  drumTracks.forEach(trackId => {
    if (!pattern[trackId]) return;

    // Verificar que el track existe en el arrangement
    const trackExists = arrangementState.tracks.some(t => t.id === trackId);
    if (!trackExists) {
      console.warn(`[DrummerAI] Track ${trackId} no existe en el arrangement`);
      return;
    }

    // Guardar patrón en el bank
    if (!state.patternBank[trackId]) state.patternBank[trackId] = [];
    const patternId = state.patternBank[trackId].length;

    // Convertir valores de velocidad a booleanos/números para el step sequencer
    const steps = pattern[trackId].map(v => v > 0.5 ? 1 : (v > 0 ? v : 0));

    state.patternBank[trackId][patternId] = {
      name: `AI ${drummerAIState.genre} ${patternId + 1}`,
      steps: steps
    };

    // Crear clip en el arrangement
    const clip = addClip(trackId, patternId, startBar, durationBars);
    if (clip) {
      clip.source = 'drummerAI';
      clip.genre = drummerAIState.genre;
      clipsCreated++;
    }
  });

  if (clipsCreated > 0) {
    updateArrangementUI();
    saveArrangementToStorage();
    showToast(`Drummer AI: ${clipsCreated} clips añadidos en bar ${startBar + 1}`, { severity: 'success' });

    // Emitir evento a través del ArrangementHub
    if (typeof ArrangementHub !== 'undefined') {
      ArrangementHub.emit('drummer:applied', { pattern, startBar, clipsCreated });
    }
  } else {
    showToast('No se pudieron crear clips (verifica que existan los tracks de batería)', { severity: 'warning' });
  }
}

// ============================================================================
// === FIN DRUMMER VIRTUAL IA ===
// ============================================================================

  // ============================================================================
  // === STUBS/FUNCIONES FALTANTES ===
  // ============================================================================

  function selectDrummer(drummerId) {
    if (drummerAIState && drummerId) {
      drummerAIState.currentDrummer = drummerId;
      devLog("DrummerAI", ` Seleccionado drummer: ${drummerId}`);
    }
  }

  // initDrummerAI real definido arriba (llama a renderDrummerAIPanel). El stub que
  // vivía aquí lo pisaba por hoisting (misma IIFE) y dejaba el panel vacío.

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  window.drummerAIState = drummerAIState;
  window.openDrummerAI = openDrummerAI;
  window.openDrummerModal = openDrummerModal;
  window.generateDrumPattern = generateDrumPattern;
  window.selectDrummer = selectDrummer;
  window.initDrummerAI = initDrummerAI;

  console.log('[DrummerAI] Subsistema cargado (6 funciones/estados exportados)');

})();
