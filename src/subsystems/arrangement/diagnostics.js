/**
 * ============================================================================
 * ARRANGEMENT DIAGNOSTICS MODULE
 * Funciones de debug, inspeccion y reparacion del arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // DEBUG AUTODJ CLIPS
  // ============================================

  function debugAutoDjArrangementClips() {
    const { arrangementState } = getState();
    const clips = Array.isArray(arrangementState?.clips)
      ? arrangementState.clips.filter(clip => window.esClipDelMotor(clip))
      : [];

    const byTrack = clips.reduce((acc, clip) => {
      const trackId = String(clip?.trackId || "unknown");
      acc[trackId] = (acc[trackId] || 0) + 1;
      return acc;
    }, {});

    const snapshot = {
      total: clips.length,
      tracks: Object.keys(byTrack).length,
      byTrack,
      bars: {
        length: Number(arrangementState?.length) || 0,
        loopStart: Number(arrangementState?.loopStart) || 0,
        loopEnd: Number(arrangementState?.loopEnd) || 0,
      },
    };

    safeCall(window.autoDjLog, " Arrangement Debug]", snapshot);
    return snapshot;
  }

  // ============================================
  // INSPECCION DE AUDIBILIDAD
  // ============================================

  function inspectArrangementClipAudibility(clip) {
    if (!clip) {
      return { audible: false, reasons: ["clip-null"], midiNotes: 0, density: 0 };
    }

    if (safeCall(window.isAudioArrangementClip, clip)) {
      return { audible: true, reasons: [], midiNotes: 0, density: 1, clipType: "audio" };
    }

    const trackId = String(clip.trackId || "").trim();
    const reasons = [];
    const trackChannel = window.state?.channels?.[trackId];
    const trackMuted = Boolean(trackChannel?.muted) || window.state?.muted?.has?.(trackId);
    const trackVolume = safeCall(window.clamp, Number(trackChannel?.volume ?? 1), 0, 1) ?? 1;
    const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, trackId, trackId) || false;
    const pattern = safeCall(window.getBestPatternDataForArrangementClip, clip);
    const density = pattern ? (safeCall(window.getAutoDjPatternDensity, trackId, clip.patternId) || 0) : 0;
    const midiClipId = String(clip.midiClipId || "").trim();
    const midiClip = safeCall(window.getMidiClip, midiClipId);
    const midiNotes = Array.isArray(midiClip?.notes) ? midiClip.notes.length : 0;

    if (!trackId) reasons.push("sin-trackId");
    if (clip.muted) reasons.push("clip-muted");
    if (trackMuted) reasons.push("track-muted");
    if (trackVolume <= 0.001) reasons.push("track-volume-zero");
    if (!pattern) reasons.push("sin-pattern");
    else if (density < 0.08) reasons.push("pattern-vacio");

    if (!trackIsDrumLike) {
      if (!midiClipId) reasons.push("sin-midiClipId");
      else if (!midiClip) reasons.push("midiClip-inexistente");
      else if (midiNotes === 0) reasons.push("midi-sin-notas");
    }

    return {
      audible: reasons.length === 0,
      reasons,
      trackId,
      clipId: clip.id,
      patternId: Number(clip.patternId) || 0,
      density,
      midiClipId: midiClipId || null,
      midiNotes,
      volume: trackVolume,
      autoDjManaged: Boolean(window.esClipDelMotor(clip)),
      bars: {
        start: Number(clip.startBar) || 0,
        end: (Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1),
      },
    };
  }

  // ============================================
  // DEBUG SILENT CLIPS
  // ============================================

  function debugSilentArrangementClips() {
    const { arrangementState } = getState();
    const clips = Array.isArray(arrangementState?.clips) ? arrangementState.clips : [];

    const report = clips
      .map(clip => inspectArrangementClipAudibility(clip))
      .filter(entry => !entry.audible);

    const byReason = report.reduce((acc, entry) => {
      const reasonList = Array.isArray(entry?.reasons) && entry.reasons.length > 0 ? entry.reasons : ["unknown"];
      reasonList.forEach(reason => {
        acc[reason] = (acc[reason] || 0) + 1;
      });
      return acc;
    }, {});

    const byTrack = report.reduce((acc, entry) => {
      const trackId = String(entry?.trackId || "unknown");
      acc[trackId] = (acc[trackId] || 0) + 1;
      return acc;
    }, {});

    const summary = {
      total: report.length,
      byReason,
      byTrack,
    };

    safeCall(window.devLog, "Arrangement", " Silent Clips Summary]", summary);

    console.table(report.map(entry => ({
      clipId: entry.clipId,
      trackId: entry.trackId,
      startBar: entry.bars?.start,
      endBar: entry.bars?.end,
      patternId: entry.patternId,
      density: Number(entry.density || 0).toFixed(2),
      midiNotes: entry.midiNotes,
      volume: Number(entry.volume || 0).toFixed(2),
      reasons: Array.isArray(entry.reasons) ? entry.reasons.join("|") : "",
      autoDjManaged: entry.autoDjManaged,
    })));

    return { summary, report };
  }

  // ============================================
  // REPAIR SILENT CLIPS
  // ============================================

  function repairSilentAutoDjClips() {
    const { arrangementState } = getState();
    const clips = Array.isArray(arrangementState?.clips) ? arrangementState.clips : [];

    let repaired = 0;
    let removed = 0;
    const byReasonBefore = {};

    clips.slice().forEach(clip => {
      if (!window.esClipDelMotor(clip) || safeCall(window.isAudioArrangementClip, clip)) return;

      const before = inspectArrangementClipAudibility(clip);
      if (before.audible) return;

      (before.reasons || ["unknown"]).forEach(reason => {
        byReasonBefore[reason] = (byReasonBefore[reason] || 0) + 1;
      });

      if (safeCall(window.commitAutoDjManagedClip, clip, Number(window.state?.autoComposerIntensity) || 0.58)) {
        const after = inspectArrangementClipAudibility(clip);
        if (after.audible) repaired += 1;
        return;
      }
      removed += 1;
    });

    if (repaired > 0 || removed > 0) {
      safeCall(window.syncArrangementTrackInstrumentState);
      safeCall(window.updateArrangementUI);
      safeCall(window.saveArrangementToStorage);
    }

    const remainingSilent = debugSilentArrangementClips();

    const summary = {
      repaired,
      removed,
      beforeReasons: byReasonBefore,
      remainingSilent: remainingSilent?.summary || { total: 0, byReason: {}, byTrack: {} },
    };

    safeCall(window.devLog, "Arrangement", " Silent Repair]", summary);
    return summary;
  }

  // ============================================
  // DIAGNOSE AND REPAIR
  // ============================================

  function diagnoseAndRepairArrangement(options = {}) {
    const { arrangementState, ClipSpatialIndex, invalidateLastClipEndBarCache, lastClipEndBarCache } = getState();
    const shouldRepair = options.repair !== false;

    const report = {
      clipsTotal: 0,
      clipsInvalid: 0,
      clipsRemoved: 0,
      indexRebuilt: false,
      cacheInvalidated: false,
      issues: []
    };

    if (!arrangementState || !Array.isArray(arrangementState.clips)) {
      report.issues.push("arrangementState.clips no existe o no es un array");
      return report;
    }

    report.clipsTotal = arrangementState.clips.length;

    // 1. Buscar clips invalidos
    const validClips = [];
    const removedClipIds = [];

    for (const clip of arrangementState.clips) {
      let isValid = true;
      const clipIssues = [];

      if (!clip) {
        clipIssues.push("clip es null/undefined");
        isValid = false;
      } else {
        if (!clip.id) {
          clipIssues.push("clip sin id");
          isValid = false;
        }
        if (!clip.trackId) {
          clipIssues.push("clip sin trackId");
          isValid = false;
        }
        if (!Number.isFinite(clip.startBar) || clip.startBar < 0) {
          clipIssues.push(`startBar invalido: ${clip.startBar}`);
          isValid = false;
        }
        if (!Number.isFinite(clip.durationBars) || clip.durationBars <= 0) {
          clipIssues.push(`durationBars invalido: ${clip.durationBars}`);
          isValid = false;
        }
      }

      if (isValid) {
        validClips.push(clip);
      } else {
        report.clipsInvalid++;
        if (clip?.id) removedClipIds.push(clip.id);
        report.issues.push(`Clip ${clip?.id || 'sin-id'}: ${clipIssues.join(', ')}`);
      }
    }

    // 2. Reemplazar clips si hubo alguno invalido
    if (shouldRepair && report.clipsInvalid > 0) {
      safeCall(window.arrangementReplaceClips, validClips, { notify: false });
      report.clipsRemoved = report.clipsInvalid;
      safeCall(window.devLog, "Diagnostico", ` Eliminados ${report.clipsRemoved} clips invalidos`);
    }

    // 3. Reconstruir indice espacial
    if (shouldRepair && ClipSpatialIndex) {
      ClipSpatialIndex.rebuild();
      report.indexRebuilt = true;
      safeCall(window.devLog, "Diagnostico", " Indice espacial reconstruido");
    }

    // 4. Reconstruir indice de lookup
    if (shouldRepair && typeof window.ClipIndex !== "undefined") {
      window.ClipIndex.rebuild(arrangementState.clips);
      safeCall(window.devLog, "Diagnostico", " Indice de lookup reconstruido");
    }

    // 5. Invalidar cache de lastClipEndBar
    if (shouldRepair && typeof invalidateLastClipEndBarCache === "function") {
      invalidateLastClipEndBarCache(null);
      report.cacheInvalidated = true;
      safeCall(window.devLog, "Diagnostico", " Cache de lastClipEndBar invalidado");
    }

    // 6. Limpiar cache de clips activos
    if (shouldRepair) {
      safeCall(window.notifyArrangementClipMutation, { trackId: null, invalidateSynthCache: true });
    }

    // 7. MIDI asociado
    if (shouldRepair) {
      const midiRepair = safeCall(window.repairMidiClipReferences) || {};
      report.midiRefsRegenerated = Number(midiRepair?.summary?.regenerated) || 0;
      report.midiOrphansRemoved = Number(midiRepair?.summary?.removedOrphans) || 0;
      if (report.midiRefsRegenerated > 0 || report.midiOrphansRemoved > 0) {
        report.issues.push(`MIDI reparado: ${report.midiRefsRegenerated} referencias regeneradas, ${report.midiOrphansRemoved} huerfanos eliminados`);
      }
    } else {
      const midiDiag = safeCall(window.diagnoseMidiClipReferences) || {};
      report.midiMissingRefs = Number(midiDiag?.summary?.missingRefs) || 0;
      report.midiOrphansDetected = Number(midiDiag?.summary?.orphanMidiClips) || 0;
    }

    // 8. Actualizar UI
    if (shouldRepair) {
      safeCall(window.updateArrangementUI, true);
    }

    // Guardar cambios
    if (shouldRepair && report.clipsRemoved > 0) {
      safeCall(window.saveArrangementToStorage);
    }

    // 9. Reparar instrumentos incorrectos
    const instrumentRepairs = shouldRepair ? repairDrumTrackInstruments() : 0;
    report.instrumentsRepaired = instrumentRepairs;
    if (instrumentRepairs > 0) {
      report.issues.push(`${instrumentRepairs} instrumentos incorrectos reparados`);
    }

    console.log(shouldRepair ? "[Diagnostico] Reparacion completada:" : "[Diagnostico] Escaneo completado:", report);

    if (shouldRepair) {
      if (report.clipsRemoved > 0 || instrumentRepairs > 0) {
        safeCall(window.showToast, `Reparacion: ${report.clipsRemoved} clips invalidos, ${instrumentRepairs} instrumentos corregidos`, { severity: "warning" });
      } else {
        safeCall(window.showToast, "Diagnostico: No se encontraron problemas", { severity: "ok" });
      }
    }

    return report;
  }

  // ============================================
  // REPAIR DRUM TRACK INSTRUMENTS
  // ============================================

  function repairDrumTrackInstruments() {
    const { arrangementState } = getState();
    let repaired = 0;

    const drumTrackIds = ["kick", "snare", "hihat", "clap", "perc", "conga", "bongo", "tambourine", "shaker"];
    const bassTrackIds = ["bass", "sub", "808bass"];
    const bassInstrumentRegex = /(bass|sub|808|reese)/i;
    const melodicNonBassRegex = /(guitar|piano|violin|cello|trumpet|flute|sax|organ|synth|lead|pad|keys|strings|brass|choir)/i;

    // Limpiar canales de drums
    if (window.state?.channels) {
      drumTrackIds.forEach(trackId => {
        const channel = window.state.channels[trackId];
        if (!channel) return;
        const instrument = String(channel.instrument || "").trim();
        if (instrument && !safeCall(window.isDrumLikeInstrument, instrument, "")) {
          console.log(`[RepairInstruments] Canal drum "${trackId}": quitando instrumento melodico "${instrument}"`);
          channel.instrument = "";
          repaired++;
        }
      });

      // Limpiar canales de bass
      bassTrackIds.forEach(trackId => {
        const channel = window.state.channels[trackId];
        if (!channel) return;
        const instrument = String(channel.instrument || "").trim();
        if (instrument && melodicNonBassRegex.test(instrument) && !bassInstrumentRegex.test(instrument)) {
          console.log(`[RepairInstruments] Canal bass "${trackId}": reemplazando "${instrument}" con "bass-electric"`);
          channel.instrument = "bass-electric";
          repaired++;
        }
      });
    }

    // Limpiar clips de drums
    if (arrangementState?.clips) {
      for (const clip of arrangementState.clips) {
        if (!clip || !clip.trackId) continue;

        const trackIdLower = String(clip.trackId).toLowerCase();
        const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, clip.trackId, clip.trackId) || false;
        const trackIsBass = bassTrackIds.some(bassId => trackIdLower.includes(bassId));

        if (trackIsDrumLike) {
          const clipInstrument = String(clip.instrument || "").trim();
          if (clipInstrument && !safeCall(window.isDrumLikeInstrument, clipInstrument, "")) {
            console.log(`[RepairInstruments] Clip drum "${clip.id}": quitando instrumento melodico "${clipInstrument}"`);
            clip.instrument = "";
            clip.instrumentCategory = safeCall(window.inferClipInstrumentCategory, clip.trackId, "") || "";
            repaired++;
          }
        } else if (trackIsBass) {
          const clipInstrument = String(clip.instrument || "").trim();
          if (clipInstrument && melodicNonBassRegex.test(clipInstrument) && !bassInstrumentRegex.test(clipInstrument)) {
            console.log(`[RepairInstruments] Clip bass "${clip.id}": reemplazando "${clipInstrument}" con "bass-electric"`);
            clip.instrument = "bass-electric";
            clip.instrumentCategory = safeCall(window.inferClipInstrumentCategory, clip.trackId, "bass-electric") || "";
            repaired++;
          }
        }
      }
    }

    if (repaired > 0) {
      safeCall(window.saveArrangementToStorage);
      safeCall(window.syncMixerInstrumentUi);
      console.log(`[RepairInstruments] ${repaired} instrumentos reparados`);
    }

    return repaired;
  }

  // ============================================
  // DEBUG ARRANGEMENT STATE
  // ============================================

  function debugArrangementState() {
    const { arrangementState, ClipSpatialIndex, lastClipEndBarCache } = getState();
    const clipsByTrack = {};
    const totalClips = arrangementState?.clips?.length || 0;

    if (arrangementState?.clips) {
      for (const clip of arrangementState.clips) {
        const trackId = clip.trackId || 'unknown';
        if (!clipsByTrack[trackId]) {
          clipsByTrack[trackId] = [];
        }
        clipsByTrack[trackId].push({
          id: clip.id,
          start: clip.startBar,
          duration: clip.durationBars,
          end: clip.startBar + clip.durationBars,
          type: clip.type,
          synced: clip.__synthSyncClip ? 'sync' : (window.esClipDelMotor(clip) ? 'autodj' : 'manual'),
          midiClipId: clip.midiClipId || null
        });
      }
    }

    const status = {
      enabled: arrangementState?.enabled,
      length: arrangementState?.length,
      loopStart: arrangementState?.loopStart,
      loopEnd: arrangementState?.loopEnd,
      loopEnabled: arrangementState?.loopEnabled,
      currentBar: arrangementState?.currentBar,
      totalClips,
      trackCount: Object.keys(clipsByTrack).length,
      clipsByTrack,
      spatialIndexSize: ClipSpatialIndex ? ClipSpatialIndex.trackGrids.size : 0,
      cacheSize: lastClipEndBarCache ? lastClipEndBarCache.size : 0
    };

    safeCall(window.devLog, "Debug", " Estado del Arrangement:", status);

    console.table(Object.entries(clipsByTrack).map(([track, clips]) => ({
      track,
      clips: clips.length,
      range: clips.length > 0 ? `${Math.min(...clips.map(c => c.start))}-${Math.max(...clips.map(c => c.end))}` : 'vacio'
    })));

    return status;
  }

  // ============================================
  // SYNC CLIP CATEGORIES
  // ============================================

  function syncClipCategories() {
    const { arrangementState } = getState();
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;

    let updated = 0;

    for (const clip of arrangementState.clips) {
      if (!clip || !clip.trackId) continue;

      const clipInstrument = String(clip.instrument || "").trim();
      const trackInstrument = String(window.state?.channels?.[clip.trackId]?.instrument || "").trim();
      const effectiveInstrument = clipInstrument || trackInstrument;

      if (effectiveInstrument) {
        const newCategory = safeCall(window.inferClipInstrumentCategory, clip.trackId, effectiveInstrument) || "";
        const oldCategory = String(clip.instrumentCategory || "").toLowerCase();

        if (newCategory !== oldCategory) {
          console.log(`[SyncCategories] Clip ${clip.id}: "${oldCategory}" -> "${newCategory}"`);
          clip.instrumentCategory = newCategory;
          updated++;
        }
      }
    }

    if (updated > 0) {
      safeCall(window.updateArrangementUI, true);
      safeCall(window.saveArrangementToStorage);
      console.log(`[SyncCategories] ${updated} clips actualizados`);
      safeCall(window.showToast, `Categorias sincronizadas: ${updated} clips actualizados`, { severity: "ok" });
    } else {
      safeCall(window.devLog, "SyncCategories", " Todas las categorias ya estan correctas");
      safeCall(window.showToast, "Todas las categorias ya estan correctas", { severity: "ok" });
    }

    return updated;
  }

  // ============================================
  // FORCE AUTODJ STARTER CLIPS
  // ============================================

  function forceAutoDjStarterClips(startBar = 0) {
    const { arrangementState } = getState();
    const durationBars = 16;

    const created = safeCall(window.ensureAutoDjAudibleStarterClips, {
      startBar,
      durationBars,
      intensity: Number(window.state?.autoComposerIntensity) || 0.58
    }) || 0;

    if (created > 0) {
      safeCall(window.setArrangementLength, Math.max(Number(arrangementState?.length) || 64, startBar + durationBars));
      safeCall(window.toggleArrangementMode, true);
      safeCall(window.setArrangementLoop, startBar, Math.min(arrangementState?.length || 64, startBar + durationBars), true);
      safeCall(window.seekToBar, startBar);
      safeCall(window.syncArrangementTrackInstrumentState);
      safeCall(window.updateArrangementUI);
      safeCall(window.saveArrangementToStorage);
    }

    safeCall(window.autoDjLog, " Starter Clips]", { created, startBar, durationBars });
    return created;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const DiagnosticsModule = {
    debugAutoDjArrangementClips,
    inspectArrangementClipAudibility,
    debugSilentArrangementClips,
    repairSilentAutoDjClips,
    diagnoseAndRepairArrangement,
    repairDrumTrackInstruments,
    debugArrangementState,
    syncClipCategories,
    forceAutoDjStarterClips,
  };

  // Export interno
  window._arrangementDiagnostics = DiagnosticsModule;

  // Exports publicos
  window.debugAutoDjArrangementClips = debugAutoDjArrangementClips;
  window.inspectArrangementClipAudibility = inspectArrangementClipAudibility;
  window.debugSilentArrangementClips = debugSilentArrangementClips;
  window.repairSilentAutoDjClips = repairSilentAutoDjClips;
  window.diagnoseAndRepairArrangement = diagnoseAndRepairArrangement;
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (repairDrumTrackInstruments)
  window.debugArrangementState = debugArrangementState;
  window.syncClipCategories = syncClipCategories;
  window.forceAutoDjStarterClips = forceAutoDjStarterClips;

  console.log('[ArrangementDiagnostics] Modulo cargado');

})();
