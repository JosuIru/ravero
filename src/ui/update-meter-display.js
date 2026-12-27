/**
 * AUTO-MIGRATED: updateMeterDisplay (Fase 3)
 */
(function() {
  'use strict';

  function updateMeterDisplay() {
    const cache = ensureMeterDisplayCache();
    const { vuLBar, vuLVal, vuRBar, vuRVal, lufsEl, truePeakEl, limiterReductionEl, correlationEl } = cache;
  
    if (vuLBar || vuLVal) {
      const levelL = ProfessionalMeter.currentVuL;
      const percentL = Math.max(0, Math.min(100, (levelL + 60) / 60 * 100));
      // Usar transform: scaleY() para evitar reflow (optimización CSS)
      if (vuLBar) vuLBar.style.transform = `scaleY(${percentL / 100})`;
      if (vuLVal) vuLVal.textContent = levelL > -60 ? `${levelL.toFixed(1)} dB` : "-∞";
    }
  
    if (vuRBar || vuRVal) {
      const levelR = ProfessionalMeter.currentVuR;
      const percentR = Math.max(0, Math.min(100, (levelR + 60) / 60 * 100));
      // Usar transform: scaleY() para evitar reflow (optimización CSS)
      if (vuRBar) vuRBar.style.transform = `scaleY(${percentR / 100})`;
      if (vuRVal) vuRVal.textContent = levelR > -60 ? `${levelR.toFixed(1)} dB` : "-∞";
    }
  
    if (lufsEl) {
      const lufs = ProfessionalMeter.currentLufs;
      lufsEl.textContent = lufs > -100 ? `${lufs.toFixed(1)} LUFS` : "-∞ LUFS";
      // Color basado en nivel
      if (lufs > -14) {
        lufsEl.style.color = "#ef4444"; // Rojo - muy alto
      } else if (lufs > -16) {
        lufsEl.style.color = "#f59e0b"; // Naranja - algo alto
      } else if (lufs > -24) {
        lufsEl.style.color = "#22c55e"; // Verde - bien
      } else {
        lufsEl.style.color = "#94a3b8"; // Gris - bajo
      }
    }
  
    if (truePeakEl) {
      const tp = ProfessionalMeter.truePeak;
      truePeakEl.textContent = `TP: ${tp > -60 ? tp.toFixed(1) : "-∞"} dB`;
      truePeakEl.style.color = tp > -1 ? "#ef4444" : "#22c55e";
    }
  
    if (limiterReductionEl) {
      const rawReduction = Number(masterCeilingCompressor?.reduction);
      const reductionDb = Number.isFinite(rawReduction) ? Math.max(0, -rawReduction) : 0;
      limiterReductionEl.textContent = `Limiter GR: ${reductionDb.toFixed(1)} dB`;
      const active = reductionDb >= 0.3;
      limiterReductionEl.style.color = active ? "#f97316" : "#94a3b8";
      limiterReductionEl.style.background = active ? "rgba(249,115,22,0.22)" : "rgba(148,163,184,0.12)";
      limiterReductionEl.style.boxShadow = active ? "0 0 0 1px rgba(249,115,22,0.35) inset, 0 0 8px rgba(249,115,22,0.25)" : "none";
    }
  
    if (correlationEl) {
      const corr = ProfessionalMeter.correlation;
      correlationEl.textContent = `φ: ${corr.toFixed(2)}`;
      // Color basado en correlación
      if (corr < 0) {
        correlationEl.style.color = "#ef4444"; // Fuera de fase
      } else if (corr < 0.5) {
        correlationEl.style.color = "#f59e0b"; // Algo fuera
      } else {
        correlationEl.style.color = "#22c55e"; // Buena correlación
      }
    }
  }

  window.updateMeterDisplay = updateMeterDisplay;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateMeterDisplay cargado');
})();
