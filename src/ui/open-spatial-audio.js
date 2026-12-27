/**
 * AUTO-MIGRATED: openSpatialAudioUI (Fase 3)
 */
(function() {
  'use strict';

  function openSpatialAudioUI() {
    showFeatureUIModal("Spatial Audio 3D", `
      <div class="spatial-audio-ui">
        <div class="spatial-audio-header">
          <h4>Audio Espacial 3D</h4>
          <p>Posiciona fuentes de audio en un espacio tridimensional.</p>
        </div>
        <div class="spatial-audio-3d-view">
          <canvas id="spatialAudioCanvas" width="400" height="400" style="background: #1a1a2e; border-radius: 8px;"></canvas>
        </div>
        <div class="spatial-audio-controls">
          <label>HRTF:
            <input type="checkbox" id="spatialHRTF" ${spatialAudioState?.hrtfEnabled ? "checked" : ""} />
          </label>
          <label>Distancia Ref:
            <input type="range" id="spatialRefDistance" min="1" max="100" value="${spatialAudioState?.refDistance || 10}" />
          </label>
          <label>Rolloff:
            <input type="range" id="spatialRolloff" min="0" max="2" step="0.1" value="${spatialAudioState?.rolloffFactor || 1}" />
          </label>
        </div>
        <p class="muted">Arrastra los puntos para mover las fuentes de audio en el espacio.</p>
      </div>
    `);
  
    // Inicializar canvas 3D
    setTimeout(() => {
      const canvas = document.getElementById("spatialAudioCanvas");
      if (canvas) {
        const ctx = canvas.getContext("2d");
        // Dibujar vista cenital del espacio 3D
        ctx.fillStyle = "#1a1a2e";
        ctx.fillRect(0, 0, 400, 400);
        ctx.strokeStyle = "#333";
        ctx.beginPath();
        for (let i = 0; i < 400; i += 40) {
          ctx.moveTo(i, 0);
          ctx.lineTo(i, 400);
          ctx.moveTo(0, i);
          ctx.lineTo(400, i);
        }
        ctx.stroke();
        // Listener en el centro
        ctx.fillStyle = "#00ff88";
        ctx.beginPath();
        ctx.arc(200, 200, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "12px sans-serif";
        ctx.fillText("👤", 194, 205);
      }
    }, 100);
  }

  window.openSpatialAudioUI = openSpatialAudioUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openSpatialAudioUI cargado');
})();
