/**
 * AUTO-MIGRATED: applyAutoDjSetAutoPreset (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjSetAutoPreset() {
    const mode = normalizeAutoDjSetAutoMode(state.autoDjSetAutoMode);
    const phase = resolveAutoDjSetPhaseFromSession(mode);
    const ok = applyAutoDjSetPhasePreset(phase);
    if (!ok) return false;
    const labels = { warmup: "Warmup", prime: "Prime Time", closing: "Closing" };
    const label = labels[phase] || phase;
    const modeLabel = mode === "aggressive"
      ? "agresivo"
      : (mode === "conservative" ? "conservador" : (mode === "manual" ? "manual" : "equilibrado"));
    refreshAutoComposerStatus(`set auto (${modeLabel}) -> ${label.toLowerCase()}`);
    showToast(`Set Auto (${modeLabel}): ${label}`, {
      severity: "info",
      duration: 1600,
      key: `set-phase:auto:${mode}:${phase}`,
    });
    return true;
  }

  window.applyAutoDjSetAutoPreset = applyAutoDjSetAutoPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjSetAutoPreset cargado');
})();
