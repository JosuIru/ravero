/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - Efectos de Dinámica                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Multiband Compressor y Transient Shaper                                  ║
 * ║  Extraído de SISTEMA 8 y SISTEMA 9 (app.js) para modularización.         ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
    'use strict';

    // ============================================
    // MULTIBAND COMPRESSOR
    // ============================================

    class MultibandCompressor {
      constructor(audioContext, options = {}) {
        this.ctx = audioContext;

        // Crossover frequencies
        this.lowFreq = options.lowFreq || 200;
        this.highFreq = options.highFreq || 4000;

        // Input/Output
        this.input = this.ctx.createGain();
        this.output = this.ctx.createGain();

        // Create crossover filters
        this.lowPass = this.ctx.createBiquadFilter();
        this.lowPass.type = "lowpass";
        this.lowPass.frequency.value = this.lowFreq;
        this.lowPass.Q.value = 0.7;

        this.highPass = this.ctx.createBiquadFilter();
        this.highPass.type = "highpass";
        this.highPass.frequency.value = this.highFreq;
        this.highPass.Q.value = 0.7;

        this.midLowPass = this.ctx.createBiquadFilter();
        this.midLowPass.type = "lowpass";
        this.midLowPass.frequency.value = this.highFreq;
        this.midLowPass.Q.value = 0.7;

        this.midHighPass = this.ctx.createBiquadFilter();
        this.midHighPass.type = "highpass";
        this.midHighPass.frequency.value = this.lowFreq;
        this.midHighPass.Q.value = 0.7;

        // Compressors for each band
        this.compLow = this.ctx.createDynamicsCompressor();
        this.compMid = this.ctx.createDynamicsCompressor();
        this.compHigh = this.ctx.createDynamicsCompressor();

        // Default settings
        this.setLowBand({ threshold: -24, ratio: 4, attack: 0.01, release: 0.15 });
        this.setMidBand({ threshold: -18, ratio: 3, attack: 0.005, release: 0.1 });
        this.setHighBand({ threshold: -12, ratio: 2.5, attack: 0.002, release: 0.08 });

        // Band gains (makeup)
        this.gainLow = this.ctx.createGain();
        this.gainMid = this.ctx.createGain();
        this.gainHigh = this.ctx.createGain();
        this.gainLow.gain.value = 1.0;
        this.gainMid.gain.value = 1.0;
        this.gainHigh.gain.value = 1.0;

        // Build signal path
        this.input.connect(this.lowPass);
        this.input.connect(this.midHighPass);
        this.input.connect(this.highPass);

        this.lowPass.connect(this.compLow);
        this.midHighPass.connect(this.midLowPass);
        this.midLowPass.connect(this.compMid);
        this.highPass.connect(this.compHigh);

        this.compLow.connect(this.gainLow);
        this.compMid.connect(this.gainMid);
        this.compHigh.connect(this.gainHigh);

        this.gainLow.connect(this.output);
        this.gainMid.connect(this.output);
        this.gainHigh.connect(this.output);
      }

      setLowBand({ threshold, ratio, attack, release, gain }) {
        if (threshold !== undefined) this.compLow.threshold.value = threshold;
        if (ratio !== undefined) this.compLow.ratio.value = ratio;
        if (attack !== undefined) this.compLow.attack.value = attack;
        if (release !== undefined) this.compLow.release.value = release;
        if (gain !== undefined) this.gainLow.gain.value = gain;
      }

      setMidBand({ threshold, ratio, attack, release, gain }) {
        if (threshold !== undefined) this.compMid.threshold.value = threshold;
        if (ratio !== undefined) this.compMid.ratio.value = ratio;
        if (attack !== undefined) this.compMid.attack.value = attack;
        if (release !== undefined) this.compMid.release.value = release;
        if (gain !== undefined) this.gainMid.gain.value = gain;
      }

      setHighBand({ threshold, ratio, attack, release, gain }) {
        if (threshold !== undefined) this.compHigh.threshold.value = threshold;
        if (ratio !== undefined) this.compHigh.ratio.value = ratio;
        if (attack !== undefined) this.compHigh.attack.value = attack;
        if (release !== undefined) this.compHigh.release.value = release;
        if (gain !== undefined) this.gainHigh.gain.value = gain;
      }

      setCrossover(lowFreq, highFreq) {
        this.lowFreq = lowFreq;
        this.highFreq = highFreq;

        this.lowPass.frequency.setTargetAtTime(lowFreq, this.ctx.currentTime, 0.01);
        this.midHighPass.frequency.setTargetAtTime(lowFreq, this.ctx.currentTime, 0.01);
        this.midLowPass.frequency.setTargetAtTime(highFreq, this.ctx.currentTime, 0.01);
        this.highPass.frequency.setTargetAtTime(highFreq, this.ctx.currentTime, 0.01);
      }

      getReduction() {
        return {
          low: this.compLow.reduction,
          mid: this.compMid.reduction,
          high: this.compHigh.reduction
        };
      }

      connect(destination) {
        this.output.connect(destination);
      }

      disconnect() {
        this.output.disconnect();
      }
    }

    // ============================================
    // TRANSIENT SHAPER
    // ============================================

    class TransientShaper {
      constructor(audioContext) {
        this.ctx = audioContext;

        this.input = this.ctx.createGain();
        this.output = this.ctx.createGain();

        // Envelope follower using analyser
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0;

        // Dry/wet
        this.dry = this.ctx.createGain();
        this.wet = this.ctx.createGain();
        this.dry.gain.value = 1.0;
        this.wet.gain.value = 0.0;

        // Attack boost (fast envelope)
        this.attackGain = this.ctx.createGain();
        this.attackGain.gain.value = 1.0;

        // Sustain control
        this.sustainGain = this.ctx.createGain();
        this.sustainGain.gain.value = 1.0;

        // Parameters
        this.attack = 0; // -100 to +100
        this.sustain = 0; // -100 to +100

        // Connect
        this.input.connect(this.dry);
        this.input.connect(this.analyser);
        this.input.connect(this.attackGain);
        this.attackGain.connect(this.sustainGain);
        this.sustainGain.connect(this.wet);
        this.dry.connect(this.output);
        this.wet.connect(this.output);

        // Envelope tracking
        this.envelopeBuffer = new Float32Array(this.analyser.fftSize);
        this.lastEnvelope = 0;
        this.envelopeAttack = 0.001;
        this.envelopeRelease = 0.05;

        this.isRunning = false;
      }

      setAttack(value) {
        this.attack = Math.max(-100, Math.min(100, value));
        const multiplier = 1 + (this.attack / 100);
        this.attackGain.gain.setTargetAtTime(multiplier, this.ctx.currentTime, 0.01);
      }

      setSustain(value) {
        this.sustain = Math.max(-100, Math.min(100, value));
        const multiplier = 1 + (this.sustain / 100) * 0.5;
        this.sustainGain.gain.setTargetAtTime(multiplier, this.ctx.currentTime, 0.02);
      }

      setMix(value) {
        this.dry.gain.setTargetAtTime(1 - value, this.ctx.currentTime, 0.01);
        this.wet.gain.setTargetAtTime(value, this.ctx.currentTime, 0.01);
      }

      connect(destination) {
        this.output.connect(destination);
      }

      disconnect() {
        this.output.disconnect();
      }
    }

    // ============================================
    // EXPORTAR
    // ============================================

    if (typeof module !== 'undefined' && module.exports) {
      module.exports = { MultibandCompressor, TransientShaper };
    }

    if (typeof window !== 'undefined') {
      window.MultibandCompressor = MultibandCompressor;
      window.TransientShaper = TransientShaper;
    }

})();
