/**
 * AUTO-MIGRATED: flushPerformanceTelemetryBuffer (Fase 3)
 *
 * DIETA localStorage (2026-07-10): con reproducción activa el monitor muestrea
 * cada ~900 ms y el buffer purgaba cada ~5 s haciendo parse+merge+stringify del
 * anillo COMPLETO (240 muestras ≈ 54 KB) contra localStorage → ~600 KB/min de
 * escrituras síncronas para un registro de depuración que casi nunca se lee.
 * Ahora el anillo vive EN MEMORIA (mergePerformanceTelemetryIntoMemory, sin
 * localStorage) y solo se PERSISTE al exportar y en pagehide/beforeunload —
 * el post-mortem tras recarga se conserva igual (antes se perdían hasta 6
 * muestras al salir; ahora ninguna).
 */
(function() {
  'use strict';

  // Siembra única del anillo con lo persistido de la sesión anterior. El
  // centinela es el sello temporal (0 = nunca sembrado): app.js inicializa el
  // cache como [] desde el arranque, así que "¿es array?" no sirve de centinela.
  // Cualquier merge/clear/load posterior estampa el sello y desactiva la siembra
  // (tras "limpiar logs" NO hay que resucitar la clave borrada).
  function seedPerformanceTelemetryCacheOnce() {
    if (performanceTelemetryStorageCacheAt !== 0) return;
    try {
      const raw = localStorage.getItem(PERF_TELEMETRY_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && parsed.length) {
        performanceTelemetryStorageCache = [...parsed, ...(Array.isArray(performanceTelemetryStorageCache) ? performanceTelemetryStorageCache : [])];
      }
    } catch {
      // noop
    }
    performanceTelemetryStorageCacheAt = Date.now();
  }

  // Vuelca el buffer al anillo en memoria (fuente de verdad durante la sesión).
  function mergePerformanceTelemetryIntoMemory() {
    if (!performanceTelemetryBuffer.length) return;
    seedPerformanceTelemetryCacheOnce();
    if (!Array.isArray(performanceTelemetryStorageCache)) performanceTelemetryStorageCache = [];
    performanceTelemetryStorageCache = [...performanceTelemetryStorageCache, ...performanceTelemetryBuffer].slice(-240);
    performanceTelemetryStorageCacheAt = Date.now();
    performanceTelemetryBuffer = [];
    performanceTelemetryLastFlushAt = Date.now();
  }

  // Flush COMPLETO: memoria al día + escritura real a localStorage. Solo para
  // los momentos que lo necesitan (exportar, salir de la página).
  function flushPerformanceTelemetryBuffer() {
    mergePerformanceTelemetryIntoMemory();
    if (!Array.isArray(performanceTelemetryStorageCache)) return;
    try {
      localStorage.setItem(PERF_TELEMETRY_STORAGE_KEY, JSON.stringify(performanceTelemetryStorageCache));
    } catch {
      // noop
    }
  }

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("beforeunload", flushPerformanceTelemetryBuffer);
    window.addEventListener("pagehide", flushPerformanceTelemetryBuffer);
  }

  window.seedPerformanceTelemetryCacheOnce = seedPerformanceTelemetryCacheOnce;
  window.mergePerformanceTelemetryIntoMemory = mergePerformanceTelemetryIntoMemory;
  window.flushPerformanceTelemetryBuffer = flushPerformanceTelemetryBuffer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] flushPerformanceTelemetryBuffer cargado');
})();
