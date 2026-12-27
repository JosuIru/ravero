/**
 * ============================================================================
 *  NEON GRID MIXER - State Bridge
 * ============================================================================
 *  Puente de sincronización entre window.state (app.js) y window.UnifiedState.
 *
 *  Este módulo permite que:
 *  - Los módulos externos accedan al estado de app.js vía window.state
 *  - Los cambios se propaguen bidireccionalmente
 *  - UnifiedState sirva como interfaz estructurada para nuevos módulos
 *
 *  Mapeo de propiedades:
 *    window.state.playing     <-> window.UnifiedState.transport.playing
 *    window.state.step        <-> window.UnifiedState.transport.currentStep
 *    window.state.bpm         <-> window.UnifiedState.project.bpm
 *    etc.
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN DEL MAPEO
  // ============================================

  /**
   * Mapeo de propiedades entre state (app.js) y UnifiedState
   * Formato: { stateProp: 'unifiedStatePath' }
   */
  const STATE_PROPERTY_MAP = {
    // ============================================
    // TRANSPORT
    // ============================================
    playing: 'transport.playing',
    step: 'transport.currentStep',
    playbackStepCounter: 'transport.absoluteStep',
    isRecording: 'transport.recording',

    // ============================================
    // PROJECT
    // ============================================
    bpm: 'project.bpm',

    // ============================================
    // MIX
    // ============================================
    sidechain: 'mix.sends.sidechain',
    sidechainAmount: 'mix.sends.sidechainAmount',
    masterComp: 'mix.master.compression',
    masterCeiling: 'mix.master.ceiling',
    masterFuzz: 'mix.master.fuzz',
    masterMonoCheck: 'mix.master.monoCheck',

    // ============================================
    // AUTOMATION
    // ============================================
    'automation.writeEnabled': 'automation.writeEnabled',
    'automation.readEnabled': 'automation.readEnabled',
    'automation.lanes': 'automation.lanes',

    // ============================================
    // AUTO DJ / AUTO COMPOSER
    // ============================================
    autoComposerEnabled: 'autoDj.enabled',
    autoComposerGenre: 'autoDj.genre',
    autoComposerSecondaryGenre: 'autoDj.secondaryGenre',
    autoComposerGenreBlend: 'autoDj.genreBlend',
    autoComposerGenreBlendMode: 'autoDj.genreBlendMode',

    // Variación y evolución
    autoComposerVariationRate: 'autoDj.variationRate',
    autoComposerVariationBars: 'autoDj.variationBars',
    autoComposerBreakChance: 'autoDj.breakChance',
    autoComposerEvolveEnabled: 'autoDj.evolveEnabled',
    autoComposerEvolveSpeed: 'autoDj.evolveSpeed',
    autoComposerEvolveDepth: 'autoDj.evolveDepth',

    // Estructura macro
    autoComposerSongForm: 'autoDj.songForm',
    autoComposerSongLengthBars: 'autoDj.songLengthBars',
    autoComposerMacroEnabled: 'autoDj.macroEnabled',
    autoComposerMacroPhase: 'autoDj.macroPhase',
    autoComposerMacroProgress: 'autoDj.macroProgress',

    // Comportamiento
    autoComposerBehaviorMode: 'autoDj.behaviorMode',
    autoComposerStability: 'autoDj.stability',
    autoComposerIntensity: 'autoDj.intensity',
    autoComposerEnergy: 'autoDj.energy',
    autoComposerToneAmount: 'autoDj.toneAmount',
    autoComposerHookAmount: 'autoDj.hookAmount',

    // Modos especiales
    autoComposerLiveSetMode: 'autoDj.liveSetMode',
    autoComposerUltraStableMode: 'autoDj.ultraStableMode',
    autoComposerInfiniteMelodyMode: 'autoDj.infiniteMelodyMode',
    autoComposerSongwriterMode: 'autoDj.songwriterMode',
    autoComposerStableSoundLock: 'autoDj.stableSoundLock',

    // Contadores
    autoComposerCycleCounter: 'autoDj.cycleCounter',
    autoComposerBarCounter: 'autoDj.barCounter',
    autoComposerBars: 'autoDj.bars',

    // Estado runtime
    autoComposerPendingGenre: 'autoDj.pendingGenre',
    autoComposerGenreManualLock: 'autoDj.genreManualLock',
    autoComposerLockedGenre: 'autoDj.lockedGenre',

    // ============================================
    // SEQUENCER
    // ============================================
    swing: 'sequencer.swing',
    humanize: 'sequencer.humanize',
  };

  // ============================================
  // MAPEO DE ESTADOS EXTERNOS
  // ============================================

  /**
   * Mapeo de arrangementState a UnifiedState.arrangement
   */
  const ARRANGEMENT_STATE_MAP = {
    enabled: 'arrangement.enabled',
    length: 'arrangement.length',
    loopStart: 'arrangement.loop.start',
    loopEnd: 'arrangement.loop.end',
    loopEnabled: 'arrangement.loop.enabled',
    zoomLevel: 'arrangement.zoom',
    scrollPosition: 'arrangement.scrollPosition',
    currentBar: 'arrangement.currentBar',
    currentStep: 'arrangement.currentStep',
    selectedClipId: 'arrangement.selectedClipId',
    selectedClipIds: 'arrangement.selectedClipIds',
    clips: 'arrangement.clips',
    markers: 'arrangement.markers',
    tracks: 'arrangement.tracks',
    snapValue: 'arrangement.snapValue',
  };

  /**
   * Mapeo de pianoRollState a UnifiedState.pianoRoll
   */
  const PIANO_ROLL_STATE_MAP = {
    visible: 'pianoRoll.visible',
    currentClipId: 'pianoRoll.activeClipId',
    orientation: 'pianoRoll.orientation',
    tool: 'pianoRoll.tool',
    quantization: 'pianoRoll.quantize',
    snapEnabled: 'pianoRoll.snapEnabled',
    zoomX: 'pianoRoll.zoom.x',
    zoomY: 'pianoRoll.zoom.y',
    scrollX: 'pianoRoll.scroll.x',
    scrollY: 'pianoRoll.scroll.y',
    clipboard: 'pianoRoll.clipboard',
    viewOctaveStart: 'pianoRoll.viewOctaveStart',
    viewOctaveRange: 'pianoRoll.viewOctaveRange',
  };

  // ============================================
  // ESTADO DEL BRIDGE
  // ============================================

  const bridgeState = {
    initialized: false,
    syncEnabled: true,
    lastSyncTime: 0,
    syncCount: 0,
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene un valor de un objeto usando notación de punto
   */
  function getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * Establece un valor en un objeto usando notación de punto
   */
  function setNestedValue(obj, path, value) {
    if (!obj || !path) return;
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    if (target && lastKey) {
      target[lastKey] = value;
    }
  }

  // ============================================
  // SINCRONIZACIÓN
  // ============================================

  /**
   * Sincroniza una propiedad de state hacia UnifiedState
   */
  function syncToUnified(stateProp, value) {
    if (!bridgeState.syncEnabled) return;
    if (!window.UnifiedState) return;

    const unifiedPath = STATE_PROPERTY_MAP[stateProp];
    if (unifiedPath) {
      setNestedValue(window.UnifiedState, unifiedPath, value);
    }
  }

  /**
   * Sincroniza una propiedad de UnifiedState hacia state
   */
  function syncFromUnified(unifiedPath, value) {
    if (!bridgeState.syncEnabled) return;
    if (!window.state) return;

    // Buscar la propiedad de state correspondiente
    for (const [stateProp, uPath] of Object.entries(STATE_PROPERTY_MAP)) {
      if (uPath === unifiedPath) {
        if (stateProp.includes('.')) {
          setNestedValue(window.state, stateProp, value);
        } else {
          window.state[stateProp] = value;
        }
        break;
      }
    }
  }

  /**
   * Sincronización completa de state -> UnifiedState
   */
  function syncAllToUnified() {
    if (!window.state || !window.UnifiedState) return;

    for (const [stateProp, unifiedPath] of Object.entries(STATE_PROPERTY_MAP)) {
      let value;
      if (stateProp.includes('.')) {
        value = getNestedValue(window.state, stateProp);
      } else {
        value = window.state[stateProp];
      }
      if (value !== undefined) {
        setNestedValue(window.UnifiedState, unifiedPath, value);
      }
    }

    bridgeState.lastSyncTime = Date.now();
    bridgeState.syncCount++;
  }

  /**
   * Sincronización completa de UnifiedState -> state
   */
  function syncAllFromUnified() {
    if (!window.state || !window.UnifiedState) return;

    for (const [stateProp, unifiedPath] of Object.entries(STATE_PROPERTY_MAP)) {
      const value = getNestedValue(window.UnifiedState, unifiedPath);
      if (value !== undefined) {
        if (stateProp.includes('.')) {
          setNestedValue(window.state, stateProp, value);
        } else {
          window.state[stateProp] = value;
        }
      }
    }

    bridgeState.lastSyncTime = Date.now();
    bridgeState.syncCount++;
  }

  // ============================================
  // SINCRONIZACIÓN DE ESTADOS EXTERNOS
  // ============================================

  /**
   * Sincroniza arrangementState -> UnifiedState.arrangement
   */
  function syncArrangementToUnified() {
    if (!bridgeState.syncEnabled || !window.UnifiedState) return;

    // Obtener arrangementState desde múltiples fuentes posibles
    const arrangementState = window._arrangementState?.arrangementState
      || window.arrangementState;

    if (!arrangementState) return;

    for (const [stateProp, unifiedPath] of Object.entries(ARRANGEMENT_STATE_MAP)) {
      const value = arrangementState[stateProp];
      if (value !== undefined) {
        setNestedValue(window.UnifiedState, unifiedPath, value);
      }
    }
  }

  /**
   * Sincroniza pianoRollState -> UnifiedState.pianoRoll
   */
  function syncPianoRollToUnified() {
    if (!bridgeState.syncEnabled || !window.UnifiedState) return;

    const pianoRollState = window.pianoRollState;
    if (!pianoRollState) return;

    for (const [stateProp, unifiedPath] of Object.entries(PIANO_ROLL_STATE_MAP)) {
      let value = pianoRollState[stateProp];
      // Convertir Set a Array para serialización
      if (value instanceof Set) {
        value = Array.from(value);
      }
      if (value !== undefined) {
        setNestedValue(window.UnifiedState, unifiedPath, value);
      }
    }
  }

  /**
   * Sincroniza todos los estados externos a UnifiedState
   */
  function syncExternalStatesToUnified() {
    syncArrangementToUnified();
    syncPianoRollToUnified();
  }

  /**
   * Sincronización completa de todos los estados
   */
  function syncAllStatesToUnified() {
    syncAllToUnified();
    syncExternalStatesToUnified();
  }

  // ============================================
  // HELPERS PARA MÓDULOS EXTERNOS
  // ============================================

  /**
   * Obtiene una referencia segura al estado global
   * Los módulos deben usar esto en lugar de acceder directamente a state
   */
  function getGlobalState() {
    return window.state || {};
  }

  /**
   * Obtiene un valor del estado global
   * @param {string} path - Propiedad o path con notación de punto
   * @param {*} defaultValue - Valor por defecto si no existe
   */
  function getStateValue(path, defaultValue = undefined) {
    const stateRef = window.state;
    if (!stateRef) return defaultValue;

    if (path.includes('.')) {
      const value = getNestedValue(stateRef, path);
      return value !== undefined ? value : defaultValue;
    }
    return stateRef[path] !== undefined ? stateRef[path] : defaultValue;
  }

  /**
   * Establece un valor en el estado global
   * @param {string} path - Propiedad o path con notación de punto
   * @param {*} value - Valor a establecer
   */
  function setStateValue(path, value) {
    const stateRef = window.state;
    if (!stateRef) return;

    if (path.includes('.')) {
      setNestedValue(stateRef, path, value);
    } else {
      stateRef[path] = value;
    }

    // Sincronizar con UnifiedState
    syncToUnified(path, value);
  }

  // ============================================
  // INICIALIZACIÓN
  // ============================================

  /**
   * Inicializa el bridge
   * Llamar después de que app.js haya creado window.state
   */
  function initStateBridge() {
    if (bridgeState.initialized) {
      console.log('[StateBridge] Ya inicializado');
      return;
    }

    // Esperar a que window.state esté disponible
    if (!window.state) {
      console.log('[StateBridge] Esperando window.state...');
      setTimeout(initStateBridge, 100);
      return;
    }

    // Sincronización inicial de state principal
    syncAllToUnified();

    // Sincronización diferida de estados externos (esperan a que estén disponibles)
    setTimeout(() => {
      syncExternalStatesToUnified();
      console.log('[StateBridge] Estados externos sincronizados');
    }, 500);

    bridgeState.initialized = true;
    console.log('[StateBridge] Puente de estado inicializado');
  }

  /**
   * Habilita/deshabilita la sincronización
   */
  function setSyncEnabled(enabled) {
    bridgeState.syncEnabled = Boolean(enabled);
  }

  /**
   * Obtiene información de diagnóstico
   */
  function getBridgeInfo() {
    return {
      initialized: bridgeState.initialized,
      syncEnabled: bridgeState.syncEnabled,
      lastSyncTime: bridgeState.lastSyncTime,
      syncCount: bridgeState.syncCount,
      hasState: Boolean(window.state),
      hasUnifiedState: Boolean(window.UnifiedState),
      hasArrangementState: Boolean(window._arrangementState?.arrangementState || window.arrangementState),
      hasPianoRollState: Boolean(window.pianoRollState),
      mappedProperties: {
        state: Object.keys(STATE_PROPERTY_MAP).length,
        arrangement: Object.keys(ARRANGEMENT_STATE_MAP).length,
        pianoRoll: Object.keys(PIANO_ROLL_STATE_MAP).length,
      },
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const StateBridge = {
    // Inicialización
    init: initStateBridge,

    // Acceso al estado
    getGlobalState,
    getStateValue,
    setStateValue,

    // Sincronización principal
    syncToUnified,
    syncFromUnified,
    syncAllToUnified,
    syncAllFromUnified,
    setSyncEnabled,

    // Sincronización de estados externos
    syncArrangementToUnified,
    syncPianoRollToUnified,
    syncExternalStatesToUnified,
    syncAllStatesToUnified,

    // Diagnóstico
    getBridgeInfo,

    // Mapeo de referencia
    STATE_PROPERTY_MAP,
  };

  // Exportación dual
  window.StateBridge = StateBridge;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = StateBridge;
  }

  console.log('[StateBridge] Módulo cargado');

})();
