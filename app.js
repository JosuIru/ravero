/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                        NEON GRID MIXER - app.js                          ║
 * ║                      DAW completo estilo GarageBand                       ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║                                                                          ║
 * ║  ████████╗ ██████╗ ██████╗  ██████╗                                      ║
 * ║     ██║   ██║   ██║██║   ██║██║   ██║                                     ║
 * ║     ██║   ██║   ██║██║   ██║██║   ██║                                     ║
 * ║     ██║   ██║   ██║██║   ██║██║   ██║                                     ║
 * ║     ██║   ╚██████╔╝██████╔╝╚██████╔╝                                      ║
 * ║     ╚═╝    ╚═════╝ ╚═════╝  ╚═════╝                                       ║
 * ║                                                                          ║
 * ║  GARAGEBAND FEATURES - ESTADO DE IMPLEMENTACIÓN                          ║
 * ║                                                                          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║                                                                          ║
 * ║  ✅ AUDIO                                                                 ║
 * ║    ✅ 255 pistas máximo (RECORDING_CONFIG.maxTracks)                      ║
 * ║    ✅ 44.1 kHz / 24-bit (RECORDING_CONFIG)                                ║
 * ║    ✅ Exportación AAC, MP3, AIFF, WAV                                     ║
 * ║    ✅ Grabación multipista con interfaz audio                             ║
 * ║    ✅ UI exportación: formato, sample rate, bit depth, normalize, dither  ║
 * ║                                                                          ║
 * ║  ✅ INSTRUMENTOS VIRTUALES                                                ║
 * ║    ✅ Alchemy Synth (openAlchemySynth) - Transform Pad, 4 sources         ║
 * ║    ✅ Retro Synth (openRetroSynth) - Analog, FM, Table, Sync              ║
 * ║    ✅ Vintage B3 (openVintageB3) - 9 drawbars, Leslie, Percussion         ║
 * ║    ✅ Vintage EP (openVintageElectricPiano) - Rhodes, Wurlitzer, Clav     ║
 * ║    ✅ Drummer (showDrummerAIModal) - 28 bateristas, 6 géneros             ║
 * ║    ✅ Smart Instruments (SMART_INSTRUMENTS config)                        ║
 * ║    ✅ Beat Sequencer (openBeatSequencer) - TR-808/909/LinnDrum/DMX        ║
 * ║    ✅ Instrumentos sampleados reales (INSTRUMENT_REAL_SAMPLER_BANKS)      ║
 * ║                                                                          ║
 * ║  ✅ LOOPS Y SAMPLES                                                       ║
 * ║    ✅ Loops Library con ~2800+ loops                                      ║
 * ║    ✅ Adaptación auto tempo/tonalidad                                     ║
 * ║    ✅ Crear Apple Loops propios                                           ║
 * ║    ✅ Producer Packs / Remix Sessions UI (openProducerPacks)              ║
 * ║                                                                          ║
 * ║  ✅ AMPLIFICADORES Y EFECTOS                                              ║
 * ║    ✅ Amp Designer (renderAmpDesignerContent)                             ║
 * ║    ✅ Bass Amp Designer                                                   ║
 * ║    ✅ Pedalboard (renderPedalboardContent) - overdrive, dist, chorus...   ║
 * ║                                                                          ║
 * ║  ✅ EFECTOS DE MEZCLA                                                     ║
 * ║    ✅ EQ visual paramétrico                                               ║
 * ║    ✅ Compressor                                                          ║
 * ║    ✅ Reverb (varios tipos)                                               ║
 * ║    ✅ Delay (tape, stereo)                                                ║
 * ║    ✅ Chorus / Flanger / Phaser                                           ║
 * ║    ✅ Tremolo / Panning                                                   ║
 * ║    ✅ Limiter                                                             ║
 * ║    ✅ Pitch Correction (Flex Pitch)                                       ║
 * ║    ✅ Automatización volumen/pan/efectos                                  ║
 * ║    ❌ TODO: Speech Enhancer (podcasts)                                    ║
 * ║    ❌ TODO: Noise Gate (efecto standalone)                                ║
 * ║                                                                          ║
 * ║  ✅ EDICIÓN MIDI                                                          ║
 * ║    ✅ Piano Roll (openPianoRoll, showPianoRollPanel)                      ║
 * ║    ✅ Score Editor / Partitura                                            ║
 * ║    ✅ Cuantización (quantizeToScale)                                      ║
 * ║    ✅ Flex Time (openFlexTimeEditor, showFlexTimeModal)                   ║
 * ║    ✅ Flex Pitch (openFlexPitch)                                          ║
 * ║    ✅ Transposición / Cambio tonalidad                                    ║
 * ║    ✅ Edición velocity                                                    ║
 * ║    ✅ Multi-take recording (compingState)                                 ║
 * ║                                                                          ║
 * ║  ✅ LIVE LOOPS                                                            ║
 * ║    ✅ Cuadrícula 8x8 celdas (openLiveLoops)                               ║
 * ║    ✅ Time Snap configurable                                              ║
 * ║    ✅ Templates: EDM, Hip Hop, Dubstep, Rock, etc.                        ║
 * ║    ✅ Scene triggers (columnas)                                           ║
 * ║    ✅ Grabar sesión como arreglo lineal (exportLiveLoopsToArrangement)    ║
 * ║                                                                          ║
 * ║  ✅ REMIX FX                                                              ║
 * ║    ✅ Filter (REMIX_FX_CONFIG)                                            ║
 * ║    ✅ Repeater                                                            ║
 * ║    ✅ Orbit                                                               ║
 * ║    ✅ Reverse                                                             ║
 * ║    ✅ Scratch                                                             ║
 * ║    ✅ Downsampler                                                         ║
 * ║    ✅ Gater                                                               ║
 * ║    ✅ Procesamiento audio real (remixFXState + Web Audio API)             ║
 * ║                                                                          ║
 * ║  ✅ GRABACIÓN                                                             ║
 * ║    ✅ Multi-Take Recording (RECORDING_CONFIG.multiTakeEnabled)            ║
 * ║    ✅ Conteo / Metrónomo                                                  ║
 * ║    ✅ Grabación MIDI + audio simultánea                                   ║
 * ║    ✅ Punch in/out (RECORDING_CONFIG.punchInOut)                          ║
 * ║    ✅ UI para punch in/out en timeline (punchInOutState + toolbar UI)     ║
 * ║                                                                          ║
 * ║  ✅ EDICIÓN AVANZADA                                                      ║
 * ║    ✅ Flex Time (arrastrar notas audio)                                   ║
 * ║    ✅ Flex Pitch (corrección tono nota por nota)                          ║
 * ║    ✅ Groove Track (GROOVE_TRACK_CONFIG)                                  ║
 * ║    ✅ Arpegiador (openArpeggiator, ARPEGGIATOR_CONFIG)                    ║
 * ║    ✅ Arreglo por secciones (arrangement markers)                         ║
 * ║    ✅ Automatización con curvas Bezier                                    ║
 * ║                                                                          ║
 * ║  ✅ HERRAMIENTAS PRO                                                      ║
 * ║    ✅ Comping / Takes (compingState, initCompingForTrack)                 ║
 * ║    ✅ Spectral Editor                                                     ║
 * ║    ✅ Spatial Audio 3D (spatialAudioState, initSpatialAudio)              ║
 * ║    ✅ Tempo Detection (detectTempo)                                       ║
 * ║    ✅ Freeze/Bounce (freezeTrack)                                         ║
 * ║    ✅ LUFS Metering                                                       ║
 * ║    ✅ MIDI Learn                                                          ║
 * ║    ✅ Modular Routing                                                     ║
 * ║                                                                          ║
 * ║  ❌ NO IMPLEMENTADO (requiere hardware/plataforma específica)             ║
 * ║    ❌ Logic Remote (control iPad) - requiere app iOS + networking         ║
 * ║    ❌ Bluetooth MIDI - requiere Web Bluetooth API                         ║
 * ║                                                                          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  ⚠️ TODO: OPTIMIZACIONES PENDIENTES DEL ARRANGEMENT                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║                                                                          ║
 * ║  🔴 CRÍTICO - Performance                                                 ║
 * ║    ✅ DOM recreation RESUELTO                                             ║
 * ║       Solución: scheduleArrangementTracksRefresh con RAF +                ║
 * ║       updateArrangementTracksIncremental (solo clips que cambiaron)      ║
 * ║                                                                          ║
 * ║    ✅ Collision detection CENTRALIZADA (ClipUtils.checkClipCollision)     ║
 * ║       Resuelto: función centralizada en src/core/clip-utils.js           ║
 * ║       Uso: ClipUtils.checkClipCollision(clip, clips, excludeId)          ║
 * ║                                                                          ║
 * ║  🟡 ALTO - Mejoras de estructura                                          ║
 * ║    ✅ barWidth memoizado (getArrangementBarWidth)                         ║
 * ║       Resuelto: cache invalidado solo al cambiar zoomLevel               ║
 * ║                                                                          ║
 * ║    ✅ Index Map para clips IMPLEMENTADO (ClipSpatialIndex)                ║
 * ║       Resuelto: ClipSpatialIndex con grids por track para O(1) lookup    ║
 * ║                                                                          ║
 * ║  🟢 MEDIO - Features incompletas                                          ║
 * ║    ✅ Punch In/Out INTEGRADO con transport                                ║
 * ║       Solución: processPunchInOutTick() en handleTransportWorkletTick    ║
 * ║                                                                          ║
 * ║    ✅ Markers RENDERIZADOS con interactividad                             ║
 * ║       Solución: updateArrangementRuler() + showMarkerEditModal()         ║
 * ║                                                                          ║
 * ║    ✅ Playhead cache IMPLEMENTADO (playheadStepNodeCache)                 ║
 * ║       Resuelto: cache de nodos DOM para playhead activo                  ║
 * ║                                                                          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  ÍNDICE DE NAVEGACIÓN (~76,200 líneas)                                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║                                                                          ║
 * ║  SECCIÓN 1: CONSTANTES Y CONFIGURACIÓN                    [Línea ~100]  ║
 * ║    - Storage keys, configuración global, presets                         ║
 * ║                                                                          ║
 * ║  SECCIÓN 2: SISTEMAS BASE                                 [Línea ~1500] ║
 * ║    - Sistema de salud de audio                                           ║
 * ║    - Audio Node Pool                                                     ║
 * ║    - Drum Synth Worklet                                                  ║
 * ║                                                                          ║
 * ║  SECCIÓN 3: SECUENCIADOR (FASES 1-4)                      [Línea ~6300] ║
 * ║    - Pattern Bank (P1-P16)                                               ║
 * ║    - Pattern Length (longitud variable)                                  ║
 * ║    - Arrangement/Timeline (clips, markers)                               ║
 * ║    - Piano Roll (editor MIDI)                                            ║
 * ║                                                                          ║
 * ║  SECCIÓN 4: PISTAS E HISTORIAL (FASES 5-6)                [Línea ~8600] ║
 * ║    - Pistas de instrumento independientes                                ║
 * ║    - Sistema Undo/Redo (Command Pattern)                                 ║
 * ║                                                                          ║
 * ║  SECCIÓN 5: GRABACIÓN Y LOOPS (FASES 7-8)                 [Línea ~10200]║
 * ║    - Grabación de audio                                                  ║
 * ║    - Biblioteca de loops                                                 ║
 * ║                                                                          ║
 * ║  SECCIÓN 6: INSTRUMENTOS (FASES 9-10)                     [Línea ~11300]║
 * ║    - Smart Instruments                                                   ║
 * ║    - Drummer Virtual IA                                                  ║
 * ║                                                                          ║
 * ║  SECCIÓN 7: EFECTOS GUITARRA (FASES 11-12)                [Línea ~12000]║
 * ║    - Amp Designer                                                        ║
 * ║    - Pedalboard                                                          ║
 * ║                                                                          ║
 * ║  SECCIÓN 8: AUTOMATIZACIÓN Y EDICIÓN (FASES 13-15)        [Línea ~12750]║
 * ║    - Automatización de parámetros                                        ║
 * ║    - Edición de audio                                                    ║
 * ║    - Audio Quantize                                                      ║
 * ║                                                                          ║
 * ║  SECCIÓN 9: EXPORTACIÓN (FASE 16)                         [Línea ~13550]║
 * ║    - Exportación múltiple (WAV, MP3, MIDI, Stems)                        ║
 * ║                                                                          ║
 * ║  SECCIÓN 10: EFECTOS AVANZADOS (FASES 17-21)              [Línea ~13950]║
 * ║    - Sidechain Compression                                               ║
 * ║    - Vocoder                                                             ║
 * ║    - Sampler Avanzado                                                    ║
 * ║    - Síntesis Granular                                                   ║
 * ║    - MIDI Effects (arpeggiator, chord, scale)                            ║
 * ║                                                                          ║
 * ║  SECCIÓN 11: HERRAMIENTAS PRO (FASES 22-26)               [Línea ~14300]║
 * ║    - Comping (takes, lanes)                                              ║
 * ║    - Step Sequencer Pro                                                  ║
 * ║    - Score Editor (notación)                                             ║
 * ║    - Spectral Editor (FFT)                                               ║
 * ║    - Spatial Audio (3D/HRTF)                                             ║
 * ║                                                                          ║
 * ║  SECCIÓN 12: PRODUCCIÓN (FASES 27-31)                     [Línea ~15500]║
 * ║    - Drum Kit Designer                                                   ║
 * ║    - Modular Routing                                                     ║
 * ║    - Video Sync                                                          ║
 * ║    - Tempo Detection                                                     ║
 * ║    - Freeze/Bounce                                                       ║
 * ║                                                                          ║
 * ║  SECCIÓN 13: SISTEMAS LEGACY                              [Línea ~44000]║
 * ║    - SISTEMA 1: MIDI Completo                                            ║
 * ║    - SISTEMA 2: Freeverb                                                 ║
 * ║    - SISTEMA 10: Export Pro (usar exportProjectUnified)                  ║
 * ║    Nota: SISTEMAS 3-9, 11 extraídos a módulos en src/                    ║
 * ║                                                                          ║
 * ║  SECCIÓN 14: UI Y WORKSPACE                               [Línea ~48000]║
 * ║    - Navegación sidebar                                                  ║
 * ║    - Event listeners                                                     ║
 * ║    - Track manager                                                       ║
 * ║    - Preset browser                                                      ║
 * ║                                                                          ║
 * ║  SECCIÓN 15: INICIALIZACIÓN                               [Línea ~51000]║
 * ║    - Control remoto Tauri                                                ║
 * ║    - Diagnósticos                                                        ║
 * ║                                                                          ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  NOTA: Los sistemas marcados como "DUPLICADO" serán consolidados.        ║
 * ║  Ver REFACTORING_ANALYSIS.md para el plan de refactorización.            ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

// ============================================================================
// SECCIÓN 1: CONSTANTES Y CONFIGURACIÓN
// ============================================================================

// STEPS: movido a src/core/app-constants.js (window.STEPS = 16); las referencias
// bare de aquí y de src/ resuelven a la propiedad de window.

// ============================================
// SISTEMA DE LOGGING CONDICIONAL (RENDIMIENTO)
// ============================================
const DEBUG_LOGGING = false; // Cambiar a true para habilitar logs de desarrollo
const DEBUG_PERF_LOGGING = false; // Logs de rendimiento
const DEBUG_AUTODJ_LOGGING = false; // Logs de AutoDJ

// devLog y perfLog migrados a src/core/debug-logging.js (lote 111). Leen DEBUG_LOGGING /
// DEBUG_PERF_LOGGING (const de arriba) en runtime vía el global lexical scope compartido.

/**
 * Log de AutoDJ - solo en modo debug
 */
// autoDjLog migrado a src/autodj/autodj-helpers.js (usa la const DEBUG_AUTODJ_LOGGING de arriba)

// Constantes de configuración ahora vienen de src/core/app-constants.js
// TRACKS, TRACKS_SET, *_STORAGE_KEY, PATTERN_COLORS, WORKSPACE_PANEL_KEYS,
// UI_TIER_ORDER, MASTER_SECTION_DEFS, TRACK_BUS_MAP, etc.

// === SISTEMA DE PRESETS DE PERCUSIÓN ===
// DRUM_PRESETS y DRUM_PARAMS_LIST: fuente única en src/ui/ui-config.js (exporta
// window.DRUM_PRESETS / window.DRUM_PARAMS_LIST). La copia de aquí era un superset
// (presets industriales) que sombreaba la de src/ — ya fusionado en la fuente única.

// Densidad de tooltips: basic (pocos), pro (detallados)
const TOOLTIP_DENSITY_SET = new Set(["basic", "pro"]);

// Abreviaturas cortas distintivas para dock de minimizados

// ============================================
// I18N BASE FUNCTIONS
// ============================================
// MODULARIZADO: cleanTooltipText, getUiLanguage, tUi, getWorkspacePanelTitle,
// tDocText, setNodeText movidos a src/core/i18n-tooltips.js

// applyLanguageUiTexts migrado a src/ui/apply-language-texts.js

// ============================================
// TOOLTIP FUNCTIONS
// ============================================
// MODULARIZADO: Funcionalidad movida a src/core/i18n-tooltips.js
// Exports disponibles en window:
//   normalizeTooltipStyle, deriveTooltipFromElement, initGlobalTooltips

// isPanelPopoutWindow migrado a src/ui/panel-visibility-predicates.js (lote 81)

// isLocalDevHost, shouldAutoFollowLiveSyncTransport e isLikelyMobileDevice migrados a
// src/core/app-init.js (lote 112). La llamada de abajo resuelve a window.isLikelyMobileDevice
// (src/ carga antes que app.js).

// IS_MOBILE_DEVICE / IS_FILE_PROTOCOL: calculadas y exportadas a window.* en
// src/core/app-init.js (src/core/app-state.js las necesita en tiempo de carga).
const LIVE_SYNC_SNAPSHOT_MIN_INTERVAL_MS = IS_MOBILE_DEVICE ? 420 : 180;
const PROJECT_AUTOSAVE_INTERVAL_MS = IS_MOBILE_DEVICE ? 15000 : 10000;
// Timing más conservador para móvil - evita saturación y desincronización
const MOBILE_AUDIO_TIMING = { lookAheadMs: 90, scheduleAhead: 0.24 };
const MOBILE_PLAY_STABILIZATION_MS = 12000;
const MOBILE_FAST_ALLOWED_PANELS = new Set(["autodj", "master"]); // mixer eliminado
const AUTO_DJ_STATUS_MIN_INTERVAL_MS = IS_MOBILE_DEVICE ? 520 : 220;
const WORKSPACE_UI_SAVE_DEBOUNCE_IDLE_MS = 180;
const WORKSPACE_UI_SAVE_DEBOUNCE_PLAYING_MS = IS_MOBILE_DEVICE ? 900 : 520;
const TORTURE_MODE_DEFAULT_DURATION_MS = IS_MOBILE_DEVICE ? 90000 : 120000;
const TORTURE_MODE_TICK_MS = 500;
const TORTURE_MODE_ACTION_MODULO = IS_MOBILE_DEVICE ? 6 : 4;
// Límite de voces de instrumento activas simultáneamente
// Aumentado para mejor polifonía: 16 móvil, 32 desktop.
// OJO al disfraz: en móvil real IS_MOBILE_DEVICE es false a propósito → sin
// __NGM_REAL_MOBILE el techo era 32 (desktop) en el teléfono (auditoría 07-15).
const MAX_INSTRUMENT_VOICES = (IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true) ? 16 : 32;
const MAX_DRUM_VOICES = (IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true) ? 16 : 32;
let runtimeMaxInstrumentVoices = MAX_INSTRUMENT_VOICES;
let runtimeMaxDrumVoices = MAX_DRUM_VOICES;
let activeInstrumentVoiceCount = 0;
let activeDrumVoiceCount = 0;
let lastVoiceResetTime = 0;
// Diagnóstico/seguridad: expone los contadores de voces y un reset. Permite detectar
// y recuperar una FUGA del pool (voces que incrementan pero no decrementan → el pool
// se satura y triggerInstrumentOneShotAt aborta toda nota → "no suena la melodía").
window.__voiceDebug = {
  get instrument() { return activeInstrumentVoiceCount; },
  get drum() { return activeDrumVoiceCount; },
  get maxInstrument() { return runtimeMaxInstrumentVoices; },
  reset() { activeInstrumentVoiceCount = 0; activeDrumVoiceCount = 0; return "voces reseteadas"; },
};
let audioHealthCheckIntervalId = null; // ID del TimerRegistry
let schedulerResyncStrikeCount = 0;
let schedulerLastResyncLogAt = 0;
let schedulerLagHealthStrikeCount = 0;
let schedulerCriticalLagStrikeCount = 0;
let audioWatchdogHardResetStrikes = 0;
let mobilePlayStabilizeUntilMs = 0;
let safetyTrimClipStrikeCount = 0;
let safetyTrimRecoveryCount = 0;
let mixerLiveSyncRafId = null;
let mixerLiveSyncPendingData = null;
let lastMixerSyncStep = -1;
let lastTransportStartAtMs = 0;
let audioWatchdogLastRecalibrateAt = 0;
let audioStabilityAutoResetEnabled = true;
const AUDIO_STABILITY_MAINTENANCE_INTERVAL_MS = IS_MOBILE_DEVICE ? 120000 : 180000;
let lastAudioStabilityMaintenanceAt = 0;
const AUDIO_HEALTH_PROBE_BUFFER = new Float32Array(256);
const AUDIO_HEALTH_LABEL_PROBE_BUFFER = new Float32Array(128);
const AUDIO_WATCHDOG_RECALIBRATE_COOLDOWN_MS = IS_MOBILE_DEVICE ? 80000 : 60000;
const AUDIO_WATCHDOG_LAG_PEAK_MS = IS_MOBILE_DEVICE ? 95 : 70;
const AUDIO_WATCHDOG_LAG_AVG_MS = IS_MOBILE_DEVICE ? 38 : 24;
const AUDIO_STABILITY_SOFT_COOLDOWN_MS = IS_MOBILE_DEVICE ? 5200 : 3600;
const AUDIO_STABILITY_AGGRESSIVE_COOLDOWN_MS = IS_MOBILE_DEVICE ? 2600 : 1800;
let lastAudioStabilityRunAtMs = 0;
let lastAudioStabilityRunWasAggressive = false;
let audioHealthLabelCacheAt = 0;
let audioHealthLabelCacheValue = "off";
// Contador de lecturas consecutivas con pico sobre el umbral de clip. La etiqueta
// "clip" solo se emite si el pico se MANTIENE varias lecturas (≈0.5s): un transiente
// aislado (kick/caja) cruza 0.985 sin ser clipping audible, y marcarlo disparaba toda
// la cascada de protección (autosave del proyecto, eco, recorte de voces) = el propio
// chisporroteo que se quería evitar. Ver get-audio-health-label.js.
let audioHealthClipStrikes = 0;
let runtimeDebugLastUiSignature = "";
let topAudioHealthLastSignature = "";
let masterAudioRmsEma = 0;
let masterAudioPeakEma = 0;
let masterPostPresenceBaseGain = 0;
const AUDIO_OUTPUT_BY_PERF_PROFILE = {
  // FIX: safetyTrimTarget aumentado para más volumen
  ultra: { ceilingMin: 0.95, compMax: 0.74, fuzzMax: 0.22, safetyTrimTarget: 1.0 },
  balanced: { ceilingMin: 0.94, compMax: 0.72, fuzzMax: 0.2, safetyTrimTarget: 0.98 },
  eco: { ceilingMin: 0.92, compMax: 0.68, fuzzMax: 0.16, safetyTrimTarget: 0.96 },
};

// ====== SISTEMA DE SALUD DE AUDIO ======
// Previene pérdida de sonido por contadores atascados o AudioContext suspendido
let lastPlayingState = false;
let voiceCountHistory = [];
let instrumentVoiceCountHistory = [];
let lastAudioHealthLog = 0;
let lastVoiceResetAt = 0;

// startAudioHealthCheck migrado a src/core/start-audio-health-check.js

// ====== AUDIO NODE POOL ======
// MODULARIZADO: Funcionalidad movida a src/core/audio-pool.js
// Exports disponibles en window:
//   audioNodePool, noiseBufferCache, MIDI_FREQ_TABLE
//   getPooledGain, getPooledFilter, releasePooledGain, releasePooledFilter
//   getCachedNoiseBuffer, getMidiFrequency

// ============================================================================
// INPUT & CONTROL CONFIGS
// ============================================================================
// MODULARIZADO: Funcionalidad movida a src/config/input-configs.js
// Exports disponibles en window:
//   PIANO_KEYMAPS, DEFAULT_MIDI_CC_MAP, AUTOMATION_PARAMS,
//   defaultPatterns, TUTORIAL_STEPS,
//   getPianoKeymap, getEmptyPatterns, getMidiCCParam

/**
 * Crea un snapshot (copia profunda) de los patrones para reproducción.
 * Esto permite que el AutoComposer modifique state.patterns sin afectar
 * la barra que se está reproduciendo actualmente.
 * @param {Object} patterns - Objeto de patrones a copiar
 * @returns {Object} Copia profunda de los patrones
 */
// DELEGADO: Usa PatternEngine del módulo

// autoComposerLastSongCycleIndex: unificado a window.* SIN init aquí (el lector en
// apply-macro-structure usa `|| 0`; los reseteos de autodj/autocomposer asignan window.X).

// Historial de géneros recientes para evitar repeticiones
let autoComposerGenreHistory = [];
// ============================================================================
// AUTO COMPOSER CONFIG EXTENDIDO
// ============================================================================
// MODULARIZADO: Funcionalidad movida a src/core/auto-composer-config.js
// Exports disponibles en window:
//   AUTO_COMPOSER_VALID_SONG_FORM_IDS, AUTO_COMPOSER_SONG_LENGTH_OPTIONS,
//   AUTO_COMPOSER_REAL_STYLE_POOLS, AUTO_COMPOSER_GENRE_HISTORY_SIZE,
//   AUTO_COMPOSER_GENRE_PHRASE_PROFILE, AUTO_COMPOSER_SONG_FORMS (objeto),
//   AUTO_COMPOSER_GENRE_PROFILES, AUTO_COMPOSER_STYLE_POOLS, ...

// ============================================================================
// ARRANGEMENT SECTIONS
// ============================================================================
// MODULARIZADO: Funcionalidad movida a src/config/arrangement-sections.js
// Exports disponibles en window:
//   ARRANGEMENT_SECTIONS, ARRANGEMENT_SECTIONS_BAND, ARRANGEMENT_SECTIONS_PUNK_FAST,
//   ARRANGEMENT_SECTIONS_REGGAE_DUB, ARRANGEMENT_SECTIONS_*_REAL64 (25+ géneros),
//   buildArrangementMeta, ARRANGEMENT_PLAN_DEFAULT, ARRANGEMENT_PLAN_*

// DEFAULT_CHANNEL_SENDS / DEFAULT_CHANNEL_LATENCY_MS / DEFAULT_CHANNEL_INSERTS /
// DEFAULT_EXTRA_LATENCY_MS: fuente única en src/core/channel-defaults.js (exporta
// window.*; carga antes que app.js). Copias idénticas eliminadas de aquí — todos
// los lectores clonan (structuredClone) o leen, nadie muta los defaults.

// REAL_BANK_PLAYBACK_PROFILE: tabla trasplantada a src/instruments/sampler-banks.js
// (FUENTE ÚNICA VIVA — tunear allí). La const de aquí la sombreaba para todo lector bare.

const instrumentPlaybackStats = {
  sampleHits: 0,
  synthHits: 0,
  lastBank: "none",
  lastPreset: "none",
  lastAt: 0,
};

// Mapeo de géneros a bancos de instrumentos reales recomendados para Auto DJ

// ============================================================================
// GARAGEBAND VIRTUAL INSTRUMENTS CATALOG
// ============================================================================

// Kill Switch - Funciones en src/effects/killswitch.js
// Drum Fills - Funciones en src/music/drum-fills.js (getRandomDrumFill, applyDrumFillAtBarEnd)

/**
 * === SISTEMA DE TRANSICIONES PROFESIONALES ===
 * Coordina fills, crashes, risers, y efectos para transiciones estilo Suno/GarageBand
 */

// Configuración de transiciones por tipo de sección

/**
 * Estado de transición actual
 */
let transitionState = {
  isTransitioning: false,
  transitionStartBar: -1,
  transitionType: null,
  riserActive: false,
  snareRollActive: false,
  filterSweepActive: false,
  filterSweepDirection: null,
  crashScheduled: false,
};

/**
 * Inicia una transición profesional entre secciones
 * @param {string} fromSection - Sección actual (intro, verse, chorus, build, drop, break, bridge, outro)
 * @param {string} toSection - Siguiente sección
 * @param {number} barsUntilTransition - Compases hasta la transición
 */

/**
 * Programa un riser (sweep ascendente de synth) antes del drop
 * @param {number} bars - Duración en compases
 */

/**
 * Programa un sweep de filtro
 * @param {string} direction - 'up' o 'down'
 * @param {number} bars - Duración en compases
 */

/**
 * Programa un snare roll antes del drop
 * @param {number} steps - Número de steps para el roll
 */

/**
 * Dispara un crash cymbal (usando hi-hat abierto al máximo)
 */

/**
 * Procesa el tick de transición en cada step
 * Debe llamarse en el loop principal del secuenciador
 */

/**
 * Finaliza la transición y resetea el estado
 */

/**
 * Obtiene el tipo de transición basado en secciones actuales
 * @param {string} currentSection
 * @param {string} nextSection
 * @returns {Object} Perfil de transición
 */
// getTransitionProfile vive en src/core/transitions.js (fuente de verdad, con su propio
// TRANSITION_PROFILES interno). La versión que había aquí leía un TRANSITION_PROFILES que NO
// existe en app.js → ReferenceError si se llamaba al global desnudo (mina latente que el smoke
// no ejercitaba). Borrada para que window.getTransitionProfile = la de src/ (que funciona).

/**
 * === SISTEMA DE ORQUESTACIÓN AUTOMÁTICA ===
 * Controla la entrada y salida gradual de instrumentos según la sección
 * Similar a cómo GarageBand y Suno manejan los arreglos
 */

// Perfiles de orquestación por sección

// Estado de orquestación actual
let orchestrationState = {
  currentSection: 'intro',
  trackVolumes: {},
  fadeProgress: {},
  isTransitioning: false,
};

/**
 * Aplica un perfil de orquestación a una sección
 * @param {string} sectionName - Nombre de la sección
 * @param {number} transitionBars - Compases para la transición
 */

/**
 * Programa una progresión de apertura del hi-hat durante el build
 * @param {number} bars - Duración en compases
 */

/**
 * Obtiene los instrumentos activos para una sección
 * @param {string} sectionName
 * @returns {string[]} Lista de tracks activos
 */

// Flag para evitar regenerar patrones después de limpiar explícitamente
// patternsExplicitlyCleared: `var` A PROPÓSITO — crea la propiedad de window y el nombre
// bare como MISMO almacén. ~14 módulos de src/ lo leen/escriben bare (ensure-*-seed,
// mutate/fill/evolve-patterns, genre-pattern-transition…) y otros vía window.*; ambas
// vistas son coherentes gracias al var. NO convertir a let/const ni borrar (2026-07-04:
// se intentó unificar a window.* y la validación de navegador cazó ReferenceError en
// GenreTransition — colisión del guardián = falso positivo estructural, en baseline).
var patternsExplicitlyCleared = false;

// Exportar funciones de orquestación
window.ORCHESTRATION_PROFILES = ORCHESTRATION_PROFILES;

/**
 * === SISTEMA DE MODULACIÓN TONAL ===
 * Permite cambiar de tonalidad durante la canción para crear variedad
 */

// Relaciones de modulación comunes

// GENRE_MODULATION_PREFERENCES y modulationState delegados a src/music/key-modulation.js (duplicados eliminados)

/**
 * Modula a una nueva tonalidad
 * @param {string} modulationType - Tipo de modulación (upFifth, downMinorThird, etc.)
 * @param {number} transitionBars - Compases para la transición
 */
// modulateKey delegado a src/music/key-modulation.js (duplicado eliminado)

/**
 * Modula automáticamente basado en el género actual
 * @param {number} probability - Probabilidad de modulación (0-1)
 */
// autoModulate delegado a src/music/key-modulation.js (duplicado eliminado)

/**
 * Vuelve a la tonalidad original
 */
// returnToOriginalKey delegado a src/music/key-modulation.js (duplicado eliminado)

/**
 * Establece la tonalidad original (llamar al inicio de la canción)
 * @param {string} key - Tonalidad inicial
 */
// setOriginalKey delegado a src/music/key-modulation.js (duplicado eliminado)

/**
 * === SISTEMA DE ANÁLISIS Y MEZCLA INTELIGENTE ===
 * Detecta conflictos de frecuencia y ajusta EQ automáticamente
 */

// INSTRUMENT_FREQUENCY_RANGES: copia idéntica eliminada — fuente única
// src/core/recording-config.js (exporta window.*). smart-mixer.js mantiene su
// propio superset LOCAL (añade piano/guitar/strings/brass/vocal) que solo usa él.

// Conflictos conocidos y soluciones

// ============================================
// FREQUENCY ANALYSIS
// ============================================
// MODULARIZADO: Funcionalidad movida a src/core/frequency-analysis.js
// Exports disponibles en window:
//   analyzeFrequencyConflicts, applyAutoEQCorrections, calculateFrequencyBalance, getMixRecommendations

// FLEX_PITCH_CONFIG y RECORDING_CONFIG: copias idénticas ELIMINADAS de aquí —
// viven en src/core/recording-config.js y src/core/feature-configs.js (ambos
// exportan window.*; duplicado src↔src pendiente de consolidar, cuerpos iguales).

// === FALLBACK SYNTH PRESETS PARA GÉNEROS ELECTRÓNICOS ===
const AUTO_COMPOSER_ELECTRONIC_SYNTH_FALLBACK_PRESETS = {
  // techno/hardtechno/industrial: presets BRILLANTES para el lead (antes solo
  // bajos infernalbass/sub/reese que apagaban el lead). acid/lead/supersaw dan
  // los agudos; el bajo grave lo lleva el synth nativo en su propio track.
  techno: ["lead", "supersaw", "pluck", "acid", "fm", "bell"],
  hardtechno: ["supersaw", "lead", "acid", "distorted", "infernalbass", "pluck"],
  industrial: ["lead", "distorted", "infernalbass", "acid", "darkpad", "fm"],
  goa: ["infernalbass", "supersaw", "acid", "darkpad"],
  psytrance: ["infernalbass", "supersaw", "acid", "reese"],
  acid: ["acid", "infernalbass", "fm", "distorted"],
  dubstep: ["infernalbass", "reese", "distorted", "fm"],
  drumandbass: ["reese", "infernalbass", "acid", "sub"],
  gabber: ["distorted", "infernalbass", "reese"],
  hardcore: ["distorted", "infernalbass", "reese"],
  trance: ["supersaw", "lead", "pad", "darkpad"],
  house: ["pad", "lead", "organ", "fm", "bell"],
  deephouse: ["darkpad", "pad", "sub", "fm", "bell"],
  techhouse: ["acid", "pluck", "lead", "fm", "bell", "sub"],
  minimal: ["fm", "sub", "acid", "pluck", "bell"],
};
// AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS: fuente única en real-sampler-config.js
// (se trasplantó allí el contenido EFECTIVO: const base + Object.assign de 15 géneros).
// AUTO_COMPOSER_REAL_BAND_SECTION_FEEL: la copia de aquí (volMul tuneados) estaba MUERTA
// — el lector real (apply-band-realism.js) usa window.* de real-sampler-config; los
// valores tuneados quedan anotados allí como pendientes de oír.

// DEFAULT_REAL_SAMPLER_BANK / _FALLBACK: copias idénticas eliminadas — fuente única
// src/instruments/real-sampler-config.js (exporta window.*; carga antes que app.js).

// applyInstrumentRealPreset, loadRealInstrumentSamplerBank y loadInstrumentSamplerBank
// (con su semáforo _samplerBank*) migrados a src/instruments/sampler-bank-loading.js.

// isInstrumentSamplerBankKey migrado a src/core/normalizers.js

// ============================================================================
// REGISTRO CENTRALIZADO DE TIMERS
// ============================================================================
// MODULARIZADO: Funcionalidad movida a src/core/registry-system.js
// Exports disponibles en window:
//   TimerRegistry (setInterval, setTimeout, clear, clearCategory, clearAll, getStats, list)

// ============================================================================
// REGISTRO CENTRALIZADO DE LISTENERS
// ============================================================================
// MODULARIZADO: Funcionalidad movida a src/core/registry-system.js
// Exports disponibles en window:
//   ListenerRegistry (add, remove, removeCategory, removeByTarget, removeAll, getStats, list)

// ============================================================================
// UTILIDAD PARA CLEANUP AUTOMÁTICO DE LISTENERS
// ============================================================================
// MODULARIZADO: Funcionalidad movida a src/core/registry-system.js
// Exports disponibles en window:
//   addManagedListener, createManagedModal

// safeJsonParse() ahora viene de src/core/utils.js (window.safeJsonParse)

// ============================================================================
// UTILIDADES DE THROTTLE, DEBOUNCE Y CLEANUP
// Ahora vienen de src/core/utils.js:
// - createThrottledHandler, createDebouncedHandler, addThrottledMouseMove
// - cleanupCategory, getResourceDiagnostics
// ============================================================================

// ============================================
// AUTO-CLEANUP: MutationObserver para elementos removidos
// ============================================

// registerElementForAutoCleanup + el MutationObserver de auto-cleanup del DOM:
// FUENTE ÚNICA en src/core/utils.js (función idéntica + initDomCleanupObserver()
// que ya arranca el observer e incluye cleanupCategory). Antes app.js los redefinía
// con su PROPIO WeakMap y arrancaba un SEGUNDO MutationObserver sobre document.body
// (subtree:true): como window.registerElementForAutoCleanup era la de app.js, el
// WeakMap de utils.js quedaba vacío y su observer corría en cada mutación del DOM
// (querySelectorAll('*') por nodo removido) para nada → CPU/GC desperdiciado.
// Unificado 2026-06-17: eliminada la copia de app.js; queda un solo observer.

console.log('[ManagedModal] Sistema de modales gestionados inicializado');
console.log('[DOMCleanup] MutationObserver para auto-cleanup activo');

// ============================================
// ACCESIBILIDAD - UTILIDADES
// ============================================
// MODULARIZADO: Funcionalidad movida a src/ui/slider-accessibility.js
// Exports disponibles en window:
//   enhanceSliderAccessibility, showSliderNumericInput, initSliderAccessibility

// EL OBJETO `state` (434 líneas) vive ahora en src/core/app-state.js (fuente única,
// exporta window.state). Toda referencia bare a `state` — aquí y en src/ — resuelve
// a window.state: MISMO objeto que antes, sin cambio de identidad.

let audioCtx;
let audioContextAutoSuspendTimerId = null; // ID del TimerRegistry
// channels: `var` A PROPÓSITO (2026-08-17) — mismo idioma que patternsExplicitlyCleared
// de arriba. Con `let` el nombre bare y `window.channels` eran DOS slots distintos que
// create-audio-graph sincronizaba a mano (`channels = {}` + `window.channels = channels`):
// hoy no divergen porque esa es la ÚNICA reasignación del repo, pero cualquier
// reasignación futura rompía el espejo en silencio — y ~20 módulos de src/ leen
// window.channels mientras app.js lee el léxico. Con `var` son el mismo almacén y el
// problema desaparece de raíz. NO convertir a let/const.
var channels = {};
let masterBus;
let driveNode;
let delayNode;
let delayWet;
let outputBus;
let masterCompressor;
let masterCompMakeup;
let masterSoftClipper;
let masterCeilingCompressor;
let masterLimiter;
let masterSafetyTrim;
let masterSafetyClip; // brick-wall final anti-saturación
let masterFuzzNode;
let masterPostFuzzLowpassNode;
let masterPostFuzzPresenceNode;
let masterPostFuzzSubTightNode;
let masterEqLowNode;
let masterEqMidNode;
let masterEqHighNode;
let masterAirNode;
let masterPresenceNode;
let masterOutputGain;
let masterToLGain;
let masterToRGain;
let cueToLGain;
let cueToRGain;
let finalOutputMerger;
let cueBus;
let cueGain;
let masterOutputSplit;
let masterStereoOutGain;
let masterMonoOutGain;
let masterMonoSplit;
let masterMonoSum;
let masterMonoMerge;
let mediaDestination;

// ====== MASTERING CHAIN PROFESIONAL ======
let masterMaximizer = null;            // Maximizer (parallel compression)
let masterMaximizerDry = null;
let masterMaximizerWet = null;
let masterMaximizerCompressor = null;
let masterBrickwallLimiter = null;     // True peak limiter
let masterLookaheadDelay = null;       // Lookahead para limiter
let masteringChainEnabled = true;

// ====== NOISE GATE ======
const noiseGateNodes = new Map();      // Map<trackId, {analyser, gate, threshold, attack, release}>
const NOISE_GATE_DEFAULTS = {
  threshold: -50,   // dB
  attack: 0.005,    // segundos
  hold: 0.1,        // segundos
  release: 0.1,     // segundos
  range: -80,       // dB de atenuación cuando está cerrado
};
let mediaRecorder;
let recordedChunks = [];
let channelControlsAttached = false;
let keyboardAttached = false;
let instrumentBus;
let instrumentDryGain;
let instrumentOutSum;
let musicDuckGainNode; // duck dedicado de musicBus (sidechain de modos, p.ej. órbita)
let instrumentPdcDelay;
let instrumentReverbSend;
let instrumentSaturator;
let instrumentWavefolder;
let instrumentCrusher;
// amp-sim: cabinet por CONVOLUCIÓN (IR sintética de pantalla) con crossfade
// wet/dry, activo solo para guitarra eléctrica.
let instrumentCabinetConvolver;
let instrumentCabinetWet;
let instrumentCabinetDry;
let instrumentCabinetActive = false; // si el convolver está conectado (solo guitarra eléctrica en desktop)
// Highpass "tight" PRE-distorsión (como el tight de un ampli high-gain): recorta
// graves ANTES del saturador para que los power chords (varias voces sumadas) no
// intermodulen y embarren la distorsión. Neutro (~10Hz) salvo guitarra eléctrica.
let instrumentPreDistortTight;
let instrumentRingGain;
let instrumentRingCarrier;
let instrumentRingConstant;
let instrumentRingBaseGain;
let instrumentRingDepthGain;
let instrumentRingOsc;
let instrumentDisperseSend;
let instrumentDisperseDelay;
let instrumentDisperseFeedback;
let instrumentDispersePan;
let instrumentDisperseJitterTimerId = null; // ID del TimerRegistry
let instrumentArpTimerId = null; // ID del TimerRegistry
let instrumentArpRootIndex = 0;
let instrumentArpNoteIndex = 0;
let instrumentLastFrequency = null;
let instrumentMicStream = null;
let instrumentMicRecorder = null;
let instrumentMicChunks = [];
// var para que sea accesible como window.instrumentSampleBuffer desde módulos extraídos
var instrumentSampleBuffer = null;
let instrumentSampleName = "";
let instrumentSampleVariantBuffers = [];
let instrumentSampleVariantIndex = 0;
let instrumentSampleMap = [];
let instrumentSampleZoneCursor = new Map();
let instrumentSamplerLoadForPlayPromise = null;

// Caché de bancos de instrumentos cargados para soportar múltiples instrumentos simultáneos
const loadedRealInstrumentBanks = new Map();
// Cap del caché de bancos reales. Era 6, pero arabic usa 9 simultáneos (oud, ney,
// darbuka, framedrum, finger-cymbals + reroll: violin, accordion-real, qanun,
// dantranh): al cargar el 7º, la evicción LRU-por-carga echaba la DARBUKA (la 1ª
// cargada) aunque estuviera SONANDO → "se pierde la percusión árabe" y, al volver a
// pedirla, caía a sinte. Bancos "lite" (~2 MB).
// FIX "todo suena sintético" (verificado en vivo): con 12 y >12 bancos en juego al
// rotar de género (sax/trumpet/cello/flute/violin/organ/rhodes/guitarras/bajos...), la
// caché vivía SATURADA (medido 10-12/12) y la evicción LRU echaba bancos AÚN EN USO →
// el track caía al synth (trigger-one-shot: "si su banco se expulsa de la caché → preset
// SYNTH"). En DESKTOP hay RAM de sobra: 32 retiene los bancos de varios géneros a la vez
// → tras el calentamiento inicial, casi nada se expulsa y los instrumentos suenan REALES.
// Móvil se queda en 12 (memoria + la carga pesada al descongelar deja sin sonido).
// Override runtime: window.MAX_CACHED_INSTRUMENT_BANKS_OVERRIDE.
const MAX_CACHED_INSTRUMENT_BANKS = Number.isFinite(Number(window.MAX_CACHED_INSTRUMENT_BANKS_OVERRIDE))
  ? Number(window.MAX_CACHED_INSTRUMENT_BANKS_OVERRIDE)
  : (IS_MOBILE_DEVICE ? 10 : 16);   // 32→16 (2026-07-10 'navegador blanco al rato'): con los bancos GRANDES de Philharmonia (96 samples ≈ 25MB c/u) 32 cacheados = ~800MB → OOM. 16 acota a ~400MB; clásico usa 12, cabe.
let instrumentSamplerLoadForPlayAbort = false;
let importedSongBuffer = null;
let importedSongSource = null;
let importedSongGain = null;
let importedSongName = "";
let songImportPlaying = false;
let importedSongStart = 0;
let importedSongEnd = 1;
let importedSongLoop = false;
let importedSongVolume = 0.88;
let importedSongEqLow = 0;
let importedSongEqMid = 0;
let importedSongEqHigh = 0;
let importedSongLowShelf = null;
let importedSongMidPeak = null;
let importedSongHighShelf = null;
let songSynthEnabled = false;
let songSynthOscillator = null;
let songSynthGainNode = null;
let songSynthType = "sawtooth";
let songSynthDetune = 0;
let songSynthLevel = 0.24;
let songSynthRoot = 110;
let songPlaybackRate = 1;
let songFadeAmount = 0.12;
let clipRecordActiveNotes = new Map();
let clipArmRestoreChordMode = null;
let clipArmRestoreArpRate = null;
let instrumentMicRecording = false;
let sonifyBaseFrequency = 110;

// === EFECTOS ROCK/METAL ===
let wahWahEffectInstance = null;
let pitchShifterEffectInstance = null;
// riffSequencerInstance: FUENTE ÚNICA = window.riffSequencerInstance (lote 108; antes dos
// instancias divergentes y los presets de género no sonaban). Ya no queda NINGUNA lectura
// bare (todas window.*, verificado), así que el init defensivo `|| null` se eliminó.
let sonifyDroneOsc;
let sonifyDroneGain;
let sonifyDroneFilter;
let sonifyPaused = false;
let sonifyHardMuted = true;
let tutorialCurrentIndex = -1;
let tutorialFocusedElement = null;
let reactorLatchTimerId = null; // ID del TimerRegistry
let reactorUiCache = null; // Cache de elementos DOM para applyReactor
let workspacePanelDragState = null;
let workspaceResizeDebounceTimerId = null; // ID del TimerRegistry
let workspaceUiResizeRaf = 0;
let workspaceUiResizeTimerId = null; // ID del TimerRegistry
let workspacePanelStateSaveTimerId = null; // ID del TimerRegistry
let workspaceUiStateSaveTimerId = null; // ID del TimerRegistry
let workspaceUiStateSaveDirty = false;
let workspaceUiStateLastSerialized = "";
let workspaceUiDeferredApplyTimerId = null; // ID del TimerRegistry
let workspaceUiOrganizersInitialized = false;
let workspaceLastViewportBucket = "";
let workspaceLastViewportOrientation = "";
let workspaceLastViewportWidth = 0;
let workspaceLastViewportHeight = 0;
let workspacePanelsLastResizeWidth = 0;
let workspacePanelsLastResizeHeight = 0;
let channelHoverAssistRefreshRaf = 0;
let panelDockScrollBehaviorBound = false;
let quickDockTabsBound = false;
let keyboardShortcutsBound = false;
let workspacePanelsResizeListenerBound = false;
let queuedUiDispatchRaf = 0;
const queuedUiDispatchEvents = [];
let panelResizeObserver = null; // ResizeObserver global para cleanup
// bpmTransitionTimer - declarado en src/core/ai-music-creator.js
// ============================================
// DOM CACHE SYSTEM
// ============================================
// MODULARIZADO: Funcionalidad movida a src/core/dom-cache.js
// Exports disponibles en window:
//   domElementCache, getEl, getCachedSelector, getCachedSelectorAll
//   invalidateDomCache, invalidateCachedSelector, clearElCache
//   createRafDebouncedHandler, EventListenerManager
//   setElementValue, getElementValue

let projectAutosaveTimerId = null; // ID del TimerRegistry
let historyCaptureTimerId = null; // ID del TimerRegistry
let applyingProjectSnapshot = false;
let applyingLiveSyncRemote = false;
let liveSyncChannel = null;
let liveSyncSnapshotTimerId = null; // ID del TimerRegistry
let liveSyncMirroringEnabled = false;
let liveSyncLastSnapshotAt = 0;
const liveSyncClientId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
let externalMidiTransportArmed = false;
let lastTransportStartSource = "idle";
let transportHardMuted = false;
let projectLastSavedHash = "";
let projectAutosaveDirty = false;
let projectLastHistoryAutosaveAt = 0;
let projectLastHistoryHash = "";
let sceneRecallTimerId = null; // ID del TimerRegistry
let autoComposerTransitionFxTimerId = null; // ID del TimerRegistry
let autoComposerGenreTransitionTimerId = null; // ID del TimerRegistry
let autoComposerGenreBlendTimerId = null; // ID del TimerRegistry
let autoComposerGenreLastChangeAtMs = 0;
let autoComposerProgBuildTimerId = null; // ID del TimerRegistry
let autoComposerBuildIndicatorTimerId = null; // ID del TimerRegistry
let autoComposerBuildIndicatorDropTimerId = null; // ID del TimerRegistry
let autoComposerSongFormFlashTimerId = null; // ID del TimerRegistry
const autoComposerArrangementPlanCache = new Map();
let autoComposerInstrumentGuardLastRunAt = 0;
let autoComposerInstrumentGuardCooldownCycles = 0;
let autoComposerMutationCooldownCycles = 0;
let autoComposerFillCooldownCycles = 0;
let autoComposerRandomCooldownCycles = 0;
let autoComposerLastGainStagingLogAt = 0;
let autoComposerConsecutiveHighPressureCycles = 0;
let autoComposerMobileRecoveryMode = false;
let autoComposerMobileTempoFreezeCycles = 0;
let autoComposerMobileLastHardRecoveryAt = 0;
let autoComposerMobileBpmLockBars = 0;
let autoDjSessionStressCycles = 0;
let autoDjSessionLastMaintenanceAt = 0;
let autoDjProfilerCycleCount = 0;
let autoDjProfilerLastTotalMs = 0;
let autoDjProfilerTotalMsEma = 0;
const autoDjProfilerSections = {
  maintenance: { lastMs: 0, emaMs: 0, maxMs: 0 },
  context: { lastMs: 0, emaMs: 0, maxMs: 0 },
  creative: { lastMs: 0, emaMs: 0, maxMs: 0 },
  arrangement: { lastMs: 0, emaMs: 0, maxMs: 0 },
  finalize: { lastMs: 0, emaMs: 0, maxMs: 0 },
};
let autoDjMaintenanceBadgePulseTimerId = null; // ID del TimerRegistry
let autoComposerStartupCyclesLeft = 0;
let autoDjMelodicSilenceBars = 0;

function setExternalMidiTransportArmed(enabled, reason = "manual") {
  externalMidiTransportArmed = enabled === true;
  console.info(`[MIDI Clock] Auto-start externo ${externalMidiTransportArmed ? "ARMADO" : "BLOQUEADO"} (${reason})`);
  return externalMidiTransportArmed;
}

window.armExternalMidiTransport = () => setExternalMidiTransportArmed(true, "window.armExternalMidiTransport()");
window.disarmExternalMidiTransport = () => setExternalMidiTransportArmed(false, "window.disarmExternalMidiTransport()");
window.allowRemoteTransportSync = (enabled = true) => {
  globalThis.__NEON_ALLOW_REMOTE_TRANSPORT_SYNC = enabled === true;
  console.info(
    `[Live Sync] Transporte remoto ${globalThis.__NEON_ALLOW_REMOTE_TRANSPORT_SYNC ? "permitido" : "bloqueado"}`
  );
  return globalThis.__NEON_ALLOW_REMOTE_TRANSPORT_SYNC;
};
let autoDjLastMelodicRecoveryBar = -1;
let autoDjFeedbackLastRenderAt = 0;
let autoDjFeedbackLastSignature = "";
let autoDjBankLogSignature = "";
let autoDjBankLogAt = 0;
let suppressStepGridVisualRefresh = false;
let stepGridVisualRefreshPending = false;
const AUTO_DJ_BEHAVIOR_MODES = new Set(["smooth", "club", "aggressive"]);
const AUTO_DJ_MAINTENANCE_MODES = new Set(["off", "soft", "hard"]);
const AUTO_DJ_RIFF_INTENSITY_LEVELS = ["soft", "medium", "hard"];
const AUTO_DJ_DRUMMER_STYLES = new Set(["tight", "human", "loose"]);
const AUTO_DJ_GENRE_FIDELITY_MODES = new Set(["normal", "high", "strict"]);
const AUTO_DJ_STARTUP_WARMUP_CYCLES = IS_MOBILE_DEVICE ? 6 : 4;
const AUTO_DJ_STARTUP_WARMUP_ALLOWED = new Set([0, 2, 4, 6]);
const AUTO_DJ_ENERGY_BUILD_BARS = IS_MOBILE_DEVICE ? 1 : 2;
let panelDocsOpenKey = null;
let pendingModuleSnapshot = null;
let moduleStatesReady = false;
const projectHistoryPast = [];
const projectHistoryFuture = [];
let automationLaneDragging = false;
let automationLaneDragValue = null;
let automationMiniDragging = false;
let automationMiniEraseMode = false;
const automationTweenRafByParam = new Map();
const automationWriteActiveParams = new Set();
const automationWriteLatchedParams = new Set();
let shortcutBindings = { ...SHORTCUT_DEFAULTS };
let workspaceLayoutSlots = {};
let shortcutCaptureArmed = false;
let shortcutStrictMode = false;
let shortcutStrictAutofix = false;
let fxDelayInput;
let fxDelayNode;
let fxDelayFeedback;
let fxDelayWet;
let fxReverbInput;
let fxReverbConvolver;
let fxReverbWet;
let returnDelayPdcNode;
let returnReverbPdcNode;
let drumsBus;
let musicBus;
let drumsBusPreGainNode;
let musicBusPreGainNode;
let drumsBusLimiterNode;
let drumsBusGlueNode;
let musicBusLimiterNode;
// === TRACK AUDIO CHANNELS ===
// Map unificado para nodos de audio por pista (reemplaza MixerSubsystem)
// Cada entrada: trackId -> { gainNode, panNode, busId }
let trackAudioChannels = new Map();
let meterAnalyser;
let meterArray;
let meterCorrelationSplitter;
let meterCorrelationAnalyserL;
let meterCorrelationAnalyserR;
let meterCorrelationArrayL;
let meterCorrelationArrayR;
let meterRafId = null;
let meterLastFrameAt = 0;
let meterUiLastSignature = "";
let meterIdleDrawn = false;
let meterVisibilityBound = false;
let transportWorkletNode = null;
let transportWorkletReady = false;
let transportWorkletLoading = false;
let transportWorkletGeneration = 0;
let transportWorkletSink = null;
let transportStartRetryTimer = null;
let transportWorkletFileModeWarned = false;
let realSamplerFileModeWarned = false;
// Worklet del transporte DESACTIVADO a propósito: aunque carga ("WORKLET óptimo"),
// en este proyecto provoca cortes de audio constantes y mayor consumo de memoria.
// Se mantiene el reloj en FALLBACK setInterval, que es más estable aquí.
// Escape-hatch para PROBAR el worklet sin tocar código (sobrevive a recargas):
//   localStorage.setItem('USE_TRANSPORT_WORKLET','true')  + recargar  → activa el worklet
//   localStorage.setItem('USE_TRANSPORT_WORKLET','false') + recargar  → vuelve al fallback
// Default = false (fallback setInterval, ya BLINDADO contra el silencio): es lo más estable
// aquí según la nota de arriba (el worklet provocaba cortes constantes). Solo para A/B a oído.
const USE_TRANSPORT_WORKLET = (() => {
  try { return localStorage.getItem('USE_TRANSPORT_WORKLET') === 'true'; } catch { return false; }
})();
const AUTO_DJ_STABLE_RUNTIME = true;
// Exponer en window: src/subsystems/arrangement/storage.js lo lee de
// window.AUTO_DJ_STABLE_RUNTIME (antes veía undefined→false, desalineado con el
// resto que usa el closure=true → loopEnabled podía restaurarse mal).
window.AUTO_DJ_STABLE_RUNTIME = AUTO_DJ_STABLE_RUNTIME;
// Drum Synth Worklet (síntesis en audio thread para móvil)
// Activado para mejor calidad de percusión
let drumSynthWorkletNode = null;
// EL BAJO DEL WORKLET, POR SU CANAL (2026-07-31). Hallazgo que cierra "no hay forma de escuchar
// la percusión" en electrónicos: el bajo EDM (subbass/wobble/bass del worklet) salía por el
// MISMO nodo que la batería, directo a drumsBus — saltándose el canal `bass` y con él el
// SIDECHAIN, el fader y el mute. Consecuencia medida (sesión real del usuario, techno): un sub
// CONTINUO a −18 dB RMS conviviendo con un kick transitorio a −15 en el mismo bus y la misma
// banda. Sin hueco, el sub enmascara el golpe: el kick mide alto y no se OYE como golpe — "los
// graves muy limpios y parece que no hay percusión", literal. El pump del bajo existe desde
// siempre (pumpSidechain sobre channels.bass.sidechainGain) pero el bajo del worklet nunca
// pasaba por ahí. Un segundo nodo del MISMO procesador, enrutado por channels.bass.input,
// le da al bajo el hueco por kick, el fader y el mute — y descarga el limitador de drumsBus,
// que dejaba de recortar el kick.
let bassSynthWorkletNode = null;
let bassWorkletDestino = null;
function conectarBassWorkletASuCanal() {
  if (!bassSynthWorkletNode) return;
  const canalBass = (typeof channels !== "undefined" && channels && channels.bass && channels.bass.input
    && channels.bass.input.context === audioCtx) ? channels.bass.input : null;
  const destino = canalBass || drumsBus || masterBus || audioCtx.destination;
  if (destino === bassWorkletDestino) return;
  try { bassSynthWorkletNode.disconnect(); } catch (_e) { /* primera conexión */ }
  try { bassSynthWorkletNode.connect(destino); bassWorkletDestino = destino; } catch (_e) { window.RedDeFallos?.anotar(_e, 'app.js · conectarBassWorkletASuCanal'); /* ctx en transición */ }
}
let drumSynthWorkletReady = false;
const DRUM_SYNTH_WORKLET_URL = "audio-worklet/drum-synth-processor.js";
const USE_DRUM_SYNTH_WORKLET = true;
let transportStartRetryCount = 0;
let audioUnlockBindingsAttached = false;
let audioUnlockInFlight = false;
let audioUserInteracted = false;
let lastTransportAbsoluteTick = -1;
let midiLearnClickBindingAttached = false;
let workspaceToolsDockWidth = 520;
let workspaceToolsSearchQuery = "";
let workspaceProfilePreset = "studio";
let proSystemsInitialized = false;
let aiMusicCreatorInitialized = false;
let meteringAnimationFrameId = null;
let meteringVisibilitySleepTimerId = null;
var isMeteringActive = false;
let meteringAutoResumeOnVisible = false;
// MODULARIZADO: Variables de toast movidas a src/ui/toast-system.js
const statusThrottleTimers = new Map();
const statusThrottleNextText = new Map();
let workspacePanelVisibilityObserver = null;
let performanceToastLastAt = 0;
let performanceMonitorSkipCycle = 0;
let panelPopoutGeometrySaveTimerId = null; // ID del TimerRegistry
let panelPopoutGeometryResizeHandler = null;
let panelPopoutGeometryBeforeUnloadHandler = null;
let panelPopoutGeometryIntervalId = null;
let midiLearnOneShotTimerId = null; // ID del TimerRegistry
let playheadRafId = 0;
let playheadPendingStep = null;
let playheadRenderedStep = null;
let playheadNodeCacheDirty = true;
const playheadStepNodeCache = new Map();
const playheadAutomationNodeCache = new Map();
const playheadAutomationMiniNodeCache = new Map();
// Cache de contenedores y botones de steps para updateStepGridVisuals
let stepGridContainerCache = null;
let stepGridButtonsCache = null;
let autoComposerStatusLastText = "";
let autoComposerStatusRafId = 0;
let autoComposerStatusPendingMessage = null;
let autoComposerStatusLastAt = 0;
let autoComposerStatusLastMessage = "";
let tempoUiLastRoundedBpm = null;
let tempoInputEl = null;
let tempoValueEl = null;
let autoComposerStatusEl = null;
let autoComposerThemeStateEl = null;
let autoComposerDebugBodyEl = null;
let autoComposerDebugToggleEl = null;
let autoComposerDebugFilterEl = null;
let autoComposerDebugRenderRafId = 0;
let autoComposerDebugLastSignature = "";
let autoComposerDebugTimeFormatter = null;
let autoDjProfilerBodyEl = null;
let autoDjProfilerSummaryEl = null;
let autoDjProfilerRenderRafId = 0;
let autoDjProfilerLastSignature = "";
let autoComposerControlsCache = null;
let autoComposerControlsRafId = 0;
let autoDjGenreButtonsBound = false;
let autoDjDiagnosticsEl = null;
let autoDjDiagToggleBtnEl = null;
let autoDjDiagnosticsExpanded = false;
let liveControlDiagnosticsEl = null;
let liveControlDiagToggleBtnEl = null;
let liveControlDiagnosticsExpanded = false;
let instrumentDiagnosticsEl = null;
let instrumentDiagToggleBtnEl = null;
let instrumentDiagnosticsExpanded = false;
let performanceStatusEl = null;
let runtimeDebugStatusEl = null;
let performanceAutoBtnEl = null;
let performanceLogsPanelEl = null;
let performanceLogsToggleBtnEl = null;
let performanceLogsLastRenderAt = 0;
let performanceLogsLastSignature = "";
let performanceTelemetryStorageCache = [];
let performanceTelemetryStorageCacheAt = 0;
let performanceHudEl = null;
let performanceHudSummaryEl = null;
let performanceHudToggleBtnEl = null;
let runtimeDebugLastSnapshot = "";
let runtimeDebugInlineEl = null;
// Cache de elementos DOM del meter (evita queries en cada frame)
let meterPeakBarEl = null;
let meterPeakValueEl = null;
let meterRmsBarEl = null;
let meterRmsValueEl = null;
let meterTruePeakBarEl = null;
let meterTruePeakValueEl = null;
let meterLufsBarEl = null;
let meterLufsValueEl = null;
let meterCrestValueEl = null;
let meterCorrBarEl = null;
let meterCorrValueEl = null;
let meterCorrTopValueEl = null;
let performanceMonitorTimerId = null; // ID del TimerRegistry
let performanceMonitorRafId = 0;
let performanceMonitorLastRafAt = 0;
let performanceMonitorFrameCounter = 0;
let performanceMonitorFps = 0;
let performanceMonitorSchedulerLagEma = 0;
let performanceMonitorSchedulerLagPeak = 0;
let autoDjPerformanceSnapshot = null;
let performanceMonitorStress = 0;
let performanceMonitorRelief = 0;
let performanceMonitorLastActionAt = 0;
let performanceAutoOptimizeEnabled = true;
let performanceManualMode = "auto";
let visualStressGuardEnabled = true;
let riskRecoveryAutoSnapshotEnabled = true;
let longSessionModeEnabled = false;
let performanceProfile = IS_MOBILE_DEVICE ? "eco" : "balanced";
let audioTimingMode = IS_MOBILE_DEVICE ? "eco" : "auto";
let workspaceWorkflowMode = "mixed";
let workspaceModePreset = "production";
let mobileTransportOnlyMode = false;
let performanceMonitorHubTab = "audio";
let performanceStatusLastText = "";
let guideChallengeTimerId = null; // ID del TimerRegistry
let guideChallengeIntervalMs = 0;
let visualizerAutoPausedByTransport = false;
let performanceMonitorRafTickFn = null;
let performanceTelemetryBuffer = [];
let performanceTelemetryLastFlushAt = 0;
let performanceLogsPanelOpen = false;
let visualStressStrikeCount = 0;
let visualStressReleaseCount = 0;
let visualStressProtectionActive = false;
let visualStressRestoreSnapshot = null;
let visualStressHoldUntilMs = 0;
let audioStressStrikeCount = 0;
let audioStressReleaseCount = 0;
let audioStressProtectionActive = false;
let audioStressLastActionAt = 0;
let tortureModeTimerId = null; // ID del TimerRegistry
let tortureModeEndsAt = 0;
let tortureModeStats = null;
let quickAudioDiagTimerId = null; // ID del TimerRegistry
let quickAudioDiagEndsAt = 0;
let quickAudioDiagStats = null;
let quickAudioDiagStatusEl = null;
let longSessionStatusEl = null;
let riskSnapshotStatusEl = null;
let performanceDiagnosticsContainerEl = null;
let performanceDiagToggleBtnEl = null;
let performanceDiagnosticsExpanded = !IS_MOBILE_DEVICE;
let autoDjRuntimeCapsProfile = "default";
let autoDjRuntimeCapsLastTuneAt = 0;
let autoDjRuntimeCapsLastNotifyAt = 0;
let autoDjManagedVisualizerPause = false;
let mobileRuntimeCapsProfile = "default";

// isUiSurfaceRenderable migrado a src/ui/ui-validators.js

// isPanelUiSurfaceVisible migrado a src/ui/panel-visibility-predicates.js (lote 81)
let mobileRuntimeLastTuneAt = 0;
let mobileManagedVisualizerPause = false;
let lastRiskRecoverySnapshotAt = 0;
let lastLongSessionMaintenanceAt = 0;
let longSessionCycleCount = 0;
const RISK_SNAPSHOT_RECENT_LIMIT = 4;
let riskSnapshotRecent = [];
const QUICK_AUDIO_DIAG_BUFFER = new Float32Array(256);
const TORTURE_MODE_BUFFER = new Float32Array(256);
const performanceAdaptiveState = {
  particleBase: 64,
};

// === NUEVOS SISTEMAS: Variables Globales ===
// MIDI System
let midiAccess = null;
let midiInputs = new Map();
let midiOutputs = new Map();
let midiClockCounter = 0;
let midiClockLastTime = 0;
let midiSystemInitStarted = false;
let midiSystemInitPromise = null;

// Freeverb nodes
let freeverbInstance = null;
let freeverbInput = null;
let freeverbOutput = null;

// Undo System
let undoSystemActive = true;
let undoLastCaptureTime = 0;
let undoDebouncerTimerId = null; // ID del TimerRegistry

// AI Agent System - variables declaradas en src/core/ai-agent-system.js

const TRANSPORT_TIMING_BY_PROFILE = {
  // Más horizonte evita que un bloqueo corto del hilo principal vacíe el
  // buffer de eventos. El coste extra es solo programar algún paso más pronto;
  // no crea voces adicionales ni cambia el tempo.
  ultra: { lookAheadMs: 20, scheduleAhead: 0.14 },
  balanced: { lookAheadMs: 34, scheduleAhead: 0.20 },
  eco: { lookAheadMs: 45, scheduleAhead: 0.24 },
};
const AUDIO_TIMING_MODE_PRESETS = {
  live: { latencyHint: "interactive", lookAheadMs: 25, scheduleAhead: 0.12 },
  studio: { latencyHint: "balanced", lookAheadMs: 30, scheduleAhead: 0.14 },
  eco: { latencyHint: "playback", lookAheadMs: 36, scheduleAhead: 0.17 },
};

// getPerformanceProfileConfig migrado a src/core/config-getters.js

// isValidAudioTimingMode migrado a src/core/config-getters.js

// setAudioTimingMode migrado a src/audio/audio-timing-mode.js (lote 88)

/**
 * Sincroniza swing y humanize con el transport worklet
 * Llamar cuando cambie state.swing o state.humanize
 */
function syncSwingToWorklet() {
  if (!hasWorkletTransport()) return;
  const swingAmount = Math.round((state.swing ?? 0.12) * 100); // 0-45 → 0-45
  const humanizeMs = Math.round((state.humanize ?? 0.04) * 1000); // 0-0.2 → 0-200ms, pero worklet acepta 0-50
  const humanizeClamped = Math.min(50, humanizeMs);
  transportWorkletNode.port.postMessage({
    type: "setSwing",
    amount: swingAmount,
    grid: 16, // Aplicar a 1/16 notes
    humanize: humanizeClamped,
  });
}

// isValidPerformanceManualMode migrado a src/core/config-getters.js

// NOTA: Estas funciones delegan al módulo AudioContextManager si está disponible,
// pero mantienen lógica específica de app.js (audioTimingMode, etc.)

function createAudioContextInstance() {
  // Delegar al módulo AudioContextManager
  if (!window.AudioContextManager?.createAudioContextInstance) {
    throw new Error('[Audio] AudioContextManager no disponible');
  }
  return window.AudioContextManager.createAudioContextInstance();
}

function getOfflineExportSampleRate() {
  // Delegar al módulo AudioContextManager
  if (!window.AudioContextManager?.getOfflineExportSampleRate) {
    // Fallback mínimo si el módulo no está
    return Math.max(44100, Math.min(96000, audioCtx?.sampleRate || 48000));
  }
  return window.AudioContextManager.getOfflineExportSampleRate();
}

let midiLearnHighlightTimerId = null; // ID del TimerRegistry
let midiLearnHighlightedElement = null;
let thereminPdcDelay;
let sawBladePdcDelay;
const AUDIO_CTX_IDLE_SUSPEND_MS = 15000;
const externalLiveControl = {
  ws: null,
  wsUrl: "",
  midiAccess: null,
  midiInput: null,
  midiEnabled: false,
  midiCcMap: { ...DEFAULT_MIDI_CC_MAP },
  midiLearnArmed: false,
  midiLearnTarget: "viz.bgMix",
};
const activeInstrumentVoices = new Map();
const instrumentHeldRoots = new Set();
const instrumentRootNotes = new Map();
const instrumentActiveNoteRefs = new Map();

// hasWorkletTransport, cancelAudioContextIdleSuspendTimer, shouldKeepAudioContextAwake,
// resumeAudioContextIfNeeded y attachAudioUnlockBindings migrados a
// src/audio/audio-context-utils.js (lote 113). Leen/reasignan estado top-level de app.js
// (audioContextAutoSuspendTimerId, audioUnlockBindingsAttached…) vía el global lexical scope.

/**
 * Lee y aplica los valores de automation en la posición actual
 * @param {number} bar - Número de compás actual
 * @param {number} step - Step dentro del compás
 */

/**
 * Aplica un valor de automation a un parámetro específico
 * @param {string} targetId - ID del track o destino
 * @param {string} paramType - Tipo de parámetro (trackVolume, trackPan, etc.)
 * @param {number} value - Valor a aplicar
 */

async function initTransportWorklet() {
  if (!USE_TRANSPORT_WORKLET) return false;
  if (IS_FILE_PROTOCOL) {
    if (!transportWorkletFileModeWarned) {
      transportWorkletFileModeWarned = true;
      console.warn("[Audio] Worklet desactivado en file:// (usa http://localhost para habilitarlo)");
    }
    return false;
  }
  if (!audioCtx || !audioCtx.audioWorklet || transportWorkletReady || transportWorkletLoading) return false;
  transportWorkletLoading = true;
  const generation = ++transportWorkletGeneration;
  try {
    const workletUrl = new URL(TRANSPORT_WORKLET_MODULE_URL, window.location.href).toString();
    await audioCtx.audioWorklet.addModule(workletUrl);
    if (!audioCtx || generation !== transportWorkletGeneration) return false;
    // NOTA: Web Audio API requiere al menos 1 input o output
    // Usamos 1 output aunque no lo conectemos (solo usamos el port para mensajes)
    transportWorkletNode = new AudioWorkletNode(audioCtx, "ng-transport-processor", {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    transportWorkletSink = audioCtx.createGain();
    transportWorkletSink.gain.value = 0;
    transportWorkletNode.connect(transportWorkletSink);
    transportWorkletSink.connect(audioCtx.destination);
    transportWorkletNode.port.onmessage = (event) => handleTransportWorkletTick(event.data);
    transportWorkletNode.onprocessorerror = () => {
      transportWorkletReady = false;
      try { transportWorkletNode?.disconnect(); } catch {}
      try { transportWorkletSink?.disconnect(); } catch {}
      transportWorkletNode = null;
      transportWorkletSink = null;
      if (state.playing && !state.timerId && audioCtx) {
        state.nextNoteTime = audioCtx.currentTime + 0.01;
        setTransportTimer(state.lookAheadMs);
      }
    };
    transportWorkletNode.port.postMessage({
      type: "config",
      bpm: state.bpm,
      lookAhead: state.scheduleAhead,
      steps: STEPS,
      stepsPerBeat: TRANSPORT_STEPS_PER_BEAT,
    });
    transportWorkletReady = true;
    // Si estábamos reproduciendo con fallback (setInterval), migrar al worklet en caliente.
    if (state.playing && state.timerId) {
      const startTime = Math.max(audioCtx.currentTime + 0.02, Number(state.nextNoteTime) || (audioCtx.currentTime + 0.02));
      const absoluteStep = Math.max(0, Math.floor(Number(state.playbackStepCounter) || 0));
      transportWorkletNode.port.postMessage({
        type: "start",
        startTime,
        absoluteStep,
        step: Math.max(0, Math.min(STEPS - 1, Number(state.step) || 0)),
        bpm: state.bpm,
        lookAhead: state.scheduleAhead,
        steps: STEPS,
        stepsPerBeat: TRANSPORT_STEPS_PER_BEAT,
      });
      clearTransportTimer();
      state.nextNoteTime = startTime;
      devLog("Audio"," Transport migrado a worklet en caliente");
    }
    return true;
  } catch (error) {
    console.warn('[Transport] Worklet init failed:', error.message);
    transportWorkletReady = false;
    transportWorkletNode = null;
    return false;
  } finally {
    transportWorkletLoading = false;
  }
}

// clearPendingTransportStartRetry migrado a src/core/transport-timer.js (lote 130). El let
// transportStartRetryTimer se queda en app.js (reasignado vía global lexical scope).

// ====== DRUM SYNTH WORKLET ======
async function initDrumSynthWorklet() {
  if (!USE_DRUM_SYNTH_WORKLET || !audioCtx || !audioCtx.audioWorklet) return false;
  if (drumSynthWorkletReady || drumSynthWorkletNode) return true;
  try {
    await audioCtx.audioWorklet.addModule(DRUM_SYNTH_WORKLET_URL);
    drumSynthWorkletNode = new AudioWorkletNode(audioCtx, "drum-synth-processor", {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    // Conectar a drumsBus para pasar por la cadena de procesamiento de drums. OJO: solo vale un
    // destino del MISMO contexto — tras un ciclo de radio los buses globales pueden ser de otro
    // (createAudioGraph los reconstruye sobre el ctx offline), y connect() entre contextos lanza.
    const destinoDelWorklet = [drumsBus, masterBus].find((n) => n && n.context === audioCtx)
      || audioCtx.destination;
    drumSynthWorkletNode.connect(destinoDelWorklet);
    drumSynthWorkletNode.port.postMessage({
      type: "setMaxVoices",
      value: IS_MOBILE_DEVICE ? 6 : 12,
    });
    // Nodo hermano para el BAJO (mismo procesador): ver la nota de bassSynthWorkletNode.
    try {
        bassSynthWorkletNode = new AudioWorkletNode(audioCtx, "drum-synth-processor", {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        bassSynthWorkletNode.port.postMessage({ type: "setMaxVoices", value: IS_MOBILE_DEVICE ? 4 : 8 });
        bassWorkletDestino = null;
        conectarBassWorkletASuCanal();
      } catch (_e) { bassSynthWorkletNode = null; }
    drumSynthWorkletReady = true;
    devLog("DrumSynthWorklet"," Inicializado correctamente");
    return true;
  } catch (err) {
    console.warn("[DrumSynthWorklet] Error al inicializar:", err);
    drumSynthWorkletReady = false;
    drumSynthWorkletNode = null;
    return false;
  }
}

/**
 * Verifica y repara las conexiones de audio si es necesario.
 * Soluciona el problema donde la cadena drumSynth -> drumsBus -> masterBus se desconecta.
 */

// ¿SIGUE VIVO EL NODO? (2026-07-30). Oído del usuario: "en los electrónicos parece no haber
// percusión; el volumen marca que está como el resto pero apenas se oye".
//
// Este nodo se crea UNA vez, sobre el audioCtx del arranque, y se queda ahí. Pero la radio
// REAPUNTA el global: `window.audioCtx = RadioEstado.playbackCtx` (render-ahead-probe, dos
// sitios) y no lo devuelve nunca. A partir de ese momento el nodo pertenece a un contexto que
// ya no es el que suena — y esta función seguía devolviendo TRUE, porque solo miraba que el
// nodo existiera. Un postMessage a un nodo de otro contexto no da error: se traga el golpe en
// silencio, y el llamante, al ver `true`, da por disparada la nota y no sintetiza nada.
//
// Por qué justo en los electrónicos: los géneros de banda salen antes por
// `triggerRealDrumSample` (kit acústico sampleado) y ni llegan aquí. Los electrónicos están en
// SYNTH_DRUM_GENRES, así que TODA su percusión pasa por este punto. Y el bajo EDM también
// (trigger-bass dispara "subbass"/"wobble" por aquí): se iba con ella.
//
// Comprobar la identidad del contexto convierte un fallo mudo y total en una vuelta limpia a
// la síntesis nativa, que es lo que ya hace cada llamante cuando recibe `false`. Además se
// intenta recrear el nodo sobre el contexto nuevo — una sola vez por contexto, para no
// reintentar en bucle si el navegador no puede.
let drumSynthWorkletCtxFallido = null;
function drumSynthWorkletSigueVivo() {
  if (!drumSynthWorkletNode) return false;
  if (drumSynthWorkletNode.context === audioCtx) return true;
  try { drumSynthWorkletNode.disconnect(); } catch (_e) { /* el ctx viejo puede estar cerrado */ }
  if (bassSynthWorkletNode) { try { bassSynthWorkletNode.disconnect(); } catch (_e) { /* idem */ } }
  bassSynthWorkletNode = null;
  bassWorkletDestino = null;
  drumSynthWorkletNode = null;
  drumSynthWorkletReady = false;
  // Re-crear el nodo SOLO si el contexto nuevo es de directo. En un render OFFLINE no tiene
  // sentido —el ctx muere al acabar— y además dejaría la bandera en true apuntando otra vez a
  // un contexto muerto, que es de donde viene todo esto.
  const esCtxOfflineActual = typeof OfflineAudioContext !== "undefined" && audioCtx instanceof OfflineAudioContext;
  if (!esCtxOfflineActual && drumSynthWorkletCtxFallido !== audioCtx) {
    drumSynthWorkletCtxFallido = audioCtx;
    try { initDrumSynthWorklet().catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'app.js · drumSynthWorkletSigueVivo'); /* seguimos en nativa */ }
  }
  return false;
}

function triggerDrumViaWorklet(drum, time, velocity, params = {}) {
  if (!drumSynthWorkletReady || !drumSynthWorkletNode) return false;
  if (!drumSynthWorkletSigueVivo()) return false;
  // Voces de BAJO → nodo hermano por el canal bass (sidechain/fader/mute); el resto → batería.
  const esVozDeBajo = drum === "bass" || drum === "subbass" || drum === "wobble";
  if (esVozDeBajo && bassSynthWorkletNode) {
    conectarBassWorkletASuCanal();
    bassSynthWorkletNode.port.postMessage({ type: "trigger", drum, time, velocity, params });
    return true;
  }
  drumSynthWorkletNode.port.postMessage({
    type: "trigger",
    drum: drum,
    time: time,
    velocity: velocity,
    params: params,
  });
  return true;
}

/**
 * Dispara un sonido de batería - Interfaz para Beat Sequencer
 * Mapea nombres de sonidos del kit a parámetros del worklet
 * @param {string} sound - Nombre del sonido (kick, snare, hihat-close, hihat-open, etc.)
 * @param {number} velocity - Velocidad normalizada 0-1
 * @param {Object} extraParams - Parámetros adicionales (openness, etc.)
 */
// triggerDrumSound migrado a src/audio/trigger-drum-sound.js

/**
 * Fallback para drums cuando el worklet no está disponible
 * Optimizado: usa pool de nodos para reducir GC
 */

// Exponer globalmente para el Beat Sequencer

/**
 * Función centralizada para gestionar el timer del scheduler.
 * Evita múltiples setInterval activos simultáneamente.
 * @param {number} intervalMs - Intervalo en milisegundos (default: state.lookAheadMs)
 */
// setTransportTimer migrado a src/core/transport-timer.js (lote 89)

/**
 * Detiene el timer del scheduler de forma segura.
 */
// clearTransportTimer migrado a src/core/transport-timer.js (lote 89)

function startTransportSchedulerFallback(startAt) {
  state.nextNoteTime = startAt;
  setTransportTimer(state.lookAheadMs);
}

// resyncTransportAfterResume vive en src/core/resync-transport-after-resume.js.

// createAudioGraph (570 líneas, TODO el grafo WebAudio) migrado a
// src/audio/create-audio-graph.js — sesión dedicada con A/B perceptivo
// eval:render/compare (baseline reportes/baseline-createaudiograph.json).
// Sus 91 asignaciones a `let` top-level de aquí (audioCtx, channels, buses,
// nodos del máster…) siguen escribiendo estos MISMOS bindings en runtime.

// ============================================
// GESTIÓN UNIFICADA DE CANALES DE AUDIO POR TRACK
// Reemplaza la funcionalidad de MixerSubsystem.getChannelInput()
// ============================================

/**
 * Obtiene o crea un canal de audio para un track.
 * Crea gainNode y panNode conectados al bus apropiado.
 * @param {string} trackId - ID del track
 * @returns {GainNode} - Nodo de entrada del canal
 */

/**
 * Aplica mute a un canal de audio.
 * @param {string} trackId - ID del track
 * @param {boolean} muted - Estado de mute
 */
// applyTrackAudioMute, applyTrackAudioSolo, applyTrackAudioVolume migrados a src/core/track-audio-channel-control.js
// (updateTrackAudioGain ya vive en src/core/update-track-audio-gain.js)

// DELEGADO: Usa MasterChain del módulo
// makeDistortionCurve migrado a src/audio/master-curves.js (lote 134).

// Soft clipper para master bus - previene clipping digital y añade calidez analógica

// Curva del brick-wall de seguridad: identidad por debajo de (ceiling-knee), y por
// encima asíntota suave al techo (tanh) → la salida NUNCA supera ±ceiling. El
// WaveShaper clampa la entrada fuera de [-1,1] al extremo de la curva (= ±ceiling),
// así que también ata el overshoot en float. Transparente a niveles normales.
// makeMasterSafetyCurve migrado a src/audio/master-curves.js (lote 134).

// applyAutoDjSoftClipSettings migrado a src/audio/master-chain-setters.js (lote 136).

// DELEGADO: Usa MasterChain del módulo
// makeFoldCurve y makeCrushCurve migrados a src/audio/master-curves.js (lote 134).

// setDrive migrado a src/audio/master-chain-setters.js (lote 136).

// createImpulseResponse migrado a src/audio/create-impulse-response.js (lote 139).

// Cache para hexToRgb - evita recálculos en el visualizador
const hexToRgbCache = new Map();

// getHueProfile migrado a src/ui/theremin-webcam-helpers.js

// updateSonifyInfo migrado a src/autocomposer/sonify-lab-controls.js (lote 71)
// refreshSonifyPauseButton migrado a src/autocomposer/sonify-lab-controls.js (lote 71)

// hslStringToHex migrado a src/core/unit-conversions.js

// refreshSonifyDroneParams migrado a src/autocomposer/sonify-lab-controls.js (lote 71)

// stopSonifyLabAudio migrado a src/autocomposer/sonify-lab-controls.js (lote 71)

// setMasterCeiling migrado a src/audio/master-chain-setters.js (lote 136).

// setMasterFuzz migrado a src/audio/master-chain-setters.js (lote 136).

// refreshMasterEqToggleButton y setMasterEqEnabled migrados a src/audio/master-chain-setters.js (lote 136).

// DELEGADO: Usa MasterChain del módulo si está disponible

// DELEGADO: Usa MasterChain del módulo
// applyAutoEqPresetForViewport migrado a src/audio/master-chain-setters.js (lote 136).

// setMonoCheck migrado a src/audio/master-chain-setters.js (lote 136).

// setInstrumentDistort migrado a src/instruments/instrument-fx-setters.js (lote 45)

// Genera una IR sintética de PANTALLA de ampli (cab 4x12 + micro cercano): un
// pico inicial + reflexiones discretas (comb/carácter) + cola de ruido corta,
// band-limitada ~90Hz-5kHz (corta el fizz, da cuerpo). ~30ms. Sin assets.
// createCabinetImpulseResponse migrado a src/audio/guitar-amp-tone.js (lote 138).

// Amp-sim "cabinet" por convolución: crossfade wet/dry. wet=1 (cab) SOLO si el
// timbre es guitarra eléctrica; resto de timbres → dry=1 (bypass total).
// setInstrumentCabinet migrado a src/instruments/instrument-fx-setters.js (lote 45)

// Rangos de tono de amplificador por género (drive + voicing del cab). Cada
// CANCIÓN elige un tono aleatorio DENTRO de su rango → variedad sin salirse del
// carácter del género. Family-based; fallback a 'rock'.
// Drives REBAJADOS (2026-06-05): con la curva del saturador, k=70 amplificaba la
// señal baja ×8 (fizz constante, dinámica aplastada ~20dB). k≈30-45 conserva el
// carácter high-gain (el pico de la curva apenas cambia) con mucha menos mugre.
// tightHz = highpass PRE-distorsión (apriete de graves antes de la ganancia, evita
// la intermodulación que embarraba los power chords).
// voiceDrive = drive del AMP POR VOZ de trigger-one-shot.js (la ruta REAL del lead
// de banda con samples; cada nota lleva su propio "Marshall" y NO pasa por el
// saturador global). Es OTRA curva con OTRO preamp (1+d/24): los rangos rebajados
// de `drive` (calibrados para el saturador global de los synths) lo dejaban casi
// limpio → "la guitarra lead suena a country". Conserva los rangos altos originales.
// GUITAR_TONE_RANGES + pickGuitarToneForGenre migrados a src/audio/guitar-tone-for-genre.js

// Aplica un perfil de amp (drive + voicing del cab): regenera la IR del cabinet
// con su voicing y refresca la curva de distorsión. Lo llama el reroll por canción.
// applyGuitarAmpTone (y su export window.X) migrado a src/audio/guitar-amp-tone.js (lote 138).

// setInstrumentFold/setInstrumentCrush/setInstrumentRing/setInstrumentDisperse
// migrados a src/instruments/instrument-fx-setters.js (lote 45)

// Versión ligera que solo actualiza clases CSS sin recrear elementos DOM

// requestStepGridVisualRefresh, flushStepGridVisualRefresh migrados a src/ui/step-grid-visual-refresh.js

// Las caches de stepDuration se movieron a src/music/music-utils.js (2026-07-28): estaban
// aquí como `let` top-level y app.js es el ÚLTIMO script, así que cualquier llamada a
// stepDuration() antes de este punto reventaba con ReferenceError (zona muerta del `let`).

// NOTE: Esta función usa cache local y state.bpm.
// El módulo Transport tiene su propia versión pero no accede a state directamente.
// Para integración completa, se necesitaría unificar el estado.
// stepDuration migrado a src/music/music-utils.js (lote 117), con sus caches dentro.

// shouldTrackPlay movido a src/arrangement/track-filter.js (Fase 3).

/**
 * Obtiene el patrón activo para una pista basado en el arrangement
 * @param {string} track - Nombre de la pista
 * @param {number} absoluteStep - Step absoluto en el arrangement
 * @returns {Array|null} - Patrón activo o null si no hay clip
 */
// getArrangementPatternForTrack migrado a src/autocomposer/pattern-section-getters.js

// activeClipCache + invalidateActiveClipCache: UNIFICADOS en
// src/arrangement/get-active-clip-for-track.js (el único lector de la caché).
// Se acabó la triple definición (app.js/state.js/clip-queries).

/**
 * Añade un clip al índice espacial (si existe)
 */
// addClipToIndex/removeClipFromIndex/arrangementInsertClip (versiones GLOBALES) migrados
// a src/arrangement/clip-index-mutations.js (lote 98). Distintas de las privadas homónimas
// de src/subsystems/arrangement/clips-core.js (ClipsCoreModule), que no se exponen a window.

// Caché de playbackTracks para evitar .map() en cada step del scheduler
let playbackTracksCache = null;
let playbackTracksCacheKey = "";

// invalidatePlaybackTracksCache migrado a src/core/get-playback-tracks-cache.js (lote 128,
// junto al lector/escritor de la caché). Los lets playbackTracksCache/Key se quedan arriba.

// getClipLocalStep, shouldTriggerByProbability, normalizeArrangementStepValue migrados a src/arrangement/arrangement-step-helpers.js

// Cache de Sets para getSidechainSourceTracksSet (evita .includes() en loop)
const sidechainSourceSetsCache = {
  "kick": new Set(["kick"]),
  "kick-snare": new Set(["kick", "snare"]),
  "kick-snare-clap": new Set(["kick", "snare", "clap"]),
};
// getSidechainSourceTracks migrado a src/core/config-getters.js (lote 133, junto a getSidechainSourceTracksSet).
// getSidechainSourceTracksSet migrado a src/core/config-getters.js

// isTrackInWorkspace migrado a src/ui/workspace-helpers.js (lote 54)

// clearTrackPattern y randomizeTrackPattern migrados a src/arrangement/clip-patterns.js (lote 114).

/**
 * Verifica si hay contenido activo y actualiza la visibilidad del welcome panel.
 * Oculta el welcome si hay patrones, arrangement activo, o reproducción en curso.
 */

/**
 * Oculta el panel de bienvenida.
 */
// hideWorkspaceWelcomePanel migrado a src/ui/workspace-helpers.js (lote 54)

/**
 * Resetea todos los patrones a su estado vacío por defecto.
 * Limpia state.patterns, state.patternBank y actualiza el localStorage.
 */

// Exportar funciones de limpieza

// autoDjAutoCreateClipsPreference eliminada (lote 133): var muerta (solo escrita, nunca leída).

/**
 * Verifica si un step de patrón está activo
 * @param {any} step - El step a verificar (puede ser número, array, booleano u objeto)
 * @returns {boolean}
 */

// buildAutoDjSeedNoteStep migrado a src/autodj/autodj-clip-getters.js

/**
 * Genera patrones de batería basados en el género para el Auto DJ
 * Similar a ensureAutoDjMelodicSeedPattern pero para tracks de drums
 */

// isAutoDjMelodicTrackId migrado a src/core/track-predicates.js

// getAutoDjActiveMelodicManagedClipsAtBar migrado a src/autodj/autodj-clip-getters.js

// getAutoDjClipMidiNotesCount migrado a src/autodj/autodj-helpers.js

// repairAutoDjMelodicClipContent migrado a src/autodj/managed-clip-lifecycle.js (lote 134)

// ensureAutoDjArrangementSeed migrado a src/autodj/ensure-arrangement-seed.js

// setAutoDjAutoCreateClipsPreference ELIMINADA (lote 133): código muerto. El setter no tenía
// callers en todo el repo y la var autoDjAutoCreateClipsPreference (también eliminada) solo se
// escribía aquí, nunca se leía → feature sin consumidor.

// getAutoDjArrangementAnchorClip migrado a src/autodj/autodj-clip-getters.js

// canPlaceAutoDjArrangementClip delegado a src/autodj/arrangement-layer.js (duplicado eliminado)

// syncMelodicClipsWithClipNotes RETIRADO (fase 4 unificación): el único escritor de
// midiClip.notes es refreshAutoDjManagedClipMidi (vía refreshAutoDjMelodicClipsUnified).

// discardArrangementClipSilently migrado a src/arrangement/clip-patterns.js (lote 114).

// cleanupAutoDjOverlappingClips migrado a src/autodj/managed-clip-lifecycle.js (lote 134)

// commitAutoDjManagedClip migrado a src/autodj/managed-clip-lifecycle.js (lote 134)

// applyAutoDjArrangementEvolution migrado a src/autodj/arrangement-evolution.js

// applyAutoDjArrangementMacroRewrite migrado a src/autodj/arrangement-macro-rewrite.js

// ============================================================================
// PATTERN SYSTEM - Extraído a src/subsystems/pattern-system-subsystem.js
// ============================================================================
// - PATTERN BANK: Sistema de patrones guardables estilo GarageBand
// - PATTERN LENGTH: Patrones de longitud variable
// - ESCALAS DIATÓNICAS: Sistema de escalas para sesiones melódicas
// - Workspace Integrity Tools
// ============================================================================

// ============================================================================
// ARRANGEMENT/TIMELINE - Modularizado en src/subsystems/arrangement/ (30 módulos)
// ============================================================================
// Ver src/subsystems/arrangement/index.js para la lista completa:
//   state, utils, clips-core, clips-selection, clips-operations, transport,
//   diagnostics, clip-previews, ui-tracks, ui-main, context-menu, tracks-manager,
//   modal-instruments, modal-effects, storage, markers, drummer-ai, audio-import,
//   song-presets, clips-editing, modal-audio, instrument-sync, mixer-sync,
//   helpers, track-controls, keyboard-shortcuts, audio-preview, clip-queries,
//   panel-setup, init.
// ============================================================================

// ============================================================================
// === PIANO ROLL: Editor de notas MIDI ===
// === Extraído a src/subsystems/piano-roll-subsystem.js ===
// ============================================================================

// FASE 5: PISTAS DE INSTRUMENTO - Extraído a src/subsystems/instrument-tracks-subsystem.js

// ============================================================================
// === GARAGEBAND FEATURES: ALCHEMY, LIVE LOOPS, REMIX FX, ARPEGIATOR ===
// === Extraído a src/subsystems/garageband-features-subsystem.js ===
// ============================================================================

// ============================================================================
// === RETRO SYNTH, VINTAGE B3, VINTAGE EP ===
// === Extraído a src/subsystems/vintage-synths-subsystem.js ===
// ============================================================================

// ============================================================================
// === BEAT SEQUENCER (TR-808/909 STYLE) ===
// === Extraído a src/subsystems/beat-sequencer-subsystem.js ===
// ============================================================================

// FASE 6: SISTEMA UNDO/REDO - Extraído a src/subsystems/undo-redo-subsystem.js
// FASE 7: GRABACIÓN DE AUDIO - Extraído a src/subsystems/audio-recording-subsystem.js
// FASE 8: BIBLIOTECA DE LOOPS - Extraído a src/subsystems/loop-library-subsystem.js

// ============================================================================
// === PRODUCER PACKS / REMIX SESSIONS UI ===
// === Extraído a src/subsystems/producer-packs-subsystem.js ===
// ============================================================================

// FASE 9: SMART INSTRUMENTS - Extraído a src/subsystems/smart-instruments-subsystem.js
// FASE 10: DRUMMER VIRTUAL IA - Extraído a src/subsystems/drummer-ai-subsystem.js
// FASE 11: AMP DESIGNER - Extraído a src/subsystems/amp-designer-subsystem.js
// FASE 12: PEDALBOARD - Extraído a src/subsystems/pedalboard-subsystem.js
// FASE 13: AUTOMATIZACIÓN - Extraído a src/subsystems/automation-subsystem.js
// FASES 14-16: EDICIÓN DE AUDIO - Extraído a src/subsystems/audio-editing-subsystem.js
// FASES 17-21: EFECTOS AVANZADOS - Extraído a src/subsystems/advanced-effects-subsystem.js
// FASES 22-26: PRO FEATURES - Extraído a src/subsystems/pro-features-subsystem.js
// FASES 27-31: STUDIO FEATURES - Extraído a src/subsystems/studio-features-subsystem.js

// ============================================================================
// === openFeaturePanel - Abre paneles de herramientas avanzadas ===
// ============================================================================

/**
 * Abre un panel de feature avanzada.
 * Mapea los IDs de panel a funciones/modales existentes o muestra modal genérico.
 * @param {string} panelId - ID del panel a abrir
 */

// Hacer disponible globalmente para onclick

/**
 * Muestra un modal genérico para features en desarrollo o parciales.
 */

// closeFeatureModal migrado a src/ui/app-ui-helpers.js (lote 118, con su export window.X).

// === UI Functions para Features ===

window.applyEuclideanFromUI = function() {
  const pulses = parseInt(document.getElementById("euclideanPulses")?.value || "4", 10);
  const rotation = parseInt(document.getElementById("euclideanRotation")?.value || "0", 10);
  const selectedTrack = state.selectedTrack || "kick";

  // (applyEuclideanToTrack/generateEuclideanRhythm NUNCA existieron — las dos ramas
  // eran código muerto y este botón siempre acabó aquí. Implementar el generador
  // euclidiano [Bjorklund] sería feature nueva: pendiente. La variación euclídea
  // REAL vive en strudel-drum-variation.js, interna al AutoDJ.)
  void pulses; void rotation; void selectedTrack;
  showToast("Función euclidiana no disponible (pendiente de implementar)", { severity: "error" });
};

window.runTempoDetection = function() {
  // NO FINGIR UNA DETECCIÓN (2026-08-17): esto "detectaba" el BPM que ya estaba
  // puesto en state.bpm, lo pintaba como resultado y anunciaba éxito — un círculo
  // que parecía una función. Sin análisis real de audio, se dice la verdad.
  const detectedTempoEl = document.getElementById("detectedTempo");
  if (detectedTempoEl) detectedTempoEl.textContent = "--";
  showToast("Detección de tempo no disponible (pendiente de implementar)", { severity: "error" });
};

window.applyDetectedTempo = function() {
  const detected = document.getElementById("detectedTempo")?.textContent;
  if (detected && detected !== "--") {
    const bpm = parseInt(detected, 10);
    if (bpm >= 60 && bpm <= 200) {
      // FIX dead-call: updateBPM nunca existió; applyBpm sincroniza state+UI+transporte.
      if (typeof applyBpm === "function") applyBpm(bpm);
      else state.bpm = bpm;
      showToast(`Tempo aplicado: ${bpm} BPM`, { severity: "success" });
    }
  }
};

/**
 * Congela una pista renderizándola a audio.
 * Reduce uso de CPU al reproducir audio pre-renderizado.
 * @param {string} trackId - ID de la pista a congelar
 */
// freezeTrack / unfreezeTrack migrados a src/persistence/freeze-tracks.js (Fase 3 — desmontaje)

/**
 * Exporta una pista a archivo de audio (bounce).
 * @param {string} trackId - ID de la pista a exportar
 */
window.bounceTrack = async function(trackId) {
  // BOUNCE POR PISTA CON SÍNTESIS REAL (2026-08-17). Antes esto montaba su propio
  // OfflineAudioContext y llamaba a renderClipToOfflineContext, que solo sabe COLOCAR
  // clips de audio grabado: los clips MIDI/patrón —es decir, casi todo— salían mudos.
  // No es un agujero fácil de tapar en el sitio: sintetizar una pista offline exige el
  // motor entero (instrumentos, bancos, FX, mastering) montado sobre el contexto offline.
  //   Eso ya existe: exportarCancionOffline hace exactamente eso para el máster y los
  // stems. Lo que le faltaba era poder aislar UNA pista, y las melódicas no se pueden
  // pinchar por nodo (no tienen AudioParam propio en window.channels). La vía buena es
  // silenciar el resto EN LA FUENTE con el mute real —que track-step-trigger consulta
  // antes de disparar y que los gobernadores no reescriben— y quedarse con el máster.
  // Eso es la opción `soloPista` que se le añadió al exportador.
  if (typeof window.exportarCancionOffline !== "function") {
    showToast("Exportación offline no disponible", { severity: "error" });
    return;
  }
  if (state?.playing) {
    showToast("Para el transporte antes de exportar: el bounce reconstruye el grafo de audio.", { severity: "warning" });
    return;
  }

  const trackClips = (arrangementState?.clips || []).filter((clip) => clip.trackId === trackId);
  if (trackClips.length === 0) {
    showToast(`Pista ${trackId} no tiene clips para exportar`, { severity: "warning" });
    return;
  }

  // Duración = hasta donde llega el último clip de ESTA pista, con un techo sano.
  const bpm = Number(state?.bpm) || 120;
  const secondsPerBar = (4 * 60) / bpm;
  const maxEndBar = Math.max(...trackClips.map((c) => (Number(c.startBar) || 0) + (Number(c.durationBars) || 1)));
  const segundos = Math.max(5, Math.min(600, Math.ceil(maxEndBar * secondsPerBar)));

  showToast(`Exportando pista ${trackId} (${segundos}s)…`, { severity: "info" });
  try {
    const informe = await window.exportarCancionOffline({
      segundos,
      soloPista: trackId,
      stems: false,
      nombreArchivo: `${trackId}-bounce`,
    });
    if (informe && informe.error) {
      showToast(`No se pudo exportar ${trackId}: ${informe.error}`, { severity: "error" });
      return;
    }
    // El exportador ya descarga el WAV y mide el resultado. Si salió MUDO hay que
    // decirlo: es la señal de que esa pista no sonaba en el tramo exportado.
    const master = informe?.archivos?.find?.((a) => a.clave === "master");
    if (master && master.mudo) {
      showToast(`La pista ${trackId} salió MUDA: ¿está silenciada o sin notas en ese tramo?`, { severity: "warning" });
      return;
    }
    showToast(`Pista ${trackId} exportada (${segundos}s)`, { severity: "success" });
    console.log(`[Bounce] Track ${trackId}: ${segundos}s`, informe);
  } catch (error) {
    console.error("[Bounce] Error:", error);
    showToast(`Error al exportar pista: ${error.message}`, { severity: "error" });
  }
};

// renderClipToOfflineContext, measureOfflinePathLatencyMs y renderStemWavForTrack
// migrados a src/export/offline-render.js (desmontaje de app.js)

/**
 * Convierte un AudioBuffer a formato WAV
 * @param {AudioBuffer} buffer - Buffer de audio
 * @returns {Blob} - Blob con datos WAV
 */

// NOTA: writeString ya está definida arriba (evitar duplicación)

// freezeAllTracks migrado a src/persistence/freeze-tracks.js (Fase 3 — desmontaje)

window.bounceAllToStem = async function() {
  // UNA SOLA PASADA, NO UNA POR PISTA (2026-08-17). Encadenar bounceTrack por cada pista
  // significaba reconstruir el grafo de audio N veces —y, como el motor es GENERATIVO,
  // cada pasada compone algo distinto: los stems no cuadrarían entre sí—. El exportador
  // offline ya resuelve justo eso rindiendo a 6 canales en un solo recorrido del motor:
  // máster, batería e instrumentos alineados muestra a muestra por construcción.
  if (typeof window.exportarCancionOffline !== "function") {
    showToast("Exportación offline no disponible", { severity: "error" });
    return;
  }
  if (state?.playing) {
    showToast("Para el transporte antes de exportar stems.", { severity: "warning" });
    return;
  }

  const segundos = Math.max(5, Math.min(600, Math.round(Number(window.STEMS_EXPORT_SECONDS) || 60)));
  showToast(`Exportando stems (${segundos}s, una sola pasada)…`, { severity: "info" });
  try {
    const informe = await window.exportarCancionOffline({ segundos, stems: true });
    if (informe && informe.error) {
      showToast(`No se pudieron exportar los stems: ${informe.error}`, { severity: "error" });
      return;
    }
    const mudos = (informe?.archivos || []).filter((a) => a && a.mudo).map((a) => a.clave);
    if (mudos.length) {
      showToast(`Stems exportados, pero salieron MUDOS: ${mudos.join(", ")}`, { severity: "warning" });
    } else {
      showToast(`Stems exportados (${(informe?.archivos || []).length} archivos)`, { severity: "success" });
    }
    console.log("[Bounce] stems:", informe);
  } catch (error) {
    console.error("[Bounce] Error en stems:", error);
    showToast(`Error al exportar stems: ${error.message}`, { severity: "error" });
  }
};

// Templates predefinidos por género

/**
 * Carga una plantilla predefinida o personalizada
 * @param {string} templateId - ID de la plantilla
 */
// loadTemplate, saveCurrentAsTemplate y deleteTemplate (window.X = function) migrados a
// src/arrangement/arrangement-templates.js (lote 121).

/**
 * Actualiza la lista de templates en el UI del modal
 */

/**
 * Helper para crear modales de UI de features con cleanup automático de listeners.
 */

/**
 * Cierra el modal de features y limpia sus listeners.
 */
// closeFeatureUIModal migrado a src/ui/app-ui-helpers.js (lote 118).

// ============================================================================
// ============================================================================

// applyAutoComposerGenreGroove migrado a src/autocomposer/apply-genre-groove.js

// Objetos constantes para sectionFeel (evita crear objetos nuevos en cada llamada)
// FIX: velocityMul más uniformes para evitar cambios bruscos de volumen entre secciones
const SECTION_FEEL_DROP = Object.freeze({ timingMul: 0.68, velocityMul: 1.02, ghostChance: 0.08, ghostVel: 0.12 });
const SECTION_FEEL_BUILD = Object.freeze({ timingMul: 1.18, velocityMul: 1.0, ghostChance: 0.26, ghostVel: 0.18 });
const SECTION_FEEL_BREAK = Object.freeze({ timingMul: 1.24, velocityMul: 0.96, ghostChance: 0.32, ghostVel: 0.16 });
const SECTION_FEEL_VERSE = Object.freeze({ timingMul: 1.02, velocityMul: 0.98, ghostChance: 0.2, ghostVel: 0.14 });
const SECTION_FEEL_LOOP = Object.freeze({ timingMul: 1, velocityMul: 1, ghostChance: 0.16, ghostVel: 0.14 });

// getAutoComposerSectionFeel migrado a src/autocomposer/autocomposer-genre-getters.js

// getAutoComposerEnergy01 migrado a src/autocomposer/autocomposer-getters.js

// getAutoComposerDrummerFeel01 migrado a src/autocomposer/autocomposer-getters.js

// getAutoComposerDrummerStyle migrado a src/autocomposer/autocomposer-getters.js

// applyAutoComposerSectionMicrotiming migrado a src/autocomposer/apply-section-microtiming.js

// applyAutoComposerSnareGhost + canTriggerSnareGhost migrados a src/autocomposer/apply-snare-ghost.js

// applyAutoComposerCadenceDrumHits + canTriggerForcedTrack migrados a src/autocomposer/apply-cadence-drum-hits.js

// AUTO_COMPOSER_SECTION_AUTOMIX y applyAutoComposerSectionAutomix migrados a src/autocomposer/apply-section-automix.js

// getAutoComposerSectionKey migrado a src/autocomposer/autocomposer-song-plan-helpers.js (lote 74)

// applyAutoComposerSectionLiftRelease migrado a src/autocomposer/apply-section-lift-release.js

// Objeto reutilizable para evitar allocaciones en cada step/track (reduce GC)
const stepTimingCache = { time: 0, velocity: 1 };

// ====== GROOVE TEMPLATES POR GÉNERO ======
// Cada template define offset de timing (fracción de step) y multiplicador de velocity por step

// Mapeo de género a groove template
// PUENTE a la fuente de verdad (src/config/drums-rhythm.js, que exporta window.GENRE_GROOVE_MAP
// y cubre más géneros). Antes había aquí un literal DIVERGENTE (rock "push" vs "straight",
// ska "reggae" vs "shuffle", soul "laidback" vs "funk") → groove inconsistente según el camino
// (el path vivo getGrooveForGenre ya usaba src/, pero la rama de fallback y lectores bare de
// app.js leían ESTE literal). Ahora todos leen el mismo mapa de src/. El literal de abajo queda
// solo como fallback si drums-rhythm.js no cargara (no debería: carga antes que app.js).
const GENRE_GROOVE_MAP = window.GENRE_GROOVE_MAP || {
  house: "house", techno: "techno", trance: "house",
  ambient: "laidback", lofi: "laidback", chillwave: "laidback",
  dnb: "dnb", drumandbass: "dnb", jungle: "dnb",
  hiphop: "hiphop", trap: "hiphop", drill: "hiphop", boom: "hiphop",
  funk: "funk", disco: "funk", soul: "laidback",
  jazz: "swing", swing: "swing", blues: "shuffle",
  reggae: "reggae", ska: "reggae", dub: "reggae",
  rock: "push", punk: "push", metal: "push", hardrock: "push",
  pop: "straight", synthwave: "straight", electro: "techno",
  industrial: "techno", ebm: "techno",
};

// getGrooveTemplate migrado a src/autocomposer/pattern-section-getters.js

/**
 * Calcula timing y velocidad expresiva para un step
 * - Acentos en downbeats (1, 5, 9, 13)
 * - Ghost notes en off-beats
 * - Crescendos hacia el final de frase
 * - Groove templates por género
 */

// ====== CACHE DE BUFFERS DE RUIDO PARA DRUMS ======
// Evita crear y llenar buffers en cada trigger (costoso en móvil)
const drumNoiseBufferCache = {
  snare: null,
  hihat: null,
  clap: null,
  sampleRate: 0,
};

const AUTO_COMPOSER_BASS_HEAVY_GENRES = new Set(["drill", "trap", "dubstep", "drumandbass", "reggaeton"]);

// isAutoComposerBassHeavyGenre migrado a src/core/misc-helpers.js

// getAutoComposerLowEndGuard migrado a src/autocomposer/autocomposer-genre-getters.js

// getAutoComposerRhythmVoiceProfile migrado a src/autocomposer/autocomposer-genre-getters.js

// DELEGADO: Usa DrumSynthEngine del módulo
let cachedKickSaturationCurve = null;

/**
 * Genera un riser de ruido blanco con sweep de filtro
 * Usado para transiciones build→drop
 * @param {AudioContext} ctx
 * @param {GainNode} destination - Nodo de destino
 * @param {number} startTime - Tiempo de inicio
 * @param {number} duration - Duración en segundos (típico: 2-8 beats)
 * @param {Object} options - Opciones adicionales
 */

// Estado para tracking de risers activos
let activeRiser = null;
let lastRiserTriggerBar = -1;

/**
 * Dispara un riser automático antes de un drop/peak
 * Llamar desde Auto DJ cuando se detecta transición build→drop
 */

// Exponer para uso desde Auto DJ

// triggerBass migrado a src/audio/trigger-bass.js

// DELEGADO: Usa DrumSynthEngine del módulo
const cachedBassSaturationCurves = new Map();

// === FUNCIONES DE CONTROL DE SONIDOS DE PERCUSIÓN ===

/**
 * Cambia el preset de sonido de un track de percusión
 * @param {string} trackName - Nombre del track (kick, snare, hihat, bass, clap)
 * @param {string} presetName - Nombre del preset
 */

/**
 * Ajusta un parámetro individual de un track de percusión
 * @param {string} trackName - Nombre del track
 * @param {string} paramName - Nombre del parámetro (pitch, decay, attack, filter, drive, volume)
 * @param {number} value - Valor del parámetro
 */

/**
 * Obtiene el estado actual de todos los sonidos de percusión
 */
// getDrumSounds migrado a src/core/config-getters.js

/**
 * Randomiza los presets de los tracks especificados
 * @param {string[]} trackNames - Array de tracks a randomizar (o vacío para todos)
 */

// normalizeAutoComposerSongLengthBars migrado a src/core/normalizers.js

// applyAutoComposerGenrePhraseProfile migrado a src/autocomposer/apply-genre-phrase-profile.js

// getArrangementForStep migrado a src/autocomposer/autocomposer-getters.js

const AUTO_DJ_SONG_PLANNER_SECTION_TARGETS = {
  intro: { hook: 0.44, mutateMul: 0.52, fillMul: 0.5, styleMul: 0.72, instrumentMul: 0.68, randomMul: 0.46, reharmChance: 0.22, energyBias: -0.16, intensityBias: -0.14, stabilityTarget: 0.84 },
  verse: { hook: 0.62, mutateMul: 0.88, fillMul: 0.74, styleMul: 0.9, instrumentMul: 0.92, randomMul: 0.82, reharmChance: 0.3, energyBias: 0.02, intensityBias: 0, stabilityTarget: 0.72 },
  chorus: { hook: 0.86, mutateMul: 0.72, fillMul: 1.12, styleMul: 0.82, instrumentMul: 0.86, randomMul: 0.64, reharmChance: 0.5, energyBias: 0.15, intensityBias: 0.14, stabilityTarget: 0.62 },
  drop: { hook: 0.9, mutateMul: 0.8, fillMul: 1.2, styleMul: 0.74, instrumentMul: 0.82, randomMul: 0.68, reharmChance: 0.56, energyBias: 0.2, intensityBias: 0.2, stabilityTarget: 0.58 },
  build: { hook: 0.74, mutateMul: 1.04, fillMul: 1.24, styleMul: 0.92, instrumentMul: 0.88, randomMul: 0.82, reharmChance: 0.44, energyBias: 0.1, intensityBias: 0.11, stabilityTarget: 0.66 },
  bridge: { hook: 0.58, mutateMul: 1.08, fillMul: 0.86, styleMul: 1.06, instrumentMul: 1.02, randomMul: 0.94, reharmChance: 0.5, energyBias: -0.02, intensityBias: 0.03, stabilityTarget: 0.7 },
  break: { hook: 0.5, mutateMul: 0.66, fillMul: 0.58, styleMul: 0.84, instrumentMul: 0.8, randomMul: 0.56, reharmChance: 0.28, energyBias: -0.12, intensityBias: -0.1, stabilityTarget: 0.82 },
  outro: { hook: 0.4, mutateMul: 0.42, fillMul: 0.4, styleMul: 0.62, instrumentMul: 0.62, randomMul: 0.4, reharmChance: 0.24, energyBias: -0.2, intensityBias: -0.18, stabilityTarget: 0.88 },
  loop: { hook: 0.64, mutateMul: 0.92, fillMul: 0.9, styleMul: 0.92, instrumentMul: 0.92, randomMul: 0.88, reharmChance: 0.34, energyBias: 0, intensityBias: 0, stabilityTarget: 0.72 },
};

// getAutoComposerSongPlanFingerprint migrado a src/autocomposer/autocomposer-song-plan-helpers.js (lote 125).

// ensureAutoComposerSongPlanV1 migrado a src/autocomposer/autocomposer-song-plan-helpers.js (lote 74)

const AUTO_DJ_SONG_PHRASE_FORMS = {
  AABA: ["A", "A", "B", "A"],
  ABAC: ["A", "B", "A", "C"],
  ABBA: ["A", "B", "B", "A"],
  ABCB: ["A", "B", "C", "B"],
};

// getAutoComposerSongPhrasePattern migrado a src/autocomposer/song-form-resolvers.js

// updateArrangementLabel y refreshArrangementButton migrados a src/ui/app-ui-helpers.js (lote 118).

// toggleArrangement migrado a src/ui/app-ui-helpers.js (lote 129, junto a refreshArrangementButton/
// updateArrangementLabel).

// updateClipStatus migrado a src/ui/clip-controls.js (lote 59)

// Cache de elementos DOM para updateStatusStrip
let statusStripCache = null;

// getWorkspaceProfileLabel, getWorkspaceWorkflowLabel, getWorkspaceUiTierLabel migrados a src/ui/status-labels.js

// getWorkspaceViewLabel migrado a src/ui/status-labels.js

// updateWorkspaceToolsOverview migrado a src/ui/workspace-helpers.js (lote 54)

// updateArrangementDockOverview migrado a src/ui/app-ui-helpers.js (lote 118).

// updateSidebarCollapseUi migrado a src/ui/sidebar-collapse-ui.js (lote 82)

// ampToDb migrado a src/core/unit-conversions.js

// Objeto reutilizable para evitar allocaciones en cada frame (reduce GC)
const meterStatsCache = { peakDb: -120, rmsDb: -120, truePeakDb: -120, lufsApprox: -120, crestDb: 0, correlation: 1 };

// meterDbToPercent migrado a src/core/unit-conversions.js

// DELEGADO: Usa MidiController del módulo

// DELEGADO: Usa MidiController del módulo
// saveStoredMidiCcMap migrado a src/midi/midi-learn-controls.js (lote 129).

// updateMidiMapStatus/setMidiLearnTarget/refreshMidiLearnControls/
// clearMidiLearnOneShotTimer/clearMidiLearnHighlight/highlightMidiLearnElement
// migrados a src/midi/midi-learn-controls.js (lote 49)
// (const externalLiveControl / let midiLearn* permanecen en app.js)

// updateReactorInfo migrado a src/core/reactor-macro.js (lote 47)

// getMacroStepIndex migrado a src/core/misc-helpers.js

// refreshMacroButtons migrado a src/core/reactor-macro.js (lote 125).

// recordReactorMacroPoint migrado a src/core/reactor-macro.js (lote 47)

// clearReactorMacro/quantizeReactorMacro migrados a src/core/reactor-macro.js (lote 61)

// invertReactorMacro, cloneMacro migrados a src/core/reactor-macro.js

// saveMacroSlot/loadMacroSlot migrados a src/core/reactor-macro.js (lote 61)

// renderGuide/applyGuideStyle/nextGuide migrados a src/ui/tutorial-guide-helpers.js (lote 57)

// formatGuideTime migrado a src/core/formatters.js

// getGuideExpertTimeTargetMs, getGuidePrecisionPercent migrados a src/ui/shortcut-guide-helpers.js

// getGuideChallengePollMs/ensureGuideChallengeTimer migrados a src/ui/tutorial-guide-helpers.js (lote 57)

// Cache de elementos DOM para refreshGuideChallenge
let guideChallengeUiCache = null;

// setGuideExpert migrado a src/ui/tutorial-guide-helpers.js (lote 57)

// loadGuideProgress migrado a src/ui/shortcut-guide-helpers.js

// saveGuideProgress migrado a src/ui/shortcut-guide-helpers.js

// setReactorMacroArmed/setReactorMacroPlay/setReactorEvolve
// migrados a src/core/reactor-macro.js (lote 47)

// saveWorkspaceUiState/flushWorkspaceUiStateSave migrados a src/ui/workspace-helpers.js (lote 52)

// applyWorkspaceUiPayload migrado a src/ui/apply-workspace-ui-payload.js

// saveUiThemePreference / loadUiThemePreference migrados a src/persistence/ui-theme-visual-scene.js

// isValidVisualSceneKey migrado a src/ui/ui-validators.js

// getVisualSceneLabel migrado a src/ui/status-labels.js

// saveStartupVisualScenePreference / loadStartupVisualScenePreference / refreshStartupVisualSceneControls
// migrados a src/persistence/ui-theme-visual-scene.js

// isValidUiTheme / isValidUiLanguage / isValidUiTier migrados a src/ui/ui-validators.js

// isValidTooltipDensity migrado a src/core/config-getters.js

// getUiTierRank migrado a src/core/misc-helpers.js

// setUiTheme migrado a src/ui/workspace-display-setters.js (lote 86)

// =====================================================
// GHOST NOTES Y VELOCIDAD POR STEP
// =====================================================

/**
 * Establece la velocidad de un step específico para un track
 * Usado para ghost notes y acentos
 * @param {string} trackName - Nombre del track (kick, snare, hihat, bass, clap)
 * @param {number} stepIndex - Índice del step (0-63)
 * @param {number} velocityValue - Velocidad (0.3=ghost, 1=normal, 1.2=accent)
 */
// Funciones de velocidad por step (setStepVelocity, getStepVelocity, setGhostNote,
// setAccentNote, resetStepVelocity, resetTrackVelocities, clearTrackVelocities)
// migradas a src/audio/step-velocity.js (lote 90).

// =====================================================
// HI-HAT OPENNESS (OPEN/CLOSED)
// =====================================================

/**
 * Establece el openness de un step de hi-hat
 * @param {number} stepIndex - Índice del step (0-63)
 * @param {number} opennessValue - Openness (0=closed, 1=open)
 */
// Funciones de hi-hat openness (incl. resetHihatOpenness) migradas a src/audio/hihat-openness.js

// KILL SWITCH AUTOMÁTICO (startAutoKillSwitch, stopAutoKillSwitch, applyKillSwitchAtStep,
// loadKillSwitchPreset + KILL_SWITCH_PRESETS) migrado a src/effects/killswitch.js (lote 93).
// Estaban aquí pero referenciaban killSwitchState, privado del IIFE de ese módulo →
// lanzaban ReferenceError (modo auto roto). Al moverlas dentro del IIFE recuperan la
// clausura y funcionan.

// =====================================================
// WAH-WAH EFFECT
// =====================================================

/**
 * Inicializa el efecto wah-wah
 * @param {AudioNode} sourceNode - Nodo de entrada (guitarra)
 * @returns {AudioNode} - Nodo de salida del efecto
 */

/**
 * Activa/desactiva el efecto wah-wah
 * @param {boolean} enabled
 */
// Setters wah-wah/pitch-shifter migrados a src/audio/wah-pitch-fx-setters.js

// =====================================================
// RIFF SEQUENCER
// =====================================================

/**
 * Inicializa el riff sequencer
 */
// initRiffSequencer migrado a src/sequencer/riff-sequencer-ops.js (lote 122).

/**
 * Activa/desactiva el riff sequencer
 * @param {boolean} enabled
 */
// setRiffSequencerEnabled, loadRiffPreset, setCustomRiff, getRiffTriggerData,
// getRiffPresetList y clearRiff migrados a src/sequencer/riff-sequencer-ops.js (lote 115).

/**
 * Dispara las notas de los riffs activos en el step actual
 * (llamado desde scheduleNote en el scheduler principal)
 * @param {number} step - Step actual (0-15)
 * @param {number} time - Tiempo de audio para el step
 * @param {number} stepDur - Duración del step en segundos
 * @param {Object} arrangementGain - Multiplicadores de ganancia por track
 */

// =====================================================
// UI TIER - REVELACIÓN PROGRESIVA
// =====================================================

const UI_TIER_LABELS = {
  essential: { name: "Esencial", desc: "Controles básicos", icon: "●" },
  advanced: { name: "Avanzado", desc: "Funciones completas", icon: "●●" },
  pro: { name: "Pro", desc: "Todas las opciones", icon: "●●●" },
};

// initUiTierSelector migrado a src/ui/init-ui-tier-selector.js

// Slots de layout del workspace (saveWorkspaceLayoutSlots/loadWorkspaceLayoutSlots/
// refreshWorkspaceLayoutStatus/saveWorkspaceLayoutSlot/loadWorkspaceLayoutSlot/
// clearWorkspaceLayoutSlot) migrados a src/ui/workspace-helpers.js (lote 51)
// (let workspaceLayoutSlots permanece en app.js)

// refreshWorkspaceButtons migrado a src/ui/refresh-workspace-buttons.js

// applyWorkspaceToolsDockInline migrado a src/ui/workspace-helpers.js (lote 54)

// closeMobileToolsOnDesktop migrado a src/ui/workspace-ui-toggles.js (lote 94)

// getWorkspaceViewportBucket migrado a src/ui/workspace-helpers.js (lote 54)

// getWorkspaceViewportOrientation migrado a src/ui/workspace-helpers.js

// isMobileFastActive migrado a src/ui/workspace-helpers.js

// applyQuickDockVisibilityProfile migrado a src/ui/workspace-ui-toggles.js (lote 94)

// requestWorkspaceUiResizeRefresh migrado a src/ui/workspace-helpers.js (lote 52)

// getWorkspaceSectionStateKey migrado a src/ui/workspace-helpers.js

// refreshPanelQuickActionState migrado a src/ui/workspace-ui-toggles.js (lote 94)

// ensureWorkspacePanelOrganizersInitialized migrado a src/ui/workspace-helpers.js (lote 54)

// scheduleWorkspaceUiDeferredFullApply migrado a src/ui/workspace-helpers.js (lote 52)

// setViewMode migrado a src/ui/workspace-display-setters.js (lote 86)

// toggleWorkspaceDetailMode/setWorkspaceFocusPanel/getWorkspacePanelPinSlot/
// cycleWorkspacePanelPin migrados a src/ui/workspace-helpers.js (lote 53)

// isWorkspacePanelAtInitialPosition migrado a src/ui/workspace-helpers.js (lote 54)

// isWorkspacePanelBasic/refreshWorkspacePanelDetailClasses/toggleWorkspacePanelBasic/
// refreshWorkspacePanelFocusClasses migrados a src/ui/workspace-helpers.js (lote 53)

// toggleCalmMode migrado a src/ui/workspace-ui-toggles.js (lote 94)

// toggleWorkspaceSection migrado a src/ui/workspace-helpers.js (lote 54)

// toggleUiTheme migrado a src/ui/workspace-ui-toggles.js (lote 94)

// toggleWorkspaceToolsDock migrado a src/ui/workspace-helpers.js (lote 54)

// refreshMobileTransportModeUi migrado a src/ui/workspace-runtime-toggles.js (lote 125).

// setMobileTransportOnlyMode migrado a src/ui/workspace-runtime-toggles.js (lote 85)

// focusSection migrado a src/ui/app-ui-helpers.js (lote 118).

// togglePerformanceHud migrado a src/core/performance-monitor-helpers.js (lote 56)

// setPerformanceMonitorHubTab migrado a src/core/performance-monitor-helpers.js (lote 56)

// applyStartupVisualScenePreference / applySelectedStartupVisualSceneNow
// migrados a src/persistence/ui-theme-visual-scene.js

// getWorkspacePanelElement migrado a src/ui/workspace-helpers.js

// captureWorkspacePanelState / isWorkspacePanelOutOfView migrados a src/ui/workspace-helpers.js

// shouldRunVisualizerNow migrado a src/visualizer/visualizer-perf-controls.js (lote 72)

// shouldRenderMeteringNow migrado a src/core/professional-metering-helpers.js (lote 58)

// ====== MENÚ DE PANELES DEL SIDEBAR (estilo GIMP) ======
let sidebarPanelsMenu = null;
let activeMenuBtn = null;

// toggleSidebarPanelsMenu migrado a src/ui/toggle-sidebar-panels.js

// closeSidebarPanelsMenu migrado a src/ui/toggle-sidebar-panels.js (lote 82, junto a su pareja toggle*)

// getWorkspacePanelPlayState migrado a src/ui/workspace-helpers.js (lote 54)

// setVisualizerPaused migrado a src/visualizer/visualizer-perf-controls.js (lote 72)

function applyMasterPanelOutputState(options = {}) {
  if (!audioCtx || !masterOutputGain) return;
  const transportActive = options.transportActive ?? state.playing;
  const timeConstant = Number.isFinite(options.timeConstant) ? options.timeConstant : 0.02;
  const target =
    isPanelPopoutWindow() || state.masterPanelMuted || !transportActive
      ? 0
      : 1;
  masterOutputGain.gain.setTargetAtTime(target, audioCtx.currentTime, timeConstant);
}

const panelPlaybackModule = {
  getState(key) {
    const safeTheremin =
      globalThis.thereminState && typeof globalThis.thereminState === "object" ? globalThis.thereminState : { active: false };
    const safeSawBlade =
      globalThis.sawBladeState && typeof globalThis.sawBladeState === "object" ? globalThis.sawBladeState : { active: false };
    const safeVisualizer =
      globalThis.visualizerState && typeof globalThis.visualizerState === "object" ? globalThis.visualizerState : { paused: false };
    const safeMarkov = globalThis.markovState && typeof globalThis.markovState === "object" ? globalThis.markovState : { paused: false };
    // mixer deshabilitado
    if (key === "master") return { canPlay: true, canPause: true, playing: state.playing && !state.masterPanelMuted };
    if (key === "instrument") return { canPlay: true, canPause: true, playing: Boolean(state.clipEnabled) };
    if (key === "theremin") return { canPlay: true, canPause: true, playing: Boolean(safeTheremin.active) };
    if (key === "sawblade") return { canPlay: true, canPause: true, playing: Boolean(safeSawBlade.active) };
    if (key === "visualizer") return { canPlay: true, canPause: true, playing: !safeVisualizer.paused };
    if (key === "markov") return { canPlay: true, canPause: true, playing: !safeMarkov.paused };
    if (key === "sonify") return { canPlay: true, canPause: true, playing: !(sonifyPaused || sonifyHardMuted) };
    if (key === "autodj") return { canPlay: true, canPause: true, playing: Boolean(state.autoComposerEnabled) };
    if (key === "aichat") return { canPlay: true, canPause: true, playing: state.playing };
    return { canPlay: false, canPause: false, playing: false };
  },
  run(key, action) {
    const handler = this.handlers[key];
    if (!handler) return false;
    handler(action);
    return true;
  },
  handlers: {
    mixer(action) {
      if (action === "play") start();
      else stop();
    },
    master(action) {
      state.masterPanelMuted = action === "pause";
      applyMasterPanelOutputState({ transportActive: state.playing });
      refreshWorkspacePanelControls();
      saveWorkspaceUiState();
    },
    instrument(action) {
      if (action === "play") {
        state.clipEnabled = true;
      } else {
        state.clipEnabled = false;
        stopAllInstrumentVoices();
        instrumentHeldRoots.clear();
        instrumentRootNotes.clear();
        stopArpTimer();
      }
      refreshClipButtons();
      updateClipStatus();
    },
    theremin(action) {
      const btn = document.getElementById("thereminToggle");
      if (!btn) return;
      const tState = globalThis.thereminState && typeof globalThis.thereminState === "object" ? globalThis.thereminState : { active: false };
      if (action === "play" && !tState.active) btn.click();
      if (action === "pause" && tState.active) btn.click();
    },
    sawblade(action) {
      const btn = document.getElementById("sawbladeToggle");
      if (!btn) return;
      const sState = globalThis.sawBladeState && typeof globalThis.sawBladeState === "object" ? globalThis.sawBladeState : { active: false };
      if (action === "play" && !sState.active) btn.click();
      if (action === "pause" && sState.active) btn.click();
    },
    visualizer(action) {
      setVisualizerPaused(action === "pause");
    },
    markov(action) {
      setMarkovPaused(action === "pause");
    },
    sonify(action) {
      if (action === "play") setSonifyPaused(false, true);
      else setSonifyPaused(true);
    },
    autodj(action) {
      setAutoComposerEnabled(action === "play");
      refreshAutoComposerStatus(state.autoComposerEnabled ? "Auto DJ activo" : "Auto DJ detenido");
    },
    aichat(action) {
      if (action === "play") start();
      else stop();
    },
  },
};

// handleWorkspacePanelPlayPauseAction migrado a src/ui/workspace-helpers.js (lote 54)

// clearWorkspacePanelFullscreenState/closeAllWorkspacePanelFullscreen
// migrados a src/ui/workspace-helpers.js (lote 53)

// moveWorkspacePanel/toggleWorkspacePanelMinimize migrados a src/ui/workspace-helpers.js (lote 54)

// getPanelPopoutGeometryMap/savePanelPopoutGeometryMap/normalizePanelPopoutGeometry/savePanelPopoutGeometry migrados a src/ui/panel-popout-geometry.js (lote 76)

// getPanelPopoutGeometry migrado a src/core/state-getters.js

// captureCurrentWindowGeometry migrado a src/core/state-getters.js

// resetWorkspacePanelsLayout migrado a src/ui/workspace-helpers.js (lote 54)

// Versión throttled del handler de drag (creada una vez)
let throttledWorkspacePanelDragMove = null;

// openWorkspacePanelDoc/closeWorkspacePanelDoc/initWorkspacePanelDocs
// migrados a src/ui/workspace-helpers.js (lote 54)

// initWorkspacePanels migrado a src/ui/init-workspace-panels.js

// markChannelSecondaryControls migrado a src/ui/app-ui-helpers.js (lote 118).

// clearTutorialFocus/isTutorialStepCompleted/refreshTutorialStepGate/closeTutorial/
// startTutorial migrados a src/ui/tutorial-guide-helpers.js (lote 57)

// toggleClipPlayback/toggleInstrumentClipMute/toggleClipMode/clearClipNotes/
// refreshClipHeldRecording/finalizeClipRecordedStep migrados a src/ui/clip-controls.js (lote 59)

// triggerInstrumentOneShotAt migrado a src/instruments/trigger-one-shot.js

// getInstrumentPlaybackDebugSnapshot migrado a src/core/runtime-debug.js (lote 120).

// DELEGADO: Usa ChannelMixer del módulo

// isBassLikeTrack migrado a src/core/normalizers.js

// getArrangementInstrumentMidi migrado a src/arrangement/get-instrument-midi.js

// triggerArrangementTrackStep migrado a src/arrangement/track-step-trigger.js

// playClipStep migrado a src/arrangement/play-clip-step.js

// scheduleNote migrado a src/arrangement/schedule-note.js

// mutedHas migrado a src/core/track-predicates.js

// soloBlocks migrado a src/core/audio-math.js

// Sincroniza theremin y sawblade con la melodía del clip

// isMobilePlayStabilizing migrado a src/core/track-predicates.js

// refreshPerformanceAutoButton migrado a src/core/performance-monitor-helpers.js (lote 56)

// setVisualizerQualityUiValue migrado a src/ui/workspace-display-setters.js (lote 86)

// setThereminPreviewModeUiValue migrado a src/ui/perf-preview-controls.js (lote 92)

// getPerfVisualizerState migrado a src/core/perf-state-helpers.js

// getPerfWebcamState migrado a src/core/perf-state-helpers.js

// getPerfPreviewModeLabel, getPerformanceManualModeLabel migrados a src/ui/status-labels.js

// getPerformanceActionLabel migrado a src/ui/status-labels.js

// getPerformanceProfileLabel migrado a src/ui/status-labels.js

// Cache con TTL para evitar recalcular el budget en cada scheduler tick (30+ Hz).
// Invalida al cambiar modo o al cumplir TTL (800ms: suficiente para reflejar presión dinámica).
const _perfBudgetCache = { value: null, mode: null, at: 0, ttlMs: 800 };

// getRiskSnapshotLagThreshold migrado a src/core/perf-state-helpers.js

// refreshPerformanceDiagnosticsUi/setPerformanceDiagnosticsExpanded
// migrados a src/core/performance-monitor-helpers.js (lote 56)

// setPerfPreviewStride migrado a src/ui/perf-preview-controls.js (lote 92)

// setPerfVisualizerQuality migrado a src/visualizer/visualizer-perf-controls.js (lote 72)

// recordPerformanceTelemetrySample/formatPerformanceTelemetrySample
// migrados a src/core/performance-monitor-helpers.js (lote 56)

// updateTortureModeStatus migrado a src/core/runtime-debug.js (lote 120).

// refreshPerformanceHud migrado a src/core/performance-monitor-helpers.js (lote 56)

// copyRuntimeDebugSnapshot migrado a src/core/runtime-debug.js (lote 120).

// restartPerformanceMonitorTimer migrado a src/core/performance-monitor-helpers.js (lote 56)

// initPerformanceMonitor migrado a src/core/init-performance-monitor.js

// invalidatePlayheadNodeCache migrado a src/ui/ensure-playhead-node-cache.js (lote 128).

// setChannelPan migrado a src/audio/channel-controls.js (lote 116).

/**
 * Aplica balance automático de volumen para todos los canales según el género actual
 * Esta función asegura que los tracks tengan volúmenes proporcionales y balanceados
 */
// applyAutoComposerVolumeBalance migrado a src/autocomposer/apply-volume-balance.js

/**
 * Auto-ducking inteligente: reduce instrumentos cuando drums están activos
 * Esto evita que guitarras/synths tapen los elementos rítmicos
 */

/**
 * Limita automáticamente los niveles de efectos (reverb/delay) para evitar saturación
 * Ajusta según la densidad de la mezcla y el género
 */

/**
 * Auto-nivelación: detecta y corrige canales con volumen excesivo
 * Reduce canales que están muy por encima del promedio
 */

// getTrackBus migrado a src/audio/channel-controls.js (lote 116).

// DELEGADO: Usa ChannelMixer del módulo si está disponible
// getBusPlaybackMultiplier migrado a src/audio/bus-playback-multiplier.js (lote 135).

// getSnapshotBusPlaybackMultiplier migrado a src/audio/bus-playback-multiplier.js (lote 135).

// updateBusRouting migrado a src/audio/bus-routing.js (lote 137).

// Ajusta los pre-gains de los buses según el género actual y la compresión master
// Esto previene saturación en géneros con graves pesados y mejora la claridad general

// updateBusButtons migrado a src/ui/mixer-channel-status.js (lote 83)

// setBusLevel migrado a src/audio/bus-routing.js (lote 137).

// toggleBusMute/toggleBusSolo migrados a src/audio/bus-mute-solo.js (lote 96)

// === Sistema de automation por lanes de step migrado a src/arrangement/automation-step-lanes.js (lote 55) ===
// (16 fns: ensure*/capture*/paint*/toggle*/clear*/stopAutomationTween/setAutomationLaneStep/maybeCaptureAutomationFromParam)
// Los Map/Set/let automation* y getAutomationTrim/normalizeAutomationValue/getAutomationCurrentValue permanecen accesibles globalmente.

// ensureChannelInsertDefaults/ensureChannelLatencyDefaults/ensureExtraLatencyDefaults
// migrados a src/core/channel-defaults.js (lote 67)

// getMaxChannelLatencyMs migrado a src/core/track-predicates.js

// setPdcMeasureStatus migrado a src/ui/mixer-channel-status.js (lote 83)

// measureAndApplyPdcFromImpulse migrado a src/core/update-pdc-compensation.js

// applyChannelSendRouting migrado a src/audio/channel-controls.js (lote 116).

// setReturnLevels migrado a src/audio/fx-return-levels.js (lote 87)

// formatChannelPanShort migrado a src/audio/channel-controls.js (lote 116).

// Cache para elementos de canales (evita querySelector repetidos)
const channelElementCache = new Map();
const channelSummaryPending = new Set();
let channelSummaryRafId = null;

// Caché para sliders de arrangement tracks
const trackSliderCache = new Map();
const trackMixUiPending = new Map(); // Map<trackId, {volume, pan}>
let trackMixUiRafId = null;

// getTrackSliders migrado a src/core/track-predicates.js

// invalidateTrackSliderCache e invalidateChannelCache migrados a
// src/audio/channel-controls.js (lote 116). Leen los Maps top-level de arriba vía scope léxico.

// refreshChannelCompactSummary, refreshChannelCompactSummaryImmediate,
// applyDefaultMixerChannelDensity y requestChannelHoverAssistAnchorsRefresh migrados a
// src/ui/mixer-channel-status.js (lote 124). El estado (channelSummaryPending/RafId,
// channelHoverAssistRefreshRaf) se queda arriba, accedido vía el global lexical scope.
// setChannelMinimized ya estaba en mixer-channel-status.js (lote 87);
// getDefaultChannelMinimized en src/core/track-predicates.js.

// updateChannelButtonState migrado a src/ui/mixer-channel-status.js (lote 83)

// toggleMuteTrack/toggleSoloTrack/toggleCueTrack/toggleLockTrack migrados a
// src/ui/track-channel-toggles.js (lote 99)

// attachChannelControls migrado a src/ui/attach-channel-controls.js

/**
 * Toggle play/stop - función central para controlar la reproducción
 */

/**
 * Compat wrapper: algunos módulos legacy llaman startSequence().
 */
function startSequence() {
  if (!state.playing) {
    start();
  }
}

let trackSoloPrevLoopEnabled = null;
let trackSoloPrevLoopStart = 0;
let trackSoloPrevLoopEnd = 0;

/**
 * Compat wrapper: algunos módulos legacy llaman applyBpm().
 * Sincroniza estado/UI y subsistemas activos.
 */

/**
 * Reproduce solo un track específico (solo mode temporal)
 * @param {string} trackId - ID del track a reproducir
 */

/**
 * Detiene la reproducción y restaura el estado de solo
 */

// floatTo16BitPCM migrado a src/core/audio-math.js

// writeString ya definido arriba (línea ~13824)

// interleave migrado a src/core/audio-math.js

// NOTA: audioBufferToWav ya está definida arriba (versión genérica multicanal)
// Esta versión alternativa usa interleave() pero genera conflicto de nombres
// Si necesitas esta implementación específica, usar audioBufferToWavStereo()

// downloadBlob ya definido arriba (línea ~13872)

// getMixSnapshot migrado a src/persistence/get-mix-snapshot.js

// exportSequenceWav migrado a src/export/sequence-wav-export.js

// exportSequenceStemsWav migrado a src/export/sequence-wav-export.js

// loadStoredPresets/saveStoredPresets migrados a src/persistence/stored-presets-store.js (lote 95)

// applyPreset migrado a src/persistence/apply-preset.js

// getProjectSnapshot migrado a src/persistence/get-project-snapshot.js

// postLiveSyncMessage/scheduleLiveSyncSnapshot/enableLiveSyncMirroring
// migrados a src/core/live-sync-messaging.js (lote 63)

// applyProjectSnapshot migrado a src/persistence/apply-project-snapshot.js

// Historial undo/redo (markProjectDirty, updateHistoryButtons, pushHistorySnapshot,
// scheduleHistorySnapshot, undoProjectState, redoProjectState) migrado a
// src/persistence/project-history.js (lote 97). El estado (projectHistoryPast/Future,
// projectAutosaveDirty, applyingProjectSnapshot, projectLastHistoryHash,
// historyCaptureTimerId) permanece como let/const top-level aquí: lo comparten otros
// módulos de src/ por el global lexical environment.

// ============================================
// RECOVERY FUNCTIONS - Delegadas a RecoveryManager
// ============================================

// loadAutosaveHistoryEntries/saveAutosaveHistoryEntries migrados a src/persistence/recovery-wrappers.js (lote 64)

// 11 wrappers de RecoveryManager (updateRecoveryStatus/sanitizeRecoveryLabel/
// getSelectedRecoveryEntry/refreshRecoveryUi/pushAutosaveHistoryEntry/
// saveManualRecoverySnapshot/renameRecoverySnapshotById/deleteRecoverySnapshotById/
// toggleRecoveryPinById/restoreRecoverySnapshotById/getRecoveryPassword)
// migrados a src/persistence/recovery-wrappers.js (lote 60)
// formatRecoveryDate / getRecoveryEntryLabel migrados a src/core/config-getters.js

// arrayBufferToBase64/base64ToUint8Array/sha256HexFromText/deriveRecoveryAesKey/
// deriveRecoveryHmacKey/hmacSha256Base64/timingSafeEqual
// migrados a src/persistence/crypto-utils.js (lote 65)

// buildRecoveryPack, parseRecoveryPack, inspectRecoveryPackFromFile, exportRecoveryPack e
// importRecoveryPackFromFile migrados a src/persistence/recovery-pack.js (lote 131, bloque cohesivo).

// autosaveProjectNow/setupProjectAutosave migrados a src/persistence/project-autosave.js (lote 66)

// savePreset, loadPreset, refreshSceneButtons, refreshSceneRecallControls
// movidos a src/persistence/preset-store.js (Fase 2 refactor).

// saveScene, loadScene movidos a src/persistence/preset-store.js (Fase 2).

// disconnectLiveWebSocket migrado a src/core/connect-live-websocket.js (lote 132, junto a connectLiveWebSocket).

// toggleMidiLiveControl migrado a src/midi/midi-learn-controls.js (lote 132).

// styleLabelFromKey migrado a src/core/misc-helpers.js

// getAutoComposerStylePool migrado a src/autocomposer/autocomposer-getters.js

// getAutoComposerGenreProfile migrado a src/autocomposer/autocomposer-getters.js

// pickRandomEntry migrado a src/core/misc-helpers.js

// Cache para memoización de intervalos de escala
const autoComposerScaleIntervalsCache = new Map();

// applyAutoComposerGenreVoicing movida a src/autocomposer/apply-voicing.js (Fase 1).

// ============================================
// SISTEMA DE VARIACIONES DE PATRONES POR SECCIÓN
// ============================================
// Modificadores que se aplican sobre el patrón base según la sección de la canción

// ============================================
// SISTEMA DE FILLS AUTOMÁTICOS POR GÉNERO
// ============================================

/**
 * Obtiene un fill pattern aleatorio para un género y pista específicos
 */
// getGenreFillPattern migrado a src/music/music-utils.js (lote 117).

// ============================================
// SISTEMA DE CURVAS DE ENERGÍA POR GÉNERO
// ============================================

/**
 * Obtiene el nivel de energía para un género en un punto específico de la canción
 * @param {string} genre - Género actual
 * @param {number} songPosition - Posición en la canción (0-1)
 * @returns {number} - Nivel de energía (0-1)
 */
// getGenreEnergyAtPosition y suggestNextSection migrados a src/music/music-utils.js (lote 117,
// con sus exports window.X).

// ============================================
// SISTEMA DE PATRONES ALTERNATIVOS POR GÉNERO
// ============================================
// Variaciones del patrón principal para añadir dinamismo

/**
 * Obtiene una variante de patrón para un género
 * @param {string} genre - Género actual
 * @param {string} variant - 'variantA' o 'variantB'
 * @returns {Object} - Patrones de la variante
 */
// getPatternVariation migrado a src/autocomposer/pattern-section-getters.js

/**
 * Aplica una variante de patrón al estado actual
 * @param {string} variant - 'variantA' o 'variantB'
 */

// getPatternVariation migrado a src/autocomposer/pattern-section-getters.js (export incluido)

// ============================================
// SISTEMA DE SUGERENCIAS DE ACORDES (IA Simple)
// ============================================
// Mapeo de acordes que suenan bien después de otro acorde (teoría musical)

/**
 * Sugiere el siguiente acorde basado en el actual
 * @param {number} currentChord - Índice del acorde actual (0-6)
 * @param {string} genre - Género para ajustar preferencias
 * @returns {number} - Índice del acorde sugerido
 */

/**
 * Genera una progresión de acordes completa
 * @param {number} length - Número de acordes
 * @param {string} genre - Género
 * @param {number} startChord - Acorde inicial (default: I)
 * @returns {Array} - Array de índices de acordes
 */
// generateChordProgression migrado a src/music/music-utils.js (lote 117).

// ============================================
// SISTEMA DE TRANSICIONES INTELIGENTES
// ============================================

/**
 * Obtiene el tipo de transición recomendado entre dos secciones
 */

/**
 * Obtiene parámetros de transición
 */
// getTransitionParams migrado a src/music/music-utils.js (lote 117, con sus exports window.X).

// ============================================
// SISTEMA DE HUMANIZACIÓN AVANZADA
// ============================================

/**
 * Aplica modificadores de sección a un patrón base
 * @param {Array} basePattern - Patrón original [1,0,0,1,...]
 * @param {Object} modifier - Modificador de la sección
 * @returns {Array} - Patrón modificado
 */

/**
 * Obtiene los patrones modificados para una sección específica
 * @param {string} genreKey - Género actual
 * @param {string} section - Sección (intro, buildup, drop, breakdown, verse, chorus)
 * @returns {Object} - Patrones modificados {kick, snare, hihat, clap, bass}
 */
// getPatternsForSection migrado a src/autocomposer/pattern-section-getters.js

// Variable para trackear la sección actual
let currentSongSection = 'drop';

/**
 * Cambia la sección de la canción y aplica los patrones correspondientes
 * @param {string} section - Nueva sección
 */

// getPatternsForSection migrado a src/autocomposer/pattern-section-getters.js (export incluido)

// Patrones de batería característicos por género (probabilidades para cada step 1-16)

// Tempos recomendados por género

// Extensión de géneros Auto DJ (2026): pop, reggaeton, afrobeats, metal, synthwave, drill, hardcore
// AUTO_COMPOSER_STYLE_POOLS: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// NUEVOS GÉNEROS - Perfiles extendidos (BPM ya incluido en bpmMin/bpmMax)
// ⚠️ FUENTE CANÓNICA de estos géneros (gana por orden de carga sobre src/config/
// auto-composer-profiles.js, cuyas copias divergentes se BORRARON 2026-06-12).
// Si añades un género aquí, NO lo dupliques en src.
// AUTO_COMPOSER_GENRE_PROFILES: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// ⚠️ FUENTE CANÓNICA de estos géneros (gana sobre src/config/auto-composer-profiles.js;
// copias divergentes de src BORRADAS 2026-06-12). OJO: estas entradas NO pasan por el
// post-procesado del builder de src (saturationType por género + drive/fuzz ×0.65) —
// sus drive/fuzz son valores FINALES y no llevan saturationType (cae al default "tube").
// AUTO_COMPOSER_TONE_PROFILES: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// AUTO_COMPOSER_GENRE_PATTERNS: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// NOTA: Solo añadir géneros que NO existen en la definición original
// metal y hardcore ya están definidos arriba - NO sobrescribir
// AUTO_COMPOSER_GENRE_INSTRUMENTS: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// AUTO_COMPOSER_GENRE_TEMPOS: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// ⚠️ FUENTE CANÓNICA de estos géneros (gana sobre src/config/auto-composer-profiles.js;
// copias divergentes de src BORRADAS 2026-06-12). Incluye arabic/rock/punk/reggae/ska.
// AUTO_COMPOSER_MELODY_PROFILES: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// Ampliación/ajuste de AUTO_COMPOSER_GENRE_BANKS.
// La versión base vive en src/config/auto-composer-advanced.js:10. Aquí solo:
//  (a) añadimos los géneros banda nuevos que advanced.js no tiene (funkrock, grunge, blues)
//  (b) para rock/punk/ska/reggae/metal/hardcore mantenemos variedad rica (percusión latina
//      en reggae/ska, trumpet en blues, rhodes en funkrock). Antes este override
//      reducía los bancos a 3 pobres y eliminaba accordion/trumpet/conga/bongo.
// AUTO_COMPOSER_GENRE_BANKS: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// Fallbacks de banda: si el banco real todavía carga o falla, evitar saw-leads,
// subs e infernalbass. "guitar" sigue siendo sintético, pero mantiene ataque,
// ruido y cabinet de guitarra y suena menos EDM que guitar-electric-synth/lead.
// AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// AUTO_COMPOSER_GROOVE_TEMPLATES: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// ============================================
// SISTEMA DE EFECTOS POR SECCIÓN
// ============================================
// Define cómo cambian los efectos en cada sección de la canción

/**
 * Obtiene el perfil de efectos para una sección
 */
// getSectionFxProfile migrado a src/autocomposer/autocomposer-getters.js

/**
 * Aplica el perfil de efectos de una sección (si hay controles disponibles)
 */

// ============================================
// SISTEMA DE RISERS AUTOMÁTICOS
// ============================================

/**
 * Obtiene el tipo de riser recomendado para un género
 */

// getSectionFxProfile se exporta desde src/autocomposer/autocomposer-getters.js

["pop", "reggaeton", "afrobeats", "metal", "synthwave", "drill", "hardcore", "jazz"].forEach((genreKey) => {
  AUTO_COMPOSER_REAL_BAND_GENRES.add(genreKey);
});

// AUTO_COMPOSER_REAL_STYLE_POOLS: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS: el Object.assign que la extendía se fusionó
// en el literal de real-sampler-config.js (fuente única, contenido efectivo trasplantado).

// CONSOLIDADO: el Object.assign de AUTO_COMPOSER_REAL_BAND_FEEL (pop/reggaeton/afrobeats/metal/
// synthwave/drill) se fusionó en su literal de src/config/auto-composer-advanced.js (fuente única).
// Antes app.js pisaba la config en silencio → editar la config "no hacía nada" (clase de bug evitada).

// AUTO_COMPOSER_SECTION_REAL_BANKS: definicion unica consolidada en
// src/config/instrument-configs.js (incluye estos generos + los recuperados).
// Antes este Object.assign mergeaba pop/reggaeton/afrobeats/metal/synthwave/drill.

// AUTO_COMPOSER_REAL_BAND_SECTION_ROLES: extendido en src/config/auto-composer-genre-extensions.js (consolidación: app.js ya no pisa la config)

// applyAutoComposerDrumProbabilityAnchor movida a src/autocomposer/apply-harmony.js (Fase 1).

// === SISTEMA DE VARIACIÓN AUTOMÁTICA ===
// Delega a variation-system.js para variación completa
// applyAutoComposerVariation, applyAutoComposerEvolution, applyBlendedGenreSettings
// movidos a src/autocomposer/genre-blend.js (Fase 1 refactor — REFACTOR_PLAN.md)
// Quedan disponibles como window.* para compatibilidad.

// Aplica un género. Puede ser inmediato o suave para evitar saltos bruscos.
// Throttle para evitar aplicaciones duplicadas
// _lastGenreApplyTime/_lastGenreApplyKey: ahora en apply-genre-immediate.js (2026-10-17).
// applyAutoComposerGenreImmediate migrado a src/autocomposer/apply-genre-immediate.js

/**
 * Sincroniza los instrumentos del género con los tracks melódicos del arrangement.
 * Asegura que cuando el AutoDJ cambie de género, los tracks usen los instrumentos correctos.
 * También carga el banco de samples principal del género para que suenen con el timbre correcto.
 */
// syncGenreInstrumentsToMelodicTracks migrado a src/autocomposer/sync-genre-instruments.js

// applyAutoComposerGenreInstrumentHint migrado a src/autocomposer/apply-genre-instrument-hint.js

// applyAutoComposerMixEnhancements migrado a src/autocomposer/apply-mix-enhancements.js

// applyAutoComposerInstrumentEffects migrado a src/autocomposer/apply-instrument-effects.js

// applyAutoComposerMultiband movida a src/autocomposer/apply-multiband.js (Fase 1).

// applyAutoComposerImportedTracks ELIMINADO (2026-08-17): leía TracksManager.importedAudioFiles, un almacén sin escritores alcanzables (el panel Tracks no existe en index.html), y manipulaba 5 elementos DOM inexistentes. Corría cada compás sin poder hacer nada.

// Perfiles de armonía por género → fuente única: src/config/auto-composer.js
// (AUTO_COMPOSER_HARMONY_PROFILES).
//
// Aquí vivía un Object.assign (2026-04-20) que PISABA seis géneros —pop, reggaeton,
// afrobeats, metal, synthwave y drill— porque app.js es el último <script>. Las
// entradas idiomáticas escritas después en src/ (reggaeton "dembow", afrobeats
// "bright", metal i-bVI-bVII-bVI…, 2026-05/06) nunca llegaron a sonar: editarlas
// era un no-op silencioso. Eliminado el pisado; manda src/.

// applyAutoComposerHarmony, applyAutoComposerMarkov movidas a src/autocomposer/apply-harmony.js (Fase 1).

// Perfiles de visualizador por género

// applyAutoComposerVisualizer, applyAutoComposerSonify
// movidos a src/autocomposer/apply-viz.js (Fase 1).

// Perfiles de Theremin expandidos por género

// Géneros donde el theremin NO debe sonar (rompe la música)
// applyAutoComposerThereminParams + THEREMIN_*_GENRES migrados a src/autocomposer/apply-theremin-params.js

// applyAutoComposerSawbladeParams + SAWBLADE_INCOMPATIBLE_GENRES migrados a src/autocomposer/apply-sawblade-params.js

// applyAutoComposerReturns, applyAutoComposerReactor, applyAutoComposerArpeggiator,
// applyAutoComposerMasterFx — movidos a src/autocomposer/apply-fx.js (Fase 1).

// Perfiles de Drums (kick/snare tuning) por género

// Mapeo de género a presets de sonido de drums

/**
 * Aplica los presets de sonido de drums específicos del género
 * @param {string} genreKey - Clave del género
 * @param {boolean} smoothTransition - Si es true, aplica gradualmente
 */

// applyAutoComposerDrums, applyAutoComposerVelocity movidas a src/autocomposer/apply-drums-vel.js (Fase 1).

// applyAutoComposerSongImport, applyAutoComposerEvolve, applyAutoComposerMasterEqPresets
// movidas a src/autocomposer/apply-song-eq.js (Fase 1).

// applyAutoComposerMacro, applyAutoComposerVoiceMode, applyAutoComposerSceneTransitions,
// applyAutoComposerCue movidas a src/autocomposer/apply-macro-scene.js (Fase 1).

// applyAutoComposerClipControl movida a src/autocomposer/apply-clip.js (Fase 1).

// Sincroniza la escala preferida del género para que acordes y melodías sean más acordes

// Función para mejorar la melodía y armonía automáticamente
// applyAutoComposerMelodyEnhancement migrado a src/autocomposer/apply-melody-enhancement.js

// applyAutoComposerBassPattern, pickAutoComposerBassRole movidas a src/autocomposer/apply-bass.js (Fase 1).

// buildAutoComposerScaleSteps + getAutoComposerCadenceOffsets + getAutoComposerCadenceRoot migrados a src/autocomposer/scale-cadence.js

// applyAutoComposerBassTurnaround migrado a src/autocomposer/apply-bass-turnaround.js

// Blueprints de hooks con MÚLTIPLES VARIANTES por género para más variación

// Función para seleccionar un blueprint aleatorio del género
// getRandomHookBlueprint ELIMINADA (lote 123): código muerto legacy, 0 callers en todo el repo
// (sin export, sin uso dinámico). La selección de blueprints viva está en src/autocomposer/.

// buildAutoComposerGenreHookNotes + AUTO_COMPOSER_HOOK_RHYTHM_PROFILES + motif/archive helpers + mutateAutoComposerHookMotif migrados a src/autocomposer/hook-helpers.js

// applyAutoComposerGenreHook migrado a src/autocomposer/apply-genre-hook.js

// applyAutoComposerVocalHookLayer + 3 helpers (getVocalPhonemePattern, buildVocalIntentContour, buildVocalProsodyProfile) migrados a src/autocomposer/apply-vocal-hook-layer.js

// applyAutoComposerVocalTimbreShaping migrado a src/autocomposer/apply-vocal-timbre-shaping.js

// applyAutoComposerHookAutomation migrado a src/autocomposer/apply-hook-automation.js

const AUTO_COMPOSER_CHORUS_CADENCE_GENRES = new Set(["rock", "punk", "reggae", "ska", "pop", "reggaeton", "afrobeats", "metal", "synthwave", "drill"]);
window.AUTO_COMPOSER_CHORUS_CADENCE_GENRES = AUTO_COMPOSER_CHORUS_CADENCE_GENRES;

// applyAutoComposerChorusCadence migrado a src/autocomposer/apply-chorus-cadence.js

// applyAutoComposerCounterline migrado a src/autocomposer/apply-counterline.js

// applyAutoComposerLeadThemeLayer + getAutoComposerLeadRepeatStore migrados a src/autocomposer/apply-lead-theme-layer.js

// applyAutoComposerBassRole migrado a src/autocomposer/apply-bass-role.js

// resetAutoComposerDrumFillAccent migrado a src/core/state-resets.js (lote 106)

// getAutoComposerDrumFillVelocityMul migrado a src/autocomposer/autocomposer-genre-getters.js

// applyAutoComposerGenreDrumFill migrado a src/autocomposer/apply-genre-drum-fill.js

// applyAutoComposerReggaeRootsReference migrado a src/autocomposer/apply-reggae-roots-reference.js

// applyAutoComposerSongArrangementHumanize migrado a src/autocomposer/apply-song-arrangement-humanize.js

// Sistema de Mood unificado - aplica los 4 parámetros de mood a múltiples sistemas
// Esta función aplica cambios INMEDIATOS y NOTORIOS cuando el usuario mueve los sliders
// applyAutoComposerMoodImmediate migrado a src/autocomposer/apply-mood-immediate.js

// Versión para el loop del Auto DJ (con algo de aleatoriedad para variación)
// applyAutoComposerMood migrado a src/autocomposer/apply-mood.js

// resetAutoComposerMood y randomizeAutoComposerMood migrados a src/autocomposer/autocomposer-mood-tempo-controls.js (lote 73)

// getAutoComposerGuitarStepPattern migrado a src/autocomposer/autocomposer-genre-getters.js (lote 127).

// getAutoComposerChordModeForGenre migrado a src/autocomposer/autocomposer-genre-getters.js

// applyAutoComposerBandRealism migrado a src/autocomposer/apply-band-realism.js

// getAutoComposerPreferredRealBanks migrado a src/autocomposer/autocomposer-genre-getters.js

// applyAutoComposerInstrumentLayer migrado a src/autocomposer/apply-instrument-layer.js

// getAutoComposerBandFallbackPreset migrado a src/autocomposer/autocomposer-genre-getters.js

// runAutoComposerInstrumentHealthGuard migrado a src/autocomposer/instrument-health-guard.js

// applyAutoComposerExpressiveLayers y releaseAutoComposerExpressiveLayers delegados a src/autodj/expressive-layers.js (duplicados eliminados)

// runAutoComposerExpressiveLifecycles delegado a src/autodj/expressive-layers.js (duplicado eliminado)

// refreshAutoComposerTempoLockReadout migrado a src/autocomposer/autocomposer-mood-tempo-controls.js (lote 73)

// normalizeAutoDjRiffIntensity migrado a src/core/normalizers.js

// getAutoDjRiffIntensityLabel migrado a src/ui/status-labels.js

// cycleAutoDjRiffIntensity migrado a src/ui/autodj-toggles.js (lote 127, junto a su único caller).

// normalizeAutoDjSetAutoMode migrado a src/core/normalizers.js

// normalizeAutoDjGenreFidelity migrado a src/core/normalizers.js

// normalizeRealSamplerBankKey migrado a src/core/normalizers.js

// getAutoDjCurrentPhaseFromSongForm migrado a src/autocomposer/song-form-resolvers.js

const AUTO_DJ_MACRO_PHASE_TEMPLATE = [
  { key: "intro", start: 0, end: 0.12, energy: 0.38, intensity: 0.34, stability: 0.84, hook: 0.42, tempoRps: 0.9 },
  { key: "groove", start: 0.12, end: 0.32, energy: 0.54, intensity: 0.52, stability: 0.76, hook: 0.56, tempoRps: 1.2 },
  { key: "build", start: 0.32, end: 0.5, energy: 0.68, intensity: 0.66, stability: 0.68, hook: 0.64, tempoRps: 1.5 },
  { key: "peak", start: 0.5, end: 0.72, energy: 0.84, intensity: 0.82, stability: 0.56, hook: 0.78, tempoRps: 1.9 },
  { key: "break", start: 0.72, end: 0.82, energy: 0.5, intensity: 0.46, stability: 0.8, hook: 0.5, tempoRps: 1.05 },
  { key: "final", start: 0.82, end: 0.94, energy: 0.9, intensity: 0.88, stability: 0.52, hook: 0.84, tempoRps: 2.1 },
  { key: "outro", start: 0.94, end: 1.01, energy: 0.36, intensity: 0.32, stability: 0.88, hook: 0.38, tempoRps: 0.86 },
];

// ============================================
// SELECCIÓN AUTOMÁTICA DE GÉNERO
// ============================================

/**
 * Selecciona el siguiente género de forma inteligente
 * Prioriza géneros compatibles y evita repeticiones recientes
 */

/**
 * Aplica la transición de género con efectos suaves
 */

// applyAutoComposerMacroStructure migrado a src/autocomposer/apply-macro-structure.js

// AUTO_DJ_MACRO_HARMONY_BY_PHASE: fuente única en src/autodj/macro-structure.js (window.*).
// El PUENTE LÉXICO que había aquí se eliminó migrando al consumidor (macro-harmony-offsets.js)
// a leer window.* explícito.

// cycleAutoComposerSongForm migrado a src/autocomposer/song-form-resolvers.js

// beginAutoComposerTempoRamp y updateAutoComposerTempoRamp migrados a src/autocomposer/autocomposer-mood-tempo-controls.js (lote 73)

// applyAutoComposerTransitionEarCandy migrado a src/autocomposer/apply-transition-ear-candy.js

// triggerAutoComposerDropNow migrado a src/autocomposer/autocomposer-mood-tempo-controls.js (lote 73)

// applyAutoComposerRitualDrift migrado a src/autocomposer/apply-ritual-drift.js

// captureAutoComposerRitualBaseline migrado a src/autocomposer/autocomposer-mood-tempo-controls.js (lote 73)

// debugAutoDj migrado a src/debug/console-tools-autodj.js (Fase 3 — desmontaje)

console.log("%c🎵 Debug Auto DJ disponible: debugAutoDj() o monitorAutoDj()", "color: #ff9800; font-weight: bold;");

// Panel de feedback visual del Auto DJ
let autoDjFeedbackPanelEl = null;
let autoDjFeedbackLastEnergy = 0;
const NOTE_NAMES_FEEDBACK = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// recordAutoDjProfilerSection/finalizeAutoDjProfilerCycle/resetAutoDjProfiler migrados a src/autodj/autodj-profiler-recording.js (lote 77)

// setAutoDjDiagnosticsExpanded, refresh/setLiveControlDiagnosticsExpanded,
// refresh/setInstrumentDiagnosticsExpanded migrados a src/ui/diagnostics-panel-toggle.js (lote 79)

// normalizeAutoDjSimpleBars migrado a src/core/normalizers.js

// normalizeAutoDjSimpleTemplate migrado a src/core/normalizers.js

// getAutoDjSimpleTemplateInputValue migrado a src/autodj/autodj-helpers.js

// handleAutoDjModeToggleClick (+ su let autoDjModeToggleEventStamp) migrado a src/autodj/autodj-header-controls.js (lote 80)

// formatAutoDjGenreLabel migrado a src/core/formatters.js

// cloneAutoDjGenreSource migrado a src/autodj/autodj-helpers.js

// addAutoDjGenre: lo provee src/autodj/add-genre.js (acepta options.notify). El wrapper
// que vivía aquí se PISABA a sí mismo (window.addAutoDjGenre llamaba a addAutoDjGenre →
// la propia global) → recursión infinita (Maximum call stack). Eliminado; los callers
// pasan {notify:true} en options directamente. Ver AUDITORIA-MONOLITO-app-js.md.

// parsePromptToAutoDj migrado a src/autodj/parse-prompt.js

// applyAutoDjSimpleRecipe migrado a src/autodj/simple-recipe.js

/**
 * Genera una canción completa con estructura automática basada en el género.
 * Aplica el plan de arreglo del género (intro, verse, chorus, drop, outro, etc.)
 * y configura el Auto DJ para reproducir una canción armónica completa.
 */

// buildAutoDjSimplePromptForAi migrado a src/autodj/autodj-helpers.js

// refreshAutoDjMaintenanceBadge/pulseAutoDjMaintenanceBadge migrados a src/autodj/autodj-maintenance-badge.js (lote 78)

// refreshAutoComposerControlsNow migrado a src/autocomposer/refresh-controls.js

// refreshAutoComposerControls (wrapper rAF) migrado a src/autocomposer/refresh-controls.js (lote 75)

// captureAutoDjModeSlot migrado a src/autodj/build-mode-snapshot.js (lote 123, junto a su pareja).

// applyRecommendedPerformanceForAutoDj/restorePerformanceAfterAutoDj
// migrados a src/core/performance-monitor-helpers.js (lote 56)

// Lista de géneros disponibles para selección aleatoria
const AUTO_COMPOSER_RANDOM_GENRES = [
  "house", "techno", "trance", "drumandbass", "dubstep", "trap",
  "lofi", "ambient", "dark", "synthwave", "industrial", "hardtechno",
  "psytrance", "breakbeat", "minimal", "deephouse", "acid", "rock", "pop",
  // Géneros de banda/mundo/melódicos que faltaban en la rotación Auto (por eso
  // jazz/blues/etc. "no aparecían"). Todos seleccionables y soportados.
  "jazz", "blues", "funk", "reggae", "ska", "metal", "punk", "arabic", "hiphop",
  // DESTACADOS DEL HUB QUE EL SORTEO NO PODÍA DAR (2026-09-04): la portada del modo
  // sencillo (src/ui/simple-mode.js) destaca 13 estilos, pero de esos sólo 6 estaban
  // aquí — así que pulsar el Play grande sobre "Aleatorio" tenía PROHIBIDO devolver
  // flamenco, celta o salsa, tres de las identidades más trabajadas del motor y
  // anunciadas en la primera pantalla. Medido: se ofrecían 13 y el sorteo alcanzaba 6.
  // Invariante que se restablece: TODO destacado de la portada es sorteable.
  // El guardián scripts/validate/portada-vs-sorteo.js lo verifica.
  "orbita", "sueno", "chillout", "celtic", "balkan", "salsa", "flamenco",
  // Reselección de la portada 2026-09-07 (los más pulidos según fichas y oído).
  "goa", "afrobeats", "cinematic", "orchestral", "nativeamerican"
];

// resolveAutoComposerGenre migrado a src/autocomposer/song-form-resolvers.js

// ============================================
// TRANSICIONES PROGRESIVAS PARA AUTO DJ
// ============================================

/**
 * Realiza un fade-in progresivo del volumen master
 * @param {number} durationMs - Duración del fade en ms (default 2000)
 * @param {number} startLevel - Nivel inicial (default 0.15)
 */
// performAutoDjFadeIn/performAutoDjFadeOut migrados a src/autodj/master-fades.js (lote 105)

/**
 * Introduce los tracks de forma escalonada (no todos a la vez)
 * @param {string[]} tracks - Lista de tracks a introducir
 * @param {number} delayBetweenMs - Delay entre cada track (default 500ms)
 */
let autoDjStaggeredIntroTimers = [];

/**
 * Transición suave entre géneros con crossfade de parámetros
 * @param {string} newGenre - Nuevo género
 * @param {number} transitionBars - Compases para la transición (default 4)
 */

// setAutoComposerEnabled migrado a src/autocomposer/set-enabled.js

// refreshAutoDjHeaderButton migrado a src/autodj/autodj-header-controls.js (lote 80)

// computeAutoDjCyclePhasePolicy migrado a src/core/perf-state-helpers.js

// runAutoDjCreativeLayer migrado a src/autodj/creative-layer.js

// NOTA: getAutoDjProfessionalRuntimePolicy está definida más abajo (evitar duplicación)

// runAutoComposerBar migrado a src/autocomposer/run-bar.js

// resetPatterns migrado a src/core/state-resets.js (lote 106)

// midiToFrequency: FUENTE ÚNICA en src/core/audio-utils.js (se expone como global
// window.midiToFrequency con la MISMA cadena de fallbacks que tenía aquí). Antes app.js
// la redefinía y la pisaba por ser el último script; unificado en lote 107.

// getChordIntervals: FUENTE ÚNICA en src/config/chord-modes.js (tabla rica con
// aliases y ~30 calidades). Antes app.js la redefinía con una tabla corta que
// devolvía [0] para cualquier modo no listado y PISABA la versión rica vía window
// (guitar-voicing-sampler caía a la pobre). Unificado 2026-06-17: power5/octave
// añadidos a CHORD_MODES y esta copia eliminada.
// Nota de comportamiento: la antigua 'power' de app.js doblaba la octava ([0,7,12]);
// la canónica es [0,7] (power chord puro, consistente con todo el autocomposer).

// getArpStepDuration / isArpEnabled / getRootNoteSet migrados a src/core/arp-root-helpers.js

// getActivePianoKeymap migrado a src/core/misc-helpers.js

// getPianoMappedEntryFromKey migrado a src/core/misc-helpers.js

// getPianoLabelForSemitone migrado a src/core/misc-helpers.js

// noteIdFromMidi migrado a src/core/misc-helpers.js
// refreshInstrumentLatchButton/highlightPianoKey migrados a
// src/ui/instrument-keyboard-helpers.js (lote 103)

let instrumentCompactMicText = "Sampler de micro: sin muestra cargada.";
let instrumentCompactMicError = false;
let instrumentCompactSongText = "Canción: sin archivo.";
let instrumentCompactSongError = false;
// compactStatusText migrado a src/core/formatters.js

// run/scheduleResponsiveUiRefresh (+ su estado timer/rAF) migrados a
// src/ui/responsive-ui-refresh.js (lote 101)

// ============================================
// TOAST NOTIFICATION SYSTEM
// ============================================
// MODULARIZADO: Funcionalidad movida a src/ui/toast-system.js
// Exports disponibles en window:
//   ensureToastStack, showToast

// setThrottledStatusText migrado a src/ui/ui-control-helpers.js (lote 43)
// loadWorkspaceToolsDockWidth/saveWorkspaceToolsDockWidth/applyWorkspaceToolsDockWidth
// migrados a src/ui/workspace-helpers.js (lote 43)
// (consts statusThrottle*/let workspaceToolsDockWidth permanecen en app.js)

/**
 * Inicializa el sistema de secciones colapsables en el panel de herramientas.
 * Reduce la carga cognitiva permitiendo colapsar secciones menos usadas.
 */

// updateInstrumentMicStatus migrado a src/instruments/instrument-mic-controls.js
// refreshInstrumentMicButtons migrado a src/instruments/instrument-mic-controls.js

// clearInstrumentSampleMap migrado a src/instruments/sample-bank-ops.js (lote 119).

// DELEGADO: Usa InstrumentEngine del módulo
// isReleaseSampleFilename migrado a src/core/track-predicates.js

// parseMidiRangeFromSampleFilename migrado a src/instruments/sample-processing-utils.js (lote 102)

// mapWithConcurrency migrado a src/instruments/sample-processing-utils.js (lote 102)

// importInstrumentMultisampleFromFiles migrado a src/instruments/instrument-import-record-controls.js

// clearInstrumentMicSample migrado a src/instruments/instrument-mic-controls.js

// decodeInstrumentMicBlob migrado a src/instruments/instrument-import-record-controls.js

// isSecureMediaContext migrado a src/core/misc-helpers.js
// hasGetUserMediaSupport/getUserMediaCompat/getInstrumentMicAccessErrorMessage migrados
// a src/instruments/mic-getusermedia.js (lote 100)

// stopInstrumentMicStreamTracks migrado a src/instruments/instrument-mic-controls.js

// startInstrumentMicRecording migrado a src/instruments/instrument-import-record-controls.js

// importInstrumentSampleFromFile migrado a src/instruments/instrument-import-record-controls.js

// exportInstrumentSampleTake migrado a src/instruments/instrument-mic-controls.js

// updateSongImportStatus migrado a src/ui/song-import-controls.js (lote 69)

// formatSongSeconds migrado a src/core/formatters.js

// getSongSegmentTimes migrado a src/core/state-getters.js

// updateSongSegmentLabel/updateSongVolumeLabel migrados a src/ui/song-import-controls.js (lote 61)

// setSongVolume migrado a src/ui/song-import-controls.js (lote 46)

// updateEqLabel migrado a src/ui/mixer-channel-status.js (lote 83)

// applyImportedSongEqValues migrado a src/ui/song-import-controls.js (lote 69)
// clearImportedSongFilters migrado a src/ui/song-import-controls.js (lote 69)

// setSongEqLow/setSongEqMid/setSongEqHigh migrados a src/ui/song-import-controls.js (lote 46)

// updateSongSynthButtonLabel migrado a src/ui/song-import-controls.js (lote 61)

// setSongSynthEnabled/setSongSynthType/setSongSynthDetune/setSongSynthLevel/setSongSynthRoot
// migrados a src/ui/song-import-controls.js (lote 46)

// updateSongPlaybackRateLabel migrado a src/ui/song-import-controls.js (lote 61)

// setSongPlaybackRate migrado a src/ui/song-import-controls.js (lote 46)

// updateSongFadeLabel migrado a src/ui/song-import-controls.js (lote 61)

// setSongFadeAmount migrado a src/ui/song-import-controls.js (lote 46)

// importSongFromFile migrado a src/ui/song-import-controls.js

// nextDeterministicNoise migrado a src/core/audio-math.js

// getSamplerBankSeed migrado a src/core/track-predicates.js

// Recorte de RAM (quality-neutral): el motor de instrumento solo reproduce ventanas
// cortas (<=1.2s) de cada sample, así que conservar samples de 30-89s en memoria
// (guitar-spanish llegaba a ~160MB con notas de 76s) sólo infla el heap y provoca
// pausas largas de GC -> cortes/chisporroteos del audio. Recortamos cada buffer
// decodificado a un máximo razonable sin afectar lo que realmente suena.
// trimDecodedSampleBuffer (+ const MAX_REAL_SAMPLE_SECONDS, exclusiva) migrado a
// src/instruments/sample-processing-utils.js (lote 102)

// SEMÁFORO GLOBAL DE DECODE (fix chisporroteo crónico): limitar el decode POR BANCO no
// basta — al rotar de género se cargan VARIOS bancos a la vez (lead+bass+perc+reroll),
// cada uno con su concurrencia → se llegó a medir 16 decodeAudioData simultáneos
// saturando los workers de audio del navegador = underruns ("chisporrotea y se para").
// Este semáforo limita el TOTAL global de decodes en vuelo, sea cual sea el banco.
// Durante el playback baja a 3 (deja respirar al audio); parado sube (carga rápida).
let _globalDecodeInFlight = 0;
const _globalDecodeWaiters = [];
function _globalDecodeLimit() {
  // El móvil real llega DISFRAZADO de escritorio (IS_MOBILE_DEVICE===false por el shim
  // del deploy) → antes daba 3/12 en vez de 2/6 y solapaba decodes que hambreaban el
  // audio (petardeo al subir bass-electric). Alinear con el mismo criterio real-mobile
  // que los caps por-banco (sampler-bank-loading.js): __NGM_REAL_MOBILE manda.
  const esMovilRealParaDecode = window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE;
  if (state.playing) {
    if (Number.isFinite(Number(window.DECODE_CONCURRENCY_PLAYING))) return Number(window.DECODE_CONCURRENCY_PLAYING);
    // ARRANQUE LIMPIO (2026-10-17, PLAN-DIEZ F1.6; oído: «pop suena sucio el primer rato… la 2.ª canción sin recargar
    // suena limpia»). Medido en headless: ticks tarde 0 y bloqueos ≤130 ms bajo un horizonte de 300 ms, así que no es
    // el hilo principal; es el mismo mecanismo del «chisporroteo» de arriba —los decodes de TODOS los bancos del
    // género bajando a la vez hambrean al hilo de audio—, y la primera canción es justo cuando más bancos bajan. En
    // los 20 s que siguen al play o a un cambio de género se decodifica de UNO en uno; después, lo de siempre.
    // Knob: ARRANQUE_LIMPIO = false → 3 (2 en móvil) desde el primer segundo.
    const ahoraMs = performance.now();
    const desdeElPlayMs = ahoraMs - (Number(state.playbackStartedAtMs) || -Infinity);
    const desdeElGeneroMs = ahoraMs - (Number(autoComposerGenreLastChangeAtMs) || -Infinity);
    if (window.ARRANQUE_LIMPIO !== false && Math.min(desdeElPlayMs, desdeElGeneroMs) < 20000) return 1;
    return esMovilRealParaDecode ? 2 : 3;
  }
  return esMovilRealParaDecode ? 6 : 12;
}
// acquireDecodeSlot y releaseDecodeSlot migrados a src/instruments/sample-bank-ops.js (lote 119).
// El estado del semáforo (_globalDecodeInFlight/_globalDecodeWaiters/_globalDecodeLimit) se queda
// arriba, accedido/reasignado desde src/ vía el global lexical scope.

/**
 * Obtiene el sample map de un banco cacheado.
 * @param {string} bankKey - Clave del banco a obtener
 * @returns {Array|null} - El sampleMap o null si no está cacheado
 */
// getCachedBankSampleMap migrado a src/audio/bank-cache-getters.js

/**
 * Obtiene el rootMidi de un banco cacheado.
 * @param {string} bankKey - Clave del banco
 * @returns {number} - El rootMidi del banco o 60 por defecto
 */
// getCachedBankRootMidi migrado a src/audio/bank-cache-getters.js

/**
 * Obtiene el grain (textura/brillo) de un banco cacheado. Necesario para que el
 * disparo de muestras de una pista use el grain de SU banco y no el de
 * state.instrumentSampleGrain (global), que flapea cuando otro sistema comitea
 * otro banco al slot global → "el sax/bajo pierde brillo y sube/baja".
 * @param {string} bankKey
 * @returns {number|null} grain del banco, o null si no está cacheado
 */
// getCachedBankGrain migrado a src/audio/bank-cache-getters.js (export incluido)

/**
 * Verifica si un banco está cacheado.
 * @param {string} bankKey - Clave del banco
 * @returns {boolean}
 */
// isBankCached migrado a src/instruments/bank-preload.js (lote 126).

/**
 * Selecciona la zona más cercana de un banco específico (cacheado o actual).
 * @param {number} midi - Nota MIDI objetivo
 * @param {string} bankKey - Banco a usar (opcional, usa el actual si no se especifica)
 * @returns {Object|null} - La zona más cercana o null
 */

/**
 * Precarga múltiples bancos de instrumentos en paralelo para el Auto DJ.
 * @param {string[]} bankKeys - Lista de bancos a cargar
 * @returns {Promise<void>}
 */
let _preloadBanksGeneration = 0;
// La generación de precarga avanza UNA vez por CAMBIO DE GÉNERO (lo llama
// GenreTransition.request), no por tanda: un mismo género lanza varias tandas
// (percusión + oud + accordion...) que deben convivir; solo el SIGUIENTE género
// debe cancelar las pendientes. Antes cada tanda invalidaba a las demás y la
// precarga del propio género se cancelaba a sí misma ("quedaban N bancos").
// bumpInstrumentBankPreloadGeneration y preloadInstrumentBanks migrados a
// src/instruments/bank-preload.js (lote 126). El estado (_preloadBanksGeneration,
// loadedRealInstrumentBanks) se queda arriba, accedido/reasignado vía el global lexical scope.
// loadRealInstrumentSamplerBank vive ahora en src/instruments/sampler-bank-loading.js.

// startInstrumentVoice migrado a src/instruments/start-instrument-voice.js

// startInstrumentRef/stopInstrumentRef/stopAllInstrumentVoices/playArpTransient/
// stopArpTimer/clearInstrumentHoldState migrados a src/instruments/instrument-voice-refs.js
// (lote 110). El estado compartido (Maps instrumentActiveNoteRefs/activeInstrumentVoices/
// instrumentRootNotes/instrumentHeldRoots; let instrumentArpTimerId) PERMANECE aquí y lo
// leen/mutan las funciones migradas vía el entorno léxico global compartido.

// Lista de presets de instrumento válidos
// "dark-chord" (2026-08-15): el acorde corto con cola larga del techno actual. Si un preset
// no está en esta lista, applyPreset lo RECHAZA y cae a "lead" con un warn — o sea que
// crearlo en get-config.js no basta para que suene. Es la misma trampa que las claves de
// progresión que no están en el <select>: declarar no es sonar.
// MOTORES NUEVOS (2026-09-09, plan de síntesis): los presets de FM, voz por formantes,
// wavetable y cuerda física se sirven desde su módulo (FmOperadores.PRESETS, etc.) y
// getInstrumentConfig los consulta, pero ESTA lista es la que decide qué id es un preset
// válido: sin estar aquí, un género que los pida cae al fallback (check:instruments los marca
// como id crudo). El guardián la lee de UNA línea: no partirla.
// orbita-bleep/baliza/modem (12-07): las voces del cómputo de Órbita (11-02) tenían su preset en get-config.js pero no
// estaban aquí, y el resolvedor las mandaba al «lead» genérico: los pitidos de nave nunca llegaron a sonar con su sonido.
const VALID_INSTRUMENT_PRESETS = ["bajo-outrun", "lead", "pluck", "pad", "sub", "supersaw", "acid", "reese", "fm", "distorted", "industrial-stab", "industrial-drone", "electro-arp", "dark-chord", "bass-mid", "cama", "mizmar", "zurna", "tin-whistle", "banjo", "bell", "darkpad", "infernalbass", "organ", "flute", "guitar", "guitar-electric-synth", "guitar-spanish-synth", "piano-grand", "cello", "violin", "mic-sample", "orbita-glass", "orbita-shimmer", "orbita-pulse", "orbita-bleep", "orbita-baliza", "orbita-modem", "orbita-bloop", "hoover", "fm-epiano", "fm-bass-lately", "fm-bell", "fm-brass-80s", "fm-metal", "fm-metal-pleno", "fm-marimba", "voz-ah", "voz-ooh", "voz-ee", "voz-coro", "silbido", "wt-growl", "wt-pluck", "wt-pad-vocal", "wt-lead", "wt-metal", "wt-pad-oscuro", "wt-pad-pulso", "fm-golpe-oscuro", "cuerda-sitar", "cuerda-tanpura-voz", "cuerda-oud", "cuerda-koto", "cuerda-clave", "cuerda-nylon", "cuerda-pedal-steel", "wt-stab-synthwave", "wt-stab-digital", "hard-electro-stab", "acid-stab", "fm-tubo", "voz-golpe", "lead-sync", "blip-minimal", "cuerdas-de-maquina", "wt-pad-campana", "wt-bajo-garage", "bajo-sh101"];

// resolveRealInstrumentPresetKeyStrict migrado a src/autocomposer/song-form-resolvers.js

// Función para aplicar preset de instrumento (usada por AI Chat y otros sistemas)

// normalizeShortcutKey, eventToShortcutSpec migrados a src/ui/shortcut-event-helpers.js

// saveShortcutBindings migrado a src/ui/shortcut-guide-helpers.js

// saveShortcutStrictMode, loadShortcutStrictMode, saveShortcutStrictAutofix, loadShortcutStrictAutofix migrados a src/ui/shortcut-guide-helpers.js

// resolveShortcutCommand migrado a src/ui/shortcut-guide-helpers.js

// updateShortcutStatus migrado a src/ui/shortcut-guide-helpers.js (lote 84)

// getShortcutCommandLabel migrado a src/core/config-getters.js

// hasShortcutConflicts migrado a src/ui/shortcut-guide-helpers.js

// refreshShortcutConflictHint migrado a src/ui/shortcut-guide-helpers.js (lote 84)

// refreshShortcutResolveButtons migrado a src/ui/shortcut-guide-helpers.js (lote 128).

// exportControlProfilesPack migrado a src/ui/shortcut-guide-helpers.js (lote 133).

// attachKeyboardShortcuts migrado a src/ui/attach-keyboard-shortcuts.js

// attachMasterControls migrado a src/ui/attach-master-controls.js

createStepGrid();
attachMasterControls();
initLiveWindowSync();
refreshPresetSelect();

// =====================================================
// THEREMIN VIRTUAL
// =====================================================
var thereminState = {
  active: false,
  oscillator: null,
  filterNode: null,
  vibratoOsc: null,
  vibratoGain: null,
  gainNode: null,
  currentFreq: 220,
  currentVol: 0,
  webcamActive: false,
  videoElement: null,
  webcamFacingMode: "user",
  webcamPermissionState: "unknown",
  scale: "chromatic",
  rangeOctaves: 2,
  baseMidi: 48,
  quantize: true,
  oscillatorType: "sine",
  glideTime: 0.02,
  vibratoRate: 5.2,
  vibratoDepthCents: 16,
  outputLevel: 0.35, // Reducido para mejor balance con drums (era 0.5)
  edgeInfinite: false,
  lastNormX: 0.5,
  lastNormY: 0.5,
  lastDrawSignature: "",
  staticLayerCanvas: null,
  staticLayerSignature: "",
  lastFreqReadout: "",
  lastVolReadout: "",
};

var sawBladeState = {
  active: false,
  mode: "bow",
  noiseSource: null,
  frictionFilter: null,
  noiseColorFilter: null,
  exciterGain: null,
  resonators: [],
  resonatorGains: [],
  toneOsc: null,
  toneGain: null,
  outputGain: null,
  vibratoOsc: null,
  vibratoGain: null,
  currentFreq: 220,
  currentPressure: 0,
  rangeOctaves: 3,
  baseMidi: 40,
  brightness: 0.58,
  metal: 0.95,
  vibratoRate: 4.8,
  vibratoDepthCents: 14,
  outputLevel: 0.38, // Reducido para mejor balance con drums (era 0.52)
  malletSensitivity: 1,
  malletRollHits: 1,
  malletHardness: 0.6,
  malletPreset: "wood",
  pitchEl: null,
  pressureEl: null,
  lastAppliedNodes: null,
  pointerDown: false,
  lastStrikeAt: -1,
  autoPausedSonify: false,
  edgeInfinite: false,
  lastNormX: 0.5,
  lastNormY: 0.42,
  lastDrawSignature: "",
  staticLayerCanvas: null,
  staticLayerSignature: "",
};

const THEREMIN_CANVAS_MAX_DPR = IS_MOBILE_DEVICE ? 1.25 : 1.5;
const SAWBLADE_CANVAS_MAX_DPR = IS_MOBILE_DEVICE ? 1.25 : 1.5;

const sawBladeNoiseBufferCache = new Map();

const THEREMIN_SCALES = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
  arabic: [0, 1, 4, 5, 7, 8, 11],
  // Fusionadas desde la copia del theremin-subsystem (auditoría 2026-07-08): el
  // AutoDJ podía elegirlas pero la rejilla (draw-theremin-static-layer) leía ESTA
  // tabla y caía a minor → la rejilla no coincidía con la escala sonante.
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

const SAW_MALLET_PRESETS = {
  soft: { sensitivity: 0.82, roll: 2, hardness: 0.24 },
  wood: { sensitivity: 1.0, roll: 1, hardness: 0.6 },
  metal: { sensitivity: 1.26, roll: 3, hardness: 0.9 },
};

// createSawBladeNoiseBuffer/getSawBladeNoiseBuffer/updateSawBladeReadout/
// refreshSawBladeMalletPresetSelect/refreshSawBladeInfiniteButton
// migrados a src/ui/sawblade-ui-helpers.js (lote 44)
// (const sawBladeNoiseBufferCache / var sawBladeState permanecen en app.js)

// midiToFrequency ya está definida globalmente (línea ~15059)

// === DESACTIVAR TOOLTIPS NATIVOS DURANTE REPRODUCCIÓN ===
// savedTooltipElements/savedTooltipTitles migrados a src/ui/restore-native-tooltips.js
// (eran consts globales de app.js que ese módulo leía por referencia bare frágil → TDZ
// "savedTooltipTitles is not defined" si el módulo corría antes; ahora son suyos).

// disableNativeTooltips migrado a src/ui/restore-native-tooltips.js (lote 42)

// clamp() ahora viene de src/core/utils.js (window.clamp)
// lerp() ahora viene de src/core/utils.js (window.lerp)

// === SISTEMA ANTI-SATURACIÓN ===
// Límites máximos seguros para evitar saturación
const AUTO_DJ_SAFE_LIMITS = {
  drive: 0.55,         // Drive máximo seguro
  fuzz: 0.35,          // Fuzz máximo seguro
  masterComp: 0.72,    // Compresión máxima segura
  sidechain: 0.75,     // Sidechain máximo seguro
  busDrums: 1.2,       // Bus drums máximo (aumentado para más presencia)
  busMusic: 1.0,       // Bus music máximo
  returnReverb: 0.55,  // Reverb return máximo
  returnDelay: 0.45,   // Delay return máximo
  kickBoom: 0.75,      // Kick boom máximo
  eqBoost: 4,          // EQ boost máximo en dB
  channelVol: 0.92,    // Volumen de canal máximo (aumentado)
  masterCeiling: 0.92, // Ceiling mínimo (headroom)
};
window.AUTO_DJ_SAFE_LIMITS = AUTO_DJ_SAFE_LIMITS;

// applyAutoComposerGainStaging delegado a src/autodj/gain-staging.js (duplicado eliminado)

// getAutoComposerGainReductionFactor delegado a src/autodj/gain-staging.js (duplicado eliminado)

// flushQueuedUiDispatchEvents/queueUiElementEvent/setRangeValueWithInput/nudgeRangeValueWithInput
// migrados a src/ui/ui-control-helpers.js (lote 42)
// (las consts queuedUiDispatchEvents/queuedUiDispatchRaf permanecen aquí, líneas ~1563-1564)

function setVisualStressGuardEnabled(enabled, options = {}) {
  const { save = true } = options;
  visualStressGuardEnabled = Boolean(enabled);
  if (!visualStressGuardEnabled) {
    visualStressStrikeCount = 0;
    visualStressReleaseCount = 0;
    applyVisualStressProtection(false);
  }
  refreshWorkspaceButtons();
  if (save) saveWorkspaceUiState();
}

// setRiskRecoveryAutoSnapshotEnabled migrado a src/ui/workspace-runtime-toggles.js (lote 85)

// setLongSessionModeEnabled migrado a src/ui/workspace-runtime-toggles.js (lote 85)

function runAudioStabilityMaintenanceGuarded(options = {}) {
  const aggressive = Boolean(options?.aggressive);
  const force = Boolean(options?.force);
  const nowMs = Date.now();
  const cooldownMs = aggressive ? AUDIO_STABILITY_AGGRESSIVE_COOLDOWN_MS : AUDIO_STABILITY_SOFT_COOLDOWN_MS;
  if (!force) {
    const sinceLastMs = nowMs - Number(lastAudioStabilityRunAtMs || 0);
    if (sinceLastMs < cooldownMs && (!aggressive || lastAudioStabilityRunWasAggressive)) return 0;
  }
  lastAudioStabilityRunAtMs = nowMs;
  lastAudioStabilityRunWasAggressive = aggressive;
  return runAudioStabilityMaintenance({ aggressive });
}

// resizeCanvasToDisplaySize migrado a src/ui/resize-canvas-to-display.js (lote 104)

// quantizeToScaleTheremin migrado a src/ui/theremin-webcam-helpers.js (lote 70)

// updateThereminWebcamStatus migrado a src/ui/theremin-webcam-helpers.js (lote 70)

// refreshThereminWebcamPermissionState migrado a src/ui/theremin-webcam-helpers.js (lote 129).

// requestThereminWebcamStream migrado a src/ui/theremin-webcam-helpers.js

// refreshThereminInfiniteButton migrado a src/ui/theremin-webcam-helpers.js (lote 70)

// attachThereminControls migrado a src/ui/theremin-controls-attach.js

// attachSawBladeControls migrado a src/ui/sawblade-controls-attach.js

// Estado avanzado de tracking por webcam
const webcamTrackingState = {
  mode: "skin", // "brightness", "skin", "color", "motion"
  targetColor: { r: 255, g: 100, b: 100 }, // Color objetivo para modo "color"
  smoothingFactor: 0.5, // Suavizado del movimiento (0-1, mayor = más reactivo)
  lastX: 0.5,
  lastY: 0.5,
  velocityX: 0, // Velocidad para predicción
  velocityY: 0,
  backgroundFrame: null, // Para detección de movimiento
  sensitivity: 85, // Sensibilidad de detección (mayor = más sensible)
  deadZone: 0.005, // Zona muerta reducida
  showPreview: true, // Mostrar preview de webcam en el canvas
  handDetected: false,
  minDetectionArea: 10, // Referencia base para escaneo 2x2
  maxDetectionArea: 10000, // Referencia base para escaneo 2x2
  adaptiveSensitivity: true, // Ajuste automático de sensibilidad
  lastDetectionStrength: 0,
  lostFrames: 0, // Frames sin detección
  historyX: [], // Historial para suavizado
  historyY: [],
  historySize: IS_MOBILE_DEVICE ? 2 : 4, // Menos historial en móvil
  processEveryNFrames: IS_MOBILE_DEVICE ? 4 : 2, // Procesar menos frames en móvil
  scanStep: IS_MOBILE_DEVICE ? 4 : 2, // Escaneo más disperso en móvil
  frameCounter: 0,
  previewDrawStride: IS_MOBILE_DEVICE ? 4 : 2, // Preview más ligero en móvil
  perfLabelCache: "",
  rafId: null, // ID del requestAnimationFrame para poder cancelarlo
};

// getWebcamPreviewModeLabel, getWebcamCpuModeLabel migrados a src/ui/theremin-webcam-helpers.js

// refreshWebcamPerfModeLabel migrado a src/ui/theremin-webcam-helpers.js (lote 70)

// startWebcamTracking migrado a src/ui/webcam-tracking.js

// Reanudar webcam tracking cuando la pestaña vuelve a ser visible
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && thereminState.webcamActive && !webcamTrackingState.rafId) {
    // FIX: antes se programaba un 'detectHandResume' que era un no-op (solo ponía
    // rafId = null) y nunca reanudaba el loop, dejando el tracking del theremin
    // congelado para siempre tras el primer cambio de pestaña. Reiniciar el loop
    // real volviendo a llamar a startWebcamTracking (recrea canvas y detectHand).
    if (typeof startWebcamTracking === "function") {
      startWebcamTracking();
    }
  }
});

// =====================================================
// VISUALIZADOR DE AUDIO
// =====================================================
var visualizerState = {
  analyser: null,
  mode: "waveform",
  smoothing: 0.8,
  quality: IS_MOBILE_DEVICE ? "low" : "medium", // medium en desktop para evitar coste excesivo por defecto
  color: "#2af7b2",
  fxStyle: IS_MOBILE_DEVICE ? "solid" : "neon", // Sin glow en móvil
  glow: IS_MOBILE_DEVICE ? 0 : 7, // reducir glow inicial en desktop
  trails: IS_MOBILE_DEVICE ? 0.05 : 0.22,
  particleCount: IS_MOBILE_DEVICE ? 4 : 28,
  bgMix: 0.46,
  mediaFit: "cover",
  mediaZoom: 1,
  mediaPanX: 0,
  mediaPanY: 0,
  bgImage: null,
  bgVideo: null,
  videoSpeed: 1,
  videoTrimStart: 0,
  videoTrimEnd: 1,
  videoLoopHandler: null,
  embedUrl: "",
  embedType: "none",
  mediaImageUrl: "",
  mediaVideoUrl: "",
  particles: [],
  animationId: null,
  targetFps: IS_MOBILE_DEVICE ? 15 : 30,
  frameMs: IS_MOBILE_DEVICE ? (1000 / 15) : (1000 / 30),
  lastFrameAt: 0,
  running: false,
  paused: IS_MOBILE_DEVICE,
  isDocumentHidden: false,
  embedLoadTimer: null,
  visibilityBound: false,
  needsResize: true,
  resizeBound: false,
  resizeObserver: null,
  // Buffers pre-alocados para análisis FFT (evita GC)
  timeData: null,
  frequencyData: null,
  bufferLength: 0,
};

const VISUALIZER_PRESETS = {
  cinematic: { mode: "spectrum", fxStyle: "neon", color: "#66e3ff", glow: 12, trails: 0.42, particleCount: 28, bgMix: 0.7, smoothing: 0.86 },
  club: { mode: "bars", fxStyle: "mirror", color: "#2af7b2", glow: 9, trails: 0.18, particleCount: 36, bgMix: 0.3, smoothing: 0.74 },
  psy: { mode: "circle", fxStyle: "kaleido", color: "#ff7fda", glow: 14, trails: 0.46, particleCount: 42, bgMix: 0.52, smoothing: 0.82 },
};

// Cluster de controles de media del visualizador (releaseVisualizerMediaUrl,
// clearVisualizerEmbedUrl, refreshVisualizerEmbedLayerOpacity, updateVisualizerEmbedStatus,
// setVisualizerImageFile, set/updateVisualizerMediaZoom/PanX/PanY,
// set/updateVisualizerVideoSpeed/TrimStart/TrimEnd/TrimLabels, stopVisualizerLoop)
// migrado a src/visualizer/visualizer-media-controls.js (lote 50)
// (var visualizerState permanece en app.js)

// attachVisualizerControls migrado a src/ui/attach-visualizer-controls.js

// =====================================================
// GENERADOR MARKOV
// =====================================================
var markovState = {
  chains: {},
  order: 2,
  temperature: 1,
  targetDensity: 0.42,
  similarity: 0.35,
  preserveAnchors: true,
  trained: false,
  paused: false,
};

const MARKOV_ANCHORS = {
  kick: [0, 4, 8, 12],
  snare: [4, 12],
  clap: [4, 12],
  hihat: [2, 6, 10, 14],
};

// patternDensity, patternSimilarity, blendPatternBySimilarity migrados a src/core/pattern-utils.js

// applyMarkovAnchors migrado a src/core/markov-pattern-helpers.js (lote 48)

// scoreMarkovPattern migrado a src/core/pattern-utils.js

// generateMarkovPattern/mutateWithMarkov/updateMarkovStatus/refreshMarkovPauseButton/
// setMarkovPaused migrados a src/core/markov-pattern-helpers.js (lote 48)
// (var markovState / const MARKOV_ANCHORS permanecen en app.js)

// markovPatternChanged migrado a src/core/pattern-utils.js

// attachMarkovControls migrado a src/ui/attach-markov-controls.js

// applyPendingModuleSnapshot migrado a src/persistence/apply-pending-module-snapshot.js

// ============================================================================
// SISTEMAS LEGACY - Extraídos a src/subsystems/legacy-systems-subsystem.js
// ============================================================================
// - SISTEMA 1: MIDI Completo (MIDISystem)
// - SISTEMA 2: Reverb Freeverb (FreeverbReverb)
// - SISTEMA 7: Metering Profesional (ProfessionalMeter)
// - SISTEMA 8: Multiband Compressor
// - SISTEMA 9: Transient Shaper
// - SISTEMA 10: Export Profesional (ProExporter)
// - SISTEMA 11: MIDI Profesional (ProMIDI)
// - SISTEMA 3: Undo/Redo Legacy (UndoSystem)
// - initNewSystems, attachFreeverbControls, attachMIDIPanelControls
// - attachAutomationPanelControls, runNewSystemsPerStep, hookUndoOnPatternChange
// ============================================================================

// Inicializar nuevas secciones
attachThereminControls();
attachSawBladeControls();
attachVisualizerControls();
attachMarkovControls();
initNewSystems(); // MIDI, Undo/Redo, Harmony, Automation, AI Agents
moduleStatesReady = true;
applyPendingModuleSnapshot();

// Exportar API para MCP Server
window.neonGridAPI = {
  // Estado
  state,
  // Transporte
  start,
  stop,
  exportSequenceWav,
  // Estilos
  applyStylePreset,
  STYLE_PRESETS,
  // Patrones
  mutatePatterns,
  fillPatterns,
  resetPatterns,
  randomizeTrackPattern,
  clearTrackPattern,
  createStepGrid,
  // Sonidos de Percusión
  setDrumPreset,
  setDrumParam,
  getDrumSounds,
  randomizeDrumSounds,
  DRUM_PRESETS,
  DRUM_PRESET_PARAMS,
  // Master FX
  setDrive,
  setMasterFuzz,
  applyReactor,
  // Instrumento
  startInstrumentVoice,
  stopInstrumentVoice,
  stopAllInstrumentVoices,
  syncHeldInstrumentRoots,
  setInstrumentDistort,
  setInstrumentFold,
  setInstrumentCrush,
  setInstrumentRing,
  setInstrumentDisperse,
  renderPianoKeyboard,
  // Theremin Virtual
  thereminState,
  initTheremin,
  updateThereminFromPosition,
  THEREMIN_SCALES,
  webcamTrackingState,
  sawBladeState,
  initSawBlade,
  updateSawBladeFromPosition,
  // Visualizador
  visualizerState,
  initVisualizer,
  // Markov Generator
  markovState,
  buildMarkovChains,
  generateMarkovPattern,
  mutateWithMarkov,
  // Audio
  audioCtx: () => audioCtx,
  masterBus: () => masterBus,
  delayWet: () => delayWet,
  instrumentBus: () => instrumentBus,
  instrumentReverbSend: () => instrumentReverbSend,
  // === NUEVOS SISTEMAS ===
  // MIDI
  MIDISystem,
  initMIDISystem,
  // Undo/Redo
  UndoSystem,
  undoAction,
  redoAction,
  pushUndoState,
  // Harmony Engine
  HarmonyEngine,
  // Automation Lanes
  AutomationLanes,
  // AI Agents
  AIAgentSystem,
  // Freeverb
  FreeverbReverb,
  createFreeverbReverb,
  updateFreeverbParams,
  // Performance torture mode
  startTortureMode,
  stopTortureMode,
  // Nota: SidebarNavigation se define después de este objeto
};

// ============================================================================
// === SISTEMA DE NAVEGACIÓN SIDEBAR + TABS ===
// === Extraído a src/subsystems/navigation-subsystem.js ===
// ============================================================================

// ============================================================================
// === EVENT LISTENERS: SISTEMAS PROFESIONALES ===
// ============================================================================

// Variables globales para los sistemas pro
let multibandCompressorInstance = null;
let transientShaperInstance = null;

// Inicializar metering profesional

// getProfessionalMeterUpdateFn/stopProfessionalMetering/ensureLimiterReductionIndicator
// migrados a src/core/professional-metering-helpers.js (lote 58)

// Cache de elementos DOM para updateMeterDisplay (evita getElementById en cada frame)
let meterDisplayCache = null;

// Inicializar controles de Multiband Compressor
// initMultibandControls migrado a src/ui/init-multiband-controls.js

// Inicializar controles de exportación

// Inicializar controles de MIDI Pro

// Inicializar Transient Shaper

// Inicializar todos los sistemas profesionales
// initAllProSystems migrado a src/core/pro-systems-init.js (lote 122). Reasigna el flag
// proSystemsInitialized (let de app.js) vía el global lexical scope.

// ============================================================================
// === SISTEMA: TRACKS MANAGER ===
// === Extraído a src/subsystems/tracks-manager-subsystem.js ===
// ============================================================================

// ============================================================================
// === SISTEMA 13: OPTIMIZACIONES TOUCH ===
// === IMPLEMENTACIÓN: src/ui/touch-optimizations.js ===
// ============================================================================
// Este sistema está completamente implementado en el módulo externo.
// Ver: src/ui/touch-optimizations.js para la implementación completa.

// Sin alias locales: usar window.TouchOptimizations / window.initTouchOptimizations
// directamente (los alias var duplicaban el global y nadie los usaba a pelo aquí).

// ensureProSystemsInitialized, ensurePresetBrowserInitialized y ensureAiMusicCreatorInitialized
// migrados a src/core/pro-systems-init.js (lote 122).

/**
 * Ejecuta acciones del AI Music Creator desde JSON
 * @param {Array} actions - Array de acciones [{type: "...", ...}, ...]
 * @param {Object} options - Opciones: { autoClear: true } para limpiar antes
 */
window.executeAIMusicActions = function(actions, options = {}) {
  if (!Array.isArray(actions)) {
    console.error("[executeAIMusicActions] Se esperaba un array de acciones");
    return;
  }

  // Por defecto, limpiar patrones antes de ejecutar (evita duplicación/saturación)
  const shouldAutoClear = options.autoClear !== false;
  const hasClearAll = actions.some(a => a.type === "clearAll");

  // Si no hay clearAll explícito y autoClear está activo, añadirlo al principio
  let finalActions = actions;
  if (shouldAutoClear && !hasClearAll) {
    finalActions = [{ type: "clearAll" }, ...actions];
    devLog("executeAIMusicActions"," Auto-limpiando patrones antes de ejecutar");
  }

  // Asegurar que AIMusicCreator está inicializado
  ensureAiMusicCreatorInitialized();

  if (window.AIMusicCreator && typeof window.AIMusicCreator.executeActions === "function") {
    window.AIMusicCreator.executeActions(finalActions);
  } else {
    console.error("[executeAIMusicActions] AIMusicCreator.executeActions no disponible");
  }
};

// Exponer función para abrir preset browser desde otros lugares
// openPresetBrowser ELIMINADA (lote 128): código muerto, 0 callers en todo el repo
// (el preset browser se abre por otras vías, p.ej. PanelDock/ensurePresetBrowserInitialized).

// ============================================================================
// === SISTEMA 14: AI MUSIC CREATOR (MULTI-PROVIDER) ===
// === IMPLEMENTACIÓN: src/core/ai-music-creator.js ===
// ============================================================================
// Este sistema está completamente implementado en el módulo externo.
// Ver: src/core/ai-music-creator.js para la implementación completa (2060 líneas).

// Sin alias local: usar window.AIMusicCreator directamente en tiempo de llamada
// (el alias var duplicaba el global y podía quedarse rancio si el módulo reasigna).
// Nota: aiMusicCreatorInitialized ya declarado en línea 7418

// ===== DEBUG: Función para identificar fuentes de sonido =====

// window.getInstrumentPlaybackDebugSnapshot migrado a src/core/runtime-debug.js (lote 120)

// triggerTestNotes / auditionBagpipe / diagnoseLatency / instrumentSoloMode /
// useSynthInstruments / useRealInstruments / toggleInstrumentMode / getInstrumentMode /
// diagnoseSound migrados a src/debug/console-tools-instruments.js (desmontaje de app.js)

// debugAudioGains / showActiveClip / debugArrangementPlaybackNow / debugAudioRoutingNow /
// triggerTrackTestNow migrados a src/debug/console-tools-audio.js (desmontaje de app.js)

// Control remoto vía Tauri migrado a src/core/tauri-remote-control.js (desmontaje de app.js)

// Modal de donaciones se inicializa en el bootstrap unificado.

// Auto-inits diferidos (MIDI Learn / Snap Grid / Timeline Zoom) y la integración
// del Time Signature System migrados a src/ui/deferred-ui-integrations.js.

// ============================================================================
// ROUTING MATRIX - Integración
// ============================================================================

// routingMatrixInstance: unificado a window.* — el único usuario (init-routing-matrix.js)
// lee/escribe window.routingMatrixInstance; el `let` puente y el espejo se eliminaron.

// ============================================================================
// SAMPLE BROWSER - Integración
// ============================================================================

let sampleBrowserInstance = null;

window.sampleBrowserInstance = null;

// ============================================================================
// SESSION VIEW - Integración
// ============================================================================

let sessionViewInstance = null;

/**
 * Enviar clip del arrangement a Session View
 * @param {string} clipId - ID del clip en el arrangement
 * @param {number} sceneIndex - Índice de la escena destino en Session View
 */

/**
 * Importar clip desde Session View al Arrangement
 * @param {string} trackId - ID del track
 * @param {number} sceneIndex - Índice de la escena en Session View
 * @param {number} targetBar - Bar de destino en el arrangement
 */

/**
 * Grabar escena de Session View al Arrangement
 * Captura todos los clips activos y los añade como clips en el arrangement
 * @param {number} startBar - Bar de inicio en el arrangement
 * @param {number} durationBars - Duración a grabar
 */

window.sessionViewInstance = null;

// ============================================================================
// TEMPLATE MANAGER - Integración
// ============================================================================

// templateManagerInstance migrado: lo inicializa src/core/init-template-manager-system.js
// (window.templateManagerInstance) usando el singleton de src/core/template-manager.js.
// Era un let global que el init asignaba por referencia bare → TDZ si corría antes de app.js.

// ============================================================================
// STEM SEPARATOR - Integración
// ============================================================================

let stemSeparatorInstance = null;

window.stemSeparatorInstance = null;

// ============================================================================
// === INTEGRACIÓN DE SUBSISTEMAS CON ARRANGEMENT HUB ===
// ============================================================================

/**
 * Inicializa todos los subsistemas y los conecta al ArrangementHub.
 * Debe llamarse después de que audioCtx esté disponible.
 */

/**
 * Sincroniza el estado actual de app.js con ArrangementHub.
 */

/**
 * Conecta los eventos de UI con ArrangementHub.
 */
// connectUIToHub migrado a src/ui/connect-ui-to-hub.js

// Exportar funciones

// =====================================================
// ROCK/METAL FEATURES - EXPOSICIÓN GLOBAL
// =====================================================
// window.set/getStepVelocity, setGhostNote, clearTrackVelocities migrados a src/audio/step-velocity.js (lote 90)
// window.*HihatOpenness/setHihatOpen/setHihatClosed migrados a src/audio/hihat-openness.js
window.setKillSwitchEnabled = setKillSwitch;
// window.applyKillSwitchAtStep + start/stopAutoKillSwitch + loadKillSwitchPreset migrados a src/effects/killswitch.js (lote 93)
// window.setWahWah*/setPitchShifter* migrados a src/audio/wah-pitch-fx-setters.js
// window.loadRiffPreset/setCustomRiff/getRiffTriggerData/getRiffPresetList/clearRiff
// migrados a src/sequencer/riff-sequencer-ops.js (lote 115)

// Auto-inicializar cuando el DOM y audio estén listos
if (typeof document !== "undefined") {
  // ARRANQUE POR EVENTO, NO POR RELOJ (2026-09-04). Lo que había: esperar 1000 ms "para
  // asegurar que todo esté cargado" y luego sondear cada 500 ms hasta ver un audioCtx. Tres
  // problemas, los tres visibles en la consola de producción:
  //   · el número era una ADIVINANZA — el sistema no sabía cuándo estaba listo;
  //   · el AudioContext no existe hasta el primer gesto del usuario, así que ese temporizador
  //     se repetía indefinidamente mientras nadie tocara nada;
  //   · la UI, que no usa audioCtx PARA NADA (comprobado: cero apariciones en
  //     connect-ui-to-hub.js), esperaba al audio sin ninguna razón.
  // Ahora: la UI entra en cuanto hay DOM, y los subsistemas de audio despiertan con el aviso
  // de AudioContextManager. El sondeo se queda solo como RED —por si alguien crea el contexto
  // por una vía que no notifica, como la radio reapuntando window.audioCtx— y con tope.
  const initWhenReady = () => {
    if (window.__ngmInitWhenReadyScheduled) return;
    window.__ngmInitWhenReadyScheduled = true;

    // (1) La UI no depende del audio: va ya.
    try { connectUIToHub(); } catch (error) {
      if (window.RedDeFallos && window.RedDeFallos.avisar) window.RedDeFallos.avisar(error, 'connectUIToHub');
      else console.error('[Arranque] connectUIToHub falló:', error);
    }

    // (2) Los subsistemas sí necesitan contexto. Una sola puerta de entrada, idempotente.
    const arrancarSubsistemas = () => {
      if (window.__ngmSubsystemsInitDone) return true;
      if (typeof audioCtx === "undefined" || !audioCtx) return false;
      try { initSubsystems(); } catch (error) {
        if (window.RedDeFallos && window.RedDeFallos.avisar) window.RedDeFallos.avisar(error, 'initSubsystems desde el arranque');
        else console.error('[Arranque] initSubsystems falló:', error);
      }
      return true;
    };

    if (!arrancarSubsistemas()) {
      // Vía principal: el aviso del manager cuando nace el contexto.
      try {
        if (window.AudioContextManager && typeof window.AudioContextManager.onContextCreated === 'function') {
          window.AudioContextManager.onContextCreated(arrancarSubsistemas);
        }
      } catch (error) {
        // El guardián de catch mudos cazó aquí mi propio catch vacío: "la red de abajo lo
        // cubre" es cierto para el ARRANQUE, pero perder el error significa no saber nunca
        // que el manager está roto. La red cubre el síntoma; el aviso cuenta la causa.
        if (window.RedDeFallos && window.RedDeFallos.avisar) window.RedDeFallos.avisar(error, 'suscribirse a onContextCreated');
      }
      // El AudioContext también puede llegar por el evento de DOM que emite el grafo.
      document.addEventListener('audioContextResumed', arrancarSubsistemas);

      // RED con tope: si el contexto se creó por una vía que no avisa, esto lo pilla. No se
      // sondea para siempre —eran temporizadores eternos— y solo se DENUNCIA el caso que de
      // verdad es un fallo: hay contexto y aun así los subsistemas no arrancaron. Que no haya
      // contexto todavía no es un fallo: es que el usuario no ha tocado nada.
      const TOPE_INTENTOS = 40;   // 40 × 500 ms = 20 s de red
      let intentos = 0;
      const reintentar = () => {
        if (arrancarSubsistemas()) return;
        if (++intentos >= TOPE_INTENTOS) {
          if (typeof audioCtx !== "undefined" && audioCtx && window.RedDeFallos && window.RedDeFallos.avisar) {
            window.RedDeFallos.avisar(new Error('hay AudioContext pero los subsistemas no arrancaron en 20 s'), 'arranque de subsistemas');
          }
          return;   // el aviso del manager sigue suscrito: si el contexto llega luego, arranca
        }
        setTimeout(reintentar, 500);
      };
      setTimeout(reintentar, 500);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWhenReady);
  } else {
    initWhenReady();
  }
}
