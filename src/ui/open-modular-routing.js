/**
 * AUTO-MIGRATED: openModularRoutingUI (Fase 3)
 */
(function() {
  'use strict';

  function openModularRoutingUI() {
    showFeatureUIModal("Modular Routing", `
      <div class="modular-routing-ui">
        <div class="modular-routing-header">
          <h4>Enrutamiento Modular</h4>
          <p>Conecta módulos de audio de forma visual.</p>
        </div>
        <div class="modular-routing-canvas-wrap">
          <canvas id="modularRoutingCanvas" width="800" height="400" style="background: #0a0a0a; border-radius: 8px;"></canvas>
        </div>
        <div class="modular-routing-controls">
          <button class="btn">+ Oscillator</button>
          <button class="btn">+ Filter</button>
          <button class="btn">+ Envelope</button>
          <button class="btn">+ LFO</button>
          <button class="btn">+ Delay</button>
          <button class="btn">+ Mixer</button>
        </div>
        <p class="muted">Arrastra para conectar módulos. Click derecho para eliminar conexiones.</p>
      </div>
    `);
  }

  window.openModularRoutingUI = openModularRoutingUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openModularRoutingUI cargado');
})();
