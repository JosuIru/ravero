/**
 * AUTO-MIGRATED: initSampleBrowserSystem (Fase 3)
 */
(function() {
  'use strict';

  // `contenedorDestino` (opcional): dónde montar la UI. Sin él se usa el panel fijo
  // #sampleBrowserPanel, que hoy no existe en index.html — por eso el navegador
  // podía inicializarse sin pintarse nunca (2026-08-17).
  function initSampleBrowserSystem(contenedorDestino) {
    if (sampleBrowserInstance) {
      const destinoPrevio = contenedorDestino || document.getElementById("sampleBrowserPanel");
      if (destinoPrevio && typeof sampleBrowserInstance.mount === "function") {
        try { sampleBrowserInstance.mount(destinoPrevio); } catch (_e) { window.RedDeFallos?.anotar(_e, 'init-sample-browser.js · initSampleBrowserSystem'); /* tolerar */ }
      }
      return sampleBrowserInstance;
    }
    if (typeof getSampleBrowser === "undefined") {
      console.warn("[SampleBrowser] getSampleBrowser no está cargado");
      return;
    }
  
    if (!audioCtx) {
      console.warn("[SampleBrowser] AudioContext no disponible");
      return;
    }
  
    sampleBrowserInstance = getSampleBrowser(audioCtx);
  
    // Configurar contenedor UI
    const container = contenedorDestino || document.getElementById("sampleBrowserPanel");
    if (container && sampleBrowserInstance) {
      if (typeof sampleBrowserInstance.attachToContainer === "function") {
        sampleBrowserInstance.attachToContainer(container);
      } else if (typeof sampleBrowserInstance.mount === "function") {
        sampleBrowserInstance.mount(container);
      } else {
        console.warn("[SampleBrowser] Instancia sin attachToContainer()/mount(); UI omitida");
      }
    }
  
    // Event listener para cargar samples en tracks
    document.addEventListener("sample-selected", (event) => {
      const { sample, targetTrack } = event.detail;
      if (sample && targetTrack) {
        console.log(`[SampleBrowser] Sample "${sample.name}" seleccionado para ${targetTrack}`);
        // (addAudioClipFromSample eliminado: nunca existió — integración aspiracional)
      }
    });
  
    devLog("SampleBrowser"," Sistema inicializado");
    return sampleBrowserInstance;
  }

  window.initSampleBrowserSystem = initSampleBrowserSystem;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initSampleBrowserSystem cargado');
})();
