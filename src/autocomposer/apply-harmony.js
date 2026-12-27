/**
 * AUTO-COMPOSER — Harmony/Markov/DrumProbability (Fase 1)
 * Extraído de app.js:25714, 27037, 27134
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 9 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-harmony') : Math.random());

  function applyAutoComposerDrumProbabilityAnchor(genreKey, blend = 1) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const ANCHORS = window.AUTO_COMPOSER_DRUM_PROB_ANCHORS || {};

    const anchor = ANCHORS[genreKey] || ANCHORS.mixed || {};
    const amount = clamp(Number(blend) || 0, 0, 1);
    if (amount <= 0) return;
    if (!state.channelProbability) state.channelProbability = {};
    const tracks = ["kick", "snare", "hihat", "clap", "bass"];
    tracks.forEach((track) => {
      const current = Number(state.channelProbability[track]);
      const safeCurrent = Number.isFinite(current) ? current : 1;
      const minTarget = clamp(Number(anchor[track]) || 0.5, 0.35, 1);
      const anchored = Math.max(safeCurrent, minTarget);
      const next = clamp(lerp(safeCurrent, anchored, amount), 0.35, 1);
      state.channelProbability[track] = next;
      const probInput = document.querySelector(`.channel[data-channel="${track}"] .prob`);
      if (probInput) {
        probInput.value = String(next);
        probInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }

  function applyAutoComposerHarmony(genreKey, intensity, isPhraseBoundary) {
    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const HARMONY_PROFILES = window.AUTO_COMPOSER_HARMONY_PROFILES || {};
    const VALID_SONG_FORMS = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(["auto"]);

    const harmonyProfile = HARMONY_PROFILES[genreKey] || HARMONY_PROFILES.mixed || { progressions: [] };
    let actions = 0;
    const arrangementCtx = typeof window.getArrangementContextForStep === "function"
      ? window.getArrangementContextForStep(Number(state.playbackStepCounter) || 0)
      : null;
    const sectionName = arrangementCtx?.section?.name || "Loop";
    const sectionKey = typeof window.getAutoComposerSectionKey === "function"
      ? window.getAutoComposerSectionKey(sectionName) : sectionName.toLowerCase();
    const macroPhase = String(state.autoComposerMacroPhase || "groove");
    const songForm = VALID_SONG_FORMS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto";
    const energy = typeof window.getAutoComposerEnergy01 === "function"
      ? window.getAutoComposerEnergy01() : 0.5;
    const macroPlan = typeof window.getAutoComposerMacroHarmonyPlan === "function"
      ? window.getAutoComposerMacroHarmonyPlan({ genreKey, sectionKey, macroPhase, songForm, intensity, energy })
      : { progressions: [], scales: [], advanceChance: 0.15, lockCycles: 1 };

    if (!isPhraseBoundary) return actions;

    const cycle = Math.max(0, Number(state.autoComposerCycleCounter) || 0);
    const signature = `${songForm}:${macroPhase}:${sectionKey}:${genreKey}`;
    const lockUntil = Math.max(0, Number(state.autoComposerHarmonyLockUntilCycle) || 0);
    const shouldReplan = cycle >= lockUntil || state.autoComposerHarmonySignature !== signature || arrangementCtx?.isSectionStart;
    if (shouldReplan) {
      state.autoComposerHarmonySignature = signature;
      state.autoComposerHarmonyLockUntilCycle = cycle + Math.max(1, Number(macroPlan.lockCycles) || 1);
    }

    const progressionSelect = document.getElementById("harmonyProgression");
    if (progressionSelect && shouldReplan) {
      const fallbackPool = Array.isArray(harmonyProfile.progressions) && harmonyProfile.progressions.length
        ? harmonyProfile.progressions
        : (HARMONY_PROFILES.mixed?.progressions || []);
      // SUB-GÉNERO ÁRABE (receta de canción): si la receta trae una progresión
      // MODAL propia (claves arabic* del HarmonyEngine: taqsim/baladi/andalusí/
      // saba), va LA PRIMERA — variedad armónica por canción DENTRO del idioma
      // árabe. Es el camino seguro para géneros maqam (la `progression` occidental
      // de receta está bloqueada para ellos en macro-harmony-plan).
      const recipeForHarmony = (typeof window.getActiveSongRecipe === "function")
        ? window.getActiveSongRecipe() : null;
      const recipeModalProgression = (recipeForHarmony && typeof recipeForHarmony.maqamProgression === "string"
        && recipeForHarmony.maqamProgression) ? [recipeForHarmony.maqamProgression] : [];
      // FLAMENCO por PALO (2026-07-13): alegrías (cante de Cádiz) y rumba son de modo MAYOR,
      // festivos — NO la cadencia andaluza frigia (i-bVII-bVI-V) del resto de palos. Para esos dos
      // se antepone una progresión MAYOR ('pop' = I-V-vi-IV) que MANDA sobre las andaluzas del perfil.
      // El resto (soleá/bulería/tangos/fandango) sigue con la cadencia andaluza. Va junto al melódico.
      let flamencoMajorProgression = [];
      if (genreKey === "flamenco" && recipeForHarmony) {
        const paloHarmonia = String(recipeForHarmony.subgenre || recipeForHarmony.name || "").toLowerCase();
        if (/^(alegrias|rumba|cantina|cantinas|tanguillo)$/.test(paloHarmonia)) flamencoMajorProgression = ["pop"];
      }
      // Las progresiones del GENERO (harmonyProfile, idiomaticas) van primero para que dominen
      // sobre las genericas de fase/seccion del macroPlan (p.ej. arabic frigio antes que pop/ambient).
      const pool = [...recipeModalProgression, ...flamencoMajorProgression, ...fallbackPool, ...(macroPlan.progressions || [])];
      if (pool.length > 0) {
        const options = Array.from(progressionSelect.options);
        const currentVal = progressionSelect.value;
        const currentIdx = Math.max(0, pool.findIndex((entry) => entry === currentVal));
        const rotate = (Math.max(0, cycle) + Math.max(0, Math.round(energy * 3))) % Math.max(1, pool.length);
        const ordered = pool.map((_, idx) => pool[(idx + currentIdx + rotate) % pool.length]);
        const target = ordered.find((entry) => options.some((opt) => opt.value === entry || String(opt.textContent || "").includes(entry)));
        const matchOpt = target
          ? options.find((o) => o.value === target || String(o.textContent || "").includes(target))
          : null;
        if (matchOpt) {
          state.autoComposerHarmonyMood = String(matchOpt.value || target || "minor");
          if (progressionSelect.value !== matchOpt.value) {
            progressionSelect.value = matchOpt.value;
            progressionSelect.dispatchEvent(new Event("change", { bubbles: true }));
            actions += 1;
          }
        }
      }
    }

    const autoAdvanceBtn = document.getElementById("harmonyAutoAdvance");
    if (autoAdvanceBtn && tiradaDelCompas() < (macroPlan.advanceChance || 0.15)) {
      const isEnabled = autoAdvanceBtn.classList.contains("active") || autoAdvanceBtn.getAttribute("aria-pressed") === "true";
      const shouldEnable = (macroPlan.advanceChance || 0.15) >= 0.18 ? true : harmonyProfile.autoAdvance;
      if (isEnabled !== shouldEnable) {
        autoAdvanceBtn.click();
        actions += 1;
      }
    }

    const harmonyScale = document.getElementById("harmonyScale");
    // La escala DE CANCIÓN (reroll) MANDA si existe: este módulo era una de las 3
    // fuentes que la pisaban al azar (12% imponía la del macroPlan a mitad de tema).
    // Con songScale activa el módulo pasa de enemigo a reforzador (converge a ella).
    const macroScale = (macroPlan.scales || []).find((s) => ["minor", "major", "dorian", "phrygian", "harmonicMinor", "pentatonic", "chromatic", "arabic", "hungarian", "celtic", "balkan", "mixolydian", "aeolian"].includes(s))
      || state.autoComposerScale
      || "minor";
    const targetScale = state.autoComposerSongScale || macroScale;
    if (harmonyScale && targetScale) {
      const currentScale = harmonyScale.value;
      const hasOption = Array.from(harmonyScale.options || []).some((o) => o.value === targetScale);
      if (hasOption && ((currentScale !== targetScale && shouldReplan) || (currentScale !== targetScale && tiradaDelCompas() < 0.12 + intensity * 0.08))) {
        harmonyScale.value = targetScale;
        harmonyScale.dispatchEvent(new Event("change", { bubbles: true }));
        actions += 1;
      }
    }
    if (state.autoComposerScale !== targetScale && (shouldReplan || tiradaDelCompas() < 0.12)) {
      if (typeof window.setAutoComposerScale === "function") window.setAutoComposerScale(targetScale);
    }

    const advanceBtn = document.getElementById("harmonyAdvanceChord");
    if (advanceBtn && tiradaDelCompas() < clamp(0.08 + (macroPlan.advanceChance || 0) + intensity * 0.14, 0.08, 0.72)) {
      advanceBtn.click();
      actions += 1;
    }

    return actions;
  }

  function applyAutoComposerMarkov(genreKey, intensity, isPhraseBoundary) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const PROFILES = window.AUTO_COMPOSER_MARKOV_PROFILES || {};
    const markovProfile = PROFILES[genreKey] || PROFILES.mixed || {};
    let actions = 0;

    const densityInput = document.getElementById("markovDensity");
    if (densityInput && tiradaDelCompas() < 0.15 + intensity * 0.1) {
      const current = parseFloat(densityInput.value) || 0.5;
      const target = (markovProfile.density || 0.5) * (0.8 + intensity * 0.4);
      densityInput.value = String(clamp(lerp(current, target, 0.2), 0.1, 1));
      densityInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const tempInput = document.getElementById("markovTemperature");
    if (tempInput && tiradaDelCompas() < 0.12 + intensity * 0.08) {
      const current = parseFloat(tempInput.value) || 0.5;
      const target = (markovProfile.temperature || 0.5) * (0.7 + intensity * 0.5);
      tempInput.value = String(clamp(lerp(current, target, 0.18), 0.1, 1));
      tempInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    const simInput = document.getElementById("markovSimilarity");
    if (simInput && tiradaDelCompas() < 0.1) {
      const current = parseFloat(simInput.value) || 0.5;
      const target = (markovProfile.similarity || 0.5) * (1.1 - intensity * 0.3);
      simInput.value = String(clamp(lerp(current, target, 0.15), 0.1, 1));
      simInput.dispatchEvent(new Event("input", { bubbles: true }));
      actions++;
    }

    if (isPhraseBoundary && tiradaDelCompas() < 0.2 + intensity * 0.25) {
      const mutateBtn = document.getElementById("markovMutate");
      const generateBtn = document.getElementById("markovGenerate");
      const evolveBtn = document.getElementById("markovEvolve");
      const choice = tiradaDelCompas();
      if (choice < 0.5 && mutateBtn) { mutateBtn.click(); actions++; }
      else if (choice < 0.8 && evolveBtn) { evolveBtn.click(); actions++; }
      else if (generateBtn) { generateBtn.click(); actions++; }
    }

    return actions;
  }

  window.applyAutoComposerDrumProbabilityAnchor = applyAutoComposerDrumProbabilityAnchor;
  window.applyAutoComposerHarmony = applyAutoComposerHarmony;
  window.applyAutoComposerMarkov = applyAutoComposerMarkov;

  console.log('[AutoComposer.ApplyHarmony] Modulo cargado (3 funciones)');
})();
