/**
 * AUTO-MIGRATED: tuneAutoDjRuntimeCaps (Fase 3)
 */
(function() {
  'use strict';

  function tuneAutoDjRuntimeCaps(lagAvg, lagPeak, fps, audioHealth, hidden) {
    const nowMs = Date.now();
    if (nowMs - autoDjRuntimeCapsLastTuneAt < 900) return;
    autoDjRuntimeCapsLastTuneAt = nowMs;
  
    const autoDjActive = Boolean(state.autoComposerEnabled && state.playing && !hidden);
    const mobileFast = isMobileFastActive();
    if (!autoDjActive) {
      autoDjRuntimeCapsProfile = "default";
      if (autoDjManagedVisualizerPause) {
        const viz = getPerfVisualizerState();
        if (viz?.paused) setVisualizerPaused(false);
        autoDjManagedVisualizerPause = false;
      }
      if (!audioStressProtectionActive && !mobileFast) {
        runtimeMaxDrumVoices = MAX_DRUM_VOICES;
        runtimeMaxInstrumentVoices = MAX_INSTRUMENT_VOICES;
      }
      return;
    }
  
    let nextProfile = "balanced";
    // OJO DISFRAZ DEL DEPLOY: IS_MOBILE_DEVICE=false en teléfonos reales de producción → el tuner
    // aplicaba caps de ESCRITORIO (18/20 voces) en el móvil = entrecortado en géneros densos.
    // __NGM_REAL_MOBILE (shim del build) ve el teléfono de verdad. Sombra local del flag:
    const IS_MOBILE_DEVICE_REAL = IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true;
    // FIX critico movil: valores anteriores (5/4) provocaban saturacion permanente
    // del pool → silencio total. Kick+snare+hihat+clap+bass=5 exacto sin margen.
    // Subidos a 14/10 balanced y pisos a 8/6 en hard.
    // DESKTOP: 12 voces de instrumento se quedaban CORTAS con contenido denso
    // (trance: arp 16/compás + pads sostenidos + rolling bass + lead = ~15-18
    // voces vivas) → robo de voz continuo (corte seco = "chisporroteo") y notas
    // saltadas ("microparones"). MAX_INSTRUMENT_VOICES en desktop es 32; el
    // balanced sube a 20 con margen real.
    let nextDrum = IS_MOBILE_DEVICE_REAL ? 14 : 18;
    let nextInstrument = IS_MOBILE_DEVICE_REAL ? 10 : 20;
    // fps<=0 = medidor rAF muerto (sin datos), NO "0 frames": ignorarlo. Antes
    // forzaba perfil "hard" permanente (voces 10/8) aunque lag/audio fueran perfectos.
    const fpsMeterAlive = Number.isFinite(fps) && fps > 0;
    const hard = audioStressProtectionActive || audioHealth === "clip" || lagPeak > (IS_MOBILE_DEVICE_REAL ? 72 : 58) || (fpsMeterAlive && fps < (IS_MOBILE_DEVICE_REAL ? 15 : 22));
    const medium = !hard && (
      audioHealth === "load"
      || lagPeak > (IS_MOBILE_DEVICE_REAL ? 52 : 42)
      || lagAvg > (IS_MOBILE_DEVICE_REAL ? 30 : 24)
      || (fpsMeterAlive && fps < (IS_MOBILE_DEVICE_REAL ? 22 : 30))
    );

    if (hard) {
      nextProfile = "hard";
      nextDrum = IS_MOBILE_DEVICE_REAL ? 10 : 12;
      nextInstrument = IS_MOBILE_DEVICE_REAL ? 7 : 12;
    } else if (medium) {
      nextProfile = "medium";
      nextDrum = IS_MOBILE_DEVICE_REAL ? 12 : 14;
      nextInstrument = IS_MOBILE_DEVICE_REAL ? 8 : 16;
    } else if (mobileFast) {
      nextProfile = "mobile-fast";
      nextDrum = 10;
      nextInstrument = 7;
    }

    // TECHO ULTRALITE (cap de admisión, 2026-07-08): en el tier 3 el balanced
    // móvil (14/10) sigue siendo demasiado para el hilo de audio de los móviles
    // que llegaron ahí ("un poco mejor" pero petardea). Techo duro 9/6 — el kit
    // completo (5 voces drums) + bajo + lead + un acompañamiento caben; la
    // densidad extra ya la recorta el compositor ULTRALITE.
    // Modo móvil honesto ⟹ ULTRALITE (se activa en audio-engine-lite), así que el techo
    // de instrumento cae a 6 por esta misma rama. CORRECCIÓN medida en dispositivo: el cap
    // a 4 que probamos causaba "trompicones" (documentado: 4 agota el cupo y el robo corta
    // el lead a mitad); con supersaw/PWM fuera, 6 voces simples pesan menos que 4 supersaw.
    if (window.AUDIO_ENGINE_ULTRALITE === true) {
      nextDrum = Math.min(nextDrum, 9);
      nextInstrument = Math.min(nextInstrument, 6);
    }
    // Piso minimo subido 4→8 drums, 3→6 instrument para garantizar que un kit
    // completo (kick+snare+hihat+clap+bass = 5 voces) + algo de polifonia nunca
    // sature el pool en movil.
    // Peldaño 5 del vigía de fluidez (el hilo de AUDIO no llega aunque el planificador vaya holgado, 11-03).
    const techoDelVigia = window.VigiaDeFluidez?.techoDeVoces?.();
    if (techoDelVigia) {
      nextDrum = Math.min(nextDrum, techoDelVigia.bateria);
      nextInstrument = Math.min(nextInstrument, techoDelVigia.instrumento);
    }
    nextDrum = Math.max(8, Math.min(MAX_DRUM_VOICES, Math.round(nextDrum)));
    nextInstrument = Math.max(6, Math.min(MAX_INSTRUMENT_VOICES, Math.round(nextInstrument)));
    if (audioStressProtectionActive) {
      nextDrum = Math.min(nextDrum, runtimeMaxDrumVoices);
      nextInstrument = Math.min(nextInstrument, runtimeMaxInstrumentVoices);
    }
    runtimeMaxDrumVoices = nextDrum;
    runtimeMaxInstrumentVoices = nextInstrument;
  
    if (IS_MOBILE_DEVICE_REAL) {
      const viz = getPerfVisualizerState();
      const shouldPauseViz = Boolean(
        viz
        && (audioStressProtectionActive || isWorkspacePanelOutOfView("visualizer") || performanceProfile === "eco")
      );
      if (shouldPauseViz && viz && !viz.paused) {
        setVisualizerPaused(true);
        autoDjManagedVisualizerPause = true;
      } else if (!shouldPauseViz && autoDjManagedVisualizerPause && viz?.paused) {
        setVisualizerPaused(false);
        autoDjManagedVisualizerPause = false;
      }
    }
  
    if (
      nextProfile !== autoDjRuntimeCapsProfile
      && nowMs - autoDjRuntimeCapsLastNotifyAt > 12000
    ) {
      autoDjRuntimeCapsLastNotifyAt = nowMs;
      refreshAutoComposerStatus(`auto runtime ${nextProfile} · vD ${runtimeMaxDrumVoices} · vI ${runtimeMaxInstrumentVoices}`);
    }
    autoDjRuntimeCapsProfile = nextProfile;
  }

  window.tuneAutoDjRuntimeCaps = tuneAutoDjRuntimeCaps;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] tuneAutoDjRuntimeCaps cargado');
})();
