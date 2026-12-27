/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Reverb Freeverb                     ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Implementación de Freeverb de alta calidad basada en el algoritmo       ║
 * ║  original de Jezar at Dreampoint. 8 comb filters + 4 allpass filters.    ║
 * ║  Extraído de SISTEMA 2 (app.js) para modularización.                     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  /**
   * roomSize (0..1, lo que declara el perfil del género) → ganancia de realimentación
   * del comb, ACOTADA POR DISEÑO.
   *
   * Antes se usaba el roomSize tal cual como feedback, con un clamp a 0,99. Medido en
   * render offline (impulso de 5 ms, 6 s de cola, barriendo roomSize): el lazo se vuelve
   * inestable a partir de ~0,82 — y eso incluye el valor POR DEFECTO del constructor,
   * 0,84, y de largo los que declaran los géneros (ingravidez 0,985, sueño 0,99,
   * medieval 0,92). Con 0,92 la cola crecía hasta +67 dB sobre la señal seca; con 0,99,
   * +156 dB. Nunca se notó porque la entrada del efecto no estaba conectada y todo esto
   * ocurría sobre silencio.
   *
   * No basta con arreglar el filtro: la estabilidad de una realimentación no debe depender
   * de que un biquad respete su ganancia nominal. Se acota el lazo y punto. El TOPE 0,80
   * sale del barrido (0,80 decae, 0,84 ya no), con margen para el rizado del damper. El
   * carácter se conserva: más roomSize sigue siendo más cola, y la distancia entre el 0,42
   * de flamenco y el 0,99 de sueño se mantiene proporcional.
   *
   * Vigilado por scripts/validate/freeverb-recibe-senal.js (npm run check:freeverb).
   */
  function feedbackDeCombEstable(roomSize) {
    const pedido = Math.max(0, Math.min(1, Number(roomSize) || 0));
    return pedido * 0.80;
  }

  class FreeverbReverb {
    constructor(audioContext, options = {}) {
      this.ctx = audioContext;
      // El clamp a 0,99 se queda como red, pero quien garantiza la estabilidad es
      // feedbackDeCombEstable(): 0,99 de roomSize YA era realimentación descontrolada.
      this.roomSize = Math.max(0, Math.min(0.99, options.roomSize ?? 0.84));
      this.damping = options.damping ?? 0.2;
      this.wetLevel = options.wet ?? 0.33;
      this.dryLevel = options.dry ?? 0.7;
      this.predelay = options.predelay ?? 0.01;

      // Tiempos de comb filters (en samples @ 44.1kHz, basados en Freeverb original)
      this.combTuningsL = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116];
      this.combTuningsR = [1557 + 23, 1617 + 23, 1491 + 23, 1422 + 23, 1277 + 23, 1356 + 23, 1188 + 23, 1116 + 23];
      // Tiempos de allpass filters
      this.allpassTunings = [556, 441, 341, 225];

      this.input = this.ctx.createGain();
      this.output = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.dryGain = this.ctx.createGain();
      this.predelayNode = this.ctx.createDelay(0.5);

      this.combsL = [];
      this.combsR = [];
      this.allpassesL = [];
      this.allpassesR = [];

      this._buildGraph();
    }

    _buildGraph() {
      const scaleFactor = this.ctx.sampleRate / 44100;

      // Predelay
      this.predelayNode.delayTime.value = this.predelay;

      // Splitter y merger para estéreo
      const splitter = this.ctx.createChannelSplitter(2);
      const merger = this.ctx.createChannelMerger(2);

      // Nodos de suma para comb filters
      const combSumL = this.ctx.createGain();
      const combSumR = this.ctx.createGain();
      combSumL.gain.value = 0.25; // Normalizar 8 combs
      combSumR.gain.value = 0.25;

      // 8 comb filters por canal
      for (let i = 0; i < 8; i++) {
        const tuningL = Math.floor(this.combTuningsL[i] * scaleFactor);
        const tuningR = Math.floor(this.combTuningsR[i] * scaleFactor);

        const combL = this._createCombFilter(tuningL);
        const combR = this._createCombFilter(tuningR);

        this.combsL.push(combL);
        this.combsR.push(combR);

        // Conectar a splitter y suma
        splitter.connect(combL.input, 0);
        splitter.connect(combR.input, 1);
        combL.output.connect(combSumL);
        combR.output.connect(combSumR);
      }

      // 4 allpass filters en serie por canal
      let lastNodeL = combSumL;
      let lastNodeR = combSumR;

      for (let i = 0; i < 4; i++) {
        const tuning = Math.floor(this.allpassTunings[i] * scaleFactor);

        const allpassL = this._createAllpassFilter(tuning);
        const allpassR = this._createAllpassFilter(tuning + 23);

        this.allpassesL.push(allpassL);
        this.allpassesR.push(allpassR);

        lastNodeL.connect(allpassL.input);
        lastNodeR.connect(allpassR.input);

        lastNodeL = allpassL.output;
        lastNodeR = allpassR.output;
      }

      // Conectar a merger
      lastNodeL.connect(merger, 0, 0);
      lastNodeR.connect(merger, 0, 1);

      // Routing final
      this.input.connect(this.predelayNode);
      this.predelayNode.connect(splitter);
      merger.connect(this.wetGain);
      this.input.connect(this.dryGain);
      this.wetGain.connect(this.output);
      this.dryGain.connect(this.output);

      this.wetGain.gain.value = this.wetLevel;
      this.dryGain.gain.value = this.dryLevel;
    }

    _createCombFilter(delaySamples) {
      const delayTime = delaySamples / this.ctx.sampleRate;
      const delay = this.ctx.createDelay(delayTime + 0.01);
      delay.delayTime.value = delayTime;

      const feedback = this.ctx.createGain();
      feedback.gain.value = feedbackDeCombEstable(this.roomSize);

      const damper = this.ctx.createBiquadFilter();
      damper.type = "lowpass";
      damper.frequency.value = 20000 * (1 - this.damping);
      // Q SIN RESONANCIA (2026-08-03). El bucle del comb es delay → damper → feedback →
      // delay, así que su ganancia de lazo es |damper(f)| · roomSize. Un BiquadFilter nace
      // con Q = 1, que en un paso-bajo levanta un pico de ~+1,2 dB (factor ≈1,15) junto al
      // corte: con roomSize 0,92 el lazo queda en ≈1,06 y con 0,99 en ≈1,14 — MAYOR QUE 1,
      // es decir, realimentación que no decae nunca.
      // Medido en render offline con los perfiles reales de los géneros: sueño (roomSize
      // 0,99) daba +156 dB sobre la señal seca y medieval (0,92) +67 dB. No se había notado
      // nunca porque la ENTRADA del Freeverb no estaba conectada y el efecto procesaba
      // silencio; en cuanto se le da señal, revienta el máster.
      // Con Q = 0,7071 (Butterworth) el paso-bajo no pasa nunca de ganancia 1, así que el
      // lazo vale como mucho roomSize < 1 y la cola siempre decae. El damping de una reverb
      // no debe resonar: en el Freeverb original es un filtro de un polo, sin Q.
      // EN DECIBELIOS (2026-11-02): en un lowpass Web Audio lee la Q en dB. Math.SQRT1_2 a secas
      // eran 0,707 dB, Q lineal 1,085: un pico por encima de 1 en el lazo, justo lo que esto evita.
      damper.Q.value = 20 * Math.log10(Math.SQRT1_2);
      // …y el corte, LEJOS DE NYQUIST. `20000 * (1 - damping)` se iba a 16-20 kHz con los
      // damping bajos que declaran los géneros atmosféricos, y ahí el biquad digital ya no
      // respeta su ganancia nominal (el warping bilineal la levanta por encima de 1 cerca
      // de Nyquist) — que es lo que seguía disparando el lazo aun con el Q corregido.
      // Un techo de 12 kHz mantiene el filtro en zona sana y además es lo correcto: una
      // sala absorbe agudos, no los devuelve intactos.
      damper.frequency.value = Math.min(12000, damper.frequency.value);

      const input = this.ctx.createGain();
      const output = this.ctx.createGain();

      input.connect(delay);
      delay.connect(damper);
      damper.connect(feedback);
      feedback.connect(delay);
      damper.connect(output);

      return { input, output, delay, feedback, damper };
    }

    _createAllpassFilter(delaySamples) {
      const delayTime = delaySamples / this.ctx.sampleRate;
      const delay = this.ctx.createDelay(delayTime + 0.01);
      delay.delayTime.value = delayTime;

      const feedforward = this.ctx.createGain();
      feedforward.gain.value = 0.5;

      const feedback = this.ctx.createGain();
      feedback.gain.value = -0.5;

      const input = this.ctx.createGain();
      const output = this.ctx.createGain();

      input.connect(delay);
      input.connect(feedforward);
      delay.connect(output);
      delay.connect(feedback);
      feedback.connect(delay);
      feedforward.connect(output);

      return { input, output, delay, feedforward, feedback };
    }

    setRoomSize(value) {
      this.roomSize = Math.max(0, Math.min(0.99, value));
      // Por el MISMO mapeo acotado que el constructor: si este setter escribiera el
      // roomSize crudo, bastaría mover el mando (o que el AutoDJ aplicara el perfil de un
      // género) para volver a meter el lazo en realimentación descontrolada.
      const feedback = feedbackDeCombEstable(this.roomSize);
      [...this.combsL, ...this.combsR].forEach(comb => {
        comb.feedback.gain.setTargetAtTime(feedback, this.ctx.currentTime, 0.01);
      });
    }

    setDamping(value) {
      this.damping = Math.max(0, Math.min(1, value));
      // Mismo techo de 12 kHz que en el constructor: cerca de Nyquist el biquad deja de
      // respetar su ganancia y el lazo del comb se va arriba.
      const freq = Math.min(12000, 20000 * (1 - this.damping));
      [...this.combsL, ...this.combsR].forEach(comb => {
        comb.damper.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.01);
      });
    }

    setWet(value) {
      this.wetLevel = Math.max(0, Math.min(1, value));
      this.wetGain.gain.setTargetAtTime(this.wetLevel, this.ctx.currentTime, 0.01);
    }

    setDry(value) {
      this.dryLevel = Math.max(0, Math.min(1, value));
      this.dryGain.gain.setTargetAtTime(this.dryLevel, this.ctx.currentTime, 0.01);
    }

    setPredelay(value) {
      this.predelay = Math.max(0, Math.min(0.5, value));
      this.predelayNode.delayTime.setTargetAtTime(this.predelay, this.ctx.currentTime, 0.01);
    }

    connect(destination) {
      this.output.connect(destination);
    }

    disconnect() {
      this.output.disconnect();
    }

    /**
     * Limpieza completa de todos los nodos de audio
     * Debe llamarse cuando el efecto ya no se necesita para liberar memoria
     */
    dispose() {
      try {
        // Desconectar comb filters
        this.combsL.forEach(comb => {
          try {
            comb.input.disconnect();
            comb.output.disconnect();
            comb.delay.disconnect();
            comb.feedback.disconnect();
            comb.damper.disconnect();
          } catch (e) { /* noop */ }
        });
        this.combsR.forEach(comb => {
          try {
            comb.input.disconnect();
            comb.output.disconnect();
            comb.delay.disconnect();
            comb.feedback.disconnect();
            comb.damper.disconnect();
          } catch (e) { /* noop */ }
        });

        // Desconectar allpass filters
        this.allpassesL.forEach(ap => {
          try {
            ap.input.disconnect();
            ap.output.disconnect();
            ap.delay.disconnect();
            ap.feedforward.disconnect();
            ap.feedback.disconnect();
          } catch (e) { /* noop */ }
        });
        this.allpassesR.forEach(ap => {
          try {
            ap.input.disconnect();
            ap.output.disconnect();
            ap.delay.disconnect();
            ap.feedforward.disconnect();
            ap.feedback.disconnect();
          } catch (e) { /* noop */ }
        });

        // Desconectar nodos principales
        this.input.disconnect();
        this.output.disconnect();
        this.wetGain.disconnect();
        this.dryGain.disconnect();
        this.predelayNode.disconnect();

        // Limpiar referencias
        this.combsL = [];
        this.combsR = [];
        this.allpassesL = [];
        this.allpassesR = [];
      } catch (error) {
        console.debug('[FreeverbReverb] Error during dispose:', error.message);
      }
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FreeverbReverb };
  }

  if (typeof window !== 'undefined') {
    window.FreeverbReverb = FreeverbReverb;
  }

})();
