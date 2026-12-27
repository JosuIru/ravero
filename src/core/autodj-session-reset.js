(function () {
  "use strict";

  function resetSessionState(state, options = {}) {
    const warmupAllowed = options.warmupAllowed;
    const warmupDefault = Number(options.warmupDefault) || 0;
    const resetDrumFillAccent = options.resetDrumFillAccent;

    state.autoComposerSongStartStep = Math.max(0, Number(state.playbackStepCounter) || 0);
    state.autoComposerMacroPhase = "intro";
    state.autoComposerMacroProgress = 0;
    state.autoComposerMacroBaseRoot = Math.max(24, Math.min(84, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
    state.autoComposerMacroTargetRoot = state.autoComposerMacroBaseRoot;
    state.autoComposerSongPlan = null;
    state.autoComposerSongPlanFingerprint = "";
    state.autoComposerSongPlanCycleIndex = 0;
    state.autoComposerSongPlanGoal = "none";
    state.autoComposerLastSectionKey = "loop";
    state.autoComposerLastStrongFamily = "A";
    state.autoComposerThemeRecallArmed = false;
    state.autoComposerThemeRecallFamily = "";
    state.autoComposerThemeRecallCyclesLeft = 0;
    state.autoComposerThemeRecallLastUsed = "";
    state.autoComposerRepriseSectionStarts = 0;
    state.autoComposerRepriseArmed = false;
    state.autoComposerRepriseFamily = "";
    state.autoComposerRepriseCyclesLeft = 0;
    state.autoComposerRepriseTranspose = 0;
    state.autoComposerArrangementMacroMode = "idle";
    state.autoComposerArrangementMacroSectionCount = 0;
    state.autoComposerArrangementMacroBlockBars = 8;
    state.autoComposerArrangementMacroGlueBars = 2;
    state.autoComposerArrangementMacroLastSignature = "";
    state.autoComposerArrangementMacroRecentSignatures = [];
    state.autoComposerArrangementMacroRepeatCount = 0;
    state.autoComposerArrangementMacroSimilarityHits = 0;
    state.autoComposerArrangementMacroAntiRepeatHits = 0;
    state.autoComposerArrangementMacroAntiRepeatActive = false;
    state.autoComposerArrangementMacroNoveltyBudget = 0.55;
    state.autoComposerArrangementMacroNoveltyDebt = 0;
    state.autoComposerArrangementMacroNoveltyLast = 0;
    state.autoComposerArrangementMacroLastFamily = "A";
    state.autoComposerArrangementMacroFamilyTransitionFrom = "A";
    state.autoComposerArrangementMacroFamilyTransitionLeft = 0;
    state.autoComposerSectionLiftMode = "idle";
    state.autoComposerSectionLiftBarsLeft = 0;
    state.autoComposerSectionLiftBase = null;
    state.autoComposerBarCounter = 0;
    state.autoComposerCycleCounter = 0;
    state.autoComposerBarsSinceStyleChange = 32;
    state.autoComposerBarsSinceInstrumentChange = 32;
    state.autoComposerBarsSinceRootChange = state.autoComposerCeremonyMode ? 0 : 64;
    state.autoComposerPendingGenre = null;
    state.autoComposerRitualDriftPhase = 0;
    state.autoComposerTempoRampActive = false;
    state.autoComposerTempoAnchorBpm = Math.max((window.rangoTempoDelGenero?.suelo?.() || 60), Math.min((window.rangoTempoDelGenero?.techo?.() || 200), Number(state.bpm) || 120));
    if (state.autoComposerGenreManualLock) {
      state.autoComposerLockedGenre = state.autoComposerLockedGenre || state.autoComposerGenre;
    } else {
      state.autoComposerLockedGenre = null;
    }
    state.autoComposerPhraseBarsLeft = 0;
    state.autoComposerStyleCooldownBars = 0;
    state.autoComposerCadenceStep = 0;
    state.autoComposerHookGenre = "";
    state.autoComposerHookNotes = [];
    state.autoComposerHookBarsLeft = 0;
    state.autoComposerVocalLayerBarsLeft = 0;
    state.autoComposerVocalLayerMode = "hum";
    state.autoComposerVocalPhraseSlot = "A";
    state.autoComposerVocalPhraseRole = "call";
    state.autoComposerVocalIntent = "question";
    state.autoComposerVocalMacroPhraseIndex = 0;
    state.autoComposerVocalPhonemeMemory = {};
    state.autoComposerHarmonySignature = "";
    state.autoComposerHarmonyMood = "minor";
    state.autoComposerHarmonyLockUntilCycle = 0;
    state.autoComposerLeadThemeBarsLeft = 0;
    state.autoComposerLeadThemeLastKey = "";
    state.autoComposerLeadThemeSlot = "A";
    state.autoComposerLeadThemeRepeat = 1;
    state.autoComposerLeadThemeSection = "loop";
    state.autoComposerLeadThemeFamily = "A";
    state.autoComposerLeadThemeRepeatMemory = {};
    state.autoComposerMotifMemory = {};
    state.autoComposerMotifArchive = {};
    state.autoComposerLastMasterLufs = -14;
    state.autoComposerLongFormBars = 96;
    state.autoComposerTransitionFillBarsLeft = 0;
    state.autoComposerTransitionFillStage = 0;
    state.autoComposerBassTurnaroundBarsLeft = 0;
    if (typeof resetDrumFillAccent === "function") resetDrumFillAccent();
    state.autoComposerEnergyBuildActive = false;
    state.autoComposerEnergyBuildBarsLeft = 0;
    state.autoComposerEnergyBuildBarsTotal = 0;

    const configuredWarmupCycles = warmupAllowed?.has(Number(state.autoComposerWarmupCycles))
      ? Number(state.autoComposerWarmupCycles)
      : warmupDefault;

    return {
      configuredWarmupCycles,
      startupCyclesLeft: state.autoComposerEnabled ? configuredWarmupCycles : 0,
      runtime: {
        autoDjMelodicSilenceBars: 0,
        autoDjLastMelodicRecoveryBar: -1,
        autoComposerMutationCooldownCycles: 0,
        autoComposerFillCooldownCycles: 0,
        autoComposerRandomCooldownCycles: 0,
        autoComposerConsecutiveHighPressureCycles: 0,
        autoComposerMobileRecoveryMode: false,
        autoComposerMobileTempoFreezeCycles: 0,
        autoComposerMobileLastHardRecoveryAt: 0,
        autoComposerMobileBpmLockBars: 0,
        autoComposerInstrumentGuardLastRunAt: 0,
        autoComposerInstrumentGuardCooldownCycles: 0,
        autoDjSessionStressCycles: 0,
        autoDjSessionLastMaintenanceAt: 0,
      },
    };
  }

  // LAS BANDERAS DE COMPÁS las publica run-bar una vez por compás y las leen schedule-note y track-step-trigger también
  // con el AutoDJ apagado o tras un Stop. Si run-bar deja de correr en un compás de tacet o sin bombo, el modo manual se
  // queda sin batería. Stop y el apagado del AutoDJ pasan por aquí. El stop-time y el killswitch no están: se bajan solos.
  function limpiarBanderasDeCompas(estado) {
    estado.__songDrumTacet = false;
    estado.__songFinalTacet = false;
    estado.__introLibre = false;
    estado.__gestoHipnotico = null;
    estado.__aireEntreCancionesHastaStep = null;
    window.__falsoDropEnEsteCompas = false;
    window.__corteAntesDelDrop = false;
    window.__gateDelEventoUnico = null;
  }

  // Los silencios que el motor selló en los faders no tienen ya quién los deshaga: sin AutoDJ no hay gobernador que
  // reabra el canal. Se devuelven al nivel neutro, respetando el mute y el fader que acaba de tocar el usuario.
  function devolverFaderesCallados(estado) {
    const volumenesNeutros = window.AUTO_COMPOSER_DEFAULT_CHANNEL_VOLS || {};
    for (const [pista, canal] of Object.entries(estado.channels || {})) {
      if (!canal || !canal.__silencioIntencional) continue;
      delete canal.__silencioIntencional;
      delete canal.__silencioIntencionalGenero;
      if (canal.muted || window.isChannelVolumeUserHeld?.(pista)) continue;
      delete canal.__volWriteMs;   // no es un lazo por compás: el limitador de pendiente no debe dejarlo a medias
      window.setChannelVolume?.(pista, Number(volumenesNeutros[pista]) || 0.75, { smoothSec: 0.3 });
    }
  }

  window.AutoDjSessionReset = Object.freeze({
    resetSessionState,
    limpiarBanderasDeCompas,
    devolverFaderesCallados,
  });
})();
