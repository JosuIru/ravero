// Operaciones del banco de samples: reset del mapa y semáforo de concurrencia de decodificación.
// Migradas del monolito app.js (lote 119). Deps globales (runtime, vía el global lexical scope):
// instrumentSampleMap (let, REASIGNADO), instrumentSampleZoneCursor (Map), _globalDecodeInFlight
// (let, REASIGNADO), _globalDecodeWaiters (array), _globalDecodeLimit (función, se queda en app.js).
(function () {
  "use strict";

  // Vacía el mapa de samples del instrumento y su cursor de zonas.
  function clearInstrumentSampleMap() {
    instrumentSampleMap = [];
    instrumentSampleZoneCursor.clear();
    window.__instrumentSampleMapBank = "none"; // el mapa ya no pertenece a ningún banco
  }

  // Reserva un slot de decodificación (o encola la espera si se alcanzó el límite).
  function acquireDecodeSlot() {
    if (_globalDecodeInFlight < _globalDecodeLimit()) {
      _globalDecodeInFlight += 1;
      return Promise.resolve();
    }
    return new Promise((resolve) => _globalDecodeWaiters.push(resolve));
  }

  // Libera un slot: si hay esperando, le transfiere el slot; si no, decrementa inFlight.
  function releaseDecodeSlot() {
    if (_globalDecodeWaiters.length > 0) {
      const next = _globalDecodeWaiters.shift();
      next(); // transfiere el slot (inFlight se mantiene)
    } else {
      _globalDecodeInFlight = Math.max(0, _globalDecodeInFlight - 1);
    }
  }

  window.clearInstrumentSampleMap = clearInstrumentSampleMap;
  window.acquireDecodeSlot = acquireDecodeSlot;
  window.releaseDecodeSlot = releaseDecodeSlot;
})();
