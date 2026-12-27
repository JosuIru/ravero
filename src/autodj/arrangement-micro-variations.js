/**
 * AUTO-MIGRATED: applyAutoDjArrangementMicroVariations (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('arrangement-micro-variations') : Math.random());

  function applyAutoDjArrangementMicroVariations(options = {}) {
    if (!state.autoComposerEnabled || !state.playing) return 0;
    if (!arrangementState || !Array.isArray(arrangementState.clips) || !arrangementState.enabled) return 0;
    // Continuar variando para composición dinámica estilo Suno
    if (Boolean(options.startupWarmupActive) || Boolean(options.mobileRecoveryMode) || Boolean(options.effectiveStableSoundLock)) return 0;
  
    const isPhraseBoundary = Boolean(options.isPhraseBoundary);
    const intensity = clamp(Number(options.intensity) || Number(state.autoComposerIntensity) || 0.55, 0, 1);
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const windowStart = Math.max(0, currentBar + 1);
    const windowSpan = Math.max(4, Math.round(Number(state.autoComposerBars) || 8));
    const windowEnd = windowStart + windowSpan;
    // WRAP DEL LOOP (mismo patrón que run-bar-maintenance): con loop activo, en los
    // últimos compases del ciclo la ventana [windowStart, windowEnd) cruza loopEnd y
    // los clips que están a punto de sonar tras el wrap (inicio del loop) quedaban
    // FUERA del filtro → el arranque del loop nunca recibía micro-variación justo
    // antes de sonar.
    const loopStartForWindow = Math.max(0, Number(arrangementState.loopStart) || 0);
    const loopEndForWindow = Number(arrangementState.loopEnd) || 0;
    const loopActivoForWindow = Boolean(arrangementState.loopEnabled) && loopEndForWindow > loopStartForWindow;
    const sectionKey = getAutoComposerSectionKey(options.sectionName || getArrangementForStep(state.playbackStepCounter)?.name || "loop");
    const sparseSection = sectionKey === "intro" || sectionKey === "break" || sectionKey === "outro";

    const candidates = arrangementState.clips
      .filter((clip) => {
        if (!clip || isAudioArrangementClip(clip) || clip.locked) return false;
        const start = Number(clip.startBar) || 0;
        const dur = Math.max(1, Number(clip.durationBars) || 1);
        const end = start + dur;
        const overlaps = (ws, we) => start < we && end > ws;
        if (!loopActivoForWindow || windowEnd <= loopEndForWindow) return overlaps(windowStart, windowEnd);
        // La ventana cruza el fin del loop: tramo final + tramo envuelto al inicio.
        return overlaps(windowStart, loopEndForWindow)
          || overlaps(loopStartForWindow, loopStartForWindow + (windowEnd - loopEndForWindow));
      })
      .sort((a, b) => (Number(a.startBar) || 0) - (Number(b.startBar) || 0));
    if (!candidates.length) return 0;
  
    let mutations = 0;
    let patternsChanged = false;
    // Budget generoso para más variación musical
    const baseBudget = isPhraseBoundary ? 3 : 2;
    const budget = Math.max(1, Math.min(4, baseBudget + Math.round(intensity)));
    const cycleCounter = Math.max(0, Math.floor(Number(state.autoComposerCycleCounter) || 0));
    const now = Date.now();
    // Mayor probabilidad de variantes para composición más dinámica
    const variantChance = clamp((sparseSection ? 0.2 : 0.3) + intensity * 0.25, 0.15, 0.55);
    const splitChance = isPhraseBoundary ? clamp(0.15 + intensity * 0.15, 0.1, 0.35) : 0.05;
  
    for (let i = 0; i < budget; i += 1) {
      const clip = candidates[(cycleCounter + i * 2) % candidates.length];
      if (!clip) continue;
      const modifiedAt = Number(clip.modifiedAt) || 0;
      if (now - modifiedAt < 2500) continue;
  
      const trackId = String(clip.trackId || "").trim();
      if (!trackId || !Array.isArray(state.patternBank?.[trackId])) continue;
      const sourcePatternId = Math.max(0, Math.floor(Number(clip.patternId) || 0));
  
      if (splitChance > 0 && tiradaDelCompas() < splitChance && Math.max(1, Number(clip.durationBars) || 1) >= 4) {
        const startBar = Math.max(0, Number(clip.startBar) || 0);
        const totalBars = Math.max(1, Number(clip.durationBars) || 1);
        const firstBars = Math.max(1, Math.floor(totalBars / 2));
        const secondBars = Math.max(1, totalBars - firstBars);
        const secondStartBar = startBar + firstBars;
        if (secondBars >= 1 && canPlaceAutoDjArrangementClip(trackId, secondStartBar, secondBars, clip.id)) {
          const secondPatternId = buildAutoDjArrangementPatternVariant(trackId, sourcePatternId, intensity);
          const originalDuration = clip.durationBars;
          clip.durationBars = firstBars;
          clip.modifiedAt = now;
          updateClipInIndex(clip);
          ensureAutoDjManagedClipAudibility(clip, intensity);
          const nextClip = createArrangementClip(trackId, secondPatternId, secondStartBar, secondBars);
          nextClip.instrument = clip.instrument;
          nextClip.instrumentCategory = clip.instrumentCategory;
          arrangementInsertClip(nextClip, { notify: false });
          if (commitAutoDjManagedClip(nextClip, intensity)) {
            if (secondPatternId !== sourcePatternId) patternsChanged = true;
            mutations += 2;
          } else {
            clip.durationBars = originalDuration;
            updateClipInIndex(clip, startBar, firstBars);
            ensureAutoDjManagedClipAudibility(clip, intensity);
          }
          continue;
        }
      }
  
      if (tiradaDelCompas() < variantChance) {
        const nextPatternId = buildAutoDjArrangementPatternVariant(trackId, sourcePatternId, intensity * 0.92);
        if (nextPatternId !== sourcePatternId) {
          const previousPatternId = clip.patternId;
          clip.patternId = nextPatternId;
          clip.modifiedAt = now;
          updateClipInIndex(clip);
          if (ensureAutoDjManagedClipAudibility(clip, intensity * 0.92)) {
            mutations += 1;
            patternsChanged = true;
          } else {
            clip.patternId = previousPatternId;
            ensureAutoDjManagedClipAudibility(clip, intensity);
          }
        }
      }
    }
  
    const canAddEarCandy = isPhraseBoundary && !sparseSection;
    if (canAddEarCandy) {
      const fillTrackPool = ["clap", "hihat", "snare"].filter((trackId) =>
        Array.isArray(state.patternBank?.[trackId]) && arrangementState.tracks?.some((track) => String(track?.id) === trackId)
      );
      if (fillTrackPool.length > 0) {
        const fillTrack = fillTrackPool[cycleCounter % fillTrackPool.length];
        const candidateBar = Math.max(windowStart + 1, Math.floor((windowStart + 3) / 4) * 4 - 1);
        let fillStartBar = Math.max(windowStart, candidateBar);
        // Con loop activo, un fill colocado en/tras loopEnd no sonaría jamás: envolver.
        if (loopActivoForWindow && fillStartBar >= loopEndForWindow) {
          fillStartBar = loopStartForWindow
            + ((fillStartBar - loopStartForWindow) % (loopEndForWindow - loopStartForWindow));
        }
        if (canPlaceAutoDjArrangementClip(fillTrack, fillStartBar, 1, null)) {
          const basePatternId = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[fillTrack]) || 0));
          const fillPatternId = buildAutoDjArrangementPatternVariant(fillTrack, basePatternId, Math.max(0.45, intensity));
          const fillClip = createArrangementClip(fillTrack, fillPatternId, fillStartBar, 1);
          fillClip.instrument = String(state.channels?.[fillTrack]?.instrument || "").trim();
          fillClip.instrumentCategory = inferClipInstrumentCategory(fillTrack, fillClip.instrument);
          arrangementInsertClip(fillClip, { notify: false });
          if (commitAutoDjManagedClip(fillClip, Math.max(0.45, intensity))) {
            mutations += 1;
            if (fillPatternId !== basePatternId) patternsChanged = true;
          }
        }
      }
    }
  
    if (mutations <= 0) return 0;
    notifyArrangementClipMutation({ trackId: null });
    syncArrangementTrackInstrumentState();
    updateArrangementUI();
    saveArrangementToStorage();
    if (patternsChanged) savePatternBankToStorage();
    return mutations;
  }

  window.applyAutoDjArrangementMicroVariations = applyAutoDjArrangementMicroVariations;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjArrangementMicroVariations cargado');
})();
