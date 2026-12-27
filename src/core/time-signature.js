/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Sistema de Time Signatures          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Soporte para compases variables (3/4, 4/4, 5/4, 6/8, 7/8, etc.):        ║
 * ║  - Selector de time signature                                            ║
 * ║  - Cálculo de steps por compás                                           ║
 * ║  - Agrupaciones visuales de beats                                        ║
 * ║  - Sincronización con transport                                          ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // TIME SIGNATURES PREDEFINIDAS
  // ============================================

  const TIME_SIGNATURES = {
    '4/4': { numerator: 4, denominator: 4, label: '4/4', stepsPerBeat: 4 },
    '3/4': { numerator: 3, denominator: 4, label: '3/4', stepsPerBeat: 4 },
    '2/4': { numerator: 2, denominator: 4, label: '2/4', stepsPerBeat: 4 },
    '5/4': { numerator: 5, denominator: 4, label: '5/4', stepsPerBeat: 4 },
    '6/4': { numerator: 6, denominator: 4, label: '6/4', stepsPerBeat: 4 },
    '7/4': { numerator: 7, denominator: 4, label: '7/4', stepsPerBeat: 4 },
    '6/8': { numerator: 6, denominator: 8, label: '6/8', stepsPerBeat: 2, grouping: [3, 3] },
    '9/8': { numerator: 9, denominator: 8, label: '9/8', stepsPerBeat: 2, grouping: [3, 3, 3] },
    '12/8': { numerator: 12, denominator: 8, label: '12/8', stepsPerBeat: 2, grouping: [3, 3, 3, 3] },
    '7/8': { numerator: 7, denominator: 8, label: '7/8', stepsPerBeat: 2, grouping: [2, 2, 3] },
    '5/8': { numerator: 5, denominator: 8, label: '5/8', stepsPerBeat: 2, grouping: [2, 3] },
    '11/8': { numerator: 11, denominator: 8, label: '11/8', stepsPerBeat: 2, grouping: [3, 3, 3, 2] },
  };

  const STORAGE_KEY = 'ngm-time-signature';
  const DEFAULT_TIME_SIGNATURE = '4/4';

  // ============================================
  // CLASE: TimeSignatureSystem
  // ============================================

  class TimeSignatureSystem {
    constructor(options = {}) {
      this.currentSignature = DEFAULT_TIME_SIGNATURE;
      this.stepsPerBeat = options.stepsPerBeat || 4;

      // Callbacks
      this.onSignatureChange = options.onSignatureChange || null;

      this._loadFromStorage();
    }

    // ============================================
    // GETTERS
    // ============================================

    get signature() {
      return TIME_SIGNATURES[this.currentSignature] || TIME_SIGNATURES[DEFAULT_TIME_SIGNATURE];
    }

    get numerator() {
      return this.signature.numerator;
    }

    get denominator() {
      return this.signature.denominator;
    }

    get beatsPerBar() {
      return this.numerator;
    }

    /**
     * Calcula los steps por compás basado en la fórmula:
     * stepsPerBar = numerator * stepsPerBeat * (4 / denominator)
     */
    get stepsPerBar() {
      const baseStepsPerBeat = this.signature.stepsPerBeat || this.stepsPerBeat;
      const denominatorFactor = 4 / this.denominator;
      return Math.round(this.numerator * baseStepsPerBeat * denominatorFactor);
    }

    /**
     * Obtiene la agrupación de beats (para compases como 7/8 = 2+2+3)
     */
    get grouping() {
      return this.signature.grouping || Array(this.numerator).fill(1);
    }

    get label() {
      return this.signature.label;
    }

    // ============================================
    // MÉTODOS
    // ============================================

    setTimeSignature(signatureKey) {
      if (!TIME_SIGNATURES[signatureKey]) {
        console.warn(`[TimeSignature] Firma no válida: ${signatureKey}`);
        return false;
      }

      const previousSignature = this.currentSignature;
      this.currentSignature = signatureKey;
      this._saveToStorage();

      if (this.onSignatureChange) {
        this.onSignatureChange({
          previous: previousSignature,
          current: signatureKey,
          signature: this.signature,
          stepsPerBar: this.stepsPerBar
        });
      }

      this._updateUI();
      this._dispatchEvent('change');

      return true;
    }

    setCustomSignature(numerator, denominator) {
      if (numerator < 1 || numerator > 15) {
        console.warn('[TimeSignature] Numerador debe ser 1-15');
        return false;
      }
      if (![2, 4, 8, 16].includes(denominator)) {
        console.warn('[TimeSignature] Denominador debe ser 2, 4, 8 o 16');
        return false;
      }

      const key = `${numerator}/${denominator}`;

      // Añadir firma personalizada si no existe
      if (!TIME_SIGNATURES[key]) {
        TIME_SIGNATURES[key] = {
          numerator,
          denominator,
          label: key,
          stepsPerBeat: denominator >= 8 ? 2 : 4
        };
      }

      return this.setTimeSignature(key);
    }

    getAvailableSignatures() {
      return Object.entries(TIME_SIGNATURES).map(([key, sig]) => ({
        key,
        ...sig,
        stepsPerBar: this._calculateStepsPerBar(sig)
      }));
    }

    _calculateStepsPerBar(signature) {
      const baseStepsPerBeat = signature.stepsPerBeat || this.stepsPerBeat;
      const denominatorFactor = 4 / signature.denominator;
      return Math.round(signature.numerator * baseStepsPerBeat * denominatorFactor);
    }

    /**
     * Calcula la posición del compás y beat dados los steps
     */
    getBarBeatPosition(absoluteStep) {
      const stepsPerBar = this.stepsPerBar;
      const currentBar = Math.floor(absoluteStep / stepsPerBar);
      const stepInBar = absoluteStep % stepsPerBar;

      // Calcular beat considerando agrupaciones
      const grouping = this.grouping;
      let beat = 0;
      let stepsAccumulated = 0;
      const stepsPerGroupUnit = this.denominator >= 8 ? 2 : 4;

      for (let i = 0; i < grouping.length; i++) {
        const groupSteps = grouping[i] * stepsPerGroupUnit;
        if (stepInBar < stepsAccumulated + groupSteps) {
          beat = i;
          break;
        }
        stepsAccumulated += groupSteps;
      }

      return {
        bar: currentBar,
        beat,
        stepInBar,
        stepInBeat: stepInBar - stepsAccumulated
      };
    }

    /**
     * Genera puntos de grid para visualización
     */
    getGridPoints(totalSteps) {
      const stepsPerBar = this.stepsPerBar;
      const grouping = this.grouping;
      const stepsPerGroupUnit = this.denominator >= 8 ? 2 : 4;

      const points = {
        bars: [],
        beats: [],
        subdivisions: []
      };

      // Barras
      for (let step = 0; step <= totalSteps; step += stepsPerBar) {
        points.bars.push(step);
      }

      // Beats (respetando agrupaciones)
      let currentStep = 0;
      while (currentStep <= totalSteps) {
        for (const groupSize of grouping) {
          const groupSteps = groupSize * stepsPerGroupUnit;
          if (currentStep > 0 && currentStep <= totalSteps) {
            points.beats.push(currentStep);
          }
          currentStep += groupSteps;
        }
      }

      // Subdivisiones (cada step)
      for (let step = 0; step <= totalSteps; step++) {
        if (!points.bars.includes(step) && !points.beats.includes(step)) {
          points.subdivisions.push(step);
        }
      }

      return points;
    }

    // ============================================
    // UI
    // ============================================

    createSelectorUI() {
      const container = document.createElement('div');
      container.className = 'time-signature-selector';

      container.innerHTML = `
        <select id="timeSignatureSelect" class="time-signature-select" title="Compás">
          ${Object.entries(TIME_SIGNATURES).map(([key, sig]) => `
            <option value="${key}" ${key === this.currentSignature ? 'selected' : ''}>
              ${sig.label}
            </option>
          `).join('')}
        </select>
        <span class="time-signature-info" id="timeSignatureInfo">
          ${this.stepsPerBar} steps/bar
        </span>
      `;

      const select = container.querySelector('#timeSignatureSelect');
      select.addEventListener('change', (event) => {
        this.setTimeSignature(event.target.value);
      });

      return container;
    }

    _updateUI() {
      const select = document.querySelector('#timeSignatureSelect');
      if (select) {
        select.value = this.currentSignature;
      }

      const info = document.querySelector('#timeSignatureInfo');
      if (info) {
        info.textContent = `${this.stepsPerBar} steps/bar`;
      }
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _saveToStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, this.currentSignature);
      } catch (error) {
        console.error('[TimeSignature] Error guardando:', error);
      }
    }

    _loadFromStorage() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored && TIME_SIGNATURES[stored]) {
          this.currentSignature = stored;
        }
      } catch (error) {
        console.error('[TimeSignature] Error cargando:', error);
      }
    }

    // ============================================
    // EVENTOS
    // ============================================

    _dispatchEvent(eventName) {
      document.dispatchEvent(new CustomEvent(`timesignature:${eventName}`, {
        detail: {
          signature: this.signature,
          stepsPerBar: this.stepsPerBar,
          grouping: this.grouping
        }
      }));
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let timeSignatureInstance = null;

  function getTimeSignature() {
    if (!timeSignatureInstance) {
      timeSignatureInstance = new TimeSignatureSystem();
    }
    return timeSignatureInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TimeSignatureSystem, getTimeSignature, TIME_SIGNATURES };
  }

  if (typeof window !== 'undefined') {
    window.TimeSignatureSystem = TimeSignatureSystem;
    window.getTimeSignature = getTimeSignature;
    window.TIME_SIGNATURES = TIME_SIGNATURES;
  }

})();
