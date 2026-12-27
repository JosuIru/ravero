/**
 * AUTO-MIGRATED: getProjectSnapshot (Fase 3)
 */
(function() {
  'use strict';

  // structuredClone falla en bucle (DataCloneError) si algún escritor cuela un
  // valor no clonable (función/AudioNode/Proxy) en clipNotes/scenes — y eso
  // tumbaba autosave + historial enteros. Clon defensivo: intenta el clon
  // estructurado y, si falla, cae a una copia JSON-saneada (descarta lo no
  // serializable) LOGUEANDO la etiqueta y el detalle para cazar al culpable.
  function cloneSnapshotSection(value, sectionLabel) {
    try {
      return structuredClone(value);
    } catch (cloneError) {
      console.warn(
        `[ProjectSnapshot] ${sectionLabel} contiene un valor no clonable (` +
        `${cloneError?.message || cloneError}); usando copia JSON-saneada`,
        value,
      );
      try {
        return JSON.parse(JSON.stringify(value, (key, entry) => {
          if (typeof entry === "function") return undefined;
          return entry;
        }));
      } catch (_jsonError) {
        return Array.isArray(value) ? [] : null;
      }
    }
  }

  function getProjectSnapshot() {
    const panelState = captureWorkspacePanelState();
    const vState = visualizerState || {};
    const tState = thereminState || {};
    const sState = sawBladeState || {};
    const mState = markovState || {};
    return {
      version: 1,
      savedAt: Date.now(),
      preset: getPresetSnapshot(),
      scenes: cloneSnapshotSection(state.scenes, "state.scenes"),
      clip: {
        armed: state.clipArmed,
        enabled: state.clipEnabled,
        notes: cloneSnapshotSection(state.clipNotes, "state.clipNotes"),
        mode: state.clipMelodyDirectMode ? "melody" : "chords",
      },
      arrangement: {
        enabled: state.arrangementEnabled,
        sectionName: state.arrangementSectionName,
      },
      autoComposer: {
        enabled: state.autoComposerEnabled,
        genre: state.autoComposerGenre,
        scale: state.autoComposerScale,
        intensity: state.autoComposerIntensity,
        energy: state.autoComposerEnergy,
        songForm: state.autoComposerSongForm,
        macroPhase: state.autoComposerMacroPhase,
        instrumentRole: state.autoComposerInstrumentRole,
        phrasePlan: state.phrasePlan ? cloneSnapshotSection(state.phrasePlan, "state.phrasePlan") : null,
        activePhrase: state.autoComposerActivePhrase ? cloneSnapshotSection(state.autoComposerActivePhrase, "activePhrase") : null,
        bandPhrasePlan: state.bandPhrasePlan ? cloneSnapshotSection(state.bandPhrasePlan, "bandPhrasePlan") : null,
        songPlan: state.autoComposerSongPlan ? cloneSnapshotSection(state.autoComposerSongPlan, "songPlan") : null,
      },
      status: {
        styleLabel: state.currentStyleLabel,
        lastSonifyPatchAt: state.lastSonifyPatchAt,
      },
      channelFlags: {
        muted: Array.from(state.muted),
        soloed: Array.from(state.soloed),
        cueed: Array.from(state.cueTracks),
      },
      workspaceUi: {
        workflowMode: workspaceWorkflowMode,
        performanceProfile,
        audioTimingMode,
        performanceManualMode,
        visualStressGuardEnabled,
        riskRecoveryAutoSnapshotEnabled,
        longSessionModeEnabled,
        workspaceModePreset,
        workspaceProfilePreset,
        workspaceToolsDockWidth,
        workspaceToolsSearchQuery,
        performanceMonitorHubTab,
        performanceDiagnosticsExpanded,
        autoDjDiagnosticsExpanded,
        liveControlDiagnosticsExpanded,
        instrumentDiagnosticsExpanded,
        viewMode: state.viewMode,
        detailMode: state.detailMode,
        uiTier: state.uiTier,
        uiLanguage: state.uiLanguage,
        tooltipEnabled: Boolean(state.tooltipEnabled),
        tooltipDensity: state.tooltipDensity,
        calmMode: state.calmMode,
        hoverAssistEnabled: Boolean(state.hoverAssistEnabled),
        hoverAssistScale: clamp(Number(state.hoverAssistScale) || 1.22, 1, 1.6),
        showPerformanceHud: state.showPerformanceHud,
        showMasterSection: state.showMasterSection,
        showInstrumentSection: state.showInstrumentSection,
        showLabSection: state.showLabSection,
        toolsDocked: state.toolsDocked,
        focusedPanel: state.focusedPanel,
        panelBasic: Array.from(state.panelBasic),
        panelPinned: state.panelPinned,
        masterSectionCollapsed: state.masterSectionCollapsed,
        panelSectionCollapsed: state.panelSectionCollapsed,
        startupVisualScene: state.startupVisualScene,
        uiTheme: state.uiTheme,
        panelOrder: panelState.order,
        panelMinimized: panelState.minimized,
        panelHeights: panelState.heights,
        masterPanelMuted: Boolean(state.masterPanelMuted),
      },
      modules: {
        visualizer: {
          mode: vState.mode ?? "waveform",
          quality: vState.quality ?? "high",
          smoothing: Number.isFinite(vState.smoothing) ? vState.smoothing : 0.8,
          color: vState.color ?? "#2af7b2",
          fxStyle: vState.fxStyle ?? "neon",
          glow: Number.isFinite(vState.glow) ? vState.glow : 12,
          trails: Number.isFinite(vState.trails) ? vState.trails : 0.4,
          particleCount: Number.isFinite(vState.particleCount) ? vState.particleCount : 64,
          bgMix: Number.isFinite(vState.bgMix) ? vState.bgMix : 0.46,
          mediaFit: vState.mediaFit ?? "cover",
          embedUrl: vState.embedUrl ?? "",
        },
        theremin: {
          scale: tState.scale ?? "chromatic",
          rangeOctaves: Number.isFinite(tState.rangeOctaves) ? tState.rangeOctaves : 2,
          baseMidi: Number.isFinite(tState.baseMidi) ? tState.baseMidi : 48,
          quantize: typeof tState.quantize === "boolean" ? tState.quantize : true,
          edgeInfinite: typeof tState.edgeInfinite === "boolean" ? tState.edgeInfinite : false,
          oscillatorType: tState.oscillatorType ?? "sine",
          glideTime: Number.isFinite(tState.glideTime) ? tState.glideTime : 0.02,
          vibratoRate: Number.isFinite(tState.vibratoRate) ? tState.vibratoRate : 5.2,
          vibratoDepthCents: Number.isFinite(tState.vibratoDepthCents) ? tState.vibratoDepthCents : 16,
          outputLevel: Number.isFinite(tState.outputLevel) ? tState.outputLevel : 0.5,
        },
        sawblade: {
          mode: sState.mode ?? "bow",
          rangeOctaves: Number.isFinite(sState.rangeOctaves) ? sState.rangeOctaves : 3,
          baseMidi: Number.isFinite(sState.baseMidi) ? sState.baseMidi : 40,
          edgeInfinite: typeof sState.edgeInfinite === "boolean" ? sState.edgeInfinite : false,
          brightness: Number.isFinite(sState.brightness) ? sState.brightness : 0.58,
          metal: Number.isFinite(sState.metal) ? sState.metal : 0.95,
          vibratoRate: Number.isFinite(sState.vibratoRate) ? sState.vibratoRate : 4.8,
          vibratoDepthCents: Number.isFinite(sState.vibratoDepthCents) ? sState.vibratoDepthCents : 14,
          outputLevel: Number.isFinite(sState.outputLevel) ? sState.outputLevel : 0.52,
          malletSensitivity: Number.isFinite(sState.malletSensitivity) ? sState.malletSensitivity : 1,
          malletRollHits: Number.isFinite(sState.malletRollHits) ? sState.malletRollHits : 1,
          malletHardness: Number.isFinite(sState.malletHardness) ? sState.malletHardness : 0.6,
          malletPreset: typeof sState.malletPreset === "string" ? sState.malletPreset : "wood",
        },
        markov: {
          order: Number.isFinite(mState.order) ? mState.order : 2,
          temperature: Number.isFinite(mState.temperature) ? mState.temperature : 1,
          targetDensity: Number.isFinite(mState.targetDensity) ? mState.targetDensity : 0.42,
          similarity: Number.isFinite(mState.similarity) ? mState.similarity : 0.35,
          preserveAnchors: typeof mState.preserveAnchors === "boolean" ? mState.preserveAnchors : true,
          paused: typeof mState.paused === "boolean" ? mState.paused : false,
        },
        sonify: {
          color: document.getElementById("sonifyColor")?.value ?? "#3a6cff",
          material: document.getElementById("sonifyMaterial")?.value ?? "metal",
          materialB: document.getElementById("sonifyMaterialB")?.value ?? "none",
          morph: Number(document.getElementById("sonifyMorph")?.value ?? 0),
          macro: Number(document.getElementById("sonifyMacro")?.value ?? 0.58),
          vibe: Number(document.getElementById("sonifyVibe")?.value ?? 0.52),
          droneWave: document.getElementById("sonifyDroneWave")?.value ?? "sawtooth",
          droneLevel: Number(document.getElementById("sonifyDroneLevel")?.value ?? 0.12),
          paused: sonifyPaused,
        },
        sceneRecall: {
          smooth: state.sceneRecallSmooth,
          transitionMs: state.sceneTransitionMs,
        },
        external: {
          wsUrl: document.getElementById("liveWsUrl")?.value ?? externalLiveControl.wsUrl ?? "",
          midiCcMap: cloneSnapshotSection(externalLiveControl.midiCcMap, "midiCcMap"),
          midiLearnTarget: externalLiveControl.midiLearnTarget,
        },
      },
    };
  }

  window.getProjectSnapshot = getProjectSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getProjectSnapshot cargado');
})();
