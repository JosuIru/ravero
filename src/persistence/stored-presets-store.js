// Lectura/escritura de los presets guardados en localStorage.
// Migrados del monolito app.js (lote 95). Clave: PRESET_STORAGE_KEY (en window, desde
// src/core/app-constants.js). Los consumen src/persistence/preset-store.js y
// src/ui/refresh-preset-select.js via window.*.
(function () {
  "use strict";

  // Devuelve el mapa de presets guardados ({} si no hay nada o el JSON está corrupto).
  function loadStoredPresets() {
    try {
      const raw = localStorage.getItem(PRESET_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  // Persiste el mapa de presets en localStorage.
  function saveStoredPresets(presets) {
    localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(presets));
  }

  window.loadStoredPresets = loadStoredPresets;
  window.saveStoredPresets = saveStoredPresets;
})();
