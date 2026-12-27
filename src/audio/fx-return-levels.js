// Ajuste de los niveles de los buses de retorno de FX (delay/reverb), migrado del
// monolito (lote 87). Acota los niveles a [0,1], los guarda en state y los aplica a
// los nodos de ganancia globales fxDelayWet/fxReverbWet (lets en app.js, ya leídos
// bare por múltiples módulos de src/: la lectura cruzada del binding global funciona).
(function () {
  "use strict";

  // Con rampa (02-10, auditoría de sonido): el vigilante de lag y el mantenimiento bajan los
  // retornos a media canción, y con `.value` la reverb se secaba de golpe.
  function moverSuave(param, valor) {
    const ctx = window.audioCtx || null;
    // Gesto de sección (AjustesDelMotor) → en su compás; vigilante de lag, mantenimiento y usuario → ya.
    if (ctx && ctx.state === "running" && typeof param.setTargetAtTime === "function") {
      if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(param, valor, ctx, 0.15);
      else param.setTargetAtTime(valor, ctx.currentTime, 0.15);
    }
    else param.value = valor;
  }

  function setReturnLevels(delayLevel, reverbLevel) {
    state.returnDelayLevel = Math.max(0, Math.min(1, Number(delayLevel)));
    state.returnReverbLevel = Math.max(0, Math.min(1, Number(reverbLevel)));
    if (fxDelayWet) moverSuave(fxDelayWet.gain, state.returnDelayLevel);
    if (fxReverbWet) moverSuave(fxReverbWet.gain, state.returnReverbLevel);
  }

  window.setReturnLevels = setReturnLevels;
})();
