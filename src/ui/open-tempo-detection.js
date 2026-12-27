/**
 * AUTO-MIGRATED: openTempoDetectionUI (Fase 3)
 */
(function() {
  'use strict';

  function openTempoDetectionUI() {
    showFeatureUIModal("Detección de Tempo", `
      <div class="tempo-detection-ui">
        <div class="tempo-detection-header">
          <h4>Detección Automática de Tempo</h4>
          <p>Analiza audio para detectar BPM y transientes.</p>
        </div>
        <div class="tempo-detection-result">
          <div class="tempo-display" style="font-size: 48px; text-align: center; padding: 20px;">
            <span id="detectedTempo">--</span> BPM
          </div>
        </div>
        <div class="tempo-detection-controls">
          <button class="btn btn-primary" onclick="runTempoDetection()">
            Analizar Audio Actual
          </button>
          <button class="btn" onclick="applyDetectedTempo()">
            Aplicar Tempo Detectado
          </button>
        </div>
        <div id="tempoDetectionWaveform" style="height: 100px; background: #1a1a2e; border-radius: 4px; margin-top: 10px;"></div>
      </div>
    `);
  }

  window.openTempoDetectionUI = openTempoDetectionUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openTempoDetectionUI cargado');
})();
