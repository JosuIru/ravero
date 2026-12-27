/**
 * Profiler Module
 * Sistema de profiling ligero para medir rendimiento de funciones.
 */

(function () {
  "use strict";

  const measurements = new Map();
  const activeMeasures = new Map();
  let isEnabled = true;

  /**
   * Inicia una medición.
   * @param {string} label - Etiqueta de la medición
   */
  function start(label) {
    if (!isEnabled) return;
    activeMeasures.set(label, performance.now());
  }

  /**
   * Finaliza una medición y registra el resultado.
   * @param {string} label - Etiqueta de la medición
   * @returns {number} Duración en ms
   */
  function end(label) {
    if (!isEnabled) return 0;

    const startTime = activeMeasures.get(label);
    if (startTime === undefined) {
      console.warn(`[Profiler] No hay medición activa para "${label}"`);
      return 0;
    }

    const duration = performance.now() - startTime;
    activeMeasures.delete(label);

    // Registrar estadísticas
    if (!measurements.has(label)) {
      measurements.set(label, {
        count: 0,
        total: 0,
        min: Infinity,
        max: -Infinity,
        samples: []
      });
    }

    const stats = measurements.get(label);
    stats.count++;
    stats.total += duration;
    stats.min = Math.min(stats.min, duration);
    stats.max = Math.max(stats.max, duration);

    // Mantener últimas 100 muestras para percentiles
    stats.samples.push(duration);
    if (stats.samples.length > 100) {
      stats.samples.shift();
    }

    return duration;
  }

  /**
   * Mide la ejecución de una función.
   * @param {string} label - Etiqueta
   * @param {Function} fn - Función a medir
   * @returns {*} Resultado de la función
   */
  function measure(label, fn) {
    start(label);
    try {
      return fn();
    } finally {
      end(label);
    }
  }

  /**
   * Mide la ejecución de una función async.
   * @param {string} label - Etiqueta
   * @param {Function} fn - Función async a medir
   * @returns {Promise<*>} Resultado de la función
   */
  async function measureAsync(label, fn) {
    start(label);
    try {
      return await fn();
    } finally {
      end(label);
    }
  }

  /**
   * Crea un wrapper que mide automáticamente cada llamada.
   * @param {string} label - Etiqueta base
   * @param {Function} fn - Función a wrappear
   * @returns {Function} Función instrumentada
   */
  function wrap(label, fn) {
    return function (...args) {
      return measure(label, () => fn.apply(this, args));
    };
  }

  /**
   * Obtiene estadísticas de una medición.
   * @param {string} label - Etiqueta
   */
  function getStats(label) {
    const stats = measurements.get(label);
    if (!stats) return null;

    const sorted = [...stats.samples].sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length * 0.5)] || 0;
    const p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    const p99 = sorted[Math.floor(sorted.length * 0.99)] || 0;

    return {
      count: stats.count,
      total: stats.total.toFixed(2) + "ms",
      avg: (stats.total / stats.count).toFixed(2) + "ms",
      min: stats.min.toFixed(2) + "ms",
      max: stats.max.toFixed(2) + "ms",
      p50: p50.toFixed(2) + "ms",
      p95: p95.toFixed(2) + "ms",
      p99: p99.toFixed(2) + "ms"
    };
  }

  /**
   * Obtiene todas las estadísticas.
   */
  function getAllStats() {
    const result = {};
    for (const label of measurements.keys()) {
      result[label] = getStats(label);
    }
    return result;
  }

  /**
   * Imprime un reporte de profiling.
   */
  function printReport() {
    const allStats = getAllStats();
    const labels = Object.keys(allStats);

    if (labels.length === 0) {
      console.log("[Profiler] Sin mediciones registradas");
      return;
    }

    console.group("⏱️ Profiler Report");

    // Ordenar por tiempo total descendente
    labels.sort((a, b) => {
      const aTotal = measurements.get(a).total;
      const bTotal = measurements.get(b).total;
      return bTotal - aTotal;
    });

    console.table(
      labels.reduce((acc, label) => {
        acc[label] = allStats[label];
        return acc;
      }, {})
    );

    console.groupEnd();
  }

  /**
   * Limpia todas las mediciones.
   */
  function clear() {
    measurements.clear();
    activeMeasures.clear();
  }

  /**
   * Habilita/deshabilita el profiler.
   * @param {boolean} enabled
   */
  function setEnabled(enabled) {
    isEnabled = enabled;
  }

  /**
   * Marca un punto en el timeline del navegador (si está disponible).
   * @param {string} label
   */
  function mark(label) {
    if (performance.mark) {
      performance.mark(label);
    }
  }

  /**
   * Mide entre dos marcas del timeline.
   * @param {string} name - Nombre de la medición
   * @param {string} startMark - Marca inicial
   * @param {string} endMark - Marca final
   */
  function measureMarks(name, startMark, endMark) {
    if (performance.measure) {
      try {
        performance.measure(name, startMark, endMark);
      } catch (e) {
        window.RedDeFallos?.anotar(e, 'profiler.js · measureMarks');
        // Marcas no encontradas
      }
    }
  }

  // ============================================================
  // DECORADORES PARA CLASES
  // ============================================================

  /**
   * Decora todos los métodos de un objeto para medirlos.
   * @param {Object} obj - Objeto a instrumentar
   * @param {string} prefix - Prefijo para las etiquetas
   */
  function instrumentObject(obj, prefix = "") {
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(obj))) {
      if (key === "constructor") continue;
      if (typeof obj[key] === "function") {
        const original = obj[key].bind(obj);
        const label = prefix ? `${prefix}.${key}` : key;
        obj[key] = wrap(label, original);
      }
    }
    return obj;
  }

  // API pública
  window.Profiler = {
    start,
    end,
    measure,
    measureAsync,
    wrap,
    getStats,
    getAllStats,
    printReport,
    clear,
    setEnabled,
    mark,
    measureMarks,
    instrumentObject,
    get isEnabled() {
      return isEnabled;
    }
  };

  // Alias
  window.Prof = window.Profiler;
})();
