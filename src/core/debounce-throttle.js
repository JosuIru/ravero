/**
 * Debounce/Throttle Module
 * Funciones centralizadas para controlar la frecuencia de ejecución.
 * Complementa RateLimiter para casos específicos de UI.
 */

(function () {
  "use strict";

  // Registry para tracking y cleanup
  const debouncedFunctions = new Map();
  const throttledFunctions = new Map();
  let idCounter = 0;

  /**
   * Crea una función debounced.
   * La función solo se ejecuta después de que hayan pasado `wait` ms
   * desde la última invocación.
   *
   * @param {Function} fn - Función a debounce
   * @param {number} wait - Tiempo de espera en ms
   * @param {Object} options - Opciones adicionales
   * @param {boolean} options.leading - Ejecutar en el borde inicial
   * @param {boolean} options.trailing - Ejecutar en el borde final (default: true)
   * @param {number} options.maxWait - Tiempo máximo de espera
   * @returns {Function} Función con debounce aplicado
   */
  function debounce(fn, wait = 100, options = {}) {
    const { leading = false, trailing = true, maxWait } = options;

    let timeoutId = null;
    let lastCallTime = 0;
    let lastInvokeTime = 0;
    let lastArgs = null;
    let lastThis = null;
    let result;

    const id = ++idCounter;

    function invokeFunc(time) {
      const args = lastArgs;
      const thisArg = lastThis;

      lastArgs = null;
      lastThis = null;
      lastInvokeTime = time;
      result = fn.apply(thisArg, args);
      return result;
    }

    function shouldInvoke(time) {
      const timeSinceLastCall = time - lastCallTime;
      const timeSinceLastInvoke = time - lastInvokeTime;

      return (
        lastCallTime === 0 ||
        timeSinceLastCall >= wait ||
        timeSinceLastCall < 0 ||
        (maxWait !== undefined && timeSinceLastInvoke >= maxWait)
      );
    }

    function trailingEdge(time) {
      timeoutId = null;

      if (trailing && lastArgs) {
        return invokeFunc(time);
      }
      lastArgs = null;
      lastThis = null;
      return result;
    }

    function remainingWait(time) {
      const timeSinceLastCall = time - lastCallTime;
      const timeSinceLastInvoke = time - lastInvokeTime;
      const timeWaiting = wait - timeSinceLastCall;

      return maxWait !== undefined
        ? Math.min(timeWaiting, maxWait - timeSinceLastInvoke)
        : timeWaiting;
    }

    function timerExpired() {
      const time = Date.now();
      if (shouldInvoke(time)) {
        return trailingEdge(time);
      }
      timeoutId = setTimeout(timerExpired, remainingWait(time));
    }

    function leadingEdge(time) {
      lastInvokeTime = time;
      timeoutId = setTimeout(timerExpired, wait);
      return leading ? invokeFunc(time) : result;
    }

    function debounced(...args) {
      const time = Date.now();
      const isInvoking = shouldInvoke(time);

      lastArgs = args;
      lastThis = this;
      lastCallTime = time;

      if (isInvoking) {
        if (timeoutId === null) {
          return leadingEdge(time);
        }
        if (maxWait !== undefined) {
          timeoutId = setTimeout(timerExpired, wait);
          return invokeFunc(time);
        }
      }

      if (timeoutId === null) {
        timeoutId = setTimeout(timerExpired, wait);
      }

      return result;
    }

    debounced.cancel = function () {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      lastInvokeTime = 0;
      lastCallTime = 0;
      lastArgs = null;
      lastThis = null;
    };

    debounced.flush = function () {
      if (timeoutId === null) {
        return result;
      }
      return trailingEdge(Date.now());
    };

    debounced.pending = function () {
      return timeoutId !== null;
    };

    debounced._id = id;

    debouncedFunctions.set(id, {
      fn: debounced,
      originalFn: fn,
      wait,
      options
    });

    return debounced;
  }

  /**
   * Crea una función throttled.
   * La función se ejecuta como máximo una vez cada `wait` ms.
   *
   * @param {Function} fn - Función a throttle
   * @param {number} wait - Intervalo mínimo entre ejecuciones en ms
   * @param {Object} options - Opciones adicionales
   * @param {boolean} options.leading - Ejecutar en el borde inicial (default: true)
   * @param {boolean} options.trailing - Ejecutar en el borde final (default: true)
   * @returns {Function} Función con throttle aplicado
   */
  function throttle(fn, wait = 100, options = {}) {
    const { leading = true, trailing = true } = options;

    let lastCallTime = 0;
    let lastInvokeTime = 0;
    let timeoutId = null;
    let lastArgs = null;
    let lastThis = null;
    let result;

    const id = ++idCounter;

    function invokeFunc(time) {
      const args = lastArgs;
      const thisArg = lastThis;

      lastArgs = null;
      lastThis = null;
      lastInvokeTime = time;
      result = fn.apply(thisArg, args);
      return result;
    }

    function trailingEdge() {
      timeoutId = null;
      if (trailing && lastArgs) {
        const time = Date.now();
        return invokeFunc(time);
      }
      lastArgs = null;
      lastThis = null;
      return result;
    }

    function throttled(...args) {
      const time = Date.now();
      const timeSinceLastInvoke = time - lastInvokeTime;

      lastArgs = args;
      lastThis = this;
      lastCallTime = time;

      // Primera llamada o pasó suficiente tiempo
      if (lastInvokeTime === 0 || timeSinceLastInvoke >= wait) {
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }

        if (leading) {
          return invokeFunc(time);
        }
      }

      // Programar trailing edge si no hay timer activo
      if (trailing && timeoutId === null) {
        const remaining = wait - timeSinceLastInvoke;
        timeoutId = setTimeout(trailingEdge, remaining > 0 ? remaining : wait);
      }

      return result;
    }

    throttled.cancel = function () {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      lastInvokeTime = 0;
      lastCallTime = 0;
      lastArgs = null;
      lastThis = null;
    };

    throttled.flush = function () {
      if (timeoutId !== null) {
        return trailingEdge();
      }
      return result;
    };

    throttled._id = id;

    throttledFunctions.set(id, {
      fn: throttled,
      originalFn: fn,
      wait,
      options
    });

    return throttled;
  }

  // ============================================================
  // HELPERS ESPECIALIZADOS
  // ============================================================

  /**
   * Debounce optimizado para eventos de input.
   * Usa leading: false, trailing: true por defecto.
   */
  function debounceInput(fn, wait = 300) {
    return debounce(fn, wait, { leading: false, trailing: true });
  }

  /**
   * Debounce optimizado para resize/scroll.
   * Usa maxWait para garantizar ejecución periódica.
   */
  function debounceResize(fn, wait = 150) {
    return debounce(fn, wait, { leading: true, trailing: true, maxWait: 300 });
  }

  /**
   * Throttle optimizado para scroll.
   * Ejecuta inmediatamente y luego throttlea.
   */
  function throttleScroll(fn, wait = 100) {
    return throttle(fn, wait, { leading: true, trailing: true });
  }

  /**
   * Throttle optimizado para animaciones (60fps target).
   */
  function throttleAnimation(fn) {
    return throttle(fn, 16, { leading: true, trailing: false });
  }

  /**
   * Throttle optimizado para eventos de mouse move.
   */
  function throttleMouseMove(fn, wait = 50) {
    return throttle(fn, wait, { leading: true, trailing: true });
  }

  /**
   * Debounce con Promise para uso async.
   * @param {Function} fn - Función async a debounce
   * @param {number} wait - Tiempo de espera
   * @returns {Function} Función que retorna Promise
   */
  function debounceAsync(fn, wait = 100) {
    let timeoutId = null;
    let resolvers = [];

    return function (...args) {
      return new Promise((resolve, reject) => {
        resolvers.push({ resolve, reject });

        if (timeoutId !== null) {
          clearTimeout(timeoutId);
        }

        timeoutId = setTimeout(async () => {
          timeoutId = null;
          const currentResolvers = resolvers;
          resolvers = [];

          try {
            const result = await fn.apply(this, args);
            currentResolvers.forEach(r => r.resolve(result));
          } catch (error) {
            currentResolvers.forEach(r => r.reject(error));
          }
        }, wait);
      });
    };
  }

  // ============================================================
  // FRAME-BASED THROTTLING
  // ============================================================

  /**
   * Throttle basado en requestAnimationFrame.
   * Garantiza ejecución sincronizada con el frame rate.
   */
  function rafThrottle(fn) {
    let rafId = null;
    let lastArgs = null;
    let lastThis = null;

    const id = ++idCounter;

    function throttled(...args) {
      lastArgs = args;
      lastThis = this;

      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          fn.apply(lastThis, lastArgs);
        });
      }
    }

    throttled.cancel = function () {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastArgs = null;
      lastThis = null;
    };

    throttled._id = id;

    return throttled;
  }

  /**
   * Ejecuta función en el próximo frame idle.
   * Usa requestIdleCallback cuando está disponible.
   */
  function idleDebounce(fn, options = {}) {
    const { timeout = 1000 } = options;
    let idleId = null;

    const requestIdle = window.requestIdleCallback ||
      ((cb) => setTimeout(cb, 1));
    const cancelIdle = window.cancelIdleCallback ||
      ((id) => clearTimeout(id));

    function debounced(...args) {
      if (idleId !== null) {
        cancelIdle(idleId);
      }

      idleId = requestIdle(() => {
        idleId = null;
        fn.apply(this, args);
      }, { timeout });
    }

    debounced.cancel = function () {
      if (idleId !== null) {
        cancelIdle(idleId);
        idleId = null;
      }
    };

    return debounced;
  }

  // ============================================================
  // CLEANUP Y STATS
  // ============================================================

  /**
   * Cancela todas las funciones debounced pendientes.
   */
  function cancelAllDebounced() {
    let cancelled = 0;
    for (const [id, entry] of debouncedFunctions) {
      if (entry.fn.pending && entry.fn.pending()) {
        entry.fn.cancel();
        cancelled++;
      }
    }
    return cancelled;
  }

  /**
   * Cancela todas las funciones throttled pendientes.
   */
  function cancelAllThrottled() {
    let cancelled = 0;
    for (const [id, entry] of throttledFunctions) {
      entry.fn.cancel();
      cancelled++;
    }
    return cancelled;
  }

  /**
   * Limpia el registry de funciones.
   */
  function clear() {
    cancelAllDebounced();
    cancelAllThrottled();
    debouncedFunctions.clear();
    throttledFunctions.clear();
  }

  /**
   * Obtiene estadísticas del módulo.
   */
  function getStats() {
    let pendingDebounced = 0;
    for (const [id, entry] of debouncedFunctions) {
      if (entry.fn.pending && entry.fn.pending()) {
        pendingDebounced++;
      }
    }

    return {
      totalDebounced: debouncedFunctions.size,
      totalThrottled: throttledFunctions.size,
      pendingDebounced,
      total: debouncedFunctions.size + throttledFunctions.size
    };
  }

  // API pública
  window.DebounceThrottle = {
    // Core
    debounce,
    throttle,
    // Helpers especializados
    debounceInput,
    debounceResize,
    throttleScroll,
    throttleAnimation,
    throttleMouseMove,
    debounceAsync,
    // Frame-based
    rafThrottle,
    idleDebounce,
    // Cleanup
    cancelAllDebounced,
    cancelAllThrottled,
    clear,
    getStats
  };

  // Aliases individuales para acceso directo
  window.debounce = debounce;
  window.throttle = throttle;
  window.rafThrottle = rafThrottle;
})();
