/**
 * ============================================================================
 * ARRANGEMENT TRACKS MANAGER MODULE
 * Gestion de tracks, inicializacion, modos de arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // ENSURE TRACKS INITIALIZED
  // ============================================

  function ensureArrangementTracksInitialized() {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    if (Array.isArray(arrangementState.tracks) && arrangementState.tracks.length > 0) {
      // Ya hay tracks, solo asegurar synth tracks
      ensureSynthTracksExist();
      return;
    }

    const TRACKS = window.TRACKS || ["kick", "snare", "hihat", "clap", "bass"];
    const PATTERN_COLORS = window.PATTERN_COLORS || ["#9affe4", "#ff5d7d", "#ffc857", "#5d9cff", "#c77dff", "#5dff8a", "#ff8a5d", "#5ddcff"];

    console.log('[ArrangementTracks] Creando tracks base desde TRACKS:', TRACKS.length);

    arrangementState.tracks = TRACKS.map((trackName, trackIndex) => ({
      id: trackName,
      name: trackName.charAt(0).toUpperCase() + trackName.slice(1),
      color: PATTERN_COLORS[trackIndex % PATTERN_COLORS.length],
      instrumentCategory: safeCall(window.inferClipInstrumentCategory, trackName) || "default",
      muted: false,
      solo: false,
      height: 88,
    }));
    ensureSynthTracksExist();

    console.log('[ArrangementTracks] Total tracks después de init:', arrangementState.tracks.length);
  }

  function ensureSynthTracksExist() {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    // Asegurar que tracks sea un array
    if (!Array.isArray(arrangementState.tracks)) {
      arrangementState.tracks = [];
    }

    const synthTrackDefs = [
      { id: "instrument", name: "Instrumento", color: "#ff9800", instrumentCategory: "synth" },
      { id: "theremin", name: "Theremin", color: "#E91E63", instrumentCategory: "synth" },
      { id: "sawblade", name: "Sawblade", color: "#9C27B0", instrumentCategory: "synth" },
    ];

    synthTrackDefs.forEach((synthTrack) => {
      const exists = arrangementState.tracks.some((t) => t.id === synthTrack.id);
      if (!exists) {
        arrangementState.tracks.push({
          id: synthTrack.id,
          name: synthTrack.name,
          color: synthTrack.color,
          instrumentCategory: synthTrack.instrumentCategory,
          muted: false,
          solo: false,
          height: 88,
        });
      }
    });
  }

  // ============================================
  // FUNCIONES DELEGADAS A INIT.JS
  // ============================================
  // initArrangementDock, toggleArrangementMode, setArrangementLength
  // están definidas en init.js para evitar duplicación.

  // ============================================
  // SYNC TRACK INSTRUMENT STATE
  // ============================================

  function syncArrangementTrackInstrumentState() {
    const { arrangementState } = getState();
    if (!arrangementState?.tracks) return;

    arrangementState.tracks.forEach(track => {
      const channelState = window.state?.channels?.[track.id];
      if (channelState) {
        track.instrument = channelState.instrument;
        track.instrumentCategory = safeCall(window.inferClipInstrumentCategory, track.id, channelState.instrument) || track.instrumentCategory;
      }
    });
  }

  // ============================================
  // ENSURE MIXER TRACKS
  // ============================================

  function ensureMixerTracksForArrangement() {
    const { arrangementState } = getState();
    if (!arrangementState?.tracks || !window.state?.channels) return;

    arrangementState.tracks.forEach(track => {
      if (!window.state.channels[track.id]) {
        window.state.channels[track.id] = {
          volume: 0.8,
          pan: 0,
          muted: false,
          solo: false,
          instrument: track.instrument || null,
        };
      }
    });
  }

  // ============================================
  // ADD/REMOVE TRACKS
  // ============================================

  // `opciones.silencioso`: el compositor monta/quita las pistas de cada género de golpe (10-15 por cambio): sin aviso (12-10).
  function addArrangementTrack(trackConfig = {}, opciones = {}) {
    const { arrangementState } = getState();
    if (!arrangementState) return null;

    const trackId = trackConfig.id || `track_${Date.now()}`;

    // IMPORTANTE: Verificar si el track ya existe para evitar duplicados
    const existingTrack = arrangementState.tracks.find(t => t.id === trackId);
    if (existingTrack) {
      console.log(`[ArrangementTracks] Track "${trackId}" ya existe, no se añade duplicado`);
      return existingTrack;
    }

    const newTrack = {
      id: trackId,
      name: trackConfig.name || `Track ${arrangementState.tracks.length + 1}`,
      color: trackConfig.color || "#9affe4",
      instrumentCategory: trackConfig.instrumentCategory || "default",
      muted: false,
      solo: false,
      height: 88,
      ...trackConfig,
    };

    arrangementState.tracks.push(newTrack);

    if (window.state?.channels && !window.state.channels[trackId]) {
      window.state.channels[trackId] = {
        volume: 0.8,
        pan: 0,
        muted: false,
        solo: false,
        instrument: newTrack.instrument || null,
      };
    }

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
    if (!opciones.silencioso) safeCall(window.showToast, `Track "${newTrack.name}" añadido`, { severity: "success" });

    return newTrack;
  }

  function removeArrangementTrack(trackId, opciones = {}) {
    const { arrangementState } = getState();
    if (!arrangementState) return false;

    const trackIndex = arrangementState.tracks.findIndex(t => t.id === trackId);
    if (trackIndex === -1) return false;

    const track = arrangementState.tracks[trackIndex];

    // Eliminar clips de este track. Vía arrangementReplaceClips (syncClipIndex):
    // reasignar el array a pelo dejaba los clips borrados retenidos en
    // ClipIndex.byId y en el índice espacial hasta el siguiente seed
    // (regla de [[clip-index-prune-leak]]: toda poda limpia ambos índices).
    const remainingClips = arrangementState.clips.filter(c => c.trackId !== trackId);
    if (typeof window.arrangementReplaceClips === "function") {
      window.arrangementReplaceClips(remainingClips, { trackId });
    } else {
      arrangementState.clips = remainingClips;
    }

    // Eliminar track
    arrangementState.tracks.splice(trackIndex, 1);

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
    if (!opciones.silencioso) safeCall(window.showToast, `Track "${track.name}" eliminado`, { severity: "info" });

    return true;
  }

  // ============================================
  // REPAIR DUPLICATE TRACKS
  // Limpia tracks duplicados del estado
  // ============================================

  function repairDuplicateTracks() {
    const { arrangementState } = getState();
    if (!arrangementState?.tracks) return { removed: 0 };

    const seenIds = new Set();
    const originalCount = arrangementState.tracks.length;
    const uniqueTracks = [];

    arrangementState.tracks.forEach(track => {
      if (!track?.id) return;
      if (!seenIds.has(track.id)) {
        seenIds.add(track.id);
        uniqueTracks.push(track);
      }
    });

    const removed = originalCount - uniqueTracks.length;

    if (removed > 0) {
      arrangementState.tracks = uniqueTracks;
      safeCall(window.saveArrangementToStorage);
      console.log(`[ArrangementTracks] ${removed} tracks duplicados eliminados`);
      safeCall(window.showToast, `${removed} tracks duplicados eliminados`, { severity: "success" });
    }

    return { removed, totalTracks: uniqueTracks.length };
  }

  // ============================================
  // DIAGNOSE TRACKS
  // Muestra información de diagnóstico de tracks
  // ============================================

  function diagnoseArrangementTracks() {
    const { arrangementState } = getState();
    if (!arrangementState) {
      console.log('[Diagnóstico] arrangementState no disponible');
      return null;
    }

    const tracks = arrangementState.tracks || [];
    const trackIds = tracks.map(t => t.id);
    const uniqueIds = new Set(trackIds);
    const duplicateCount = trackIds.length - uniqueIds.size;

    const channels = window.state?.channels || {};
    const channelIds = Object.keys(channels);

    const TRACKS = window.TRACKS || [];

    const report = {
      totalTracks: tracks.length,
      trackIds: trackIds,
      duplicates: duplicateCount,
      expectedBaseTracks: TRACKS.length + 3, // TRACKS + 3 synth tracks
      channels: channelIds.length,
      invalidChannels: channelIds.filter(id => !uniqueIds.has(id) && !TRACKS.includes(id)),
    };

    console.log('=== DIAGNÓSTICO DE TRACKS ===');
    console.log('Total tracks:', report.totalTracks);
    console.log('IDs:', report.trackIds.join(', '));
    console.log('Duplicados:', report.duplicates);
    console.log('Tracks esperados:', report.expectedBaseTracks);
    console.log('Channels en state:', report.channels);
    console.log('Channels inválidos:', report.invalidChannels.length, report.invalidChannels.slice(0, 10));
    console.log('============================');

    return report;
  }

  // ============================================
  // TRACK HEADER EVENTS
  // ============================================

  function setupTrackHeaderEvents(trackHeader, trackId) {
    if (trackHeader.dataset.eventsBound) return;
    trackHeader.dataset.eventsBound = "true";

    trackHeader.addEventListener("click", (event) => {
      const target = event.target;

      if (target.classList.contains("track-play")) {
        safeCall(window.playTrackSolo, trackId);
      } else if (target.classList.contains("track-mute")) {
        safeCall(window.toggleTrackMute, trackId);
        target.classList.toggle("active");
      } else if (target.classList.contains("track-solo")) {
        safeCall(window.toggleTrackSolo, trackId);
        target.classList.toggle("active");
      } else if (target.classList.contains("track-record")) {
        safeCall(window.toggleTrackRecordArm, trackId);
        target.classList.toggle("active");
      } else if (target.classList.contains("track-fx")) {
        safeCall(window.openTrackEffectsModal, trackId);
      } else if (target.classList.contains("track-instrument")) {
        safeCall(window.openTrackInstrumentModal, trackId);
      } else if (target.classList.contains("track-automation")) {
        safeCall(window.toggleTrackAutomation, trackId);
        target.classList.toggle("active");
      }
    });

    const volumeSlider = trackHeader.querySelector(".track-volume-slider");
    if (volumeSlider) {
      volumeSlider.addEventListener("input", (event) => {
        const volume = parseFloat(event.target.value);
        safeCall(window.setTrackVolume, trackId, volume);
      });
    }

    const panSlider = trackHeader.querySelector(".track-pan-slider");
    if (panSlider) {
      panSlider.addEventListener("input", (event) => {
        const pan = parseFloat(event.target.value);
        safeCall(window.setTrackPan, trackId, pan);
      });
    }
  }

  // ============================================
  // TRACK COLOR
  // ============================================

  function getTrackTypeColor(trackId) {
    const colorMap = {
      kick: "#ff5d7d",
      snare: "#ffc857",
      hihat: "#5d9cff",
      clap: "#c77dff",
      bass: "#5dff8a",
      synth: "#ff8a5d",
      lead: "#5ddcff",
      pad: "#9affe4",
      instrument: "#ff9800",
      theremin: "#E91E63",
      sawblade: "#9C27B0",
      perc: "#ffcc00",
      conga: "#ff6b35",
      bongo: "#a855f7",
      tambourine: "#22c55e",
      shaker: "#06b6d4",
    };
    // RESCATE de la copia pisada (utils.js, auditoría 2026-07-08): el match
    // EXACTO fallaba con IDs compuestos reales ("kick_1", "bass_synth",
    // "guitar_lead") → todos salían del color por defecto. Substring sobre el
    // mapa + fallback al color propio del track del arrangement.
    const idLower = String(trackId || "").toLowerCase();
    if (colorMap[idLower]) return colorMap[idLower];
    for (const [clave, color] of Object.entries(colorMap)) {
      if (idLower.includes(clave)) return color;
    }
    const trackDelArreglo = (window.arrangementState?.tracks || []).find((tr) => tr && tr.id === trackId);
    if (trackDelArreglo && trackDelArreglo.color) return trackDelArreglo.color;
    return "#9affe4";
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const TracksManagerModule = {
    ensureArrangementTracksInitialized,
    ensureSynthTracksExist,
    syncArrangementTrackInstrumentState,
    ensureMixerTracksForArrangement,
    addArrangementTrack,
    removeArrangementTrack,
    repairDuplicateTracks,
    diagnoseArrangementTracks,
    setupTrackHeaderEvents,
    getTrackTypeColor,
    // initArrangementDock, toggleArrangementMode, setArrangementLength están en init.js
  };

  // Export interno
  window._arrangementTracksManager = TracksManagerModule;

  // Exports publicos
  window.ensureArrangementTracksInitialized = ensureArrangementTracksInitialized;
  window.ensureSynthTracksExist = ensureSynthTracksExist;
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (syncArrangementTrackInstrumentState)
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (ensureMixerTracksForArrangement)
  window.addArrangementTrack = addArrangementTrack;
  window.removeArrangementTrack = removeArrangementTrack;
  window.repairDuplicateTracks = repairDuplicateTracks;
  window.diagnoseArrangementTracks = diagnoseArrangementTracks;
  // export retirado (auditoría 2026-07-08): lógica rescatada al ganador; el cuerpo se conserva para consumidores léxicos. (setupTrackHeaderEvents)
  window.getTrackTypeColor = getTrackTypeColor;
  // initArrangementDock, toggleArrangementMode, setArrangementLength exportados desde init.js

  console.log('[ArrangementTracksManager] Modulo cargado');

})();
