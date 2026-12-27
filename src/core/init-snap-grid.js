/**
 * AUTO-MIGRATED: initSnapGridSystem (Fase 3)
 */
(function() {
  'use strict';

  function initSnapGridSystem() {
    if (typeof SnapGridSystem === "undefined") {
      console.warn("[SnapGrid] SnapGridSystem no está cargado");
      return;
    }
  
    snapGridSystem = new SnapGridSystem({
      stepsPerBeat: 4,
      magneticThreshold: 0.3,
      onSnapChange: ({ current, snapValue }) => {
        console.log(`[SnapGrid] Snap cambiado a: ${snapValue.label}`);
        // Actualizar UnifiedState si existe
        if (typeof setState === "function") {
          setState("pianoRoll.snapEnabled", current !== "off", false);
          setState("pianoRoll.quantize", snapValue.beats || 0.25, false);
        }
      }
    });
  
    // Configurar listeners de UI - capturar referencia una vez
    const snapToggle = document.querySelector("#snapGridToggle");
    const snapSelect = document.querySelector("#snapGridSelect");
  
    if (snapToggle) {
      snapToggle.addEventListener("click", () => {
        snapGridSystem.toggle();
        snapToggle.classList.toggle("active", snapGridSystem.enabled);
        snapToggle.textContent = snapGridSystem.enabled ? "Snap" : "Free";
      });
  
      // Escuchar eventos de bypass - reutilizar referencia capturada
      document.addEventListener("snapgrid:bypassstart", () => {
        snapToggle.textContent = "FREE";
      });
  
      document.addEventListener("snapgrid:bypassend", () => {
        if (snapGridSystem) {
          snapToggle.textContent = snapGridSystem.enabled ? "Snap" : "Free";
        }
      });
    }
  
    if (snapSelect) {
      snapSelect.addEventListener("change", (event) => {
        snapGridSystem.setSnapValue(event.target.value);
      });
    }
  
    devLog("SnapGrid"," Sistema inicializado correctamente");
  }

  window.initSnapGridSystem = initSnapGridSystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initSnapGridSystem cargado');
})();
