/**
 * AUTO-MIGRATED: buildAutoDjModeSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function buildAutoDjModeSnapshot() {
    return {
      behaviorMode: AUTO_DJ_BEHAVIOR_MODES.has(state.autoComposerBehaviorMode) ? state.autoComposerBehaviorMode : "club",
      maintenanceMode: AUTO_DJ_MAINTENANCE_MODES.has(state.autoComposerMaintenanceMode) ? state.autoComposerMaintenanceMode : "soft",
      warmupCycles: AUTO_DJ_STARTUP_WARMUP_ALLOWED.has(Number(state.autoComposerWarmupCycles))
        ? Number(state.autoComposerWarmupCycles)
        : AUTO_DJ_STARTUP_WARMUP_CYCLES,
      maintenancePulseEnabled: Boolean(state.autoComposerMaintenancePulseEnabled),
      intensity: clamp(Number(state.autoComposerIntensity) || 0.58, 0, 1),
      energy: clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1),
      stability: clamp(Number(state.autoComposerStability) || 0.72, 0, 1),
      melodyNovelty: clamp(Number(state.autoComposerMelodyNovelty) || 0.42, 0, 1),
      hookAmount: clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1),
      riffIntensity: normalizeAutoDjRiffIntensity(state.autoComposerRiffIntensity),
      drummerFeel: clamp(Number(state.autoComposerDrummerFeel) || 0.62, 0, 1),
      drummerStyle: getAutoComposerDrummerStyle(state.autoComposerDrummerStyle),
      genreFidelity: normalizeAutoDjGenreFidelity(state.autoComposerGenreFidelity),
      autoSetMode: normalizeAutoDjSetAutoMode(state.autoDjSetAutoMode),
      tempoRps: clamp(Number(state.autoComposerTempoRps) || 1.6, 0.1, 8),
      mobileBpmHoldEnabled: Boolean(state.autoComposerMobileBpmHoldEnabled),
      genre: Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, state.autoComposerGenre) ? state.autoComposerGenre : "mixed",
      genreManualLock: Boolean(state.autoComposerGenreManualLock),
      songForm: AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto",
      songLengthBars: normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars),
      progBuildIntensity: ["soft", "club", "hard"].includes(state.autoComposerProgBuildIntensity) ? state.autoComposerProgBuildIntensity : "club",
      softClipEnabled: Boolean(state.autoComposerSoftClipEnabled),
      softClipAmount: clamp((Number.isFinite(Number(state.autoComposerSoftClipAmount)) ? Number(state.autoComposerSoftClipAmount) : 0.58), 0, 1),
      instrumentGuardEnabled: Boolean(state.autoComposerInstrumentGuardEnabled),
      songwriterMode: state.autoComposerSongwriterMode !== false,
    };
  }

  // Guarda el snapshot de modo Auto DJ en el slot A o B (estado + status UI). [lote 123]
  function captureAutoDjModeSlot(slotKey) {
    if (slotKey === "A") {
      state.autoComposerModeSlotA = buildAutoDjModeSnapshot();
      refreshAutoComposerStatus("Auto DJ A guardado");
      return;
    }
    if (slotKey === "B") {
      state.autoComposerModeSlotB = buildAutoDjModeSnapshot();
      refreshAutoComposerStatus("Auto DJ B guardado");
    }
  }

  window.buildAutoDjModeSnapshot = buildAutoDjModeSnapshot;
  window.captureAutoDjModeSlot = captureAutoDjModeSlot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildAutoDjModeSnapshot cargado');
})();
