/**
 * AUTO-MIGRATED: updateMasterMeterUi (Fase 3)
 */
(function() {
  'use strict';

  function updateMasterMeterUi() {
    if (document.body && document.body.classList.contains('sm-active')) return;   // bajo Ravero la mesa no se ve: no se pinta (11-03)
    // Lazy init de elementos DOM cacheados (solo una vez)
    if (!meterPeakBarEl) {
      meterPeakBarEl = document.getElementById("meterPeakBar");
      meterPeakValueEl = document.getElementById("meterPeakValue");
      meterRmsBarEl = document.getElementById("meterRmsBar");
      meterRmsValueEl = document.getElementById("meterRmsValue");
      meterTruePeakBarEl = document.getElementById("meterTruePeakBar");
      meterTruePeakValueEl = document.getElementById("meterTruePeakValue");
      meterLufsBarEl = document.getElementById("meterLufsBar");
      meterLufsValueEl = document.getElementById("meterLufsValue");
      meterCrestValueEl = document.getElementById("meterCrestValue");
      meterCorrBarEl = document.getElementById("meterCorrBar");
      meterCorrValueEl = document.getElementById("meterCorrValue");
      meterCorrTopValueEl = document.getElementById("corrValue");
    }
    let stats;
    if (!state.playing) {
      if (meterIdleDrawn) return;
      stats = {
        peakDb: -60,
        rmsDb: -60,
        truePeakDb: -60,
        lufsApprox: -60,
        crestDb: 0,
        correlation: 0,
      };
      meterIdleDrawn = true;
    } else {
      meterIdleDrawn = false;
      stats = getMasterMeterStats();
    }
    // Evitar crear array temporal - usar concatenación directa para reducir GC
    const signaturePeak = Math.round(stats.peakDb * 10);
    const signatureRms = Math.round(stats.rmsDb * 10);
    const signatureTruePeak = Math.round(((Number.isFinite(stats.picoVerdaderoReal) && stats.picoVerdaderoReal > -90) ? stats.picoVerdaderoReal : stats.truePeakDb) * 10);
    // El panel enseña el LUFS real (BS.1770 corto) cuando el worklet ya lo tiene; el viejo leía 2-4 dB bajo.
    const lufsPanel = (Number.isFinite(stats.lufsCorto) && stats.lufsCorto > -90) ? stats.lufsCorto : stats.lufsApprox;
    const truePeakPanel = (Number.isFinite(stats.picoVerdaderoReal) && stats.picoVerdaderoReal > -90) ? stats.picoVerdaderoReal : stats.truePeakDb;
    const signatureLufs = Math.round(lufsPanel * 10);
    const signatureCrest = Math.round(stats.crestDb * 10);
    const signatureCorr = Math.round(stats.correlation * 100);
    const signature = `${signaturePeak}|${signatureRms}|${signatureTruePeak}|${signatureLufs}|${signatureCrest}|${signatureCorr}`;
    if (signature === meterUiLastSignature) return;
    meterUiLastSignature = signature;
    // Usar elementos cacheados en lugar de queries DOM
    // Usar transform: scaleX() para evitar reflow (optimización CSS)
    if (meterPeakBarEl) meterPeakBarEl.style.transform = `scaleX(${meterDbToPercent(stats.peakDb)})`;
    if (meterPeakValueEl) meterPeakValueEl.textContent = `${stats.peakDb.toFixed(1)} dB`;
    if (meterRmsBarEl) meterRmsBarEl.style.transform = `scaleX(${meterDbToPercent(stats.rmsDb)})`;
    if (meterRmsValueEl) meterRmsValueEl.textContent = `${stats.rmsDb.toFixed(1)} dB`;
    if (meterTruePeakBarEl) meterTruePeakBarEl.style.transform = `scaleX(${meterDbToPercent(truePeakPanel)})`;
    if (meterTruePeakValueEl) meterTruePeakValueEl.textContent = `${truePeakPanel.toFixed(1)} dB`;
    if (meterLufsBarEl) meterLufsBarEl.style.transform = `scaleX(${meterDbToPercent(lufsPanel)})`;
    if (meterLufsValueEl) meterLufsValueEl.textContent = `${lufsPanel.toFixed(1)} LUFS`;
    if (meterCrestValueEl) meterCrestValueEl.textContent = `${stats.crestDb.toFixed(1)} dB`;
    const corrNorm = (Math.max(-1, Math.min(1, stats.correlation)) + 1) / 2;
    const corrLabel = `${stats.correlation >= 0 ? "+" : ""}${stats.correlation.toFixed(2)}`;
    if (meterCorrBarEl) meterCorrBarEl.style.transform = `scaleX(${corrNorm})`;
    if (meterCorrValueEl) meterCorrValueEl.textContent = corrLabel;
    if (meterCorrTopValueEl) meterCorrTopValueEl.textContent = `Corr: ${corrLabel}`;
  }

  window.updateMasterMeterUi = updateMasterMeterUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateMasterMeterUi cargado');
})();
