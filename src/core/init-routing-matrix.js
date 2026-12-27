/**
 * AUTO-MIGRATED: initRoutingMatrix (Fase 3)
 */
(function() {
  'use strict';

  function initRoutingMatrix() {
    if (window.routingMatrixInstance) return window.routingMatrixInstance;
    if (typeof getRoutingMatrix === "undefined") {
      console.warn("[RoutingMatrix] getRoutingMatrix no está cargado");
      return;
    }
  
    if (!audioCtx) {
      console.warn("[RoutingMatrix] AudioContext no disponible");
      return;
    }
  
    window.routingMatrixInstance = getRoutingMatrix(audioCtx);
    const hasNamedBus = (name) => {
      if (!window.routingMatrixInstance?.buses?.values) return false;
      for (const bus of window.routingMatrixInstance.buses.values()) {
        if (String(bus?.name || "").toLowerCase() === String(name || "").toLowerCase()) return true;
      }
      return false;
    };
    const hasNamedSend = (name) => {
      if (!window.routingMatrixInstance?.sends?.values) return false;
      for (const send of window.routingMatrixInstance.sends.values()) {
        if (String(send?.name || "").toLowerCase() === String(name || "").toLowerCase()) return true;
      }
      return false;
    };
    const ensureNamedBus = (name) => {
      if (hasNamedBus(name)) return true;
      try {
        return Boolean(window.routingMatrixInstance.createBus(name));
      } catch (_) {
        return false;
      }
    };
    const ensureNamedSend = (name) => {
      if (hasNamedSend(name)) return true;
      try {
        return Boolean(window.routingMatrixInstance.createSend(name));
      } catch (_) {
        return false;
      }
    };
  
    // Crear buses por defecto
    const drumsBusReady = ensureNamedBus("Drums Bus");
    const musicBusReady = ensureNamedBus("Music Bus");
    const fxBusReady = ensureNamedBus("FX Bus");
  
    // Crear sends por defecto
    const reverbSendReady = ensureNamedSend("Reverb Send");
    const delaySendReady = ensureNamedSend("Delay Send");
  
    const missingDefaults = [];
    if (!drumsBusReady) missingDefaults.push("Drums Bus");
    if (!musicBusReady) missingDefaults.push("Music Bus");
    if (!fxBusReady) missingDefaults.push("FX Bus");
    if (!reverbSendReady) missingDefaults.push("Reverb Send");
    if (!delaySendReady) missingDefaults.push("Delay Send");
  
    if (missingDefaults.length > 0) {
      console.warn("[RoutingMatrix] Faltan nodos por defecto:", missingDefaults.join(", "));
    }
  
    devLog("RoutingMatrix"," Sistema inicializado con buses y sends por defecto");
    return window.routingMatrixInstance;
  }

  window.initRoutingMatrix = initRoutingMatrix;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initRoutingMatrix cargado');
})();
