/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║              NEON GRID MIXER - LUFS Meter (ITU-R BS.1770-4)              ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Medidor de loudness conforme a estándares broadcast:                    ║
 * ║  - K-weighting (High shelf +4dB @ 1681Hz + Highpass @ 38Hz)              ║
 * ║  - Gating (Absolute -70 LUFS + Relative -10 LUFS)                        ║
 * ║  - Momentary (400ms), Short-term (3s), Integrated                        ║
 * ║  - LRA (Loudness Range)                                                  ║
 * ║  - True Peak con oversampling 4x                                         ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
  'use strict';

  // ============================================
  // CONSTANTES ITU-R BS.1770-4
  // ============================================

  const LUFS_CONSTANTS = {
    // Ventanas de tiempo (en ms)
    MOMENTARY_WINDOW: 400,
    SHORTTERM_WINDOW: 3000,

    // Gating thresholds
    ABSOLUTE_GATE: -70,  // LUFS
    RELATIVE_GATE: -10,  // LUFS below ungated

    // Block size para cálculos (100ms overlap para momentary)
    BLOCK_SIZE_MS: 100,

    // Coeficientes K-weighting para 48kHz
    // Estos se recalculan para otras frecuencias de muestreo
    K_WEIGHTING_48K: {
      // High shelf +4dB @ 1681Hz
      highShelf: {
        b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
        a: [1, -1.69065929318241, 0.73248077421585]
      },
      // High pass @ 38Hz
      highPass: {
        b: [1.0, -2.0, 1.0],
        a: [1, -1.99004745483398, 0.99007225036621]
      }
    }
  };

  // ============================================
  // CLASE: K-Weighting Filter
  // ============================================

  class KWeightingFilter {
    constructor(sampleRate) {
      this.sampleRate = sampleRate;
      this.recalculateCoefficients();
      this.reset();
    }

    /**
     * Recalcula coeficientes para la frecuencia de muestreo actual
     * Usa transformación bilinear para adaptar desde 48kHz
     */
    recalculateCoefficients() {
      const fs = this.sampleRate;

      // High shelf filter: +4dB @ 1681Hz
      // Coeficientes pre-calculados para diferentes sample rates
      if (fs === 48000) {
        this.highShelf = { ...LUFS_CONSTANTS.K_WEIGHTING_48K.highShelf };
        this.highPass = { ...LUFS_CONSTANTS.K_WEIGHTING_48K.highPass };
      } else {
        // Aproximación para otras frecuencias de muestreo
        // High shelf +4dB @ 1681Hz
        const Vh = Math.pow(10, 4 / 20); // +4dB
        const K = Math.tan(Math.PI * 1681 / fs);
        const K2 = K * K;
        const sqrt2 = Math.sqrt(2);

        const denomHS = 1 + sqrt2 * K + K2;
        this.highShelf = {
          b: [
            (Vh + Math.sqrt(2 * Vh) * K + K2) / denomHS,
            (2 * (K2 - Vh)) / denomHS,
            (Vh - Math.sqrt(2 * Vh) * K + K2) / denomHS
          ],
          a: [
            1,
            (2 * (K2 - 1)) / denomHS,
            (1 - sqrt2 * K + K2) / denomHS
          ]
        };

        // High pass filter @ 38Hz
        const fc = 38;
        const w0 = 2 * Math.PI * fc / fs;
        const cosw0 = Math.cos(w0);
        const alpha = Math.sin(w0) / (2 * 0.707); // Q = 0.707

        const a0 = 1 + alpha;
        this.highPass = {
          b: [
            (1 + cosw0) / 2 / a0,
            -(1 + cosw0) / a0,
            (1 + cosw0) / 2 / a0
          ],
          a: [
            1,
            -2 * cosw0 / a0,
            (1 - alpha) / a0
          ]
        };
      }
    }

    reset() {
      // Estados del filtro (biquad de segundo orden)
      this.hsState = { x1: 0, x2: 0, y1: 0, y2: 0 };
      this.hpState = { x1: 0, x2: 0, y1: 0, y2: 0 };
    }

    /**
     * Procesa una muestra a través del K-weighting
     */
    process(sample) {
      // High shelf
      let y = this.highShelf.b[0] * sample +
              this.highShelf.b[1] * this.hsState.x1 +
              this.highShelf.b[2] * this.hsState.x2 -
              this.highShelf.a[1] * this.hsState.y1 -
              this.highShelf.a[2] * this.hsState.y2;

      this.hsState.x2 = this.hsState.x1;
      this.hsState.x1 = sample;
      this.hsState.y2 = this.hsState.y1;
      this.hsState.y1 = y;

      // High pass
      const x = y;
      y = this.highPass.b[0] * x +
          this.highPass.b[1] * this.hpState.x1 +
          this.highPass.b[2] * this.hpState.x2 -
          this.highPass.a[1] * this.hpState.y1 -
          this.highPass.a[2] * this.hpState.y2;

      this.hpState.x2 = this.hpState.x1;
      this.hpState.x1 = x;
      this.hpState.y2 = this.hpState.y1;
      this.hpState.y1 = y;

      return y;
    }

    /**
     * Procesa un bloque de muestras
     */
    processBlock(samples) {
      const output = new Float32Array(samples.length);
      for (let i = 0; i < samples.length; i++) {
        output[i] = this.process(samples[i]);
      }
      return output;
    }
  }

  // ============================================
  // CLASE: True Peak Meter (4x Oversampling)
  // ============================================

  class TruePeakMeter {
    constructor(sampleRate) {
      this.sampleRate = sampleRate;
      this.oversampleFactor = 4;

      // Coeficientes del filtro de interpolación (FIR sinc)
      this.generateInterpolationFilter();
      this.reset();
    }

    generateInterpolationFilter() {
      // Filtro FIR de 48 taps para interpolación
      const taps = 48;
      this.filterCoeffs = new Float32Array(taps);
      const center = taps / 2;

      for (let i = 0; i < taps; i++) {
        const x = (i - center + 0.5) / this.oversampleFactor;
        if (Math.abs(x) < 0.0001) {
          this.filterCoeffs[i] = 1;
        } else {
          // Sinc function with Hann window
          const sinc = Math.sin(Math.PI * x) / (Math.PI * x);
          const hann = 0.5 * (1 - Math.cos(2 * Math.PI * i / (taps - 1)));
          this.filterCoeffs[i] = sinc * hann;
        }
      }

      // Normalizar
      const sum = this.filterCoeffs.reduce((a, b) => a + b, 0);
      for (let i = 0; i < taps; i++) {
        this.filterCoeffs[i] /= sum;
      }
    }

    reset() {
      this.history = new Float32Array(this.filterCoeffs.length);
      this.historyIndex = 0;
      this.truePeak = 0;
      this.peakHold = 0;
      this.peakHoldTime = 0;
    }

    /**
     * Calcula el true peak de un bloque de muestras
     */
    process(samples) {
      let maxPeak = 0;

      for (let i = 0; i < samples.length; i++) {
        // Añadir muestra al historial
        this.history[this.historyIndex] = samples[i];
        this.historyIndex = (this.historyIndex + 1) % this.history.length;

        // Interpolar para cada fase del oversampling
        for (let phase = 0; phase < this.oversampleFactor; phase++) {
          let interpolated = 0;
          const offset = phase / this.oversampleFactor;

          for (let j = 0; j < this.filterCoeffs.length; j++) {
            const idx = (this.historyIndex - j + this.history.length) % this.history.length;
            const coeffIdx = Math.floor(j + offset * this.oversampleFactor) % this.filterCoeffs.length;
            interpolated += this.history[idx] * this.filterCoeffs[coeffIdx];
          }

          maxPeak = Math.max(maxPeak, Math.abs(interpolated));
        }
      }

      this.truePeak = Math.max(this.truePeak * 0.9999, maxPeak);
      return this.truePeak;
    }

    /**
     * Obtiene el true peak en dBTP
     */
    getdBTP() {
      if (this.truePeak <= 0) return -Infinity;
      return 20 * Math.log10(this.truePeak);
    }

    resetPeak() {
      this.truePeak = 0;
    }
  }

  // ============================================
  // CLASE: LUFS Meter Principal
  // ============================================

  class LUFSMeter {
    constructor(options = {}) {
      this.sampleRate = options.sampleRate || 48000;
      this.channelCount = options.channelCount || 2;

      // K-weighting filters (uno por canal)
      this.kFilters = [];
      for (let i = 0; i < this.channelCount; i++) {
        this.kFilters.push(new KWeightingFilter(this.sampleRate));
      }

      // True peak meters
      this.truePeakMeters = [];
      for (let i = 0; i < this.channelCount; i++) {
        this.truePeakMeters.push(new TruePeakMeter(this.sampleRate));
      }

      // Channel weights (ITU-R BS.1770-4)
      // L, R, C, LFE, Ls, Rs
      this.channelWeights = [1.0, 1.0, 1.0, 0.0, 1.41, 1.41];

      // Buffers para gating
      this.blockSizeMs = LUFS_CONSTANTS.BLOCK_SIZE_MS;
      this.blockSizeSamples = Math.round(this.sampleRate * this.blockSizeMs / 1000);
      this.overlapSamples = Math.round(this.blockSizeSamples * 0.75);

      // Historial de bloques para momentary y short-term
      this.momentaryBlocks = [];
      this.shorttermBlocks = [];
      this.integratedBlocks = [];

      // Número de bloques necesarios
      this.momentaryBlockCount = Math.ceil(LUFS_CONSTANTS.MOMENTARY_WINDOW / this.blockSizeMs);
      this.shorttermBlockCount = Math.ceil(LUFS_CONSTANTS.SHORTTERM_WINDOW / this.blockSizeMs);

      // Resultados
      this.momentary = -Infinity;
      this.shortterm = -Infinity;
      this.integrated = -Infinity;
      this.loudnessRange = 0;

      // Buffer de trabajo
      this.workBuffer = [];
      for (let i = 0; i < this.channelCount; i++) {
        this.workBuffer.push(new Float32Array(this.blockSizeSamples));
      }
      this.workBufferIndex = 0;

      // Historial para LRA
      this.lraHistory = [];
    }

    /**
     * Cambia la frecuencia de muestreo
     */
    setSampleRate(sampleRate) {
      this.sampleRate = sampleRate;
      this.blockSizeSamples = Math.round(this.sampleRate * this.blockSizeMs / 1000);
      this.overlapSamples = Math.round(this.blockSizeSamples * 0.75);

      for (const filter of this.kFilters) {
        filter.sampleRate = sampleRate;
        filter.recalculateCoefficients();
      }

      this.reset();
    }

    /**
     * Resetea todos los estados
     */
    reset() {
      for (const filter of this.kFilters) {
        filter.reset();
      }

      for (const meter of this.truePeakMeters) {
        meter.reset();
      }

      this.momentaryBlocks = [];
      this.shorttermBlocks = [];
      this.integratedBlocks = [];
      this.lraHistory = [];

      this.momentary = -Infinity;
      this.shortterm = -Infinity;
      this.integrated = -Infinity;
      this.loudnessRange = 0;

      this.workBufferIndex = 0;
      for (let i = 0; i < this.channelCount; i++) {
        this.workBuffer[i].fill(0);
      }
    }

    /**
     * Procesa un bloque de audio multicanal
     * @param {Array<Float32Array>} channelData - Array de buffers por canal
     */
    process(channelData) {
      const numSamples = channelData[0]?.length || 0;
      if (numSamples === 0) return;

      // Procesar true peak primero (antes de K-weighting)
      for (let ch = 0; ch < Math.min(channelData.length, this.channelCount); ch++) {
        this.truePeakMeters[ch].process(channelData[ch]);
      }

      // Copiar muestras al buffer de trabajo
      for (let i = 0; i < numSamples; i++) {
        for (let ch = 0; ch < Math.min(channelData.length, this.channelCount); ch++) {
          this.workBuffer[ch][this.workBufferIndex] = channelData[ch][i];
        }

        this.workBufferIndex++;

        // Cuando el buffer está lleno, procesar bloque
        if (this.workBufferIndex >= this.blockSizeSamples) {
          this.processBlock();
          this.workBufferIndex = 0;
        }
      }
    }

    /**
     * Procesa un bloque completo de 100ms
     */
    processBlock() {
      // Aplicar K-weighting y calcular energía por canal
      let totalEnergy = 0;

      for (let ch = 0; ch < this.channelCount; ch++) {
        const filtered = this.kFilters[ch].processBlock(this.workBuffer[ch]);
        const weight = this.channelWeights[ch] || 1.0;

        // Calcular energía media del bloque
        let energy = 0;
        for (let i = 0; i < filtered.length; i++) {
          energy += filtered[i] * filtered[i];
        }
        energy /= filtered.length;

        totalEnergy += weight * energy;
      }

      // Convertir a LUFS
      const blockLoudness = -0.691 + 10 * Math.log10(totalEnergy || 1e-10);

      // Añadir a historiales
      this.momentaryBlocks.push(blockLoudness);
      this.shorttermBlocks.push(blockLoudness);
      this.integratedBlocks.push({ loudness: blockLoudness, energy: totalEnergy });

      // Mantener tamaño de ventanas
      while (this.momentaryBlocks.length > this.momentaryBlockCount) {
        this.momentaryBlocks.shift();
      }
      while (this.shorttermBlocks.length > this.shorttermBlockCount) {
        this.shorttermBlocks.shift();
      }

      // Calcular mediciones
      this.calculateMomentary();
      this.calculateShortterm();
      this.calculateIntegrated();
    }

    /**
     * Calcula loudness momentary (400ms)
     */
    calculateMomentary() {
      if (this.momentaryBlocks.length === 0) {
        this.momentary = -Infinity;
        return;
      }

      // Energía media de los últimos 400ms
      const energies = this.momentaryBlocks.map(l => Math.pow(10, (l + 0.691) / 10));
      const meanEnergy = energies.reduce((a, b) => a + b, 0) / energies.length;
      this.momentary = -0.691 + 10 * Math.log10(meanEnergy || 1e-10);
    }

    /**
     * Calcula loudness short-term (3s)
     */
    calculateShortterm() {
      if (this.shorttermBlocks.length === 0) {
        this.shortterm = -Infinity;
        return;
      }

      // Energía media de los últimos 3s
      const energies = this.shorttermBlocks.map(l => Math.pow(10, (l + 0.691) / 10));
      const meanEnergy = energies.reduce((a, b) => a + b, 0) / energies.length;
      this.shortterm = -0.691 + 10 * Math.log10(meanEnergy || 1e-10);
    }

    /**
     * Calcula loudness integrated con gating
     */
    calculateIntegrated() {
      if (this.integratedBlocks.length === 0) {
        this.integrated = -Infinity;
        return;
      }

      // Paso 1: Absolute gating (-70 LUFS)
      const afterAbsoluteGate = this.integratedBlocks.filter(
        b => b.loudness > LUFS_CONSTANTS.ABSOLUTE_GATE
      );

      if (afterAbsoluteGate.length === 0) {
        this.integrated = -Infinity;
        return;
      }

      // Calcular loudness ungated
      const ungatedEnergy = afterAbsoluteGate.reduce((sum, b) => sum + b.energy, 0) /
                           afterAbsoluteGate.length;
      const ungatedLoudness = -0.691 + 10 * Math.log10(ungatedEnergy || 1e-10);

      // Paso 2: Relative gating (-10 LUFS below ungated)
      const relativeThreshold = ungatedLoudness + LUFS_CONSTANTS.RELATIVE_GATE;
      const afterRelativeGate = afterAbsoluteGate.filter(
        b => b.loudness > relativeThreshold
      );

      if (afterRelativeGate.length === 0) {
        this.integrated = ungatedLoudness;
        return;
      }

      // Calcular loudness integrado final
      const gatedEnergy = afterRelativeGate.reduce((sum, b) => sum + b.energy, 0) /
                         afterRelativeGate.length;
      this.integrated = -0.691 + 10 * Math.log10(gatedEnergy || 1e-10);

      // Actualizar historial LRA
      this.lraHistory.push(this.shortterm);
      while (this.lraHistory.length > 600) { // ~1 minuto de historia
        this.lraHistory.shift();
      }

      // Calcular LRA
      this.calculateLRA();
    }

    /**
     * Calcula Loudness Range (LRA)
     * Diferencia entre percentil 95 y percentil 10
     */
    calculateLRA() {
      if (this.lraHistory.length < 10) {
        this.loudnessRange = 0;
        return;
      }

      // Filtrar valores infinitos
      const validValues = this.lraHistory.filter(v => isFinite(v) && v > -70);
      if (validValues.length < 10) {
        this.loudnessRange = 0;
        return;
      }

      // Ordenar para calcular percentiles
      const sorted = [...validValues].sort((a, b) => a - b);
      const p10Index = Math.floor(sorted.length * 0.10);
      const p95Index = Math.floor(sorted.length * 0.95);

      const p10 = sorted[p10Index];
      const p95 = sorted[p95Index];

      this.loudnessRange = p95 - p10;
    }

    /**
     * Obtiene el true peak máximo de todos los canales en dBTP
     */
    getTruePeak() {
      let maxPeak = 0;
      for (const meter of this.truePeakMeters) {
        maxPeak = Math.max(maxPeak, meter.truePeak);
      }
      return maxPeak > 0 ? 20 * Math.log10(maxPeak) : -Infinity;
    }

    /**
     * Obtiene el true peak por canal
     */
    getTruePeakByChannel() {
      return this.truePeakMeters.map(m => m.getdBTP());
    }

    /**
     * Resetea los peaks
     */
    resetPeaks() {
      for (const meter of this.truePeakMeters) {
        meter.resetPeak();
      }
    }

    /**
     * Obtiene todas las mediciones actuales
     */
    getMeasurements() {
      return {
        momentary: this.momentary,
        shortterm: this.shortterm,
        integrated: this.integrated,
        lra: this.loudnessRange,
        truePeak: this.getTruePeak(),
        truePeakByChannel: this.getTruePeakByChannel()
      };
    }
  }

  // ============================================
  // WORKLET: el medidor que manda (2026-10-16, PLAN-DIEZ F1.1)
  // ============================================
  //
  // POR QUÉ OTRO. Había tres medidores y ninguno decidía nada: el lazo de volumen
  // (meter-loudness-control.js) y la automezcla por sección leían `lufsApprox`, que era
  // RMS − 0,7 dB de una instantánea de 2.048 muestras por repintado — sin ponderación K
  // (el grave pesaba de más: los géneros graves se leían más fuertes de lo que suenan),
  // sin compuertas y con un «true peak» de interpolación lineal que no puede pasar del
  // pico de muestra. El worklet viejo de aquí tenía los coeficientes K fijos de 48 kHz
  // (mal en la radio a 24/32 kHz), ni compuertas ni pico verdadero, y nadie lo creaba.
  //
  // QUÉ MIDE, según ITU-R BS.1770-4 / EBU R128, viendo TODAS las muestras:
  //   · ponderación K calculada para la frecuencia real del contexto (fórmulas de libebur128),
  //   · momentáneo (400 ms), corto (3 s) e integrado con compuerta absoluta −70 LUFS y
  //     relativa −10 LU, sobre bloques de 400 ms solapados al 75 % (histograma de 0,1 LU:
  //     memoria fija aunque la sesión dure horas),
  //   · pico verdadero con sobremuestreo ×4 (FIR polifásico de 48 coeficientes),
  //   · pico de muestra.
  // Publica una lectura cada 100 ms. No toca el audio: es un nodo sin salidas.
  const LUFSWorkletProcessor = `
    class MedidorLufsBs1770 extends AudioWorkletProcessor {
      constructor(opciones) {
        super();
        const frecuencia = sampleRate;
        const ajustes = (opciones && opciones.processorOptions) || {};
        this.conPicoVerdadero = ajustes.conPicoVerdadero !== false;

        // Estante agudo (+4 dB, ~1,68 kHz): la cabeza que realza la presencia.
        const frecuenciaEstante = 1681.974450955533, gananciaEstante = 3.999843853973347, calidadEstante = 0.7071752369554196;
        const tangenteEstante = Math.tan(Math.PI * frecuenciaEstante / frecuencia);
        const altoVh = Math.pow(10, gananciaEstante / 20), altoVb = Math.pow(altoVh, 0.4996667741545416);
        const normaEstante = 1 + tangenteEstante / calidadEstante + tangenteEstante * tangenteEstante;
        this.estanteB = [(altoVh + altoVb * tangenteEstante / calidadEstante + tangenteEstante * tangenteEstante) / normaEstante,
          2 * (tangenteEstante * tangenteEstante - altoVh) / normaEstante,
          (altoVh - altoVb * tangenteEstante / calidadEstante + tangenteEstante * tangenteEstante) / normaEstante];
        this.estanteA = [2 * (tangenteEstante * tangenteEstante - 1) / normaEstante,
          (1 - tangenteEstante / calidadEstante + tangenteEstante * tangenteEstante) / normaEstante];
        // Paso alto (~38 Hz): el grave por debajo de lo que el oído pesa como volumen.
        const frecuenciaCorte = 38.13547087602444, calidadCorte = 0.5003270373238773;
        const tangenteCorte = Math.tan(Math.PI * frecuenciaCorte / frecuencia);
        const normaCorte = 1 + tangenteCorte / calidadCorte + tangenteCorte * tangenteCorte;
        this.corteA = [2 * (tangenteCorte * tangenteCorte - 1) / normaCorte,
          (1 - tangenteCorte / calidadCorte + tangenteCorte * tangenteCorte) / normaCorte];
        this.estadoFiltros = [new Float64Array(8), new Float64Array(8)];

        // Subbloques de 100 ms: energía K por canal sumada.
        this.muestrasPorSubbloque = Math.max(1, Math.round(frecuencia * 0.1));
        this.energiaEnCurso = 0;
        this.muestrasEnCurso = 0;
        this.subbloques = new Float64Array(30);
        this.subbloquesGuardados = 0;
        this.posicionSubbloque = 0;
        this.reiniciarIntegrado();

        // Pico verdadero: interpolador ×4 de sinc con ventana de Hann, 12 coeficientes por fase.
        this.fases = 4;
        this.coeficientesPorFase = 12;
        this.coeficientes = [];
        const largoFiltro = this.fases * this.coeficientesPorFase;
        for (let fase = 0; fase < this.fases; fase++) {
          const tapsDeFase = new Float64Array(this.coeficientesPorFase);
          let sumaFase = 0;
          for (let indiceTap = 0; indiceTap < this.coeficientesPorFase; indiceTap++) {
            const posicion = indiceTap * this.fases + fase;
            const distancia = (posicion - (largoFiltro - 1) / 2) / this.fases;
            const sinc = Math.abs(distancia) < 1e-9 ? 1 : Math.sin(Math.PI * distancia) / (Math.PI * distancia);
            const ventana = 0.5 - 0.5 * Math.cos(2 * Math.PI * (posicion + 0.5) / largoFiltro);
            tapsDeFase[indiceTap] = sinc * ventana;
            sumaFase += tapsDeFase[indiceTap];
          }
          for (let indiceTap = 0; indiceTap < this.coeficientesPorFase; indiceTap++) tapsDeFase[indiceTap] /= sumaFase;
          this.coeficientes.push(tapsDeFase);
        }
        // Historia del DOBLE de largo (2026-11-03, rendimiento del hilo de audio): cada muestra se escribe en
        // su posición y en la misma +N, así la convolución lee N valores seguidos sin el módulo por tap que
        // costaba ~4,6 M de divisiones por segundo. Mismos valores, mismo orden: el pico sale idéntico.
        this.historiaPico = [new Float64Array(this.coeficientesPorFase * 2), new Float64Array(this.coeficientesPorFase * 2)];
        this.posicionHistoria = 0;
        this.picoVerdaderoVentana = 0;
        this.picoMuestraVentana = 0;

        this.port.onmessage = (evento) => {
          if (evento.data && evento.data.tipo === 'reiniciar') this.reiniciarIntegrado();
          // El vigía de fluidez lo apaga/enciende en caliente (vigia-de-fluidez.js). Al volver, historia limpia.
          if (evento.data && evento.data.tipo === 'picoVerdadero') {
            const activo = evento.data.activo !== false;
            if (activo && !this.conPicoVerdadero) { this.historiaPico.forEach((historia) => historia.fill(0)); this.picoVerdaderoVentana = 0; }
            this.conPicoVerdadero = activo;
          }
        };
      }

      reiniciarIntegrado() {
        this.histogramaEnergia = new Float64Array(800);   // −70 … +10 LUFS en pasos de 0,1 LU
        this.histogramaCuenta = new Uint32Array(800);
      }

      filtrarK(muestra, estado) {
        // estado: [x1, x2, y1, y2] del estante y [x1, x2, y1, y2] del paso alto
        const salidaEstante = this.estanteB[0] * muestra + this.estanteB[1] * estado[0] + this.estanteB[2] * estado[1]
          - this.estanteA[0] * estado[2] - this.estanteA[1] * estado[3];
        estado[1] = estado[0]; estado[0] = muestra; estado[3] = estado[2]; estado[2] = salidaEstante;
        const salidaCorte = salidaEstante - 2 * estado[4] + estado[5] - this.corteA[0] * estado[6] - this.corteA[1] * estado[7];
        estado[5] = estado[4]; estado[4] = salidaEstante; estado[7] = estado[6]; estado[6] = salidaCorte;
        return salidaCorte;
      }

      sonoridad(energia) {
        return energia > 0 ? -0.691 + 10 * Math.log10(energia) : -Infinity;
      }

      mediaDeUltimos(cuantos) {
        const disponibles = Math.min(cuantos, this.subbloquesGuardados);
        if (!disponibles) return 0;
        let suma = 0;
        for (let atras = 1; atras <= disponibles; atras++) {
          suma += this.subbloques[(this.posicionSubbloque - atras + 30) % 30];
        }
        return suma / disponibles;
      }

      integrado() {
        let energiaTotal = 0, cuentaTotal = 0;
        for (let casilla = 0; casilla < 800; casilla++) {
          energiaTotal += this.histogramaEnergia[casilla];
          cuentaTotal += this.histogramaCuenta[casilla];
        }
        if (!cuentaTotal) return -Infinity;
        const umbralRelativo = this.sonoridad(energiaTotal / cuentaTotal) - 10;
        const casillaDesde = Math.max(0, Math.ceil((umbralRelativo + 70) * 10));
        let energiaPasa = 0, cuentaPasa = 0;
        for (let casilla = casillaDesde; casilla < 800; casilla++) {
          energiaPasa += this.histogramaEnergia[casilla];
          cuentaPasa += this.histogramaCuenta[casilla];
        }
        return cuentaPasa ? this.sonoridad(energiaPasa / cuentaPasa) : -Infinity;
      }

      cerrarSubbloque() {
        this.subbloques[this.posicionSubbloque] = this.energiaEnCurso / this.muestrasEnCurso;
        this.posicionSubbloque = (this.posicionSubbloque + 1) % 30;
        this.subbloquesGuardados = Math.min(30, this.subbloquesGuardados + 1);
        this.energiaEnCurso = 0;
        this.muestrasEnCurso = 0;
        const energiaMomentanea = this.mediaDeUltimos(4);
        const momentaneo = this.sonoridad(energiaMomentanea);
        if (this.subbloquesGuardados >= 4 && momentaneo > -70) {
          const casilla = Math.min(799, Math.floor((momentaneo + 70) * 10));
          this.histogramaEnergia[casilla] += energiaMomentanea;
          this.histogramaCuenta[casilla] += 1;
        }
        const aDb = (amplitud) => amplitud > 0 ? 20 * Math.log10(amplitud) : -Infinity;
        this.port.postMessage({
          tipo: 'lufs',
          momentaneo,
          corto: this.sonoridad(this.mediaDeUltimos(30)),
          integrado: this.integrado(),
          picoVerdaderoDb: aDb(this.conPicoVerdadero ? Math.max(this.picoVerdaderoVentana, this.picoMuestraVentana) : this.picoMuestraVentana),
          picoMuestraDb: aDb(this.picoMuestraVentana),
          tiempo: currentTime,
        });
        this.picoVerdaderoVentana = 0;
        this.picoMuestraVentana = 0;
      }

      process(entradas) {
        const entrada = entradas[0];
        if (!entrada || !entrada.length || !entrada[0]) return true;
        const canales = Math.min(2, entrada.length);
        const largo = entrada[0].length;
        for (let indice = 0; indice < largo; indice++) {
          let energiaMuestra = 0;
          for (let canal = 0; canal < canales; canal++) {
            const muestra = entrada[canal][indice];
            const ponderada = this.filtrarK(muestra, this.estadoFiltros[canal]);
            energiaMuestra += ponderada * ponderada;
            const absoluta = muestra < 0 ? -muestra : muestra;
            if (absoluta > this.picoMuestraVentana) this.picoMuestraVentana = absoluta;
            if (this.conPicoVerdadero) {
              const historia = this.historiaPico[canal];
              const tapsPorFase = this.coeficientesPorFase;
              const posicion = this.posicionHistoria;
              historia[posicion] = muestra;
              historia[posicion + tapsPorFase] = muestra;
              const base = posicion + tapsPorFase;   // historia[base - k] = la muestra de hace k
              let picoVerdadero = this.picoVerdaderoVentana;
              for (let fase = 0; fase < this.fases; fase++) {
                const taps = this.coeficientes[fase];
                let interpolada = 0;
                for (let indiceTap = 0; indiceTap < tapsPorFase; indiceTap++) {
                  interpolada += taps[indiceTap] * historia[base - indiceTap];
                }
                const absolutaInterpolada = interpolada < 0 ? -interpolada : interpolada;
                if (absolutaInterpolada > picoVerdadero) picoVerdadero = absolutaInterpolada;
              }
              this.picoVerdaderoVentana = picoVerdadero;
            }
          }
          if (this.conPicoVerdadero) this.posicionHistoria = (this.posicionHistoria + 1) % this.coeficientesPorFase;
          // Mono se pesa como un canal: la norma suma canales, no los promedia.
          this.energiaEnCurso += energiaMuestra;
          this.muestrasEnCurso += 1;
          if (this.muestrasEnCurso >= this.muestrasPorSubbloque) this.cerrarSubbloque();
        }
        return true;
      }
    }

    registerProcessor('medidor-lufs-bs1770', MedidorLufsBs1770);
  `;

  // ============================================
  // HELPER: Crear Worklet
  // ============================================

  // Un registro por contexto: addModule dos veces sobre el mismo nombre lanza.
  const modulosPorContexto = new WeakMap();

  /**
   * Crea el medidor y, si se le da `fuente`, lo engancha. `alLeer(lectura)` recibe cada 100 ms
   * { momentaneo, corto, integrado, picoVerdaderoDb, picoMuestraDb, tiempo }.
   * `conPicoVerdadero: false` ahorra el sobremuestreo (móvil). Devuelve el nodo (o null).
   */
  async function createLUFSWorklet(audioContext, opciones = {}) {
    try {
      if (!modulosPorContexto.has(audioContext)) {
        const blob = new Blob([LUFSWorkletProcessor], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        modulosPorContexto.set(audioContext, audioContext.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)));
      }
      await modulosPorContexto.get(audioContext);
      const nodo = new AudioWorkletNode(audioContext, 'medidor-lufs-bs1770', {
        numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit',
        processorOptions: { conPicoVerdadero: opciones.conPicoVerdadero !== false },
      });
      if (typeof opciones.alLeer === 'function') {
        nodo.port.onmessage = (evento) => { if (evento.data && evento.data.tipo === 'lufs') opciones.alLeer(evento.data); };
      }
      if (opciones.fuente) opciones.fuente.connect(nodo);
      return nodo;
    } catch (error) {
      console.error('[LUFS] Error creating worklet:', error);
      return null;
    }
  }
  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LUFSMeter,
      KWeightingFilter,
      TruePeakMeter,
      createLUFSWorklet,
      LUFS_CONSTANTS
    };
  }

  if (typeof window !== 'undefined') {
    // export retirado (lote colisiones 2026-07-09): LUFSMeter — PISADO por la
    // clase homónima de effects/mastering-chain.js (carga después); además
    // window.LUFSMeter no tiene NINGÚN consumidor (cada archivo instancia la
    // suya léxicamente).
    window.KWeightingFilter = KWeightingFilter;
    window.TruePeakMeter = TruePeakMeter;
    window.createLUFSWorklet = createLUFSWorklet;
    window.LUFS_CONSTANTS = LUFS_CONSTANTS;
  }

})();
