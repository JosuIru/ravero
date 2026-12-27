/**
 * AUTO-MIGRATED: refreshSamplerBankOptionsForViewport (Fase 3)
 */
(function() {
  'use strict';

  function refreshSamplerBankOptionsForViewport() {
    const select = document.getElementById("instrumentSamplerBank");
    if (!select) return;
    const mobile = window.innerWidth < 700;
    const mobileOrder = [
      "none",
      "guitar-spanish",
      "guitar-electric",
      "violin",
      "cello",
      "bass-electric",
      "accordion-real",
      "accordion",
      "trumpet",
    ];
    const mobileLabelByKey = {
      none: "Off",
      "guitar-spanish": "Cuerdas: Guitarra Esp.",
      "guitar-electric": "Cuerdas: Guitarra Elec.",
      violin: "Cuerdas: Violin",
      cello: "Cuerdas: Cello",
      "bass-electric": "Bajos: Bajo Electrico",
      "accordion-real": "Acordeon: Base+Release",
      accordion: "Acordeon: Base",
      trumpet: "Viento: Trompeta",
    };
    const options = Array.from(select.options || []);
    options.forEach((option) => {
      const key = String(option.value || "none");
      if (!option.dataset.defaultLabel) option.dataset.defaultLabel = option.textContent || "";
      const isVisible = key === "none" || !mobile || Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, key);
      option.hidden = !isVisible;
      option.disabled = !isVisible;
      option.textContent = mobile ? (mobileLabelByKey[key] || option.dataset.defaultLabel) : option.dataset.defaultLabel;
    });
    if (mobile) {
      const byKey = new Map(options.map((option) => [String(option.value || "none"), option]));
      mobileOrder.forEach((key) => {
        const option = byKey.get(key);
        if (option) select.appendChild(option);
      });
      options.forEach((option) => {
        if (!mobileOrder.includes(String(option.value || "none"))) select.appendChild(option);
      });
    }
    if (mobile && state.instrumentSamplerBank !== "none" && !Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, state.instrumentSamplerBank)) {
      const fallbackKey = Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, DEFAULT_REAL_SAMPLER_BANK)
        ? DEFAULT_REAL_SAMPLER_BANK
        : DEFAULT_REAL_SAMPLER_BANK_FALLBACK;
      if (state.instrumentSamplerBank !== fallbackKey) {
        state.instrumentSamplerBank = fallbackKey;
        select.value = fallbackKey;
        loadInstrumentSamplerBank(fallbackKey, false).catch(() => {
          updateInstrumentMicStatus("Sampler de micro: no se pudo cargar el banco real en móvil.", true);
        });
        return;
      }
    }
    if (!options.some((option) => !option.hidden && option.value === state.instrumentSamplerBank)) {
      const firstVisible = options.find((option) => !option.hidden && !option.disabled);
      if (firstVisible) select.value = firstVisible.value;
      return;
    }
    select.value = state.instrumentSamplerBank;
  }

  window.refreshSamplerBankOptionsForViewport = refreshSamplerBankOptionsForViewport;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshSamplerBankOptionsForViewport cargado');
})();
