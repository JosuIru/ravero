/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Sistema Snap to Grid                ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema unificado de snap-to-grid para:                                 ║
 * ║  - Arrangement (timeline, clips)                                         ║
 * ║  - Piano Roll (notas MIDI)                                               ║
 * ║  - Automation Lanes                                                      ║
 * ║  Soporta valores musicales, triplets, dotted notes y bypass temporal     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN DE SNAP
  // ============================================

  const SNAP_VALUES = {
    off:      { label: 'Off',     beats: 0,        steps: 0 },
    '1':      { label: '1 Bar',   beats: 4,        steps: 16 },
    '1/2':    { label: '1/2',     beats: 2,        steps: 8 },
    '1/4':    { label: '1/4',     beats: 1,        steps: 4 },
    '1/8':    { label: '1/8',     beats: 0.5,      steps: 2 },
    '1/16':   { label: '1/16',    beats: 0.25,     steps: 1 },
    '1/32':   { label: '1/32',    beats: 0.125,    steps: 0.5 },
    '1/4T':   { label: '1/4 T',   beats: 2/3,      steps: 2.667, triplet: true },
    '1/8T':   { label: '1/8 T',   beats: 1/3,      steps: 1.333, triplet: true },
    '1/16T':  { label: '1/16 T',  beats: 1/6,      steps: 0.667, triplet: true },
    '1/4D':   { label: '1/4 D',   beats: 1.5,      steps: 6,     dotted: true },
    '1/8D':   { label: '1/8 D',   beats: 0.75,     steps: 3,     dotted: true },
    '1/16D':  { label: '1/16 D',  beats: 0.375,    steps: 1.5,   dotted: true },
  };

  const STORAGE_KEY = 'ngm-snap-config';
  const DEFAULT_SNAP = '1/16';

  // ============================================
  // CLASE: SnapGridSystem
  // ============================================

  class SnapGridSystem {
    constructor(options = {}) {
      this.stepsPerBeat = options.stepsPerBeat || 4;
      this.currentValue = DEFAULT_SNAP;
      this.enabled = true;
      this.bypassActive = false;
      this.magneticThreshold = options.magneticThreshold || 0.3; // 30% del step

      // Callbacks
      this.onSnapChange = options.onSnapChange || null;

      // Cargar configuración
      this._loadFromStorage();

      // Event listeners para bypass temporal
      this._setupBypassListeners();
    }

    // ============================================
    // SNAP VALUES
    // ============================================

    get snapValue() {
      return SNAP_VALUES[this.currentValue] || SNAP_VALUES[DEFAULT_SNAP];
    }

    get snapSteps() {
      return this.snapValue.steps;
    }

    get snapBeats() {
      return this.snapValue.beats;
    }

    get isEnabled() {
      return this.enabled && !this.bypassActive && this.currentValue !== 'off';
    }

    getAvailableSnapValues() {
      return Object.entries(SNAP_VALUES).map(([key, value]) => ({
        key,
        ...value
      }));
    }

    setSnapValue(valueKey) {
      if (!SNAP_VALUES[valueKey]) {
        console.warn(`[SnapGrid] Valor de snap no válido: ${valueKey}`);
        return;
      }

      const previousValue = this.currentValue;
      this.currentValue = valueKey;
      this._saveToStorage();

      if (this.onSnapChange) {
        this.onSnapChange({
          previous: previousValue,
          current: valueKey,
          snapValue: this.snapValue
        });
      }

      this._updateUI();
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      this._saveToStorage();
      this._updateUI();
    }

    toggle() {
      this.setEnabled(!this.enabled);
    }

    // ============================================
    // SNAP CALCULATION
    // ============================================

    /**
     * Aplica snap a una posición en steps
     * @param {number} position - Posición actual en steps
     * @param {object} options - Opciones adicionales
     * @returns {number} Posición snapeada
     */
    snapToGrid(position, options = {}) {
      if (!this.isEnabled) return position;

      const snapSteps = options.customSnap || this.snapSteps;
      if (snapSteps <= 0) return position;

      // Snap básico (redondear al más cercano)
      const snappedPosition = Math.round(position / snapSteps) * snapSteps;

      // Snap magnético (solo si está dentro del threshold)
      if (options.magnetic) {
        const distance = Math.abs(position - snappedPosition);
        const threshold = snapSteps * this.magneticThreshold;

        if (distance > threshold) {
          return position; // No snap si está fuera del threshold
        }
      }

      return snappedPosition;
    }

    /**
     * Aplica snap a una posición en beats
     * @param {number} beats - Posición en beats
     * @returns {number} Posición snapeada en beats
     */
    snapBeatsToGrid(beats) {
      if (!this.isEnabled) return beats;

      const snapBeats = this.snapBeats;
      if (snapBeats <= 0) return beats;

      return Math.round(beats / snapBeats) * snapBeats;
    }

    /**
     * Aplica snap a una duración
     * @param {number} duration - Duración en steps
     * @param {number} minDuration - Duración mínima (default: 1 step)
     * @returns {number} Duración snapeada
     */
    snapDuration(duration, minDuration = 1) {
      if (!this.isEnabled) return Math.max(minDuration, duration);

      const snapSteps = this.snapSteps;
      if (snapSteps <= 0) return Math.max(minDuration, duration);

      const snappedDuration = Math.round(duration / snapSteps) * snapSteps;
      return Math.max(minDuration, snappedDuration);
    }

    /**
     * Obtiene el step anterior más cercano
     * @param {number} position - Posición actual
     * @returns {number} Posición del step anterior
     */
    getPreviousSnapPoint(position) {
      const snapSteps = this.snapSteps;
      if (snapSteps <= 0) return Math.floor(position);
      return Math.floor(position / snapSteps) * snapSteps;
    }

    /**
     * Obtiene el step siguiente más cercano
     * @param {number} position - Posición actual
     * @returns {number} Posición del step siguiente
     */
    getNextSnapPoint(position) {
      const snapSteps = this.snapSteps;
      if (snapSteps <= 0) return Math.ceil(position);
      return Math.ceil(position / snapSteps) * snapSteps;
    }

    /**
     * Calcula los puntos de grid visibles en un rango
     * @param {number} startStep - Step inicial
     * @param {number} endStep - Step final
     * @returns {number[]} Array de posiciones de grid
     */
    getGridPoints(startStep, endStep) {
      const snapSteps = this.snapSteps || 1;
      const points = [];

      const firstPoint = Math.ceil(startStep / snapSteps) * snapSteps;
      for (let point = firstPoint; point <= endStep; point += snapSteps) {
        points.push(point);
      }

      return points;
    }

    // ============================================
    // BYPASS TEMPORAL (Alt/Option key)
    // ============================================

    _setupBypassListeners() {
      if (typeof document === 'undefined') return;

      document.addEventListener('keydown', (event) => {
        if (event.altKey && !this.bypassActive) {
          this.bypassActive = true;
          document.body.classList.add('snap-bypass-active');
          this._dispatchEvent('bypassstart');
        }
      });

      document.addEventListener('keyup', (event) => {
        if (!event.altKey && this.bypassActive) {
          this.bypassActive = false;
          document.body.classList.remove('snap-bypass-active');
          this._dispatchEvent('bypassend');
        }
      });

      // Si pierde el foco, desactivar bypass
      window.addEventListener('blur', () => {
        if (this.bypassActive) {
          this.bypassActive = false;
          document.body.classList.remove('snap-bypass-active');
        }
      });
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _saveToStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          currentValue: this.currentValue,
          enabled: this.enabled,
          magneticThreshold: this.magneticThreshold
        }));
      } catch (error) {
        console.error('[SnapGrid] Error guardando configuración:', error);
      }
    }

    _loadFromStorage() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const config = JSON.parse(stored);
          this.currentValue = config.currentValue || DEFAULT_SNAP;
          this.enabled = config.enabled !== false;
          this.magneticThreshold = config.magneticThreshold || 0.3;
        }
      } catch (error) {
        console.error('[SnapGrid] Error cargando configuración:', error);
      }
    }

    // ============================================
    // UI
    // ============================================

    _updateUI() {
      const snapSelect = document.querySelector('#snapGridSelect');
      if (snapSelect) {
        snapSelect.value = this.currentValue;
      }

      const snapToggle = document.querySelector('#snapGridToggle');
      if (snapToggle) {
        snapToggle.classList.toggle('active', this.enabled);
        snapToggle.textContent = this.enabled ? 'Snap On' : 'Snap Off';
      }

      // Actualizar display de valor actual
      const snapDisplay = document.querySelector('#snapGridDisplay');
      if (snapDisplay) {
        snapDisplay.textContent = this.snapValue.label;
      }

      // Clase en el body para styling condicional
      document.body.classList.toggle('snap-enabled', this.isEnabled);
    }

    createUIElements() {
      // Crear selector de snap
      const container = document.createElement('div');
      container.className = 'snap-grid-controls';
      container.innerHTML = `
        <button id="snapGridToggle" class="btn btn-small ${this.enabled ? 'active' : ''}" title="Activar/desactivar snap (mantén Alt para bypass temporal)">
          ${this.enabled ? 'Snap On' : 'Snap Off'}
        </button>
        <select id="snapGridSelect" class="snap-grid-select" title="Valor de snap">
          ${Object.entries(SNAP_VALUES).map(([key, value]) => `
            <option value="${key}" ${key === this.currentValue ? 'selected' : ''}>
              ${value.label}
            </option>
          `).join('')}
        </select>
        <span id="snapGridDisplay" class="snap-grid-display">${this.snapValue.label}</span>
      `;

      // Event listeners
      const toggle = container.querySelector('#snapGridToggle');
      toggle.addEventListener('click', () => this.toggle());

      const select = container.querySelector('#snapGridSelect');
      select.addEventListener('change', (event) => this.setSnapValue(event.target.value));

      return container;
    }

    // ============================================
    // EVENTOS
    // ============================================

    _dispatchEvent(eventName, detail = {}) {
      document.dispatchEvent(new CustomEvent(`snapgrid:${eventName}`, {
        detail: { ...detail, snapSystem: this }
      }));
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let snapGridInstance = null;

  function getSnapGrid() {
    if (!snapGridInstance) {
      snapGridInstance = new SnapGridSystem();
    }
    return snapGridInstance;
  }

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Función simple para snap de posición
   */
  function snapPosition(position) {
    return getSnapGrid().snapToGrid(position);
  }

  /**
   * Función simple para snap magnético
   */
  function snapPositionMagnetic(position) {
    return getSnapGrid().snapToGrid(position, { magnetic: true });
  }

  /**
   * Función simple para snap de duración
   */
  function snapDuration(duration, minDuration = 1) {
    return getSnapGrid().snapDuration(duration, minDuration);
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      SnapGridSystem,
      getSnapGrid,
      snapPosition,
      snapPositionMagnetic,
      snapDuration,
      SNAP_VALUES
    };
  }

  if (typeof window !== 'undefined') {
    window.SnapGridSystem = SnapGridSystem;
    window.getSnapGrid = getSnapGrid;
    window.snapPosition = snapPosition;
    window.snapPositionMagnetic = snapPositionMagnetic;
    window.snapDuration = snapDuration;
    window.SNAP_VALUES = SNAP_VALUES;
  }

})();
