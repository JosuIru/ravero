// Mute/solo de los buses de mezcla (drums/music), migrados del monolito app.js (lote 96).
// Solo conmutan flags en state.busMuted/state.busSolo y delegan el recableado real en
// updateBusRouting (global). Los invoca src/ui/master-controls.js via window.*.
(function () {
  "use strict";

  // Alterna el mute de un bus y recablea el enrutado.
  function toggleBusMute(busName) {
    state.busMuted[busName] = !state.busMuted[busName];
    updateBusRouting();
  }

  // Alterna el solo de un bus y recablea el enrutado.
  function toggleBusSolo(busName) {
    state.busSolo[busName] = !state.busSolo[busName];
    updateBusRouting();
  }

  window.toggleBusMute = toggleBusMute;
  window.toggleBusSolo = toggleBusSolo;
})();
