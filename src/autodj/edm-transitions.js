/**
 * ============================================================================
 * EDM TRANSITIONS - Transiciones automáticas para géneros electrónicos
 * ============================================================================
 *
 * Sistema de transiciones que integra con el Auto DJ para crear:
 * - Builds con risers y hi-hat rolls
 * - Drops con impacts y pitch drops
 * - Breakdowns con filtros y efectos
 * - Fills de transición entre secciones
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN DE TRANSICIONES POR GÉNERO
  // ============================================

  const EDM_TRANSITION_PROFILES = {
    house: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 4 },
      drop: { impact: false, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    deephouse: {
      build: { riser: false, hihatRoll: true, filterSweep: true, duration: 4 },
      drop: { impact: false, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: false, hihatAccel: true }
    },
    techno: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 8 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    trance: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 8 },
      drop: { impact: true, pitchDrop: true, kickDelay: 0.5 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    dubstep: {
      build: { riser: true, hihatRoll: false, filterSweep: true, duration: 4 },
      drop: { impact: true, pitchDrop: true, kickDelay: 0 },
      fill: { snareRoll: false, hihatAccel: false }
    },
    // FIX 2026-08-17: la clave era `dnb`, pero el lookup normaliza el id canónico
    // de la taxonomía (`drumandbass`) → la tabla afinada nunca se consultaba y DnB
    // caía al perfil genérico `edm` (mismo bug ya corregido en hook-engine y
    // key-modulation).
    drumandbass: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 4 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    trap: {
      build: { riser: true, hihatRoll: true, filterSweep: false, duration: 4 },
      drop: { impact: true, pitchDrop: true, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    hardcore: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 4 },
      drop: { impact: true, pitchDrop: true, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    edm: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 8 },
      drop: { impact: true, pitchDrop: true, kickDelay: 0.5 },
      fill: { snareRoll: true, hihatAccel: true }
    },
    synthwave: {
      // EL BARRIDO LARGO (2026-08-30). El filterSweep ya estaba, pero con un build de 4
      // compases: en synthwave el filtro que se abre DESPACIO sobre el arpegio es firma del
      // género —el gesto necesita recorrido para que se oiga como una marea y no como un
      // efecto—. A 8 compases, como techno. Sin riser ni roll de charles: el synthwave no
      // anuncia el drop con artificios de club, lo alcanza abriendo el filtro.
      build: { riser: false, hihatRoll: false, filterSweep: true, duration: 8 },
      drop: { impact: false, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: false, hihatAccel: false }
    },

    // ========== GÉNEROS INDUSTRIALES ==========

    // Industrial - transiciones bruscas, noise bursts, sin melodía
    industrial: {
      build: { riser: false, hihatRoll: false, filterSweep: false, noiseBuild: true, duration: 4 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0, metalImpact: true },
      fill: { snareRoll: false, hihatAccel: false, machineFill: true }
    },

    // Hardtechno - builds rápidos, impactos duros
    hardtechno: {
      build: { riser: true, hihatRoll: true, filterSweep: true, duration: 4 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    },

    // Gabber - máxima velocidad, impactos brutales
    gabber: {
      build: { riser: true, hihatRoll: false, filterSweep: false, noiseBuild: true, duration: 2 },
      drop: { impact: true, pitchDrop: true, kickDelay: 0, metalImpact: true },
      fill: { snareRoll: true, hihatAccel: false, machineFill: true }
    },

    // Dark - atmósfera industrial, builds largos
    dark: {
      build: { riser: false, hihatRoll: false, filterSweep: true, noiseBuild: true, duration: 8 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0.25 },
      fill: { snareRoll: false, hihatAccel: false, machineFill: true }
    },

    // Metal - fills de doble bombo, sin electrónica típica
    metal: {
      build: { riser: false, hihatRoll: false, filterSweep: false, duration: 4 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0, metalImpact: true },
      fill: { snareRoll: true, hihatAccel: false, machineFill: true }
    },

    // Acid - builds con filtro resonante TB-303
    acid: {
      build: { riser: false, hihatRoll: true, filterSweep: true, acidSweep: true, duration: 8 },
      drop: { impact: true, pitchDrop: false, kickDelay: 0 },
      fill: { snareRoll: true, hihatAccel: true }
    }
  };

  // ============================================
  // ESTADO
  // ============================================

  let transitionState = {
    inBuild: false,
    buildStartBar: 0,
    buildDurationBars: 0,
    scheduledEffects: [],
    lastDropBar: -100,
    lastFillBar: -100
  };

  // ============================================
  // FUNCIONES DE TRANSICIÓN
  // ============================================

  /**
   * Obtiene el perfil de transición para un género
   */
  function getTransitionProfile(genre) {
    const normalizedGenre = String(genre || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return EDM_TRANSITION_PROFILES[normalizedGenre] || EDM_TRANSITION_PROFILES.edm;
  }

  /**
   * Verifica si un género usa transiciones EDM
   */
  function hasEdmTransitions(genre) {
    const normalizedGenre = String(genre || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normalizedGenre) return false;  // sin género no hay transiciones EDM (antes '' → g.includes('') = true para todo)
    return Object.keys(EDM_TRANSITION_PROFILES).some(
      g => normalizedGenre.includes(g) || g.includes(normalizedGenre)
    );
  }

  /**
   * Inicia un build hacia un drop
   * @param {number} currentBar - Compás actual
   * @param {number} dropBar - Compás donde será el drop
   * @param {string} genre - Género actual
   * @param {number} bpm - BPM actual
   */
  function startBuild(currentBar, dropBar, genre, bpm) {
    const profile = getTransitionProfile(genre);
    const buildDuration = Math.min(dropBar - currentBar, profile.build.duration);

    if (buildDuration < 2) return null; // No hay tiempo para build

    transitionState.inBuild = true;
    transitionState.buildStartBar = currentBar;
    transitionState.buildDurationBars = buildDuration;

    const buildConfig = profile.build;
    const scheduledEffects = [];

    // Programar riser si está habilitado
    if (buildConfig.riser) {
      const riserDuration = (buildDuration * 4 * 60) / bpm; // Duración en segundos
      scheduledEffects.push({
        type: 'riser',
        triggerBar: currentBar,
        params: {
          duration: riserDuration,
          startFreq: 150,
          endFreq: 6000 + (buildDuration * 500),
          resonance: 3 + (buildDuration * 0.3)
        }
      });
    }

    // Programar hi-hat roll en los últimos 2 compases
    if (buildConfig.hihatRoll && buildDuration >= 2) {
      scheduledEffects.push({
        type: 'hihatroll',
        triggerBar: dropBar - 2,
        params: {
          rate: 8,
          decay: (2 * 4 * 60) / bpm,
          openness: 0.15
        }
      });
    }

    // FILTER SWEEP del build: el high-pass de máster SUBE durante el build (quita los
    // graves progresivamente = sensación de "elevarse/tensión") y vuelve de golpe en el
    // drop (los graves regresan = impacto). Es EL efecto de build que faltaba (la config
    // lo pedía pero nunca se sintetizaba). Reusa window.masterHighpassNode.
    if (buildConfig.filterSweep) {
      scheduledEffects.push({
        type: 'filtersweep',
        triggerBar: currentBar,
        params: { durationSec: (buildDuration * 4 * 60) / bpm, targetHz: 480 + buildDuration * 30 }
      });
    }

    // SNARE ROLL/buildup: redoble de caja ACELERANDO en el último compás antes del drop
    // (la reaceleración clásica que anuncia el drop). La config lo pedía y no existía.
    if (buildConfig.snareRoll || (profile.fill && profile.fill.snareRoll)) {
      scheduledEffects.push({
        type: 'snareroll',
        triggerBar: Math.max(currentBar, dropBar - 1),
        params: { bars: 1 }
      });
    }

    transitionState.scheduledEffects = scheduledEffects;

    console.log(`[EdmTransitions] Build iniciado: bar ${currentBar} -> drop bar ${dropBar}`);
    return { buildDuration, effects: scheduledEffects };
  }

  /**
   * Ejecuta un drop
   * @param {number} bar - Compás del drop
   * @param {string} genre - Género actual
   * @param {number} bpm - BPM actual
   */
  function executeDrop(bar, genre, bpm) {
    const profile = getTransitionProfile(genre);
    const dropConfig = profile.drop;

    // Evitar drops muy seguidos
    if (bar - transitionState.lastDropBar < 16) return null;

    transitionState.inBuild = false;
    transitionState.lastDropBar = bar;

    const effects = [];
    // El drop dura en COMPASES, no en segundos (2026-08-17: `bpm` se recibía y se
    // ignoraba, así que a 174 BPM el impacto de dnb colgaba tanto como a 128 y se
    // comía el primer compás del drop). Referencia: los valores de antes a 128 BPM.
    const duracionDePulso = 60 / Math.max(60, Math.min(220, Number(bpm) || 128));
    const escalaTempo = duracionDePulso / (60 / 128);

    // Impact
    if (dropConfig.impact) {
      effects.push({
        type: 'impact',
        params: {
          freq: 50,
          decay: 1.2 * escalaTempo,
          punch: 1.0,
          rumble: 0.8
        }
      });
    }

    // Pitch drop
    if (dropConfig.pitchDrop) {
      effects.push({
        type: 'pitchdrop',
        params: {
          startFreq: 600,
          endFreq: 35,
          duration: 0.4 * escalaTempo,
          waveform: 'saw'
        }
      });
    }

    console.log(`[EdmTransitions] Drop ejecutado en bar ${bar}`);
    return effects;
  }

  /**
   * Ejecuta un fill de transición
   * @param {number} bar - Compás donde ejecutar el fill
   * @param {string} genre - Género actual
   * @param {number} bpm - BPM actual
   */
  function executeFill(bar, genre, bpm) {
    const profile = getTransitionProfile(genre);
    const fillConfig = profile.fill;

    // Evitar fills muy seguidos
    if (bar - transitionState.lastFillBar < 4) return null;

    transitionState.lastFillBar = bar;

    const effects = [];

    // Hi-hat roll acelerado
    if (fillConfig.hihatAccel) {
      const fillDuration = (4 * 60) / bpm; // 1 compás en segundos
      effects.push({
        type: 'hihatroll',
        params: {
          rate: 12,
          decay: fillDuration * 0.8,
          openness: 0.1
        }
      });
    }

    return effects.length > 0 ? effects : null;
  }

  /**
   * Procesa el estado de transiciones en cada compás
   * @param {number} currentBar - Compás actual
   * @param {string} sectionName - Nombre de la sección (intro, verse, build, drop, etc.)
   * @param {string} genre - Género actual
   * @param {number} bpm - BPM actual
   * @returns {Array} Efectos a disparar
   */
  function processTransitionBar(currentBar, sectionName, genre, bpm) {
    if (!hasEdmTransitions(genre)) return [];

    const section = String(sectionName || '').toLowerCase();
    const effectsToTrigger = [];

    // Verificar efectos programados
    transitionState.scheduledEffects = transitionState.scheduledEffects.filter(effect => {
      if (effect.triggerBar === currentBar) {
        effectsToTrigger.push(effect);
        return false;
      }
      return effect.triggerBar > currentBar;
    });

    // Detectar cambios de sección para auto-triggering
    if (section.includes('build') && !transitionState.inBuild) {
      // Estimar duración del build
      const assumedDropBar = currentBar + 8;
      startBuild(currentBar, assumedDropBar, genre, bpm);
    }

    if (section.includes('drop') && transitionState.lastDropBar !== currentBar) {
      const dropEffects = executeDrop(currentBar, genre, bpm);
      if (dropEffects) effectsToTrigger.push(...dropEffects);
    }

    // Fill automático antes de cambios de sección
    if ((currentBar % 8 === 7) && !section.includes('drop') && !section.includes('build')) {
      const fillEffects = executeFill(currentBar, genre, bpm);
      if (fillEffects) effectsToTrigger.push(...fillEffects);
    }

    return effectsToTrigger;
  }

  // ── Efectos de build REALES (no worklet) ──────────────────────────────────
  function hpfBaseHz() { return (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) ? 90 : 20; }

  // Sube el high-pass de máster durante el build (quita graves = tensión).
  function applyBuildFilterSweep(params, time) {
    const hp = window.masterHighpassNode; const ctx = window.audioCtx;
    if (!hp || !ctx) return;
    const now = Math.max(ctx.currentTime, Number(time) || 0);
    const base = hpfBaseHz();
    const target = Math.max(150, Math.min(900, Number(params && params.targetHz) || 480));
    const dur = Math.max(1, Number(params && params.durationSec) || 4);
    try {
      hp.frequency.cancelScheduledValues(now);
      hp.frequency.setValueAtTime(Math.max(base, Number(hp.frequency.value) || base), now);
      hp.frequency.linearRampToValueAtTime(target, now + dur);
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    transitionState._filterRaised = true;
  }

  // Devuelve el high-pass a su base (los graves regresan de golpe = impacto del drop).
  function resetBuildFilter(time) {
    const hp = window.masterHighpassNode; const ctx = window.audioCtx;
    if (!hp || !ctx) return;
    const now = Math.max(ctx.currentTime, Number(time) || 0);
    const base = hpfBaseHz();
    try {
      hp.frequency.cancelScheduledValues(now);
      hp.frequency.setValueAtTime(Math.max(base, Number(hp.frequency.value) || base), now);
      hp.frequency.exponentialRampToValueAtTime(Math.max(20, base), now + 0.06);
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    transitionState._filterRaised = false;
  }

  function soloCallaA(pista) {
    const estado = window.state || {};
    return typeof window.soloBlocks === 'function' && estado.soloed instanceof Set
      && window.soloBlocks(pista, estado.soloed, estado.channels?.[pista], estado.channels);
  }

  // Redoble de caja acelerando (8avos → 32avos) en `bars` compases hacia el drop.
  function fireSnareRoll(params, time, bpm) {
    const ctx = window.audioCtx;
    if (!ctx || typeof triggerSnare !== 'function') return;
    // GOBIERNO DE MEZCLA: el redoble disparaba directo al input del canal snare
    // sin consultar su mute ni su volumen (acelerando hasta velocity 1.0 — otro
    // "instrumento que de repente suena muy alto"). El mixer manda también aquí.
    const snareChannel = window.state?.channels?.snare;
    if (snareChannel?.muted) return;
    // Ni el solo (2026-10-16): triggerSnare va por el worklet y no por `target`, así que la mordaza de ?solo= no lo
    // alcanzaba — con «🎯 solo lo nuevo» el redoble sonaba sobre la pista aislada.
    if (soloCallaA('snare')) return;
    const snareVolumeLive = Math.max(0, Math.min(1, Number(snareChannel?.volume ?? 0.8)));
    const now = Math.max(ctx.currentTime, Number(time) || 0);
    const barSec = (4 * 60) / (Number(bpm) || 140);
    const totalSec = barSec * Math.max(1, Number(params && params.bars) || 1);
    const target = window.busDelContexto(ctx, (typeof channels !== 'undefined' && channels && channels.snare && channels.snare.input), window.masterBus);
    let t = 0, interval = barSec / 4, vel = 0.45;
    let guard = 0;
    while (t < totalSec && guard < 64) {
      try { triggerSnare(ctx, target, now + t, Math.min(1, vel * snareVolumeLive)); } catch (e) { window.RedDeFallos?.avisar(e, 'min'); }
      interval = Math.max(barSec / 32, interval * 0.86); // acelera
      vel = Math.min(1.0, vel + 0.045);
      t += interval;
      guard += 1;
    }
  }

  /**
   * Dispara un efecto EDM via worklet
   * @param {string} effectType - Tipo de efecto
   * @param {number} time - Tiempo de disparo
   * @param {number} velocity - Velocidad
   * @param {Object} params - Parámetros del efecto
   */
  function triggerEdmEffect(effectType, time, velocity, params) {
    // GOBIERNO DE MEZCLA (medido con la sonda de fuga por bus): estos FX iban al
    // worklet→drumsBus con velocity fija 0.9, fuera de mute/faders — con TODOS los
    // canales muteados el drumsBus seguía a −30 dB medio (picos −20, centroide
    // ~9 kHz = estos barridos/impactos). El kick es el corazón de la sección
    // rítmica: su mute manda también sobre los FX de transición, y EDM_FX_LEVEL
    // (def 0.6) los sienta en la mezcla en vez del 0.9 crudo.
    const kickChannel = window.state?.channels?.kick;
    if (kickChannel?.muted) return false;
    if (soloCallaA('kick')) return false;
    const fxLevel = Math.max(0, Math.min(1, Number(window.EDM_FX_LEVEL ?? 0.6)));
    const governedVelocity = Math.max(0.05, Math.min(1, (Number(velocity) || 0.9) * fxLevel));

    if (typeof triggerDrumViaWorklet === 'function') {
      return triggerDrumViaWorklet(effectType, time, governedVelocity, params);
    }

    // Fallback: usar window.triggerDrumSound si está disponible
    if (typeof window.triggerDrumSound === 'function') {
      return window.triggerDrumSound(effectType, governedVelocity, params);
    }

    console.warn(`[EdmTransitions] No se puede disparar efecto: ${effectType}`);
    return false;
  }

  /**
   * Dispara todos los efectos pendientes para un compás
   */
  function triggerScheduledEffects(currentBar, time, bpm) {
    const state = window.state || {};
    const genre = String(state.autoComposerGenre || 'mixed').toLowerCase();
    // Fase macro VIVA mapeada a sección (build→build, peak→drop) en vez de
    // arrangementSectionName (="loop" en el AutoDJ infinito) → los risers/drops/impacts
    // EDM dejan de estar muertos. getAutoComposerSectionKey mapea peak→drop.
    const macroPhase = state.autoComposerMacroPhase || '';
    const sectionName = (typeof window.getAutoComposerSectionKey === 'function' && macroPhase)
      ? window.getAutoComposerSectionKey(macroPhase)
      : (state.arrangementSectionName || 'loop');

    const effects = processTransitionBar(currentBar, sectionName, genre, bpm);
    const sectionLower = String(sectionName || '').toLowerCase();

    effects.forEach(effect => {
      const effectTime = time || (window.audioCtx?.currentTime || 0);
      // Efectos de build REALES (sintetizados aquí, no por el worklet stub):
      if (effect.type === 'filtersweep') { applyBuildFilterSweep(effect.params, effectTime); return; }
      if (effect.type === 'snareroll') { fireSnareRoll(effect.params, effectTime, bpm); return; }
      if (effect.type === 'impact' || effect.type === 'pitchdrop') {
        resetBuildFilter(effectTime); // el drop devuelve los graves de golpe
      }
      triggerEdmEffect(effect.type, effectTime, 0.9, effect.params);
    });

    // Seguro: si el filtro quedó subido y ya NO estamos en build (drop/groove), devolverlo
    // (evita que el high-pass se quede arriba "sin graves" si el drop no tuvo impact).
    if (transitionState._filterRaised && !sectionLower.includes('build')) {
      resetBuildFilter(time || (window.audioCtx?.currentTime || 0));
    }

    return effects.length;
  }

  /**
   * Reset del estado de transiciones
   */
  function resetTransitionState() {
    resetBuildFilter(); // SEGURIDAD: devolver el high-pass a su base (no dejarlo "sin graves")
    transitionState = {
      inBuild: false,
      buildStartBar: 0,
      buildDurationBars: 0,
      scheduledEffects: [],
      lastDropBar: -100,
      lastFillBar: -100
    };
  }

  /**
   * Obtiene el estado actual de transiciones
   */
  function getTransitionState() {
    return { ...transitionState };
  }

  // ============================================
  // EXPORTAR API
  // ============================================

  const EdmTransitions = {
    // Perfiles
    getTransitionProfile,
    hasEdmTransitions,
    EDM_TRANSITION_PROFILES,

    // Control de transiciones
    startBuild,
    executeDrop,
    executeFill,
    processTransitionBar,
    triggerScheduledEffects,

    // Efectos
    triggerEdmEffect,
    resetBuildFilter,

    // Estado
    getTransitionState,
    resetTransitionState
  };

  // Exportar
  window._autoDjEdmTransitions = EdmTransitions;
  window.EdmTransitions = EdmTransitions;

  console.log('[EdmTransitions] Módulo cargado');

})();
