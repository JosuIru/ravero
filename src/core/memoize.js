/**
 * Memoization Module
 * Cachea resultados de funciones costosas para evitar recálculos.
 */

(function () {
  "use strict";

  let hitCount = 0;
  let missCount = 0;
  const memoizedFunctions = new Map();

  /**
   * Crea una versión memoizada de una función.
   * @param {Function} fn - Función a memoizar
   * @param {Object} options - Opciones
   * @param {number} options.maxSize - Tamaño máximo del cache (default: 100)
   * @param {number} options.ttl - Tiempo de vida en ms (default: sin expiración)
   * @param {Function} options.keyFn - Función para generar clave de cache
   * @returns {Function} Función memoizada
   */
  function memoize(fn, options = {}) {
    const {
      maxSize = 100,
      ttl = 0,
      keyFn = (...args) => JSON.stringify(args)
    } = options;

    const cache = new Map();
    const timestamps = ttl > 0 ? new Map() : null;

    const memoized = function (...args) {
      const key = keyFn(...args);

      // Verificar cache
      if (cache.has(key)) {
        // Verificar TTL si está configurado
        if (timestamps) {
          const age = Date.now() - timestamps.get(key);
          if (age > ttl) {
            cache.delete(key);
            timestamps.delete(key);
          } else {
            hitCount++;
            return cache.get(key);
          }
        } else {
          hitCount++;
          return cache.get(key);
        }
      }

      missCount++;

      // Calcular y cachear
      const result = fn.apply(this, args);

      // Evitar exceder maxSize (LRU simple)
      if (cache.size >= maxSize) {
        const firstKey = cache.keys().next().value;
        cache.delete(firstKey);
        if (timestamps) timestamps.delete(firstKey);
      }

      cache.set(key, result);
      if (timestamps) timestamps.set(key, Date.now());

      return result;
    };

    // Métodos de control
    memoized.clear = () => {
      cache.clear();
      if (timestamps) timestamps.clear();
    };

    memoized.size = () => cache.size;

    memoized.has = (key) => cache.has(key);

    // Registrar para estadísticas globales
    memoizedFunctions.set(fn, memoized);

    return memoized;
  }

  /**
   * Memoiza con cache basado en un solo argumento (más rápido).
   * @param {Function} fn - Función de un argumento
   * @param {number} maxSize - Tamaño máximo
   */
  function memoizeOne(fn, maxSize = 100) {
    const cache = new Map();

    return function (arg) {
      if (cache.has(arg)) {
        hitCount++;
        return cache.get(arg);
      }

      missCount++;
      const result = fn(arg);

      if (cache.size >= maxSize) {
        const firstKey = cache.keys().next().value;
        cache.delete(firstKey);
      }

      cache.set(arg, result);
      return result;
    };
  }

  /**
   * Memoiza solo el último resultado (útil para comparaciones).
   * @param {Function} fn - Función a memoizar
   * @param {Function} equalsFn - Función de comparación de argumentos
   */
  function memoizeLast(fn, equalsFn = shallowEquals) {
    let lastArgs = null;
    let lastResult = null;
    let hasResult = false;

    return function (...args) {
      if (hasResult && equalsFn(lastArgs, args)) {
        hitCount++;
        return lastResult;
      }

      missCount++;
      lastArgs = args;
      lastResult = fn.apply(this, args);
      hasResult = true;

      return lastResult;
    };
  }

  /**
   * Comparación superficial de arrays.
   */
  function shallowEquals(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    if (a.length !== b.length) return false;

    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  // ============================================================
  // FUNCIONES MATEMÁTICAS MEMOIZADAS COMUNES
  // ============================================================

  /**
   * Conversión MIDI a frecuencia (memoizada).
   * Usado frecuentemente en síntesis de audio.
   */
  const midiToFreq = memoizeOne((midi) => {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }, 128); // Cache para 128 notas MIDI

  /**
   * Conversión frecuencia a MIDI (memoizada).
   */
  const freqToMidi = memoizeOne((freq) => {
    return 69 + 12 * Math.log2(freq / 440);
  }, 200);

  /**
   * dB a ganancia lineal (memoizada).
   */
  const dbToGain = memoizeOne((db) => {
    return Math.pow(10, db / 20);
  }, 100);

  /**
   * Ganancia lineal a dB (memoizada).
   */
  const gainToDb = memoizeOne((gain) => {
    return 20 * Math.log10(Math.max(gain, 0.0001));
  }, 100);

  /**
   * BPM a milisegundos por beat (memoizada).
   */
  const bpmToMs = memoizeOne((bpm) => {
    return 60000 / bpm;
  }, 200);

  /**
   * Cuantización a grid (memoizada por grid size).
   */
  const quantizeValue = memoize((value, gridSize) => {
    return Math.round(value / gridSize) * gridSize;
  }, { maxSize: 500 });

  /**
   * Clamp valor entre min y max.
   */
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  /**
   * Interpolación lineal.
   */
  const lerp = (a, b, t) => a + (b - a) * t;

  /**
   * Map de rango a rango.
   */
  const mapRange = (value, inMin, inMax, outMin, outMax) => {
    return outMin + (value - inMin) * (outMax - outMin) / (inMax - inMin);
  };

  /**
   * Obtiene estadísticas globales.
   */
  function getStats() {
    const total = hitCount + missCount;
    return {
      hits: hitCount,
      misses: missCount,
      hitRate: total > 0 ? ((hitCount / total) * 100).toFixed(1) + "%" : "N/A",
      memoizedFunctions: memoizedFunctions.size
    };
  }

  /**
   * Resetea estadísticas.
   */
  function resetStats() {
    hitCount = 0;
    missCount = 0;
  }

  // API pública
  window.Memoize = {
    // Core
    memoize,
    memoizeOne,
    memoizeLast,
    // Stats
    getStats,
    resetStats,
    // Audio math (pre-memoizadas)
    midiToFreq,
    freqToMidi,
    dbToGain,
    gainToDb,
    bpmToMs,
    quantizeValue,
    // Utilidades matemáticas
    clamp,
    lerp,
    mapRange
  };

  // Alias corto
  window.M = window.Memoize;
})();
