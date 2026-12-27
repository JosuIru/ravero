(function () {
  "use strict";

  function appendCoreActionDebugEvents(ctx) {
    const pushDebug = ctx.pushDebug;
    if (typeof pushDebug !== "function") return;

    if (ctx.maintenanceFixes > 0) pushDebug(`maint ${ctx.maintenanceFixes}`);
    if (ctx.ritualDriftApplied) pushDebug("ritual drift");
    if (ctx.transitionCueTriggered) pushDebug("transition cue");
    if (ctx.harmonyActions > 0) pushDebug(`harmony ${ctx.harmonyActions}`);
    if (ctx.markovActions > 0) pushDebug(`markov ${ctx.markovActions}`);
    if (ctx.visualizerActions > 0) pushDebug(`viz ${ctx.visualizerActions}`);
    if (ctx.sonifyActions > 0) pushDebug(`sonify ${ctx.sonifyActions}`);
    if (ctx.thereminActions > 0) pushDebug(`theremin ${ctx.thereminActions}`);
    if (ctx.sawbladeActions > 0) pushDebug(`sawblade ${ctx.sawbladeActions}`);
    if (ctx.returnActions > 0) pushDebug(`returns ${ctx.returnActions}`);
    if (ctx.reactorActions > 0) pushDebug(`reactor ${ctx.reactorActions}`);
    if (ctx.arpActions > 0) pushDebug(`arp ${ctx.arpActions}`);
    if (ctx.masterFxActions > 0) pushDebug(`masterFx ${ctx.masterFxActions}`);
    if (ctx.drumsActions > 0) pushDebug(`drums ${ctx.drumsActions}`);
    if (ctx.velocityActions > 0) pushDebug(`velocity ${ctx.velocityActions}`);
    if (ctx.songImportActions > 0) pushDebug(`song ${ctx.songImportActions}`);
    if (ctx.evolveActions > 0) pushDebug(`evolve ${ctx.evolveActions}`);
    if (ctx.masterEqActions > 0) pushDebug(`meq ${ctx.masterEqActions}`);
    if (ctx.macroActions > 0) pushDebug(`macro ${ctx.macroActions}`);
    if (ctx.voiceModeActions > 0) pushDebug(`voice ${ctx.voiceModeActions}`);
    if (ctx.sceneActions > 0) pushDebug(`scene ${ctx.sceneActions}`);
    if (ctx.cueActions > 0) pushDebug(`cue ${ctx.cueActions}`);
    if (ctx.clipControlActions > 0) pushDebug(`clip ${ctx.clipControlActions}`);
    if (ctx.melodyActions > 0) pushDebug(`melody ${ctx.melodyActions}`);
  }

  function finalizeCycleReporting(ctx) {
    if (!ctx.isMobileDevice || (ctx.state.autoComposerCycleCounter % (ctx.mobileRecoveryMode ? 4 : 2) === 0)) {
      if (ctx.startupWarmupActive) ctx.refreshAutoComposerStatus(`warmup auto dj (${ctx.autoComposerStartupCyclesLeft})`);
      else ctx.refreshAutoComposerStatus(`generado ${ctx.actions} cambios`);
    }

    if (!ctx.debugActive || !Array.isArray(ctx.debugEvents) || ctx.debugEvents.length === 0) return;

    const hasStyleEvent = ctx.debugEvents.some((item) => String(item).startsWith("style "));
    const hasInstrumentEvent = ctx.debugEvents.some((item) => String(item).startsWith("inst "));
    const hasExpressiveEvent = ctx.debugEvents.some((item) => String(item).startsWith("expressive "));
    const debugType = hasStyleEvent
      ? "style"
      : (hasInstrumentEvent ? "instrument" : (hasExpressiveEvent ? "expressive" : "all"));
    ctx.pushAutoComposerDebugEntry(ctx.debugEvents, debugType);
  }

  window.AutoDjCycleReporter = Object.freeze({
    appendCoreActionDebugEvents,
    finalizeCycleReporting,
  });
})();
