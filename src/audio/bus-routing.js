// Enrutado/nivel de los buses de salida (drums/music). Migrado VERBATIM del monolito app.js
// (lote 137). Familia 2 audio-crítica: muta la ganancia de los buses (con rampa setTargetAtTime
// para no producir click); migrado intacto = mismo valor calculado, mismo sonido. Deps globales
// (runtime): audioCtx, drumsBus, musicBus (nodos let de app.js), getBusPlaybackMultiplier
// (src/audio/bus-playback-multiplier.js), updateBusButtons (src/ui/mixer-channel-status.js),
// updateBusPreGainsForGenre (src/autodj/update-bus-pregains.js), state.
(function () {
  "use strict";

  // Re-aplica la ganancia de los buses según mute/solo/level (con rampa) + UI + pre-gains.
  function updateBusRouting() {
    // setTargetAtTime (τ 30 ms) en vez de .value seco: el set instantáneo en plena
    // reproducción (mute/solo/cambio de nivel de bus) producía click/zipper.
    // Gesto del compositor (nivel de bus por sección) → en su compás; mute/solo del usuario y lazos → ya
    // (RejillaDelCompas.programarObjetivo; ver la cabecera de rejilla-del-compas.js).
    const contexto = (typeof audioCtx !== "undefined" && audioCtx) ? audioCtx : null;
    const programar = (param, valor) => window.RejillaDelCompas
      ? window.RejillaDelCompas.programarObjetivo(param, valor, contexto, 0.03)
      : param.setTargetAtTime(valor, contexto ? contexto.currentTime : 0, 0.03);
    if (drumsBus) programar(drumsBus.gain, getBusPlaybackMultiplier("drums"));
    if (musicBus) programar(musicBus.gain, getBusPlaybackMultiplier("music"));
    updateBusButtons();
    // Ajustar pre-gains según el nivel de compresión master y género
    updateBusPreGainsForGenre();
  }

  // Fija el nivel de un bus (0..1.5) y re-enruta.
  function setBusLevel(busName, value) {
    state.busLevels[busName] = Math.max(0, Math.min(1.5, Number(value)));
    updateBusRouting();
  }

  window.updateBusRouting = updateBusRouting;
  window.setBusLevel = setBusLevel;
})();
