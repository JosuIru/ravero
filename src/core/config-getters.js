/**
 * Getters de configuración/estado diversos. Migrados de app.js 2026-06-17 (desmontaje
 * del monolito). Deps globales: state, structuredClone, ensureAutomationTrim,
 * RecoveryManager y constantes top-level (SHORTCUT_COMMANDS, PERFORMANCE_PROFILE_PRESETS,
 * performanceProfile, sidechainSourceSetsCache, TOOLTIP_DENSITY_SET, AUDIO_TIMING_MODE_PRESETS).
 */
(function() {
  'use strict';

  function getShortcutCommandLabel(commandId) {
    return SHORTCUT_COMMANDS.find((entry) => entry.id === commandId)?.label || commandId;
  }

  function getPerformanceProfileConfig() {
    return PERFORMANCE_PROFILE_PRESETS[performanceProfile] || PERFORMANCE_PROFILE_PRESETS.balanced;
  }

  function getDrumSounds() {
    return structuredClone(state.drumSounds);
  }

  function getSidechainSourceTracksSet(source = state.sidechainSource) {
    return sidechainSourceSetsCache[source] || sidechainSourceSetsCache["kick"];
  }

  function getAutomationTrim(paramKey) {
    return ensureAutomationTrim(paramKey);
  }

  function isValidTooltipDensity(value) {
    return TOOLTIP_DENSITY_SET.has(value);
  }

  function formatRecoveryDate(ms) {
    return typeof RecoveryManager !== "undefined" ? RecoveryManager.formatDate(ms) : "";
  }

  function getRecoveryEntryLabel(entry) {
    return typeof RecoveryManager !== "undefined" ? RecoveryManager.getEntryLabel(entry) : "";
  }

  // Validadores de modo. "auto" siempre vale; lo demás contra el set conocido.
  // Migrados del monolito (lote 8). isValidAudioTimingMode lee AUDIO_TIMING_MODE_PRESETS (global app.js).
  function isValidAudioTimingMode(value) {
    const mode = String(value || "auto");
    return mode === "auto" || Object.prototype.hasOwnProperty.call(AUDIO_TIMING_MODE_PRESETS, mode);
  }

  function isValidPerformanceManualMode(value) {
    const mode = String(value || "auto");
    return mode === "auto" || mode === "quality" || mode === "cpu";
  }

  window.getShortcutCommandLabel = getShortcutCommandLabel;
  window.getPerformanceProfileConfig = getPerformanceProfileConfig;
  window.getDrumSounds = getDrumSounds;
  window.getSidechainSourceTracksSet = getSidechainSourceTracksSet;
  window.getAutomationTrim = getAutomationTrim;
  window.isValidTooltipDensity = isValidTooltipDensity;
  window.formatRecoveryDate = formatRecoveryDate;
  // Pistas fuente del sidechain según el modo (lista; la versión Set es getSidechainSourceTracksSet). [lote 133]
  function getSidechainSourceTracks(source = state.sidechainSource) {
    if (source === "kick-snare") return ["kick", "snare"];
    if (source === "kick-snare-clap") return ["kick", "snare", "clap"];
    return ["kick"];
  }

  window.getRecoveryEntryLabel = getRecoveryEntryLabel;
  window.isValidAudioTimingMode = isValidAudioTimingMode;
  window.isValidPerformanceManualMode = isValidPerformanceManualMode;
  window.getSidechainSourceTracks = getSidechainSourceTracks;
})();
