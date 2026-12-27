/**
 * Storage Cache Module
 * Wrapper con cache en memoria para localStorage/sessionStorage.
 * Reduce lecturas repetidas al disco y mejora rendimiento.
 */

(function () {
  "use strict";

  const memoryCache = new Map();
  let readCount = 0;
  let writeCount = 0;
  let cacheHits = 0;
  let cacheMisses = 0;

  /**
   * Lee un valor de localStorage con cache.
   * @param {string} key - Clave a leer
   * @param {*} defaultValue - Valor por defecto si no existe
   * @returns {*} Valor parseado o defaultValue
   */
  function get(key, defaultValue = null) {
    // Verificar cache primero
    if (memoryCache.has(key)) {
      cacheHits++;
      return memoryCache.get(key);
    }

    cacheMisses++;
    readCount++;

    try {
      const raw = localStorage.getItem(key);
      if (raw === null) {
        return defaultValue;
      }

      // Intentar parsear como JSON
      let value;
      try {
        value = JSON.parse(raw);
      } catch {
        value = raw; // No es JSON, devolver como string
      }

      memoryCache.set(key, value);
      return value;
    } catch (error) {
      console.warn(`[StorageCache] Error leyendo "${key}":`, error);
      return defaultValue;
    }
  }

  /**
   * Escribe un valor a localStorage y actualiza cache.
   * @param {string} key - Clave
   * @param {*} value - Valor a guardar
   * @param {Object} options - Opciones
   * @param {boolean} options.immediate - Si false, debouncea la escritura
   */
  function set(key, value, options = {}) {
    // Actualizar cache inmediatamente
    memoryCache.set(key, value);
    writeCount++;

    // Escribir a storage
    try {
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      localStorage.setItem(key, serialized);
    } catch (error) {
      console.warn(`[StorageCache] Error escribiendo "${key}":`, error);
      // Si falla (ej: quota exceeded), intentar limpiar
      if (error.name === "QuotaExceededError") {
        pruneOldEntries();
      }
    }
  }

  /**
   * Elimina una clave de localStorage y cache.
   * @param {string} key - Clave a eliminar
   */
  function remove(key) {
    memoryCache.delete(key);
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.warn(`[StorageCache] Error eliminando "${key}":`, error);
    }
  }

  /**
   * Verifica si una clave existe.
   * @param {string} key - Clave a verificar
   */
  function has(key) {
    if (memoryCache.has(key)) return true;
    return localStorage.getItem(key) !== null;
  }

  /**
   * Invalida el cache de una clave específica.
   * La próxima lectura irá a localStorage.
   * @param {string} key - Clave a invalidar
   */
  function invalidate(key) {
    memoryCache.delete(key);
  }

  /**
   * Invalida todo el cache de memoria.
   */
  function invalidateAll() {
    memoryCache.clear();
  }

  /**
   * Pre-carga claves al cache de memoria.
   * @param {string[]} keys - Array de claves a pre-cargar
   */
  function preload(keys) {
    for (const key of keys) {
      if (!memoryCache.has(key)) {
        get(key); // Esto lo añade al cache
      }
    }
  }

  /**
   * Limpia entradas antiguas cuando hay problemas de quota.
   */
  function pruneOldEntries() {
    // Estrategia simple: eliminar claves que empiecen con prefijos de cache temporal
    const temporaryPrefixes = ["_tmp_", "_cache_", "ngm_temp_"];
    const keysToRemove = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (temporaryPrefixes.some(prefix => key && key.startsWith(prefix))) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      remove(key);
    }

    console.log(`[StorageCache] Limpiadas ${keysToRemove.length} entradas temporales`);
  }

  /**
   * Obtiene estadísticas del cache.
   */
  function getStats() {
    const total = cacheHits + cacheMisses;
    return {
      cacheSize: memoryCache.size,
      storageKeys: localStorage.length,
      reads: readCount,
      writes: writeCount,
      cacheHits,
      cacheMisses,
      hitRate: total > 0 ? ((cacheHits / total) * 100).toFixed(1) + "%" : "N/A",
      cachedKeys: Array.from(memoryCache.keys())
    };
  }

  /**
   * Obtiene el tamaño aproximado de localStorage en bytes.
   */
  function getStorageSize() {
    let size = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const value = localStorage.getItem(key);
        size += key.length + (value ? value.length : 0);
      }
    }
    return {
      bytes: size,
      formatted: formatBytes(size),
      quota: "~5MB" // Quota típica de localStorage
    };
  }

  function formatBytes(bytes) {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  // Claves comúnmente accedidas para pre-cargar
  const COMMON_KEYS = [
    "ngmixer_workspace_ui",
    "ngmixer_midi_mapping",
    "ngmixer_templates",
    "ngmixer_guide_progress",
    "autoDjAutoCreateClips"
  ];

  /**
   * Inicializa el cache con claves comunes.
   */
  function init() {
    preload(COMMON_KEYS);
    console.log(`[StorageCache] Inicializado con ${memoryCache.size} claves pre-cargadas`);
  }

  // API pública
  window.StorageCache = {
    get,
    set,
    remove,
    has,
    invalidate,
    invalidateAll,
    preload,
    getStats,
    getStorageSize,
    init,
    COMMON_KEYS
  };

  // Alias para compatibilidad
  window.SC = window.StorageCache;
})();
