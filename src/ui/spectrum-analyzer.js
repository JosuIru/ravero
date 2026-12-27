/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║              NEON GRID MIXER - Spectrum Analyzer                          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Analizador de espectro profesional en tiempo real:                       ║
 * ║  - FFT configurable (2048/4096/8192)                                      ║
 * ║  - Escala logarítmica de frecuencias (20Hz - 20kHz)                       ║
 * ║  - Peak hold con decay configurable                                       ║
 * ║  - Smoothing temporal                                                     ║
 * ║  - Modos: Fill, Line, Bars                                                ║
 * ║  - A/B comparison (store reference)                                       ║
 * ║  - Renderizado Canvas 2D optimizado                                       ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const SPECTRUM_DEFAULTS = {
    fftSize: 4096,
    minFrequency: 20,
    maxFrequency: 20000,
    minDecibels: -90,
    maxDecibels: -10,
    smoothingTimeConstant: 0.8,
    peakHoldTime: 1500,
    peakDecayRate: 0.03,
    barCount: 64,
    displayMode: 'bars' // 'bars', 'line', 'fill'
  };

  const SPECTRUM_COLORS = {
    background: '#0d2029',
    grid: 'rgba(42, 247, 178, 0.15)',
    gridText: '#7aa39a',
    fill: 'rgba(42, 247, 178, 0.4)',
    stroke: '#2af7b2',
    peak: '#00d3ff',
    reference: 'rgba(255, 93, 125, 0.5)',
    gradient: [
      { pos: 0, color: '#2af7b2' },
      { pos: 0.5, color: '#00d3ff' },
      { pos: 0.8, color: '#ffd58a' },
      { pos: 1, color: '#ff5d7d' }
    ]
  };

  // Frecuencias para escala logarítmica
  const FREQUENCY_LABELS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

  // ============================================
  // CLASE: SpectrumAnalyzer
  // ============================================

  class SpectrumAnalyzer {
    constructor(options = {}) {
      this.audioContext = options.audioContext || null;
      this.sourceNode = options.sourceNode || null;

      // Configuración
      this.fftSize = options.fftSize || SPECTRUM_DEFAULTS.fftSize;
      this.minFrequency = options.minFrequency || SPECTRUM_DEFAULTS.minFrequency;
      this.maxFrequency = options.maxFrequency || SPECTRUM_DEFAULTS.maxFrequency;
      this.minDecibels = options.minDecibels || SPECTRUM_DEFAULTS.minDecibels;
      this.maxDecibels = options.maxDecibels || SPECTRUM_DEFAULTS.maxDecibels;
      this.smoothingTimeConstant = options.smoothingTimeConstant || SPECTRUM_DEFAULTS.smoothingTimeConstant;
      this.barCount = options.barCount || SPECTRUM_DEFAULTS.barCount;
      this.displayMode = options.displayMode || SPECTRUM_DEFAULTS.displayMode;

      // Peak hold
      this.peakHoldTime = options.peakHoldTime || SPECTRUM_DEFAULTS.peakHoldTime;
      this.peakDecayRate = options.peakDecayRate || SPECTRUM_DEFAULTS.peakDecayRate;
      this.showPeaks = options.showPeaks !== false;

      // Canvas
      this.canvas = null;
      this.ctx = null;

      // Analyser node
      this.analyser = null;
      this.frequencyData = null;
      this.frequencyBinCount = 0;

      // Estado
      this.isRunning = false;
      this.animationId = null;

      // Peak hold data
      this.peakValues = null;
      this.peakTimestamps = null;

      // Reference para A/B comparison
      this.referenceData = null;
      this.showReference = false;

      // Bars logarítmicos precalculados
      this.barFrequencies = null;
      this.barBinIndices = null;

      // Gradient
      this.gradient = null;

      // FPS limiting
      this.targetFps = options.targetFps || 30;
      this.lastFrameTime = 0;

      // Auto-inicializar si hay contexto y fuente
      if (this.audioContext && this.sourceNode) {
        this.init();
      }
    }

    /**
     * Inicializa el analizador
     */
    init() {
      if (!this.audioContext) {
        console.error('[SpectrumAnalyzer] No audio context provided');
        return false;
      }

      // Crear analyser node
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      this.analyser.minDecibels = this.minDecibels;
      this.analyser.maxDecibels = this.maxDecibels;
      this.analyser.smoothingTimeConstant = this.smoothingTimeConstant;

      this.frequencyBinCount = this.analyser.frequencyBinCount;
      this.frequencyData = new Float32Array(this.frequencyBinCount);

      // Conectar si hay fuente
      if (this.sourceNode) {
        this.sourceNode.connect(this.analyser);
      }

      // Inicializar arrays de peaks
      this.peakValues = new Float32Array(this.barCount).fill(this.minDecibels);
      this.peakTimestamps = new Float32Array(this.barCount);

      // Precalcular frecuencias de barras (escala logarítmica)
      this.calculateBarFrequencies();

      console.log(`[SpectrumAnalyzer] Initialized: ${this.fftSize} FFT, ${this.barCount} bars`);
      return true;
    }

    /**
     * Calcula las frecuencias correspondientes a cada barra (escala logarítmica)
     */
    calculateBarFrequencies() {
      this.barFrequencies = new Float32Array(this.barCount);
      this.barBinIndices = new Array(this.barCount);

      const logMinFreq = Math.log10(this.minFrequency);
      const logMaxFreq = Math.log10(this.maxFrequency);
      const logRange = logMaxFreq - logMinFreq;

      const nyquist = this.audioContext.sampleRate / 2;
      const binWidth = nyquist / this.frequencyBinCount;

      for (let i = 0; i < this.barCount; i++) {
        // Calcular frecuencia central de esta barra (logarítmica)
        const logFreq = logMinFreq + (logRange * (i + 0.5) / this.barCount);
        const freq = Math.pow(10, logFreq);
        this.barFrequencies[i] = freq;

        // Calcular rango de bins para esta barra
        const logFreqLow = logMinFreq + (logRange * i / this.barCount);
        const logFreqHigh = logMinFreq + (logRange * (i + 1) / this.barCount);
        const freqLow = Math.pow(10, logFreqLow);
        const freqHigh = Math.pow(10, logFreqHigh);

        const binLow = Math.floor(freqLow / binWidth);
        const binHigh = Math.ceil(freqHigh / binWidth);

        this.barBinIndices[i] = {
          low: Math.max(0, Math.min(binLow, this.frequencyBinCount - 1)),
          high: Math.max(0, Math.min(binHigh, this.frequencyBinCount - 1))
        };
      }
    }

    /**
     * Conecta el canvas para visualización
     */
    attachCanvas(canvas) {
      if (typeof canvas === 'string') {
        this.canvas = document.querySelector(canvas);
      } else {
        this.canvas = canvas;
      }

      if (!this.canvas) {
        console.error('[SpectrumAnalyzer] Canvas not found');
        return false;
      }

      this.ctx = this.canvas.getContext('2d');

      // Crear gradient
      this.createGradient();

      return true;
    }

    /**
     * Crea el gradient para el visualizador
     */
    createGradient() {
      if (!this.ctx || !this.canvas) return;

      this.gradient = this.ctx.createLinearGradient(0, this.canvas.height, 0, 0);
      for (const stop of SPECTRUM_COLORS.gradient) {
        this.gradient.addColorStop(stop.pos, stop.color);
      }
    }

    /**
     * Obtiene los datos del espectro mapeados a las barras
     */
    getBarData() {
      if (!this.analyser || !this.frequencyData) return null;

      this.analyser.getFloatFrequencyData(this.frequencyData);

      // PERF: reusar el buffer en vez de crear un Float32Array nuevo cada frame
      // del loop de render. Los callers consumen el resultado de inmediato.
      if (!this._barData || this._barData.length !== this.barCount) {
        this._barData = new Float32Array(this.barCount);
      }
      const barData = this._barData;
      const now = performance.now();

      for (let i = 0; i < this.barCount; i++) {
        const bins = this.barBinIndices[i];

        // Promediar los bins correspondientes a esta barra
        let sum = 0;
        let count = 0;
        for (let j = bins.low; j <= bins.high; j++) {
          sum += this.frequencyData[j];
          count++;
        }

        const avgDb = count > 0 ? sum / count : this.minDecibels;
        barData[i] = Math.max(this.minDecibels, Math.min(this.maxDecibels, avgDb));

        // Actualizar peak hold
        if (this.showPeaks) {
          if (barData[i] > this.peakValues[i]) {
            this.peakValues[i] = barData[i];
            this.peakTimestamps[i] = now;
          } else if (now - this.peakTimestamps[i] > this.peakHoldTime) {
            // Decay del peak
            this.peakValues[i] -= this.peakDecayRate * (this.maxDecibels - this.minDecibels);
            this.peakValues[i] = Math.max(this.peakValues[i], barData[i], this.minDecibels);
          }
        }
      }

      return barData;
    }

    /**
     * Inicia la visualización
     */
    start() {
      if (this.isRunning) return;

      if (!this.analyser) {
        console.warn('[SpectrumAnalyzer] Not initialized, call init() first');
        return;
      }

      this.isRunning = true;
      this.render();
      console.log('[SpectrumAnalyzer] Started');
    }

    /**
     * Detiene la visualización
     */
    stop() {
      this.isRunning = false;
      if (this.animationId) {
        cancelAnimationFrame(this.animationId);
        this.animationId = null;
      }
      console.log('[SpectrumAnalyzer] Stopped');
    }

    /**
     * Loop de renderizado
     */
    render() {
      if (!this.isRunning) return;

      // Si el panel está oculto omitimos draw() —el grid+barras+peaks es lo
      // costoso—; el tick ligero sigue vivo y reanuda el dibujo al volver a ser
      // visible (no depende de que alguien vuelva a llamar a start()).
      const hidden = this.canvas && this.canvas.offsetParent === null;
      if (hidden) {
        // Oculto: re-chequear con calma en vez de girar a 60 fps sin dibujar.
        this.animationId = null;
        setTimeout(() => {
          if (this.animationId === null && this.isRunning) this.animationId = requestAnimationFrame(() => this.render());
        }, 600);
        return;
      }
      const now = performance.now();
      const frameInterval = 1000 / this.targetFps;

      if (now - this.lastFrameTime < frameInterval) {
        // Dormir el resto del presupuesto de frame (antes: re-despertar a 60 fps).
        this.animationId = null;
        setTimeout(() => {
          if (this.animationId === null && this.isRunning) this.animationId = requestAnimationFrame(() => this.render());
        }, Math.max(16, frameInterval - (now - this.lastFrameTime)));
        return;
      }
      this.lastFrameTime = now;
      this.draw();

      this.animationId = requestAnimationFrame(() => this.render());
    }

    /**
     * Dibuja el espectro
     */
    draw() {
      if (!this.ctx || !this.canvas) return;

      const barData = this.getBarData();
      if (!barData) return;

      const width = this.canvas.width;
      const height = this.canvas.height;

      // Limpiar canvas
      this.ctx.fillStyle = SPECTRUM_COLORS.background;
      this.ctx.fillRect(0, 0, width, height);

      // Dibujar grid
      this.drawGrid(width, height);

      // Dibujar referencia si está activa
      if (this.showReference && this.referenceData) {
        this.drawBars(this.referenceData, width, height, SPECTRUM_COLORS.reference, true);
      }

      // Dibujar espectro según modo
      switch (this.displayMode) {
        case 'line':
          this.drawLine(barData, width, height);
          break;
        case 'fill':
          this.drawFill(barData, width, height);
          break;
        case 'bars':
        default:
          this.drawBars(barData, width, height);
          break;
      }

      // Dibujar peaks
      if (this.showPeaks) {
        this.drawPeaks(width, height);
      }
    }

    /**
     * Dibuja el grid de referencia
     */
    drawGrid(width, height) {
      this.ctx.strokeStyle = SPECTRUM_COLORS.grid;
      this.ctx.lineWidth = 1;
      this.ctx.setLineDash([2, 4]);

      // Líneas horizontales (dB)
      const dbSteps = [-80, -60, -40, -20, 0];
      this.ctx.fillStyle = SPECTRUM_COLORS.gridText;
      this.ctx.font = '9px JetBrains Mono, monospace';
      this.ctx.textAlign = 'left';

      for (const db of dbSteps) {
        const y = this.dbToY(db, height);
        this.ctx.beginPath();
        this.ctx.moveTo(0, y);
        this.ctx.lineTo(width, y);
        this.ctx.stroke();
        this.ctx.fillText(`${db}dB`, 4, y - 2);
      }

      // Líneas verticales (frecuencia)
      this.ctx.textAlign = 'center';

      for (const freq of FREQUENCY_LABELS) {
        const x = this.freqToX(freq, width);
        if (x >= 0 && x <= width) {
          this.ctx.beginPath();
          this.ctx.moveTo(x, 0);
          this.ctx.lineTo(x, height);
          this.ctx.stroke();

          const label = freq >= 1000 ? `${freq / 1000}k` : freq;
          this.ctx.fillText(label, x, height - 4);
        }
      }

      this.ctx.setLineDash([]);
    }

    /**
     * Dibuja barras de espectro
     */
    drawBars(data, width, height, customColor = null, isReference = false) {
      const barWidth = (width / this.barCount) * 0.8;
      const gap = (width / this.barCount) * 0.2;

      for (let i = 0; i < this.barCount; i++) {
        const x = (i * width) / this.barCount + gap / 2;
        const barHeight = this.dbToHeight(data[i], height);

        if (customColor) {
          this.ctx.fillStyle = customColor;
        } else {
          // Gradient basado en altura
          this.ctx.fillStyle = this.gradient;
        }

        // Esquinas redondeadas superiores
        const radius = Math.min(2, barWidth / 2);
        this.ctx.beginPath();
        this.ctx.moveTo(x, height);
        this.ctx.lineTo(x, height - barHeight + radius);
        this.ctx.arcTo(x, height - barHeight, x + radius, height - barHeight, radius);
        this.ctx.lineTo(x + barWidth - radius, height - barHeight);
        this.ctx.arcTo(x + barWidth, height - barHeight, x + barWidth, height - barHeight + radius, radius);
        this.ctx.lineTo(x + barWidth, height);
        this.ctx.closePath();
        this.ctx.fill();
      }
    }

    /**
     * Dibuja espectro como línea
     */
    drawLine(data, width, height) {
      this.ctx.strokeStyle = SPECTRUM_COLORS.stroke;
      this.ctx.lineWidth = 2;
      this.ctx.lineJoin = 'round';
      this.ctx.lineCap = 'round';
      this.ctx.beginPath();

      for (let i = 0; i < this.barCount; i++) {
        const x = ((i + 0.5) * width) / this.barCount;
        const y = height - this.dbToHeight(data[i], height);

        if (i === 0) {
          this.ctx.moveTo(x, y);
        } else {
          this.ctx.lineTo(x, y);
        }
      }

      this.ctx.stroke();
    }

    /**
     * Dibuja espectro con relleno
     */
    drawFill(data, width, height) {
      this.ctx.fillStyle = this.gradient;
      this.ctx.globalAlpha = 0.6;
      this.ctx.beginPath();
      this.ctx.moveTo(0, height);

      for (let i = 0; i < this.barCount; i++) {
        const x = ((i + 0.5) * width) / this.barCount;
        const y = height - this.dbToHeight(data[i], height);
        this.ctx.lineTo(x, y);
      }

      this.ctx.lineTo(width, height);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.globalAlpha = 1;

      // Borde superior
      this.drawLine(data, width, height);
    }

    /**
     * Dibuja los peaks
     */
    drawPeaks(width, height) {
      this.ctx.fillStyle = SPECTRUM_COLORS.peak;
      const barWidth = (width / this.barCount) * 0.8;
      const gap = (width / this.barCount) * 0.2;

      for (let i = 0; i < this.barCount; i++) {
        const x = (i * width) / this.barCount + gap / 2;
        const peakY = height - this.dbToHeight(this.peakValues[i], height);

        this.ctx.fillRect(x, peakY - 2, barWidth, 2);
      }
    }

    /**
     * Convierte dB a altura en píxeles
     */
    dbToHeight(db, height) {
      const normalized = (db - this.minDecibels) / (this.maxDecibels - this.minDecibels);
      return Math.max(0, normalized * height);
    }

    /**
     * Convierte dB a coordenada Y
     */
    dbToY(db, height) {
      return height - this.dbToHeight(db, height);
    }

    /**
     * Convierte frecuencia a coordenada X (logarítmica)
     */
    freqToX(freq, width) {
      const logMinFreq = Math.log10(this.minFrequency);
      const logMaxFreq = Math.log10(this.maxFrequency);
      const logFreq = Math.log10(freq);
      return ((logFreq - logMinFreq) / (logMaxFreq - logMinFreq)) * width;
    }

    /**
     * Guarda el espectro actual como referencia
     */
    captureReference() {
      const barData = this.getBarData();
      if (barData) {
        this.referenceData = new Float32Array(barData);
        console.log('[SpectrumAnalyzer] Reference captured');
      }
    }

    /**
     * Limpia la referencia
     */
    clearReference() {
      this.referenceData = null;
      this.showReference = false;
    }

    /**
     * Alterna la visualización de la referencia
     */
    toggleReference() {
      if (this.referenceData) {
        this.showReference = !this.showReference;
      }
    }

    /**
     * Cambia el modo de visualización
     */
    setDisplayMode(mode) {
      if (['bars', 'line', 'fill'].includes(mode)) {
        this.displayMode = mode;
      }
    }

    /**
     * Cambia el tamaño de FFT
     */
    setFFTSize(size) {
      if ([256, 512, 1024, 2048, 4096, 8192, 16384].includes(size)) {
        this.fftSize = size;
        if (this.analyser) {
          this.analyser.fftSize = size;
          this.frequencyBinCount = this.analyser.frequencyBinCount;
          this.frequencyData = new Float32Array(this.frequencyBinCount);
          this.calculateBarFrequencies();
        }
      }
    }

    /**
     * Resetea los peaks
     */
    resetPeaks() {
      if (this.peakValues) {
        this.peakValues.fill(this.minDecibels);
      }
    }

    /**
     * Cambia el número de barras
     */
    setBarCount(count) {
      this.barCount = Math.max(8, Math.min(256, count));
      this.peakValues = new Float32Array(this.barCount).fill(this.minDecibels);
      this.peakTimestamps = new Float32Array(this.barCount);
      this.calculateBarFrequencies();
    }

    /**
     * Conecta una nueva fuente de audio
     */
    connectSource(sourceNode) {
      if (this.sourceNode && this.analyser) {
        try {
          this.sourceNode.disconnect(this.analyser);
        } catch (e) {
          // Ignorar si ya estaba desconectado
        }
      }

      this.sourceNode = sourceNode;
      if (this.sourceNode && this.analyser) {
        this.sourceNode.connect(this.analyser);
      }
    }

    /**
     * Destruye el analizador
     */
    destroy() {
      this.stop();

      if (this.sourceNode && this.analyser) {
        try {
          this.sourceNode.disconnect(this.analyser);
        } catch {
          // Nodo ya desconectado o contexto cerrado - ignorar
        }
      }

      this.analyser = null;
      this.frequencyData = null;
      this.canvas = null;
      this.ctx = null;
    }
  }

  // ============================================
  // FACTORY FUNCTION
  // ============================================

  /**
   * Crea un spectrum analyzer completo con UI
   */
  function createSpectrumAnalyzer(options = {}) {
    const {
      container,
      audioContext,
      sourceNode,
      width = 400,
      height = 200,
      ...analyzerOptions
    } = options;

    // Crear contenedor si no existe
    let containerEl = typeof container === 'string'
      ? document.querySelector(container)
      : container;

    if (!containerEl) {
      console.error('[SpectrumAnalyzer] Container not found');
      return null;
    }

    // Crear estructura
    containerEl.innerHTML = `
      <div class="spectrum-analyzer-wrapper">
        <div class="spectrum-analyzer-header">
          <span class="spectrum-analyzer-title">SPECTRUM</span>
          <div class="spectrum-analyzer-controls">
            <select class="spectrum-mode-select" title="Display mode">
              <option value="bars">Bars</option>
              <option value="line">Line</option>
              <option value="fill">Fill</option>
            </select>
            <select class="spectrum-fft-select" title="FFT Size">
              <option value="2048">2048</option>
              <option value="4096" selected>4096</option>
              <option value="8192">8192</option>
            </select>
            <button class="spectrum-btn" title="Capture reference">A/B</button>
            <button class="spectrum-btn" title="Reset peaks">RST</button>
          </div>
        </div>
        <canvas class="spectrum-analyzer-canvas" width="${width}" height="${height}"></canvas>
      </div>
    `;

    // Crear analizador
    const canvas = containerEl.querySelector('.spectrum-analyzer-canvas');
    const analyzer = new SpectrumAnalyzer({
      audioContext,
      sourceNode,
      ...analyzerOptions
    });

    analyzer.attachCanvas(canvas);

    // Event listeners
    const modeSelect = containerEl.querySelector('.spectrum-mode-select');
    modeSelect.addEventListener('change', (e) => {
      analyzer.setDisplayMode(e.target.value);
    });

    const fftSelect = containerEl.querySelector('.spectrum-fft-select');
    fftSelect.addEventListener('change', (e) => {
      analyzer.setFFTSize(parseInt(e.target.value, 10));
    });

    const buttons = containerEl.querySelectorAll('.spectrum-btn');
    buttons[0].addEventListener('click', () => {
      if (analyzer.referenceData && analyzer.showReference) {
        analyzer.clearReference();
        buttons[0].classList.remove('active');
      } else if (analyzer.referenceData) {
        analyzer.showReference = true;
        buttons[0].classList.add('active');
      } else {
        analyzer.captureReference();
        analyzer.showReference = true;
        buttons[0].classList.add('active');
      }
    });

    buttons[1].addEventListener('click', () => {
      analyzer.resetPeaks();
    });

    return analyzer;
  }

  // ============================================
  // ESTILOS CSS
  // ============================================

  function injectStyles() {
    if (document.getElementById('spectrum-analyzer-styles')) return;

    const style = document.createElement('style');
    style.id = 'spectrum-analyzer-styles';
    style.textContent = `
      .spectrum-analyzer-wrapper {
        background: ${SPECTRUM_COLORS.background};
        border: 1px solid rgba(42, 247, 178, 0.3);
        border-radius: 8px;
        overflow: hidden;
      }

      .spectrum-analyzer-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.5rem 0.75rem;
        background: rgba(0, 0, 0, 0.2);
        border-bottom: 1px solid rgba(42, 247, 178, 0.2);
      }

      .spectrum-analyzer-title {
        font-size: 0.7rem;
        font-weight: 600;
        color: #2af7b2;
        letter-spacing: 0.1em;
        font-family: 'JetBrains Mono', monospace;
      }

      .spectrum-analyzer-controls {
        display: flex;
        gap: 0.35rem;
        align-items: center;
      }

      .spectrum-mode-select,
      .spectrum-fft-select {
        background: rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(42, 247, 178, 0.3);
        border-radius: 3px;
        padding: 0.15rem 0.35rem;
        font-size: 0.6rem;
        color: #eafff8;
        cursor: pointer;
        font-family: 'JetBrains Mono', monospace;
      }

      .spectrum-btn {
        padding: 0.15rem 0.4rem;
        background: rgba(42, 247, 178, 0.1);
        border: 1px solid rgba(42, 247, 178, 0.3);
        border-radius: 3px;
        color: #2af7b2;
        font-size: 0.6rem;
        cursor: pointer;
        transition: all 0.15s;
        font-family: 'JetBrains Mono', monospace;
      }

      .spectrum-btn:hover {
        background: rgba(42, 247, 178, 0.2);
      }

      .spectrum-btn.active {
        background: rgba(42, 247, 178, 0.3);
        border-color: #2af7b2;
      }

      .spectrum-analyzer-canvas {
        display: block;
        width: 100%;
        height: auto;
      }
    `;

    document.head.appendChild(style);
  }

  // Inyectar estilos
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
    module.exports = {
      SpectrumAnalyzer,
      createSpectrumAnalyzer,
      SPECTRUM_DEFAULTS,
      SPECTRUM_COLORS
    };
  }

  if (typeof window !== 'undefined') {
    window.SpectrumAnalyzer = SpectrumAnalyzer;
    window.createSpectrumAnalyzer = createSpectrumAnalyzer;
  }

})();
