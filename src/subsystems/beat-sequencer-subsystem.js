/**
 * ============================================================================
 * BEAT SEQUENCER SUBSYSTEM
 * TR-808/909/LinnDrum/DMX style step sequencer
 * ============================================================================
 *
 * Exporta:
 * - beatSequencerState, openBeatSequencer
 * - startBeatSequencerPlayback, applyBeatSequencerPreset
 * - refreshBeatSequencerGrid
 */

(function() {
  'use strict';

/**
 * Estado del Beat Sequencer
 */
const beatSequencerState = {
  currentKit: '808',
  steps: 16,
  swing: 0,
  tempo: 120,
  playing: false,
  currentStep: 0,
  patterns: {}, // { soundName: [step1, step2, ...] }
  mutes: {},
  solos: {}
};

/**
 * Abre el Beat Sequencer estilo TR-808/909
 */
function openBeatSequencer(trackId = null) {
  const existingModal = document.getElementById('beatSequencerModal');
  if (existingModal) existingModal.remove();

  const kit = BEAT_SEQUENCER_CONFIG.kits[beatSequencerState.currentKit];

  // Inicializar patrones si no existen
  kit.sounds.forEach(sound => {
    if (!beatSequencerState.patterns[sound]) {
      beatSequencerState.patterns[sound] = Array(beatSequencerState.steps).fill(0);
    }
    if (beatSequencerState.mutes[sound] === undefined) {
      beatSequencerState.mutes[sound] = false;
    }
  });

  const modal = document.createElement('div');
  modal.id = 'beatSequencerModal';
  modal.className = 'pattern-editor-modal glass';
  modal.style.width = '900px';
  modal.style.maxHeight = '90vh';
  modal.style.overflow = 'auto';
  modal.innerHTML = `
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, ${kit.color} 0%, #2C3E50 100%);">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">🥁 BEAT SEQUENCER</span>
        <span class="pattern-editor-pattern-name">${kit.name}</span>
      </div>
      <div class="pattern-editor-controls">
        <select id="beatSeqKit" style="background: rgba(0,0,0,0.3); border: none; color: white; padding: 4px 8px; border-radius: 4px;">
          ${Object.entries(BEAT_SEQUENCER_CONFIG.kits).map(([key, k]) =>
            `<option value="${key}" ${key === beatSequencerState.currentKit ? 'selected' : ''}>${k.name}</option>`
          ).join('')}
        </select>
        <button class="btn btn-small beat-seq-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="beat-seq-content" style="padding: 16px;">
      <!-- Transport & Settings -->
      <div class="beat-seq-transport" style="display: flex; gap: 12px; align-items: center; margin-bottom: 16px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">
        <button id="beatSeqPlay" style="width: 50px; height: 50px; border-radius: 50%; border: none; cursor: pointer; background: ${beatSequencerState.playing ? '#E74C3C' : '#2ECC71'}; color: white; font-size: 1.2rem;">
          ${beatSequencerState.playing ? '⏹' : '▶'}
        </button>
        <div style="flex: 1; display: flex; gap: 16px;">
          <div>
            <label style="font-size: 0.65rem; color: var(--muted);">BPM</label>
            <input type="number" id="beatSeqTempo" min="60" max="200" value="${beatSequencerState.tempo}"
                   style="width: 60px; padding: 6px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);" />
          </div>
          <div>
            <label style="font-size: 0.65rem; color: var(--muted);">Steps</label>
            <select id="beatSeqSteps" style="padding: 6px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">
              ${[16, 32, 64].map(s => `<option value="${s}" ${s === beatSequencerState.steps ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size: 0.65rem; color: var(--muted);">Swing</label>
            <select id="beatSeqSwing" style="padding: 6px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">
              ${BEAT_SEQUENCER_CONFIG.swingValues.map(s => `<option value="${s}" ${s === beatSequencerState.swing ? 'selected' : ''}>${s}%</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="display: flex; gap: 4px;">
          <button id="beatSeqClear" class="btn btn-small" title="Limpiar todo">🗑️ Clear</button>
          <button id="beatSeqRandomize" class="btn btn-small" title="Aleatorio">🎲 Random</button>
          <button id="beatSeqCopy" class="btn btn-small" title="Copiar a Arrangement">📋 Export</button>
        </div>
      </div>

      <!-- Step Indicator -->
      <div class="beat-seq-indicators" style="display: flex; gap: 2px; margin-bottom: 8px; padding-left: 100px;">
        ${Array(beatSequencerState.steps).fill(0).map((_, i) => `
          <div class="step-indicator" data-step="${i}"
               style="flex: 1; height: 8px; background: ${i % 4 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.05)'}; border-radius: 2px;
                      ${i === beatSequencerState.currentStep && beatSequencerState.playing ? 'background: var(--accent);' : ''}">
          </div>
        `).join('')}
      </div>

      <!-- Grid -->
      <div class="beat-seq-grid" style="display: flex; flex-direction: column; gap: 4px;">
        ${kit.sounds.map((sound, rowIndex) => `
          <div class="beat-seq-row" data-sound="${sound}" style="display: flex; gap: 2px; align-items: center;">
            <div class="sound-label" style="width: 100px; display: flex; align-items: center; gap: 4px;">
              <button class="mute-btn ${beatSequencerState.mutes[sound] ? 'muted' : ''}" data-sound="${sound}"
                      style="width: 20px; height: 20px; border-radius: 4px; border: none; cursor: pointer; font-size: 0.6rem;
                             background: ${beatSequencerState.mutes[sound] ? '#E74C3C' : 'rgba(255,255,255,0.1)'}; color: white;">
                M
              </button>
              <span style="font-size: 0.7rem; color: var(--text); text-transform: capitalize;">${sound.replace(/-/g, ' ')}</span>
            </div>
            ${Array(beatSequencerState.steps).fill(0).map((_, stepIndex) => {
              const stepValue = beatSequencerState.patterns[sound]?.[stepIndex] || 0;
              const isAccent = stepValue === 2;
              const isActive = stepValue > 0;
              const isBeat = stepIndex % 4 === 0;
              return `
                <button class="beat-step ${isActive ? 'active' : ''} ${isAccent ? 'accent' : ''}"
                        data-sound="${sound}" data-step="${stepIndex}"
                        style="flex: 1; height: 28px; border-radius: 4px; border: none; cursor: pointer;
                               background: ${isAccent ? kit.color : isActive ? `${kit.color}80` : isBeat ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)'};
                               transition: all 0.1s;">
                </button>
              `;
            }).join('')}
          </div>
        `).join('')}
      </div>

      <!-- Presets -->
      <div class="beat-seq-presets" style="margin-top: 16px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Presets Rápidos</div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          ${['Basic Rock', 'House', 'Trap', 'Breakbeat', 'Disco', 'Latin', 'DnB', 'Minimal'].map(preset => `
            <button class="beat-preset-btn" data-preset="${preset.toLowerCase().replace(' ', '-')}"
                    style="padding: 8px 12px; border-radius: 6px; border: none; cursor: pointer;
                           background: rgba(255,255,255,0.1); color: var(--text); font-size: 0.7rem;">
              ${preset}
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Event: Step click (toggle / accent / ghost)
  // Cycle: 0=off -> 1=normal -> 2=accent -> 3=ghost -> 0=off
  modal.querySelectorAll('.beat-step').forEach(step => {
    step.addEventListener('click', (e) => {
      const sound = e.target.dataset.sound;
      const stepIndex = parseInt(e.target.dataset.step, 10);
      const currentValue = beatSequencerState.patterns[sound][stepIndex];

      // Cycle: 0 -> 1 -> 2 -> 3 -> 0 (off -> normal -> accent -> ghost -> off)
      beatSequencerState.patterns[sound][stepIndex] = (currentValue + 1) % 4;

      const newValue = beatSequencerState.patterns[sound][stepIndex];
      const kitColor = BEAT_SEQUENCER_CONFIG.kits[beatSequencerState.currentKit].color;

      e.target.classList.toggle('active', newValue > 0);
      e.target.classList.toggle('accent', newValue === 2);
      e.target.classList.toggle('ghost', newValue === 3);

      // Estilos visuales por tipo de nota
      switch (newValue) {
        case 3: // Ghost note - más oscuro y semi-transparente
          e.target.style.background = `${kitColor}40`;
          e.target.style.border = `1px dashed ${kitColor}`;
          break;
        case 2: // Accent - color completo
          e.target.style.background = kitColor;
          e.target.style.border = 'none';
          break;
        case 1: // Normal - semi-transparente
          e.target.style.background = `${kitColor}80`;
          e.target.style.border = 'none';
          break;
        default: // Off
          e.target.style.background = 'rgba(255,255,255,0.03)';
          e.target.style.border = 'none';
      }
    });

    // Right click: ciclar entre accent (2) y ghost (3)
    step.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const sound = e.target.dataset.sound;
      const stepIndex = parseInt(e.target.dataset.step, 10);
      const currentValue = beatSequencerState.patterns[sound][stepIndex];
      const kitColor = BEAT_SEQUENCER_CONFIG.kits[beatSequencerState.currentKit].color;

      // Si es accent, cambiar a ghost; si no, poner accent
      if (currentValue === 2) {
        beatSequencerState.patterns[sound][stepIndex] = 3;
        e.target.classList.remove('accent');
        e.target.classList.add('active', 'ghost');
        e.target.style.background = `${kitColor}40`;
        e.target.style.border = `1px dashed ${kitColor}`;
      } else {
        beatSequencerState.patterns[sound][stepIndex] = 2;
        e.target.classList.remove('ghost');
        e.target.classList.add('active', 'accent');
        e.target.style.background = kitColor;
        e.target.style.border = 'none';
      }
    });
  });

  // Event: Mute button
  modal.querySelectorAll('.mute-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const sound = btn.dataset.sound;
      beatSequencerState.mutes[sound] = !beatSequencerState.mutes[sound];
      btn.classList.toggle('muted');
      btn.style.background = beatSequencerState.mutes[sound] ? '#E74C3C' : 'rgba(255,255,255,0.1)';
    });
  });

  // Event: Play/Stop
  modal.querySelector('#beatSeqPlay').addEventListener('click', (e) => {
    beatSequencerState.playing = !beatSequencerState.playing;
    e.target.textContent = beatSequencerState.playing ? '⏹' : '▶';
    e.target.style.background = beatSequencerState.playing ? '#E74C3C' : '#2ECC71';

    if (beatSequencerState.playing) {
      startBeatSequencerPlayback(modal);
    }
  });

  // Event: Clear all
  modal.querySelector('#beatSeqClear').addEventListener('click', () => {
    Object.keys(beatSequencerState.patterns).forEach(sound => {
      beatSequencerState.patterns[sound].fill(0);
    });
    modal.querySelectorAll('.beat-step').forEach(step => {
      step.classList.remove('active', 'accent');
      step.style.background = 'rgba(255,255,255,0.03)';
    });
    showToast('Patrón limpiado', { severity: 'info' });
  });

  // Event: Randomize
  modal.querySelector('#beatSeqRandomize').addEventListener('click', () => {
    const kit = BEAT_SEQUENCER_CONFIG.kits[beatSequencerState.currentKit];
    kit.sounds.forEach((sound, i) => {
      const density = i === 0 ? 0.7 : i < 3 ? 0.4 : 0.2; // kick more dense
      beatSequencerState.patterns[sound] = Array(beatSequencerState.steps).fill(0).map((_, step) => {
        if (Math.random() < density) {
          return Math.random() < 0.2 ? 2 : 1; // 20% chance accent
        }
        return 0;
      });
    });
    refreshBeatSequencerGrid(modal);
    showToast('Patrón aleatorio generado', { severity: 'success' });
  });

  // Event: Preset buttons
  modal.querySelectorAll('.beat-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyBeatSequencerPreset(btn.dataset.preset);
      refreshBeatSequencerGrid(modal);
      showToast(`Preset "${btn.textContent}" aplicado`, { severity: 'success' });
    });
  });

  // Event: Kit change
  modal.querySelector('#beatSeqKit').addEventListener('change', (e) => {
    beatSequencerState.currentKit = e.target.value;
    // Reload modal with new kit
    openBeatSequencer(trackId);
  });

  // Event: Close
  modal.querySelector('.beat-seq-close').addEventListener('click', () => {
    beatSequencerState.playing = false;
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  });

  requestAnimationFrame(() => modal.classList.add('open'));
}

/**
 * Inicia la reproducción del Beat Sequencer
 */
function startBeatSequencerPlayback(modal) {
  const stepTime = (60 / beatSequencerState.tempo / 4) * 1000; // 16th notes

  function playStep() {
    if (!beatSequencerState.playing) return;

    // Update visual indicators
    modal.querySelectorAll('.step-indicator').forEach((ind, i) => {
      ind.style.background = i === beatSequencerState.currentStep ? 'var(--accent)' : (i % 4 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.05)');
    });

    // Play sounds
    // stepValue: 0=off, 1=normal, 2=accent, 3=ghost
    const kit = BEAT_SEQUENCER_CONFIG.kits[beatSequencerState.currentKit];
    kit.sounds.forEach(sound => {
      if (beatSequencerState.mutes[sound]) return;
      const stepValue = beatSequencerState.patterns[sound]?.[beatSequencerState.currentStep];
      if (stepValue > 0) {
        let velocity;
        switch (stepValue) {
          case 3: // Ghost note
            velocity = BEAT_SEQUENCER_CONFIG.ghostVelocity;
            break;
          case 2: // Accent
            velocity = BEAT_SEQUENCER_CONFIG.accentVelocity;
            break;
          default: // Normal (1)
            velocity = BEAT_SEQUENCER_CONFIG.normalVelocity;
        }
        // Trigger sound with velocity and hi-hat openness support
        if (typeof triggerDrumSound === 'function') {
          const extraParams = {};
          // Para hi-hat, detectar si es open o closed
          if (sound.includes('hihat') || sound.includes('openhat')) {
            extraParams.openness = sound.includes('open') ? 0.8 : 0;
          }
          triggerDrumSound(sound, velocity / 127, extraParams);
        }
      }
    });

    // Advance step
    beatSequencerState.currentStep = (beatSequencerState.currentStep + 1) % beatSequencerState.steps;

    // Schedule next step
    if (beatSequencerState.playing) {
      setTimeout(playStep, stepTime);
    }
  }

  playStep();
}

/**
 * Aplica un preset al Beat Sequencer
 */
function applyBeatSequencerPreset(presetName) {
  const presets = {
    'basic-rock': {
      kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      'hihat-close': [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]
    },
    'house': {
      kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
      'hihat-close': [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
      clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0]
    },
    'trap': {
      kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1],
      'hihat-close': [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
    },
    'breakbeat': {
      kick: [1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0],
      'hihat-close': [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]
    },
    'disco': {
      kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
      'hihat-open': [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
      'hihat-close': [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]
    },
    'latin': {
      kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0],
      'conga-low': [0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],
      'conga-hi': [0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0]
    },
    'dnb': {
      kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1],
      'hihat-close': [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]
    },
    'minimal': {
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      rimshot: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0]
    }
  };

  const preset = presets[presetName];
  if (!preset) return;

  // Clear all patterns first
  Object.keys(beatSequencerState.patterns).forEach(sound => {
    beatSequencerState.patterns[sound].fill(0);
  });

  // Apply preset patterns
  Object.entries(preset).forEach(([sound, pattern]) => {
    if (beatSequencerState.patterns[sound]) {
      pattern.forEach((val, i) => {
        if (i < beatSequencerState.patterns[sound].length) {
          beatSequencerState.patterns[sound][i] = val;
        }
      });
    }
  });
}

/**
 * Refresca la visualización del grid del Beat Sequencer
 */
function refreshBeatSequencerGrid(modal) {
  const kitColor = BEAT_SEQUENCER_CONFIG.kits[beatSequencerState.currentKit].color;

  modal.querySelectorAll('.beat-step').forEach(step => {
    const sound = step.dataset.sound;
    const stepIndex = parseInt(step.dataset.step, 10);
    const value = beatSequencerState.patterns[sound]?.[stepIndex] || 0;

    step.classList.toggle('active', value > 0);
    step.classList.toggle('accent', value === 2);
    step.style.background = value === 2 ? kitColor : value === 1 ? `${kitColor}80` : 'rgba(255,255,255,0.03)';
  });
}

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  window.beatSequencerState = beatSequencerState;
  window.openBeatSequencer = openBeatSequencer;
  window.startBeatSequencerPlayback = startBeatSequencerPlayback;
  window.applyBeatSequencerPreset = applyBeatSequencerPreset;
  window.refreshBeatSequencerGrid = refreshBeatSequencerGrid;

  console.log('[BeatSequencer] Subsistema cargado (5 funciones/estados exportados)');

})();
