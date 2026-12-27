/**
 * ============================================================================
 * ARRANGEMENT AUDIO PREVIEW MODULE
 * Preview de audio para tracks y clips
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // TRIGGER TRACK SOUND
  // ============================================

  function triggerTrackSound(trackId, time, velocity = 1.0, previewOptions = null) {
    const audioCtx = window.audioCtx;
    const state = window.state || {};

    // Asegurar que el audio está inicializado
    if (!audioCtx) {
      safeCall(window.warmupAudioFromUserGesture);
      if (!window.audioCtx) {
        safeCall(window.showToast, "Haz clic en algún lugar para activar el audio", { severity: "warning" });
        return;
      }
    }

    // Resume audioCtx si está suspendido
    if (audioCtx?.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    // Restaurar ruta audible para previews
    safeCall(window.ensureKeyboardAudibleRouting, true);

    const requestedTime = Number(time);
    const playTime = Number.isFinite(requestedTime)
      ? Math.max(requestedTime, audioCtx.currentTime + 0.005)
      : (audioCtx.currentTime + 0.02);
    const normalizedVelocity = Math.min(1.5, Math.max(0.1, velocity));
    const trackLower = String(trackId || "").toLowerCase();
    const trackConfig = safeCall(window.getTrackConfig, trackId) || {};
    const previewInstrumentIdRaw = String(previewOptions?.instrumentId || "").trim();
    const assignedInstrumentId = String(state.channels?.[trackId]?.instrument || "").trim();
    const requestedInstrumentId = previewInstrumentIdRaw || assignedInstrumentId;
    const rawEffectiveType = (previewOptions?.type || trackConfig?.type || "").toLowerCase();
    const isClearlyDrumTrack = /(kick|snare|hat|hihat|clap|drum|perc|tom|rim|shaker|cymbal)/.test(trackLower);
    const effectiveType = (!isClearlyDrumTrack && rawEffectiveType === "drum") ? "synth" : rawEffectiveType;
    const effectivePitch = Number.isFinite(Number(previewOptions?.pitch))
      ? Number(previewOptions.pitch)
      : (Number(trackConfig?.pitch) || 0);
    const effectiveDecay = Number.isFinite(Number(previewOptions?.decay))
      ? Number(previewOptions.decay)
      : (Number(trackConfig?.decay) || 0.35);
    const isDrumType = effectiveType === "drum";
    const usesInstrumentSynth = effectiveType === "synth" || effectiveType === "sample";
    const previewMidi = trackLower.includes("bass")
      ? 43
      : (trackLower.includes("lead") || trackLower.includes("synth") ? 67 : 60);

    // Determinar el canal correcto según el track
    const channelKey = trackLower.includes("kick") ? "kick" :
                       trackLower.includes("snare") ? "snare" :
                       trackLower.includes("hat") ? "hihat" :
                       trackLower.includes("bass") ? "bass" :
                       trackLower.includes("clap") ? "clap" : null;

    // Crear nodo de salida
    let outputGainNode;
    const channels = window.channels;
    if (channelKey && channels?.[channelKey]?.input) {
      outputGainNode = channels[channelKey].input;
    } else {
      outputGainNode = audioCtx.createGain();
      outputGainNode.gain.value = 0.7;
      const masterBus = window.masterBus;
      if (masterBus) {
        outputGainNode.connect(masterBus);
      } else {
        outputGainNode.connect(audioCtx.destination);
      }
    }

    // Si el track está configurado como synth/sample, usar el motor de instrumento
    if (usesInstrumentSynth && typeof window.triggerInstrumentOneShotAt === "function") {
      const duration = Math.max(0.18, effectiveDecay);
      window.triggerInstrumentOneShotAt(previewMidi + effectivePitch, playTime, duration, Math.min(1, normalizedVelocity), {
        stable: true,
        instrumentId: requestedInstrumentId,
        trackId,
      });
      return;
    }

    // Disparar el sonido según el tipo de track
    if (trackLower === "kick" || trackLower.includes("kick")) {
      if (typeof window.triggerKick === "function") {
        window.triggerKick(audioCtx, outputGainNode, playTime, normalizedVelocity);
        return;
      }
    }

    if (trackLower === "snare" || trackLower.includes("snare")) {
      if (typeof window.triggerSnare === "function") {
        window.triggerSnare(audioCtx, outputGainNode, playTime, normalizedVelocity);
        return;
      }
    }

    if (trackLower === "hihat" || trackLower.includes("hat")) {
      if (typeof window.triggerHat === "function") {
        const previewOpenness = typeof window.getHihatOpennessForStep === "function" ? window.getHihatOpennessForStep(0) : 0.3;
        window.triggerHat(audioCtx, outputGainNode, playTime, normalizedVelocity, previewOpenness);
        return;
      }
    }

    if (trackLower === "bass" || trackLower.includes("bass")) {
      if (typeof window.triggerBass === "function") {
        window.triggerBass(audioCtx, outputGainNode, playTime, 0, normalizedVelocity);
        return;
      }
    }

    if (trackLower === "clap" || trackLower.includes("clap")) {
      if (typeof window.triggerClap === "function") {
        window.triggerClap(audioCtx, outputGainNode, playTime, normalizedVelocity);
        return;
      }
    }

    // Fallback para tracks de batería no mapeados
    if (isDrumType && window.drumSynthWorkletReady && typeof window.triggerDrumViaWorklet === "function") {
      window.triggerDrumViaWorklet(trackLower, playTime, normalizedVelocity, {});
      return;
    }

    // Fallback musical para tracks no batería
    if (typeof window.triggerInstrumentOneShotAt === "function") {
      const duration = Math.max(0.18, effectiveDecay);
      window.triggerInstrumentOneShotAt(previewMidi + effectivePitch, playTime, duration, Math.min(1, normalizedVelocity), {
        stable: true,
        instrumentId: requestedInstrumentId,
        trackId,
      });
      return;
    }

    // Último fallback: generar un beep simple
    playTestBeep(playTime, normalizedVelocity);
  }

  // ============================================
  // PLAY TEST BEEP
  // ============================================

  function playTestBeep(time, velocity = 0.5) {
    const audioCtx = window.audioCtx;
    if (!audioCtx) return;

    // Resume si está suspendido
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    const playTime = time || audioCtx.currentTime + 0.01;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.value = 440; // A4

    gain.gain.setValueAtTime(0, playTime);
    gain.gain.linearRampToValueAtTime(velocity * 0.3, playTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, playTime + 0.2);

    osc.connect(gain);
    const masterBus = window.masterBus;
    if (masterBus) {
      gain.connect(masterBus);
    } else {
      gain.connect(audioCtx.destination);
    }

    osc.start(playTime);
    osc.stop(playTime + 0.25);

    // Limpiar referencias después
    osc.onended = () => {
      try { osc.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const AudioPreviewModule = {
    triggerTrackSound,
    playTestBeep,
  };

  // Export interno
  window._arrangementAudioPreview = AudioPreviewModule;

  // Exports publicos
  window.triggerTrackSound = triggerTrackSound;
  window.playTestBeep = playTestBeep;

  console.log('[ArrangementAudioPreview] Modulo cargado');

})();
