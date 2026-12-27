// Registro de tiempos del profiler del AutoDJ, migrado del monolito (lote 77).
// Escribe los lets/const globales declarados en app.js (autoDjProfilerSections,
// autoDjProfilerCycleCount, autoDjProfilerLastTotalMs, autoDjProfilerTotalMsEma,
// autoDjProfilerLastSignature); la escritura cruzada funciona por el entorno léxico
// global compartido (otros src/ ya leen estos mismos lets). Deps: lerp y
// refreshAutoDjProfilerPanel, ambos ya en src/.
(function () {
  "use strict";

  // Acumula el tiempo de una sección concreta del ciclo: último valor, media
  // exponencial suave (EMA) y pico con leve decaimiento para que se relaje.
  function recordAutoDjProfilerSection(sectionKey, durationMs) {
    const bucket = autoDjProfilerSections[sectionKey];
    if (!bucket) return;
    const durationMsClamped = Math.max(0, Number(durationMs) || 0);
    bucket.lastMs = durationMsClamped;
    bucket.emaMs = bucket.emaMs > 0 ? lerp(bucket.emaMs, durationMsClamped, 0.22) : durationMsClamped;
    bucket.maxMs = Math.max(bucket.maxMs * 0.985, durationMsClamped);
  }

  // Cierra un ciclo completo del profiler: incrementa el contador, guarda el total
  // y su EMA, y refresca el panel de diagnóstico.
  function finalizeAutoDjProfilerCycle(totalMs) {
    const totalMsClamped = Math.max(0, Number(totalMs) || 0);
    autoDjProfilerCycleCount += 1;
    autoDjProfilerLastTotalMs = totalMsClamped;
    autoDjProfilerTotalMsEma =
      autoDjProfilerTotalMsEma > 0 ? lerp(autoDjProfilerTotalMsEma, totalMsClamped, 0.18) : totalMsClamped;
    refreshAutoDjProfilerPanel();
  }

  // Pone a cero todo el estado del profiler (contadores, totales y buckets).
  function resetAutoDjProfiler() {
    autoDjProfilerCycleCount = 0;
    autoDjProfilerLastTotalMs = 0;
    autoDjProfilerTotalMsEma = 0;
    autoDjProfilerLastSignature = "";
    Object.values(autoDjProfilerSections).forEach((bucket) => {
      bucket.lastMs = 0;
      bucket.emaMs = 0;
      bucket.maxMs = 0;
    });
    refreshAutoDjProfilerPanel();
  }

  window.recordAutoDjProfilerSection = recordAutoDjProfilerSection;
  window.finalizeAutoDjProfilerCycle = finalizeAutoDjProfilerCycle;
  window.resetAutoDjProfiler = resetAutoDjProfiler;
})();
