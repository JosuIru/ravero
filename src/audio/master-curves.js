// Curvas de WaveShaper del master/instrumentos. Migradas del monolito app.js (lote 134).
// Son GENERADORES DETERMINISTAS (devuelven Float32Array); migrarlas intactas no altera el sonido,
// verificable por diff numérico de la curva (no requiere oído). makeDistortion/Fold/CrushCurve
// delegan en window.MasterChain (src/core/master-chain.js); makeMasterSafetyCurve es matemática pura.
(function () {
  "use strict";

  // Curva de distorsión/drive (delegada en MasterChain).
  function makeDistortionCurve(amount) {
    if (!window.MasterChain?.makeDistortionCurve) {
      throw new Error('[Audio] MasterChain no disponible para makeDistortionCurve');
    }
    return window.MasterChain.makeDistortionCurve(amount);
  }

  // Curva de wavefolder (delegada en MasterChain).
  function makeFoldCurve(amount) {
    if (!window.MasterChain?.makeFoldCurve) {
      throw new Error('[Audio] MasterChain no disponible para makeFoldCurve');
    }
    return window.MasterChain.makeFoldCurve(amount);
  }

  // Curva de bitcrusher (delegada en MasterChain).
  function makeCrushCurve(amount) {
    if (!window.MasterChain?.makeCrushCurve) {
      throw new Error('[Audio] MasterChain no disponible para makeCrushCurve');
    }
    return window.MasterChain.makeCrushCurve(amount);
  }

  // Curva del brick-wall de seguridad: identidad por debajo de (ceiling-knee), y por encima
  // asíntota suave al techo (tanh) → la salida NUNCA supera ±ceiling. Transparente a niveles normales.
  function makeMasterSafetyCurve(ceiling = 0.985, knee = 0.12) {
    const samples = 2048;
    const curve = new Float32Array(samples);
    const kneeStart = Math.max(0.05, ceiling - knee);
    const range = Math.max(1e-4, ceiling - kneeStart);
    for (let i = 0; i < samples; i += 1) {
      const x = (i / (samples - 1)) * 2 - 1; // -1..1
      const a = Math.abs(x);
      const y = a <= kneeStart ? a : kneeStart + range * Math.tanh((a - kneeStart) / range);
      curve[i] = Math.sign(x) * Math.min(ceiling, y);
    }
    return curve;
  }

  window.makeDistortionCurve = makeDistortionCurve;
  window.makeFoldCurve = makeFoldCurve;
  window.makeCrushCurve = makeCrushCurve;
  window.makeMasterSafetyCurve = makeMasterSafetyCurve;
})();
