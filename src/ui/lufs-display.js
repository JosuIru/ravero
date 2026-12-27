/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║              NEON GRID MIXER - LUFS Display (EBU Meter Style)            ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Visualización de loudness estilo EBU R128:                              ║
 * ║  - Momentary (M), Short-term (S), Integrated (I)                         ║
 * ║  - True Peak (TP)                                                        ║
 * ║  - LRA (Loudness Range)                                                  ║
 * ║  - Target indicator (-14 LUFS, -23 LUFS, etc.)                           ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const TARGETS = {
    streaming: { lufs: -14, label: 'Streaming', description: 'Spotify, Apple Music, YouTube' },
    broadcast: { lufs: -23, label: 'Broadcast', description: 'EBU R128, TV' },
    podcast: { lufs: -16, label: 'Podcast', description: 'Podcast standards' },
    cinema: { lufs: -24, label: 'Cinema', description: 'Film mix reference' }
  };

  const METER_COLORS = {
    good: '#2af7b2',        // Verde - nivel óptimo
    warning: '#ffd58a',     // Amarillo - cerca del límite
    danger: '#ff5d7d',      // Rojo - muy alto
    background: '#0d2029',
    scale: '#3a5a65',
    text: '#eafff8',
    muted: '#7aa39a'
  };

  // ============================================
  // CLASE: LUFSDisplay
  // ============================================

  class LUFSDisplay {
    constructor(options = {}) {
      this.container = options.container || null;
      this.lufsMeter = options.lufsMeter || null;
      this.target = options.target || 'streaming';
      this.showTruePeak = options.showTruePeak !== false;
      this.showLRA = options.showLRA !== false;
      this.compact = options.compact || false;

      this.elements = {};
      this.animationId = null;
      this.isRunning = false;

      // Historial para gráfico
      this.history = {
        momentary: [],
        shortterm: [],
        integrated: []
      };
      this.historyMaxLength = 300; // ~30 segundos @ 10fps

      if (this.container) {
        this.render();
      }
    }

    /**
     * Renderiza la UI del medidor
     */
    render() {
      const container = typeof this.container === 'string'
        ? document.querySelector(this.container)
        : this.container;

      if (!container) {
        console.error('[LUFSDisplay] Container not found');
        return;
      }

      container.innerHTML = '';
      container.className = `lufs-display ${this.compact ? 'lufs-display-compact' : ''}`;

      // Header con target selector
      const header = document.createElement('div');
      header.className = 'lufs-display-header';
      header.innerHTML = `
        <span class="lufs-display-title">LOUDNESS</span>
        <select class="lufs-target-select" id="lufsTargetSelect">
          ${Object.entries(TARGETS).map(([key, t]) => `
            <option value="${key}" ${key === this.target ? 'selected' : ''}>
              ${t.label} (${t.lufs} LUFS)
            </option>
          `).join('')}
        </select>
      `;
      container.appendChild(header);

      // Meters grid
      const metersGrid = document.createElement('div');
      metersGrid.className = 'lufs-meters-grid';

      // Momentary (M)
      metersGrid.innerHTML += this.createMeterHTML('M', 'Momentary', 'momentary');

      // Short-term (S)
      metersGrid.innerHTML += this.createMeterHTML('S', 'Short-term', 'shortterm');

      // Integrated (I)
      metersGrid.innerHTML += this.createMeterHTML('I', 'Integrated', 'integrated');

      container.appendChild(metersGrid);

      // True Peak y LRA
      if (this.showTruePeak || this.showLRA) {
        const secondaryMeters = document.createElement('div');
        secondaryMeters.className = 'lufs-secondary-meters';

        if (this.showTruePeak) {
          secondaryMeters.innerHTML += `
            <div class="lufs-secondary-meter">
              <span class="lufs-secondary-label">True Peak</span>
              <span class="lufs-secondary-value" id="lufsTruePeak">-- dBTP</span>
              <div class="lufs-tp-indicator" id="lufsTpIndicator"></div>
            </div>
          `;
        }

        if (this.showLRA) {
          secondaryMeters.innerHTML += `
            <div class="lufs-secondary-meter">
              <span class="lufs-secondary-label">LRA</span>
              <span class="lufs-secondary-value" id="lufsLRA">-- LU</span>
            </div>
          `;
        }

        container.appendChild(secondaryMeters);
      }

      // Mini historial
      if (!this.compact) {
        const historyContainer = document.createElement('div');
        historyContainer.className = 'lufs-history-container';
        historyContainer.innerHTML = `
          <canvas id="lufsHistoryCanvas" class="lufs-history-canvas" width="280" height="60"></canvas>
        `;
        container.appendChild(historyContainer);
      }

      // Botones de control
      const controls = document.createElement('div');
      controls.className = 'lufs-controls';
      controls.innerHTML = `
        <button class="lufs-btn" id="lufsResetBtn" title="Reset measurements">Reset</button>
        <button class="lufs-btn" id="lufsTogglePauseBtn" title="Pause/Resume">Pause</button>
      `;
      container.appendChild(controls);

      // Guardar referencias
      this.elements = {
        momentaryValue: container.querySelector('#lufsMomentaryValue'),
        momentaryBar: container.querySelector('#lufsMomentaryBar'),
        shorttermValue: container.querySelector('#lufsShorttermValue'),
        shorttermBar: container.querySelector('#lufsShorttermBar'),
        integratedValue: container.querySelector('#lufsIntegratedValue'),
        integratedBar: container.querySelector('#lufsIntegratedBar'),
        truePeak: container.querySelector('#lufsTruePeak'),
        tpIndicator: container.querySelector('#lufsTpIndicator'),
        lra: container.querySelector('#lufsLRA'),
        historyCanvas: container.querySelector('#lufsHistoryCanvas'),
        targetSelect: container.querySelector('#lufsTargetSelect'),
        resetBtn: container.querySelector('#lufsResetBtn'),
        togglePauseBtn: container.querySelector('#lufsTogglePauseBtn')
      };

      // Event listeners
      this.attachEvents();
    }

    /**
     * Crea el HTML de un medidor individual
     */
    createMeterHTML(label, fullLabel, id) {
      const targetLufs = TARGETS[this.target].lufs;

      return `
        <div class="lufs-meter">
          <div class="lufs-meter-label">${label}</div>
          <div class="lufs-meter-bar-container">
            <div class="lufs-meter-scale">
              ${this.createScaleMarks()}
            </div>
            <div class="lufs-meter-bar" id="lufs${this.capitalize(id)}Bar">
              <div class="lufs-meter-fill"></div>
            </div>
            <div class="lufs-meter-target" style="bottom: ${this.lufsToPercent(targetLufs)}%"></div>
          </div>
          <div class="lufs-meter-value" id="lufs${this.capitalize(id)}Value">-- LUFS</div>
        </div>
      `;
    }

    /**
     * Crea las marcas de escala
     */
    createScaleMarks() {
      const marks = [-6, -9, -12, -14, -18, -23, -30, -40];
      return marks.map(db => `
        <div class="lufs-scale-mark" style="bottom: ${this.lufsToPercent(db)}%">
          <span>${db}</span>
        </div>
      `).join('');
    }

    /**
     * Convierte LUFS a porcentaje para visualización
     */
    lufsToPercent(lufs) {
      // Escala de 0 a -60 LUFS → 100% a 0%
      const minLufs = -60;
      const maxLufs = 0;
      return Math.max(0, Math.min(100, ((lufs - minLufs) / (maxLufs - minLufs)) * 100));
    }

    /**
     * Obtiene el color según el nivel
     */
    getColorForLevel(lufs) {
      const target = TARGETS[this.target].lufs;
      const diff = lufs - target;

      if (diff > 3) return METER_COLORS.danger;
      if (diff > 0) return METER_COLORS.warning;
      if (diff > -6) return METER_COLORS.good;
      return METER_COLORS.muted;
    }

    /**
     * Capitaliza la primera letra
     */
    capitalize(str) {
      return str.charAt(0).toUpperCase() + str.slice(1);
    }

    /**
     * Adjunta event listeners
     */
    attachEvents() {
      if (this.elements.targetSelect) {
        this.elements.targetSelect.addEventListener('change', (e) => {
          this.target = e.target.value;
          this.updateTargetIndicators();
        });
      }

      if (this.elements.resetBtn) {
        this.elements.resetBtn.addEventListener('click', () => {
          this.reset();
        });
      }

      if (this.elements.togglePauseBtn) {
        this.elements.togglePauseBtn.addEventListener('click', () => {
          if (this.isRunning) {
            this.stop();
            this.elements.togglePauseBtn.textContent = 'Resume';
          } else {
            this.start();
            this.elements.togglePauseBtn.textContent = 'Pause';
          }
        });
      }
    }

    /**
     * Actualiza los indicadores de target
     */
    updateTargetIndicators() {
      const targetLufs = TARGETS[this.target].lufs;
      const targetIndicators = document.querySelectorAll('.lufs-meter-target');
      targetIndicators.forEach(indicator => {
        indicator.style.bottom = `${this.lufsToPercent(targetLufs)}%`;
      });
    }

    /**
     * Inicia la actualización
     */
    start() {
      if (this.isRunning) return;
      this.isRunning = true;
      this.update();
    }

    /**
     * Detiene la actualización
     */
    stop() {
      this.isRunning = false;
      if (this.animationId) {
        cancelAnimationFrame(this.animationId);
        this.animationId = null;
      }
    }

    /**
     * Loop de actualización
     */
    update() {
      if (!this.isRunning) return;

      // Throttle a ~30fps: el loudness no necesita 60fps y updateDisplay toca
      // el DOM (layout). Además se omite el trabajo si el panel está oculto.
      const now = performance.now();
      const elapsed = now - (this._lastFrameAt || 0);
      if (elapsed < 33) {
        // Dormir el resto del presupuesto (antes: re-despertar a 60 fps para nada).
        this.animationId = null;
        setTimeout(() => {
          if (this.animationId === null && this.isRunning) this.animationId = requestAnimationFrame(() => this.update());
        }, Math.max(16, 33 - elapsed));
        return;
      }
      this._lastFrameAt = now;
      const refEl = this.elements.integratedBar || this.elements.momentaryBar;
      const visible = !refEl || refEl.offsetParent !== null;
      if (visible && this.lufsMeter) {
        const measurements = this.lufsMeter.getMeasurements();
        this.updateDisplay(measurements);
      } else if (!visible) {
        // Panel oculto: bajar a un re-chequeo lento.
        this.animationId = null;
        setTimeout(() => {
          if (this.animationId === null && this.isRunning) this.animationId = requestAnimationFrame(() => this.update());
        }, 600);
        return;
      }

      this.animationId = requestAnimationFrame(() => this.update());
    }

    /**
     * Actualiza la visualización con nuevos datos
     */
    updateDisplay(measurements) {
      const { momentary, shortterm, integrated, lra, truePeak } = measurements;

      // Actualizar valores numéricos
      this.updateMeterValue('momentary', momentary);
      this.updateMeterValue('shortterm', shortterm);
      this.updateMeterValue('integrated', integrated);

      // True Peak
      if (this.elements.truePeak) {
        const tpValue = isFinite(truePeak) ? truePeak.toFixed(1) : '--';
        this.elements.truePeak.textContent = `${tpValue} dBTP`;

        // Indicador de clipping
        if (this.elements.tpIndicator) {
          if (truePeak > -1) {
            this.elements.tpIndicator.classList.add('clipping');
          } else if (truePeak > -3) {
            this.elements.tpIndicator.classList.add('warning');
            this.elements.tpIndicator.classList.remove('clipping');
          } else {
            this.elements.tpIndicator.classList.remove('clipping', 'warning');
          }
        }
      }

      // LRA
      if (this.elements.lra) {
        const lraValue = isFinite(lra) && lra > 0 ? lra.toFixed(1) : '--';
        this.elements.lra.textContent = `${lraValue} LU`;
      }

      // Actualizar historial
      this.history.momentary.push(momentary);
      this.history.shortterm.push(shortterm);
      this.history.integrated.push(integrated);

      while (this.history.momentary.length > this.historyMaxLength) {
        this.history.momentary.shift();
        this.history.shortterm.shift();
        this.history.integrated.shift();
      }

      // Dibujar historial
      this.drawHistory();
    }

    /**
     * Actualiza un medidor específico
     */
    updateMeterValue(type, value) {
      const valueEl = this.elements[`${type}Value`];
      const barEl = this.elements[`${type}Bar`];

      if (valueEl) {
        const displayValue = isFinite(value) ? value.toFixed(1) : '--';
        valueEl.textContent = `${displayValue} LUFS`;
        valueEl.style.color = this.getColorForLevel(value);
      }

      if (barEl) {
        // Cachear el nodo fill: antes se hacía querySelector en cada frame por
        // medidor. Se re-consulta solo si el nodo cacheado se desconectó.
        let fill = this.elements[`${type}Fill`];
        if (!fill || !fill.isConnected) {
          fill = barEl.querySelector('.lufs-meter-fill');
          this.elements[`${type}Fill`] = fill;
        }
        if (fill) {
          const percent = this.lufsToPercent(value);
          fill.style.height = `${percent}%`;
          fill.style.backgroundColor = this.getColorForLevel(value);
        }
      }
    }

    /**
     * Dibuja el gráfico de historial
     */
    drawHistory() {
      const canvas = this.elements.historyCanvas;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;

      ctx.clearRect(0, 0, width, height);

      // Fondo
      ctx.fillStyle = METER_COLORS.background;
      ctx.fillRect(0, 0, width, height);

      // Línea de target
      const targetY = height - (this.lufsToPercent(TARGETS[this.target].lufs) / 100 * height);
      ctx.strokeStyle = METER_COLORS.warning;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, targetY);
      ctx.lineTo(width, targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Dibujar líneas
      this.drawHistoryLine(ctx, this.history.momentary, 'rgba(42, 247, 178, 0.3)', width, height);
      this.drawHistoryLine(ctx, this.history.shortterm, 'rgba(0, 211, 255, 0.5)', width, height);
      this.drawHistoryLine(ctx, this.history.integrated, METER_COLORS.good, width, height);
    }

    /**
     * Dibuja una línea de historial
     */
    drawHistoryLine(ctx, data, color, width, height) {
      if (data.length < 2) return;

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();

      const step = width / (this.historyMaxLength - 1);

      for (let i = 0; i < data.length; i++) {
        const x = i * step;
        const y = height - (this.lufsToPercent(data[i]) / 100 * height);

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.stroke();
    }

    /**
     * Resetea las mediciones
     */
    reset() {
      if (this.lufsMeter) {
        this.lufsMeter.reset();
      }

      this.history = {
        momentary: [],
        shortterm: [],
        integrated: []
      };

      // Resetear displays
      ['momentary', 'shortterm', 'integrated'].forEach(type => {
        this.updateMeterValue(type, -Infinity);
      });

      if (this.elements.truePeak) {
        this.elements.truePeak.textContent = '-- dBTP';
      }
      if (this.elements.lra) {
        this.elements.lra.textContent = '-- LU';
      }
      if (this.elements.tpIndicator) {
        this.elements.tpIndicator.classList.remove('clipping', 'warning');
      }

      this.drawHistory();
    }

    /**
     * Conecta con un LUFSMeter
     */
    setMeter(lufsMeter) {
      this.lufsMeter = lufsMeter;
    }

    /**
     * Destruye el display
     */
    destroy() {
      this.stop();
      if (this.container) {
        const container = typeof this.container === 'string'
          ? document.querySelector(this.container)
          : this.container;
        if (container) {
          container.innerHTML = '';
        }
      }
    }
  }

  // ============================================
  // ESTILOS CSS (inyectados dinámicamente)
  // ============================================

  function injectStyles() {
    if (document.getElementById('lufs-display-styles')) return;

    const style = document.createElement('style');
    style.id = 'lufs-display-styles';
    style.textContent = `
      .lufs-display {
        background: ${METER_COLORS.background};
        border: 1px solid rgba(42, 247, 178, 0.3);
        border-radius: 8px;
        padding: 0.75rem;
        font-family: 'JetBrains Mono', monospace;
        min-width: 300px;
      }

      .lufs-display-compact {
        min-width: 200px;
        padding: 0.5rem;
      }

      .lufs-display-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 0.75rem;
        padding-bottom: 0.5rem;
        border-bottom: 1px solid rgba(42, 247, 178, 0.2);
      }

      .lufs-display-title {
        font-size: 0.7rem;
        font-weight: 600;
        color: ${METER_COLORS.good};
        letter-spacing: 0.1em;
      }

      .lufs-target-select {
        background: rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(42, 247, 178, 0.3);
        border-radius: 4px;
        padding: 0.2rem 0.4rem;
        font-size: 0.65rem;
        color: ${METER_COLORS.text};
        cursor: pointer;
      }

      .lufs-meters-grid {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 0.75rem;
      }

      .lufs-meter {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .lufs-meter-label {
        font-size: 0.8rem;
        font-weight: 600;
        color: ${METER_COLORS.text};
        margin-bottom: 0.25rem;
      }

      .lufs-meter-bar-container {
        position: relative;
        width: 100%;
        height: 120px;
        background: rgba(0, 0, 0, 0.3);
        border-radius: 4px;
        overflow: hidden;
      }

      .lufs-meter-scale {
        position: absolute;
        left: 2px;
        top: 0;
        bottom: 0;
        width: 20px;
        font-size: 0.5rem;
        color: ${METER_COLORS.muted};
      }

      .lufs-scale-mark {
        position: absolute;
        left: 0;
        transform: translateY(50%);
      }

      .lufs-scale-mark span {
        display: inline-block;
      }

      .lufs-meter-bar {
        position: absolute;
        left: 24px;
        right: 4px;
        top: 4px;
        bottom: 4px;
        background: rgba(0, 0, 0, 0.4);
        border-radius: 2px;
        overflow: hidden;
      }

      .lufs-meter-fill {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 0;
        background: ${METER_COLORS.good};
        transition: height 0.1s ease-out, background-color 0.2s;
      }

      .lufs-meter-target {
        position: absolute;
        left: 24px;
        right: 4px;
        height: 2px;
        background: ${METER_COLORS.warning};
        box-shadow: 0 0 4px ${METER_COLORS.warning};
      }

      .lufs-meter-value {
        margin-top: 0.35rem;
        font-size: 0.7rem;
        font-weight: 600;
      }

      .lufs-secondary-meters {
        display: flex;
        gap: 1rem;
        padding: 0.5rem;
        background: rgba(0, 0, 0, 0.2);
        border-radius: 4px;
        margin-bottom: 0.5rem;
      }

      .lufs-secondary-meter {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .lufs-secondary-label {
        font-size: 0.6rem;
        color: ${METER_COLORS.muted};
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .lufs-secondary-value {
        font-size: 0.85rem;
        font-weight: 600;
        color: ${METER_COLORS.text};
      }

      .lufs-tp-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: ${METER_COLORS.good};
        margin-top: 0.25rem;
      }

      .lufs-tp-indicator.warning {
        background: ${METER_COLORS.warning};
        animation: pulse 0.5s infinite;
      }

      .lufs-tp-indicator.clipping {
        background: ${METER_COLORS.danger};
        animation: pulse 0.2s infinite;
      }

      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
      }

      .lufs-history-container {
        margin-bottom: 0.5rem;
      }

      .lufs-history-canvas {
        width: 100%;
        height: 60px;
        border-radius: 4px;
        background: ${METER_COLORS.background};
      }

      .lufs-controls {
        display: flex;
        gap: 0.5rem;
        justify-content: center;
      }

      .lufs-btn {
        padding: 0.25rem 0.75rem;
        background: rgba(42, 247, 178, 0.15);
        border: 1px solid rgba(42, 247, 178, 0.3);
        border-radius: 4px;
        color: ${METER_COLORS.good};
        font-size: 0.65rem;
        font-family: inherit;
        cursor: pointer;
        transition: all 0.15s;
      }

      .lufs-btn:hover {
        background: rgba(42, 247, 178, 0.25);
        border-color: ${METER_COLORS.good};
      }

      .lufs-display-compact .lufs-meter-bar-container {
        height: 80px;
      }

      .lufs-display-compact .lufs-secondary-meters {
        flex-direction: column;
        gap: 0.25rem;
      }
    `;

    document.head.appendChild(style);
  }

  // Inyectar estilos al cargar
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectStyles);
    } else {
      injectStyles();
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LUFSDisplay, TARGETS, METER_COLORS };
  }

  if (typeof window !== 'undefined') {
    window.LUFSDisplay = LUFSDisplay;
  }

})();
