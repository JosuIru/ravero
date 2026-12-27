/**
 * AUTO-COMPOSER — Vocal Hook Layer (Fase 1) · app.js:27125
 * Inyecta voces sintetizadas (hum/ooh/ahh) en steps call/response durante chorus/drop/build.
 * Incluye 3 helpers dedicados: phoneme pattern, intent contour y prosody profile.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 3 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-vocal-hook-layer') : Math.random());

  function getAutoComposerVocalPhonemePattern(options = {}) {
    const state = window.state || {};
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const MACRO_MAP = window.AUTO_COMPOSER_VOCAL_PHONEME_MACRO_MAP || { default: { loop: ['hm', 'mm', 'oo', 'ah'] } };

    const songForm = VALID_SONG_FORMS.has(options.songForm) ? options.songForm : 'auto';
    const sectionKey = String(options.sectionKey || 'loop');
    const mode = String(options.mode || 'hum');
    const role = String(options.role || 'call');
    const intent = String(options.intent || 'question');
    const phraseSlot = String(options.phraseSlot || 'A').toUpperCase();
    const phraseIndex = Math.max(0, Number(options.phraseIndex) || 0);
    const cycle = Math.max(0, Number(options.cycle) || 0);
    if (!state.autoComposerVocalPhonemeMemory || typeof state.autoComposerVocalPhonemeMemory !== 'object') {
      state.autoComposerVocalPhonemeMemory = {};
    }

    const formMap = MACRO_MAP[songForm] || MACRO_MAP.default;
    const base = formMap[sectionKey]
      || MACRO_MAP.default[sectionKey]
      || MACRO_MAP.default.loop
      || ['hm', 'mm', 'oo', 'ah'];
    const memoryKey = `${songForm}:${sectionKey}:${mode}:${role}:${intent}`;
    const memory = state.autoComposerVocalPhonemeMemory;
    const shouldRefresh = !Array.isArray(memory[memoryKey])
      || memory[memoryKey].length < 4
      || (phraseIndex % 4 === 0 && role === 'call');
    if (shouldRefresh) {
      const pattern = [...base];
      const rotate = (phraseIndex + cycle + (role === 'resp' ? 1 : 0) + (phraseSlot.charCodeAt(0) || 65)) % pattern.length;
      const rotated = pattern.map((_, idx) => pattern[(idx + rotate) % pattern.length]);
      if (intent === 'question') rotated[rotated.length - 1] = mode === 'hum' ? 'ng' : 'eh';
      else if (intent === 'answer') rotated[rotated.length - 1] = mode === 'hum' ? 'mm' : 'oo';
      else if (intent === 'exclaim') rotated[0] = 'ah';
      else if (intent === 'cadence') rotated[rotated.length - 2] = 'oh';
      memory[memoryKey] = rotated;
    }
    return Array.isArray(memory[memoryKey]) ? memory[memoryKey] : [...base];
  }

  function buildAutoComposerVocalIntentContour(intent = 'question', stepCount = 4, mode = 'hum') {
    const count = Math.max(1, Math.floor(Number(stepCount) || 1));
    const baseByIntent = {
      question: [0, 1, 2, 4],
      answer: [0, -1, -2, -4],
      exclaim: [0, 3, 5, 2],
      cadence: [0, -2, -3, -5],
    };
    const humScale = mode === 'hum' ? 0.66 : (mode === 'ooh' ? 0.86 : 1);
    const base = baseByIntent[String(intent || 'question')] || baseByIntent.question;
    return Array.from({ length: count }, (_, idx) => Math.round((Number(base[idx % base.length]) || 0) * humScale));
  }

  function buildAutoComposerVocalProsodyProfile(options = {}) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const intent = String(options.intent || 'question');
    const role = String(options.role || 'call');
    const phraseSlot = String(options.phraseSlot || 'A').toUpperCase();
    const phraseIndex = Math.max(0, Number(options.phraseIndex) || 0);
    const mode = String(options.mode || 'hum');
    const energy = clamp(Number(options.energy) || 0.5, 0, 1);
    const level = clamp(Number(options.intensity) || 0.55, 0, 1);
    const intentMap = {
      question: { velStart: 0.92, velEnd: 1.08, durStart: 0.9, durEnd: 1.02, offStart: -0.004, offEnd: 0.01, breathMul: 1.06, contourMul: 1.06, leapBonus: 0 },
      answer: { velStart: 1.02, velEnd: 0.88, durStart: 0.98, durEnd: 1.08, offStart: 0.004, offEnd: -0.006, breathMul: 1.14, contourMul: 0.92, leapBonus: -1 },
      exclaim: { velStart: 1.08, velEnd: 1, durStart: 0.82, durEnd: 0.95, offStart: -0.008, offEnd: 0.002, breathMul: 0.86, contourMul: 1.18, leapBonus: 1 },
      cadence: { velStart: 0.98, velEnd: 0.82, durStart: 0.96, durEnd: 1.16, offStart: 0.002, offEnd: -0.008, breathMul: 1.22, contourMul: 0.82, leapBonus: -1 },
    };
    const base = intentMap[intent] || intentMap.question;
    const slotOffsetMap = { A: -0.002, B: 0.002, C: -0.004, D: 0.005 };
    const slotVelMap = { A: 0.98, B: 1, C: 1.02, D: 1.04 };
    const slotDurMap = { A: 1.02, B: 0.98, C: 0.94, D: 0.9 };
    const cycleSkew = (phraseIndex % 2) === 0 ? -0.0015 : 0.0015;
    const roleVelMul = role === 'resp' ? 0.94 : 1.05;
    const roleDurMul = role === 'resp' ? 1.04 : 0.96;
    const modeDurMul = mode === 'hum' ? 1.06 : (mode === 'ooh' ? 1 : 0.94);
    return {
      breathMul: clamp(base.breathMul + (role === 'resp' ? 0.08 : -0.04) + (1 - energy) * 0.1, 0.72, 1.36),
      contourMul: clamp(base.contourMul + level * 0.14 + (role === 'resp' ? -0.08 : 0.06), 0.68, 1.28),
      leapBonus: Math.round(clamp(base.leapBonus + (mode === 'ahh' ? 1 : 0) + (role === 'resp' ? -1 : 0), -2, 2)),
      at(stepIdx, totalSteps) {
        const size = Math.max(1, Number(totalSteps) || 1);
        const t = size <= 1 ? 1 : clamp(stepIdx / (size - 1), 0, 1);
        const velMul = clamp(
          lerp(base.velStart, base.velEnd, t) * roleVelMul * (slotVelMap[phraseSlot] || 1) * (0.94 + level * 0.12),
          0.7,
          1.24,
        );
        const durMul = clamp(
          lerp(base.durStart, base.durEnd, t) * roleDurMul * (slotDurMap[phraseSlot] || 1) * modeDurMul,
          0.74,
          1.28,
        );
        const offsetAdd = clamp(
          lerp(base.offStart, base.offEnd, t) + (slotOffsetMap[phraseSlot] || 0) + cycleSkew,
          -0.024,
          0.024,
        );
        return {
          velMul,
          durMul,
          offsetAdd,
          intensityHint: clamp((velMul * 0.62) + (durMul * 0.38), 0.72, 1.22),
        };
      },
    };
  }

  function applyAutoComposerVocalHookLayer(genreKey, arrangementCtx, intensity, isPhraseBoundary, options = {}) {
    if (!isPhraseBoundary) return 0;

    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const CADENCE_GENRES = window.AUTO_COMPOSER_CHORUS_CADENCE_GENRES || new Set();
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);

    if (!CADENCE_GENRES.has(genreKey)) return 0;
    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== STEPS) return 0;
    const hook = Array.isArray(state.autoComposerHookNotes) ? state.autoComposerHookNotes : [];
    if (hook.length < 4) return 0;
    const sectionKey = getSectionKey(arrangementCtx?.section?.name || 'loop');
    if (!['verse', 'chorus', 'drop', 'build'].includes(sectionKey)) return 0;

    const phraseSlotRaw = String(options.phraseSlot || 'A').toUpperCase();
    const phraseSlot = ['A', 'B', 'C', 'D'].includes(phraseSlotRaw) ? phraseSlotRaw : 'A';
    const phraseIndex = Math.max(0, Number(options.phraseIndex) || 0);
    state.autoComposerVocalPhraseSlot = phraseSlot;
    state.autoComposerVocalMacroPhraseIndex = phraseIndex;
    const barInSection = Math.max(0, Number(arrangementCtx?.barInSection) || 0);
    const isResponseBar = (barInSection % 2) === 1;
    state.autoComposerVocalPhraseRole = isResponseBar ? 'resp' : 'call';
    const barsLeftInSection = Math.max(1, Number(arrangementCtx?.barsLeftInSection) || 1);
    const energy = getEnergy01();
    const hookAmount = clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1);
    const chance = clamp(0.2 + hookAmount * 0.36 + energy * 0.18 + clamp(Number(intensity) || 0, 0, 1) * 0.18, 0.14, 0.9);
    if (tiradaDelCompas() > chance) return 0;

    const mode = sectionKey === 'drop'
      ? 'ahh'
      : (sectionKey === 'build' ? 'ooh' : (phraseSlot === 'C' || phraseSlot === 'D' ? 'ooh' : 'hum'));
    state.autoComposerVocalLayerMode = mode;
    state.autoComposerVocalLayerBarsLeft = sectionKey === 'drop' ? 6 : 4;
    const intervalMain = mode === 'ahh' ? 7 : (mode === 'ooh' ? 5 : 12);
    const intervalUpper = mode === 'hum' ? 12 : (mode === 'ooh' ? 12 : 19);
    const callSteps = sectionKey === 'drop'
      ? [0, 4, 8, 12]
      : (sectionKey === 'build' ? [2, 6, 10, 14] : [4, 12]);
    const responseSteps = callSteps.map((step) => (step + 2) % STEPS).sort((a, b) => a - b);
    const targetSteps = isResponseBar ? responseSteps : callSteps;
    const vocalIntent = sectionKey === 'drop'
      ? (isResponseBar ? (barsLeftInSection <= 2 ? 'cadence' : 'answer') : 'exclaim')
      : (isResponseBar ? (barsLeftInSection <= 2 ? 'cadence' : 'answer') : 'question');
    state.autoComposerVocalIntent = vocalIntent;
    const writeChanceBase = clamp(0.62 + hookAmount * 0.22 + energy * 0.12, 0.52, 0.96);
    const writeChance = clamp(writeChanceBase * (isResponseBar ? 0.88 : 1.04), 0.42, 0.98);
    const songForm = VALID_SONG_FORMS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : 'auto';
    const syllables = getAutoComposerVocalPhonemePattern({
      songForm,
      sectionKey,
      mode,
      role: isResponseBar ? 'resp' : 'call',
      intent: vocalIntent,
      phraseSlot,
      phraseIndex,
      cycle: state.autoComposerCycleCounter,
    });
    const phraseBias = phraseSlot === 'A' ? 0 : (phraseSlot === 'B' ? 1 : (phraseSlot === 'C' ? 2 : 3));
    const previousLead = Math.max(24, Math.min(96, Math.round(Number(state.autoComposerLastMidi) || Number(hook[0]) || 48)));
    const intentContour = buildAutoComposerVocalIntentContour(vocalIntent, targetSteps.length, mode);
    const prosody = buildAutoComposerVocalProsodyProfile({
      intent: vocalIntent,
      role: isResponseBar ? 'resp' : 'call',
      phraseSlot,
      phraseIndex,
      mode,
      energy,
      intensity,
    });
    const breathChance = clamp((0.08 + (isResponseBar ? 0.1 : 0.04) + (mode === 'ahh' ? 0.06 : 0)) * prosody.breathMul, 0.04, 0.42);
    const contourAmount = clamp((0.58 + clamp(Number(intensity) || 0, 0, 1) * 0.5 + (isResponseBar ? -0.08 : 0.08)) * prosody.contourMul, 0.38, 1.34);
    const pickSyllableShape = (syl) => {
      const key = String(syl || '').toLowerCase();
      if (key === 'mm' || key === 'nn' || key === 'ng') {
        return { dur: 0.92, velMul: 0.9, spreadMul: 0.86, offset: 0.012 };
      }
      if (key === 'oo') {
        return { dur: 0.88, velMul: 0.96, spreadMul: 0.98, offset: 0.006 };
      }
      if (key === 'ah') {
        return { dur: 0.84, velMul: 1.04, spreadMul: 1.08, offset: -0.004 };
      }
      if (key === 'oh') {
        return { dur: 0.86, velMul: 1, spreadMul: 1.04, offset: 0 };
      }
      return { dur: 0.82, velMul: 0.98, spreadMul: 1, offset: 0.002 };
    };

    // SNAP A LA ESCALA VIVA: las voces salían del hook + contorno + intervalos FIJOS
    // (+5/+7/+12/+19) sin cuantizar → cuartas/quintas paralelas caían fuera de tono
    // ("instrumentos disonantes"). Mismo patrón que snapEscalaViva de celta-idiom:
    // cada pitch (lead y armonías) se pliega al grado más cercano de la escala del
    // género ANTES de escribirse al clip.
    const scaleIntervalsForSnap = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const scaleTonicForSnap = Number(state.autoComposerPhraseRoot) || 48;
    const snapVoiceToScale = ((typeof window.quantizeToGenreScale === 'function')
      && Array.isArray(scaleIntervalsForSnap) && scaleIntervalsForSnap.length)
      ? (pitch) => window.quantizeToGenreScale(Math.round(Number(pitch) || 60), scaleTonicForSnap, scaleIntervalsForSnap)
      : (pitch) => Math.round(Number(pitch) || 60);

    let writes = 0;
    let lastLead = previousLead;
    targetSteps.forEach((step, idx) => {
      if (tiradaDelCompas() > writeChance) return;
      if (tiradaDelCompas() < breathChance && idx > 0) {
        state.clipNotes[step] = null;
        return;
      }
      const syl = syllables[(idx + phraseBias) % syllables.length];
      const sylShape = pickSyllableShape(syl);
      const stepProsody = prosody.at(idx, targetSteps.length);
      const source = Number(hook[idx % hook.length]) || 48;
      const contourOffset = Math.round((Number(intentContour[idx % intentContour.length]) || 0) * contourAmount);
      let lead = Math.max(24, Math.min(96, Math.round(source + contourOffset)));
      const maxLeap = Math.max(3, (mode === 'hum' ? 5 : 7) + prosody.leapBonus);
      if (Math.abs(lead - lastLead) > maxLeap) {
        lead = lastLead + (lead > lastLead ? maxLeap : -maxLeap);
      }
      if (isResponseBar && idx === targetSteps.length - 1) {
        lead = Math.max(24, Math.min(96, Math.round(lead - 2)));
      }
      lead = Math.max(24, Math.min(96, snapVoiceToScale(lead)));
      const responseShift = isResponseBar ? -2 : 0;
      const harm1 = Math.max(24, Math.min(96, snapVoiceToScale(lead + intervalMain + responseShift)));
      const harm2 = Math.max(24, Math.min(96, snapVoiceToScale(lead + intervalUpper + responseShift)));
      const voices = mode === 'hum'
        ? (isResponseBar ? [lead, harm1] : [lead, harm2])
        : (isResponseBar ? [lead, harm1] : [lead, harm1, harm2]);
      state.clipNotes[step] = {
        midi: lead,
        notes: voices,
        velocity: clamp((0.76 + energy * 0.18) * sylShape.velMul * stepProsody.velMul, 0.54, 1),
        duration: clamp((sylShape.dur + (mode === 'hum' ? 0.04 : 0)) * (isResponseBar ? 0.92 : 1.03) * stepProsody.durMul, 0.5, 1.12),
        offset: clamp(sylShape.offset + (isResponseBar ? 0.004 : -0.002) + stepProsody.offsetAdd, -0.036, 0.036),
        syllable: syl,
        spreadHint: clamp(sylShape.spreadMul, 0.72, 1.18),
        prosodyIntensity: stepProsody.intensityHint,
      };
      lastLead = lead;
      writes += 1;
    });
    if (writes <= 0) return 0;

    state.clipEnabled = true;
    if (typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    if (typeof window.refreshClipButtons === 'function') window.refreshClipButtons();
    if (typeof window.updateClipStatus === 'function') window.updateClipStatus();
    // Auto-reporte al trace: capa de decoración (muta state.clipNotes → se funde en
    // "ClipNotes"); sin esto el auditor de riqueza no la cuenta como capa propia.
    if (window.AutoDJCompositionTrace) {
      window.AutoDJCompositionTrace.recordLayerEvents("VocalHook", writes, { genre: genreKey });
    }
    return 1;
  }

  window.getAutoComposerVocalPhonemePattern = getAutoComposerVocalPhonemePattern;
  window.buildAutoComposerVocalIntentContour = buildAutoComposerVocalIntentContour;
  window.buildAutoComposerVocalProsodyProfile = buildAutoComposerVocalProsodyProfile;
  window.applyAutoComposerVocalHookLayer = applyAutoComposerVocalHookLayer;
  console.log('[AutoComposer.ApplyVocalHookLayer] Modulo cargado');
})();
