/**
 * AUTO-MIGRATED: applyAutoDjArrangementMacroRewrite (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 3 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('arrangement-macro-rewrite') : Math.random());

  function applyAutoDjArrangementMacroRewrite(options = {}) {
    if (!state.autoComposerEnabled || !state.playing) return 0;
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;
    // Continuar reescribiendo para composición continua
  
    if (!arrangementState.enabled) toggleArrangementMode(true);
    const isPhraseBoundary = Boolean(options.isPhraseBoundary);
    const startupWarmupActive = Boolean(options.startupWarmupActive);
    const mobileRecoveryMode = Boolean(options.mobileRecoveryMode);
    const effectiveStableSoundLock = Boolean(options.effectiveStableSoundLock);
    if (!isPhraseBoundary || startupWarmupActive || mobileRecoveryMode || effectiveStableSoundLock) return 0;
  
    const songForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(options.songForm) ? options.songForm : "auto";
    const motifFamilyRaw = String(options.motifFamily || state.autoComposerLastStrongFamily || "A").toUpperCase();
    const motifFamily = ["A", "B", "C", "D"].includes(motifFamilyRaw) ? motifFamilyRaw : "A";
    const phraseSlotRaw = String(options.phraseSlot || "A").toUpperCase();
    const phraseSlot = ["A", "B", "C", "D"].includes(phraseSlotRaw) ? phraseSlotRaw : "A";
    const previousFamily = String(state.autoComposerArrangementMacroLastFamily || motifFamily).toUpperCase();
    const familyChanged = previousFamily !== motifFamily;
    if (familyChanged) {
      state.autoComposerArrangementMacroFamilyTransitionFrom = previousFamily;
      state.autoComposerArrangementMacroFamilyTransitionLeft = 2;
      state.autoComposerArrangementMacroLastFamily = motifFamily;
    } else if ((Number(state.autoComposerArrangementMacroFamilyTransitionLeft) || 0) > 0) {
      state.autoComposerArrangementMacroFamilyTransitionLeft = Math.max(0, (Number(state.autoComposerArrangementMacroFamilyTransitionLeft) || 0) - 1);
    } else {
      state.autoComposerArrangementMacroLastFamily = motifFamily;
    }
    const familyTransitionActive = (Number(state.autoComposerArrangementMacroFamilyTransitionLeft) || 0) > 0;
    const arrangementCtx = options.arrangementCtx || getArrangementContextForStep(state.playbackStepCounter);
    const sectionKey = getAutoComposerSectionKey(arrangementCtx?.section?.name || "loop");
    const isActiveSection = ["loop", "verse", "chorus", "drop", "build"].includes(sectionKey);
    if (!isActiveSection || !arrangementCtx?.isSectionStart) return 0;
  
    state.autoComposerArrangementMacroSectionCount = Math.max(0, Number(state.autoComposerArrangementMacroSectionCount) || 0) + 1;
    const sectionCount = Math.max(1, Number(state.autoComposerArrangementMacroSectionCount) || 1);
    // Reescribir con más frecuencia para variación musical
    const rewriteEvery = songForm === "auto" ? 4 : 3;
    if (sectionCount % rewriteEvery !== 0) return 0;
  
    // Siempre mantener clips adelante del playhead
    const macroHorizonBars = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS) + 16;
    ensureAutoDjArrangementSeed({ bars: Math.max(macroHorizonBars, Number(state.autoComposerBars) || 8) });
    const intensity = clamp(Number(options.intensity) || Number(state.autoComposerIntensity) || 0.55, 0, 1);
    const energy = clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1);
    const stability = clamp(Number(state.autoComposerStability) || 0.72, 0, 1);
    const macroPhase = String(state.autoComposerMacroPhase || "groove").toLowerCase();
    const sectionIntentMap = {
      loop: { preferMode: "rebuild", allowMelodic: true, maxMelodic: 1, supportDensity: 0.55, blockBars: 12 },
      verse: { preferMode: "contrast", allowMelodic: true, maxMelodic: 1, supportDensity: 0.4, blockBars: 12 },
      build: { preferMode: "densify", allowMelodic: true, maxMelodic: 2, supportDensity: 0.72, blockBars: 8 },
      chorus: { forceMode: "densify", allowMelodic: true, maxMelodic: 2, supportDensity: 0.9, blockBars: 8 },
      drop: { forceMode: "densify", allowMelodic: true, maxMelodic: 2, supportDensity: 1, blockBars: 8 },
    };
    const sectionIntent = sectionIntentMap[sectionKey] || sectionIntentMap.loop;
    const motifIntentMap = {
      A: { melodicMul: 0.85, supportMul: 0.9, modeHint: "rebuild" },
      B: { melodicMul: 1, supportMul: 1.05, modeHint: "contrast" },
      C: { melodicMul: 1.25, supportMul: 1.2, modeHint: "densify" },
      D: { melodicMul: 0.65, supportMul: 0.75, modeHint: "strip" },
    };
    const motifIntent = motifIntentMap[motifFamily] || motifIntentMap.A;
    const slotIntentMap = {
      A: { supportMul: 0.92, melodicMul: 0.9, variantBias: -0.08, segmentMul: 1.15 },
      B: { supportMul: 1, melodicMul: 1, variantBias: 0, segmentMul: 1 },
      C: { supportMul: 1.1, melodicMul: 1.12, variantBias: 0.08, segmentMul: 0.85 },
      D: { supportMul: 0.84, melodicMul: 0.8, variantBias: -0.14, segmentMul: 1.2 },
    };
    const slotIntent = slotIntentMap[phraseSlot] || slotIntentMap.A;
    let mode = "rebuild";
    if (macroPhase === "break") mode = "strip";
    else if (sectionKey === "drop" || macroPhase === "peak" || energy >= 0.76) mode = intensity >= 0.58 ? "densify" : "contrast";
    else if (sectionKey === "build" || macroPhase === "build") mode = energy >= 0.62 ? "densify" : "rebuild";
    else if (sectionKey === "verse" || macroPhase === "groove") mode = stability >= 0.72 ? "contrast" : "rebuild";
    else if (sectionKey === "loop") mode = sectionCount % 2 === 0 ? "rebuild" : "contrast";
    if (!sectionIntent.forceMode && motifIntent.modeHint === "densify" && ["rebuild", "contrast"].includes(mode) && (sectionKey === "chorus" || sectionKey === "drop" || sectionKey === "build")) {
      mode = "densify";
    } else if (!sectionIntent.forceMode && motifIntent.modeHint === "strip" && mode === "densify" && sectionKey !== "drop") {
      mode = "contrast";
    }
    if (sectionIntent.forceMode) mode = sectionIntent.forceMode;
    else if (sectionIntent.preferMode && mode === "strip" && sectionIntent.preferMode !== "strip") mode = sectionIntent.preferMode;
    if (state.autoComposerThemeRecallArmed || state.autoComposerRepriseArmed) {
      mode = mode === "strip" ? "rebuild" : "contrast";
    }
    if (familyTransitionActive) {
      if (mode === "strip") mode = "rebuild";
      else if (mode === "densify") mode = "contrast";
    }
    const blockBars = Math.max(8, Math.min(16, Math.round(
      Number(sectionIntent.blockBars)
        || (mode === "strip" ? 16 : (mode === "densify" ? 8 : (energy >= 0.7 ? 8 : 12)))
    )));
    state.autoComposerArrangementMacroBlockBars = blockBars;
    const glueBars = Math.max(1, Math.min(4, (mode === "strip" ? 2 : (blockBars >= 16 ? 3 : 2)) + (familyTransitionActive ? 1 : 0)));
    state.autoComposerArrangementMacroGlueBars = glueBars;
    state.autoComposerArrangementMacroAntiRepeatActive = false;
  
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const songwriterMode = state.autoComposerSongwriterMode !== false;
    let targetStartBar = Math.max(0, currentBar + 2);
    if (songwriterMode) {
      // Usar cache O(1) en lugar de reduce O(n) para evitar stutter
      let lastClipEndBar = 0;
      if (typeof getLastClipEndBarForTrack === "function") {
        const knownTracks = ["kick", "snare", "hihat", "clap", "bass", "instrument", "lead", "pad"];
        for (const trackId of knownTracks) {
          const trackEnd = getLastClipEndBarForTrack(trackId);
          if (trackEnd > lastClipEndBar) lastClipEndBar = trackEnd;
        }
      } else {
        lastClipEndBar = arrangementState.clips.reduce((maxEnd, clip) => {
          if (!clip || isAudioArrangementClip(clip)) return maxEnd;
          const start = Math.max(0, Number(clip.startBar) || 0);
          const dur = Math.max(1, Number(clip.durationBars) || 1);
          return Math.max(maxEnd, start + dur);
        }, 0);
      }
      targetStartBar = Math.max(targetStartBar, lastClipEndBar);
      // FIX (portado de arrangement-evolution): clamp al horizonte cercano. Como el
      // seed cubre 0..targetBars continuo, lastClipEndBar ≈ fin de la ventana → los
      // bloques strip/contrast/rebuild y los puentes glue caían SIEMPRE decenas de
      // compases por delante del playhead y el contraste macro (silenciar en intro/
      // break, densificar en drop) casi nunca operaba sobre lo que se oye.
      const maxHorizonBars = 16;
      if (targetStartBar > currentBar + maxHorizonBars) {
        targetStartBar = Math.max(0, currentBar + 2);
      }
    } else {
      const loopStart = Math.max(0, Number(arrangementState.loopStart) || 0);
      const loopEnd = Math.max(loopStart + 1, Number(arrangementState.loopEnd) || arrangementState.length || 64);
      const span = Math.max(1, loopEnd - loopStart);
      while (targetStartBar >= loopEnd) targetStartBar -= span;
      if (targetStartBar < loopStart) targetStartBar = loopStart;
    }
    targetStartBar = Math.max(0, Math.floor(targetStartBar / 2) * 2);
    // Limitar el rango de barras para evitar llenar demasiado el timeline
    const effectiveBlockBars = Math.min(blockBars, 8); // Máximo 8 barras por ciclo
    const targetEndBar = targetStartBar + effectiveBlockBars;
    const rewriteStartBar = Math.min(targetEndBar - 1, targetStartBar + glueBars);
    if (targetEndBar > arrangementState.length) {
      setArrangementLength(Math.min(ARRANGEMENT_MAX_BARS, targetEndBar + 4));
    }
  
    const availableTracks = (Array.isArray(arrangementState.tracks) ? arrangementState.tracks : [])
      .map((track) => String(track?.id || "").trim())
      .filter((trackId) => Boolean(trackId) && Array.isArray(state.patternBank?.[trackId]));
    if (availableTracks.length === 0) return 0;
    const coreTracks = ["kick", "snare", "hihat", "clap", "bass", "808", "perc"].filter((trackId) => availableTracks.includes(trackId));
    // EL SKANK ES MOTOR, NO ADORNO (2026-08-12, oído: "reggae queda como muy vacío a
    // ratos"). Medido en el playhead: el skank callaba los 2 últimos compases de CADA
    // frase de 8 (25% de la canción) porque el puente glue de esta reescritura solo
    // cubre coreTracks — y las keys caían al PatternFallback (el plonk a negras que el
    // usuario llamó "niño de organillo"). En reggae/ska la rítmica de contratiempo
    // (skank + bubble) es tan continua como la batería: entra al núcleo del puente.
    const generoMacro = String(state.autoComposerGenre || "").toLowerCase();
    if (/^(reggae|ska)$/.test(generoMacro)) {
      for (const pistaMotor of ["guitar_rhythm", "keys"]) {
        if (availableTracks.includes(pistaMotor) && !coreTracks.includes(pistaMotor)) coreTracks.push(pistaMotor);
      }
    }
    const supportTracks = [];
    const melodicTracks = availableTracks.filter((trackId) => !coreTracks.includes(trackId) && !supportTracks.includes(trackId));
    let supportDensityFinal = clamp(
      (Number(sectionIntent.supportDensity) || 0.5)
      * (Number(motifIntent.supportMul) || 1)
      * (Number(slotIntent.supportMul) || 1),
      0.1,
      1
    );
    let melodicCapFinal = sectionIntent.allowMelodic
      ? Math.max(0, Math.min(2, Math.round(
        (Number(sectionIntent.maxMelodic) || 1)
        * (Number(motifIntent.melodicMul) || 1)
        * (Number(slotIntent.melodicMul) || 1)
      )))
      : 0;
    if (familyTransitionActive) {
      supportDensityFinal = clamp(lerp(supportDensityFinal, 0.62, 0.35), 0.1, 1);
      melodicCapFinal = Math.max(0, Math.min(2, melodicCapFinal));
    }
    let segmentBars = Math.max(2, Math.min(4, Math.round((mode === "strip" ? 4 : 2) * (Number(slotIntent.segmentMul) || 1))));
    let variantChance = clamp((mode === "strip" ? 0 : 0.46) + (Number(slotIntent.variantBias) || 0), 0.05, 0.85);
    const repeatSeed = [
      sectionKey,
      mode,
      motifFamily,
      phraseSlot,
      blockBars,
      glueBars,
      Math.round(supportDensityFinal * 100),
      melodicCapFinal,
      segmentBars,
    ].join(":");
    const previousSeed = String(state.autoComposerArrangementMacroLastSignature || "");
    const recentSeeds = Array.isArray(state.autoComposerArrangementMacroRecentSignatures)
      ? state.autoComposerArrangementMacroRecentSignatures.map((value) => String(value || "")).filter(Boolean)
      : [];
    const recentHits = recentSeeds.filter((seed) => seed === repeatSeed).length;
    const currentSimilarityVector = {
      section: sectionKey,
      mode,
      family: motifFamily,
      slot: phraseSlot,
      blockBars,
      supportDensity: Math.round(supportDensityFinal * 100),
      melodicCap: melodicCapFinal,
      segmentBars,
    };
    const similarHits = recentSeeds.filter((seed) => {
      const parts = String(seed || "").split(":");
      if (parts.length < 9) return false;
      const seedVector = {
        section: parts[0] || "",
        mode: parts[1] || "",
        family: parts[2] || "",
        slot: parts[3] || "",
        blockBars: Number(parts[4]) || 8,
        supportDensity: Number(parts[7]) || 50,
        melodicCap: Number(parts[8]) || 1,
        segmentBars: Number(parts[6]) || 2,
      };
      const score = (
        (seedVector.mode === currentSimilarityVector.mode ? 0.24 : 0)
        + (seedVector.section === currentSimilarityVector.section ? 0.16 : 0)
        + (seedVector.family === currentSimilarityVector.family ? 0.12 : 0)
        + (seedVector.slot === currentSimilarityVector.slot ? 0.08 : 0)
        + (Math.max(0, 1 - Math.abs(seedVector.blockBars - currentSimilarityVector.blockBars) / 8) * 0.14)
        + (Math.max(0, 1 - Math.abs(seedVector.supportDensity - currentSimilarityVector.supportDensity) / 40) * 0.14)
        + (Math.max(0, 1 - Math.abs(seedVector.melodicCap - currentSimilarityVector.melodicCap) / 2) * 0.06)
        + (Math.max(0, 1 - Math.abs(seedVector.segmentBars - currentSimilarityVector.segmentBars) / 2) * 0.06)
      );
      return score >= 0.72;
    }).length;
    state.autoComposerArrangementMacroSimilarityHits = similarHits;
    let repeatCount = repeatSeed === previousSeed
      ? Math.max(0, Number(state.autoComposerArrangementMacroRepeatCount) || 0) + 1
      : 0;
    const antiRepeatActive = repeatCount >= 1 || recentHits >= 1 || similarHits >= 2;
    const noveltyDebtPrev = clamp(Number(state.autoComposerArrangementMacroNoveltyDebt) || 0, 0, 1.4);
    const performancePenalty = clamp(
      (options.mobileDevice ? 0.16 : 0)
      + (options.highPressure ? 0.18 : 0)
      + (options.globalAudioStress ? 0.22 : 0)
      + (mobileRecoveryMode ? 0.18 : 0),
      0,
      0.6
    );
    const noveltyRecover = clamp((0.16 + stability * 0.22) * (1 - performancePenalty * 0.6), 0.06, 0.4);
    const noveltyAvailable = clamp(
      (0.28 + (1 - stability) * 0.32 + intensity * 0.24 + (mode === "densify" ? 0.08 : 0))
      - performancePenalty * 0.35
      - noveltyDebtPrev
      + noveltyRecover,
      0.05,
      0.95
    );
    const noveltyTransitionCap = familyTransitionActive ? 0.62 : 0.95;
    let noveltyApplied = 0;
    if (antiRepeatActive) {
      const antiModeMap = { rebuild: "contrast", contrast: "densify", densify: "rebuild", strip: "rebuild" };
      mode = antiModeMap[mode] || "contrast";
      const repeatPressure = Math.max(1, repeatCount + recentHits + Math.max(0, similarHits - 1));
      const noveltyDesired = clamp(0.42 + repeatPressure * 0.12 + similarHits * 0.08, 0.25, 1);
      const noveltyCapByPerf = clamp(0.95 - performancePenalty * 0.7, 0.42, 0.95);
      noveltyApplied = Math.min(noveltyDesired, noveltyAvailable, noveltyCapByPerf, noveltyTransitionCap);
      const noveltyStrength = clamp(noveltyApplied, 0.12, 1);
      supportDensityFinal = clamp(
        supportDensityFinal * (repeatPressure % 2 === 0 ? (1 - noveltyStrength * 0.22) : (1 + noveltyStrength * 0.18)),
        0.1,
        1
      );
      melodicCapFinal = Math.max(0, Math.min(2, melodicCapFinal + (repeatPressure % 2 === 0 ? -1 : 1) * (noveltyStrength >= 0.34 ? 1 : 0)));
      segmentBars = noveltyStrength >= 0.4 ? 2 : segmentBars;
      variantChance = clamp(variantChance + noveltyStrength * (0.24 + repeatPressure * 0.04), 0.2, 0.95);
      state.autoComposerArrangementMacroAntiRepeatHits = Math.max(0, Number(state.autoComposerArrangementMacroAntiRepeatHits) || 0) + 1;
      state.autoComposerArrangementMacroAntiRepeatActive = true;
    }
    state.autoComposerArrangementMacroNoveltyBudget = noveltyAvailable;
    state.autoComposerArrangementMacroNoveltyLast = noveltyApplied;
    state.autoComposerArrangementMacroNoveltyDebt = antiRepeatActive
      ? clamp(noveltyDebtPrev + noveltyApplied * 0.55 - noveltyRecover * 0.45, 0, 1.4)
      : clamp(noveltyDebtPrev - noveltyRecover * 0.6, 0, 1.4);
    state.autoComposerArrangementMacroRepeatCount = repeatCount;
    state.autoComposerArrangementMacroMode = mode;
  
    const clipIntersectsRewrite = (clip) => {
      if (!clip || isAudioArrangementClip(clip)) return false;
      const start = Number(clip.startBar) || 0;
      const dur = Math.max(1, Number(clip.durationBars) || 1);
      const end = start + dur;
      return start < targetEndBar && end > rewriteStartBar;
    };
  
    const protectedRewriteWindowEnd = currentBar + 8;
  
    let mutations = 0;
    const removableByMode = (clip) => {
      const trackId = String(clip.trackId || "");
      const start = Number(clip.startBar) || 0;
      const end = start + Math.max(1, Number(clip.durationBars) || 1);
      // No tocar el presente inmediato ni el futuro cercano; ahí es donde el usuario percibe “clips fantasma”.
      if (end > currentBar && start < protectedRewriteWindowEnd) return false;
      if (!sectionIntent.allowMelodic && melodicTracks.includes(trackId)) return true;
      if (mode === "strip") return !coreTracks.includes(trackId);
      if (mode === "contrast") return melodicTracks.includes(trackId) && tiradaDelCompas() < 0.18 + (1 - supportDensityFinal) * 0.12;
      if (mode === "rebuild") return melodicTracks.includes(trackId) && tiradaDelCompas() < 0.08;
      return false;
    };
  
    for (let i = arrangementState.clips.length - 1; i >= 0; i -= 1) {
      const clip = arrangementState.clips[i];
      if (!clipIntersectsRewrite(clip)) continue;
      if (!removableByMode(clip)) continue;
      arrangementRemoveClipAt(i, { notify: false });
      mutations += 1;
    }
  
    // Más pistas activas para producción completa estilo Suno
    const MAX_ACTIVE_TRACKS = 8;
  
    // Configuración por género para melodías - composición rica
    const genreKey = String(state.autoComposerGenre || "house").toLowerCase();
    const genreMelodicConfig = {
      // Géneros con capas melódicas ricas
      trance: { melodic: 3, support: 1 },
      house: { melodic: 2, support: 1 },
      techno: { melodic: 1, support: 0 },  // Techno más minimalista pero no vacío
      hardtechno: { melodic: 1, support: 0 },
      drumandbass: { melodic: 2, support: 1 }, // clave canónica (antes 'dnb' = muerta: lookup por género crudo)
      dubstep: { melodic: 2, support: 1 },
      trap: { melodic: 2, support: 1 },
      hiphop: { melodic: 2, support: 1 },
      lofi: { melodic: 2, support: 1 },
      ambient: { melodic: 3, support: 1 },
      pop: { melodic: 3, support: 1 },
      rock: { melodic: 2, support: 1 },
      metal: { melodic: 2, support: 1 },
      jazz: { melodic: 3, support: 1 },
      funk: { melodic: 2, support: 1 },
      reggae: { melodic: 2, support: 1 },
      // Por defecto: producción completa
      default: { melodic: 2, support: 1 }
    };
    const genreConfig = genreMelodicConfig[genreKey] || genreMelodicConfig.default;
  
    const addTracksByMode = () => {
      const melodicAllowed = sectionIntent.allowMelodic && genreConfig.melodic > 0;
      // Composición más completa estilo Suno: más tracks melódicos
      const melodicLimit = Math.min(3, Math.max(1, genreConfig.melodic || 2));
      const limitedMelodic = melodicAllowed ? melodicTracks.slice(0, melodicLimit) : [];
      const supportLimited = supportTracks.slice(0, 1);
      // Usar TODOS los core tracks incluyendo clap
      const allCoreTracks = [...coreTracks];
  
      if (mode === "strip") return allCoreTracks.slice(0, 3);
      if (mode === "rebuild") return [...allCoreTracks, ...limitedMelodic.slice(0, 1)];
      if (mode === "contrast") return [...allCoreTracks, ...limitedMelodic].slice(0, MAX_ACTIVE_TRACKS);
      if (mode === "densify") return [...allCoreTracks, ...limitedMelodic, ...supportLimited].slice(0, MAX_ACTIVE_TRACKS);
      return [...allCoreTracks, ...limitedMelodic].slice(0, MAX_ACTIVE_TRACKS);
    };
    const targetTracks = addTracksByMode();
    const finalSeed = [
      sectionKey,
      mode,
      motifFamily,
      phraseSlot,
      blockBars,
      glueBars,
      segmentBars,
      Math.round(supportDensityFinal * 100),
      melodicCapFinal,
      targetTracks.join(","),
    ].join(":");
    state.autoComposerArrangementMacroLastSignature = finalSeed;
    const nextRecentSeeds = [...recentSeeds, finalSeed];
    state.autoComposerArrangementMacroRecentSignatures = nextRecentSeeds.slice(-8);
    // Traza anti-repetición: registra esta reescritura como serie temporal para que el
    // auditor pueda medir si la sesión larga repite el arreglo (ver AutoDJCompositionTrace).
    if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordArrangementRewrite === "function") {
      window.AutoDJCompositionTrace.recordArrangementRewrite({
        section: sectionKey,
        mode,
        signature: finalSeed,
        similarHits,
        antiRepeatActive,
        noveltyApplied,
        noveltyDebt: state.autoComposerArrangementMacroNoveltyDebt,
      });
    }
    let patternsChanged = false;
    if (rewriteStartBar > targetStartBar) {
      const bridgeTracks = mode === "strip"
        ? coreTracks
        : [...new Set([...coreTracks, ...supportTracks.slice(0, 1)])];
      bridgeTracks.forEach((trackId) => {
        const hasBridge = arrangementState.clips.some((clip) => {
          if (!clip || isAudioArrangementClip(clip) || String(clip.trackId) !== String(trackId)) return false;
          const start = Number(clip.startBar) || 0;
          const end = start + Math.max(1, Number(clip.durationBars) || 1);
          return start < rewriteStartBar && end > targetStartBar;
        });
        if (hasBridge || !canPlaceAutoDjArrangementClip(trackId, targetStartBar, glueBars, null)) return;
        const anchor = getAutoDjArrangementAnchorClip(trackId, currentBar);
        const sourcePatternId = anchor
          ? Math.max(0, Math.floor(Number(anchor.patternId) || 0))
          : Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackId]) || 0));
        const bridgeClip = createArrangementClip(trackId, sourcePatternId, targetStartBar, glueBars);
        const trackIsDrumLike = isDrumLikeInstrument(trackId, trackId);
        const channelInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
        bridgeClip.instrument = channelInstrument || (trackIsDrumLike ? "" : getDefaultMelodicInstrumentForTrack(trackId));
        bridgeClip.instrumentCategory = inferClipInstrumentCategory(trackId, bridgeClip.instrument);
        arrangementInsertClip(bridgeClip, { notify: false });
        if (commitAutoDjManagedClip(bridgeClip, intensity)) {
          mutations += 1;
        }
      });
    }
    // Límites balanceados para composición continua
    const MAX_CLIPS_PER_CYCLE = 20;
    const MAX_TOTAL_CLIPS = 220;
    const CLEANUP_THRESHOLD = 180;
    const BARS_TO_KEEP_BEHIND = 16;
    let clipsAddedThisCycle = 0;
  
    // Limpieza automática de clips antiguos si hay demasiados
    if (arrangementState.clips.length > CLEANUP_THRESHOLD) {
      const minBarToKeep = Math.max(0, currentBar - BARS_TO_KEEP_BEHIND);
      const clipsBeforeCleanup = arrangementState.clips.length;
  
      // Solo eliminar clips gestionados por Auto DJ que están muy atrás
      const nextClips = arrangementState.clips.filter((clip) => {
        if (!window.esClipReescribiblePorElMotor(clip)) return true; // Mantener clips manuales
        const clipEnd = (clip.startBar || 0) + (clip.durationBars || 1);
        return clipEnd >= minBarToKeep; // Mantener si termina después del límite
      });
  
      const clipsRemoved = clipsBeforeCleanup - nextClips.length;
      if (clipsRemoved > 0) {
        arrangementReplaceClips(nextClips, { notify: false });
        autoDjLog(` Limpieza: eliminados ${clipsRemoved} clips antiguos`);
        notifyArrangementClipMutation({ trackId: null, rebuildSpatialIndex: true });
      }
    }
  
    targetTracks.forEach((trackId, trackIdx) => {
      for (let startBar = rewriteStartBar; startBar < targetEndBar; startBar += segmentBars) {
        // Verificar límites antes de añadir más clips
        if (clipsAddedThisCycle >= MAX_CLIPS_PER_CYCLE) break;
        if (arrangementState.clips.length >= MAX_TOTAL_CLIPS) break;
  
        if (!canPlaceAutoDjArrangementClip(trackId, startBar, segmentBars, null)) continue;
        const anchor = getAutoDjArrangementAnchorClip(trackId, currentBar);
        const sourcePatternId = anchor
          ? Math.max(0, Math.floor(Number(anchor.patternId) || 0))
          : Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackId]) || 0));
        const shouldVariant = mode !== "strip" && (((trackIdx + startBar) % 2 === 0) || tiradaDelCompas() < variantChance);
        const patternId = shouldVariant
          ? buildAutoDjArrangementPatternVariant(trackId, sourcePatternId, intensity)
          : sourcePatternId;
        if (patternId !== sourcePatternId) patternsChanged = true;
        const clip = createArrangementClip(trackId, patternId, startBar, segmentBars);
        const trackIsDrumLike = isDrumLikeInstrument(trackId, trackId);
        const channelInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
        clip.instrument = channelInstrument || (trackIsDrumLike ? "" : getDefaultMelodicInstrumentForTrack(trackId));
        clip.instrumentCategory = inferClipInstrumentCategory(trackId, clip.instrument);
        arrangementInsertClip(clip, { notify: false });
        if (commitAutoDjManagedClip(clip, intensity)) {
          mutations += 1;
          clipsAddedThisCycle += 1;
        }
      }
    });
  
    if (mutations <= 0) return 0;
    notifyArrangementClipMutation({ trackId: null, rebuildSpatialIndex: true });
    syncArrangementTrackInstrumentState();
    updateArrangementUI();
    saveArrangementToStorage();
    if (patternsChanged) savePatternBankToStorage();
    return mutations;
  }

  window.applyAutoDjArrangementMacroRewrite = applyAutoDjArrangementMacroRewrite;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjArrangementMacroRewrite cargado');
})();
