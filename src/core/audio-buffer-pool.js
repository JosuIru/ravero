/**
 * Audio Buffer Pool Module
 * Pool especializado para Float32Array y buffers de audio.
 * Reduce garbage collection en procesamiento de audio en tiempo real.
 */

(function () {
  "use strict";

  // Pools por tamaño de buffer
  const float32Pools = new Map();
  const int16Pools = new Map();
  const uint8Pools = new Map();

  let totalAcquired = 0;
  let totalReleased = 0;
  let totalCreated = 0;

  // Tamaños comunes pre-configurados
  const COMMON_SIZES = [128, 256, 512, 1024, 2048, 4096, 8192];
  const MAX_POOL_SIZE = 20; // Máximo buffers por tamaño

  /**
   * Obtiene o crea un pool para un tamaño específico.
   */
  function getPool(pools, size) {
    if (!pools.has(size)) {
      pools.set(size, {
        available: [],
        inUse: new Set(),
        stats: { acquired: 0, released: 0, created: 0 }
      });
    }
    return pools.get(size);
  }

  /**
   * Obtiene un Float32Array del pool.
   * @param {number} size - Tamaño del array
   * @returns {Float32Array}
   */
  function acquireFloat32(size) {
    const pool = getPool(float32Pools, size);
    let buffer;

    if (pool.available.length > 0) {
      buffer = pool.available.pop();
      // Limpiar buffer reutilizado
      buffer.fill(0);
    } else {
      buffer = new Float32Array(size);
      pool.stats.created++;
      totalCreated++;
    }

    pool.inUse.add(buffer);
    pool.stats.acquired++;
    totalAcquired++;

    return buffer;
  }

  /**
   * Devuelve un Float32Array al pool.
   * @param {Float32Array} buffer - Buffer a devolver
   */
  function releaseFloat32(buffer) {
    if (!(buffer instanceof Float32Array)) return false;

    const size = buffer.length;
    const pool = getPool(float32Pools, size);

    if (!pool.inUse.has(buffer)) return false;

    pool.inUse.delete(buffer);

    if (pool.available.length < MAX_POOL_SIZE) {
      pool.available.push(buffer);
    }

    pool.stats.released++;
    totalReleased++;

    return true;
  }

  /**
   * Obtiene un Int16Array del pool (para audio PCM).
   * @param {number} size - Tamaño del array
   */
  function acquireInt16(size) {
    const pool = getPool(int16Pools, size);
    let buffer;

    if (pool.available.length > 0) {
      buffer = pool.available.pop();
      buffer.fill(0);
    } else {
      buffer = new Int16Array(size);
      pool.stats.created++;
      totalCreated++;
    }

    pool.inUse.add(buffer);
    pool.stats.acquired++;
    totalAcquired++;

    return buffer;
  }

  /**
   * Devuelve un Int16Array al pool.
   */
  function releaseInt16(buffer) {
    if (!(buffer instanceof Int16Array)) return false;

    const size = buffer.length;
    const pool = getPool(int16Pools, size);

    if (!pool.inUse.has(buffer)) return false;

    pool.inUse.delete(buffer);

    if (pool.available.length < MAX_POOL_SIZE) {
      pool.available.push(buffer);
    }

    pool.stats.released++;
    totalReleased++;

    return true;
  }

  /**
   * Obtiene un Uint8Array del pool.
   * @param {number} size - Tamaño del array
   */
  function acquireUint8(size) {
    const pool = getPool(uint8Pools, size);
    let buffer;

    if (pool.available.length > 0) {
      buffer = pool.available.pop();
      buffer.fill(0);
    } else {
      buffer = new Uint8Array(size);
      pool.stats.created++;
      totalCreated++;
    }

    pool.inUse.add(buffer);
    pool.stats.acquired++;
    totalAcquired++;

    return buffer;
  }

  /**
   * Devuelve un Uint8Array al pool.
   */
  function releaseUint8(buffer) {
    if (!(buffer instanceof Uint8Array)) return false;

    const size = buffer.length;
    const pool = getPool(uint8Pools, size);

    if (!pool.inUse.has(buffer)) return false;

    pool.inUse.delete(buffer);

    if (pool.available.length < MAX_POOL_SIZE) {
      pool.available.push(buffer);
    }

    pool.stats.released++;
    totalReleased++;

    return true;
  }

  /**
   * Ejecuta una función con un buffer temporal y lo libera automáticamente.
   * @param {number} size - Tamaño del buffer
   * @param {Function} fn - Función que recibe el buffer
   */
  function withFloat32(size, fn) {
    const buffer = acquireFloat32(size);
    try {
      return fn(buffer);
    } finally {
      releaseFloat32(buffer);
    }
  }

  /**
   * Pre-calienta los pools con tamaños comunes.
   * @param {number} countPerSize - Buffers a crear por tamaño
   */
  function warmup(countPerSize = 2) {
    let created = 0;

    for (const size of COMMON_SIZES) {
      const pool = getPool(float32Pools, size);

      for (let i = 0; i < countPerSize && pool.available.length < MAX_POOL_SIZE; i++) {
        pool.available.push(new Float32Array(size));
        pool.stats.created++;
        totalCreated++;
        created++;
      }
    }

    console.log(`[AudioBufferPool] Warmup: ${created} buffers creados`);
    return created;
  }

  /**
   * Limpia buffers no utilizados para liberar memoria.
   * @param {number} keepPerSize - Buffers a mantener por tamaño
   */
  function shrink(keepPerSize = 2) {
    let freed = 0;

    for (const [size, pool] of float32Pools) {
      const toRemove = Math.max(0, pool.available.length - keepPerSize);
      pool.available.splice(0, toRemove);
      freed += toRemove;
    }

    for (const [size, pool] of int16Pools) {
      const toRemove = Math.max(0, pool.available.length - keepPerSize);
      pool.available.splice(0, toRemove);
      freed += toRemove;
    }

    for (const [size, pool] of uint8Pools) {
      const toRemove = Math.max(0, pool.available.length - keepPerSize);
      pool.available.splice(0, toRemove);
      freed += toRemove;
    }

    return freed;
  }

  /**
   * Obtiene estadísticas del pool.
   */
  function getStats() {
    const poolStats = (pools, name) => {
      const stats = {};
      for (const [size, pool] of pools) {
        stats[size] = {
          available: pool.available.length,
          inUse: pool.inUse.size,
          ...pool.stats
        };
      }
      return stats;
    };

    return {
      totalAcquired,
      totalReleased,
      totalCreated,
      reuseRate: totalAcquired > 0
        ? ((1 - totalCreated / totalAcquired) * 100).toFixed(1) + "%"
        : "N/A",
      float32: poolStats(float32Pools, "Float32"),
      int16: poolStats(int16Pools, "Int16"),
      uint8: poolStats(uint8Pools, "Uint8")
    };
  }

  /**
   * Limpia todos los pools.
   */
  function clear() {
    float32Pools.clear();
    int16Pools.clear();
    uint8Pools.clear();
    totalAcquired = 0;
    totalReleased = 0;
    totalCreated = 0;
  }

  // API pública
  window.AudioBufferPool = {
    // Float32
    acquireFloat32,
    releaseFloat32,
    withFloat32,
    // Int16
    acquireInt16,
    releaseInt16,
    // Uint8
    acquireUint8,
    releaseUint8,
    // Control
    warmup,
    shrink,
    clear,
    getStats,
    // Constantes
    COMMON_SIZES,
    MAX_POOL_SIZE
  };

  // Alias
  window.ABPool = window.AudioBufferPool;
})();
