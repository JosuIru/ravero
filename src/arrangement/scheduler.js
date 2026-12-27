/**
 * AUTO-MIGRATED: scheduler (Fase 3)
 */
(function() {
  'use strict';

  function scheduler() {
    if (!audioCtx || !state.playing) return;
    // Durante una exportación offline el bucle del export es el ÚNICO que compone: si el
    // planificador siguiera aquí, programaría una segunda canción dentro del render (el
    // audioCtx es el offline). Ver offline-song-export.js.
    if (window.__exportOfflineEnCurso === true) return;
    // FIX: Si el worklet de transporte está activo, no procesar aquí (evita doble triggering)
    if (transportWorkletReady && transportWorkletNode) {
      // El worklet ya está manejando los ticks, detener el scheduler fallback
      clearTransportTimer();
      return;
    }
    updateAutoComposerTempoRamp();
    // Protección contra desincronización (especialmente en móvil)
    // Si el lag es muy alto, resincronizar en lugar de intentar recuperar.
    // OJO DISFRAZ: en deploy IS_MOBILE_DEVICE=false en teléfonos reales → los umbrales/candados
    // móviles estaban MUERTOS en producción. __NGM_REAL_MOBILE (shim del build) ve el móvil real.
    const esMovilRealSched = IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true;
    const maxLagMs = esMovilRealSched ? 160 : 320;
    const currentLag = (audioCtx.currentTime - state.nextNoteTime) * 1000;
    // SALUD DEL PLANIFICADOR, PARA QUE ALGUIEN LA MIRE (2026-09-04). Este lag es la medida
    // exacta de lo que el usuario oye como "se ralentizan las pistas": el scheduler no se
    // disparó a tiempo y las notas se programan tarde. Llevaba tiempo calculándose y
    // muriendo aquí dentro —variable local, un console.warn cada 10 s— así que ni el panel
    // ni nadie podía verlo. Cuatro números, actualizados en el sitio donde ya se calculan.
    if (!window.SchedulerSalud) window.SchedulerSalud = { ultimoLagMs: 0, peorLagMs: 0, resyncs: 0, criticos: 0 };
    window.SchedulerSalud.ultimoLagMs = Math.round(currentLag);
    if (currentLag > window.SchedulerSalud.peorLagMs) window.SchedulerSalud.peorLagMs = Math.round(currentLag);
    if (currentLag > maxLagMs) {
      window.SchedulerSalud.resyncs += 1;
      // Resincronizar: saltar al tiempo actual en lugar de intentar recuperar
      state.nextNoteTime = audioCtx.currentTime + 0.05;
      schedulerResyncStrikeCount += 1;
      if (esMovilRealSched && state.autoComposerEnabled && state.autoComposerMobileBpmHoldEnabled) {
        const lockBars = currentLag > 420 ? 16 : (currentLag > 300 ? 12 : 8);
        autoComposerMobileBpmLockBars = Math.max(autoComposerMobileBpmLockBars, lockBars);
      }
      const criticalLagMs = esMovilRealSched ? 420 : 320;
      if (currentLag >= criticalLagMs) {
        schedulerCriticalLagStrikeCount = Math.min(10, schedulerCriticalLagStrikeCount + 1);
        window.SchedulerSalud.criticos += 1;
      } else {
        schedulerCriticalLagStrikeCount = Math.max(0, schedulerCriticalLagStrikeCount - 1);
      }
      const now = performance.now();
      if (now - schedulerLastResyncLogAt > 10000) {
        console.warn(`[Scheduler] Resync: lag ${Math.round(currentLag)}ms`);
        schedulerLastResyncLogAt = now;
      }
      if (schedulerCriticalLagStrikeCount >= 3) {
        runAudioStabilityMaintenanceGuarded({ aggressive: true });
        // Prestado, no para siempre: se devuelve tras un rato sin atasco (congelado-prestado.js).
        window.CongeladoPrestado?.congelar('lag crítico', { perfil: performanceProfile, tiempoDeAudio: audioTimingMode });
        if (performanceProfile !== "eco") setPerformanceProfile("eco", { refresh: false });
        if (audioTimingMode !== "eco") setAudioTimingMode("eco");
        if (state.autoComposerEnabled) {
          state.autoComposerStableSoundLock = true;
          // En el teléfono, además, la composición se aplana (allí el hilo de audio no da para más). En un
          // ordenador ya no (plan de fluidez 2.2, 11-03): perfil eco y sonido congelado son coste, no música.
          if (esMovilRealSched) {
            state.autoComposerUltraStableMode = true;
            state.autoComposerIntensity = Math.min(0.34, Number(state.autoComposerIntensity) || 0.34);
            state.autoComposerBars = Math.max(4, Number(state.autoComposerBars) || 4);
          }
          refreshAutoComposerControls();
          refreshAutoComposerStatus("Auto DJ: protección por lag crítico");
        }
        schedulerCriticalLagStrikeCount = 0;
      }
      if (schedulerResyncStrikeCount >= 4) {
        schedulerResyncStrikeCount = 0;
        const safeLookAheadMs = Math.max(esMovilRealSched ? 28 : 24, Number(state.lookAheadMs) || 25);
        state.scheduleAhead = Math.max(Number(state.scheduleAhead) || 0.12, esMovilRealSched ? 0.24 : 0.18);
        const lookAheadChanged = Math.abs((Number(state.lookAheadMs) || 0) - safeLookAheadMs) > 0.001;
        if (lookAheadChanged) {
          state.lookAheadMs = safeLookAheadMs;
          setTransportTimer(safeLookAheadMs);
        }
      }
    } else {
      schedulerCriticalLagStrikeCount = Math.max(0, schedulerCriticalLagStrikeCount - 1);
    }
    // Limitar pasos por ciclo según modo para evitar saturación/cortes
    const baseMaxSteps = getPerformanceRuntimeBudget().schedulerMaxSteps;
    const mobileStabilizing = isMobilePlayStabilizing();
    const maxStepsPerCycle = Math.max(1, baseMaxSteps - (audioStressProtectionActive ? 1 : 0) - (mobileStabilizing ? 1 : 0));
    const stepDur = stepDuration();
    // FIX: Validar tiempos del scheduler para evitar errores de AudioBufferSourceNode
    if (!Number.isFinite(stepDur) || stepDur <= 0) {
      console.warn('[scheduler] stepDur inválido:', stepDur);
      return;
    }
    if (!Number.isFinite(state.nextNoteTime)) {
      console.warn('[scheduler] nextNoteTime inválido, reseteando a currentTime');
      state.nextNoteTime = audioCtx.currentTime;
    }
    let stepsThisCycle = 0;
    // COLCHÓN DEL EMPALME (03-10, «cuando cambio de género hay un parón»): el cambio de género se
    // hace en el primer paso del compás nuevo y bloquea 100-350 ms, con solo 0,12 s de notas por
    // delante. Mientras haya un cambio PENDIENTE se programa más adelantado: cuando llega el
    // trabajo pesado ya hay música en cola para cubrirlo, sin parón ni notas amontonadas.
    // Y CON EL AUTODJ SONANDO SOLO, colchón de crucero (ColchonAdaptativo, src/ui/colchon-adaptativo.js, plan de
    // fluidez 1.2): que otro programa le quite el núcleo al hilo principal medio segundo no deja sin notas.
    const colchonDeCrucero = Number(window.ColchonAdaptativo?.segundosDeMas?.()) || 0;
    const colchon = Math.max(colchonDelEmpalme(), colchonDeCrucero);
    const saltoDelMargen = Number(window.MargenDeSalida?.adelantoDeMasS()) || 0;   // el reloj a saltos del búfer amplio
    while (state.nextNoteTime < audioCtx.currentTime + state.scheduleAhead + colchon + saltoDelMargen && stepsThisCycle < (colchon ? maxStepsPerCycle + 2 : maxStepsPerCycle)) {
      const lagMs = Math.max(0, (audioCtx.currentTime - state.nextNoteTime) * 1000);
      performanceMonitorSchedulerLagEma = performanceMonitorSchedulerLagEma
        ? performanceMonitorSchedulerLagEma * 0.82 + lagMs * 0.18
        : lagMs;
      if (lagMs > performanceMonitorSchedulerLagPeak) performanceMonitorSchedulerLagPeak = lagMs;
      // BLINDAJE ANTI-SILENCIO: una excepción en la generación/disparo de UN paso NO debe
      // matar el scheduler. Sin el try/catch, si runSequencerStep lanzaba (p.ej. un clip/nota
      // que falla intermitentemente), la excepción salía del bucle ANTES de avanzar
      // nextNoteTime → el setInterval reintentaba el MISMO paso cada tick, sin avanzar nunca →
      // "se queda sin sonido aunque sigue funcionando" hasta recargar. Ahora se omite el paso
      // malo, se loguea (rate-limited) y el tiempo AVANZA igual → el scheduler se autorrecupera.
      try {
        // CLAMP ANTI-SILENCIO POR BLOQUEO DEL HILO: si algo bloquea el hilo principal (un
        // probe pesado, GC churn, UI), el setInterval del scheduler no se dispara a tiempo →
        // al reanudar, nextNoteTime queda en el PASADO (currentTime ya avanzó) → las voces se
        // programan con su envolvente (~12ms) ya terminada = MUDAS, aunque todo lo demás esté
        // sano (synth/routing/gain OK; verificado: runSequencerStep manual a tiempo bueno SÍ
        // suena). Re-anclamos el tiempo de disparo a un futuro inmediato → la voz suena en vez
        // de quedar muda. Inofensivo cuando nextNoteTime ya es futuro (normal).
        // CORRER LA REJILLA (02-10) quitaba las ráfagas, pero en cada cambio de género (un empalme de
        // 100-350 ms) dejaba un PARÓN que se oye mucho más (03-10, el usuario: «hay un parón, no mola
        // en absoluto»). Retirado: el knob RELOJ_SIN_RAFAGAS que lo devolvía se inlineó el 2026-10-24.
        const playStep = Math.max(state.nextNoteTime, audioCtx.currentTime + 0.003);
        runSequencerStep(state.step, playStep);
      } catch (stepErr) {
        const nowErr = performance.now();
        if (nowErr - (window.__schedulerStepErrLogAt || 0) > 5000) {
          console.error('[scheduler] paso falló — se omite y continúa (anti-silencio):', stepErr);
          window.__schedulerStepErrLogAt = nowErr;
        }
      }
      // La duración se relee tras cada paso: run-bar cambia el tempo en el último del compás (ritardando, rampa,
      // cara nueva) y con el colchón del empalme quedan muchos pasos por programar en esta misma pasada.
      const duracionVigenteDelPaso = stepDuration();
      state.nextNoteTime += Number.isFinite(duracionVigenteDelPaso) && duracionVigenteDelPaso > 0 ? duracionVigenteDelPaso : stepDur;
      if ((!transportWorkletReady || !transportWorkletNode) && arrangementState?.enabled) {
        const loopStartStep = Math.max(0, Math.floor((arrangementState.loopStart || 0) * STEPS));
        // FIX: Usar loopEnd si está definido, sino usar la longitud del arrangement
        const effectiveLoopEnd = arrangementState.loopEnabled
          ? (arrangementState.loopEnd || arrangementState.length || 64)
          : (arrangementState.length || 64);
        const loopEndStep = Math.max(loopStartStep + 1, Math.floor(effectiveLoopEnd * STEPS));
        const reachedLoopEnd = Number(state.playbackStepCounter) >= loopEndStep;
        if (reachedLoopEnd) {
          // Reiniciar al inicio del loop si está habilitado, o al bar 0 si no
          const restartStep = arrangementState.loopEnabled ? loopStartStep : 0;
          state.playbackStepCounter = restartStep;
          state.step = restartStep % STEPS;
        } else {
          state.step = (state.step + 1) % STEPS;
        }
      } else {
        state.step = (state.step + 1) % STEPS;
      }
      stepsThisCycle++;
    }
    if (stepsThisCycle >= maxStepsPerCycle) {
      const hardBehindMs = (audioCtx.currentTime - state.nextNoteTime) * 1000;
      if (hardBehindMs > (esMovilRealSched ? 140 : 110)) {
        // Corte de catch-up excesivo: priorizamos estabilidad frente a rellenar backlog.
        state.nextNoteTime = audioCtx.currentTime + Math.min(0.05, stepDur * 0.5);
        schedulerResyncStrikeCount = Math.min(10, schedulerResyncStrikeCount + 1);
        const now = performance.now();
        if (now - schedulerLastResyncLogAt > 12000) {
          console.warn(`[Scheduler] Catch-up cut: lag ${Math.round(hardBehindMs)}ms`);
          schedulerLastResyncLogAt = now;
        }
      }
    }
  }

  // 0,35 → 0,9 s EN EL COMPÁS ANTERIOR AL EMPALME (2026-10-26, «al cambiar de géneros a veces se producen parones»).
  // Medido con el perfilador: el empalme (resolverCambioDeGeneroPendiente → applyAutoComposerGenreImmediate +
  // ensureAutoDjArrangementSeed) es UNA tarea de 106-145 ms con CPU ×1, 490-682 ms con ×2 y hasta 1.250 ms con ×4.
  // Con 0,35 + 0,3 de lookahead = 0,65 s en cola, a ×2 se salvaba por 44 ms y a ×4 la rejilla saltaba: el «a veces»
  // depende de la cara y de la máquina. Con 0,9 + 0,3 = 1,2 s cubre ×2 de sobra y casi todo ×4. Lo que se adelanta
  // son pasos YA compuestos del género que sale (no cambia ninguna nota). Solo en ese compás: la espera de un cambio
  // manual dura hasta 8 compases y con 1,2 s de cola el mando respondería tarde todo ese rato.
  const COLCHON_DEL_EMPALME_S = 0.9;
  const COLCHON_DE_ESPERA_S = 0.35;
  /** ¿El empalme cae al empezar el compás que viene? run-bar anota si llega en el próximo ciclo; este es su último compás. */
  function empalmeEnElProximoCompas() {
    const anotado = state.__empalmeEnElProximoCiclo;
    // Sin cuenta para ESTE género (encolado a mitad de ciclo) se supone que llega: equivocarse cuesta un compás de cola larga.
    if (anotado && anotado.genero === state.autoComposerPendingGenre && anotado.llega === false) return false;
    const compasesPorCiclo = Math.max(1, Number(state.autoComposerBars) || 4);
    return (Number(state.autoComposerBarCounter) || 0) >= compasesPorCiclo - 1;
  }
  // …Y LOS PRIMEROS COMPASES DE LA CANCIÓN NUEVA (medido a CPU ×4 en el mismo pase): tras el empalme,
  // ensureAutoDjArrangementSeed recompone en el mantenimiento de los compases siguientes (300-770 ms cada vez,
  // 2-8 s después del cambio). El colchón grande sigue ahí durante esos compases.
  const COMPASES_DE_COLCHON_TRAS_EL_EMPALME = 4;
  /** Cuánta música programar de más: grande alrededor del empalme, la de siempre mientras se espera, nada si no viene ninguno. */
  function colchonDelEmpalme() {
    const pendiente = state.autoComposerPendingGenre;
    if (pendiente && pendiente !== state.autoComposerGenre) {
      return empalmeEnElProximoCompas() ? COLCHON_DEL_EMPALME_S : COLCHON_DE_ESPERA_S;
    }
    if (state.autoComposerEnabled !== true) return 0;
    if ((Number(state.autoComposerBarsSinceGenreChange) || 0) < COMPASES_DE_COLCHON_TRAS_EL_EMPALME) return COLCHON_DEL_EMPALME_S;
    if (window.__ultimoGeneroAplicadoTimbres && window.__ultimoGeneroAplicadoTimbres !== state.autoComposerGenre) return COLCHON_DE_ESPERA_S;
    return 0;
  }

  window.scheduler = scheduler;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] scheduler cargado');
})();
