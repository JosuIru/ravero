/**
 * AUTO-MIGRATED: startAudioHealthCheck (Fase 3)
 */
(function() {
  'use strict';

  // Estado del watchdog de "AudioContext congelado" (locales al closure, persisten entre ticks).
  let lastObservedCtxTime = null;     // currentTime del tick anterior
  let ctxFrozenStrikeCount = 0;       // ticks consecutivos con el reloj parado
  let ctxReviveAttempts = 0;          // escalado de recuperación (suspend/resume → recalibrar → avisar)
  let silentWhilePlayingStrikes = 0;  // ticks consecutivos con transporte activo y SALIDA MUDA (ctx zombie)
  let silentReviveAttempts = 0;       // escalado de recuperación del silencio (reconectar→susp/res→recalibrar→toast)
  let lastSinkRefreshForStartMs = 0;  // último transport-start para el que ya se reabrió el dispositivo

  function releaseStuckInstrumentVoices(reason) {
    try {
      if (typeof stopAllInstrumentVoices === "function") stopAllInstrumentVoices();
      else if (typeof activeInstrumentVoices !== "undefined" && activeInstrumentVoices && typeof stopInstrumentVoice === "function") {
        Array.from(activeInstrumentVoices.keys()).forEach((midi) => stopInstrumentVoice(midi));
      }
    } catch (_err) { window.RedDeFallos?.anotar(_err, 'start-audio-health-check.js · releaseStuckInstrumentVoices'); /* no bloquear el watchdog */ }
    try { if (typeof instrumentActiveNoteRefs !== "undefined") instrumentActiveNoteRefs.clear(); } catch (_err) { window.RedDeFallos?.anotar(_err, 'start-audio-health-check.js · releaseStuckInstrumentVoices'); }
    try { if (typeof instrumentHeldRoots !== "undefined") instrumentHeldRoots.clear(); } catch (_err) { window.RedDeFallos?.anotar(_err, 'start-audio-health-check.js · releaseStuckInstrumentVoices'); }
    try { if (typeof instrumentRootNotes !== "undefined") instrumentRootNotes.clear(); } catch (_err) { window.RedDeFallos?.anotar(_err, 'start-audio-health-check.js · releaseStuckInstrumentVoices'); }
    activeInstrumentVoiceCount = 0;
    instrumentVoiceCountHistory = [];
    if (window.__traceVoices) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: "WATCHDOG", reason, active: activeInstrumentVoiceCount });
    }
  }

  function startAudioHealthCheck() {
    if (audioHealthCheckIntervalId) return;
  
    audioHealthCheckIntervalId = TimerRegistry.setInterval(() => {
      if (!audioCtx) return;
      // MODO RADIO: todo este watchdog razona sobre el grafo del ESTUDIO (audioCtx
      // global, meterAnalyser, masterOutputGain) — pero durante la radio esos globals
      // apuntan al grafo OFFLINE del último trozo (analyser desconectado, EMAs a 0,
      // ctx "running" mientras renderiza). Si el interval quedó vivo de una sesión de
      // estudio previa, acumulaba strikes de "mudo con transporte activo" y escalaba
      // hasta recalibrado duro + toast falso con la radio sonando bien (auditoría
      // 07-29). La radio lleva su propia vigilancia (anti-suspensión + setSinkId en
      // render-ahead-probe); aquí, ni mirar.
      if (window.__RADIO_RENDER_OFFLINE === true) return;
      const now = performance.now();
  
      // CRÍTICO PARA MÓVIL: Mantener audio activo aunque la pantalla esté oscurecida
      // En móvil, document.hidden se activa al oscurecer pantalla pero queremos seguir reproduciendo
      if (audioCtx.state === "suspended" && state.playing) {
        audioCtx.resume().catch(() => {});
        if (now - lastAudioHealthLog > 10000) {
          devLog("AudioHealth"," Resumiendo AudioContext (hidden:", document.hidden, ")");
          lastAudioHealthLog = now;
        }
      }
  
      // En movil con pantalla oscurecida: safety reset voices antes de salir.
      // Si voice counts quedan pegados mientras pantalla off, al volver el
      // usuario oia silencio porque los pools estaban saturados. Hacemos
      // reset ligero tambien en hidden (low cost, alto beneficio).
      if (document.hidden) {
        if (activeDrumVoiceCount >= runtimeMaxDrumVoices) {
          activeDrumVoiceCount = Math.floor(runtimeMaxDrumVoices * 0.25);
        }
        if (activeInstrumentVoiceCount >= runtimeMaxInstrumentVoices) {
          releaseStuckInstrumentVoices("hidden-instrument-pool");
        }
        return;
      }
  
      // 1. Verificar y resumir AudioContext si está suspendido (solo si estamos reproduciendo)
      if (audioCtx.state === "suspended" && state.playing) {
        audioCtx.resume().catch(() => {});
        // Log solo cada 10 segundos para evitar spam
        if (now - lastAudioHealthLog > 10000) {
          devLog("AudioHealth"," Resumiendo AudioContext");
          lastAudioHealthLog = now;
        }
      }

      // 1b. ZOMBI DE SALIDA EN SESIÓN LARGA (2026-07-31, "se queda mudo cuando lleva
      // mucho rato"): el stream Chrome→SO muere en mitad de la sesión y desde dentro
      // TODO parece sano (ctx 'running', RMS del grafo normal — medido 06-06: la señal
      // llegaba a todo el grafo y no sonaba nada). Los vigilantes reactivos de abajo
      // (silencio digital, currentTime congelado) NO lo ven porque el grafo está sano.
      // Única defensa que funciona: profiláctica — setSinkId('') re-abre el dispositivo
      // y es inaudible si estaba sano (misma cura que ya usan 7b y la radio). Cada
      // ~4 min con transporte activo. Knob: window.AUDIO_SINK_REARM_SEG (0 = apagar).
      {
        const reArmSinkSeg = Number.isFinite(Number(window.AUDIO_SINK_REARM_SEG))
          ? Number(window.AUDIO_SINK_REARM_SEG) : 240;
        // NO EN EL MÓVIL (2026-10-24): reabrir la salida en marcha la estropeaba por Bluetooth —«a la segunda canción
        // petardea… al desconectar el Bluetooth se recupera»—, ver reabrirSalidaRadio en render-ahead-probe.js.
        // Knob: window.RADIO_REABRIR_SALIDA_MOVIL = true (como antes, también aquí).
        const enMovilSinReabrir = (window.__NGM_REAL_MOBILE === true || (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE))
          && window.RADIO_REABRIR_SALIDA_MOVIL !== true;
        if (reArmSinkSeg > 0 && !enMovilSinReabrir && state.playing && audioCtx.state === "running"
            && typeof audioCtx.setSinkId === "function"
            && (now - (window.__ultimoReArmSinkEstudioMs || 0)) > reArmSinkSeg * 1000) {
          window.__ultimoReArmSinkEstudioMs = now;
          try { window.SalidasDeAudio ? window.SalidasDeAudio.reabrir(audioCtx) : audioCtx.setSinkId("").catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'start-audio-health-check.js · startAudioHealthCheck'); /* noop */ }
        }
      }
  
      // 2. Detectar si el contador de voces de DRUMS está atascado.
      // Antes exigia allSameDrums (mismo valor exacto 5 ticks) → rara vez
      // matcheaba porque el count fluctua. Ahora solo allHighDrums basta.
      voiceCountHistory.push(activeDrumVoiceCount);
      if (voiceCountHistory.length > 5) voiceCountHistory.shift();

      const allHighDrums = voiceCountHistory.length >= 5 &&
        voiceCountHistory.every(v => v >= runtimeMaxDrumVoices * 0.7);

      if (allHighDrums && activeDrumVoiceCount > 0) {
        activeDrumVoiceCount = Math.floor(runtimeMaxDrumVoices * 0.2);
        voiceCountHistory = [];
      }

      // 2b. Contador de INSTRUMENTOS atascado — misma relajacion.
      instrumentVoiceCountHistory.push(activeInstrumentVoiceCount);
      if (instrumentVoiceCountHistory.length > 5) instrumentVoiceCountHistory.shift();

      const allHighInst = instrumentVoiceCountHistory.length >= 5 &&
        instrumentVoiceCountHistory.every(v => v >= runtimeMaxInstrumentVoices * 0.7);

      if (allHighInst && activeInstrumentVoiceCount > 0) {
        releaseStuckInstrumentVoices("sustained-high-instrument-pool");
      }

      // 2c. Reset periodico preventivo: bajado de 60s → 20s para recuperar
      // antes si el usuario tiene un pool pegado.
      if (state.playing && now - lastVoiceResetAt > 20000) {
        if (activeDrumVoiceCount > runtimeMaxDrumVoices * 0.5) {
          activeDrumVoiceCount = Math.floor(runtimeMaxDrumVoices * 0.2);
        }
        if (activeInstrumentVoiceCount > runtimeMaxInstrumentVoices * 0.5) {
          releaseStuckInstrumentVoices("periodic-instrument-pool");
        }
        lastVoiceResetAt = now;
      }
  
      // 3. Si acabamos de parar de reproducir, resetear contadores
      if (lastPlayingState && !state.playing) {
        activeDrumVoiceCount = 0;
        activeInstrumentVoiceCount = 0;
        voiceCountHistory = [];
        instrumentVoiceCountHistory = [];
      }
      lastPlayingState = state.playing;
  
      // 4. Safety reset: si está al máximo absoluto
      if (activeDrumVoiceCount >= runtimeMaxDrumVoices) {
        activeDrumVoiceCount = Math.floor(runtimeMaxDrumVoices * 0.25);
      }
      if (activeInstrumentVoiceCount >= runtimeMaxInstrumentVoices) {
        releaseStuckInstrumentVoices("max-instrument-pool");
      }
  
      // 5. Limpiar pools si están muy llenos
      if (audioNodePool.gains.length > audioNodePool.maxPoolSize) {
        audioNodePool.gains.length = Math.floor(audioNodePool.maxPoolSize * 0.5);
      }
      if (audioNodePool.filters.length > audioNodePool.maxPoolSize) {
        audioNodePool.filters.length = Math.floor(audioNodePool.maxPoolSize * 0.5);
      }
  
      // 5b. ZOMBI INDETECTABLE (medido 07-15 ×2): el grafo renderiza (el analyser ve señal,
      // el reloj avanza) pero el stream Chrome→SO está colgado — NINGÚN watchdog interno
      // puede verlo porque dentro de la página todo está sano. Único seguro posible:
      // REABRIR el dispositivo de salida (setSinkId('') re-selecciona el default y re-abre
      // el stream, verificado en vivo que revive el audio sin recargar) UNA vez por cada
      // arranque del transporte. Barato e inaudible con el stream sano.
      if (state.playing && lastTransportStartAtMs > lastSinkRefreshForStartMs
          && typeof audioCtx.setSinkId === "function" && !document.hidden) {
        lastSinkRefreshForStartMs = lastTransportStartAtMs;
        try { window.SalidasDeAudio ? window.SalidasDeAudio.reabrir(audioCtx) : audioCtx.setSinkId("").catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'start-audio-health-check.js · startAudioHealthCheck'); /* noop */ }
      }

      // 6. Verificar salida solo al inicio del Play (evita cambios de timbre "solos")
      const recentlyStarted = (performance.now() - lastTransportStartAtMs) < 12000;
      if (masterOutputGain && state.playing && !state.masterPanelMuted && recentlyStarted) {
        const currentGain = masterOutputGain.gain.value;
        if (currentGain < 0.01) {
          masterOutputGain.gain.setTargetAtTime(1, audioCtx.currentTime, 0.05);
        }
      }
  
      // 7. Protección anti-clip para sesiones largas (móvil + escritorio)
      if (state.playing && meterAnalyser && masterSafetyTrim) {
        try {
          meterAnalyser.getFloatTimeDomainData(AUDIO_HEALTH_PROBE_BUFFER);
          let peakAbs = 0;
          let sumSquares = 0;
          for (let i = 0; i < AUDIO_HEALTH_PROBE_BUFFER.length; i += 1) {
            const sample = AUDIO_HEALTH_PROBE_BUFFER[i];
            const abs = Math.abs(sample);
            if (abs > peakAbs) peakAbs = abs;
            sumSquares += sample * sample;
          }
          const rms = Math.sqrt(sumSquares / AUDIO_HEALTH_PROBE_BUFFER.length);
          masterAudioPeakEma = masterAudioPeakEma * 0.74 + peakAbs * 0.26;
          masterAudioRmsEma = masterAudioRmsEma * 0.76 + rms * 0.24;
          const hotSignal = peakAbs > 0.985 || (masterAudioPeakEma > 0.948 && masterAudioRmsEma > 0.46);
          const coolSignal = peakAbs < 0.8 && masterAudioRmsEma < 0.33;
  
          if (hotSignal) {
            safetyTrimClipStrikeCount += 1;
            safetyTrimRecoveryCount = 0;
          } else if (coolSignal) {
            safetyTrimRecoveryCount += 1;
            if (safetyTrimClipStrikeCount > 0) safetyTrimClipStrikeCount -= 1;
          } else {
            safetyTrimRecoveryCount = 0;
          }
  
          const currentTrim = Number(masterSafetyTrim.gain.value) || 1;
          if (safetyTrimClipStrikeCount >= 3) {
            // Mínimo 0.92 para mantener volumen alto (antes 0.85)
            const nextTrim = Math.max(0.92, currentTrim - 0.02);
            if (Math.abs(nextTrim - currentTrim) > 0.001) {
              masterSafetyTrim.gain.setTargetAtTime(nextTrim, audioCtx.currentTime, 0.05);
            }
            safetyTrimClipStrikeCount = 0;
          } else if (safetyTrimRecoveryCount >= 3) {
            // Recuperar más rápido hasta 1.1
            const nextTrim = Math.min(1.1, currentTrim + 0.02);
            if (Math.abs(nextTrim - currentTrim) > 0.001) {
              masterSafetyTrim.gain.setTargetAtTime(nextTrim, audioCtx.currentTime, 0.04);
            }
            safetyTrimRecoveryCount = 0;
          }
  
          // Suaviza dureza en 2-5k de forma dinámica cuando hay fatiga/clip.
          if (masterPostFuzzPresenceNode) {
            const dynamicPresenceCut = hotSignal
              ? -1.8
              : (masterAudioRmsEma > 0.4 ? -0.6 : 0);
            const targetPresence = Math.max(-6, Math.min(1, masterPostPresenceBaseGain + dynamicPresenceCut));
            masterPostFuzzPresenceNode.gain.setTargetAtTime(targetPresence, audioCtx.currentTime, hotSignal ? 0.04 : 0.09);
          }
        } catch (error) {
          window.RedDeFallos?.anotar(error, 'start-audio-health-check.js · startAudioHealthCheck');
          // noop
        }
      }

      // 7b. WATCHDOG DE SILENCIO (ctx ZOMBIE): el AudioContext puede quedar 'running' con el reloj
      //     AVANZANDO (el watchdog de la sección 9 NO lo pilla, solo vigila que currentTime avance) pero
      //     la SALIDA muda — la cadena masterOutputGain→destination se soltó o el ctx entró en zombie.
      //     Ningún otro watchdog lo detecta (todas las ganancias tienen SUELO, no llegan a 0). Si llevamos
      //     ~9s reproduciendo, con el máster ABIERTO (>0.05, no muteado) y RMS de salida ~0 (<0.002 =
      //     silencio digital, por debajo de cualquier música real incluso ambient), revivimos por
      //     escalones: reconectar la cadena → suspend/resume → recalibrar → avisar de recarga.
      if (state.playing && !state.masterPanelMuted && !recentlyStarted
          && audioCtx.state === "running"   // suspendido (autoplay/SO) NO es zombie: lo lleva la sección 1/9
          && masterOutputGain && Number(masterOutputGain.gain.value) > 0.05) {
        // Umbral de SILENCIO DIGITAL REAL (RMS<0.0005 Y pico<0.002): un pasaje quieto legítimo
        // (breakdown de sueño/ingravidez a −50dB) tiene picos muy por encima; solo el zombie de
        // verdad (salida a cero) baja de ambos. Antes 0.002 de RMS solo → falsos positivos en
        // material quieto = suspend/resume+recalibrate audibles sin necesidad.
        const salidaMuertaDeVerdad = masterAudioRmsEma < 0.0005 && masterAudioPeakEma < 0.002;
        if (salidaMuertaDeVerdad) {
          silentWhilePlayingStrikes += 1;
        } else {
          silentWhilePlayingStrikes = 0;
          silentReviveAttempts = 0;
        }
        if (silentWhilePlayingStrikes >= 3) {   // ~9s de silencio total con transporte activo
          silentWhilePlayingStrikes = 0;
          silentReviveAttempts += 1;
          try {
            if (silentReviveAttempts === 1 && typeof window.ensureAudioChainConnected === "function") {
              window.ensureAudioChainConnected();
            } else if (silentReviveAttempts === 2 && audioCtx.state === "running") {
              audioCtx.suspend().then(() => audioCtx.resume()).catch(() => {});
              // + REABRIR EL DISPOSITIVO DE SALIDA (verificado en vivo 07-15: el grafo
              // renderizaba —el analyser veía señal— pero el stream Chrome→SO estaba
              // colgado; setSinkId('') re-selecciona el default y re-abre el stream).
              if (typeof audioCtx.setSinkId === "function") {
                try { window.SalidasDeAudio ? window.SalidasDeAudio.reabrir(audioCtx) : audioCtx.setSinkId("").catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'start-audio-health-check.js · startAudioHealthCheck'); /* noop */ }
              }
            } else if (silentReviveAttempts === 3 && typeof recalibrateAudioEngineSoft === "function") {
              recalibrateAudioEngineSoft({ hard: true });
            } else if (silentReviveAttempts >= 4 && typeof window.showToast === "function") {
              window.showToast("Audio mudo detectado — recarga la página (Ctrl+Shift+R) para recuperarlo.", { severity: "warn", key: "audio-zombie-reload" });
            }
          } catch (error) { window.RedDeFallos?.anotar(error, 'start-audio-health-check.js · startAudioHealthCheck'); /* noop */ }
        }
      }

      // 8. Watchdog de scheduler: si el lag sostenido degrada el audio, recalibra de forma segura
      if (state.playing) {
        const lagAvg = Number(performanceMonitorSchedulerLagEma) || 0;
        const lagPeak = Number(performanceMonitorSchedulerLagPeak) || 0;
        const lagBad = lagPeak > AUDIO_WATCHDOG_LAG_PEAK_MS || lagAvg > AUDIO_WATCHDOG_LAG_AVG_MS;
        if (lagBad) {
          schedulerLagHealthStrikeCount = Math.min(8, schedulerLagHealthStrikeCount + 1);
        } else {
          schedulerLagHealthStrikeCount = Math.max(0, schedulerLagHealthStrikeCount - 1);
        }
  
        if (schedulerLagHealthStrikeCount >= 4) {
          const nowMs = Date.now();
          if (nowMs - audioWatchdogLastRecalibrateAt >= AUDIO_WATCHDOG_RECALIBRATE_COOLDOWN_MS) {
            audioWatchdogLastRecalibrateAt = nowMs;
            schedulerLagHealthStrikeCount = 0;
            const severe = lagPeak > (AUDIO_WATCHDOG_LAG_PEAK_MS + 28) || lagAvg > (AUDIO_WATCHDOG_LAG_AVG_MS + 12);
            runAudioStabilityMaintenanceGuarded({ aggressive: true });
            if (performanceProfile !== "eco") setPerformanceProfile("eco", { refresh: false });
            if (audioTimingMode !== "eco") setAudioTimingMode("eco");
            audioWatchdogHardResetStrikes = severe ? Math.min(4, audioWatchdogHardResetStrikes + 1) : Math.max(0, audioWatchdogHardResetStrikes - 1);
            if (audioWatchdogHardResetStrikes >= 2) {
              showToast("Audio watchdog: recalibración completa por estrés sostenido.", { severity: "warn", key: "audio-watchdog-recal-hard" });
              recalibrateAudioEngineSoft({ hard: true });
              audioWatchdogHardResetStrikes = 0;
            } else {
              showToast("Audio watchdog: ajuste seguro aplicado (sin reset duro).", { severity: "warn", key: "audio-watchdog-soft" });
            }
          }
        }
      } else {
        schedulerLagHealthStrikeCount = 0;
        audioWatchdogHardResetStrikes = 0;
      }

      // 9. WATCHDOG DE CONTEXTO CONGELADO: en hardware débil saturado el AudioContext puede
      // quedar 'running' pero con currentTime PARADO → el grafo no avanza y "se deja de oír
      // enseguida". Es detectable sin falsos positivos: un breakdown musical no congela el reloj.
      // Recuperación escalonada para no recargar a la primera (suspend/resume revive el render).
      if (state.playing && audioCtx.state === "running") {
        const ctxTime = audioCtx.currentTime;
        if (lastObservedCtxTime !== null && (ctxTime - lastObservedCtxTime) < 0.0005) {
          ctxFrozenStrikeCount += 1;
        } else {
          ctxFrozenStrikeCount = 0;
          ctxReviveAttempts = 0; // el reloj avanza con normalidad → todo sano
        }
        lastObservedCtxTime = ctxTime;

        // 2 ticks ≈ 6 s con el reloj parado mientras se reproduce = contexto muerto de verdad.
        if (ctxFrozenStrikeCount >= 2) {
          ctxFrozenStrikeCount = 0;
          ctxReviveAttempts += 1;
          if (ctxReviveAttempts === 1) {
            // Intento barato: un ciclo suspend→resume reinicia el render-quantum del sistema.
            audioCtx.suspend().then(() => audioCtx.resume()).catch(() => {});
            showToast("Audio: recuperando la salida…", { severity: "warn", key: "audio-ctx-frozen-revive" });
          } else if (ctxReviveAttempts === 2 && typeof recalibrateAudioEngineSoft === "function") {
            // Segundo intento: recalibración dura del motor (reconstruye la cadena de audio).
            recalibrateAudioEngineSoft({ hard: true });
            showToast("Audio: recalibrando el motor por bloqueo del contexto.", { severity: "warn", key: "audio-ctx-frozen-recal" });
          } else {
            // Último recurso: el contexto no revive desde la página → pedir recarga manual.
            showToast("El audio se ha bloqueado en este equipo. Recarga la página para restaurarlo.", { severity: "error", key: "audio-ctx-frozen-reload" });
          }
        }
      } else if (!state.playing) {
        // En pausa el reloj no avanza por diseño: no acumular strikes ni falsos positivos.
        lastObservedCtxTime = null;
        ctxFrozenStrikeCount = 0;
      }
    }, 3000, "audio"); // Cada 3 segundos, categoría "audio"
  }

  window.startAudioHealthCheck = startAudioHealthCheck;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startAudioHealthCheck cargado');
})();
