/**
 * AUTO-MIGRATED: getAutoComposerMacroHarmonyRoot (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerMacroHarmonyRoot(profile, macroState, options = {}) {
    // ENSAMBLE (05-10, src/mando/mando-companero.js): con otro Ravero máster, la tónica es la suya y no
    // viaja por fases (sus acordes ya llegan compás a compás). Medido: si viajaba, el reconciliador
    // de tónica transponía los clips escritos con las raíces del máster (−3 semitonos, 0 de 4 compases).
    const casaExterna = window.AlineacionExterna?.casaTonal?.();
    if (Number.isFinite(casaExterna)) return casaExterna;
    const roots = Array.isArray(profile?.roots) ? profile.roots : [];
    if (!roots.length) return null;
    const phaseKey = macroState?.phase || state.autoComposerMacroPhase || "groove";
    const elapsedBars = Math.max(0, Math.floor(Number(macroState?.elapsedBars) || 0));
    const phraseBars = Math.max(1, Math.round(Number(options.phraseBars) || Number(state.autoComposerBars) || 4));
    const progressionIdx = Math.floor(elapsedBars / phraseBars);
    const offsets = getAutoComposerMacroHarmonyOffsets(
      phaseKey,
      options.songForm || state.autoComposerSongForm,
      options.genreKey || state.autoComposerGenre,
      options.sectionName || "loop",
    );
    const offset = Number(offsets[progressionIdx % Math.max(1, offsets.length)]) || 0;
    const currentRoot = Math.max(24, Math.min(84, Math.round(Number(state.autoComposerPhraseRoot) || 48)));
    const currentBase = Math.max(24, Math.min(84, Math.round(Number(state.autoComposerMacroBaseRoot) || currentRoot)));
    // TÓNICA DE ARRANQUE (2026-07-28). Al empezar una canción no hay ni macroBaseRoot ni
    // phraseRoot, así que currentRoot caía a su valor por defecto —48, o sea DO— y de ahí se
    // elegía "la raíz del pool más cercana a Do". Como el resultado se guarda en
    // macroBaseRoot y manda sobre el sorteo de apply-instrument-layer (que llega después y
    // ve forcedRoot), TODAS las canciones acababan ancladas a Do: eval:patologias lo medía
    // como 6 de 8 canciones en Do con 6 modos distintos — variaba el color, nunca la altura.
    // Sin tónica previa se SORTEA del pool del género; con ella, se respeta (una canción en
    // marcha no se transpone sola).
    const hayTonicaPrevia = Number.isFinite(Number(state.autoComposerPhraseRoot));
    const raizDeArranque = () => {
      const elegida = (typeof pickRandomEntry === 'function') ? Number(pickRandomEntry(roots, 48)) : NaN;
      return Number.isFinite(elegida) ? elegida : pickClosestRootFromPool(currentRoot, roots, 48);
    };
    // CASA POR CANCIÓN (2026-08-22). macroBaseRoot se fijaba UNA vez (app-state 48, o el
    // reset de sesión) y no se volvía a tocar: el reroll elige tónica nueva para cada tema,
    // pero la progresión lenta de fases seguía refiriéndose a la casa de la PRIMERA canción
    // de la sesión — y al comprometerse en cada frontera de frase arrastraba phraseRoot de
    // vuelta hacia ella. Ahora, cuando cambia el contador de canción, la casa es la tónica
    // que el reroll acaba de elegir. Dentro de la canción sigue sin moverse sola.
    const contadorDeCancion = Number(state.autoComposerSongCounter) || 0;
    const cancionNueva = state.autoComposerMacroBaseSongCounter !== contadorDeCancion;
    const baseRoot = (cancionNueva && hayTonicaPrevia)
      ? pickClosestRootFromPool(currentRoot, roots, 48)
      : (Number.isFinite(Number(state.autoComposerMacroBaseRoot))
        ? currentBase
        : (hayTonicaPrevia ? pickClosestRootFromPool(currentRoot, roots, 48) : raizDeArranque()));
    state.autoComposerMacroBaseRoot = baseRoot;
    state.autoComposerMacroBaseSongCounter = contadorDeCancion;
    // PLAN TONAL (tonal-plan.js, 2026-08-22): la CASA puede irse a una tonalidad emparentada
    // en una sección concreta y volver. Se decide ahí; aquí solo se consulta qué casa toca
    // ahora. macroBaseRoot sigue siendo la casa ORIGINAL (para que la vuelta sea exacta);
    // los offsets de fase —la progresión lenta— se aplican sobre la casa del momento.
    const casaDelMomento = (typeof window.casaTonalActual === 'function')
      ? window.casaTonalActual(phaseKey, options.sectionName) : null;
    const casaEfectiva = (casaDelMomento !== null && Number.isFinite(Number(casaDelMomento))) ? Number(casaDelMomento) : baseRoot;
    // La cara de casa quieta (tonal-plan.js) tampoco hace el viaje lento de fases: el bordón es el mismo de principio a fin.
    if (window.planTonalDeLaCancion?.()?.viaje === 'quieto') return casaEfectiva;
    return pickClosestRootFromPool(casaEfectiva + offset, roots, casaEfectiva);
  }

  window.getAutoComposerMacroHarmonyRoot = getAutoComposerMacroHarmonyRoot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerMacroHarmonyRoot cargado');
})();
