/**
 * AUTO-MIGRATED: initProfessionalMetering (Fase 3)
 */
(function() {
  'use strict';

  function initProfessionalMetering() {
    const meterStartBtn = document.getElementById("meterStartBtn");
    const meterResetBtn = document.getElementById("meterResetBtn");
  
    if (meterStartBtn) {
      meterStartBtn.addEventListener("click", () => {
        if (!isMeteringActive) {
          startProfessionalMetering();
          meterStartBtn.textContent = tUi("meterStop");
          meterStartBtn.classList.add("active");
        } else {
          stopProfessionalMetering();
          meterStartBtn.textContent = tUi("meterStart");
          meterStartBtn.classList.remove("active");
        }
      });
    }
  
    if (meterResetBtn) {
      meterResetBtn.addEventListener("click", () => {
        ProfessionalMeter.peakHoldL = -Infinity;
        ProfessionalMeter.peakHoldR = -Infinity;
        ProfessionalMeter.truePeak = -Infinity;
        updateMeterDisplay();
      });
    }
  }

  window.initProfessionalMetering = initProfessionalMetering;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initProfessionalMetering cargado');
})();
