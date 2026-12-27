/**
 * ============================================================================
 * ARRANGEMENT STORAGE MODULE
 * Persistencia en localStorage del estado del arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // SAVE ARRANGEMENT TO STORAGE
  // ============================================

  // Escritura SÍNCRONA real (JSON.stringify + localStorage.setItem). No llamar en bucle:
  // usar saveArrangementToStorage() (debounced) salvo que necesites persistir YA.
  function saveArrangementToStorageNow() {
    const { arrangementState, ARRANGEMENT_STORAGE_KEY } = getState();
    if (!arrangementState) return;
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return ;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)

    try {
      const synthTrackIds = new Set(["instrument", "theremin", "sawblade"]);
      const clipsToSave = arrangementState.clips
        .filter((clip) => !synthTrackIds.has(clip.trackId))
        // Los clips de audio importado llevan un AudioBuffer en vivo: JSON.stringify lo
        // convierte en {} y al recargar el clip queda sin audio y crashea normalizeAudioClip.
        // Son session-only (persistir PCM en localStorage no cabe).
        .filter((clip) => clip.type !== "audio");

      const channelInstruments = {};
      // Solo guardar instrumentos de tracks válidos (evitar acumulación de datos corruptos)
      const validTrackIds = new Set(
        (arrangementState.tracks || []).map(t => t.id)
      );
      const TRACKS = window.TRACKS || [];
      TRACKS.forEach(t => validTrackIds.add(t));

      if (window.state?.channels) {
        Object.keys(window.state.channels).forEach(trackId => {
          // Solo guardar si es un track válido
          if (!validTrackIds.has(trackId)) return;
          const instrument = window.state.channels[trackId]?.instrument;
          if (instrument) {
            channelInstruments[trackId] = instrument;
          }
        });
      }

      const dataToSave = {
        version: 3,
        savedAt: Date.now(),
        enabled: Boolean(arrangementState.enabled),
        length: arrangementState.length,
        loopStart: arrangementState.loopStart,
        loopEnd: arrangementState.loopEnd,
        loopEnabled: arrangementState.loopEnabled,
        clips: clipsToSave,
        markers: arrangementState.markers,
        channelInstruments: channelInstruments,
        patternVelocities: window.state?.patternVelocities || {},
        hihatOpenness: window.state?.hihatOpenness || [],
        wahWah: window.state?.wahWah || {},
        pitchShifter: window.state?.pitchShifter || {},
        killSwitch: window.state?.killSwitch || {},
        riffSequencer: window.state?.riffSequencer || {},
      };

      localStorage.setItem(ARRANGEMENT_STORAGE_KEY || "neon-grid-arrangement-v1", JSON.stringify(dataToSave));
      // El MIDI del material del usuario va en su propia clave: los clips guardan su
      // midiClipId, pero el store de midiClips vivía solo en memoria y al recargar las
      // notas capturadas desaparecían. Va DESPUÉS del setItem del arrangement para que,
      // si la cuota revienta, se lleve por delante el MIDI y no el arreglo entero.
      safeCall(window.guardarMidiClipsDelUsuario);
    } catch (err) {
      console.warn("[Arrangement] Error al guardar:", err);
      safeCall(window.showToast, "Error al guardar arrangement: almacenamiento lleno", { severity: "error" });
    }
  }

  // DEBOUNCE: el AutoDJ llama a guardar en BUCLE (cada compás al sembrar/editar clips);
  // el stringify+setItem síncronos bloqueaban el hilo de audio (minicortes en el ramp-up
  // y transiciones). Coalescemos las ráfagas en una sola escritura ~450ms tras el último
  // cambio. Flush en beforeunload + pagehide para no perder el último estado.
  let _saveDebounceTimer = null;
  function flushArrangementSave() {
    if (_saveDebounceTimer !== null) {
      (window.clearTimeout || clearTimeout)(_saveDebounceTimer);
      _saveDebounceTimer = null;
    }
    saveArrangementToStorageNow();
  }
  function saveArrangementToStorage() {
    if (_saveDebounceTimer !== null) (window.clearTimeout || clearTimeout)(_saveDebounceTimer);
    _saveDebounceTimer = (window.setTimeout || setTimeout)(() => {
      _saveDebounceTimer = null;
      saveArrangementToStorageNow();
    }, 450);
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("beforeunload", flushArrangementSave);
    window.addEventListener("pagehide", flushArrangementSave);
  }

  // ============================================
  // LOAD ARRANGEMENT FROM STORAGE
  // ============================================

  function loadArrangementFromStorage() {
    const { arrangementState, ARRANGEMENT_STORAGE_KEY, ARRANGEMENT_MIN_BARS, ARRANGEMENT_MAX_BARS } = getState();
    if (!arrangementState) return false;
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return false;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)

    try {
      const storageKey = ARRANGEMENT_STORAGE_KEY || "neon-grid-arrangement-v1";
      const stored = localStorage.getItem(storageKey);
      if (!stored) return false;

      const data = JSON.parse(stored);
      if (!data || !Number.isFinite(Number(data.version)) || Number(data.version) < 1) return false;

      const minBars = ARRANGEMENT_MIN_BARS || 4;
      const maxBars = ARRANGEMENT_MAX_BARS || 256;

      if (Number.isFinite(data.length)) {
        arrangementState.length = Math.max(minBars, Math.min(maxBars, data.length));
      }
      if (typeof data.enabled === "boolean") {
        arrangementState.enabled = data.enabled;
        if (window.state) window.state.arrangementEnabled = data.enabled;
      }
      if (Number.isFinite(data.loopStart)) {
        arrangementState.loopStart = Math.max(0, data.loopStart);
      }
      if (Number.isFinite(data.loopEnd)) {
        arrangementState.loopEnd = Math.max(1, data.loopEnd);
      }
      if (typeof data.loopEnabled === "boolean") {
        const AUTO_DJ_STABLE_RUNTIME = window.AUTO_DJ_STABLE_RUNTIME || false;
        arrangementState.loopEnabled = AUTO_DJ_STABLE_RUNTIME ? false : (arrangementState.enabled ? data.loopEnabled : false);
      } else {
        arrangementState.loopEnabled = false;
      }

      if (Array.isArray(data.clips)) {
        // ANTES de tocar los clips: si ensureMidiClipFromArrangementClip llegara primero,
        // fabricaría un midiClip de relleno con el mismo id y enterraría lo capturado
        // bajo notas inventadas.
        safeCall(window.restaurarMidiClipsDelUsuario);
        const nextClips = data.clips.map((clip) => {
          const normalized = { ...clip };
          const assignedInstrument = window.state?.channels?.[normalized.trackId]?.instrument;
          if (!normalized.type) {
            normalized.type = safeCall(window.isAudioArrangementClip, normalized) ? "audio" : "midi";
          }
          if (!normalized.instrumentCategory) {
            normalized.instrumentCategory = safeCall(window.inferClipInstrumentCategory, normalized.trackId, assignedInstrument) || "default";
          }
          return normalized;
        });
        safeCall(window.arrangementReplaceClips, nextClips, { invalidateSynthCache: true });
      }

      if (Array.isArray(data.markers)) {
        arrangementState.markers = data.markers;
      }

      // Cargar instrumentos de canales (solo para tracks válidos)
      if (data.channelInstruments && typeof data.channelInstruments === "object") {
        if (!window.state) window.state = {};
        if (!window.state.channels) window.state.channels = {};

        // Determinar tracks válidos
        const validTrackIds = new Set(
          (arrangementState.tracks || []).map(t => t.id)
        );
        const TRACKS = window.TRACKS || [];
        TRACKS.forEach(t => validTrackIds.add(t));
        // Añadir synth tracks también
        ["instrument", "theremin", "sawblade"].forEach(t => validTrackIds.add(t));

        let restored = 0;
        let skipped = 0;
        let invalid = 0;
        Object.keys(data.channelInstruments).forEach(trackId => {
          // Ignorar tracks inválidos (limpieza de datos corruptos)
          if (!validTrackIds.has(trackId)) {
            invalid++;
            return;
          }

          if (!window.state.channels[trackId]) window.state.channels[trackId] = {};
          const instrument = data.channelInstruments[trackId];
          const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, trackId, trackId);
          const instrumentIsMelodic = instrument && !safeCall(window.isDrumLikeInstrument, instrument, "");

          if (trackIsDrumLike && instrumentIsMelodic) {
            skipped++;
            return;
          }
          window.state.channels[trackId].instrument = instrument;
          restored++;
        });
        const extraInfo = [];
        if (skipped > 0) extraInfo.push(`${skipped} omitidos`);
        if (invalid > 0) extraInfo.push(`${invalid} inválidos limpiados`);
        console.log(`[Arrangement] Instrumentos restaurados: ${restored}${extraInfo.length ? ` (${extraInfo.join(", ")})` : ""}`);
      }

      // Cargar Rock/Metal features (version 2+)
      if (data.version >= 2 && window.state) {
        if (data.patternVelocities) {
          window.state.patternVelocities = { ...window.state.patternVelocities, ...data.patternVelocities };
        }
        if (Array.isArray(data.hihatOpenness)) {
          window.state.hihatOpenness = data.hihatOpenness.slice(0, 64);
        }
        if (data.wahWah) {
          window.state.wahWah = { ...window.state.wahWah, ...data.wahWah };
          if (window.state.wahWah.enabled) {
            safeCall(window.setWahWahEnabled, window.state.wahWah.enabled);
          }
        }
        if (data.pitchShifter) {
          window.state.pitchShifter = { ...window.state.pitchShifter, ...data.pitchShifter };
          if (window.state.pitchShifter.enabled) {
            safeCall(window.setPitchShifterEnabled, window.state.pitchShifter.enabled);
          }
        }
        if (data.killSwitch) {
          window.state.killSwitch = { ...window.state.killSwitch, ...data.killSwitch };
        }
        if (data.riffSequencer) {
          window.state.riffSequencer = { ...window.state.riffSequencer, ...data.riffSequencer };
        }
      }

      safeCall(window.syncArrangementTrackInstrumentState);
      safeCall(window.syncMixerInstrumentUi);

      // Reparar instrumentos incorrectos
      const repaired = safeCall(window.repairDrumTrackInstruments);
      if (repaired > 0) {
        console.log(`[Arrangement] ${repaired} instrumentos reparados automaticamente`);
      }

      return true;
    } catch (err) {
      console.warn("[Arrangement] Error al cargar:", err);
      safeCall(window.showToast, "Error al cargar arrangement guardado", { severity: "warn" });
      return false;
    }
  }

  // ============================================
  // CLEAR ARRANGEMENT STORAGE
  // ============================================

  function clearArrangementStorage() {
    const { ARRANGEMENT_STORAGE_KEY } = getState();
    const storageKey = ARRANGEMENT_STORAGE_KEY || "neon-grid-arrangement-v1";
    localStorage.removeItem(storageKey);
    safeCall(window.showToast, "Arrangement storage limpiado", { severity: "info" });
  }

  // ============================================
  // EXPORT/IMPORT ARRANGEMENT
  // ============================================

  function exportArrangementToJSON() {
    const { arrangementState } = getState();
    if (!arrangementState) return null;

    const exportData = {
      version: 3,
      exportedAt: Date.now(),
      arrangement: {
        length: arrangementState.length,
        loopStart: arrangementState.loopStart,
        loopEnd: arrangementState.loopEnd,
        loopEnabled: arrangementState.loopEnabled,
        // Excluir clips de audio: su AudioBuffer en vivo no es serializable (queda {} y
        // corrompe el clip al reimportar). Son session-only.
        clips: (arrangementState.clips || []).filter((clip) => clip.type !== "audio"),
        markers: arrangementState.markers,
        tracks: arrangementState.tracks,
      }
    };

    return JSON.stringify(exportData, null, 2);
  }

  function importArrangementFromJSON(jsonString) {
    const { arrangementState } = getState();
    if (!arrangementState) return false;

    try {
      const data = JSON.parse(jsonString);
      if (!data || !data.arrangement) return false;

      const arr = data.arrangement;
      if (Number.isFinite(arr.length)) arrangementState.length = arr.length;
      if (Number.isFinite(arr.loopStart)) arrangementState.loopStart = arr.loopStart;
      if (Number.isFinite(arr.loopEnd)) arrangementState.loopEnd = arr.loopEnd;
      if (typeof arr.loopEnabled === "boolean") arrangementState.loopEnabled = arr.loopEnabled;
      if (Array.isArray(arr.clips)) {
        safeCall(window.arrangementReplaceClips, arr.clips, { invalidateSynthCache: true });
      }
      if (Array.isArray(arr.markers)) arrangementState.markers = arr.markers;

      safeCall(window.updateArrangementUI);
      saveArrangementToStorage();
      safeCall(window.showToast, "Arrangement importado correctamente", { severity: "success" });
      return true;
    } catch (err) {
      console.warn("[Arrangement] Error al importar:", err);
      safeCall(window.showToast, "Error al importar arrangement", { severity: "error" });
      return false;
    }
  }

  // ============================================
  // REPAIR CORRUPTED STORAGE
  // Limpia datos corruptos del localStorage
  // ============================================

  function repairArrangementStorage() {
    const { arrangementState, ARRANGEMENT_STORAGE_KEY } = getState();
    const storageKey = ARRANGEMENT_STORAGE_KEY || "neon-grid-arrangement-v1";
    const stored = localStorage.getItem(storageKey);
    if (!stored) {
      console.log("[Arrangement] No hay datos guardados para reparar");
      return { repaired: false };
    }

    try {
      const data = JSON.parse(stored);

      // Determinar tracks válidos
      const validTrackIds = new Set(
        (arrangementState?.tracks || []).map(t => t.id)
      );
      const TRACKS = window.TRACKS || [];
      TRACKS.forEach(t => validTrackIds.add(t));
      ["instrument", "theremin", "sawblade"].forEach(t => validTrackIds.add(t));

      let removedInstruments = 0;

      // Limpiar channelInstruments
      if (data.channelInstruments && typeof data.channelInstruments === "object") {
        const originalCount = Object.keys(data.channelInstruments).length;
        const cleanedInstruments = {};
        Object.keys(data.channelInstruments).forEach(trackId => {
          if (validTrackIds.has(trackId)) {
            cleanedInstruments[trackId] = data.channelInstruments[trackId];
          }
        });
        removedInstruments = originalCount - Object.keys(cleanedInstruments).length;
        data.channelInstruments = cleanedInstruments;
      }

      // Guardar datos limpiados
      localStorage.setItem(storageKey, JSON.stringify(data));

      // También limpiar channels en memoria
      let removedChannels = 0;
      if (window.state?.channels) {
        const channelKeys = Object.keys(window.state.channels);
        channelKeys.forEach(trackId => {
          if (!validTrackIds.has(trackId)) {
            delete window.state.channels[trackId];
            removedChannels++;
          }
        });
      }

      const result = {
        repaired: true,
        removedInstruments,
        removedChannels,
        validTrackCount: validTrackIds.size,
      };

      console.log(`[Arrangement] Storage reparado: ${removedInstruments} instrumentos y ${removedChannels} canales inválidos eliminados`);
      safeCall(window.showToast, `Storage reparado: ${removedInstruments + removedChannels} entradas eliminadas`, { severity: "success" });

      return result;
    } catch (err) {
      console.warn("[Arrangement] Error al reparar storage:", err);
      return { repaired: false, error: err.message };
    }
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const StorageModule = {
    saveArrangementToStorage,
    saveArrangementToStorageNow,
    flushArrangementSave,
    loadArrangementFromStorage,
    clearArrangementStorage,
    repairArrangementStorage,
    exportArrangementToJSON,
    importArrangementFromJSON,
  };

  // Export interno
  window._arrangementStorage = StorageModule;

  // Exports publicos
  window.saveArrangementToStorage = saveArrangementToStorage;
  window.saveArrangementToStorageNow = saveArrangementToStorageNow;
  window.flushArrangementSave = flushArrangementSave;
  window.loadArrangementFromStorage = loadArrangementFromStorage;
  window.clearArrangementStorage = clearArrangementStorage;
  window.repairArrangementStorage = repairArrangementStorage;
  window.exportArrangementToJSON = exportArrangementToJSON;
  window.importArrangementFromJSON = importArrangementFromJSON;

  console.log('[ArrangementStorage] Modulo cargado');

})();
