/**
 * AUTO-MIGRATED: openStepSeqProUI (Fase 3)
 */
(function() {
  'use strict';

  function openStepSeqProUI() {
    showFeatureUIModal("Step Sequencer Pro", `
      <div class="step-seq-pro-ui">
        <div class="step-seq-pro-header">
          <h4>Secuenciador Avanzado</h4>
          <p>Patrones euclidianos, swing y humanización.</p>
        </div>
        <div class="step-seq-pro-controls">
          <div class="control-group">
            <label>Pulsos Euclidianos</label>
            <input type="range" id="euclideanPulses" min="1" max="16" value="4" />
            <span id="euclideanPulsesValue">4</span>
          </div>
          <div class="control-group">
            <label>Rotación</label>
            <input type="range" id="euclideanRotation" min="0" max="15" value="0" />
            <span id="euclideanRotationValue">0</span>
          </div>
          <button class="btn btn-primary" onclick="applyEuclideanFromUI()">
            Aplicar Patrón Euclidiano
          </button>
          <div class="control-group">
            <label>Swing</label>
            <input type="range" id="stepSeqSwing" min="0" max="100" value="0" />
            <span id="stepSeqSwingValue">0%</span>
          </div>
        </div>
      </div>
    `);
  
    // Setup event listeners después de crear el modal
    setTimeout(() => {
      const pulsesSlider = document.getElementById("euclideanPulses");
      const pulsesValue = document.getElementById("euclideanPulsesValue");
      const rotationSlider = document.getElementById("euclideanRotation");
      const rotationValue = document.getElementById("euclideanRotationValue");
      const swingSlider = document.getElementById("stepSeqSwing");
      const swingValue = document.getElementById("stepSeqSwingValue");
  
      if (pulsesSlider && pulsesValue) {
        pulsesSlider.oninput = () => pulsesValue.textContent = pulsesSlider.value;
      }
      if (rotationSlider && rotationValue) {
        rotationSlider.oninput = () => rotationValue.textContent = rotationSlider.value;
      }
      if (swingSlider && swingValue) {
        swingSlider.oninput = () => swingValue.textContent = swingSlider.value + "%";
      }
    }, 50);
  }

  window.openStepSeqProUI = openStepSeqProUI;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openStepSeqProUI cargado');
})();
