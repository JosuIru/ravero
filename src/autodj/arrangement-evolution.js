/**
 * AUTO-MIGRATED: applyAutoDjArrangementEvolution (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('arrangement-evolution') : Math.random());

  function applyAutoDjArrangementEvolution(options = {}) {
    if (!state.autoComposerEnabled || !state.playing) return 0;
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;
    // Continuar evolucionando mientras el Auto DJ esté activo
    // Sin límite artificial de clips para permitir composiciones largas
  
    if (!arrangementState.enabled) toggleArrangementMode(true);
    const songwriterMode = state.autoComposerSongwriterMode !== false;
    const forceMinimal = Boolean(options.forceMinimal);
    const isPhraseBoundary = Boolean(options.isPhraseBoundary);
    const startupWarmupActive = Boolean(options.startupWarmupActive);
    const mobileRecoveryMode = Boolean(options.mobileRecoveryMode);
    const effectiveStableSoundLock = Boolean(options.effectiveStableSoundLock);
    const continuousMode = options.continuous !== false;
    const cycleCounter = Math.max(0, Math.floor(Number(state.autoComposerCycleCounter) || 0));
    const nonPhraseCadence = mobileRecoveryMode ? 6 : (effectiveStableSoundLock ? 5 : 2);
    const allowNonPhrasePass = continuousMode && !startupWarmupActive && !mobileRecoveryMode && !effectiveStableSoundLock
      && nonPhraseCadence > 0 && (cycleCounter % nonPhraseCadence === 0);
    if (!forceMinimal && !isPhraseBoundary && !allowNonPhrasePass) return 0;
    if (!forceMinimal && (mobileRecoveryMode || effectiveStableSoundLock) && !isPhraseBoundary) return 0;
  
    // Siempre mantener clips adelante del playhead para composición continua
    const seedHorizonBars = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS) + 8;
    ensureAutoDjArrangementSeed({ bars: Math.max(seedHorizonBars, Number(state.autoComposerBars) || 8) });
  
    const barsPerCycle = Math.max(1, Math.min(16, Math.round(Number(state.autoComposerBars) || 4)));
    let clipBars = barsPerCycle >= 8 ? 4 : 2;
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const loopEnabled = Boolean(arrangementState.loopEnabled);
    const loopStart = Math.max(0, Number(arrangementState.loopStart) || 0);
    const loopEnd = Math.max(loopStart + 1, Number(arrangementState.loopEnd) || arrangementState.length || 64);
    const loopSpan = Math.max(1, loopEnd - loopStart);
    let targetStartBar = currentBar + clipBars;
    if (songwriterMode) {
      // Calcular último clip end bar usando cache cuando sea posible
      // Para "todos los tracks", usar el máximo de todos los tracks conocidos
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
          const clipStart = Math.max(0, Number(clip.startBar) || 0);
          const clipDur = Math.max(1, Number(clip.durationBars) || 1);
          return Math.max(maxEnd, clipStart + clipDur);
        }, 0);
      }
      targetStartBar = Math.max(targetStartBar, lastClipEndBar);
      // FIX: clamp al horizonte cercano para evitar que todos los clips nuevos
      // se generen decenas/cientos de bars adelante del playhead. Antes, con
      // lastClipEndBar=168 y currentBar=3, todos los guitar_lead acumulaban
      // en startBar=168 y el usuario oía silencio hasta el bar 168.
      const maxHorizonBars = 16;
      if (targetStartBar > currentBar + maxHorizonBars) {
        targetStartBar = currentBar + clipBars;
      }
      if (loopEnabled) {
        setArrangementLoop(loopStart, loopEnd, false);
      }
    } else if (loopEnabled) {
      while (targetStartBar >= loopEnd) targetStartBar -= loopSpan;
      if (targetStartBar < loopStart) targetStartBar = loopStart;
    }
    if (targetStartBar + clipBars > arrangementState.length) {
      setArrangementLength(Math.min(ARRANGEMENT_MAX_BARS, targetStartBar + clipBars + barsPerCycle));
    }
  
    const targetArrangementCtx = getArrangementContextForStep(Math.max(0, targetStartBar) * STEPS);
    const targetSectionName = String(targetArrangementCtx?.section?.name || "loop").toLowerCase();
    const targetSectionKey = getAutoComposerSectionKey(targetSectionName);
    const isSparseSection = targetSectionKey === "intro" || targetSectionKey === "break" || targetSectionKey === "outro";
    const isDenseSection = targetSectionKey === "drop" || targetSectionKey === "chorus";
    const isBuildSection = targetSectionKey === "build";
    if (songwriterMode) {
      if (isSparseSection) clipBars = Math.max(2, clipBars);
      if (isDenseSection) clipBars = Math.max(2, Math.min(clipBars, 2));
    }
  
    const availableTracks = (Array.isArray(arrangementState.tracks) ? arrangementState.tracks : [])
      .map((track) => String(track?.id || "").trim())
      .filter((trackId) => Boolean(trackId) && Array.isArray(state.patternBank?.[trackId]));
    if (availableTracks.length === 0) return 0;
  
    // Categorizar tracks: drums, bass, y melódicos
    // "perc" va con los DRUMS (no melódico): el blueprint de techno/industrial/minimal
    // declara perc como percusión, y macro-rewrite ya lo trata como coreTrack. Antes caía
    // en melodicKeywords → se le asignaba un instrumento 'lead' afinado y la percusión
    // sonaba como un synth lead.
    const drumOrder = ["kick", "snare", "hihat", "clap", "perc"];
    const bassOrder = ["bass"];
    // FIX: "guitar" faltaba → guitar_rhythm/guitar_lead nunca entraban al pool
    // de evolution → solo se creaba 1 clip inicial y tras pasar el playhead se
    // quedaban en silencio (rock sin guitarras).
    const melodicKeywords = ["synth", "lead", "pad", "keys", "melody", "chord", "inst_track", "strings", "brass", "guitar"];
    const melodicTracks = availableTracks.filter((id) =>
      !drumOrder.includes(id) && !bassOrder.includes(id) &&
      melodicKeywords.some((kw) => id.toLowerCase().includes(kw))
    );
  
    // Tracks base: TODOS los drums + bass para sonido completo estilo Suno
    const drumTracks = drumOrder.filter((trackId) => availableTracks.includes(trackId));
    const bassTracks = bassOrder.filter((trackId) => availableTracks.includes(trackId));
    const coreTracks = [...drumTracks, ...bassTracks];
  
    // Pool completo: todos los drums + bass + tracks melódicos
    let trackPool = coreTracks.length > 0 ? coreTracks : availableTracks.slice(0, 5);
  
    // Añadir tracks melódicos según la sección (más en chorus/drop, menos en intro)
    const maxMelodicForSection = isSparseSection ? 1 : (isDenseSection ? 3 : 2);
    if (melodicTracks.length > 0) {
      trackPool = [...trackPool, ...melodicTracks.slice(0, maxMelodicForSection)];
    }
  
    if (songwriterMode && trackPool.length > 0) {
      // Orquestación dinámica por sección - más completa
      const sparseOrder = ["kick", "hihat", "bass"];
      const normalOrder = ["kick", "snare", "hihat", "clap", "bass", ...melodicTracks.slice(0, 2)].filter(Boolean);
      const denseOrder = ["kick", "snare", "hihat", "clap", "bass", ...melodicTracks.slice(0, 3)].filter(Boolean);
      const buildOrder = ["kick", "snare", "hihat", "clap", "bass", ...melodicTracks.slice(0, 2)].filter(Boolean);
      const sectionOrder = isSparseSection ? sparseOrder : (isDenseSection ? denseOrder : (isBuildSection ? buildOrder : normalOrder));
      const sectionTracks = sectionOrder.filter((trackId) => availableTracks.includes(trackId));
      trackPool = sectionTracks.length > 0 ? sectionTracks : trackPool;
    }
    const intensity = clamp(Number(state.autoComposerIntensity) || 0.55, 0, 1);
    // Budget más generoso para permitir más variación
    const baseBudget = forceMinimal ? 2 : Math.max(2, Math.min(4, Math.round(2 + intensity * 2)));
    const editsBudget = isPhraseBoundary ? baseBudget : Math.max(1, Math.floor(baseBudget / 2));
  
    let clipMutations = 0;
    let patternsChanged = false;
    for (let i = 0; i < editsBudget; i += 1) {
      const trackId = trackPool[(Number(state.autoComposerCycleCounter) + i) % trackPool.length];
      const overlappingClip = arrangementState.clips.find((clip) =>
        clip
        && String(clip.trackId) === String(trackId)
        && !isAudioArrangementClip(clip)
        && targetStartBar >= (Number(clip.startBar) || 0)
        && targetStartBar < ((Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1))
      ) || null;
  
      if (overlappingClip) {
        if (forceMinimal) continue;
        const overlapMutationChance = isSparseSection
          ? (0.28 + intensity * 0.16)
          : (isDenseSection ? (0.52 + intensity * 0.26) : (0.46 + intensity * 0.24));
        if (tiradaDelCompas() < overlapMutationChance) {
          const sourcePatternId = Math.max(0, Math.floor(Number(overlappingClip.patternId) || 0));
          const nextPatternId = buildAutoDjArrangementPatternVariant(trackId, sourcePatternId, intensity);
          if (nextPatternId !== sourcePatternId) {
            const previousPatternId = overlappingClip.patternId;
            overlappingClip.patternId = nextPatternId;
            overlappingClip.modifiedAt = Date.now();
            updateClipInIndex(overlappingClip);
            if (ensureAutoDjManagedClipAudibility(overlappingClip, intensity)) {
              clipMutations += 1;
              patternsChanged = true;
            } else {
              overlappingClip.patternId = previousPatternId;
              ensureAutoDjManagedClipAudibility(overlappingClip, intensity);
            }
          }
        }
        continue;
      }
  
      const sourceClip = getAutoDjArrangementAnchorClip(trackId, currentBar);
      const sourcePatternId = sourceClip
        ? Math.max(0, Math.floor(Number(sourceClip.patternId) || 0))
        : Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackId]) || 0));
      let patternId = sourcePatternId;
      const variantChance = isSparseSection
        ? (0.18 + intensity * 0.18)
        : (isDenseSection ? (0.36 + intensity * 0.34) : (0.3 + intensity * 0.32));
      if (!forceMinimal && tiradaDelCompas() < variantChance) {
        const variantPatternId = buildAutoDjArrangementPatternVariant(trackId, sourcePatternId, intensity);
        if (variantPatternId !== sourcePatternId) {
          patternId = variantPatternId;
          patternsChanged = true;
        }
      }
      if (!canPlaceAutoDjArrangementClip(trackId, targetStartBar, clipBars, null)) continue;
  
      const clip = createArrangementClip(trackId, patternId, targetStartBar, clipBars);
      const trackIsDrumLike = isDrumLikeInstrument(trackId, trackId);
      const channelInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
      clip.instrument = channelInstrument || (trackIsDrumLike ? "" : getDefaultMelodicInstrumentForTrack(trackId));
      clip.instrumentCategory = inferClipInstrumentCategory(trackId, clip.instrument);
      arrangementInsertClip(clip, { notify: false });
      if (commitAutoDjManagedClip(clip, intensity)) {
        clipMutations += 1;
      }
    }
  
    if (!clipMutations) return 0;
  
    notifyArrangementClipMutation({ trackId: null });
    syncArrangementTrackInstrumentState();
    updateArrangementUI();
    saveArrangementToStorage();
    if (patternsChanged) savePatternBankToStorage();
    return clipMutations;
  }

  window.applyAutoDjArrangementEvolution = applyAutoDjArrangementEvolution;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjArrangementEvolution cargado');
})();
