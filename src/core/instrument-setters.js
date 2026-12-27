/**
 * INSTRUMENT SETTERS — Fuente unica de verdad para volumen/reverb/spread.
 *
 * Antes: state.instrumentVol = X; instrumentBus.gain.value = X;  (disperso en 15+ sitios)
 * Ahora: setInstrumentVolume(X) → state + audio + UI en un solo sitio.
 *
 * Elimina desincronizaciones tipo "el slider dice 0.8 pero suena 0.5"
 * cuando autocomposer/autodj escriben state sin tocar el bus (o viceversa).
 */
(function() {
  'use strict';

  function clampRange(value, min, max) {
    const num = Number(value);
    if (!Number.isFinite(num)) return min;
    return Math.max(min, Math.min(max, num));
  }

  function setUiValue(elementId, value) {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (el.value !== String(value)) el.value = String(value);
  }

  function setInstrumentVolume(value, options = {}) {
    const normalized = clampRange(value, 0, 1);
    if (typeof state !== "undefined") state.instrumentVol = normalized;
    if (typeof instrumentBus !== "undefined" && instrumentBus) {
      instrumentBus.gain.value = normalized;
    }
    if (!options.skipUi) setUiValue("instrumentVol", normalized);
    return normalized;
  }

  function setInstrumentReverb(value, options = {}) {
    const normalized = clampRange(value, 0, 1);
    if (typeof state !== "undefined") state.instrumentReverb = normalized;
    if (typeof instrumentReverbSend !== "undefined" && instrumentReverbSend) {
      instrumentReverbSend.gain.value = normalized;
    }
    if (!options.skipUi) setUiValue("instrumentReverb", normalized);
    return normalized;
  }

  function setInstrumentSpread(value, options = {}) {
    const normalized = clampRange(value, 0, 1);
    if (typeof state !== "undefined") state.instrumentSpread = normalized;
    if (typeof syncHeldInstrumentRoots === "function") syncHeldInstrumentRoots();
    if (!options.skipUi) setUiValue("instrumentSpread", normalized);
    return normalized;
  }

  window.setInstrumentVolume = setInstrumentVolume;
  window.setInstrumentReverb = setInstrumentReverb;
  window.setInstrumentSpread = setInstrumentSpread;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[InstrumentSetters] Modulo cargado');
  }
})();
