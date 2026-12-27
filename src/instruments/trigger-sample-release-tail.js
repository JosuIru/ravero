/**
 * AUTO-MIGRATED: triggerInstrumentSampleReleaseTail (Fase 3)
 */
(function() {
  'use strict';

  function triggerInstrumentSampleReleaseTail(voice) {
    if (!audioCtx || !instrumentBus || !Array.isArray(voice?.releaseBuffers) || voice.releaseBuffers.length === 0) return;
    const now = audioCtx.currentTime;
    const releaseBuffer = voice.releaseBuffers[Math.floor(AzarDeAudio.tirar() * voice.releaseBuffers.length)];
    if (!releaseBuffer) return;
    const src = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    const pan = audioCtx.createStereoPanner();
    src.buffer = releaseBuffer;
    const tailRateBase = Number(voice.playbackRate) || 1;
    const tailHumanize = Math.max(0, Math.min(1, Number(voice.humanize) || 0));
    src.playbackRate.setValueAtTime(tailRateBase * (1 + (AzarDeAudio.tirar() * 2 - 1) * tailHumanize * 0.02), now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(4200, now);
    filter.Q.value = 0.7;
    pan.pan.value = Math.max(-0.25, Math.min(0.25, (AzarDeAudio.tirar() * 2 - 1) * 0.08));
  
    // Usar gain del banco de samples para consistencia
    const currentBankKey = state.instrumentSamplerBank || "none";
    const bankSpec = INSTRUMENT_REAL_SAMPLER_BANKS?.[currentBankKey];
    const bankGain = Math.max(0.2, Math.min(1.2, Number(bankSpec?.gain) || 0.6));
    const releaseGain = bankGain * 0.7; // Release tail más suave
  
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(releaseGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(1.2, Math.max(0.2, releaseBuffer.duration * 0.9)));
    src.connect(filter);
    filter.connect(pan);
    pan.connect(gain);
    gain.connect(instrumentBus);
    src.start(now);
    src.stop(now + Math.min(1.4, Math.max(0.24, releaseBuffer.duration + 0.05)));
    // Liberar la cadena al terminar: si no, los 4 nodos quedan colgando del
    // instrumentBus en cada note-off (camino caliente del lead por samples) y se
    // acumulan hasta colgar el móvil. Mismo patrón onended que el resto de triggers.
    src.onended = () => {
      try { src.disconnect(); } catch {}
      try { filter.disconnect(); } catch {}
      try { pan.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
  }

  window.triggerInstrumentSampleReleaseTail = triggerInstrumentSampleReleaseTail;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerInstrumentSampleReleaseTail cargado');
})();
