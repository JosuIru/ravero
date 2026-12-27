/**
 * AUTO-COMPOSER — Genre Hook (Fase 1) · app.js:26801
 * Genera/evoluciona motivos melodicos de hook por genero/familia/slot y los escribe en clipNotes.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 9 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-genre-hook') : Math.random());

  const VERSE_STEPS = [0, 2, 4, 6, 8, 10, 12, 14];
  const CHORUS_STEPS = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14];
  const DROP_STEPS = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];

  function applyAutoComposerGenreHook(genreKey, arrangementCtx, intensity, isPhraseBoundary, options = {}) {
    if (!isPhraseBoundary) return 0;

    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const CADENCE_GENRES = window.AUTO_COMPOSER_CHORUS_CADENCE_GENRES || new Set();
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getMotifStore = window.getAutoComposerSectionMotifStore || (() => ({}));
    const getMotifFamilyKey = window.getAutoComposerMotifFamilyKey || (() => 'A');
    const pickArchivedMotif = window.pickAutoComposerArchivedMotif || (() => null);
    const archiveMotif = window.archiveAutoComposerMotif || (() => {});
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 4, 5, 7, 9, 11]);
    const buildGenreHookNotes = window.buildAutoComposerGenreHookNotes || (() => []);
    const mutateHookMotif = window.mutateAutoComposerHookMotif || ((notes) => [...notes]);
    const buildHookRhythm = window.buildAutoComposerHookRhythm || (() => [1, 0, 1, 0]);
    // FIRMA VIVA, NO PEGAJOSA (2026-09-09): antes se leía state.clipNotesSource a pelo y
    // esa marca no la borraba nadie — un solo compás de phrase-renderer y el hook cedía el
    // paso para siempre, incluso sobre buffers que ya había reescrito phrase-composer.
    // AutoriaMelodica.esEstructural() responde por el buffer VIVO. Knob: FIRMA_MELODICA_CADUCA=false.
    const leadFirmadoPorElPlan = (window.FIRMA_MELODICA_CADUCA !== false && window.AutoriaMelodica)
      ? window.AutoriaMelodica.esEstructural()
      : state.clipNotesSource === 'phrase-renderer';
    const structuredLead = leadFirmadoPorElPlan
      || (typeof window.isPhrasePlanRenderingActive === 'function' && window.isPhrasePlanRenderingActive('lead'));
    const deriveHookFromPlan = window.getAutoComposerHookFromPlan || (() => null);

    if (!CADENCE_GENRES.has(genreKey)) return 0;
    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) {
      state.clipNotes = Array.from({ length: STEPS }, () => null);
    }
    const sectionName = arrangementCtx?.section?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);
    const allowed = sectionKey === 'verse' || sectionKey === 'chorus' || sectionKey === 'drop' || String(sectionName).toLowerCase().includes('pre-chorus');
    if (!allowed) return 0;

    const targetSteps = sectionKey === 'chorus'
      ? CHORUS_STEPS
      : (sectionKey === 'drop' ? DROP_STEPS : VERSE_STEPS);
    const motifStore = getMotifStore();
    const songForm = VALID_SONG_FORMS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : 'auto';
    const motifFamilyKey = getMotifFamilyKey(songForm, sectionKey, sectionName);
    const phraseSlotRaw = String(options.phraseSlot || 'A').toUpperCase();
    const phraseSlot = ['A', 'B', 'C', 'D'].includes(phraseSlotRaw) ? phraseSlotRaw : 'A';
    const phraseIndex = Math.max(0, Number(options.phraseIndex) || 0);
    const motifVariant = phraseSlot === 'A'
      ? 'A'
      : (phraseSlot === 'B'
        ? 'B'
        : (phraseSlot === 'C'
          ? "A'"
          : "B'"));
    const motifVariantSeed = phraseSlot === 'D' && phraseIndex % 2 === 1 ? "A'" : motifVariant;
    const recallFamily = options.recallActive ? String(options.recallFamily || '') : '';
    const recallTranspose = Math.max(-7, Math.min(7, Math.round(Number(options.recallTranspose) || 0)));
    const motifKey = `${genreKey}:family:${motifFamilyKey}:slot:${motifVariantSeed}`;
    const motifArchiveKey = `${genreKey}:family:${motifFamilyKey}`;
    let motif = motifStore[motifKey] || null;
    const recallMotifKey = recallFamily ? `${genreKey}:family:${recallFamily}:slot:A` : '';
    if (!motif && recallMotifKey && motifStore[recallMotifKey]) {
      motif = motifStore[recallMotifKey];
    }
    const motifKeyPrimary = `${genreKey}:family:${motifFamilyKey}:slot:A`;
    if (!motif && motifVariant !== 'A' && motifStore[motifKeyPrimary]) {
      motif = motifStore[motifKeyPrimary];
    }
    if (!motif && motifVariantSeed !== "A'" && motifStore[`${genreKey}:family:${motifFamilyKey}:slot:A'`]) {
      motif = motifStore[`${genreKey}:family:${motifFamilyKey}:slot:A'`];
    }
    if (!motif && motifVariantSeed !== "B'" && motifStore[`${genreKey}:family:${motifFamilyKey}:slot:B'`]) {
      motif = motifStore[`${genreKey}:family:${motifFamilyKey}:slot:B'`];
    }
    if (!motif && isPhraseBoundary) {
      const archived = pickArchivedMotif(motifArchiveKey, { sectionKey });
      if (archived && Array.isArray(archived.notes) && archived.notes.length >= 4) {
        motif = {
          notes: [...archived.notes],
          rhythms: archived.rhythm ? { [sectionKey]: [...archived.rhythm] } : {},
          rhythm: archived.rhythm ? [...archived.rhythm] : null,
          root: Math.max(28, Math.min(72, Math.round(Number(state.autoComposerPhraseRoot) || 48))),
          family: motifFamilyKey,
          slot: motifVariantSeed,
          updatedAtCycle: Number(state.autoComposerCycleCounter) || 0,
        };
        motifStore[motifKey] = motif;
      }
    }
    const motifRhythms = motif && typeof motif === 'object' && motif.rhythms && typeof motif.rhythms === 'object'
      ? motif.rhythms
      : {};
    const cachedSectionRhythm = Array.isArray(motifRhythms[sectionKey])
      ? motifRhythms[sectionKey]
      : (Array.isArray(motif?.rhythm) ? motif.rhythm : null);

    const noveltyBonus = clamp(Number(state.autoComposerMelodyNovelty) || 0.45, 0, 1) * 0.25;
    const needRefreshHook = state.autoComposerHookGenre !== genreKey
      || !Array.isArray(state.autoComposerHookNotes)
      || state.autoComposerHookNotes.length < 4
      || (Number(state.autoComposerHookBarsLeft) || 0) <= 0
      || arrangementCtx?.isSectionStart
      // Regeneración espontánea BAJADA (0.35→0.22): el hook persiste y VUELVE más
      // en vez de inventar uno nuevo cada frase.
      || tiradaDelCompas() < (0.22 + noveltyBonus + clamp(Number(intensity) || 0, 0, 1) * 0.15 + (phraseSlot === 'A' ? 0 : 0.12));
    if (needRefreshHook) {
      const root = Math.max(28, Math.min(72, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
      const scale = buildScaleSteps(state.autoComposerScale);
      const activePlan = typeof window.getAutoComposerPhrasePlan === 'function'
        ? window.getAutoComposerPhrasePlan('lead')
        : null;
      const derivedPlanHook = structuredLead && activePlan
        ? deriveHookFromPlan(activePlan, scale, {
          length: Math.min(8, targetSteps.length),
          patternBias: phraseSlot,
        })
        : null;
      const recallSeedActive = Boolean(options.recallActive && arrangementCtx?.isSectionStart && motif && Array.isArray(motif.notes) && motif.notes.length >= 4 && tiradaDelCompas() < 0.3);
      const shouldEvolveExisting = Boolean(motif && Array.isArray(motif.notes) && motif.notes.length >= 4)
        && tiradaDelCompas() < (0.15 - noveltyBonus + clamp(Number(intensity) || 0, 0, 1) * 0.1);
      let nextNotes = derivedPlanHook?.notes?.length >= 4
        ? [...derivedPlanHook.notes]
        : (shouldEvolveExisting
          ? mutateHookMotif(motif.notes, scale, root, clamp(Number(intensity) || 0, 0, 1), sectionKey)
          : buildGenreHookNotes(genreKey, root, scale));
      if (recallSeedActive) {
        nextNotes = [...motif.notes];
        state.autoComposerThemeRecallLastUsed = recallFamily || motifFamilyKey;
      }
      const hookRepeatKey = `${genreKey}:hook:${motifFamilyKey}:${phraseSlot}`;
      if (!state.autoComposerHookRepeatMemory || typeof state.autoComposerHookRepeatMemory !== 'object') {
        state.autoComposerHookRepeatMemory = {};
      }
      const hookRepeatCount = Math.max(1, (Number(state.autoComposerHookRepeatMemory[hookRepeatKey]) || 0) + 1);
      state.autoComposerHookRepeatMemory[hookRepeatKey] = hookRepeatCount;
      if (phraseSlot === 'A' && Array.isArray(motifStore[motifKeyPrimary]?.notes) && motifStore[motifKeyPrimary].notes.length >= 4) {
        // Mantener el hook PRIMARIO verbatim SUBIDO (base 0.38→0.55, decaimiento y
        // peso de novelty suavizados): cuando vuelve el slot A, el gancho se
        // reconoce más a menudo en vez de mutar siempre.
        const keepPrimaryChance = clamp(
          0.55
          - Math.max(0, hookRepeatCount - 1) * 0.12
          - clamp(Number(state.autoComposerMelodyNovelty) || 0.45, 0, 1) * 0.40
          + clamp(Number(state.autoComposerStability) || 0.72, 0, 1) * 0.04,
          0.08,
          0.62,
        );
        if (tiradaDelCompas() < keepPrimaryChance) {
          nextNotes = [...motifStore[motifKeyPrimary].notes];
        } else {
          nextNotes = mutateHookMotif(
            motifStore[motifKeyPrimary].notes,
            scale,
            root,
            clamp((Number(intensity) || 0.55) + 0.08, 0, 1),
            sectionKey,
          );
        }
      }
      if ((motifVariantSeed === "A'" || motifVariantSeed === "B'") && Array.isArray(motifStore[motifKeyPrimary]?.notes)) {
        const baseNotes = motifVariantSeed === "A'"
          ? motifStore[motifKeyPrimary].notes
          : (motifStore[`${genreKey}:family:${motifFamilyKey}:slot:B`]?.notes || motifStore[motifKeyPrimary].notes);
        if (Array.isArray(baseNotes) && baseNotes.length >= 4) {
          nextNotes = mutateHookMotif(baseNotes, scale, root, clamp(Number(intensity) || 0, 0, 1) * 0.9, sectionKey);
        }
      }
      const nextRhythm = Array.isArray(derivedPlanHook?.rhythm) && derivedPlanHook.rhythm.length > 0
        ? derivedPlanHook.rhythm
            .slice(0, targetSteps.length)
            .map((slot, idx) => slot && Number.isFinite(slot.step) ? 1 : (idx % 2 === 0 ? 1 : 0))
        : (shouldEvolveExisting && Array.isArray(cachedSectionRhythm)
          ? [...cachedSectionRhythm]
          : buildHookRhythm(
            sectionKey,
            targetSteps.length,
            clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1),
            clamp(Number(intensity) || 0, 0, 1),
          ));
      if (shouldEvolveExisting && nextRhythm.length > 0 && tiradaDelCompas() < (0.2 + clamp(Number(intensity) || 0, 0, 1) * 0.2)) {
        const flipIdx = Math.floor(tiradaDelCompas() * nextRhythm.length);
        nextRhythm[flipIdx] = nextRhythm[flipIdx] ? 0 : 1;
        if (!nextRhythm.some((value) => value === 1)) nextRhythm[0] = 1;
      }
      motif = {
        notes: nextNotes,
        rhythms: { ...motifRhythms, [sectionKey]: nextRhythm },
        rhythm: nextRhythm,
        root,
        family: motifFamilyKey,
        slot: motifVariantSeed,
        updatedAtCycle: Number(state.autoComposerCycleCounter) || 0,
      };
      motifStore[motifKey] = motif;
      archiveMotif(motifArchiveKey, motif, {
        family: motifFamilyKey,
        slot: motifVariantSeed,
        sectionKey,
        score: 0.46 + clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1) * 0.34,
      });
      state.autoComposerHookNotes = nextNotes;
      state.autoComposerHookGenre = genreKey;
      state.autoComposerHookBarsLeft = 8;
    }

    const hook = Array.isArray(motif?.notes) && motif.notes.length >= 4
      ? motif.notes
      : state.autoComposerHookNotes;
    if (!Array.isArray(hook) || hook.length < 4) return 0;
    const barsLeft = Math.max(1, Number(arrangementCtx?.barsLeftInSection) || 1);
    const hookAmount = clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1);
    const densityMul = barsLeft <= 2 ? 1.15 : 1;
    const writeChance = clamp((0.34 + hookAmount * 0.5 + (Number(intensity) || 0) * 0.24) * densityMul, 0.2, 0.98);
    const motifSectionRhythm = motif && typeof motif === 'object' && motif.rhythms && Array.isArray(motif.rhythms[sectionKey])
      ? motif.rhythms[sectionKey]
      : (Array.isArray(motif?.rhythm) ? motif.rhythm : null);
    const rhythmPattern = Array.isArray(motifSectionRhythm) && motifSectionRhythm.length === targetSteps.length
      ? motifSectionRhythm
      : buildHookRhythm(sectionKey, targetSteps.length, hookAmount, clamp(Number(intensity) || 0, 0, 1));

    const writableSteps = structuredLead
      ? targetSteps.filter((step) => state.clipNotes[step] && Number.isFinite(Number(state.clipNotes[step]?.midi)))
      : targetSteps;
    if (!writableSteps.length) return 0;

    let wrote = 0;
    writableSteps.forEach((step, idx) => {
      const isRhythmOn = Number(rhythmPattern[idx % rhythmPattern.length]) === 1;
      if (!isRhythmOn) return;
      if (tiradaDelCompas() > writeChance) return;
      let note = Number(hook[idx % hook.length]) || 48;
      if (options.recallActive && recallTranspose !== 0) {
        note = Math.max(24, Math.min(96, Math.round(note + recallTranspose)));
      }
      const chordNotes = state.chordMode !== 'off' && typeof window.getRootNoteSet === 'function'
        ? window.getRootNoteSet(note)
        : [note];
      const noteDuration = 0.6 + tiradaDelCompas() * 0.5;
      const noteVelocity = 0.7 + tiradaDelCompas() * 0.25;
      const currentEntry = state.clipNotes[step];
      if (structuredLead && currentEntry && Number.isFinite(Number(currentEntry.midi))) {
        // FUSIÓN hook+lead: el hook REFUERZA al lead (comparten clip), no suena aparte.
        // Antes apilaba la nota del hook MÁS su propio acorde (getRootNoteSet) sobre las
        // notas del lead → clusters de 4 voces descoordinadas que chocaban = "embarrado /
        // no casan". Ahora el hook solo añade SU nota como 2ª voz (sin su acorde), con tope
        // de 3 voces, y se DESCARTA si forma un semitono con el lead (2ªm/7ªM apiladas, las
        // más ásperas) → deja el lead limpio en ese step.
        const leadMidi = Number(currentEntry.midi);
        const notasLead = Array.isArray(currentEntry.notes) && currentEntry.notes.length
          ? currentEntry.notes.filter(Number.isFinite)
          : [leadMidi];
        // Forma semitono con CUALQUIER voz del lead (no solo la fundamental): apilar una
        // 2ªm/7ªM contra una nota interna del acorde del lead suena igual de áspero.
        const formaSemitono = notasLead.some((voz) => {
          const intervaloReducido = Math.abs(note - voz) % 12;
          return intervaloReducido === 1 || intervaloReducido === 11;
        });
        const notasFusionadas = formaSemitono
          ? notasLead.slice(0, 3)
          : Array.from(new Set([...notasLead, note])).slice(0, 3);
        state.clipNotes[step] = {
          ...currentEntry,
          notes: notasFusionadas.length > 1 ? notasFusionadas : undefined,
          duration: Math.max(Number(currentEntry.duration) || 0.6, noteDuration),
          velocity: Math.max(Number(currentEntry.velocity) || 0.7, noteVelocity),
        };
      } else {
        state.clipNotes[step] = {
          midi: note,
          duration: noteDuration,
          velocity: noteVelocity,
          notes: chordNotes.length > 1 ? chordNotes : undefined,
        };
      }
      wrote += 1;
    });
    if (wrote > 0) {
      state.clipEnabled = true;
      state.autoComposerLastMidi = hook[(targetSteps.length - 1) % hook.length];
      if (typeof window.refreshClipButtons === 'function') window.refreshClipButtons();
      if (typeof window.updateClipStatus === 'function') window.updateClipStatus();
      if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
      // UNIFICACIÓN (fase 4): el barrido unificado rellena los clips melódicos vacíos
      // (el legacy syncMelodicClipsWithClipNotes fue retirado).
      if (typeof window.refreshAutoDjMelodicClipsUnified === 'function') window.refreshAutoDjMelodicClipsUnified();
      archiveMotif(motifArchiveKey, motif || { notes: hook, rhythm: rhythmPattern }, {
        family: motifFamilyKey,
        slot: motifVariantSeed,
        sectionKey,
        score: 0.52 + clamp(Number(wrote) / Math.max(1, targetSteps.length), 0, 1) * 0.3,
      });
      return 1;
    }
    return 0;
  }

  window.applyAutoComposerGenreHook = applyAutoComposerGenreHook;
  console.log('[AutoComposer.ApplyGenreHook] Modulo cargado');
})();
