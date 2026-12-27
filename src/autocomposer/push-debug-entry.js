/**
 * AUTO-MIGRATED: pushAutoComposerDebugEntry (Fase 3)
 */
(function() {
  'use strict';

  function pushAutoComposerDebugEntry(parts, type = "all") {
    if (!state.autoComposerDebugEnabled) return;
    const line = Array.isArray(parts) ? parts.filter(Boolean).join(" | ") : String(parts || "");
    if (!line) return;
    if (!autoComposerDebugTimeFormatter) {
      autoComposerDebugTimeFormatter = new Intl.DateTimeFormat("es-ES", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    }
    const stamp = autoComposerDebugTimeFormatter.format(Date.now());
    state.autoComposerDebugLog.unshift({ type, line: `${stamp} · ${line}` });
    state.autoComposerDebugLog = state.autoComposerDebugLog.slice(0, 24);
    refreshAutoComposerDebugPanel();
  }

  window.pushAutoComposerDebugEntry = pushAutoComposerDebugEntry;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] pushAutoComposerDebugEntry cargado');
})();
