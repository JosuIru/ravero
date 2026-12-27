/**
 * AUTO-MIGRATED: getAutoComposerSongPlanState (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerSongPlanState(options = {}) {
    const plan = options.plan || getArrangementPlanForStep();
    const songPlan = ensureAutoComposerSongPlanV1(plan, {
      songForm: options.songForm || state.autoComposerSongForm,
      genreKey: options.genreKey || state.autoComposerGenre,
    });
    if (!songPlan) return null;
    // Mismo reloj que el inicio de canción (ver get-context-for-step): el cabezal da la vuelta con la
    // ventana y el inicio se escribe en el transporte absoluto.
    const pasoDelCabezal = Math.max(0, Number(options.stepCounter ?? state.playbackStepCounter) || 0);
    const alPasoMusical = window.normalizarCompasAlRelojMusical?.paso;
    const currentStep = alPasoMusical ? alPasoMusical(pasoDelCabezal) : pasoDelCabezal;
    const startStep = Math.max(0, Number(state.autoComposerSongStartStep) || 0);
    const elapsedBarsAbsolute = Math.max(0, Math.floor((currentStep - startStep) / STEPS));
    const totalBars = Math.max(1, Number(songPlan.totalBars) || 64);
    const cycleIndex = Math.floor(elapsedBarsAbsolute / totalBars);
    const barInSong = elapsedBarsAbsolute % totalBars;
    state.autoComposerSongPlanCycleIndex = cycleIndex;
    const goal = songPlan.goals.find((entry) => barInSong >= entry.startBar && barInSong < entry.startBar + entry.bars)
      || songPlan.goals[songPlan.goals.length - 1]
      || null;
    state.autoComposerSongPlanGoal = goal?.sectionKey || "none";
    return {
      songPlan,
      cycleIndex,
      barInSong,
      goal,
    };
  }

  window.getAutoComposerSongPlanState = getAutoComposerSongPlanState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerSongPlanState cargado');
})();
