/**
 * AUTO-MIGRATED: loadFeatureContent (Fase 3)
 */
(function() {
  'use strict';

  function loadFeatureContent(panelId, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
  
    const featureContent = {
      sampleBrowserPanel: `
        <div class="feature-content sample-browser-content">
          <h4>🎵 Sample Browser</h4>
          <p>Explora y previsualiza samples de tu librería.</p>
          <div class="feature-info">
            <p><strong>Estado:</strong> Los samples están disponibles en el panel de Loops.</p>
            <button class="btn btn-primary" onclick="closeFeatureModal('featureModal_sampleBrowserPanel'); if(typeof PanelDock !== 'undefined') PanelDock.openPanel('loops');">
              Abrir Loops Panel
            </button>
          </div>
        </div>
      `,
      sessionViewPanel: `
        <div class="feature-content session-view-content">
          <h4>🎹 Session View</h4>
          <p>Vista de clips lanzables estilo Ableton Live.</p>
          <div class="feature-info">
            <p><strong>Estado:</strong> La funcionalidad Live Loops está disponible.</p>
            <button class="btn btn-primary" onclick="closeFeatureModal('featureModal_sessionViewPanel'); if(typeof openLiveLoops === 'function') openLiveLoops();">
              Abrir Live Loops
            </button>
          </div>
        </div>
      `,
      drumKitPanel: `
        <div class="feature-content drum-kit-content">
          <h4>🥁 Drum Kit Designer</h4>
          <p>Diseña y personaliza tu kit de batería.</p>
          <div class="feature-info">
            <p><strong>Estado:</strong> El Drummer AI está disponible para crear ritmos.</p>
            <button class="btn btn-primary" onclick="closeFeatureModal('featureModal_drumKitPanel'); if(typeof showDrummerAIModal === 'function') showDrummerAIModal();">
              Abrir Drummer AI
            </button>
          </div>
        </div>
      `,
    };
  
    const content = featureContent[panelId];
    if (content) {
      container.innerHTML = content;
    } else {
      container.innerHTML = `
        <div class="feature-content">
          <h4>⚙️ Feature en Desarrollo</h4>
          <p>Esta herramienta está siendo implementada.</p>
          <p>Pronto estará disponible con todas sus funcionalidades.</p>
        </div>
      `;
    }
  }

  window.loadFeatureContent = loadFeatureContent;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] loadFeatureContent cargado');
})();
