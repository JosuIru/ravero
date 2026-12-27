/**
 * Worker Pool Module
 * Pool de Web Workers para procesamiento paralelo de tareas pesadas.
 * Ideal para análisis de audio, FFT, generación de samples, etc.
 */

(function () {
  "use strict";

  // Si no hay soporte para Workers, crear API mock
  if (typeof Worker === "undefined") {
    window.WorkerPool = {
      submit: (task, data) => Promise.resolve(data),
      submitBatch: (task, items) => Promise.resolve(items),
      getStats: () => ({ supported: false }),
      terminate: () => {}
    };
    return;
  }

  const DEFAULT_POOL_SIZE = navigator.hardwareConcurrency || 4;
  const MAX_QUEUE_SIZE = 1000;

  // Pool de workers por tarea
  const pools = new Map();
  let taskIdCounter = 0;

  // Stats globales
  let totalTasksSubmitted = 0;
  let totalTasksCompleted = 0;
  let totalTasksFailed = 0;

  /**
   * Crea un worker inline desde una función.
   * @param {Function} fn - Función que se ejecutará en el worker
   * @returns {Worker}
   */
  function createInlineWorker(fn) {
    const fnString = fn.toString();
    const blob = new Blob(
      [
        `
        self.onmessage = function(e) {
          const { taskId, data, fn } = e.data;
          try {
            const workerFn = new Function('return ' + fn)();
            const result = workerFn(data);

            if (result && typeof result.then === 'function') {
              result
                .then(r => self.postMessage({ taskId, success: true, result: r }))
                .catch(err => self.postMessage({ taskId, success: false, error: err.message }));
            } else {
              self.postMessage({ taskId, success: true, result });
            }
          } catch (err) {
            self.postMessage({ taskId, success: false, error: err.message });
          }
        };
      `
      ],
      { type: "application/javascript" }
    );
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    // El worker ya retuvo su propia referencia al recurso; revocar evita la
    // fuga de blob URLs (antes nunca se revocaban, una por worker creado/recreado).
    URL.revokeObjectURL(url);
    return worker;
  }

  /**
   * Conecta los handlers onmessage/onerror a un worker. Se usa tanto al crear
   * el pool como al recrear un worker tras un error: antes la recreación olvidaba
   * reasignar los handlers, dejando promesas colgadas para siempre.
   */
  function attachWorkerHandlers(worker, pool, name, scriptUrl) {
    worker.onmessage = (e) => {
      const { taskId, success, result, error } = e.data;
      worker._currentTaskId = null;
      const taskEntry = pool.pendingTasks.get(taskId);

      if (taskEntry) {
        const executionTime = performance.now() - taskEntry.startTime;
        pool.pendingTasks.delete(taskId);

        // Actualizar stats
        pool.stats.avgExecutionTime =
          (pool.stats.avgExecutionTime * pool.stats.completed + executionTime) /
          (pool.stats.completed + 1);

        if (success) {
          pool.stats.completed++;
          totalTasksCompleted++;
          taskEntry.resolve(result);
        } else {
          pool.stats.failed++;
          totalTasksFailed++;
          taskEntry.reject(new Error(error));
        }
      }

      // Devolver worker al pool
      pool.available.push(worker);
      processQueue(pool);
    };

    worker.onerror = (e) => {
      console.error(`[WorkerPool:${name}] Worker error:`, e.message);
      const index = worker._poolIndex;

      // Rechazar la tarea que estaba en vuelo en este worker; de lo contrario
      // su promesa queda colgada para siempre en pendingTasks.
      const failedTaskId = worker._currentTaskId;
      if (failedTaskId != null) {
        const taskEntry = pool.pendingTasks.get(failedTaskId);
        if (taskEntry) {
          pool.pendingTasks.delete(failedTaskId);
          pool.stats.failed++;
          totalTasksFailed++;
          taskEntry.reject(new Error(e.message || "Worker error"));
        }
      }

      worker.terminate();
      // Quitar el worker muerto de available si estaba ahí (error en idle).
      const availIdx = pool.available.indexOf(worker);
      if (availIdx !== -1) pool.available.splice(availIdx, 1);

      const newWorker = scriptUrl
        ? new Worker(scriptUrl)
        : createInlineWorker((data) => data);
      newWorker._poolIndex = index;
      attachWorkerHandlers(newWorker, pool, name, scriptUrl);
      pool.workers[index] = newWorker;
      pool.available.push(newWorker);
      processQueue(pool);
    };
  }

  /**
   * Crea un pool de workers.
   * @param {string} name - Nombre del pool
   * @param {Object} options - Opciones
   * @param {number} options.size - Número de workers
   * @param {string} options.scriptUrl - URL del script del worker (opcional)
   * @returns {Object} Pool instance
   */
  function createPool(name, options = {}) {
    if (pools.has(name)) {
      return pools.get(name);
    }

    const { size = DEFAULT_POOL_SIZE, scriptUrl = null } = options;

    const pool = {
      name,
      workers: [],
      available: [],
      taskQueue: [],
      pendingTasks: new Map(),
      stats: {
        submitted: 0,
        completed: 0,
        failed: 0,
        avgExecutionTime: 0
      }
    };

    // Crear workers
    for (let i = 0; i < size; i++) {
      const worker = scriptUrl
        ? new Worker(scriptUrl)
        : createInlineWorker((data) => data);

      worker._poolIndex = i;
      attachWorkerHandlers(worker, pool, name, scriptUrl);

      pool.workers.push(worker);
      pool.available.push(worker);
    }

    pools.set(name, pool);
    return pool;
  }

  /**
   * Procesa la cola de tareas pendientes.
   */
  function processQueue(pool) {
    while (pool.available.length > 0 && pool.taskQueue.length > 0) {
      const worker = pool.available.pop();
      const task = pool.taskQueue.shift();

      pool.pendingTasks.set(task.taskId, {
        resolve: task.resolve,
        reject: task.reject,
        startTime: performance.now()
      });

      // Rastrear qué tarea ejecuta cada worker para poder rechazarla si el
      // worker muere (onerror) en vez de dejar la promesa colgada.
      worker._currentTaskId = task.taskId;

      worker.postMessage({
        taskId: task.taskId,
        data: task.data,
        fn: task.fn.toString()
      });
    }
  }

  /**
   * Envía una tarea al pool.
   * @param {string} poolName - Nombre del pool
   * @param {Function} fn - Función a ejecutar
   * @param {*} data - Datos para la función
   * @returns {Promise} Resultado de la ejecución
   */
  function submit(poolName, fn, data) {
    let pool = pools.get(poolName);

    if (!pool) {
      pool = createPool(poolName);
    }

    if (pool.taskQueue.length >= MAX_QUEUE_SIZE) {
      return Promise.reject(new Error("Task queue is full"));
    }

    const taskId = ++taskIdCounter;
    pool.stats.submitted++;
    totalTasksSubmitted++;

    return new Promise((resolve, reject) => {
      pool.taskQueue.push({
        taskId,
        fn,
        data,
        resolve,
        reject
      });

      processQueue(pool);
    });
  }

  /**
   * Envía múltiples tareas en lote.
   * @param {string} poolName - Nombre del pool
   * @param {Function} fn - Función a ejecutar
   * @param {Array} items - Array de datos
   * @returns {Promise<Array>} Array de resultados
   */
  function submitBatch(poolName, fn, items) {
    return Promise.all(items.map((item) => submit(poolName, fn, item)));
  }

  /**
   * Ejecuta una función en paralelo sobre un array.
   * @param {string} poolName - Nombre del pool
   * @param {Array} items - Items a procesar
   * @param {Function} fn - Función a aplicar
   * @param {number} chunkSize - Tamaño del chunk por worker
   * @returns {Promise<Array>} Resultados combinados
   */
  function parallelMap(poolName, items, fn, chunkSize = 100) {
    const chunks = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      chunks.push(items.slice(i, i + chunkSize));
    }

    const chunkFn = (chunk) => chunk.map(fn);

    return submitBatch(poolName, chunkFn, chunks).then((results) =>
      results.flat()
    );
  }

  /**
   * Ejecuta reduce en paralelo.
   * @param {string} poolName - Nombre del pool
   * @param {Array} items - Items a reducir
   * @param {Function} reduceFn - Función reducer
   * @param {*} initialValue - Valor inicial
   * @param {number} chunkSize - Tamaño del chunk
   */
  async function parallelReduce(
    poolName,
    items,
    reduceFn,
    initialValue,
    chunkSize = 100
  ) {
    const chunks = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      chunks.push(items.slice(i, i + chunkSize));
    }

    const chunkReduceFn = (chunk) =>
      chunk.reduce((acc, item) => reduceFn(acc, item), initialValue);

    const partialResults = await submitBatch(poolName, chunkReduceFn, chunks);

    // Reducir los resultados parciales
    return partialResults.reduce(
      (acc, partial) => reduceFn(acc, partial),
      initialValue
    );
  }

  // ============================================================
  // TAREAS DE AUDIO PRE-DEFINIDAS
  // ============================================================

  /**
   * Calcula el RMS de un buffer de audio.
   */
  function computeRMS(samples) {
    return submit("audio", (data) => {
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        sum += data[i] * data[i];
      }
      return Math.sqrt(sum / data.length);
    }, samples);
  }

  /**
   * Calcula el pico máximo de un buffer.
   */
  function computePeak(samples) {
    return submit("audio", (data) => {
      let peak = 0;
      for (let i = 0; i < data.length; i++) {
        const abs = Math.abs(data[i]);
        if (abs > peak) peak = abs;
      }
      return peak;
    }, samples);
  }

  /**
   * Normaliza un buffer de audio.
   */
  function normalizeBuffer(samples, targetPeak = 1.0) {
    return submit("audio", ({ buffer, target }) => {
      let peak = 0;
      for (let i = 0; i < buffer.length; i++) {
        const abs = Math.abs(buffer[i]);
        if (abs > peak) peak = abs;
      }
      const scale = peak > 0 ? target / peak : 1;
      const result = new Float32Array(buffer.length);
      for (let i = 0; i < buffer.length; i++) {
        result[i] = buffer[i] * scale;
      }
      return result;
    }, { buffer: samples, target: targetPeak });
  }

  /**
   * Mezcla dos buffers de audio.
   */
  function mixBuffers(buffer1, buffer2, mix = 0.5) {
    return submit("audio", ({ b1, b2, ratio }) => {
      const length = Math.min(b1.length, b2.length);
      const result = new Float32Array(length);
      const mix1 = 1 - ratio;
      const mix2 = ratio;
      for (let i = 0; i < length; i++) {
        result[i] = b1[i] * mix1 + b2[i] * mix2;
      }
      return result;
    }, { b1: buffer1, b2: buffer2, ratio: mix });
  }

  // ============================================================
  // GESTIÓN Y STATS
  // ============================================================

  /**
   * Obtiene estadísticas de un pool específico.
   */
  function getPoolStats(poolName) {
    const pool = pools.get(poolName);
    if (!pool) return null;

    return {
      name: pool.name,
      workerCount: pool.workers.length,
      availableWorkers: pool.available.length,
      queueLength: pool.taskQueue.length,
      pendingTasks: pool.pendingTasks.size,
      ...pool.stats,
      avgExecutionTime: pool.stats.avgExecutionTime.toFixed(2) + "ms"
    };
  }

  /**
   * Obtiene estadísticas globales.
   */
  function getStats() {
    const poolStats = {};
    for (const [name, pool] of pools) {
      poolStats[name] = getPoolStats(name);
    }

    return {
      supported: true,
      poolCount: pools.size,
      totalTasksSubmitted,
      totalTasksCompleted,
      totalTasksFailed,
      successRate:
        totalTasksSubmitted > 0
          ? ((totalTasksCompleted / totalTasksSubmitted) * 100).toFixed(1) + "%"
          : "N/A",
      pools: poolStats
    };
  }

  /**
   * Termina un pool específico.
   */
  function terminatePool(poolName) {
    const pool = pools.get(poolName);
    if (!pool) return false;

    pool.workers.forEach((worker) => worker.terminate());
    pools.delete(poolName);
    return true;
  }

  /**
   * Termina todos los pools.
   */
  function terminateAll() {
    for (const [name, pool] of pools) {
      pool.workers.forEach((worker) => worker.terminate());
    }
    pools.clear();
  }

  // Pools perezosos: submit()/computeRMS()/etc. crean el pool on-demand vía
  // createPool. Antes se instanciaban DEFAULT_POOL_SIZE + 2 workers al cargar el
  // módulo aunque nunca se usaran, reservando hilos/memoria de forma constante.

  // API pública
  window.WorkerPool = {
    // Gestión de pools
    createPool,
    terminatePool,
    terminateAll,
    // Envío de tareas
    submit,
    submitBatch,
    parallelMap,
    parallelReduce,
    // Tareas de audio
    computeRMS,
    computePeak,
    normalizeBuffer,
    mixBuffers,
    // Stats
    getPoolStats,
    getStats,
    // Constantes
    DEFAULT_POOL_SIZE,
    MAX_QUEUE_SIZE
  };

  // Alias
  window.WP = window.WorkerPool;
})();
