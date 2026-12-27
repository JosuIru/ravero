/**
 * AUTO-MIGRATED: applyPreset (Fase 3)
 */
(function() {
  'use strict';

  function applyPreset(preset) {
    if (!preset || !preset.patterns || !preset.channels || !preset.master) return;
  
    state.bpm = Number(preset.bpm) || 120;
    syncTempoUiAndTransport(true);
  
    state.swing = Number.isFinite(preset.swing) ? preset.swing : state.swing;
    state.humanize = Number.isFinite(preset.humanize) ? preset.humanize : state.humanize;
    state.sidechain = Number.isFinite(preset.sidechain) ? preset.sidechain : state.sidechain;
    if (typeof preset.sidechainSource === "string") {
      state.sidechainSource = ["kick", "kick-snare", "kick-snare-clap"].includes(preset.sidechainSource) ? preset.sidechainSource : "kick";
    } else {
      state.sidechainSource = "kick";
    }
    state.cueVolume = Number.isFinite(preset.cueVolume) ? Math.max(0, Math.min(1.2, Number(preset.cueVolume))) : state.cueVolume;
    state.cueOutputMode = preset.cueOutputMode === "split" ? "split" : "mix";
    state.masterComp = Number.isFinite(preset.masterComp) ? preset.masterComp : state.masterComp;
    state.masterCeiling = Number.isFinite(preset.masterCeiling) ? preset.masterCeiling : state.masterCeiling;
  
    setElementValue("swing", String(state.swing));
    setElementValue("humanize", String(state.humanize));
    setElementValue("sidechain", String(state.sidechain));
    setElementValue("sidechainSource", state.sidechainSource);
    setElementValue("cueVolume", String(state.cueVolume));
    setElementValue("cueOutputMode", state.cueOutputMode);
    setElementValue("masterComp", String(state.masterComp));
    setElementValue("masterCeiling", String(state.masterCeiling));
  
    state.cueTracks = new Set();
    TRACKS.forEach((track) => {
      if (Array.isArray(preset.patterns[track]) && preset.patterns[track].length === STEPS) {
        state.patterns[track] = normalizePatternStepsArray(preset.patterns[track], STEPS, 0);
        syncPatternToBank(track);
      }
  
      const panel = document.querySelector(`.channel[data-channel="${track}"]`);
      if (!panel) return; // Skip si el panel no existe en UI
      const cfg = preset.channels[track] || {};
      const vol = panel.querySelector(".vol");
      const pan = panel.querySelector(".pan");
      const filter = panel.querySelector(".filter");
      const prob = panel.querySelector(".prob");
  
      if (Number.isFinite(cfg.vol)) vol.value = String(cfg.vol);
      if (Number.isFinite(cfg.pan)) pan.value = String(cfg.pan);
      if (Number.isFinite(cfg.filter)) filter.value = String(cfg.filter);
      if (prob) {
        const probValue = Number.isFinite(cfg.prob) ? cfg.prob : 1;
        prob.value = String(probValue);
        state.channelProbability[track] = probValue;
      }
      ensureChannelSendDefaults(track);
      ensureChannelInsertDefaults(track);
      ensureChannelLatencyDefaults(track);
      if (Number.isFinite(cfg.delaySend)) state.channelSends[track].delay = Math.max(0, Math.min(1, Number(cfg.delaySend)));
      if (Number.isFinite(cfg.reverbSend)) state.channelSends[track].reverb = Math.max(0, Math.min(1, Number(cfg.reverbSend)));
      if (typeof cfg.delayPre === "boolean") state.channelSends[track].delayPre = cfg.delayPre;
      if (typeof cfg.reverbPre === "boolean") state.channelSends[track].reverbPre = cfg.reverbPre;
      if (typeof cfg.insertType === "string") state.channelInserts[track].type = cfg.insertType;
      if (Number.isFinite(cfg.insertAmount)) state.channelInserts[track].amount = Math.max(0, Math.min(1, Number(cfg.insertAmount)));
      if (typeof cfg.insertCurveType === "string") state.channelInserts[track].curveType = cfg.insertCurveType;
      ensureChannelInsertDefaults(track);
      state.channelLatencyMs[track] = Number.isFinite(cfg.latencyMs) ? Math.max(0, Math.min(120, Number(cfg.latencyMs))) : 0;
      const delaySendInput = panel.querySelector(".send-delay");
      const delayModeSelect = panel.querySelector(".send-delay-mode");
      const reverbSendInput = panel.querySelector(".send-reverb");
      const reverbModeSelect = panel.querySelector(".send-reverb-mode");
      const insertTypeSelect = panel.querySelector(".insert-type");
      const insertCurveSelect = panel.querySelector(".insert-curve");
      const insertAmountInput = panel.querySelector(".insert-amount");
      const latencyInput = panel.querySelector(".pdc-latency");
      if (delaySendInput) delaySendInput.value = String(state.channelSends[track].delay);
      if (delayModeSelect) delayModeSelect.value = state.channelSends[track].delayPre ? "pre" : "post";
      if (reverbSendInput) reverbSendInput.value = String(state.channelSends[track].reverb);
      if (reverbModeSelect) reverbModeSelect.value = state.channelSends[track].reverbPre ? "pre" : "post";
      if (insertTypeSelect) insertTypeSelect.value = state.channelInserts[track].type;
      if (insertCurveSelect) insertCurveSelect.value = state.channelInserts[track].curveType || "softclip";
      if (insertAmountInput) insertAmountInput.value = String(state.channelInserts[track].amount);
      if (latencyInput) latencyInput.value = String(state.channelLatencyMs[track]);
  
      if (vol && pan && filter) {
        syncChannelUiToAudio(track, vol.value, pan.value, filter.value);
      }
      applyChannelSendRouting(track);
      applyChannelInsertState(track);
    });
    repairPatternWorkspace({ refreshGrid: false });
    updateCueRouting();
    updatePdcCompensationRouting();
  
    if (Number.isFinite(preset.master.drive)) setElementValue("drive", String(preset.master.drive));
    if (Number.isFinite(preset.master.delayMix)) setElementValue("delayMix", String(preset.master.delayMix));
    if (Number.isFinite(preset.master.masterVol)) setElementValue("masterVol", String(preset.master.masterVol));
    if (Number.isFinite(preset.master.fuzz)) {
      state.masterFuzz = Number(preset.master.fuzz);
      setElementValue("masterFuzz", String(state.masterFuzz));
    }
    if (typeof preset.master.eqEnabled === "boolean") {
      state.masterEqEnabled = preset.master.eqEnabled;
    }
    if (Number.isFinite(preset.master.eqLow)) state.masterEqLow = Math.max(-12, Math.min(12, Number(preset.master.eqLow)));
    if (Number.isFinite(preset.master.eqMid)) state.masterEqMid = Math.max(-12, Math.min(12, Number(preset.master.eqMid)));
    if (Number.isFinite(preset.master.eqHigh)) state.masterEqHigh = Math.max(-12, Math.min(12, Number(preset.master.eqHigh)));
    setElementValue("masterEqLow", String(state.masterEqLow));
    setElementValue("masterEqMid", String(state.masterEqMid));
    setElementValue("masterEqHigh", String(state.masterEqHigh));
    setMasterEqBands(state.masterEqLow, state.masterEqMid, state.masterEqHigh);
    setMasterEqEnabled(state.masterEqEnabled);
    if (typeof preset.master.monoCheck === "boolean") {
      state.masterMonoCheck = preset.master.monoCheck;
    }
    state.extraLatencyMs = structuredClone(DEFAULT_EXTRA_LATENCY_MS);
    if (preset.master.pdcExtraLatencyMs && typeof preset.master.pdcExtraLatencyMs === "object") {
      ensureExtraLatencyDefaults();
      const x = preset.master.pdcExtraLatencyMs;
      if (Number.isFinite(x.instrument)) state.extraLatencyMs.instrument = Math.max(0, Math.min(120, Number(x.instrument)));
      if (Number.isFinite(x.theremin)) state.extraLatencyMs.theremin = Math.max(0, Math.min(120, Number(x.theremin)));
      if (Number.isFinite(x.returnDelay)) state.extraLatencyMs.returnDelay = Math.max(0, Math.min(120, Number(x.returnDelay)));
      if (Number.isFinite(x.returnReverb)) state.extraLatencyMs.returnReverb = Math.max(0, Math.min(120, Number(x.returnReverb)));
    }
    if (Number.isFinite(preset.master.returnDelayLevel)) {
      state.returnDelayLevel = Math.max(0, Math.min(1, Number(preset.master.returnDelayLevel)));
      const input = document.getElementById("returnDelayLevel");
      if (input) input.value = String(state.returnDelayLevel);
    }
    if (Number.isFinite(preset.master.returnReverbLevel)) {
      state.returnReverbLevel = Math.max(0, Math.min(1, Number(preset.master.returnReverbLevel)));
      const input = document.getElementById("returnReverbLevel");
      if (input) input.value = String(state.returnReverbLevel);
    }
    if (preset.buses && typeof preset.buses === "object") {
      if (preset.buses.levels && typeof preset.buses.levels === "object") {
        if (Number.isFinite(preset.buses.levels.drums)) state.busLevels.drums = Math.max(0, Math.min(1.5, Number(preset.buses.levels.drums)));
        if (Number.isFinite(preset.buses.levels.music)) state.busLevels.music = Math.max(0, Math.min(1.5, Number(preset.buses.levels.music)));
      }
      if (preset.buses.muted && typeof preset.buses.muted === "object") {
        state.busMuted.drums = Boolean(preset.buses.muted.drums);
        state.busMuted.music = Boolean(preset.buses.muted.music);
      }
      if (preset.buses.solo && typeof preset.buses.solo === "object") {
        state.busSolo.drums = Boolean(preset.buses.solo.drums);
        state.busSolo.music = Boolean(preset.buses.solo.music);
      }
      const drumsInput = document.getElementById("busDrumsVol");
      const musicInput = document.getElementById("busMusicVol");
      if (drumsInput) drumsInput.value = String(state.busLevels.drums);
      if (musicInput) musicInput.value = String(state.busLevels.music);
    }
    if (preset.automation && typeof preset.automation === "object") {
      if (typeof preset.automation.selectedParam === "string") state.automation.selectedParam = preset.automation.selectedParam;
      if (typeof preset.automation.readEnabled === "boolean") state.automation.readEnabled = preset.automation.readEnabled;
      if (typeof preset.automation.writeEnabled === "boolean") state.automation.writeEnabled = preset.automation.writeEnabled;
      if (typeof preset.automation.writeMode === "string") {
        state.automation.writeMode = ["write", "touch", "latch"].includes(preset.automation.writeMode)
          ? preset.automation.writeMode
          : state.automation.writeMode;
      }
      if (preset.automation.trimByParam && typeof preset.automation.trimByParam === "object") {
        const nextTrim = {};
        Object.entries(preset.automation.trimByParam).forEach(([key, value]) => {
          if (!AUTOMATION_PARAMS.some((param) => param.key === key)) return;
          if (!Number.isFinite(value)) return;
          nextTrim[key] = Math.max(-0.5, Math.min(0.5, Number(value)));
        });
        state.automation.trimByParam = nextTrim;
      }
      if (preset.automation.lanes && typeof preset.automation.lanes === "object") {
        const lanes = {};
        Object.entries(preset.automation.lanes).forEach(([key, values]) => {
          if (!Array.isArray(values)) return;
          lanes[key] = Array.from({ length: STEPS }, (_, idx) => {
            const v = values[idx];
            return Number.isFinite(v) ? Number(v) : null;
          });
        });
        state.automation.lanes = lanes;
      }
      if (preset.automation.modeByParam && typeof preset.automation.modeByParam === "object") {
        const nextModes = {};
        Object.entries(preset.automation.modeByParam).forEach(([key, mode]) => {
          if (mode === "step" || mode === "linear" || mode === "smooth") nextModes[key] = mode;
        });
        state.automation.modeByParam = nextModes;
      }
    }
    clearAutomationWriteLatches();
    if (Number.isFinite(preset.kick?.tune)) {
      state.kickTune = Number(preset.kick.tune);
      setElementValue("kickTune", String(state.kickTune));
    }
    if (Number.isFinite(preset.kick?.boom)) {
      state.kickBoom = Number(preset.kick.boom);
      setElementValue("kickBoom", String(state.kickBoom));
    }
    const hasReactorX = Number.isFinite(preset.reactor?.x);
    const hasReactorY = Number.isFinite(preset.reactor?.y);
    if (hasReactorX) {
      state.reactorX = Number(preset.reactor.x);
      setElementValue("reactorX", String(state.reactorX));
    }
    if (hasReactorY) {
      state.reactorY = Number(preset.reactor.y);
      setElementValue("reactorY", String(state.reactorY));
    }
    if (Number.isFinite(preset.reactor?.evolveBars)) {
      state.reactorEvolveBars = Math.max(1, Math.floor(Number(preset.reactor.evolveBars)));
      setElementValue("evolveBars", String(state.reactorEvolveBars));
    }
    if (typeof preset.reactor?.evolveEnabled === "boolean") setReactorEvolve(preset.reactor.evolveEnabled);
    if (Array.isArray(preset.reactor?.macro) && preset.reactor.macro.length === STEPS) {
      state.reactorMacro = preset.reactor.macro.map((point) => {
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
        return { x: Math.max(0, Math.min(1, point.x)), y: Math.max(0, Math.min(1, point.y)) };
      });
    }
    if (typeof preset.reactor?.macroPlay === "boolean") setReactorMacroPlay(preset.reactor.macroPlay);
    else setReactorMacroPlay(false);
    if (Array.isArray(preset.reactor?.macroSlotA) && preset.reactor.macroSlotA.length === STEPS) {
      state.reactorMacroSlotA = cloneMacro(
        preset.reactor.macroSlotA.map((point) => (point && Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null)),
      );
    }
    if (Array.isArray(preset.reactor?.macroSlotB) && preset.reactor.macroSlotB.length === STEPS) {
      state.reactorMacroSlotB = cloneMacro(
        preset.reactor.macroSlotB.map((point) => (point && Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null)),
      );
    }
    if (Number.isFinite(preset.reactor?.macroMorph)) {
      state.macroMorph = Math.max(0, Math.min(1, Number(preset.reactor.macroMorph)));
      setElementValue("macroMorph", String(state.macroMorph));
    }
    if (Array.isArray(preset.locked)) {
      state.lockedTracks = new Set(
        preset.locked
          .map((t) => String(t || "").trim())
          .filter(Boolean),
      );
    }
  
    if (preset.instrument?.preset) {
      state.instrumentPreset = String(preset.instrument.preset);
      setElementValue("instrumentSelect", state.instrumentPreset);
    }
    if (Number.isFinite(preset.instrument?.volume)) {
      state.instrumentVol = Number(preset.instrument.volume);
      setElementValue("instrumentVol", String(state.instrumentVol));
    }
    if (Number.isFinite(preset.instrument?.octave)) {
      state.instrumentOctave = Number(preset.instrument.octave);
      setElementValue("instrumentOctave", String(state.instrumentOctave));
    }
    if (Number.isFinite(preset.instrument?.reverb)) {
      state.instrumentReverb = Number(preset.instrument.reverb);
      setElementValue("instrumentReverb", String(state.instrumentReverb));
    }
    if (Number.isFinite(preset.instrument?.spread)) {
      state.instrumentSpread = Number(preset.instrument.spread);
      setElementValue("instrumentSpread", String(state.instrumentSpread));
    }
    if (preset.instrument?.chordMode) {
      state.chordMode = String(preset.instrument.chordMode);
      setElementValue("chordMode", state.chordMode);
    }
    if (preset.instrument?.arpRate) {
      state.arpRate = String(preset.instrument.arpRate);
      setElementValue("arpRate", state.arpRate);
    }
    if (preset.instrument?.voiceMode) {
      state.voiceMode = String(preset.instrument.voiceMode);
      setElementValue("voiceMode", state.voiceMode);
    }
    if (preset.instrument?.keyboardMap) {
      state.instrumentKeyboardMap = String(preset.instrument.keyboardMap) === "full" ? "full" : "classic";
      setElementValue("instrumentKeymap", state.instrumentKeyboardMap);
    }
    if (typeof preset.instrument?.keyLatch === "boolean") {
      state.instrumentKeyLatch = preset.instrument.keyLatch;
      refreshInstrumentLatchButton();
    }
    if (Number.isFinite(preset.instrument?.glide)) {
      state.instrumentGlide = Number(preset.instrument.glide);
      setElementValue("instrumentGlide", String(state.instrumentGlide));
    }
    if (Number.isFinite(preset.instrument?.lfoRate)) {
      state.instrumentLfoRate = Number(preset.instrument.lfoRate);
      setElementValue("instrumentLfoRate", String(state.instrumentLfoRate));
    }
    if (Number.isFinite(preset.instrument?.lfoDepth)) {
      state.instrumentLfoDepth = Number(preset.instrument.lfoDepth);
      setElementValue("instrumentLfoDepth", String(state.instrumentLfoDepth));
    }
    if (Number.isFinite(preset.instrument?.distort)) {
      state.instrumentDistort = Number(preset.instrument.distort);
      setElementValue("instrumentDistort", String(state.instrumentDistort));
    }
    if (Number.isFinite(preset.instrument?.fold)) {
      state.instrumentFold = Number(preset.instrument.fold);
      setElementValue("instrumentFold", String(state.instrumentFold));
    }
    if (Number.isFinite(preset.instrument?.crush)) {
      state.instrumentCrush = Number(preset.instrument.crush);
      setElementValue("instrumentCrush", String(state.instrumentCrush));
    }
    if (Number.isFinite(preset.instrument?.ring)) {
      state.instrumentRing = Number(preset.instrument.ring);
      setElementValue("instrumentRing", String(state.instrumentRing));
    }
    if (Number.isFinite(preset.instrument?.disperse)) {
      state.instrumentDisperse = Number(preset.instrument.disperse);
      setElementValue("instrumentDisperse", String(state.instrumentDisperse));
    }
    if (preset.instrument?.samplerBank) {
      const bankKey = String(preset.instrument.samplerBank);
      state.instrumentSamplerBank = isInstrumentSamplerBankKey(bankKey) ? bankKey : "none";
      setElementValue("instrumentSamplerBank", state.instrumentSamplerBank);
      if (state.instrumentSamplerBank !== "none") {
        loadInstrumentSamplerBank(state.instrumentSamplerBank, false).catch(() => {
          updateInstrumentMicStatus("Sampler de micro: no se pudo restaurar el banco sampler.", true);
        });
      }
    }
    if (Number.isFinite(preset.instrument?.sampleRootMidi)) {
      state.instrumentSampleRootMidi = Math.max(24, Math.min(96, Math.round(Number(preset.instrument.sampleRootMidi))));
      setElementValue("instrumentSampleRoot", String(state.instrumentSampleRootMidi));
    }
    if (Number.isFinite(preset.instrument?.sampleGrain)) {
      state.instrumentSampleGrain = Math.max(0, Math.min(1, Number(preset.instrument.sampleGrain)));
      setElementValue("instrumentSampleGrain", String(state.instrumentSampleGrain));
    }
    if (Number.isFinite(preset.instrument?.sampleHumanize)) {
      state.instrumentSampleHumanize = Math.max(0, Math.min(1, Number(preset.instrument.sampleHumanize)));
      const input = document.getElementById("instrumentSampleHumanize");
      if (input) input.value = String(state.instrumentSampleHumanize);
    }
    if (Number.isFinite(preset.instrument?.sampleRoundRobin)) {
      state.instrumentSampleRoundRobin = Math.max(1, Math.min(6, Math.round(Number(preset.instrument.sampleRoundRobin))));
      const input = document.getElementById("instrumentSampleRoundRobin");
      if (input) input.value = String(state.instrumentSampleRoundRobin);
      if (state.instrumentSamplerBank !== "none") {
        loadInstrumentSamplerBank(state.instrumentSamplerBank, false).catch(() => {
          updateInstrumentMicStatus("Sampler de micro: no se pudo actualizar el round robin.", true);
        });
      }
    }
    if (Number.isFinite(preset.instrument?.sampleLength)) {
      state.instrumentSampleLength = Math.max(0, Math.min(1, Number(preset.instrument.sampleLength)));
      const input = document.getElementById("instrumentSampleLength");
      if (input) input.value = String(state.instrumentSampleLength);
    }
    if (Number.isFinite(preset.instrument?.samplePunch)) {
      state.instrumentSamplePunch = Math.max(0, Math.min(1, Number(preset.instrument.samplePunch)));
      const input = document.getElementById("instrumentSamplePunch");
      if (input) input.value = String(state.instrumentSamplePunch);
    }
    if (preset.autoComposer && typeof preset.autoComposer === "object") {
      const nextGenre = String(preset.autoComposer.genre || state.autoComposerGenre);
      if (Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, nextGenre)) window.setAutoComposerGenre(nextGenre, { mode: "system" });
      if (typeof preset.autoComposer.genreManualLock === "boolean") {
        state.autoComposerGenreManualLock = preset.autoComposer.genreManualLock;
      }
      if (typeof preset.autoComposer.songForm === "string") {
        const nextSongForm = String(preset.autoComposer.songForm);
        state.autoComposerSongForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(nextSongForm) ? nextSongForm : "auto";
      }
      if (preset.autoComposer.songLengthBars !== undefined) {
        state.autoComposerSongLengthBars = normalizeAutoComposerSongLengthBars(preset.autoComposer.songLengthBars);
      }
      if (Number.isFinite(preset.autoComposer.intensity)) {
        state.autoComposerIntensity = Math.max(0, Math.min(1, Number(preset.autoComposer.intensity)));
      }
      if (Number.isFinite(preset.autoComposer.energy)) {
        state.autoComposerEnergy = Math.max(0, Math.min(1, Number(preset.autoComposer.energy)));
      }
      if (Number.isFinite(preset.autoComposer.stability)) {
        state.autoComposerStability = Math.max(0, Math.min(1, Number(preset.autoComposer.stability)));
      }
      if (Number.isFinite(preset.autoComposer.drummerFeel)) {
        state.autoComposerDrummerFeel = clamp(Number(preset.autoComposer.drummerFeel), 0, 1);
      }
      if (typeof preset.autoComposer.drummerStyle === "string") {
        state.autoComposerDrummerStyle = getAutoComposerDrummerStyle(preset.autoComposer.drummerStyle);
      }
      if (typeof preset.autoComposer.genreFidelity === "string") {
        state.autoComposerGenreFidelity = normalizeAutoDjGenreFidelity(preset.autoComposer.genreFidelity);
      }
      if (typeof preset.autoComposer.autoSetMode === "string") {
        state.autoDjSetAutoMode = normalizeAutoDjSetAutoMode(preset.autoComposer.autoSetMode);
      }
      if (Number.isFinite(preset.autoComposer.tempoRps)) {
        state.autoComposerTempoRps = Math.max(0.1, Math.min(8, Number(preset.autoComposer.tempoRps)));
      }
      if (typeof preset.autoComposer.tempoLockEnabled === "boolean") {
        state.autoComposerTempoLockEnabled = preset.autoComposer.tempoLockEnabled;
      }
      if (Number.isFinite(preset.autoComposer.tempoLockBpm)) {
        state.autoComposerTempoLockBpm = Math.max(60, Math.min(200, Number(preset.autoComposer.tempoLockBpm)));
      }
      if (typeof preset.autoComposer.transitionFxEnabled === "boolean") {
        state.autoComposerTransitionFxEnabled = preset.autoComposer.transitionFxEnabled;
      }
      if (typeof preset.autoComposer.stableSoundLock === "boolean") {
        state.autoComposerStableSoundLock = preset.autoComposer.stableSoundLock;
      }
      if (typeof preset.autoComposer.liveSetMode === "boolean") {
        state.autoComposerLiveSetMode = preset.autoComposer.liveSetMode;
      }
      if (Number.isFinite(preset.autoComposer.livePhraseBars)) {
        const liveBars = Math.round(Number(preset.autoComposer.livePhraseBars));
        state.autoComposerLivePhraseBars = [4, 8, 16, 32, 64].includes(liveBars) ? liveBars : 8;
      }
      if (typeof preset.autoComposer.ultraStableMode === "boolean") {
        state.autoComposerUltraStableMode = preset.autoComposer.ultraStableMode;
      }
      if (typeof preset.autoComposer.concertMode === "boolean") {
        state.autoComposerConcertMode = preset.autoComposer.concertMode;
      }
      if (typeof preset.autoComposer.ceremonyMode === "boolean") {
        state.autoComposerCeremonyMode = preset.autoComposer.ceremonyMode;
      }
      if (Number.isFinite(preset.autoComposer.ceremonyBars)) {
        const ceremonyBars = Math.round(Number(preset.autoComposer.ceremonyBars));
        state.autoComposerCeremonyBars = [32, 64].includes(ceremonyBars) ? ceremonyBars : 32;
      }
      if (typeof preset.autoComposer.ceremonyScale === "string") {
        const nextScale = String(preset.autoComposer.ceremonyScale);
        state.autoComposerCeremonyLockedScale = ["profile", "minor", "major", "dorian", "phrygian", "harmonicMinor", "pentatonic", "chromatic"].includes(nextScale)
          ? nextScale
          : "profile";
      }
      if (typeof preset.autoComposer.ritualDriftMode === "boolean") {
        state.autoComposerRitualDriftMode = preset.autoComposer.ritualDriftMode;
      }
      if (Number.isFinite(preset.autoComposer.ritualDriftDepth)) {
        state.autoComposerRitualDriftDepth = clamp(Number(preset.autoComposer.ritualDriftDepth), 0, 1);
      }
      if (Number.isFinite(preset.autoComposer.ritualBaseToneAmount)) {
        state.autoComposerRitualBaseToneAmount = clamp(Number(preset.autoComposer.ritualBaseToneAmount), 0, 1);
      }
      if (Number.isFinite(preset.autoComposer.ritualBaseDelay)) {
        state.autoComposerRitualBaseDelay = clamp(Number(preset.autoComposer.ritualBaseDelay), 0, 1);
      }
      if (Number.isFinite(preset.autoComposer.ritualBaseReverb)) {
        state.autoComposerRitualBaseReverb = clamp(Number(preset.autoComposer.ritualBaseReverb), 0, 1);
      }
      if (Number.isFinite(preset.autoComposer.ritualBaseInstrumentReverb)) {
        state.autoComposerRitualBaseInstrumentReverb = clamp(Number(preset.autoComposer.ritualBaseInstrumentReverb), 0, 0.8);
      }
      if (Number.isFinite(preset.autoComposer.toneAmount)) {
        state.autoComposerToneAmount = Math.max(0, Math.min(1, Number(preset.autoComposer.toneAmount)));
      }
      if (Number.isFinite(preset.autoComposer.melody)) {
        state.autoComposerMelody = Math.max(0, Math.min(1, Number(preset.autoComposer.melody)));
      }
      if (Number.isFinite(preset.autoComposer.hookAmount)) {
        state.autoComposerHookAmount = Math.max(0, Math.min(1, Number(preset.autoComposer.hookAmount)));
      }
      if (typeof preset.autoComposer.riffIntensity === "string") {
        state.autoComposerRiffIntensity = normalizeAutoDjRiffIntensity(preset.autoComposer.riffIntensity);
      }
      if (typeof preset.autoComposer.scale === "string") {
        const nextScale = String(preset.autoComposer.scale);
        const validScale = ["profile", "minor", "major", "dorian", "phrygian", "harmonicMinor", "pentatonic", "chromatic"].includes(nextScale)
          ? nextScale
          : "profile";
        setAutoComposerScale(validScale);
      }
      if (Number.isFinite(preset.autoComposer.melodyRange)) {
        state.autoComposerMelodyRange = Math.max(2, Math.min(24, Math.round(Number(preset.autoComposer.melodyRange))));
      }
      if (Number.isFinite(preset.autoComposer.bars)) {
        state.autoComposerBars = Math.max(1, Math.min(32, Math.round(Number(preset.autoComposer.bars))));
      }
      if (typeof preset.autoComposer.infiniteMelodyMode === "boolean") {
        state.autoComposerInfiniteMelodyMode = preset.autoComposer.infiniteMelodyMode;
      }
      if (typeof preset.autoComposer.progBuildMode === "boolean") {
        state.autoComposerProgBuildMode = preset.autoComposer.progBuildMode;
      }
      if (typeof preset.autoComposer.progBuildIntensity === "string") {
        const nextIntensity = String(preset.autoComposer.progBuildIntensity);
        state.autoComposerProgBuildIntensity = ["soft", "club", "hard"].includes(nextIntensity) ? nextIntensity : "club";
      }
      if (typeof preset.autoComposer.behaviorMode === "string") {
        const nextMode = String(preset.autoComposer.behaviorMode);
        state.autoComposerBehaviorMode = AUTO_DJ_BEHAVIOR_MODES.has(nextMode) ? nextMode : "club";
      }
      if (typeof preset.autoComposer.maintenanceMode === "string") {
        const nextMode = String(preset.autoComposer.maintenanceMode);
        state.autoComposerMaintenanceMode = AUTO_DJ_MAINTENANCE_MODES.has(nextMode) ? nextMode : "soft";
      }
      if (Number.isFinite(preset.autoComposer.warmupCycles)) {
        const warmup = Math.round(Number(preset.autoComposer.warmupCycles));
        state.autoComposerWarmupCycles = AUTO_DJ_STARTUP_WARMUP_ALLOWED.has(warmup) ? warmup : AUTO_DJ_STARTUP_WARMUP_CYCLES;
      }
      if (typeof preset.autoComposer.maintenancePulseEnabled === "boolean") {
        state.autoComposerMaintenancePulseEnabled = preset.autoComposer.maintenancePulseEnabled;
      }
      if (typeof preset.autoComposer.softClipEnabled === "boolean") {
        state.autoComposerSoftClipEnabled = preset.autoComposer.softClipEnabled;
      }
      if (Number.isFinite(preset.autoComposer.softClipAmount)) {
        state.autoComposerSoftClipAmount = clamp(Number(preset.autoComposer.softClipAmount), 0, 1);
      }
      if (preset.autoComposer.modeSlotA && typeof preset.autoComposer.modeSlotA === "object") {
        state.autoComposerModeSlotA = structuredClone(preset.autoComposer.modeSlotA);
      }
      if (preset.autoComposer.modeSlotB && typeof preset.autoComposer.modeSlotB === "object") {
        state.autoComposerModeSlotB = structuredClone(preset.autoComposer.modeSlotB);
      }
      // Persistencia compositiva: phrasePlan + activePhrase + bandPhrasePlan + songPlan.
      // Sin esto, al recargar un preset se pierde la continuidad melodica/armonica.
      if (preset.autoComposer.phrasePlan && typeof preset.autoComposer.phrasePlan === "object") {
        state.phrasePlan = structuredClone(preset.autoComposer.phrasePlan);
      }
      if (preset.autoComposer.activePhrase && typeof preset.autoComposer.activePhrase === "object") {
        state.autoComposerActivePhrase = structuredClone(preset.autoComposer.activePhrase);
      }
      if (preset.autoComposer.bandPhrasePlan && typeof preset.autoComposer.bandPhrasePlan === "object") {
        state.bandPhrasePlan = structuredClone(preset.autoComposer.bandPhrasePlan);
      }
      if (preset.autoComposer.songPlan && typeof preset.autoComposer.songPlan === "object") {
        state.autoComposerSongPlan = structuredClone(preset.autoComposer.songPlan);
      }
      if (typeof preset.autoComposer.macroPhase === "string") {
        state.autoComposerMacroPhase = preset.autoComposer.macroPhase;
      }
      if (typeof preset.autoComposer.instrumentRole === "string") {
        state.autoComposerInstrumentRole = preset.autoComposer.instrumentRole;
      }
      // Auto DJ siempre inicia desactivado para evitar inicio automatico inesperado
      // El usuario puede activarlo manualmente cuando quiera
      state.autoComposerEnabled = false;
      if (typeof preset.autoComposer.instrumentEnabled === "boolean") {
        state.autoComposerInstrumentEnabled = preset.autoComposer.instrumentEnabled;
      }
      if (typeof preset.autoComposer.instrumentGuardEnabled === "boolean") {
        state.autoComposerInstrumentGuardEnabled = preset.autoComposer.instrumentGuardEnabled;
      }
      if (typeof preset.autoComposer.thereminEnabled === "boolean") {
        state.autoComposerThereminEnabled = preset.autoComposer.thereminEnabled;
      }
      if (typeof preset.autoComposer.sawbladeEnabled === "boolean") {
        state.autoComposerSawbladeEnabled = preset.autoComposer.sawbladeEnabled;
      }
      state.autoComposerTempoRampActive = false;
      state.autoComposerTempoAnchorBpm = Math.max((window.rangoTempoDelGenero?.suelo?.() || 60), Math.min((window.rangoTempoDelGenero?.techo?.() || 200), Number(state.bpm) || 120));
      state.autoComposerBarsSinceStyleChange = 32;
      state.autoComposerBarsSinceInstrumentChange = 32;
      state.autoComposerBarsSinceRootChange = 64;
      state.autoComposerRitualDriftPhase = 0;
      state.autoComposerCycleCounter = 0;
      state.autoComposerBarCounter = 0;
      applyAutoDjSoftClipSettings();
    }
  
    setDrive(Number(document.getElementById("drive").value));
    setMasterFuzz(state.masterFuzz);
    setMasterEqBands(state.masterEqLow, state.masterEqMid, state.masterEqHigh);
    setMasterEqEnabled(state.masterEqEnabled);
    setMasterCompression(state.masterComp);
    setMasterCeiling(state.masterCeiling);
    setMonoCheck(state.masterMonoCheck);
    setReturnLevels(state.returnDelayLevel, state.returnReverbLevel);
    updateBusRouting();
    updatePdcCompensationRouting();
    if (delayWet) delayWet.gain.value = Number(document.getElementById("delayMix").value);
    // Ley POST (12-07): masterBus es la referencia (1) y el volumen va al nodo de después del limitador. Escribirlo aquí
    // en masterBus aplicaba el volumen del preset DOS veces (cabeza y salida) hasta el siguiente play.
    if (masterBus) masterBus.gain.value = 1;
    if (typeof window.applyMasterUserVolume === "function") window.applyMasterUserVolume(Number(document.getElementById("masterVol").value));
    if (instrumentBus) instrumentBus.gain.value = state.instrumentVol;
    if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;
    if (instrumentSaturator) setInstrumentDistort(state.instrumentDistort);
    if (instrumentWavefolder) setInstrumentFold(state.instrumentFold);
    if (instrumentCrusher) setInstrumentCrush(state.instrumentCrush);
    if (instrumentRingGain) setInstrumentRing(state.instrumentRing);
    if (instrumentDisperseSend) setInstrumentDisperse(state.instrumentDisperse);
    if (hasReactorX || hasReactorY) applyReactor(state.reactorX, state.reactorY, "preset");
    ensureAllAutomationLanes();
    refreshAutomationUi();
    refreshAutoComposerControls();
  
    createStepGrid();
    renderPianoKeyboard();
    syncHeldInstrumentRoots();
    state.currentStyleLabel = "custom";
    TRACKS.forEach((track) => updateChannelButtonState(track));
    updateStatusStrip();
  }

  window.applyPreset = applyPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyPreset cargado');
})();
