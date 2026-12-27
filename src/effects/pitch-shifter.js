/**
 * PitchShifter - Efecto de pitch shifting en tiempo real
 *
 * Utiliza técnica de granular synthesis simplificada con dos delay lines
 * moduladas en oposición de fase para pitch shifting continuo.
 *
 * Características:
 * - Rango de -12 a +12 semitonos
 * - Mezcla wet/dry
 * - Control de tamaño de grano
 * - Múltiples modos: normal, shimmer, octave
 */

class PitchShifter {
  constructor(audioContext) {
    this.audioContext = audioContext;
    this.isActive = false;
    this.oscillatorsStarted = false;

    // Parámetros
    this.parameters = {
      semitones: 0,         // Semitonos (-12 a +12)
      mix: 1,               // Mezcla wet/dry (0-1)
      grainSize: 0.05,      // Tamaño de grano en segundos
      mode: 'normal',       // 'normal', 'shimmer', 'octave', 'detune'
      shimmerAmount: 0.3,   // Cantidad de shimmer (0-1)
      detuneAmount: 15,     // Cents de detune en modo detune
    };

    // Nodos de entrada/salida
    this.inputGain = audioContext.createGain();
    this.outputGain = audioContext.createGain();
    this.dryGain = audioContext.createGain();
    this.wetGain = audioContext.createGain();

    // Delay lines para pitch shifting
    this.delayLine1 = audioContext.createDelay(1);
    this.delayLine2 = audioContext.createDelay(1);

    // Ganancias para crossfade entre delay lines
    this.delayGain1 = audioContext.createGain();
    this.delayGain2 = audioContext.createGain();

    // LFOs para modular los delay times (en oposición de fase)
    this.modulationOscillator1 = audioContext.createOscillator();
    this.modulationOscillator2 = audioContext.createOscillator();
    this.modulationGain1 = audioContext.createGain();
    this.modulationGain2 = audioContext.createGain();

    // Offsets para centrar modulación
    this.delayOffset1 = audioContext.createConstantSource();
    this.delayOffset2 = audioContext.createConstantSource();

    // Filtro para suavizar artefactos
    this.smoothingFilter = audioContext.createBiquadFilter();
    this.smoothingFilter.type = 'lowpass';
    this.smoothingFilter.frequency.value = 8000;
    this.smoothingFilter.Q.value = 0.5;

    // Para modo shimmer: segundo pitch shifter con feedback
    this.shimmerDelay = audioContext.createDelay(0.5);
    this.shimmerFeedback = audioContext.createGain();
    this.shimmerFilter = audioContext.createBiquadFilter();

    // Inicializar
    this.setupAudioGraph();
    this.startOscillators();
    this.updatePitchShift();
    this.updateMix();
  }

  setupAudioGraph() {
    // Ruta dry
    this.inputGain.connect(this.dryGain);
    this.dryGain.connect(this.outputGain);

    // Ruta wet principal con dos delay lines
    this.inputGain.connect(this.delayLine1);
    this.inputGain.connect(this.delayLine2);

    this.delayLine1.connect(this.delayGain1);
    this.delayLine2.connect(this.delayGain2);

    this.delayGain1.connect(this.smoothingFilter);
    this.delayGain2.connect(this.smoothingFilter);

    this.smoothingFilter.connect(this.wetGain);
    this.wetGain.connect(this.outputGain);

    // Modulación del delay 1
    this.delayOffset1.connect(this.delayLine1.delayTime);
    this.modulationOscillator1.connect(this.modulationGain1);
    this.modulationGain1.connect(this.delayLine1.delayTime);

    // Modulación del delay 2 (en oposición de fase)
    this.delayOffset2.connect(this.delayLine2.delayTime);
    this.modulationOscillator2.connect(this.modulationGain2);
    this.modulationGain2.connect(this.delayLine2.delayTime);

    // Configurar shimmer
    this.shimmerFilter.type = 'highpass';
    this.shimmerFilter.frequency.value = 2000;
    this.shimmerFeedback.gain.value = 0;

    this.smoothingFilter.connect(this.shimmerDelay);
    this.shimmerDelay.connect(this.shimmerFilter);
    this.shimmerFilter.connect(this.shimmerFeedback);
    this.shimmerFeedback.connect(this.wetGain);
    this.shimmerFeedback.connect(this.shimmerDelay); // Feedback loop

    // Valores iniciales
    this.delayLine1.delayTime.value = this.parameters.grainSize;
    this.delayLine2.delayTime.value = this.parameters.grainSize;
    this.delayOffset1.offset.value = this.parameters.grainSize;
    this.delayOffset2.offset.value = this.parameters.grainSize;

    this.modulationOscillator1.type = 'sawtooth';
    this.modulationOscillator2.type = 'sawtooth';
  }

  startOscillators() {
    // Evitar doble inicio que causaría un error
    if (this.oscillatorsStarted) {
      console.debug('[PitchShifter] Oscillators already started, skipping');
      return;
    }

    const currentTime = this.audioContext.currentTime;
    this.modulationOscillator1.start(currentTime);
    this.modulationOscillator2.start(currentTime);
    this.delayOffset1.start(currentTime);
    this.delayOffset2.start(currentTime);
    this.oscillatorsStarted = true;
  }

  /**
   * Conectar entrada de audio
   * @param {AudioNode} source
   */
  connect(source) {
    source.connect(this.inputGain);
    return this;
  }

  /**
   * Obtener nodo de salida
   */
  getOutput() {
    return this.outputGain;
  }

  /**
   * Conectar salida a destino
   * @param {AudioNode} destination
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
    return this;
  }

  /**
   * Establecer pitch shift en semitonos
   * @param {number} semitones - Semitonos (-12 a +12)
   */
  setSemitones(semitones) {
    const safeSemitones = Math.max(-12, Math.min(12, semitones));
    this.parameters.semitones = safeSemitones;
    this.updatePitchShift();
    return this;
  }

  /**
   * Actualizar parámetros del pitch shift
   */
  updatePitchShift() {
    const semitones = this.parameters.semitones;

    // Calcular ratio de pitch: 2^(semitones/12)
    const pitchRatio = Math.pow(2, semitones / 12);

    // La frecuencia del LFO determina cuántas veces por segundo
    // recorre el buffer de delay. Para pitch shift, necesitamos:
    // rate = (pitchRatio - 1) / grainSize
    const grainSize = this.parameters.grainSize;

    // Evitar división por cero y valores extremos
    if (Math.abs(pitchRatio - 1) < 0.001) {
      // Sin pitch shift, desactivar modulación
      this.modulationGain1.gain.value = 0;
      this.modulationGain2.gain.value = 0;
      return;
    }

    // Calcular frecuencia de modulación
    const modulationRate = Math.abs(pitchRatio - 1) / grainSize;

    // Amplitud de modulación (tamaño del grano)
    const modulationDepth = grainSize * 0.5;

    // Actualizar osciladores
    this.modulationOscillator1.frequency.value = modulationRate;
    this.modulationOscillator2.frequency.value = modulationRate;

    // El signo de pitchRatio determina la dirección
    const modulationSign = pitchRatio > 1 ? -1 : 1;

    this.modulationGain1.gain.value = modulationDepth * modulationSign;
    this.modulationGain2.gain.value = modulationDepth * modulationSign;

    // Fase opuesta para crossfade suave
    const currentTime = this.audioContext.currentTime;

    // Ajustar offsets para que estén en oposición de fase
    this.delayOffset1.offset.setValueAtTime(grainSize * 0.75, currentTime);
    this.delayOffset2.offset.setValueAtTime(grainSize * 0.25, currentTime);

    // Crossfade entre las dos líneas de delay
    // (en un pitch shifter real usaríamos envelope followers)
    this.delayGain1.gain.value = 0.5;
    this.delayGain2.gain.value = 0.5;
  }

  /**
   * Establecer modo de operación
   * @param {string} mode - 'normal', 'shimmer', 'octave', 'detune'
   */
  setMode(mode) {
    const validModes = ['normal', 'shimmer', 'octave', 'detune'];
    if (!validModes.includes(mode)) return this;

    this.parameters.mode = mode;

    const currentTime = this.audioContext.currentTime;

    switch (mode) {
      case 'shimmer':
        this.shimmerFeedback.gain.setValueAtTime(this.parameters.shimmerAmount, currentTime);
        this.shimmerDelay.delayTime.setValueAtTime(0.1, currentTime);
        break;

      case 'octave':
        // Forzar octava arriba o abajo
        if (this.parameters.semitones >= 0) {
          this.setSemitones(12);
        } else {
          this.setSemitones(-12);
        }
        this.shimmerFeedback.gain.setValueAtTime(0, currentTime);
        break;

      case 'detune':
        // Ligero detune para efecto chorus/doubler
        this.setSemitones(0);
        // El detune se maneja con el parámetro detuneAmount
        this.parameters.grainSize = 0.03; // Grano más pequeño
        this.updatePitchShift();
        this.shimmerFeedback.gain.setValueAtTime(0, currentTime);
        break;

      default: // 'normal'
        this.shimmerFeedback.gain.setValueAtTime(0, currentTime);
        this.parameters.grainSize = 0.05;
        this.updatePitchShift();
        break;
    }

    return this;
  }

  /**
   * Establecer cantidad de shimmer
   * @param {number} amount - Cantidad 0-1
   */
  setShimmerAmount(amount) {
    const safeAmount = Math.max(0, Math.min(0.8, amount));
    this.parameters.shimmerAmount = safeAmount;

    if (this.parameters.mode === 'shimmer') {
      this.shimmerFeedback.gain.value = safeAmount;
    }

    return this;
  }

  /**
   * Establecer mezcla wet/dry
   * @param {number} mix - Mezcla 0-1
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
    this.dryGain.gain.setTargetAtTime(1 - effectiveMix * 0.5, currentTime, 0.02);
  }

  /**
   * Establecer tamaño de grano
   * @param {number} sizeSeconds - Tamaño en segundos (0.01-0.1)
   */
  setGrainSize(sizeSeconds) {
    const safeSize = Math.max(0.01, Math.min(0.1, sizeSeconds));
    this.parameters.grainSize = safeSize;
    this.updatePitchShift();
    return this;
  }

  /**
   * Obtener estado actual
   */
  getState() {
    return {
      isActive: this.isActive,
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
      if (parametros.semitones !== undefined) this.setSemitones(parametros.semitones);
      if (parametros.mix !== undefined) this.setMix(parametros.mix);
      if (parametros.grainSize !== undefined) this.setGrainSize(parametros.grainSize);
      if (parametros.shimmerAmount !== undefined) this.setShimmerAmount(parametros.shimmerAmount);
      if (parametros.mode !== undefined) this.setMode(parametros.mode);
    }

    if (typeof stateData.isActive === 'boolean') {
      this.setActive(stateData.isActive);
    }

    return this;
  }

  /**
   * Desconectar y limpiar recursos
   */
  dispose() {
    try {
      this.modulationOscillator1.stop();
      this.modulationOscillator2.stop();
      this.delayOffset1.stop();
      this.delayOffset2.stop();
      this.oscillatorsStarted = false;
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'pitch-shifter.js · dispose');
      // Ignorar si ya se detuvieron
    }

    try {
      this.inputGain.disconnect();
      this.outputGain.disconnect();
      this.delayLine1.disconnect();
      this.delayLine2.disconnect();
      this.delayGain1.disconnect();
      this.delayGain2.disconnect();
      this.modulationOscillator1.disconnect();
      this.modulationOscillator2.disconnect();
      this.modulationGain1.disconnect();
      this.modulationGain2.disconnect();
      this.smoothingFilter.disconnect();
      this.shimmerDelay.disconnect();
      this.shimmerFeedback.disconnect();
      this.shimmerFilter.disconnect();
      this.dryGain.disconnect();
      this.wetGain.disconnect();
    } catch (error) {
      // Ignorar errores de desconexión
    }
  }
}

// Exportar para uso como módulo ES6 y global
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PitchShifter };
}
if (typeof window !== 'undefined') {
  window.PitchShifter = PitchShifter;
}
