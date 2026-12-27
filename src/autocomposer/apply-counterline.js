/**
 * AUTO-COMPOSER — Counterline (Fase 1) · app.js:27849
 * Genera contramelodia (call/response) en steps alternos del clip lead durante chorus/drop/build.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-counterline') : Math.random());

  function applyAutoComposerCounterline(genreKey, arrangementCtx, intensity, isPhraseBoundary, options = {}) {
    if (!isPhraseBoundary) return 0;

    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 4, 5, 7, 9, 11]);
    const getMotifStore = window.getAutoComposerSectionMotifStore || (() => ({}));
    const getMotifFamilyKey = window.getAutoComposerMotifFamilyKey || (() => 'default');
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);
    const deriveCounterlineFromPlan = window.getAutoComposerCounterlineFromPlan || (() => null);

    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) return 0;
    const sectionName = arrangementCtx?.section?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);
    // Counterline gating: antes solo chorus/drop/build. Para generos
    // electronicos hipnoticos (techno/hardtechno/etc) la seccion es casi
    // siempre 'loop' — sin counterline las canciones quedaban sosas y sin
    // voz secundaria. Ahora activamos tambien en loop para electronicos.
    const genre = String(genreKey || '').toLowerCase();
    const isElectronicHypnotic = typeof window.isElectronicGenre === "function" && window.isElectronicGenre(genreKey);
    const grooveCounterGenres = new Set([
      'reggae', 'ska', 'funk', 'soul', 'salsa', 'latin', 'bossanova',
      'celtic', 'balkan', 'balkanbeats', 'gypsyswing', 'arabic', 'indian',
      'rock', 'hardrock', 'blues', 'jazz', 'pop', 'afrobeats', 'reggaeton',
      // Flamenco (07-15 "alma flamenca"): la guitarra se CONTESTA a sí misma en los
      // huecos de la falseta (pregunta-respuesta de tablao, como dos guitarras).
      'flamenco',
      // Fusión (oído 08-26 "que se entiendan mejor los electrónicos y los normales"):
      // sin esto el counterline solo entraba en chorus/drop/build y el groove —
      // donde vive el diálogo del género — quedaba sin pregunta-respuesta.
      'fusion',
    ]);
    const allowedSections = (isElectronicHypnotic || grooveCounterGenres.has(genre))
      ? ['verse', 'chorus', 'drop', 'build', 'groove', 'loop']
      : ['chorus', 'drop', 'build'];
    if (!allowedSections.includes(sectionKey)) return 0;
    const structuredLead = state.clipNotesSource === 'phrase-renderer'
      || (typeof window.isPhrasePlanRenderingActive === 'function' && window.isPhrasePlanRenderingActive('lead'));

    const phraseSlotRaw = String(options.phraseSlot || 'A').toUpperCase();
    const phraseSlot = ['A', 'B', 'C', 'D'].includes(phraseSlotRaw) ? phraseSlotRaw : 'A';
    const barInSection = Math.max(0, Number(arrangementCtx?.barInSection) || 0);
    const isResponse = (barInSection % 2) === 1;
    const slotDegreeShift = phraseSlot === 'B' ? 1 : (phraseSlot === 'C' ? 2 : (phraseSlot === 'D' ? -1 : 0));
    const counterSteps = isResponse
      ? (sectionKey === 'drop' ? [1, 4, 7, 10, 13, 15] : (sectionKey === 'build' ? [2, 5, 8, 11, 14] : [1, 3, 5, 7, 9, 11, 13, 15]))
      : (sectionKey === 'drop' ? [2, 6, 10, 14] : (sectionKey === 'build' ? [3, 7, 11, 15] : [1, 5, 9, 13]));

    const root = Math.max(28, Math.min(72, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
    const scale = buildScaleSteps(state.autoComposerScale);
    const activePlan = structuredLead && typeof window.getAutoComposerPhrasePlan === 'function'
      ? window.getAutoComposerPhrasePlan('lead')
      : null;
    const motifStore = getMotifStore();
    const fallbackFamily = String(options.family || getMotifFamilyKey(state.autoComposerSongForm, sectionKey, sectionName));
    const recallFamily = options.recallActive ? String(options.recallFamily || '') : '';
    const recallTranspose = Math.max(-7, Math.min(7, Math.round(Number(options.recallTranspose) || 0)));
    let family = recallFamily || fallbackFamily;
    let motifKey = `${genreKey}:counter:${family}:${phraseSlot}`;
    let motif = Array.isArray(motifStore[motifKey]) ? motifStore[motifKey] : null;
    if ((!motif || motif.length < counterSteps.length) && recallFamily && recallFamily !== fallbackFamily) {
      family = fallbackFamily;
      motifKey = `${genreKey}:counter:${family}:${phraseSlot}`;
      motif = Array.isArray(motifStore[motifKey]) ? motifStore[motifKey] : null;
    }
    if (!motif || motif.length < counterSteps.length || arrangementCtx?.isSectionStart) {
      const derivedPlanCounter = activePlan
        ? deriveCounterlineFromPlan(activePlan, scale, {
          length: Math.min(8, counterSteps.length),
          patternBias: phraseSlot,
          registerShift: isResponse ? -7 : -5,
        })
        : null;
      if (Array.isArray(derivedPlanCounter?.notes) && derivedPlanCounter.notes.length >= 4) {
        motif = derivedPlanCounter.notes;
      } else {
        const baseDegrees = sectionKey === 'drop' ? [4, 5, 6, 4] : (sectionKey === 'build' ? [2, 3, 4, 5] : [2, 4, 3, 5]);
        motif = baseDegrees.map((degree) => {
          const idx = Math.max(0, Math.min(scale.length - 1, degree + slotDegreeShift));
          // La octava arriba del drop NO en flamenco: empuja la respuesta a la zona
          // cristalina/pianística del banco (la contestación de tablao vive en el mismo
          // registro cantábile que la pregunta).
          const octavaDrop = (sectionKey === 'drop' && genre !== 'flamenco') ? 12 : 0;
          const midi = root + (scale[idx] ?? 0) + octavaDrop;
          return Math.max(24, Math.min(96, Math.round(midi)));
        });
      }
      motifStore[motifKey] = motif;
    }

    const energy = getEnergy01();
    const writeChance = clamp(
      (isResponse ? 0.54 : 0.28)
      + intensity * (isResponse ? 0.24 : 0.18)
      + energy * (isResponse ? 0.2 : 0.14)
      + (sectionKey === 'drop' ? 0.08 : 0),
      isResponse ? 0.35 : 0.16,
      0.95,
    );
    const hookNotes = Array.isArray(state.autoComposerHookNotes) ? state.autoComposerHookNotes : [];
    const responseShift = phraseSlot === 'B' ? 2 : (phraseSlot === 'C' ? -2 : (phraseSlot === 'D' ? 3 : 0));
    const responseMotif = isResponse && hookNotes.length >= 4
      ? counterSteps.map((_, idx) => {
        const source = Number(hookNotes[idx % hookNotes.length]) || root + 7;
        const inversionAxis = root + 12;
        const inverted = inversionAxis - (source - inversionAxis);
        const shifted = inverted + responseShift;
        return Math.max(24, Math.min(96, Math.round(shifted)));
      })
      : null;
    const rhythmicMask = sectionKey === 'drop'
      ? [1, 0.62, 0.9, 0.58]
      : (sectionKey === 'build' ? [0.92, 0.7, 1, 0.76] : [1, 0.52, 0.86, 0.48]);
    const densityBias = isResponse
      ? clamp(0.88 + energy * 0.32 + intensity * 0.2, 0.72, 1.32)
      : clamp(0.74 + energy * 0.22 + intensity * 0.16, 0.56, 1.08);
    const phraseEdgeBoost = Math.max(0, 2 - (Math.max(1, Number(arrangementCtx?.barsLeftInSection) || 1)));
    // ANTIFONÍA: la respuesta va en los HUECOS del lead, no encima de sus notas.
    // Antes el contra-motivo se fundía como acorde sobre la nota del lead
    // ([...chord, counterMidi]) → embarre vertical en vez de diálogo; y en modo
    // estructurado solo escribía DONDE el lead ya sonaba. Con el flag se invierte
    // el criterio: solo steps vacíos → cuando el lead respira, el counterline
    // contesta (una voz, sin engordar acordes). Si el lead no deja huecos, no hay
    // respuesta: un lead denso no necesita más notas.
    const antiphonyMode = true;
    const writableSteps = antiphonyMode
      ? counterSteps.filter((step) => !state.clipNotes[step])
      : (structuredLead
        ? counterSteps.filter((step) => state.clipNotes[step] && typeof state.clipNotes[step] === 'object')
        : counterSteps);
    if (!writableSteps.length) return 0;

    // SNAP A LA ESCALA VIVA: la inversión del hook (inversionAxis − source) + responseShift
    // y el recallTranspose ±7 producían pitches FUERA de escala que se fundían en el acorde
    // del step sin re-cuantizar → nota-ajena sonando dentro del acorde ("disonante").
    // Mismo patrón que snapEscalaViva de celta-idiom; se aplica al pitch FINAL, así que
    // cubre las tres transformaciones a la vez.
    const scaleIntervalsForSnap = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const snapCounterToScale = ((typeof window.quantizeToGenreScale === 'function')
      && Array.isArray(scaleIntervalsForSnap) && scaleIntervalsForSnap.length)
      ? (pitch) => window.quantizeToGenreScale(Math.round(Number(pitch) || 60), root, scaleIntervalsForSnap)
      : (pitch) => Math.round(Number(pitch) || 60);

    let wrote = 0;
    writableSteps.forEach((step, idx) => {
      const mask = rhythmicMask[Math.max(0, step % 4)] || 1;
      const isPhraseEdge = step >= 12;
      const localChance = clamp(
        writeChance * mask * densityBias + (isPhraseEdge ? phraseEdgeBoost * 0.08 : 0),
        isResponse ? 0.18 : 0.12,
        0.97,
      );
      if (tiradaDelCompas() > localChance) return;
      const motifSource = Array.isArray(responseMotif) && responseMotif.length
        ? responseMotif
        : motif;
      let counterMidi = Number(motifSource[idx % motifSource.length]) || root + 12;
      if (options.recallActive && recallTranspose !== 0) {
        counterMidi = Math.max(24, Math.min(96, Math.round(counterMidi + recallTranspose)));
      }
      counterMidi = Math.max(24, Math.min(96, snapCounterToScale(counterMidi)));
      if (antiphonyMode) {
        // Una sola voz, algo más suave que el lead, para que se lea como
        // eco/contestación y no como un segundo lead compitiendo.
        const responseVelocity = clamp(0.58 + energy * 0.2 + (isResponse ? 0.06 : 0), 0.5, 0.86);
        state.clipNotes[step] = {
          midi: counterMidi,
          notes: [counterMidi],
          velocity: responseVelocity,
          duration: isResponse ? 0.72 : 0.6,
          offset: 0,
        };
        wrote += 1;
        return;
      }
      const baseEntry = state.clipNotes[step];
      const baseMidi = Math.max(24, Math.min(96, Math.round(Number(baseEntry?.midi) || counterMidi - 5)));
      const chord = Array.isArray(baseEntry?.notes) && baseEntry.notes.length
        ? baseEntry.notes.filter((value) => Number.isFinite(value)).map((value) => Number(value))
        : [baseMidi];
      const nextNotes = Array.from(new Set([...chord, counterMidi])).slice(0, 3);
      if (structuredLead && baseEntry && typeof baseEntry === 'object') {
        state.clipNotes[step] = {
          ...baseEntry,
          notes: nextNotes,
          velocity: Math.max(0.76, Number(baseEntry.velocity) || 0.9),
          duration: Math.max(0.55, Number(baseEntry.duration) || 0.85),
          offset: Number(baseEntry.offset) || 0,
        };
      } else {
        state.clipNotes[step] = {
          midi: baseMidi,
          notes: nextNotes,
          velocity: Math.max(0.76, Number(baseEntry?.velocity) || 0.9),
          duration: Math.max(0.55, Number(baseEntry?.duration) || 0.85),
          offset: Number(baseEntry?.offset) || 0,
        };
      }
      wrote += 1;
    });

    if (wrote > 0) {
      state.autoComposerLastCounterlineMode = isResponse ? 'resp' : 'call';
      if (recallFamily && family === recallFamily) state.autoComposerThemeRecallLastUsed = recallFamily;
      state.clipEnabled = true;
      if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
      if (typeof window.refreshClipButtons === 'function') window.refreshClipButtons();
      if (typeof window.updateClipStatus === 'function') window.updateClipStatus();
      // Auto-reporte al trace: esta capa muta state.clipNotes (se funde en "ClipNotes"),
      // así que sin esto el auditor de riqueza no la podía contar como capa propia.
      if (window.AutoDJCompositionTrace) {
        window.AutoDJCompositionTrace.recordLayerEvents("Counterline", wrote, { genre: genreKey });
      }
      return 1;
    }
    return 0;
  }

  window.applyAutoComposerCounterline = applyAutoComposerCounterline;
  console.log('[AutoComposer.ApplyCounterline] Modulo cargado');
})();
