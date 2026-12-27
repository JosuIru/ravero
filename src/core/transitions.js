/**
 * ============================================================================
 *  NEON GRID MIXER - Transitions
 * ============================================================================
 *  Transiciones de GÉNERO estilo DJ (window.Transitions.initiateGenreTransition):
 *  dip del máster, corte de graves de cabina, rampa de BPM y crash de aterrizaje.
 *
 *  Las transiciones de SECCIÓN (verse/chorus/drop: fills, redobles, crashes)
 *  NO viven aquí: son de la máquina GLOBAL de los módulos dedicados
 *  (initiate-transition.js + process-transition-tick.js sobre el
 *  TRANSITION_PROFILES de misc-configs y el transitionState de app.js).
 * ============================================================================
 */

(function() {
  'use strict';
  /**
   * Cancela lo programado en `param` dejándolo DONDE ESTÁ ahora (sin salto), para seguir con rampas.
   * SIN cancelAndHoldAtTime (03-10, «sigue haciendo parón al cambiar entre géneros»): en Chrome, tras
   * él la rampa exponencial del dip arrancaba desde 0 y una rampa exponencial que sale de 0 se queda
   * en 0 → la puerta del máster en SILENCIO TOTAL 1,6-3,3 s en cada cambio de género (eval:reloj,
   * columna «puerta»). Se fija el valor de ahora a mano; `minimo` > 0 para lo que sigue con una rampa
   * exponencial, que no puede salir de 0.
   */
  function congelarDondeEsta(param, ahora, minimo = 0) {
    const valor = Math.max(minimo, Number(param.value) || 0);
    param.cancelScheduledValues(ahora);
    param.setValueAtTime(valor, ahora);
  }

  // ============================================================================
  // MÁQUINA DE SECCIÓN RETIRADA (unificación 2026-07-09)
  // ============================================================================
  // Aquí vivía una SEGUNDA máquina de transición de sección (perfiles + estado
  // local + initiateTransition/processTransitionTick/fill/redoble/crash) que
  // duplicaba la GLOBAL de los módulos dedicados (initiate-transition.js,
  // process-transition-tick.js, complete-transition.js, schedule-riser/
  // filter-sweep/snare-roll.js, trigger-crash-cymbal.js) sobre el
  // TRANSITION_PROFILES de misc-configs y el transitionState de app.js.
  // Nadie procesaba el tick de la copia local (handle-transport-tick solo
  // alimenta la global) → todo lo iniciado aquí era percusión MUERTA: el
  // telegraf genre_to_swap de run-bar no sonó hasta esta unificación.
  // Fuente única de transiciones de sección: la máquina GLOBAL.

  // ============================================
  // SISTEMA DE TRANSICIONES DE GÉNERO (DJ STYLE)
  // ============================================

  /**
   * Estado de transición de género
   */
  const genreTransitionState = {
    isTransitioning: false,
    fromGenre: null,
    toGenre: null,
    startTime: 0,
    duration: 8000,        // 8 segundos de transición
    progress: 0,
    originalBpm: 120,
    targetBpm: 120,
    originalVolume: 1,
    masterGainNode: null,  // Referencia al nodo de ganancia maestro
    originalGainValue: undefined,  // Valor original del gain para restaurar
    masterHighpassNode: null,      // HPF del máster para el corte de graves DJ
    originalHighpassFreq: undefined, // Frecuencia original del HPF para restaurar
    intervalId: null,
  };

  /**
   * Configuración de transiciones por par de géneros
   */
  const GENRE_TRANSITION_STYLES = {
    // dipAmount: profundidad del dip del máster en el swap (1 = sin dip). El 0.72
    // fijo de antes (−2.9 dB) no enmascaraba un cambio de mundo entero (tonalidad+
    // timbres+capas nuevas en un compás): cuanto más lejanos los géneros, más
    // profundo el dip. bassCutHz: corte de graves DJ durante el swap (el highpass
    // del máster sube ahí y vuelve; los graves "aterrizan" al final del rise, el
    // gesto clásico de cabina). 0 = sin corte.
    // Transiciones lentas (8+ segundos, mucho filtro)
    slow: {
      duration: 10000,
      filterSweep: true,
      filterMin: 200,
      filterMax: 18000,
      bpmSmoothing: 0.02,      // Cambio muy gradual de BPM
      useCrash: true,
      useRiser: true,
      riserBars: 4,
      dipAmount: 0.5,
      bassCutHz: 220,
    },
    // Transiciones medias (4-6 segundos)
    medium: {
      duration: 6000,
      filterSweep: true,
      filterMin: 400,
      filterMax: 16000,
      bpmSmoothing: 0.05,
      useCrash: true,
      useRiser: true,
      riserBars: 2,
      dipAmount: 0.62,
      bassCutHz: 180,
    },
    // Transiciones rápidas (2-3 segundos, corte más directo)
    fast: {
      duration: 3000,
      filterSweep: true,
      filterMin: 800,
      filterMax: 12000,
      bpmSmoothing: 0.1,
      useCrash: true,
      useRiser: false,
      riserBars: 1,
      dipAmount: 0.72,
      bassCutHz: 130,
    },
    // CRUCE DE MUNDOS (07-24, "electrónico↔banda se vuelve loco"): mezclar 10s ('slow') un mundo SYNTH
    // con uno ACÚSTICO = los dos peleando (o el contenido viejo con escala/BPM nuevos drifteando) = caos.
    // En vez del blend largo y con dip flojo, un PUENTE CORTO con dip PROFUNDO (el más hondo de todos:
    // "cuanto más lejanos, más profundo") enmascara el choque — el clásico duck de cabina: baja fuerte,
    // el nuevo mundo emerge limpio. Corte de graves fuerte para que el cambio aterrice sin barro.
    crossworld: {
      duration: 5000,
      filterSweep: true,
      filterMin: 300,
      filterMax: 16000,
      bpmSmoothing: 0.04,
      useCrash: true,
      useRiser: true,
      riserBars: 2,
      dipAmount: 0.28,     // −11 dB: el dip más hondo, enmascara el choque de mundos
      bassCutHz: 240,      // corte de graves fuerte: "plano lejano" y aterrizaje limpio
    },
    // Sin transición (instantáneo, para géneros muy similares)
    instant: {
      duration: 500,
      filterSweep: false,
      bpmSmoothing: 1,
      useCrash: false,
      useRiser: false,
      dipAmount: 0.85,
      bassCutHz: 0,
    },
  };

  /** La puerta del transporte: abierta (1) si suena, cerrada (0) si está parado. */
  function reposoDeLaPuertaDelMaster() {
    return (typeof state !== 'undefined' && state.playing) ? 1 : 0;
  }

  /** Vuelve al reposo en ~50 ms: saltar de golpe (0,72 → 1 al cancelar a medias) es un clic. */
  function reponerLaPuertaDelMaster(gananciaDeLaPuerta, ahora) {
    gananciaDeLaPuerta.cancelScheduledValues(ahora);
    gananciaDeLaPuerta.setValueAtTime(gananciaDeLaPuerta.value, ahora);
    gananciaDeLaPuerta.setTargetAtTime(reposoDeLaPuertaDelMaster(), ahora, 0.015);
  }

  /**
   * Determina el estilo de transición basado en los géneros
   */
  function getGenreTransitionStyle(fromGenre, toGenre) {
    // Géneros similares = transición rápida
    const similarGroups = {
      edm: ['house', 'deephouse', 'techhouse', 'progressive'],
      techno: ['techno', 'industrial', 'hardtechno', 'minimal'],
      trance: ['trance', 'psytrance', 'goa', 'uplifting'],
      rock: ['rock', 'punk', 'metal', 'alternative'],
      latin: ['reggae', 'ska', 'latin', 'salsa', 'bossanova'],
      chill: ['lofi', 'ambient', 'chillout', 'downtempo'],
    };

    // Encontrar grupo de cada género
    let fromGroup = null;
    let toGroup = null;
    for (const [group, genres] of Object.entries(similarGroups)) {
      if (genres.includes(fromGenre)) fromGroup = group;
      if (genres.includes(toGenre)) toGroup = group;
    }

    // Mismo grupo = transición rápida
    if (fromGroup && fromGroup === toGroup) {
      return GENRE_TRANSITION_STYLES.fast;
    }

    // Grupos relacionados (EDM <-> Trance, Latin <-> Chill) = transición media
    const relatedGroups = {
      edm: ['trance', 'techno'],
      techno: ['edm', 'trance'],
      trance: ['edm', 'techno'],
      latin: ['chill'],
      chill: ['latin'],
    };
    if (fromGroup && relatedGroups[fromGroup]?.includes(toGroup)) {
      return GENRE_TRANSITION_STYLES.medium;
    }

    // CRUCE DE MUNDOS synth↔acústico (07-24): si UNO es electrónico y el otro NO (banda/étnico/acústico),
    // el blend largo de 'slow' hacía sonar los dos mundos peleando = "se vuelve loco". Puente corto + dip
    // profundo (crossworld) en su lugar. Solo cuando cruza de mundo, no entre dos bandas distintas (rock→
    // latin sí quiere el blend melódico largo).
    const ELECTRONIC_WORLD = new Set(['techno', 'house', 'trance', 'goa', 'psytrance', 'minimal', 'techhouse',
      'deephouse', 'acid', 'edm', 'drumandbass', 'dnb', 'breakbeat', 'dubstep', 'hardtechno', 'gabber',
      'hardcore', 'trap', 'drill', 'reggaeton', 'hiphop', 'synthwave', 'industrial', 'dark']);
    const cruzaDeMundo = fromGenre && toGenre
      && ELECTRONIC_WORLD.has(fromGenre) !== ELECTRONIC_WORLD.has(toGenre);
    if (cruzaDeMundo && (typeof window === 'undefined' || true)) {
      return GENRE_TRANSITION_STYLES.crossworld;
    }

    // Géneros muy diferentes = transición lenta
    return GENRE_TRANSITION_STYLES.slow;
  }

  /**
   * Inicia una transición de género estilo DJ
   * @param {string} fromGenre - Género actual
   * @param {string} toGenre - Género destino
   * @param {Object} options - Opciones adicionales
   */
  function initiateGenreTransition(fromGenre, toGenre, options = {}) {
    // FIX "banda de locos": si estamos en genero de banda y la transicion NO
    // fue iniciada por el usuario (options.userInitiated), bloquear. Rock/pop/
    // metal implican cancion, no un DJ set cambiando de estilo. Antes,
    // maybeQueueGenreTransition ya estaba gated, pero otros paths (macro-
    // structure, autodj-subsystem) tambien llegaban aqui y brincaban de
    // rock a pop a ska cada ~30 segundos.
    const REAL_BAND_GENRES = (typeof window !== 'undefined' && window.AUTO_COMPOSER_REAL_BAND_GENRES)
      || new Set(['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues', 'pop', 'hardrock']);
    const fromIsBand = REAL_BAND_GENRES.has(String(fromGenre || '').toLowerCase());
    if (fromIsBand && !options.userInitiated) {
      console.log(`[GenreTransition] Bloqueada: ${fromGenre} → ${toGenre} (modo banda, pasar userInitiated:true para forzar)`);
      return;
    }

    // TRINQUETE DE GANANCIA (bug medido 2026-07-03): al cancelar una transición A
    // MEDIAS, masterGain.gain.value sigue devolviendo el valor DEL DIP en este mismo
    // tick de JS (la restauración setValueAtTime(now) del cancel no se computa hasta
    // el siguiente quantum de render) → la transición nueva grababa ~0.72×original
    // como "original" y el máster bajaba ~28% ACUMULATIVO por cada cambio rápido de
    // género (medido headless: 1 → 0.39 en 5 cambios = −8 dB permanentes; síntoma:
    // "cada cambio suena peor / saturado / apagado"). Si venimos de cancelar, el
    // original VERDADERO es el que guardó la transición cancelada — heredarlo.
    const inheritedOriginalGain = genreTransitionState.isTransitioning
      ? genreTransitionState.originalGainValue
      : undefined;
    // Mismo trinquete para el HPF: si cancelamos a medias, la frecuencia .value de
    // este tick aún es la del corte — el original verdadero es el que guardó la
    // transición cancelada.
    const inheritedOriginalHighpass = genreTransitionState.isTransitioning
      ? genreTransitionState.originalHighpassFreq
      : undefined;
    // Cancelar transición anterior si existe
    if (genreTransitionState.isTransitioning) {
      cancelGenreTransition();
    }

    const estiloBase = options.style || getGenreTransitionStyle(fromGenre, toGenre);
    // EMPALME EN LA FRONTERA DE CANCIÓN (2026-11-03, «parones»): ahí el cambio ya lo enmascaran la
    // cadencia final de la saliente y la intro escasa de la entrante. El dip entero (hasta 10 s, fondo
    // a −11 dB y graves cortados a 240 Hz) tocaba fondo 2-3 s DESPUÉS del empalme: hundía justo los
    // primeros segundos del estilo nuevo, y eso se oía como un parón. Aquí basta un respiro corto y
    // poco profundo que tape los clics del cambio de parámetros.
    const style = options.enFronteraDeCancion
      ? { ...estiloBase, duration: Math.min(Number(estiloBase.duration) || 1500, 1500),
        dipAmount: Math.max(Number.isFinite(Number(estiloBase.dipAmount)) ? Number(estiloBase.dipAmount) : 0.72, 0.82),
        bassCutHz: 0,
        // Ni crash al terminar (cae 1,5 s después, fuera del compás), ni barrido, ni riser: el gesto lo hace la música.
        useCrash: false, useRiser: false, filterSweep: false }
      // EMPALME A MITAD DE CANCIÓN (cambio de estilo a mano, sin cierre que lo tape): la profundidad del
      // estilo se queda —ahí sí hay un corte que enmascarar— pero en 1,5 s: como run-bar va 0,3-0,5 s por
      // delante del audio, el fondo cae en el empalme y no 2-3 s después, encima del estilo que entra.
      : (options.empalmeCorto
        ? { ...estiloBase, duration: Math.min(Number(estiloBase.duration) || 1500, 1500), useCrash: false }
        : estiloBase);
    const globalState = typeof state !== 'undefined' ? state : {};
    const audioContext = typeof audioCtx !== 'undefined' ? audioCtx : null;
    const masterGainNode = typeof masterOutputGain !== 'undefined' ? masterOutputGain : null;

    genreTransitionState.isTransitioning = true;
    genreTransitionState.fromGenre = fromGenre;
    genreTransitionState.toGenre = toGenre;
    genreTransitionState.startTime = Date.now();
    genreTransitionState.duration = style.duration;
    genreTransitionState.progress = 0;
    genreTransitionState.originalBpm = globalState.bpm || 120;
    genreTransitionState.originalVolume = globalState.masterVolume || 0.8;

    // Obtener BPM del nuevo género
    const genreDefaults = typeof AUTO_COMPOSER_GENRE_DEFAULTS !== 'undefined'
      ? AUTO_COMPOSER_GENRE_DEFAULTS[toGenre]
      : null;
    genreTransitionState.targetBpm = genreDefaults?.bpm || genreTransitionState.originalBpm;

    console.log(`[GenreTransition] Iniciando: ${fromGenre} → ${toGenre} (${style.duration}ms)`);

    // Guardar ganancia original para crossfade — la heredada de la transición
    // cancelada si la había (ver TRINQUETE arriba), o la actual si veníamos quietos.
    genreTransitionState.masterGainNode = masterGainNode;
    // El reposo de masterOutputGain NO es su .value ni el slider: es la puerta del
    // transporte (1 sonando, 0 parado) y va DETRÁS del brick-wall. Reponer el slider
    // (0–1,5) aplicaba el volumen dos veces y, por encima de 1, sacaba picos pasado el
    // limitador — el «petardeo» de master-controls.js (29-09), vivo aquí en cada cambio
    // de género. El volumen tiene su ley única (applyMasterUserVolume).
    if (masterGainNode && audioContext) {
      genreTransitionState.originalGainValue = (inheritedOriginalGain !== undefined)
        ? inheritedOriginalGain
        : reposoDeLaPuertaDelMaster();
    }

    // Aplicar efecto de crossfade tipo DJ usando masterOutputGain
    // El dip enmascara los cambios de parámetros de audio que pueden causar clicks
    if (masterGainNode && audioContext && genreTransitionState.originalGainValue > 0) {
      const now = audioContext.currentTime;
      const totalDuration = style.duration / 1000; // En segundos
      const dipDuration = totalDuration * 0.35; // 35% para bajar
      const holdDuration = totalDuration * 0.15; // 15% mantener bajo
      const riseDuration = totalDuration * 0.35; // 35% para subir
      // Profundidad por estilo: géneros lejanos = swap más grande = más máscara.
      const dipAmount = Number.isFinite(Number(style.dipAmount)) ? Number(style.dipAmount) : 0.72;
      const originalGain = genreTransitionState.originalGainValue;

      // Cancelar cualquier rampa anterior SIN salto (02-10, auditoría de sonido): con dos cambios
      // de género seguidos la puerta iba por ~0,72 y `setValueAtTime(original)` la subía de golpe
      // (+2,9 dB). Se congela donde está y la rampa sale de ahí.
      congelarDondeEsta(masterGainNode.gain, now, 0.01);

      // Rampa exponencial hacia abajo (más natural que lineal)
      masterGainNode.gain.exponentialRampToValueAtTime(
        Math.max(0.01, originalGain * dipAmount),
        now + dipDuration
      );

      // Mantener en el punto bajo mientras ocurren los cambios de parámetros
      masterGainNode.gain.setValueAtTime(
        Math.max(0.01, originalGain * dipAmount),
        now + dipDuration + holdDuration
      );

      // Rampa exponencial hacia arriba
      masterGainNode.gain.exponentialRampToValueAtTime(
        originalGain,
        now + dipDuration + holdDuration + riseDuration
      );
    }

    // CORTE DE GRAVES DJ (oído 2026-07-07 "el cambio es violento"): durante el
    // swap, el HPF del máster sube hasta bassCutHz (quita el suelo → el cambio de
    // mundo se percibe como plano lejano) y baja de vuelta algo MÁS LENTO que el
    // gain: los graves del género nuevo aterrizan al final, el gesto de cabina.
    // masterHighpassNode existe siempre en la cadena (create-audio-graph) y nadie
    // más automatiza su frecuencia.
    const masterHighpass = (typeof window !== 'undefined') ? window.masterHighpassNode : null;
    const bassCutHz = Number(style.bassCutHz) || 0;
    if (masterHighpass && audioContext && bassCutHz > 0
        && (typeof window === 'undefined' || true)) {
      const now = audioContext.currentTime;
      const totalDuration = style.duration / 1000;
      const dipDuration = totalDuration * 0.35;
      const holdDuration = totalDuration * 0.15;
      genreTransitionState.masterHighpassNode = masterHighpass;
      // El "nadie más automatiza su frecuencia" de arriba tiene UNA excepción: el build
      // EDM (edm-transitions) sube este mismo HPF a 150-900 Hz. Capturar ese valor como
      // baseline lo RE-AFIRMABA al completar → el género nuevo nacía sin graves para
      // siempre (arrastre 07-19). Si el build lo dejó elevado, soltarlo y partir de su
      // base real (20 Hz escritorio / 90 móvil, el mismo criterio de hpfBaseHz).
      let capturedHighpassFreq = masterHighpass.frequency.value;
      const edmTransitionsGlobal = (typeof window !== 'undefined') ? window.EdmTransitions : null;
      if (edmTransitionsGlobal
          && typeof edmTransitionsGlobal.getTransitionState === 'function'
          && edmTransitionsGlobal.getTransitionState()._filterRaised) {
        if (typeof edmTransitionsGlobal.resetBuildFilter === 'function') {
          try { edmTransitionsGlobal.resetBuildFilter(now); } catch (e) { window.RedDeFallos?.anotar(e, 'transitions.js · initiateGenreTransition'); /* tolerar */ }
        }
        capturedHighpassFreq = (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) ? 90 : 20;
      }
      genreTransitionState.originalHighpassFreq = (inheritedOriginalHighpass !== undefined)
        ? inheritedOriginalHighpass
        : capturedHighpassFreq;
      const originalFreq = Math.max(10, genreTransitionState.originalHighpassFreq || 20);
      congelarDondeEsta(masterHighpass.frequency, now, 10); // ídem: el HPF no salta a su reposo antes de bajar
      masterHighpass.frequency.exponentialRampToValueAtTime(bassCutHz, now + dipDuration);
      masterHighpass.frequency.setValueAtTime(bassCutHz, now + dipDuration + holdDuration);
      // Los graves vuelven durante TODO el resto de la transición (rise + cola).
      masterHighpass.frequency.exponentialRampToValueAtTime(
        originalFreq,
        now + totalDuration
      );
    }

    // Iniciar loop de actualización (solo para BPM, el crossfade ya está programado)
    genreTransitionState.intervalId = setInterval(() => {
      updateGenreTransition(style);
    }, 50); // Actualizar cada 50ms

    return true;
  }

  /**
   * Actualiza el progreso de la transición
   */
  function updateGenreTransition(style) {
    const elapsed = Date.now() - genreTransitionState.startTime;
    genreTransitionState.progress = Math.min(1, elapsed / genreTransitionState.duration);

    const globalState = typeof state !== 'undefined' ? state : {};

    // 1. Transición de BPM (suave) - solo si hay diferencia significativa
    if (Math.abs(genreTransitionState.originalBpm - genreTransitionState.targetBpm) > 2) {
      const bpmDiff = genreTransitionState.targetBpm - genreTransitionState.originalBpm;
      const currentBpm = genreTransitionState.originalBpm + (bpmDiff * easeInOutCubic(genreTransitionState.progress));

      if (globalState.bpm !== undefined) {
        globalState.bpm = Math.round(currentBpm);
        const tempoEl = document.getElementById('tempo');
        const tempoValueEl = document.getElementById('tempoValue');
        if (tempoEl) tempoEl.value = globalState.bpm;
        if (tempoValueEl) tempoValueEl.textContent = globalState.bpm;
      }
    }

    // 2. Completar transición
    if (genreTransitionState.progress >= 1) {
      completeGenreTransition(style);
    }
  }

  /**
   * Completa la transición de género
   */
  function completeGenreTransition(style) {
    // Limpiar intervalo
    if (genreTransitionState.intervalId) {
      clearInterval(genreTransitionState.intervalId);
      genreTransitionState.intervalId = null;
    }

    // Asegurar que la puerta vuelve a su reposo (por si acaso): 1 si suena, 0 si se
    // paró durante la transición. Ni la foto de hace 10 s ni el slider del header: el
    // volumen del usuario lo aplica applyMasterUserVolume antes del brick-wall.
    const audioContext = typeof audioCtx !== 'undefined' ? audioCtx : null;
    if (genreTransitionState.masterGainNode && audioContext && genreTransitionState.originalGainValue !== undefined) {
      reponerLaPuertaDelMaster(genreTransitionState.masterGainNode.gain, audioContext.currentTime);
    }
    // Ídem para el corte de graves: dejar el HPF exactamente donde estaba.
    if (genreTransitionState.masterHighpassNode && audioContext && genreTransitionState.originalHighpassFreq !== undefined) {
      const now = audioContext.currentTime;
      // El HPF vuelve con rampa corta (antes, de 240 a 20 Hz en una muestra al cancelar).
      congelarDondeEsta(genreTransitionState.masterHighpassNode.frequency, now);
      genreTransitionState.masterHighpassNode.frequency.setTargetAtTime(genreTransitionState.originalHighpassFreq, now, 0.05);
      genreTransitionState.masterHighpassNode = null;
      genreTransitionState.originalHighpassFreq = undefined;
    }

    // Crash cymbal al final (suave) — el GLOBAL de trigger-crash-cymbal.js
    // (la copia local se retiró con la máquina de sección; typeof lo guarda).
    if (style && style.useCrash && typeof triggerCrashCymbal === 'function') {
      triggerCrashCymbal();
    }

    console.log(`[GenreTransition] Completada: ${genreTransitionState.fromGenre} → ${genreTransitionState.toGenre}`);

    // Post-transicion: (1) limpiar clips AutoDJ solapados acumulados,
    // (2) refrescar MIDI para que los riffs restantes adopten el nuevo chord root.
    try {
      if (typeof window.cleanupAutoDjOverlappingClips === 'function') {
        window.cleanupAutoDjOverlappingClips();
      }
      if (window.arrangementState?.clips && typeof window.refreshAutoDjManagedClipMidi === 'function') {
        const mgdMelodic = window.arrangementState.clips.filter((c) => {
          if (!c || !window.esClipReescribiblePorElMotor(c)) return false;
          const tid = String(c.trackId || '').toLowerCase();
          return /guitar|lead|pad|chords|melody|keys|bass|instrument/.test(tid);
        });
        // A LA COLA DE FONDO (2026-10-26, «al cambiar de géneros a veces hay parones»): este bucle recomponía TODOS los
        // clips (49 medidos, 67 ms con CPU ×1, ~270 ms con ×4) en una tarea, ~10 s después del cambio y ya sin el colchón
        // del empalme. Lo que suena ahora se rehace en el acto; el resto, a trozos entre ticks del reloj. Sin directo
        // (export, sondas) regenerarSegunElCompas lo hace síncrono, como antes.
        mgdMelodic.forEach((c) => {
          const rehacer = () => {
            try { window.refreshAutoDjManagedClipMidi(c); } catch (_err) { window.RedDeFallos?.anotar(_err, 'transitions.js · completeGenreTransition'); /* individual */ }
          };
          if (window.RegeneracionDeFondo) window.RegeneracionDeFondo.regenerarSegunElCompas(c, rehacer, { aunqueSuene: true });
          else rehacer();
        });
      }
    } catch (_err) { window.RedDeFallos?.anotar(_err, 'transitions.js · completeGenreTransition'); /* no debe romper la transicion */ }

    genreTransitionState.isTransitioning = false;
    genreTransitionState.fromGenre = null;
    genreTransitionState.toGenre = null;
    genreTransitionState.progress = 0;
    genreTransitionState.masterGainNode = null;
    genreTransitionState.originalGainValue = undefined;
  }

  /**
   * Cancela la transición de género
   */
  function cancelGenreTransition() {
    if (genreTransitionState.intervalId) {
      clearInterval(genreTransitionState.intervalId);
      genreTransitionState.intervalId = null;
    }

    // Restaurar la puerta si se cancela, con el mismo reposo que al completar (ver
    // completeGenreTransition). El trinquete anti-acumulación ya no hace falta para el
    // gain (el reposo no se lee de .value), pero se conserva para el HPF.
    const audioContext = typeof audioCtx !== 'undefined' ? audioCtx : null;
    if (genreTransitionState.masterGainNode && audioContext && genreTransitionState.originalGainValue !== undefined) {
      reponerLaPuertaDelMaster(genreTransitionState.masterGainNode.gain, audioContext.currentTime);
    }
    // Restaurar el HPF del corte de graves (mismo criterio que el gain; el
    // heredero anti-trinquete ya capturó el original si encadenamos transiciones).
    if (genreTransitionState.masterHighpassNode && audioContext && genreTransitionState.originalHighpassFreq !== undefined) {
      const now = audioContext.currentTime;
      // El HPF vuelve con rampa corta (antes, de 240 a 20 Hz en una muestra al cancelar).
      congelarDondeEsta(genreTransitionState.masterHighpassNode.frequency, now);
      genreTransitionState.masterHighpassNode.frequency.setTargetAtTime(genreTransitionState.originalHighpassFreq, now, 0.05);
    }

    genreTransitionState.isTransitioning = false;
    genreTransitionState.masterGainNode = null;
    genreTransitionState.originalGainValue = undefined;
    genreTransitionState.masterHighpassNode = null;
    genreTransitionState.originalHighpassFreq = undefined;
    console.log('[GenreTransition] Cancelada');
  }

  /**
   * Verifica si hay una transición de género en curso
   */
  function isGenreTransitioning() {
    return genreTransitionState.isTransitioning;
  }

  /**
   * Función de easing suave
   */
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const Transitions = {
    // Transiciones de género (DJ style) — lo único que vive en este módulo.
    // Las transiciones de SECCIÓN son de la máquina global (ver nota arriba).
    initiateGenreTransition,
    updateGenreTransition,
    completeGenreTransition,
    cancelGenreTransition,
    isGenreTransitioning,
    getGenreTransitionStyle,
    GENRE_TRANSITION_STYLES,
  };

  // Exportación dual
  window.Transitions = Transitions;

  // Deuda de las DOS máquinas de transición SALDADA (unificación 2026-07-09):
  // la copia de sección de este módulo se retiró entera (ver nota arriba) y
  // window.getTransitionProfile (sin consumidores) se retiró con ella. La única
  // máquina de sección es la GLOBAL de los módulos dedicados.

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Transitions;
  }

  console.log('[Transitions] Módulo cargado');

})();
