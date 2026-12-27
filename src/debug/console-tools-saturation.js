/**
 * Diagnóstico de SATURACIÓN y CLIPPING por buses (desmontaje de app.js).
 *
 * Herramientas de consola: debugSaturation, startSaturationMonitor,
 * stopSaturationMonitor, resetSaturationStats, diagnoseSaturationSources.
 * Se invocan a mano tras la init: sus referencias (audioCtx, buses, state,
 * TONE_PROFILES, contadores de voces) resuelven en tiempo de llamada.
 */
(function initAudioSaturationDiagnostics() {
  let saturationMonitorActive = false;
  let saturationMonitorInterval = null;
  let saturationAnalyserDrums = null;
  let saturationAnalyserMusic = null;
  let saturationAnalyserMaster = null;
  let peakHistory = { drums: [], music: [], master: [] };
  let clipCount = { drums: 0, music: 0, master: 0 };
  const CLIP_THRESHOLD = 0.98;
  const WARN_THRESHOLD = 0.85;

  function setupAnalysers() {
    if (!audioCtx || audioCtx.state !== "running") return false;

    if (!saturationAnalyserDrums && drumsBus) {
      saturationAnalyserDrums = audioCtx.createAnalyser();
      saturationAnalyserDrums.fftSize = 256;
      drumsBus.connect(saturationAnalyserDrums);
    }
    if (!saturationAnalyserMusic && musicBus) {
      saturationAnalyserMusic = audioCtx.createAnalyser();
      saturationAnalyserMusic.fftSize = 256;
      musicBus.connect(saturationAnalyserMusic);
    }
    if (!saturationAnalyserMaster && masterBus) {
      saturationAnalyserMaster = audioCtx.createAnalyser();
      saturationAnalyserMaster.fftSize = 256;
      masterBus.connect(saturationAnalyserMaster);
    }
    return true;
  }

  function getPeakLevel(analyser) {
    if (!analyser) return 0;
    const buffer = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buffer);
    let peak = 0;
    for (let i = 0; i < buffer.length; i++) {
      const abs = Math.abs(buffer[i]);
      if (abs > peak) peak = abs;
    }
    return peak;
  }

  function checkSaturation() {
    const peakDrums = getPeakLevel(saturationAnalyserDrums);
    const peakMusic = getPeakLevel(saturationAnalyserMusic);
    const peakMaster = getPeakLevel(saturationAnalyserMaster);

    peakHistory.drums.push(peakDrums);
    peakHistory.music.push(peakMusic);
    peakHistory.master.push(peakMaster);

    // Mantener solo últimos 50 samples
    if (peakHistory.drums.length > 50) peakHistory.drums.shift();
    if (peakHistory.music.length > 50) peakHistory.music.shift();
    if (peakHistory.master.length > 50) peakHistory.master.shift();

    // Detectar clipping
    if (peakDrums >= CLIP_THRESHOLD) clipCount.drums++;
    if (peakMusic >= CLIP_THRESHOLD) clipCount.music++;
    if (peakMaster >= CLIP_THRESHOLD) clipCount.master++;

    return { peakDrums, peakMusic, peakMaster };
  }

  function getStats() {
    const maxDrums = Math.max(...peakHistory.drums, 0);
    const maxMusic = Math.max(...peakHistory.music, 0);
    const maxMaster = Math.max(...peakHistory.master, 0);
    const avgDrums = peakHistory.drums.length ? peakHistory.drums.reduce((a,b) => a+b, 0) / peakHistory.drums.length : 0;
    const avgMusic = peakHistory.music.length ? peakHistory.music.reduce((a,b) => a+b, 0) / peakHistory.music.length : 0;
    const avgMaster = peakHistory.master.length ? peakHistory.master.reduce((a,b) => a+b, 0) / peakHistory.master.length : 0;

    return {
      drums: { max: maxDrums, avg: avgDrums, clips: clipCount.drums, level: maxDrums >= CLIP_THRESHOLD ? "CLIP!" : maxDrums >= WARN_THRESHOLD ? "ALTO" : "OK" },
      music: { max: maxMusic, avg: avgMusic, clips: clipCount.music, level: maxMusic >= CLIP_THRESHOLD ? "CLIP!" : maxMusic >= WARN_THRESHOLD ? "ALTO" : "OK" },
      master: { max: maxMaster, avg: avgMaster, clips: clipCount.master, level: maxMaster >= CLIP_THRESHOLD ? "CLIP!" : maxMaster >= WARN_THRESHOLD ? "ALTO" : "OK" },
      voicesDrums: activeDrumVoiceCount,
      voicesInstruments: activeInstrumentVoiceCount,
      maxDrumVoices: runtimeMaxDrumVoices,
      maxInstrumentVoices: runtimeMaxInstrumentVoices,
    };
  }

  window.debugSaturation = function() {
    if (!setupAnalysers()) {
      console.log("❌ Audio no inicializado. Inicia reproducción primero.");
      return;
    }
    const peaks = checkSaturation();
    const stats = getStats();

    console.log("=== DIAGNÓSTICO DE SATURACIÓN ===");
    console.log(`🥁 Drums  Bus: ${(peaks.peakDrums * 100).toFixed(1)}% peak | Max: ${(stats.drums.max * 100).toFixed(1)}% | Avg: ${(stats.drums.avg * 100).toFixed(1)}% | Clips: ${stats.drums.clips} | ${stats.drums.level}`);
    console.log(`🎸 Music  Bus: ${(peaks.peakMusic * 100).toFixed(1)}% peak | Max: ${(stats.music.max * 100).toFixed(1)}% | Avg: ${(stats.music.avg * 100).toFixed(1)}% | Clips: ${stats.music.clips} | ${stats.music.level}`);
    console.log(`🔊 Master Bus: ${(peaks.peakMaster * 100).toFixed(1)}% peak | Max: ${(stats.master.max * 100).toFixed(1)}% | Avg: ${(stats.master.avg * 100).toFixed(1)}% | Clips: ${stats.master.clips} | ${stats.master.level}`);
    console.log(`🎤 Voces: Drums ${stats.voicesDrums}/${stats.maxDrumVoices} | Instruments ${stats.voicesInstruments}/${stats.maxInstrumentVoices}`);

    // Diagnóstico adicional
    const toneProfile = typeof TONE_PROFILES !== "undefined" && state.autoComposerGenre ? TONE_PROFILES[state.autoComposerGenre] : null;
    if (toneProfile) {
      console.log(`⚙️ TONE_PROFILE (${state.autoComposerGenre}): drive=${toneProfile.drive}, fuzz=${toneProfile.fuzz}, busDrums=${toneProfile.busDrums}, busMusic=${toneProfile.busMusic}`);
    }
    console.log(`🎚️ State: masterVol=${state.masterVol?.toFixed(2)}, drive=${state.drive}, drumVol=${state.drumVol?.toFixed(2)}, instrumentVol=${state.instrumentVol?.toFixed(2)}`);

    return stats;
  };

  window.startSaturationMonitor = function(intervalMs = 500) {
    if (saturationMonitorActive) {
      console.log("Monitor ya activo. Usa stopSaturationMonitor() para detener.");
      return;
    }
    if (!setupAnalysers()) {
      console.log("❌ Audio no inicializado.");
      return;
    }
    saturationMonitorActive = true;
    clipCount = { drums: 0, music: 0, master: 0 };
    peakHistory = { drums: [], music: [], master: [] };

    console.log(`🔍 Monitor de saturación iniciado (cada ${intervalMs}ms). Usa stopSaturationMonitor() para detener.`);

    saturationMonitorInterval = setInterval(() => {
      const peaks = checkSaturation();
      const stats = getStats();

      // Calcular nivel actual (no histórico) para mostrar
      const currentDrumsLevel = peaks.peakDrums >= CLIP_THRESHOLD ? "CLIP!" : peaks.peakDrums >= WARN_THRESHOLD ? "ALTO" : "OK";
      const currentMusicLevel = peaks.peakMusic >= CLIP_THRESHOLD ? "CLIP!" : peaks.peakMusic >= WARN_THRESHOLD ? "ALTO" : "OK";
      const currentMasterLevel = peaks.peakMaster >= CLIP_THRESHOLD ? "CLIP!" : peaks.peakMaster >= WARN_THRESHOLD ? "ALTO" : "OK";

      // Solo mostrar si hay problema ACTUAL
      const hasIssue = currentDrumsLevel !== "OK" || currentMusicLevel !== "OK" || currentMasterLevel !== "OK";
      if (hasIssue) {
        console.warn(`⚠️ SATURACIÓN: Drums ${(peaks.peakDrums * 100).toFixed(0)}% [${currentDrumsLevel}] | Music ${(peaks.peakMusic * 100).toFixed(0)}% [${currentMusicLevel}] | Master ${(peaks.peakMaster * 100).toFixed(0)}% [${currentMasterLevel}] | Voces D:${stats.voicesDrums} I:${stats.voicesInstruments}`);
      }
    }, intervalMs);
  };

  window.stopSaturationMonitor = function() {
    if (!saturationMonitorActive) {
      console.log("Monitor no está activo.");
      return;
    }
    clearInterval(saturationMonitorInterval);
    saturationMonitorActive = false;
    const stats = getStats();
    console.log("=== RESUMEN DE SATURACIÓN ===");
    console.log(`🥁 Drums: Max ${(stats.drums.max * 100).toFixed(1)}%, Avg ${(stats.drums.avg * 100).toFixed(1)}%, Clips: ${stats.drums.clips}`);
    console.log(`🎸 Music: Max ${(stats.music.max * 100).toFixed(1)}%, Avg ${(stats.music.avg * 100).toFixed(1)}%, Clips: ${stats.music.clips}`);
    console.log(`🔊 Master: Max ${(stats.master.max * 100).toFixed(1)}%, Avg ${(stats.master.avg * 100).toFixed(1)}%, Clips: ${stats.master.clips}`);
    console.log("Monitor detenido.");
  };

  window.resetSaturationStats = function() {
    clipCount = { drums: 0, music: 0, master: 0 };
    peakHistory = { drums: [], music: [], master: [] };
    console.log("Estadísticas de saturación reseteadas.");
  };

  // Diagnóstico de fuentes de saturación
  window.diagnoseSaturationSources = function() {
    console.log("=== FUENTES POTENCIALES DE SATURACIÓN ===");

    // 1. TONE_PROFILE actual
    const genre = state.autoComposerGenre || "techno";
    const toneProfile = typeof TONE_PROFILES !== "undefined" ? TONE_PROFILES[genre] : null;
    if (toneProfile) {
      const issues = [];
      if (toneProfile.drive > 14) issues.push(`drive=${toneProfile.drive} (>14)`);
      if (toneProfile.fuzz > 0.16) issues.push(`fuzz=${toneProfile.fuzz} (>0.16)`);
      if (toneProfile.busDrums > 0.9) issues.push(`busDrums=${toneProfile.busDrums} (>0.9)`);
      if (toneProfile.busMusic > 0.92) issues.push(`busMusic=${toneProfile.busMusic} (>0.92)`);
      if (issues.length) {
        console.warn(`⚠️ TONE_PROFILE "${genre}": ${issues.join(", ")}`);
      } else {
        console.log(`✅ TONE_PROFILE "${genre}": valores seguros`);
      }
    }

    // 2. Volúmenes de estado
    const volIssues = [];
    if (state.masterVol > 0.9) volIssues.push(`masterVol=${state.masterVol?.toFixed(2)}`);
    if (state.drumVol > 0.95) volIssues.push(`drumVol=${state.drumVol?.toFixed(2)}`);
    if (state.instrumentVol > 0.95) volIssues.push(`instrumentVol=${state.instrumentVol?.toFixed(2)}`);
    if (state.drive > 16) volIssues.push(`drive=${state.drive}`);
    if (volIssues.length) {
      console.warn(`⚠️ State volumes: ${volIssues.join(", ")}`);
    } else {
      console.log("✅ State volumes: valores seguros");
    }

    // 3. Voces activas
    const voiceRatioDrums = activeDrumVoiceCount / runtimeMaxDrumVoices;
    const voiceRatioInst = activeInstrumentVoiceCount / runtimeMaxInstrumentVoices;
    if (voiceRatioDrums > 0.8 || voiceRatioInst > 0.8) {
      console.warn(`⚠️ Voces altas: Drums ${activeDrumVoiceCount}/${runtimeMaxDrumVoices} (${(voiceRatioDrums*100).toFixed(0)}%), Inst ${activeInstrumentVoiceCount}/${runtimeMaxInstrumentVoices} (${(voiceRatioInst*100).toFixed(0)}%)`);
    } else {
      console.log(`✅ Voces: Drums ${activeDrumVoiceCount}/${runtimeMaxDrumVoices}, Inst ${activeInstrumentVoiceCount}/${runtimeMaxInstrumentVoices}`);
    }

    // 4. Canales activos (si existen)
    if (typeof channels !== "undefined" && channels) {
      let highChannels = [];
      for (const [name, ch] of Object.entries(channels)) {
        if (ch?.gain?.gain?.value > 0.95) {
          highChannels.push(`${name}=${ch.gain.gain.value.toFixed(2)}`);
        }
      }
      if (highChannels.length) {
        console.warn(`⚠️ Canales altos: ${highChannels.join(", ")}`);
      }
    }

    // 5. Scheduler lag
    if (typeof performanceMonitorSchedulerLagEma !== "undefined") {
      if (performanceMonitorSchedulerLagEma > 50) {
        console.warn(`⚠️ Scheduler lag alto: ${performanceMonitorSchedulerLagEma.toFixed(1)}ms`);
      } else {
        console.log(`✅ Scheduler lag: ${performanceMonitorSchedulerLagEma.toFixed(1)}ms`);
      }
    }

    console.log("Usa startSaturationMonitor() para monitorear en tiempo real.");
  };
})();
