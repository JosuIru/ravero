(function () {
  "use strict";

  function evaluatePerformanceGuard(ctx) {
    const state = ctx.state;
    const isMobileDevice = Boolean(ctx.isMobileDevice);
    const globalAudioStress = Boolean(ctx.audioStressProtectionActive);
    const lagPressure = Number(ctx.performanceMonitorSchedulerLagEma) || 0;
    // 'eco' cuenta como presión SOLO en un móvil de verdad (el deploy disfraza IS_MOBILE_DEVICE=false en
    // teléfonos reales; __NGM_REAL_MOBILE lo corrige). En un PC de ≤4 núcleos el arranque pone 'eco' para
    // siempre y eso, contado como presión, recortaba la composición sin atasco ninguno (11-03, plan de
    // fluidez fase 2: la música es la misma en cualquier PC; 'eco' en escritorio es solo coste de render).
    const esMovilDeVerdad = isMobileDevice || window.__NGM_REAL_MOBILE === true;
    const presionMedida = lagPressure > (isMobileDevice ? 24 : 18) || globalAudioStress;
    const highPressure = presionMedida
      || (ctx.performanceProfile === "eco" && esMovilDeVerdad)
      || globalAudioStress
      || Boolean(ctx.mobilePlayWarmupActive);
    const overloadFreeze = lagPressure > (isMobileDevice ? 48 : 38)
      || (Number(ctx.schedulerResyncStrikeCount) || 0) >= 2;

    if (overloadFreeze) {
      // PRIMER ESCALÓN (2026-09-09): antes de tocar la música, soltar el lastre de DSP — la voz
      // económica, los LFO por nota, el movimiento de filtro y la atmósfera. Es mucha CPU por
      // nota y casi nada de música. El freeze de abajo aplanaba la COMPOSICIÓN de entrada
      // (intensidad 0,32 + arreglo mínimo) manteniendo intacto todo lo caro: estaba al revés, y
      // es lo que el usuario oyó en un PC flojo como "suena muy pobre en composición".
      // Si ya se alivió antes y el planificador sigue atascado, intentar() da false y cae al
      // freeze de siempre, intacto. Ver src/core/alivio-de-carga.js.
      if (window.AlivioDeCarga && typeof window.AlivioDeCarga.intentar === 'function'
          && window.AlivioDeCarga.intentar()) {
        ctx.runAudioStabilityMaintenanceGuarded?.({ aggressive: true });
        ctx.refreshAutoComposerStatus?.("Auto DJ: aligerando (sin tocar la composición)");
        return { aborted: true };
      }
      ctx.runAudioStabilityMaintenanceGuarded?.({ aggressive: true });
      window.CongeladoPrestado?.congelar('freeze anti-saturación', { perfil: ctx.performanceProfile, tiempoDeAudio: ctx.audioTimingMode });
      state.autoComposerStableSoundLock = true;
      if (esMovilDeVerdad) {
        // El teléfono sigue con el freeze de siempre: allí el hilo de audio no da para más voces.
        state.autoComposerUltraStableMode = true;
        state.autoComposerIntensity = Math.min(0.32, Number(state.autoComposerIntensity) || 0.32);
        ctx.applyAutoDjArrangementEvolution?.({
          isPhraseBoundary: true,
          startupWarmupActive: false,
          mobileRecoveryMode: false,
          effectiveStableSoundLock: false,
          forceMinimal: true,
        });
      } else if (typeof window.applyAudioStressProtection === 'function') {
        // EN UN ORDENADOR EL FREEZE YA NO TOCA LA MÚSICA (2026-11-03, plan de fluidez 2.2): intensidad 0,32 y
        // arreglo mínimo era «compone pobre en PCs flojos». Lo que se suelta es coste de RENDER —topes de voces,
        // perfil eco, sin cargar timbres nuevos (sonido congelado, que no se oye: suena lo mismo que sonaba)—
        // y este ciclo no compone (aborted), que es el respiro del hilo principal. Prestado: vuelve solo.
        window.applyAudioStressProtection(true, { lagPeak: lagPressure });
      }
      if ((Number(state.autoComposerCycleCounter) || 0) % 2 === 0) {
        ctx.refreshAutoComposerControls?.();
        ctx.refreshAutoComposerStatus?.("Auto DJ: freeze anti-saturación");
      }
      return { aborted: true };
    }

    // Y se devuelve lo prestado: el alivio es un préstamo, no una degradación permanente (la
    // crítica que se le hace al modo eco, que baja la calidad y no la recupera nunca).
    if (window.AlivioDeCarga && typeof window.AlivioDeCarga.alRespirar === 'function') {
      try { window.AlivioDeCarga.alRespirar(highPressure); }
      catch (e) { window.RedDeFallos?.avisar(e, 'AlivioDeCarga.alRespirar'); }
    }
    // Y el congelado de la composición, también prestado: vuelve tras 24 compases sin presión MEDIDA, en frontera de frase.
    try { window.CongeladoPrestado?.alRespirar(presionMedida); }
    catch (e) { window.RedDeFallos?.avisar(e, 'CongeladoPrestado.alRespirar'); }

    const maintenanceFixes = ctx.startupWarmupActive
      ? 0
      : (ctx.runAutoDjSessionMaintenance?.({ highPressureHint: highPressure }) || 0);

    let consecutiveHighPressureCycles = Number(ctx.autoComposerConsecutiveHighPressureCycles) || 0;
    let mobileRecovery = Boolean(ctx.autoComposerMobileRecoveryMode);
    let mobileTempoFreezeCycles = Number(ctx.autoComposerMobileTempoFreezeCycles) || 0;
    let lastHardRecoveryAt = Number(ctx.autoComposerMobileLastHardRecoveryAt) || 0;

    if (isMobileDevice) {
      if (highPressure) consecutiveHighPressureCycles = Math.min(24, consecutiveHighPressureCycles + 1);
      else consecutiveHighPressureCycles = Math.max(0, consecutiveHighPressureCycles - 1);

      if (lagPressure > 36 || consecutiveHighPressureCycles >= 4) mobileRecovery = true;
      if (mobileRecovery && lagPressure < 14 && consecutiveHighPressureCycles === 0) mobileRecovery = false;

      if (lagPressure > 42 || consecutiveHighPressureCycles >= 6) {
        mobileTempoFreezeCycles = Math.min(16, mobileTempoFreezeCycles + 2);
      } else {
        mobileTempoFreezeCycles = Math.max(0, mobileTempoFreezeCycles - 1);
      }

      const nowMs = Date.now();
      if ((lagPressure > 46 || consecutiveHighPressureCycles >= 8) && nowMs - lastHardRecoveryAt > 18000) {
        lastHardRecoveryAt = nowMs;
        ctx.runAudioStabilityMaintenanceGuarded?.({ aggressive: true });
        if (ctx.performanceProfile !== "eco") ctx.setPerformanceProfile?.("eco", { refresh: false });
        if (ctx.audioTimingMode !== "eco") ctx.setAudioTimingMode?.("eco", { save: true });
        ctx.refreshAutoComposerStatus?.("auto recovery movil");
      }
    } else {
      consecutiveHighPressureCycles = 0;
      mobileRecovery = false;
      mobileTempoFreezeCycles = 0;
    }

    const mobileRecoveryMode = Boolean(isMobileDevice && mobileRecovery);
    const mobileTempoFreeze = Boolean(isMobileDevice && mobileTempoFreezeCycles > 0);
    const mobileBpmLockActive = Boolean(isMobileDevice && state.autoComposerMobileBpmHoldEnabled && (Number(ctx.autoComposerMobileBpmLockBars) || 0) > 0);
    const effectiveStableSoundLock = Boolean(
      ctx.stableSoundLock || mobileRecoveryMode || ctx.startupWarmupActive || globalAudioStress
    );

    const skipSecondaryModulo = Math.max(1, Math.round((isMobileDevice
      ? (ctx.startupWarmupActive ? 8 : (mobileRecoveryMode ? 10 : (highPressure ? 6 : 4)))
      : (ctx.startupWarmupActive ? 4 : (highPressure ? 3 : 2))) * (Number(ctx.behaviorSkipBias) || 1)));
    const skipVisualModulo = Math.max(1, Math.round((isMobileDevice
      ? (ctx.startupWarmupActive ? 12 : (mobileRecoveryMode ? 14 : (highPressure ? 8 : 6)))
      : (ctx.startupWarmupActive ? 6 : (highPressure ? 4 : 3))) * (Number(ctx.behaviorSkipBias) || 1)));
    const skipHeavyModulo = Math.max(1, Math.round((isMobileDevice
      ? (ctx.startupWarmupActive ? 16 : (mobileRecoveryMode ? 18 : (highPressure ? 10 : 8)))
      : (ctx.startupWarmupActive ? 8 : (highPressure ? 5 : 4))) * (Number(ctx.behaviorSkipBias) || 1)));

    const cycleCounter = Number(state.autoComposerCycleCounter) || 0;
    const mobileSkipSecondary = ctx.startupWarmupActive || cycleCounter % skipSecondaryModulo !== 0;
    const mobileSkipVisual = ctx.startupWarmupActive || globalAudioStress || Boolean(ctx.visualizerPaused) || cycleCounter % skipVisualModulo !== 0;
    const mobileSkipHeavy = ctx.startupWarmupActive || cycleCounter % skipHeavyModulo !== 0;
    const heavyPhase = cycleCounter % 4;
    const staggerHeavy = Boolean(isMobileDevice || highPressure || ctx.startupWarmupActive || mobileRecoveryMode || mobileTempoFreeze);

    return {
      aborted: false,
      globalAudioStress,
      lagPressure,
      highPressure,
      maintenanceFixes,
      mobileRecoveryMode,
      mobileTempoFreeze,
      mobileBpmLockActive,
      effectiveStableSoundLock,
      mobileSkipSecondary,
      mobileSkipVisual,
      mobileSkipHeavy,
      heavyPhase,
      staggerHeavy,
      autoComposerConsecutiveHighPressureCycles: consecutiveHighPressureCycles,
      autoComposerMobileRecoveryMode: mobileRecovery,
      autoComposerMobileTempoFreezeCycles: mobileTempoFreezeCycles,
      autoComposerMobileLastHardRecoveryAt: lastHardRecoveryAt,
    };
  }

  window.AutoDjPerformanceGuard = Object.freeze({
    evaluatePerformanceGuard,
  });
})();
