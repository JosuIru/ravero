/**
 * AUTO-MIGRATED: applyMasterEqPreset (Fase 3)
 */
(function() {
  'use strict';

  function applyMasterEqPreset(preset) {
    // El módulo MasterChain necesita referencias a las funciones locales
    // Por ahora, seguimos usando la implementación local pero el módulo puede llamarla
    if (preset === "flat") {
      setMasterEqBands(0, 0, 0);
      setMasterEqEnabled(true);
      return;
    }
    if (preset === "punch") {
      setMasterEqBands(3.5, -1.5, 2.5);
      setMasterEqEnabled(true);
      return;
    }
    if (preset === "warm") {
      setMasterEqBands(2.5, 1.2, -1.4);
      setMasterEqEnabled(true);
      return;
    }
    if (preset === "air") {
      setMasterEqBands(-1, 1.8, 4.2);
      setMasterEqEnabled(true);
      return;
    }
    if (preset === "mobile") {
      setMasterEqBands(-2.4, 2.2, 3.4);
      setMasterEqEnabled(true);
      return;
    }
    if (preset === "tiny") {
      setMasterEqBands(-4, 2.8, 4.8);
      setMasterEqEnabled(true);
    }
  }

  window.applyMasterEqPreset = applyMasterEqPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyMasterEqPreset cargado');
})();
