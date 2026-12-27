/**
 * ============================================================================
 * AUTO DJ SUBSYSTEM - INDEX
 * Punto de entrada que coordina todos los modulos del Auto DJ
 * ============================================================================
 *
 * Modulos incluidos:
 * - variation-system.js    Sistema de variación y evolución de patrones
 * - genre-mixer.js         Mezcla de géneros musicales
 * - gain-staging.js        Gestión de ganancia y headroom
 * - expressive-layers.js   Capas expresivas (Theremin, Sawblade)
 * - macro-structure.js     Estructura macro y fases de canción
 * - arrangement-layer.js   Integración con el sistema de Arrangement
 * - bar-runner.js          Ejecutor principal de ciclos
 * - band-composer.js       Composición para géneros de banda
 * - edm-engine.js          Motor EDM (sidechain, wobble, sub-bass)
 * - edm-transitions.js     Transiciones EDM (risers, drops, builds)
 *
 * USO:
 * Este archivo debe cargarse DESPUES de los modulos individuales
 * para verificar que todo esta correctamente inicializado.
 */

(function() {
  'use strict';

  // Verificar que los modulos estan cargados
  const modules = {
    variationSystem: window._autoDjVariationSystem,
    genreMixer: window._autoDjGenreMixer,
    gainStaging: window._autoDjGainStaging,
    expressiveLayers: window._autoDjExpressiveLayers,
    macroStructure: window._autoDjMacroStructure,
    arrangementLayer: window._autoDjArrangementLayer,
    barRunner: window._autoDjBarRunner,
    bandComposer: window._autoDjBandComposer,
    edmEngine: window._autoDjEdmEngine,
    edmTransitions: window._autoDjEdmTransitions,
    hookEngine: window._autoDjHookEngine,
    keyModulation: window._autoDjKeyModulation,
    masteringChain: window._autoDjMasteringChain,
  };

  const loadedModules = Object.entries(modules)
    .filter(([name, mod]) => mod)
    .map(([name]) => name);

  const missingModules = Object.entries(modules)
    .filter(([name, mod]) => !mod)
    .map(([name]) => name);

  if (missingModules.length > 0) {
    console.warn(`[AutoDjIndex] Modulos faltantes: ${missingModules.join(', ')}`);
  }

  // API unificada del AutoDJ
  const AutoDjAPI = {
    // Modulos
    ...modules,

    // Variation System
    applyVariation: modules.variationSystem?.applyAutoComposerVariation,
    applyEvolution: modules.variationSystem?.applyAutoComposerEvolution,

    // Genre Mixer
    applyBlendedGenreSettings: modules.genreMixer?.applyBlendedGenreSettings,

    // Gain Staging
    applyGainStaging: modules.gainStaging?.applyAutoComposerGainStaging,
    getGainReductionFactor: modules.gainStaging?.getAutoComposerGainReductionFactor,
    checkHeadroom: modules.gainStaging?.checkHeadroom,
    SAFE_LIMITS: modules.gainStaging?.SAFE_LIMITS,

    // Expressive Layers
    applyExpressiveLayers: modules.expressiveLayers?.applyAutoComposerExpressiveLayers,
    releaseExpressiveLayers: modules.expressiveLayers?.releaseAutoComposerExpressiveLayers,
    runExpressiveLifecycles: modules.expressiveLayers?.runAutoComposerExpressiveLifecycles,
    getExpressiveLayerStatus: modules.expressiveLayers?.getExpressiveLayerStatus,

    // Macro Structure
    applyMacroStructure: modules.macroStructure?.applyAutoComposerMacroStructure,
    stepEnergyBuildBar: modules.macroStructure?.stepAutoComposerEnergyBuildBar,
    startEnergyBuild: modules.macroStructure?.startAutoComposerEnergyBuild,
    getMacroStatus: modules.macroStructure?.getMacroStructureStatus,
    getMacroPhaseProfile: modules.macroStructure?.getAutoComposerMacroPhaseProfile,

    // Arrangement Layer
    canPlaceClip: modules.arrangementLayer?.canPlaceAutoDjArrangementClip,
    getArrangementContext: modules.arrangementLayer?.getAutoDjArrangementContext,
    getTrackPool: modules.arrangementLayer?.getAutoDjTrackPool,
    getClipsInRange: modules.arrangementLayer?.getClipsInRange,
    calculateTargetBar: modules.arrangementLayer?.calculateTargetBarForNewClip,
    getSectionInfo: modules.arrangementLayer?.getSectionInfoForBar,
    ensureArrangementMode: modules.arrangementLayer?.ensureAutoDjArrangementMode,

    // Bar Runner
    checkPreconditions: modules.barRunner?.checkAutoDjPreconditions,
    ensureClipNotesArray: modules.barRunner?.ensureClipNotesArray,
    getBehaviorProfile: modules.barRunner?.getBehaviorProfile,
    getToneFloor: modules.barRunner?.getToneFloorForGenre,
    applyToneFloor: modules.barRunner?.applyToneFloor,
    calculateCycleContext: modules.barRunner?.calculateCycleContext,
    calculateIntensity: modules.barRunner?.calculateIntensity,
    shouldRunVariation: modules.barRunner?.shouldRunVariation,
    shouldRunEvolution: modules.barRunner?.shouldRunEvolution,
    shouldRemixGenres: modules.barRunner?.shouldRemixGenres,
    applyMixedModeRemix: modules.barRunner?.applyMixedModeRemix,
    updateCooldownCounters: modules.barRunner?.updateCooldownCounters,
    checkMacroPhaseTransition: modules.barRunner?.checkMacroPhaseTransition,
    getStatusSummary: modules.barRunner?.getAutoDjStatusSummary,

    // Band Composer
    isBandGenre: modules.bandComposer?.isBandGenre,
    applyBandComposition: modules.bandComposer?.applyBandComposition,
    resetBandState: modules.bandComposer?.resetBandState,
    getBandComposerStatus: modules.bandComposer?.getBandComposerStatus,
    getBandSongStructure: modules.bandComposer?.getSongStructure,
    getBandCurrentSection: modules.bandComposer?.getCurrentSection,
    getBandChordProgression: modules.bandComposer?.getChordProgression,
    getBandRiffForSection: modules.bandComposer?.getRiffForSection,
    bandRiffToClipNotes: modules.bandComposer?.riffToClipNotes,
    applyBandDrumPattern: modules.bandComposer?.applyBandDrumPattern,
    generateBandDrumFill: modules.bandComposer?.generateDrumFill,
    BAND_GENRES: modules.bandComposer?.BAND_GENRES,

    // EDM Engine
    initEdm: modules.edmEngine?.init,
    isEdmGenre: modules.edmEngine?.isEdmGenre,
    applyEdmProfile: modules.edmEngine?.applyProfile,
    disableEdm: modules.edmEngine?.disable,
    setEdmBpm: modules.edmEngine?.setBpm,
    getWobbleBassParams: modules.edmEngine?.getWobbleBassParams,
    getSubBassParams: modules.edmEngine?.getSubBassParams,
    triggerSidechain: modules.edmEngine?.triggerSidechain,
    connectSidechain: modules.edmEngine?.connectSidechain,
    getEdmStatus: modules.edmEngine?.getEdmEngineStatus,
    // Industrial features
    hasIndustrialFeatures: modules.edmEngine?.hasIndustrialFeatures,
    getIndustrialParams: modules.edmEngine?.getIndustrialParams,
    EDM_GENRES: modules.edmEngine?.EDM_GENRES,
    EDM_GENRE_PROFILES: modules.edmEngine?.EDM_GENRE_PROFILES,

    // EDM Transitions
    hasEdmTransitions: modules.edmTransitions?.hasEdmTransitions,
    getTransitionProfile: modules.edmTransitions?.getTransitionProfile,
    startBuild: modules.edmTransitions?.startBuild,
    executeDrop: modules.edmTransitions?.executeDrop,
    executeFill: modules.edmTransitions?.executeFill,
    triggerEdmEffect: modules.edmTransitions?.triggerEdmEffect,
    triggerScheduledEffects: modules.edmTransitions?.triggerScheduledEffects,
    processTransitionBar: modules.edmTransitions?.processTransitionBar,
    getTransitionState: modules.edmTransitions?.getTransitionState,
    resetTransitionState: modules.edmTransitions?.resetTransitionState,
    EDM_TRANSITION_PROFILES: modules.edmTransitions?.EDM_TRANSITION_PROFILES,

    // Hook Engine
    getCurrentHook: modules.hookEngine?.getCurrentHook,
    generateHook: modules.hookEngine?.generateHook,
    shouldInjectHookNow: modules.hookEngine?.shouldInjectHookNow,
    injectHookIntoClipNotes: modules.hookEngine?.injectHookIntoClipNotes,
    resetHook: modules.hookEngine?.resetHook,
    getHookEngineStatus: modules.hookEngine?.getHookEngineStatus,

    // Key Modulation
    updateKeyModulation: modules.keyModulation?.updateKeyModulation,
    getCurrentKeyShift: modules.keyModulation?.getCurrentKeyShift,
    applyKeyShift: modules.keyModulation?.applyKeyShift,
    resetKeyModulation: modules.keyModulation?.resetKeyModulation,
    getKeyModulationStatus: modules.keyModulation?.getKeyModulationStatus,

    // Mastering Chain
    applyMastering: modules.masteringChain?.applyMasteringForGenreAndPhase,
    getMasteringStatus: modules.masteringChain?.getMasteringStatus,

    // Info
    getModuleStatus() {
      return {
        loaded: loadedModules,
        missing: missingModules,
      };
    }
  };

  // Exportar API unificada
  window.AutoDjAPI = AutoDjAPI;

  // Log de inicializacion
  const totalModules = Object.keys(modules).length;
  console.log(`[AutoDjIndex] Inicializado con ${loadedModules.length}/${totalModules} modulos: ${loadedModules.join(', ')}`);

  if (loadedModules.length === totalModules) {
    console.log('[AutoDjIndex] Todos los modulos cargados correctamente');
  }

})();
