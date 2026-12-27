/**
 * AUTO-MIGRATED: startInstrumentVoice (Fase 3)
 */
(function() {
  'use strict';

  // `nivelDelMando` (19-11, «revisa los volúmenes»): el regulador de volumen del móvil con «✨ Por defecto» y un
  // sintetizador en el panel; escala la envolvente de la voz. Sin él (todo lo que no es el mando) la voz es la de siempre.
  function startInstrumentVoice(midi, velocidadDeToque, nivelDelMando) {
    if (!audioCtx) {
      createAudioGraph();
      attachChannelControls();
    }
    if (audioCtx.state !== "running") {
      audioCtx
        .resume()
        .then(() => {
          const stillNeeded = (instrumentActiveNoteRefs.get(midi) || 0) > 0;
          if (audioCtx?.state === "running" && stillNeeded) startInstrumentVoice(midi, velocidadDeToque, nivelDelMando);
        })
        .catch(() => {
          // ignore; browser may still require an additional gesture
        });
      return;
    }
    // Allow live keyboard playing even when transport is stopped/hard-muted.
    if (!state.playing) {
      const now = audioCtx.currentTime;
      ensureKeyboardAudibleRouting();
      const targetMaster = Math.max(0, Math.min(1.5, Number(document.getElementById("masterVol")?.value ?? state.masterVol ?? 1)));
      if (masterBus) {
        // Ley POST: referencia fija en la cabeza; el volumen del usuario, post-limitador.
        masterBus.gain.setTargetAtTime(1, now, 0.02);
          if (typeof window.applyMasterUserVolume === "function") window.applyMasterUserVolume(targetMaster);
      }
      applyMasterPanelOutputState({ transportActive: true, timeConstant: 0.02 });
      if (instrumentBus) instrumentBus.gain.setTargetAtTime(Math.max(0.0001, state.instrumentVol || 0.7), now, 0.02);
      if (instrumentReverbSend) instrumentReverbSend.gain.setTargetAtTime(Math.max(0, Math.min(0.35, state.instrumentReverb || 0.16)), now, 0.03);
    }
    if (activeInstrumentVoices.has(midi)) return;
    // Limitar voces sostenidas para evitar saturación en móvil (señal de móvil
    // REAL: el disfraz del deploy pone IS_MOBILE_DEVICE=false en teléfonos).
    const enMovilReal = (typeof isRealMobileAudioDevice === "function")
      ? isRealMobileAudioDevice()
      : IS_MOBILE_DEVICE;
    // Knob MOBILE_MAX_SUSTAINED_VOICES: mismo mando que el voicePool del InstrumentEngine
    // (antes este 4 iba hardcodeado y el knob era no-op aquí). El modo Radio render-ahead
    // lo sube a 12 durante el render (offline no tiene fecha límite → el cap de móvil
    // robaba voces entre pistas = "solo suenan algunas pistas y a veces").
    const capOverride = Number(window.MOBILE_MAX_SUSTAINED_VOICES);
    const maxSustainedVoices = Number.isFinite(capOverride)
      ? Math.max(2, Math.min(12, capOverride))
      : (enMovilReal ? 4 : 12);
    if (activeInstrumentVoices.size >= maxSustainedVoices) return;
    if (state.instrumentPreset === "mic-sample") {
      if (!instrumentSampleBuffer) {
        state.instrumentPreset = "lead";
        const instrumentSelect = document.getElementById("instrumentSelect");
        if (instrumentSelect) instrumentSelect.value = "lead";
        updateInstrumentMicStatus("Sampler de micro sin toma: cambio automático a Lead para tocar el teclado.");
      }
      if (instrumentSampleBuffer) {
        startInstrumentSampleVoice(midi, velocidadDeToque);
        instrumentLastFrequency = midiToFrequency(midi);
        return;
      }
    }
  
    const cfg = getInstrumentConfig(state.instrumentPreset);
    const frequency = midiToFrequency(midi);
    const now = audioCtx.currentTime;
  
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cfg.filter, now);
    filter.Q.value = cfg.q ?? 0.8;
  
    const delMando = Number.isFinite(nivelDelMando) ? Math.max(0.01, Math.min(1, nivelDelMando)) : 1;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.7 * delMando, now + cfg.attack);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, cfg.sustain * delMando), now + cfg.attack + cfg.decay);
  
    const osc1 = audioCtx.createOscillator();
    osc1.type = cfg.wave1;
    const glideFreq = instrumentLastFrequency ?? frequency;
    const glideTime = Math.max(0, state.instrumentGlide);
    osc1.frequency.setValueAtTime(glideFreq, now);
  
    const osc2 = audioCtx.createOscillator();
    osc2.type = cfg.wave2;
    osc2.frequency.setValueAtTime(glideFreq, now);
    const spread = state.instrumentSpread;
    osc1.detune.value = -(spread * 0.5);
    osc2.detune.value = cfg.detune + spread * 0.5;
  
    if (glideTime > 0) {
      osc1.frequency.linearRampToValueAtTime(frequency, now + glideTime);
      osc2.frequency.linearRampToValueAtTime(frequency, now + glideTime);
    } else {
      osc1.frequency.setValueAtTime(frequency, now);
      osc2.frequency.setValueAtTime(frequency, now);
    }
  
    const pan1 = audioCtx.createStereoPanner();
    const pan2 = audioCtx.createStereoPanner();
    pan1.pan.value = Math.max(-1, -spread / 28);
    pan2.pan.value = Math.min(1, spread / 28);
  
    osc1.connect(pan1);
    osc2.connect(pan2);
  
    let subOsc;
    let subGain = null;
    if ((cfg.subGain ?? 0) > 0) {
      subOsc = audioCtx.createOscillator();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(Math.max(30, frequency / 2), now);
      subGain = audioCtx.createGain();
      subGain.gain.setValueAtTime(cfg.subGain, now);
      subOsc.connect(subGain);
      subGain.connect(gain);
      subOsc.start(now);
    }
  
    if ((cfg.noise ?? 0) > 0) {
      const noiseBuffer = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.18), audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = AzarDeAudio.tirar() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseGain = audioCtx.createGain();
      noiseGain.gain.setValueAtTime(cfg.noise, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      noise.connect(noiseGain);
      noiseGain.connect(gain);
      noise.start(now);
      noise.stop(now + 0.13);
      noise.onended = () => { try { noise.disconnect(); noiseGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); } };
    }
  
    pan1.connect(gain);
    pan2.connect(gain);
    gain.connect(filter);
    filter.connect(instrumentBus);
  
    const lfoOsc = audioCtx.createOscillator();
    const lfoDepth = audioCtx.createGain();
    lfoOsc.type = "sine";
    lfoOsc.frequency.setValueAtTime(state.instrumentLfoRate, now);
    lfoDepth.gain.setValueAtTime(state.instrumentLfoDepth * 1800, now);
    lfoOsc.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);
  
    osc1.start(now);
    osc2.start(now);
    lfoOsc.start(now);
  
    // filter, pan1, pan2 y subGain se guardan para soltarlos al acabar: el filtro seguía enganchado a instrumentBus y
    // cada nota tocada a mano con un preset de sinte dejaba filtro y dos paneos colgados del bus.
    activeInstrumentVoices.set(midi, { osc1, osc2, subOsc, subGain, gain, filter, pan1, pan2, release: cfg.release, lfoOsc, lfoDepth });
    instrumentLastFrequency = frequency;
  }

  window.startInstrumentVoice = startInstrumentVoice;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startInstrumentVoice cargado');
})();
