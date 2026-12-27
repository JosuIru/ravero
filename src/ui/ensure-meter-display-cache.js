/**
 * AUTO-MIGRATED: ensureMeterDisplayCache (Fase 3)
 */
(function() {
  'use strict';

  function ensureMeterDisplayCache() {
    if (meterDisplayCache) return meterDisplayCache;
    const vuLEl = document.getElementById("meterVuL");
    const vuREl = document.getElementById("meterVuR");
    const truePeakEl = document.getElementById("meterTruePeak");
    meterDisplayCache = {
      vuLBar: vuLEl?.querySelector(".meter-bar"),
      vuLVal: vuLEl?.querySelector(".meter-value"),
      vuRBar: vuREl?.querySelector(".meter-bar"),
      vuRVal: vuREl?.querySelector(".meter-value"),
      lufsEl: document.getElementById("meterLufs"),
      truePeakEl,
      limiterReductionEl: ensureLimiterReductionIndicator(truePeakEl),
      correlationEl: document.getElementById("meterCorrelation"),
    };
    return meterDisplayCache;
  }

  window.ensureMeterDisplayCache = ensureMeterDisplayCache;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureMeterDisplayCache cargado');
})();
