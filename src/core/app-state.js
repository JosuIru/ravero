/**
 * ESTADO GLOBAL de la app (desmontaje de app.js, lote "state").
 *
 * Fuente única del objeto `state`. Carga DESPUÉS de app-constants/app-init/
 * input-configs/channel-defaults/real-sampler-config (todas sus deps de carga:
 * STEPS, IS_MOBILE_DEVICE, IS_FILE_PROTOCOL, defaultPatterns, DEFAULT_CHANNEL_*,
 * DEFAULT_REAL_SAMPLER_BANK, WORKSPACE_PANEL_KEYS — todas window.*) y ANTES que
 * app.js, cuyas referencias bare a `state` resuelven ahora a window.state.
 */
(function () {
  'use strict';

  const state = {
    playing: false,
    step: 0,
    bpm: 120,
    nextNoteTime: 0,
    scheduleAhead: 0.12,
    lookAheadMs: 25,
    timerId: null,
    soloed: new Set(),
    muted: new Set(),
    patterns: structuredClone(defaultPatterns),
    // === SNAPSHOT DE PATRONES PARA REPRODUCCIÓN ===
    // Copia de patterns al inicio de cada barra para evitar que modificaciones
    // del AutoComposer afecten la barra que se está reproduciendo
    patternsSnapshot: null,
    patternsSnapshotBar: -1, // Barra para la cual se creó el snapshot
    // === VELOCIDADES POR STEP (Ghost Notes) ===
    // 0.3 = ghost note, 1 = normal, 1.2 = accent
    patternVelocities: {
      kick: new Array(64).fill(1),
      snare: new Array(64).fill(1),
      hihat: new Array(64).fill(1),
      bass: new Array(64).fill(1),
      clap: new Array(64).fill(1),
    },
    // === HI-HAT OPENNESS POR STEP ===
    // 0 = closed, 1 = open
    hihatOpenness: new Array(64).fill(0),
    // === KILL SWITCH PARA GUITARRA ===
    killSwitch: {
      enabled: false,
      pattern: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // 1=sonido, 0=silencio
      autoMode: false,
      rate: 2, // velocidad del kill switch automático
    },
    // === RIFF SEQUENCER ===
    riffSequencer: {
      enabled: false,
      activeRiffs: {}, // trackId -> riff data
    },
    // === EFECTOS ROCK/METAL ===
    wahWah: {
      enabled: false,
      mode: 'auto',
      lfoRate: 2,
      lfoDepth: 0.8,
      resonance: 5,
      position: 0.5,
    },
    pitchShifter: {
      enabled: false,
      semitones: 0,
      mode: 'normal',
      mix: 0.7,
    },
    // === PATTERN BANK: Sistema de patrones guardables ===
    patternBank: {},  // Se inicializa en initPatternBank()
    selectedPatternIndex: {},  // Índice de patrón seleccionado por track (0-15)
    isRecording: false,
    swing: 0.12,
    humanize: 0.04,
    sidechain: 0.55,
    sidechainAmount: 0.55,
    sidechainSource: "kick",
    cueVolume: 0.8,
    cueOutputMode: "mix",
    masterComp: 0.55,
    masterCeiling: 0.92,
    masterFuzz: 0.08, // bajado 0.18→0.08: el fuzz del máster ensuciaba/saturaba el grave ("bass desastroso")
    masterEqEnabled: false,
    masterEqLow: 0,
    masterEqMid: 0,
    masterEqHigh: 0,
    masterMonoCheck: false,
    masterPanelMuted: false,
    performanceChaos: 0.35,
    arrangementEnabled: false,
    arrangementSectionName: "Loop",
    playbackStepCounter: 0,
    scenes: {
      A: null,
      B: null,
      C: null,
    },
    sceneRecallSmooth: true,
    sceneTransitionMs: 1200,
    instrumentPreset: "mic-sample",
    instrumentOctave: 4,
    instrumentVol: 0.72,  // Reducido para mejor balance con otros elementos de la mezcla
    instrumentReverb: 0.22,
    instrumentSpread: 14,
    chordMode: "off",
    arpRate: "off",
    voiceMode: "poly",
    instrumentKeyboardMap: "classic",
    instrumentKeyLatch: false,
    instrumentGlide: 0.03,
    instrumentLfoRate: 2.4,
    instrumentLfoDepth: 0.08,
    instrumentDistort: 0.05,
    instrumentFold: 0.03,
    instrumentCrush: 0.02,
    instrumentRing: 0.02,
    instrumentDisperse: 0.1,
    instrumentSamplerBank: DEFAULT_REAL_SAMPLER_BANK,
    instrumentSampleRootMidi: 60,
    instrumentSampleGrain: 0.18,
    instrumentSampleHumanize: 0.24,
    instrumentSampleRoundRobin: 3,
    instrumentSampleLength: 0.62,
    instrumentSamplePunch: 0.28,
    clipArmed: false,
    clipEnabled: false,  // CAMBIO: Desactivado por defecto para evitar melodías fantasma
    clipMuted: false,  // Permite mutear el instrumento/clip independientemente
    clipMelodyDirectMode: true,
    clipNotes: Array.from({ length: STEPS }, () => null),
    currentStyleLabel: "custom",
    lastSonifyPatchAt: 0,
    kickTune: -5,
    kickBoom: 0.58,
    // Sistema de sonidos de percusión configurables
    drumSounds: {
      kick: { preset: "808", pitch: 0, decay: 0.5, attack: 0, filter: 1, drive: 0, volume: 1.0 },
      snare: { preset: "909", pitch: 0, decay: 0.5, attack: 0, filter: 1, drive: 0, volume: 1.0 },
      hihat: { preset: "808closed", pitch: 0, decay: 0.3, attack: 0, filter: 1, drive: 0, volume: 0.9 },
      bass: { preset: "sub", pitch: 0, decay: 0.6, attack: 0, filter: 1, drive: 0, volume: 1.0 },
      clap: { preset: "909", pitch: 0, decay: 0.4, attack: 0, filter: 1, drive: 0, volume: 0.95 },
    },
    channelProbability: { kick: 1, snare: 1, hihat: 1, bass: 1, clap: 1 },
    channelSends: structuredClone(DEFAULT_CHANNEL_SENDS),
    channelInserts: structuredClone(DEFAULT_CHANNEL_INSERTS),
    channelLatencyMs: structuredClone(DEFAULT_CHANNEL_LATENCY_MS),
    extraLatencyMs: structuredClone(DEFAULT_EXTRA_LATENCY_MS),
    returnDelayLevel: 0.24,
    returnReverbLevel: 0.28,
    busLevels: {
      drums: 1,
      music: 1,
    },
    busMuted: {
      drums: false,
      music: false,
    },
    busSolo: {
      drums: false,
      music: false,
    },
    cueTracks: new Set(),
    automation: {
      writeEnabled: false,
      readEnabled: true,
      writeMode: "write",
      selectedParam: "masterFuzz",
      trimByParam: {},
      modeByParam: {},
      lanes: {},
    },
    viewMode: "full",
    detailMode: "advanced",
    // El dueño es idioma-ravero.js (toda la web); aquí solo se copia para los textos del Estudio.
    uiLanguage: window.IdiomaRavero ? window.IdiomaRavero.actual : "es",
    tooltipEnabled: true,
    tooltipDensity: "pro",
    calmMode: false,
    hoverAssistEnabled: true,
    hoverAssistScale: 1.22,
    showPerformanceHud: false,
    showMasterSection: true,
    showInstrumentSection: true,
    showLabSection: true,
    toolsDocked: typeof window !== "undefined" ? window.innerWidth < 700 : false,
    focusedPanel: "arrangement",
    panelBasic: new Set(),
    panelPinned: {},
    masterSectionCollapsed: {},
    panelSectionCollapsed: {},
    startupVisualScene: "none",
    uiTheme: "default",
    uiTier: "essential", // "essential" | "advanced" | "pro"
    panelOrder: [...WORKSPACE_PANEL_KEYS],
    panelMinimized: new Set(),
    panelHeights: {},
    lockedTracks: new Set(),
    reactorX: 0.45,
    reactorY: 0.35,
    reactorLatch: false,
    reactorEvolveEnabled: false,
    reactorEvolveBars: 2,
    reactorBarsSinceEvolve: 0,
    reactorMacroArmed: false,
    reactorMacroPlay: false,
    reactorMacro: Array.from({ length: STEPS }, () => null),
    reactorMacroSlotA: Array.from({ length: STEPS }, () => null),
    reactorMacroSlotB: Array.from({ length: STEPS }, () => null),
    macroMorph: 0,
    currentGuideKey: "industrial",
    guideChallengeActive: false,
    guideObjectiveIndex: 0,
    lastReactorHitAt: 0,
    guideProgress: {},
    guideExpertMode: false,
    guideChallengeStartedAt: 0,
    guideElapsedMs: 0,
    guideAttempts: 0,
    guideAutoCompletions: 0,
    autoComposerEnabled: false,
    autoDjSimpleMode: true,
    autoDjSimplePrompt: "",
    autoDjSimpleBars: 8,
    autoDjSimpleTemplate: "auto",
    autoComposerGenre: "auto",
    // === SISTEMA DE MEZCLA DE GÉNEROS ===
    autoComposerSecondaryGenre: "none",  // Género secundario para blend
    autoComposerSecondaryVirtual: null,  // si el secundario es un virtual (taller/sueno/orbita): su nombre; el secundario guarda el tronco (SegundoGenero)
    autoComposerGenreBlend: 0,           // 0 = solo primario, 1 = solo secundario
    autoComposerGenreBlendMode: "smooth", // smooth, rhythmic, melodic, full
    // === CONTROL DE VARIACIÓN TEMPORAL ===
    autoComposerVariationRate: 0.45,     // Cuánta variación cada X compases
    autoComposerVariationBars: 8,        // Cada cuántos compases variar
    autoComposerBreakChance: 0.15,       // Probabilidad de breaks/fills
    // === EVOLUCIÓN AUTOMÁTICA ===
    autoComposerEvolveEnabled: true,     // Evolución continua activa
    autoComposerEvolveSpeed: 0.5,        // Velocidad de evolución (0-1)
    autoComposerEvolveDepth: 0.4,        // Profundidad de cambios (0-1)
    autoComposerSongForm: "auto",
    autoComposerSongLengthBars: "auto",
    autoComposerSongwriterMode: true,
    autoComposerMacroEnabled: true,
    autoComposerSongStartStep: 0,
    autoComposerMacroPhase: "intro",
    autoComposerMacroProgress: 0,
    autoComposerMacroBaseRoot: 48,
    autoComposerMacroTargetRoot: 48,
    autoComposerSongPlan: null,
    autoComposerSongPlanFingerprint: "",
    autoComposerSongPlanCycleIndex: 0,
    autoComposerSongPlanGoal: "none",
    autoComposerLastSectionKey: "loop",
    autoComposerLastStrongFamily: "A",
    autoComposerThemeRecallArmed: false,
    autoComposerThemeRecallFamily: "",
    autoComposerThemeRecallCyclesLeft: 0,
    autoComposerThemeRecallLastUsed: "",
    autoComposerRepriseSectionStarts: 0,
    autoComposerRepriseArmed: false,
    autoComposerRepriseFamily: "",
    autoComposerRepriseCyclesLeft: 0,
    autoComposerRepriseTranspose: 0,
    autoComposerArrangementMacroMode: "idle",
    autoComposerArrangementMacroSectionCount: 0,
    autoComposerArrangementMacroBlockBars: 8,
    autoComposerArrangementMacroGlueBars: 2,
    autoComposerArrangementMacroLastSignature: "",
    autoComposerArrangementMacroRecentSignatures: [],
    autoComposerArrangementMacroRepeatCount: 0,
    autoComposerArrangementMacroSimilarityHits: 0,
    autoComposerArrangementMacroAntiRepeatHits: 0,
    autoComposerArrangementMacroAntiRepeatActive: false,
    autoComposerArrangementMacroNoveltyBudget: 0.55,
    autoComposerArrangementMacroNoveltyDebt: 0,
    autoComposerArrangementMacroNoveltyLast: 0,
    autoComposerArrangementMacroLastFamily: "A",
    autoComposerArrangementMacroFamilyTransitionFrom: "A",
    autoComposerArrangementMacroFamilyTransitionLeft: 0,
    autoComposerSectionLiftMode: "idle",
    autoComposerSectionLiftBarsLeft: 0,
    autoComposerSectionLiftBase: null,
    autoComposerPendingGenre: null,
    autoComposerGenreManualLock: false,
    autoComposerLockedGenre: null,
    autoComposerCleanProfilePrimed: false,
    // ALINEADOS CON LA UI: los sliders arrancan en 0.55/0.58 (index.html) pero el state
    // arrancaba en 0.34/0.40 y solo se sincronizaba al TOCAR el slider → la app sonaba
    // más apagada de lo que la UI prometía (intensidad efectiva ~0.30: velocities flojas,
    // menos fills/capas — "canciones apagadas") hasta que el usuario movía un control.
    // Una sola fuente de verdad: el default de state = el default visible del slider.
    autoComposerIntensity: 0.55,
    autoComposerEnergy: 0.58,
    autoComposerStability: 0.9,
    autoComposerDrummerFeel: 0.4,
    autoComposerDrummerStyle: "human",
    autoComposerEnergyBuildActive: false,
    autoComposerEnergyBuildBarsLeft: 0,
    autoComposerEnergyBuildBarsTotal: 0,
    autoComposerEnergyBuildStart: 0.58,
    autoComposerEnergyBuildTarget: 0.9,
    autoComposerTempoRps: 0.95,
    autoComposerTempoTargetBpm: 120,
    autoComposerTempoTargetHoldBars: 0,
    autoComposerMobileBpmHoldEnabled: true,
    autoComposerTempoLockEnabled: false,
    autoComposerTempoLockBpm: 120,
    autoComposerTransitionFxEnabled: false,
    autoComposerStableSoundLock: true,
    autoComposerLiveSetMode: true,
    autoComposerLivePhraseBars: 8,
    autoComposerUltraStableMode: false,
    autoComposerConcertMode: false,
    autoComposerCeremonyMode: false,
    autoComposerCeremonyBars: 32,
    autoComposerCeremonyLockedScale: "profile",
    autoComposerRitualDriftMode: false,
    autoComposerRitualDriftPhase: 0,
    autoComposerRitualDriftDepth: 0.38,
    autoComposerRitualBaseToneAmount: 0.78,
    autoComposerRitualBaseDelay: 0.35,
    autoComposerRitualBaseReverb: 0.4,
    autoComposerRitualBaseInstrumentReverb: 0.22,
    autoComposerBarsSinceStyleChange: 32,
    autoComposerBarsSinceInstrumentChange: 32,
    autoComposerBarsSinceRootChange: 64,
    autoComposerCycleCounter: 0,
    autoComposerTempoRampActive: false,
    autoComposerTempoRampFromBpm: 120,
    autoComposerTempoRampToBpm: 120,
    autoComposerTempoRampStartMs: 0,
    autoComposerTempoRampDurationMs: 0,
    autoComposerTempoLastSentBpm: 120,
    autoComposerTempoAnchorBpm: 120,
    autoComposerToneAmount: 0.56,
    autoComposerMelody: 0.55,           // Aumentado: más actividad melódica
    autoComposerMelodyNovelty: 0.45,    // Aumentado: más variación en melodías
    autoComposerHookAmount: 0.58,       // Aumentado: hooks más frecuentes
    autoComposerRiffIntensity: "medium",
    autoComposerGenreFidelity: "strict",
    autoComposerScale: "profile",
    autoComposerMelodyRange: 12,        // Aumentado: rango de 1 octava
    autoComposerBassRole: "root",
    autoComposerInstrumentRole: "rhythm",
    autoComposerBassPattern: Array.from({ length: STEPS }, () => 0),
    autoComposerCadenceStep: 0,
    autoComposerTransitionFillBarsLeft: 0,
    autoComposerTransitionFillStage: 0,
    autoComposerBassTurnaroundBarsLeft: 0,
    autoComposerDrumFillAccent: {
      kick: null,
      snare: null,
      hihat: null,
      clap: null,
    },
    autoComposerDrumFillAccentBarsLeft: 0,
    // Mood controls (0-1, 0.5 = neutral)
    autoComposerMoodHappy: 0.5,    // 0 = triste, 1 = alegre
    autoComposerMoodBright: 0.5,   // 0 = oscuro, 1 = claro
    autoComposerMoodAggro: 0.5,    // 0 = suave, 1 = macarra
    autoComposerMoodMelodic: 0.5,  // 0 = rítmico, 1 = melódico
    autoComposerMoodEnergy: 0.5,   // 0 = calmado, 1 = intenso
    autoComposerMoodSpace: 0.5,    // 0 = seco, 1 = atmosférico
    autoComposerBars: 4,
    autoComposerInfiniteMelodyMode: false,
    autoComposerProgBuildMode: false,
    autoComposerProgBuildIntensity: "club",
    autoComposerBehaviorMode: "smooth",
    autoComposerMaintenanceMode: "soft",
    autoComposerWarmupCycles: IS_MOBILE_DEVICE ? 6 : 4,
    autoComposerMaintenancePulseEnabled: true,
    autoComposerSoftClipEnabled: false,
    autoComposerSoftClipAmount: 0.35, // bajado 0.58→0.35: el soft-clip del máster saturaba el grave en todos los géneros
    autoComposerModeSlotA: null,
    autoComposerModeSlotB: null,
    autoDjSetAutoMode: "balanced",
    autoComposerInstrumentEnabled: true,
    autoComposerRealInstrumentsEnabled: !IS_FILE_PROTOCOL,
    autoComposerInstrumentGuardEnabled: true,
    autoComposerThereminEnabled: !IS_MOBILE_DEVICE,   // r251: ON por defecto en desktop (off en móvil); vuelve "de vez en cuando" en géneros no-electrónicos, fases de tensión
    autoComposerSawbladeEnabled: false,
    autoComposerBarCounter: 0,
    autoComposerThereminBarsLeft: 0,
    autoComposerSawbladeBarsLeft: 0,
    autoComposerThereminOwned: false,
    autoComposerSawbladeOwned: false,
    autoComposerPhraseBarsLeft: 0,
    autoComposerPhraseRoot: 48,
    autoComposerStyleCooldownBars: 0,
    autoComposerLastMidi: 48,
    autoComposerHookGenre: "",
    autoComposerHookNotes: [],
    autoComposerHookBarsLeft: 0,
    autoComposerVocalLayerBarsLeft: 0,
    autoComposerVocalLayerMode: "hum",
    autoComposerVocalPhraseSlot: "A",
    autoComposerVocalPhraseRole: "call",
    autoComposerVocalIntent: "question",
    autoComposerVocalMacroPhraseIndex: 0,
    autoComposerVocalPhonemeMemory: {},
    autoComposerHarmonySignature: "",
    autoComposerHarmonyMood: "minor",
    autoComposerHarmonyLockUntilCycle: 0,
    autoComposerLeadThemeBarsLeft: 0,
    autoComposerLeadThemeLastKey: "",
    autoComposerLeadThemeSlot: "A",
    autoComposerLeadThemeRepeat: 1,
    autoComposerLeadThemeSection: "loop",
    autoComposerLeadThemeFamily: "A",
    autoComposerLeadThemeRepeatMemory: {},
    autoComposerMotifMemory: {},
    autoComposerMotifArchive: {},
    autoComposerLastMasterLufs: -14,
    autoComposerLongFormBars: 96,
    autoComposerDebugEnabled: false,
    autoComposerDebugFilter: "all",
    autoComposerDebugLog: [],
    // === NUEVOS SISTEMAS ===
    // Undo/Redo
    undoHistory: [],
    undoFuture: [],
    undoMaxHistory: 100,
    // Harmony Engine
    harmonyKey: "C",
    harmonyScale: "minor",
    harmonyProgression: "minor",
    harmonyProgressionPosition: 0,
    harmonyBarsPerChord: 4,
    harmonyAutoAdvance: true,
    harmonyApplyMixerBase: true,
    bassNotesByStep: Array.from({ length: 16 }, () => null),
    // MIDI System
    midiEnabled: false,
    midiClockEnabled: false,
    midiClockMode: "internal", // internal, external, send
    midiLearnActive: false,
    midiLearnTarget: null,
    midiInputDevices: [],
    midiOutputDevices: [],
    // AI Agents
    aiAgentEnabled: false,
    aiAgentAutonomous: false,
    aiAgentLog: [],
    aiAgentBarsSinceChange: 0,
    // Freeverb
    freeverbRoomSize: 0.84,
    freeverbDamping: 0.2,
    freeverbWet: 0.33,
    freeverbDry: 0.7,
    freeverbPredelay: 0.01,
  };

  // Exportar state para que todos los módulos (y app.js) lo compartan.
  window.state = state;
})();
