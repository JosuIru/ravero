/**
 * Circuit Breaker Module
 * Patrón de resiliencia para manejar fallos de forma controlada.
 * Previene cascadas de fallos y permite recuperación gradual.
 */

(function () {
  "use strict";

  const STATES = {
    CLOSED: "closed",     // Operando normalmente
    OPEN: "open",         // Cortado, rechazando llamadas
    HALF_OPEN: "half-open" // Probando recuperación
  };

  const breakers = new Map();

  /**
   * Crea un nuevo circuit breaker.
   * @param {string} name - Nombre único del breaker
   * @param {Object} options - Configuración
   * @param {number} options.failureThreshold - Fallos antes de abrir (default: 5)
   * @param {number} options.successThreshold - Éxitos para cerrar desde half-open (default: 2)
   * @param {number} options.timeout - Tiempo en ms antes de intentar half-open (default: 30000)
   * @param {Function} options.onStateChange - Callback cuando cambia el estado
   * @param {Function} options.isFailure - Función para determinar si resultado es fallo
   * @returns {Object} Instancia del circuit breaker
   */
  function create(name, options = {}) {
    const {
      failureThreshold = 5,
      successThreshold = 2,
      timeout = 30000,
      onStateChange = null,
      isFailure = (error) => true
    } = options;

    const breaker = {
      name,
      state: STATES.CLOSED,
      failureCount: 0,
      successCount: 0,
      lastFailureTime: null,
      nextAttemptTime: null,
      config: {
        failureThreshold,
        successThreshold,
        timeout,
        onStateChange,
        isFailure
      },
      stats: {
        totalCalls: 0,
        totalFailures: 0,
        totalSuccesses: 0,
        totalRejected: 0,
        lastStateChange: null
      }
    };

    breakers.set(name, breaker);
    return breaker;
  }

  /**
   * Cambia el estado del breaker.
   */
  function changeState(breaker, newState) {
    const oldState = breaker.state;
    breaker.state = newState;
    breaker.stats.lastStateChange = Date.now();

    if (breaker.config.onStateChange) {
      try {
        breaker.config.onStateChange(breaker.name, oldState, newState);
      } catch (e) {
        console.error(`[CircuitBreaker:${breaker.name}] onStateChange error:`, e);
      }
    }

    console.log(`[CircuitBreaker:${breaker.name}] ${oldState} -> ${newState}`);
  }

  /**
   * Registra un fallo.
   */
  function recordFailure(breaker) {
    breaker.failureCount++;
    breaker.successCount = 0;
    breaker.lastFailureTime = Date.now();
    breaker.stats.totalFailures++;

    if (breaker.state === STATES.CLOSED) {
      if (breaker.failureCount >= breaker.config.failureThreshold) {
        changeState(breaker, STATES.OPEN);
        breaker.nextAttemptTime = Date.now() + breaker.config.timeout;
      }
    } else if (breaker.state === STATES.HALF_OPEN) {
      changeState(breaker, STATES.OPEN);
      breaker.nextAttemptTime = Date.now() + breaker.config.timeout;
    }
  }

  /**
   * Registra un éxito.
   */
  function recordSuccess(breaker) {
    breaker.successCount++;
    breaker.failureCount = 0;
    breaker.stats.totalSuccesses++;

    if (breaker.state === STATES.HALF_OPEN) {
      if (breaker.successCount >= breaker.config.successThreshold) {
        changeState(breaker, STATES.CLOSED);
      }
    }
  }

  /**
   * Verifica si se puede ejecutar una llamada.
   */
  function canExecute(breaker) {
    const now = Date.now();

    if (breaker.state === STATES.CLOSED) {
      return true;
    }

    if (breaker.state === STATES.OPEN) {
      if (now >= breaker.nextAttemptTime) {
        changeState(breaker, STATES.HALF_OPEN);
        return true;
      }
      return false;
    }

    // HALF_OPEN: permitir algunas llamadas de prueba
    return true;
  }

  /**
   * Ejecuta una función protegida por el circuit breaker.
   * @param {string} name - Nombre del breaker
   * @param {Function} fn - Función a ejecutar
   * @param {*} fallback - Valor a retornar si el circuito está abierto
   * @returns {Promise<*>} Resultado de la función o fallback
   */
  async function execute(name, fn, fallback = undefined) {
    let breaker = breakers.get(name);

    if (!breaker) {
      breaker = create(name);
    }

    breaker.stats.totalCalls++;

    if (!canExecute(breaker)) {
      breaker.stats.totalRejected++;

      if (typeof fallback === "function") {
        return fallback();
      }
      return fallback;
    }

    try {
      const result = await fn();
      recordSuccess(breaker);
      return result;
    } catch (error) {
      if (breaker.config.isFailure(error)) {
        recordFailure(breaker);
      }
      throw error;
    }
  }

  /**
   * Ejecuta función síncrona protegida.
   * @param {string} name - Nombre del breaker
   * @param {Function} fn - Función síncrona
   * @param {*} fallback - Valor fallback
   */
  function executeSync(name, fn, fallback = undefined) {
    let breaker = breakers.get(name);

    if (!breaker) {
      breaker = create(name);
    }

    breaker.stats.totalCalls++;

    if (!canExecute(breaker)) {
      breaker.stats.totalRejected++;

      if (typeof fallback === "function") {
        return fallback();
      }
      return fallback;
    }

    try {
      const result = fn();
      recordSuccess(breaker);
      return result;
    } catch (error) {
      if (breaker.config.isFailure(error)) {
        recordFailure(breaker);
      }
      throw error;
    }
  }

  /**
   * Crea un wrapper que aplica circuit breaker a una función.
   * @param {string} name - Nombre del breaker
   * @param {Function} fn - Función a proteger
   * @param {Object} options - Opciones del breaker
   * @param {*} fallback - Valor fallback
   * @returns {Function} Función protegida
   */
  function wrap(name, fn, options = {}, fallback = undefined) {
    if (!breakers.has(name)) {
      create(name, options);
    }

    return async function (...args) {
      return execute(name, () => fn.apply(this, args), fallback);
    };
  }

  /**
   * Wrapper síncrono.
   */
  function wrapSync(name, fn, options = {}, fallback = undefined) {
    if (!breakers.has(name)) {
      create(name, options);
    }

    return function (...args) {
      return executeSync(name, () => fn.apply(this, args), fallback);
    };
  }

  // ============================================================
  // GESTIÓN DE ESTADO
  // ============================================================

  /**
   * Obtiene el estado actual de un breaker.
   */
  function getState(name) {
    const breaker = breakers.get(name);
    if (!breaker) return null;
    return breaker.state;
  }

  /**
   * Fuerza un breaker a estado cerrado.
   */
  function forceClose(name) {
    const breaker = breakers.get(name);
    if (!breaker) return false;

    breaker.failureCount = 0;
    breaker.successCount = 0;
    changeState(breaker, STATES.CLOSED);
    return true;
  }

  /**
   * Fuerza un breaker a estado abierto.
   */
  function forceOpen(name) {
    const breaker = breakers.get(name);
    if (!breaker) return false;

    changeState(breaker, STATES.OPEN);
    breaker.nextAttemptTime = Date.now() + breaker.config.timeout;
    return true;
  }

  /**
   * Resetea un breaker a su estado inicial.
   */
  function reset(name) {
    const breaker = breakers.get(name);
    if (!breaker) return false;

    breaker.state = STATES.CLOSED;
    breaker.failureCount = 0;
    breaker.successCount = 0;
    breaker.lastFailureTime = null;
    breaker.nextAttemptTime = null;
    breaker.stats = {
      totalCalls: 0,
      totalFailures: 0,
      totalSuccesses: 0,
      totalRejected: 0,
      lastStateChange: null
    };

    return true;
  }

  /**
   * Elimina un breaker.
   */
  function remove(name) {
    return breakers.delete(name);
  }

  // ============================================================
  // MONITOREO
  // ============================================================

  /**
   * Obtiene estadísticas de un breaker.
   */
  function getStats(name) {
    const breaker = breakers.get(name);
    if (!breaker) return null;

    const now = Date.now();
    const timeUntilRetry = breaker.state === STATES.OPEN && breaker.nextAttemptTime
      ? Math.max(0, breaker.nextAttemptTime - now)
      : 0;

    return {
      name: breaker.name,
      state: breaker.state,
      failureCount: breaker.failureCount,
      successCount: breaker.successCount,
      failureThreshold: breaker.config.failureThreshold,
      successThreshold: breaker.config.successThreshold,
      timeoutMs: breaker.config.timeout,
      timeUntilRetryMs: timeUntilRetry,
      ...breaker.stats,
      successRate: breaker.stats.totalCalls > 0
        ? ((breaker.stats.totalSuccesses / breaker.stats.totalCalls) * 100).toFixed(1) + "%"
        : "N/A"
    };
  }

  /**
   * Obtiene estadísticas de todos los breakers.
   */
  function getAllStats() {
    const result = {};
    for (const name of breakers.keys()) {
      result[name] = getStats(name);
    }
    return result;
  }

  /**
   * Lista todos los breakers y sus estados.
   */
  function list() {
    const result = [];
    for (const [name, breaker] of breakers) {
      result.push({
        name,
        state: breaker.state,
        failureCount: breaker.failureCount
      });
    }
    return result;
  }

  /**
   * Limpia todos los breakers.
   */
  function clear() {
    breakers.clear();
  }

  // ============================================================
  // BREAKERS PRE-CONFIGURADOS
  // ============================================================

  // Para carga de samples de audio
  create("audio-load", {
    failureThreshold: 3,
    successThreshold: 1,
    timeout: 10000
  });

  // Para operaciones de localStorage
  create("storage", {
    failureThreshold: 5,
    successThreshold: 2,
    timeout: 5000
  });

  // Para conexiones de AudioContext
  create("audio-context", {
    failureThreshold: 2,
    successThreshold: 1,
    timeout: 15000
  });

  // Para fetch de recursos externos
  create("fetch", {
    failureThreshold: 3,
    successThreshold: 2,
    timeout: 30000
  });

  // API pública
  window.CircuitBreaker = {
    // Core
    create,
    execute,
    executeSync,
    wrap,
    wrapSync,
    // Estado
    getState,
    forceClose,
    forceOpen,
    reset,
    remove,
    // Monitoreo
    getStats,
    getAllStats,
    list,
    clear,
    // Constantes
    STATES
  };

  // Alias
  window.CB = window.CircuitBreaker;
})();
