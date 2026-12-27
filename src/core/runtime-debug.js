// Herramientas de diagnóstico de runtime (snapshots y estado de modo tortura). Migradas del
// monolito app.js (lote 120). Solo LEEN/muestran estado interno; no tocan el grafo de audio.
// Deps globales (runtime): instrumentPlaybackStats (const top-level de app.js:530 — el REAL,
// no el window.* duplicado, porque el binding léxico precede al del objeto global), state,
// instrumentSampleBuffer, instrumentSampleMap, setThrottledStatusText, showToast (src/),
// quickAudioDiagStatusEl/runtimeDebugLastSnapshot/runtimeDebugStatusEl (let de app.js, vía scope léxico).
(function () {
  "use strict";

  // Snapshot de telemetría de reproducción del instrumento (sample vs synth hits, banco, etc.).
  function getInstrumentPlaybackDebugSnapshot() {
    return {
      sampleHits: instrumentPlaybackStats.sampleHits,
      synthHits: instrumentPlaybackStats.synthHits,
      lastBank: instrumentPlaybackStats.lastBank,
      lastPreset: instrumentPlaybackStats.lastPreset,
      lastMsAgo: Math.max(0, Math.round(performance.now() - (Number(instrumentPlaybackStats.lastAt) || 0))),
      currentPreset: state.instrumentPreset,
      currentBank: state.instrumentSamplerBank,
      sampleLoaded: Boolean(instrumentSampleBuffer),
      sampleZones: Array.isArray(instrumentSampleMap) ? instrumentSampleMap.length : 0,
    };
  }

  // Muestra el estado del "modo tortura" (status throttleado + toast).
  function updateTortureModeStatus(message, severity = "warn") {
    const text = `Tortura: ${message}`;
    setThrottledStatusText(
      "torture-mode-status",
      (nextText) => {
        if (!quickAudioDiagStatusEl) quickAudioDiagStatusEl = document.getElementById("perfQuickDiagStatus");
        if (quickAudioDiagStatusEl) quickAudioDiagStatusEl.textContent = nextText;
      },
      text,
      180,
    );
    if (severity) showToast(text, { severity, key: `torture-mode:${message}` });
  }

  // Copia al portapapeles el último snapshot de Runtime Debug.
  function copyRuntimeDebugSnapshot() {
    const payload = runtimeDebugLastSnapshot || (runtimeDebugStatusEl?.textContent || "Dbg: sin datos");
    const writePromise = navigator.clipboard?.writeText
      ? navigator.clipboard.writeText(payload)
      : Promise.reject(new Error("clipboard_unavailable"));
    writePromise.then(() => {
      showToast("Runtime Debug copiado.", { severity: "ok", key: "runtime-debug-copied" });
    }).catch(() => {
      showToast("No se pudo copiar Runtime Debug.", { severity: "warn", key: "runtime-debug-copy-fail" });
    });
  }

  window.getInstrumentPlaybackDebugSnapshot = getInstrumentPlaybackDebugSnapshot;
  window.updateTortureModeStatus = updateTortureModeStatus;
  window.copyRuntimeDebugSnapshot = copyRuntimeDebugSnapshot;
})();
