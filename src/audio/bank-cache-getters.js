// Getters de la caché de bancos de instrumentos reales. Migrados del monolito app.js
// (lote 27). Deps globales: loadedRealInstrumentBanks (Map) y normalizeRealSamplerBankKey
// (ya en src/core/normalizers.js). Consumidos por src/ (5+ callers de getCachedBankSampleMap).
(function () {
  "use strict";

  // rootMidi del banco cacheado (60 por defecto).
  function getCachedBankRootMidi(bankKey) {
    const normalizedKey = normalizeRealSamplerBankKey(bankKey);
    const cached = loadedRealInstrumentBanks.get(normalizedKey);
    return cached && cached.spec ? (Number(cached.spec.rootMidi) || 60) : 60;
  }

  // sampleMap del banco cacheado (o null). TOUCH del loadedAt = LRU por último USO:
  // sin esto, el 1er banco cargado (darbuka en arabic) era siempre el "más antiguo" y se
  // expulsaba aunque sonara cada compás. Con el touch sobreviven los bancos que SUENAN.
  function getCachedBankSampleMap(bankKey) {
    const normalizedKey = normalizeRealSamplerBankKey(bankKey);
    const cached = loadedRealInstrumentBanks.get(normalizedKey);
    if (cached) {
      cached.loadedAt = Date.now();
      // Por aquí toca toda nota de banco: es la marca de «ha sonado» de la política de caché (lo precargado
      // que nunca sonó es lo primero en salir cuando falta memoria).
      window.PoliticasDeBanco?.marcarQueSuena(normalizedKey, cached.loadedAt);
      return cached.sampleMap;
    }
    return null;
  }

  // grain del banco cacheado, clampeado a [0,1] (o null si no hay dato). [lote 31]
  function getCachedBankGrain(bankKey) {
    const normalizedKey = normalizeRealSamplerBankKey(bankKey);
    const cached = loadedRealInstrumentBanks.get(normalizedKey);
    if (cached && cached.spec && Number.isFinite(Number(cached.spec.grain))) {
      return Math.max(0, Math.min(1, Number(cached.spec.grain)));
    }
    return null;
  }

  window.getCachedBankRootMidi = getCachedBankRootMidi;
  window.getCachedBankSampleMap = getCachedBankSampleMap;
  window.getCachedBankGrain = getCachedBankGrain;
})();
