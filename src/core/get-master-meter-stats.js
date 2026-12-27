/**
 * AUTO-MIGRATED: getMasterMeterStats (Fase 3)
 */
(function() {
  'use strict';

  function getMasterMeterStats() {
    if (!meterAnalyser || !meterArray) {
      meterStatsCache.peakDb = -120;
      meterStatsCache.rmsDb = -120;
      meterStatsCache.truePeakDb = -120;
      meterStatsCache.lufsApprox = -120;
      meterStatsCache.crestDb = 0;
      meterStatsCache.correlation = 1;
      return meterStatsCache;
    }
    meterAnalyser.getFloatTimeDomainData(meterArray);
    let peak = 0;
    let sumSq = 0;
    let truePeak = 0;
    const arrayLength = meterArray.length;
  
    // En móvil: omitir interpolación truePeak (costosa) y procesar menos samples
    if (IS_MOBILE_DEVICE) {
      // Procesar solo cada 2 samples en móvil
      for (let i = 0; i < arrayLength; i += 2) {
        const s = meterArray[i];
        const abs = Math.abs(s);
        if (abs > peak) peak = abs;
        sumSq += s * s;
      }
      // Ajustar para samples omitidos
      sumSq *= 2;
      truePeak = peak;
    } else {
      for (let i = 0; i < arrayLength; i += 1) {
        const s = meterArray[i];
        const abs = Math.abs(s);
        if (abs > peak) peak = abs;
        sumSq += s * s;
        if (i > 0) {
          const prev = meterArray[i - 1];
          for (let k = 1; k <= 4; k += 1) {
            const t = k / 4;
            const interp = prev + (s - prev) * t;
            const absInterp = Math.abs(interp);
            if (absInterp > truePeak) truePeak = absInterp;
          }
        }
      }
    }
  
    const rms = Math.sqrt(sumSq / arrayLength);
    const peakDb = ampToDb(peak);
    const rmsDb = ampToDb(rms);
    const truePeakDb = ampToDb(Math.max(truePeak, peak));
    const lufsApprox = Math.max(-120, rmsDb - 0.7);
    const crestDb = Math.max(0, truePeakDb - rmsDb);
  
    // En móvil, omitir cálculo de correlación estéreo (costoso)
    let correlation = 1;
    if (!IS_MOBILE_DEVICE && meterCorrelationAnalyserL && meterCorrelationAnalyserR && meterCorrelationArrayL && meterCorrelationArrayR) {
      meterCorrelationAnalyserL.getFloatTimeDomainData(meterCorrelationArrayL);
      meterCorrelationAnalyserR.getFloatTimeDomainData(meterCorrelationArrayR);
      correlation = correlacionEntre(meterCorrelationArrayL, meterCorrelationArrayR);
    }
    // Sin graves (paso alto 150 Hz, montado en create-audio-graph): la anchura de medios y agudos, que es la que
    // un disco de club abre; la de banda ancha la fijan bombo y sub, mono por diseño (F2.5, 2026-10-17).
    let correlacionSinGraves = correlation;
    const sinGraves = meterStatsCache.__sinGraves;
    if (sinGraves && sinGraves.analizadorL && sinGraves.analizadorR) {
      sinGraves.analizadorL.getFloatTimeDomainData(sinGraves.muestrasL);
      sinGraves.analizadorR.getFloatTimeDomainData(sinGraves.muestrasR);
      correlacionSinGraves = correlacionEntre(sinGraves.muestrasL, sinGraves.muestrasR);
    }
  
    // Reutilizar objeto cacheado en lugar de crear uno nuevo (reduce GC)
    meterStatsCache.peakDb = peakDb;
    meterStatsCache.rmsDb = rmsDb;
    meterStatsCache.truePeakDb = truePeakDb;
    meterStatsCache.lufsApprox = lufsApprox;
    meterStatsCache.crestDb = crestDb;
    meterStatsCache.correlation = correlation;
    meterStatsCache.correlacionSinGraves = correlacionSinGraves;
    return meterStatsCache;
  }

  /** Coeficiente de correlación de Pearson sin centrar (el de los medidores de fase): 1 mono, 0 incorrelado, −1 en contrafase. */
  function correlacionEntre(muestrasL, muestrasR) {
    const len = Math.min(muestrasL.length, muestrasR.length);
    let sumLR = 0; let sumL2 = 0; let sumR2 = 0;
    for (let i = 0; i < len; i += 1) {
      const l = muestrasL[i]; const r = muestrasR[i];
      sumLR += l * r; sumL2 += l * l; sumR2 += r * r;
    }
    const den = Math.sqrt(sumL2 * sumR2);
    return den > 1e-9 ? Math.max(-1, Math.min(1, sumLR / den)) : 1;
  }

  window.getMasterMeterStats = getMasterMeterStats;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getMasterMeterStats cargado');
})();
