/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Polyrhythm UI                       ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  UI para configurar steps por pista (polirritmos):                       ║
 * ║  - Input de longitud por pista (1-64 steps)                              ║
 * ║  - Visualización adaptativa del grid                                     ║
 * ║  - Indicador visual del LCM                                              ║
 * ║  - Presets de polirritmos comunes                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STORAGE_KEY = 'ngm-polyrhythm-config';
  const DEFAULT_STEPS = 16;
  const MIN_STEPS = 1;
  const MAX_STEPS = 64;

  // Presets de polirritmos comunes
  const POLYRHYTHM_PRESETS = {
    standard: {
      name: 'Standard 16',
      description: 'Todas las pistas en 16 steps',
      lengths: [16, 16, 16, 16, 16, 16, 16, 16]
    },
    '3vs4': {
      name: '3 vs 4',
      description: 'Polirritmo clásico de 3 contra 4',
      lengths: [12, 16, 12, 16, 12, 16, 12, 16]
    },
    '5vs4': {
      name: '5 vs 4',
      description: 'Polirritmo de 5 contra 4',
      lengths: [20, 16, 20, 16, 20, 16, 20, 16]
    },
    '7vs4': {
      name: '7 vs 4',
      description: 'Polirritmo de 7 contra 4',
      lengths: [28, 16, 28, 16, 28, 16, 28, 16]
    },
    euclidean: {
      name: 'Euclidiano Mix',
      description: 'Mezcla de longitudes euclidianas',
      lengths: [16, 12, 8, 5, 16, 7, 9, 11]
    },
    african: {
      name: 'Africano 12/8',
      description: 'Inspirado en patrones africanos',
      lengths: [12, 12, 6, 8, 12, 4, 6, 12]
    },
    minimal: {
      name: 'Techno Minimal',
      description: 'Variaciones sutiles para techno',
      lengths: [16, 16, 15, 16, 17, 16, 16, 14]
    },
    chaos: {
      name: 'Caos Controlado',
      description: 'Longitudes primas para máxima complejidad',
      lengths: [7, 11, 13, 5, 17, 19, 23, 3]
    }
  };

  // ============================================
  // CLASE: PolyrhythmUI
  // ============================================

  class PolyrhythmUI {
    constructor(options = {}) {
      this.container = null;
      this.trackLengths = new Array(options.numTracks || 8).fill(DEFAULT_STEPS);
      this.numTracks = options.numTracks || 8;
      this.trackNames = options.trackNames || [];

      // Callbacks
      this.onLengthChange = options.onLengthChange || null;
      this.onPresetApplied = options.onPresetApplied || null;

      // Estado
      this.lcm = DEFAULT_STEPS;

      this._loadFromStorage();
    }

    // ============================================
    // CÁLCULO DE LCM
    // ============================================

    _gcd(a, b) {
      return b === 0 ? a : this._gcd(b, a % b);
    }

    _lcm(a, b) {
      return (a * b) / this._gcd(a, b);
    }

    _calculateLcm() {
      let result = 1;
      for (const length of this.trackLengths) {
        result = this._lcm(result, length);
        // Limitar a un valor razonable
        if (result > 1000) {
          result = 1000;
          break;
        }
      }
      this.lcm = result;
      return result;
    }

    // ============================================
    // API PÚBLICA
    // ============================================

    setTrackLength(trackIndex, length) {
      if (trackIndex < 0 || trackIndex >= this.numTracks) return false;

      const clampedLength = Math.max(MIN_STEPS, Math.min(MAX_STEPS, length));
      this.trackLengths[trackIndex] = clampedLength;

      this._calculateLcm();
      this._updateUI();
      this._saveToStorage();
      this._notifyChange(trackIndex, clampedLength);

      return true;
    }

    getTrackLength(trackIndex) {
      return this.trackLengths[trackIndex] || DEFAULT_STEPS;
    }

    getAllLengths() {
      return [...this.trackLengths];
    }

    getLcm() {
      return this.lcm;
    }

    applyPreset(presetId) {
      const preset = POLYRHYTHM_PRESETS[presetId];
      if (!preset) return false;

      for (let i = 0; i < this.numTracks; i++) {
        this.trackLengths[i] = preset.lengths[i] || DEFAULT_STEPS;
      }

      this._calculateLcm();
      this._updateUI();
      this._saveToStorage();

      if (this.onPresetApplied) {
        this.onPresetApplied(presetId, preset);
      }

      // Notificar cambio para todas las pistas
      for (let i = 0; i < this.numTracks; i++) {
        this._notifyChange(i, this.trackLengths[i]);
      }

      return true;
    }

    reset() {
      this.trackLengths.fill(DEFAULT_STEPS);
      this._calculateLcm();
      this._updateUI();
      this._saveToStorage();

      for (let i = 0; i < this.numTracks; i++) {
        this._notifyChange(i, DEFAULT_STEPS);
      }
    }

    // ============================================
    // UI
    // ============================================

    mount(container) {
      this.container = container;
      this._render();
      this._attachEvents();
    }

    _render() {
      if (!this.container) return;

      this._calculateLcm();

      this.container.innerHTML = `
        <div class="polyrhythm-panel">
          <div class="polyrhythm-header">
            <h4>Polirritmos - Steps por Pista</h4>
            <div class="polyrhythm-lcm">
              LCM: <span class="lcm-value">${this.lcm}</span> steps
            </div>
          </div>

          <div class="polyrhythm-presets">
            <label>Preset:</label>
            <select class="polyrhythm-preset-select">
              <option value="">Seleccionar...</option>
              ${Object.entries(POLYRHYTHM_PRESETS).map(([id, preset]) =>
                `<option value="${id}" title="${preset.description}">${preset.name}</option>`
              ).join('')}
            </select>
            <button class="polyrhythm-reset-btn btn btn-small">Reset 16</button>
          </div>

          <div class="polyrhythm-tracks">
            ${this.trackLengths.map((length, i) => this._renderTrackControl(i, length)).join('')}
          </div>

          <div class="polyrhythm-visualization">
            <canvas class="polyrhythm-canvas" width="400" height="100"></canvas>
          </div>
        </div>
      `;

      this._drawVisualization();
    }

    _renderTrackControl(trackIndex, length) {
      const trackName = this.trackNames[trackIndex] || `Track ${trackIndex + 1}`;
      const ratio = (length / DEFAULT_STEPS * 100).toFixed(0);

      return `
        <div class="polyrhythm-track" data-track="${trackIndex}">
          <span class="track-name">${trackName}</span>
          <div class="track-length-control">
            <button class="length-btn minus" data-track="${trackIndex}" data-action="minus">-</button>
            <input type="number"
                   class="track-length-input"
                   data-track="${trackIndex}"
                   min="${MIN_STEPS}"
                   max="${MAX_STEPS}"
                   value="${length}" />
            <button class="length-btn plus" data-track="${trackIndex}" data-action="plus">+</button>
          </div>
          <span class="track-ratio ${ratio !== '100' ? 'highlight' : ''}">${ratio}%</span>
          <div class="track-length-bar" style="width: ${Math.min(100, length / MAX_STEPS * 100)}%"></div>
        </div>
      `;
    }

    _updateUI() {
      if (!this.container) return;

      // Actualizar LCM
      const lcmEl = this.container.querySelector('.lcm-value');
      if (lcmEl) {
        lcmEl.textContent = this.lcm;
        lcmEl.classList.toggle('warning', this.lcm > 64);
      }

      // Actualizar cada track
      this.trackLengths.forEach((length, i) => {
        const input = this.container.querySelector(`.track-length-input[data-track="${i}"]`);
        if (input) input.value = length;

        const ratio = this.container.querySelector(`.polyrhythm-track[data-track="${i}"] .track-ratio`);
        if (ratio) {
          const ratioValue = (length / DEFAULT_STEPS * 100).toFixed(0);
          ratio.textContent = `${ratioValue}%`;
          ratio.classList.toggle('highlight', ratioValue !== '100');
        }

        const bar = this.container.querySelector(`.polyrhythm-track[data-track="${i}"] .track-length-bar`);
        if (bar) {
          bar.style.width = `${Math.min(100, length / MAX_STEPS * 100)}%`;
        }
      });

      this._drawVisualization();
    }

    _drawVisualization() {
      const canvas = this.container?.querySelector('.polyrhythm-canvas');
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;

      // Limpiar
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(0, 0, width, height);

      // Dibujar grid para visualizar cómo se alinean los patrones
      const trackHeight = height / this.numTracks;
      const stepWidth = width / this.lcm;

      // Colores para tracks
      const colors = [
        '#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3',
        '#54a0ff', '#5f27cd', '#00d2d3', '#1dd1a1'
      ];

      this.trackLengths.forEach((length, trackIndex) => {
        const y = trackIndex * trackHeight;
        const color = colors[trackIndex % colors.length];

        // Dibujar steps activos
        for (let step = 0; step < this.lcm; step++) {
          const localStep = step % length;
          const x = step * stepWidth;

          // Marcar inicio de cada ciclo
          if (localStep === 0 && step > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.fillRect(x, y, 1, trackHeight);
          }

          // Dibujar step
          ctx.fillStyle = localStep === 0 ? color : `${color}44`;
          ctx.fillRect(x + 1, y + 2, stepWidth - 2, trackHeight - 4);
        }
      });

      // Líneas de división del LCM
      ctx.strokeStyle = 'rgba(154, 255, 228, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, height);
      ctx.moveTo(width, 0);
      ctx.lineTo(width, height);
      ctx.stroke();
    }

    // ============================================
    // EVENTOS
    // ============================================

    _attachEvents() {
      if (!this.container) return;

      // Inputs de longitud
      this.container.querySelectorAll('.track-length-input').forEach(input => {
        input.addEventListener('change', (e) => {
          const trackIndex = parseInt(e.target.dataset.track, 10);
          const value = parseInt(e.target.value, 10);
          this.setTrackLength(trackIndex, value);
        });
      });

      // Botones +/-
      this.container.querySelectorAll('.length-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const trackIndex = parseInt(e.target.dataset.track, 10);
          const action = e.target.dataset.action;
          const currentLength = this.trackLengths[trackIndex];
          const newLength = action === 'plus' ? currentLength + 1 : currentLength - 1;
          this.setTrackLength(trackIndex, newLength);
        });
      });

      // Selector de presets
      const presetSelect = this.container.querySelector('.polyrhythm-preset-select');
      if (presetSelect) {
        presetSelect.addEventListener('change', (e) => {
          if (e.target.value) {
            this.applyPreset(e.target.value);
            e.target.value = ''; // Reset select
          }
        });
      }

      // Botón reset
      const resetBtn = this.container.querySelector('.polyrhythm-reset-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => this.reset());
      }
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _saveToStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.trackLengths));
      } catch (e) {
        console.error('[PolyrhythmUI] Error guardando:', e);
      }
    }

    _loadFromStorage() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const lengths = JSON.parse(stored);
          if (Array.isArray(lengths)) {
            for (let i = 0; i < Math.min(lengths.length, this.numTracks); i++) {
              this.trackLengths[i] = lengths[i] || DEFAULT_STEPS;
            }
            this._calculateLcm();
          }
        }
      } catch (e) {
        console.error('[PolyrhythmUI] Error cargando:', e);
      }
    }

    // ============================================
    // CALLBACKS
    // ============================================

    _notifyChange(trackIndex, length) {
      if (this.onLengthChange) {
        this.onLengthChange({
          trackIndex,
          length,
          allLengths: this.getAllLengths(),
          lcm: this.lcm
        });
      }

      document.dispatchEvent(new CustomEvent('polyrhythm:change', {
        detail: {
          trackIndex,
          length,
          allLengths: this.getAllLengths(),
          lcm: this.lcm
        }
      }));
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let polyrhythmUIInstance = null;

  function getPolyrhythmUI(options) {
    if (!polyrhythmUIInstance) {
      polyrhythmUIInstance = new PolyrhythmUI(options);
    }
    return polyrhythmUIInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PolyrhythmUI, getPolyrhythmUI, POLYRHYTHM_PRESETS };
  }

  if (typeof window !== 'undefined') {
    window.PolyrhythmUI = PolyrhythmUI;
    window.getPolyrhythmUI = getPolyrhythmUI;
    window.POLYRHYTHM_PRESETS = POLYRHYTHM_PRESETS;
  }

})();
