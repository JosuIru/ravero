/**
 * AUTO-MIGRATED: openFeaturePanel (Fase 3)
 */
(function() {
  'use strict';

  function openFeaturePanel(panelId) {
    console.log(`[openFeaturePanel] Abriendo panel: ${panelId}`);
  
    // Mapeo de panelId a funciones existentes
    const featureHandlers = {
      compingPanel: () => openCompingUI(),
      stepSeqProPanel: () => openStepSeqProUI(),
      scoreEditorPanel: () => openScoreEditorUI(),
      spectralEditorPanel: () => openSpectralEditorUI(),
      spatialAudioPanel: () => openSpatialAudioUI(),
      drumKitPanel: () => {
        // El diseñador REAL (mezcla por pieza de la batería de muestras) está en index.html.
        if (typeof window.openDrumKitDesignerPanel === "function") {
          window.openDrumKitDesignerPanel();
        } else if (typeof showDrummerAIModal === "function") {
          showDrummerAIModal();
        } else {
          showFeatureModal("Drum Kit Designer", "drumKitPanel");
        }
      },
      modularRoutingPanel: () => openModularRoutingUI(),
      videoSyncPanel: () => openVideoSyncUI(),
      tempoDetectionPanel: () => openTempoDetectionUI(),
      freezeBouncePanel: () => openFreezeBounceUI(),
      sampleBrowserPanel: () => {
        // El navegador REAL existe (src/ui/sample-browser.js, con mount()/_render()):
        // antes se caía siempre al modal genérico vacío porque se buscaba un
        // `openSampleBrowser` que nunca existió. Se abre el modal —que es quien crea
        // el contenedor #sampleBrowserPanel— y se monta el navegador dentro.
        showFeatureModal("Sample Browser", "sampleBrowserPanel");
        // showFeatureModal pinta un placeholder a los 100 ms (loadFeatureContent):
        // se monta DESPUÉS, sobre el cuerpo del modal, para no ser pisado.
        setTimeout(() => {
          const cuerpoModal = document.getElementById("featureModal_sampleBrowserPanel_body");
          if (!cuerpoModal || typeof initSampleBrowserSystem !== "function") return;
          try { initSampleBrowserSystem(cuerpoModal); } catch (err) {
            console.warn("[SampleBrowser] no se pudo montar:", err);
          }
        }, 160);
      },
      sessionViewPanel: () => {
        if (typeof openLiveLoops === "function") {
          openLiveLoops();
        } else {
          showFeatureModal("Session View", "sessionViewPanel");
        }
      },
      templateManagerPanel: () => openTemplateManagerUI(),
      stemSeparatorPanel: () => openStemSeparatorUI(),
    };
  
    const handler = featureHandlers[panelId];
    if (handler) {
      try {
        handler();
      } catch (error) {
        console.error(`[openFeaturePanel] Error abriendo ${panelId}:`, error);
        showToast(`Error abriendo ${panelId}: ${error.message}`, { severity: "error" });
      }
    } else if (document.getElementById(panelId) && document.getElementById('featurePanelOverlay')) {
      // Paneles sin función dedicada: revelar el .feature-panel con su fondo (lo que hacía la copia de index.html).
      document.querySelectorAll('.feature-panel:not(.hidden)').forEach((abierto) => abierto.classList.add('hidden'));
      document.getElementById(panelId).classList.remove('hidden');
      document.getElementById('featurePanelOverlay').classList.add('visible');
    } else {
      console.warn(`[openFeaturePanel] Panel no reconocido: ${panelId}`);
      showToast(`Panel "${panelId}" no implementado aún`, { severity: "info" });
    }
  }

  window.openFeaturePanel = openFeaturePanel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openFeaturePanel cargado');
})();
