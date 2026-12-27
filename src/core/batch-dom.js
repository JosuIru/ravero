/**
 * Batch DOM Module
 * Agrupa múltiples actualizaciones DOM para minimizar reflows/repaints.
 * Ejecuta cambios en un solo frame de animación.
 */

(function () {
  "use strict";

  const readQueue = [];
  const writeQueue = [];
  let frameScheduled = false;
  let readCount = 0;
  let writeCount = 0;
  let batchCount = 0;

  /**
   * Programa una operación de lectura DOM.
   * Las lecturas se ejecutan antes de las escrituras para evitar forced reflows.
   * @param {Function} fn - Función de lectura
   * @returns {Promise} - Se resuelve con el valor retornado
   */
  function read(fn) {
    return new Promise((resolve, reject) => {
      readQueue.push({
        fn,
        resolve,
        reject
      });
      scheduleFrame();
    });
  }

  /**
   * Programa una operación de escritura DOM.
   * Las escrituras se agrupan y ejecutan después de todas las lecturas.
   * @param {Function} fn - Función de escritura
   * @returns {Promise}
   */
  function write(fn) {
    return new Promise((resolve, reject) => {
      writeQueue.push({
        fn,
        resolve,
        reject
      });
      scheduleFrame();
    });
  }

  /**
   * Programa el procesamiento de las colas.
   */
  function scheduleFrame() {
    if (frameScheduled) return;
    frameScheduled = true;

    requestAnimationFrame(processQueues);
  }

  /**
   * Procesa todas las operaciones pendientes.
   */
  function processQueues() {
    frameScheduled = false;
    batchCount++;

    // Fase 1: Ejecutar todas las lecturas
    const reads = readQueue.splice(0, readQueue.length);
    for (const task of reads) {
      try {
        const result = task.fn();
        task.resolve(result);
        readCount++;
      } catch (error) {
        task.reject(error);
      }
    }

    // Fase 2: Ejecutar todas las escrituras
    const writes = writeQueue.splice(0, writeQueue.length);
    for (const task of writes) {
      try {
        const result = task.fn();
        task.resolve(result);
        writeCount++;
      } catch (error) {
        task.reject(error);
      }
    }
  }

  /**
   * Ejecuta una operación de lectura-escritura atómica.
   * Útil cuando necesitas leer algo y luego escribir basándote en eso.
   * @param {Function} readFn - Función de lectura
   * @param {Function} writeFn - Función de escritura (recibe resultado de lectura)
   */
  async function readThenWrite(readFn, writeFn) {
    const readResult = await read(readFn);
    return write(() => writeFn(readResult));
  }

  /**
   * Agrupa múltiples escrituras en una sola operación.
   * @param {Function[]} fns - Array de funciones de escritura
   */
  function writeAll(fns) {
    return write(() => {
      for (const fn of fns) {
        fn();
      }
    });
  }

  /**
   * Medición de layout: lee propiedades que fuerzan reflow.
   * Uso: const rect = await BatchDOM.measure(() => el.getBoundingClientRect())
   * @param {Function} fn - Función que lee propiedades de layout
   */
  function measure(fn) {
    return read(fn);
  }

  /**
   * Mutación de DOM: escribe cambios sin causar forced reflow.
   * Uso: await BatchDOM.mutate(() => { el.style.width = '100px' })
   * @param {Function} fn - Función que modifica el DOM
   */
  function mutate(fn) {
    return write(fn);
  }

  /**
   * Ejecuta cambios inmediatamente sin batching.
   * Usar solo cuando sea absolutamente necesario.
   * @param {Function} fn - Función a ejecutar
   */
  function immediate(fn) {
    return fn();
  }

  /**
   * Limpia las colas pendientes.
   */
  function clear() {
    readQueue.length = 0;
    writeQueue.length = 0;
    frameScheduled = false;
  }

  /**
   * Obtiene estadísticas del sistema.
   */
  function getStats() {
    return {
      pendingReads: readQueue.length,
      pendingWrites: writeQueue.length,
      totalReads: readCount,
      totalWrites: writeCount,
      totalBatches: batchCount,
      avgOpsPerBatch: batchCount > 0
        ? ((readCount + writeCount) / batchCount).toFixed(1)
        : "N/A"
    };
  }

  // Helpers para operaciones comunes

  /**
   * Actualiza el texto de un elemento de forma batched.
   * @param {string} selector - Selector CSS o ID
   * @param {string} text - Nuevo texto
   */
  function setText(selector, text) {
    return write(() => {
      const el = selector.startsWith("#")
        ? document.getElementById(selector.slice(1))
        : document.querySelector(selector);
      if (el) el.textContent = text;
    });
  }

  /**
   * Actualiza múltiples estilos de forma batched.
   * @param {Element|string} target - Elemento o selector
   * @param {Object} styles - Objeto con propiedades CSS
   */
  function setStyles(target, styles) {
    return write(() => {
      const el = typeof target === "string"
        ? document.querySelector(target)
        : target;
      if (!el) return;

      for (const [prop, value] of Object.entries(styles)) {
        el.style[prop] = value;
      }
    });
  }

  /**
   * Añade/quita clases de forma batched.
   * @param {Element|string} target - Elemento o selector
   * @param {Object} classes - {className: true/false}
   */
  function setClasses(target, classes) {
    return write(() => {
      const el = typeof target === "string"
        ? document.querySelector(target)
        : target;
      if (!el) return;

      for (const [className, add] of Object.entries(classes)) {
        el.classList.toggle(className, add);
      }
    });
  }

  // API pública
  window.BatchDOM = {
    read,
    write,
    readThenWrite,
    writeAll,
    measure,
    mutate,
    immediate,
    clear,
    getStats,
    // Helpers
    setText,
    setStyles,
    setClasses
  };
})();
