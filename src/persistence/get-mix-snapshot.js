/**
 * AUTO-MIGRATED: getMixSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function getMixSnapshot() {
    const channelSettings = {};
    document.querySelectorAll(".channel").forEach((panel) => {
      const track = panel.dataset.channel;
      ensureChannelSendDefaults(track);
      ensureChannelInsertDefaults(track);
      ensureChannelLatencyDefaults(track);
      channelSettings[track] = {
        vol: Number(panel.querySelector(".vol").value),
        pan: Number(panel.querySelector(".pan").value),
        filter: Number(panel.querySelector(".filter").value),
        prob: Number(panel.querySelector(".prob")?.value ?? 1),
        delaySend: state.channelSends[track].delay,
        reverbSend: state.channelSends[track].reverb,
        delayPre: state.channelSends[track].delayPre,
        reverbPre: state.channelSends[track].reverbPre,
        insertType: state.channelInserts[track].type,
        insertAmount: state.channelInserts[track].amount,
        insertCurveType: state.channelInserts[track].curveType || "softclip",
        cue: state.cueTracks.has(track),
        latencyMs: state.channelLatencyMs[track],
      };
    });
  
    return {
      bpm: state.bpm,
      swing: state.swing,
      humanize: state.humanize,
      sidechain: state.sidechain,
      sidechainSource: state.sidechainSource,
      cueVolume: state.cueVolume,
      cueOutputMode: state.cueOutputMode,
      masterComp: state.masterComp,
      masterCeiling: state.masterCeiling,
      patterns: structuredClone(state.patterns),
      channelSettings,
      master: {
        // Guards de null: en móvil el DOM de escritorio puede estar PODADO
        // (mobile-dom-prune conserva estos 4 inputs, pero si faltaran el autosave
        // no debe reventar la sesión entera — mejor un valor de respaldo).
        drive: Number(document.getElementById("drive")?.value ?? 12),
        delayMix: Number(document.getElementById("delayMix")?.value ?? 0.12),
        masterVol: Number(document.getElementById("masterVol")?.value ?? 100),
        fuzz: Number(document.getElementById("masterFuzz")?.value ?? state.masterFuzz ?? 0.08),
        eqEnabled: state.masterEqEnabled,
        eqLow: Number(document.getElementById("masterEqLow")?.value ?? state.masterEqLow),
        eqMid: Number(document.getElementById("masterEqMid")?.value ?? state.masterEqMid),
        eqHigh: Number(document.getElementById("masterEqHigh")?.value ?? state.masterEqHigh),
        monoCheck: state.masterMonoCheck,
        pdcExtraLatencyMs: structuredClone(state.extraLatencyMs),
        returnDelayLevel: Number(document.getElementById("returnDelayLevel")?.value ?? state.returnDelayLevel),
        returnReverbLevel: Number(document.getElementById("returnReverbLevel")?.value ?? state.returnReverbLevel),
      },
      buses: {
        levels: {
          drums: state.busLevels.drums,
          music: state.busLevels.music,
        },
        muted: {
          drums: state.busMuted.drums,
          music: state.busMuted.music,
        },
        solo: {
          drums: state.busSolo.drums,
          music: state.busSolo.music,
        },
      },
      automation: {
        selectedParam: state.automation.selectedParam,
        readEnabled: state.automation.readEnabled,
        writeEnabled: state.automation.writeEnabled,
        writeMode: ensureAutomationWriteMode(),
        trimByParam: structuredClone(state.automation.trimByParam),
        modeByParam: structuredClone(state.automation.modeByParam),
        lanes: structuredClone(state.automation.lanes),
      },
      kick: {
        tune: state.kickTune,
        boom: state.kickBoom,
      },
      reactor: {
        x: state.reactorX,
        y: state.reactorY,
        evolveEnabled: state.reactorEvolveEnabled,
        evolveBars: state.reactorEvolveBars,
        macro: structuredClone(state.reactorMacro),
        macroPlay: state.reactorMacroPlay,
        macroSlotA: structuredClone(state.reactorMacroSlotA),
        macroSlotB: structuredClone(state.reactorMacroSlotB),
        macroMorph: state.macroMorph,
      },
      instrument: {
        preset: state.instrumentPreset,
        volume: state.instrumentVol,
        octave: state.instrumentOctave,
        reverb: state.instrumentReverb,
        spread: state.instrumentSpread,
        chordMode: state.chordMode,
        arpRate: state.arpRate,
        voiceMode: state.voiceMode,
        keyboardMap: state.instrumentKeyboardMap,
        keyLatch: state.instrumentKeyLatch,
        glide: state.instrumentGlide,
        lfoRate: state.instrumentLfoRate,
        lfoDepth: state.instrumentLfoDepth,
        distort: state.instrumentDistort,
        fold: state.instrumentFold,
        crush: state.instrumentCrush,
        ring: state.instrumentRing,
        disperse: state.instrumentDisperse,
        samplerBank: state.instrumentSamplerBank,
        sampleRootMidi: state.instrumentSampleRootMidi,
        sampleGrain: state.instrumentSampleGrain,
        sampleHumanize: state.instrumentSampleHumanize,
        sampleRoundRobin: state.instrumentSampleRoundRobin,
        sampleLength: state.instrumentSampleLength,
        samplePunch: state.instrumentSamplePunch,
      },
      autoComposer: {
        enabled: state.autoComposerEnabled,
        genre: state.autoComposerGenre,
        genreManualLock: Boolean(state.autoComposerGenreManualLock),
        songForm: AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto",
        songLengthBars: normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars),
        intensity: state.autoComposerIntensity,
        energy: state.autoComposerEnergy,
        stability: state.autoComposerStability,
        drummerFeel: clamp(Number(state.autoComposerDrummerFeel) || 0.62, 0, 1),
        drummerStyle: getAutoComposerDrummerStyle(state.autoComposerDrummerStyle),
        genreFidelity: normalizeAutoDjGenreFidelity(state.autoComposerGenreFidelity),
        autoSetMode: normalizeAutoDjSetAutoMode(state.autoDjSetAutoMode),
        tempoRps: state.autoComposerTempoRps,
        tempoLockEnabled: state.autoComposerTempoLockEnabled,
        tempoLockBpm: state.autoComposerTempoLockBpm,
        transitionFxEnabled: state.autoComposerTransitionFxEnabled,
        stableSoundLock: state.autoComposerStableSoundLock,
        liveSetMode: state.autoComposerLiveSetMode,
        livePhraseBars: state.autoComposerLivePhraseBars,
        ultraStableMode: state.autoComposerUltraStableMode,
        concertMode: state.autoComposerConcertMode,
        ceremonyMode: state.autoComposerCeremonyMode,
        ceremonyBars: state.autoComposerCeremonyBars,
        ceremonyScale: state.autoComposerCeremonyLockedScale,
        ritualDriftMode: state.autoComposerRitualDriftMode,
        ritualDriftDepth: state.autoComposerRitualDriftDepth,
        ritualBaseToneAmount: state.autoComposerRitualBaseToneAmount,
        ritualBaseDelay: state.autoComposerRitualBaseDelay,
        ritualBaseReverb: state.autoComposerRitualBaseReverb,
        ritualBaseInstrumentReverb: state.autoComposerRitualBaseInstrumentReverb,
        toneAmount: state.autoComposerToneAmount,
        melody: state.autoComposerMelody,
        hookAmount: clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1),
        riffIntensity: normalizeAutoDjRiffIntensity(state.autoComposerRiffIntensity),
        scale: state.autoComposerScale,
        melodyRange: state.autoComposerMelodyRange,
        bars: state.autoComposerBars,
        infiniteMelodyMode: state.autoComposerInfiniteMelodyMode,
        progBuildMode: state.autoComposerProgBuildMode,
        progBuildIntensity: state.autoComposerProgBuildIntensity,
        behaviorMode: state.autoComposerBehaviorMode,
        maintenanceMode: state.autoComposerMaintenanceMode,
        warmupCycles: state.autoComposerWarmupCycles,
        maintenancePulseEnabled: state.autoComposerMaintenancePulseEnabled,
        softClipEnabled: state.autoComposerSoftClipEnabled,
        softClipAmount: state.autoComposerSoftClipAmount,
        modeSlotA: state.autoComposerModeSlotA ? structuredClone(state.autoComposerModeSlotA) : null,
        modeSlotB: state.autoComposerModeSlotB ? structuredClone(state.autoComposerModeSlotB) : null,
        instrumentEnabled: state.autoComposerInstrumentEnabled,
        instrumentGuardEnabled: state.autoComposerInstrumentGuardEnabled,
        thereminEnabled: state.autoComposerThereminEnabled,
        sawbladeEnabled: state.autoComposerSawbladeEnabled,
        // Persistencia compositiva
        macroPhase: state.autoComposerMacroPhase,
        instrumentRole: state.autoComposerInstrumentRole,
        phrasePlan: state.phrasePlan ? structuredClone(state.phrasePlan) : null,
        activePhrase: state.autoComposerActivePhrase ? structuredClone(state.autoComposerActivePhrase) : null,
        bandPhrasePlan: state.bandPhrasePlan ? structuredClone(state.bandPhrasePlan) : null,
        songPlan: state.autoComposerSongPlan ? structuredClone(state.autoComposerSongPlan) : null,
      },
      muted: new Set(state.muted),
      soloed: new Set(state.soloed),
    };
  }

  window.getMixSnapshot = getMixSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getMixSnapshot cargado');
})();
