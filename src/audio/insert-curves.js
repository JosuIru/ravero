// Curvas SELECCIONABLES para el insert de distorsión por canal (Fase 3 hard techno).
//
// El WaveShaper del insert de canal admitía hasta ahora UNA sola curva
// (makeDistortionCurve, una soft-clip tipo arctan). Aquí exponemos un generador
// de curvas por TIPO ('softclip' | 'hardclip' | 'tanh' | 'bitcrush'), cacheadas
// por (tipo, drive) para no regenerar el Float32Array en cada nota/cambio de UI.
//
// CONTRATO DE COMPATIBILIDAD: 'softclip' DEBE devolver exactamente la misma curva
// que makeDistortionCurve(driveAmount) — es el comportamiento actual y el default,
// para que ningún canal/preset existente cambie de sonido.
//
// Son generadores DETERMINISTAS (entrada→Float32Array): verificables por diff
// numérico, no requieren oído.
(function () {
  "use strict";

  const CURVE_SAMPLES = 1024; // mismo tamaño que MasterChain → curvas comparables
  const MAX_CACHE_ENTRIES = 256; // techo defensivo; en la práctica son pocas combinaciones

  // Tipos válidos. 'softclip' es el default (= makeDistortionCurve actual).
  const INSERT_CURVE_TYPES = ["softclip", "hardclip", "tanh", "bitcrush"];

  // Caché: clave "tipo@driveRedondeado" → Float32Array. El drive se cuantiza a un
  // bucket fino para que el slider de UI (paso 0.01) no genere infinitas curvas.
  const curveCache = new Map();

  // SOFTCLIP: réplica EXACTA de makeDistortionCurve (src/core/master-chain.js).
  // arctan suave; saturación asimétrica controlada por k. NO TOCAR la fórmula:
  // cualquier cambio rompería la compatibilidad con el insert 'drive' existente.
  function buildSoftClipCurve(driveAmount) {
    const k = Math.max(0, Number(driveAmount) || 0);
    const deg = Math.PI / 180;
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  // HARDCLIP: clipping duro digital. La señal se amplifica por (1 + drive·escala)
  // y se recorta a ±1 con esquinas agudas → armónicos impares intensos, carácter
  // agresivo típico de hard techno. driveAmount llega en el mismo rango que el
  // softclip (≈8..44); lo normalizamos a una ganancia razonable.
  function buildHardClipCurve(driveAmount) {
    const gain = 1 + Math.max(0, Number(driveAmount) || 0) * 0.5; // 8→5x, 44→23x
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      const y = x * gain;
      curve[i] = y > 1 ? 1 : y < -1 ? -1 : y;
    }
    return curve;
  }

  // TANH: saturación tanh con drive. Más simétrica y "redonda" que el softclip
  // arctan; comprime suavemente los picos. tanh(x·drive)/tanh(drive) normaliza el
  // recorrido a ±1 conservando la pendiente para drives bajos.
  function buildTanhCurve(driveAmount) {
    const drive = 1 + Math.max(0, Number(driveAmount) || 0) * 0.25; // 8→3, 44→12
    const norm = Math.tanh(drive) || 1;
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.tanh(x * drive) / norm;
    }
    return curve;
  }

  // BITCRUSH (por WaveShaper): cuantización de AMPLITUD a N pasos. Más drive →
  // menos pasos → escalonado audible (reducción de profundidad de bits).
  // NOTA: esto NO reduce el sample-rate; el downsampling real requeriría un
  // AudioWorklet. La cuantización de amplitud es barata y suficiente para el grit
  // digital buscado. Mejora futura: worklet de decimación de sample-rate.
  function buildBitcrushCurve(driveAmount) {
    const amount01 = Math.min(1, Math.max(0, (Number(driveAmount) || 0) / 44)); // 8..44 → ~0.18..1
    const steps = Math.max(4, Math.round(64 - amount01 * 60)); // 64 pasos (suave) → 4 (brutal)
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.round(x * steps) / steps;
    }
    return curve;
  }

  function buildCurveForType(curveType, driveAmount) {
    switch (curveType) {
      case "hardclip":
        return buildHardClipCurve(driveAmount);
      case "tanh":
        return buildTanhCurve(driveAmount);
      case "bitcrush":
        return buildBitcrushCurve(driveAmount);
      case "softclip":
      default:
        return buildSoftClipCurve(driveAmount);
    }
  }

  /**
   * Devuelve la Float32Array del WaveShaper para (tipo, drive), cacheada.
   * @param {string} curveType - 'softclip' | 'hardclip' | 'tanh' | 'bitcrush'
   * @param {number} driveAmount - magnitud de drive (mismo rango que makeDistortionCurve)
   * @returns {Float32Array}
   */
  function getInsertCurve(curveType, driveAmount) {
    const safeType = INSERT_CURVE_TYPES.includes(curveType) ? curveType : "softclip";
    const safeDrive = Math.max(0, Number(driveAmount) || 0);
    // Bucket de drive a 2 decimales: cubre el paso 0.01 del slider sin desbordar la caché.
    const driveBucket = Math.round(safeDrive * 100) / 100;
    const cacheKey = safeType + "@" + driveBucket;
    let cachedCurve = curveCache.get(cacheKey);
    if (!cachedCurve) {
      cachedCurve = buildCurveForType(safeType, safeDrive);
      if (curveCache.size >= MAX_CACHE_ENTRIES) curveCache.clear(); // política simple: purga total
      curveCache.set(cacheKey, cachedCurve);
    }
    return cachedCurve;
  }

  const InsertCurves = {
    INSERT_CURVE_TYPES,
    getInsertCurve,
    // Generadores expuestos para test/diff numérico:
    buildSoftClipCurve,
    buildHardClipCurve,
    buildTanhCurve,
    buildBitcrushCurve,
  };

  window.InsertCurves = InsertCurves;
  window.getInsertCurve = getInsertCurve;
  window.INSERT_CURVE_TYPES = INSERT_CURVE_TYPES;

  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) {
    console.log("[InsertCurves] cargado — curvas seleccionables:", INSERT_CURVE_TYPES.join(", "));
  }
})();
