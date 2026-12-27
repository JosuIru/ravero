/**
 * RENDER OFFLINE para export (desmontaje de app.js): renderiza clips/stems en
 * OfflineAudioContext y mide latencias de ruta para el PDC.
 *
 * Llamadores: sequence-wav-export.js (stems), freeze-tracks.js (congelar pista),
 * update-pdc-compensation.js (medición) y el export de arrangement de app.js.
 * Todas las deps (state, TRACKS, triggers de drums, getStepTiming, sidechain…)
 * resuelven en tiempo de LLAMADA vía el ámbito global compartido.
 */
(function () {
  'use strict';

/**
 * Renderiza un clip en un contexto offline
 * @param {OfflineAudioContext} offlineCtx - Contexto offline
 * @param {Object} clip - Objeto clip
 * @param {number} startTime - Tiempo de inicio en segundos
 * @param {number} secondsPerBar - Duración de un bar en segundos
 */
async function renderClipToOfflineContext(offlineCtx, clip, startTime, secondsPerBar) {
  const clipDuration = clip.durationBars * secondsPerBar;

  // Si el clip tiene audioBuffer (clip de audio grabado)
  if (clip.audioBuffer) {
    const source = offlineCtx.createBufferSource();
    source.buffer = clip.audioBuffer;
    source.connect(offlineCtx.destination);
    source.start(startTime);
    return true;
  }

  // MIDI/patrón: NO se sintetiza aquí. Sintetizarlos exigiría remontar el grafo de
  // audio entero en el contexto offline, que es justo lo que hace la ruta buena
  // (exportarCancionOffline, src/export/offline-song-export.js).
  // Devolver `false` es lo que impide que el llamador entregue un WAV MUDO diciendo
  // que la exportación fue bien (2026-08-17: bounceTrack hacía exactamente eso).
  if (clip.type === 'midi' || clip.pattern) {
    console.log(`[Render] Clip ${clip.id} (${clip.type}): sin síntesis offline — no se renderiza`);
    return false;
  }

  if (clip.trackId && TRACKS.includes(clip.trackId)) {
    console.log(`[Render] Drum clip ${clip.id} on ${clip.trackId}: sin síntesis offline — no se renderiza`);
    return false;
  }
  return false;
}

async function measureOfflinePathLatencyMs(durationSeconds, builder) {
  const sr = 44100;
  const totalSeconds = Math.max(0.2, Number(durationSeconds) || 1);
  const frames = Math.max(1024, Math.ceil(totalSeconds * sr));
  const ctx = new OfflineAudioContext(1, frames, sr);
  const impulseBuffer = ctx.createBuffer(1, 8, sr);
  impulseBuffer.getChannelData(0)[0] = 1;
  const source = ctx.createBufferSource();
  source.buffer = impulseBuffer;
  builder(ctx, source, ctx.destination);
  source.start(0);
  const rendered = await ctx.startRendering();
  const data = rendered.getChannelData(0);
  const threshold = 0.0005;
  let hit = -1;
  for (let i = 0; i < data.length; i += 1) {
    if (Math.abs(data[i]) >= threshold) {
      hit = i;
      break;
    }
  }
  if (hit < 0) return 0;
  return (hit / sr) * 1000;
}

async function renderStemWavForTrack(track, snapshot, bars = 8) {
  const stepDur = 60 / snapshot.bpm / 4;
  const totalSteps = bars * STEPS;
  const duration = stepDur * totalSteps + 1;
  const sampleRate = getOfflineExportSampleRate();
  const offlineCtx = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);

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
  const filter = offlineCtx.createBiquadFilter();
  const preDelaySend = offlineCtx.createGain();
  const preReverbSend = offlineCtx.createGain();
  const postDelaySend = offlineCtx.createGain();
  const postReverbSend = offlineCtx.createGain();
  const fxDelayInputOff = offlineCtx.createGain();
  const fxDelayNodeOff = offlineCtx.createDelay(0.8);
  const fxDelayFeedbackOff = offlineCtx.createGain();
  const fxDelayWetOff = offlineCtx.createGain();
  const fxReverbInputOff = offlineCtx.createGain();
  const fxReverbConvolverOff = offlineCtx.createConvolver();
  const fxReverbWetOff = offlineCtx.createGain();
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
  pan.connect(offlineCtx.destination);
  fxDelayNodeOff.delayTime.value = 0.28;
  fxDelayFeedbackOff.gain.value = 0.32;
  fxDelayWetOff.gain.value = snapshot.master.returnDelayLevel ?? state.returnDelayLevel;
  fxReverbConvolverOff.buffer = createImpulseResponse(offlineCtx, 2.6, 2.2);
  fxReverbWetOff.gain.value = snapshot.master.returnReverbLevel ?? state.returnReverbLevel;
  fxDelayInputOff.connect(fxDelayNodeOff);
  fxDelayNodeOff.connect(fxDelayFeedbackOff);
  fxDelayFeedbackOff.connect(fxDelayNodeOff);
  fxDelayNodeOff.connect(fxDelayWetOff);
  fxDelayWetOff.connect(offlineCtx.destination);
  fxReverbInputOff.connect(fxReverbConvolverOff);
  fxReverbConvolverOff.connect(fxReverbWetOff);
  fxReverbWetOff.connect(offlineCtx.destination);
  input.connect(preDelaySend);
  input.connect(preReverbSend);
  pan.connect(postDelaySend);
  pan.connect(postReverbSend);
  preDelaySend.connect(fxDelayInputOff);
  postDelaySend.connect(fxDelayInputOff);
  preReverbSend.connect(fxReverbInputOff);
  postReverbSend.connect(fxReverbInputOff);
  const sendCfg = snapshot.channelSettings[track] || {};
  const delayAmount = Number.isFinite(sendCfg.delaySend) ? sendCfg.delaySend : 0;
  const reverbAmount = Number.isFinite(sendCfg.reverbSend) ? sendCfg.reverbSend : 0;
  const delayPre = Boolean(sendCfg.delayPre);
  const reverbPre = Boolean(sendCfg.reverbPre);
  const insertType = typeof sendCfg.insertType === "string" ? sendCfg.insertType : "none";
  const insertAmount = Number.isFinite(sendCfg.insertAmount) ? Math.max(0, Math.min(1, Number(sendCfg.insertAmount))) : 0;
  preDelaySend.gain.value = delayPre ? delayAmount : 0;
  postDelaySend.gain.value = delayPre ? 0 : delayAmount;
  preReverbSend.gain.value = reverbPre ? reverbAmount : 0;
  postReverbSend.gain.value = reverbPre ? 0 : reverbAmount;
  {
    const wet = insertType === "none" ? 0 : insertAmount;
    const dry = Math.max(0, 1 - wet * 0.75);
    insertDryGain.gain.value = dry;
    insertWetGain.gain.value = wet;
    insertDriveNode.curve = makeDistortionCurve(insertType === "drive" ? 8 + insertAmount * 36 : 0);
    insertTiltNode.gain.value = insertType === "tilt" ? -6 + insertAmount * 12 : 0;
    insertLowcutNode.frequency.value = insertType === "lowcut" ? 60 + insertAmount * 1200 : 20;
  }

  for (let i = 0; i < totalSteps; i += 1) {
    const baseTime = i * stepDur;
    const step = i % STEPS;
    const arrangement = state.arrangementEnabled ? getArrangementForStep(i) : { gain: null };
    const arrangementGain = arrangement.gain;
    let sidechainTriggered = false;
    const sidechainSources = getSidechainSourceTracks(snapshot.sidechainSource || "kick");

    if (track === "bass") {
      sidechainTriggered = sidechainSources.some((src) => {
        if (!TRACKS_SET.has(src)) return false;
        if (!shouldTrackPlay(src, step, snapshot.patterns, snapshot.muted, snapshot.soloed)) return false;
        const prob = snapshot.channelSettings[src]?.prob ?? 1;
        return shouldTriggerByProbability(prob);
      });
    }

    if (!shouldTrackPlay(track, step, snapshot.patterns, snapshot.muted, snapshot.soloed)) continue;
    const channelProb = snapshot.channelSettings[track]?.prob ?? 1;
    if (!shouldTriggerByProbability(channelProb)) continue;
    const { time, velocity } = getStepTiming(baseTime, step, snapshot.humanize, snapshot.swing, stepDur);
    const levelMul = arrangementGain?.[track] ?? 1;
    const busMul = getSnapshotBusPlaybackMultiplier(snapshot, getTrackBus(track));
    if (levelMul <= 0 || busMul <= 0) continue;
    const finalVelocity = velocity * levelMul * busMul;

    if (track === "kick") triggerKick(offlineCtx, input, time, finalVelocity);
    if (track === "snare") triggerSnare(offlineCtx, input, time, finalVelocity);
    if (track === "hihat") triggerHat(offlineCtx, input, time, finalVelocity);
    if (track === "bass") triggerBass(offlineCtx, input, time, step, finalVelocity);
    if (track === "clap") triggerClap(offlineCtx, input, time, finalVelocity);
    if (track === "bass" && sidechainTriggered) pumpSidechain(sidechainGain, baseTime, snapshot.sidechain, stepDur);
  }

  const rendered = await offlineCtx.startRendering();
  return audioBufferToWav(rendered);
}

  window.renderClipToOfflineContext = renderClipToOfflineContext;
  window.measureOfflinePathLatencyMs = measureOfflinePathLatencyMs;
  window.renderStemWavForTrack = renderStemWavForTrack;
})();
