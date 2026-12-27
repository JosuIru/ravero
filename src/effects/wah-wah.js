/**
 * WahWahEffect - Efecto wah-wah para guitarra/bajo
 *
 * Incluye:
 * - Auto-wah controlado por LFO
 * - Modo manual (posición de pedal)
 * - Envelope follower para wah dinámico
 * - Control de resonancia (Q)
 * - Múltiples tipos de filtro
 */

class WahWahEffect {
  constructor(audioContext) {
    this.audioContext = audioContext;
    this.isActive = false;
    this.mode = 'auto'; // 'auto', 'manual', 'envelope'

    // Nodos de entrada/salida
    this.inputGain = audioContext.createGain();
    this.outputGain = audioContext.createGain();
    this.dryGain = audioContext.createGain();
    this.wetGain = audioContext.createGain();

    // Filtro principal del wah (tipo peaking para resonancia)
    this.wahFilter = audioContext.createBiquadFilter();
    this.wahFilter.type = 'peaking';
    this.wahFilter.Q.value = 5;
    this.wahFilter.gain.value = 15;
    this.wahFilter.frequency.value = 800;

    // Segundo filtro para más carácter
    this.secondaryFilter = audioContext.createBiquadFilter();
    this.secondaryFilter.type = 'lowpass';
    this.secondaryFilter.frequency.value = 2400;
    this.secondaryFilter.Q.value = 1;

    // LFO para auto-wah
    this.lfoOscillator = audioContext.createOscillator();
    this.lfoGain = audioContext.createGain();
    this.lfoOscillator.type = 'sine';
    this.lfoOscillator.frequency.value = 2; // Hz por defecto
    this.lfoGain.gain.value = 1000; // Rango de frecuencia del sweep

    // Constante para offset del LFO
    this.lfoOffset = audioContext.createConstantSource();
    this.lfoOffset.offset.value = 800; // Frecuencia base

    // Envelope follower para modo envelope
    this.envelopeAnalyser = audioContext.createAnalyser();
    this.envelopeAnalyser.fftSize = 256;
    this.envelopeBuffer = new Float32Array(this.envelopeAnalyser.fftSize);
    this.envelopeSmoothing = 0.15;
    this.envelopeAmount = 2000;
    this.lastEnvelopeValue = 0;
    this.envelopeUpdateInterval = null;

    // Parámetros configurables
    this.parameters = {
      baseFrequency: 200,     // Frecuencia mínima del sweep
      maxFrequency: 2200,     // Frecuencia máxima del sweep
      resonance: 5,           // Q del filtro (2-15)
      lfoRate: 2,             // Velocidad del LFO (0.1-10 Hz)
      lfoDepth: 0.8,          // Profundidad del LFO (0-1)
      mix: 1,                 // Mezcla wet/dry (0-1)
      position: 0.5,          // Posición manual del pedal (0-1)
      filterType: 'peaking',  // Tipo de filtro: 'peaking', 'bandpass', 'lowpass'
      envelopeSensitivity: 0.7, // Sensibilidad del envelope follower
    };

    // Conectar audio path
    this.setupAudioGraph();

    // Iniciar LFO
    this.lfoOscillator.start();
    this.lfoOffset.start();
  }

  setupAudioGraph() {
    const audioContext = this.audioContext;

    // Rutas dry y wet
    this.inputGain.connect(this.dryGain);
    this.inputGain.connect(this.wahFilter);
    this.inputGain.connect(this.envelopeAnalyser);

    // Cadena de filtros
    this.wahFilter.connect(this.secondaryFilter);
    this.secondaryFilter.connect(this.wetGain);

    // Mezcla a salida
    this.dryGain.connect(this.outputGain);
    this.wetGain.connect(this.outputGain);

    // LFO modula frecuencia del filtro
    this.lfoOffset.connect(this.wahFilter.frequency);
    this.lfoOscillator.connect(this.lfoGain);
    this.lfoGain.connect(this.wahFilter.frequency);

    // Inicializar niveles de mezcla
    this.updateMix();
  }

  /**
   * Conectar entrada de audio
   * @param {AudioNode} source - Nodo de audio fuente
   */
  connect(source) {
    source.connect(this.inputGain);
    return this;
  }

  /**
   * Obtener nodo de salida
   * @returns {AudioNode}
   */
  getOutput() {
    return this.outputGain;
  }

  /**
   * Conectar salida a destino
   * @param {AudioNode} destination - Nodo destino
   */
  connectTo(destination) {
    this.outputGain.connect(destination);
    return this;
  }

  /**
   * Activar/desactivar efecto
   * @param {boolean} active
   */
  setActive(active) {
    this.isActive = active;
    this.updateMix();

    if (active && this.mode === 'envelope') {
      this.startEnvelopeFollower();
    } else {
      this.stopEnvelopeFollower();
    }

    return this;
  }

  /**
   * Establecer modo de operación
   * @param {string} mode - 'auto', 'manual', o 'envelope'
   */
  setMode(mode) {
    const validModes = ['auto', 'manual', 'envelope'];
    if (!validModes.includes(mode)) return this;

    this.mode = mode;

    // Ajustar comportamiento según modo
    if (mode === 'auto') {
      this.lfoGain.gain.value = this.calculateLfoDepth();
      this.stopEnvelopeFollower();
    } else if (mode === 'manual') {
      this.lfoGain.gain.value = 0; // Desactivar LFO
      this.stopEnvelopeFollower();
      this.setPosition(this.parameters.position);
    } else if (mode === 'envelope') {
      this.lfoGain.gain.value = 0;
      if (this.isActive) {
        this.startEnvelopeFollower();
      }
    }

    return this;
  }

  /**
   * Establecer posición del pedal (modo manual)
   * @param {number} value - Posición 0-1
   */
  setPosition(value) {
    const safeValue = Math.max(0, Math.min(1, value));
    this.parameters.position = safeValue;

    if (this.mode === 'manual') {
      const minFrequency = this.parameters.baseFrequency;
      const maxFrequency = this.parameters.maxFrequency;
      const targetFrequency = minFrequency + safeValue * (maxFrequency - minFrequency);

      // Transición suave
      const currentTime = this.audioContext.currentTime;
      this.lfoOffset.offset.setTargetAtTime(targetFrequency, currentTime, 0.02);
    }

    return this;
  }

  /**
   * Establecer velocidad del LFO
   * @param {number} rateHz - Frecuencia en Hz (0.1-10)
   */
  setLfoRate(rateHz) {
    const safeRate = Math.max(0.1, Math.min(10, rateHz));
    this.parameters.lfoRate = safeRate;
    this.lfoOscillator.frequency.value = safeRate;
    return this;
  }

  /**
   * Establecer profundidad del LFO
   * @param {number} depth - Profundidad 0-1
   */
  setLfoDepth(depth) {
    const safeDepth = Math.max(0, Math.min(1, depth));
    this.parameters.lfoDepth = safeDepth;

    if (this.mode === 'auto') {
      this.lfoGain.gain.value = this.calculateLfoDepth();
    }

    return this;
  }

  /**
   * Calcular el valor de ganancia del LFO basado en la profundidad
   */
  calculateLfoDepth() {
    const frequencyRange = this.parameters.maxFrequency - this.parameters.baseFrequency;
    return this.parameters.lfoDepth * frequencyRange * 0.5;
  }

  /**
   * Establecer resonancia (Q del filtro)
   * @param {number} q - Valor Q (2-15)
   */
  setResonance(q) {
    const safeQ = Math.max(2, Math.min(15, q));
    this.parameters.resonance = safeQ;
    this.wahFilter.Q.value = safeQ;
    return this;
  }

  /**
   * Establecer rango de frecuencias
   * @param {number} minFreq - Frecuencia mínima
   * @param {number} maxFreq - Frecuencia máxima
   */
  setFrequencyRange(minFrequency, maxFrequency) {
    this.parameters.baseFrequency = Math.max(100, Math.min(1000, minFrequency));
    this.parameters.maxFrequency = Math.max(500, Math.min(5000, maxFrequency));

    // Actualizar offset base
    const centerFrequency = (this.parameters.baseFrequency + this.parameters.maxFrequency) / 2;
    this.lfoOffset.offset.value = centerFrequency;

    // Actualizar profundidad del LFO
    if (this.mode === 'auto') {
      this.lfoGain.gain.value = this.calculateLfoDepth();
    }

    return this;
  }

  /**
   * Establecer tipo de filtro
   * @param {string} filterType - 'peaking', 'bandpass', 'lowpass'
   */
  setFilterType(filterType) {
    const validTypes = ['peaking', 'bandpass', 'lowpass'];
    if (!validTypes.includes(filterType)) return this;

    this.parameters.filterType = filterType;
    this.wahFilter.type = filterType;

    // Ajustar ganancia según tipo
    if (filterType === 'peaking') {
      this.wahFilter.gain.value = 15;
    } else {
      this.wahFilter.gain.value = 0; // bandpass/lowpass no usan gain
    }

    return this;
  }

  /**
   * Establecer mezcla wet/dry
   * @param {number} mix - Mezcla 0-1 (0=dry, 1=wet)
   */
  setMix(mix) {
    const safeMix = Math.max(0, Math.min(1, mix));
    this.parameters.mix = safeMix;
    this.updateMix();
    return this;
  }

  /**
   * Actualizar niveles de mezcla
   */
  updateMix() {
    const currentTime = this.audioContext.currentTime;
    const effectiveMix = this.isActive ? this.parameters.mix : 0;

    this.wetGain.gain.setTargetAtTime(effectiveMix, currentTime, 0.02);
    this.dryGain.gain.setTargetAtTime(1 - effectiveMix, currentTime, 0.02);
  }

  /**
   * Iniciar envelope follower
   */
  startEnvelopeFollower() {
    if (this.envelopeUpdateInterval) return;

    const registry = typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;
    if (registry) {
      this.envelopeUpdateInterval = registry.setInterval(() => {
        this.updateEnvelope();
      }, 16, "effects"); // ~60fps
    } else {
      this.envelopeUpdateInterval = setInterval(() => {
        this.updateEnvelope();
      }, 16); // ~60fps
    }
  }

  /**
   * Detener envelope follower
   */
  stopEnvelopeFollower() {
    if (this.envelopeUpdateInterval) {
      const registry = typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;
      if (registry) {
        registry.clear(this.envelopeUpdateInterval);
      } else {
        clearInterval(this.envelopeUpdateInterval);
      }
      this.envelopeUpdateInterval = null;
    }
  }

  /**
   * Actualizar frecuencia basada en envelope
   */
  updateEnvelope() {
    this.envelopeAnalyser.getFloatTimeDomainData(this.envelopeBuffer);

    // Calcular RMS del buffer
    let sumSquares = 0;
    for (let i = 0; i < this.envelopeBuffer.length; i++) {
      sumSquares += this.envelopeBuffer[i] * this.envelopeBuffer[i];
    }
    const rms = Math.sqrt(sumSquares / this.envelopeBuffer.length);

    // Suavizar con EMA
    const smoothedRms = this.lastEnvelopeValue * this.envelopeSmoothing +
                        rms * (1 - this.envelopeSmoothing);
    this.lastEnvelopeValue = smoothedRms;

    // Mapear a frecuencia
    const normalizedEnvelope = Math.min(1, smoothedRms * this.parameters.envelopeSensitivity * 10);
    const targetFrequency = this.parameters.baseFrequency +
                            normalizedEnvelope * (this.parameters.maxFrequency - this.parameters.baseFrequency);

    const currentTime = this.audioContext.currentTime;
    this.lfoOffset.offset.setTargetAtTime(targetFrequency, currentTime, 0.01);
  }

  /**
   * Establecer sensibilidad del envelope follower
   * @param {number} sensitivity - Sensibilidad 0-1
   */
  setEnvelopeSensitivity(sensitivity) {
    this.parameters.envelopeSensitivity = Math.max(0.1, Math.min(2, sensitivity));
    return this;
  }

  /**
   * Obtener estado actual del efecto
   * @returns {Object}
   */
  getState() {
    return {
      isActive: this.isActive,
      mode: this.mode,
      parameters: { ...this.parameters },
    };
  }

  /**
   * Restaurar estado
   * @param {Object} stateData
   */
  setState(stateData) {
    if (!stateData) return this;

    if (stateData.parameters) {
      const parametros = stateData.parameters;
      if (parametros.baseFrequency !== undefined) {
        this.setFrequencyRange(parametros.baseFrequency, parametros.maxFrequency || this.parameters.maxFrequency);
      }
      if (parametros.resonance !== undefined) this.setResonance(parametros.resonance);
      if (parametros.lfoRate !== undefined) this.setLfoRate(parametros.lfoRate);
      if (parametros.lfoDepth !== undefined) this.setLfoDepth(parametros.lfoDepth);
      if (parametros.mix !== undefined) this.setMix(parametros.mix);
      if (parametros.position !== undefined) this.setPosition(parametros.position);
      if (parametros.filterType !== undefined) this.setFilterType(parametros.filterType);
      if (parametros.envelopeSensitivity !== undefined) this.setEnvelopeSensitivity(parametros.envelopeSensitivity);
    }

    if (stateData.mode) this.setMode(stateData.mode);
    if (typeof stateData.isActive === 'boolean') this.setActive(stateData.isActive);

    return this;
  }

  /**
   * Desconectar y limpiar recursos
   */
  dispose() {
    this.stopEnvelopeFollower();

    try {
      this.lfoOscillator.stop();
      this.lfoOffset.stop();
    } catch (error) {
      // Ignorar errores si ya se detuvieron
    }

    try {
      this.inputGain.disconnect();
      this.outputGain.disconnect();
      this.wahFilter.disconnect();
      this.secondaryFilter.disconnect();
      this.dryGain.disconnect();
      this.wetGain.disconnect();
      this.lfoOscillator.disconnect();
      this.lfoGain.disconnect();
      this.lfoOffset.disconnect();
    } catch (error) {
      // Ignorar errores de desconexión
    }
  }
}

// Exportar para uso como módulo ES6 y global
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { WahWahEffect };
}
if (typeof window !== 'undefined') {
  window.WahWahEffect = WahWahEffect;
}
