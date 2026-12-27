// Loggers condicionados por flags de desarrollo. Migrados del monolito app.js (lote 111).
// Deps: las flags globales DEBUG_LOGGING / DEBUG_PERF_LOGGING (const top-level definidas en
// app.js, accesibles en runtime vía el global lexical scope compartido — mismo patrón que
// autoDjLog en src/autodj/autodj-helpers.js). No imprimen en producción.
// Los scripts de src/ cargan ANTES que app.js, así que si llaman a devLog/perfLog en
// tiempo de carga la const aún no existe: se lee vía typeof para no reventar la página.
(function () {
  "use strict";

  // Log condicional para desarrollo (no imprime salvo DEBUG_LOGGING).
  function devLog(category, ...args) {
    if (typeof DEBUG_LOGGING === "undefined" || !DEBUG_LOGGING) return;
    console.log(`[${category}]`, ...args);
  }

  // Log de rendimiento (solo en modo DEBUG_PERF_LOGGING).
  function perfLog(category, ...args) {
    if (typeof DEBUG_PERF_LOGGING === "undefined" || !DEBUG_PERF_LOGGING) return;
    console.log(`[PERF:${category}]`, ...args);
  }

  window.devLog = devLog;
  window.perfLog = perfLog;
})();
