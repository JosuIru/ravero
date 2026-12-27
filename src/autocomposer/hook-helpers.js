/**
 * AUTO-COMPOSER — Hook Helpers (Fase 1) · app.js:26349-26566
 * Helpers puros de generacion/mutacion/archivo de motivos y rhythm patterns.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 14 tiradas de este archivo (qué blueprint, qué contorno, qué gancho del archivo, cuánto se densifica) salen
  // del dado del compás de la canción: el enlace ?n= reproduce lo mismo. Knob: AZAR_SEMBRADO = false.
  const tiradaDelGancho = () => (window.Semillas ? window.Semillas.tiradaEnVivo('gancho') : Math.random());

  const AUTO_COMPOSER_HOOK_RHYTHM_PROFILES = {
    verse: [1, 0, 1, 0],
    chorus: [1, 1, 1, 1, 1, 1, 1, 1],
    drop: [1, 0, 1, 1, 1, 0, 1, 1],
    build: [1, 0, 1, 0, 1, 1, 1, 1],
    break: [1, 0, 0, 1],
    loop: [1, 0, 1, 0],
  };

  const CONTOUR_FAMILIES = [
    [0, 1, -1, 0, 1, 0, -1, 0],
    [0, -1, 1, 0, -1, 0, 1, 0],
    [0, 0, 1, -1, 0, 1, 0, -1],
    [0, 1, 0, -1, 0, -1, 1, 0],
    [0, -1, 0, 1, 0, 1, -1, 0],
    [0, 1, 1, 0, -1, -1, 0, 1],
    [0, -1, -1, 0, 1, 1, 0, -1],
    [0, 2, 1, 0, -1, 0, 1, 0],
    [0, 0, 0, 1, 2, 1, 0, -1],
    [0, 1, 2, 1, 0, -1, -2, 0],
    [0, -1, 0, 2, 1, 0, -1, 0],
    [0, 0, 1, 1, 0, 0, -1, 0],
  ];

  function buildAutoComposerGenreHookNotes(genreKey, root, scaleSteps) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 3, 5, 7, 8, 10]);
    const BLUEPRINTS = window.AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI || {};

    // arabic/indian (y cualquier género con maqam/raga declarado) NO llevan hook
    // occidental: su melodía la define el generador maqam/raga (taqsim/raga) y un
    // hook encima COMPITE. Devolvemos [] = sin capa de hook para ellos.
    if (window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function'
        && window.MaqamTuning.getGenreMaqamName(genreKey)) {
      return [];
    }

    // nativeamerican: pentatónico SIN microtonos (NO es maqam, así que el gate de
    // arriba no lo atrapa), pero su identidad es flauta + tambor + drone — un hook
    // occidental encima le robaría el carácter. Sin capa de hook, como los étnicos.
    // ingravidez: mismo caso (atmosférico, rota escalas étnicas árabes/asiáticas) —
    // caía al blueprint `mixed` y el motivo occidental genérico se fusionaba con el
    // lead etéreo. Sin hook.
    if (genreKey === 'nativeamerican' || genreKey === 'ingravidez') {
      return [];
    }

    // El resto: si el género no tiene blueprint propio, reutiliza el de un HERMANO
    // musical (electrónicos → su familia) en vez del genérico `mixed` — así no caen
    // todos a la misma melodía de fondo. (funk/soul/latin/salsa/bossanova/classical/
    // orchestral/cinematic/newage/world ya tienen blueprint propio en pattern-configs.)
    const HOOK_GENRE_ALIAS = {
      drumandbass: 'dnb',
      techhouse: 'house', deephouse: 'house', edm: 'trance',
      hardcore: 'gabber',
      hardrock: 'rock', grunge: 'rock', funkrock: 'rock',
      chillout: 'lofi',
    };
    const blueprintVariants = BLUEPRINTS[genreKey] || BLUEPRINTS[HOOK_GENRE_ALIAS[genreKey]] || BLUEPRINTS.mixed || [];
    if (!Array.isArray(blueprintVariants) || blueprintVariants.length === 0) return [];

    const novelty = clamp(Number(state.autoComposerMelodyNovelty) || 0.45, 0, 1);
    const cycleVariation = Math.floor((Number(state.autoComposerCycleCounter) || 0) / 2);
    const randomFactor = tiradaDelGancho() < novelty ? Math.floor(tiradaDelGancho() * blueprintVariants.length) : 0;
    const blueprintIndex = (cycleVariation + randomFactor) % blueprintVariants.length;
    const blueprints = blueprintVariants[blueprintIndex];

    const scale = Array.isArray(scaleSteps) && scaleSteps.length ? scaleSteps : buildScaleSteps('minor');

    const stableSeed = Math.abs(
      Math.round(Number(root) || 48)
      + (Number(state.autoComposerCycleCounter) || 0) * 3
      + Math.floor((Number(state.playbackStepCounter) || 0) / 32)
      + String(genreKey || 'mixed').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
      + Math.round(novelty * 100),
    );

    const contourIndex = tiradaDelGancho() < novelty * 0.5
      ? Math.floor(tiradaDelGancho() * CONTOUR_FAMILIES.length)
      : stableSeed % CONTOUR_FAMILIES.length;
    const contour = CONTOUR_FAMILIES[contourIndex] || CONTOUR_FAMILIES[0];

    const rotation = stableSeed % Math.max(1, blueprints.length);

    const octaveLiftChance = novelty * 0.3;
    const octaveLift = tiradaDelGancho() < octaveLiftChance ? 12 : (stableSeed % 7 === 0 ? 12 : 0);

    const avoidAscensionBias = stableSeed % 2 === 0 ? -1 : 1;

    const melodyRange = Math.max(5, Math.min(24, Number(state.autoComposerMelodyRange) || 12));
    const rangeMultiplier = melodyRange / 12;

    return blueprints.map((offset, idx) => {
      const rotatedOffset = Number(blueprints[(idx + rotation) % blueprints.length]) || 0;
      const sourceOffset = idx < 2 ? offset : rotatedOffset;

      const scaledOffset = Math.round(sourceOffset * rangeMultiplier);
      const contourShift = (Number(contour[idx % contour.length]) || 0) * avoidAscensionBias;

      const targetSemitone = Math.abs(scaledOffset) + contourShift;
      let bestDegree = 0;
      let bestDistance = 999;
      for (let d = 0; d < scale.length; d += 1) {
        const dist = Math.abs(scale[d] - (((targetSemitone % 12) + 12) % 12));
        if (dist < bestDistance) {
          bestDistance = dist;
          bestDegree = d;
        }
      }
      const octaveOffset = Math.floor(targetSemitone / 12) * 12;
      const baseSemi = (scale[bestDegree] ?? 0) + octaveOffset;
      const signed = scaledOffset < 0 ? -baseSemi : baseSemi;

      const liftPositions = [3, 5, 7];
      const applyLift = liftPositions.includes(idx) && octaveLift > 0;

      const note = root + signed + (applyLift ? octaveLift : 0);
      return Math.max(24, Math.min(96, Math.round(note)));
    });
  }

  function getAutoComposerSectionMotifStore() {
    const state = window.state || {};
    if (!state.autoComposerMotifMemory || typeof state.autoComposerMotifMemory !== 'object') {
      state.autoComposerMotifMemory = {};
    }
    return state.autoComposerMotifMemory;
  }

  function getAutoComposerMotifArchiveStore() {
    const state = window.state || {};
    if (!state.autoComposerMotifArchive || typeof state.autoComposerMotifArchive !== 'object') {
      state.autoComposerMotifArchive = {};
    }
    return state.autoComposerMotifArchive;
  }

  function archiveAutoComposerMotif(key, motif, options = {}) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    if (!key || !motif || !Array.isArray(motif.notes) || motif.notes.length < 2) return;
    const archive = getAutoComposerMotifArchiveStore();
    if (!Array.isArray(archive[key])) archive[key] = [];
    const score = clamp(Number(options.score) || 0.5, 0, 1);
    const entry = {
      notes: [...motif.notes].map((note) => Math.max(24, Math.min(96, Math.round(Number(note) || 48)))),
      rhythm: Array.isArray(motif.rhythm) ? [...motif.rhythm] : null,
      family: String(options.family || motif.family || 'A'),
      slot: String(options.slot || motif.slot || 'A'),
      score,
      cycle: Math.max(0, Number(state.autoComposerCycleCounter) || 0),
      sectionKey: String(options.sectionKey || 'loop'),
      createdAt: Date.now(),
    };
    archive[key].push(entry);
    if (archive[key].length > 24) archive[key] = archive[key].slice(-24);
  }

  function pickAutoComposerArchivedMotif(key, options = {}) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const archive = getAutoComposerMotifArchiveStore();
    const list = Array.isArray(archive[key]) ? archive[key] : [];
    if (!list.length) return null;
    const sectionKey = String(options.sectionKey || 'loop');
    const currentCycle = Math.max(0, Number(state.autoComposerCycleCounter) || 0);
    const scored = list
      .map((entry) => {
        const age = Math.max(0, currentCycle - (Number(entry.cycle) || 0));
        const freshness = clamp(1 - age / 18, 0.18, 1);
        const sectionBonus = String(entry.sectionKey || '') === sectionKey ? 0.18 : 0;
        const baseScore = clamp(Number(entry.score) || 0.5, 0, 1);
        return {
          entry,
          score: baseScore * 0.74 + freshness * 0.2 + sectionBonus,
        };
      })
      .sort((a, b) => b.score - a.score);
    if (!scored.length) return null;
    const top = scored.slice(0, Math.min(4, scored.length));
    const pick = top[Math.floor(tiradaDelGancho() * top.length)]?.entry || top[0]?.entry || null;
    return pick ? structuredClone(pick) : null;
  }

  function getAutoComposerMotifFamilyKey(songForm, sectionKey, sectionName = '') {
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const form = VALID_SONG_FORMS.has(songForm) ? songForm : 'auto';
    const sectionText = String(sectionName || '').toLowerCase();
    const key = String(sectionKey || 'loop').toLowerCase();
    const isPre = sectionText.includes('pre-chorus') || sectionText.includes('pre chorus');
    if (key === 'chorus' || key === 'drop') return 'C';
    if (key === 'build' || isPre) return 'B';
    if (key === 'bridge' || key === 'break') return 'D';
    if (key === 'outro') return form === 'closing-set' ? 'D' : 'A';
    if (key === 'intro') return form === 'cinematic-drop' ? 'B' : 'A';
    return 'A';
  }

  function buildAutoComposerHookRhythm(sectionKey, stepCount, hookAmount = 0.65, intensity = 0.55) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const safeCount = Math.max(1, Math.floor(Number(stepCount) || 1));
    const base = AUTO_COMPOSER_HOOK_RHYTHM_PROFILES[sectionKey] || AUTO_COMPOSER_HOOK_RHYTHM_PROFILES.loop;
    const rhythm = Array.from({ length: safeCount }, (_, idx) => (Number(base[idx % base.length]) === 1 ? 1 : 0));
    const denseChance = clamp((Number(hookAmount) || 0.65) * 0.32 + (Number(intensity) || 0.55) * 0.26, 0.08, 0.74);
    for (let i = 0; i < rhythm.length; i += 1) {
      if (rhythm[i] === 0 && tiradaDelGancho() < denseChance * (i % 2 === 0 ? 0.55 : 1)) rhythm[i] = 1;
    }
    if (!rhythm.some((v) => v === 1)) rhythm[0] = 1;
    return rhythm;
  }

  function mutateAutoComposerHookMotif(notes, scale, root, intensity = 0.55, sectionKey = 'loop') {
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 3, 5, 7, 8, 10]);
    if (!Array.isArray(notes) || notes.length === 0) return [];
    const safeScale = Array.isArray(scale) && scale.length ? scale : buildScaleSteps('minor');
    const safeRoot = Math.max(24, Math.min(84, Math.round(Number(root) || 48)));
    const mutated = [...notes];
    const baseMutateCount = sectionKey === 'chorus' || sectionKey === 'drop' ? 3 : 2;
    const mutateCount = Math.max(2, Math.min(4, Math.round(baseMutateCount + intensity * 2)));
    const mutatedIndices = new Set();
    for (let n = 0; n < mutateCount; n += 1) {
      let idx;
      let attempts = 0;
      do {
        idx = Math.floor(tiradaDelGancho() * mutated.length);
        attempts += 1;
      } while (mutatedIndices.has(idx) && attempts < 10);
      mutatedIndices.add(idx);
      const current = Math.max(24, Math.min(96, Math.round(Number(mutated[idx]) || safeRoot)));
      const currentDelta = current - safeRoot;
      const currentDegree = safeScale.reduce((bestIdx, semi, scaleIdx) => {
        const bestSemi = safeScale[bestIdx] ?? 0;
        return Math.abs(semi - currentDelta) < Math.abs(bestSemi - currentDelta) ? scaleIdx : bestIdx;
      }, 0);
      const jumpRoll = tiradaDelGancho();
      const stepJump = jumpRoll < 0.4 ? (tiradaDelGancho() < 0.5 ? 1 : -1)
        : (jumpRoll < 0.7 ? (tiradaDelGancho() < 0.5 ? 2 : -2)
          : (tiradaDelGancho() < 0.5 ? 3 : -3));
      const nextDegree = Math.max(0, Math.min(safeScale.length - 1, currentDegree + stepJump));
      let nextMidi = safeRoot + (safeScale[nextDegree] ?? 0);
      if (tiradaDelGancho() < 0.35) nextMidi += (tiradaDelGancho() < 0.5 ? 12 : -12);
      mutated[idx] = Math.max(24, Math.min(96, Math.round(nextMidi)));
    }
    return mutated;
  }

  window.buildAutoComposerGenreHookNotes = buildAutoComposerGenreHookNotes;
  window.getAutoComposerSectionMotifStore = getAutoComposerSectionMotifStore;
  window.getAutoComposerMotifArchiveStore = getAutoComposerMotifArchiveStore;
  window.archiveAutoComposerMotif = archiveAutoComposerMotif;
  window.pickAutoComposerArchivedMotif = pickAutoComposerArchivedMotif;
  window.getAutoComposerMotifFamilyKey = getAutoComposerMotifFamilyKey;
  window.buildAutoComposerHookRhythm = buildAutoComposerHookRhythm;
  window.mutateAutoComposerHookMotif = mutateAutoComposerHookMotif;
  console.log('[AutoComposer.HookHelpers] Modulo cargado');
})();
