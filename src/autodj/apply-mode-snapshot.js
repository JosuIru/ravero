/**
 * AUTO-MIGRATED: applyAutoDjModeSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjModeSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") return false;
    state.autoComposerBehaviorMode = AUTO_DJ_BEHAVIOR_MODES.has(snapshot.behaviorMode) ? snapshot.behaviorMode : "club";
    state.autoComposerMaintenanceMode = AUTO_DJ_MAINTENANCE_MODES.has(snapshot.maintenanceMode) ? snapshot.maintenanceMode : "soft";
    state.autoComposerWarmupCycles = AUTO_DJ_STARTUP_WARMUP_ALLOWED.has(Number(snapshot.warmupCycles))
      ? Number(snapshot.warmupCycles)
      : AUTO_DJ_STARTUP_WARMUP_CYCLES;
    state.autoComposerMaintenancePulseEnabled = typeof snapshot.maintenancePulseEnabled === "boolean"
      ? snapshot.maintenancePulseEnabled
      : true;
    state.autoComposerIntensity = clamp(Number(snapshot.intensity) || state.autoComposerIntensity, 0, 1);
    state.autoComposerEnergy = clamp(Number(snapshot.energy) || state.autoComposerEnergy, 0, 1);
    state.autoComposerStability = clamp(Number(snapshot.stability) || state.autoComposerStability, 0, 1);
    state.autoComposerMelodyNovelty = clamp(Number(snapshot.melodyNovelty) || state.autoComposerMelodyNovelty, 0, 1);
    state.autoComposerHookAmount = clamp(Number(snapshot.hookAmount) || state.autoComposerHookAmount, 0, 1);
    state.autoComposerRiffIntensity = normalizeAutoDjRiffIntensity(snapshot.riffIntensity || state.autoComposerRiffIntensity);
    state.autoComposerDrummerFeel = clamp(Number(snapshot.drummerFeel) || state.autoComposerDrummerFeel, 0, 1);
    state.autoComposerDrummerStyle = getAutoComposerDrummerStyle(snapshot.drummerStyle || state.autoComposerDrummerStyle);
    state.autoComposerGenreFidelity = normalizeAutoDjGenreFidelity(snapshot.genreFidelity || state.autoComposerGenreFidelity);
    state.autoDjSetAutoMode = normalizeAutoDjSetAutoMode(snapshot.autoSetMode || state.autoDjSetAutoMode);
    state.autoComposerTempoRps = clamp(Number(snapshot.tempoRps) || state.autoComposerTempoRps, 0.1, 8);
    if (typeof snapshot.mobileBpmHoldEnabled === "boolean") {
      state.autoComposerMobileBpmHoldEnabled = snapshot.mobileBpmHoldEnabled;
    }
    if (Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, snapshot.genre)) {
      window.setAutoComposerGenre(snapshot.genre, { mode: "system" });
    }
    if (typeof snapshot.genreManualLock === "boolean") {
      state.autoComposerGenreManualLock = snapshot.genreManualLock;
    }
    state.autoComposerSongForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(snapshot.songForm) ? snapshot.songForm : "auto";
    state.autoComposerSongLengthBars = normalizeAutoComposerSongLengthBars(snapshot.songLengthBars);
    state.autoComposerProgBuildIntensity = ["soft", "club", "hard"].includes(snapshot.progBuildIntensity)
      ? snapshot.progBuildIntensity
      : state.autoComposerProgBuildIntensity;
    state.autoComposerSoftClipEnabled = Boolean(snapshot.softClipEnabled);
    state.autoComposerSoftClipAmount = clamp(Number(snapshot.softClipAmount) || state.autoComposerSoftClipAmount, 0, 1);
    state.autoComposerInstrumentGuardEnabled = typeof snapshot.instrumentGuardEnabled === "boolean"
      ? snapshot.instrumentGuardEnabled
      : true;
    if (typeof snapshot.songwriterMode === "boolean") {
      state.autoComposerSongwriterMode = snapshot.songwriterMode;
    }
    state.autoComposerEnergyBuildActive = false;
    state.autoComposerEnergyBuildBarsLeft = 0;
    state.autoComposerEnergyBuildBarsTotal = 0;
    state.autoComposerBarCounter = 0;
    state.autoComposerCycleCounter = 0;
    applyAutoDjSoftClipSettings();
    refreshAutoComposerControls();
    return true;
  }

  window.applyAutoDjModeSnapshot = applyAutoDjModeSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjModeSnapshot cargado');
})();
