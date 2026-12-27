/**
 * AUTO-MIGRATED: runAutoDjCreativeLayer (Fase 3)
 */
(function() {
  'use strict';

  function runAutoDjCreativeLayer(options = {}) {
    const {
      state,
      genre,
      arrangementCtx,
      arrangement,
      intensity,
      isPhraseBoundary,
      startupWarmupActive,
      mobileRecoveryMode,
      effectiveStableSoundLock,
      mobileSkipSecondary,
      mobileSkipHeavy,
      phaseAllowsHooks,
      phaseAllowsThemes,
      phaseAllowsTexture,
      songPhraseState,
      sectionGoal,
      recallActive,
      recallFamily,
      recallTranspose,
      fillEnergy,
      transitionStage,
      profile,
      arrangementSectionName,
      runtimePolicy,
      pushDebug,
    } = options;
    const musicalStability = clamp(Number(state.autoComposerStability) || 0.72, 0, 1);
    const melodyAmount = clamp(Number(state.autoComposerMelody) || 0.5, 0, 1);
    const melodyNovelty = clamp(Number(state.autoComposerMelodyNovelty) || 0.42, 0, 1);
    const hookAmount = clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1);
    const drummerFeel = clamp(Number(state.autoComposerDrummerFeel) || 0.62, 0, 1);
    const sectionKey = getAutoComposerSectionKey(arrangement?.name || arrangementSectionName || "loop");
    const sparseSection = ["intro", "break", "bridge", "outro"].includes(sectionKey);
    // CLÍMAX FINAL de canción (song-shape): en el último cuarto la ventana creativa se
    // abre siempre → el hook/capa extra entra en el último estribillo aunque el compás
    // no sea frontera de frase ni la intensidad llegue al umbral. El resto de guards
    // (móvil, warmup, política, cantidades) siguen mandando.
    const songClimaxWindow = typeof window.isSongClimax === "function" && window.isSongClimax();
    const phraseCreativeWindow = isPhraseBoundary || songClimaxWindow || (!sparseSection && intensity >= 0.58);
    const allowHooksNow = !mobileSkipSecondary
      && !startupWarmupActive
      && phaseAllowsHooks
      && runtimePolicy?.allowHooks !== false
      && phraseCreativeWindow
      && melodyAmount >= 0.34
      && hookAmount >= 0.26
      && (!effectiveStableSoundLock || isPhraseBoundary);
    const allowThemesNow = !mobileSkipSecondary
      && !startupWarmupActive
      && phaseAllowsThemes
      && runtimePolicy?.allowThemes !== false
      && phraseCreativeWindow
      && melodyAmount >= 0.3
      && musicalStability <= 0.94;
    const allowTextureNow = !mobileSkipSecondary
      && !startupWarmupActive
      && phaseAllowsTexture
      && (intensity >= 0.4 || isPhraseBoundary)
      && (!effectiveStableSoundLock || isPhraseBoundary);
    const vocalTextureGenres = new Set([
      "pop", "house", "synthwave", "trap", "mixed",
      "rock", "hardrock", "reggae", "ska", "soul", "funk",
      "celtic", "balkan", "balkanbeats", "gypsyswing",
      "arabic", "indian", "newage", "cinematic", "orchestral",
      "trance", "edm", "deephouse", "chillout", "ambient",
    ]);
    // VOCES HUMANAS APAGADAS POR DEFECTO (2026-07-28). El usuario las ha rechazado tres
    // veces seguidas —"suenan a postizo", "quedan fatal siempre", "quítalas del todo en
    // todos los géneros"— incluso después de rehacerlas en r326 (vocales abiertas en vez
    // de "hey"/"yeah", ataque y release más largos, la mitad de ganancia). Un elemento que
    // molesta tras rehacerlo no está a un ajuste de distancia: se apaga. Este es el
    // interruptor de la capa de gancho vocal Y del modelado vocal del timbre, que cuelga
    // del mismo permiso. La otra fuente de voz, los chops sintetizados, se apaga en su
    // propio módulo (vocal-chops.js). (knob retirado el 2026-10-17: maduro, inlineado).
    const allowVocalsNow = false;
  
    const hookAutoActions = applyAutoComposerHookAutomation(genre, arrangementCtx, intensity, {
      isPhraseBoundary,
      startupWarmupActive,
      mobileRecoveryMode,
      effectiveStableSoundLock,
    });
    const hookActions = !allowHooksNow
      ? 0
      : applyAutoComposerGenreHook(genre, arrangementCtx, intensity, isPhraseBoundary, {
        phraseSlot: songPhraseState?.slot || "A",
        phraseIndex: songPhraseState?.phraseIndex || 0,
        recallActive,
        recallFamily,
        recallTranspose,
      });
    const counterlineActions = !allowThemesNow
      ? 0
      : applyAutoComposerCounterline(genre, arrangementCtx, intensity, isPhraseBoundary, {
        phraseSlot: songPhraseState?.slot || "A",
        family: sectionGoal?.family || null,
        recallActive,
        recallFamily,
        recallTranspose,
      });
    const leadThemeActions = !allowThemesNow
      ? 0
      : applyAutoComposerLeadThemeLayer(genre, arrangementCtx, intensity, isPhraseBoundary, {
        phraseSlot: songPhraseState?.slot || "A",
        phraseIndex: songPhraseState?.phraseIndex || 0,
        family: sectionGoal?.family || null,
      });
    const vocalLayerActions = !allowVocalsNow
      ? 0
      : applyAutoComposerVocalHookLayer(genre, arrangementCtx, intensity, isPhraseBoundary, {
        phraseSlot: songPhraseState?.slot || "A",
        phraseIndex: songPhraseState?.phraseIndex || 0,
      });
    const vocalTimbreActions = (!allowTextureNow || !allowVocalsNow)
      ? 0
      : applyAutoComposerVocalTimbreShaping(intensity, {
        startupWarmupActive,
        isPhraseBoundary,
      });
    const cadenceActions = (!allowTextureNow || sparseSection)
      ? 0
      : applyAutoComposerChorusCadence(genre, arrangementCtx, intensity, isPhraseBoundary);
    // FILL EN LA RESPIRACIÓN (Fase 4, auditoría 07-23): el arco de frase compartido deja un
    // HUECO determinista al final de cada frase de 4 (cadencia: la melodía respira y limpia sus
    // últimos steps) — el sitio NATURAL del fill (el batería rellena donde la melodía calla).
    // Antes el fill solo caía ahí por azar (era ciego a la frase). En el compás-cadencia el
    // fill también puede disparar (y con umbral de feel más bajo).
    const barActualFill = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
    const enCadenciaFrase = (typeof window.getSharedPhraseArc === "function")
      && window.getSharedPhraseArc(barActualFill).role === "cadence";
    // MISMO GUARD QUE run-bar (~2574), que se escribió para este problema exacto y solo se
    // puso en una de las dos llamadas: los géneros SIN batería (ambient, classical, orchestral,
    // palimpsesto, acustico) caen al fill fallback `mixed`, que escribe snare y hihat
    // DIRECTAMENTE en state.patterns — así que la percusión inyectada se queda. Y aquí el
    // umbral (drummerFeel) no mira el género, con un default de 0.62: disparaba de verdad.
    const hayBateriaSonando = ["kick", "snare"].some((pista) =>
      Array.isArray(state.patterns?.[pista]) && state.patterns[pista].some(Boolean));
    const drumFillActions = (!allowTextureNow || !hayBateriaSonando || drummerFeel < (enCadenciaFrase ? 0.22 : 0.34) || intensity < 0.42 || (!isPhraseBoundary && !enCadenciaFrase))
      ? 0
      : applyAutoComposerGenreDrumFill(genre, intensity, isPhraseBoundary || enCadenciaFrase, { energy: fillEnergy, transitionStage });
    const reggaeRootsActions = (!allowTextureNow || sparseSection)
      ? 0
      : applyAutoComposerReggaeRootsReference(arrangementSectionName || "loop", intensity, isPhraseBoundary);
    const arrangementHumanizeActions = (!allowTextureNow || drummerFeel < 0.42)
      ? 0
      : applyAutoComposerSongArrangementHumanize(genre, arrangementSectionName || "loop", intensity, isPhraseBoundary, arrangementCtx);
    const sectionMixActions = !allowTextureNow
      ? 0
      : applyAutoComposerSectionAutomix(arrangementSectionName || "loop", { smooth: true, intensity, arrangementCtx });
    const sectionLiftActions = (!allowTextureNow || sparseSection)
      ? 0
      : applyAutoComposerSectionLiftRelease(arrangementCtx, {
        isPhraseBoundary,
        startupWarmupActive,
      });
    const bandRealismActions = (!allowTextureNow || effectiveStableSoundLock || sparseSection)
      ? 0
      : applyAutoComposerBandRealism(genre, intensity, arrangementSectionName || "loop");
    const instGuardActions = runAutoComposerInstrumentHealthGuard(profile, {
      force: Boolean(isPhraseBoundary && state.autoComposerInstrumentEnabled),
      logDebug: false,
    });
    const moodActions = (mobileSkipHeavy || effectiveStableSoundLock || !allowTextureNow || melodyNovelty < 0.28 || intensity < 0.56)
      ? 0
      : applyAutoComposerMood(intensity);
  
    if (hookAutoActions > 0) pushDebug?.("hook auto");
    if (hookActions > 0) pushDebug?.("hook motif");
    if (counterlineActions > 0) pushDebug?.(`counter ${songPhraseState?.slot || "A"} ${state.autoComposerLastCounterlineMode === "resp" ? "resp" : "call"}`);
    if (leadThemeActions > 0) pushDebug?.(`lead theme ${songPhraseState?.slot || "A"} r${Math.max(1, Number(state.autoComposerLeadThemeRepeatMemory?.[`${genre}:${String(sectionGoal?.family || "A")}:${getAutoComposerSectionKey(arrangement?.name || "loop")}:${songPhraseState?.slot || "A"}`]) || 1)}`);
    if (vocalLayerActions > 0) pushDebug?.(`vocal ${state.autoComposerVocalLayerMode} ${state.autoComposerVocalPhraseRole}:${state.autoComposerVocalIntent}`);
    if (vocalLayerActions > 0) {
      const vocalSteps = (Array.isArray(state.clipNotes) ? state.clipNotes : [])
        .filter((note) => note && typeof note === "object" && note.syllable)
        .map((note) => String(note.syllable))
        .slice(0, 4);
      if (vocalSteps.length) pushDebug?.(`vox syl ${vocalSteps.join("-")}`);
    }
    if (vocalTimbreActions > 0) pushDebug?.(`vocal timbre ${vocalTimbreActions}`);
    if (cadenceActions > 0) pushDebug?.("cadence chorus");
    if (drumFillActions > 0) pushDebug?.(`drum fill ${fillEnergy}`);
    if (reggaeRootsActions > 0) pushDebug?.(`roots ${reggaeRootsActions}`);
    if (arrangementHumanizeActions > 0) pushDebug?.("arrange human");
    if (sectionMixActions > 0) pushDebug?.(`section mix ${getAutoComposerSectionKey(arrangement?.name || "loop")}`);
    if (sectionLiftActions > 0) pushDebug?.(`lift ${state.autoComposerSectionLiftMode}`);
    if (bandRealismActions > 0) pushDebug?.(`realism ${bandRealismActions}`);
    if (instGuardActions > 0) pushDebug?.(`inst guard ${instGuardActions}`);
    if (moodActions > 0) pushDebug?.(`mood ${moodActions}`);
  
    return {
      hookAutoActions,
      hookActions,
      counterlineActions,
      leadThemeActions,
      vocalLayerActions,
      vocalTimbreActions,
      cadenceActions,
      drumFillActions,
      reggaeRootsActions,
      arrangementHumanizeActions,
      sectionMixActions,
      sectionLiftActions,
      bandRealismActions,
      instGuardActions,
      moodActions,
    };
  }

  window.runAutoDjCreativeLayer = runAutoDjCreativeLayer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAutoDjCreativeLayer cargado');
})();
