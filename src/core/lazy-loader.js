/**
 * Lazy Loader Module
 * Sistema de carga diferida para módulos y funcionalidades no críticas.
 * Mejora el tiempo de carga inicial difiriendo trabajo no esencial.
 */

(function () {
  "use strict";

  const pendingTasks = new Map();
  const completedTasks = new Set();
  let idleCallbackSupported = typeof requestIdleCallback === "function";
  let isProcessing = false;

  /**
   * Registra una tarea para ejecución diferida.
   * @param {string} id - Identificador único de la tarea
   * @param {Function} task - Función a ejecutar
   * @param {Object} options - Opciones
   * @param {number} options.priority - Prioridad (1=alta, 5=baja)
   * @param {number} options.timeout - Timeout máximo en ms
   * @param {string[]} options.dependencies - IDs de tareas que deben completarse primero
   */
  function register(id, task, options = {}) {
    if (completedTasks.has(id)) {
      return false; // Ya ejecutada
    }

    const taskEntry = {
      id,
      task,
      priority: options.priority || 3,
      timeout: options.timeout || 5000,
      dependencies: options.dependencies || [],
      registeredAt: performance.now()
    };

    pendingTasks.set(id, taskEntry);
    return true;
  }

  /**
   * Ejecuta una tarea específica inmediatamente.
   * @param {string} id - ID de la tarea
   */
  function execute(id) {
    const entry = pendingTasks.get(id);
    if (!entry) {
      return completedTasks.has(id);
    }

    // Verificar dependencias
    for (const depId of entry.dependencies) {
      if (!completedTasks.has(depId)) {
        execute(depId); // Ejecutar dependencia primero
      }
    }

    try {
      entry.task();
      completedTasks.add(id);
      pendingTasks.delete(id);
      return true;
    } catch (error) {
      console.error(`[LazyLoader] Error ejecutando tarea "${id}":`, error);
      pendingTasks.delete(id);
      return false;
    }
  }

  /**
   * Procesa tareas pendientes durante tiempo idle.
   */
  function processIdle() {
    if (isProcessing || pendingTasks.size === 0) return;
    isProcessing = true;

    const processTask = (deadline) => {
      // Ordenar por prioridad
      const sorted = Array.from(pendingTasks.values())
        .filter(t => t.dependencies.every(d => completedTasks.has(d)))
        .sort((a, b) => a.priority - b.priority);

      while (sorted.length > 0 && (deadline.timeRemaining() > 5 || deadline.didTimeout)) {
        const entry = sorted.shift();
        execute(entry.id);
      }

      if (pendingTasks.size > 0) {
        scheduleIdleWork(processTask);
      } else {
        isProcessing = false;
      }
    };

    scheduleIdleWork(processTask);
  }

  /**
   * Programa trabajo para ejecutar durante tiempo idle.
   */
  function scheduleIdleWork(callback) {
    if (idleCallbackSupported) {
      requestIdleCallback(callback, { timeout: 2000 });
    } else {
      // Fallback: usar setTimeout con delay bajo
      setTimeout(() => {
        callback({
          timeRemaining: () => 10,
          didTimeout: false
        });
      }, 50);
    }
  }

  /**
   * Inicia el procesamiento de tareas pendientes.
   * Llamar después de que la UI inicial esté lista.
   */
  function start() {
    // Pequeño delay para permitir que el render inicial complete
    setTimeout(processIdle, 100);
  }

  /**
   * Ejecuta todas las tareas pendientes inmediatamente.
   * Útil cuando se necesita toda la funcionalidad ya.
   */
  function flush() {
    const sorted = Array.from(pendingTasks.values())
      .sort((a, b) => a.priority - b.priority);

    for (const entry of sorted) {
      execute(entry.id);
    }
  }

  /**
   * Verifica si una tarea específica está completa.
   * @param {string} id - ID de la tarea
   */
  function isComplete(id) {
    return completedTasks.has(id);
  }

  /**
   * Espera a que una tarea específica complete.
   * @param {string} id - ID de la tarea
   * @param {number} timeout - Timeout en ms
   * @returns {Promise<boolean>}
   */
  function waitFor(id, timeout = 10000) {
    return new Promise((resolve) => {
      if (completedTasks.has(id)) {
        resolve(true);
        return;
      }

      const startTime = performance.now();
      const check = () => {
        if (completedTasks.has(id)) {
          resolve(true);
        } else if (performance.now() - startTime > timeout) {
          // Intentar ejecutar directamente si hay timeout
          const success = execute(id);
          resolve(success);
        } else {
          setTimeout(check, 50);
        }
      };
      check();
    });
  }

  /**
   * Obtiene estadísticas del loader.
   */
  function getStats() {
    return {
      pending: pendingTasks.size,
      completed: completedTasks.size,
      pendingTasks: Array.from(pendingTasks.keys()),
      completedTasks: Array.from(completedTasks),
      isProcessing,
      idleCallbackSupported
    };
  }

  /**
   * Limpia todas las tareas (útil para testing).
   */
  function clear() {
    pendingTasks.clear();
    completedTasks.clear();
    isProcessing = false;
  }

  // Tareas comunes pre-definidas
  const COMMON_TASKS = {
    // Inicialización de tooltips (no crítico)
    TOOLTIPS: "init-tooltips",
    // Carga de presets de samples
    SAMPLE_PRESETS: "load-sample-presets",
    // Inicialización de atajos de teclado
    KEYBOARD_SHORTCUTS: "init-shortcuts",
    // Carga de configuración de MIDI
    MIDI_CONFIG: "load-midi-config",
    // Pre-calentar audio context
    AUDIO_WARMUP: "audio-warmup",
    // Inicializar sistemas de visualización
    VISUALIZERS: "init-visualizers"
  };

  // API pública
  window.LazyLoader = {
    register,
    execute,
    start,
    flush,
    isComplete,
    waitFor,
    getStats,
    clear,
    TASKS: COMMON_TASKS
  };
})();
