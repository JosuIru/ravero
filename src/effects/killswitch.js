/**
 * ============================================================================
 *  NEON GRID MIXER - Kill Switch System
 * ============================================================================
 *  Efecto Kill Switch: el interruptor de pastillas del rap metal.
 *
 *  Responsabilidades:
 *  - Estado y control del Kill Switch
 *  - Patrones rítmicos de Kill Switch
 *  - Perfiles por género
 *  - Integración con BPM del secuenciador
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // KILL SWITCH STATE
  // ============================================

  /**
   * Estado del Kill Switch
   */
  const killSwitchState = {
    active: false,
    mode: 'manual', // 'manual', 'rhythmic', 'random'
    rhythmPattern: [1, 0, 1, 0, 1, 1, 0, 0], // Patrón rítmico (1=on, 0=off)
    rate: 8, // Divisiones por beat
    currentStep: 0,
    gainNode: null,
    intervalId: null,
    targetTrackId: null,
  };

  // ============================================
  // KILL SWITCH GENRE PATTERNS
  // ============================================

  /**
   * Patrones de Kill Switch por género - el interruptor de pastillas del rap metal
   */
  const KILLSWITCH_GENRE_PATTERNS = {
    // Crossover funk metal - patrones complejos y sincopados
    metal: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,1,0,0,1,1,0,0], // Básico con variación
        [1,0,0,1,0,0,1,0, 1,0,1,0,0,1,0,1], // Sincopado
        [1,1,1,0,1,1,1,0, 1,0,1,0,1,0,1,0], // Staccato agresivo
      ],
      rate: 16,
      probability: 0.15, // 15% de probabilidad de activarse
    },
    hardrock: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0], // Básico
        [1,1,0,1,1,0,1,0, 1,1,0,1,1,0,1,0], // Gallop
      ],
      rate: 8,
      probability: 0.1,
    },
    funk: {
      patterns: [
        [1,0,1,1,0,1,0,1, 1,0,1,1,0,1,0,1], // Funky
        [1,1,0,1,0,1,1,0, 1,1,0,1,0,1,1,0], // Syncopated
        [1,0,0,1,1,0,0,1, 1,0,0,1,1,0,0,1], // Offbeat
      ],
      rate: 16,
      probability: 0.2,
    },
    punk: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0], // Simple y directo
        [1,1,1,1,0,0,0,0, 1,1,1,1,0,0,0,0], // On/off por compás
      ],
      rate: 8,
      probability: 0.08,
    },
    rock: {
      patterns: [
        [1,0,1,0,1,0,1,0, 1,0,1,0,1,1,0,0],
      ],
      rate: 8,
      probability: 0.05,
    },
    // Géneros que no usan kill switch típicamente
    reggae: { patterns: [], rate: 8, probability: 0 },
    ska: { patterns: [], rate: 8, probability: 0 },
    blues: { patterns: [], rate: 8, probability: 0 },
    jazz: { patterns: [], rate: 8, probability: 0 },
  };

  // ============================================
  // FUNCIONES DE KILL SWITCH
  // ============================================

  /**
   * Inicializa el nodo de Kill Switch para un track
   * @param {AudioContext} audioContext - Contexto de audio
   * @returns {GainNode|null} Nodo de ganancia del kill switch
   */
  function initKillSwitch(audioContext) {
    if (!audioContext) return null;
    killSwitchState.gainNode = audioContext.createGain();
    killSwitchState.gainNode.gain.value = 1;
    return killSwitchState.gainNode;
  }

  /**
   * Toggle manual del kill switch
   */
  function toggleKillSwitch() {
    const audioCtx = window.audioCtx || window.state?.audioContext;
    if (!killSwitchState.gainNode) return;
    killSwitchState.active = !killSwitchState.active;
    const currentTime = audioCtx?.currentTime || 0;
    killSwitchState.gainNode.gain.setValueAtTime(
      killSwitchState.active ? 0 : 1,
      currentTime
    );
  }

  /**
   * Activa kill switch rítmico sincronizado con BPM
   * @param {number} bpm - Tempo actual
   * @param {Array<number>|null} pattern - Patrón opcional
   */
  function startRhythmicKillSwitch(bpm, pattern = null) {
    stopRhythmicKillSwitch();

    const audioCtx = window.audioCtx || window.state?.audioContext;
    if (!killSwitchState.gainNode || !audioCtx) return;

    if (pattern) {
      killSwitchState.rhythmPattern = pattern;
    }

    killSwitchState.mode = 'rhythmic';
    killSwitchState.currentStep = 0;

    // Calcular intervalo basado en BPM y rate
    const beatMs = (60 / bpm) * 1000;
    const stepMs = beatMs / (killSwitchState.rate / 4);

    // Usar TimerRegistry si está disponible, sino setInterval normal
    const timerFn = (typeof TimerRegistry !== 'undefined' && TimerRegistry.setInterval)
      ? (fn, ms) => TimerRegistry.setInterval(fn, ms, "effects")
      : setInterval;

    killSwitchState.intervalId = timerFn(() => {
      const patternValue = killSwitchState.rhythmPattern[
        killSwitchState.currentStep % killSwitchState.rhythmPattern.length
      ];

      const currentTime = audioCtx.currentTime;
      killSwitchState.gainNode.gain.setValueAtTime(
        patternValue ? 1 : 0,
        currentTime
      );

      killSwitchState.currentStep++;
    }, stepMs);
  }

  /**
   * Detiene el kill switch rítmico
   */
  function stopRhythmicKillSwitch() {
    const audioCtx = window.audioCtx || window.state?.audioContext;

    if (killSwitchState.intervalId) {
      // Usar TimerRegistry si está disponible
      if (typeof TimerRegistry !== 'undefined' && TimerRegistry.clear) {
        TimerRegistry.clear(killSwitchState.intervalId);
      } else {
        clearInterval(killSwitchState.intervalId);
      }
      killSwitchState.intervalId = null;
    }
    killSwitchState.mode = 'manual';
    killSwitchState.currentStep = 0;

    // Restaurar ganancia
    if (killSwitchState.gainNode && audioCtx) {
      killSwitchState.gainNode.gain.setValueAtTime(1, audioCtx.currentTime);
    }
  }

  /**
   * Establece el patrón rítmico del kill switch
   * @param {Array<number>} pattern - Array de 0s y 1s (ej: [1,0,1,0,1,1,0,0])
   */
  function setKillSwitchPattern(pattern) {
    if (!Array.isArray(pattern)) return;
    killSwitchState.rhythmPattern = pattern.map(v => v ? 1 : 0);
  }

  /**
   * Establece la velocidad del kill switch (divisiones por beat)
   * @param {number} rate - Divisiones por beat (1-32)
   */
  function setKillSwitchRate(rate) {
    killSwitchState.rate = Math.max(1, Math.min(32, rate));
  }

  /**
   * Activa o desactiva el kill switch directamente
   * @param {boolean} enabled - Si el kill switch está activo
   */
  function setKillSwitch(enabled) {
    const audioCtx = window.audioCtx || window.state?.audioContext;
    killSwitchState.active = !!enabled;
    if (killSwitchState.gainNode && audioCtx) {
      const targetGain = enabled ? 0 : 1;
      killSwitchState.gainNode.gain.setValueAtTime(targetGain, audioCtx.currentTime);
    }
  }

  /**
   * Configura el Kill Switch automáticamente según el género
   * @param {string} genre - El género musical
   * @returns {Object|null} Perfil aplicado o null
   */
  function configureKillSwitchForGenre(genre) {
    const state = window.state || {};
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    const profile = KILLSWITCH_GENRE_PATTERNS[normalizedGenre];

    if (!profile || profile.patterns.length === 0 || AzarDeAudio.tirar() > profile.probability) {
      // Desactivar kill switch rítmico
      stopRhythmicKillSwitch();
      return null;
    }

    // Seleccionar patrón aleatorio
    const pattern = profile.patterns[Math.floor(AzarDeAudio.tirar() * profile.patterns.length)];
    setKillSwitchPattern(pattern);
    setKillSwitchRate(profile.rate);

    // Activar solo si estamos reproduciendo y hay BPM
    if (state.playing && state.bpm) {
      startRhythmicKillSwitch(state.bpm, pattern);
      console.log(`[KillSwitch] Activated for genre "${normalizedGenre}" with pattern:`, pattern);
    }

    return profile;
  }

  /**
   * Obtiene el estado actual del Kill Switch
   * @returns {Object} Estado del kill switch
   */
  function getKillSwitchState() {
    return { ...killSwitchState };
  }

  /**
   * Obtiene un perfil de Kill Switch por género
   * @param {string} genre - Género musical
   * @returns {Object|null} Perfil del género
   */
  function getKillSwitchProfile(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    return KILLSWITCH_GENRE_PATTERNS[normalizedGenre] || null;
  }

  // ============================================
  // KILL SWITCH AUTOMÁTICO (sincronizado al secuenciador)
  // Migrado del monolito app.js (lote 93). Antes vivía en app.js pero referenciaba
  // killSwitchState, que es privado de este IIFE → lanzaba ReferenceError y el modo
  // auto estaba roto. Al traerlo aquí recupera acceso a la clausura y funciona.
  // ============================================

  /**
   * Presets de patrones de kill switch (16 steps, 1=suena, 0=corta).
   */
  const KILL_SWITCH_PRESETS = {
    'crossover-groove': [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1],
    'metal-chug': [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    'stutter': [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
    'syncopated': [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1],
    'off-beat': [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  };

  /**
   * Activa el modo automático del kill switch (sigue el patrón sincronizado al
   * secuenciador; applyKillSwitchAtStep se llama por step desde el scheduler).
   */
  function startAutoKillSwitch() {
    const state = window.state || {};
    if (state.killSwitch) state.killSwitch.autoMode = true;
    killSwitchState.mode = 'auto';
    if (typeof devLog === 'function') devLog("KillSwitch", " Modo automático activado");
  }

  /**
   * Detiene el modo automático del kill switch y restaura la ganancia a 1.
   */
  function stopAutoKillSwitch() {
    const state = window.state || {};
    const audioCtx = window.audioCtx || window.state?.audioContext;
    if (state.killSwitch) state.killSwitch.autoMode = false;
    killSwitchState.mode = 'manual';
    if (killSwitchState.gainNode && audioCtx) {
      killSwitchState.gainNode.gain.setValueAtTime(1, audioCtx.currentTime);
    }
    if (typeof devLog === 'function') devLog("KillSwitch", " Modo automático desactivado");
  }

  /**
   * Aplica el patrón del kill switch en un step dado (llamar desde el scheduler).
   * @param {number} stepIndex - Step actual del secuenciador
   */
  function applyKillSwitchAtStep(stepIndex) {
    const state = window.state || {};
    const audioCtx = window.audioCtx || window.state?.audioContext;
    if (!state.killSwitch?.autoMode || !killSwitchState.gainNode || !audioCtx) return;

    const pattern = state.killSwitch.pattern || killSwitchState.rhythmPattern;
    const patternStep = stepIndex % pattern.length;
    const shouldSound = pattern[patternStep] > 0;
    const targetGain = shouldSound ? 1 : 0;

    killSwitchState.gainNode.gain.setValueAtTime(targetGain, audioCtx.currentTime);
  }

  /**
   * Carga un preset de kill switch por nombre y lo fija como patrón rítmico.
   * @param {string} presetName - Nombre del preset (ver KILL_SWITCH_PRESETS)
   * @returns {boolean} true si el preset existía
   */
  function loadKillSwitchPreset(presetName) {
    // La clave de antes (proyecto guardado, acción del asistente) carga el patrón de ahora.
    const pattern = KILL_SWITCH_PRESETS[presetName] || KILL_SWITCH_PRESETS[window.NombresDeAntes ? window.NombresDeAntes.dePresetDeRiff(presetName) : presetName];
    if (pattern) {
      setKillSwitchPattern(pattern);
      return true;
    }
    return false;
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas del módulo
   */
  function getKillSwitchInfo() {
    return {
      state: killSwitchState.active ? 'active' : 'inactive',
      mode: killSwitchState.mode,
      rate: killSwitchState.rate,
      patternLength: killSwitchState.rhythmPattern.length,
      genresWithPatterns: Object.keys(KILLSWITCH_GENRE_PATTERNS).filter(
        g => KILLSWITCH_GENRE_PATTERNS[g].patterns.length > 0
      ),
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const KillSwitch = {
    // Estado
    killSwitchState,
    KILLSWITCH_GENRE_PATTERNS,

    // Funciones de control
    initKillSwitch,
    toggleKillSwitch,
    startRhythmicKillSwitch,
    stopRhythmicKillSwitch,
    setKillSwitchPattern,
    setKillSwitchRate,
    setKillSwitch,
    configureKillSwitchForGenre,

    // Kill switch automático (sincronizado al secuenciador)
    startAutoKillSwitch,
    stopAutoKillSwitch,
    applyKillSwitchAtStep,
    loadKillSwitchPreset,
    KILL_SWITCH_PRESETS,

    // Funciones de consulta
    getKillSwitchState,
    getKillSwitchProfile,

    // Diagnóstico
    getKillSwitchInfo,
  };

  // Exportación dual
  window.KillSwitch = KillSwitch;

  // Compatibilidad con funciones globales existentes
  window.toggleKillSwitch = toggleKillSwitch;
  window.configureKillSwitchForGenre = configureKillSwitchForGenre;
  window.startRhythmicKillSwitch = startRhythmicKillSwitch;
  window.stopRhythmicKillSwitch = stopRhythmicKillSwitch;
  window.setKillSwitchPattern = setKillSwitchPattern;
  window.initKillSwitch = initKillSwitch;
  window.setKillSwitch = setKillSwitch;
  window.setKillSwitchRate = setKillSwitchRate;
  window.startAutoKillSwitch = startAutoKillSwitch;
  window.stopAutoKillSwitch = stopAutoKillSwitch;
  window.applyKillSwitchAtStep = applyKillSwitchAtStep;
  window.loadKillSwitchPreset = loadKillSwitchPreset;
  // export retirado (consolidación duplicados): fuente única gana por orden de carga; const local se conserva para uso interno. Ver scripts/audit/find-duplicate-globals.js

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = KillSwitch;
  }

  console.log('[KillSwitch] Módulo cargado');

})();
