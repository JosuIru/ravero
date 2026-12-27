/**
 * Performance Diagnostics Module
 * Herramientas para diagnosticar y monitorear el rendimiento de la aplicación.
 */

(function () {
  "use strict";

  /**
   * Recolecta estadísticas de todos los sistemas de optimización.
   */
  function collectStats() {
    const stats = {
      timestamp: new Date().toISOString(),
      modules: {},
      memory: null,
      timers: null,
      domCache: null
    };

    // Estadísticas de módulos UI
    const uiModules = [
      "MasterControls",
      "InstrumentControls",
      "AutoDJControls",
      "WorkspaceControls",
      "LabControls",
      "ThereminSawbladeControls"
    ];

    let totalListeners = 0;
    for (const moduleName of uiModules) {
      const mod = window[moduleName];
      if (mod && typeof mod.getStats === "function") {
        const modStats = mod.getStats();
        stats.modules[moduleName] = {
          active: mod.isActive || false,
          listeners: modStats.listenerCount || modStats.total || 0
        };
        totalListeners += stats.modules[moduleName].listeners;
      } else {
        stats.modules[moduleName] = { active: false, listeners: 0 };
      }
    }
    stats.totalManagedListeners = totalListeners;

    // Estadísticas de TimerRegistry
    if (typeof TimerRegistry !== "undefined" && TimerRegistry.getStats) {
      stats.timers = TimerRegistry.getStats();
    }

    // Estadísticas de DOMCache
    if (typeof DOMCache !== "undefined" && DOMCache.getStats) {
      stats.domCache = DOMCache.getStats();
    }

    // Estadísticas de Memoize
    if (typeof Memoize !== "undefined" && Memoize.getStats) {
      stats.memoize = Memoize.getStats();
    }

    // Estadísticas de ObjectPool
    if (typeof ObjectPool !== "undefined" && ObjectPool.getStats) {
      stats.objectPool = ObjectPool.getStats();
    }

    // Estadísticas de EventDelegate
    if (typeof EventDelegate !== "undefined" && EventDelegate.getStats) {
      stats.eventDelegate = EventDelegate.getStats();
    }

    // Estadísticas de StorageCache
    if (typeof StorageCache !== "undefined" && StorageCache.getStats) {
      stats.storageCache = StorageCache.getStats();
    }

    // Estadísticas de LazyLoader
    if (typeof LazyLoader !== "undefined" && LazyLoader.getStats) {
      stats.lazyLoader = LazyLoader.getStats();
    }

    // Estadísticas de AnimationLoop
    if (typeof AnimationLoop !== "undefined" && AnimationLoop.getStats) {
      stats.animationLoop = AnimationLoop.getStats();
    }

    // Estadísticas de AudioBufferPool
    if (typeof AudioBufferPool !== "undefined" && AudioBufferPool.getStats) {
      stats.audioBufferPool = AudioBufferPool.getStats();
    }

    // Estadísticas de BatchDOM
    if (typeof BatchDOM !== "undefined" && BatchDOM.getStats) {
      stats.batchDOM = BatchDOM.getStats();
    }

    // Estadísticas de RateLimiter
    if (typeof RateLimiter !== "undefined" && RateLimiter.getAllStats) {
      stats.rateLimiter = RateLimiter.getAllStats();
    }

    // Estadísticas de DebounceThrottle
    if (typeof DebounceThrottle !== "undefined" && DebounceThrottle.getStats) {
      stats.debounceThrottle = DebounceThrottle.getStats();
    }

    // Estadísticas de WorkerPool
    if (typeof WorkerPool !== "undefined" && WorkerPool.getStats) {
      stats.workerPool = WorkerPool.getStats();
    }

    // Estadísticas de CircuitBreaker
    if (typeof CircuitBreaker !== "undefined" && CircuitBreaker.getAllStats) {
      stats.circuitBreaker = CircuitBreaker.getAllStats();
    }

    // Estadísticas de RetryBackoff
    if (typeof RetryBackoff !== "undefined" && RetryBackoff.getStats) {
      stats.retryBackoff = RetryBackoff.getStats();
    }

    // Estadísticas de Profiler
    if (typeof Profiler !== "undefined" && Profiler.getAllStats) {
      stats.profiler = Profiler.getAllStats();
    }

    // Estadísticas de memoria (si está disponible)
    if (performance && performance.memory) {
      stats.memory = {
        usedJSHeapSize: formatBytes(performance.memory.usedJSHeapSize),
        totalJSHeapSize: formatBytes(performance.memory.totalJSHeapSize),
        jsHeapSizeLimit: formatBytes(performance.memory.jsHeapSizeLimit)
      };
    }

    return stats;
  }

  /**
   * Formatea bytes a unidades legibles.
   */
  function formatBytes(bytes) {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  /**
   * Imprime un reporte de diagnóstico en consola.
   */
  function printReport() {
    const stats = collectStats();

    console.group("📊 Performance Diagnostics Report");
    console.log("Timestamp:", stats.timestamp);

    console.group("🔌 UI Control Modules");
    for (const [name, data] of Object.entries(stats.modules)) {
      const status = data.active ? "✅" : "❌";
      console.log(`${status} ${name}: ${data.listeners} listeners`);
    }
    console.log(`Total managed listeners: ${stats.totalManagedListeners}`);
    console.groupEnd();

    if (stats.timers) {
      console.group("⏱️ Timer Registry");
      console.log(`Active timers: ${stats.timers.total}`);
      if (stats.timers.byCategory) {
        for (const [cat, count] of Object.entries(stats.timers.byCategory)) {
          console.log(`  ${cat}: ${count}`);
        }
      }
      console.groupEnd();
    }

    if (stats.domCache) {
      console.group("🗄️ DOM Cache");
      if (stats.domCache.getElementById) {
        const idCache = stats.domCache.getElementById;
        console.log(`getElementById: ${idCache.size} cached, ${idCache.hitRate} hit rate`);
      }
      if (stats.domCache.querySelector) {
        const selCache = stats.domCache.querySelector;
        console.log(`querySelector: ${selCache.size} cached, ${selCache.hitRate} hit rate`);
      }
      console.groupEnd();
    }

    if (stats.memoize) {
      console.group("🧠 Memoize");
      console.log(`Hit rate: ${stats.memoize.hitRate}`);
      console.log(`Hits: ${stats.memoize.hits}, Misses: ${stats.memoize.misses}`);
      console.groupEnd();
    }

    if (stats.objectPool) {
      console.group("♻️ Object Pool");
      console.log(`Reuse rate: ${stats.objectPool.globalReuseRate}`);
      console.log(`Pools: ${stats.objectPool.pools}`);
      console.groupEnd();
    }

    if (stats.eventDelegate) {
      console.group("🎯 Event Delegate");
      console.log(`Root listeners: ${stats.eventDelegate.rootListeners}`);
      console.log(`Total handlers: ${stats.eventDelegate.totalHandlers}`);
      console.groupEnd();
    }

    if (stats.storageCache) {
      console.group("💿 Storage Cache");
      console.log(`Hit rate: ${stats.storageCache.hitRate}`);
      console.log(`Cached keys: ${stats.storageCache.cacheSize}`);
      console.groupEnd();
    }

    if (stats.animationLoop) {
      console.group("🎬 Animation Loop");
      console.log(`FPS: ${stats.animationLoop.fps}`);
      console.log(`Active callbacks: ${stats.animationLoop.activeCallbacks}`);
      console.groupEnd();
    }

    if (stats.audioBufferPool) {
      console.group("🔊 Audio Buffer Pool");
      console.log(`Reuse rate: ${stats.audioBufferPool.reuseRate}`);
      console.groupEnd();
    }

    if (stats.batchDOM) {
      console.group("📦 Batch DOM");
      console.log(`Reads: ${stats.batchDOM.totalReads}, Writes: ${stats.batchDOM.totalWrites}`);
      console.log(`Batches: ${stats.batchDOM.totalBatches}`);
      console.groupEnd();
    }

    if (stats.rateLimiter) {
      console.group("🚦 Rate Limiter");
      const limiters = Object.keys(stats.rateLimiter);
      console.log(`Active limiters: ${limiters.length}`);
      for (const name of limiters) {
        const limiter = stats.rateLimiter[name];
        console.log(`  ${name}: ${limiter.totalAllowed} allowed, ${limiter.totalBlocked} blocked (${limiter.blockRate})`);
      }
      console.groupEnd();
    }

    if (stats.debounceThrottle) {
      console.group("⏳ Debounce/Throttle");
      console.log(`Debounced: ${stats.debounceThrottle.totalDebounced}`);
      console.log(`Throttled: ${stats.debounceThrottle.totalThrottled}`);
      console.log(`Pending: ${stats.debounceThrottle.pendingDebounced}`);
      console.groupEnd();
    }

    if (stats.workerPool) {
      console.group("👷 Worker Pool");
      console.log(`Pools: ${stats.workerPool.poolCount}`);
      console.log(`Tasks: ${stats.workerPool.totalTasksSubmitted} submitted, ${stats.workerPool.totalTasksCompleted} completed`);
      console.log(`Success rate: ${stats.workerPool.successRate}`);
      console.groupEnd();
    }

    if (stats.circuitBreaker) {
      console.group("🔌 Circuit Breaker");
      const breakers = Object.keys(stats.circuitBreaker);
      console.log(`Active breakers: ${breakers.length}`);
      for (const name of breakers) {
        const breaker = stats.circuitBreaker[name];
        console.log(`  ${name}: ${breaker.state} (${breaker.successRate})`);
      }
      console.groupEnd();
    }

    if (stats.retryBackoff) {
      console.group("🔄 Retry Backoff");
      console.log(`Total retries: ${stats.retryBackoff.totalRetries}`);
      console.log(`Success after retry: ${stats.retryBackoff.totalSuccessAfterRetry}`);
      console.log(`Final failures: ${stats.retryBackoff.totalFinalFailures}`);
      console.groupEnd();
    }

    if (stats.profiler && Object.keys(stats.profiler).length > 0) {
      console.group("⏱️ Profiler");
      for (const [label, data] of Object.entries(stats.profiler)) {
        console.log(`  ${label}: avg=${data.avg}, p95=${data.p95}, count=${data.count}`);
      }
      console.groupEnd();
    }

    if (stats.memory) {
      console.group("💾 Memory");
      console.log(`Used: ${stats.memory.usedJSHeapSize}`);
      console.log(`Total: ${stats.memory.totalJSHeapSize}`);
      console.log(`Limit: ${stats.memory.jsHeapSizeLimit}`);
      console.groupEnd();
    }

    console.groupEnd();

    return stats;
  }

  /**
   * Ejecuta limpieza de todos los sistemas.
   */
  function cleanup() {
    let cleaned = {
      timers: 0,
      domCache: 0,
      listeners: 0
    };

    // Limpiar DOM Cache
    if (typeof DOMCache !== "undefined" && DOMCache.pruneAll) {
      cleaned.domCache = DOMCache.pruneAll();
    }

    console.log(`[Diagnostics] Cleanup: ${cleaned.domCache} elementos DOM huérfanos limpiados`);
    return cleaned;
  }

  /**
   * Verifica la salud del sistema.
   */
  function healthCheck() {
    const issues = [];
    const stats = collectStats();

    // Verificar módulos activos
    const inactiveModules = Object.entries(stats.modules)
      .filter(([, data]) => !data.active)
      .map(([name]) => name);

    if (inactiveModules.length > 0) {
      issues.push(`Módulos inactivos: ${inactiveModules.join(", ")}`);
    }

    // Verificar timers excesivos
    if (stats.timers && stats.timers.total > 50) {
      issues.push(`Demasiados timers activos: ${stats.timers.total}`);
    }

    // Verificar memoria (solo Chrome)
    if (stats.memory) {
      const usedMB = performance.memory.usedJSHeapSize / (1024 * 1024);
      if (usedMB > 500) {
        issues.push(`Alto uso de memoria: ${usedMB.toFixed(0)}MB`);
      }
    }

    const healthy = issues.length === 0;

    return {
      healthy,
      issues,
      stats
    };
  }

  // API pública
  window.PerformanceDiagnostics = {
    collectStats,
    printReport,
    cleanup,
    healthCheck,
    formatBytes
  };

  // Alias corto
  window.perfDiag = window.PerformanceDiagnostics;
})();
