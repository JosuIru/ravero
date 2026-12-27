/**
 * AUTO-COMPOSER — buildAutoComposerClipFromProfile
 *
 * Contrato: recibe (profile, root, intensity) y devuelve un array de STEPS (16)
 * con entradas `null` o `{ midi, velocity?, duration?, notes?, offset? }`.
 *
 * Ahora delega a `window.buildAutoComposerPhraseClip` (phrase-composer.js) que
 * mantiene un motivo persistente por frase con desarrollo AA'BA''. Esto sustituye
 * el random-walk step-by-step original que no tenia memoria entre bars.
 *
 * Mantenemos un fallback legacy (random walk) por si `buildAutoComposerPhraseClip`
 * no esta disponible, para evitar romper el pipeline si el script no carga.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 4 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('build-clip-from-profile') : Math.random());

  function firmarAutoria(fuente, motivo) {
    if (window.AutoriaMelodica && typeof window.AutoriaMelodica.firmar === 'function') {
      window.AutoriaMelodica.firmar(fuente, motivo ? { motivo } : undefined);
    }
  }

  function legacyBuildFromProfile(profile, root, intensity) {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, a, b) => Math.max(a, Math.min(b, v)));
    const pickRandomEntry = window.pickRandomEntry || ((list, fb) => (Array.isArray(list) && list.length ? list[Math.floor(tiradaDelCompas() * list.length)] : fb));
    const getScaleIntervals = window.getAutoComposerScaleIntervals || ((p) => (Array.isArray(p?.intervals) ? p.intervals : [0, 2, 3, 5, 7, 8, 10]));
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    const getRiffProfile = window.getAutoComposerRiffProfile || (() => ({ densityMul: 1, syncEvery: 4 }));
    const getGuitarStepPattern = window.getAutoComposerGuitarStepPattern || (() => null);
    const buildGuitarEntry = window.buildAutoComposerGuitarEntry || ((midi) => ({ midi }));
    const stepDuration = window.stepDuration || (() => 0.125);

    const intervals = getScaleIntervals(profile);
    const melodyFocus = clamp(Number(state.autoComposerMelody) || 0.6, 0, 1);
    const melodyRange = Math.max(2, Math.min(24, Number(state.autoComposerMelodyRange) || 10));
    const bandMode = REAL_BAND_GENRES.has(state.autoComposerGenre);
    const riff = getRiffProfile(state.autoComposerGenre);
    const guitarRiffGenres = new Set(["rock", "metal", "pop"]);
    const isReggaeSka = state.autoComposerGenre === "reggae" || state.autoComposerGenre === "ska";
    const isGuitarRiffGenre = guitarRiffGenres.has(state.autoComposerGenre);
    const guitarStepPattern = getGuitarStepPattern(state.autoComposerGenre);
    const baseDensity = clamp((Number(profile.density) || 0.35) + intensity * 0.28 + melodyFocus * 0.18, 0.1, 0.95);
    const density = bandMode
      ? clamp(
        baseDensity * (state.autoComposerGenre === "punk" ? 0.78 : (isReggaeSka ? 0.84 : (isGuitarRiffGenre ? 0.88 : 0.72))) * (riff.densityMul || 1),
        0.08,
        isGuitarRiffGenre ? 0.74 : (isReggaeSka ? 0.7 : 0.62),
      )
      : baseDensity;
    const syncEvery = state.autoComposerGenre === "ambient"
      ? 8
      : (bandMode
        ? ((state.autoComposerGenre === "punk" || isReggaeSka || isGuitarRiffGenre) ? Math.max(1, riff.syncEvery || 4) : 4)
        : 4);
    const stepLeapLimit = bandMode
      ? Math.max(2, Math.min(10, Math.round(2 + melodyRange * 0.28)))
      : Math.max(2, Math.min(24, Math.round(2 + melodyRange * (0.55 + melodyFocus * 0.45))));
    let cursorMidi = Number.isFinite(state.autoComposerLastMidi) ? state.autoComposerLastMidi : root;

    const clip = Array.from({ length: STEPS }, (_, step) => {
      if (guitarStepPattern && !guitarStepPattern.has(step)) return null;
      const onGrid = step % syncEvery === 0;
      const probability = onGrid ? density + 0.2 : density * 0.66;
      if (tiradaDelCompas() > probability) return null;
      const candidates = intervals
        .map((interval) => Math.max(24, Math.min(96, root + Number(interval))))
        .sort((a, b) => Math.abs(a - cursorMidi) - Math.abs(b - cursorMidi));
      const choiceSpan = Math.max(1, Math.min(candidates.length, 1 + Math.round(1 + melodyFocus * 3)));
      let midi = Number(candidates[Math.floor(tiradaDelCompas() * choiceSpan)] || root);
      if (Math.abs(midi - cursorMidi) > stepLeapLimit) {
        midi = cursorMidi + Math.sign(midi - cursorMidi) * stepLeapLimit;
      }
      const octaveJitterChance = 0.02 + intensity * 0.05 + melodyFocus * 0.07;
      if (tiradaDelCompas() < octaveJitterChance) midi += pickRandomEntry([-12, 12], 0);
      midi = Math.max(24, Math.min(96, midi));
      cursorMidi = midi;
      if (bandMode && (isGuitarRiffGenre || isReggaeSka)) {
        return buildGuitarEntry(midi, step, stepDuration(), intensity, state.autoComposerGenre);
      }
      return { midi };
    });

    if (!clip.some(Boolean)) {
      const fallbackMidi = Math.max(24, Math.min(96, root));
      clip[0] = { midi: fallbackMidi };
      cursorMidi = fallbackMidi;
    }
    state.autoComposerLastMidi = cursorMidi;
    return clip;
  }

  function buildAutoComposerClipFromProfile(profile, root, intensity) {
    const state = window.state || {};
    const clipHasNotes = (clip) => Array.isArray(clip) && clip.some((entry) => entry && Number.isFinite(entry.midi));

    // Si hay phrasePlan estructuralmente activo, el renderer ya es la fuente
    // mas coherente. Mantenemos el antiguo opt-in, pero tambien permitimos
    // auto-activacion segura cuando el renderer devuelve notas reales.
    const shouldTryPhraseRenderer = state.autoComposerUsePhraseRenderer === true
      || (typeof isPhrasePlanRenderingActive === 'function' && isPhrasePlanRenderingActive('lead'));
    if (shouldTryPhraseRenderer
        && typeof renderPhraseToClipNotes === 'function'
        && typeof isPhrasePlanRenderingActive === 'function'
        && isPhrasePlanRenderingActive('lead')) {
      const rendered = renderPhraseToClipNotes({
        trackRole: 'lead',
        scale: profile?.scale,
        root,
      });
      if (rendered && clipHasNotes(state.clipNotes)) {
        return state.clipNotes;
      }
    }

    const phraseBuilder = window.buildAutoComposerPhraseClip;
    if (typeof phraseBuilder !== 'function') {
      if (!buildAutoComposerClipFromProfile._warnedMissingBuilder) {
        console.warn('[AutoComposer] buildAutoComposerPhraseClip no cargado — usando random-walk legacy (calidad inferior). Revisar orden de scripts en index.html.');
        buildAutoComposerClipFromProfile._warnedMissingBuilder = true;
      }
      firmarAutoria('legacy-random-walk', 'buildAutoComposerPhraseClip no cargado');
      return legacyBuildFromProfile(profile, root, intensity);
    }

    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getArrangementForStep = window.getArrangementForStep || (() => ({ name: 'loop' }));
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();

    const sectionName = getArrangementForStep(state.playbackStepCounter)?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);

    // PRIORIDAD songPlan > phraseBarsLeft > autoComposerBars > default 4.
    // Si el usuario tiene un songPlan activo, la estructura de la cancion manda:
    // cada goal declara cuantos bars dura su seccion. Eso garantiza que una
    // seccion de chorus 16 bars no se "corta" a 4 bars por config manual.
    let totalBars = 0;
    const songPlan = state.autoComposerSongPlan;
    if (songPlan && Array.isArray(songPlan.goals)) {
      const currentStep = Number(state.playbackStepCounter) || 0;
      const STEPS_PER_BAR = window.STEPS || 16;
      const currentBar = Math.floor(currentStep / STEPS_PER_BAR);
      const activeGoal = songPlan.goals.find((g) => {
        const gStart = Number(g.startBar) || 0;
        const gEnd = gStart + (Number(g.bars) || 0);
        return currentBar >= gStart && currentBar < gEnd;
      });
      if (activeGoal && Number.isFinite(Number(activeGoal.bars))) {
        totalBars = Number(activeGoal.bars);
      }
    }
    if (totalBars <= 0) {
      const phraseBarsLeft = Math.max(0, Number(state.autoComposerPhraseBarsLeft) || 0);
      const configuredBars = Math.max(0, Number(state.autoComposerBars) || 0);
      totalBars = phraseBarsLeft || configuredBars || 4;
    }
    totalBars = Math.max(4, Math.min(32, totalBars));

    const clip = phraseBuilder(profile, root, intensity, {
      sectionKey,
      totalBars,
      density: Number(profile?.density) || 0.4,
    });

    // Para generos con pattern de guitar (rock/metal/pop/reggae/ska), envolvemos los acentos
    // con buildGuitarEntry para preservar articulacion que antes usaba el legacy builder.
    const bandMode = REAL_BAND_GENRES.has(state.autoComposerGenre);
    const guitarRiffGenres = new Set(['rock', 'metal', 'pop']);
    const isReggaeSka = state.autoComposerGenre === 'reggae' || state.autoComposerGenre === 'ska';
    const isGuitarRiffGenre = guitarRiffGenres.has(state.autoComposerGenre);
    if (bandMode && (isGuitarRiffGenre || isReggaeSka) && typeof window.buildAutoComposerGuitarEntry === 'function') {
      const stepDur = typeof window.stepDuration === 'function' ? window.stepDuration() : 0.125;
      for (let step = 0; step < clip.length; step += 1) {
        const entry = clip[step];
        if (entry && Number.isFinite(entry.midi)) {
          clip[step] = window.buildAutoComposerGuitarEntry(entry.midi, step, stepDur, intensity, state.autoComposerGenre);
        }
      }
    }

    // FIRMA (2026-09-09): el buffer que sale de aquí lo escribió el motivo de
    // phrase-composer, NO el plan de frase. El llamante lo asigna a state.clipNotes acto
    // seguido; firmamos aquí porque es el único punto que sabe QUÉ rama ganó. Sin esto la
    // marca de phrase-renderer se quedaba pegada y variación/hook/tema cedían el paso a un
    // lead estructural que ya no existía (ver autoria-melodica.js).
    firmarAutoria('phrase-composer');
    return clip;
  }

  window.buildAutoComposerClipFromProfile = buildAutoComposerClipFromProfile;
  console.log('[AutoComposer.BuildClipFromProfile] Modulo cargado (phrase composer)');
})();
