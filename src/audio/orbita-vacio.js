/**
 * EL VACÍO DE ÓRBITA 🛰 — siseo de cosmos (2026-10-21, "viaje espacial sideral").
 * Ruido en bucle → paso-banda ancho y oscuro → ganancia bajísima que respira con un LFO
 * de ~40 s. No es un pad: es el "aire" entre los paquetes de la constelación
 * (orbita-telemetry.js), para que el hueco no sea silencio digital. Con la oleada se
 * retira (en la cresta el club manda); en el valle vuelve. Se para con el transporte
 * (playback-stop → OrbitaVacio.parar; sin siseo zombi). Lo llama por compás la
 * telemetría (carril vivo, como sus hermanas).
 * Knob: ORBITA_VACIO=false (sin siseo). Namespace: window.OrbitaVacio.
 */
(function () {
  'use strict';
  // Ruido en bucle → paso-banda ancho y oscuro → ganancia bajísima que respira con un LFO
  // de ~40 s. No es un pad: es el "aire" entre paquetes. Con la oleada se retira (en la
  // cresta el club manda); en el valle vuelve. Se para con el transporte (sin siseo zombi).
  const vacio = { ctx: null, fuente: null, ganancia: null, buffer: null };
  function construirVacio(ctx, out) {
    if (vacio.ctx === ctx && vacio.fuente) return;
    pararVacio();
    if (!vacio.buffer || vacio.buffer.sampleRate !== ctx.sampleRate) {
      const largo = Math.floor(ctx.sampleRate * 4);
      vacio.buffer = ctx.createBuffer(1, largo, ctx.sampleRate);
      const datos = vacio.buffer.getChannelData(0);
      // Ruido "rosa de andar por casa": dos integradores sobre blanco (−6 dB/oct aprox.).
      let b0 = 0, b1 = 0;
      for (let i = 0; i < largo; i++) {
        const blanco = window.AzarDeAudio.tirar() * 2 - 1;
        b0 = 0.985 * b0 + 0.015 * blanco;
        b1 = 0.95 * b1 + 0.05 * blanco;
        datos[i] = (b0 * 3.2 + b1 * 1.1 + blanco * 0.05);
      }
    }
    const fuente = ctx.createBufferSource();
    fuente.buffer = vacio.buffer; fuente.loop = true;
    const grave = ctx.createBiquadFilter(); grave.type = 'highpass'; grave.frequency.value = 110;
    const agudo = ctx.createBiquadFilter(); agudo.type = 'lowpass'; agudo.frequency.value = 1400; agudo.Q.value = 0.4;
    const ganancia = ctx.createGain(); ganancia.gain.value = 0.0001;
    // Respiración: el LFO mueve el corte del lowpass (el vacío "se abre y se cierra").
    const lfo = ctx.createOscillator(); lfo.frequency.value = 1 / 41;
    const profundidad = ctx.createGain(); profundidad.gain.value = 500;
    lfo.connect(profundidad); profundidad.connect(agudo.frequency);
    fuente.connect(grave); grave.connect(agudo); agudo.connect(ganancia); ganancia.connect(out);
    fuente.start(); lfo.start();
    vacio.ctx = ctx; vacio.fuente = fuente; vacio.ganancia = ganancia; vacio.lfo = lfo;
  }
  function nivelDelVacio(ctx, oleada, cuando, enApagon) {
    if (!vacio.ganancia) return;
    const objetivo = enApagon ? 0.09 : 0.028 * (1 - 0.55 * oleada) * (window.OrbitaVacio?.paisajeDeLaCara?.()?.vacio ?? 1);   // en el apagón el siseo es lo único que queda
    vacio.ganancia.gain.setTargetAtTime(objetivo, Number.isFinite(cuando) ? cuando : ctx.currentTime, 1.5);
  }
  function pararVacio() {
    try { if (vacio.fuente) vacio.fuente.stop(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); }
    try { if (vacio.lfo) vacio.lfo.stop(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); }
    vacio.fuente = null; vacio.ganancia = null; vacio.lfo = null; vacio.ctx = null;
  }

  // `cuando` = inicio del compás (reloj de la rejilla; en offline currentTime no sirve).
  function aplicar(ctx, out, oleada, cuando, enApagon) {
    if (window.ORBITA_VACIO === false) { if (vacio.fuente) pararVacio(); return; }
    if (!out) return;
    construirVacio(ctx, out);
    nivelDelVacio(ctx, oleada, cuando, enApagon);
  }

  // AL SALIR DE ÓRBITA EL SISEO SE RETIRA (2026-12-09, revisión de fugas): la telemetría solo lo llama en órbita, así que
  // al pasar a otro género se quedaba sonando con su última ganancia hasta parar el transporte. Fundido de ~1 s y fuera.
  function retirarVacio() {
    if (!vacio.fuente || !vacio.ganancia || !vacio.ctx) return;
    const { ctx, ganancia } = vacio;
    if (ctx.state !== 'running' || typeof ctx.startRendering === 'function') { pararVacio(); return; }
    try { ganancia.gain.setTargetAtTime(0, ctx.currentTime, 0.3); } catch (e) { window.RedDeFallos?.avisar(e, 'fundir el vacío'); }
    const fuenteQueSeVa = vacio.fuente;
    setTimeout(() => { if (vacio.fuente === fuenteQueSeVa) pararVacio(); }, 1500);
  }
  window.OrbitaVacio = { aplicar, parar: pararVacio, retirar: retirarVacio };
})();
