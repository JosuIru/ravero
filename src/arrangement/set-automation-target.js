/**
 * AUTO-MIGRATED: setAutomationTargetValue (Fase 3)
 */
(function() {
  'use strict';

  function setAutomationTargetValue(paramKey, value) {
    const v = normalizeAutomationValue(paramKey, value);
    if (paramKey === "masterFuzz") {
      state.masterFuzz = v;
      const input = document.getElementById("masterFuzz");
      if (input) input.value = String(v);
      setMasterFuzz(v);
      return;
    }
    if (paramKey === "sidechain") {
      state.sidechain = v;
      const input = document.getElementById("sidechain");
      if (input) input.value = String(v);
      return;
    }
    if (paramKey === "returnDelayLevel") {
      const input = document.getElementById("returnDelayLevel");
      if (input) input.value = String(v);
      setReturnLevels(v, state.returnReverbLevel);
      return;
    }
    if (paramKey === "returnReverbLevel") {
      const input = document.getElementById("returnReverbLevel");
      if (input) input.value = String(v);
      setReturnLevels(state.returnDelayLevel, v);
      return;
    }
    if (paramKey === "busDrumsVol") {
      const input = document.getElementById("busDrumsVol");
      if (input) input.value = String(v);
      setBusLevel("drums", v);
      return;
    }
    if (paramKey === "busMusicVol") {
      const input = document.getElementById("busMusicVol");
      if (input) input.value = String(v);
      setBusLevel("music", v);
      return;
    }
    if (paramKey === "instrumentDistort") {
      state.instrumentDistort = v;
      const input = document.getElementById("instrumentDistort");
      if (input) input.value = String(v);
      setInstrumentDistort(v);
      return;
    }
    if (paramKey === "instrumentFold") {
      state.instrumentFold = v;
      const input = document.getElementById("instrumentFold");
      if (input) input.value = String(v);
      setInstrumentFold(v);
      return;
    }
    if (paramKey === "instrumentCrush") {
      state.instrumentCrush = v;
      const input = document.getElementById("instrumentCrush");
      if (input) input.value = String(v);
      setInstrumentCrush(v);
    }
  }

  window.setAutomationTargetValue = setAutomationTargetValue;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutomationTargetValue cargado');
})();
