/**
 * ============================================================================
 * ARRANGEMENT UI MAIN MODULE
 * Panel principal, updateArrangementUI, adaptive height
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // Throttle state
  let arrangementUIUpdatePending = false;
  let arrangementUILastUpdate = 0;
  const ARRANGEMENT_UI_THROTTLE_MS = 100;

  // Synth clips sync cache
  let lastSynthClipsSyncKey = "";

  // ============================================
  // UPDATE ARRANGEMENT UI (MAIN ENTRY)
  // ============================================

  function updateArrangementUI(force = false) {
    if (document.body && document.body.classList.contains('sm-active')) return;   // bajo Ravero la mesa no se ve: no se pinta (11-03)
    const now = Date.now();

    if (!force && (arrangementUIUpdatePending || (now - arrangementUILastUpdate) < ARRANGEMENT_UI_THROTTLE_MS)) {
      if (!arrangementUIUpdatePending) {
        arrangementUIUpdatePending = true;
        requestAnimationFrame(() => {
          arrangementUIUpdatePending = false;
          updateArrangementUI(true);
        });
      }
      return;
    }

    arrangementUILastUpdate = now;

    // Sincronizar synth tracks solo si no hay reproducción intensa
    if (!window.state?.playing || (now % 500) < 100) {
      syncSynthTracksClips();
    }

    safeCall(window.updateArrangementRuler);
    safeCall(window.updateArrangementTracks);
    safeCall(window.updateArrangementLoopRegion);
    safeCall(window.updateArrangementControls);
    safeCall(window.updateArrangementPlayhead);
  }

  // ============================================
  // SYNTH TRACKS SYNC
  // ============================================

  function invalidateSynthClipsCache() {
    lastSynthClipsSyncKey = "";
  }

  function syncSynthTracksClips() {
    const { arrangementState } = getState();
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return;

    const purgeSynthSyncArtifacts = () => {
      const synthTrackIds = new Set(["instrument", "theremin", "sawblade"]);
      const clipsBeforeFilter = arrangementState.clips.length;
      const nextClips = arrangementState.clips.filter((clip) => {
        if (!synthTrackIds.has(clip.trackId)) return true;
        return !clip.__synthSyncClip;
      });
      if (clipsBeforeFilter !== nextClips.length) {
        safeCall(window.arrangementReplaceClips, nextClips, { invalidateSynthCache: true });
      }
      safeCall(window.removeMidiClip, "synth_instrument_midi");
    };

    if (arrangementState.enabled) {
      // Ya purgado y con el arreglo mandando: nada que hacer. Esto corre en CADA paso (AUTODJ_TICK) y filtraba todos
      // los clips del arreglo para no encontrar nada (2026-11-03, rendimiento). Los clips de sincronía solo los crea
      // la rama de abajo (arreglo apagado), que cambia la clave: al volver aquí se purga otra vez.
      if (lastSynthClipsSyncKey === "arrangement-managed") return;
      purgeSynthSyncArtifacts();
      lastSynthClipsSyncKey = "arrangement-managed";
      return;
    }

    if (window.state?.playing) {
      const now = performance.now();
      if (!syncSynthTracksClips._lastPlayingSync) syncSynthTracksClips._lastPlayingSync = 0;
      if (now - syncSynthTracksClips._lastPlayingSync < 2000) return;
      syncSynthTracksClips._lastPlayingSync = now;
    }

    safeCall(window.ensureSynthTracksExist);

    const state = window.state || {};
    const clipNotesCount = Array.isArray(state.clipNotes) ? state.clipNotes.filter((n) => n !== null).length : 0;
    const thereminActive = typeof window.thereminState !== "undefined" && window.thereminState?.active;
    const sawbladeActive = typeof window.sawBladeState !== "undefined" && window.sawBladeState?.active;
    const syncKey = `${clipNotesCount}|${state.clipEnabled}|${state.clipMuted}|${thereminActive}|${state.autoComposerThereminEnabled}|${sawbladeActive}|${state.autoComposerSawbladeEnabled}|${arrangementState.loopStart}|${arrangementState.loopEnd}`;

    if (syncKey === lastSynthClipsSyncKey) return;
    lastSynthClipsSyncKey = syncKey;

    purgeSynthSyncArtifacts();

    const loopEnd = Math.max(1, Number(arrangementState.loopEnd) || arrangementState.length || 16);
    const STEPS = 16;

    const hasAutoDjClipsInTrack = (trackId) => {
      return arrangementState.clips.some(clip =>
        clip.trackId === trackId && window.esClipDelMotor(clip)
      );
    };

    // Instrument clip
    const clipNotesHasContent = clipNotesCount > 0;
    const instrumentHasAutoDjClips = hasAutoDjClipsInTrack("instrument");
    if (clipNotesHasContent && state.clipEnabled && !state.clipMuted && !instrumentHasAutoDjClips) {
      const synthMidiClipId = "synth_instrument_midi";
      const midiNotes = [];
      for (let step = 0; step < STEPS; step++) {
        const note = state.clipNotes?.[step];
        if (note && note.midi) {
          const chordNotes = Array.isArray(note.notes) && note.notes.length
            ? note.notes
            : [note.midi];
          const durationSteps = Math.max(1, Math.round(Number(note.duration) || 1));
          const velocity = Math.max(1, Math.min(127, Math.round((Number(note.velocity) || 1) * 100)));
          chordNotes.forEach((pitchValue, chordIndex) => {
            const pitch = Math.max(0, Math.min(127, Math.round(Number(pitchValue) || Number(note.midi) || 60)));
            const midiNote = safeCall(window.createMidiNote,
              pitch,
              step,
              durationSteps,
              velocity
            ) || {
              id: `synth_note_${step}_${chordIndex}_${Date.now()}`,
              pitch,
              startStep: step,
              durationSteps,
              velocity,
            };
            midiNotes.push(midiNote);
          });
        }
      }
      safeCall(window.upsertMidiClip, {
        id: synthMidiClipId,
        name: "Instrumento - Auto DJ",
        notes: midiNotes,
        length: STEPS,
        trackId: "instrument",
        instrument: state.channels?.instrument?.instrument || "",
        modifiedAt: Date.now(),
      });

      const instrumentClip = {
        id: "synth_instrument_clip",
        trackId: "instrument",
        patternId: 0,
        startBar: arrangementState.loopStart || 0,
        durationBars: loopEnd - (arrangementState.loopStart || 0),
        type: "midi",
        midiClipId: synthMidiClipId,
        instrumentCategory: "synth",
        color: "#ff9800",
        muted: false,
        locked: true,
        createdAt: Date.now(),
        label: state.channels?.instrument?.instrument || "Instrumento",
        __synthSyncClip: true,
      };
      safeCall(window.arrangementInsertClip, instrumentClip, { notify: false });
    }

    // Theremin clip
    const thereminShouldShow = thereminActive || state.autoComposerThereminEnabled;
    const thereminHasAutoDjClips = hasAutoDjClipsInTrack("theremin");
    if (thereminShouldShow && !thereminHasAutoDjClips) {
      const thereminClip = {
        id: "synth_theremin_clip",
        trackId: "theremin",
        patternId: 0,
        startBar: arrangementState.loopStart || 0,
        durationBars: loopEnd - (arrangementState.loopStart || 0),
        type: "synth",
        instrumentCategory: "synth",
        color: "#E91E63",
        muted: !thereminActive,
        locked: true,
        createdAt: Date.now(),
        label: thereminActive ? "Theremin ♪" : "Theremin (Auto DJ)",
        __synthSyncClip: true,
      };
      if (thereminClip.durationBars > 0) {
        safeCall(window.arrangementInsertClip, thereminClip, { notify: false });
      }
    }

    // Sawblade clip
    const sawbladeShouldShow = sawbladeActive || state.autoComposerSawbladeEnabled;
    const sawbladeHasAutoDjClips = hasAutoDjClipsInTrack("sawblade");
    if (sawbladeShouldShow && !sawbladeHasAutoDjClips) {
      const sawbladeClip = {
        id: "synth_sawblade_clip",
        trackId: "sawblade",
        patternId: 0,
        startBar: arrangementState.loopStart || 0,
        durationBars: loopEnd - (arrangementState.loopStart || 0),
        type: "synth",
        instrumentCategory: "synth",
        color: "#9C27B0",
        muted: !sawbladeActive,
        locked: true,
        createdAt: Date.now(),
        label: sawbladeActive ? "Sawblade ♪" : "Sawblade (Auto DJ)",
        __synthSyncClip: true,
      };
      if (sawbladeClip.durationBars > 0) {
        safeCall(window.arrangementInsertClip, sawbladeClip, { notify: false });
      }
    }

    safeCall(window.notifyArrangementClipMutation, { trackId: null, rebuildSpatialIndex: true, invalidateSynthCache: true });
  }

  // ============================================
  // ADAPTIVE HEIGHT
  // ============================================


  // ============================================
  // EXPORTACION
  // ============================================

  const UIMainModule = {
    updateArrangementUI,
    invalidateSynthClipsCache,
    syncSynthTracksClips,
  };

  // Export interno
  window._arrangementUIMain = UIMainModule;

  // Exports publicos
  window.updateArrangementUI = updateArrangementUI;
  window.invalidateSynthClipsCache = invalidateSynthClipsCache;
  window.syncSynthTracksClips = syncSynthTracksClips;
  // export retirado (auditoría 2026-07-08): lógica rescatada al ganador; el cuerpo se conserva para consumidores léxicos. (updateArrangementAdaptiveHeight)

  console.log('[ArrangementUIMain] Modulo cargado');

})();
