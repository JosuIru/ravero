/**
 * Helpers del medidor profesional: resolución de la función de update, parada del
 * metering, indicador de reducción del limiter y gate de render. Migrado de app.js (lote 58).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - ProfessionalMeter (src/), devLog/isPanelUiSurfaceVisible (app.js), IS_MOBILE_DEVICE, state.
 *   - los `let` de app.js isMeteringActive/meteringAnimationFrameId/
 *     meteringVisibilitySleepTimerId (se reasignan desde aquí).
 */
(function () {
  "use strict";

  function getProfessionalMeterUpdateFn() {
    if (ProfessionalMeter && typeof ProfessionalMeter.update === "function") return ProfessionalMeter.update.bind(ProfessionalMeter);
    if (ProfessionalMeter && typeof ProfessionalMeter.tick === "function") return ProfessionalMeter.tick.bind(ProfessionalMeter);
    return null;
  }

  function stopProfessionalMetering() {
    isMeteringActive = false;
    if (meteringAnimationFrameId) {
      cancelAnimationFrame(meteringAnimationFrameId);
      meteringAnimationFrameId = null;
    }
    if (meteringVisibilitySleepTimerId) {
      clearTimeout(meteringVisibilitySleepTimerId);
      meteringVisibilitySleepTimerId = null;
    }
    ProfessionalMeter.stop();
    devLog("Metering", " Professional metering stopped");
  }

  function ensureLimiterReductionIndicator(truePeakEl) {
    let indicator = document.getElementById("meterLimiterReduction");
    if (indicator) return indicator;
    const host = truePeakEl?.parentElement || document.querySelector('[data-panel="metering"] .workspace-section');
    if (!host) return null;
    indicator = document.createElement("div");
    indicator.id = "meterLimiterReduction";
    indicator.style.cssText = "margin-top:0.35rem;padding:0.25rem 0.45rem;border-radius:6px;font-size:0.72rem;font-weight:600;letter-spacing:0.01em;background:rgba(148,163,184,0.12);color:#94a3b8;display:inline-block;transition:background-color .12s ease,color .12s ease,box-shadow .12s ease;";
    indicator.textContent = "Limiter GR: 0.0 dB";
    host.appendChild(indicator);
    return indicator;
  }

  function shouldRenderMeteringNow() {
    if (document.hidden) return false;
    if (!isPanelUiSurfaceVisible("metering")) return false;
    if (!IS_MOBILE_DEVICE) return true;
    if (state.focusedPanel !== "metering") return false;
    if (state.panelMinimized?.has?.("metering")) return false;
    return true;
  }

  window.getProfessionalMeterUpdateFn = getProfessionalMeterUpdateFn;
  window.stopProfessionalMetering = stopProfessionalMetering;
  window.ensureLimiterReductionIndicator = ensureLimiterReductionIndicator;
  window.shouldRenderMeteringNow = shouldRenderMeteringNow;
})();
