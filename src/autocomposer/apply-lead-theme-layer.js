/**
 * AUTO-COMPOSER — Lead Theme Layer (Fase 1) · app.js:27858
 * Inserta variaciones del motivo lead en los steps clave de cada seccion.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 4 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-lead-theme-layer') : Math.random());

  function getLeadRepeatStore() {
    const state = window.state || {};
    if (!state.autoComposerLeadThemeRepeatMemory || typeof state.autoComposerLeadThemeRepeatMemory !== 'object') {
      state.autoComposerLeadThemeRepeatMemory = {};
    }
    return state.autoComposerLeadThemeRepeatMemory;
  }

  function applyAutoComposerLeadThemeLayer(genreKey, arrangementCtx, intensity, isPhraseBoundary, options = {}) {
    if (!isPhraseBoundary) return 0;

    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getMotifFamilyKey = window.getAutoComposerMotifFamilyKey || (() => 'A');
    const getMotifStore = window.getAutoComposerSectionMotifStore || (() => ({}));
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 4, 5, 7, 9, 11]);
    const buildGenreHookNotes = window.buildAutoComposerGenreHookNotes || (() => []);
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);

    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) return 0;
    const sectionName = arrangementCtx?.section?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);
    if (!['verse', 'chorus', 'drop', 'build'].includes(sectionKey)) return 0;
    // Misma firma viva que en apply-genre-hook (ver autoria-melodica.js): la capa de tema
    // solo cede si el buffer que hay AHORA lo escribió el plan.
    const leadFirmadoPorElPlan = (window.FIRMA_MELODICA_CADUCA !== false && window.AutoriaMelodica)
      ? window.AutoriaMelodica.esEstructural()
      : state.clipNotesSource === 'phrase-renderer';
    const structuredLead = leadFirmadoPorElPlan
      || (typeof window.isPhrasePlanRenderingActive === 'function' && window.isPhrasePlanRenderingActive('lead'));

    const phraseSlotRaw = String(options.phraseSlot || 'A').toUpperCase();
    const phraseSlot = ['A', 'B', 'C', 'D'].includes(phraseSlotRaw) ? phraseSlotRaw : 'A';
    const phraseIndex = Math.max(0, Number(options.phraseIndex) || 0);
    const family = String(options.family || getMotifFamilyKey(state.autoComposerSongForm, sectionKey, sectionName) || 'A');
    const motifStore = getMotifStore();
    const repeatStore = getLeadRepeatStore();

    const baseRoot = Math.max(28, Math.min(72, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
    const scale = buildScaleSteps(state.autoComposerScale);
    const hook = Array.isArray(state.autoComposerHookNotes) && state.autoComposerHookNotes.length >= 4
      ? state.autoComposerHookNotes
      : buildGenreHookNotes(genreKey, baseRoot, scale);
    const leadKey = `${genreKey}:lead:${family}:${phraseSlot}`;
    const primaryKey = `${genreKey}:lead:${family}:A`;
    const repeatKey = `${genreKey}:${family}:${sectionKey}:${phraseSlot}`;
    const repeatCount = Math.max(1, (Number(repeatStore[repeatKey]) || 0) + 1);
    repeatStore[repeatKey] = repeatCount;
    state.autoComposerLeadThemeLastKey = leadKey;
    state.autoComposerLeadThemeSlot = phraseSlot;
    state.autoComposerLeadThemeRepeat = repeatCount;
    state.autoComposerLeadThemeSection = sectionKey;
    state.autoComposerLeadThemeFamily = family;

    const sectionSteps = sectionKey === 'chorus'
      ? [0, 4, 8, 12]
      : (sectionKey === 'drop'
        ? [0, 3, 6, 9, 12, 15]
        : (sectionKey === 'build' ? [2, 6, 10, 14] : [1, 5, 9, 13]));
    const energy = getEnergy01();
    const baseChance = sectionKey === 'drop' ? 0.78 : (sectionKey === 'chorus' ? 0.72 : 0.62);
    const writeChance = clamp(baseChance + clamp(Number(intensity) || 0, 0, 1) * 0.2 + energy * 0.14, 0.42, 0.96);
    if (tiradaDelCompas() > writeChance) return 0;

    const sectionTranspose = sectionKey === 'drop' ? 12 : (sectionKey === 'build' ? 5 : 0);
    const slotTranspose = phraseSlot === 'B' ? 2 : (phraseSlot === 'C' ? -2 : (phraseSlot === 'D' ? 5 : 0));
    const variationAmount = clamp(0.08 + (repeatCount - 1) * 0.08 + clamp(Number(intensity) || 0, 0, 1) * 0.16, 0.08, 0.68);
    const mutateJump = variationAmount >= 0.46 ? 2 : 1;
    const makeVariant = (source) => {
      const safe = Array.isArray(source) && source.length ? source : hook;
      return safe.map((note, idx) => {
        const base = Math.max(24, Math.min(96, Math.round(Number(note) || baseRoot)));
        const stepShift = ((idx + phraseIndex) % 2 === 0 ? mutateJump : -mutateJump);
        const degree = scale.reduce((bestIdx, semi, scaleIdx) => {
          const bestSemi = scale[bestIdx] ?? 0;
          const delta = (((base - baseRoot) % 12) + 12) % 12;
          return Math.abs(semi - delta) < Math.abs(bestSemi - delta) ? scaleIdx : bestIdx;
        }, 0);
        const nextDegree = Math.max(0, Math.min(scale.length - 1, degree + (tiradaDelCompas() < variationAmount ? stepShift : 0)));
        const melodic = baseRoot + (scale[nextDegree] ?? 0) + sectionTranspose + slotTranspose;
        return Math.max(24, Math.min(96, Math.round(melodic)));
      });
    };

    let motif = Array.isArray(motifStore[leadKey]) ? [...motifStore[leadKey]] : null;
    if (!motif && phraseSlot !== 'A' && Array.isArray(motifStore[primaryKey])) {
      motif = makeVariant(motifStore[primaryKey]);
    }
    if (!motif || motif.length < sectionSteps.length || arrangementCtx?.isSectionStart) {
      const seed = hook.slice(0, Math.max(4, Math.min(hook.length, sectionSteps.length)));
      motif = makeVariant(seed);
      motifStore[leadKey] = [...motif];
      if (phraseSlot === 'A') motifStore[primaryKey] = [...motif];
    } else if (repeatCount > 1 && tiradaDelCompas() < variationAmount) {
      motif = makeVariant(motif);
      motifStore[leadKey] = [...motif];
    }

    const roleVelocityMul = phraseSlot === 'A' ? 1 : (phraseSlot === 'B' ? 1.04 : (phraseSlot === 'C' ? 0.92 : 1.08));
    const roleDurationMul = phraseSlot === 'A' ? 1 : (phraseSlot === 'B' ? 0.96 : (phraseSlot === 'C' ? 1.08 : 0.9));
    const writableSteps = structuredLead
      ? sectionSteps.filter((step) => state.clipNotes[step] && typeof state.clipNotes[step] === 'object')
      : sectionSteps;
    if (!writableSteps.length) return 0;

    let writes = 0;
    writableSteps.forEach((step, idx) => {
      if (tiradaDelCompas() > clamp(0.76 + (repeatCount > 2 ? 0.08 : 0), 0.58, 0.94)) return;
      const note = Number(motif[idx % motif.length]) || baseRoot;
      const prev = state.clipNotes[step];
      const prevVel = prev && typeof prev === 'object' ? Number(prev.velocity) || 0.72 : 0.72;
      const prevDur = prev && typeof prev === 'object' ? Number(prev.duration) || 0.72 : 0.72;
      const themedVelocity = clamp(prevVel * 0.56 + (0.74 + energy * 0.22 + variationAmount * 0.12) * roleVelocityMul * 0.44, 0.5, 1);
      const themedDuration = clamp(prevDur * 0.5 + (0.74 + variationAmount * 0.24) * roleDurationMul * 0.5, 0.42, 1.12);
      const themedOffset = clamp((phraseSlot === 'C' ? 0.01 : (phraseSlot === 'D' ? -0.008 : 0.002)) + (idx % 2 === 0 ? -0.002 : 0.003), -0.03, 0.03);
      if (structuredLead && prev && typeof prev === 'object') {
        const ornamentNote = Math.max(24, Math.min(96, Math.round(note)));
        const nextNotes = Array.isArray(prev.notes) && prev.notes.length
          ? Array.from(new Set([...prev.notes, ornamentNote])).slice(0, 4)
          : [Number(prev.midi) || ornamentNote, ornamentNote].filter(Number.isFinite);
        state.clipNotes[step] = {
          ...prev,
          notes: nextNotes,
          velocity: Math.max(Number(prev.velocity) || 0.72, themedVelocity),
          duration: Math.max(Number(prev.duration) || 0.72, themedDuration),
          offset: themedOffset,
          leadTheme: true,
        };
      } else {
        state.clipNotes[step] = {
          midi: Math.max(24, Math.min(96, Math.round(note))),
          velocity: themedVelocity,
          duration: themedDuration,
          offset: themedOffset,
          leadTheme: true,
        };
      }
      writes += 1;
    });
    if (writes <= 0) return 0;

    state.autoComposerLeadThemeBarsLeft = Math.max(2, Number(state.autoComposerLeadThemeBarsLeft) || 0, sectionKey === 'drop' ? 6 : 4);
    state.clipEnabled = true;
    state.autoComposerLastMidi = Number(motif[(writes - 1) % motif.length]) || state.autoComposerLastMidi;
    if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    if (typeof window.refreshClipButtons === 'function') window.refreshClipButtons();
    if (typeof window.updateClipStatus === 'function') window.updateClipStatus();
    return 1;
  }

  window.applyAutoComposerLeadThemeLayer = applyAutoComposerLeadThemeLayer;
  console.log('[AutoComposer.ApplyLeadThemeLayer] Modulo cargado');
})();
