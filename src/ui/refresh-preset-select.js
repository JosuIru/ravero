/**
 * AUTO-MIGRATED: refreshPresetSelect (Fase 3)
 */
(function() {
  'use strict';

  function refreshPresetSelect() {
    const select = document.getElementById("presetSelect");
    // Igual que el teclado: sin el desplegable del estudio en el DOM no hay nada que
    // refrescar, y escribir sobre null abortaba a quien llama (ver "estudio bajo demanda").
    if (!select) return;
    const presets = loadStoredPresets();
    const names = Object.keys(presets).sort((a, b) => a.localeCompare(b));
    select.innerHTML = "";
  
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = names.length ? "Selecciona preset" : "Sin presets guardados";
    select.appendChild(placeholder);
  
    names.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
  }

  window.refreshPresetSelect = refreshPresetSelect;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshPresetSelect cargado');
})();
