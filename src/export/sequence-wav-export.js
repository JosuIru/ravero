// Exportadores WAV de la secuencia, migrados del monolito app.js.
// exportSequenceWav: render offline de la mezcla completa (máster+canales+FX) a un WAV.
// exportSequenceStemsWav: un WAV por pista (stems) vía renderStemWavForTrack (en app.js).
//
// MIGRACIÓN (no dedup): consumidor (master-controls.js) usa typeof+bare → cae a window.X.
// Todas las deps son window-accesibles (triggerKick/Snare/Hat/Bass/Clap, getMixSnapshot,
// makeDistortionCurve, createImpulseResponse, audioBufferToWav, downloadBlob,
// renderStemWavForTrack…) y los globals STEPS/state/TRACKS siguen en app.js (entorno
// léxico global compartido). Off hot-path: solo se disparan al exportar.
(function () {
  'use strict';

  async function exportSequenceWav() {
    const bars = 8;
    const snapshot = getMixSnapshot();
    const stepDur = 60 / snapshot.bpm / 4;
    const totalSteps = bars * STEPS;
    const duration = stepDur * totalSteps + 1;
    const sampleRate = getOfflineExportSampleRate();
    const offlineCtx = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  
    const master = offlineCtx.createGain();
    master.gain.value = snapshot.master.masterVol;
  
    const hp = offlineCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 20;
  
    const drive = offlineCtx.createWaveShaper();
    drive.curve = makeDistortionCurve(snapshot.master.drive);
    drive.oversample = "2x";
    const eqLow = offlineCtx.createBiquadFilter();
    eqLow.type = "lowshelf";
    eqLow.frequency.value = 120;
    const eqMid = offlineCtx.createBiquadFilter();
    eqMid.type = "peaking";
    eqMid.frequency.value = 1200;
    eqMid.Q.value = 0.8;
    const eqHigh = offlineCtx.createBiquadFilter();
    eqHigh.type = "highshelf";
    eqHigh.frequency.value = 7600;
    const eqEnabled = Boolean(snapshot.master.eqEnabled);
    eqLow.gain.value = eqEnabled ? (Number(snapshot.master.eqLow) || 0) : 0;
    eqMid.gain.value = eqEnabled ? (Number(snapshot.master.eqMid) || 0) : 0;
    eqHigh.gain.value = eqEnabled ? (Number(snapshot.master.eqHigh) || 0) : 0;
    const fuzz = offlineCtx.createWaveShaper();
    fuzz.curve = makeDistortionCurve((snapshot.master.fuzz ?? state.masterFuzz) * 55);
    fuzz.oversample = "4x";
  
    const delay = offlineCtx.createDelay(0.45);
    delay.delayTime.value = 0.24;
    const delayFeedback = offlineCtx.createGain();
    delayFeedback.gain.value = 0.28;
    const delayWetGain = offlineCtx.createGain();
    delayWetGain.gain.value = snapshot.master.delayMix;
  
    const out = offlineCtx.createGain();
    const comp = offlineCtx.createDynamicsCompressor();
    const limit = offlineCtx.createGain();
    const finalOut = offlineCtx.createGain();
    const stereoOut = offlineCtx.createGain();
    const monoOut = offlineCtx.createGain();
    const monoSplit = offlineCtx.createChannelSplitter(2);
    const monoSum = offlineCtx.createGain();
    const monoMerge = offlineCtx.createChannelMerger(2);
    const threshold = -28 + snapshot.masterComp * 22;
    const ratio = 2 + snapshot.masterComp * 6;
    comp.threshold.value = threshold;
    comp.knee.value = 12;
    comp.ratio.value = ratio;
    comp.attack.value = 0.004;
    comp.release.value = 0.15;
    limit.gain.value = snapshot.masterCeiling;
    const monoCheckEnabled = Boolean(snapshot.master.monoCheck);
    stereoOut.gain.value = monoCheckEnabled ? 0 : 1;
    monoOut.gain.value = monoCheckEnabled ? 1 : 0;
    monoSum.gain.value = 0.5;
  
    master.connect(hp);
    hp.connect(drive);
    drive.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(fuzz);
    fuzz.connect(out);
    fuzz.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(delayWetGain);
    delayWetGain.connect(out);
    out.connect(comp);
    comp.connect(limit);
    limit.connect(stereoOut);
    limit.connect(monoSplit);
    monoSplit.connect(monoSum, 0);
    monoSplit.connect(monoSum, 1);
    monoSum.connect(monoMerge, 0, 0);
    monoSum.connect(monoMerge, 0, 1);
    monoMerge.connect(monoOut);
    stereoOut.connect(finalOut);
    monoOut.connect(finalOut);
    finalOut.connect(offlineCtx.destination);
  
    const fxDelayInputOff = offlineCtx.createGain();
    const fxDelayNodeOff = offlineCtx.createDelay(0.8);
    const fxDelayFeedbackOff = offlineCtx.createGain();
    const fxDelayWetOff = offlineCtx.createGain();
    const fxDelayPdcOff = offlineCtx.createDelay(0.15);
    const fxReverbInputOff = offlineCtx.createGain();
    const fxReverbConvolverOff = offlineCtx.createConvolver();
    const fxReverbWetOff = offlineCtx.createGain();
    const fxReverbPdcOff = offlineCtx.createDelay(0.15);
    fxDelayNodeOff.delayTime.value = 0.28;
    fxDelayFeedbackOff.gain.value = 0.32;
    fxDelayWetOff.gain.value = snapshot.master.returnDelayLevel ?? state.returnDelayLevel;
    fxReverbConvolverOff.buffer = createImpulseResponse(offlineCtx, 2.6, 2.2);
    fxReverbWetOff.gain.value = snapshot.master.returnReverbLevel ?? state.returnReverbLevel;
    fxDelayInputOff.connect(fxDelayNodeOff);
    fxDelayNodeOff.connect(fxDelayFeedbackOff);
    fxDelayFeedbackOff.connect(fxDelayNodeOff);
    fxDelayNodeOff.connect(fxDelayWetOff);
    fxDelayWetOff.connect(fxDelayPdcOff);
    fxDelayPdcOff.connect(master);
    fxReverbInputOff.connect(fxReverbConvolverOff);
    fxReverbConvolverOff.connect(fxReverbWetOff);
    fxReverbWetOff.connect(fxReverbPdcOff);
    fxReverbPdcOff.connect(master);
  
    const offChannels = {};
    const pdcExtra = snapshot.master.pdcExtraLatencyMs || {};
    const pdcReturnDelay = Number.isFinite(pdcExtra.returnDelay) ? Math.max(0, Math.min(120, Number(pdcExtra.returnDelay))) : 0;
    const pdcReturnReverb = Number.isFinite(pdcExtra.returnReverb) ? Math.max(0, Math.min(120, Number(pdcExtra.returnReverb))) : 0;
    const maxLatencyMs = TRACKS.reduce((maxMs, track) => {
      const ms = Number(snapshot.channelSettings?.[track]?.latencyMs ?? 0);
      return Math.max(maxMs, Number.isFinite(ms) ? Math.max(0, Math.min(120, ms)) : 0);
    }, Math.max(pdcReturnDelay, pdcReturnReverb));
    fxDelayPdcOff.delayTime.value = Math.min(0.15, Math.max(0, maxLatencyMs - pdcReturnDelay) / 1000);
    fxReverbPdcOff.delayTime.value = Math.min(0.15, Math.max(0, maxLatencyMs - pdcReturnReverb) / 1000);
    TRACKS.forEach((track) => {
      const sendCfg = snapshot.channelSettings[track] || {};
      const trackLatencyMs = Number.isFinite(sendCfg.latencyMs) ? Math.max(0, Math.min(120, Number(sendCfg.latencyMs))) : 0;
      const compensationMs = Math.max(0, maxLatencyMs - trackLatencyMs);
      const input = offlineCtx.createGain();
      const gain = offlineCtx.createGain();
      const sidechainGain = offlineCtx.createGain();
      const insertDryGain = offlineCtx.createGain();
      const insertWetGain = offlineCtx.createGain();
      const insertDriveNode = offlineCtx.createWaveShaper();
  // 4x igual que en el grafo en vivo: es render OFFLINE, el coste no compite con nada y
  // la radio pre-renderizada se lleva el mismo ruido gris si no se pone.
  insertDriveNode.oversample = "4x";
      const insertTiltNode = offlineCtx.createBiquadFilter();
      const insertLowcutNode = offlineCtx.createBiquadFilter();
      const insertMix = offlineCtx.createGain();
      const pan = offlineCtx.createStereoPanner();
      const pdcDelay = offlineCtx.createDelay(0.15);
      const filter = offlineCtx.createBiquadFilter();
      const preDelaySend = offlineCtx.createGain();
      const preReverbSend = offlineCtx.createGain();
      const postDelaySend = offlineCtx.createGain();
      const postReverbSend = offlineCtx.createGain();
      filter.type = "lowpass";
      filter.frequency.value = snapshot.channelSettings[track].filter;
      insertTiltNode.type = "highshelf";
      insertTiltNode.frequency.value = 2800;
      insertLowcutNode.type = "highpass";
      gain.gain.value = snapshot.channelSettings[track].vol;
      sidechainGain.gain.value = 1;
      pan.pan.value = snapshot.channelSettings[track].pan;
      input.connect(gain);
      gain.connect(sidechainGain);
      sidechainGain.connect(insertDryGain);
      sidechainGain.connect(insertDriveNode);
      insertDriveNode.connect(insertTiltNode);
      insertTiltNode.connect(insertLowcutNode);
      insertLowcutNode.connect(insertWetGain);
      insertDryGain.connect(insertMix);
      insertWetGain.connect(insertMix);
      insertMix.connect(filter);
      filter.connect(pan);
      pan.connect(pdcDelay);
      pdcDelay.connect(master);
      input.connect(preDelaySend);
      input.connect(preReverbSend);
      pan.connect(postDelaySend);
      pan.connect(postReverbSend);
      preDelaySend.connect(fxDelayInputOff);
      postDelaySend.connect(fxDelayInputOff);
      preReverbSend.connect(fxReverbInputOff);
      postReverbSend.connect(fxReverbInputOff);
      const delayAmount = Number.isFinite(sendCfg.delaySend) ? sendCfg.delaySend : 0;
      const reverbAmount = Number.isFinite(sendCfg.reverbSend) ? sendCfg.reverbSend : 0;
      const delayPre = Boolean(sendCfg.delayPre);
      const reverbPre = Boolean(sendCfg.reverbPre);
      preDelaySend.gain.value = delayPre ? delayAmount : 0;
      postDelaySend.gain.value = delayPre ? 0 : delayAmount;
      preReverbSend.gain.value = reverbPre ? reverbAmount : 0;
      postReverbSend.gain.value = reverbPre ? 0 : reverbAmount;
      pdcDelay.delayTime.value = Math.min(0.15, compensationMs / 1000);
      const insertType = typeof sendCfg.insertType === "string" ? sendCfg.insertType : "none";
      const insertAmount = Number.isFinite(sendCfg.insertAmount) ? Math.max(0, Math.min(1, Number(sendCfg.insertAmount))) : 0;
      const wet = insertType === "none" ? 0 : insertAmount;
      const dry = Math.max(0, 1 - wet * 0.75);
      insertDryGain.gain.value = dry;
      insertWetGain.gain.value = wet;
      insertDriveNode.curve = makeDistortionCurve(insertType === "drive" ? 8 + insertAmount * 36 : 0);
      insertTiltNode.gain.value = insertType === "tilt" ? -6 + insertAmount * 12 : 0;
      insertLowcutNode.frequency.value = insertType === "lowcut" ? 60 + insertAmount * 1200 : 20;
      offChannels[track] = { input, gain, sidechainGain };
    });
  
    for (let i = 0; i < totalSteps; i += 1) {
      const baseTime = i * stepDur;
      const step = i % STEPS;
      const arrangement = state.arrangementEnabled ? getArrangementForStep(i) : { gain: null };
      const arrangementGain = arrangement.gain;
      let sidechainTriggered = false;
      const sidechainSources = getSidechainSourceTracks(snapshot.sidechainSource || "kick");
  
      TRACKS.forEach((track) => {
        if (!shouldTrackPlay(track, step, snapshot.patterns, snapshot.muted, snapshot.soloed)) return;
        const channelProb = snapshot.channelSettings[track]?.prob ?? 1;
        if (!shouldTriggerByProbability(channelProb)) return;
        const { time, velocity } = getStepTiming(baseTime, step, snapshot.humanize, snapshot.swing, stepDur);
        const levelMul = arrangementGain?.[track] ?? 1;
        const busMul = getSnapshotBusPlaybackMultiplier(snapshot, getTrackBus(track));
        if (levelMul <= 0 || busMul <= 0) return;
        const finalVelocity = velocity * levelMul * busMul;
  
        if (sidechainSources.includes(track)) sidechainTriggered = true;
        if (track === "kick") triggerKick(offlineCtx, offChannels.kick.input, time, finalVelocity);
        if (track === "snare") triggerSnare(offlineCtx, offChannels.snare.input, time, finalVelocity);
        if (track === "hihat") triggerHat(offlineCtx, offChannels.hihat.input, time, finalVelocity);
        if (track === "bass") triggerBass(offlineCtx, offChannels.bass.input, time, step, finalVelocity);
        if (track === "clap") triggerClap(offlineCtx, offChannels.clap.input, time, finalVelocity);
      });
  
      if (sidechainTriggered) pumpSidechain(offChannels.bass.sidechainGain, baseTime, snapshot.sidechain, stepDur);
    }
  
    const rendered = await offlineCtx.startRendering();
    const wavBlob = audioBufferToWav(rendered);
    downloadBlob(wavBlob, "neon-grid-export.wav");
  }

  async function exportSequenceStemsWav() {
    const snapshot = getMixSnapshot();
    const bars = 8;
    for (const track of TRACKS) {
      const stem = await renderStemWavForTrack(track, snapshot, bars);
      downloadBlob(stem, `neon-grid-${track}.wav`);
    }
  }

  window.exportSequenceWav = exportSequenceWav;
  window.exportSequenceStemsWav = exportSequenceStemsWav;
})();
