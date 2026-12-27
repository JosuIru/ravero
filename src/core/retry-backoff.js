/**
 * Retry with Backoff Module
 * Sistema de reintentos con estrategias de backoff exponencial.
 * Complementa CircuitBreaker para operaciones que pueden fallar temporalmente.
 */

(function () {
  "use strict";

  // Stats globales
  let totalRetries = 0;
  let totalSuccessAfterRetry = 0;
  let totalFinalFailures = 0;

  // Estrategias de backoff
  const STRATEGIES = {
    /**
     * Backoff exponencial: delay * 2^attempt
     */
    exponential: (attempt, baseDelay) => {
      return baseDelay * Math.pow(2, attempt);
    },

    /**
     * Backoff lineal: delay * (attempt + 1)
     */
    linear: (attempt, baseDelay) => {
      return baseDelay * (attempt + 1);
    },

    /**
     * Backoff constante: siempre el mismo delay
     */
    constant: (attempt, baseDelay) => {
      return baseDelay;
    },

    /**
     * Backoff con jitter: exponencial + aleatorio
     * Evita thundering herd problem
     */
    exponentialWithJitter: (attempt, baseDelay) => {
      const exponentialDelay = baseDelay * Math.pow(2, attempt);
      const jitter = Math.random() * exponentialDelay * 0.3;
      return exponentialDelay + jitter;
    },

    /**
     * Backoff decorrelated: basado en último delay
     */
    decorrelated: (attempt, baseDelay, lastDelay) => {
      if (attempt === 0) return baseDelay;
      return Math.min(
        baseDelay * 10,
        Math.random() * (lastDelay * 3 - baseDelay) + baseDelay
      );
    },

    /**
     * Fibonacci backoff
     */
    fibonacci: (attempt, baseDelay) => {
      const fib = [1, 1];
      for (let i = 2; i <= attempt; i++) {
        fib[i] = fib[i - 1] + fib[i - 2];
      }
      return baseDelay * fib[Math.min(attempt, fib.length - 1)];
    }
  };

  /**
   * Espera un tiempo determinado.
   */
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Ejecuta una función con reintentos automáticos.
   *
   * @param {Function} fn - Función a ejecutar (puede ser async)
   * @param {Object} options - Opciones de configuración
   * @param {number} options.maxRetries - Número máximo de reintentos (default: 3)
   * @param {number} options.baseDelay - Delay base en ms (default: 1000)
   * @param {number} options.maxDelay - Delay máximo en ms (default: 30000)
   * @param {string} options.strategy - Estrategia de backoff (default: 'exponentialWithJitter')
   * @param {Function} options.shouldRetry - Función para decidir si reintentar
   * @param {Function} options.onRetry - Callback en cada reintento
   * @param {AbortSignal} options.signal - Señal para cancelar
   * @returns {Promise<*>} Resultado de la función
   */
  async function retry(fn, options = {}) {
    const {
      maxRetries = 3,
      baseDelay = 1000,
      maxDelay = 30000,
      strategy = "exponentialWithJitter",
      shouldRetry = () => true,
      onRetry = null,
      signal = null
    } = options;

    const backoffFn = typeof strategy === "function"
      ? strategy
      : STRATEGIES[strategy] || STRATEGIES.exponentialWithJitter;

    let lastDelay = baseDelay;
    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Verificar cancelación
      if (signal && signal.aborted) {
        throw new Error("Retry cancelled");
      }

      try {
        const result = await fn(attempt);

        // Éxito después de reintentos
        if (attempt > 0) {
          totalSuccessAfterRetry++;
        }

        return result;
      } catch (error) {
        lastError = error;

        // Último intento, no reintentar
        if (attempt >= maxRetries) {
          totalFinalFailures++;
          break;
        }

        // Verificar si debemos reintentar
        if (!shouldRetry(error, attempt)) {
          totalFinalFailures++;
          break;
        }

        // Calcular delay
        const delay = Math.min(
          backoffFn(attempt, baseDelay, lastDelay),
          maxDelay
        );
        lastDelay = delay;

        totalRetries++;

        // Callback de reintento
        if (onRetry) {
          try {
            onRetry({
              attempt,
              error,
              delay,
              nextAttempt: attempt + 1,
              maxRetries
            });
          } catch (e) {
            window.RedDeFallos?.anotar(e, 'retry-backoff.js · retry');
            // Ignorar errores en callback
          }
        }

        // Esperar antes de reintentar
        await sleep(delay);
      }
    }

    throw lastError;
  }

  /**
   * Versión síncrona (con setTimeout internamente).
   * Solo para funciones síncronas que pueden fallar.
   */
  function retrySync(fn, options = {}) {
    const {
      maxRetries = 3,
      shouldRetry = () => true
    } = options;

    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return fn(attempt);
      } catch (error) {
        lastError = error;

        if (attempt >= maxRetries || !shouldRetry(error, attempt)) {
          break;
        }

        totalRetries++;
      }
    }

    totalFinalFailures++;
    throw lastError;
  }

  /**
   * Crea un wrapper que aplica retry a una función.
   *
   * @param {Function} fn - Función a proteger
   * @param {Object} options - Opciones de retry
   * @returns {Function} Función con retry automático
   */
  function wrap(fn, options = {}) {
    return async function (...args) {
      return retry(() => fn.apply(this, args), options);
    };
  }

  // ============================================================
  // HELPERS ESPECIALIZADOS
  // ============================================================

  /**
   * Retry optimizado para fetch de recursos.
   */
  async function retryFetch(url, fetchOptions = {}, retryOptions = {}) {
    const defaultRetryOptions = {
      maxRetries: 3,
      baseDelay: 1000,
      strategy: "exponentialWithJitter",
      shouldRetry: (error, attempt) => {
        // No reintentar errores de cliente (4xx)
        if (error.status >= 400 && error.status < 500) {
          return false;
        }
        return true;
      }
    };

    return retry(async () => {
      const response = await fetch(url, fetchOptions);
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return response;
    }, { ...defaultRetryOptions, ...retryOptions });
  }

  /**
   * Retry para cargar audio samples.
   */
  async function retryAudioLoad(audioContext, url, options = {}) {
    const defaultOptions = {
      maxRetries: 3,
      baseDelay: 500,
      strategy: "exponential",
      onRetry: ({ attempt, delay }) => {
        console.log(`[RetryBackoff] Audio load retry ${attempt + 1}, waiting ${delay}ms`);
      }
    };

    return retry(async () => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch audio: ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      return audioContext.decodeAudioData(arrayBuffer);
    }, { ...defaultOptions, ...options });
  }

  /**
   * Retry para operaciones de localStorage.
   */
  function retryStorage(operation, key, value = null, options = {}) {
    const defaultOptions = {
      maxRetries: 3,
      shouldRetry: (error) => {
        // Reintentar QuotaExceededError
        return error.name === "QuotaExceededError";
      }
    };

    return retrySync(() => {
      switch (operation) {
        case "get":
          return localStorage.getItem(key);
        case "set":
          localStorage.setItem(key, value);
          return true;
        case "remove":
          localStorage.removeItem(key);
          return true;
        default:
          throw new Error(`Unknown storage operation: ${operation}`);
      }
    }, { ...defaultOptions, ...options });
  }

  /**
   * Ejecuta con timeout y retry.
   */
  async function retryWithTimeout(fn, timeout, retryOptions = {}) {
    const timeoutFn = () => {
      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          reject(new Error("Operation timeout"));
        }, timeout);

        Promise.resolve(fn())
          .then(result => {
            clearTimeout(timeoutId);
            resolve(result);
          })
          .catch(error => {
            clearTimeout(timeoutId);
            reject(error);
          });
      });
    };

    return retry(timeoutFn, retryOptions);
  }

  /**
   * Ejecuta múltiples funciones con retry, retornando la primera exitosa.
   */
  async function race(fns, options = {}) {
    const { maxRetries = 2, baseDelay = 500 } = options;

    const promises = fns.map((fn, index) =>
      retry(fn, {
        maxRetries,
        baseDelay,
        onRetry: ({ attempt }) => {
          console.log(`[RetryBackoff] Function ${index} retry ${attempt + 1}`);
        }
      })
    );

    return Promise.race(promises);
  }

  /**
   * Ejecuta todas las funciones con retry, esperando que todas terminen.
   */
  async function all(fns, options = {}) {
    const { maxRetries = 2, baseDelay = 500 } = options;

    const promises = fns.map((fn, index) =>
      retry(fn, {
        maxRetries,
        baseDelay
      })
    );

    return Promise.allSettled(promises);
  }

  // ============================================================
  // CONFIGURACIONES PRE-DEFINIDAS
  // ============================================================

  const PRESETS = {
    aggressive: {
      maxRetries: 5,
      baseDelay: 100,
      maxDelay: 5000,
      strategy: "exponentialWithJitter"
    },
    conservative: {
      maxRetries: 2,
      baseDelay: 2000,
      maxDelay: 10000,
      strategy: "exponential"
    },
    quick: {
      maxRetries: 3,
      baseDelay: 100,
      maxDelay: 1000,
      strategy: "linear"
    },
    patient: {
      maxRetries: 5,
      baseDelay: 1000,
      maxDelay: 60000,
      strategy: "fibonacci"
    },
    network: {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 30000,
      strategy: "exponentialWithJitter"
    }
  };

  /**
   * Retry con configuración preset.
   */
  function retryWithPreset(fn, presetName, overrides = {}) {
    const preset = PRESETS[presetName] || PRESETS.conservative;
    return retry(fn, { ...preset, ...overrides });
  }

  // ============================================================
  // STATS
  // ============================================================

  /**
   * Obtiene estadísticas globales.
   */
  function getStats() {
    return {
      totalRetries,
      totalSuccessAfterRetry,
      totalFinalFailures,
      successRate: totalRetries > 0
        ? ((totalSuccessAfterRetry / totalRetries) * 100).toFixed(1) + "%"
        : "N/A"
    };
  }

  /**
   * Resetea estadísticas.
   */
  function resetStats() {
    totalRetries = 0;
    totalSuccessAfterRetry = 0;
    totalFinalFailures = 0;
  }

  // API pública
  window.RetryBackoff = {
    // Core
    retry,
    retrySync,
    wrap,
    // Helpers
    retryFetch,
    retryAudioLoad,
    retryStorage,
    retryWithTimeout,
    race,
    all,
    // Presets
    retryWithPreset,
    PRESETS,
    // Estrategias
    STRATEGIES,
    // Stats
    getStats,
    resetStats
  };

  // Alias
  window.Retry = window.RetryBackoff;
})();
