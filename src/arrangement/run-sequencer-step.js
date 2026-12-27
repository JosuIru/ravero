/**
 * AUTO-MIGRATED: runSequencerStep (Fase 3)
 */
(function() {
  'use strict';

  // Lo que programe `componer` cae en `primerTiempo` (rejilla-del-compas.js), no en currentTime.
  function componerEnLaRejilla(primerTiempo, componer) {
    window.RejillaDelCompas?.marcarComposicion(primerTiempo);
    // Un fallo del compositor no se lleva el paso: sin el avance de los relojes, batería y clips quedaban a un paso de
    // distancia el resto de la sesión (2026-12-25, medido en disco: 96 pasos seguidos corridos tras un solo error).
    try { componer(); }
    catch (error) { window.RedDeFallos?.avisar(error, 'el compositor no rompe el paso'); }
    finally { window.RejillaDelCompas?.soltarComposicion(); }
  }

  // El compás 0 se compone antes de sonar (fronteras-de-cancion.js, prepararElCompasCero): una vez por arranque.
  function prepararElCompasCeroSiToca(pasoAbsoluto, pasoEnCompas, time) {
    if (pasoAbsoluto !== 0 || pasoEnCompas !== 0 || !state.autoComposerEnabled || state.__compasCeroPreparado === true
        || window.__RADIO_RENDER_OFFLINE === true || typeof window.FronterasDeCancion?.prepararElCompasCero !== 'function') return;
    state.__compasCeroPreparado = true;
    window.__ultimoPasoProgramadoEn = time - stepDuration();
    componerEnLaRejilla(time, () => window.FronterasDeCancion.prepararElCompasCero());
  }

  // Todo lo que se programe mientras se prepara el paso cae a la hora del paso, no «ya» (rejilla-del-compas.js):
  // con el colchón adaptativo el paso va hasta 0,9 s por delante del audio.
  /** Las capas de color que reciben el paso con el contrato del taller (`disparar`): ninguna tumba el compás. */
  function dispararLasCapasDeColor(seqStep, time, pasoAbsoluto) {
    // El roce de las cuerdas (roce-de-guitarra.js): chirridos al cambiar de acorde y raspados de púa, si suena guitarra.
    if (window.RoceDeGuitarra) {
      try { window.RoceDeGuitarra.disparar(seqStep, time, pasoAbsoluto); } catch (e) { window.RedDeFallos?.avisar(e, 'RoceDeGuitarra.disparar'); }
    }
    // Los gongs, el kane y los bloques de las caras de Asia 🏯 (asia-idioma.js), con el mismo contrato que el taller.
    if (window.AsiaIdioma) {
      try { window.AsiaIdioma.disparar(seqStep, time); } catch (e) { window.RedDeFallos?.avisar(e, 'AsiaIdioma.disparar'); }
    }
    // El coro de voces (coro-de-voces.js): gente cantando el acorde de la base, solo con su interruptor encendido.
    if (window.CoroDeVoces) {
      try { window.CoroDeVoces.disparar(seqStep, time, pasoAbsoluto); } catch (e) { window.RedDeFallos?.avisar(e, 'CoroDeVoces.disparar'); }
    }
    // El arpa de boca (arpa-de-boca.js): el boing a la tónica en algunas canciones de country, India y balcánica.
    if (window.ArpaDeBoca) {
      try { window.ArpaDeBoca.disparar(seqStep, time); } catch (e) { window.RedDeFallos?.avisar(e, 'ArpaDeBoca.disparar'); }
    }
  }

  function runSequencerStep(step, time) {
    window.RejillaDelCompas?.marcarComposicion(time);
    const memoria = window.getAutoComposerPhaseAtBar;   // en qué fase cae cada compás: se calcula una vez por paso
    memoria?.abrirMemoria?.();
    try { return pasoDelSecuenciador(step, time); }
    finally {
      memoria?.cerrarMemoria?.();
      window.RejillaDelCompas?.soltarComposicion();
    }
  }

  function pasoDelSecuenciador(step, time) {
    const seqStep = Math.max(0, Math.min(STEPS - 1, Number(step)));
    state.step = seqStep;
    const physicalStepBeforeAdvance = Number(state.playbackStepCounter) || 0;
    if (!Number.isFinite(Number(state.autoComposerTransportAbsoluteStep))) {
      state.autoComposerTransportAbsoluteStep = physicalStepBeforeAdvance;
    }
    const absoluteStepBeforeAdvance = Math.max(
      0,
      Number(state.autoComposerTransportAbsoluteStep) || physicalStepBeforeAdvance
    );
    refreshClipHeldRecording();
    // SEMILLA POR PASO (plan de sesiones S1): las notas por probabilidad, el tiempo de cada golpe y la
    // humanización tiran dados al sonar, paso a paso; lo que la interfaz o la cola de fondo gasten en
    // medio no cambia qué suena. Cuenta el paso DENTRO de la canción, como el compás: retomar no lo mueve.
    // Antes, lo que el oyente hizo en ESTE paso si se está repitiendo una sesión (semilla-de-sesion.js).
    if (window.SemillaDeSesion) window.SemillaDeSesion.antesDelPaso(absoluteStepBeforeAdvance, seqStep, STEPS);
    if (state.reactorMacroPlay) {
      const macroPoint = state.reactorMacro[seqStep];
      if (macroPoint) applyReactor(macroPoint.x, macroPoint.y, "macro", { silent: true, record: false });
    }
    prepararElCompasCeroSiToca(absoluteStepBeforeAdvance, seqStep, time);
    scheduleNote(seqStep, time);
    // PERCUSIÓN SECUNDARIA ELECTRÓNICA (shaker/rim/conga/pandereta): va aquí y no en el tick
    // por compás porque necesita el `time` de la REJILLA — sus golpes caen entre los del kit.
    // Mismo camino en directo y en el render offline de la radio.
    if (typeof window.triggerElectronicPercStep === "function") {
      try { window.triggerElectronicPercStep(seqStep, time); } catch (_e) { window.RedDeFallos?.avisar(_e, "nunca tumbar el secuenciador"); }
    }
    // Las máquinas rítmicas de industrial (prensa, motor, robot oxidado): mismo motivo, su golpe va en la rejilla.
    if (window.MaquinasRitmicas) {
      try { window.MaquinasRitmicas.paso(seqStep, time, absoluteStepBeforeAdvance); } catch (error) { window.RedDeFallos?.avisar(error, 'máquinas rítmicas'); }
    }
    // El técnico de dub 🎚 (tecnico-de-dub.js): calla, devuelve y lanza al eco en el `time` exacto del paso.
    if (window.TecnicoDeDub) {
      try { window.TecnicoDeDub.paso(seqStep, time, absoluteStepBeforeAdvance); } catch (error) { window.RedDeFallos?.avisar(error, 'técnico de dub'); }
    }
    // La voz que habla de goa (el «guaguagua» agudo): sus frases empiezan en la rejilla, como las máquinas.
    if (window.VozQueHablaGoa) {
      try { window.VozQueHablaGoa.paso(seqStep, time, absoluteStepBeforeAdvance); } catch (error) { window.RedDeFallos?.avisar(error, 'voz que habla'); }
    }
    // LA MANO TIENE SU PROPIO RELOJ (2026-09-25, oído: "la percusión va forzada, como metida con
    // calzador", en fusión y asiandub). La tabla de asiandub y el bongó/djembé de jungle se
    // disparaban desde triggerHat: solo sonaban en los pasos donde TAMBIÉN tocaba el charles.
    // Medido en directo: en asiandub la darbuka perdía el Tak fuerte del 4 (el charles no toca
    // ahí) y conservaba las sílabas débiles; en fusión indus-jungle, de los ocho golpes del ciclo
    // quedaban tres bongós sueltos y ni el djembé del uno. Un percusionista invitado toca SU ciclo
    // entero; aquí lo recibe del secuenciador, como la percusión electrónica de arriba. El tacet
    // de batería del último compás lo heredaba del charles: ahora se respeta a mano.
    if (!state.__songFinalTacet) {
      if (typeof window.maybeTriggerAsiandubTabla === "function") {
        try { window.maybeTriggerAsiandubTabla(time); } catch (e) { window.RedDeFallos?.avisar(e, 'maybeTriggerAsiandubTabla'); }
      }
      if (typeof window.maybeTriggerJunglePerc === "function") {
        try { window.maybeTriggerJunglePerc(time); } catch (e) { window.RedDeFallos?.avisar(e, 'maybeTriggerJunglePerc'); }
      }
      // El percusionista invitado de la MEZCLA de géneros (percusion-del-alma.js): la mano del alma
      // toca su ciclo entero sobre el beat de la base.
      if (window.PercusionDelAlma) {
        try { window.PercusionDelAlma.disparar(seqStep, time); } catch (e) { window.RedDeFallos?.avisar(e, 'PercusionDelAlma.disparar'); }
      }
      // La 727 de la Makina sobre el 4×4 de algunas caras de house, acid y tech house (percusion-727.js).
      if (window.Percusion727) {
        try { window.Percusion727.disparar(time); } catch (e) { window.RedDeFallos?.avisar(e, 'Percusion727.disparar'); }
      }
      // La campana que tañe sola en los vacíos de dark y sus presencias: latido, respiración y chirrido (miedo-de-dark.js).
      if (window.MiedoDeDark?.alPaso) { try { window.MiedoDeDark.alPaso(seqStep, time, absoluteStepBeforeAdvance); } catch (e) { window.RedDeFallos?.avisar(e, 'MiedoDeDark.alPaso'); } }
      // El taller de industrial (taller-de-industrial.js): prensa, locomotora, taladro… en algunas canciones.
      if (window.TallerDeIndustrial) {
        try { window.TallerDeIndustrial.disparar(seqStep, time, absoluteStepBeforeAdvance); } catch (e) { window.RedDeFallos?.avisar(e, 'TallerDeIndustrial.disparar'); }
      }
      dispararLasCapasDeColor(seqStep, time, absoluteStepBeforeAdvance);
    }
    if (seqStep === STEPS - 1 && state.reactorEvolveEnabled) {
      state.reactorBarsSinceEvolve += 1;
      if (state.reactorBarsSinceEvolve >= state.reactorEvolveBars) {
        state.reactorBarsSinceEvolve = 0;
        evolvePatterns();
      }
    }
    if (seqStep === STEPS - 1) {
      const lagPressure = Number(performanceMonitorSchedulerLagEma) || 0;
      const stressed = audioStressProtectionActive || lagPressure > (IS_MOBILE_DEVICE ? 34 : 26);
      // currentBar = el MISMO compás que leerá runAutoComposerBar/maintenance.
      const currentBarForGate = Math.floor(Math.max(0, absoluteStepBeforeAdvance) / STEPS);
      // En estrés, ejecutar Auto DJ cada 2 compases para reducir picos y evitar cortes.
      // PARIDAD ALINEADA: antes se usaba barCount = currentBar+1 y se disparaba en
      // barCount par ⇔ currentBar IMPAR → todos los gates internos `currentBar % 2 === 0`
      // (siembra, regen por frescura, continuity guard de run-bar-maintenance) quedaban
      // MUERTOS bajo estrés = "el AutoDJ se atasca sin evolución de melodías".
      // LEDGER DE SESIÓN: se registra el compás que ACABA de sonar, y por eso va
      // ANTES de runAutoComposerBar — esa llamada recompone patrones y reescribe el
      // MIDI de los clips gestionados, así que después de ella lo que hay en memoria
      // ya es el compás SIGUIENTE. Es el único sitio del que se puede capturar el
      // pasado del directo: refreshAutoDjManagedClipMidi lo pisa cada compás y la
      // batería no deja rastro en ningún clip.
      if (window.SessionLedger && typeof window.SessionLedger.recordBar === 'function') {
        try { window.SessionLedger.recordBar(currentBarForGate); } catch (_e) { window.RedDeFallos?.avisar(_e, "el registro no rompe el paso"); }
      }
      if (!stressed || (currentBarForGate % 2 === 0)) {
        // SEMILLA POR COMPÁS (plan de sesiones S1): lo que la interfaz gaste al azar entre compases no
        // desvía lo que se compone en este (semilla-de-sesion.js).
        if (window.SemillaDeSesion) { try { window.SemillaDeSesion.antesDelCompas(currentBarForGate); } catch (error) { window.RedDeFallos?.avisar(error, 'semilla del compás'); } }
        // El ancla del paso también ANTES de run-bar (2026-10-21): las capas de audio por compás
        // (telemetría de órbita) la leen desde dentro para programar en la rejilla, y en el
        // render OFFLINE es el único reloj que avanza (currentTime es 0 hasta startRendering).
        window.__ultimoPasoProgramadoEn = time;
        // El compositor prepara el compás SIGUIENTE: lo que programe cae en su primer tiempo, no «ya».
        componerEnLaRejilla(time + stepDuration(), runAutoComposerBar);
      } else if (state.autoComposerEnabled) {
        // EL COMPÁS QUE EL ESTRÉS SALTA TAMBIÉN HA SONADO (2026-11-01): run-bar suma este contador solo cuando
        // corre, y corriendo uno de cada dos el reloj de canción iba a media velocidad frente al macro, que
        // sale de los pasos: la frontera llegaba tarde, con la fase ya dando la vuelta. Se aligera la
        // composición, no el tiempo.
        state.autoComposerBarsSinceGenreChange = (Number(state.autoComposerBarsSinceGenreChange) || 0) + 1;
      }
      // Los golpes de batería que no están en el patrón (baterista de la banda, fantasmas, cadencia) se deciden AHORA
      // para el compás que viene, con su patrón ya escrito (corra o no run-bar: bajo estrés el compás que salta también
      // suena). Ver golpes-del-compas.js.
      try { window.GolpesDelCompas?.prepararCompas(currentBarForGate + 1); } catch (error) { window.RedDeFallos?.avisar(error, 'los golpes del compás no rompen el paso'); }
      // TRAZA DE BATERÍA A PASO 1 (2026-08-05): el grabador integrado en run-bar no
      // registra todos los compases (en la sonda de render-ahead sale ~1 de cada 8) y un
      // outro de 3 compases o un break enmascarado se le escapaban — arco-muerto
      // acusaba/absolvía por azar de muestreo. Este bloque YA es por compás
      // (seqStep === STEPS-1): registrar aquí es barato (hashear 6 arrays de 16) y el
      // gate ya no lleva estado que contaminar. Si run-bar registró este compás con su
      // flag `fill`, el dedupe del grabador conserva esa entrada y descarta esta.
      // ANCLA RÍTMICA PARA LOS ADORNOS (2026-08-05): el tiempo EXACTO del paso, que aquí
      // sí se conoce. Los gestos de DJ (dj-scratch) usaban ctx.currentTime y caían ~1
      // semicorchea corridos por el lookahead del scheduler ("el scratch queda echado ahí").
      window.__ultimoPasoProgramadoEn = time;
      if (window.DRUM_TRACE !== false
          && window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordDrumBar === 'function') {
        try { window.AutoDJCompositionTrace.recordDrumBar({ bar: currentBarForGate }); } catch (_e) { window.RedDeFallos?.avisar(_e, "la traza no rompe el paso"); }
      }
    }
    // === TRANSICIONES DE SECCIÓN (máquina global unificada 2026-07-09) ===
    // El tick vivía SOLO en handleTransportWorkletTick — y el worklet está
    // DESACTIVADO por dropouts (memoria transport-worklet) → los fills/redobles/
    // crash de initiateTransition (telegraf de swap de género, build→drop del
    // autodj-subsystem) llevaban MUERTOS desde entonces. Este runner es el paso
    // compartido de AMBOS transportes: el tick corre aquí y solo aquí.
    if (typeof processTransitionTick === "function") {
      processTransitionTick(seqStep, Math.floor(absoluteStepBeforeAdvance / STEPS));
    }
    state.playbackStepCounter += 1;
    state.autoComposerTransportAbsoluteStep = (Number(state.autoComposerTransportAbsoluteStep) || 0) + 1;   // la siembra pudo rebobinarlo en este paso
    if (seqStep === STEPS - 1) window.runAutoDjBarMaintenance?.abrirLaVentanaSiguiente?.();
  
    // Fallback visual: cuando no hay transport worklet activo, actualizar
    // el playhead del arrangement desde el contador local para mantener
    // visible el progreso de la canción.
    // IMPORTANTE: Usar el valor ACTUAL (después de incrementar) para mostrar la posición correcta
    if ((!transportWorkletReady || !transportWorkletNode) && typeof arrangementState !== "undefined") {
      const currentAbsoluteStep = state.playbackStepCounter;
      const barFromCounter = Math.floor(currentAbsoluteStep / STEPS);
      const stepInBarFromCounter = currentAbsoluteStep % STEPS;
      arrangementState.currentBar = Math.max(0, barFromCounter);
      arrangementState.currentStep = stepInBarFromCounter;
      // Throttle del playhead visual para evitar forced reflows excesivos
      // FIX: Reducir throttle para playhead más suave (de 50ms a 30ms)
      if (!runSequencerStep._lastPlayheadUpdate || performance.now() - runSequencerStep._lastPlayheadUpdate > 30) {
        runSequencerStep._lastPlayheadUpdate = performance.now();
        // Cachear referencia al DOM para evitar getElementById 30+ Hz en el scheduler
        if (runSequencerStep._playheadEl === undefined) {
          runSequencerStep._playheadEl = document.getElementById("arrangementPlayhead") || null;
        }
        if (runSequencerStep._playheadEl) {
          updateArrangementPlayhead(stepInBarFromCounter);
        }
      }
    }
  
    // Procesar nuevos sistemas (Automation, Harmony, AI)
    if (typeof runNewSystemsPerStep === "function") {
      runNewSystemsPerStep(seqStep);
    }
  }

  window.runSequencerStep = runSequencerStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runSequencerStep cargado');
})();
