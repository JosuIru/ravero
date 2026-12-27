/**
 * AUTO-MIGRATED: initMultibandControls (Fase 3)
 */
(function() {
  'use strict';

  function initMultibandControls() {
    // Low Band
    const mbLowThreshold = document.getElementById("mbLowThreshold");
    const mbLowRatio = document.getElementById("mbLowRatio");
    const mbLowGain = document.getElementById("mbLowGain");
  
    // Mid Band
    const mbMidThreshold = document.getElementById("mbMidThreshold");
    const mbMidRatio = document.getElementById("mbMidRatio");
    const mbMidGain = document.getElementById("mbMidGain");
  
    // High Band
    const mbHighThreshold = document.getElementById("mbHighThreshold");
    const mbHighRatio = document.getElementById("mbHighRatio");
    const mbHighGain = document.getElementById("mbHighGain");
  
    // Crossover
    const mbCrossLow = document.getElementById("mbCrossLow");
    const mbCrossHigh = document.getElementById("mbCrossHigh");
    const mbCrossLowVal = document.getElementById("mbCrossLowVal");
    const mbCrossHighVal = document.getElementById("mbCrossHighVal");
  
    // Enable button
    const mbEnableBtn = document.getElementById("mbEnableBtn");
  
    // Low Band controls
    if (mbLowThreshold) {
      mbLowThreshold.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setLowBand({ threshold: Number(mbLowThreshold.value) });
        }
      });
    }
    if (mbLowRatio) {
      mbLowRatio.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setLowBand({ ratio: Number(mbLowRatio.value) });
        }
      });
    }
    if (mbLowGain) {
      mbLowGain.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setLowBand({ gain: Number(mbLowGain.value) });
        }
      });
    }
  
    // Mid Band controls
    if (mbMidThreshold) {
      mbMidThreshold.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setMidBand({ threshold: Number(mbMidThreshold.value) });
        }
      });
    }
    if (mbMidRatio) {
      mbMidRatio.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setMidBand({ ratio: Number(mbMidRatio.value) });
        }
      });
    }
    if (mbMidGain) {
      mbMidGain.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setMidBand({ gain: Number(mbMidGain.value) });
        }
      });
    }
  
    // High Band controls
    if (mbHighThreshold) {
      mbHighThreshold.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setHighBand({ threshold: Number(mbHighThreshold.value) });
        }
      });
    }
    if (mbHighRatio) {
      mbHighRatio.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setHighBand({ ratio: Number(mbHighRatio.value) });
        }
      });
    }
    if (mbHighGain) {
      mbHighGain.addEventListener("input", () => {
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setHighBand({ gain: Number(mbHighGain.value) });
        }
      });
    }
  
    // Crossover controls
    if (mbCrossLow) {
      mbCrossLow.addEventListener("input", () => {
        const freq = Number(mbCrossLow.value);
        if (mbCrossLowVal) mbCrossLowVal.textContent = `${freq} Hz`;
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setCrossover(freq, Number(mbCrossHigh?.value || 4000));
        }
      });
    }
    if (mbCrossHigh) {
      mbCrossHigh.addEventListener("input", () => {
        const freq = Number(mbCrossHigh.value);
        if (mbCrossHighVal) mbCrossHighVal.textContent = `${freq} Hz`;
        if (multibandCompressorInstance) {
          multibandCompressorInstance.setCrossover(Number(mbCrossLow?.value || 200), freq);
        }
      });
    }
  
    // Enable/Bypass button
    if (mbEnableBtn) {
      mbEnableBtn.addEventListener("click", () => {
        if (!multibandCompressorInstance && audioCtx && masterBus) {
          // Crear instancia y conectar
          multibandCompressorInstance = new MultibandCompressor(audioCtx, {
            lowFreq: Number(mbCrossLow?.value || 200),
            highFreq: Number(mbCrossHigh?.value || 4000)
          });
          multibandCompressorInstance.connect(masterBus);
          mbEnableBtn.textContent = "MB Comp On";
          mbEnableBtn.classList.add("active");
        devLog("Multiband"," Compressor enabled");
        } else if (multibandCompressorInstance) {
          multibandCompressorInstance.bypass = !multibandCompressorInstance.bypass;
          mbEnableBtn.textContent = multibandCompressorInstance.bypass ? "MB Comp Off" : "MB Comp On";
          mbEnableBtn.classList.toggle("active", !multibandCompressorInstance.bypass);
        }
      });
    }
  }

  window.initMultibandControls = initMultibandControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initMultibandControls cargado');
})();
