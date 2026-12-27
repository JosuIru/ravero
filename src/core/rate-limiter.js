/**
 * Rate Limiter Module
 * Controla la frecuencia de ejecución de funciones.
 * Previene sobrecarga por llamadas excesivas.
 */

(function () {
  "use strict";

  const limiters = new Map();

  /**
   * Crea un rate limiter.
   * @param {string} id - Identificador único
   * @param {Object} options - Opciones
   * @param {number} options.maxCalls - Máximo de llamadas permitidas
   * @param {number} options.windowMs - Ventana de tiempo en ms
   * @param {string} options.strategy - 'sliding' o 'fixed'
   * @returns {Object} Limiter instance
   */
  function create(id, options = {}) {
    const {
      maxCalls = 10,
      windowMs = 1000,
      strategy = "sliding"
    } = options;

    const limiter = {
      id,
      maxCalls,
      windowMs,
      strategy,
      calls: [],
      blocked: 0,
      allowed: 0
    };

    limiters.set(id, limiter);
    return limiter;
  }

  /**
   * Verifica si una llamada está permitida.
   * @param {string} id - ID del limiter
   * @returns {boolean} true si permitida
   */
  function check(id) {
    const limiter = limiters.get(id);
    if (!limiter) return true;

    const now = Date.now();

    if (limiter.strategy === "sliding") {
      // Limpiar llamadas fuera de la ventana
      limiter.calls = limiter.calls.filter(t => now - t < limiter.windowMs);
    } else {
      // Fixed window: resetear si pasó la ventana
      if (limiter.calls.length > 0 && now - limiter.calls[0] >= limiter.windowMs) {
        limiter.calls = [];
      }
    }

    return limiter.calls.length < limiter.maxCalls;
  }

  /**
   * Registra una llamada y verifica si está permitida.
   * @param {string} id - ID del limiter
   * @returns {boolean} true si permitida
   */
  function acquire(id) {
    if (!check(id)) {
      const limiter = limiters.get(id);
      if (limiter) limiter.blocked++;
      return false;
    }

    const limiter = limiters.get(id);
    if (limiter) {
      limiter.calls.push(Date.now());
      limiter.allowed++;
    }

    return true;
  }

  /**
   * Ejecuta una función si el rate limit lo permite.
   * @param {string} id - ID del limiter
   * @param {Function} fn - Función a ejecutar
   * @param {*} fallback - Valor a retornar si bloqueado
   * @returns {*} Resultado de fn o fallback
   */
  function execute(id, fn, fallback = undefined) {
    if (!acquire(id)) {
      return fallback;
    }
    return fn();
  }

  /**
   * Crea un wrapper que aplica rate limiting.
   * @param {string} id - ID del limiter
   * @param {Function} fn - Función a wrappear
   * @param {Object} options - Opciones del limiter
   * @returns {Function} Función con rate limiting
   */
  function wrap(id, fn, options = {}) {
    if (!limiters.has(id)) {
      create(id, options);
    }

    return function (...args) {
      if (!acquire(id)) {
        return undefined;
      }
      return fn.apply(this, args);
    };
  }

  /**
   * Calcula el tiempo hasta que se permita la siguiente llamada.
   * @param {string} id - ID del limiter
   * @returns {number} ms hasta próxima llamada permitida (0 si ya permitida)
   */
  function getWaitTime(id) {
    const limiter = limiters.get(id);
    if (!limiter || check(id)) return 0;

    const now = Date.now();
    const oldestCall = Math.min(...limiter.calls);

    return Math.max(0, limiter.windowMs - (now - oldestCall));
  }

  /**
   * Espera hasta que se permita la siguiente llamada.
   * @param {string} id - ID del limiter
   * @returns {Promise<void>}
   */
  async function waitForSlot(id) {
    const waitTime = getWaitTime(id);
    if (waitTime > 0) {
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }

  /**
   * Ejecuta con retry automático si está limitado.
   * @param {string} id - ID del limiter
   * @param {Function} fn - Función a ejecutar
   * @param {number} maxRetries - Máximo de reintentos
   * @returns {Promise<*>}
   */
  async function executeWithRetry(id, fn, maxRetries = 3) {
    for (let i = 0; i <= maxRetries; i++) {
      if (acquire(id)) {
        return fn();
      }
      await waitForSlot(id);
    }
    throw new Error(`Rate limit exceeded for "${id}" after ${maxRetries} retries`);
  }

  /**
   * Obtiene estadísticas de un limiter.
   * @param {string} id - ID del limiter
   */
  function getStats(id) {
    const limiter = limiters.get(id);
    if (!limiter) return null;

    const now = Date.now();
    const activeCalls = limiter.calls.filter(t => now - t < limiter.windowMs).length;

    return {
      id: limiter.id,
      maxCalls: limiter.maxCalls,
      windowMs: limiter.windowMs,
      strategy: limiter.strategy,
      currentCalls: activeCalls,
      available: limiter.maxCalls - activeCalls,
      totalAllowed: limiter.allowed,
      totalBlocked: limiter.blocked,
      blockRate: limiter.allowed + limiter.blocked > 0
        ? ((limiter.blocked / (limiter.allowed + limiter.blocked)) * 100).toFixed(1) + "%"
        : "0%"
    };
  }

  /**
   * Obtiene estadísticas de todos los limiters.
   */
  function getAllStats() {
    const result = {};
    for (const id of limiters.keys()) {
      result[id] = getStats(id);
    }
    return result;
  }

  /**
   * Resetea un limiter.
   * @param {string} id - ID del limiter
   */
  function reset(id) {
    const limiter = limiters.get(id);
    if (limiter) {
      limiter.calls = [];
      limiter.blocked = 0;
      limiter.allowed = 0;
    }
  }

  /**
   * Elimina un limiter.
   * @param {string} id - ID del limiter
   */
  function remove(id) {
    return limiters.delete(id);
  }

  /**
   * Limpia todos los limiters.
   */
  function clear() {
    limiters.clear();
  }

  // Limiters pre-configurados comunes
  create("api", { maxCalls: 10, windowMs: 1000 });
  create("ui-update", { maxCalls: 60, windowMs: 1000 });
  create("storage", { maxCalls: 20, windowMs: 1000 });
  create("audio", { maxCalls: 100, windowMs: 1000 });

  // API pública
  window.RateLimiter = {
    create,
    check,
    acquire,
    execute,
    wrap,
    getWaitTime,
    waitForSlot,
    executeWithRetry,
    getStats,
    getAllStats,
    reset,
    remove,
    clear
  };

  // Alias
  window.RL = window.RateLimiter;
})();
