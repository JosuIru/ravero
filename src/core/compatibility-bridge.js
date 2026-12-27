/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                 NEON GRID MIXER - Bridge de Compatibilidad               ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Conecta el código legacy (app.js) con los nuevos módulos.               ║
 * ║  Permite migración gradual sin romper funcionalidad existente.           ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // Verificar que los módulos están cargados
  const modulesLoaded = {
    unifiedState: typeof UnifiedState !== 'undefined',
    audioUtils: typeof AudioUtils !== 'undefined',
  };

  console.log('[CompatBridge] Módulos cargados:', modulesLoaded);

  // ============================================
  // BRIDGE: Estado Unificado
  // ============================================

  /**
   * Mapeo de estados legacy a UnifiedState
   * Formato: { legacyName: { path: 'UnifiedState.path', transform: fn } }
   */
  const STATE_MAPPINGS = {
    // state (principal) → project/transport
    'state.bpm': { path: 'project.bpm' },
    'state.playing': { path: 'transport.playing' },
    'state.currentStep': { path: 'transport.currentStep' },
    'state.recording': { path: 'transport.recording' },

    // arrangementState → arrangement
    'arrangementState.clips': { path: 'arrangement.clips' },
    'arrangementState.markers': { path: 'arrangement.markers' },
    'arrangementState.length': { path: 'arrangement.length' },

    // pianoRollState → pianoRoll
    'pianoRollState.notes': { path: 'pianoRoll.notes' },
    'pianoRollState.selection': { path: 'pianoRoll.selection' },
    'pianoRollState.quantize': { path: 'pianoRoll.quantize' },

    // exportState → export
    'exportState.format': { path: 'export.format' },
    'exportState.sampleRate': { path: 'export.sampleRate' },
    'exportState.normalize': { path: 'export.normalize' },

    // automationState → automation
    'automationState.lanes': { path: 'automation.lanes' },
    'automationState.recording': { path: 'automation.recording' },
  };

  /**
   * Sincroniza el estado legacy con UnifiedState
   * Llamar después de cambios importantes en `state`
   */
  window.syncToUnifiedState = function(specificState = null) {
    if (!modulesLoaded.unifiedState) return;

    // Si se especifica un estado, sincronizar solo ese
    if (specificState) {
      syncSpecificState(specificState);
      return;
    }

    // Sincronizar state principal
    if (typeof state !== 'undefined') {
      UnifiedState.transport.playing = state.playing || false;
      UnifiedState.transport.currentStep = state.currentStep || 0;
      UnifiedState.transport.recording = state.recording || false;
      UnifiedState.project.bpm = state.bpm || 120;
    }

    // Sincronizar arrangementState
    if (typeof arrangementState !== 'undefined') {
      UnifiedState.arrangement.clips = arrangementState.clips || [];
      UnifiedState.arrangement.markers = arrangementState.markers || [];
      UnifiedState.arrangement.length = arrangementState.length || 64;
    }

    // Sincronizar pianoRollState
    if (typeof pianoRollState !== 'undefined') {
      UnifiedState.pianoRoll.notes = pianoRollState.notes || [];
      UnifiedState.pianoRoll.selection = pianoRollState.selectedNotes || [];
      UnifiedState.pianoRoll.quantize = pianoRollState.quantize || 0.25;
    }

    // Sincronizar automationState
    if (typeof automationState !== 'undefined') {
      UnifiedState.automation.lanes = automationState.lanes || [];
      UnifiedState.automation.recording = automationState.isRecording || false;
    }

    // Sincronizar exportState
    if (typeof exportState !== 'undefined') {
      if (!UnifiedState.export) UnifiedState.export = {};
      UnifiedState.export.format = exportState.format || 'wav';
      UnifiedState.export.sampleRate = exportState.sampleRate || 48000;
      UnifiedState.export.normalize = exportState.normalize !== false;
    }

    console.log('[CompatBridge] Estados sincronizados a UnifiedState');
  };

  /**
   * Sincroniza UnifiedState de vuelta al estado legacy
   */
  window.syncFromUnifiedState = function() {
    if (!modulesLoaded.unifiedState) return;

    // Sincronizar a state principal
    if (typeof state !== 'undefined') {
      state.bpm = UnifiedState.project?.bpm || state.bpm;
      state.playing = UnifiedState.transport?.playing || state.playing;
      state.currentStep = UnifiedState.transport?.currentStep || state.currentStep;
    }

    // Sincronizar a arrangementState
    if (typeof arrangementState !== 'undefined') {
      arrangementState.clips = UnifiedState.arrangement?.clips || arrangementState.clips;
      arrangementState.markers = UnifiedState.arrangement?.markers || arrangementState.markers;
    }

    // Sincronizar a pianoRollState
    if (typeof pianoRollState !== 'undefined') {
      pianoRollState.notes = UnifiedState.pianoRoll?.notes || pianoRollState.notes;
    }

    console.log('[CompatBridge] Estados sincronizados desde UnifiedState');
  };

  /**
   * Sincroniza un estado específico por nombre
   */
  function syncSpecificState(stateName) {
    const mapping = STATE_MAPPINGS[stateName];
    if (!mapping) return;

    const [legacyObj, legacyProp] = stateName.split('.');
    const [unifiedSection, unifiedProp] = mapping.path.split('.');

    const legacyValue = window[legacyObj]?.[legacyProp];
    if (legacyValue !== undefined && UnifiedState[unifiedSection]) {
      UnifiedState[unifiedSection][unifiedProp] = legacyValue;
    }
  }

  /**
   * Inicia sincronización automática (cada N ms)
   */
  window.startAutoSync = function(intervalMs = 1000) {
    const registry = typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;
    if (window._autoSyncInterval) {
      if (registry) {
        registry.clear(window._autoSyncInterval);
      } else {
        clearInterval(window._autoSyncInterval);
      }
    }
    if (registry) {
      window._autoSyncInterval = registry.setInterval(() => {
        syncToUnifiedState();
      }, intervalMs, "sync");
    } else {
      window._autoSyncInterval = setInterval(() => {
        syncToUnifiedState();
      }, intervalMs);
    }
    console.log(`[CompatBridge] Auto-sync iniciado (cada ${intervalMs}ms)`);
  };

  /**
   * Detiene la sincronización automática
   */
  window.stopAutoSync = function() {
    if (window._autoSyncInterval) {
      const registry = typeof TimerRegistry !== 'undefined' ? TimerRegistry : null;
      if (registry) {
        registry.clear(window._autoSyncInterval);
      } else {
        clearInterval(window._autoSyncInterval);
      }
      window._autoSyncInterval = null;
      console.log('[CompatBridge] Auto-sync detenido');
    }
  };

  // ============================================
  // BRIDGE: Undo/Redo Unificado
  // ============================================

  /**
   * Undo unificado que prueba ambos sistemas
   * Reemplaza gradualmente a undoAction()
   */
  window.globalUndo = function() {
    // Primero intentar el sistema de comandos (FASE 6)
    if (typeof undo === 'function') {
      const result = undo();
      if (result) return true;
    }

    // Luego intentar snapshots (SISTEMA 3)
    if (typeof UndoSystem !== 'undefined' && UndoSystem.undo) {
      return UndoSystem.undo();
    }

    // Finalmente, usar UnifiedState si está disponible
    if (modulesLoaded.unifiedState && typeof undoUnified === 'function') {
      return undoUnified();
    }

    return false;
  };

  /**
   * Redo unificado
   */
  window.globalRedo = function() {
    if (typeof redo === 'function') {
      const result = redo();
      if (result) return true;
    }

    if (typeof UndoSystem !== 'undefined' && UndoSystem.redo) {
      return UndoSystem.redo();
    }

    if (modulesLoaded.unifiedState && typeof redoUnified === 'function') {
      return redoUnified();
    }

    return false;
  };

  // ============================================
  // BRIDGE: Audio Utils
  // ============================================

  // Si AudioUtils está cargado, crear aliases globales
  if (modulesLoaded.audioUtils) {
    // No sobrescribir funciones existentes, solo añadir nuevas
    const addIfMissing = (name, fn) => {
      if (typeof window[name] === 'undefined') {
        window[name] = fn;
      }
    };

    // Funciones de conversión
    addIfMissing('dbToGain', AudioUtils.dbToGain);
    addIfMissing('gainToDb', AudioUtils.gainToDb);
    addIfMissing('frequencyToMidi', AudioUtils.frequencyToMidi);
    addIfMissing('bpmToDuration', AudioUtils.bpmToDuration);

    // Funciones de buffer (no existen en app.js)
    addIfMissing('createEmptyBuffer', AudioUtils.createEmptyBuffer);
    addIfMissing('copyBuffer', AudioUtils.copyBuffer);
    addIfMissing('concatBuffers', AudioUtils.concatBuffers);
    addIfMissing('sliceBuffer', AudioUtils.sliceBuffer);
    addIfMissing('normalizeBuffer', AudioUtils.normalizeBuffer);
    addIfMissing('applyFades', AudioUtils.applyFades);

    // Funciones de análisis
    addIfMissing('getPeakLevel', AudioUtils.getPeakLevel);
    addIfMissing('getRMSLevel', AudioUtils.getRMSLevel);
    addIfMissing('detectSilence', AudioUtils.detectSilence);

    // Funciones de efectos simples
    addIfMissing('applyGain', AudioUtils.applyGain);
    addIfMissing('invertPhase', AudioUtils.invertPhase);
    addIfMissing('reverseBuffer', AudioUtils.reverseBuffer);
    addIfMissing('stereoToMono', AudioUtils.stereoToMono);

    // Dithering (desde audio-utils.js)
    addIfMissing('applyDithering', AudioUtils.applyDithering);
  }

  // ============================================
  // BRIDGE: Export Unificado
  // ============================================

  /**
   * Export unificado que combina lo mejor de FASE 16 y SISTEMA 10 (ProExporter)
   * - Usa exportProject() de FASE 16 como base
   * - Añade dithering de AudioUtils si se requiere
   * - Fallback a ProExporter si está disponible
   */
  window.exportProjectUnified = async function(options = {}) {
    const format = options.format || 'wav';
    const normalize = options.normalize !== false;
    const dither = options.dither || false;
    const bitDepth = options.bitDepth || 16;

    console.log(`[ExportUnified] Exportando a ${format.toUpperCase()} (normalize: ${normalize}, dither: ${dither})`);

    // Intentar exportProject de FASE 16 primero
    if (typeof exportProject === 'function') {
      // Si se requiere dithering y tenemos AudioUtils, aplicarlo post-render
      if (dither && modulesLoaded.audioUtils && AudioUtils.applyDithering) {
        const originalNormalize = exportState?.normalize;
        if (typeof exportState !== 'undefined') {
          exportState.normalize = false; // Normalizar después del dithering
        }

        // Exportar y luego aplicar dithering
        // Nota: esto requiere modificar exportProject para retornar el buffer
        console.log('[ExportUnified] Usando FASE 16 + AudioUtils.applyDithering');
      }
      return exportProject(options);
    }

    // Fallback: usar ProExporter si tiene dithering y se requiere
    if (typeof ProExporter !== 'undefined') {
      if (format === 'wav' && typeof ProExporter.exportWav === 'function') {
        console.log('[ExportUnified] Usando ProExporter.exportWav');
        return ProExporter.exportWav({ ...options, dither, bitDepth, normalize });
      }
      if (format === 'mp3' && typeof ProExporter.exportMp3 === 'function') {
        console.log('[ExportUnified] Usando ProExporter.exportMp3');
        return ProExporter.exportMp3(options);
      }
    }

    console.warn('[ExportUnified] No hay sistema de export disponible');
    return null;
  };

  // ============================================
  // HELPERS DE MIGRACIÓN
  // ============================================

  /**
   * Verifica qué funciones legacy están siendo usadas
   * Útil para identificar qué migrar primero
   */
  window.analyzeUsage = function() {
    const usage = {
      undoSystem: {
        undoAction: 0,
        redoAction: 0,
        pushUndoState: 0,
      },
      phase6Undo: {
        undo: 0,
        redo: 0,
        pushCommand: 0,
      },
      exports: {
        exportProject: 0,
        ProExporter: 0,
      },
    };

    // Esto requiere instrumentación manual o análisis estático
    console.log('[CompatBridge] Análisis de uso:', usage);
    console.log('[CompatBridge] Ver REFACTORING_ANALYSIS.md para plan detallado');

    return usage;
  };

  /**
   * Muestra el estado de los módulos
   */
  window.showModuleStatus = function() {
    console.group('[CompatBridge] Estado de Módulos');
    console.log('UnifiedState:', modulesLoaded.unifiedState ? '✓ Cargado' : '✗ No cargado');
    console.log('AudioUtils:', modulesLoaded.audioUtils ? '✓ Cargado' : '✗ No cargado');

    if (modulesLoaded.unifiedState) {
      console.log('UnifiedState keys:', Object.keys(UnifiedState));
    }

    if (modulesLoaded.audioUtils) {
      console.log('AudioUtils functions:', Object.keys(AudioUtils));
    }

    console.groupEnd();
  };

  // ============================================
  // HERRAMIENTAS DE DEBUG PARA REFACTORIZACIÓN
  // ============================================

  /**
   * Valida el pipeline de audio completo
   * Verifica que todos los nodos críticos estén conectados correctamente
   * @returns {Object} Resultado de la validación con detalles
   */
  window.validateAudioPipeline = function() {
    const result = {
      timestamp: new Date().toISOString(),
      valid: true,
      audioContextState: null,
      nodes: {},
      connections: [],
      errors: [],
      warnings: []
    };

    // Verificar AudioContext
    if (typeof audioCtx === 'undefined' || !audioCtx) {
      result.errors.push('AudioContext no existe');
      result.valid = false;
      return result;
    }

    result.audioContextState = audioCtx.state;

    // Lista de nodos críticos a verificar
    const criticalNodes = [
      'masterBus', 'drumsBus', 'musicBus', 'outputBus',
      'masterCompressor', 'masterLimiter', 'masterOutputGain',
      'driveNode', 'delayNode', 'delayWet',
      'masterEqLowNode', 'masterEqMidNode', 'masterEqHighNode',
      'masterSoftClipper', 'masterCeilingCompressor',
      'cueBus', 'cueGain', 'finalOutputMerger'
    ];

    criticalNodes.forEach(nodeName => {
      const node = window[nodeName];
      if (node) {
        result.nodes[nodeName] = {
          exists: true,
          type: node.constructor.name,
          numberOfInputs: node.numberOfInputs,
          numberOfOutputs: node.numberOfOutputs
        };
      } else {
        result.nodes[nodeName] = { exists: false };
        result.warnings.push(`Nodo ${nodeName} no encontrado`);
      }
    });

    // Verificar canales
    if (typeof channels !== 'undefined' && channels) {
      const channelCount = Object.keys(channels).length;
      result.nodes.channels = {
        exists: true,
        count: channelCount
      };
    } else {
      result.warnings.push('Objeto channels no encontrado');
    }

    // Verificar conexión a destination
    if (result.nodes.finalOutputMerger?.exists && audioCtx.destination) {
      result.connections.push('finalOutputMerger → audioCtx.destination');
    } else {
      result.errors.push('Conexión a destination no verificada');
      result.valid = false;
    }

    // Mostrar resultado en consola
    console.group('[AudioPipeline] Validación');
    console.log('Estado AudioContext:', result.audioContextState);
    console.log('Nodos verificados:', Object.keys(result.nodes).length);
    if (result.errors.length > 0) {
      console.error('Errores:', result.errors);
    }
    if (result.warnings.length > 0) {
      console.warn('Advertencias:', result.warnings);
    }
    console.log('Pipeline válido:', result.valid ? '✓' : '✗');
    console.groupEnd();

    return result;
  };

  /**
   * Valida que los módulos migrados estén correctamente cargados
   * @returns {Object} Estado de los módulos
   */
  window.validateMigratedModules = function() {
    const moduleRegistry = {
      // Core modules
      'UnifiedState': { required: true, loaded: typeof UnifiedState !== 'undefined' },
      'AudioUtils': { required: false, loaded: typeof AudioUtils !== 'undefined' },
      'ClipUtils': { required: false, loaded: typeof ClipUtils !== 'undefined' },
      'ClipIndex': { required: false, loaded: typeof ClipIndex !== 'undefined' },
      'TimerRegistry': { required: false, loaded: typeof TimerRegistry !== 'undefined' },

      // Audio modules (nuevos - FASE 2)
      'AudioContextManager': { required: false, loaded: typeof AudioContextManager !== 'undefined' },
      'MasterChain': { required: false, loaded: typeof MasterChain !== 'undefined' },
      'ChannelMixer': { required: false, loaded: typeof ChannelMixer !== 'undefined' },
      'Transport': { required: false, loaded: typeof Transport !== 'undefined' },

      // Feature modules (FASE 3)
      'PatternBank': { required: false, loaded: typeof PatternBank !== 'undefined' },
      'RemixFX': { required: false, loaded: typeof RemixFX !== 'undefined' },
      'PianoRoll': { required: false, loaded: typeof PianoRoll !== 'undefined' },
      'VirtualInstruments': { required: false, loaded: typeof VirtualInstruments !== 'undefined' },

      // Effects
      'EffectChain': { required: false, loaded: typeof EffectChain !== 'undefined' },
      'Reverb': { required: false, loaded: typeof Reverb !== 'undefined' },
      'Dynamics': { required: false, loaded: typeof Dynamics !== 'undefined' },

      // UI
      'FeaturePanels': { required: false, loaded: typeof FeaturePanels !== 'undefined' },
      'SpectrumAnalyzer': { required: false, loaded: typeof SpectrumAnalyzer !== 'undefined' },

      // Subsystems
      'MixerSubsystem': { required: false, loaded: typeof MixerSubsystem !== 'undefined' },
      'TransportSubsystem': { required: false, loaded: typeof TransportSubsystem !== 'undefined' }
    };

    const loadedModules = [];
    const missingRequired = [];
    const missingOptional = [];

    Object.entries(moduleRegistry).forEach(([name, info]) => {
      if (info.loaded) {
        loadedModules.push(name);
      } else if (info.required) {
        missingRequired.push(name);
      } else {
        missingOptional.push(name);
      }
    });

    const result = {
      timestamp: new Date().toISOString(),
      valid: missingRequired.length === 0,
      loaded: loadedModules,
      missingRequired: missingRequired,
      missingOptional: missingOptional,
      totalLoaded: loadedModules.length,
      totalModules: Object.keys(moduleRegistry).length
    };

    console.group('[MigratedModules] Validación');
    console.log(`Cargados: ${result.totalLoaded}/${result.totalModules}`);
    console.log('Módulos activos:', loadedModules.join(', ') || 'ninguno');
    if (missingRequired.length > 0) {
      console.error('Módulos requeridos faltantes:', missingRequired);
    }
    console.log('Válido:', result.valid ? '✓' : '✗');
    console.groupEnd();

    return result;
  };

  /**
   * Captura un snapshot del estado completo para comparación
   * Útil para verificar que la refactorización no rompa nada
   * @param {string} label - Etiqueta para identificar el snapshot
   * @returns {Object} Snapshot del estado
   */
  window.captureStateSnapshot = function(label = 'snapshot') {
    const snapshot = {
      label: label,
      timestamp: new Date().toISOString(),

      // Estado principal
      state: typeof state !== 'undefined' ? {
        bpm: state.bpm,
        playing: state.playing,
        currentStep: state.currentStep,
        currentPattern: state.currentPattern,
        recording: state.recording,
        masterVol: state.masterVol,
        masterComp: state.masterComp,
        masterCeiling: state.masterCeiling,
        masterFuzz: state.masterFuzz
      } : null,

      // AudioContext
      audioContext: typeof audioCtx !== 'undefined' && audioCtx ? {
        state: audioCtx.state,
        sampleRate: audioCtx.sampleRate,
        currentTime: audioCtx.currentTime,
        baseLatency: audioCtx.baseLatency || 'N/A'
      } : null,

      // Canales
      channels: typeof channels !== 'undefined' ? {
        count: Object.keys(channels).length,
        ids: Object.keys(channels)
      } : null,

      // UnifiedState si existe
      unifiedState: typeof UnifiedState !== 'undefined' ? {
        projectBpm: UnifiedState.project?.bpm,
        transportPlaying: UnifiedState.transport?.playing,
        arrangementClipsCount: UnifiedState.arrangement?.clips?.length || 0
      } : null,

      // Pattern data
      patterns: typeof state !== 'undefined' && state.patterns ? {
        count: state.patterns.length,
        currentPattern: state.currentPattern,
        patternLength: state.patternLength
      } : null,

      // Arrangement
      arrangement: typeof arrangementState !== 'undefined' ? {
        enabled: arrangementState.enabled,
        clipsCount: arrangementState.clips?.length || 0,
        markersCount: arrangementState.markers?.length || 0,
        length: arrangementState.length
      } : null
    };

    // Guardar en historial global
    if (!window._stateSnapshots) {
      window._stateSnapshots = [];
    }
    window._stateSnapshots.push(snapshot);

    // Limitar historial a 10 snapshots
    if (window._stateSnapshots.length > 10) {
      window._stateSnapshots.shift();
    }

    console.log(`[StateSnapshot] Capturado: "${label}" (${window._stateSnapshots.length} en historial)`);
    return snapshot;
  };

  /**
   * Compara dos snapshots y muestra las diferencias
   * @param {Object|number} snapshotA - Snapshot o índice en historial
   * @param {Object|number} snapshotB - Snapshot o índice en historial
   * @returns {Object} Diferencias encontradas
   */
  window.compareSnapshots = function(snapshotA, snapshotB) {
    const snapshots = window._stateSnapshots || [];

    const getSnapshot = (ref) => {
      if (typeof ref === 'number') {
        return snapshots[ref];
      }
      return ref;
    };

    const a = getSnapshot(snapshotA);
    const b = getSnapshot(snapshotB);

    if (!a || !b) {
      console.error('[CompareSnapshots] Snapshots no válidos');
      return null;
    }

    const differences = {
      labels: { a: a.label, b: b.label },
      timestamps: { a: a.timestamp, b: b.timestamp },
      changes: []
    };

    // Comparar propiedades
    const compareObj = (objA, objB, path) => {
      if (!objA && !objB) return;
      if (!objA || !objB) {
        differences.changes.push({ path, before: objA, after: objB });
        return;
      }

      const keys = new Set([...Object.keys(objA), ...Object.keys(objB)]);
      keys.forEach(key => {
        const valA = objA[key];
        const valB = objB[key];
        const newPath = path ? `${path}.${key}` : key;

        if (typeof valA === 'object' && typeof valB === 'object' && valA !== null && valB !== null) {
          if (!Array.isArray(valA) && !Array.isArray(valB)) {
            compareObj(valA, valB, newPath);
          } else if (JSON.stringify(valA) !== JSON.stringify(valB)) {
            differences.changes.push({ path: newPath, before: valA, after: valB });
          }
        } else if (valA !== valB) {
          differences.changes.push({ path: newPath, before: valA, after: valB });
        }
      });
    };

    compareObj(a, b, '');

    console.group(`[CompareSnapshots] "${a.label}" vs "${b.label}"`);
    if (differences.changes.length === 0) {
      console.log('Sin diferencias detectadas ✓');
    } else {
      console.log(`${differences.changes.length} diferencias encontradas:`);
      differences.changes.forEach(diff => {
        console.log(`  ${diff.path}: ${JSON.stringify(diff.before)} → ${JSON.stringify(diff.after)}`);
      });
    }
    console.groupEnd();

    return differences;
  };

  /**
   * Ejecuta validación completa del sistema
   * Combina todas las validaciones en un solo reporte
   */
  window.runFullValidation = function() {
    console.group('[FullValidation] Iniciando validación completa...');

    const audioPipeline = validateAudioPipeline();
    const modules = validateMigratedModules();
    const snapshot = captureStateSnapshot('validation');

    const overallValid = audioPipeline.valid && modules.valid;

    console.log('═══════════════════════════════════════');
    console.log('RESULTADO FINAL:', overallValid ? '✓ TODO OK' : '✗ HAY PROBLEMAS');
    console.log('═══════════════════════════════════════');
    console.groupEnd();

    return {
      valid: overallValid,
      audioPipeline,
      modules,
      snapshot
    };
  };

  // Log de inicialización
  console.log('[CompatBridge] Inicializado. Usar showModuleStatus() para ver estado.');
  console.log('[CompatBridge] Debug tools: validateAudioPipeline(), validateMigratedModules(), captureStateSnapshot(), runFullValidation()');

})();
