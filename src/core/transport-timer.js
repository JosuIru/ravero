// Gestión del timer del scheduler de transporte, migrada del monolito (lote 89).
// setTransportTimer (re)arranca el intervalo que dispara el scheduler; clearTransportTimer
// lo detiene de forma segura. Guardan el id en state.timerId. Deps: state y la función
// global scheduler (ya en src/arrangement/scheduler.js).
(function () {
  "use strict";

  // (Re)arranca el timer del scheduler con el intervalo dado (o el lookahead por
  // defecto). Limpia cualquier timer previo para no duplicar.
  function setTransportTimer(intervalMs) {
    const safeInterval = intervalMs || state.lookAheadMs || 25;
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.timerId = setInterval(scheduler, safeInterval);
  }

  // Detiene el timer del scheduler de forma segura.
  function clearTransportTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  // Cancela el reintento pendiente de arranque del transporte (let top-level de app.js). [lote 130]
  function clearPendingTransportStartRetry() {
    if (transportStartRetryTimer) {
      clearTimeout(transportStartRetryTimer);
      transportStartRetryTimer = null;
    }
  }

  window.setTransportTimer = setTransportTimer;
  window.clearTransportTimer = clearTransportTimer;
  window.clearPendingTransportStartRetry = clearPendingTransportStartRetry;
})();
