/**
 * Animation Loop Module
 * Sistema centralizado de animaciones con un solo requestAnimationFrame.
 * Reduce overhead de múltiples RAF callbacks.
 */

(function () {
  "use strict";

  const callbacks = new Map();
  let rafId = null;
  let isRunning = false;
  let frameCount = 0;
  let lastFrameTime = 0;
  let fps = 0;
  let callbackIdCounter = 0;

  /**
   * Loop principal de animación.
   */
  function loop(timestamp) {
    if (!isRunning) return;

    // Calcular FPS
    if (lastFrameTime > 0) {
      const delta = timestamp - lastFrameTime;
      fps = Math.round(1000 / delta);
    }
    lastFrameTime = timestamp;
    frameCount++;

    // Ejecutar todos los callbacks
    let activeCallbackCount = 0;
    for (const [id, entry] of callbacks) {
      if (!entry.active) continue;
      activeCallbackCount++;

      // Verificar throttle
      if (entry.throttle > 0) {
        if (frameCount % entry.throttle !== 0) continue;
      }

      try {
        const shouldContinue = entry.callback(timestamp, frameCount, fps);

        // Si retorna false explícitamente, remover
        if (shouldContinue === false) {
          callbacks.delete(id);
        }
      } catch (error) {
        console.error(`[AnimationLoop] Error en callback "${entry.name}":`, error);
      }
    }

    // Continuar el loop solo si queda algún callback ACTIVO. Antes seguía
    // programando rAF mientras callbacks.size > 0 aunque todos estuvieran
    // pausados (active:false) → quemaba un frame por vuelta sin trabajo útil.
    // resume() reanuda el loop cuando se reactiva un callback.
    if (activeCallbackCount > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      stop();
    }
  }

  /**
   * Inicia el loop de animación.
   */
  function start() {
    if (isRunning) return;
    isRunning = true;
    lastFrameTime = 0;
    rafId = requestAnimationFrame(loop);
  }

  /**
   * Detiene el loop de animación.
   */
  function stop() {
    isRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /**
   * Registra un callback de animación.
   * @param {Function} callback - Función a ejecutar cada frame
   * @param {Object} options - Opciones
   * @param {string} options.name - Nombre para debugging
   * @param {number} options.throttle - Ejecutar cada N frames (1=cada frame)
   * @param {boolean} options.autoStart - Iniciar loop automáticamente
   * @returns {number} ID del callback
   */
  function register(callback, options = {}) {
    const id = ++callbackIdCounter;
    const entry = {
      id,
      callback,
      name: options.name || `callback_${id}`,
      throttle: options.throttle || 0,
      active: true,
      registeredAt: performance.now()
    };

    callbacks.set(id, entry);

    // Auto-iniciar si es necesario
    if (options.autoStart !== false && !isRunning) {
      start();
    }

    return id;
  }

  /**
   * Desregistra un callback.
   * @param {number} id - ID del callback
   */
  function unregister(id) {
    const removed = callbacks.delete(id);

    // Detener loop si no quedan callbacks
    if (callbacks.size === 0) {
      stop();
    }

    return removed;
  }

  /**
   * Pausa un callback sin removerlo.
   * @param {number} id - ID del callback
   */
  function pause(id) {
    const entry = callbacks.get(id);
    if (entry) entry.active = false;
  }

  /**
   * Reanuda un callback pausado.
   * @param {number} id - ID del callback
   */
  function resume(id) {
    const entry = callbacks.get(id);
    if (entry) {
      entry.active = true;
      // Reanudar el loop si se había detenido porque no quedaban callbacks activos.
      if (!isRunning) start();
    }
  }

  /**
   * Ejecuta una animación con duración definida.
   * @param {Function} callback - fn(progress, elapsed) donde progress es 0-1
   * @param {number} duration - Duración en ms
   * @param {Function} easing - Función de easing (default: linear)
   * @returns {Promise} Se resuelve cuando termina
   */
  function animate(callback, duration, easing = linear) {
    return new Promise((resolve) => {
      const startTime = performance.now();

      const id = register((timestamp) => {
        const elapsed = timestamp - startTime;
        const rawProgress = Math.min(elapsed / duration, 1);
        const progress = easing(rawProgress);

        callback(progress, elapsed);

        if (rawProgress >= 1) {
          unregister(id);
          resolve();
          return false;
        }
      }, { name: "tween", autoStart: true });
    });
  }

  /**
   * Ejecuta una función en el próximo frame.
   * @param {Function} callback - Función a ejecutar
   */
  function nextFrame(callback) {
    return new Promise((resolve) => {
      const id = register((timestamp) => {
        callback(timestamp);
        resolve(timestamp);
        return false; // Auto-remove
      }, { autoStart: true });
    });
  }

  // ============================================================
  // FUNCIONES DE EASING
  // ============================================================

  function linear(t) {
    return t;
  }

  function easeInQuad(t) {
    return t * t;
  }

  function easeOutQuad(t) {
    return t * (2 - t);
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function easeInCubic(t) {
    return t * t * t;
  }

  function easeOutCubic(t) {
    return (--t) * t * t + 1;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
  }

  function easeOutElastic(t) {
    const p = 0.3;
    return Math.pow(2, -10 * t) * Math.sin((t - p / 4) * (2 * Math.PI) / p) + 1;
  }

  function easeOutBounce(t) {
    if (t < 1 / 2.75) {
      return 7.5625 * t * t;
    } else if (t < 2 / 2.75) {
      return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
    } else if (t < 2.5 / 2.75) {
      return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
    } else {
      return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
    }
  }

  /**
   * Obtiene estadísticas del loop.
   */
  function getStats() {
    return {
      isRunning,
      fps,
      frameCount,
      activeCallbacks: Array.from(callbacks.values()).filter(c => c.active).length,
      totalCallbacks: callbacks.size,
      callbacks: Array.from(callbacks.values()).map(c => ({
        id: c.id,
        name: c.name,
        active: c.active,
        throttle: c.throttle
      }))
    };
  }

  /**
   * Limpia todos los callbacks y detiene el loop.
   */
  function clear() {
    callbacks.clear();
    stop();
    frameCount = 0;
  }

  // API pública
  window.AnimationLoop = {
    // Control
    start,
    stop,
    register,
    unregister,
    pause,
    resume,
    // Helpers
    animate,
    nextFrame,
    // Stats
    getStats,
    clear,
    // Easing
    easing: {
      linear,
      easeInQuad,
      easeOutQuad,
      easeInOutQuad,
      easeInCubic,
      easeOutCubic,
      easeInOutCubic,
      easeOutElastic,
      easeOutBounce
    }
  };

  // Alias
  window.Anim = window.AnimationLoop;
})();
