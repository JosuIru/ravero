/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                 NEON GRID MIXER - Metering Profesional                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de medición de audio profesional: LUFS, VU, Peak, Spectrum      ║
 * ║  Extraído de SISTEMA 7 (app.js) para modularización.                     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
    'use strict';

    // Detectar si es móvil usando múltiples señales para mayor precisión
    function detectMobile() {
      // Primero verificar si hay una variable global definida (más confiable)
      if (typeof IS_MOBILE_DEVICE !== 'undefined') {
        return IS_MOBILE_DEVICE;
      }
      if (typeof window !== 'undefined' && typeof window.IS_MOBILE_DEVICE !== 'undefined') {
        return window.IS_MOBILE_DEVICE;
      }

      // Fallback: combinación de señales
      const hasTouch = typeof navigator !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      const smallScreen = typeof window !== 'undefined' && window.innerWidth < 768;
      const mobileUserAgent = typeof navigator !== 'undefined' &&
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

      // Considerar móvil si tiene touch Y (pantalla pequeña O user agent móvil)
      return hasTouch && (smallScreen || mobileUserAgent);
    }

    const IS_MOBILE = detectMobile();

    const ProfessionalMeter = {
      analyserL: null,
      analyserR: null,
      splitter: null,
      fftSize: IS_MOBILE ? 512 : 2048,
      smoothingTimeConstant: 0.8,

      // Cache de elementos DOM para evitar querySelector en cada frame
      meterElementsCache: {},

      // Buffers
      timeDomainL: null,
      timeDomainR: null,
      frequencyData: null,

      // LUFS calculation
      lufsHistory: [],
      lufsWindowMs: 400,
      lufsIntegrated: -70,
      lufsMomentary: -70,
      lufsShortTerm: -70,

      // Peak detection
      peakL: 0,
      peakR: 0,
      peakHoldL: 0,
      peakHoldR: 0,
      peakHoldTime: 2000,
      lastPeakTimeL: 0,
      lastPeakTimeR: 0,
      truePeakL: 0,
      truePeakR: 0,

      // VU (slower response)
      vuL: 0,
      vuR: 0,
      vuSmoothing: 0.92,
      currentVuL: -120,
      currentVuR: -120,
      currentLufs: -120,
      truePeak: -120,

      // RMS
      rmsL: 0,
      rmsR: 0,

      // Spectrum bands (32 bands)
      spectrumBands: 32,
      spectrumData: null,

      // Correlation
      correlation: 0,

      // Animation
      animationId: null,
      isRunning: false,
      lastTickAt: 0,
      targetFps: IS_MOBILE ? 15 : 30,

      /**
       * Inicializa el medidor con un contexto de audio y nodo fuente
       */
      init(audioContext, sourceNode) {
        if (!audioContext || !sourceNode) return false;

        this.splitter = audioContext.createChannelSplitter(2);
        this.analyserL = audioContext.createAnalyser();
        this.analyserR = audioContext.createAnalyser();

        this.analyserL.fftSize = this.fftSize;
        this.analyserR.fftSize = this.fftSize;
        this.analyserL.smoothingTimeConstant = this.smoothingTimeConstant;
        this.analyserR.smoothingTimeConstant = this.smoothingTimeConstant;

        sourceNode.connect(this.splitter);
        this.splitter.connect(this.analyserL, 0);
        this.splitter.connect(this.analyserR, 1);

        this.timeDomainL = new Float32Array(this.fftSize);
        this.timeDomainR = new Float32Array(this.fftSize);
        this.frequencyData = new Float32Array(this.analyserL.frequencyBinCount);
        this.spectrumData = new Float32Array(this.spectrumBands);

        console.log("[Metering] Professional meter initialized");
        return true;
      },

      /**
       * Inicia el loop de medición
       */
      start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.tick();
      },

      /**
       * Detiene el loop de medición
       */
      stop() {
        this.isRunning = false;
        if (this.animationId) {
          cancelAnimationFrame(this.animationId);
          this.animationId = null;
        }
      },

      /**
       * Tick del loop de medición
       */
      tick() {
        if (!this.isRunning || !this.analyserL || !this.analyserR) return;

        const now = performance.now();
        const frameMs = 1000 / this.targetFps;
        if (this.lastTickAt && now - this.lastTickAt < frameMs) {
          // Dormir hasta el próximo frame útil en vez de re-despertar a 60 fps.
          this.animationId = null;
          setTimeout(() => {
            if (this.animationId === null && this.isRunning) this.animationId = requestAnimationFrame(() => this.tick());
          }, Math.max(16, frameMs - (now - this.lastTickAt)));
          return;
        }
        this.lastTickAt = now;

        // Hardware débil: si el panel de medidores no está a la vista, saltar el tick COMPLETO
        // (análisis + dibujo). Es puramente visual — cero efecto en audio: el motor usa
        // metering.update() por separado. Se mantiene el rAF para reanudar al instante al volver
        // a verse. Referencia cacheada y revalidada con isConnected por si el panel se re-monta.
        if (typeof window.isLowEndDevice === "function" && window.isLowEndDevice()) {
          let visRef = this._meterVisRef;
          if (!visRef || !visRef.isConnected) {
            visRef = document.getElementById("meterPeakL") || null;
            this._meterVisRef = visRef;
          }
          if (visRef && visRef.offsetParent === null) {
            // Panel fuera de vista en hardware débil: re-chequear con calma, no a 60 fps.
            this.animationId = null;
            setTimeout(() => {
              if (this.animationId === null && this.isRunning) this.animationId = requestAnimationFrame(() => this.tick());
            }, 600);
            return;
          }
        }

        this.analyserL.getFloatTimeDomainData(this.timeDomainL);
        this.analyserR.getFloatTimeDomainData(this.timeDomainR);

        this.rmsL = this.calculateRMS(this.timeDomainL);
        this.rmsR = this.calculateRMS(this.timeDomainR);

        const instantPeakL = this.calculatePeak(this.timeDomainL);
        const instantPeakR = this.calculatePeak(this.timeDomainR);

        this.peakL = instantPeakL;
        this.peakR = instantPeakR;

        // Peak hold
        if (instantPeakL >= this.peakHoldL) {
          this.peakHoldL = instantPeakL;
          this.lastPeakTimeL = now;
        } else if (now - this.lastPeakTimeL > this.peakHoldTime) {
          this.peakHoldL = Math.max(this.peakHoldL * 0.95, instantPeakL);
        }

        if (instantPeakR >= this.peakHoldR) {
          this.peakHoldR = instantPeakR;
          this.lastPeakTimeR = now;
        } else if (now - this.lastPeakTimeR > this.peakHoldTime) {
          this.peakHoldR = Math.max(this.peakHoldR * 0.95, instantPeakR);
        }

        // True Peak
        this.truePeakL = Math.max(this.truePeakL * 0.999, instantPeakL * 1.1);
        this.truePeakR = Math.max(this.truePeakR * 0.999, instantPeakR * 1.1);

        // VU meter
        this.vuL = this.vuL * this.vuSmoothing + this.rmsL * (1 - this.vuSmoothing);
        this.vuR = this.vuR * this.vuSmoothing + this.rmsR * (1 - this.vuSmoothing);

        // LUFS
        const lufsL = this.calculateLUFS(this.timeDomainL);
        const lufsR = this.calculateLUFS(this.timeDomainR);
        this.lufsMomentary = (lufsL + lufsR) / 2;

        this.lufsHistory.push({ time: now, value: this.lufsMomentary });
        while (this.lufsHistory.length > 0 && now - this.lufsHistory[0].time > 3000) {
          this.lufsHistory.shift();
        }

        if (this.lufsHistory.length > 0) {
          const sum = this.lufsHistory.reduce((acc, h) => acc + Math.pow(10, h.value / 10), 0);
          this.lufsShortTerm = 10 * Math.log10(sum / this.lufsHistory.length);
        }

        this.correlation = this.calculateCorrelation(this.timeDomainL, this.timeDomainR);

        this.analyserL.getFloatFrequencyData(this.frequencyData);
        this.calculateSpectrumBands();

        this.updateUI();

        this.animationId = requestAnimationFrame(() => this.tick());
      },

      /**
       * Update único sin loop (para integración externa)
       */
      update() {
        if (!this.analyserL || !this.analyserR) return;

        this.analyserL.getFloatTimeDomainData(this.timeDomainL);
        this.analyserR.getFloatTimeDomainData(this.timeDomainR);

        this.rmsL = this.calculateRMS(this.timeDomainL);
        this.rmsR = this.calculateRMS(this.timeDomainR);
        const instantPeakL = this.calculatePeak(this.timeDomainL);
        const instantPeakR = this.calculatePeak(this.timeDomainR);
        this.peakL = instantPeakL;
        this.peakR = instantPeakR;
        this.vuL = this.vuL * this.vuSmoothing + this.rmsL * (1 - this.vuSmoothing);
        this.vuR = this.vuR * this.vuSmoothing + this.rmsR * (1 - this.vuSmoothing);
        this.lufsMomentary = (this.calculateLUFS(this.timeDomainL) + this.calculateLUFS(this.timeDomainR)) / 2;
        this.correlation = this.calculateCorrelation(this.timeDomainL, this.timeDomainR);
        this.analyserL.getFloatFrequencyData(this.frequencyData);
        this.calculateSpectrumBands();

        this.currentVuL = this.toDb(this.vuL);
        this.currentVuR = this.toDb(this.vuR);
        this.currentLufs = Number.isFinite(this.lufsMomentary) ? this.lufsMomentary : -120;
        const maxTruePeakLin = Math.max(instantPeakL, instantPeakR) * 1.1;
        this.truePeak = this.toDb(maxTruePeakLin);
      },

      // ============================================
      // CÁLCULOS
      // ============================================

      calculateRMS(buffer) {
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
          sum += buffer[i] * buffer[i];
        }
        return Math.sqrt(sum / buffer.length);
      },

      calculatePeak(buffer) {
        let max = 0;
        for (let i = 0; i < buffer.length; i++) {
          const abs = Math.abs(buffer[i]);
          if (abs > max) max = abs;
        }
        return max;
      },

      calculateLUFS(buffer) {
        const rms = this.calculateRMS(buffer);
        if (rms === 0) return -70;
        const db = 20 * Math.log10(rms);
        return db - 0.691; // K-weighting approximation
      },

      calculateCorrelation(bufferL, bufferR) {
        let sumLR = 0, sumL2 = 0, sumR2 = 0;
        const len = Math.min(bufferL.length, bufferR.length);

        for (let i = 0; i < len; i++) {
          sumLR += bufferL[i] * bufferR[i];
          sumL2 += bufferL[i] * bufferL[i];
          sumR2 += bufferR[i] * bufferR[i];
        }

        const denom = Math.sqrt(sumL2 * sumR2);
        if (denom === 0) return 0;
        return sumLR / denom;
      },

      calculateSpectrumBands() {
        const binCount = this.frequencyData.length;
        const binsPerBand = Math.floor(binCount / this.spectrumBands);

        for (let band = 0; band < this.spectrumBands; band++) {
          let sum = 0;
          const startBin = band * binsPerBand;
          const endBin = Math.min(startBin + binsPerBand, binCount);

          for (let i = startBin; i < endBin; i++) {
            sum += Math.pow(10, this.frequencyData[i] / 20);
          }

          const avgLinear = sum / (endBin - startBin);
          this.spectrumData[band] = 20 * Math.log10(avgLinear + 0.0001);
        }
      },

      toDb(linear) {
        if (linear <= 0) return -70;
        return 20 * Math.log10(linear);
      },

      // ============================================
      // API PÚBLICA
      // ============================================

      getValues() {
        return {
          peakL: this.toDb(this.peakL),
          peakR: this.toDb(this.peakR),
          peakHoldL: this.toDb(this.peakHoldL),
          peakHoldR: this.toDb(this.peakHoldR),
          truePeakL: this.toDb(this.truePeakL),
          truePeakR: this.toDb(this.truePeakR),
          rmsL: this.toDb(this.rmsL),
          rmsR: this.toDb(this.rmsR),
          vuL: this.toDb(this.vuL),
          vuR: this.toDb(this.vuR),
          lufsMomentary: this.lufsMomentary,
          lufsShortTerm: this.lufsShortTerm,
          lufsIntegrated: this.lufsIntegrated,
          correlation: this.correlation,
          spectrum: this.spectrumData
        };
      },

      reset() {
        this.peakHoldL = 0;
        this.peakHoldR = 0;
        this.truePeakL = 0;
        this.truePeakR = 0;
        this.lufsHistory = [];
        this.lufsIntegrated = -70;
      },

      // ============================================
      // UI (opcional, puede ser desactivado)
      // ============================================

      updateUI() {
        const values = this.getValues();

        this.updateMeterElement("meterPeakL", values.peakL, values.peakHoldL);
        this.updateMeterElement("meterPeakR", values.peakR, values.peakHoldR);
        this.updateMeterElement("meterVuL", values.vuL);
        this.updateMeterElement("meterVuR", values.vuR);

        const lufsEl = document.getElementById("meterLufs");
        if (lufsEl) {
          const lufsDisplay = isFinite(values.lufsShortTerm) ? values.lufsShortTerm.toFixed(1) : "-∞";
          lufsEl.textContent = `${lufsDisplay} LUFS`;
          lufsEl.classList.toggle("meter-hot", values.lufsShortTerm > -6);
        }

        const truePeakEl = document.getElementById("meterTruePeak");
        if (truePeakEl) {
          const maxTruePeak = Math.max(values.truePeakL, values.truePeakR);
          truePeakEl.textContent = `TP: ${maxTruePeak.toFixed(1)} dB`;
          truePeakEl.classList.toggle("meter-clip", maxTruePeak > -1);
        }

        const corrEl = document.getElementById("meterCorrelation");
        if (corrEl) {
          corrEl.textContent = `φ: ${values.correlation.toFixed(2)}`;
          corrEl.classList.toggle("meter-warning", values.correlation < 0);
        }

        this.drawSpectrum();
      },

      updateMeterElement(id, valueDb, holdDb = null) {
        if (!this.meterElementsCache[id]) {
          const el = document.getElementById(id);
          if (!el) return;
          this.meterElementsCache[id] = {
            el,
            bar: el.querySelector(".meter-bar"),
            hold: el.querySelector(".meter-hold"),
            value: el.querySelector(".meter-value"),
          };
        }
        const cached = this.meterElementsCache[id];
        if (!cached.el) return;

        const minDb = -60;
        const maxDb = 0;
        const percent = Math.max(0, Math.min(100, ((valueDb - minDb) / (maxDb - minDb)) * 100));

        if (cached.bar) {
          cached.bar.style.height = `${percent}%`;
          if (valueDb > -3) {
            cached.bar.style.background = "linear-gradient(to top, #ff3333, #ff6666)";
          } else if (valueDb > -12) {
            cached.bar.style.background = "linear-gradient(to top, #ffaa00, #ffcc00)";
          } else {
            cached.bar.style.background = "linear-gradient(to top, #2af7b2, #00d3ff)";
          }
        }

        if (holdDb !== null && cached.hold) {
          const holdPercent = Math.max(0, Math.min(100, ((holdDb - minDb) / (maxDb - minDb)) * 100));
          cached.hold.style.bottom = `${holdPercent}%`;
        }

        if (cached.value) {
          cached.value.textContent = valueDb > -60 ? valueDb.toFixed(1) : "-∞";
        }
      },

      drawSpectrum() {
        if (!this.spectrumData) return;

        // PERF: cachear canvas y ctx en vez de getElementById + getContext en cada
        // frame del loop de metering. Revalidar barato con isConnected por si el
        // canvas se reemplaza en un re-render del panel.
        let canvas = this._spectrumCanvas;
        if (!canvas || !canvas.isConnected) {
          canvas = document.getElementById("spectrumCanvas");
          this._spectrumCanvas = canvas;
          this._spectrumCtx = canvas ? canvas.getContext("2d") : null;
        }
        if (!canvas || !this._spectrumCtx) return;

        const ctx = this._spectrumCtx;
        const width = canvas.width;
        const height = canvas.height;

        ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
        ctx.fillRect(0, 0, width, height);

        const barWidth = width / this.spectrumBands - 1;
        const minDb = -80;
        const maxDb = 0;

        for (let i = 0; i < this.spectrumBands; i++) {
          const db = this.spectrumData[i];
          const normalizedHeight = ((db - minDb) / (maxDb - minDb)) * height;
          const barHeight = Math.max(1, normalizedHeight);

          const x = i * (barWidth + 1);
          const y = height - barHeight;

          const hue = 160 - (i / this.spectrumBands) * 60;
          const saturation = 80;
          const lightness = 50 + (barHeight / height) * 20;

          ctx.fillStyle = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
          ctx.fillRect(x, y, barWidth, barHeight);
        }

        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 1;
        [-12, -24, -36, -48].forEach(db => {
          const y = height * (1 - (db - minDb) / (maxDb - minDb));
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        });
      }
    };

    // ============================================
    // EXPORTAR
    // ============================================

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { ProfessionalMeter };
    }

    if (typeof window !== 'undefined') {
      window.ProfessionalMeter = ProfessionalMeter;
    }

})();
