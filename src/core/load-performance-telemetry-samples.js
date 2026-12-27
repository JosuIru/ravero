/**
 * AUTO-MIGRATED: loadPerformanceTelemetrySamples (Fase 3)
 */
(function() {
  'use strict';

  function loadPerformanceTelemetrySamples() {
    // MEMORIA PRIMERO: el anillo en memoria es la fuente de verdad en sesión
    // (ver flush-performance-telemetry-buffer). localStorage solo siembra el
    // anillo UNA vez con la sesión anterior; releerlo con TTL (como antes)
    // PISARÍA las muestras de esta sesión con datos rancios ahora que ya no se
    // escribe en cada purga. El `force` del panel solo saltaba el throttle de
    // render — aquí ya no hace falta distinguirlo: memoria+buffer siempre al día.
    if (typeof window.seedPerformanceTelemetryCacheOnce === "function") window.seedPerformanceTelemetryCacheOnce();
    const stored = Array.isArray(performanceTelemetryStorageCache) ? performanceTelemetryStorageCache : [];
    return [...stored, ...performanceTelemetryBuffer].slice(-240);
  }

  window.loadPerformanceTelemetrySamples = loadPerformanceTelemetrySamples;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] loadPerformanceTelemetrySamples cargado');
})();
