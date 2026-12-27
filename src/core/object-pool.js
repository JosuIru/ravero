/**
 * Object Pool Module
 * Reutiliza objetos para reducir garbage collection.
 * Especialmente útil para objetos creados frecuentemente.
 */

(function () {
  "use strict";

  const pools = new Map();
  let totalAcquired = 0;
  let totalReleased = 0;
  let totalCreated = 0;

  /**
   * Crea o obtiene un pool para un tipo específico.
   * @param {string} name - Nombre del pool
   * @param {Function} factory - Función que crea nuevos objetos
   * @param {Function} reset - Función que resetea un objeto para reutilización
   * @param {number} initialSize - Tamaño inicial del pool
   * @param {number} maxSize - Tamaño máximo del pool
   */
  function createPool(name, factory, reset = null, initialSize = 10, maxSize = 100) {
    if (pools.has(name)) {
      console.warn(`[ObjectPool] Pool "${name}" ya existe`);
      return pools.get(name);
    }

    const pool = {
      name,
      factory,
      reset: reset || ((obj) => obj),
      maxSize,
      available: [],
      inUse: new Set(),
      stats: {
        acquired: 0,
        released: 0,
        created: 0,
        maxInUse: 0
      }
    };

    // Pre-poblar el pool
    for (let i = 0; i < initialSize; i++) {
      pool.available.push(factory());
      pool.stats.created++;
      totalCreated++;
    }

    pools.set(name, pool);
    return pool;
  }

  /**
   * Obtiene un objeto del pool.
   * @param {string} name - Nombre del pool
   * @returns {*} Objeto del pool o nuevo si está vacío
   */
  function acquire(name) {
    const pool = pools.get(name);
    if (!pool) {
      console.warn(`[ObjectPool] Pool "${name}" no existe`);
      return null;
    }

    let obj;
    if (pool.available.length > 0) {
      obj = pool.available.pop();
    } else {
      obj = pool.factory();
      pool.stats.created++;
      totalCreated++;
    }

    pool.inUse.add(obj);
    pool.stats.acquired++;
    pool.stats.maxInUse = Math.max(pool.stats.maxInUse, pool.inUse.size);
    totalAcquired++;

    return obj;
  }

  /**
   * Devuelve un objeto al pool.
   * @param {string} name - Nombre del pool
   * @param {*} obj - Objeto a devolver
   */
  function release(name, obj) {
    const pool = pools.get(name);
    if (!pool) return false;

    if (!pool.inUse.has(obj)) {
      console.warn(`[ObjectPool] Objeto no pertenece al pool "${name}"`);
      return false;
    }

    pool.inUse.delete(obj);

    // Solo guardar si no excede maxSize
    if (pool.available.length < pool.maxSize) {
      pool.reset(obj);
      pool.available.push(obj);
    }

    pool.stats.released++;
    totalReleased++;

    return true;
  }

  /**
   * Ejecuta una función con un objeto del pool y lo devuelve automáticamente.
   * @param {string} name - Nombre del pool
   * @param {Function} fn - Función que recibe el objeto
   * @returns {*} Resultado de la función
   */
  function withPooled(name, fn) {
    const obj = acquire(name);
    try {
      return fn(obj);
    } finally {
      release(name, obj);
    }
  }

  /**
   * Pre-calienta un pool creando objetos adicionales.
   * @param {string} name - Nombre del pool
   * @param {number} count - Cantidad a crear
   */
  function warmup(name, count) {
    const pool = pools.get(name);
    if (!pool) return 0;

    let created = 0;
    const available = pool.maxSize - pool.available.length;
    const toCreate = Math.min(count, available);

    for (let i = 0; i < toCreate; i++) {
      pool.available.push(pool.factory());
      pool.stats.created++;
      totalCreated++;
      created++;
    }

    return created;
  }

  /**
   * Limpia objetos no utilizados de un pool.
   * @param {string} name - Nombre del pool
   * @param {number} keepCount - Cantidad a mantener
   */
  function shrink(name, keepCount = 10) {
    const pool = pools.get(name);
    if (!pool) return 0;

    const toRemove = Math.max(0, pool.available.length - keepCount);
    pool.available.splice(0, toRemove);

    return toRemove;
  }

  /**
   * Elimina un pool completamente.
   * @param {string} name - Nombre del pool
   */
  function destroyPool(name) {
    const pool = pools.get(name);
    if (!pool) return false;

    pool.available.length = 0;
    pool.inUse.clear();
    pools.delete(name);

    return true;
  }

  /**
   * Obtiene estadísticas de un pool específico.
   */
  function getPoolStats(name) {
    const pool = pools.get(name);
    if (!pool) return null;

    return {
      name: pool.name,
      available: pool.available.length,
      inUse: pool.inUse.size,
      maxSize: pool.maxSize,
      ...pool.stats,
      reuseRate: pool.stats.acquired > 0
        ? ((1 - pool.stats.created / pool.stats.acquired) * 100).toFixed(1) + "%"
        : "N/A"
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
      pools: pools.size,
      totalAcquired,
      totalReleased,
      totalCreated,
      globalReuseRate: totalAcquired > 0
        ? ((1 - totalCreated / totalAcquired) * 100).toFixed(1) + "%"
        : "N/A",
      byPool: poolStats
    };
  }

  // ============================================================
  // POOLS PRE-CONFIGURADOS COMUNES
  // ============================================================

  // Pool de arrays pequeños (útil para coordenadas, colores, etc.)
  createPool("smallArray", () => [], (arr) => { arr.length = 0; return arr; }, 20, 100);

  // Pool de objetos punto {x, y}
  createPool("point", () => ({ x: 0, y: 0 }), (p) => { p.x = 0; p.y = 0; return p; }, 20, 100);

  // Pool de objetos rect {x, y, width, height}
  createPool("rect", () => ({ x: 0, y: 0, width: 0, height: 0 }), (r) => {
    r.x = 0; r.y = 0; r.width = 0; r.height = 0;
    return r;
  }, 10, 50);

  // Pool de objetos color {r, g, b, a}
  createPool("color", () => ({ r: 0, g: 0, b: 0, a: 1 }), (c) => {
    c.r = 0; c.g = 0; c.b = 0; c.a = 1;
    return c;
  }, 10, 50);

  // Pool de eventos sintéticos
  createPool("event", () => ({ type: "", target: null, data: null }), (e) => {
    e.type = ""; e.target = null; e.data = null;
    return e;
  }, 10, 50);

  // API pública
  window.ObjectPool = {
    createPool,
    acquire,
    release,
    withPooled,
    warmup,
    shrink,
    destroyPool,
    getPoolStats,
    getStats,
    // Acceso directo a pools comunes
    pools: {
      smallArray: "smallArray",
      point: "point",
      rect: "rect",
      color: "color",
      event: "event"
    }
  };

  // Alias corto
  window.Pool = window.ObjectPool;
})();
