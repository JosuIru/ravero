(function () {
  "use strict";

  function orchestrateCoreActions(ctx) {
    const genre = ctx.genre;
    const intensity = Number(ctx.intensity) || 0;
    const isPhraseBoundary = Boolean(ctx.isPhraseBoundary);
    const mobileSkipSecondary = Boolean(ctx.mobileSkipSecondary);
    const mobileSkipVisual = Boolean(ctx.mobileSkipVisual);
    const mobileSkipHeavy = Boolean(ctx.mobileSkipHeavy);
    const effectiveStableSoundLock = Boolean(ctx.effectiveStableSoundLock);
    const staggerHeavy = Boolean(ctx.staggerHeavy);
    const heavyPhase = Number(ctx.heavyPhase) || 0;
    const volatility = Number(ctx.volatility) || 0;
    const isMobileDevice = Boolean(ctx.isMobileDevice);
    const autoComposerThereminEnabled = Boolean(ctx.autoComposerThereminEnabled);
    const autoComposerSawbladeEnabled = Boolean(ctx.autoComposerSawbladeEnabled);

    if (!mobileSkipSecondary && !effectiveStableSoundLock) {
      ctx.applyAutoComposerGenreVoicing?.(genre, ctx.lerp(0.12, 0.28, volatility));
      ctx.applyAutoComposerMixEnhancements?.(genre, intensity, ctx.lerp(0.08, 0.22, volatility));
    }

    const harmonyActions = (mobileSkipHeavy || (staggerHeavy && heavyPhase !== 0)) ? 0 : (ctx.applyAutoComposerHarmony?.(genre, intensity, isPhraseBoundary) || 0);
    // El Markov de la interfaz (Aprender/Generar/Mutar) es una herramienta MANUAL: el autocompositor ya no
    // le pulsa los botones (2026-10-07, ver la creatividad del motor en run-bar.js).
    const markovActions = 0;
    const visualizerActions = mobileSkipVisual ? 0 : (ctx.applyAutoComposerVisualizer?.(genre, intensity) || 0);
    const sonifyActions = (mobileSkipHeavy || (staggerHeavy && heavyPhase !== 2)) ? 0 : (ctx.applyAutoComposerSonify?.(genre, intensity) || 0);
    const thereminActions = (isMobileDevice || !autoComposerThereminEnabled) ? 0 : (ctx.applyAutoComposerThereminParams?.(genre, intensity) || 0);
    const sawbladeActions = (isMobileDevice || !autoComposerSawbladeEnabled) ? 0 : (ctx.applyAutoComposerSawbladeParams?.(genre, intensity) || 0);
    const returnActions = (mobileSkipSecondary || effectiveStableSoundLock) ? 0 : (ctx.applyAutoComposerReturns?.(genre, intensity) || 0);
    const reactorActions = (mobileSkipHeavy || effectiveStableSoundLock) ? 0 : (ctx.applyAutoComposerReactor?.(genre, intensity, isPhraseBoundary) || 0);
    const arpActions = (mobileSkipSecondary || effectiveStableSoundLock) ? 0 : (ctx.applyAutoComposerArpeggiator?.(genre, intensity, isPhraseBoundary) || 0);
    const masterFxActions = (mobileSkipSecondary || effectiveStableSoundLock) ? 0 : (ctx.applyAutoComposerMasterFx?.(genre, intensity) || 0);
    const drumsActions = ctx.applyAutoComposerDrums?.(genre, intensity) || 0;
    const velocityActions = mobileSkipSecondary ? 0 : (ctx.applyAutoComposerVelocity?.(genre, intensity) || 0);
    const songImportActions = (mobileSkipHeavy || (staggerHeavy && heavyPhase !== 3)) ? 0 : (ctx.applyAutoComposerSongImport?.(genre, intensity) || 0);
    const evolveActions = mobileSkipSecondary ? 0 : (ctx.applyAutoComposerEvolve?.(genre, intensity, isPhraseBoundary) || 0);
    const masterEqActions = (mobileSkipHeavy || effectiveStableSoundLock || (staggerHeavy && heavyPhase !== 2)) ? 0 : (ctx.applyAutoComposerMasterEqPresets?.(genre, intensity, isPhraseBoundary) || 0);
    // isPhraseBoundary (07-30): era el ÚNICO de este bloque que no lo recibía, y dentro
    // carga presets de macro A/B — un salto de timbre entero — a mitad de frase. Sus
    // vecinos (voiceMode, scene, masterEq, evolve) ya esperaban la frontera.
    const macroActions = (mobileSkipSecondary || effectiveStableSoundLock) ? 0 : (ctx.applyAutoComposerMacro?.(genre, intensity, isPhraseBoundary) || 0);
    const voiceModeActions = (mobileSkipHeavy || effectiveStableSoundLock || (staggerHeavy && heavyPhase !== 0)) ? 0 : (ctx.applyAutoComposerVoiceMode?.(genre, intensity, isPhraseBoundary) || 0);
    const sceneActions = (mobileSkipHeavy || (staggerHeavy && heavyPhase !== 3)) ? 0 : (ctx.applyAutoComposerSceneTransitions?.(genre, intensity, isPhraseBoundary) || 0);
    const cueActions = (mobileSkipHeavy || (staggerHeavy && heavyPhase !== 1)) ? 0 : (ctx.applyAutoComposerCue?.(genre, intensity) || 0);
    const clipControlActions = mobileSkipSecondary ? 0 : (ctx.applyAutoComposerClipControl?.(genre, intensity, isPhraseBoundary) || 0);
    const melodyActions = ctx.applyAutoComposerMelodyEnhancement?.(genre, intensity, isPhraseBoundary) || 0;
    const bassPatternActions = mobileSkipSecondary ? 0 : (ctx.applyAutoComposerBassPattern?.(genre, intensity, isPhraseBoundary) || 0);
    const bassRoleActions = mobileSkipSecondary ? 0 : (ctx.applyAutoComposerBassRole?.(genre, intensity, isPhraseBoundary) || 0);

    return {
      harmonyActions,
      markovActions,
      visualizerActions,
      sonifyActions,
      thereminActions,
      sawbladeActions,
      returnActions,
      reactorActions,
      arpActions,
      masterFxActions,
      drumsActions,
      velocityActions,
      songImportActions,
      evolveActions,
      masterEqActions,
      macroActions,
      voiceModeActions,
      sceneActions,
      cueActions,
      clipControlActions,
      melodyActions,
      bassPatternActions,
      bassRoleActions,
    };
  }

  window.AutoDjActionOrchestrator = Object.freeze({
    orchestrateCoreActions,
  });
})();
